// A camera that can be turned all the way round him with the mouse, and returns behind him while he rides.
import * as THREE from 'three';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createView(geo, camera, { calm = false } = {}) {
  const eye = new THREE.Vector3(), at = new THREE.Vector3(), to = new THREE.Vector3();
  let idle = 9, last = 0, dist = 4.3, roll = 0;
  const v = {
    yaw: 0, pitch: 0.17, zoom: 1, mode: 0, eye,
    /** Turns the view; dx, dy in pixels of mouse movement. */
    turn(dx, dy, k = 1) { v.yaw -= dx * 0.0026 * k; v.pitch = Math.max(-0.55, Math.min(1.25, v.pitch + dy * 0.0021 * k)); idle = 0; },
    wheel(d) { v.zoom = Math.max(0.55, Math.min(2.4, v.zoom * (1 + Math.sign(d) * 0.09))); },
    snap(me) { v.yaw = last = me.heading; v.pitch = 0.17; idle = 9; dist = 0; },
    follow(dt, me) {
      idle += dt; const moves = me.mode === 'bike' || me.mode === 'car';
      if (moves) {
        v.yaw += wrap(me.heading - last) * (idle < 2 ? 1 : 0);
        if (idle > 2 && Math.abs(me.v) > 0.8) { const back = me.mode === 'car' && me.v < -2 ? Math.PI : 0; v.yaw += wrap(me.heading + back - v.yaw) * Math.min(1, dt * (1.6 + Math.abs(me.v) * 0.3)); v.pitch += ((me.mode === 'car' ? 0.2 : 0.17) - v.pitch) * Math.min(1, dt * 1.2); }
      }
      last = me.heading;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch), low = me.mode === 'fall';
      if (v.mode === 2 && !low) {
        const h = me.mode === 'car' ? 1.25 : 1.66, s = Math.sin(me.heading), c = Math.cos(me.heading), e = me.mode === 'car' ? 1.0 : 0.13;
        eye.set(me.x + s * e - (me.lean ?? 0) * c * 1.2, me.y + h, me.z + c * e + (me.lean ?? 0) * s * 1.2); at.set(eye.x + fx * cp, eye.y - sp + 0.04, eye.z + fz * cp);
      } else {
        at.set(me.x, me.y + (low ? 0.7 : me.mode === 'car' ? 1.5 : 1.42), me.z);
        const far = (v.mode === 1 ? 8.5 : me.mode === 'car' ? 6.6 : me.mode === 'bike' ? 4.1 : 3.4) * v.zoom + Math.abs(me.v) * 0.05; let free = far;
        // come closer instead of looking through walls, ground or bridges
        for (let d = 0.5; d <= far; d += 0.25) {
          to.set(at.x - fx * cp * d, at.y + sp * d, at.z - fz * cp * d); const p = { x: to.x, z: to.z }, top = geo.street(to.x, to.z);
          const wall = geo.pushOut(p, 0.2) && to.y < top + 30, ground = to.y < geo.surface(to.x, to.z, me.y + 0.6) + 0.22, deck = top - me.y > 3 && to.y > top - 1.25 && (geo.onDeck(to.x, to.z) || geo.depth(to.x, to.z) < 4.5);
          if (wall || ground || deck) { free = Math.max(0.6, d - 0.3); break; }
        }
        dist = free < dist || dist === 0 ? free : dist + (free - dist) * Math.min(1, dt * 4);
        eye.set(at.x - fx * cp * dist, at.y + sp * dist, at.z - fz * cp * dist);
      }
      roll += ((calm || me.mode !== 'bike' ? 0 : me.lean) - roll) * Math.min(1, dt * 8);
      camera.position.copy(eye); camera.up.set(-fz * roll * 0.12, 1, fx * roll * 0.12); camera.lookAt(at);
      const fov = v.mode === 2 ? 74 : 57 + (calm ? 0 : Math.min(11, Math.abs(me.v) * 0.7)); if (Math.abs(fov - camera.fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
    },
  };
  return v;
}
