// The bicycle: speed, steering, lean, hops and walls. Fixed steps, no drawing, so a robot can ride it too.
export const TUNE = {
  cruise: 7.2, sprint: 11.4, push: 2.1, sprintPush: 3, dryBrake: 5.2, wetBrake: 3.1, roll: 0.16, air: 0.012,
  steerRate: 2.6, gravity: 9.8, hop: 2.9, radius: 0.42,
};

export function createBike(geo) {
  const b = { mode: 'bike', down: false, x: 0, z: 0, y: 0, heading: 0, v: 0, steer: 0, lean: 0, pitch: 0, vy: 0, air: false, crank: 0, wheel: 0, energy: 1, jolt: 0, hit: 0, bumps: 0, brake: 0, wade: false, dist: 0 };

  b.place = (s) => {
    const a = geo.path.at(s);
    Object.assign(b, { x: a.x, z: a.z, y: geo.pathY(s), heading: Math.atan2(a.tx, a.tz), v: 0, steer: 0, lean: 0, vy: 0, air: false, hit: 0, jolt: 0, down: false });
  };

  /** input: { go 0..1, brake 0..1, turn -1 left .. 1 right, sprint, hop } */
  b.step = (dt, input, wet) => {
    const fx = Math.sin(b.heading), fz = Math.cos(b.heading), before = b.v;
    const slope = (geo.surface(b.x + fx, b.z + fz, b.y) - geo.surface(b.x - fx * 0.5, b.z - fz * 0.5, b.y)) / 1.5;
    const grade = Math.max(-0.35, Math.min(0.35, slope));
    const sprint = input.sprint && b.energy > 0.02 && input.go > 0;
    b.energy = Math.max(0, Math.min(1, b.energy + (sprint ? -dt / 26 : dt / 14)));
    const top = sprint ? TUNE.sprint : TUNE.cruise;
    let acc = -TUNE.roll * Math.sign(b.v) - TUNE.air * b.v * Math.abs(b.v) - grade * TUNE.gravity * 0.55;
    if (input.go > 0 && b.v < top) acc += (sprint ? TUNE.sprintPush : TUNE.push) * input.go * Math.min(1, 1.15 - b.v / top + 0.12) + 0.5;
    b.brake = input.brake;
    if (input.brake > 0) {
      if (b.v > 0.15) acc -= (wet ? TUNE.wetBrake : TUNE.dryBrake) * input.brake;
      else acc = b.v > -1.4 ? -1.2 : 0; // stands still, then pushes back
    }
    b.wade = geo.depth(b.x, b.z) > 5.35 && b.y < geo.street(b.x, b.z) - 5.2;
    if (b.wade) acc -= b.v * 2.2;
    if (!b.air) b.v += acc * dt;
    if (!input.go && !input.brake && Math.abs(b.v) < 0.08) b.v = 0;

    const want = input.turn;
    b.steer += (want - b.steer) * Math.min(1, TUNE.steerRate * dt * (want ? 1.6 : 3));
    const sharp = 0.62 / (1 + (Math.abs(b.v) / 4.2) ** 2 * 0.95);
    const rate = (b.v * Math.tan(b.steer * sharp)) / 1.05;
    b.heading -= rate * dt;
    b.lean += (Math.atan((b.v * rate) / 9.8) - b.lean) * Math.min(1, dt * 7);

    if (input.hop && !b.air) { b.vy = TUNE.hop; b.air = true; }
    let nx = b.x + Math.sin(b.heading) * b.v * dt, nz = b.z + Math.cos(b.heading) * b.v * dt;
    const ok = (x, z) => Math.abs(geo.surface(x, z, b.y) - (b.air ? Math.max(b.y, geo.surface(b.x, b.z, b.y)) : b.y)) < 0.24 + Math.hypot(x - b.x, z - b.z) + (b.air ? 0.8 : 0);
    if (!ok(nx, nz)) {
      // slide along a wall or railing
      const h = Math.hypot(nx - b.x, nz - b.z), dir = Math.atan2(nx - b.x, nz - b.z);
      let free = false;
      for (const turn of [0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
        const x = b.x + Math.sin(dir + turn) * h, z = b.z + Math.cos(dir + turn) * h;
        if (ok(x, z)) { nx = x; nz = z; b.heading += turn * dt * 5 * Math.sign(b.v || 1); free = true; b.v *= 1 - dt * (1 + Math.abs(turn) * 2.5); break; }
      }
      if (!free) { if (Math.abs(b.v) > 2) b.hit = Math.abs(b.v); nx = b.x; nz = b.z; b.v *= -0.15; }
    }
    const p = { x: nx, z: nz };
    if (geo.pushOut(p, TUNE.radius)) {
      const along = (p.x - b.x) * Math.sin(b.heading) + (p.z - b.z) * Math.cos(b.heading), keep = Math.max(0, along / (Math.abs(b.v) * dt + 1e-6));
      if (b.v > 3 && keep < 0.5) b.hit = b.v;
      b.v *= Math.max(0.2, Math.min(1, keep + 0.02));
    }
    const solid = geo.hitSolid(p, 0.33, b.y);
    if (solid) { // a tree does not move: the harder and straighter the hit, the worse
      const front = Math.max(0, -(Math.sin(b.heading) * solid.nx + Math.cos(b.heading) * solid.nz) * Math.sign(b.v || 1));
      if (front * Math.abs(b.v) > 1.2) b.hit = Math.max(b.hit, front * Math.abs(b.v));
      b.v *= 1 - front;
    }
    b.dist += Math.hypot(p.x - b.x, p.z - b.z);
    b.x = p.x; b.z = p.z;
    const ground = geo.surface(b.x, b.z, b.y);
    if (b.air) {
      b.vy -= TUNE.gravity * dt; b.y += b.vy * dt;
      if (b.y <= ground && b.vy <= 0) { b.jolt = Math.max(b.jolt, -b.vy); b.y = ground; b.air = false; b.vy = 0; }
    } else if (ground < b.y - 0.35) { b.air = true; b.vy = 0; }
    else b.y += (ground - b.y) * Math.min(1, dt * 22);
    b.pitch += (Math.atan(b.air ? -b.vy * 0.05 : grade) - b.pitch) * Math.min(1, dt * 9);
    b.wheel += (b.v * dt) / 0.34;
    if (input.go > 0 && b.v >= 0) b.crank += Math.max(1.5, (b.v * dt) / 0.34 / dt / 2.6) * dt * (sprint ? 1.12 : 1);
    b.jolt = Math.max(b.jolt, input.brake && before - b.v > 3.6 * dt ? 0.7 : 0);
  };
  return b;
}

/** Steers along the commute. Used by "ride by itself" and by the test robot. */
export function autopilot(geo, b, seconds = 0) {
  const n = geo.path.near(b.x, b.z);
  if (!n) return { go: 0, brake: 1, turn: 0 };
  const look = geo.path.at(n.s + 5 + b.v * 1.05);
  let e = b.heading - Math.atan2(look.x - b.x, look.z - b.z);
  e = Math.atan2(Math.sin(e), Math.cos(e));
  const far = geo.path.at(n.s + 16), here = geo.path.at(n.s), bend = Math.acos(Math.max(-1, Math.min(1, far.tx * here.tx + far.tz * here.tz)));
  const limit = bend > 0.9 ? 3.4 : bend > 0.45 ? 5 : 99;
  return { go: b.v < limit ? 1 : 0, brake: b.v > limit + 0.6 ? 0.6 : 0, turn: Math.max(-1, Math.min(1, e * 2.6)), sprint: seconds > 0 };
}
