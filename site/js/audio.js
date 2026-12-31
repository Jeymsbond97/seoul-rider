// All sound is made in the browser; nothing is downloaded. Starts on the first click.
export function createAudio() {
  let c, out, wind, hum, rainG, tick = 0, on = true;
  const noise = () => { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
  const layer = (type, f, q) => { const g = c.createGain(), k = c.createBiquadFilter(); g.gain.value = 0; k.type = type; k.frequency.value = f; k.Q.value = q; noise().connect(k).connect(g).connect(out); return { g: g.gain, f: k.frequency }; };
  const tone = (f, len, vol, type = 'sine', at = 0) => { if (!c || !on) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
  return {
    start() { if (c) { c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); out = c.createGain(); out.gain.value = 0.7; out.connect(c.destination); wind = layer('bandpass', 420, 0.6); hum = layer('lowpass', 120, 1); rainG = layer('highpass', 2400, 0.3); },
    set(v) { on = v; if (out) out.gain.value = v ? 0.7 : 0; }, get on() { return on; },
    bell() { for (const [f, a] of [[2093, 0], [2637, 0], [2093, 0.16], [2637, 0.16]]) tone(f, 0.9, 0.09, 'sine', a); },
    coin() { tone(988, 0.12, 0.05, 'triangle'); tone(1319, 0.3, 0.05, 'triangle', 0.07); },
    find() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.5, 0.06, 'triangle', i * 0.1)); },
    bump() { tone(95, 0.22, 0.3, 'triangle'); },
    win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.6, 0.08, 'triangle', i * 0.13)); },
    update(dt, b, rain, train, pedalling) {
      if (!c) return; const t = c.currentTime, v = Math.abs(b.v);
      wind.g.setTargetAtTime(Math.min(0.16, v * v * 0.0011), t, 0.2); wind.f.setTargetAtTime(300 + v * 55, t, 0.2);
      hum.g.setTargetAtTime(train * 0.55, t, 0.15); rainG.g.setTargetAtTime(rain, t, 0.4);
      if (!pedalling && v > 1) { tick += dt * v * 3.2; if (tick > 1) { tick = 0; tone(3200, 0.018, 0.012, 'square'); } }
    },
  };
}
