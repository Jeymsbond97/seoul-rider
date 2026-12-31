// Everybody else: walkers and cyclists on the path, cars and buses, Line 2 trains, traffic lights, finds and coins.
import * as THREE from 'three';
import { Buf, join, at, random, paint } from './kit.js';

export function createLife(geo, scene, world, { low = false } = {}) {
  const P = geo.path, rnd = random(77), flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), gloss = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.2 });
  const solid = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

  // ---------- walkers ----------
  const COATS = ['#c8472f', '#2c5b8a', '#e9e4d6', '#4f7a4b', '#77549c', '#d99b2b', '#2d3138', '#d77f94'];
  const legG = (c) => join([[new THREE.CylinderGeometry(0.075, 0.05, 0.78, 8), c, at(0, -0.39, 0)], [new THREE.BoxGeometry(0.1, 0.08, 0.24), '#efeee9', at(0, -0.8, 0.05)]]);
  const people = [];
  for (let i = 0; i < (low ? 14 : 26); i++) {
    const g = new THREE.Group(), coat = COATS[i % COATS.length], trousers = ['#2f3a4a', '#5a5348', '#23262b'][i % 3], old = i % 4 === 1;
    const hair = old ? '#b9b5ae' : ['#1c1613', '#3a261b'][i % 2], tall = 0.93 + rnd() * 0.14;
    const body = solid(join([[new THREE.CapsuleGeometry(0.17, 0.36, 5, 12), coat, at(0, 1.18, 0, 0, 0, 0, 1.1, 1, 0.75)], [new THREE.SphereGeometry(0.115, 14, 10), '#e6b690', at(0, 1.67, 0, 0, 0, 0, 0.95, 1.1, 1)], [new THREE.SphereGeometry(0.128, 14, 8, 0, 6.3, 0, 1.8), hair, at(0, 1.685, -0.012, -0.3)], [new THREE.CylinderGeometry(0.045, 0.05, 0.1, 8), '#e6b690', at(0, 1.54, 0)], ...(i % 3 === 0 ? [[new THREE.CylinderGeometry(0.15, 0.13, 0.03, 14), coat, at(0, 1.76, 0.05)], [new THREE.SphereGeometry(0.12, 12, 6, 0, 6.3, 0, 1.4), coat, at(0, 1.74, 0)]] : [])]), flat);
    const limbs = [1, -1].map((e) => { const l = solid(legG(trousers), flat); l.position.set(e * 0.085, 0.88, 0); const a = solid(join([[new THREE.CylinderGeometry(0.05, 0.038, 0.58, 7), coat, at(0, -0.29, 0)], [new THREE.SphereGeometry(0.042, 7, 6), '#e6b690', at(0, -0.6, 0)]]), flat); a.position.set(e * 0.215, 1.4, 0); a.rotation.z = e * 0.1; g.add(l, a); return [l, a]; });
    g.add(body); g.scale.setScalar(tall); scene.add(g);
    people.push({ g, limbs, s: 80 + (i / 26) * 700, dir: rnd() < 0.5 ? 1 : -1, off: rnd() < 0.7 ? 1.6 : -1.6, side: 0, v: 0.9 + rnd() * 0.7, phase: rnd() * 6, near: false });
  }

  // ---------- cars ----------
  const carG = (c, kind) => {
    const bus = kind === 'bus', L = bus ? 11 : kind === 'van' ? 4.9 : 4.4, W = bus ? 2.5 : 1.82, H = bus ? 2.9 : kind === 'van' ? 1.95 : 1.45, p = [], glass = '#26323a';
    if (bus) p.push([new THREE.BoxGeometry(W, H - 0.35, L), c, at(0, 0.35 + (H - 0.35) / 2, 0)], [new THREE.BoxGeometry(W + 0.02, 0.95, L - 0.6), glass, at(0, 2.05, 0)], [new THREE.BoxGeometry(W - 0.2, 1.15, L + 0.03), glass, at(0, 1.95, 0)], [new THREE.BoxGeometry(1.6, 0.25, L + 0.05), '#f6d25a', at(0, 2.75, 0)], [new THREE.BoxGeometry(1.8, 0.25, 3), '#e6e6e2', at(0, 3.0, -1)]);
    else {
      p.push([new THREE.BoxGeometry(W, 0.52, L, 1, 1, 1), c, at(0, 0.55, 0)], [new THREE.BoxGeometry(W - 0.12, 0.2, L - 0.3), c, at(0, 0.86, 0)]);
      const cab = new THREE.BoxGeometry(W - 0.14, H - 0.9, kind === 'van' ? 3.9 : 2.3), q = cab.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0) { q.setZ(i, q.getZ(i) * (kind === 'van' ? 0.92 : 0.7)); q.setX(i, q.getX(i) * 0.86); } cab.computeVertexNormals();
      p.push([cab, glass, at(0, 0.92 + (H - 0.9) / 2, kind === 'van' ? -0.3 : -0.18)], [new THREE.BoxGeometry(W - 0.42, 0.05, kind === 'van' ? 3.4 : 1.5), c, at(0, H + 0.03, kind === 'van' ? -0.3 : -0.18)]);
      if (kind === 'taxi') p.push([new THREE.BoxGeometry(0.6, 0.16, 0.2), '#ffe9a8', at(0, H + 0.13, -0.18)]);
    }
    for (const e of [-1, 1]) { p.push([new THREE.BoxGeometry(0.34, 0.14, 0.05), '#fff6d8', at(e * (W / 2 - 0.28), 0.72, L / 2 + 0.01)], [new THREE.BoxGeometry(0.34, 0.14, 0.05), '#c41e16', at(e * (W / 2 - 0.28), 0.74, -L / 2 - 0.01)]); for (const z of [L * 0.31, -L * 0.31]) p.push([new THREE.CylinderGeometry(bus ? 0.46 : 0.33, bus ? 0.46 : 0.33, 0.24, 14), '#1c1c1b', at(e * (W / 2 - 0.08), bus ? 0.46 : 0.33, z, 0, 0, Math.PI / 2)], [new THREE.CylinderGeometry(0.17, 0.17, 0.25, 10), '#b9bcba', at(e * (W / 2 - 0.07), bus ? 0.46 : 0.33, z, 0, 0, Math.PI / 2)]); }
    return join(p);
  };
  const kinds = [['#f3f3f0', 'car'], ['#22262b', 'car'], ['#8d9296', 'car'], ['#e8772e', 'taxi'], ['#2a62b8', 'bus'], ['#f0f0ec', 'van'], ['#4b9b4a', 'bus'], ['#b63128', 'car'], ['#d5d8d9', 'car']].map(([c, k]) => [carG(c, k), k]);
  const streets = geo.roads.filter((r) => r.kind !== 'rail' && r.pts.length > 1).map((r) => { const s = [0]; for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); return { r, s, len: s[s.length - 1] }; }).filter((q) => q.len > 45);
  const cars = Array.from({ length: low ? 22 : 46 }, (_, i) => { const [g, kind] = kinds[i % kinds.length], m = solid(g, gloss); m.visible = false; scene.add(m); return { m, kind, on: false, v: 0 }; });
  const LIFT = { tertiary: 0.07, secondary: 0.1, primary: 0.13, trunk: 0.16, motorway: 0.18 };
  const placeCar = (c, eye, first) => {
    for (let k = 0; k < 14; k++) {
      const q = streets[(Math.random() * streets.length) | 0], i = 1 + ((Math.random() * (q.r.pts.length - 1)) | 0), p = q.r.pts[i], d = Math.hypot(p[0] - eye.x, p[1] - eye.z);
      if (d > 420 || d < (first ? 25 : 150)) continue;
      c.q = q; c.s = q.s[i - 1]; c.v = c.top = (c.kind === 'bus' ? 8 : 10) + Math.random() * 4; c.two = q.r.kind === 'tertiary'; c.dir = c.two && Math.random() < 0.5 ? -1 : 1; c.off = c.two ? q.r.half * 0.47 * c.dir : (Math.random() < 0.5 ? -1 : 1) * q.r.half * 0.4; c.on = c.m.visible = true; return;
    }
  };

  // ---------- trains ----------
  const V = geo.viaduct, trainG = (() => { const p = [[new THREE.BoxGeometry(2.9, 2.5, 19.2), '#dfe3e1', at(0, 1.75, 0)], [new THREE.BoxGeometry(2.94, 0.42, 19.22), '#00a84d', at(0, 0.95, 0)], [new THREE.BoxGeometry(2.6, 0.3, 19), '#b7bcba', at(0, 3.1, 0)], [new THREE.BoxGeometry(2.4, 0.5, 18), '#2b2e2d', at(0, 0.3, 0)]]; for (let i = 0; i < 4; i++) { p.push([new THREE.BoxGeometry(2.96, 0.85, 2.7), '#2b3f49', at(0, 2.15, -7.2 + i * 4.8 + 0.1)], [new THREE.BoxGeometry(2.97, 1.95, 1.3), '#c3c9c6', at(0, 1.75, -4.9 + i * 4.8)]); } p.push([new THREE.BoxGeometry(2.3, 1.1, 19.24), '#1d2a31', at(0, 2.1, 0)]); return join(p); })();
  const trains = [1, -1].map((dir) => { const m = new THREE.InstancedMesh(trainG, gloss, 10); m.castShadow = true; m.frustumCulled = false; scene.add(m); return { m, dir, s: dir > 0 ? V.from + 300 : V.stops.guro + 260, v: 14, wait: 0 }; });

  // ---------- traffic lights on the commute ----------
  const lights = [];
  { let last = -99; for (let s = 40; s < P.length - 20; s += 3) { if (geo.pathDrop(s) > 0.05 || s - last < 45) continue; const a = P.at(s), b = P.at(s + 3); for (const r of geo.roads) { if (r.kind === 'rail') continue; let hit = false; for (let i = 1; i < r.pts.length && !hit; i++) { const [p, q] = [r.pts[i - 1], r.pts[i]], ex = q[0] - p[0], ez = q[1] - p[1], l = Math.hypot(ex, ez), c = Math.abs((ex * a.tx + ez * a.tz) / l), den = (b.x - a.x) * ez - (b.z - a.z) * ex; if (c > 0.6 || Math.abs(den) < 1e-6) continue; const t = ((p[0] - a.x) * ez - (p[1] - a.z) * ex) / den, u = ((p[0] - a.x) * (b.z - a.z) - (p[1] - a.z) * (b.x - a.x)) / den; hit = t >= 0 && t < 1 && u >= 0 && u <= 1; } if (hit) { lights.push({ s: s - r.half - 2.5, end: s + r.half + 2, x: a.x, z: a.z, half: r.half, green: true, t: lights.length * 6 }); last = s; break; } } } }
  const lens = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1 });
  for (const l of lights) {
    const g = new THREE.Group(), p = P.at(l.s + l.half * 2 + 3.5, 2.9), y = geo.street(p.x, p.z);
    g.add(solid(join([[new THREE.CylinderGeometry(0.07, 0.09, 5.2, 8), '#59615e', at(0, 2.6, 0)], [new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), '#59615e', at(-1.3, 5, 0, 0, 0, Math.PI / 2)], [new THREE.BoxGeometry(1.15, 0.42, 0.28), '#1f2422', at(-2.3, 5, 0)]]), flat));
    l.lens = ['#ff3b2f', '#ffc21a', '#35e07a'].map((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), lens(c)); m.position.set(-1.95 - i * 0.35, 5, 0.15); g.add(m); return m.material; });
    g.position.set(p.x, y, p.z); g.rotation.y = Math.atan2(-p.tx, -p.tz); scene.add(g);
    const c = P.at(l.s + 2.5 + l.half); const b = new Buf();
    for (let o = -2.1; o < 2.2; o += 0.85) { const e = [c.tx, c.tz], n = [-c.tz, c.tx], pt = (f, w) => { const x = c.x + e[0] * f + n[0] * (o + w), z = c.z + e[1] * f + n[1] * (o + w); return [x, geo.street(x, z) + 0.24, z]; }; b.quad(pt(-l.half, 0), pt(-l.half, 0.45), pt(l.half, 0.45), pt(l.half, 0), [0.95, 0.95, 0.92]); }
    scene.add(new THREE.Mesh(b.done(), flat));
  }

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
  let started = false;
  const life = {
    lights, finds, coins, people, trains, arch, trainNear: 0,
    reset() { for (const c of coins) c.got = false; started = false; },
    ring(b) { let n = 0; for (const p of people) if (p.g.visible && Math.hypot(p.g.position.x - b.x, p.g.position.z - b.z) < 22) { p.side = 1; n++; } return n; },
    update(dt, t, b, eye) {
      const ps = P.near(b.x, b.z)?.s ?? life.lastS ?? 0; life.lastS = ps;
      let bump = null;
      for (const p of people) {
        p.s += p.dir * p.v * dt;
        if (p.s < ps - 60 || p.s > ps + 330 || !started) { p.s = started ? ps + (p.s < ps ? 230 + Math.random() * 90 : -30 - Math.random() * 20) : ps + 18 + Math.random() * 300; p.side = 0; }
        const ok = p.s > 20 && p.s < P.length - 30; p.g.visible = ok; if (!ok) continue;
        const off = p.off + Math.sign(p.off) * p.side * 0.45, a = P.at(p.s, off), y = geo.surface(a.x, a.z, geo.pathY(p.s) + 0.3);
        if (p.side > 0) p.side = Math.max(0, p.side - dt * 0.12);
        const g = p.g; g.position.x += (a.x - g.position.x) * Math.min(1, dt * 5 + (started ? 0 : 1)); g.position.z += (a.z - g.position.z) * Math.min(1, dt * 5 + (started ? 0 : 1)); g.position.y = y;
        if (Math.hypot(a.x - g.position.x, a.z - g.position.z) > 8) g.position.set(a.x, y, a.z);
        g.rotation.y = Math.atan2(a.tx * p.dir, a.tz * p.dir);
        const w = Math.sin(t * p.v * 5 + p.phase) * 0.5; p.limbs[0][0].rotation.x = w; p.limbs[1][0].rotation.x = -w; p.limbs[0][1].rotation.x = -w * 0.8; p.limbs[1][1].rotation.x = w * 0.8;
        if (Math.hypot(g.position.x - b.x, g.position.z - b.z) < 0.62 && Math.abs(y - b.y) < 1.5) { if (!p.near && b.v > 1.2) bump = p; p.near = true; p.side = 1.2; } else p.near = false;
      }
      for (const l of lights) { l.t += dt; const c = l.t % 17, was = l.green; l.green = c < 9; const amber = c >= 9 && c < 10.5; if (was !== l.green || !l.init) l.init = true; l.lens[0].emissiveIntensity = !l.green && !amber ? 3 : 0.06; l.lens[1].emissiveIntensity = amber ? 3 : 0.06; l.lens[2].emissiveIntensity = l.green ? 3 : 0.06; }
      for (const c of cars) {
        if (!c.on) { placeCar(c, eye, !started); continue; }
        const q = c.q, dir = c.dir; c.s += c.v * dt;
        if (c.s >= q.len || Math.hypot(c.m.position.x - eye.x, c.m.position.z - eye.z) > 480 && started && c.seen) { c.on = c.m.visible = c.seen = false; continue; }
        const s = dir > 0 ? c.s : q.len - c.s; let i = 1; while (i < q.s.length - 1 && q.s[i] < s) i++;
        const a = q.r.pts[i - 1], e = q.r.pts[i], l = q.s[i] - q.s[i - 1] || 1, f = (s - q.s[i - 1]) / l, tx = (e[0] - a[0]) / l, tz = (e[1] - a[1]) / l, x = a[0] + (e[0] - a[0]) * f - tz * c.off, z = a[1] + (e[1] - a[1]) * f + tx * c.off;
        const y = geo.street(x, z) + LIFT[q.r.kind]; c.m.position.set(x, y, z); const h = Math.atan2(tx * dir, tz * dir); let dh = h - c.m.rotation.y; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); c.m.rotation.y += c.seen ? dh * Math.min(1, dt * 5) : dh; c.seen = true;
        let stop = false; const dx = b.x - x, dz = b.z - z, ahead = dx * tx * dir + dz * tz * dir;
        if (Math.abs(y - b.y) < 2 && ahead > -1 && ahead < 13 && Math.abs(-dx * tz + dz * tx) < 2.4) stop = true;
        for (const li of lights) if (li.green) { const lx = li.x - x, lz = li.z - z, g = lx * tx * dir + lz * tz * dir; if (g > 4 && g < 16 && Math.abs(-lx * tz + lz * tx) < 9) stop = true; }
        for (const o of cars) if (o !== c && o.on) { const ox = o.m.position.x - x, oz = o.m.position.z - z, g = ox * tx * dir + oz * tz * dir; if (g > 0 && g < (o.kind === 'bus' || c.kind === 'bus' ? 13 : 8) && Math.abs(-ox * tz + oz * tx) < 1.4) stop = true; }
        c.v += ((stop ? 0 : c.top) - c.v) * Math.min(1, dt * (stop ? 3.5 : 0.8)); if (c.v < 0.05) c.v = 0;
        if (Math.abs(y - b.y) < 1.5 && Math.abs(ahead) < (c.kind === 'bus' ? 5.9 : 2.6) && Math.abs(-dx * tz + dz * tx) < 1.45 && (b.v > 1 || c.v > 1)) bump = c;
      }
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
      petals.visible = !world.wetness; if (petals.visible) { pet.forEach((p, i) => { p[0] += dt * (0.5 + Math.sin(t + p[3]) * 0.4); p[1] -= dt * 0.45; p[2] += dt * 0.25; if (p[1] < 0) p[1] += 7; const w = (v, c) => ((((v - c) % 24) + 36) % 24) - 12 + c; E.set(t * 1.7 + p[3], p[3] + t, p[3]); petals.setMatrixAt(i, M.compose(T.set(w(p[0], eye.x), eye.y - 2.6 + p[1], w(p[2], eye.z)), Q.setFromEuler(E), S)); }); petals.instanceMatrix.needsUpdate = true; }
      started = true;
      return { bump, coins: got, found };
    },
  };
  return life;
}
