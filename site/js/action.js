// What the boy does with his body: ride, walk, fall, fight, take a car. Decides who is "me" at the moment.
import { createHuman } from './human.js';
import { createFoot } from './player.js';

export function createAction({ geo, bike, life, audio, rider, scene, on }) {
  const { crowd, cars } = life, foot = createFoot(geo), man = createHuman(rider.look), P = geo.path;
  man.g.visible = false; scene.add(man.g);
  let jack = null, shut = null, resume = false, calm = 0, faint = 0;
  const a = {
    me: bike, hp: 100, foot, flash: 0,
    reset() { a.me = bike; a.hp = 100; jack = shut = null; faint = 0; resume = false; bike.down = false; foot.mode = 'foot'; foot.ready = 0; cars.swing(null); man.g.visible = false; },
    mount() { bike.down = false; bike.v = 0; bike.lean = 0; bike.y = geo.surface(bike.x, bike.z, bike.y + 0.5); a.me = bike; },
    get busy() { return !!jack || a.me.mode === 'fall'; },
    get driving() { return a.me.mode === 'car'; },
  };
  const hurt = (n) => { a.hp = Math.max(0, a.hp - n); calm = 0; a.flash = 1; };
  /** Throws the boy off whatever he is on. */
  const fall = (vx, vz, vy, damage, auto) => {
    if (a.me.mode === 'fall') return;
    if (jack) { cars.swing(null); jack = null; }
    if (a.me === bike) { Object.assign(foot, { x: bike.x, y: bike.y + 0.25, z: bike.z, heading: bike.heading }); bike.down = true; bike.x -= vx || vz ? Math.sin(bike.heading) * 0.45 : 0; bike.z -= vx || vz ? Math.cos(bike.heading) * 0.45 : 0; bike.v = 0; bike.vy = 0; bike.air = false; bike.y = geo.surface(bike.x, bike.z, bike.y); resume = !!auto; }
    a.me = foot; foot.throw(vx, vz, vy); hurt(damage); on.fall();
  };
  const near = (o, r) => Math.hypot(o.x - a.me.x, o.z - a.me.z) < r && Math.abs(o.y - a.me.y) < 1.5;
  /** What E would do now: 'getOn', 'getOff', 'takeCar', 'slow' or null. */
  a.option = () => {
    if (a.busy) return null;
    if (a.me === bike) return Math.abs(bike.v) < 4 ? 'getOff' : null;
    if (a.driving) return Math.abs(a.me.v) < 4 ? 'getOff' : 'slow';
    const c = cars.reach(foot); if (near(bike, 2.1) && (!c || Math.hypot(bike.x - foot.x, bike.z - foot.z) < 1.3)) return 'getOn';
    return c ? 'takeCar' : null;
  };
  const stepOut = (x, z, y, heading) => { const p = { x, z }; geo.pushOut(p, 0.35); geo.hitSolid(p, 0.3, y); Object.assign(foot, { mode: 'foot', x: p.x, z: p.z, y: geo.surface(p.x, p.z, y + 0.3), heading, v: 0, vx: 0, vz: 0, vy: 0, swing: 0, stagger: 0 }); a.me = foot; };
  a.use = () => {
    const o = a.option();
    if (o === 'getOn') a.mount();
    else if (o === 'getOff' && a.me === bike) { const c = Math.cos(bike.heading), s = Math.sin(bike.heading); bike.v = 0; bike.lean = 0; stepOut(bike.x + c * 0.6, bike.z - s * 0.6, bike.y, bike.heading); }
    else if (o === 'getOff') { const c = a.me; c.v = 0; c.mode = 'parked'; c.pitch ??= 0; const q = cars.world(c, c.W / 2 + 0.6, 0); audio.door(); shut = { c, k: 1 }; stepOut(q.x, q.z, c.y, c.heading); }
    else if (o === 'takeCar') { const c = cars.reach(foot); jack = { c, t: 0, driver: c.mode === 'ai', x: foot.x, z: foot.z }; c.v = 0; c.mode = 'parked'; c.pitch ??= 0; shut = null; }
    return o;
  };
  a.punch = () => { if (a.me === foot && foot.mode === 'foot' && !jack) { foot.punch(); foot.ready = 6; } };

  /** One frame of whatever he is doing. auto: the bicycle was riding by itself. */
  a.step = (dt, i, yaw, wet, auto) => {
    const events = [], me = a.me; calm += dt; a.flash = Math.max(0, a.flash - dt * 1.8); foot.ready = Math.max(0, (foot.ready ?? 0) - dt);
    if (calm > 6 && a.hp > 0) a.hp = Math.min(100, a.hp + dt * 4);
    if (faint > 0) { faint -= dt; if (faint <= 0) { a.hp = 100; on.wake(); a.reset(); return events; } }
    if (shut) { shut.k -= dt * 2.4; cars.swing(shut.c, Math.max(0, shut.k)); if (shut.k <= 0) { cars.swing(null); audio.door(); shut = null; } }
    if (me === bike) {
      let left = dt; while (left > 1e-6) { const h = Math.min(left, 1 / 120); bike.step(h, i, wet); i.hop = false; left -= h; if (bike.hit > 4) break; }
      const v = bike.v, fx = Math.sin(bike.heading), fz = Math.cos(bike.heading);
      if (bike.hit > 4.4) { const k = bike.hit; bike.hit = 0; audio.crash(Math.min(1, k / 10)); fall(-fx * k * 0.12, -fz * k * 0.12, 1.4 + k * 0.12, 4 + k * 1.6, auto); on.say('tree'); }
      else for (const p of crowd.people) {
        if (p.mode === 'off' || p.mode === 'down' || p.mode === 'rise') continue;
        const dx = p.x - bike.x, dz = p.z - bike.z, d = Math.hypot(dx, dz); if (d > 0.6 || Math.abs(p.y - bike.y) > 1.2) continue;
        if (Math.abs(v) > 2.6) {
          crowd.knock(p, fx * v * 0.75 + (dx / d) * 0.8, fz * v * 0.75 + (dz / d) * 0.8, 5 + Math.abs(v) * 2.4); audio.thud(); on.rude(20); on.say('hitMan');
          if (Math.abs(v) > 6.4) fall(fx * v * 0.45, fz * v * 0.45, 2, 8, auto); else bike.v *= 0.35;
          break;
        }
        bike.v *= 0.6; p.x += (dx / (d || 1)) * (0.62 - d); p.z += (dz / (d || 1)) * (0.62 - d);
      }
    } else if (jack) {
      const j = jack, c = j.c, q = cars.world(c, c.W / 2 + 0.55, -0.05), was = j.t; j.t += dt; foot.v = 0; foot.ready = 0;
      const past = (x) => was < x && j.t >= x, side = Math.atan2(c.x - q.x, c.z - q.z);
      if (j.t < 0.45) { const k = j.t / 0.45; foot.x = j.x + (q.x - j.x) * k; foot.z = j.z + (q.z - j.z) * k; foot.heading = side; }
      if (past(0.45)) audio.door();
      cars.swing(c, j.t < 0.45 ? 0 : j.t < 0.75 ? (j.t - 0.45) / 0.3 : j.t > (j.driver ? 1.9 : 1.2) ? Math.max(0, 1 - (j.t - (j.driver ? 1.9 : 1.2)) * 4) : 1);
      if (j.driver && past(0.95)) { const o = cars.world(c, c.W / 2 + 1.25, -0.7), s = Math.sin(c.heading), k = Math.cos(c.heading); crowd.eject(o.x, o.z, c.y, k * 2.4 - s, -s * 2.4 - k, c.heading); audio.thud(0.7); on.rude(30); }
      const inn = j.driver ? 1.45 : 0.8; if (j.t > inn) { const k = Math.min(1, (j.t - inn) / 0.4), o = cars.world(c, (c.W / 2 + 0.55) * (1 - k) + 0.35 * k, -0.1); foot.x = o.x; foot.z = o.z; foot.heading = c.heading; }
      if (j.t > (j.driver ? 2.2 : 1.5)) { audio.door(); cars.swing(null); jack = null; c.mode = 'car'; c.steer = 0; c.v = 0; a.me = c; on.say('stole'); }
    } else if (me.mode === 'fall') { if (foot.landed > 1.5) { audio.thud(); foot.landed = 0; } if (foot.fall(dt) && a.hp > 0) { foot.mode = 'foot'; foot.v = 0; if (resume) { resume = false; on.resume(); } } }
    else if (me === foot) {
      if (foot.step(dt, { mx: i.turn, mz: i.go - i.brake, sprint: i.sprint, hop: i.hop }, yaw)) { const r = crowd.punch(foot); if (r) { audio.punch(); on.rude(8); if (r === 'out') on.say('out'); else on.fight(); } else audio.swish(); }
      if (!foot.vy) for (const p of crowd.people) { if (p.mode === 'off' || p.mode === 'down') continue; const dx = foot.x - p.x, dz = foot.z - p.z, d = Math.hypot(dx, dz); if (d < 0.5 && d > 0.001 && Math.abs(p.y - foot.y) < 1.2) { foot.x += (dx / d) * (0.5 - d); foot.z += (dz / d) * (0.5 - d); } }
    } else {
      let left = dt; while (left > 1e-6) { const h = Math.min(left, 1 / 60); cars.drive(me, h, i, events); left -= h; }
      for (const p of crowd.people) {
        if (p.mode === 'off' || p.mode === 'down' || Math.abs(p.y - me.y) > 1.2) continue; const [u, w] = cars.local(me, p); if (Math.abs(u) > me.W / 2 + 0.25 || Math.abs(w) > me.L / 2 + 0.25) continue;
        if (Math.abs(me.v) > 1.8) { const s = Math.sin(me.heading), k = Math.cos(me.heading); crowd.knock(p, s * me.v * 0.75 + k * Math.sign(u) * 1.5, k * me.v * 0.75 - s * Math.sign(u) * 1.5, Math.abs(me.v) * 5); me.v *= 0.88; audio.thud(); on.rude(25); on.say('hitMan'); }
        else { const q = cars.world(me, Math.sign(u || 1) * (me.W / 2 + 0.3), w); p.x = q.x; p.z = q.z; }
      }
    }
    return events;
  };
  /** Things that others did to him this frame. */
  a.react = (events, auto) => {
    for (const e of events) {
      if (e.type === 'horn') audio.horn(e.d, e.bus, e.long);
      else if (e.type === 'thud') { if (e.d < 40) audio.thud(1 - e.d / 40); }
      else if (e.type === 'crash') { audio.crash(Math.min(1, e.speed / 14)); hurt(Math.max(0, e.speed - 7) * 1.7); }
      else if (e.type === 'run') { audio.crash(Math.min(1, e.speed / 9)); fall(e.vx * 0.85, e.vz * 0.85, 1.6 + e.speed * 0.2, 6 + e.speed * 3, auto); on.say('wasHit'); }
      else if (e.type === 'ped') { crowd.knock(e.p, e.vx, e.vz, e.speed * 3, true); audio.thud(Math.max(0.1, 1 - Math.hypot(e.p.x - a.me.x, e.p.z - a.me.z) / 45)); }
      else if (e.type === 'into') { audio.crash(0.6); const s = Math.sin(bike.heading), k = Math.cos(bike.heading); fall(s * 1.2, k * 1.2, 2.2, 4 + e.speed * 1.5, auto); on.say('tree'); }
      else if (e.type === 'punched') { audio.punch(); if (a.me === bike) fall(e.vx * 2, e.vz * 2, 1.3, 8, auto); else if (a.me === foot && !jack) { hurt(8); foot.stagger = 0.35; foot.swing = 0; foot.vx = e.vx * 2.6; foot.vz = e.vz * 2.6; foot.ready = 6; } }
    }
    if (a.hp <= 0 && !faint) { if (a.driving) { const c = a.me; c.v = 0; c.mode = 'parked'; stepOut(cars.world(c, c.W / 2 + 0.7, 0).x, cars.world(c, c.W / 2 + 0.7, 0).z, c.y, c.heading); } fall(0, 0, 1.2, 0); faint = 3.4; on.say('faint'); }
  };
  a.draw = (dt, t, hide) => {
    const show = a.me !== bike && !a.driving; man.g.visible = show && !hide; if (!show) return;
    if (jack) { man.g.position.set(foot.x, foot.y, foot.z); man.g.rotation.y = foot.heading; man.pose(jack.t > (jack.driver ? 1.45 : 0.8) ? 'sit' : jack.t > 0.35 ? 'grab' : 'walk', dt, t * 9, 0.9); } else foot.draw(man, dt, t);
    if (foot.mode === 'fall' && a.hp <= 0 && !foot.vy) { man.pose('down', 1, foot.front); man.settle(foot.floorAt, true); }
  };
  return a;
}
