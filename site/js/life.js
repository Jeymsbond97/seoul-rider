// Everybody else: Line 2 trains, traffic lights, finds and coins.
import * as THREE from 'three';
import { Buf, join, at, random, paint } from './kit.js';
import { createCrowd } from './crowd.js';
import { createCars } from './cars.js';
import { LIFT } from './geo.js';

export function createLife(geo, scene, world, { low = false } = {}) {
  const P = geo.path, rnd = random(77), flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 });
  const solid = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

  // ---------- trains ----------
  const V = geo.viaduct, trainG = (() => { const p = [[new THREE.BoxGeometry(2.9, 2.5, 19.2), '#dfe3e1', at(0, 1.75, 0)], [new THREE.BoxGeometry(2.94, 0.42, 19.22), '#00a84d', at(0, 0.95, 0)], [new THREE.BoxGeometry(2.6, 0.3, 19), '#b7bcba', at(0, 3.1, 0)], [new THREE.BoxGeometry(2.4, 0.5, 18), '#2b2e2d', at(0, 0.3, 0)]]; for (let i = 0; i < 4; i++) { p.push([new THREE.BoxGeometry(2.96, 0.85, 2.7), '#2b3f49', at(0, 2.15, -7.2 + i * 4.8 + 0.1)], [new THREE.BoxGeometry(2.97, 1.95, 1.3), '#c3c9c6', at(0, 1.75, -4.9 + i * 4.8)]); } p.push([new THREE.BoxGeometry(2.3, 1.1, 19.24), '#1d2a31', at(0, 2.1, 0)]); return join(p); })();
  const trains = [1, -1].map((dir) => { const m = new THREE.InstancedMesh(trainG, gloss, 10); m.castShadow = true; m.frustumCulled = false; scene.add(m); return { m, dir, s: dir > 0 ? V.from + 300 : V.stops.guro + 260, v: 14, wait: 0 }; });

  // ---------- traffic lights on the commute ----------
  const lights = [];
  { let last = -99; for (let s = 40; s < P.length - 20; s += 3) { if (geo.pathDrop(s) > 0.05 || s - last < 45) continue; const a = P.at(s), b = P.at(s + 3); for (const r of geo.roads) { if (r.kind === 'rail') continue; let hit = false; for (let i = 1; i < r.pts.length && !hit; i++) { const [p, q] = [r.pts[i - 1], r.pts[i]], ex = q[0] - p[0], ez = q[1] - p[1], l = Math.hypot(ex, ez), c = Math.abs((ex * a.tx + ez * a.tz) / l), den = (b.x - a.x) * ez - (b.z - a.z) * ex; if (c > 0.6 || Math.abs(den) < 1e-6) continue; const t = ((p[0] - a.x) * ez - (p[1] - a.z) * ex) / den, u = ((p[0] - a.x) * (b.z - a.z) - (p[1] - a.z) * (b.x - a.x)) / den; hit = t >= 0 && t < 1 && u >= 0 && u <= 1; } if (hit) { lights.push({ s: s - r.half - 2.5, end: s + r.half + 2, x: a.x, z: a.z, half: r.half, green: true, t: lights.length * 6 }); last = s; break; } } } }
  const net = geo.net, crowd = createCrowd(geo, scene, { count: low ? 14 : 26 }), cars = createCars(geo, scene, net, { count: low ? 22 : 46 });
  const lens = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1 });
  for (const l of lights) {
    const g = new THREE.Group(), p = [2.9, 3.6, 4.4, 5.4, 6.5, 8].map((o) => P.at(l.s + l.half * 2 + 3.5, o)).find((q) => !net.driven(q.x, q.z, 1.7)) ?? P.at(l.s + l.half * 2 + 3.5, 2.9), y = geo.street(p.x, p.z);
    g.add(solid(join([[new THREE.CylinderGeometry(0.07, 0.09, 5.2, 8), '#59615e', at(0, 2.6, 0)], [new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), '#59615e', at(-1.3, 5, 0, 0, 0, Math.PI / 2)], [new THREE.BoxGeometry(1.15, 0.42, 0.28), '#1f2422', at(-2.3, 5, 0)]]), flat));
    l.lens = ['#ff3b2f', '#ffc21a', '#35e07a'].map((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), lens(c)); m.position.set(-1.95 - i * 0.35, 5, 0.15); g.add(m); return m.material; });
    g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(-p.tx, -p.tz); scene.add(g); geo.addSolid(p.x, p.z, 0.1, y, 5, 'post');
    const c = P.at(l.s + 2.5 + l.half); const b = new Buf();
    for (let o = -2.1; o < 2.2; o += 0.85) { const e = [c.tx, c.tz], n = [-c.tz, c.tx], pt = (f, w) => { const x = c.x + e[0] * f + n[0] * (o + w), z = c.z + e[1] * f + n[1] * (o + w); return [x, geo.street(x, z) + 0.24, z]; }; b.quad(pt(-l.half, 0), pt(-l.half, 0.45), pt(l.half, 0.45), pt(l.half, 0), [0.95, 0.95, 0.92]); }
    scene.add(new THREE.Mesh(b.done(), flat));
  }

  // A crossing at a junction follows that junction; one between junctions has a rhythm of its own.
  for (const l of lights) {
    const a = P.at(l.s + 2.5 + l.half); l.tx = a.tx; l.tz = a.tz; let best = 42;
    for (const h of net.signals) for (const n of h.nodes) { const d = Math.hypot(n.x - l.x, n.z - l.z); if (d < best) { best = d; l.hub = h; } }
    if (l.hub && !l.hub.walkers) { l.hub.walkers = true; l.hub.cycle += net.WALK; }
    if (!l.hub) for (const t of net.lanes) { for (let s = 0; s < t.length; s += 2) { const p = t.line.at(s); if (Math.hypot(p.x - a.x, p.z - a.z) < l.half + 0.5 && Math.abs(p.tx * a.tx + p.tz * a.tz) < 0.8) { (t.crossings ??= []).push({ s: s - 4, l }); break; } } }
  }
  /** May somebody at the kerb step onto the road now? */
  const clear = (p, kerb, end, secs) => {
    const lo = Math.min(kerb, end) - 8, hi = Math.max(kerb, end) + 8, l = lights.find((q) => q.s + q.half + 2.5 > lo && q.s + q.half + 2.5 < hi); if (l) return l.left > Math.min(6, secs * 0.6);
    p.patience = (p.patience ?? 0) + 1 / 30; const m = P.at((kerb + end) / 2, crowd.lane(p, (kerb + end) / 2));
    for (const c of cars.cars) { if (!c.on) continue; const dx = m.x - c.x, dz = m.z - c.z, d = Math.hypot(dx, dz); if (d < 5 || ((dx * Math.sin(c.heading) + dz * Math.cos(c.heading)) > 0 && d < (p.patience > 15 ? 6 + (c.v * c.v) / 5 : 8 + c.v * Math.min(6, secs)))) return false; }
    p.patience = 0; return true;
  };
  // ---------- signals and stop lines for the cars ----------
  const posts = net.signals.flatMap((h) => h.groups.map((g) => { const t = g.t.reduce((a, b) => (b.slot > a.slot ? b : a)), p = t.line.at(t.stop + 1.2); let o = 1.5; while (o < 9 && geo.asphalt(p.x - p.tz * o, p.z + p.tx * o)) o += 0.5; o += 0.5; while (o < 14 && net.driven(p.x - p.tz * o, p.z + p.tx * o, 1.7)) o += 0.5; const x = p.x - p.tz * o, z = p.z + p.tx * o; return { t, x, z, y: geo.street(x, z), r: Math.atan2(-p.tx, -p.tz), was: '', reach: Math.min(5, o + 0.2) }; }));
  const mastG = join([[new THREE.CylinderGeometry(0.08, 0.11, 5.6, 8), '#59615e', at(0, 2.8, 0)], [new THREE.CylinderGeometry(0.05, 0.06, 4.6, 6), '#59615e', at(2.2, 5.45, 0, 0, 0, Math.PI / 2)], [new THREE.BoxGeometry(1.35, 0.46, 0.3), '#1f2422', at(3.6, 5.4, 0.02)], [new THREE.CircleGeometry(0.15, 14), '#3a1512', at(3.18, 5.4, 0.18)], [new THREE.CircleGeometry(0.15, 14), '#3a3212', at(3.6, 5.4, 0.18)], [new THREE.CircleGeometry(0.15, 14), '#123a22', at(4.02, 5.4, 0.18)]]);
  const masts = new THREE.InstancedMesh(mastG, flat, posts.length), lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ toneMapped: false }), posts.length); masts.castShadow = true; masts.frustumCulled = lamps.frustumCulled = false; scene.add(masts, lamps);
  const SHOW = { stop: [3.18, new THREE.Color('#ff3b2f')], amber: [3.6, new THREE.Color('#ffc21a')], go: [4.02, new THREE.Color('#35e07a')] }, one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3(), way = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), box = new THREE.Matrix4();
  { const b = new Buf(); posts.forEach((q, i) => { masts.setMatrixAt(i, box.compose(spot.set(q.x, q.y, q.z), way.setFromAxisAngle(up, q.r), one)); geo.addSolid(q.x, q.z, 0.11, q.y, 5, 'post'); });
    for (const h of net.signals) for (const g of h.groups) for (const t of g.t) { const p = t.line.at(t.stop), lift = LIFT[t.road.kind] + 0.025, w = 1.5, pt = (f, o) => { const x = p.x + p.tx * f - p.tz * o, z = p.z + p.tz * f + p.tx * o; return [x, geo.street(x, z) + lift, z]; }; b.quad(pt(-0.2, -w), pt(-0.2, w), pt(0.2, w), pt(0.2, -w), [0.95, 0.95, 0.92]); }
    scene.add(new THREE.Mesh(b.done(), flat)); }
  const signs = () => { let any = false; posts.forEach((q, i) => { const l = net.light(q.t); if (l === q.was) return; q.was = l; any = true; const [x, c] = SHOW[l]; lamps.setMatrixAt(i, box.compose(spot.set(x, 5.4, 0.2).applyAxisAngle(up, q.r).add(new THREE.Vector3(q.x, q.y, q.z)), way.setFromAxisAngle(up, q.r), one)); lamps.setColorAt(i, c); }); if (any) { lamps.instanceMatrix.needsUpdate = true; lamps.instanceColor.needsUpdate = true; } };

  // ---------- coins and finds ----------
  const coinG = join([[new THREE.CylinderGeometry(0.27, 0.27, 0.05, 24), '#e7b52f', at(0, 0, 0, Math.PI / 2)], [new THREE.TorusGeometry(0.26, 0.03, 6, 24), '#c98e14'], [new THREE.BoxGeometry(0.06, 0.24, 0.07), '#fff0b8']]);
  const coins = []; for (let s = 90; s < P.length - 60; s += 95) for (let k = 0; k < 5; k++) { const off = [-1.1, 0, 1.1][(s / 95) % 3 | 0], q = P.at(s + k * 3.2, off); coins.push({ x: q.x, z: q.z, y: geo.pathY(s + k * 3.2) + 0.85, got: false }); }
  const coinMesh = new THREE.InstancedMesh(coinG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.5, emissive: '#6b4300', emissiveIntensity: 0.5 }), 60); coinMesh.frustumCulled = false; scene.add(coinMesh);
  const finds = [['heron', 640, -6.5], ['viaduct', 2050, -5], ['piano', 3560, 3.4], ['cat', 4300, 3.2], ['tent', 5650, 3.6], ['rail', 6190, 3.2], ['meet', 7130, 3.6], ['petals', 7560, 5]].map(([id, s, off]) => ({ id, s, off, got: false }));
  const beam = new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const props = {
    heron: [[new THREE.SphereGeometry(0.2, 12, 8), '#e9ecec', at(0, 0.85, 0, 0.3, 0, 0, 0.7, 0.75, 1.5)], [new THREE.CylinderGeometry(0.03, 0.05, 0.55, 7), '#f4f5f4', at(0, 1.2, 0.27, 0.25)], [new THREE.SphereGeometry(0.065, 8, 6), '#f4f5f4', at(0, 1.48, 0.36)], [new THREE.ConeGeometry(0.025, 0.28, 6), '#e2a03a', at(0, 1.46, 0.55, Math.PI / 2)], [new THREE.CylinderGeometry(0.013, 0.013, 0.75, 5), '#4a4a45', at(0.05, 0.38, 0)], [new THREE.CylinderGeometry(0.013, 0.013, 0.75, 5), '#4a4a45', at(-0.05, 0.38, 0)]],
    viaduct: [[new THREE.BoxGeometry(1.5, 1, 0.08), '#00a84d', at(0, 1.4, 0)], [new THREE.BoxGeometry(1.3, 0.8, 0.1), '#ffffff', at(0, 1.4, 0)], [new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), '#666', at(0, 0.7, 0)]],
    piano: [[new THREE.BoxGeometry(1.5, 1.2, 0.35), '#d94f8a', at(0, 0.6, 0)], [new THREE.BoxGeometry(1.4, 0.08, 0.35), '#fbfaf4', at(0, 0.72, 0.3)], [new THREE.BoxGeometry(1.4, 0.03, 0.15), '#1a1a1a', at(0, 0.78, 0.25)], [new THREE.BoxGeometry(0.8, 0.06, 0.32), '#f4c430', at(0, 0.48, 0.85)], [new THREE.BoxGeometry(0.7, 0.45, 0.25), '#2f8f83', at(0, 0.24, 0.85)]],
    cat: [[new THREE.SphereGeometry(0.16, 12, 8), '#e08a3c', at(0, 0.17, 0, 0, 0, 0, 0.9, 0.95, 1.4)], [new THREE.SphereGeometry(0.11, 12, 8), '#e08a3c', at(0, 0.38, 0.2)], [new THREE.ConeGeometry(0.04, 0.09, 5), '#c9702a', at(0.06, 0.5, 0.2)], [new THREE.ConeGeometry(0.04, 0.09, 5), '#c9702a', at(-0.06, 0.5, 0.2)], [new THREE.CylinderGeometry(0.025, 0.03, 0.45, 6), '#e08a3c', at(0, 0.32, -0.26, -0.5)], [new THREE.SphereGeometry(0.05, 8, 6), '#fff6ea', at(0, 0.35, 0.29)]],
    tent: [[new THREE.BoxGeometry(2.6, 0.08, 2), '#e4572e', at(0, 2.2, 0)], [new THREE.BoxGeometry(2, 0.85, 0.7), '#f4ead6', at(0, 0.45, 0.4)], [new THREE.CylinderGeometry(0.25, 0.22, 0.2, 12), '#9a9d9b', at(0.5, 0.95, 0.4)], [new THREE.CylinderGeometry(0.22, 0.22, 0.04, 12), '#d43d1a', at(0.5, 1.05, 0.4)], ...[[-1.2, 0.9], [1.2, 0.9], [-1.2, -0.9], [1.2, -0.9]].map(([x, z]) => [new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), '#777', at(x, 1.1, z)])],
    rail: [[new THREE.CylinderGeometry(0.42, 0.42, 0.12, 24), '#e33d2d', at(0, 2.1, 0, Math.PI / 2)], [new THREE.BoxGeometry(0.55, 0.13, 0.15), '#ffffff', at(0, 2.1, 0)], [new THREE.CylinderGeometry(0.05, 0.05, 2, 8), '#eee', at(0, 1, 0)]],
    meet: [[new THREE.DodecahedronGeometry(0.75), '#8a867c', at(0, 0.5, 0, 0.2, 0.4, 0, 1, 1.3, 0.7)], [new THREE.BoxGeometry(0.8, 0.5, 0.06), '#2d6f8e', at(0, 0.7, 0.52, -0.1)]],
    petals: [[new THREE.BoxGeometry(1.7, 0.07, 0.5), '#a9743f', at(0, 0.45, 0)], [new THREE.BoxGeometry(0.1, 0.45, 0.45), '#555', at(-0.7, 0.22, 0)], [new THREE.BoxGeometry(0.1, 0.45, 0.45), '#555', at(0.7, 0.22, 0)], [new THREE.SphereGeometry(0.16, 12, 8), '#f7b8c8', at(0.3, 0.6, 0)], [new THREE.CylinderGeometry(0.07, 0.06, 0.2, 10), '#fdfdf8', at(-0.3, 0.58, 0)]],
  };
  for (const f of finds) { const p = P.at(f.s, f.off); f.x = p.x; f.z = p.z; f.y = geo.surface(p.x, p.z, geo.pathY(f.s)); f.o = solid(join(props[f.id]), flat); f.o.position.set(f.x, f.y, f.z); f.o.rotation.y = Math.atan2(p.tz * Math.sign(f.off), -p.tx * Math.sign(f.off)) + (f.id === 'heron' ? 1.2 : 0); f.ring = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 7, 20, 1, true), beam); f.ring.position.set(f.x, f.y + 3.5, f.z); scene.add(f.o, f.ring); }

  // ---------- the goal ----------
  const arch = (() => { const g = new THREE.Group(), a = P.at(P.length - 6), y = geo.street(a.x, a.z); g.add(solid(join([[new THREE.CylinderGeometry(0.09, 0.09, 4, 8), '#e9ebe8', at(2.7, 2, 0)], [new THREE.CylinderGeometry(0.09, 0.09, 4, 8), '#e9ebe8', at(-2.7, 2, 0)]]), flat)); const m = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, emissive: '#00a84d', emissiveIntensity: 0.3, map: paint(1024, 200, (c) => { c.fillStyle = '#00a84d'; c.fillRect(0, 0, 1024, 200); c.fillStyle = '#fff'; c.font = '700 110px "IBM Plex Sans KR", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('도착 · Office', 512, 106); }, { repeat: false }) })); m.position.y = 3.7; g.add(m); g.position.set(a.x, y, a.z); g.rotation.y = Math.atan2(-a.tx, -a.tz); scene.add(g); return g; })();

  // ---------- rain and petals ----------
  const RAIN = low ? 900 : 2200, rainG = new THREE.BufferGeometry(), rp = new Float32Array(RAIN * 6); for (let i = 0; i < RAIN; i++) { const x = (rnd() - 0.5) * 34, y = rnd() * 16, z = (rnd() - 0.5) * 34; rp.set([x, y, z, x + 0.03, y + 0.55, z], i * 6); } rainG.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.42 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const PET = 160, petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.045), new THREE.MeshStandardMaterial({ color: '#ffd3de', side: THREE.DoubleSide, roughness: 0.9 }), PET), pet = Array.from({ length: PET }, () => [rnd() * 24, rnd() * 7, rnd() * 24, rnd() * 6]); petals.frustumCulled = false; scene.add(petals);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), T = new THREE.Vector3();
  const life = {
    lights, net, finds, coins, crowd, cars, trains, arch, trainNear: 0,
    reset() { for (const c of coins) c.got = false; crowd.reset(); cars.reset(); life.lastS = null; },
    update(dt, t, b, eye) {
      const ps = P.near(b.x, b.z)?.s ?? life.lastS ?? 0; life.lastS = ps;
      const events = [];
      crowd.update(dt, t, b, ps, events, clear);
      for (const l of lights) {
        if (l.hub) l.left = net.walk(l.hub, l.tx, l.tz); else { const c = (net.time + l.t) % 34; l.left = Math.max(0, 14 - c); l.open = c > 16 && c < 31; }
        l.green = l.left > 2.2; const amber = !l.green && l.left > 0; l.lens[0].emissiveIntensity = !l.green && !amber ? 3 : 0.06; l.lens[1].emissiveIntensity = amber ? 3 : 0.06; l.lens[2].emissiveIntensity = l.green ? 3 : 0.06;
      }
      signs(eye);
      cars.update(dt, b, crowd.people, eye, events);
      life.trainNear = 0;
      for (const r of trains) {
        if (r.wait > 0) r.wait -= dt; else {
          let goal = 17; for (const s of Object.values(V.stops)) { const d = (s + r.dir * 95 - r.s) * r.dir; if (d > 0 && d < 150) goal = Math.min(goal, Math.sqrt(2 * 1.0 * d) + 0.25); if (d > 0 && d < 0.6 && r.last !== s) { r.wait = 9; r.last = s; goal = 0; } }
          r.v += Math.sign(goal - r.v) * Math.min(Math.abs(goal - r.v), dt * 1.3); if (r.wait > 0) r.v = 0; r.s += r.v * r.dir * dt;
          if (r.dir > 0 && r.s > V.to + 100 || r.dir < 0 && r.s < V.from - 100) { r.s = r.dir > 0 ? V.from - 60 : V.to + 60; r.last = 0; }
        }
        for (let k = 0; k < 10; k++) { const s = r.s - r.dir * k * 19.7, a = geo.dorim.at(s, V.off + 2.2 * r.dir), show = s > V.from + 8 && s < V.to - 8; E.set(0, Math.atan2(a.tx * r.dir, a.tz * r.dir), 0); r.m.setMatrixAt(k, M.compose(T.set(a.x, world.deckY(s) + 0.2, a.z), Q.setFromEuler(E), S.setScalar(show ? 1 : 0.0001))); if (show) life.trainNear = Math.max(life.trainNear, (r.v / 17) * Math.max(0, 1 - Math.hypot(a.x - b.x, a.z - b.z) / 90)); }
        r.m.instanceMatrix.needsUpdate = true;
      }
      let n = 0, got = 0; S.setScalar(1);
      for (const c of coins) { if (c.got) continue; const d = Math.hypot(c.x - b.x, c.z - b.z); if (d < 1 && Math.abs(c.y - b.y) < 2.4) { c.got = true; got++; continue; } if (d < 150 && n < 60) { E.set(0, t * 2.4 + c.x, 0); coinMesh.setMatrixAt(n++, M.compose(T.set(c.x, c.y + Math.sin(t * 2 + c.x) * 0.06, c.z), Q.setFromEuler(E), S)); } }
      coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
      let found = null; for (const f of finds) { f.ring.visible = !f.got; if (!f.got && Math.hypot(f.x - b.x, f.z - b.z) < Math.abs(f.off) + 1.6 && Math.abs(f.y - b.y) < 3) { f.got = true; found = f; } }
      rain.visible = world.wetness > 0 && !geo.covered(eye.x, eye.z, eye.y - 1.5);
      if (rain.visible) { for (let i = 0; i < RAIN; i++) { let y = rp[i * 6 + 1] - dt * 13; if (y < -2) y += 16; rp[i * 6 + 1] = y; rp[i * 6 + 4] = y + 0.55; } rainG.attributes.position.needsUpdate = true; rain.position.set(eye.x, eye.y - 4, eye.z); }
      petals.visible = !world.wetness; if (petals.visible) { pet.forEach((p, i) => { p[0] += dt * (0.5 + Math.sin(t + p[3]) * 0.4); p[1] -= dt * 0.45; p[2] += dt * 0.25; if (p[1] < 0) p[1] += 7; const w = (v, c) => ((((v - c) % 24) + 36) % 24) - 12 + c; E.set(t * 1.7 + p[3], p[3] + t, p[3]); petals.setMatrixAt(i, M.compose(T.set(w(p[0], eye.x), eye.y - 2.6 + p[1], w(p[2], eye.z)), Q.setFromEuler(E), S.setScalar(T.distanceTo(eye) < 2 ? 0.0001 : 1))); }); petals.instanceMatrix.needsUpdate = true; }
      return { events, coins: got, found };
    },
  };
  return life;
}
