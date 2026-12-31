// A person with hips, knees, shoulders and elbows, and the poses for walking, fighting, falling and getting up.
// Faces +z, +x is the left side. Used for the boy on foot and for everybody in the street.
import * as THREE from 'three';
import { join, at } from './kit.js';

const mix = (a, b, k) => a + (b - a) * k, soft = (u) => u * u * (3 - 2 * u);
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 9), ball = (r) => new THREE.SphereGeometry(r, 10, 8);

export function createHuman({ coat = '#2c5b8a', trousers = '#2f3a4a', hair = '#1c1613', skin = '#e6b690', shoe = '#efeee9', cap = false, torso = null, head = null, tall = 1 } = {}) {
  const g = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Group();
  g.add(tilt); tilt.add(body); g.scale.setScalar(tall);
  const mesh = (geometry, parent) => { const m = new THREE.Mesh(geometry, cloth); m.castShadow = true; parent.add(m); return m; };
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
  body.position.y = 0.9;
  mesh(torso ?? join([[new THREE.CapsuleGeometry(0.15, 0.24, 6, 14), coat, at(0, 0.26, 0, 0, 0, 0, 1.12, 1, 0.78)], [new THREE.CapsuleGeometry(0.095, 0.2, 5, 12), coat, at(0, 0.41, 0, 0, 0, Math.PI / 2)], [cyl(0.045, 0.05, 0.12), skin, at(0, 0.53, 0)]]), body);
  mesh(new THREE.SphereGeometry(0.15, 12, 8).scale(1.05, 0.75, 0.85), body).geometry = join([[new THREE.SphereGeometry(0.15, 12, 8), trousers, at(0, 0.02, 0, 0, 0, 0, 1.05, 0.8, 0.85)]]);
  const neck = joint(body, 0, 0.66, 0.01), face = [[new THREE.SphereGeometry(0.115, 16, 12), skin, at(0, 0, 0, 0, 0, 0, 0.94, 1.1, 1)], [new THREE.SphereGeometry(0.126, 14, 9, 0, 6.3, 0, 1.75), hair, at(0, 0.014, -0.014, -0.33)], [ball(0.017), skin, at(0, -0.012, 0.115)]];
  for (const e of [-1, 1]) face.push([ball(0.012), '#1b1512', at(e * 0.041, 0.012, 0.103)], [ball(0.024), skin, at(e * 0.108, -0.005, 0, 0, 0, 0, 0.5, 1.1, 0.9)]);
  if (cap) face.push([new THREE.SphereGeometry(0.132, 14, 7, 0, 6.3, 0, 1.4), coat, at(0, 0.03, -0.004)], [cyl(0.1, 0.1, 0.02), coat, at(0, 0.055, 0.1)]);
  mesh(head ?? join(face), neck);
  const arms = [1, -1].map((e) => { const a = joint(body, e * 0.185, 0.42, 0), b = joint(a, 0, -0.27, 0); mesh(join([[cyl(0.054, 0.045, 0.27), coat, at(0, -0.135, 0)], [ball(0.058), coat], [ball(0.046), coat, at(0, -0.27, 0)]]), a); mesh(join([[cyl(0.044, 0.034, 0.24), coat, at(0, -0.12, 0)], [ball(0.042), skin, at(0, -0.27, 0.005, 0, 0, 0, 0.9, 1.2, 1)]]), b); return [a, b]; });
  const legs = [1, -1].map((e) => { const a = joint(tilt, e * 0.09, 0.9, 0), b = joint(a, 0, -0.42, 0); mesh(join([[cyl(0.08, 0.058, 0.42), trousers, at(0, -0.21, 0)], [ball(0.08), trousers], [ball(0.058), trousers, at(0, -0.42, 0)]]), a); mesh(join([[cyl(0.056, 0.042, 0.4), trousers, at(0, -0.2, 0)], [new THREE.CapsuleGeometry(0.044, 0.13, 4, 9), shoe, at(0, -0.44, 0.045, Math.PI / 2, 0, 0, 0.95, 1, 0.9)]]), b); return [a, b]; });

  // tilt, lift, lean, twist, look | arm L: swing, out, elbow | arm R | leg L: swing, knee | leg R
  const now = new Float32Array(15), want = new Float32Array(15);
  const set = (...v) => want.set(v);
  const poses = {
    idle: (t) => set(0, 0, 0.02, 0, Math.sin(t * 0.6) * 0.3, 0.03, 0.09, -0.14, 0.03, -0.09, -0.14, 0, 0.03, 0, 0.03),
    walk: (phase, amount) => { const s = Math.sin(phase), c = Math.cos(phase), a = amount; set(0, -0.012 * a * (1 + Math.cos(phase * 2)), 0.03 + a * 0.12, -s * 0.12 * a, 0, s * 0.62 * a, 0.09, -0.2 - 0.75 * Math.max(0, a - 0.7), -s * 0.62 * a, -0.09, -0.2 - 0.75 * Math.max(0, a - 0.7), -s * 0.6 * a, 0.08 + Math.max(0, c) * 0.95 * a, s * 0.6 * a, 0.08 + Math.max(0, -c) * 0.95 * a); },
    guard: (t) => set(0, -0.03, 0.14, 0.25, -0.2, -1.05, 0.12, -1.75 + Math.sin(t * 7) * 0.06, -1.0, -0.12, -1.85, -0.3, 0.35, 0.28, 0.32),
    punch: (left, u) => { const k = u < 0.3 ? -0.35 * (u / 0.3) : u < 0.5 ? mix(-0.35, 1, (u - 0.3) / 0.2) : 1 - (u - 0.5) / 0.5, p = Math.max(0, k), e = left ? 1 : -1, hit = [mix(-1.0, -1.55, p), 0.05 * e, mix(-1.9, -0.05, p)], keep = [-1.0, -0.14 * e, -1.9]; set(0, -0.03, 0.12 + p * 0.16, -e * k * 0.6, e * k * 0.4, ...(left ? hit : keep), ...(left ? keep : hit), -0.35 - p * 0.15, 0.4, 0.35, 0.25); },
    hurt: () => set(-0.12, 0, -0.22, 0.4, 0.5, -0.5, 0.5, -0.9, -0.4, -0.5, -0.9, -0.15, 0.3, 0.2, 0.35),
    fly: (front, t) => set(front * 1.0, 0.1, 0.15, 0, 0, -2.2 + Math.sin(t * 14) * 0.4, 0.7, -0.4, -2.0 + Math.cos(t * 13) * 0.4, -0.7, -0.5, -0.5 + Math.sin(t * 12) * 0.3, 0.7, 0.3, 0.9),
    down: (front) => set((front * Math.PI) / 2, 0.15, 0, 0.1, 0.4, front > 0 ? -2.3 : -0.3, 0.75, -0.7, front > 0 ? -1.9 : 0.1, -0.95, -0.4, 0.12, 0.25, -0.25, 0.75),
    rise: (front, u) => { const k = 1 - soft(u), m = Math.sin(u * Math.PI); set((front * Math.PI * k) / 2, 0.15 * k - m * 0.16, m * 0.9, 0, 0, -0.9 * m, 0.25, -0.5 * m, -0.9 * m, -0.25, -0.5 * m, -1.35 * m, 1.7 * m, -0.5 * m, 1.6 * m); },
    grab: () => set(0, 0, 0.35, 0, 0, -1.35, 0.1, -0.35, -1.35, -0.1, -0.35, -0.3, 0.3, 0.25, 0.2),
    sit: () => set(0, -0.35, -0.1, 0, 0, -1.2, 0.05, -0.4, -1.2, -0.05, -0.4, -1.5, 1.2, -1.5, 1.2),
  };
  // Points of the body with their thickness: whatever is lowest rests on the ground
  const feel = [[neck, 0, 0, 0, 0.13], [body, 0, 0.36, 0, 0.17], [body, 0, 0.02, 0, 0.14], ...[0, 1].flatMap((i) => [[arms[i][1], 0, 0, 0, 0.05], [arms[i][1], 0, -0.28, 0, 0.055], [legs[i][1], 0, 0, 0, 0.06], [legs[i][1], 0, -0.44, -0.07, 0.05], [legs[i][1], 0, -0.44, 0.15, 0.05]])], v = new THREE.Vector3();
  let rest = 0;
  /** Lifts the body so that it lies on the ground. ground(x, z) gives the height there. */
  const settle = (ground, lie) => {
    tilt.position.y -= rest; g.updateMatrixWorld(true); let low = 1e9; for (const [o, x, y, z, r] of feel) { v.set(x, y, z).applyMatrix4(o.matrixWorld); low = Math.min(low, v.y - r * tall - ground(v.x, v.z)); }
    rest = lie ? -low / tall : Math.max(0, -low / tall); tilt.position.y += rest;
  };
  return {
    g, settle,
    pose(name, dt, a, b) {
      poses[name](a, b);
      const k = name === 'punch' || name === 'rise' ? Math.min(1, dt * 30) : Math.min(1, dt * 13);
      for (let i = 0; i < 15; i++) now[i] = mix(now[i], want[i], k);
      const [ti, up, le, tw, lo, a1, a2, a3, b1, b2, b3, l1, l2, r1, r2] = now;
      tilt.rotation.x = ti; tilt.position.y = up; rest = 0; body.rotation.set(le, tw, 0, 'YXZ'); neck.rotation.set(-le * 0.7, lo, 0);
      arms[0][0].rotation.set(a1, 0, a2); arms[0][1].rotation.x = a3; arms[1][0].rotation.set(b1, 0, b2); arms[1][1].rotation.x = b3;
      legs[0][0].rotation.x = l1; legs[0][1].rotation.x = l2; legs[1][0].rotation.x = r1; legs[1][1].rotation.x = r2;
    },
  };
}
