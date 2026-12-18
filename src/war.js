// War module: war risk with each neighbour, the escalation ladder, and wars fought front by front.
// Pure logic (no UI). State lives in G.war; scenes live in war.txt.
import { CHARS, CODEX, turnInfo } from './world.js';
import * as E from './engine.js';
import * as M from './military.js';
import WAR_TXT from './war.txt';

E.loadStory(WAR_TXT);

Object.assign(CHARS, {
  halvorsen: { n: 'Ingrid Halvorsen', r: 'Special Envoy of the Concord', p: 'f 2 bob g 0 rect blazer #3a4a5c 0 m', bio: 'Brokered two ceasefires and one peace. Keeps a list of the wars she could not stop.' },
  qadir: { n: 'Farhan Qadir', r: 'High Commissioner of Mehran', p: 'm 2 side k trim 0 suit #2a2f2a 0 m', bio: 'Mehran\u2019s man in Indrapur. A poet in private, a soldier\u2019s son in public.' }
});
Object.assign(CODEX, {
  'war risk': 'How close a neighbour is to open war with Avanti: low, elevated, high or imminent. Border threat, hostile relations, a weak army, provocations and the neighbour\u2019s own politics push it up; talks, deterrence and Concord ties pull it down.',
  'escalation ladder': 'Wars rarely begin at once. An incident, then mobilisation, then an ultimatum. At every rung a government can step down, hold, or climb.',
  'war council': 'While Avanti is at war, the service chiefs meet the Prime Minister every session to set the posture on each front, approve strikes, and decide what the public is told.',
  'escalation': 'How close a war is to spiralling beyond the battlefield. Past a certain line the Concord and every capital that matters step in, and the war ends whether its generals like it or not.'
});

export const FOE = { hl: 'Hanlong', mh: 'Mehran' };
export const FRONTS = {
  hl: {
    him: { n: 'Himavat heights', d: 'Lungpa Pass and the ridges above it', svc: 'army', foe: 74 },
    sap: { n: 'Saptagiri passes', d: 'Forested hills of the north-east', svc: 'army', foe: 66 },
    sea: { n: 'The southern sea', d: 'Sea lanes off Dakshina', svc: 'navy', foe: 70 }
  },
  mh: {
    des: { n: 'Western desert', d: 'Armour on the Marudesh sands', svc: 'army', foe: 52 },
    him: { n: 'Himavat heights', d: 'The ridgeline of western Himavat', svc: 'army', foe: 56 },
    sea: { n: 'The western sea', d: 'Mehran\u2019s ports and our tankers', svc: 'navy', foe: 50 }
  }
};
export const POSTS = ['Defend', 'Limited offensive', 'Major offensive'];
export const PRESS = ['Open', 'Guided', 'Censored'];

const clamp = E.clamp;
const r1 = v => Math.round(v * 10) / 10;
const rnd = (G, salt) => { const x = Math.sin(G.seed * 7.1313 + G.turn * 91.177 + salt * 13.3171) * 43758.5453; return x - Math.floor(x); };
export const band = v => v >= 65 ? 'Imminent' : v >= 45 ? 'High' : v >= 25 ? 'Elevated' : 'Low';
export const escWord = v => v >= 75 ? 'At the edge' : v >= 55 ? 'Dangerous' : v >= 35 ? 'Rising' : 'Contained';
export const LADDER = ['', 'Incident', 'Mobilisation', 'Ultimatum'];
const rel = (G, f) => G.foreign?.[f] ?? G.m?.[f] ?? 0;
const lastTurn = G => (G.term === 2 ? 30 : 15);
const pushQ = (G, x) => { if (!G.war.q.some(y => (y.id || y) === (x.id || x))) G.war.q.push(x); };
const fmtN = n => Math.round(n).toLocaleString('en-IN');

/* ---------- state ---------- */
const fresh = () => ({
  v: 1, risk: { hl: 10, mh: 18 }, drv: { hl: [], mh: [] }, lad: { hl: 0, mh: 0 }, ladT: { hl: 0, mh: 0 }, cd: { hl: 0, mh: 0 }, nx: { hl: 0, mh: 0 },
  agit: { hl: 0, mh: 0 }, calm: { hl: 0, mh: 0 }, mp: 0, warned: { hl: 0, mh: 0 }, dipT: { hl: 0, mh: 0 },
  q: [], used: [], at: null, hist: [], after: null, rallyT: 0
});
export const init = G => {
  if (!G.war) G.war = fresh();
  const f = fresh();
  for (const k of Object.keys(f)) if (G.war[k] === undefined) G.war[k] = f[k];
  sync(G);
};
export const sync = G => {
  const W = G.war, F = G.flags;
  for (const k of Object.keys(F)) if (/^war_(on|hl|mh|winning|losing|cens|open|lad_)/.test(k)) delete F[k];
  const set = (k, v) => { if (v) F[k] = 1; };
  const A = W.at;
  set('war_on', A); if (A) { set('war_' + A.foe, 1); set('war_winning', A.score >= 15); set('war_losing', A.score <= -15); set('war_cens', A.press === 2); set('war_open', A.press === 0); }
  for (const f of ['hl', 'mh']) set(`war_lad_${f}${W.lad[f]}`, W.lad[f]);
};

/* ---------- war risk ---------- */
// components: [label, value]; positive pushes towards war
export const drivers = (G, f) => {
  const W = G.war, Mi = G.mil, r = rel(G, f), thr = Mi ? Mi.thr[f] : 45;
  const deter = (Mi ? M.avgEff(G) : 50) + (Mi?.mob ? 8 : 0);
  const out = [];
  const add = (l, v) => { if (Math.abs(v) >= 0.5) out.push([l, v]); };
  if (f === 'hl') {
    add('the disputed line at Lungpa', 6);
    add(`border threat ${M.thrWord(thr).toLowerCase()}`, (thr - 45) * 0.8);
    add(r < -40 ? 'hostile relations' : 'cold relations', Math.max(0, -r - 10) * 0.18);
    add(r > 20 ? 'working relations with Hanlong' : '', -Math.max(0, r - 20) * 0.12);
    add('our forces outmatched', Math.max(0, 60 - deter) * 0.35);
    add('the lost ridge at Lungpa', G.flags.lungpa_lost ? 6 : 0);
    add('Himavat unrest', Math.max(0, G.m.him - 60) * 0.1);
    add('talks on the border', G.flags.border_talks ? -3 : 0);
  } else {
    add('three wars and no peace', 10);
    add(`border threat ${M.thrWord(thr).toLowerCase()}`, (thr - 45) * 0.8);
    add(r < -50 ? 'hostile relations' : 'cold relations', Math.max(0, -r - 20) * 0.18);
    add('our forces outmatched', Math.max(0, 54 - deter) * 0.3);
    add(W.mp > 0 ? 'hardliners in Mehran\u2019s army' : 'a civilian government in Mehran', W.mp);
    add('the strike on the camps', G.flags.strike ? 6 : 0);
    add('covert operations', G.flags.covert ? 3 : 0);
    add('Himavat unrest', Math.max(0, G.m.him - 60) * 0.2);
    add('a Hanlong-Mehran axis', rel(G, 'hl') < -40 ? 3 : 0);
  }
  add('nationalist fever', W.agit[f]);
  add('mobilisation', Mi?.mob ? -4 : 0);
  add('talks and goodwill', -W.calm[f]);
  add('Concord ties', -Math.max(0, rel(G, 'cc') - 30) * (f === 'hl' ? 0.05 : 0.04));
  // a neighbour in the World tab may lean on the balance (read defensively)
  // G.world.ten[f] is External Affairs' 0-100 tension (about 40 at rest); only the part above or below rest counts
  const ten = G.world?.ten?.[f];
  if (typeof ten === 'number' && isFinite(ten)) add('diplomatic tension', clamp((ten - 40) * 0.12, -4, 5));
  else { const wt = Number(G.world?.tension?.[f] ?? G.world?.[f]?.tension ?? 0); if (wt) add('regional tensions', clamp(wt, -10, 10) * 0.5); }
  return out.filter(x => x[0]);
};
const stepRisk = G => {
  const W = G.war;
  W.mp = clamp(W.mp + (rnd(G, 3) - 0.5) * 6 - W.mp * 0.15, -8, 14); // Mehran's own politics drift
  for (const f of ['hl', 'mh']) {
    const d = drivers(G, f), t = d.reduce((a, [, v]) => a + v, 0) + (rnd(G, f === 'hl' ? 5 : 6) - 0.5) * 6;
    W.risk[f] = r1(clamp(W.risk[f] + (t - W.risk[f]) * 0.45, 0, 100));
    W.drv[f] = d.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4).map(([l, v]) => [l, Math.round(v)]);
    W.agit[f] = r1(W.agit[f] * 0.75); W.calm[f] = r1(W.calm[f] * 0.75);
  }
};

/* ---------- the escalation ladder ---------- */
const ladder = G => {
  const W = G.war;
  if (W.at || G.turn < 4) return;
  for (const f of ['hl', 'mh']) {
    const r = W.risk[f], L = W.lad[f];
    if (G.turn - W.ladT[f] < 1) continue;
    const mq = G.mil?.q || [];
    if (mq.includes(f === 'hl' ? 'mil_lungpa' : 'mil_missile')) continue; // the army's own crisis comes first
    const go = (n, id) => { W.lad[f] = n; W.ladT[f] = G.turn; W.nx[f] = 0; pushQ(G, id); };
    if (L === 0 && G.turn >= W.cd[f] && r >= 40 && rnd(G, 21 + (f === 'hl' ? 1 : 2)) < (r - 28) / 45) go(1, `war_${f}1`);
    else if (L === 1 && (W.nx[f] || (r >= 50 && rnd(G, 31) < (r - 35) / 40))) go(2, `war_${f}2`);
    else if (L === 1 && r < 36) { W.lad[f] = 0; E.addNews(G, `${FOE[f]} border quiet again`, 'Patrols on both sides returned to their usual routes.', 2); }
    else if (L === 2 && (W.nx[f] || (r >= 54 && rnd(G, 41) < (r - 38) / 32))) go(3, `war_${f}3`);
    else if (L === 2 && r < 44) { W.lad[f] = 1; E.addNews(G, `${FOE[f]} pulls back its reserve divisions`, 'Satellite images show trains moving away from the frontier.', 3); }
    else if (L === 3) {
      // the ultimatum was answered by holding: the other side decides
      if (W.nx[f] || (r >= 55 && rnd(G, 51) < (r - 30) / 60)) { startWar(G, f, 'attacked'); return; }
      W.lad[f] = r >= 45 ? 2 : 1; W.ladT[f] = G.turn;
      E.addNews(G, `${FOE[f]}\u2019s deadline passes without a shot`, 'Both armies remain on the frontier. Diplomats called the silence "a beginning".', 4);
    }
  }
};

/* ---------- war ---------- */
export const frontPower = (G, f, k) => {
  const F = FRONTS[f][k], Mi = G.mil, A = G.war.at;
  const got = x => Mi?.got.includes(x);
  let our = (Mi ? M.eff(G, F.svc) * 0.65 + M.eff(G, 'air') * 0.35 : 50);
  if (Mi) our += (M.avgMo(G) - 55) * 0.2 + (Mi.mob ? 6 : 0) + (Mi.chief === 'chauhan' ? 2 : 0);
  if (got('jets') && F.svc === 'army') our += 5;
  if (got('subs') && k === 'sea') our += 8;
  if (got('drones')) our += 3;
  if (got('roads') && k === 'him') our += f === 'hl' ? 9 : 4;
  if (got('shield') && f === 'mh') our += 4;
  if (A) our += (A.sup - 50) * 0.08 - (A.fr[k]?.ctl > 25 ? 5 : 0); // deep in their land, they fight for home
  let foe = F.foe + (A?.hs === 'arms' ? 5 : 0) + (A?.how === 'first' ? 3 : 0) + Math.min(6, (A?.s || 0) * 1.5) + (f === 'mh' ? G.war.mp * 0.3 : 0);
  return { our: Math.round(our), foe: Math.round(foe) };
};
export const odds = (G, k, post, strikes = 0) => {
  const A = G.war.at, P = frontPower(G, A.foe, k);
  return clamp(0.5 + (P.our - P.foe) / 50 + [0.12, 0, -0.12][post] + [0, 0.07, 0.12][strikes], 0.08, 0.86);
};
export const score = A => { const ks = Object.keys(A.fr); let s = 0, w = 0; for (const k of ks) { const wk = k === 'sea' ? 0.6 : 1; s += A.fr[k].ctl * wk; w += wk; } return Math.round(s / w); };

export function startWar(G, f, how) {
  const W = G.war, Mi = G.mil;
  if (W.at) return;
  W.at = { foe: f, t0: G.turn, s: 0, how, fr: Object.fromEntries(Object.keys(FRONTS[f]).map(k => [k, { ctl: 0, post: 0 }])), cas: 0, kia: 0,
    sup: how === 'attacked' ? 76 : 66, cc: f === 'hl' ? 8 : 16, esc: f === 'hl' ? 30 : 15, press: G.flags.emergency ? 2 : 1, score: 0, talk: 0, offer: null, last: null, hs: null, defy: 0, sess: 0 };
  W.lad = { hl: 0, mh: 0 }; W.ladT[f] = G.turn; W.used = [];
  const A = W.at;
  if (f === 'mh') { A.hs = rel(G, 'hl') < -30 ? 'arms' : rel(G, 'hl') > 10 ? 'restraint' : 'watch'; if (Mi && A.hs === 'arms') Mi.thr.hl = clamp(Mi.thr.hl + 6, 5, 95); }
  else if (Mi) Mi.thr.mh = clamp(Mi.thr.mh + 8, 5, 95);
  if (Mi) { Mi.mob = Math.max(Mi.mob, 2); }
  E.applyFx(G, `mid+5 youth+4 farm+3 work+3 biz-3 old+6 pop+2 ref-2 stab+3 ${f === 'mh' ? 'min-2 mh-25' : 'hl-25'} @shekhawat+5`);
  E.applyFx(G, `eco.fdi-6 eco.score-3 ${f === 'mh' ? 'eco.oil+18' : 'eco.mfg-1 eco.oil+8'}`);
  if (!G.econ) E.applyFx(G, 'gdp-0.3');
  G.flags['war_was_' + f] = 1; G.flags.war_ever = 1; if (how === 'first') G.flags.war_first = 1; else delete G.flags.war_first;
  E.addNews(G, f === 'hl' ? 'WAR IN THE HIGH PASSES' : 'WAR ON THE WESTERN FRONT',
    how === 'attacked' ? `${FOE[f]} attacked along the frontier before dawn. The Prime Minister will address the nation tonight. The Saagarpur index fell eleven per cent before trading was halted.`
      : `Avanti forces crossed the line at first light on the government\u2019s orders. ${FOE[f]} called it "naked aggression". The Saagarpur index fell nine per cent.`, 10);
  E.log(G, `War with ${FOE[f]} began (${how === 'attacked' ? 'attacked' : 'on our orders'}).`);
  pushQ(G, 'war_open');
  sync(G);
}

// one session of fighting: orders = {post: {k: 0..2}, strikes: 0..2, press: 0..2, diplo: 'fight'|'cease'|'talks'|'peace'|'sue'|'defy'}
export function council(G, o) {
  const W = G.war, A = W.at; if (!A) return null;
  const f = A.foe, Mi = G.mil, lines = [], res = [];
  A.s++; A.sess = G.turn;
  const before = A.score;
  // diplomacy first: some answers end the war before a shot is fired
  const offer = A.offer;
  if (o.diplo === 'peace' && offer) return finish(G, offer === 'victory' ? 'victory' : offer === 'talks' ? 'peace' : offer === 'sue' ? 'defeat' : stalemateOrBetter(A), lines, res, offer);
  if (o.diplo === 'sue') return finish(G, A.score <= -15 ? 'defeat' : 'stalemate', lines, res);
  if (o.diplo === 'talks') { A.talk = 1; E.applyFx(G, `${f}+6 cc+3 ref+2 old-2`); }
  if (o.diplo === 'defy') { A.defy++; E.applyFx(G, 'cc-20 eco.fdi-8 eco.score-6 old+3 ref-4'); A.cc = clamp(A.cc - 15, 0, 100); A.esc = clamp(A.esc + 5, 0, 100); E.addNews(G, 'Avanti defies Concord ceasefire call', 'The Concord Council announced sanctions on defence exports and froze two trade agreements.', 6); }
  // press policy
  if (o.press !== A.press) E.applyFx(G, o.press === 2 ? 'free-6 @zoya-12 old+2' : o.press === 0 ? 'free+3 @zoya+8 ref+2' : '');
  A.press = o.press;
  if (A.press === 2) E.applyFx(G, 'free-2');
  // the fronts
  let cas = 0, swing = 0;
  for (const k of Object.keys(A.fr)) {
    const fr = A.fr[k], post = o.post[k] ?? fr.post;
    fr.post = post;
    const p = odds(G, k, post, o.strikes), win = rnd(G, 100 + k.charCodeAt(0) + post) < p;
    const d = win ? [3, 12, 24][post] : -[8, 7, 16][post];
    const c = Math.round([220, 600, 1600][post] * (win ? 0.7 : 1.4) * (0.75 + rnd(G, 200 + k.charCodeAt(1)) * 0.5) * (f === 'hl' ? 1.3 : 1) * (Mi?.got.includes('shield') && f === 'mh' ? 0.9 : 1));
    fr.ctl = clamp(fr.ctl + d, -60, 60); cas += c; swing += win ? 1 : -1;
    res.push({ k, n: FRONTS[f][k].n, win, post, d, c, ctl: fr.ctl });
    if (Mi) { const S = Mi.sv[FRONTS[f][k].svc]; S.mo = clamp(S.mo + (win ? 2 : -3), 0, 100); S.r = clamp(S.r - 2, 0, 100); S.m = clamp(S.m - 1, 0, 100); }
  }
  if (o.strikes && Mi) Mi.sv.air.r = clamp(Mi.sv.air.r - 2 * o.strikes, 0, 100);
  A.cas += cas; const kia = Math.round(cas * 0.28); A.kia += kia;
  if (Mi) { Mi.kia += kia; G.flags.mil_p_kia = 1; Mi.mob = Math.max(Mi.mob, 2); }
  A.score = score(A);
  const ds = A.score - before;
  // the home front
  const amp = A.press === 0 ? 1.25 : A.press === 2 ? 0.6 : 1;
  A.sup = r1(clamp(A.sup + (-3 - cas / 1500 + ds * 0.4) * amp + (A.press === 2 ? 1.5 : 0) + (G.flags.emergency ? 1 : 0), 0, 100));
  E.applyFx(G, `mid${sg(ds * 0.08)} youth${sg(ds * 0.08)} old${sg(ds * 0.1)}`);
  if (A.sup < 40) E.applyFx(G, 'mid-1 youth-1 work-1 @shekhawat-3');
  // the world
  const maxPost = Math.max(...Object.values(A.fr).map(x => x.post));
  A.cc = clamp(A.cc + (f === 'hl' ? 3 : 5) + (maxPost === 2 ? 4 : 0) + [0, 3, 12][o.strikes] + (A.score > 30 ? 6 : 0) - (maxPost === 0 ? 4 : 0) + (G.flags.emergency ? 3 : 0) - (A.press === 0 ? 2 : 0) + (A.talk ? -4 : 0), 0, 100);
  A.esc = clamp(A.esc + (f === 'hl' ? 8 : 4) + (maxPost === 2 ? 8 : 0) + [0, 4, 14][o.strikes] + (A.score > 35 ? 8 : 0) + (A.score < -35 ? 5 : 0) - (maxPost === 0 ? 6 : 0) - (A.talk ? 5 : 0), 0, 100);
  if (o.strikes === 2) E.applyFx(G, `${f}-8 cc-4`);
  // what each side's papers print
  const best = [...res].sort((a, b) => b.d - a.d)[0], worst = [...res].sort((a, b) => a.d - b.d)[0];
  E.addNews(G, ds >= 8 ? `Avanti advances on the ${best.n.replace(/^The /, '')} front` : ds <= -8 ? `Setback on the ${worst.n.replace(/^The /, '')} front` : `Lines hold on ${FOE[f]} front`,
    A.press === 2 ? 'Reports from the front were cleared by the Defence Ministry before publication.' : `Casualties this session: ${fmtN(cas)}. ${ds <= -8 ? 'Shekhawat demanded to know "who in Indrapur is running this war".' : 'Families gathered outside the army hospitals in Indrapur.'}`, 8);
  A.last = { t: G.turn, res, cas, ds, strikes: o.strikes, press: o.press, diplo: o.diplo || 'fight' };
  // how it can end
  A.offer = null;
  if (A.score <= -55 || A.sup < 12) return finish(G, 'defeat', lines, res);
  if ((A.esc >= 92 && A.defy) || A.esc >= 100 || A.s >= 8) return finish(G, A.score >= 25 ? 'victory' : A.score <= -25 ? 'defeat' : 'stalemate', lines, res, 'imposed');
  if (A.score >= 40 && A.s >= 3) A.offer = 'victory';
  else if (A.talk) A.offer = 'talks';
  else if (A.esc >= 75 || A.cc >= 80 || A.s >= 6) A.offer = 'imposed';
  else if (A.score <= -35) A.offer = 'sue';
  else if (A.s >= 3 && rnd(G, 61) < 0.45) A.offer = 'cease';
  W.lc = A.last;
  sync(G);
  return A.last;
}
const sg = v => (v >= 0 ? '+' : '') + r1(v);
const stalemateOrBetter = A => A.score >= 25 ? 'victory' : A.score <= -25 ? 'defeat' : 'stalemate';

export const OUTCOME = { victory: 'Victory', stalemate: 'Ceasefire on the lines', peace: 'A negotiated peace', defeat: 'Defeat' };
function finish(G, kind, lines, res, how) {
  const W = G.war, A = W.at, f = A.foe, Mi = G.mil;
  A.end = kind; A.t1 = G.turn;
  W.hist.push({ foe: f, t0: A.t0, t1: G.turn, end: kind, cas: A.cas, kia: A.kia, s: A.s, score: A.score, how: A.how });
  for (const k of Object.keys(G.flags)) if (k.startsWith('war_res_') || k.startsWith('war_end_')) delete G.flags[k];
  G.flags['war_res_' + kind] = 1; G.flags['war_end_' + f] = 1;
  const big = { victory: ['VICTORY', `${FOE[f]} asks for terms after ${A.s} session${A.s > 1 ? 's' : ''} of war`], stalemate: ['THE GUNS FALL SILENT', `A ceasefire${how === 'imposed' ? ' imposed by the Concord Council' : ''} holds along the lines`], peace: ['PEACE', `Avanti and ${FOE[f]} agree to talks and a withdrawal to the old line`], defeat: ['A BITTER CEASEFIRE', `Avanti accepts ${FOE[f]}\u2019s terms after losing ground`] }[kind];
  E.addNews(G, big[0] + ': ' + big[1], `${fmtN(A.kia)} Avanti soldiers were killed and ${fmtN(A.cas - A.kia)} wounded. ${kind === 'victory' ? 'Crowds filled the streets of Indrapur.' : kind === 'defeat' ? 'Shekhawat said the government "has lost a war Avanti did not need to lose".' : 'Both governments claimed they had achieved their aims.'}`, 10);
  const fx = {
    victory: `stab+4 old+8 mid+4 youth+4 farm+3 work+2 ref-1 ${f}-20 mil.civ+8 mil.mo+6 @shekhawat-5`,
    stalemate: `stab-1 old-2 mid-1 ${f}+5 mil.civ-2`,
    peace: `stab+2 ref+6 old-5 cc+8 ${f}+20 mil.civ-4 @menon+8`,
    defeat: `stab-8 old-10 mid-6 youth-5 farm-3 work-3 ref-3 pop-3 ${f}-5 mil.civ-10 mil.mo-8 tr.dsk-15 tr.ksd-15 @shekhawat+5 ${f === 'hl' ? 'him+10 +lungpa_lost' : 'him+6'}`
  }[kind];
  E.applyFx(G, fx);
  if (kind === 'defeat' && Mi) Mi.lost = (Mi.lost || 0) + 2;
  if (Mi) { Mi.mob = 0; Mi.thr[f] = clamp(Mi.thr[f] + (kind === 'victory' ? -18 : kind === 'peace' ? -14 : kind === 'defeat' ? 10 : -6), 5, 95); }
  E.applyFx(G, `eco.fdi+${kind === 'defeat' ? 2 : 5} eco.score+2 ${f === 'mh' ? 'eco.oil-10' : ''}`);
  W.after = { n: 5, c: r1(0.08 + A.cas / 40000) };
  W.risk[f] = r1(W.risk[f] * (kind === 'peace' ? 0.3 : kind === 'victory' ? 0.45 : 0.6));
  W.calm[f] += kind === 'peace' ? 20 : 10; W.cd[f] = G.turn + 6;
  W.last = { ...A }; W.at = null;
  W.lc = { t: G.turn, end: kind, how, res, cas: res.reduce((a, x) => a + x.c, 0), ds: 0 };
  pushQ(G, 'war_end');
  W.next = ['war_letter', 'war_home', ...(kind === 'defeat' ? ['war_blame'] : [])];
  E.log(G, `War with ${FOE[f]} ended: ${OUTCOME[kind].toLowerCase()}.`);
  sync(G);
  return { end: kind, res, how };
}

/* ---------- session hooks ---------- */
export const endSession = G => {
  const W = G.war; if (!W) return;
  if (W.after?.n > 0) W.after.n--;
  if (W.at) {
    const A = W.at, f = A.foe;
    // the war grinds on in the background: oil, trade, investors
    E.applyFx(G, `eco.fdi-3 eco.mfg-0.4 eco.score-1 biz-1 ${f === 'mh' && A.fr.sea.ctl < 0 ? 'eco.oil+8' : ''}`);
    if (!G.econ) E.applyFx(G, 'gdp-0.2');
    if (A.hs === 'arms' && G.mil) G.mil.thr.hl = clamp(G.mil.thr.hl + 1.5, 5, 95);
  }
  stepRisk(G);
  // intelligence warnings as risk rises
  if (!W.at) for (const f of ['hl', 'mh']) {
    const b = W.risk[f] >= 65 ? 3 : W.risk[f] >= 45 ? 2 : W.risk[f] >= 30 ? 1 : 0;
    if (b > W.warned[f]) { W.warned[f] = b; W.memo = { f, b, t: G.turn + 1, drv: W.drv[f].filter(x => x[1] > 0).slice(0, 3).map(x => x[0]) }; }
    else if (b < W.warned[f] - 1 || b === 0) W.warned[f] = b;
  }
  sync(G);
};
export const startSession = G => {
  const W = G.war; if (!W) return;
  W.q = []; // a new session clears the war desk
  if (G.delay && G.delayTerm !== G.term) { G.delay = 0; delete G.delayTerm; }
  if (W.memo && W.memo.t === G.turn) pushQ(G, { id: `war_intel_${W.memo.f}_${G.turn}`, memo: W.memo });
  for (const id of W.next || []) pushQ(G, id);
  W.next = null;
  ladder(G);
  if (W.at) {
    const A = W.at;
    if (A.s >= 1) { const d = pickDilemma(G); if (d) { pushQ(G, d); W.used.push(d); } }
    if (G.turn === lastTurn(G) && !G.delay && !G.flags.war_poll_done) pushQ(G, 'war_poll');
  }
  if (G.delay && G.turn === lastTurn(G) + G.delay && G.flags.war_postponed && !G.flags.war_court_done) pushQ(G, 'war_court');
  sync(G);
};
const DILEMMAS = [
  ['war_pilot', G => true],
  ['war_herald', G => G.war.at.press !== 2 || G.war.at.s >= 2],
  ['war_envoy', G => G.war.at.cc >= 35],
  ['war_wei', G => G.war.at.foe === 'mh'],
  ['war_west', G => G.war.at.foe === 'hl'],
  ['war_unity', G => G.war.at.s >= 2 || G.war.at.sup < 55],
  ['war_oil', G => G.war.at.foe === 'mh' || G.econ?.oil > 100],
  ['war_emerg', G => !G.flags.emergency && !G.flags.refused_war_emerg && (G.war.at.sup < 55 || G.war.at.s >= 3)],
  ['war_kitchen', G => true],
  ['war_kabir', G => !G.flags.kabir_trial]
];
const pickDilemma = G => {
  const W = G.war, ok = DILEMMAS.filter(([id, c]) => !W.used.includes(id) && E.STORY[id] && c(G)).map(([id]) => id);
  if (!ok.length) return null;
  const pri = ['war_unity', 'war_emerg'].find(x => ok.includes(x) && W.at.sup < 45);
  return pri || ok[Math.floor(rnd(G, 71) * ok.length) % ok.length];
};

/* ---------- desk items ---------- */
const MEMO = {
  hl: ['Northern Command reports Hanlong engineers working through the night opposite Lungpa.', 'Hanlong has moved two mountain divisions to within a day of the pass, and cancelled leave for its air force in the north.', 'Hanlong\u2019s state television has begun to speak of "recovering ancestral land". The Bureau has not seen this language since the last war.'],
  mh: ['Mehran\u2019s border units have doubled their patrols along the Marudesh sands.', 'Mehran has called up two reserve corps and moved its strike formations to the desert railheads.', 'Mehran\u2019s generals have told their own cabinet that the window is now. The Bureau rates an attack within months as likely.']
};
const intelMemo = (G, x) => {
  const { f, b, drv } = x.memo, nm = FOE[f];
  const lead = MEMO[f][b - 1];
  return { id: x.id, kind: 'memo', title: `Intelligence: ${nm}`, place: 'Intelligence Bureau, eyes only', turn: G.turn,
    nodes: { start: { lines: [{ sp: null, text: lead }, { sp: null, text: `The Bureau rates the risk of war with ${nm} as ${band(G.war.risk[f]).toLowerCase()}. Main drivers: ${drv.length ? drv.join(', ') : 'none it can name'}.` }],
      choices: [
        { text: `Open a quiet channel to ${nm} through Kiran Menon.`, fx: `war.${f}+8 pc-1 old-1`, re: [['menon', f === 'hl' ? 'I will call an old friend in their foreign ministry. We studied in the same cold city once. It still counts for something.' : 'There is a man in their foreign office who wants this less than his generals do. I will find him by Friday.']] },
        { text: 'Raise the alert on the frontier and let them see it.', fx: `mil.${f === 'hl' ? 'nb' : 'wb'}+5 war.${f}-3 old+2`, re: [['coas', 'They will see it by morning, sir. Whether they read it as a warning or an invitation is up to them.']] },
        { text: 'Noted. Keep watching.', fx: '', re: [[null, 'The Bureau acknowledges in one line. The file goes back into its red folder.']] }
      ] } }
  };
};
export const agenda = G => {
  const W = G.war; if (!W) return [];
  const out = [];
  for (const x of W.q) {
    if (typeof x === 'object' && x.memo) out.push(intelMemo(G, x));
    else if (E.STORY[x]) out.push(E.STORY[x]);
  }
  if (W.at) out.push({ id: 'war_council_' + G.turn, kind: 'war', title: 'The War Council', place: 'Operations Room, South Block', turn: G.turn });
  return out.filter((s, i, a) => a.findIndex(y => y.id === s.id) === i);
};

/* ---------- player diplomacy (Defence tab) ---------- */
export const DIP = {
  menon: { t: 'Open a back channel through Kiran Menon', fx: f => `war.${f}+12 ${f}+5 pc-1 old-2`, eff: 'War risk down a lot. Relations up. Old Guard \u22122.', pc: 1,
    re: f => [['menon', 'I will fly out on a commercial ticket under my own name. Nobody watches a tired woman at an airport.'], [null, 'Three days later a single sheet arrives from her, unsigned. The other side wants to talk.']] },
  concord: { t: 'Ask the Concord to mediate', fx: f => `war.${f}+9 cc+4 ${f === 'hl' ? 'hl-3' : 'mh+2'} ref+1 pc-1`, eff: 'War risk down. Concord up.' , pc: 1,
    re: f => [['halvorsen', `The Concord will carry messages, Prime Minister. It will also remember that it carried them.`]] },
  concede: { t: '', fx: f => `war.${f}+16 ${f}+10 old-5 mid-2 pc-2 ${f === 'hl' ? 'mil.civ-3' : 'min+1'}`, eff: 'War risk down sharply. Relations up. Old Guard \u22125, Middle class \u22122, army trust \u22123.', pc: 2,
    re: f => [['coas', f === 'hl' ? 'We will pull the patrols back, sir. The men at the posts will want to know what they get for it.' : 'We will open the crossing, sir. I hope they remember who opened it.'], [null, 'Bajaj calls it weakness on three channels before dinner.']] },
  warn: { t: 'Issue a public warning', fx: f => `war.${f}-9 mil.${f === 'hl' ? 'nb' : 'wb'}+4 old+3 mid+2 pc-1`, eff: 'Deters a little, but raises war risk. Old Guard +3, Middle class +2.', pc: 1,
    re: f => [['coas', 'Strong words, Prime Minister. I hope we never have to stand behind them.']] },
  war: { t: '', fx: f => `war.start.${f}+1 pc-3`, eff: 'Avanti goes to war. Rally at home, markets fall, the Concord objects.', pc: 3,
    re: f => [['coas', 'Then we move at first light. I will have the orders on your desk within the hour, sir.'], [null, 'Nobody at the table speaks. Somebody closes a window.']] }
};
export const dipText = (k, f) => k === 'concede' ? (f === 'hl' ? 'Pull our patrols back from Point 5180' : 'Reopen the Saltwater trade crossing') : k === 'war' ? `Order a limited war against ${FOE[f]}` : DIP[k].t;
export const canWar = (G, f) => !G.war.at && (G.war.lad[f] >= 2 || G.war.risk[f] >= 60);
export const dip = (G, k, f) => { G.war.dipT[f] = G.turn; E.applyFx(G, DIP[k].fx(f)); E.log(G, `${dipText(k, f)}.`); if (k !== 'war') E.addNews(G, { menon: `Envoy flies to ${FOE[f]} capital`, concord: `Concord offers to mediate with ${FOE[f]}`, concede: f === 'hl' ? 'Avanti pulls patrols back at Lungpa' : 'Saltwater crossing to reopen', warn: `PM warns ${FOE[f]}: "Do not test us"` }[k], 'The opposition was divided on whether to call it wisdom or weakness.', 2); };

/* ---------- effect keys ---------- */
export const fx = (G, k, v) => {
  if (!k.startsWith('war.') || !G.war) return false;
  const W = G.war, p = k.split('.'), A = W.at;
  const f = p[2] || p[1];
  if (p[1] === 'foe') { const ff = A?.foe || W.last?.foe; if (ff) { W.risk[ff] = r1(clamp(W.risk[ff] - v, 0, 100)); if (v > 0) W.calm[ff] += v * 0.5; } }
  else if (p[1] === 'hl' || p[1] === 'mh') { W.risk[p[1]] = r1(clamp(W.risk[p[1]] - v, 0, 100)); if (v < 0) W.agit[p[1]] += -v * 0.5; else W.calm[p[1]] += v * 0.5; }
  else if (p[1] === 'cool') { G.flags['war_cool_' + f] = 1; W.lad[f] = 0; W.cd[f] = G.turn + 4; W.calm[f] += 8; }
  else if (p[1] === 'next') W.nx[f] = 1;
  else if (p[1] === 'start') startWar(G, f, 'first');
  else if (p[1] === 'sup') { if (A) A.sup = clamp(A.sup + v, 0, 100); }
  else if (p[1] === 'cc') { if (A) A.cc = clamp(A.cc - v, 0, 100); }
  else if (p[1] === 'calm') { if (A) A.esc = clamp(A.esc - v, 0, 100); }
  else if (p[1] === 'talk') { if (A) A.talk = 1; }
  else if (p[1] === 'press') { if (A) A.press = clamp(Math.round(v), 0, 2); }
  else if (p[1] === 'mp') W.mp = clamp(W.mp + v, -8, 14);
  else if (p[1] === 'delay') { G.delay = v; G.delayTerm = G.term; }
  else if (p[1] === 'noconf') { if (!G.agendaExtra.includes('noconf') && !G.flags.emergency) G.agendaExtra.push('noconf'); }
  else if (p[1] === 'blame') {
    for (const q of ['dsk', 'ksd']) if (G.coalition.includes(q) && (G.trust[q] ?? 50) < 42) {
      G.coalition = G.coalition.filter(x => x !== q);
      E.addNews(G, `${q === 'dsk' ? 'DSK' : 'KSD'} quits the government over the war`, `${q === 'dsk' ? 'Elango' : 'Mahender Singh'} said the coalition "cannot share the blame for a defeat it was never consulted on".`, 7);
      E.log(G, `${q === 'dsk' ? 'The DSK' : 'The KSD'} left the coalition after the war.`);
    }
  }
  else if (p[1] === 'end') { if (A) finish(G, p[2], [], []); }
  else return false;
  sync(G);
  return true;
};
const LBL = { foe: 'Peace on the border', hl: 'Peace with Hanlong', mh: 'Peace with Mehran', sup: 'War support', cc: 'Concord patience', calm: 'De-escalation', start: 'War', cool: 'De-escalation', next: 'Escalation', press: 'Press', talk: 'Peace talks', mp: 'Mehran politics', delay: 'Election date', noconf: 'No-confidence', blame: 'Coalition', end: 'The war' };
export const label = k => k.startsWith('war.') ? LBL[k.split('.')[1]] || 'The war' : null;

/* ---------- epilogue ---------- */
export const epilogue = (G, lines) => {
  const W = G.war; if (!W) return;
  for (const h of W.hist) {
    const nm = FOE[h.foe], yr = turnInfo(h.t0).start.split(' ')[1];
    lines.push({
      victory: `The ${nm} war of ${yr} ended in victory.${h.kia >= 1 ? ` ${fmtN(h.kia)} soldiers did not come home to see it.` : ''}`,
      stalemate: `The ${nm} war of ${yr} ended where it began, on a ceasefire line.${h.kia >= 1 ? ` ${fmtN(h.kia)} soldiers died to hold it.` : ''}`,
      peace: `The ${nm} war of ${yr} ended at a negotiating table. Historians still argue whether it had to start at all.`,
      defeat: `The ${nm} war of ${yr} was lost${h.kia >= 1 ? `; ${fmtN(h.kia)} soldiers died` : ''}, and the map was redrawn against Avanti.`
    }[h.end]);
  }
  if (!W.hist.length && Math.max(W.risk.hl, W.risk.mh) < 30 && (G.flags.war_cool_hl || G.flags.war_cool_mh)) lines.push('Twice the generals asked for war. Twice your government found another way.');
  else if (!W.hist.length && (G.flags.war_cool_hl || G.flags.war_cool_mh)) lines.push('Avanti came to the edge of war under your government, and stepped back.');
  if (W.at) lines.push(`The war with ${FOE[W.at.foe]} was still being fought when your story ended. ${fmtN(W.at.kia)} soldiers had died in it so far.`);
  if (G.flags.war_postponed) lines.push('You postponed a general election in wartime. The Constitution allowed it. Your opponents never let anyone forget it.');
};

export const WAR = { id: 'war', init, endSession, startSession, agenda, fx, label, epilogue };
