// The boy and his bicycle. The bike faces +z, +x is its left side. Legs and arms follow pedals and handlebar.
import * as THREE from 'three';
import { join, at } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const tube = (a, b, r, r2 = r) => { const d = b.clone().sub(a); return [new THREE.CylinderGeometry(r2, r, d.length(), 9), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1))]; };

export function createRider() {
  const root = new THREE.Group(), lean = new THREE.Group(), bike = new THREE.Group();
  root.add(lean); lean.add(bike);
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25 }), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = true; parent.add(o); return o; };
  const REAR = V(0, 0.34, -0.47), BB = V(0, 0.29, -0.04), SEAT = V(0, 0.84, -0.25), HEADT = V(0, 0.86, 0.36), HEADB = V(0, 0.68, 0.42), FRONT = V(0, 0.34, 0.58), TEAL = '#0f8f74';
  const side = (v, x) => v.clone().setX(x);
  const frame = [[tube(BB, SEAT, 0.02), TEAL], [tube(BB, HEADB, 0.026), TEAL], [tube(SEAT.clone().lerp(BB, 0.18), HEADT, 0.022), TEAL], [tube(HEADB, HEADT, 0.027), TEAL]];
  for (const x of [-0.055, 0.055]) frame.push([tube(side(BB, x * 0.5), side(REAR, x), 0.012), TEAL], [tube(side(SEAT, x * 0.3), side(REAR, x), 0.01), TEAL]);
  const parts = frame.map(([[g, m], c]) => [g, c, m]);
  parts.push([new THREE.SphereGeometry(0.13, 14, 8), '#26211e', at(0, 0.875, -0.27, 0, 0, 0, 0.72, 0.3, 1.05)], [new THREE.CylinderGeometry(0.085, 0.085, 0.014, 20), '#c9ccc9', at(-0.05, 0.29, -0.04, 0, 0, Math.PI / 2)]);
  for (const y of [0.35, 0.235]) parts.push([...((t) => [t[0], '#4a4b4a', t[1]])(tube(V(-0.05, y, -0.04), V(-0.05, y === 0.35 ? 0.38 : 0.3, -0.47), 0.006))]);
  parts.push([new THREE.TorusGeometry(0.375, 0.014, 5, 24, 2.2), '#d9dcda', at(0, 0.34, -0.47, 0, Math.PI / 2, 0.75, 1, 1, 3)]);
  parts.push([new THREE.BoxGeometry(0.06, 0.04, 0.02), '#d8281e', at(0, 0.74, -0.42)]);
  mesh(join(parts), paint, bike);

  const wheel = () => { const p = [[new THREE.TorusGeometry(0.325, 0.02, 8, 36), '#20211f', at(0, 0, 0, 0, Math.PI / 2, 0)], [new THREE.TorusGeometry(0.3, 0.009, 6, 36), '#cfd2d0', at(0, 0, 0, 0, Math.PI / 2, 0)], [new THREE.CylinderGeometry(0.022, 0.022, 0.1, 10), '#b8bbb9', at(0, 0, 0, 0, 0, Math.PI / 2)]]; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, [g, m] = tube(V(i % 2 ? 0.03 : -0.03, 0, 0), V(0, Math.sin(a) * 0.3, Math.cos(a) * 0.3), 0.0022); p.push([g, '#c5c8c6', m]); } return join(p); };
  const back = mesh(wheel(), paint, bike); back.position.copy(REAR);
  const steer = new THREE.Group(); steer.position.copy(HEADB); bike.add(steer);
  const rel = (v) => v.clone().sub(HEADB), fork = [];
  for (const x of [-0.06, 0.06]) fork.push([...((t) => [t[0], '#e3e5e2', t[1]])(tube(V(x, 0, 0), side(rel(FRONT), x), 0.013))]);
  const STEM = V(0, 1.03, 0.33), GRIP = [V(0.27, 1.06, 0.24), V(-0.27, 1.06, 0.24)];
  for (const [a, b, r, c] of [[HEADT, STEM, 0.016, '#c9ccc9'], [STEM, V(0.14, 1.07, 0.33), 0.012, '#c9ccc9'], [STEM, V(-0.14, 1.07, 0.33), 0.012, '#c9ccc9'], [V(0.14, 1.07, 0.33), V(0.3, 1.06, 0.2), 0.012, '#c9ccc9'], [V(-0.14, 1.07, 0.33), V(-0.3, 1.06, 0.2), 0.012, '#c9ccc9'], [GRIP[0], V(0.31, 1.06, 0.19), 0.018, '#2a2a28'], [GRIP[1], V(-0.31, 1.06, 0.19), 0.018, '#2a2a28']]) { const [g, m] = tube(rel(a), rel(b), r); fork.push([g, c, m]); }
  // basket and lamp
  for (const y of [0.8, 0.9, 1.0]) fork.push([new THREE.TorusGeometry(0.17, 0.006, 4, 4), '#e9ebe8', at(0, y - HEADB.y, 0.59 - HEADB.z, Math.PI / 2, 0, Math.PI / 4, 1, 0.8 + (y - 0.8), 1)]);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, sx = Math.max(-1, Math.min(1, Math.cos(a) * 1.4)), sz = Math.max(-1, Math.min(1, Math.sin(a) * 1.4)), [g, m] = tube(V(sx * 0.1, 0.1, 0.17 + sz * 0.085), V(sx * 0.125, 0.33, 0.17 + sz * 0.12), 0.0035); fork.push([g, '#e9ebe8', m]); }
  mesh(join(fork), paint, steer);
  const cups = new THREE.Group(); cups.position.copy(rel(V(0, 0.8, 0.59))); steer.add(cups);
  for (const [x, z] of [[-0.05, -0.04], [0.05, -0.04], [-0.05, 0.05], [0.05, 0.05]]) mesh(join([[new THREE.CylinderGeometry(0.04, 0.03, 0.15, 12), '#6b4326', at(0, 0.1, 0)], [new THREE.CylinderGeometry(0.043, 0.043, 0.012, 12), '#f7f7f4', at(0, 0.18, 0)], [new THREE.CylinderGeometry(0.004, 0.004, 0.13, 5), '#0a7d4b', at(0.01, 0.24, 0, 0, 0, 0.15)]]), cloth, cups).position.set(x, 0, z);
  cups.visible = false;
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff2cf', emissiveIntensity: 0 });
  const lamp = mesh(new THREE.SphereGeometry(0.032, 10, 8), lampMat, steer); lamp.position.copy(rel(V(0, 0.76, 0.52)));
  const beam = new THREE.SpotLight('#ffeec9', 0, 34, 0.42, 0.7, 1.3); beam.position.copy(rel(V(0, 1.0, 0.72))); beam.target.position.copy(rel(V(0, -0.6, 9))); steer.add(beam, beam.target);
  const front = mesh(wheel(), paint, steer); front.position.copy(rel(FRONT));
  const cranks = new THREE.Group(); cranks.position.copy(BB); bike.add(cranks);
  { const p = []; for (const e of [1, -1]) { const [g, m] = tube(V(e * 0.075, 0, 0), V(e * 0.085, -0.165 * e, 0), 0.011); p.push([g, '#c9ccc9', m]); } mesh(join(p), paint, cranks); }
  const pedals = [0, 1].map(() => mesh(new THREE.BoxGeometry(0.1, 0.02, 0.09), new THREE.MeshStandardMaterial({ color: '#2a2b29' }), bike));

  // ---------- the boy ----------
  const boy = new THREE.Group(); bike.add(boy);
  const SKIN = '#e8b791', COAT = '#f0b323', JEANS = '#3b5478', SHOE = '#f4f2ec', HAIR = '#1d1815';
  const upper = new THREE.Group(); boy.add(upper);
  const torso = [[new THREE.CapsuleGeometry(0.135, 0.25, 6, 14), COAT, at(0, 0.25, 0, 0, 0, 0, 1.12, 1, 0.82)], [new THREE.CapsuleGeometry(0.1, 0.17, 5, 12), COAT, at(0, 0.41, -0.005, 0, 0, Math.PI / 2, 0.95, 1, 0.95)], [new THREE.TorusGeometry(0.078, 0.036, 8, 14), '#dc9d12', at(0, 0.5, -0.015, 1.25)], [new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10), SKIN, at(0, 0.53, 0.005)], [new THREE.TorusGeometry(0.132, 0.022, 7, 18), '#dc9d12', at(0, 0.1, 0, Math.PI / 2, 0, 0, 1.12, 0.85, 1)]];
  // backpack
  torso.push([new THREE.BoxGeometry(0.27, 0.36, 0.13, 2, 2, 2), '#2f5d50', at(0, 0.3, -0.17, 0.06)], [new THREE.CapsuleGeometry(0.066, 0.14, 4, 10), '#2f5d50', at(0, 0.475, -0.17, 0, 0, Math.PI / 2)], [new THREE.BoxGeometry(0.2, 0.15, 0.05), '#3d7565', at(0, 0.22, -0.25, 0.06)], [new THREE.BoxGeometry(0.21, 0.015, 0.055), '#f4efe0', at(0, 0.3, -0.252, 0.06)]);
  for (const x of [-0.1, 0.1]) torso.push([new THREE.TorusGeometry(0.15, 0.017, 5, 14, 3.2), '#2f5d50', at(x, 0.32, -0.04, 0, Math.PI / 2, -1.6, 1, 1.05, 1)]);
  const torsoG = join(torso); mesh(torsoG, cloth, upper);
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.02); upper.add(head);
  const face = [[new THREE.SphereGeometry(0.118, 22, 16), SKIN, at(0, 0, 0, 0, 0, 0, 0.94, 1.08, 1)], [new THREE.SphereGeometry(0.018, 8, 6), '#e0a783', at(0, -0.015, 0.119)], [new THREE.SphereGeometry(0.127, 20, 12, 0, 6.3, 0, 1.75), HAIR, at(0, 0.012, -0.014, -0.35)], [new THREE.SphereGeometry(0.05, 10, 8), HAIR, at(0, -0.055, -0.085, 0, 0, 0, 1.6, 1.1, 0.8)]];
  for (const e of [-1, 1]) face.push([new THREE.SphereGeometry(0.013, 8, 6), '#1b1512', at(e * 0.042, 0.012, 0.106, 0, 0, 0, 1, 1.35, 0.6)], [new THREE.BoxGeometry(0.036, 0.007, 0.01), HAIR, at(e * 0.043, 0.042, 0.108, 0, e * 0.3, -e * 0.08)], [new THREE.SphereGeometry(0.026, 8, 6), SKIN, at(e * 0.112, -0.005, -0.005, 0, 0, 0, 0.5, 1.1, 0.9)], [new THREE.SphereGeometry(0.02, 8, 6), '#eea58b', at(e * 0.062, -0.034, 0.094, 0, 0, 0, 1, 0.6, 0.35)]);
  face.push([new THREE.TorusGeometry(0.022, 0.0045, 5, 10, 2.6), '#a8503f', at(0, -0.047, 0.107, 0, 0, Math.PI + 0.27)]);
  // helmet
  face.push([new THREE.SphereGeometry(0.147, 22, 12, 0, 6.3, 0, 1.42), '#f7f6f1', at(0, 0.03, -0.008, -0.12, 0, 0, 0.95, 0.98, 1.14)]);
  for (const x of [-0.052, 0, 0.052]) face.push([new THREE.TorusGeometry(0.15, 0.009, 5, 18, 2.2), TEAL, at(x, 0.026, -0.008, 0, Math.PI / 2, 0.47, 1.13, 0.98 - Math.abs(x) * 1.2, 1)]);
  const headG = join(face); mesh(headG, cloth, head);
  const limb = (r1, r2, len, color, knob) => mesh(join([[new THREE.CylinderGeometry(r1, r2, len, 10), color, at(0, len / 2, 0, Math.PI)], [new THREE.SphereGeometry(r1, 10, 8), color], ...(knob ? [[new THREE.SphereGeometry(knob, 10, 8), color, at(0, len, 0)]] : [])]), cloth, boy);
  const L1 = 0.41, L2 = 0.41, A1 = 0.27, A2 = 0.26;
  const legs = [1, -1].map((e) => ({ e, hip: V(e * 0.085, 0.9, -0.22), a: limb(0.078, 0.056, L1, JEANS, 0.056), b: limb(0.056, 0.04, L2, JEANS), foot: mesh(join([[new THREE.CapsuleGeometry(0.042, 0.13, 5, 10), SHOE, at(0, 0.035, 0.045, Math.PI / 2, 0, 0, 0.95, 1, 0.85)], [new THREE.BoxGeometry(0.082, 0.022, 0.22), '#c9562f', at(0, -0.002, 0.045)]]), cloth, boy) }));
  const arms = [1, -1].map((e) => ({ e, a: limb(0.057, 0.046, A1, COAT, 0.046), b: limb(0.046, 0.034, A2, COAT), hand: mesh(new THREE.SphereGeometry(0.036, 10, 8).scale(0.9, 0.8, 1.25), new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.8 }), boy) }));
  mesh(new THREE.SphereGeometry(0.135, 14, 10).scale(1.12, 0.72, 0.95).translate(0, 0.93, -0.235), new THREE.MeshStandardMaterial({ color: JEANS, roughness: 0.9 }), boy);
  const q = new THREE.Quaternion(), d = V(0, 0, 0), mid = V(0, 0, 0), pole = V(0, 0, 0);
  const aim = (o, from, to) => { o.position.copy(from); o.quaternion.copy(q.setFromUnitVectors(UP, d.copy(to).sub(from).normalize())); };
  const bend = (from, to, l1, l2, toward) => { d.copy(to).sub(from); const l = Math.min(d.length(), l1 + l2 - 0.002); d.normalize(); const c = (l1 * l1 + l * l - l2 * l2) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - c * c)); pole.copy(toward).addScaledVector(d, -toward.dot(d)).normalize(); return mid.copy(from).addScaledVector(d, c).addScaledVector(pole, h).clone(); };

  let fall = 0;
  const grip = V(0, 0, 0), ankle = V(0, 0, 0), sh = V(0, 0, 0);
  return {
    root, cups, head, look: { torso: torsoG, head: headG, coat: COAT, trousers: JEANS, skin: SKIN, shoe: SHOE },
    update(b, dt, t, { lights = 0, first = false, wave = 0, mounted = true } = {}) {
      root.position.set(b.x, b.y, b.z); root.rotation.set(0, b.heading, 0);
      const rest = b.down ? 1.42 : mounted ? 0 : 0.13; fall += (rest - fall) * Math.min(1, dt * 7); lean.rotation.set(-b.pitch, 0, b.lean * 0.95 * (mounted ? 1 : 0) + fall); lean.position.y = b.down ? 0.06 : 0;
      back.rotation.x = front.rotation.x = b.wheel; steer.rotation.y = -b.steer * 0.55 / (1 + Math.abs(b.v) * 0.22);
      cranks.rotation.x = b.crank; lampMat.emissiveIntensity = lights * 5; beam.intensity = b.down ? 0 : lights * 90;
      const idle = Math.abs(b.v) < 0.25, stand = b.energy < 1 && b.v > 8.4 ? 1 : 0;
      upper.position.set(0, 0.95 + stand * 0.09 + Math.sin(t * 2.2) * 0.003, -0.215 + stand * 0.12);
      upper.rotation.x = 0.27 + stand * 0.24 + Math.min(0.1, b.v * 0.008); upper.rotation.z = Math.sin(b.crank) * 0.02 * (1 + stand * 3); upper.updateMatrix();
      head.rotation.set(-upper.rotation.x * 0.8 + (idle ? Math.sin(t * 0.7) * 0.05 : 0), -b.steer * 0.35 + (idle ? Math.sin(t * 0.5) * 0.35 : 0), 0);
      legs.forEach((g, i) => {
        const a = b.crank + (g.e > 0 ? 0 : Math.PI), py = BB.y - Math.cos(a) * 0.165, pz = BB.z - Math.sin(a) * 0.165;
        pedals[i].position.set(g.e * 0.125, py, pz);
        const down = idle && g.e > 0;
        if (down) ankle.set(0.2, 0.09, 0.0); else ankle.set(g.e * 0.12, py + 0.075, pz - 0.035);
        const hip = g.hip.clone(); hip.y += stand * 0.09; hip.z += stand * 0.12;
        const knee = bend(hip, ankle, L1, L2, V(g.e * (down ? 0.25 : 0.1), 0.2, 1));
        aim(g.a, hip, knee); aim(g.b, knee, ankle);
        g.foot.position.set(ankle.x, ankle.y - 0.06, ankle.z); g.foot.rotation.set(down ? 0 : Math.sin(a) * 0.22 + 0.08, g.e * 0.08, 0);
      });
      steer.updateMatrix();
      arms.forEach((g, i) => {
        sh.set(g.e * 0.17, 0.415, 0.01).applyMatrix4(upper.matrix);
        grip.copy(GRIP[i]).sub(HEADB).applyMatrix4(steer.matrix); grip.y += 0.018;
        if (wave > 0 && g.e < 0) grip.set(-0.34, 1.6 + Math.sin(t * 9) * 0.02, 0.05 + Math.sin(t * 9) * 0.08);
        const elbow = bend(sh, grip, A1, A2, V(g.e * 0.75, -0.75, -0.25));
        aim(g.a, sh, elbow); aim(g.b, elbow, grip); g.hand.position.copy(grip);
      });
      boy.visible = mounted; if (!mounted) return; head.visible = !first; upper.visible = !first;
    },
  };
}
