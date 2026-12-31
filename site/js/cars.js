// Traffic: cars and buses that keep to their streets, brake, honk and hit. A car can also be taken and driven.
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

export function createCars(geo, scene, lights, { count = 46 } = {}) {
  const gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 });
  const kinds = [['#f3f3f0', 'car'], ['#22262b', 'car'], ['#8d9296', 'car'], ['#e8772e', 'taxi'], ['#2a62b8', 'bus'], ['#f0f0ec', 'van'], ['#4b9b4a', 'bus'], ['#b63128', 'car'], ['#d5d8d9', 'car']].map(([c, k]) => [shape(c, k), k, c]);
  const streets = geo.roads.filter((r) => r.kind !== 'rail' && r.pts.length > 1).map((r) => { const s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); return { r, s, len: s[s.length - 1] }; }).filter((q) => q.len > 45);
  // Which streets begin where another one ends, so that traffic flows on instead of disappearing
  const ends = new Map(), key = (p) => `${Math.round(p[0] / 4)},${Math.round(p[1] / 4)}`;
  const join2 = (p, e) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.round(p[0] / 4) + i},${Math.round(p[1] / 4) + j}`; if (!ends.has(k)) ends.set(k, []); ends.get(k).push(e); } };
  for (const q of streets) { const p = q.r.pts, n = p.length - 1; join2(p[0], { q, dir: 1, h: Math.atan2(p[1][0] - p[0][0], p[1][1] - p[0][1]), p: p[0] }); if (q.r.kind === 'tertiary') join2(p[n], { q, dir: -1, h: Math.atan2(p[n - 1][0] - p[n][0], p[n - 1][1] - p[n][1]), p: p[n] }); }
  const onward = (c) => { const p = c.dir > 0 ? c.q.r.pts[c.q.r.pts.length - 1] : c.q.r.pts[0], all = (ends.get(key(p)) ?? []).filter((e) => e.q !== c.q && Math.hypot(e.p[0] - p[0], e.p[1] - p[1]) < 5 && Math.abs(wrap(e.h - c.heading)) < 1.9); return all.length ? all[(Math.random() * all.length) | 0] : null; };
  const lane = (c) => (c.q.r.kind === 'tertiary' ? c.q.r.half * 0.47 * c.dir : c.side * c.q.r.half * 0.4);
  const cars = Array.from({ length: count }, (_, i) => { const [g, kind, color] = kinds[i % kinds.length], m = new THREE.Mesh(g, gloss); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; scene.add(m); const [W, L] = SIZE[kind]; return { m, id: i, side: i % 2 ? 1 : -1, kind, color, W, L, on: false, x: 0, y: 0, z: 0, heading: 0, v: 0, mode: 'ai', horn: 0, blocked: 0 }; });
  // the one door that opens: hinged at the front, on the driver's side (left in Korea)
  const door = new THREE.Group(), panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.08).translate(0, 0, -0.54), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 })), pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.95).translate(-0.04, 0.48, -0.54), new THREE.MeshStandardMaterial({ color: '#26323a', roughness: 0.2 }));
  panel.castShadow = true; door.add(panel, pane); door.visible = false;
  let first = true;
  const place = (c, eye) => {
    for (let k = 0; k < 14; k++) {
      const q = streets[(Math.random() * streets.length) | 0], i = 1 + ((Math.random() * (q.r.pts.length - 1)) | 0), p = q.r.pts[i], d = Math.hypot(p[0] - eye.x, p[1] - eye.z);
      if (d > 420 || d < (first ? 28 : 150)) continue;
      c.q = q; c.dir = q.r.kind === 'tertiary' && Math.random() < 0.5 ? -1 : 1; c.s = c.dir > 0 ? q.s[i - 1] : q.len - q.s[i]; c.side = Math.random() < 0.5 ? -1 : 1;
      c.top = (c.kind === 'bus' ? 8 : 10) + Math.random() * 4; c.v = c.top * 0.7; c.off = lane(c); c.dodge = 0; c.jam = c.stuck = 0; c.ex = c.ez = 0; const w = where(c, c.s);
      if (cars.some((o) => o !== c && o.on && Math.hypot(o.x - w.x, o.z - w.z) < 24)) continue; // never on top of another car
      c.on = c.m.visible = true; c.seen = false; c.mode = 'ai'; c.blocked = 0; c.pitch = 0; c.x = w.x; c.z = w.z; c.y = w.y; c.heading = w.h; return;
    }
  };
  /** Where a car is when it has driven s metres along its street. */
  function where(c, s) {
    const q = c.q, r = Math.max(0, Math.min(q.len, c.dir > 0 ? s : q.len - s)); let i = 1; while (i < q.s.length - 1 && q.s[i] < r) i++;
    const a = q.r.pts[i - 1], e = q.r.pts[i], l = q.s[i] - q.s[i - 1] || 1, f = (r - q.s[i - 1]) / l, tx = (e[0] - a[0]) / l, tz = (e[1] - a[1]) / l;
    const x = a[0] + (e[0] - a[0]) * f - tz * c.off + c.ex, z = a[1] + (e[1] - a[1]) * f + tx * c.off + c.ez;
    return { x, z, y: geo.street(x, z) + LIFT[q.r.kind], h: Math.atan2(tx * c.dir, tz * c.dir) };
  }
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
      for (const c of cars) {
        if (!c.on) { place(c, eye); continue; }
        if (c.mode === 'ai') {
          if (c.seen && Math.hypot(c.x - eye.x, c.z - eye.z) > 480) { c.on = c.m.visible = false; continue; }
          if (c.s >= c.q.len) { // on into the next street
            const e = onward(c) ?? (Math.hypot(c.x - eye.x, c.z - eye.z) < 130 ? { q: c.q, dir: -c.dir } : null); if (!e) { c.on = c.m.visible = false; continue; } // at a dead end in sight, turn round
            const x = c.x, z = c.z; c.s -= c.q.len; c.q = e.q; c.dir = e.dir; c.off = lane(c); c.dodge = 0; c.ex = c.ez = 0; const w = where(c, c.s); c.ex = x - w.x; c.ez = z - w.z;
          }
          const fade = Math.exp(-dt * Math.min(2.5, 0.35 * c.v)); const exWas = c.ex, ezWas = c.ez; c.ex *= fade; c.ez *= fade;
          // How fast may I go, so that I can still stop behind what is in front of me?
          let limit = c.top, mine = false, ahead = null;
          const s = Math.sin(c.heading), k = Math.cos(c.heading), keep = (gap, v) => { limit = Math.min(limit, Math.max(0, v) + Math.sqrt(2 * 4.2 * Math.max(0, gap)) - (gap < 0 ? 2 : 0)); };
          for (const o of cars) {
            if (o === c || !o.on || Math.abs(o.y - c.y) > 2) continue; const dx = o.x - c.x, dz = o.z - c.z, d2 = dx * dx + dz * dz; if (d2 > 3000) continue;
            const u = dx * k - dz * s, w = dx * s + dz * k, turn = o.heading - c.heading, cs = Math.abs(Math.cos(turn)), sn = Math.abs(Math.sin(turn)), wide = c.W / 2 + (o.W / 2) * cs + (o.L / 2) * sn, long = c.L / 2 + (o.L / 2) * cs + (o.W / 2) * sn;
            if (w > 0 && Math.abs(u) < wide + 0.25) { const gap = w - long - 1.8, was = limit; keep(gap, o.v * Math.cos(turn)); if (limit < was) ahead = o; }
            else if (sn > 0.4 && d2 < 1200) { // paths that cross: one of the two waits
              const vc = Math.max(c.v, 3), os = Math.sin(o.heading), ok = Math.cos(o.heading), mutual = (c.x - o.x) * os + (c.z - o.z) * ok > 0;
              if (w > 0 && (!mutual || c.id > o.id)) for (let q = 0.4; q < 2.5; q += 0.4) if (touch(c, c.x + s * vc * q, c.z + k * vc * q, c.heading, o, o.x + os * o.v * q, o.z + ok * o.v * q, 0.5)) { keep(vc * q - c.L / 2 - 1.5 > 0 ? (vc * q - 3) * 0.5 : 0, 0); ahead = o; break; }
            }
          }
          // people, and the boy on his bicycle: a driver needs time and room to stop
          const sees = (o, half) => { if (Math.abs(o.y - c.y) > 2) return false; const [u, w] = local(c, o), closing = Math.max(0, c.v - (o.v ?? 0) * Math.cos((o.heading ?? 0) - c.heading)); return w > 0 && w < c.L / 2 + 1.8 + closing * 0.5 + (closing * closing) / 13 && Math.abs(u) < c.W / 2 + half; };
          let stop = false; if (me.mode !== 'car' && sees(me, 0.75)) stop = mine = true; if (ahead === me) mine = true;
          for (const p of people) if (p.mode !== 'off' && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < 900 && sees({ x: p.x, y: p.y, z: p.z, v: 0 }, 0.35)) stop = true;
          for (const li of lights) if (li.green) { const [u, w] = local(c, li); if (w > c.L / 2 + 1 && w < c.L / 2 + 16 && Math.abs(u) < 9) keep(w - c.L / 2 - 6, 0); }
          limit = stop ? 0 : Math.max(0, limit);
          c.v = c.v > limit ? Math.max(limit, c.v - (stop ? 7.5 : 9) * dt) : Math.min(limit, c.v + 2.6 * dt);
          // an abandoned car in the way: drive around it when the other lane is free
          if (ahead && ahead.mode === 'parked' && c.v < 1) { c.jam += dt; if (c.jam > 2 && !c.dodge) { const to = -lane(c), q = where({ ...c, off: to, ex: 0, ez: 0 }, c.s + 9); if (!cars.some((o) => o !== c && o.on && Math.hypot(o.x - q.x, o.z - q.z) < 11 && o !== ahead)) c.dodge = 9; } }
          if (c.dodge > 0) c.dodge = Math.max(0, c.dodge - dt);
          const goal = c.dodge > 0 ? -lane(c) : lane(c), slide = goal - c.off, step = Math.sign(slide) * Math.min(Math.abs(slide), dt * (c.dodge > 0 ? 1.6 : 0.3 * c.v)), old = c.off; c.off += step;
          let go = c.s + c.v * dt, n = where(c, go);
          { const x = c.x + s * c.v * dt, z = c.z + k * c.v * dt, gx = x - n.x, gz = z - n.z; if (Math.hypot(gx, gz) > 0.12 + Math.abs(step) + c.v * dt * 0.6) { c.ex += gx; c.ez += gz; n = where(c, go); } } // round a corner in a curve, not in a leap
          let h = c.heading + wrap(n.h - Math.atan2(step, Math.max(0.03, c.v * dt)) * 0.5 * c.dir - c.heading) * Math.min(1, dt * 5);
          // last safeguard: metal does not go through metal
          const hits = (q, a) => cars.find((o) => { if (o === c || !o.on || Math.abs(o.y - q.y) > 2 || !touch(c, q.x, q.z, a, o, o.x, o.z, 0.25)) return false; const w = (o.x - c.x) * s + (o.z - c.z) * k; return touch(c, c.x, c.z, c.heading, o) ? w > 0 : true; });
          let block = hits(n, h);
          if (block) { c.off = old; c.ex = exWas; c.ez = ezWas; n = where(c, go); h = c.heading + wrap(n.h - c.heading) * Math.min(1, dt * 5); block = hits(n, h); } // no room to change lane: stay in this one
          if (block) { c.v = 0; c.off = old; c.stuck = (c.stuck ?? 0) + dt; } else { c.s = go; c.x = n.x; c.z = n.z; c.y = n.y; c.heading = h; if (c.v > 1) c.stuck = c.jam = 0; }
          if (c.v < 0.3 && ahead && !mine) c.stuck = (c.stuck ?? 0) + dt; // a knot of cars far away dissolves unseen
          if (c.stuck > 14 && Math.hypot(c.x - eye.x, c.z - eye.z) > 90) { c.on = c.m.visible = false; c.stuck = 0; continue; }
          c.seen = true;
          c.blocked = mine && c.v < 6 ? c.blocked + dt : 0; c.horn -= dt;
          const angry = !mine && ahead && c.v < 0.5 && c.stuck > 4 && Math.hypot(c.x - me.x, c.z - me.z) < 45;
          if (c.horn < 0 && ((mine && c.blocked > 0.12) || angry)) { c.horn = (angry ? 3 : 1.1) + Math.random() * (angry ? 5 : 2.2); events.push({ type: 'horn', d: Math.hypot(c.x - me.x, c.z - me.z), bus: c.kind === 'bus', long: c.blocked > 5 }); }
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
