// Starts everything, runs the loop, and holds the rules of the four ways to play.
import * as THREE from 'three';
import { createGeo } from './geo.js';
import { createBike, autopilot } from './bike.js';
import { createWorld } from './world.js';
import { createRider } from './rider.js';
import { createLife } from './life.js';
import { createAudio } from './audio.js';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id), touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('seoulride.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('seoulride.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
let lang = store.get('lang', 'uz'); if (!WORDS[lang]) lang = 'uz';
let W = WORDS[lang];
const say = (text) => { const e = $('say'); e.textContent = text; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3600); };
const pause = () => new Promise((r) => setTimeout(r, 30));

async function boot() {
  const bar = (v) => { $('bar').style.width = v * 100 + '%'; };
  bar(0.08);
  const data = await (await fetch('data/corridor.json')).json(); bar(0.25);
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load('700 40px "IBM Plex Sans KR"', '신림'), document.fonts.load('400 40px "Black Han Sans"', '서울')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const geo = createGeo(data); bar(0.35); await pause();

  const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !touch, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, touch ? 1.25 : 1.6);
  renderer.setPixelRatio(ratio); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.15, 6500);
  const world = createWorld(geo, scene, { low: touch }); bar(0.8); await pause();
  const life = createLife(geo, scene, world, { low: touch }), rider = createRider(), bike = createBike(geo), audio = createAudio();
  scene.add(rider.root); bar(0.92); await pause();

  const P = geo.path;
  /** The place on the commute that is closest to a station. */
  const stopAt = (id) => { const [x, z] = data.stations[id]; let best = 0, d = 1e9; for (let s = 0; s < P.length; s += 10) { const a = P.at(s), e = Math.hypot(a.x - x, a.z - z); if (e < d) { d = e; best = s; } } return best; };
  const STOPS = [['신림', 'Sillim', 3], ['신대방', 'Sindaebang', stopAt('sindaebang')], ['구로디지털', 'Guro Digital', stopAt('guro')], ['대림', 'Daerim', stopAt('daerim')], ['신도림', 'Sindorim', stopAt('sindorim')], ['안양천', 'Anyangcheon', 7180], ['양평', 'Office', P.length - 8]];
  const END = P.length - 9;

  // ---------- state ----------
  let state = 'menu', mode = 'free', look = 'morning', from = 0, view = 0, auto = false, t = 0, game = null, seenDry = false;
  const keys = new Set(), pad = { turn: 0, go: 0, brake: 0, sprint: false, hop: false };
  const best = store.get('best', {}), found = new Set(store.get('found', []));
  for (const f of life.finds) if (found.has(f.id)) f.got = true;

  const stopsEl = $('stops'), chips = $('from');
  stopsEl.innerHTML = STOPS.map(([k], i) => `<li style="left:${(STOPS[i][2] / P.length) * 100}%"><i></i><span>${k}</span></li>`).join('');
  const words = () => {
    W = WORDS[lang]; document.documentElement.lang = lang;
    for (const e of document.querySelectorAll('[data-w]')) e.textContent = W[e.dataset.w];
    $('keys').innerHTML = W.keys.map(([k, v]) => `<span><kbd>${k}</kbd>${v}</span>`).join('');
    chips.innerHTML = STOPS.slice(0, 6).map(([k, e], i) => `<button data-from="${i}" aria-pressed="${i === from}">${lang === 'ko' ? k : e}</button>`).join('');
    for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
    for (const b of document.querySelectorAll('[data-mode]')) { b.setAttribute('aria-pressed', b.dataset.mode === mode); const m = best[b.dataset.mode]; b.querySelector('em').textContent = m && m !== 'none' ? W[m] : ''; }
    for (const b of document.querySelectorAll('[data-look]')) b.setAttribute('aria-pressed', b.dataset.look === look);
    $('sound').setAttribute('aria-pressed', audio.on);
  };
  const setLook = (l) => { look = l; world.setLook(l); words(); };

  const start = () => {
    audio.start(); const s = STOPS[from][2]; bike.place(s); bike.energy = 1; bike.dist = 0; life.reset(); auto = false; keys.clear(); view = 0;
    const len = END - s;
    game = { from: s, time: 0, limit: len / 6.35 + 55, coins: 0, polite: 100, coffee: 100, dry: 100, lastS: s, down: false, late: false, redAt: -99, bumpAt: -99, wallAt: -99, found: 0 };
    if (mode === 'wet') setLook('rain');
    rider.cups.visible = mode === 'coffee';
    $('meter').hidden = mode === 'free' || mode === 'first'; $('clock').hidden = mode === 'free'; $('meterL').textContent = mode === 'coffee' ? W.coffeeL : W.dryL;
    show('ride'); snap = true; say(W.hello);
  };
  const show = (s) => { state = s; document.body.dataset.state = s; if (s === 'ride') $('view').focus(); };
  const medal = () => {
    if (mode === 'free') return game.found + game.coins / 25 > 6 ? 'gold' : 'none';
    const spare = (game.limit - game.time) / game.limit;
    if (mode === 'first') return spare < 0 ? 'none' : spare > 0.16 && game.polite >= 80 ? 'gold' : spare > 0.07 ? 'silver' : 'bronze';
    const v = mode === 'coffee' ? game.coffee : game.dry; if (spare < 0) return v > 60 ? 'bronze' : 'none';
    return v > 82 ? 'gold' : v > 60 ? 'silver' : v > 30 ? 'bronze' : 'none';
  };
  const finish = () => {
    const m = medal(), rank = ['none', 'bronze', 'silver', 'gold']; if (rank.indexOf(m) > rank.indexOf(best[mode] ?? 'none') || !best[mode]) best[mode] = m; store.set('best', best);
    audio.win(); $('medal').textContent = W[m]; $('medal').dataset.m = m;
    const mm = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    const rows = [[W.time, mm(game.time)], [W.dist, (bike.dist / 1000).toFixed(1) + ' ' + W.km], [W.coins, game.coins], [W.polite, Math.round(game.polite) + '%'], [W.found, `${found.size}/8`]];
    if (mode === 'coffee') rows.push([W.coffeeL, Math.round(game.coffee) + '%']); if (mode === 'wet') rows.push([W.dryL, Math.round(game.dry) + '%']);
    $('rows').innerHTML = rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); show('done');
  };

  // ---------- controls ----------
  addEventListener('keydown', (e) => {
    if (e.repeat && !/Arrow|Key[WASD]/.test(e.code)) return;
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && state !== 'ride') return;
    if (/Arrow|Space/.test(e.code) && state === 'ride') e.preventDefault();
    keys.add(e.code);
    if (state === 'ride') {
      if (e.code === 'KeyB') { audio.bell(); life.ring(bike); }
      if (e.code === 'KeyV') view = (view + 1) % 3;
      if (e.code === 'KeyF') { auto = !auto; if (auto) say(W.auto); }
      if (e.code === 'KeyR') back();
      if (e.code === 'Escape' || e.code === 'KeyP') show('pause');
    } else if (state === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) show('ride');
  });
  addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (state === 'ride' && !auto && !window.__test) show('pause'); });
  const back = () => { const s = P.near(bike.x, bike.z)?.s ?? game.lastS; bike.place(Math.max(3, s - 2)); snap = true; say(W.reset); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; audio.start();
    if (b.dataset.lang) { lang = b.dataset.lang; store.set('lang', lang); words(); }
    if (b.dataset.mode) { mode = b.dataset.mode; if (mode === 'wet') look = 'rain'; else if (look === 'rain') look = 'morning'; setLook(look); }
    if (b.dataset.look) setLook(b.dataset.look);
    if (b.dataset.from) { from = +b.dataset.from; words(); }
    if (b.id === 'go' || b.id === 'again') start();
    if (b.id === 'resume') show('ride');
    if (b.classList.contains('home')) { show('menu'); rider.cups.visible = false; words(); }
    if (b.id === 'sound') { audio.set(!audio.on); words(); }
    if (b.id === 'full') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
    if (b.id === 'tpause') show('pause'); if (b.id === 'tbell') { audio.bell(); life.ring(bike); } if (b.id === 'tauto') { auto = !auto; if (auto) say(W.auto); }
  });
  const stick = $('stick'), knob = $('knob'); let grab = null;
  const move = (e) => { if (e.pointerId !== grab) return; const r = stick.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / 48)), y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / 48)); pad.turn = Math.abs(x) < 0.12 ? 0 : x; pad.go = y < 0.35 ? 1 : 0; pad.brake = y > 0.5 ? 1 : 0; pad.sprint = y < -0.85; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const drop = (e) => { if (e.pointerId !== grab) return; grab = null; Object.assign(pad, { turn: 0, go: 0, brake: 0, sprint: false }); knob.style.transform = ''; };
  stick.addEventListener('pointerdown', (e) => { grab = e.pointerId; stick.setPointerCapture(grab); move(e); }); stick.addEventListener('pointermove', move); stick.addEventListener('pointerup', drop); stick.addEventListener('pointercancel', drop);
  if (touch) document.body.classList.add('touch');

  const read = () => {
    const k = (...c) => c.some((x) => keys.has(x)); let i = { go: k('KeyW', 'ArrowUp') ? 1 : pad.go, brake: k('KeyS', 'ArrowDown') ? 1 : pad.brake, turn: (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0) || pad.turn, sprint: k('ShiftLeft', 'ShiftRight') || pad.sprint, hop: k('Space') };
    const g = navigator.getGamepads?.().find?.((p) => p?.connected); if (g) { const x = g.axes[0]; if (Math.abs(x) > 0.14) i.turn = x; i.go = Math.max(i.go, g.buttons[7]?.value ?? 0); i.brake = Math.max(i.brake, g.buttons[6]?.value ?? 0); i.sprint ||= g.buttons[0]?.pressed; i.hop ||= g.buttons[1]?.pressed; }
    if (auto) { if (i.go || i.brake || i.turn) auto = false; else { i = autopilot(geo, bike); for (const l of life.lights) { const s = P.near(bike.x, bike.z)?.s ?? 0, d = l.s - s; if (!l.green && d > -1 && d < 3 + (bike.v * bike.v) / 6) { i.go = 0; i.brake = bike.v > 0.3 ? 0.9 : 0; } } for (const p of life.people) { const dx = p.g.position.x - bike.x, dz = p.g.position.z - bike.z, a = dx * Math.sin(bike.heading) + dz * Math.cos(bike.heading); if (p.g.visible && a > 0 && a < 9 && Math.abs(dx * Math.cos(bike.heading) - dz * Math.sin(bike.heading)) < 0.9 && !p.side) { audio.bell(); p.side = 1; } } } }
    return i;
  };

  // ---------- the map in the corner ----------
  const mini = $('mini'), mg = mini.getContext('2d'), roads = geo.roads.filter((r) => r.kind !== 'tertiary' || r.pts.length > 3);
  const drawMini = () => {
    const s = mini.width, k = s / 620; mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#eceae3'; mg.fillRect(0, 0, s, s); mg.translate(s / 2, s * 0.6); mg.scale(k, k); mg.rotate(bike.heading + Math.PI); mg.translate(-bike.x, -bike.z); mg.lineCap = mg.lineJoin = 'round';
    const line = (pts, w, c) => { mg.strokeStyle = c; mg.lineWidth = w; mg.beginPath(); pts.forEach((p, i) => (i ? mg.lineTo(p[0], p[1]) : mg.moveTo(p[0], p[1]))); mg.stroke(); }, close = (pts) => pts.some((p) => Math.abs(p[0] - bike.x) < 600 && Math.abs(p[1] - bike.z) < 600);
    line(geo.dorim.p, 19, '#8fc3d8'); line(geo.anyang.p, 66, '#8fc3d8'); for (const r of roads) if (close(r.pts)) line(r.pts, r.kind === 'rail' ? 4 : r.half * 1.7, r.kind === 'rail' ? '#8b867b' : '#ffffff'); line(P.p, 9, '#00a84d');
    for (const f of life.finds) if (!f.got) { mg.fillStyle = '#f0a91e'; mg.beginPath(); mg.arc(f.x, f.z, 13, 0, 7); mg.fill(); }
    const e = P.at(END); mg.fillStyle = '#d5372a'; mg.beginPath(); mg.arc(e.x, e.z, 18, 0, 7); mg.fill();
    mg.setTransform(k, 0, 0, k, s / 2, s * 0.6); mg.fillStyle = '#17231d'; mg.beginPath(); mg.moveTo(0, -26); mg.lineTo(17, 18); mg.lineTo(0, 9); mg.lineTo(-17, 18); mg.fill();
  };

  // ---------- camera ----------
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), want = new THREE.Vector3(); let snap = true, yaw = 0, menuS = 7300;
  const follow = (dt) => {
    let dh = bike.heading - yaw; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); yaw += snap ? dh : dh * Math.min(1, dt * (1.8 + bike.v * 0.32));
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (view === 2) { const hx = Math.sin(bike.heading), hz = Math.cos(bike.heading); eye.set(bike.x + hx * 0.12 - Math.cos(bike.heading) * bike.lean * 1.2, bike.y + 1.68, bike.z + hz * 0.12 + Math.sin(bike.heading) * bike.lean * 1.2); aim.set(bike.x + fx * 12, bike.y + 1.05 - bike.pitch * -8, bike.z + fz * 12); }
    else {
      const far = view === 1 ? 8.5 : 4.3 + bike.v * 0.06, up = view === 1 ? 3.4 : 1.95; want.set(bike.x - fx * far - fz * 0.35, bike.y + up, bike.z - fz * far + fx * 0.35);
      const p = { x: want.x, z: want.z }; if (geo.pushOut(p, 0.35)) { want.x = (p.x + bike.x) / 2; want.z = (p.z + bike.z) / 2; }
      const roof = geo.street(want.x, want.z); if (roof - bike.y > 3) want.y = Math.min(want.y, roof - 1.5); const g = geo.surface(want.x, want.z, bike.y + 0.8); want.y = Math.max(want.y, g + 0.7);
      if (snap) eye.copy(want); else { const k = Math.min(1, dt * 9); eye.x += (want.x - eye.x) * k; eye.z += (want.z - eye.z) * k; eye.y += (want.y - eye.y) * Math.min(1, dt * 5); }
      aim.set(bike.x + fx * 3.2, bike.y + 1.12, bike.z + fz * 3.2);
    }
    snap = false; camera.position.copy(eye); camera.up.set(calm ? 0 : -Math.cos(yaw) * bike.lean * 0.12, 1, calm ? 0 : Math.sin(yaw) * bike.lean * 0.12); camera.lookAt(aim);
    const f = view === 2 ? 72 : 57 + (calm ? 0 : Math.min(10, bike.v * 0.85)); if (Math.abs(f - camera.fov) > 0.1) { camera.fov += (f - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
  };
  const size = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();

  // ---------- one frame ----------
  const rideStep = (dt) => {
    const i = read(); let left = dt; while (left > 1e-6) { const h = Math.min(left, 1 / 120); bike.step(h, i, world.wetness > 0); i.hop = false; left -= h; }
    const s = P.near(bike.x, bike.z)?.s ?? game.lastS; game.time += dt;
    for (const l of life.lights) if (!l.green && game.lastS < l.s && s >= l.s && s < l.end && t - game.redAt > 4) { game.redAt = t; game.polite = Math.max(0, game.polite - 12); say(W.red); }
    if (!game.down && geo.pathDrop(s) > 1 && s < 700) { game.down = true; say(W.down); }
    const roofed = world.wetness > 0 && geo.covered(bike.x, bike.z, bike.y); if (world.wetness > 0 && mode === 'wet') { game.dry = Math.max(0, game.dry - (roofed ? -0.02 : 0.11) * dt - (bike.wade ? 6 * dt : 0)); game.dry = Math.min(100, game.dry); if (roofed && !seenDry) { seenDry = true; say(W.dry); } }
    const r = life.update(dt, t, bike, eye);
    if (r.coins) { game.coins += r.coins; audio.coin(); }
    if (r.found) { found.add(r.found.id); game.found++; store.set('found', [...found]); audio.find(); const [a, b] = W.finds[r.found.id]; $('fa').textContent = a; $('fb').textContent = b; $('find').classList.add('on'); clearTimeout(finish.t); finish.t = setTimeout(() => $('find').classList.remove('on'), 6500); }
    let spill = 0; if (bike.jolt) { spill += bike.jolt > 1.6 ? bike.jolt * 3 : bike.jolt * dt * 6; bike.jolt = 0; }
    if (r.bump && t - game.bumpAt > 2) { game.bumpAt = t; bike.v *= 0.35; game.polite = Math.max(0, game.polite - 9); spill += 8; audio.bump(); say(W.bump); }
    if (bike.hit) { if (t - game.wallAt > 2) { game.wallAt = t; audio.bump(); say(W.wall); spill += 9; } bike.hit = 0; }
    if (mode === 'coffee' && game.coffee > 0) { game.coffee = Math.max(0, game.coffee - spill - Math.max(0, Math.abs(bike.lean) - 0.4) * dt * 14); if (!game.coffee) say(W.spilled); }
    if (mode !== 'free' && !game.late && game.time > game.limit) { game.late = true; say(W.late); }
    if (Math.abs(s - game.lastS) < 60) game.lastS = s;
    audio.update(dt, bike, world.wetness ? (roofed ? 0.02 : 0.075) : 0, life.trainNear, i.go > 0);
    if (s > END && P.near(bike.x, bike.z)) finish();
    return s;
  };
  let hudT = 0;
  const hud = (s) => {
    $('kmh').textContent = Math.round(Math.abs(bike.v) * 3.6); $('left').textContent = (Math.max(0, END - s) / 1000).toFixed(1); $('coins').textContent = game.coins; $('you').style.left = (s / P.length) * 100 + '%'; $('done').style.width = (s / P.length) * 100 + '%'; $('energy').style.width = bike.energy * 100 + '%';
    [...stopsEl.children].forEach((e, i) => e.classList.toggle('past', s > STOPS[i][2] - 5));
    if (mode !== 'free') { const m = 9 * 60 - (game.limit - game.time) / 60, h = Math.floor(m / 60), q = Math.floor(m % 60), z = Math.floor((m * 60) % 60); $('clock').textContent = `${h}:${String(q).padStart(2, '0')}:${String(z).padStart(2, '0')}`; $('clock').classList.toggle('late', game.late); }
    if (mode === 'coffee' || mode === 'wet') { const v = mode === 'coffee' ? game.coffee : game.dry; $('meterV').style.width = v + '%'; }
    drawMini();
  };
  let slow = 0, fast = 0;
  const frame = (dt) => {
    t += dt; let s = 0;
    if (state === 'ride') { s = rideStep(dt); follow(dt); if ((hudT += dt) > 0.08) { hudT = 0; hud(s); } }
    else if (state === 'menu') {
      menuS += dt * (calm ? 0 : 7); if (menuS > 7850) menuS = 7250;
      if (!bike.dist || menuS) { const a = P.at(menuS); Object.assign(bike, { x: a.x, z: a.z, y: geo.pathY(menuS), v: 7 * !calm, steer: 0, lean: 0, pitch: 0 }); bike.heading = Math.atan2(a.tx, a.tz); bike.crank += dt * 7 * !calm; bike.wheel += dt * 20 * !calm; }
      life.update(dt, t, bike, eye); const w = Math.sin(t * 0.05) * 0.5 + 0.72, wide = innerWidth > 900, d = 5.2; yaw = bike.heading;
      const h = bike.heading + Math.PI - w * 0.9 - 1.1; eye.set(bike.x + Math.sin(h) * d, bike.y + 1.5, bike.z + Math.cos(h) * d); const lx = Math.cos(h), lz = -Math.sin(h), o = wide ? 1.9 : 0; camera.up.set(0, 1, 0); camera.position.copy(eye); camera.lookAt(bike.x + lx * -o, bike.y + (wide ? 1.05 : 0.1), bike.z + lz * -o); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    }
    if (state !== 'pause') rider.update(bike, dt, t, { lights: Math.min(1, world.night.value * 1.4), first: state === 'ride' && view === 2 });
    world.update(t, camera.position); renderer.toneMappingExposure = world.exposure; renderer.render(scene, camera);
  };
  let last = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), real = now - last; last = now; if (window.__hold) return; frame(dt);
    // fewer pixels when the computer cannot keep up, more when it can
    if (real < 400) { slow = real > 24 ? slow + 1 : Math.max(0, slow - 1); fast = real < 17.5 ? fast + 1 : 0; if (slow > 45 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.85); slow = 0; size(); } else if (fast > 900 && ratio < Math.min(devicePixelRatio, 1.6)) { ratio = Math.min(devicePixelRatio, 1.6, ratio * 1.12); fast = 0; size(); } }
  };
  words(); $('go').disabled = false; bar(1); document.body.classList.add('ready'); show('menu');
  renderer.setAnimationLoop(loop);
  window.__app = { geo, bike, life, world, rider, camera, renderer, scene, frame, start, show, setLook, STOPS, END, get game() { return game; }, set(o) { if ('mode' in o) mode = o.mode; if ('from' in o) from = o.from; if ('auto' in o) auto = o.auto; if ('view' in o) view = o.view; if ('menuS' in o) menuS = o.menuS; snap = true; }, get state() { return state; } };
}
boot().catch((e) => { console.error(e); document.body.classList.add('failed'); $('fail').textContent = /WebGL/i.test(e.message) ? 'This browser cannot draw 3D. Turn on graphics acceleration or try Chrome.' : 'The city did not load. Reload the page. (' + e.message + ')'; });
