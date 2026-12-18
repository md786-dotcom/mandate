// Synthesized sound effects (WebAudio, no files). sfx(name) plays one; sceneSfx(sc) plays a scene's arrival cue.
// Names: click choice page rustle keys stamp seal pass fail bell phone gavel murmur applause cheer shutter door
//        steps tick coin cash hit heart chime tally
let ctx = null, on = true, fx = null;
try { on = localStorage.getItem('avanti-snd') !== '0'; } catch {}
export const soundOn = () => on;
export const setSound = v => { on = v; try { localStorage.setItem('avanti-snd', v ? '1' : '0'); } catch {} };
export const actx = () => ctx;
export const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } if (ctx?.state === 'suspended' && !document.hidden && !ctx.startRendering) ctx.resume(); return ctx; };
const R = Math.random;
const out = c => { if (!fx) { fx = c.createGain(); fx.gain.value = 0.9; fx.connect(c.destination); } return fx; };
// shared buffers per context: 2 s of white noise, and lazily built murmur / applause beds
const bufs = new WeakMap();
const buf = (c, k, sec, f) => { let m = bufs.get(c); if (!m) bufs.set(c, m = {}); if (!m[k]) { const b = c.createBuffer(1, Math.floor(c.sampleRate * sec), c.sampleRate); f(b.getChannelData(0), c.sampleRate); m[k] = b; } return m[k]; };
export const noiseBuf = c => buf(c, 'n', 2, x => { for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; });
const tone = (f, d, type = 'sine', vol = 0.08, when = 0, f2) => {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out(c)); o.start(t); o.stop(t + d + 0.02);
};
const play = (b, d, vol, freq, when = 0, type = 'bandpass', q = 1, fade = 1) => {
  const c = ac(); if (!c) return;
  const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(fade ? 0 : vol, t + d);
  s.buffer = b(c); s.connect(f).connect(g).connect(out(c)); s.start(t, b === noiseBuf ? R() * 1.5 : 0, d);
};
const noise = (d, vol = 0.05, freq = 1800, when = 0, q) => play(noiseBuf, d, vol, freq, when, 'bandpass', q);
// a crowd: brown noise under a slow, uneven swell
const murBuf = c => buf(c, 'm', 2.6, (x, sr) => { let y = 0, a = 0; for (let i = 0; i < x.length; i++) { y = y * 0.985 + (R() * 2 - 1) * 0.15; if (i % 2000 === 0) a = 0.6 + R() * 0.4; const e = Math.min(1, i / (sr * 0.5), (x.length - i) / (sr * 0.9)); x[i] = y * a * e * 2.2; } });
// applause: a few hundred short claps, dense early, thinning out
const clapBuf = c => buf(c, 'a', 2.8, (x, sr) => { for (let k = 0; k < 340; k++) { const s0 = Math.floor(sr * 2.6 * Math.pow(R(), 1.6)), a = 0.3 + R() * 0.7, L = Math.floor(sr * 0.012); for (let i = 0; i < L && s0 + i < x.length; i++) x[s0 + i] += (R() * 2 - 1) * a * Math.exp(-i / (L / 4)); } for (let i = 0; i < x.length; i++) x[i] *= 0.5 * Math.min(1, i / (sr * 0.15)); });
let lastKeys = 0;
const coin = (w, f = 2100) => { tone(f, 0.32, 'sine', 0.035, w); tone(f * 1.5, 0.22, 'sine', 0.02, w + 0.005); };
const S = {
  click: () => tone(1400, 0.04, 'triangle', 0.035),
  choice: () => { tone(520, 0.09, 'triangle', 0.05); tone(780, 0.12, 'triangle', 0.04, 0.05); },
  page: () => noise(0.22, 0.09, 2600),
  rustle: () => { for (let i = 0; i < 4; i++) noise(0.05 + R() * 0.09, 0.05 + R() * 0.04, 1600 + R() * 2200, i * 0.07 + R() * 0.04, 0.8); },
  keys: () => { const n = performance.now(); if (n - lastKeys < 140) return; lastKeys = n; for (let i = 0, w = 0; i < 3; i++, w += 0.05 + R() * 0.05) { noise(0.016, 0.035, 2400 + R() * 600, w, 2); tone(150 + R() * 40, 0.03, 'sine', 0.02, w); } },
  stamp: () => { tone(120 + R() * 45, 0.18, 'sine', 0.22, 0, 55 + R() * 15); noise(0.07 + R() * 0.03, 0.12, 450 + R() * 350); if (R() < 0.5) noise(0.05, 0.035, 2200, 0.03); },
  seal: () => { tone(90, 0.3, 'sine', 0.3, 0, 45); noise(0.12, 0.15, 400); tone(150, 0.14, 'sine', 0.1, 0.11, 60); noise(0.05, 0.06, 700, 0.11); },
  pass: () => [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, i * 0.09)),
  fail: () => { tone(330, 0.3, 'sine', 0.07); tone(262, 0.45, 'sine', 0.07, 0.16); },
  bell: () => { tone(880, 1.2, 'sine', 0.05); tone(1320, 0.8, 'sine', 0.02); },
  phone: () => { for (const b of [0, 0.5, 1.9, 2.4]) for (let k = 0; k < 14; k++) tone(k % 2 ? 450 : 400, 0.03, 'sine', 0.05, b + k * 0.026); },
  gavel: () => [0, 0.3].forEach((w, i) => { tone(230, 0.09, 'sine', 0.22 - i * 0.05, w, 150); noise(0.05, 0.16 - i * 0.04, 900, w, 1.5); tone(640, 0.05, 'triangle', 0.04, w); }),
  murmur: () => play(murBuf, 2.6, 0.03, 480, 0, 'lowpass', 0.7, 0),
  applause: () => play(clapBuf, 2.8, 0.28, 1900, 0, 'bandpass', 0.5, 0),
  cheer: () => { S.murmur(); S.applause(); },
  shutter: () => { const n = 2 + Math.floor(R() * 3); for (let k = 0; k < n; k++) { const w = k * 0.17 + R() * 0.12; noise(0.012, 0.1, 3800, w, 2); noise(0.03, 0.06, 2300, w + 0.055, 2); } },
  door: () => { noise(0.03, 0.09, 2000, 0, 2); tone(95, 0.28, 'sine', 0.18, 0.05, 60); noise(0.18, 0.05, 300, 0.05); },
  steps: () => { for (let i = 0; i < 4; i++) { const w = i * 0.42 + R() * 0.04; tone(72, 0.12, 'sine', 0.1, w, 50); noise(0.07, 0.05, 380, w); } },
  tick: () => { noise(0.01, 0.06, 2500, 0, 3); tone(1200, 0.02, 'triangle', 0.015); },
  coin: () => { coin(0); coin(0.09, 2640); },
  cash: () => { for (let i = 0; i < 4; i++) coin(i * 0.07 + R() * 0.03, 1800 + R() * 900); noise(0.14, 0.05, 2800, 0.25); },
  hit: () => { tone(62, 0.9, 'sine', 0.22, 0, 32); noise(0.45, 0.1, 160, 0, 0.7); tone(110, 0.5, 'triangle', 0.05, 0, 55); },
  heart: () => [0, 0.27, 1.0, 1.27].forEach((w, i) => tone(58, 0.16, 'sine', i % 2 ? 0.18 : 0.28, w, 40)),
  chime: () => { tone(1046, 0.9, 'sine', 0.035); tone(1568, 1.1, 'sine', 0.025, 0.12); },
  tally: () => { tone(700 + R() * 200, 0.05, 'triangle', 0.045); noise(0.02, 0.035, 1500, 0, 2); }
};
export const sfx = name => { if (!on) return; try { S[name]?.(); } catch {} };
// what you hear as a scene opens, from its background, id and opening lines
const CRISIS = /^(mil_(lungpa|missile|naval|ambush|coup|warn)|attack|riots|emergency|himburn|border1|rfx_protest|floods|dam|mehran2|war_((hl|mh)[123]|open|emerg))/;
export const sceneSfx = sc => {
  if (!sc) return;
  const first = (sc.nodes?.start?.lines || []).slice(0, 2).map(l => l.text).join(' ');
  if (CRISIS.test(sc.id || '')) sfx(/^(mil_coup|war_(open|hl3|mh3))$/.test(sc.id) ? 'heart' : 'hit');
  else if (sc.bg === 'press') sfx('shutter');
  else if (sc.bg === 'parl') sfx('gavel');
  else if (sc.bg === 'street' || sc.bg === 'field') sfx('murmur');
  else if (sc.bg === 'home' || sc.bg === 'dinner') sfx('door');
  else if (sc.bg === 'hall' || sc.bg === 'court') sfx('steps');
  if (/\b(phone|on the line|calls you)\b/i.test(first)) setTimeout(() => sfx('phone'), 300);
};
if (DEBUG) {
  window.__sfx = S;
  // render one effect offline and measure its peak / RMS (dBFS)
  window.__sfxLevel = async k => { const p = [ctx, fx]; ctx = new OfflineAudioContext(1, 22050 * 3.2, 22050); fx = null; S[k](); const c = ctx; [ctx, fx] = p; const x = (await c.startRendering()).getChannelData(0); let pk = 0, ss = 0; for (const v of x) { ss += v * v; pk = Math.max(pk, Math.abs(v)); } return [k, Math.round(20 * Math.log10(pk)), Math.round(10 * Math.log10(ss / x.length))]; };
}
