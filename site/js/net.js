// The road network: which lanes there are, how they join at junctions, and when each approach has green.
// Korea drives on the right. The map has no one-way marks, so two parallel lines are read as the two sides of one avenue.
import { Line } from './geo.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const GREEN = 7.5, AMBER = 3, CLEAR = 1.4, WALK = 11;

/** A smooth line through points, with even steps. */
const even = (pts, step, soft = 0) => {
  const l = new Line(pts.flat(), 1), n = Math.max(2, Math.ceil(l.length / step)); let q = Array.from({ length: n + 1 }, (_, i) => { const a = l.at((l.length * i) / n); return [a.x, a.z]; });
  for (let k = 0; k < soft; k++) q = q.map((p, i) => (i && i < n ? [(q[i - 1][0] + 2 * p[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * p[1] + q[i + 1][1]) / 4] : p));
  return q;
};
const aside = (q, off) => q.map((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off]; });

/** A stretch that cars follow: a lane, or a curve across a junction. */
class Track {
  constructor(pts, kind) { this.line = new Line(pts.flat(), 1); this.length = this.line.length; this.kind = kind; this.next = []; this.cars = []; }
  heading(end) { const a = this.line.at(end ? this.length : 0); return Math.atan2(a.tx, a.tz); }
}

export function createNet(geo) {
  const roads = geo.roads.filter((r) => r.kind !== 'rail' && r.pts.length > 1), lines = roads.map((r) => new Line(r.pts.flat(), 34));
  // ---------- one side of an avenue, or a street for both directions? ----------
  const flip = [];
  roads.forEach((r, i) => {
    let twin = 0, left = 0, n = 0, gap = 0; const L = lines[i];
    for (let s = Math.min(10, L.length / 2); s < L.length; s += 20) {
      n++; const a = L.at(s); let best = 32, side = 0;
      roads.forEach((o, j) => { if (j === i || o.kind !== r.kind) return; const q = lines[j].near(a.x, a.z); if (!q || Math.abs(q.d) > best || Math.abs(q.d) < 1.5 || q.s < 0.1 || q.s > lines[j].length - 0.1) return; const b = lines[j].at(q.s), c = b.tx * a.tx + b.tz * a.tz; if (Math.abs(c) < 0.92) return; best = Math.abs(q.d); side = c < 0 ? ((b.x - a.x) * -a.tz + (b.z - a.z) * a.tx > 0 ? -1 : 1) : 0; });
      if (best < 32) { twin++; gap += best; } left += side;
    }
    r.oneway = twin / n > 0.5; r.votes = left; r.gap = twin ? gap / twin : 99; if (r.oneway && left < 0) flip.push(r); // drawn against the traffic
  });
  for (const r of flip) { r.pts.reverse(); lines[roads.indexOf(r)] = new Line(r.pts.flat(), 34); }
  // ---------- cut the streets where they meet ----------
  const nodes = [], nodeAt = (x, z) => { let n = nodes.find((q) => Math.hypot(q.x - x, q.z - z) < 5); if (!n) nodes.push((n = { x, z, id: nodes.length })); return n; };
  const cuts = roads.map((r, i) => [[0, nodeAt(...r.pts[0])], [lines[i].length, nodeAt(...r.pts[r.pts.length - 1])]]);
  const boxes = roads.map((r) => { const x = r.pts.map((p) => p[0]), z = r.pts.map((p) => p[1]); return [Math.min(...x) - 6, Math.min(...z) - 6, Math.max(...x) + 6, Math.max(...z) + 6]; });
  for (let i = 0; i < roads.length; i++) for (let j = 0; j < roads.length; j++) {
    if (i === j || boxes[i][0] > boxes[j][2] || boxes[j][0] > boxes[i][2] || boxes[i][1] > boxes[j][3] || boxes[j][1] > boxes[i][3]) continue;
    const A = roads[i].pts, B = roads[j].pts;
    for (const p of [B[0], B[B.length - 1]]) { const q = lines[i].near(...p); if (q && Math.abs(q.d) < 4 && q.s > 4 && q.s < lines[i].length - 4) cuts[i].push([q.s, nodeAt(...p)]); }
    if (j < i || roads[i].bridge !== roads[j].bridge) continue;
    for (let a = 1; a < A.length; a++) for (let b = 1; b < B.length; b++) {
      const [p, q, u, v] = [A[a - 1], A[a], B[b - 1], B[b]], ex = q[0] - p[0], ez = q[1] - p[1], fx = v[0] - u[0], fz = v[1] - u[1], den = ex * fz - ez * fx; if (Math.abs(den) < 1e-6) continue;
      const t = ((u[0] - p[0]) * fz - (u[1] - p[1]) * fx) / den, w = ((u[0] - p[0]) * ez - (u[1] - p[1]) * ex) / den; if (t < 0 || t > 1 || w < 0 || w > 1) continue;
      const n = nodeAt(p[0] + ex * t, p[1] + ez * t); cuts[i].push([lines[i].s[a - 1] + Math.hypot(ex, ez) * t, n]); cuts[j].push([lines[j].s[b - 1] + Math.hypot(fx, fz) * w, n]);
    }
  }
  const pieces = [];
  roads.forEach((r, i) => { const c = cuts[i].sort((a, b) => a[0] - b[0]); for (let k = 1; k < c.length; k++) if (c[k][1] !== c[k - 1][1] && c[k][0] - c[k - 1][0] > 1) pieces.push({ r, L: lines[i], a: c[k - 1][0], b: c[k][0], from: c[k - 1][1], to: c[k][1] }); });
  // ---------- junctions: meeting points close together are one ----------
  for (const n of nodes) { n.top = n; n.deg = 0; } const root = (n) => { while (n.top !== n) n = n.top; return n; };
  for (const p of pieces) { p.from.deg++; p.to.deg++; }
  for (const p of pieces) if ((p.b - p.a < 36 && p.from.deg > 2 && p.to.deg > 2) || (p.b - p.a < 24 && (p.from.deg > 2 || p.to.deg > 2))) root(p.from).top = root(p.to);
  const hubs = new Map(); for (const n of nodes) { const k = root(n); if (!hubs.has(k)) hubs.set(k, { nodes: [], ins: [], outs: [], x: 0, z: 0 }); hubs.get(k).nodes.push(n); n.hub = hubs.get(k); }
  for (const h of hubs.values()) { h.x = h.nodes.reduce((a, n) => a + n.x, 0) / h.nodes.length; h.z = h.nodes.reduce((a, n) => a + n.z, 0) / h.nodes.length; }
  const outer = pieces.filter((p) => p.from.hub !== p.to.hub);
  for (const p of outer) { p.from.hub.arms = (p.from.hub.arms ?? 0) + 1; p.to.hub.arms = (p.to.hub.arms ?? 0) + 1; }
  // ---------- lanes ----------
  const lanes = [];
  for (const p of outer) {
    const room = p.b - p.a, trim = (h) => (h.arms > 2 || h.nodes.length > 1 ? Math.min(11, room * 0.36) : Math.min(6, room * 0.25)), a = p.a + trim(p.from.hub), b = p.b - trim(p.to.hub);
    const c = [], n = Math.max(2, Math.ceil((b - a) / 4)); for (let k = 0; k <= n; k++) { const q = p.L.at(a + ((b - a) * k) / n); c.push([q.x, q.z]); }
    const mid = even(c, 4, 3), back = [...mid].reverse(), h = p.r.half;
    const add = (pts, off, from, to, slot) => { const t = new Track(aside(pts, off), 'lane'); Object.assign(t, { slot, from, to, road: p.r, half: h, lift: 0 }); lanes.push(t); from.outs.push(t); to.ins.push(t); };
    if (p.r.oneway && p.r.gap < 9.5) add(mid, Math.max(0.6, 2.3 - p.r.gap / 2), p.from.hub, p.to.hub, 1); // one lane each way
    else if (p.r.oneway) { add(mid, h * 0.58, p.from.hub, p.to.hub, 1); add(mid, -h * 0.58, p.from.hub, p.to.hub, 0); }
    else { const o = h * 0.5; add(mid, o, p.from.hub, p.to.hub, 1); add(back, o, p.to.hub, p.from.hub, 1); }
  }
  // ---------- ways across a junction ----------
  for (const h of hubs.values()) for (const i of h.ins) {
    const hi = i.heading(true), e = i.line.at(i.length), options = [];
    for (const o of h.outs) {
      if (o.road === i.road && !i.road.oneway && Math.abs(wrap(o.heading() - hi)) > 2.3) continue;
      const b = o.line.at(0), dx = b.x - e.x, dz = b.z - e.z, d = Math.hypot(dx, dz), turn = wrap(o.heading() - hi), f = dx * e.tx + dz * e.tz, g = dx * b.tx + dz * b.tz, right = turn < 0;
      if (Math.abs(turn) > 2.2 || (d > 1 && f < d * 0.25) || (d > 1 && g < d * 0.2)) continue;
      const way = Math.abs(turn) < 0.6 ? 'ahead' : right ? 'right' : 'left'; options.push({ o, d, turn, way });
    }
    const two = (t) => t.road.oneway && t.road.gap >= 9.5;
    for (const q of options) {
      if (two(i) && q.way === 'right' && i.slot === 0) continue; if (two(i) && q.way === 'left' && i.slot === 1) continue;
      if (two(q.o) && q.way === 'right' && q.o.slot === 0) continue; if (two(q.o) && q.way === 'left' && q.o.slot === 1) continue;
      if (two(q.o) && two(i) && q.way === 'ahead' && q.o.slot !== i.slot) continue; if (two(q.o) && !two(i) && q.way === 'ahead' && q.o.slot === 0) continue;
      const b = q.o.line.at(0), k = q.d * (0.36 + 0.06 * Math.abs(q.turn)), pts = [], n = Math.max(3, Math.ceil(q.d / 1.5));
      for (let s = 0; s <= n; s++) { const u = s / n, v = 1 - u, w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; pts.push([w[0] * e.x + w[1] * (e.x + e.tx * k) + w[2] * (b.x - b.tx * k) + w[3] * b.x, w[0] * e.z + w[1] * (e.z + e.tz * k) + w[2] * (b.z - b.tz * k) + w[3] * b.z]); }
      const t = new Track(q.d > 0.5 ? pts : [[e.x, e.z], [e.x + e.tx * 0.5, e.z + e.tz * 0.5]], 'turn'); t.way = q.way; t.turn = q.turn; t.next = [q.o]; t.top = Math.abs(q.turn) < 0.25 ? 14 : Math.max(3.4, Math.min(14, Math.sqrt(2.3 * (t.length / Math.abs(q.turn))))); t.hub = h; t.busy = (h.arms ?? 0) > 2; t.from = i; i.next.push(t);
    }
  }
  // Two lanes against each other on the same ground cannot both be right: the shorter one goes.
  const doomed = new Set(), spots = new Map(); for (const t of lanes) for (let k = 1; k < t.length; k += 3) { const p = t.line.at(k), key = `${Math.floor(p.x / 6)},${Math.floor(p.z / 6)}`; if (!spots.has(key)) spots.set(key, []); spots.get(key).push([p, t]); }
  for (const t of lanes) for (let k = 1; k < t.length; k += 3) { const p = t.line.at(k); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [q, o] of spots.get(`${Math.floor(p.x / 6) + i},${Math.floor(p.z / 6) + j}`) ?? []) if (o !== t && !doomed.has(o) && !doomed.has(t) && p.tx * q.tx + p.tz * q.tz < -0.85 && Math.abs((q.x - p.x) * -p.tz + (q.z - p.z) * p.tx) < 2.1 && Math.hypot(q.x - p.x, q.z - p.z) < 3.2) doomed.add(o.length < t.length ? o : t); }
  // Streets that lead nowhere inside the area get no traffic: nobody has to turn round or vanish there.
  const rim = (t) => { const e = t.line.at(t.length); return !geo.path.near(e.x, e.z) && Math.min(...[0, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, geo.path.length].map((s) => { const a = geo.path.at(s); return Math.hypot(a.x - e.x, a.z - e.z); })) > 420; };
  let live = new Set(lanes.filter((t) => !doomed.has(t)));
  for (let again = true; again; ) { again = false; for (const t of live) { t.next = t.next.filter((c) => live.has(c.next[0])); if (!t.next.length && !rim(t)) { live.delete(t); again = true; } } }
  // ---------- stop lines: far enough back that crossing cars can pass ----------
  const turns = lanes.flatMap((t) => t.next.map((c) => ({ c, t, a: t.heading(true) })));
  const cell = new Map(), put = (e) => { for (let k = 0; k <= e.c.length; k += 1.5) { const p = e.c.line.at(k), key = `${Math.floor(p.x / 12)},${Math.floor(p.z / 12)}`; if (!cell.has(key)) cell.set(key, []); cell.get(key).push([p.x, p.z, e]); } }; turns.forEach(put);
  for (const t of lanes) {
    t.stop = t.length; const mine = t.heading(true);
    for (let s = t.length; s > Math.max(0, t.length - 45); s -= 1) { const p = t.line.at(s); let clash = null; for (let i = -1; i <= 1 && !clash; i++) for (let j = -1; j <= 1 && !clash; j++) for (const [x, z, e] of cell.get(`${Math.floor(p.x / 12) + i},${Math.floor(p.z / 12) + j}`) ?? []) if (e.t !== t && e.c.next[0] !== t && Math.abs(wrap(e.a - mine)) > 0.6 && Math.hypot(p.x - x, p.z - z) < 2.6) { clash = e; break; } if (clash) { if (s < 9) clash.c.bad = true; else t.stop = s - 1; } }
  }
  for (const t of lanes) { const good = t.next.filter((c) => !c.bad); if (good.length) t.next = good; }
  // ---------- signals: one approach after the other, then the people on foot ----------
  const signals = [];
  for (const h of hubs.values()) {
    const ins = h.ins.filter((t) => live.has(t) && t.stop > 8); if ((h.arms ?? 0) < 3 || !ins.length) continue;
    const groups = []; for (const t of ins) { const a = t.heading(true), g = groups.find((q) => Math.abs(wrap(q.a - a)) < 0.6); if (g) g.t.push(t); else groups.push({ a, t: [t] }); }
    if (groups.length < 2) continue;
    groups.sort((p, q) => p.a - q.a); h.groups = groups; groups.forEach((g, k) => g.t.forEach((t) => { t.signal = h; t.phase = k; }));
    h.cycle = groups.length * (GREEN + AMBER + CLEAR); h.shift = (Math.abs(h.x * 7 + h.z * 13) % 100) / 100 * h.cycle; signals.push(h);
  }
  // Where the commute crosses, the people on foot and on bicycles get a turn of their own.
  for (const h of signals) if (h.nodes.some((n) => { const p = geo.path.near(n.x, n.z); return p && Math.abs(p.d) < 16 && geo.pathDrop(p.s) < 0.05; })) { h.walkers = true; h.cycle += WALK + CLEAR; }
  // Where do cars drive? Trees, posts and house corners keep out of there.
  const used = new Map(), tracks = new Set([...live].flatMap((t) => [t, ...t.next]));
  for (const t of tracks) for (let s = 0; s <= t.length; s += 1.5) { const p = t.line.at(s), k = `${Math.floor(p.x / 6)},${Math.floor(p.z / 6)}`; if (!used.has(k)) used.set(k, []); used.get(k).push(p); }
  const net = {
    tracks,
    /** Does a car pass within r metres of this point? */
    driven(x, z, r) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of used.get(`${Math.floor(x / 6) + i},${Math.floor(z / 6) + j}`) ?? []) if (Math.hypot(p.x - x, p.z - z) < r) return true; return false; },
    WALK: WALK + CLEAR,
    lanes: [...live], signals, hubs: [...hubs.values()], pieces: outer, time: 0,
    /** 'go', 'amber' or 'stop' for the cars that come along lane t. */
    light(t) { const h = t.signal; if (!h) return 'go'; const c = (net.time + h.shift) % h.cycle, k = c - t.phase * (GREEN + AMBER + CLEAR); return k < 0 || k >= GREEN + AMBER ? 'stop' : k < GREEN ? 'go' : 'amber'; },
    /** Seconds of green left for people who cross here in direction tx, tz; 0 when they have to wait. */
    walk(h, tx, tz) {
      const c = (net.time + h.shift) % h.cycle, w = h.groups.length * (GREEN + AMBER + CLEAR); if (c >= w - 1e-6) return Math.max(0, w + WALK - c);
      const step = GREEN + AMBER + CLEAR, k = Math.floor(c / step), a = h.groups[k].a; return Math.abs(Math.sin(a) * tx + Math.cos(a) * tz) > 0.8 ? Math.max(0, GREEN - (c - k * step)) : 0;
    },
  };
  return net;
}
