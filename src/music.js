// Adaptive background score, synthesized with WebAudio. A mood is a little generative piece (tempo, raga-like scale,
// chord walk, instruments); setBase(mood) / useMood(mood) choose it and the score cross-fades over ~3 s.
// Plays only after a user gesture, while sound and music are on and the tab is visible.
import { useEffect } from 'preact/hooks';
import { ac, actx, soundOn, noiseBuf } from './sound.js';

const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let mOn = get('avanti-mus', '1') !== '0', vol = Math.min(1, Math.max(0, +get('avanti-musvol', '0.45') || 0));
export const musicOn = () => mOn;
export const setMusic = v => { mOn = v; put('avanti-mus', v ? '1' : '0'); tick(); };
export const musicVol = () => vol;
export const setMusicVol = v => { vol = v; put('avanti-musvol', String(v)); tick(); };
const R = Math.random, ri = ([a, b]) => a + Math.floor(R() * (b - a + 1));
const hz = n => 440 * 2 ** ((n - 69) / 12);

const SC = { yaman: [0, 2, 4, 6, 7, 9, 11], bil: [0, 2, 4, 5, 7, 9, 11], kham: [0, 2, 4, 5, 7, 9, 10], kafi: [0, 2, 3, 5, 7, 9, 10], bhup: [0, 2, 4, 7, 9], bhai: [0, 1, 3, 5, 7, 8, 10], marwa: [0, 1, 4, 6, 7, 9, 11], asa: [0, 2, 3, 5, 7, 8, 10] };
// r root (midi), sc scale, p chord degrees, cb beats per chord, dr tanpura, pad [inst, level], bs bass level, bb bass every n eighths,
// m melody {i inst, v level, o octave above root, d note lengths in eighths, ph phrase length, r rest in eighths},
// tb tabla bar in eighths (D dha, d na, t tin, g ge, k ka), tv its level, tk clock ticks, pu heartbeat pulse, rise lifts the key each cycle,
// st one-shot stinger [eighth, degree, length in eighths, inst, level]
const M = {
  title: { bpm: 66, r: 50, sc: 'yaman', p: [0, 4, 5, 3], cb: 8, dr: 0.5, pad: ['str', 0.3], bs: 0.3, m: { i: 'piano', v: 0.45, o: 12, d: [2, 2, 4, 1, 3, 2], ph: [3, 6], r: [8, 16] } },
  desk: { bpm: 60, r: 45, sc: 'kafi', p: [0, 3, 6, 4], cb: 8, dr: 0.35, pad: ['pad', 0.28], bs: 0.25, m: { i: 'piano', v: 0.38, o: 12, d: [2, 2, 3, 4, 1], ph: [3, 5], r: [12, 24] } },
  personal: { bpm: 70, r: 53, sc: 'bhup', p: [0, 3, 1, 4], cb: 8, dr: 0.3, pad: ['pad', 0.3], m: { i: 'santoor', v: 0.4, o: 12, d: [1, 1, 2, 2, 3, 4], ph: [4, 7], r: [8, 16] } },
  tense: { bpm: 84, r: 41, sc: 'bhai', p: [0, 1, 0, 5], cb: 8, dr: 0.4, pad: ['str', 0.32], pu: 0.5, tb: 'g...g.k.', tv: 0.4, m: { i: 'sitar', v: 0.3, o: 24, d: [1, 2, 3, 4], ph: [2, 4], r: [16, 32] } },
  parliament: { bpm: 72, r: 50, sc: 'kham', p: [0, 3, 4, 0, 5, 3, 4, 4], cb: 4, dr: 0.2, pad: ['str', 0.33], bs: 0.32, bb: 4, m: { i: 'piano', v: 0.35, o: 12, d: [2, 2, 2, 4, 1], ph: [4, 6], r: [8, 12] } },
  campaign: { bpm: 100, r: 48, sc: 'kham', p: [0, 4, 3, 4], cb: 8, dr: 0.3, pad: ['str', 0.26], bs: 0.32, bb: 2, rise: 1, tb: 'DgdtdkDd', tv: 0.42, m: { i: 'sitar', v: 0.33, o: 24, d: [1, 1, 2, 2, 3], ph: [5, 8], r: [4, 8] } },
  counting: { bpm: 76, r: 47, sc: 'marwa', p: [0, 0, 1, 0], cb: 8, dr: 0.45, pad: ['pad', 0.28], tk: 0.4, pu: 0.18, m: { i: 'piano', v: 0.26, o: 12, d: [2, 3, 4], ph: [2, 3], r: [16, 32] } },
  victory: { bpm: 72, r: 50, sc: 'bil', p: [0, 3, 4, 0], cb: 8, dr: 0.35, pad: ['str', 0.3], bs: 0.28, st: [[0, 0, 2, 'santoor', 0.5], [1, 2, 2, 'santoor', 0.5], [2, 4, 2, 'santoor', 0.5], [3, 7, 10, 'piano', 0.55], [3, 9, 10, 'piano', 0.4], [0, 7, 14, 'str', 0.4]], m: { i: 'santoor', v: 0.34, o: 12, d: [2, 2, 4], ph: [3, 5], r: [16, 24] } },
  defeat: { bpm: 56, r: 45, sc: 'asa', p: [0, 5, 3, 4], cb: 8, dr: 0.35, pad: ['str', 0.32], st: [[0, 7, 3, 'piano', 0.5], [3, 5, 3, 'piano', 0.45], [6, 4, 3, 'piano', 0.42], [9, 2, 10, 'piano', 0.4], [0, -7, 16, 'str', 0.45]], m: { i: 'piano', v: 0.3, o: 12, d: [3, 4, 2], ph: [2, 4], r: [16, 28] } },
  paper: { bpm: 92, r: 55, sc: 'bhup', p: [0, 3, 0, 4], cb: 4, dr: 0.15, pad: ['pad', 0.2], m: { i: 'santoor', v: 0.34, o: 12, d: [1, 1, 2, 1, 2], ph: [4, 7], r: [6, 12] } },
  ending: { bpm: 54, r: 45, sc: 'asa', p: [0, 5, 3, 4], cb: 8, dr: 0.35, pad: ['str', 0.36], bs: 0.28, m: { i: 'piano', v: 0.38, o: 12, d: [2, 3, 4, 2], ph: [3, 5], r: [12, 20] } }
};
export const MOODS = Object.keys(M);

/* ---------- instruments ---------- */
// one voice: oscillators [type, freq, gain, detune, glideFrom] -> optional lowpass -> envelope (attack a, hold d, release r)
const voice = (c, out, t, v, a, d, r, osc, lp, q = 0.7) => {
  const end = t + a + d + r;
  const vs = c.__v = (c.__v || []).filter(e => e > t);
  if (vs.length >= 30) return null;
  vs.push(end);
  const g = c.createGain(), G = g.gain;
  G.setValueAtTime(0, t); G.linearRampToValueAtTime(v, t + a);
  if (d) G.setValueAtTime(v, t + a + d);
  G.setTargetAtTime(0, t + a + d, r / 4);
  let dst = g, f;
  if (lp) { f = c.createBiquadFilter(); f.frequency.value = lp; f.Q.value = q; f.connect(g); dst = f; }
  g.connect(out);
  for (const [type, fr, gn = 1, det, from] of osc) {
    const o = c.createOscillator(); o.type = type;
    if (from) { o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(fr, t + 0.08); } else o.frequency.value = fr;
    if (det) o.detune.value = det;
    let n = o; if (gn !== 1) { n = c.createGain(); n.gain.value = gn; o.connect(n); }
    n.connect(dst); o.start(t); o.stop(end + 0.05);
  }
  return f;
};
const I = {
  piano: (c, o, f, t, v) => voice(c, o, t, v, 0.006, 0, 2.6, [['triangle', f], ['sine', 2 * f, 0.3, 3], ['sine', 3 * f, 0.07]], 2600),
  santoor: (c, o, f, t, v, len) => { for (let i = 0, n = len >= 3 ? 3 : 1; i < n; i++) voice(c, o, t + i * 0.09, v * (1 - i * 0.25), 0.003, 0, 1.6, [['sine', f], ['sine', 2 * f, 0.25], ['triangle', 3.01 * f, 0.1]], 4200); },
  sitar: (c, o, f, t, v) => { const lf = voice(c, o, t, v * 0.55, 0.004, 0, 1.8, [['sawtooth', f, 1, 0, f * 0.985], ['sine', f, 0.6]], 2600, 3); lf?.frequency.setTargetAtTime(700, t + 0.02, 0.25); },
  str: (c, o, f, t, v, len) => voice(c, o, t, v * 0.5, 0.9, len, 2, [['sawtooth', f, 1, -7], ['sawtooth', f, 1, 7]], 1100),
  pad: (c, o, f, t, v, len) => voice(c, o, t, v, 1.5, len, 2.5, [['triangle', f, 1, -6], ['triangle', f, 1, 6], ['sine', f / 2, 0.4]], 900),
  bass: (c, o, f, t, v, len) => voice(c, o, t, v, 0.02, len * 0.6, 1.2, [['sine', f], ['triangle', f, 0.3]], 600),
  tanpura: (c, o, f, t, v) => { const lf = voice(c, o, t, v * 0.4, 0.02, 0, 4.5, [['sawtooth', f, 1, -3], ['sawtooth', f, 1, 4]], 2400, 2.5); lf?.frequency.setTargetAtTime(500, t + 0.05, 0.6); },
  na: (c, o, f, t, v) => voice(c, o, t, v, 0.002, 0, 0.35, [['sine', f], ['sine', f * 2.02, 0.25], ['sine', f * 3.03, 0.1]]),
  tin: (c, o, f, t, v) => voice(c, o, t, v * 0.7, 0.002, 0, 0.2, [['sine', f * 1.5], ['sine', f * 3.02, 0.2]]),
  ge: (c, o, f, t, v) => voice(c, o, t, v * 1.3, 0.003, 0, 0.6, [['sine', 72, 1, 0, 105]]),
  ka: (c, o, f, t, v) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf(c); b.frequency.value = 1100; g.gain.setValueAtTime(v * 0.6, t); g.gain.linearRampToValueAtTime(0, t + 0.05); s.connect(b).connect(g).connect(o); s.start(t, R(), 0.06); },
  tick: (c, o, f, t, v) => voice(c, o, t, v * 0.5, 0.001, 0, 0.07, [['sine', 1050], ['sine', 1580, 0.35]]),
  thump: (c, o, f, t, v) => voice(c, o, t, v * 1.6, 0.004, 0, 0.35, [['sine', 52, 1, 0, 80]])
};
const TB = { D: ['na', 'ge'], d: ['na'], t: ['tin'], g: ['ge'], k: ['ka'] };

/* ---------- the score ---------- */
const pitch = (root, sc, i) => { const n = sc.length, o = Math.floor(i / n); return root + 12 * o + sc[((i % n) + n) % n]; };
const layer = (c, out, key, now) => {
  const g = c.createGain(), t = c.currentTime + 0.05;
  g.gain.setValueAtTime(now ? 1 : 0, t); if (!now) g.gain.setTargetAtTime(1, t, 0.9);
  g.connect(out);
  return { key, x: M[key], g, c, t, dn: t, dk: 0, s: 0, mi: 4, ph: 0, w: 8 };
};
const fill = (L, until) => {
  const { x, c, g } = L, sc = SC[x.sc], e8 = 30 / x.bpm, ce = x.cb * 2, play = (k, n, t, v, len = 2) => I[k](c, g, hz(n), t, v, len * e8);
  while (x.dr && L.dn < until) { play('tanpura', x.r + [7, 12, 12, 0][L.dk++ % 4] - (L.dk % 4 === 1 ? 12 : 0), L.dn, x.dr); L.dn += 1.3; }
  while (L.t < until) {
    const s = L.s, t = L.t, ci = Math.floor(s / ce), deg = x.p[ci % x.p.length], root = x.r + (x.rise ? 2 * (Math.floor(ci / x.p.length) % 3) : 0);
    if (s % ce === 0 && x.pad) for (const k of [0, 2, 4]) play(x.pad[0], pitch(root, sc, deg + k), t, x.pad[1] * (k ? 0.8 : 1), ce);
    if (x.bs && s % (x.bb || ce) === 0) play('bass', pitch(root, sc, deg) - 12, t, x.bs * (s % ce ? 0.75 : 1), x.bb || ce);
    if (x.tb) for (const k of TB[x.tb[s % x.tb.length]] || []) if (R() > 0.12) play(k, 60 + root % 12, t + (R() - 0.5) * 0.01, x.tv * (s % 8 ? 0.75 : 1));
    if (x.tk && s % 2 === 0 && R() < 0.85) play('tick', 0, t, x.tk * (s % 8 ? 0.6 : 1));
    if (x.pu && s % 4 < 2) play('thump', 0, t, x.pu * (s % 4 ? 0.6 : 1));
    if (x.st) for (const [at, d, len, k, v] of x.st) if (at === s) play(k, pitch(x.r + 12, sc, d), t, v, len);
    const m = x.m;
    if (L.w > 0) L.w--;
    else if (L.ph <= 0) { L.ph = ri(m.ph); L.w = ri(m.r); }
    else {
      const len = m.d[Math.floor(R() * m.d.length)], n = sc.length;
      L.mi = Math.max(0, Math.min(2 * n, L.mi + [-2, -1, -1, 0, 1, 1, 2][Math.floor(R() * 7)]));
      if (--L.ph === 0) { const ct = [deg, deg + 2, deg + 4, deg + n].map(v => ((v % n) + n) % n); while (!ct.includes(L.mi % n)) L.mi = L.mi > n ? L.mi - 1 : L.mi + 1; }
      if (R() > 0.08) play(m.i, pitch(root + m.o, sc, L.mi), t + (R() - 0.5) * 0.02, m.v * (0.8 + 0.2 * R()), len);
      L.w = len - 1;
    }
    L.s++; L.t += e8;
  }
};
// shared bus: soft lowpass, a generated hall reverb, a gentle compressor, then the music volume
const bus = c => {
  const inp = c.createGain(), lp = c.createBiquadFilter(), cv = c.createConvolver(), wet = c.createGain(), cp = c.createDynamicsCompressor(), out = c.createGain();
  const n = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 3; }
  cv.buffer = ir; lp.frequency.value = 5000; wet.gain.value = 0.32; cp.threshold.value = -20; cp.ratio.value = 3;
  inp.connect(lp); lp.connect(cp); lp.connect(cv); cv.connect(wet); wet.connect(cp); cp.connect(out); out.connect(c.destination);
  return { inp, out };
};
const level = v => 0.45 * v * v;

/* ---------- live state ---------- */
let B = null, base = 'title', layers = [], timer = 0, unlocked = false;
const over = [];
const want = () => over.length ? over[over.length - 1].m : base;
const live = () => unlocked && mOn && soundOn() && !document.hidden;
const sync = () => { if (DEBUG) window.__mood = want(); tick(); };
export const mood = want;
export const setBase = m => { if (M[m] && m !== base) { base = m; sync(); } };
export const useMood = m => useEffect(() => { const o = { m }; over.push(o); sync(); return () => { over.splice(over.indexOf(o), 1); sync(); }; }, [m]);
function tick() {
  const c = unlocked && actx(); if (!c) return;
  B ||= bus(c);
  const now = c.currentTime, on = live();
  B.out.gain.setTargetAtTime(on ? level(vol) : 0, now, 0.5);
  const cur = layers.find(L => !L.dead);
  if (!on) return;
  if (!cur || cur.key !== want()) {
    if (cur) { cur.dead = now + 5; cur.g.gain.setTargetAtTime(0, now, 0.8); }
    layers.push(layer(c, B.inp, want()));
  }
  layers = layers.filter(L => !(L.dead && L.dead < now && (L.g.disconnect(), 1)));
  for (const L of layers) if (!L.dead) { if (L.t < now) L.t = now + 0.05; if (L.dn < now) L.dn = now + 0.05; fill(L, now + 0.6); }
}
const unlock = () => { if (unlocked) return; unlocked = true; ac(); timer ||= setInterval(tick, 150); tick(); };
if (typeof document !== 'undefined') {
  for (const e of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(e, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { const c = actx(); if (!c) return; if (document.hidden) c.suspend(); else if (unlocked) c.resume(); tick(); });
}
if (DEBUG) {
  window.__mood = want();
  // render a mood offline and measure it: __music.render('crisis', 8) -> {rmsDb, peakDb}
  window.__music = {
    moods: MOODS, state: () => ({ ctx: actx()?.state, live: live(), layers: layers.map(L => L.key + (L.dead ? '(fading)' : '')), voices: (actx()?.__v || []).length }), render: async (m, sec = 8, v = vol) => {
      const sr = 22050, c = new OfflineAudioContext(2, sr * sec, sr), b = bus(c); b.out.gain.value = level(v);
      const L = layer(c, b.inp, m, 1); for (let u = 0.5; u <= sec; u += 0.5) fill(L, u);
      const buf = await c.startRendering(), x = buf.getChannelData(0), W = sr * 2, w = [];
      let ss = 0, pk = 0;
      for (let i = 0; i < x.length; i++) { ss += x[i] * x[i]; if (Math.abs(x[i]) > pk) pk = Math.abs(x[i]); if ((i + 1) % W === 0) { w.push(Math.sqrt(ss / W)); ss = 0; } }
      const db = v => Math.round(20 * Math.log10(v || 1e-9) * 10) / 10, all = Math.sqrt(w.reduce((a, v) => a + v * v, 0) / w.length);
      return { m, rmsDb: db(all), quietest2sDb: db(Math.min(...w.slice(1))), peakDb: db(pk) };
    }
  };
}
