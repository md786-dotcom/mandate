let ctx = null, on = true;
try { on = localStorage.getItem('avanti-snd') !== '0'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('avanti-snd', v ? '1' : '0'); } catch {} };
const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } if (ctx?.state === 'suspended') ctx.resume(); return ctx; };
const tone = (f, d, type = 'sine', vol = 0.08, when = 0, f2) => {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + 0.02);
};
const noise = (d, vol = 0.05, freq = 1800, when = 0) => {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(c.destination); s.start(t);
};
export const sfx = name => {
  if (!on) return;
  try {
    if (name === 'click') tone(1400, 0.04, 'triangle', 0.035);
    else if (name === 'choice') { tone(520, 0.09, 'triangle', 0.05); tone(780, 0.12, 'triangle', 0.04, 0.05); }
    else if (name === 'page') noise(0.22, 0.09, 2600);
    else if (name === 'stamp') { tone(140, 0.18, 'sine', 0.22, 0, 60); noise(0.08, 0.12, 600); }
    else if (name === 'pass') { [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, i * 0.09)); }
    else if (name === 'fail') { tone(330, 0.3, 'sine', 0.07); tone(262, 0.45, 'sine', 0.07, 0.16); }
    else if (name === 'bell') { tone(880, 1.2, 'sine', 0.05); tone(1320, 0.8, 'sine', 0.02); }
  } catch {}
};
