// Draws the city from the map: ground, streams, streets, houses, the elevated railway, trees and lamps.
import * as THREE from 'three';
import { Buf, join, at, random, paint, speckle } from './kit.js';
import { DEPTH, LIFT } from './geo.js';

const SIGNS = ['김밥나라', '신림곱창', '동네카페', '청년식당', '행복약국', '미소치과', '별난떡볶이', '한마음마트', '달빛노래방', '우리분식', '골목포차', '바른세탁', '하늘PC방', '으뜸부동산', '참좋은빵집', '두바퀴자전거', '느린커피', '온누리안경', '문래철공소', '영웅치킨', '만나식당', '코인세탁', '푸른문구', '국수한그릇'];
const TONES = ['#c93a2b', '#0a7d4b', '#1d4fa3', '#e2a51c', '#f4f1e8', '#23262c', '#d9601f', '#6a3f94'];

export function createWorld(geo, scene, { low = false } = {}) {
  const night = { value: 0 }, wet = [], glow = [], rnd = random(11);
  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors: true, ...o });
  const shown = []; // [mesh, nearest, farthest distance at which it is drawn]
  const add = (geometry, material, { cast = false, receive = true, reach = 1500 } = {}) => {
    const m = new THREE.Mesh(geometry, material); shown.push([m, 0, reach]); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; scene.add(m); return m;
  };

  // ---------- ground ----------
  const soil = paint(512, 512, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, 9000, ['#888', '#bbb', '#666', '#eee'], 5); });
  const groundMat = mat({ map: soil }); wet.push(groundMat);
  const near = [], P = geo.path;
  for (let s = 0; s < P.length; s += 50) near.push(P.at(s));
  const isNear = (x, z, r) => near.some((n) => (n.x - x) ** 2 + (n.z - z) ** 2 < r * r);
  for (let X = -3100; X < 3100; X += 200)
    for (let Z = -3200; Z < 3200; Z += 200) {
      if (!isNear(X + 100, Z + 100, 900)) continue;
      const b = new Buf(), fine = isNear(X + 100, Z + 100, 330), step = fine ? 10 : 50;
      const y = (x, z) => geo.street(x, z) - (geo.depth(x, z) > 0 ? 14 : 0);
      for (let x = X; x < X + 200; x += step)
        for (let z = Z; z < Z + 200; z += step) {
          const t = 0.9 + 0.1 * Math.sin(x * 0.05) * Math.cos(z * 0.043);
          b.quad([x, y(x, z), z], [x, y(x, z + step), z + step], [x + step, y(x + step, z + step), z + step], [x + step, y(x + step, z), z], [0.56 * t, 0.55 * t, 0.52 * t], [x / 8, z / 8, x / 8, (z + step) / 8, (x + step) / 8, (z + step) / 8, (x + step) / 8, z / 8]);
        }
      add(b.done(), groundMat);
    }
  const far = add(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8d8c86', roughness: 1 }));
  far.position.y = 2; far.updateMatrix(); shown.pop();

  // ---------- streams ----------
  const GRASS = [0.36, 0.48, 0.2], STONE = [0.72, 0.69, 0.62], MUD = [0.4, 0.36, 0.28], EDGE = [0.55, 0.54, 0.5];
  const channel = (line, offsets, colors, from = 0, to = line.length) => {
    for (let S = from; S < to; S += 240) {
      const b = new Buf(), end = Math.min(to, S + 240);
      for (let s = S; s < end - 0.01; s += 6) {
        const e = Math.min(end, s + 6), A = line.at(s), B = line.at(e);
        const pt = (q, o) => { const x = q.x - q.tz * o, z = q.z + q.tx * o; return [x, geo.terrain(x, z) + 0.05, z]; };
        for (let k = 0; k < offsets.length - 1; k++) {
          const o = offsets[k], w = offsets[k + 1], j = 0.9 + 0.2 * Math.abs(Math.sin(s * 0.37 + k * 2.1)), c = colors[k].map((v) => v * j);
          b.quad(pt(A, o), pt(A, w), pt(B, w), pt(B, o), c, [o / 3, s / 3, w / 3, s / 3, w / 3, e / 3, o / 3, e / 3]);
        }
      }
      add(b.done(), groundMat);
    }
  };
  channel(geo.dorim, [-37, -21, -20.5, -17, -14, -10, -8, 8, 10, 14, 17, 20.5, 21, 37], [EDGE, EDGE, STONE, GRASS, GRASS, MUD, MUD, MUD, GRASS, GRASS, STONE, EDGE, EDGE]);
  channel(geo.anyang, [-70, -51, -50, -44, -38, -35, -31, 0, 31, 35, 44, 54, 62, 68, 74, 80, 82, 98], [EDGE, GRASS, GRASS, GRASS, GRASS, MUD, MUD, MUD, MUD, GRASS, GRASS, GRASS, GRASS, GRASS, GRASS, GRASS, EDGE]);

  const ripple = paint(256, 256, (g) => {
    g.fillStyle = '#8080ff'; g.fillRect(0, 0, 256, 256); const r = random(3);
    for (let i = 0; i < 260; i++) { const x = r() * 256, y = r() * 256, w = 14 + r() * 40; g.globalAlpha = 0.12; for (const ox of [-256, 0, 256]) { g.fillStyle = r() < 0.5 ? '#9a86ff' : '#6a7aff'; g.beginPath(); g.ellipse(x + ox, y, w, 3 + r() * 5, 0, 0, 7); g.fill(); } }
  }, { color: false });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#4c6f6d', roughness: 0.12, metalness: 0.35, normalMap: ripple, normalScale: new THREE.Vector2(0.55, 0.55), transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
  const strip = (line, half, dy, material, s0 = 0, s1 = line.length, step = 8, uv = 9, chunk = 400, off = 0) => {
    for (let S = s0; S < s1; S += chunk) {
      const b = new Buf(), end = Math.min(s1, S + chunk);
      for (let s = S; s < end - 0.01; s += step) {
        const e = Math.min(end, s + step), A = line.at(s), B = line.at(e);
        const pt = (q, o) => { const x = q.x - q.tz * o, z = q.z + q.tx * o; return [x, dy(x, z), z]; };
        b.quad(pt(A, off - half), pt(A, off + half), pt(B, off + half), pt(B, off - half), [1, 1, 1], [0, s / uv, (2 * half) / uv, s / uv, (2 * half) / uv, e / uv, 0, e / uv]);
      }
      add(b.done(), material);
    }
  };
  strip(geo.dorim, 9.3, (x, z) => geo.street(x, z) - 5.45, waterMat);
  strip(geo.anyang, 33.6, (x, z) => geo.street(x, z) - 5.43, waterMat, 0, geo.anyang.length, 20);

  // ---------- streets ----------
  const asphalt = (lanes) => paint(256, 512, (g) => {
    g.fillStyle = '#55575a'; g.fillRect(0, 0, 256, 512); speckle(g, 256, 512, 7000, ['#222', '#999', '#777', '#333'], 3);
    g.fillStyle = '#9b9890'; g.fillRect(0, 0, 13, 512); g.fillRect(243, 0, 13, 512);
    g.fillStyle = '#e9e7de'; g.globalAlpha = 0.85; g.fillRect(17, 0, 3, 512); g.fillRect(236, 0, 3, 512);
    if (lanes === 2) { g.fillStyle = '#e8b42c'; g.fillRect(124, 0, 3, 512); g.fillRect(130, 0, 3, 512); }
    else for (let k = 1; k < lanes; k++) for (const y of [0, 256]) g.fillRect(17 + (222 * k) / lanes, y + 40, 4, 120);
    g.globalAlpha = 1;
  });
  const roadMats = { primary: mat({ map: asphalt(3) }), secondary: mat({ map: asphalt(3) }), tertiary: mat({ map: asphalt(2) }) };
  roadMats.trunk = roadMats.motorway = roadMats.primary;
  roadMats.rail = mat({ map: paint(128, 128, (g) => { g.fillStyle = '#6f675d'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 2500, ['#333', '#aaa', '#554'], 4); g.fillStyle = '#4a4038'; for (let y = 4; y < 128; y += 21) g.fillRect(18, y, 92, 8); g.fillStyle = '#c9c6c0'; g.fillRect(34, 0, 5, 128); g.fillRect(89, 0, 5, 128); }) });
  wet.push(roadMats.primary, roadMats.secondary, roadMats.tertiary);
  const roadBufs = new Map(), concrete = mat({ color: '#a9a69e' }), concreteBufs = new Map();
  const cell = (map, x, z, kind = '') => { const k = `${Math.floor(x / 400)},${Math.floor(z / 400)},${kind}`; if (!map.has(k)) map.set(k, new Buf()); return map.get(k); };
  for (const r of geo.roads) {
    const pts = [];
    for (let i = 1; i < r.pts.length; i++) {
      const [a, b] = [r.pts[i - 1], r.pts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    let v = 0;
    const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const pt = (i, o, dy) => { const x = pts[i][0] + side[i][0] * o, z = pts[i][1] + side[i][1] * o; return [x, geo.street(x, z) + dy, z]; };
    const h = r.half, up = LIFT[r.kind];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), w = v + l / (r.kind === 'rail' ? 4 : 16);
      const mid = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
      // no lane lines or kerbs where another street crosses
      const bare = r.kind !== 'rail' && [-0.8, 0, 0.8].some((o) => geo.crossed(r, mid[0] + side[i][0] * h * o, mid[1] + side[i][1] * h * o, side[i][1], -side[i][0]));
      cell(roadBufs, ...pts[i], r.kind === 'rail' || r.oneway ? r.kind : 'tertiary').quad(pt(i, -h, up), pt(i, h, up), pt(i + 1, h, up), pt(i + 1, -h, up), [1, 1, 1], bare ? [0.12, v, 0.32, v, 0.32, w, 0.12, w] : [0, v, 1, v, 1, w, 0, w]);
      v = w;
      const deep = (o) => geo.depth(mid[0] + side[i][0] * o, mid[1] + side[i][1] * o) > 0.4;
      if (deep(-h) || deep(0) || deep(h)) {
        const c = cell(concreteBufs, ...pts[i]);
        c.quad(pt(i, h, up), pt(i, h, -0.9), pt(i + 1, h, -0.9), pt(i + 1, h, up));
        c.quad(pt(i, -h, -0.9), pt(i, -h, up), pt(i + 1, -h, up), pt(i + 1, -h, -0.9));
        c.quad(pt(i, h, -0.9), pt(i, -h, -0.9), pt(i + 1, -h, -0.9), pt(i + 1, h, -0.9), [0.62, 0.62, 0.62]);
        for (const o of [-h, h])
          if (deep(o + Math.sign(o) * 2.5) && !geo.onDeck(mid[0] + side[i][0] * (o + Math.sign(o) * 1.5), mid[1] + side[i][1] * (o + Math.sign(o) * 1.5))) {
            const t = o - Math.sign(o) * 0.12, A = [o, t].sort((p, q) => p - q);
            for (const [y0, y1] of [[0.1, 0.35], [0.95, 1.1]]) {
              c.quad(pt(i, A[1], y1), pt(i, A[1], y0), pt(i + 1, A[1], y0), pt(i + 1, A[1], y1), [0.55, 0.72, 0.62]);
              c.quad(pt(i, A[0], y0), pt(i, A[0], y1), pt(i + 1, A[0], y1), pt(i + 1, A[0], y0), [0.55, 0.72, 0.62]);
              c.quad(pt(i, A[0], y1), pt(i, A[1], y1), pt(i + 1, A[1], y1), pt(i + 1, A[0], y1), [0.55, 0.72, 0.62]);
            }
            c.box(pts[i][0] + side[i][0] * t, geo.street(...pts[i]), pts[i][1] + side[i][1] * t, 0.12, 1.1, 0.12, 0, [0.55, 0.72, 0.62]);
          }
      }
    }
  }
  for (const [k, b] of roadBufs) add(b.done(), roadMats[k.split(',')[2]]);
  for (const b of concreteBufs.values()) add(b.done(), concrete, { cast: true });

  // The commute itself: a red-brown cycle path beside the water, a painted lane in the streets
  const lane = paint(256, 512, (g) => {
    g.fillStyle = '#a4523c'; g.fillRect(0, 0, 256, 512); speckle(g, 256, 512, 6000, ['#5a2a20', '#d98a70', '#333'], 3);
    g.fillStyle = '#f1ede2'; g.fillRect(6, 0, 6, 512); g.fillRect(244, 0, 6, 512); for (const y of [30, 286]) g.fillRect(125, y, 6, 130);
  });
  const pathMat = mat({ map: lane, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); wet.push(pathMat);
  for (let S = 0; S < P.length; S += 240) {
    const b = new Buf(), c = new Buf(), end = Math.min(P.length, S + 240);
    for (let s = S; s < end - 0.01; s += 4) {
      const e = Math.min(end, s + 4), A = P.at(s), B = P.at(e), ya = geo.pathY(s), yb = geo.pathY(e), up = 0;
      const pt = (q, o, y) => [q.x - q.tz * o, y, q.z + q.tx * o], w = 1.9;
      b.quad(pt(A, -w, ya + up), pt(A, w, ya + up), pt(B, w, yb + up), pt(B, -w, yb + up), [1, 1, 1], [0, s / 8, 1, s / 8, 1, e / 8, 0, e / 8]);
      const d = geo.pathDrop(s);
      if (d > 0.05) {
        c.quad(pt(A, 2.3, ya), pt(A, 2.3, ya - d - 0.5), pt(B, 2.3, yb - d - 0.5), pt(B, 2.3, yb), [0.8, 0.78, 0.74]);
        c.quad(pt(A, -2.3, ya - d - 0.5), pt(A, -2.3, ya), pt(B, -2.3, yb), pt(B, -2.3, yb - d - 0.5), [0.8, 0.78, 0.74]);
        c.quad(pt(A, -2.3, ya), pt(A, 2.3, ya), pt(B, 2.3, yb), pt(B, -2.3, yb), [0.8, 0.78, 0.74]);
      }
    }
    add(b.done(), pathMat); if (!c.empty) add(c.done(), concrete);
  }

  // ---------- houses ----------
  const wall = (base, draw, lit, chance, seed) => {
    const r = random(seed), on = Array.from({ length: 16 }, () => r() < chance);
    const make = (g, dark) => { if (dark) { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); } else { g.fillStyle = base; g.fillRect(0, 0, 512, 512); speckle(g, 512, 512, 5000, ['#000', '#fff', '#777'], 4); } for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.save(); g.translate(x * 128, y * 128); if (dark) { if (on[y * 4 + x]) { g.fillStyle = lit[(r() * lit.length) | 0]; draw(g, true); } } else draw(g, false, x, y); g.restore(); } };
    const m = mat({ map: paint(512, 512, (g) => make(g, false)), emissiveMap: paint(512, 512, (g) => make(g, true)), emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.85 });
    glow.push([m, 0.95]); return m;
  };
  const pane = (g, x, y, w, h, tone = '#4d5d68') => { g.fillStyle = '#dcdad2'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = tone; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(215,232,240,.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.6, y); g.lineTo(x, y + h * 0.8); g.fill(); g.fillStyle = '#dcdad2'; g.fillRect(x + w / 2 - 2, y, 4, h); };
  const WARM = ['#ffd694', '#ffe6bd', '#ffc470', '#eaf0ff'];
  const brick = (g) => { g.strokeStyle = 'rgba(60,20,10,.35)'; g.lineWidth = 1; for (let y = 0; y < 128; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); for (let x = (y / 8) % 2 ? 0 : 9; x < 128; x += 18) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } };
  const styles = [
    wall('#a35f47', (g, l, x) => { if (l) return g.fillRect(28, 34, 66, 54); brick(g); pane(g, 28, 34, 66, 54); if (x % 2) { g.fillStyle = '#e8e6df'; g.fillRect(98, 84, 24, 20); g.fillStyle = '#9a9a96'; g.beginPath(); g.arc(110, 94, 7, 0, 7); g.fill(); } g.fillStyle = '#c9c1b2'; g.fillRect(0, 116, 128, 8); }, WARM, 0.45, 5),
    wall('#d2c8b4', (g, l, x) => { if (l) return g.fillRect(24, 30, 76, 58); g.fillStyle = 'rgba(90,80,60,.25)'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 62, 128, 1); g.fillRect(63, 0, 1, 128); pane(g, 24, 30, 76, 58, '#55656c'); if (x === 1) { g.fillStyle = '#8b8d8a'; for (let i = 0; i < 8; i++) g.fillRect(22 + i * 11, 66, 3, 26); g.fillRect(20, 64, 84, 4); } }, WARM, 0.45, 6),
    wall('#8c979e', (g, l) => { if (l) return g.fillRect(6, 22, 116, 72); g.fillStyle = '#3e5566'; g.fillRect(4, 20, 120, 78); g.fillStyle = 'rgba(200,225,240,.3)'; g.fillRect(4, 20, 120, 22); g.fillStyle = '#c4cacd'; for (const x of [0, 42, 84]) g.fillRect(x, 0, 4, 128); g.fillRect(0, 100, 128, 5); }, ['#f2f5ff', '#fff2d6', '#ffe9c0'], 0.55, 7),
    wall('#e3dfd6', (g, l, x) => { if (l) return g.fillRect(16, 26, 96, 60); pane(g, 16, 26, 96, 60, '#5a6b75'); g.fillStyle = 'rgba(80,80,80,.28)'; g.fillRect(0, 98, 128, 6); if (x === 0) { g.fillStyle = '#6fa08a'; g.fillRect(0, 0, 9, 128); } }, WARM, 0.5, 8),
    wall('#8f9698', (g, l, x) => { if (l) return x; g.fillStyle = 'rgba(40,50,55,.22)'; for (let i = 0; i < 128; i += 8) g.fillRect(i, 0, 3, 128); if (x % 2) { g.fillStyle = '#4f6a78'; g.fillRect(12, 40, 104, 88); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 44; i < 128; i += 8) g.fillRect(12, i, 104, 2); } else pane(g, 36, 30, 56, 34); }, WARM, 0.2, 9),
    wall('#f1efea', (g, l) => { if (l) return g.fillRect(0, 26, 128, 66); g.fillStyle = '#31566b'; g.fillRect(0, 24, 128, 70); g.fillStyle = 'rgba(200,235,250,.35)'; g.fillRect(0, 24, 128, 20); g.fillStyle = '#d7d5cf'; for (const x of [0, 32, 64, 96]) g.fillRect(x, 24, 3, 70); }, ['#fff6de', '#eef4ff'], 0.75, 10),
  ];
  const roofMat = mat({ map: soil }), wallBufs = new Map(), roofs = new Map(), signs = new Map();
  const signTex = (dark) => paint(1024, 1024, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
    SIGNS.forEach((s, i) => { const x = (i % 3) * 341, y = ((i / 3) | 0) * 128, t = TONES[i % TONES.length], light = t === '#f4f1e8' || t === '#e2a51c'; g.fillStyle = t; g.globalAlpha = dark ? 0.75 : 1; g.fillRect(x, y, 341, 128); g.globalAlpha = 1; g.fillStyle = light ? '#22252a' : '#fff'; g.font = '700 58px "IBM Plex Sans KR", "Noto Sans KR", "Apple SD Gothic Neo", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x + 170, y + 68, 310); });
  }, { repeat: false });
  const signMat = mat({ map: signTex(false), emissiveMap: signTex(true), emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.6 }); glow.push([signMat, 1.25, 0.12]);
  const ROOF = [[0.33, 0.52, 0.38], [0.36, 0.56, 0.42], [0.62, 0.61, 0.58], [0.5, 0.5, 0.49]];
  const main = geo.roads.filter((r) => r.kind !== 'rail').flatMap((r) => r.pts.slice(1).map((b, i) => [r.pts[i], b]));
  const roadGrid = new Map();
  for (const s of main) { const l = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); for (let k = 0; k <= l; k += 30) { const key = Math.floor((s[0][0] + ((s[1][0] - s[0][0]) * k) / l) / 60) * 10000 + Math.floor((s[0][1] + ((s[1][1] - s[0][1]) * k) / l) / 60); if (!roadGrid.has(key)) roadGrid.set(key, new Set()); roadGrid.get(key).add(s); } }
  const toRoad = (x, z) => { let best = 1e9, hit = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b] of roadGrid.get((Math.floor(x / 60) + i) * 10000 + Math.floor(z / 60) + j) ?? []) { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez))), px = a[0] + ex * t, pz = a[1] + ez * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; hit = [px, pz]; } } return hit && [best, ...hit]; };
  const tanks = [];
  for (const h of geo.houses) {
    const key = `${Math.floor(h.x / 260)},${Math.floor(h.z / 260)}`, wk = `${key},${h.style}`;
    if (!wallBufs.has(wk)) wallBufs.set(wk, new Buf());
    if (!roofs.has(key)) roofs.set(key, new Buf());
    const b = wallBufs.get(wk), t = 0.82 + rnd() * 0.28, warm = (rnd() - 0.5) * 0.08, col = [t + warm, t, t - warm], y0 = geo.street(h.x, h.z), base = y0 - 1.2, top = y0 + h.h;
    const q = (u, v, y) => [h.x + u * h.c - v * h.n, y, h.z + u * h.n + v * h.c], k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [(u * h.w) / 2, (v * h.l) / 2]);
    const floors = Math.max(1, Math.round(h.h / 3)), shift = Math.floor(rnd() * 4) / 4;
    for (let i = 0; i < 4; i++) {
      const m = k[i], o = k[(i + 1) % 4], len = i % 2 ? h.l : h.w, bays = Math.max(1, Math.round(len / 3.2)), u0 = shift, u1 = shift + bays / 4, v0 = -1.2 / 12, v1 = floors / 4;
      b.quad(q(...o, base), q(...m, base), q(...m, top), q(...o, top), col, [u0, v0, u1, v0, u1, v1, u0, v1]);
    }
    const r = roofs.get(key), rc = h.style < 2 || (h.style === 4 && rnd() < 0.3) ? ROOF[(rnd() * 3) | 0] : ROOF[2 + ((rnd() * 2) | 0)];
    r.quad(q(...k[0], top - 0.5), q(...k[3], top - 0.5), q(...k[2], top - 0.5), q(...k[1], top - 0.5), rc);
    // parapet
    for (let i = 0; i < 4; i++) { const m = k[i], o = k[(i + 1) % 4], s = 0.96; r.quad(q(...m, top), q(...m.map((v) => v * s), top), q(...o.map((v) => v * s), top), q(...o, top), [0.75, 0.73, 0.69]); r.quad(q(m[0] * s, m[1] * s, top - 0.5), q(o[0] * s, o[1] * s, top - 0.5), q(o[0] * s, o[1] * s, top), q(m[0] * s, m[1] * s, top), [0.6, 0.58, 0.55]); }
    if (h.style < 3 && rnd() < 0.75) { const p = q((rnd() - 0.5) * h.w * 0.4, (rnd() - 0.5) * h.l * 0.4, top - 0.5); r.box(...p, 3.4, 2.5, 3, h.a, [0.72, 0.66, 0.58]); if (h.style < 2) { const w = q(h.w * 0.3, h.l * 0.28, top - 0.5); tanks.push([w, rnd() < 0.6]); } }
    if (h.style === 3) for (const e of [-0.3, 0.3]) r.box(...q(h.w > h.l ? h.w * e : 0, h.w > h.l ? 0 : h.l * e, top - 0.5), 5, 3.4, 5, h.a, [0.8, 0.78, 0.74]);
    if (h.style < 3 && h.h > 5) {
      const near = toRoad(h.x, h.z);
      if (near && near[0] < 34 && near[0] > 5) {
        if (!signs.has(key)) signs.set(key, new Buf());
        const dx = near[1] - h.x, dz = near[2] - h.z, u = dx * h.c + dz * h.n, v = -dx * h.n + dz * h.c, i = Math.abs(u) / h.w > Math.abs(v) / h.l ? (u > 0 ? 1 : 3) : v > 0 ? 2 : 0;
        const m = k[i], o = k[(i + 1) % 4], len = i % 2 ? h.l : h.w, n = Math.max(1, Math.floor(len / 5)), nx = [0, 1, 0, -1][i] * 0.18, nz = [-1, 0, 1, 0][i] * 0.18;
        for (let f = 0; f < (h.style === 2 && h.h > 14 ? 3 : 1); f++) for (let j = 0; j < n; j++) {
          if (f && rnd() < 0.45) continue;
          const id = (rnd() * SIGNS.length) | 0, sx = (id % 3) * 0.333, sy = 1 - ((id / 3) | 0) / 8, A = (t) => [o[0] + (m[0] - o[0]) * t + nx, o[1] + (m[1] - o[1]) * t + nz], a0 = A((j + 0.06) / n), a1 = A((j + 0.94) / n), y = y0 + 3 + f * 3.2, s = signs.get(key);
          s.quad(q(...a0, y), q(...a1, y), q(...a1, y + 1.15), q(...a0, y + 1.15), [1, 1, 1], [sx, sy - 0.125, sx + 0.33, sy - 0.125, sx + 0.33, sy, sx, sy]);
        }
      }
    }
  }
  for (const [k, b] of wallBufs) add(b.done(), styles[+k.split(',')[2]], { cast: true });
  for (const b of roofs.values()) add(b.done(), roofMat);
  for (const b of signs.values()) add(b.done(), signMat, { reach: 550 });

  // ---------- instances ----------
  const scatter = (geometry, material, list, { cast = true, size = 420, from = 0, reach = 600 } = {}) => {
    const cells = new Map();
    for (const e of list) { const k = `${Math.floor(e[0] / size)},${Math.floor(e[2] / size)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(e); }
    for (const es of cells.values()) {
      const m = new THREE.InstancedMesh(geometry, material, es.length); m.castShadow = cast; m.receiveShadow = false;
      es.forEach((e, i) => { m.setMatrixAt(i, at(e[0], e[1], e[2], 0, e[3] ?? 0, 0, e[4] ?? 1, e[5] ?? e[4] ?? 1, e[4] ?? 1)); if (e[6]) m.setColorAt(i, e[6]); });
      m.computeBoundingSphere(); scene.add(m); shown.push([m, from, reach]);
    }
  };
  const cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
  const flatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  scatter(join([[cyl(0.75, 0.75, 1.3, 10), '#ffffff', at(0, 1, 0)], [cyl(0.1, 0.75, 0.3, 10), '#ffffff', at(0, 1.8, 0)], [new THREE.BoxGeometry(1.3, 0.35, 1.3), '#777777', at(0, 0.18, 0)]]), flatMat, tanks.filter(([p]) => isNear(p[0], p[2], 260)).map(([p, y]) => [...p, 0, 1, 1, new THREE.Color(y ? '#e0a92e' : '#4a86b8')]), { cast: false });

  const crown = (tones, seed, detail) => { const r = random(seed), parts = [[cyl(0.1, 0.19, 2.6, 6), '#5b4636', at(0, 1.3, 0)], [cyl(0.05, 0.09, 1.7, 5), '#5b4636', at(0.45, 2.9, 0, 0, 0, -0.6)], [cyl(0.05, 0.09, 1.6, 5), '#5b4636', at(-0.4, 2.8, 0.2, 0.3, 0, 0.6)]]; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.75 + r() * 0.65 : 0; parts.push([ico(0.85 + r() * 0.5, detail), tones[i % tones.length], at(Math.cos(a) * d, 3.4 + r() * 1.7, Math.sin(a) * d, r() * 3, r() * 3, 0, 1, 0.8, 1)]); } return join(parts); };
  const cherry = [], green = [], reeds = [], lamps = [], benches = [], r2 = random(21);
  for (let s = 60; s < P.length - 420; s += 9) {
    const p = P.at(s), river = p.z < -1240 && geo.pathDrop(s) > 4.5, y = (x, z) => geo.terrain(x, z);
    const put = (list, off, scale) => { const q = P.at(s, off + (r2() - 0.5) * 1.5); if (geo.pathDrop(s) > 1 && !geo.covered(q.x, q.z, y(q.x, q.z))) list.push([q.x, y(q.x, q.z) - 0.1, q.z, r2() * 6, scale * (0.85 + r2() * 0.4)]); };
    if (river) { put(cherry, 22, 1.5); put(cherry, 34, 1.6); if (r2() < 0.4) put(cherry, 8, 1.2); } else if (r2() < 0.35) put(r2() < 0.5 ? cherry : green, -3.7, 0.62);
    if (geo.pathDrop(s) > 4.5) for (let k = 0; k < (low ? 3 : 7); k++) { const o = river ? -(9 + r2() * 5) : r2() < 0.6 ? -(4.2 + r2() * 1.6) : -(22 + r2() * 3), q = P.at(s + r2() * 9, o); reeds.push([q.x, y(q.x, q.z) - 0.05, q.z, r2() * 6, 0.7 + r2() * 0.7]); }
    if (Math.round(s / 9) % 4 === 0) { const q = P.at(s, geo.pathDrop(s) > 1 ? 2.75 : 3.2); if (!geo.net.driven(q.x, q.z, 1.7) || geo.pathDrop(s) > 4) lamps.push([q.x, geo.surface(q.x, q.z, geo.pathY(s)) - 0.05, q.z, Math.atan2(-p.tx, -p.tz) + 0, 1]); }
    if (Math.round(s / 9) % 17 === 5 && geo.pathDrop(s) > 4.5) { const q = P.at(s, river ? 4.4 : 3.3); benches.push([q.x, y(q.x, q.z), q.z, Math.atan2(p.tx, p.tz) + Math.PI / 2, 1]); }
  }
  for (const r of geo.roads) {
    if (r.kind === 'rail' || r.kind === 'trunk') continue;
    let carry = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let k = carry; k < l; k += 16) for (const e of [-1, 1]) { const x = a[0] + ((b[0] - a[0]) * k) / l - ((b[1] - a[1]) / l) * (r.half + 1.4) * e, z = a[1] + ((b[1] - a[1]) * k) / l + ((b[0] - a[0]) / l) * (r.half + 1.4) * e; if (geo.depth(x, z) > 0 || !isNear(x, z, 330)) continue; const p = P.near(x, z); if (p && Math.abs(p.d) < 3.5) continue; const t = toRoad(x, z); if (t && t[0] < 4.4) continue; if (geo.net.driven(x, z, 2.6)) continue; const q = { x, z }; if (geo.pushOut(q, 0.6)) continue; green.push([x, geo.street(x, z), z, r2() * 6, 0.95 + r2() * 0.5]); }
      carry = (((carry - l) % 16) + 16) % 16;
    }
  }
  for (const [tones, seed, list] of [[['#f8ccd6', '#fde2e8', '#f4bac8', '#fff0f3'], 2, cherry], [['#88ae48', '#9fc152', '#769c40', '#b1cc62'], 3, green]]) {
    scatter(crown(tones, seed, 1), flatMat, list, { size: 110, reach: 130 });
    scatter(crown(tones, seed, 0), flatMat, list, { size: 110, from: 130, reach: 900, cast: false });
  }
  for (const [x, y, z, , k = 1] of [...cherry, ...green]) geo.addSolid(x, z, 0.17 * k, y, 3 * k, 'tree');
  for (const [x, y, z] of lamps) geo.addSolid(x, z, 0.08, y, 4, 'post');
  for (const [x, y, z] of benches) geo.addSolid(x, z, 0.5, y, 0.8, 'bench');
  const blade = new Buf(), r3 = random(8);
  for (let i = 0; i < 9; i++) { const a = r3() * 6.3, x = (r3() - 0.5) * 0.9, z = (r3() - 0.5) * 0.9, h = 0.6 + r3() * 0.7, w = 0.045, c = [Math.cos(a) * w, Math.sin(a) * w], b = [(r3() - 0.5) * 0.5, (r3() - 0.5) * 0.5], g = 0.8 + r3() * 0.4; blade.quad([x - c[0], 0, z - c[1]], [x + c[0], 0, z + c[1]], [x + b[0] + c[0] * 0.2, h, z + b[1] + c[1] * 0.2], [x + b[0] - c[0] * 0.2, h, z + b[1] - c[1] * 0.2], [0.42 * g, 0.55 * g, 0.2 * g]); }
  scatter(blade.done(), mat({ side: THREE.DoubleSide }), reeds, { cast: false, size: 110, reach: 190 });
  scatter(join([[cyl(0.05, 0.08, 4.2, 6), '#3f5a50', at(0, 2.1, 0)], [cyl(0.03, 0.03, 1.2, 5), '#3f5a50', at(-0.55, 4.15, 0, 0, 0, Math.PI / 2)]]), flatMat, lamps);
  const bulb = new THREE.MeshStandardMaterial({ color: '#f5f2e6', emissive: '#ffdfa6', emissiveIntensity: 0 }); glow.push([bulb, 4]);
  scatter(new THREE.BoxGeometry(0.7, 0.07, 0.22).translate(-0.95, 4.1, 0), bulb, lamps, { cast: false });
  const halo = paint(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, 'rgba(255,214,150,.9)'); q.addColorStop(0.5, 'rgba(255,200,130,.32)'); q.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
  const pool = new THREE.MeshBasicMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  scatter(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2).translate(-1.6, 0.22, 0), pool, lamps, { cast: false, reach: 260 });
  scatter(join([[new THREE.BoxGeometry(1.7, 0.07, 0.42), '#a9743f', at(0, 0.45, 0)], [new THREE.BoxGeometry(1.7, 0.35, 0.05), '#a9743f', at(0, 0.8, -0.2)], [new THREE.BoxGeometry(0.08, 0.45, 0.4), '#444', at(-0.7, 0.22, 0)], [new THREE.BoxGeometry(0.08, 0.45, 0.4), '#444', at(0.7, 0.22, 0)]]), flatMat, benches);

  // ---------- Line 2 ----------
  const V = geo.viaduct, D = geo.dorim, deckY = (s) => { const a = D.at(s, V.off); return geo.street(a.x, a.z) + 7.2; };
  const extrude = (s0, s1, step, profile, material, color = [1, 1, 1], cast = true) => {
    for (let S = s0; S < s1; S += 200) {
      const b = new Buf(), end = Math.min(s1, S + 200);
      for (let s = S; s < end - 0.01; s += step) { const e = Math.min(end, s + step), A = D.at(s), B = D.at(e), ya = deckY(s), yb = deckY(e), pt = (q, y, [o, h]) => [q.x - q.tz * (V.off + o), y + h, q.z + q.tx * (V.off + o)]; for (let k = 0; k < profile.length; k++) { const m = profile[k], n = profile[(k + 1) % profile.length]; b.quad(pt(A, ya, m), pt(A, ya, n), pt(B, yb, n), pt(B, yb, m), color, [0, s / 4, 1, s / 4, 1, e / 4, 0, e / 4]); } }
      add(b.done(), material, { cast });
    }
  };
  extrude(V.from, V.to, 10, [[-5, 1.1], [-4.8, 1.1], [-4.8, 0], [4.8, 0], [4.8, 1.1], [5, 1.1], [5, -0.4], [2.6, -1.5], [-2.6, -1.5], [-5, -0.4]], concrete);
  for (const o of [-2.2, 2.2]) extrude(V.from, V.to, 10, [[o - 1.5, 0.12], [o + 1.5, 0.12], [o + 1.5, 0], [o - 1.5, 0]], roadMats.rail, [1, 1, 1], false);
  const piers = new Map();
  for (let s = V.from + 10; s < V.to; s += 30) { const p = D.at(s, V.off - 6), q = D.at(s, V.off), y = geo.terrain(p.x, p.z) - 1; if (geo.net.driven(p.x, p.z, 2.2)) continue; const b = cell(piers, p.x, p.z), a = Math.atan2(q.tz, q.tx); geo.addSolid(p.x, p.z, 0.95, y, 9, 'pillar'); b.box(p.x, y, p.z, 1.7, deckY(s) - 2.6 - y, 1.7, a, [0.95, 0.94, 0.9]); b.box((p.x + q.x) / 2, deckY(s) - 3, (p.z + q.z) / 2, 2, 1.7, 9.5, a, [0.95, 0.94, 0.9], true); }
  for (const b of piers.values()) add(b.done(), concrete, { cast: true });
  const white = mat({ color: '#e9ebe8', roughness: 0.5, side: THREE.DoubleSide });
  const NAMES = { sindaebang: ['신대방', 'Sindaebang'], guro: ['구로디지털단지', 'Guro Digital Complex'], daerim: ['대림', 'Daerim'] };
  const board = (ko, en, w = 7, h = 1.7) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.18, emissiveMap: null, map: paint(1024, 250, (g) => { g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, 1024, 250); g.fillStyle = '#00a84d'; g.fillRect(0, 0, 1024, 26); g.fillRect(0, 224, 1024, 26); g.beginPath(); g.arc(120, 125, 66, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 92px "IBM Plex Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2', 120, 130); g.fillStyle = '#1b1f1d'; g.font = '700 84px "IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif'; g.fillText(ko, 600, 105, 760); g.font = '500 40px "IBM Plex Sans KR", sans-serif'; g.fillText(en, 600, 178, 760); }, { repeat: false }) }));
  for (const [id, s] of Object.entries(V.stops)) {
    extrude(s - 100, s + 100, 20, [[-9, 1.1], [-5, 1.1], [-5, -1.6], [-9, -1.6]], concrete, [0.95, 0.95, 0.95]);
    extrude(s - 100, s + 100, 20, [[5, 1.1], [9, 1.1], [9, -1.6], [5, -1.6]], concrete, [0.95, 0.95, 0.95]);
    extrude(s - 95, s + 95, 19, [[-9.6, 6], [0, 7.6], [9.6, 6], [9.6, 5.7], [0, 7.2], [-9.6, 5.7]], white);
    for (const e of [-1, 1]) extrude(s - 98, s + 98, 14, e < 0 ? [[-9, 5.8], [-8.9, 5.8], [-8.9, 1.1], [-9, 1.1]] : [[8.9, 5.8], [9, 5.8], [9, 1.1], [8.9, 1.1]], new THREE.MeshStandardMaterial({ color: '#7fb6a2', transparent: true, opacity: 0.45, roughness: 0.2, side: THREE.DoubleSide, vertexColors: true }), [1, 1, 1], false);
    for (const [ds, e] of [[-60, 9.4], [30, 9.4], [-20, -9.4]]) { const q = D.at(s + ds, V.off + e), m = board(...NAMES[id]); m.position.set(q.x, deckY(s) + 0.1, q.z); m.rotation.y = Math.atan2(-q.tz * Math.sign(e), q.tx * Math.sign(e)); scene.add(m); }
    // a board hanging over the cycle path
    const q = P.near(...[D.at(s - 104, 13.5)].flatMap((a) => [a.x, a.z])), a = P.at(q.s), m = board(...NAMES[id], 3.4, 0.83); m.position.set(a.x, geo.pathY(q.s) + 3.35, a.z); m.rotation.y = Math.atan2(-a.tx, -a.tz); scene.add(m);
  }

  // ---------- the office ----------
  const [ox, oz] = geo.data.office, oh = geo.houses.find((h) => h.style === 5), cap = add((() => { const b = new Buf(); b.box(ox, geo.street(ox, oz) + 45.6, oz, 26, 5, 20, oh.a, [0.24, 0.42, 0.5]); return b.done(); })(), mat({ roughness: 0.4 }), { cast: true });
  cap.name = 'office';

  // ---------- sky ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glowC: { value: new THREE.Color() }, cloud: { value: 0.5 }, t: { value: 0 }, stars: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,glowC;uniform float cloud,t,stars;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(low,top,pow(y,.55));float s=max(dot(v,sun),0.);c+=glowC*(pow(s,6.)*.35+pow(s,900.)*6.);
      vec2 p=v.xz/(y+.12)*1.4+t*.004;float f=n(p)*.5+n(p*2.1)*.26+n(p*4.3)*.14+n(p*9.)*.08;float k=smoothstep(1.-cloud*.72,1.12-cloud*.45,f)*smoothstep(.02,.22,y);
      c=mix(c,mix(low,vec3(1.),.55)*(1.-stars*.85)+glowC*s*.25,k*.85);c+=stars*step(.9975,h(floor(v.xy*260.)+floor(v.z*260.)))*(1.-k)*y;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  const hemi = new THREE.HemisphereLight('#cfe3ff', '#a89c86', 1.2); scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog('#cfdbe2', 160, 1900);

  const LOOKS = {
    morning: { top: '#4f8fca', low: '#dfe8e6', glow: '#ffe2b0', sun: '#ffe9c8', power: 3.6, hemi: 2.45, dir: [0.75, 0.5, 0.42], cloud: 0.42, night: 0, fog: '#d3dfe0', exp: 1.0 },
    evening: { top: '#4a5b98', low: '#f3b98a', glow: '#ff9a55', sun: '#ffb27a', power: 3.2, hemi: 2.1, dir: [-0.9, 0.23, -0.15], cloud: 0.62, night: 0.45, fog: '#dfb395', exp: 0.95 },
    night: { top: '#070d1f', low: '#2b3a55', glow: '#9fb6e8', sun: '#a9bfec', power: 0.8, hemi: 1.0, dir: [0.4, 0.7, -0.5], cloud: 0.35, night: 1, fog: '#232f45', exp: 1.15 },
    rain: { top: '#7b8990', low: '#b9c2c3', glow: '#d8dde0', sun: '#dfe6ea', power: 0.9, hemi: 3.3, dir: [0.3, 0.9, 0.2], cloud: 1, night: 0.28, fog: '#aeb8ba', exp: 1.0 },
  };
  let look = LOOKS.morning;
  const world = {
    night, exposure: 1, wetness: 0, next: -9,
    setLook(name) {
      look = LOOKS[name]; const u = sky.material.uniforms, d = new THREE.Vector3(...look.dir).normalize(), rain = name === 'rain';
      u.top.value.set(look.top); u.low.value.set(look.low); u.glowC.value.set(look.glow); u.sun.value.copy(d); u.cloud.value = look.cloud; u.stars.value = name === 'night' ? 1 : 0;
      sun.color.set(look.sun); sun.intensity = look.power; hemi.intensity = look.hemi; hemi.color.set(look.top).lerp(new THREE.Color('#fff'), 0.45);
      scene.fog.color.set(look.fog); scene.fog.near = rain ? 40 : 130; scene.fog.far = rain ? 800 : 1450; far.material.color.set('#8d8c86').lerp(scene.fog.color, 0.75);
      night.value = look.night; world.wetness = rain ? 1 : 0; world.exposure = look.exp;
      for (const [m, k, min = 0] of glow) m.emissiveIntensity = min + k * look.night;
      pool.opacity = look.night > 0.4 ? 0.85 * look.night : 0;
      for (const m of wet) { m.roughness = rain ? 0.34 : 0.92; m.color.setScalar(rain ? 0.62 : 1); }
    },
    update(t, eye) {
      if (!(t < this.next && t > this.next - 1)) { // twice a second: draw only what can be seen from here
        this.next = t + 0.4;
        for (const [m, a, b] of shown) { const q = m.boundingSphere ?? m.geometry.boundingSphere, d = Math.hypot(q.center.x - eye.x, q.center.z - eye.z); m.visible = a ? d >= a + 50 && d - q.radius < b : (b === 130 ? d < b + 50 : d - q.radius < b); }
      }
      ripple.offset.set(t * 0.004, -t * 0.03); sky.material.uniforms.t.value = t; sky.position.copy(eye);
      const g = 140 / sun.shadow.mapSize.x * 8, x = Math.round(eye.x / g) * g, z = Math.round(eye.z / g) * g, d = sky.material.uniforms.sun.value;
      sun.target.position.set(x, eye.y - 2, z); sun.position.set(x + d.x * 200, eye.y + d.y * 200, z + d.z * 200);
    },
    deckY, DEPTH,
  };
  world.setLook('morning');
  return world;
}
