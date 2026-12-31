// The map: ground, streams, streets and the surfaces a wheel can stand on. No drawing here.
// Units are metres. +x is east, +z is south, y is up.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);

/** A line of points with fast "what is the nearest place on it" questions. */
export class Line {
  constructor(flat, reach) {
    this.p = [];
    for (let i = 0; i < flat.length; i += 2) this.p.push([flat[i], flat[i + 1]]);
    this.s = [0];
    for (let i = 1; i < this.p.length; i++)
      this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]));
    this.length = this.s[this.s.length - 1];
    this.reach = reach;
    this.cells = new Map();
    for (let i = 0; i < this.p.length - 1; i++) {
      const [a, b] = [this.p[i], this.p[i + 1]];
      for (let x = Math.floor((Math.min(a[0], b[0]) - reach) / 64); x <= (Math.max(a[0], b[0]) + reach) / 64; x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - reach) / 64); z <= (Math.max(a[1], b[1]) + reach) / 64; z++) {
          const k = x * 10000 + z;
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(i);
        }
    }
  }
  /** { d: distance, positive on the right side; s: metres along the line }, or null when out of reach. */
  near(x, z) {
    const list = this.cells.get(Math.floor(x / 64) * 10000 + Math.floor(z / 64));
    if (!list) return null;
    let best = this.reach * this.reach, hit = -1, hs = 0, side = 1;
    for (const i of list) {
      const a = this.p[i], b = this.p[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], l = this.s[i + 1] - this.s[i];
      const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (l * l), 0, 1);
      const dx = x - a[0] - ex * t, dz = z - a[1] - ez * t, d = dx * dx + dz * dz;
      if (d < best) { best = d; hit = i; hs = this.s[i] + l * t; side = dx * -ez + dz * ex >= 0 ? 1 : -1; }
    }
    return hit < 0 ? null : { d: Math.sqrt(best) * side, s: hs };
  }
  /** Point, direction and right-hand side at s metres. */
  at(s, off = 0) {
    s = clamp(s, 0, this.length);
    let a = 0, b = this.s.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (this.s[m] <= s) a = m; else b = m; }
    const p = this.p[a], q = this.p[b], l = this.s[b] - this.s[a] || 1, t = (s - this.s[a]) / l;
    const tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l;
    return { x: p[0] + (q[0] - p[0]) * t - tz * off, z: p[1] + (q[1] - p[1]) * t + tx * off, tx, tz, i: a, t };
  }
}

export const HALF = { motorway: 8, trunk: 7, primary: 6.5, secondary: 5.5, tertiary: 4.5, rail: 2.2 };
/** How high each kind of street is drawn above the ground. Wheels and shoes stand on the same height. */
export const LIFT = { rail: 0.35, tertiary: 0.07, secondary: 0.1, primary: 0.13, trunk: 0.16, motorway: 0.18 };
export const DEPTH = 5; // how far the stream paths lie below the streets

export function createGeo(data) {
  const g = data.ground;
  const street = (x, z) => {
    const u = clamp((x - g.x0) / g.step, 0, g.nx - 1.001), v = clamp((z - g.z0) / g.step, 0, g.nz - 1.001);
    const i = u | 0, j = v | 0, f = u - i, k = v - j, h = g.h, n = g.nx;
    return (h[j * n + i] * (1 - f) + h[j * n + i + 1] * f) * (1 - k) + (h[j * n + n + i] * (1 - f) + h[j * n + n + i + 1] * f) * k;
  };
  const dorim = new Line(data.dorim, 60), anyang = new Line(data.anyang, 130);
  const flat = [], drop = [];
  for (let i = 0; i < data.path.length; i += 3) { flat.push(data.path[i], data.path[i + 1]); drop.push(data.path[i + 2]); }
  const path = new Line(flat, 40);

  /** How far the ground lies below the street here, because of a stream. */
  const depth = (x, z) => {
    let deep = 0;
    const a = dorim.near(x, z);
    if (a) { const d = Math.abs(a.d); deep = DEPTH * (1 - ramp(d, 17, 20.5)) + 1.2 * (1 - ramp(d, 8, 10)); }
    const b = anyang.near(x, z);
    if (b) {
      const d = Math.abs(b.d);
      const bank = b.d > 0 ? ramp(d, 62, 80) : ramp(d, 38, 50);
      deep = Math.max(deep, DEPTH * (1 - bank) + 1.2 * (1 - ramp(d, 31, 35)));
    }
    return deep;
  };
  const terrain = (x, z) => street(x, z) - depth(x, z);
  const pathDrop = (s) => { const a = path.at(s); return drop[a.i] + (drop[Math.min(a.i + 1, drop.length - 1)] - drop[a.i]) * a.t; };
  // In the streets the red lane lies on top of the asphalt, so it is a little higher there.
  const pathY = (s) => { const a = path.at(s), d = pathDrop(s); return street(a.x, a.z) - d + 0.09 + 0.1 * (1 - ramp(d, 0, 0.6)); };

  const roads = data.roads.map(([kind, bridge, pts]) => {
    const line = [];
    for (let i = 0; i < pts.length; i += 2) line.push([pts[i], pts[i + 1]]);
    return { kind, bridge, pts: line, half: HALF[kind] };
  });
  // Only pieces of street that cross a stream matter as separate surfaces.
  const decks = new Map(), paved = new Map();
  const file = (map, a, b, entry) => {
    for (let x = Math.floor((Math.min(a[0], b[0]) - 9) / 32); x <= (Math.max(a[0], b[0]) + 9) / 32; x++)
      for (let z = Math.floor((Math.min(a[1], b[1]) - 9) / 32); z <= (Math.max(a[1], b[1]) + 9) / 32; z++) {
        const k = x * 10000 + z;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(entry);
      }
  };
  for (const r of roads)
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 6);
      if (r.kind !== 'rail') file(paved, a, b, [a, b, r.half, LIFT[r.kind], r]);
      let over = false;
      for (let k = 0; k <= n && !over; k++)
        for (const o of [-r.half, 0, r.half])
          if (depth(a[0] + ((b[0] - a[0]) * k) / n - ((b[1] - a[1]) / l) * o, a[1] + ((b[1] - a[1]) * k) / n + ((b[0] - a[0]) / l) * o) > 0.1) over = true;
      if (!over) continue;
      file(decks, a, b, [a, b, r.half]);
    }
  const onDeck = (x, z) => {
    for (const [a, b, half] of decks.get(Math.floor(x / 32) * 10000 + Math.floor(z / 32)) ?? []) {
      const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1);
      if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < half) return true;
    }
    return false;
  };
  /** Height of the asphalt above the ground at this point, 0 beside the streets. */
  const asphalt = (x, z) => {
    let up = 0;
    for (const [a, b, half, lift] of paved.get(Math.floor(x / 32) * 10000 + Math.floor(z / 32)) ?? []) {
      if (lift <= up) continue;
      const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1);
      if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < half) up = lift;
    }
    return up;
  };
  /** Does another street cross road r at this point? tx, tz is the direction of r. */
  const crossed = (r, x, z, tx, tz) => {
    for (const [a, b, half, , o] of paved.get(Math.floor(x / 32) * 10000 + Math.floor(z / 32)) ?? []) {
      if (o === r) continue;
      const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1;
      if (Math.abs((ex * tx + ez * tz) / l) > 0.9) continue; // runs alongside
      const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (l * l), 0, 1);
      if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < half) return true;
    }
    return false;
  };
  /** The surface under a wheel that is now at height y. A rider below a bridge stays below it. */
  const surface = (x, z, y) => {
    const h = street(x, z), low = h - depth(x, z), top = h + asphalt(x, z);
    let best = h - low > 0.1 ? low : top;
    const p = path.near(x, z);
    if (p && Math.abs(p.d) < 2.3) { const q = pathY(p.s); if (q <= y + 1 && q > best) best = q; }
    if (h - low > 0.1 && h <= y + 1 && top > best && onDeck(x, z)) best = top;
    return best;
  };
  const viaduct = (() => {
    const s = data.stations;
    const at = (n) => dorim.near(...s[n])?.s ?? 0;
    return { from: at('sindaebang') - 420, to: at('daerim') + 900, off: -5, stops: { sindaebang: at('sindaebang'), guro: at('guro'), daerim: at('daerim') } };
  })();
  /** Is there a roof over the path: a street or the railway? */
  const covered = (x, z, y) => {
    if (street(x, z) - y > 3 && onDeck(x, z)) return true;
    const d = dorim.near(x, z);
    return !!d && d.s > viaduct.from && d.s < viaduct.to && d.d > -14 && d.d < 17 && street(x, z) - y > 3;
  };

  // Buildings
  const raw = new Int16Array(Uint8Array.from(atob(data.buildings), (c) => c.charCodeAt(0)).buffer), houses = [], blocks = new Map();
  for (let i = 0; i < raw.length; i += 8) {
    const b = { x: raw[i] / 5, z: raw[i + 1] / 5, w: raw[i + 2] / 10, l: raw[i + 3] / 10, a: raw[i + 4] / 1000, h: raw[i + 5] / 10, style: raw[i + 6], real: !!raw[i + 7] };
    b.c = Math.cos(b.a); b.n = Math.sin(b.a);
    houses.push(b);
    const r = Math.hypot(b.w, b.l) / 2 + 1;
    for (let x = Math.floor((b.x - r) / 40); x <= (b.x + r) / 40; x++)
      for (let z = Math.floor((b.z - r) / 40); z <= (b.z + r) / 40; z++) {
        const k = x * 10000 + z;
        if (!blocks.has(k)) blocks.set(k, []);
        blocks.get(k).push(b);
      }
  }
  /** Pushes a point with radius r out of every building. Returns true if it touched one. */
  const pushOut = (p, r) => {
    let hit = false;
    for (const b of blocks.get(Math.floor(p.x / 40) * 10000 + Math.floor(p.z / 40)) ?? []) {
      const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.c + dz * b.n, v = -dx * b.n + dz * b.c;
      const ou = b.w / 2 + r - Math.abs(u), ov = b.l / 2 + r - Math.abs(v);
      if (ou <= 0 || ov <= 0) continue;
      hit = true;
      const nu = ou < ov ? (Math.sign(u) || 1) * (b.w / 2 + r) : u, nv = ou < ov ? v : (Math.sign(v) || 1) * (b.l / 2 + r);
      p.x = b.x + nu * b.c - nv * b.n;
      p.z = b.z + nu * b.n + nv * b.c;
    }
    return hit;
  };
  /** Takes away the few made-up or misplaced houses that stand in a driving lane. */
  const clearHouses = (points) => {
    const gone = new Set(); for (const p of points) for (const b of blocks.get(Math.floor(p.x / 40) * 10000 + Math.floor(p.z / 40)) ?? []) { const dx = p.x - b.x, dz = p.z - b.z; if (b.style !== 5 && Math.abs(dx * b.c + dz * b.n) < b.w / 2 + 1.1 && Math.abs(-dx * b.n + dz * b.c) < b.l / 2 + 1.1) gone.add(b); }
    for (const [k, l] of blocks) blocks.set(k, l.filter((b) => !gone.has(b))); for (let i = houses.length; i--; ) if (gone.has(houses[i])) houses.splice(i, 1); return gone.size;
  };
  // Trees, lamps, pillars and other upright things
  const solids = new Map();
  const addSolid = (x, z, r, y, height, kind) => { const e = { x, z, r, y0: y - 0.5, y1: y + height, kind }; for (let i = Math.floor((x - r - 1) / 8); i <= (x + r + 1) / 8; i++) for (let j = Math.floor((z - r - 1) / 8); j <= (z + r + 1) / 8; j++) { const k = i * 100000 + j; if (!solids.has(k)) solids.set(k, []); solids.get(k).push(e); } };
  /** Pushes a point with radius r out of upright things. Returns what it touched and the direction away from it. */
  const hitSolid = (p, r, y) => {
    let hit = null;
    for (const e of solids.get(Math.floor(p.x / 8) * 100000 + Math.floor(p.z / 8)) ?? []) {
      if (y < e.y0 || y > e.y1) continue;
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 0.001;
      if (d >= r + e.r) continue;
      p.x = e.x + (dx / d) * (r + e.r); p.z = e.z + (dz / d) * (r + e.r); hit = { kind: e.kind, nx: dx / d, nz: dz / d };
    }
    return hit;
  };
  return { data, asphalt, addSolid, hitSolid, street, depth, terrain, surface, covered, onDeck, crossed, pushOut, path, pathY, pathDrop, dorim, anyang, roads, houses, clearHouses, viaduct, clamp, ramp };
}
