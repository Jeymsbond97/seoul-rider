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
  const cars = Array.from({ length: count }, (_, i) => { const [g, kind, color] = kinds[i % kinds.length], m = new THREE.Mesh(g, gloss); m.castShadow = true; m.visible = false; m.rotation.order = 'YXZ'; scene.add(m); const [W, L] = SIZE[kind]; return { m, kind, color, W, L, on: false, x: 0, y: 0, z: 0, heading: 0, v: 0, mode: 'ai', horn: 0, blocked: 0 }; });
  // the one door that opens: hinged at the front, on the driver's side (left in Korea)
  const door = new THREE.Group(), panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.08).translate(0, 0, -0.54), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 })), pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.95).translate(-0.04, 0.48, -0.54), new THREE.MeshStandardMaterial({ color: '#26323a', roughness: 0.2 }));
  panel.castShadow = true; door.add(panel, pane); door.visible = false;
  let first = true;
  const place = (c, eye) => {
    for (let k = 0; k < 14; k++) {
      const q = streets[(Math.random() * streets.length) | 0], i = 1 + ((Math.random() * (q.r.pts.length - 1)) | 0), p = q.r.pts[i], d = Math.hypot(p[0] - eye.x, p[1] - eye.z);
      if (d > 420 || d < (first ? 28 : 150)) continue;
      c.q = q; c.s = q.s[i - 1]; c.v = c.top = (c.kind === 'bus' ? 8 : 10) + Math.random() * 4; const two = q.r.kind === 'tertiary';
      c.dir = two && Math.random() < 0.5 ? -1 : 1; c.off = two ? q.r.half * 0.47 * c.dir : (Math.random() < 0.5 ? -1 : 1) * q.r.half * 0.4; c.on = c.m.visible = true; c.seen = false; c.mode = 'ai'; c.blocked = 0; c.pitch = 0; return;
    }
  };
  /** Position of something in the car's own directions: side (left is +) and ahead. */
  const local = (c, o) => { const dx = o.x - c.x, dz = o.z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading); return [dx * k - dz * s, dx * s + dz * k]; };
  const world = (c, u, w) => { const s = Math.sin(c.heading), k = Math.cos(c.heading); return { x: c.x + u * k + w * s, z: c.z - u * s + w * k }; };

  const api = {
    cars, local, world,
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
          const q = c.q, dir = c.dir; c.s += c.v * dt;
          if (c.s >= q.len || (c.seen && Math.hypot(c.x - eye.x, c.z - eye.z) > 480)) { c.on = c.m.visible = false; continue; }
          const s = dir > 0 ? c.s : q.len - c.s; let i = 1; while (i < q.s.length - 1 && q.s[i] < s) i++;
          const a = q.r.pts[i - 1], e = q.r.pts[i], l = q.s[i] - q.s[i - 1] || 1, f = (s - q.s[i - 1]) / l, tx = (e[0] - a[0]) / l, tz = (e[1] - a[1]) / l;
          c.x = a[0] + (e[0] - a[0]) * f - tz * c.off; c.z = a[1] + (e[1] - a[1]) * f + tx * c.off; c.y = geo.street(c.x, c.z) + LIFT[q.r.kind];
          const turn = wrap(Math.atan2(tx * dir, tz * dir) - c.heading); c.heading += c.seen ? turn * Math.min(1, dt * 5) : turn; c.seen = true;
          let stop = false, mine = false;
          // the driver sees what is ahead, but a car needs time and room to stop
          const sees = (o, half) => { if (Math.abs(o.y - c.y) > 2) return false; const [u, w] = local(c, o), closing = Math.max(0, c.v - (o.v ?? 0) * Math.cos((o.heading ?? 0) - c.heading)); return w > 0 && w < c.L / 2 + 1.8 + closing * 0.5 + (closing * closing) / 13 && Math.abs(u) < c.W / 2 + half; };
          if (me.mode !== 'car' ? sees(me, 0.75) : sees(me, 1.3)) stop = mine = true;
          for (const p of people) if (p.mode !== 'off' && (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < 900 && sees({ x: p.x, y: p.y, z: p.z, v: 0 }, 0.35)) stop = true;
          for (const li of lights) if (li.green) { const [u, w] = local(c, li); if (w > 4 && w < 16 && Math.abs(u) < 9) stop = true; }
          for (const o of cars) if (o !== c && o.on) { const [u, w] = local(c, o); if (w > 0 && w < (c.L + o.L) / 2 + 2.6 && Math.abs(u) < 1.5) stop = true; }
          c.v = stop ? Math.max(0, c.v - 7.5 * dt) : Math.min(c.top, c.v + 2.6 * dt);
          c.blocked = mine ? c.blocked + dt : 0; c.horn -= dt;
          if (mine && c.horn < 0 && c.blocked > 0.12) { c.horn = 1.1 + Math.random() * 2.2; events.push({ type: 'horn', d: Math.hypot(c.x - me.x, c.z - me.z), bus: c.kind === 'bus', long: c.blocked > 5 }); }
        } else if (c.mode === 'parked' && Math.hypot(c.x - eye.x, c.z - eye.z) > 260) { c.on = c.m.visible = false; c.mode = 'ai'; continue; }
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
