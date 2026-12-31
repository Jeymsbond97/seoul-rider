// Traffic: cars and buses that follow their lanes, obey the signals, queue, brake, honk and hit. A car can also be taken and driven.
import * as THREE from 'three';
import { join, at } from './kit.js';
import { LIFT } from './geo.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SIZE = { bus: [2.5, 11, 2.9], van: [1.82, 4.9, 1.95], car: [1.82, 4.4, 1.45], taxi: [1.82, 4.4, 1.45] };

function shape(c, kind) {
  const [W, L, H] = SIZE[kind], bus = kind === 'bus', p = [], glass = '#26323a';
  if (bus) p.push([new THREE.BoxGeometry(W, H - 0.35, L), c, at(0, 0.35 + (H - 0.35) / 2, 0)], [new THREE.BoxGeometry(W + 0.02, 0.95, L - 0.6), glass, at(0, 2.05, 0)], [new THREE.BoxGeometry(W - 0.2, 1.15, L + 0.03), glass, at(0, 1.95, 0)], [new THREE.BoxGeometry(1.6, 0.25, L + 0.05), '#f6d25a', at(0, 2.75, 0)], [new THREE.BoxGeometry(1.8, 0.25, 3), '#e6e6e2', at(0, 3.0, -1)]);
  else {
    p.push([new THREE.BoxGeometry(W, 0.52, L), c, at(0, 0.55, 0)], [new THREE.BoxGeometry(W - 0.12, 0.2, L - 0.3), c, at(0, 0.86, 0)]);
    const cab = new THREE.BoxGeometry(W - 0.14, H - 0.9, kind === 'van' ? 3.9 : 2.3), q = cab.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setZ(i, q.getZ(i) * (kind === 'van' ? 0.92 : 0.7)); q.setX(i, q.getX(i) * 0.86); }
    cab.computeVertexNormals();
    p.push([cab, glass, at(0, 0.92 + (H - 0.9) / 2, kind === 'van' ? -0.3 : -0.18)], [new THREE.BoxGeometry(W - 0.42, 0.05, kind === 'van' ? 3.4 : 1.5), c, at(0, H + 0.03, kind === 'van' ? -0.3 : -0.18)]);
    for (const e of [-1, 1]) p.push([new THREE.BoxGeometry(0.02, 0.03, 0.16), '#c9ccca', at(e * (W / 2 + 0.005), 0.72, -0.35)], [new THREE.BoxGeometry(0.015, 0.5, 0.012), '#1c1f20', at(e * (W / 2 + 0.002), 0.6, 0.6)], [new THREE.BoxGeometry(0.015, 0.5, 0.012), '#1c1f20', at(e * (W / 2 + 0.002), 0.6, -0.5)], [new THREE.BoxGeometry(0.16, 0.12, 0.09), c, at(e * (W / 2 + 0.06), 0.98, 0.72)]);
    if (kind === 'taxi') p.push([new THREE.BoxGeometry(0.6, 0.16, 0.2), '#ffe9a8', at(0, H + 0.13, -0.18)]);
  }
  for (const e of [-1, 1]) {
    p.push([new THREE.BoxGeometry(0.34, 0.14, 0.05), '#fff6d8', at(e * (W / 2 - 0.28), 0.72, L / 2 + 0.01)], [new THREE.BoxGeometry(0.34, 0.14, 0.05), '#c41e16', at(e * (W / 2 - 0.28), 0.74, -L / 2 - 0.01)]);
    for (const z of [L * 0.31, -L * 0.31]) { const r = bus ? 0.46 : 0.33; p.push([new THREE.CylinderGeometry(r, r, 0.24, 14), '#1c1c1b', at(e * (W / 2 - 0.08), r, z, 0, 0, Math.PI / 2)], [new THREE.CylinderGeometry(0.17, 0.17, 0.25, 10), '#b9bcba', at(e * (W / 2 - 0.07), r, z, 0, 0, Math.PI / 2)]); }
  }
  return join(p);
}

export function createCars(geo, scene, net, { count = 46 } = {}) {
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 });
  const kinds = [['#f3f3f0', 'car'], ['#22262b', 'car'], ['#8d9296', 'car'], ['#e8772e', 'taxi'], ['#2a62b8', 'bus'], ['#f0f0ec', 'van'], ['#4b9b4a', 'bus'], ['#b63128', 'car'], ['#d5d8d9', 'car']].map(([c, k]) => [shape(c, k), k, c]);
  const cars = Array.from({ length: count }, (_, i) => { const [g, kind, color] = kinds[i % kinds.length], m = new THREE.Mesh(g, gloss); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; scene.add(m); const [W, L] = SIZE[kind]; return { m, id: i, side: i % 2 ? 1 : -1, kind, color, W, L, on: false, x: 0, y: 0, z: 0, heading: 0, v: 0, mode: 'ai', horn: 0, blocked: 0 }; });
  // the one door that opens: hinged at the front, on the driver's side (left in Korea)
  const door = new THREE.Group(), panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.08).translate(0, 0, -0.54), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 })), pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.95).translate(-0.04, 0.48, -0.54), new THREE.MeshStandardMaterial({ color: '#26323a', roughness: 0.2 }));
  panel.castShadow = true; door.add(panel, pane); door.visible = false;
  let first = true;
  const total = net.lanes.reduce((a, l) => a + l.length, 0), any = () => { let r = Math.random() * total; for (const l of net.lanes) if ((r -= l.length) < 0) return l; return net.lanes[0]; };
  const choose = (c, t) => { const n = t.kind === 'turn' ? t.next : t.next.filter((q) => c.kind !== 'bus' || q.way === 'ahead'), all = n.length ? n : t.next; let sum = 0; for (const q of all) sum += q.way === 'ahead' ? 3 : 1; let r = Math.random() * sum; for (const q of all) if ((r -= q.way === 'ahead' ? 3 : 1) < 0) return q; return all[0] ?? null; };
  /** The stretches ahead are chosen early, so that nose, eyes and tail are always on one unbroken way. */
  const plan = (c) => { let sum = c.track.length - c.s, t = c.track; for (const q of c.route) { sum += q.length; t = q; } while (sum < 70) { const q = choose(c, t); if (!q) break; c.route.push(q); sum += q.length; t = q; } c.next = c.route[0] ?? null; };
  const lane = (c) => c.route.find((t) => t.kind === 'lane') ?? null;
  /** A point on the way of car c, d metres before or behind its middle. */
  const way = (c, d) => {
    let t = c.track, s = c.s + d;
    for (let k = 0; s < 0 && k < c.past.length; k++) { t = c.past[k]; s += t.length; }
    for (let k = 0; s > t.length && k < c.route.length; k++) { s -= t.length; t = c.route[k]; }
    const a = t.line.at(s), over = s < 0 ? s : s > t.length ? s - t.length : 0; if (over) { a.x += a.tx * over; a.z += a.tz * over; } a.t = t; return a;
  };
  /** Where the car stands: its axles are on the lane, so it turns like a car and never on the spot. */
  const stand = (c) => {
    const b = c.L * 0.31, f = way(c, b), r = way(c, -b), g = c.lat, h = c.latr ?? c.lat, fx = f.x - f.tz * g, fz = f.z + f.tx * g, rx = r.x - r.tz * h, rz = r.z + r.tx * h, l = Math.hypot(fx - rx, fz - rz) || 1;
    const x = (fx + rx) / 2, z = (fz + rz) / 2; return { x, z, h: l > 0.5 ? Math.atan2(fx - rx, fz - rz) : c.heading, y: geo.street(x, z) + roadLift(f.t, r.t) };
  };
  const roadLift = (a, b) => { const l = (t) => LIFT[(t.road ?? t.next[0].road).kind]; return Math.max(l(a), l(b)); };
  const place = (c, eye) => {
    for (let k = 0; k < 10; k++) {
      const t = any(); if (t.length < 26) continue; const s = 8 + Math.random() * (t.length - 16), p = t.line.at(s), d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d > 430 || d < (first ? 30 : 170)) continue;
      if (cars.some((o) => o !== c && o.on && Math.hypot(o.x - p.x, o.z - p.z) < 20)) continue; // never on top of another car
      Object.assign(c, { track: t, s, past: [], route: [], lat: 0, latr: 0, aim: 0, around: 0, stuck: 0, still: 0, mode: 'ai', blocked: 0, pitch: 0, taste: 0.86 + Math.random() * 0.24, seen: false }); plan(c); c.v = Math.min(8, Math.max(0, t.length - s) * 0.25);
      const w = stand(c); Object.assign(c, { x: w.x, y: w.y, z: w.z, heading: w.h, on: true }); c.m.visible = true; return;
    }
  };
  /** Do two cars touch, if the first stood at x, z with heading h? */
  const touch = (c, x, z, h, o, ox = o.x, oz = o.z, gap = 0.15) => {
    const dx = ox - x, dz = oz - z; if (dx * dx + dz * dz > ((c.L + o.L) / 2 + 2) ** 2) return false;
    const cs = Math.abs(Math.cos(h - o.heading)), sn = Math.abs(Math.sin(h - o.heading)), a = c.W / 2 + gap, b = c.L / 2 + gap, p = o.W / 2, q = o.L / 2;
    for (const [k, l] of [[h, 0], [o.heading, 1]]) { const u = Math.abs(dx * Math.cos(k) - dz * Math.sin(k)), w = Math.abs(dx * Math.sin(k) + dz * Math.cos(k)); if (l ? u > p + a * cs + b * sn || w > q + b * cs + a * sn : u > a + p * cs + q * sn || w > b + q * cs + p * sn) return false; }
    return true;
  };
  /** Position of something in the car's own directions: side (left is +) and ahead. */
  const local = (c, o) => { const dx = o.x - c.x, dz = o.z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading); return [dx * k - dz * s, dx * s + dz * k]; };
  const world = (c, u, w) => { const s = Math.sin(c.heading), k = Math.cos(c.heading); return { x: c.x + u * k + w * s, z: c.z - u * s + w * k }; };

  // ---------- how a driver decides ----------
  /** Does the way a meet the rest of the way b, from s metres on? Remembered, as streets do not move. */
  const cross = (a, b, s) => { const m = (a.meets ??= new Map()); if (!m.has(b)) { let last = -1; if (a.next[0] !== b.next[0] || a.from !== b.from) for (let k = 0; k <= b.length; k += 1.5) { const p = b.line.at(k); for (let i = 0; i <= a.length; i += 1.5) { const q = a.line.at(i); if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 12.5) { last = k; break; } } } m.set(b, a.from === b.from ? -1 : last); } return m.get(b) > s; };
  const used = new Set(), GAP = 2.2, CALM = 2.4, HARD = 7.5;
  function think(c, dt, me, people, eye, events) {
    const gone = () => { c.on = c.m.visible = false; return false; };
    const far = Math.hypot(c.x - eye.x, c.z - eye.z); if (c.seen && far > 500) return gone(); c.seen = true;
    // the speed this street and the next bend allow
    const cruise = (t) => (t.kind === 'turn' ? t.top : { primary: 13.5, trunk: 14, secondary: 12, tertiary: 9 }[t.road.kind] ?? 11) * (c.kind === 'bus' ? 0.85 : 1) * c.taste;
    let limit = cruise(c.track), acc = 1.7, ahead = null, mine = false, ped = false; const nose = c.L / 2, left = c.track.length - c.s;
    const slow = (d, v = 0, b = CALM) => { limit = Math.min(limit, Math.sqrt(v * v + 2 * b * Math.max(0, d))); };
    { let d = left - nose; for (const t of c.route) { if (d > 60) break; slow(d, cruise(t)); d += t.length; } }
    // signals: stop at the line, and enter only when the junction and the street behind it have room
    { let base = -c.s, t = c.track; for (let k = 0; k <= c.route.length && base < 60; k++, base += t.length, t = c.route[k - 1]) {
      const over = c.route[k], out = over?.next[0]; if (!t || t.kind !== 'lane' || !over?.busy || !out) continue;
      const d = base + t.stop - nose - 0.4; if (d < -1.5) continue; const light = net.light(t); let halt = false;
      if (light === 'stop') halt = true; else if (light === 'amber') halt = d > (c.v * c.v) / 6.8;
      else if (d < 6 + (c.v * c.v) / 5) {
        halt = cars.some((o) => {
          if (o === c || !o.on || o.mode !== 'ai') return false; if (o.track.hub === over.hub) return o.track !== over && cross(over, o.track, o.s - o.L / 2 - 1);
          const q = o.route[0]; return o.track.kind === 'lane' && q?.hub === over.hub && q !== over && o.track !== t && o.s + o.L / 2 > o.track.stop + 0.2 && cross(over, q, 0);
        }); // never into a junction that others still cross
        if (!halt) { let room = out.length + 40; for (const o of out.cars) if (o !== c) room = Math.min(room, o.s - o.L / 2 + (o.v > 3 ? 14 : 0)); for (const q of cars) if (q !== c && q.on && q.mode === 'ai' && q.track.kind === 'turn' && q.track.next[0] === out) room -= q.L + GAP; halt = room < c.L + GAP; }
      }
      if (halt) { slow(d, 0, 3); break; }
    } }
    if (c.track.crossings) for (const q of c.track.crossings) { const d = q.s - c.s - nose; if (d > -1 && !q.l.open && d > (c.v * c.v) / 9) slow(d, 0, 3); }
    // everything on the way in front: sampled along the lane, so a bend does not make him see ghosts
    const reach = nose + 5 + c.v * 1.3 + (c.v * c.v) / (2 * CALM), pts = []; for (let d = nose * 0.4; d < reach; d += 1.4) { const p = way(c, d), g = c.lat + (c.aim - c.lat) * Math.min(1, d / 14); pts.push([p.x - p.tz * g, p.z + p.tx * g, p.tx, p.tz, d]); }
    const meet = (x, z, half, y) => { if (Math.abs(y - c.y) > 2.2) return -1; for (const p of pts) { const dx = x - p[0], dz = z - p[1], w = dx * p[2] + dz * p[3]; if (w > -0.75 && w < 0.75 && Math.abs(dx * -p[3] + dz * p[2]) < half) return Math.max(0, p[4] + w); } return -1; };
    for (const o of cars) {
      if (o === c || !o.on || (o.x - c.x) ** 2 + (o.z - c.z) ** 2 > (reach + 9) ** 2) continue;
      const s = Math.sin(o.heading), k = Math.cos(o.heading), cos = Math.cos(o.heading - c.heading), [u, w] = local(c, o); if (w < 0 && Math.abs(u) < c.W) continue;
      let d = 1e9; for (const e of [-1, -0.5, 0, 0.5, 1]) { const q = e * (o.L / 2 - o.W / 2), m = meet(o.x + s * q, o.z + k * q, c.W / 2 + o.W / 2 + 0.25, o.y); if (m >= 0) d = Math.min(d, m - o.W / 2); }
      if (d > 1e8) continue;
      // somebody beside me in his own lane who is not in front: the one further along goes first
      if (o.mode === 'ai' && cos > 0.3 && w < (c.L + o.L) / 2 - 0.5 && Math.abs(u) > 1.2 && (w < 0 || (w < 0.3 && c.id < o.id))) continue;
      if (c.free === o) continue; // the two have agreed that c goes first
      if (o.mode === 'ai' && cos <= 0.3) { const [a, b] = local(o, c), sees = b > 0 && Math.abs(a) < c.L / 2 + 1.6; if (sees && c.id < o.id) continue; } // both in each other's way: one waits
      const gap = d - nose - GAP, ov = Math.max(0, o.v * cos), was = limit; slow(gap - Math.max(0, c.v - ov) * 0.25, ov); if (gap < c.v * 0.9 && ov <= c.v) limit = Math.min(limit, Math.max(0, ov + gap * 0.5)); if (limit < was) { ahead = o; if (globalThis.WHY) c.why = `${o.id}${o.kind} ${o.track?.kind}${o.track?.way ?? ''} u${u.toFixed(1)} w${w.toFixed(1)} cos${cos.toFixed(1)} v${o.v.toFixed(1)}`; }
    }
    const body = (o, half, mineToo) => { const d = meet(o.x, o.z, c.W / 2 + half, o.y); if (d < 0) return; const gap = d - nose - 1.6; slow(gap, 0, 4); if (gap < 2 + c.v * 2.2) { if (mineToo) mine = true; else ped = true; } };
    if (me.mode !== 'car') { const along = Math.max(0, (me.v ?? 0) * Math.cos((me.heading ?? 0) - c.heading)), d = meet(me.x, me.z, c.W / 2 + 0.7, me.y); if (d >= 0) { const gap = d - nose - 1.8; slow(gap, along, 4); if (gap < 2 + (c.v - along) * 2) mine = true; } }
    for (const p of people) if (p.mode !== 'off' && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < (reach + 3) ** 2) body(p, 0.45);
    // speed
    const want = limit - c.v; c.v = Math.max(0, want < 0 ? Math.max(limit, c.v - (mine || ped ? HARD : 5.5) * dt) : Math.min(limit, c.v + acc * (1 - (c.v / 16) ** 2) * dt)); if (limit < 0.12 && c.v < 0.35) c.v = 0;
    // a car that somebody left in the lane: look, then drive round it
    const wreck = ahead && ahead.mode === 'parked'; c.still = c.v < 0.4 ? c.still + dt : 0;
    if (wreck && c.still > 2 && !c.aim) for (const g of [-3.3, 3.3]) { const a = way(c, 9), q = { x: a.x - a.tz * g, z: a.z + a.tx * g }; if (geo.asphalt(q.x, q.z) && !cars.some((o) => o !== c && o !== ahead && o.on && Math.hypot(o.x - q.x, o.z - q.z) < 15)) { c.aim = g; c.around = 26; c.still = 0; break; } }
    if (c.aim) { c.around -= c.v * dt; if (c.around < 0) c.aim = 0; if (c.v < 1.2 && limit > 1) c.v = 1.2; }
    const old = { s: c.s, lat: c.lat, latr: c.latr, track: c.track, past: c.past, route: c.route }, d = c.v * dt, shift = (g, to, k) => g + Math.sign(to - g) * Math.min(Math.abs(to - g), d * k); c.lat = shift(c.lat, c.aim, 0.42); c.latr = shift(c.latr, c.lat, 0.36);
    c.s += d;
    while (c.s >= c.track.length) { if (!c.route.length) return gone(); c.s -= c.track.length; c.past = [c.track, ...c.past.slice(0, 5)]; c.track = c.route[0]; c.route = c.route.slice(1); } plan(c);
    const n = stand(c);
    // last safeguard: metal does not go through metal
    if (d > 0) { const block = cars.find((o) => { if (o === c || !o.on || Math.abs(o.y - n.y) > 2 || !touch(c, n.x, n.z, n.h, o, o.x, o.z, c.free === o ? -0.03 : 0.1)) return false; const w = (o.x - c.x) * Math.sin(c.heading) + (o.z - c.z) * Math.cos(c.heading); return w > 0 || !touch(c, c.x, c.z, c.heading, o, o.x, o.z, c.free === o ? -0.03 : 0.1); }); if (block) { Object.assign(c, old); plan(c); c.v = 0; ahead = block; } }
    if (c.v > 0) { const w = stand(c); c.x = w.x; c.y = w.y; c.z = w.z; c.heading += wrap(w.h - c.heading); }
    c.ahead = c.v < 0.4 ? ahead : null; c.stuck = c.v < 0.3 && ahead ? c.stuck + dt : 0; if (c.v > 2) c.free = null;
    if (c.stuck > 5 && ahead.stuck > 5 && ahead.ahead === c && c.id < ahead.id) { c.free = ahead; const u = local(c, ahead)[0]; if (Math.abs(u) > 0.8) { c.aim = Math.sign(u) * 1.1; c.around = 14; } } // squeeze past, leaning away
    if (c.stuck > 40 && far > 105) return gone(); // a knot far away dissolves unseen
    // the horn: at him at once, at the others only after a while
    c.blocked = mine && c.v < 6 ? c.blocked + dt : 0; c.horn -= dt; const angry = !mine && ahead?.mode === 'parked' && c.still > 3 && Math.hypot(c.x - me.x, c.z - me.z) < 45;
    if (c.horn < 0 && ((mine && c.blocked > 0.35) || angry)) { c.horn = (angry ? 3 : 1.6) + Math.random() * (angry ? 5 : 2.6); events.push({ type: 'horn', d: Math.hypot(c.x - me.x, c.z - me.z), bus: c.kind === 'bus', long: c.blocked > 5 }); }
    return true;
  }

  const api = {
    cars, touch, local, world,
    reset() { first = true; for (const c of cars) { c.on = c.m.visible = false; c.mode = 'ai'; } door.visible = false; },
    /** The nearest car whose door can be reached on foot. */
    reach(me) { let best = null, bd = 3; for (const c of cars) { if (!c.on || c.kind === 'bus' || Math.abs(c.v) > 3 || Math.abs(c.y - me.y) > 1) continue; const [u, w] = local(c, me), d = Math.hypot(Math.max(0, Math.abs(u) - c.W / 2), Math.max(0, Math.abs(w) - c.L / 2)); if (d < 1.5 && d < bd) { bd = d; best = c; } } return best; },
    swing(c, k) { if (!c) { door.visible = false; return; } if (door.parent !== c.m) c.m.add(door); panel.material.color.set(c.color); door.position.set(c.W / 2 + 0.01, 0.66, 0.6); door.rotation.y = -1.15 * k; door.visible = k > 0.01; },
    /** Drives a taken car. */
    drive(c, dt, i, events) {
      const top = c.kind === 'van' ? 19 : 25; let acc = -Math.sign(c.v) * 0.7 - c.v * Math.abs(c.v) * 0.006;
      if (i.go) acc += c.v < 0 ? 9 : 5.6 * (1 - c.v / top); if (i.brake) acc -= c.v > 0.3 ? 11 : c.v > -6 ? 3.6 : 0; if (i.hop) acc -= Math.sign(c.v) * 12;
      const was = c.v; c.v += acc * dt; if (!i.go && !i.brake && Math.abs(c.v) < 0.15) c.v = 0; if (i.hop && Math.sign(was) !== Math.sign(c.v)) c.v = 0;
      c.steer = (c.steer ?? 0) + (i.turn - (c.steer ?? 0)) * Math.min(1, dt * 5);
      c.heading -= ((c.v * Math.tan((c.steer * 0.62) / (1 + (Math.abs(c.v) / 9) ** 2 * 0.8))) / 2.7) * dt;
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading), p = { x: c.x + fx * c.v * dt, z: c.z + fz * c.v * dt }; let hit = 0, solid = null;
      for (const e of [1, -1]) {
        const o = c.L / 2 - 0.85, q = { x: p.x + fx * o * e, z: p.z + fz * o * e }, x = q.x, z = q.z, touched = geo.pushOut(q, 0.92), s = geo.hitSolid(q, 0.85, c.y); if (touched || s) { p.x += q.x - x; p.z += q.z - z; hit = Math.abs(c.v); solid = s?.kind ?? 'wall'; }
        if (Math.abs(geo.surface(q.x, q.z, c.y + 0.3) - c.y) > 0.95) { p.x = c.x; p.z = c.z; hit = Math.abs(c.v); solid = 'wall'; }
      }
      for (const o of cars) { if (o === c || !o.on || Math.abs(o.y - c.y) > 1.5) continue; for (const e of [1, 0, -1]) { const [u, w] = local(o, { x: p.x + fx * e * (c.L / 2 - 0.4), z: p.z + fz * e * (c.L / 2 - 0.4) }); if (Math.abs(u) < o.W / 2 + 0.8 && Math.abs(w) < o.L / 2 + 0.4) { hit = Math.abs(c.v - o.v * Math.cos(o.heading - c.heading)); o.v *= 0.3; o.horn = Math.min(o.horn, 0.2); o.blocked = 1; p.x = c.x - fx * Math.sign(c.v) * 0.05; p.z = c.z - fz * Math.sign(c.v) * 0.05; solid = 'car'; break; } } }
      if (hit) { if (hit > 2.5) events.push({ type: 'crash', speed: hit, solid }); c.v *= -0.18; }
      c.x = p.x; c.z = p.z; const a = geo.surface(c.x + fx * 1.4, c.z + fz * 1.4, c.y + 0.4), b = geo.surface(c.x - fx * 1.4, c.z - fz * 1.4, c.y + 0.4); c.y += ((a + b) / 2 - c.y) * Math.min(1, dt * 14); c.pitch = -Math.atan2(a - b, 2.8);
    },
    update(dt, me, people, eye, events) {
      net.time += dt; for (const t of used) t.cars.length = 0; used.clear(); for (const c of cars) if (c.on && c.mode === 'ai') { c.track.cars.push(c); used.add(c.track); }
      for (const c of cars) {
        if (!c.on) { place(c, eye); continue; }
        if (c.mode === 'ai') { if (!think(c, dt, me, people, eye, events)) continue;
        } else if (c.mode === 'parked' && Math.hypot(c.x - eye.x, c.z - eye.z) > 260) { c.on = c.m.visible = false; c.mode = 'ai'; continue; }
        // people are solid too
        if (c.mode !== 'car') for (const p of people) {
          if (p.mode === 'off' || p.mode === 'down' || Math.abs(p.y - c.y) > 1.4 || (p.x - c.x) ** 2 + (p.z - c.z) ** 2 > 50) continue; const [u, w] = local(c, p), ou = c.W / 2 + 0.25 - Math.abs(u), ow = c.L / 2 + 0.25 - Math.abs(w); if (ou <= 0 || ow <= 0) continue;
          if (c.v > 3 && w > 0) { events.push({ type: 'ped', p, vx: Math.sin(c.heading) * c.v * 0.8, vz: Math.cos(c.heading) * c.v * 0.8, speed: c.v }); c.v *= 0.5; }
          else { const n = ou < ow ? world(c, u + Math.sign(u || 1) * ou, w) : world(c, u, w + Math.sign(w || 1) * ow); p.x = n.x; p.z = n.z; }
        }
        // touching the boy
        if (me !== c && me.mode !== 'fall' && Math.abs(c.y - me.y) < 1.4) {
          const r = me.mode === 'bike' ? 0.42 : 0.32, [u, w] = local(c, me), ou = c.W / 2 + r - Math.abs(u), ow = c.L / 2 + r - Math.abs(w);
          if (ou > 0 && ow > 0) {
            if (Math.abs(c.v) > 2.2 && w * Math.sign(c.v) > 0) events.push({ type: 'run', vx: Math.sin(c.heading) * c.v, vz: Math.cos(c.heading) * c.v, speed: Math.abs(c.v) });
            else if (me.mode === 'bike' && Math.abs(me.v) > 3.6) events.push({ type: 'into', speed: me.v });
            const n = ou < ow ? world(c, u + Math.sign(u || 1) * ou, w) : world(c, u, w + Math.sign(w || 1) * ow); me.x = n.x; me.z = n.z; if (me.mode === 'bike') me.v *= 0.6;
          }
        }
        c.m.position.set(c.x, c.y, c.z); c.m.rotation.set(c.pitch ?? 0, c.heading, 0);
      }
      first = false;
    },
  };
  return api;
}
