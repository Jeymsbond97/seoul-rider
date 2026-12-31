// The people in the street. They walk, step aside, get knocked over, get up, and then run away or fight back.
import * as THREE from 'three';
import { random, paint } from './kit.js';
import { createHuman } from './human.js';

const COATS = ['#c8472f', '#2c5b8a', '#e9e4d6', '#4f7a4b', '#77549c', '#d99b2b', '#2d3138', '#d77f94'], TROUSERS = ['#2f3a4a', '#5a5348', '#23262b'];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createCrowd(geo, scene, { count = 26 } = {}) {
  const P = geo.path, rnd = random(77), people = [];
  const shout = new THREE.SpriteMaterial({ depthTest: true, map: paint(256, 160, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(8, 8, 240, 112, 30); c.fill(); c.beginPath(); c.moveTo(105, 116); c.lineTo(128, 154); c.lineTo(150, 116); c.fill(); c.fillStyle = '#d5372a'; c.font = '700 84px "IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('야!', 128, 68); }, { repeat: false }) });
  for (let i = 0; i < count + 2; i++) {
    const old = i % 4 === 1, driver = i >= count;
    const h = createHuman({ coat: COATS[(i * 3) % COATS.length], trousers: TROUSERS[i % 3], hair: old ? '#b9b5ae' : ['#1c1613', '#3a261b'][i % 2], cap: i % 5 === 2, tall: 0.94 + rnd() * 0.12 });
    const yell = new THREE.Sprite(shout); yell.scale.set(0.62, 0.39, 1); yell.position.y = 2.12; yell.visible = false; h.g.add(yell); scene.add(h.g);
    people.push({ h, yell, old, driver, x: 0, y: 0, z: 0, heading: 0, vx: 0, vz: 0, vy: 0, mode: driver ? 'off' : 'walk', t: 0, hp: 100, side: 0, s: 0, dir: rnd() < 0.5 ? 1 : -1, off: rnd() < 0.7 ? 1.6 : -1.6, v: 0.9 + rnd() * 0.7, phase: rnd() * 6, front: -1, swing: 0, brave: !old && rnd() < 0.65, first: true });
  }
  // Beside the stream they use the path. In the streets they use the pavement: the first ground next to the way
  // that is neither asphalt nor a house. Where a street crosses, there is no such ground: that is a crossing.
  const STEP = 3, walkway = [1, -1].map((e) => {
    const n = Math.ceil(P.length / STEP) + 1, off = [], road = [];
    for (let i = 0; i < n; i++) {
      const s = i * STEP; if (geo.pathDrop(Math.min(s, P.length)) > 0.05) { off.push(1.6); road.push(false); continue; }
      let hit = null; for (let o = 2.4; o < 17; o += 0.4) { const a = P.at(s, o * e), q = { x: a.x, z: a.z }; if ([-0.7, 0, 0.7].every((d) => !geo.asphalt(a.x - a.tz * d, a.z + a.tx * d)) && !geo.pushOut(q, 0.55) && !geo.hitSolid({ x: a.x, z: a.z }, 0.35, geo.street(a.x, a.z))) { hit = o; break; } }
      off.push(hit); road.push(hit === null);
    }
    let last = off.findIndex((o) => o !== null); for (let i = 0; i < n; i++) if (off[i] === null) { let k = i; while (k < n && off[k] === null) k++; const a = i ? off[i - 1] : off[k] ?? 5, b = off[k] ?? a; for (let m = i; m < k; m++) off[m] = a + ((b - a) * (m - i + 1)) / (k - i + 1); i = k; }
    const soft = off.map((o, i) => (road[i] ? o : Math.max(o, off.slice(Math.max(0, i - 1), i + 2).reduce((x, y) => x + y, 0) / 3)));
    return { off: soft, road };
  });
  const lane = (p, s = p.s) => { const w = walkway[p.off > 0 ? 0 : 1], u = geo.clamp(s / STEP, 0, w.off.length - 1.001), i = u | 0, o = w.off[i] + (w.off[i + 1] - w.off[i]) * (u - i); return Math.sign(p.off) * (o + (geo.pathDrop(geo.clamp(s, 0, P.length)) > 0.05 ? p.side * 0.45 : 0)); };
  const onRoad = (p, s = p.s) => { const w = walkway[p.off > 0 ? 0 : 1]; return !!w.road[geo.clamp(Math.round(s / STEP), 0, w.road.length - 1)]; };

  const act = (p, mode) => { p.mode = mode; p.t = 0; p.swing = 0; };

  /** Knocks somebody over with the velocity vx, vz. */
  const knock = (p, vx, vz, damage = 0, byCar = false) => {
    p.byCar = byCar; // hit by a driver: no reason to blame the boy
    if (p.mode === 'down' || p.mode === 'off') return;
    p.vx = vx; p.vz = vz; p.vy = 1.3 + Math.min(2.6, Math.hypot(vx, vz) * 0.28); p.hp -= damage;
    p.front = vx * Math.sin(p.heading) + vz * Math.cos(p.heading) > 0 ? 1 : -1; act(p, 'down'); p.rest = p.hp <= 0 ? 7 : 1.5 + Math.min(2, Math.hypot(vx, vz) * 0.2);
  };
  const scare = (x, z, r, except) => { for (const p of people) if (p !== except && p.mode === 'walk' && !p.first && Math.hypot(p.x - x, p.z - z) < r) act(p, 'flee'); };

  return {
    people, knock, lane, onRoad,
    ring(b) { let n = 0; for (const p of people) if (p.mode === 'walk' && Math.hypot(p.x - b.x, p.z - b.z) < 22) { p.side = 1; n++; } return n; },
    reset() { for (const p of people) { p.first = true; p.hp = 100; act(p, p.driver ? 'off' : 'walk'); } },
    /** The driver who was pulled out of a car. */
    eject(x, z, y, vx, vz, heading) {
      const p = people.find((q) => q.driver && q.mode === 'off') ?? people.filter((q) => q.driver).sort((a, b) => b.t - a.t)[0];
      Object.assign(p, { x, y: y + 0.3, z, heading, hp: 100, first: false, brave: Math.random() < 0.7 }); act(p, 'walk'); knock(p, vx, vz, 5); return p;
    },
    /** A punch from the boy. Returns 'hit', 'out' or null. */
    punch(me) {
      let best = null, bd = 1.45;
      for (const p of people) { if (p.mode === 'down' || p.mode === 'off') continue; const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(p.y - me.y) < 1.2 && Math.abs(wrap(Math.atan2(dx, dz) - me.heading)) < 1.0) { bd = d; best = p; } }
      if (!best) return null;
      const p = best, fx = Math.sin(me.heading), fz = Math.cos(me.heading); p.hp -= 21 + Math.random() * 9; scare(p.x, p.z, 11, p);
      if (p.hp <= 0) { knock(p, fx * 2.6, fz * 2.6); return 'out'; }
      p.vx = fx * 2.2; p.vz = fz * 2.2; p.next = p.old || (!p.brave && Math.random() < 0.6) ? 'flee' : 'angry'; act(p, 'hurt'); return 'hit';
    },
    update(dt, t, me, ps, events, clear = () => true) {
      for (const p of people) {
        if (p.mode === 'off') { p.h.g.visible = false; continue; }
        p.t += dt;
        const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz), wasFirst = p.first;
        // too far away: comes back as a new person further along the path
        if (p.first || (p.mode === 'walk' ? p.s < ps - 60 || p.s > ps + 330 : d > 150)) {
          if (p.driver) { act(p, 'off'); continue; }
          act(p, 'walk'); p.hp = 100; p.side = 0; p.s = p.first ? ps + 18 + Math.random() * 300 : ps + (p.s < ps ? 230 + Math.random() * 90 : -30 - Math.random() * 20); p.first = false;
          const a = P.at(p.s, lane(p)); p.x = a.x; p.z = a.z;
        }
        let speed = 0;
        if (p.mode === 'walk') {
          // at the kerb: wait for the signal, or for a gap in the traffic
          let wait = false; const kerb = p.s + p.dir * 1.6; if (!onRoad(p) && onRoad(p, kerb)) { let end = kerb; while (onRoad(p, end) && Math.abs(end - kerb) < 60) end += p.dir * STEP; wait = !clear(p, kerb, end, Math.abs(end - p.s) / 1.7); }
          const pace = onRoad(p) ? Math.max(1.5, p.v) : p.v; p.waits = wait; if (!wait) p.s += p.dir * pace * dt; if (p.side > 0) p.side = Math.max(0, p.side - dt * 0.12);
          const a = P.at(p.s, lane(p)), ex = a.x - p.x, ez = a.z - p.z, l = Math.hypot(ex, ez), go = Math.min(l, (p.v + Math.min(2.4, l * 1.2)) * dt);
          if (l > 0.001) { p.x += (ex / l) * go; p.z += (ez / l) * go; }
          p.heading += wrap((l > 1.5 ? Math.atan2(ex, ez) : Math.atan2(a.tx * p.dir, a.tz * p.dir)) - p.heading) * Math.min(1, wasFirst ? 1 : dt * 6); speed = l > 1.5 ? 2.2 : wait ? 0 : pace;
          p.h.g.visible = p.s > 8 && p.s < P.length - 12;
        } else if (p.mode === 'down') {
          p.x += p.vx * dt; p.z += p.vz * dt; const k = Math.exp(-dt * (p.vy === 0 ? 5 : 0.6)); p.vx *= k; p.vz *= k;
          if (p.t > p.rest) act(p, 'rise');
        } else if (p.mode === 'rise') { if (p.t > 1.1) { act(p, p.byCar ? 'walk' : p.hp <= 0 || !p.brave ? 'flee' : 'angry'); p.byCar = false; if (p.hp <= 0) p.hp = 40; } }
        else if (p.mode === 'hurt') { p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 5; p.vz *= 1 - dt * 5; if (p.t > 0.42) act(p, p.next); }
        else if (p.mode === 'flee') { p.heading += wrap(Math.atan2(-dx, -dz) - p.heading) * Math.min(1, dt * 6); speed = 4.3; if (p.t > 7) { p.s = P.near(p.x, p.z)?.s ?? p.s; act(p, 'walk'); } }
        else if (p.mode === 'angry') {
          p.heading += wrap(Math.atan2(dx, dz) - p.heading) * Math.min(1, dt * 8);
          if (d > 24 || p.t > 30 || (me.mode !== 'foot' && (Math.abs(me.v) > 5 && d > 8))) { p.s = P.near(p.x, p.z)?.s ?? p.s; act(p, 'walk'); }
          else if (p.swing > 0) {
            const was = p.swing; p.swing += dt / 0.62;
            if (was < 0.5 && p.swing >= 0.5 && d < 1.35 && Math.abs(me.y - p.y) < 1.2 && me.mode !== 'fall' && me.mode !== 'car') events.push({ type: 'punched', p, vx: dx / (d || 1), vz: dz / (d || 1) });
            if (p.swing >= 1) { p.swing = 0; p.wait = 0.45 + Math.random() * 0.8; p.left = !p.left; }
          } else if (d > 1.05) speed = me.mode === 'fall' ? 0 : 3.5; else if ((p.wait = (p.wait ?? 0.3) - dt) < 0 && me.mode !== 'fall') p.swing = 0.001;
        }
        if (speed && p.mode !== 'walk') { p.x += Math.sin(p.heading) * speed * dt; p.z += Math.cos(p.heading) * speed * dt; }
        if (p.mode !== 'walk') { const q = { x: p.x, z: p.z }; geo.pushOut(q, 0.3); geo.hitSolid(q, 0.25, p.y); if (Math.abs(geo.surface(q.x, q.z, p.y + 0.4) - p.y) < 1.2 || p.vy) { p.x = q.x; p.z = q.z; } }
        const floor = geo.surface(p.x, p.z, p.mode === 'walk' ? geo.pathY(Math.max(0, Math.min(P.length, p.s))) + 0.3 : p.y + 0.4);
        if (p.vy || (p.mode !== 'walk' && p.y > floor + 0.4)) { p.vy -= 9.8 * dt; p.y += p.vy * dt; if (p.y <= floor) { if (p.vy < -1.5) events.push({ type: 'thud', d }); p.y = floor; p.vy = 0; } } else p.y = floor;
        // draw
        p.phase += speed * dt * (speed > 3 ? 2.6 : 3.9);
        const h = p.h; h.g.position.set(p.x, p.y, p.z); h.g.rotation.y = p.heading; if (p.mode !== 'walk') h.g.visible = true;
        p.yell.visible = p.mode === 'angry' && p.t < 2.2;
        if (d > 170 && wasFirst === false) continue;
        const under = (x, z) => { const y = geo.surface(x, z, p.y + 0.2); return Math.abs(y - p.y) < 0.9 ? y : p.y; };
        if (p.mode === 'down') { p.vy ? h.pose('fly', dt, p.front, t) : h.pose('down', dt, p.front); h.settle(under, !p.vy); }
        else if (p.mode === 'rise') { h.pose('rise', dt, p.front, Math.min(1, p.t / 1.1)); h.settle(under, false); }
        else if (p.mode === 'hurt') h.pose('hurt', dt); else if (p.swing > 0) h.pose('punch', dt, !!p.left, p.swing);
        else if (speed) h.pose('walk', dt, p.phase, speed > 3 ? 1.35 : 0.8); else h.pose(p.mode === 'angry' ? 'guard' : 'idle', dt, t + p.phase);
      }
    },
  };
}
