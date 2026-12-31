// Small helpers for building meshes and painting textures.
import * as THREE from 'three';

/** Collects quads and triangles, then becomes one mesh geometry. */
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, col = [1, 1, 1], uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0];
    const l = Math.hypot(x, y, z) || 1, k = this.p.length / 3;
    x /= l; y /= l; z /= l;
    this.p.push(...a, ...b, ...c, ...d);
    for (let q = 0; q < 4; q++) { this.n.push(x, y, z); this.c.push(...col); }
    this.u.push(...uv);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** A box turned by angle a around y. x, y, z is the middle of its floor. */
  box(x, y, z, w, h, l, a = 0, col = [1, 1, 1], bottom = false) {
    const c = Math.cos(a), s = Math.sin(a), q = (u, t, v) => [x + u * c - v * s, y + t, z + u * s + v * c];
    const k = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]];
    for (let i = 0; i < 4; i++) { const m = k[i], o = k[(i + 1) % 4]; this.quad(q(o[0], 0, o[1]), q(m[0], 0, m[1]), q(m[0], h, m[1]), q(o[0], h, o[1]), col); }
    this.quad(q(...[k[0][0], h, k[0][1]]), q(k[3][0], h, k[3][1]), q(k[2][0], h, k[2][1]), q(k[1][0], h, k[1][1]), col);
    if (bottom) this.quad(q(k[0][0], 0, k[0][1]), q(k[1][0], 0, k[1][1]), q(k[2][0], 0, k[2][1]), q(k[3][0], 0, k[3][1]), col);
  }
  get empty() { return !this.i.length; }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
}

/** Joins [geometry, color, matrix] parts into one geometry with vertex colours. */
export function join(parts) {
  const p = [], n = [], c = [], u = [], col = new THREE.Color();
  for (const [geometry, color, matrix] of parts) {
    const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone());
    if (matrix) g.applyMatrix4(matrix);
    col.set(color);
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) { c.push(col.r, col.g, col.b); u.push(0, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  return g;
}
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

export function random(seed) { let s = seed * 48271 % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

export function paint(w, h, draw, { repeat = true, color = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function speckle(g, w, h, n, tones, size = 2) {
  const r = random(n + w);
  for (let i = 0; i < n; i++) { g.fillStyle = tones[(r() * tones.length) | 0]; g.globalAlpha = 0.05 + r() * 0.16; g.fillRect(r() * w, r() * h, 1 + r() * size, 1 + r() * size); }
  g.globalAlpha = 1;
}
