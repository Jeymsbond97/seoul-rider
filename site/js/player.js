// The boy on his own two feet: walking, running, jumping, hitting, being thrown and getting up.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createFoot(geo) {
  const f = { mode: 'foot', x: 0, y: 0, z: 0, heading: 0, v: 0, vx: 0, vz: 0, vy: 0, phase: 0, swing: 0, left: false, stagger: 0, t: 0, front: 1, rest: 1.2, landed: 0 };
  const settle = (dt, was) => {
    const p = { x: f.x, z: f.z }; geo.pushOut(p, 0.3); geo.hitSolid(p, 0.26, f.y); f.x = p.x; f.z = p.z;
    const floor = geo.surface(f.x, f.z, f.y + 0.1);
    if (!f.vy && Math.abs(floor - f.y) > 0.5) { f.x = was.x; f.z = was.z; return; } // a wall or a railing
    if (f.vy || f.y > floor + 0.3) { f.vy -= 9.8 * dt; f.y += f.vy * dt; if (f.y <= floor) { f.landed = -f.vy; f.y = floor; f.vy = 0; } } else f.y += (floor - f.y) * Math.min(1, dt * 18);
  };
  /** Moves relative to the camera. mx is right, mz is forward. */
  f.step = (dt, i, yaw) => {
    const was = { x: f.x, z: f.z }; f.t += dt; f.stagger = Math.max(0, f.stagger - dt);
    const l = Math.hypot(i.mx, i.mz), wade = geo.depth(f.x, f.z) > 5.3 && f.y < geo.street(f.x, f.z) - 5.2;
    const top = l < 0.1 || f.stagger ? 0 : (i.sprint ? 5.2 : 2.6) * (wade ? 0.4 : 1) * (f.swing ? 0.35 : 1);
    if (top) f.heading += wrap(yaw + Math.atan2(-i.mx, i.mz) - f.heading) * Math.min(1, dt * 11);
    f.v += (top - f.v) * Math.min(1, dt * 9);
    f.x += (Math.sin(f.heading) * f.v + f.vx) * dt; f.z += (Math.cos(f.heading) * f.v + f.vz) * dt; const k = Math.exp(-dt * 6); f.vx *= k; f.vz *= k;
    if (i.hop && !f.vy) f.vy = 3.6;
    settle(dt, was); f.phase += f.v * dt * (f.v > 3.4 ? 2.5 : 3.6);
    if (f.swing) { const w = f.swing; f.swing += dt / 0.42; if (w < 0.45 && f.swing >= 0.45) { if (f.swing >= 1) f.swing = 0; return true; } if (f.swing >= 1) f.swing = 0; }
    return false;
  };
  f.punch = () => { if (!f.swing && !f.stagger) { f.swing = 0.001; f.left = !f.left; } };
  /** Thrown to the ground with a velocity. */
  f.throw = (vx, vz, vy) => { Object.assign(f, { mode: 'fall', vx, vz, vy: Math.max(1.2, vy), t: 0, swing: 0, v: 0, rest: 0, front: vx * Math.sin(f.heading) + vz * Math.cos(f.heading) >= -0.2 ? 1 : -1 }); };
  /** Returns true when he stands again. */
  f.fall = (dt) => {
    const was = { x: f.x, z: f.z }; f.t += dt; f.x += f.vx * dt; f.z += f.vz * dt; const k = Math.exp(-dt * (f.vy ? 0.4 : 4.5)); f.vx *= k; f.vz *= k; settle(dt, was);
    if (!f.vy) f.rest += dt; return f.rest > 2.3;
  };
  // the ground under any part of the body, but not a wall beside it
  const floorAt = (x, z) => { const y = geo.surface(x, z, f.y + 0.2); return Math.abs(y - f.y) < 0.9 ? y : f.y; };
  f.floorAt = floorAt;
  f.draw = (h, dt, t) => {
    h.g.position.set(f.x, f.y, f.z); h.g.rotation.y = f.heading;
    if (f.mode === 'fall') { if (f.vy) h.pose('fly', dt, f.front, t); else if (f.rest < 1.3) h.pose('down', dt, f.front); else h.pose('rise', dt, f.front, Math.min(1, (f.rest - 1.3) / 1)); h.settle((x, z) => floorAt(x, z), !f.vy && f.rest < 1.3); }
    else if (f.stagger) h.pose('hurt', dt); else if (f.swing) h.pose('punch', dt, f.left, f.swing);
    else if (f.vy) h.pose('fly', dt, 0.05, 0); else if (f.v > 0.3) h.pose('walk', dt, f.phase, Math.min(1.4, 0.55 + f.v * 0.17)); else h.pose(f.ready > 0 ? 'guard' : 'idle', dt, t);
  };
  return f;
}
