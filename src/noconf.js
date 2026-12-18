// Motions of no confidence: why they come, the whip's count, floor management, the debate, the division, and what follows.
// State lives on G.nc: { hist, rem, cool, why, cur, sf, lastCo, cash, delay, selfTerm }.
// Other modules may push 'noconf' onto G.agendaExtra (seats, Finance Bill, war, reform); the cause is read back defensively here.
import { PARTIES, CHARS, FACTIONS, MINISTRIES, MAJ, turnInfo } from './world.js';
import * as E from './engine.js';
import * as P from './parl.js';
import NC_TXT from './noconf.txt';

E.loadStory(NC_TXT);
CHARS.speaker ||= { n: 'Keshav Rangnekar', r: 'Speaker of the Lok Sabha', p: 'm 2 recede w trim half kurta #e6dfcf 0 o', bio: 'Elected to the Chair on the JPP ticket, and has spent every day since proving he left it at the door.' };
E.SPECIAL.noconf.place = 'Lok Sabha';
E.SPECIAL.ncself = { id: 'ncself', kind: 'noconf', title: 'A Vote of Confidence', place: 'Lok Sabha', self: 1 };

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const frac = (G, salt) => { const x = Math.sin(G.seed * 0.0137 + G.turn * 78.233 + salt * 12.9898) * 43758.5453; return x - Math.floor(x); };
const last = id => CHARS[id]?.n.split(' ').slice(-1)[0] || id;
export const nm = id => CHARS[id]?.n || id;

export const LEAD = { rdp: 'shekhawat', lm: 'ghosh', dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa', old: 'dubey', ref: 'leela', pop: 'pal' };
const FAC_SHARE = { old: 0.4, ref: 0.28 };
export const MOVES = 4;
const SCANDAL = {
  saved_kabir: 'the case against your son that disappeared', kabir_exposed: 'your son\u2019s business dealings', ai_kabir_tender: 'the ration-card contract that went to your son',
  farmers_crushed: 'the night the highways were cleared', court_packed: 'the packing of the Supreme Court', mehra_owed: 'the Mehra Group\u2019s campaign cheque', nc_cash_out: 'the suitcases of the last confidence vote'
};
export const CAUSE = {
  seats: 'The government has lost its majority', walkout: 'A partner has walked out', scandal: 'A scandal', war: 'A lost war', budget: 'The Finance Bill was defeated',
  reform: 'The constitutional reform', weak: 'The government is unpopular and its partners restless', self: 'You asked the House for its confidence', general: 'The opposition smells weakness'
};

/* ---------- state ---------- */
const scandalsNow = G => Object.keys(SCANDAL).filter(f => G.flags[f]);
export const init = G => {
  G.nc ||= {};
  const N = G.nc;
  N.hist ||= []; N.rem ||= {}; N.cash ||= [];
  N.cool ??= 0; N.cur ??= null;
  N.sf ||= scandalsNow(G);
  N.lastCo ||= [...G.coalition];
};
const blocked = G => !!(G.flags.emergency || G.flags.pres_full);

/* ---------- the whip's count ---------- */
// one unit per voting block: JPP factions, each other party, the independents
export const units = G => {
  const out = [];
  const jpp = G.ls.jpp || 0;
  const o = Math.round(jpp * FAC_SHARE.old), r = Math.round(jpp * FAC_SHARE.ref);
  out.push({ k: 'old', kind: 'fac', p: 'jpp', who: 'dubey', n: o }, { k: 'ref', kind: 'fac', p: 'jpp', who: 'leela', n: r }, { k: 'pop', kind: 'fac', p: 'jpp', who: 'pal', n: jpp - o - r });
  const known = ['jpp', 'rdp', 'oth', 'nom'];
  for (const p of Object.keys(G.ls)) if (!known.includes(p) && G.ls[p] > 0) out.push({ k: p, kind: 'party', p, who: LEAD[p] || null, n: G.ls[p], co: G.coalition.includes(p) });
  if (G.ls.oth) out.push({ k: 'oth', kind: 'ind', p: 'oth', who: null, n: G.ls.oth });
  if (G.ls.rdp) out.push({ k: 'rdp', kind: 'party', p: 'rdp', who: 'shekhawat', n: G.ls.rdp, co: G.coalition.includes('rdp') });
  return out.filter(u => u.n > 0);
};
// how the cause of the motion leans each block (negative = towards the motion)
const CAUSE_SH = {
  war: { old: -0.12, oth: -0.1, dsk: -0.08, ksd: -0.08, ref: -0.04 },
  budget: { ref: -0.1, oth: -0.08, dsk: -0.05, ksd: -0.05 },
  scandal: { ref: -0.12, oth: -0.1, bnp: -0.06, dsk: -0.04 },
  reform: { old: -0.06, ref: -0.06, pop: -0.06, oth: -0.06, dsk: -0.06, ksd: -0.06 },
  walkout: { oth: -0.06 }, weak: { oth: -0.06, pop: -0.04 }, seats: { oth: -0.04 }
};
export const baseOf = (G, u) => {
  const appr = E.approval(G), rel = id => (G.rel[id] || 0);
  const N = G.nc || {};
  let s;
  if (u.kind === 'fac') s = (G.fac[u.k] - 50) / 60 + rel(u.who) / 200 + (appr - 45) / 100 + 0.1;
  else if (u.kind === 'ind') s = (appr - 46) / 45 + (G.m.stab - 55) / 200;
  else if (u.k === 'rdp') return u.co ? 0.5 : -1;
  else if (u.co) s = ((G.trust[u.k] ?? 50) - 50) / 50 + rel(u.who) / 200 + (appr - 45) / 120 + 0.12;
  else if (u.k in G.trust) s = -0.25 + ((G.trust[u.k] ?? 30) - 40) / 80 + rel(u.who) / 200; // a partner that has walked out
  else s = ({ lm: -0.3, bnp: -0.18, hpf: -0.22 }[u.k] ?? -0.3) + rel(u.who) / 160 + (u.k === 'hpf' ? (G.flags.accord ? 0.45 : 0) + (55 - G.m.him) / 150 : 0);
  const c = N.cur;
  if (c) s += CAUSE_SH[c.cause]?.[u.k] || 0;
  const r = (N.rem?.[u.k] || []).slice(-1)[0];
  if (r && G.turn - r.t <= 6 && r.how !== 'stood') s -= 0.05;
  return s;
};
export const stanceOf = (G, u) => cl(baseOf(G, u) + (G.nc?.cur?.sh?.[u.k] || 0), -1, 1);
// g: votes with the government, o: against it, a: abstains
export const split = (u, s) => {
  if (u.kind === 'party') return s >= 0.1 ? { g: u.n, o: 0, a: 0 } : s <= -0.1 ? { g: 0, o: u.n, a: 0 } : { g: 0, o: 0, a: u.n };
  if (u.kind === 'fac') { const g = Math.round(u.n * cl(0.94 + s * 0.25, 0.55, 1)); const rest = u.n - g; const o = s < -0.25 ? Math.round(rest * 0.35) : 0; return { g, o, a: rest - o }; }
  const g = Math.round(u.n * cl(0.45 + s * 0.6, 0.05, 0.95)); const o = Math.round((u.n - g) * 0.7); return { g, o, a: u.n - g - o };
};
export const CATS = [[0.35, 'Committed', 'c'], [0.12, 'Leaning', 'l'], [-0.12, 'Wavering', 'w'], [-0.35, 'Leans against', 'la'], [-9, 'Against', 'x']];
export const cat = s => CATS.find(([v]) => s >= v);
export const unitName = u => u.kind === 'fac' ? FACTIONS[u.k][0] : u.kind === 'ind' ? 'Independents' : PARTIES[u.p]?.short || u.k;
export const count = G => {
  const rows = units(G).map(u => { const s = stanceOf(G, u); return { ...u, s, ...split(u, s), cat: cat(s) }; });
  const sum = k => rows.reduce((a, r) => a + r[k], 0);
  const g = sum('g'), o = sum('o'), a = sum('a');
  return { rows, g, o, a, total: g + o + a, margin: g - o };
};

/* ---------- why a motion comes ---------- */
const weakness = G => {
  const margin = E.govSeats(G) - MAJ, appr = E.approval(G);
  const tr = G.coalition.filter(p => p in G.trust).map(p => G.trust[p]);
  const minT = tr.length ? Math.min(...tr) : 100;
  const facAvg = (G.fac.old + G.fac.ref + G.fac.pop) / 3;
  return cl(cl((30 - margin) / 40, 0, 1) * 0.6 + cl((46 - appr) / 16, 0, 1) * 0.3 + (minT < 35 ? 0.15 : 0) + (facAvg < 40 ? 0.1 : 0), 0, 1);
};
const lostWar = G => { const h = G.war?.hist?.slice?.(-1)[0]; return h && h.end === 'defeat' && G.turn - (h.t1 ?? -9) <= 1 ? h : null; };
const finLost = G => { const t = G.flags.finbill_lost; return t && G.turn - t <= 1; };
const detect = (G, why = {}) => {
  if (finLost(G)) return { cause: 'budget' };
  if (lostWar(G)) return { cause: 'war' };
  if (why.walk?.length) return { cause: 'walkout', p: why.walk[0] };
  if (why.sc?.length) return { cause: 'scandal', f: why.sc[0] };
  if (G.rf?.act && E.govSeats(G) >= MAJ) return { cause: 'reform' };
  if (E.govSeats(G) < MAJ) return { cause: 'seats' };
  return { cause: E.approval(G) < 42 ? 'weak' : 'general' };
};
const push = (G, id = 'noconf') => { if (!G.agendaExtra.includes(id)) G.agendaExtra.push(id); };
export const startSession = G => {
  init(G);
  const N = G.nc;
  const walk = N.lastCo.filter(p => p !== 'jpp' && !G.coalition.includes(p));
  N.lastCo = [...G.coalition];
  const sc = scandalsNow(G).filter(f => !N.sf.includes(f));
  N.sf.push(...sc);
  cashCheck(G);
  if (blocked(G)) { G.agendaExtra = G.agendaExtra.filter(x => x !== 'noconf' && x !== 'ncself'); N.why = null; delete N.delay; return; }
  if (N.delay && N.delay <= G.turn) { push(G); N.why = { ...(N.delayWhy || { cause: 'general' }), t: G.turn, delayed: 1 }; delete N.delay; delete N.delayWhy; return; }
  if (G.agendaExtra.includes('noconf')) { N.why = { ...detect(G, { walk, sc }), t: G.turn }; return; }
  N.why = null;
  const end = G.turn % 15 === 0, fresh = G.turn === 1 || G.turn === 16;
  if (end || fresh || N.cool > G.turn) return;
  const w = weakness(G), appr = E.approval(G);
  const strong = E.govSeats(G) - MAJ > 40 && appr > 50;
  const tr = G.coalition.filter(p => p in G.trust).map(p => G.trust[p]);
  const minT = tr.length ? Math.min(...tr) : 100;
  const tries = [];
  if (walk.length) tries.push([{ cause: 'walkout', p: walk[0] }, 0.45 + 0.55 * w]);
  if (lostWar(G)) tries.push([{ cause: 'war' }, 0.5 + 0.5 * w]);
  if (sc.length) tries.push([{ cause: 'scandal', f: sc[0] }, 0.15 + 0.6 * w]);
  if (appr < 40 && minT < 35) tries.push([{ cause: 'weak' }, 0.2 + 0.5 * w]);
  else if (appr < 36) tries.push([{ cause: 'weak' }, 0.15 + 0.4 * w]);
  tries.forEach(([why, p], i) => { if (N.why) return; if (frac(G, 31 + i) < p * (strong ? 0.5 : 1)) N.why = { ...why, t: G.turn }; });
  if (N.why) push(G);
};
// a bought vote surfaces in the Herald, or does not
const cashCheck = G => {
  for (const c of G.nc.cash) {
    if (c.done || c.t >= G.turn) continue;
    c.tries = (c.tries || 0) + 1;
    if (frac(G, 77 + c.t) < 0.45) {
      c.done = 1; c.out = 1; G.flags.nc_cash_out = 1;
      E.applyFx(G, 'stab-3 mid-4 youth-3 ref-4 @zoya+5');
      E.addNews(G, 'Suitcases in the lobby: how the government bought a confidence vote', 'A Herald investigation traces cash paid to independent MPs in the days before the vote. The Prime Minister\u2019s Office called the report "a work of fiction".', 7);
      E.log(G, 'The Herald exposed the cash paid to independents before the confidence vote.');
    } else if (c.tries >= 2) c.done = 1;
  }
};

/* ---------- the motion ---------- */
export const begin = (G, sc) => {
  init(G);
  const N = G.nc;
  const why = sc.self ? { cause: 'self' } : N.why && N.why.t === G.turn ? N.why : detect(G, {});
  N.cur = { id: sc.id, t: G.turn, self: !!sc.self, cause: why.cause, p: why.p, f: why.f, delayed: !!why.delayed, stage: sc.self ? 'board' : 'notice', moves: MOVES, sh: {}, met: [], acts: [], log: [] };
  if (sc.self) { N.selfTerm = G.term || 1; E.log(G, 'Moved a motion of confidence in your own government.'); }
};
export const cur = G => G.nc?.cur;

// the Speaker's chamber: admit the notice, or lean on him to sit on it
export const canLean = G => !G.nc.cur.delayed && E.govSeats(G) >= MAJ - 10;
export const admit = G => { E.applyFx(G, '@speaker+5 free+1'); G.nc.cur.stage = 'board'; G.nc.cur.admitted = 1; };
export const lean = G => {
  const c = G.nc.cur;
  if (!canLean(G)) { E.applyFx(G, 'pc-1 @speaker-8'); c.stage = 'board'; c.refused = 1; return false; }
  E.applyFx(G, 'pc-3 free-3 @speaker-15 mid-1');
  G.nc.delay = G.turn + 1; G.nc.delayWhy = { cause: c.cause, p: c.p, f: c.f };
  E.addNews(G, 'Speaker sits on no-confidence notice', `Keshav Rangnekar cited "procedural irregularities" in the RDP\u2019s notice. ${last('shekhawat')} called it "a murder of Parliament in the Speaker\u2019s chamber" and promised to move it again when the House next sits.`, 6);
  E.log(G, 'The Speaker delayed the no-confidence notice at your request.');
  return true;
};

/* ---------- demands in a meeting ---------- */
const MIN = Object.fromEntries(Object.entries(MINISTRIES).map(([k, m]) => [k, m]));
const facOfMin = who => { for (const m of Object.values(MINISTRIES)) { const c = m.cands.find(x => x[0] === who); if (c) return c[1]; } return null; };
const enacted = (G, id) => G.laws.includes(id) || G.amends.includes(id);
const bshort = id => P.bshort(E.billById(id));
const dResign = (G, min, who, repl) => G.cabinet[min] === who && MIN[min].cands.some(c => c[0] === repl) ? { kind: 'resign', min, who, repl, desc: `ask ${nm(who)} to resign as ${MIN[min].name} Minister`, short: `${last(who)} out of ${MIN[min].name}` } : null;
const dPost = (G, min, who) => G.cabinet[min] !== who && MIN[min].cands.some(c => c[0] === who) ? { kind: 'post', min, who, desc: `give the ${MIN[min].name} ministry to ${nm(who)}`, short: `${MIN[min].name} for ${last(who)}` } : null;
const dRepeal = (G, id) => G.laws.includes(id) ? { kind: 'repeal', law: id, desc: `repeal the ${bshort(id)} Act`, short: `Repeal ${bshort(id)}` } : null;
const dParl = (G, k) => { if (!(k in P.WHO)) return null; const dm = P.demandFor(G, k, { id: '_nc', t: 'confidence vote' }); return dm ? { kind: 'parl', dm, desc: dm.desc, short: dm.short } : null; };
const WANTS = {
  old: G => [dRepeal(G, 'lokpal'), dResign(G, 'home', 'fatima', 'thakur'), dPost(G, 'home', 'thakur'), dParl(G, 'old')],
  ref: G => [dResign(G, 'home', 'thakur', 'fatima'), dResign(G, 'fin', 'goenka', 'leela'), dPost(G, 'fin', 'leela'), dParl(G, 'ref')],
  pop: G => [dRepeal(G, 'labour'), dPost(G, 'home', 'yadav'), dRepeal(G, 'psu'), dParl(G, 'pop')],
  dsk: G => [dRepeal(G, 'lang'), dRepeal(G, 'water'), dParl(G, 'dsk')],
  ksd: G => [dPost(G, 'agri', 'mahender'), dRepeal(G, 'farm'), dRepeal(G, 'land'), dParl(G, 'ksd')],
  bnp: G => [dRepeal(G, 'twochild'), dParl(G, 'bnp')],
  lm: G => [dRepeal(G, 'labour'), dRepeal(G, 'psu'), dParl(G, 'lm')],
  hpf: G => [dParl(G, 'hpf')]
};
export const demand = (G, k) => {
  const l = (WANTS[k]?.(G) || []).filter(Boolean);
  if (!l.length) return null;
  const firm = l.filter(d => d.kind !== 'parl');
  return (firm.length ? firm : l)[(G.turn + k.length) % (firm.length || l.length)];
};
const payDemand = (G, k, d) => {
  if (d.kind === 'resign') {
    G.cabinet[d.min] = d.repl;
    const f = facOfMin(d.who);
    E.applyFx(G, `@${d.who}-25 ${f && f in G.fac ? f + '-8' : ''}`);
    E.addNews(G, `${nm(d.who)} resigns from the cabinet`, `The ${MIN[d.min].name} Minister quit hours before the confidence debate. ${nm(d.repl)} takes the ministry. Few in Indrapur believe the timing was an accident.`, 5);
    E.log(G, `${nm(d.who)} resigned as ${MIN[d.min].name} Minister, the price of ${unitNameK(k)}\u2019s votes.`);
  } else if (d.kind === 'post') {
    const prev = G.cabinet[d.min], f = prev && facOfMin(prev);
    G.cabinet[d.min] = d.who;
    if (prev) E.applyFx(G, `@${prev}-15 ${f && f in G.fac ? f + '-5' : ''}`);
    E.log(G, `Gave the ${MIN[d.min].name} ministry to ${nm(d.who)} before the confidence vote.`);
  } else if (d.kind === 'repeal') {
    const b = E.billById(d.law);
    G.laws = G.laws.filter(x => x !== d.law); G.flags['nc_repealed_' + d.law] = 1;
    const back = E.parseFx(b.fx).filter(o => o.k && !o.k.startsWith('@')).map(o => `${o.k}${o.v > 0 ? '-' : '+'}${Math.abs(r2(o.v * 0.3))}`).join(' ');
    E.applyFx(G, back);
    E.addNews(G, `Government to repeal the ${bshort(d.law)} Act`, `A climbdown announced the night before the confidence vote. ${nm(LEAD[k])} called it "a correction". The ${bshort(d.law)} Act\u2019s supporters called it something else.`, 5);
    E.log(G, `Repealed the ${b.t.replace(/ Bill$/, ' Act')} to win votes in the confidence debate.`);
  } else if (d.kind === 'parl') P.commit(G, d.dm, { t: 'confidence vote' });
};
const unitNameK = k => k in FACTIONS ? FACTIONS[k][0] : PARTIES[k]?.short || k;

// meeting options and their pull on the block (stance units)
export const meetOpts = (G, k) => {
  const fac = k in FACTIONS, co = G.coalition.includes(k);
  const r = (G.rel[LEAD[k]] || 0) + (fac ? (G.fac[k] - 55) * 0.6 : k in G.trust ? (G.trust[k] - 50) * 0.5 : 0);
  const ap = r > 10 ? 0.15 + (r > 40 ? 0.1 : 0) : 0.03;
  const lean = k === 'lm' ? { s: 0, ok: false } : fac ? { s: 0.25, ok: true } : co ? { s: (G.trust[k] ?? 50) > 30 ? 0.3 : 0.08, ok: (G.trust[k] ?? 50) > 30 } : { s: 0.12, ok: (G.rel[LEAD[k]] || 0) > -30 };
  const state = { dsk: 'dak', ksd: 'pan', bnp: 'pur', hpf: 'him', lm: 'gau' }[k];
  return { ap: { s: ap, ok: r > 10 }, pay: { s: fac ? 0.45 : 0.5 }, cash: state ? { s: 0.25, st: state } : null, lean };
};
export const meetPick = (G, k, how, d) => {
  const c = G.nc.cur, o = meetOpts(G, k), who = LEAD[k];
  const fac = k in FACTIONS;
  let ds = 0;
  if (how === 'ap') { ds = o.ap.s; if (o.ap.ok) E.applyFx(G, `@${who}+2`); }
  else if (how === 'pay' && d) { ds = o.pay.s; payDemand(G, k, d); E.applyFx(G, `@${who}+4`); c.paid = [...(c.paid || []), { k, short: d.short }]; }
  else if (how === 'cash' && o.cash) { ds = o.cash.s; E.applyFx(G, `treas-0.3 st.${o.cash.st}+0.4`); E.log(G, `Promised a development package to ${unitNameK(k)} before the confidence vote.`); }
  else if (how === 'lean') {
    ds = o.lean.s;
    E.applyFx(G, `pc-1 @${who}-12`);
    if (k in G.trust && G.coalition.includes(k)) E.applyFx(G, `tr.${k}-10`);
    if (fac) E.applyFx(G, `${k}-6`);
  }
  c.sh[k] = r2((c.sh[k] || 0) + ds);
  return ds;
};
export const openMeet = (G, k) => {
  const c = G.nc.cur;
  c.moves--; c.met.push(k);
  E.applyFx(G, 'pc-1');
  c.meet = { k, d: demand(G, k) };
};

/* ---------- other floor moves ---------- */
export const ACTS = {
  grants: { t: 'Constituency grants for independents', d: '\u20b90.3 L Cr for roads and wells in their seats', pc: 0, max: 2 },
  cash: { t: 'Send a fixer to the independents', d: 'Cheaper, faster, and deniable for a while', pc: 0, max: 1 },
  reshuffle: { t: 'Promise a reshuffle', d: 'Berths for the waverers. You owe it by next session', pc: 2, max: 1 },
  address: { t: 'Address the nation', d: 'A televised appeal over the heads of the MPs', pc: 1, max: 1 },
  threat: { t: 'Threaten an early election', d: 'Tell the waverers they will face the voters first', pc: 0, max: 1 }
};
export const actUsed = (G, k) => G.nc.cur.acts.filter(x => x === k).length;
export const canAct = (G, k) => { const c = G.nc.cur, A = ACTS[k]; return c.moves > 0 && G.m.pc >= A.pc && actUsed(G, k) < A.max && !(k !== 'address' && k !== 'reshuffle' && k !== 'threat' && !G.ls.oth) && !(k === 'grants' && G.m.treas < -6); };
// returns {lines: [[sp, text]], shifts: {k: ds}}
export const doAct = (G, k) => {
  const c = G.nc.cur, appr = E.approval(G);
  c.moves--; c.acts.push(k);
  if (ACTS[k].pc) E.applyFx(G, `pc-${ACTS[k].pc}`);
  const sh = {};
  const add = (key, v) => { sh[key] = r2((sh[key] || 0) + v); c.sh[key] = r2((c.sh[key] || 0) + v); };
  let lines = [];
  if (k === 'grants') {
    E.applyFx(G, 'treas-0.3'); add('oth', 0.18);
    lines = [[null, 'Forty files leave the Finance Ministry before lunch. Each one has a road in it.'], [G.flags.neha_gone ? 'desai' : 'neha', 'Six of them have called back already, sir. Two asked for a bridge as well.']];
  } else if (k === 'cash') {
    E.applyFx(G, 'treas-0.05'); add('oth', 0.3); G.nc.cash.push({ t: G.turn });
    lines = [[null, 'A man from Goenka\u2019s office spends the evening in the Central Hall canteen. He orders tea and pays for nothing.'], ['goenka', 'It is done, Prime Minister. Nobody wrote anything down. Nobody ever does, until someone does.']];
  } else if (k === 'reshuffle') {
    for (const f of ['old', 'ref', 'pop']) add(f, 0.12);
    for (const p of G.coalition) if (p !== 'jpp') add(p, 0.06);
    P.init(G);
    P.commit(G, { k: 'old', who: 'dubey', kind: 'post', target: 'reshuffle', amt: 0, desc: 'reshuffle the cabinet and bring the waverers in', short: 'A reshuffle', due: G.turn + 1, by: turnInfo(Math.min(G.turn + 1, 30)).label }, { t: 'confidence vote' });
    lines = [['dubey', 'A reshuffle. Every MP in the party will now believe he is the one you mean. That will hold them for a week.'], [null, 'Within the hour, three MPs have new suits measured.']];
  } else if (k === 'address') {
    const good = appr >= 45;
    add('oth', good ? 0.15 : 0.05); for (const f of ['old', 'ref', 'pop']) add(f, good ? 0.05 : 0.02);
    E.applyFx(G, good ? 'mid+1 youth+1' : 'mid-1');
    lines = good ? [[null, 'Nine minutes, no notes, one camera. You speak to the country as if the House were not listening. It is.'], ['tara', 'The switchboards at the MPs\u2019 constituency offices lit up within the hour. The calls were not for Shekhawat.']]
      : [[null, 'Nine minutes, one camera. The country listens politely, the way it listens to a weather report.'], ['oberoi', 'A Prime Minister pleading on television. Nation First will be replaying this for years.']];
  } else if (k === 'threat') {
    const ok = appr >= 46;
    for (const f of ['old', 'ref', 'pop']) add(f, ok ? 0.15 : 0.05);
    for (const p of G.coalition) if (p !== 'jpp') { add(p, ok ? 0.15 : -0.05); E.applyFx(G, `tr.${p}-5`); }
    c.threat = 1;
    lines = ok ? [['dubey', 'An election now? Half my MPs have not paid off the last one. They will vote for you, Arvind-ji. They will hate you for it.'], [null, 'In the lobbies, the word "dissolution" moves faster than the tea trolleys.']]
      : [['elango', 'Go to the country, then. The country is not in a good mood with you, Prime Minister. We have read the same polls.'], [null, 'The threat lands, and then lies there.']];
  }
  E.log(G, `Confidence vote: ${ACTS[k].t.toLowerCase()}.`);
  return { lines, sh };
};
export const draftLetter = G => { G.nc.cur.letter = 1; E.log(G, 'Drafted a resignation letter, in case the House votes you out.'); };

/* ---------- the debate ---------- */
const FOE = { hl: 'Hanlong', mh: 'Mehran' };
export const charges = G => {
  const c = G.nc.cur, out = [], m = G.m, gs = E.govSeats(G), appr = E.approval(G);
  const h = lostWar(G) || G.war?.hist?.slice?.(-1)[0];
  const C = {
    budget: 'This House threw out the Prime Minister\u2019s own budget. A government that cannot pass its Finance Bill has no business holding the keys to the treasury.',
    war: h ? `We lost ${h.kia >= 1 ? Math.round(h.kia).toLocaleString('en-IN') + ' soldiers' : 'our soldiers'} and ground to ${FOE[h.foe] || 'the enemy'}. The Prime Minister calls it a ceasefire. The widows call it something else.` : 'We lost a war this government said we would win.',
    walkout: c.p ? `The ${PARTIES[c.p]?.name || c.p} has walked out of this government. Even its friends have stopped pretending.` : 'His own partners have walked out on him.',
    scandal: c.f ? `The country wants to know about ${SCANDAL[c.f]}. The Prime Minister wants to change the subject. Today he cannot.` : 'The country wants answers. The Prime Minister wants to change the subject.',
    reform: 'He wants to rewrite the Constitution with a majority he can barely count.',
    seats: `The treasury benches count ${gs}. The Constitution counts ${MAJ}. The arithmetic is not a conspiracy.`,
    weak: `${100 - Math.round(appr)} of every hundred Avantis tell the pollsters they want this government gone.`,
    general: 'This government has run out of ideas, out of friends and, very soon, out of time.'
  };
  if (!c.self) out.push(C[c.cause] || C.general);
  if (m.inf > 6.5) out.push(`Prices are up ${m.inf}% this year. Not one of his ${G.laws.length} laws has brought down the price of onions.`);
  else if (m.gdp < 5) out.push(`Growth has fallen to ${m.gdp}%. He promised the fastest-growing economy in Asia. He did not say in which direction.`);
  if (m.unemp > 9) out.push(`${m.unemp}% of our young people have no work. He has given them speeches.`);
  if (m.treas < -2) out.push(`He has borrowed \u20b9${Math.round(-m.treas * 10) / 10} lakh crore against our children\u2019s future.`);
  const broken = (G.parl?.obl || []).filter(o => o.st === 'broken');
  if (broken.length) out.push(`He broke his word to ${[...new Set(broken.map(o => last(o.who)))].slice(0, 2).join(' and ')}. Ask them what his promises are worth.`);
  const failed = G.failed.length;
  if (failed >= 2) out.push(`${failed} government bills defeated on the floor of this House. He cannot govern. He can only lose.`);
  if (m.him > 70) out.push('Himavat burns while he holds meetings.');
  if (G.laws.includes('press')) out.push('He muzzled the newspapers with his Broadcast Act, and now he asks the House to trust him.');
  else if (G.laws.includes('farm') && !G.flags.farm_repealed) out.push('He sold the farmers to the traders and called it reform.');
  if (c.self) out.unshift('The Prime Minister asks for our confidence. He should have asked the country first.');
  if (out.length < 2) out.push('This government has run out of ideas, out of friends and, very soon, out of time.');
  return out.slice(0, 3);
};
const talk = (G, k, s) => {
  const ix = s >= 0.12 ? 0 : s > -0.12 ? 1 : 2;
  const L = {
    lm: ['The Lok Morcha has no love for this government. We have even less for the man who wants to replace it. We will not hand him the country.', 'The Lok Morcha will listen to the Prime Minister\u2019s reply. As the poet said, a reply is also a confession.', 'The Lok Morcha supports the motion. A government of the rich has lost the confidence of the poor long before it lost this House.'],
    dsk: ['The DSK has its complaints, and the Prime Minister knows every one of them. Today we stand with the government.', 'Dakshina will decide after the Prime Minister speaks. Let him speak well.', 'The DSK cannot defend what Indrapur has done to the south. We will vote as the south votes.'],
    ksd: ['The KSD keeps its word. We vote with the government. The mandis are watching to see if the government keeps its own.', 'My farmers ask one question. I will ask it of the Prime Minister: what does he offer the village?', 'The KSD will not carry this government another day. The fields have run out of patience.'],
    bnp: ['The BNP will not vote to put the RDP in that chair. Make no mistake why.', 'My people have been promised many things in this House. I want to hear what this Prime Minister promises before I vote.', 'The BNP supports the motion. The people at the bottom have waited long enough.'],
    hpf: ['The mountains remember who sat down with them. The HPF votes with the government.', 'Four votes. We will hear the Prime Minister on Himavat before we decide where they go.', 'Himavat has no confidence in this government. It never had a reason to.'],
    old: ['The Jan Pragati Party stands with its leader. Some of us have stood with him longer than others.', 'The Old Guard benches are half full. Dubey is in the lobby, speaking to someone, unhurried.', 'Dubey does not rise. His silence carries further than most speeches.'],
    ref: ['Dr. Leela Rao speaks for the government, briskly, with numbers. The numbers are on its side today.', 'Leela Rao asks the government for "a credible plan by the next session". It is not quite a promise to vote.', 'The Reformist benches leave a gap where Leela Rao usually sits.'],
    pop: ['Sudhir Pal thumps the desk for the government. The Populists thump with him.', 'Pal says the poor will judge this government by what it does next. He does not say how he will vote.', 'Pal speaks for nine minutes and says the word "betrayal" eleven times.']
  };
  return L[k]?.[ix];
};
export const debate = G => {
  const c = G.nc.cur, cnt = count(G), out = [];
  const row = k => cnt.rows.find(r => r.k === k);
  out.push([null, c.self ? 'Thursday, 11:00. The galleries are full. You rise to move that this House expresses its confidence in the Council of Ministers. Then the Leader of the Opposition answers.' : 'Thursday, 11:00. The galleries are full before the bell. The Speaker calls the Leader of the Opposition.']);
  out.push(['shekhawat', c.self ? 'Mr Speaker, the Prime Minister has asked a question. Let me answer it for the House.' : 'Mr Speaker, I rise to move that this House expresses its want of confidence in the Council of Ministers.']);
  for (const ch of charges(G)) out.push(['shekhawat', ch]);
  const who = { dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa', lm: 'ghosh', old: 'dubey', ref: 'leela', pop: 'pal' };
  const order = ['lm', ...G.coalition.filter(p => p !== 'jpp' && p !== 'rdp'), ...['dsk', 'ksd'].filter(p => !G.coalition.includes(p)), 'bnp', 'old', 'ref', 'pop', 'hpf'];
  const seen = new Set();
  for (const k of order) {
    if (seen.has(k) || out.length >= 9) continue; seen.add(k);
    const r = row(k); if (!r) continue;
    const line = talk(G, k, r.s); if (!line) continue;
    const narr = k in FACTIONS && !/^The Jan Pragati/.test(line);
    out.push([narr ? null : who[k], line]);
  }
  return out;
};

// your reply: a tone and two or three points
export const TONES = {
  defiant: { t: 'Defiant', d: 'Give no ground. Make them say it to your face.', sh: { old: 0.08, pop: 0.05, dsk: -0.05, ksd: -0.05, oth: 0 } },
  concil: { t: 'Conciliatory', d: 'Admit mistakes. Offer the partners a seat at the table.', sh: { dsk: 0.08, ksd: 0.08, ref: 0.05, lm: 0.05, bnp: 0.05, old: -0.03 } },
  states: { t: 'Statesmanlike', d: 'Speak past the House, to the country.', sh: { oth: 0.08, old: 0.02, ref: 0.02, pop: 0.02, dsk: 0.02, ksd: 0.02 } },
  attack: { t: 'On the attack', d: 'Turn the debate on Shekhawat and his record.', sh: { old: 0.05, pop: 0.08, lm: -0.08, bnp: -0.08, oth: -0.03 } }
};
export const POINTS = G => {
  const m = G.m, nl = G.laws.length;
  const h = G.war?.hist?.slice?.(-1)[0];
  const law = G.laws.map(id => E.billById(id)).filter(Boolean)[0];
  const c = G.nc.cur;
  return [
    { id: 'eco', t: 'The economy', d: `Growth ${m.gdp}%, inflation ${m.inf}%.`, ok: m.gdp >= 5.5 && m.inf <= 6.5, sh: { oth: 0.12, ref: 0.08 }, bad: { oth: -0.05, ref: -0.03 }, say: m.gdp >= 5.5 && m.inf <= 6.5 ? `Growth at ${m.gdp}%. Inflation at ${m.inf}%. Shekhawat calls that a crisis. Most finance ministers would call it a good year.` : `I will not pretend the economy is where I want it. It is ${m.gdp}% growth and ${m.inf}% inflation, and I own both numbers.` },
    { id: 'laws', t: 'What we passed', d: nl ? `${nl} laws, among them the ${law ? P.bshort(law) : ''} Act.` : 'Not much, yet.', ok: nl >= 3, sh: { pop: 0.06, ref: 0.06, dsk: 0.05, ksd: 0.05 }, bad: { oth: -0.04 }, say: nl >= 3 ? `This House passed ${nl} laws in my time. The ${law ? P.bshort(law) : ''} Act alone did more for ordinary people than the RDP did in ten years.` : 'We have passed fewer laws than I hoped. I would rather pass the right ones slowly.' },
    { id: 'alt', t: 'Who would replace us', d: 'Ask the House what a Shekhawat government means.', ok: true, sh: { dsk: 0.08, ksd: 0.06, lm: 0.1, bnp: 0.1, oth: 0.05 }, bad: {}, say: 'Vote for this motion and you are not voting against me. You are voting for him. Look across the aisle and ask yourself if that is what your voters sent you here to do.' },
    { id: 'him', t: 'Himavat', d: G.flags.accord ? 'The Accord is holding.' : `Unrest at ${Math.round(m.him)}.`, ok: !!G.flags.accord || m.him < 50, sh: { hpf: 0.3, oth: 0.05 }, bad: { hpf: -0.1 }, say: G.flags.accord || m.him < 50 ? 'There was a winter in Himavat this year without a funeral. I will not apologise for that to anyone in this House.' : 'Himavat is not where it should be. Nobody in this House has a cleaner record on it than I do, and nobody has a worse one than the man who moved this motion.' },
    { id: 'sec', t: 'National security', d: h ? (h.end === 'defeat' ? 'A war that went badly.' : 'The army has held.') : `Stability at ${Math.round(m.stab)}.`, ok: h ? h.end !== 'defeat' : m.stab >= 55, sh: { old: 0.1, oth: 0.05 }, bad: { old: -0.05, oth: -0.1 }, say: h && h.end === 'defeat' ? 'Soldiers died under my government. I carry that. I will not let the man who wanted a bigger war carry their coffins for his campaign.' : 'Our borders are quiet and our army is ready. Shekhawat would trade that calm for a headline. I will not.' },
    { id: 'mea', t: 'Take the blame', d: c.self ? 'Own the failures, ask for another chance.' : 'Own the failure that brought this motion.', ok: true, sh: { dsk: 0.1, ksd: 0.1, ref: 0.1, old: -0.05 }, bad: {}, say: c.cause === 'budget' ? 'The Finance Bill fell. That was my failure, not the Finance Minister\u2019s. I am asking the House to let me correct it.' : c.cause === 'war' ? 'The war went badly. I made the decisions. I am not asking the House to forget that. I am asking it not to compound it.' : c.cause === 'scandal' ? 'Mistakes were made, and some of them were mine. The answer to a mistake is to fix it, not to hand the country to the RDP.' : 'I have made mistakes in this office. I have learned from more of them than Shekhawat has ever admitted to making.' },
    { id: 'part', t: 'Credit the partners', d: 'Thank the DSK and KSD by name.', ok: G.coalition.length > 1, sh: { dsk: 0.15, ksd: 0.15, old: -0.05 }, bad: { old: -0.03 }, say: G.coalition.length > 1 ? 'Nothing this government has done, it has done alone. Elango and Mahender Singh have been partners, not passengers.' : 'This government once had partners. It will have them again, because the alternative is the RDP.' }
  ];
};
export const reply = (G, tone, ids) => {
  const c = G.nc.cur, T = TONES[tone], pts = POINTS(G).filter(p => ids.includes(p.id));
  const before = count(G);
  const add = (k, v) => { c.sh[k] = r2((c.sh[k] || 0) + v); };
  for (const [k, v] of Object.entries(T.sh)) add(k, v);
  let score = tone === 'states' ? 1 : tone === 'attack' ? 0.5 : 0;
  for (const p of pts) { for (const [k, v] of Object.entries(p.ok ? p.sh : p.bad)) add(k, v); score += p.ok ? 1 : -1; }
  const fit = (tone === 'concil' && ids.includes('mea')) || (tone === 'attack' && ids.includes('alt')) || (tone === 'defiant' && ids.includes('sec')) || (tone === 'states' && ids.includes('eco'));
  if (fit) { score += 1; for (const k of ['oth', 'dsk', 'ksd']) add(k, 0.04); }
  const noise = (frac(G, 55) - 0.5) * 0.06;
  add('oth', r2(noise));
  const after = count(G);
  c.speech = { tone, ids, score, fit };
  const moved = after.rows.map(r => { const b = before.rows.find(x => x.k === r.k); return b && b.cat[2] !== r.cat[2] ? { k: r.k, name: unitName(r), from: b.cat[1], to: r.cat[1], up: r.s > b.s } : null; }).filter(Boolean);
  const press = score >= 3 ? ['tara', 'The best speech of his premiership, and probably the most necessary. Even the RDP benches stopped heckling halfway through.'] : score >= 1 ? ['tara', 'Competent, careful, and not quite the speech of a man fighting for his life. Whether it was enough depends on six or seven people in the lobby.'] : ['tara', 'He spoke for forty minutes. The waverers were looking at their phones by the twentieth.'];
  const tv = tone === 'attack' ? ['oberoi', 'Finally the Prime Minister shows some fight. Wrong target, wrong day, but fight.'] : tone === 'defiant' ? ['oberoi', 'Arrogance, ladies and gentlemen. Arrogance on the floor of the House.'] : tone === 'concil' ? ['oberoi', 'A Prime Minister apologising in Parliament. Is this leadership, or surrender? Our panel will decide.'] : ['oberoi', 'A long speech about the nation. The nation, I am told, changed the channel.'];
  return { moved, press: [press, tv], lines: [{ you: 1, text: pts.map(p => p.say)[0] || '' }, ...pts.slice(1).map(p => ({ you: 1, text: p.say }))] };
};

/* ---------- the division and its verdict ---------- */
export const division = G => {
  const c = G.nc.cur, cnt = count(G);
  const rows = cnt.rows.map(r => ({ k: r.k, p: r.p, n: r.n, g: r.g, o: r.o, a: r.a, s: r2(r.s), name: unitName(r), kind: r.kind, co: r.co }));
  c.tally = { rows, g: cnt.g, o: cnt.o, a: cnt.a, total: cnt.total };
  c.stage = 'division';
};
export const won = c => c.self ? c.tally.g > c.tally.o : c.tally.g >= c.tally.o;
// in the Division component: the motion's Ayes are against the government, unless the government moved it
export const divTable = (G, c) => {
  const T = c.tally, ay = r => c.self ? r.g : r.o, no = r => c.self ? r.o : r.g;
  const byP = {};
  for (const r of T.rows) { const x = byP[r.p] ||= { p: r.p, n: 0, a: 0, b: 0, c: 0 }; x.n += r.n; x.a += ay(r); x.b += no(r); x.c += r.a; }
  const rows = Object.values(byP);
  const A = c.self ? T.g : T.o, N = c.self ? T.o : T.g;
  const t = { rows, ay: A, no: N, ab: T.a, total: T.total, pass: A > N, need: Math.floor((A + N) / 2) + 1 };
  const order = r => r.k === 'rdp' ? 0 : r.kind === 'party' && !r.co ? 1 : r.kind === 'ind' ? 2 : r.kind === 'party' ? 3 : 4;
  const ents = [...T.rows].sort((a, b) => order(a) - order(b)).map(r => {
    const a = ay(r), b = no(r), ab = r.a;
    const txt = r.kind === 'party' ? (a ? 'Aye' : b ? 'No' : 'Abstain') : `${a} Aye, ${b} No${ab ? `, ${ab} abstain` : ''}`;
    return { p: r.p, name: r.kind === 'fac' ? `JPP, ${r.name}` : r.name, a, b, c: ab, txt };
  });
  return { t, ents };
};
export const verdictText = c => {
  const T = c.tally, A = c.self ? T.g : T.o, N = c.self ? T.o : T.g;
  if (c.self) return A > N ? `Ayes ${A}, Noes ${N}. The Ayes have it, the Ayes have it. The House expresses its confidence in the Council of Ministers.` : A === N ? `Ayes and Noes are equal at ${A}. The Chair votes with the Noes, to leave things as they stand. The motion of confidence is lost.` : `Ayes ${A}, Noes ${N}. The Noes have it. The motion of confidence is lost.`;
  return A > N ? `Ayes ${A}, Noes ${N}. The Ayes have it, the Ayes have it. The motion is adopted. This House has no confidence in the Council of Ministers.` : A === N ? `Ayes and Noes are equal at ${A}. The Chair votes with the Noes, as the Chair must, to leave things as they stand. The motion is negatived.` : `Ayes ${A}, Noes ${N}. The Noes have it. The motion is negatived.`;
};

// apply the verdict: authority, costs, memory of who stood where
export const settle = G => {
  const c = G.nc.cur, N = G.nc, T = c.tally, win = won(c), margin = T.g - T.o;
  const res = !win ? 'lost' : margin >= 15 ? 'comfortable' : 'narrow';
  const rebels = {}, defect = [];
  for (const r of T.rows) {
    const ours = r.kind === 'fac' || (r.kind === 'party' && r.co);
    const how = r.o > 0 && r.o >= r.a ? 'against' : r.a > 0 ? 'abstained' : r.g > 0 ? 'stood' : 'against';
    if (ours || r.kind === 'party') (N.rem[r.k] ||= []).push({ t: G.turn, how: ours ? how : r.g ? 'stood' : r.o ? 'against' : 'abstained', n: r.o + r.a });
    if (r.kind === 'fac' && r.o + r.a > 0) rebels[r.k] = r.o + r.a;
    if (r.kind === 'party' && r.co && r.g === 0) defect.push(r.k);
  }
  c.out = { res, margin, rebels, defect };
  for (const [f, on] of [['nc_letter', c.letter], ['nc_bought', c.acts.includes('cash')], ['nc_paid', (c.paid || []).length], ['nc_threat', c.threat]]) if (on) G.flags[f] = 1;
  const vs = `${T.g} to ${T.o}`;
  if (res === 'comfortable') {
    E.applyFx(G, `pc+${c.self ? 3 : 2} old+3 ref+3 pop+3 tr.dsk+4 tr.ksd+4 @shekhawat-6 stab+2 mid+1`);
    N.cool = G.turn + (c.self ? 5 : 4);
    E.addNews(G, c.self ? `Kashyap wins confidence vote, ${vs}` : `Government routs no-confidence motion, ${vs}`, c.self ? 'The Prime Minister asked the House for its confidence and got it, with room to spare. The opposition cannot move another motion for months.' : `Shekhawat\u2019s motion was defeated by ${margin} votes. Treasury benches thumped their desks for a full minute.`, 8);
  } else if (res === 'narrow') {
    E.applyFx(G, `pc-1 stab-2 ${c.self ? 'pc+1' : ''}`);
    N.cool = G.turn + 2;
    E.addNews(G, `Government survives by ${margin} vote${margin === 1 ? '' : 's'}`, `The ${c.self ? 'confidence motion was carried' : 'no-confidence motion fell'}, ${vs}. Ministers spent the night counting who was in the lobby and who was not.`, 8);
  } else {
    E.addNews(G, 'GOVERNMENT FALLS', `The Lok Sabha ${c.self ? 'refused the Prime Minister its confidence' : 'carried the motion of no confidence'}, ${T.o} to ${T.g}. Kashyap drove to Rashtrapati Sadan before midnight.`, 10);
  }
  for (const p of defect) if (win && G.coalition.includes(p)) {
    G.coalition = G.coalition.filter(x => x !== p);
    if (p in G.trust) G.trust[p] = Math.min(G.trust[p], 15);
    E.addNews(G, `${PARTIES[p].short} out of government after the vote`, `${nm(LEAD[p])}\u2019s party did not vote with the government. Its ministers resigned the next morning.`, 6);
    E.log(G, `${PARTIES[p].name} left the government after failing to back it in the confidence vote.`);
  }
  E.log(G, `${c.self ? 'Confidence motion' : 'No-confidence motion'}: ${res === 'lost' ? 'lost' : 'survived'}, ${vs}.`);
  c.stage = 'result';
};
export const discipline = (G, how) => {
  const c = G.nc.cur, worst = Object.entries(c.out.rebels).sort((a, b) => b[1] - a[1])[0];
  c.disc = how;
  if (how === 'strip' && worst) { E.applyFx(G, `${worst[0]}-8 pc+1 @${LEAD[worst[0]]}-10`); for (const f of ['old', 'ref', 'pop']) if (f !== worst[0]) E.applyFx(G, `${f}+2`); E.log(G, `Stripped ${FACTIONS[worst[0]][0]} rebels of their party posts after the vote.`); }
  else if (worst) E.applyFx(G, `${worst[0]}+3`);
  c.stage = 'night';
};
// after a defeat: resign, or ask the President for a dissolution
export const presDecides = G => { const T = G.nc.cur.tally; return T.o >= MAJ && (G.rel.bose || 0) < 0 ? 'refuse' : 'grant'; };
export const decide = (G, how) => {
  const c = G.nc.cur;
  c.end = how;
  if (how === 'dissolve') { c.pres = presDecides(G); c.stage = 'pres'; if (c.pres === 'refuse') E.applyFx(G, '@bose-10'); }
  else c.stage = 'night';
};
export const nightScene = c => c.out?.res === 'lost' ? (c.end === 'resign' ? 'nc_night_resign' : c.pres === 'refuse' ? 'nc_night_refused' : 'nc_night_fall') : c.out?.res === 'narrow' ? 'nc_night_narrow' : 'nc_night_win';
// close the file: history, then the consequences that take the game elsewhere
export const finish = G => {
  const N = G.nc, c = N.cur;
  if (!c) return;
  const T = c.tally || { g: 0, o: 0, a: 0 };
  const res = c.out?.res === 'lost' ? (c.end === 'resign' ? 'resigned' : c.pres === 'refuse' ? 'replaced' : 'dissolved') : c.out?.res || 'withdrawn';
  N.hist.push({ t: c.t, self: c.self ? 1 : 0, cause: c.cause, g: T.g, o: T.o, a: T.a, res, rebels: c.out?.rebels || {}, defect: c.out?.defect || [], paid: (c.paid || []).map(x => x.short) });
  if (!G.done.includes(c.id)) G.done.push(c.id);
  for (const f of ['nc_letter', 'nc_bought', 'nc_paid', 'nc_threat']) delete G.flags[f];
  N.cur = null;
  if (res === 'resigned' || res === 'replaced') {
    G.over = res === 'resigned' ? 'nc_resign' : 'nc_replaced';
    G.final = { outcome: 'defeat', tot: { ...G.ls }, gov: T.g, nc: 1 };
    G.phase = 'ending';
  } else if (res === 'dissolved') {
    G.flags.fell = 1;
    E.log(G, 'The President dissolved the Lok Sabha on your advice. Snap election.');
    G.phase = 'campaign';
  }
};

/* ---------- registry hooks ---------- */
export const MOD = {
  id: 'noconf', init, startSession,
  mood(G, ui) {
    if (ui.scene?.kind !== 'noconf') return null;
    const c = G.nc?.cur; if (!c) return 'tense';
    if (c.stage === 'night') return 'personal';
    if (c.stage === 'result' || c.stage === 'pres') return c.out?.res === 'lost' ? 'defeat' : 'victory';
    return 'tense';
  },
  epilogue(G, lines) {
    const H = G.nc?.hist || []; if (!H.length) return;
    const opp = H.filter(h => !h.self), held = opp.filter(h => h.res === 'comfortable' || h.res === 'narrow');
    if (opp.length) lines.push(opp.length === 1 ? (held.length ? `The opposition moved one motion of no confidence against you. It fell, ${opp[0].g} to ${opp[0].o}.` : 'The opposition moved one motion of no confidence against you. It was enough.') : `The opposition moved ${opp.length} motions of no confidence against you. ${held.length === opp.length ? 'Every one of them fell.' : `${held.length} fell. The last did not.`}`);
    if (H.some(h => h.self && h.res !== 'resigned' && h.res !== 'dissolved' && h.res !== 'replaced')) lines.push('Once, with nobody forcing you, you asked the House whether it still trusted you. It said yes.');
    if (G.flags.nc_cash_out) lines.push('The suitcases of the confidence vote are still cited in law schools, under "Defection, purchase of".');
  },
  endingEdit(G, res, e) {
    const h = G.nc?.hist?.slice(-1)[0];
    if (G.over === 'nc_resign') { e.title = 'Resignation'; e.sub = `The Lok Sabha withdrew its confidence, ${h?.o} to ${h?.g}. You drove to Rashtrapati Sadan before midnight. President Bose invited Rudra Pratap Shekhawat to form a government.`; }
    if (G.over === 'nc_replaced') { e.title = 'The President Decides'; e.sub = `You asked for an election. President Bose asked Shekhawat instead, and Shekhawat had the numbers. The House you could not hold chose your successor without the country.`; }
  }
};

/* ---------- voices in the lobby ---------- */
// g: greeting [warm, cool, hostile]; rem: if they broke ranks last time; ask: names the price ({d}); none: no price;
// pay: price accepted; ap: [appeal works, fails]; cash: a package for their state; lean: [yields, defies]; walk
export const VNC = {
  dubey: {
    g: ['Arvind-ji. Sit. The family is nervous, and a nervous family counts the spoons.', 'Arvind-ji. Eighty MPs have rung me since the notice. None of them rang to say good luck.', 'So now you come. The Old Guard has been waiting in this room for two years, Prime Minister.'],
    rem: 'You are thinking of last time. So am I. The boys who stayed away are still in the party. So are their grievances.',
    ask: 'The Old Guard will walk through the right lobby. But a family remembers who fed it. {D}.',
    none: 'I will not haggle with my own Prime Minister. Today.',
    pay: 'Good. That is how a family works. I will tell them tonight, after dinner, when they are generous.',
    ap: ['You talk like the man I chose. Fine. I will speak to them. They will grumble in the lobby and vote in the division.', 'Loyalty is a fine word, Arvind-ji. My MPs have mortgages.'],
    cash: 'Money for the constituencies. Crude. Effective. I will see it reaches the right hands.',
    lean: ['So the student threatens the teacher. They will vote. I will not forget the lesson.', 'Threaten me with the ticket lists? I wrote the ticket lists before you could spell Indrapur.'],
    walk: 'Go. But count again before Thursday.'
  },
  leela: {
    g: ['Prime Minister. I have the whip\u2019s spreadsheet. Your numbers are better than the papers say. Not by much.', 'Prime Minister. My MPs want to know what the second half of this government is for. So do I.', 'The Reformists were promised a modern government. We were given a coalition. Speak.'],
    rem: 'Some of my people abstained last time. They did it on principle. I would like you to give them a principle to vote for.',
    ask: 'I want something I can show the young MPs. {D}. Measurable, public, this week.',
    none: 'I do not want a ministry. I want a reason. Give me one.',
    pay: 'Agreed. I am putting it in the spreadsheet with the date. The spreadsheet is less forgiving than I am.',
    ap: ['That is an argument, not a slogan. Fine. The Reformists will vote with you.', 'That is a slogan, Prime Minister. My MPs have heard it.'],
    cash: 'Constituency money. It works, and I will pretend I did not see it.',
    lean: ['So it is like that. Very well. They will vote. I have updated my view of you.', 'Sack us, then. Explain to the bond markets why your economists walked out.'],
    walk: 'I will be at my desk. Ring when you have a plan.'
  },
  pal: {
    g: ['PM sahib. The slums are with you, mostly. Mostly is a dangerous word this week.', 'PM sahib. My boys ask me what they get for standing in the rain for you.', 'Oh, now the PM remembers the poor man\u2019s MP. Funny how a notice does that.'],
    rem: 'Last time some of my boys stayed home. They were not sick. They were listening to their voters.',
    ask: 'The poor do not eat speeches. {D}. Then my boys vote, loudly.',
    none: 'I want nothing. I want the PM to look my boys in the eye. That is cheap. Do it.',
    pay: 'Done. I will announce it from a truck on Sunday. Do not make a liar of me.',
    ap: ['When you say it like that, I can sell it from a stage. Fine.', 'Beautiful words, PM sahib. Say them in a slum and see who claps.'],
    cash: 'Money for the colonies. Now we are talking the same language.',
    lean: ['You would take our tickets? Fine, fine. We vote. The people will hear of this.', 'Throw me out. I will hold a rally outside your gate the same afternoon.'],
    walk: 'Go, go. The people are patient. Up to a point.'
  },
  elango: {
    g: ['Prime Minister. Sit. Dakshina always has time for a friend, especially a friend in trouble.', 'Prime Minister. My secretary said you wanted ten minutes. I have nine, and twenty-four votes.', 'So the north remembers our address when it needs our arithmetic.'],
    rem: 'The DSK stayed out of the lobby last time. You noticed. Good. We wanted you to.',
    ask: 'Twenty-four votes do not walk through a lobby for free. {D}. Then the DSK stands with you.',
    none: 'I want nothing on paper. I want you to remember who stood here on this Thursday.',
    pay: 'Done. Write it down somewhere you will not lose it. I will not lose my copy.',
    ap: ['You argue like a Saagarpur lawyer. Fine. I will tell my MPs it is good for the south.', 'Principles. Very nice. My voters cannot eat principles, Prime Minister.'],
    cash: 'A package for Dakshina. My MPs can explain that at home. That is what they need: something to explain.',
    lean: ['You would really cut Dakshina\u2019s share? All right. This once. Remember that I remember.', 'Threats? From a man counting to two hundred and seventy-two on his fingers? Count again.'],
    walk: 'Go, then. The door opens both ways.'
  },
  mahender: {
    g: ['Kashyap-ji. Come, sit. A wrestler never leaves a friend alone on the mat.', 'Kashyap-ji. The sowing has started and you call me to Indrapur. Speak quickly.', 'My farmers ask me why I still sit with you. Give me an answer I can repeat.'],
    rem: 'Last time my boys did not vote. That was a warning. A wrestler gives one warning.',
    ask: 'A wrestler does not give away a hold for nothing. {D}. Then the KSD votes no on Shekhawat\u2019s paper.',
    none: 'Nothing today. But the mandi will hear how you treated us this week.',
    pay: 'Shake my hand. In Panchnad, a handshake is a contract.',
    ap: ['Hm. Put like that, standing with you is standing with the village. Fine.', 'Big words, Kashyap-ji. Big words do not fill a granary.'],
    cash: 'Procurement centres for Panchnad. Now my farmers will listen.',
    lean: ['You play rough for a lawyer. Fine. We vote with you. The mandi will hear of this.', 'Throw the KSD out, then. See who carries Panchnad for you next year.'],
    walk: 'Walk, then. The fields will be there on Friday. Will you?'
  },
  savitri: {
    g: ['Prime Minister. You came yourself. My people will notice that.', 'Prime Minister. Purvanchal is listening. It usually is not listened to.', 'You need my votes. You did not need my people last month.'],
    rem: 'The BNP voted against you last time. It was not personal. It was Purvanchal.',
    ask: 'I do not sell votes. I trade them for my people. {D}.',
    none: 'I want nothing from you. I want to know why I should not let Shekhawat have his day.',
    pay: 'Then we have an understanding. My people will hold you to it. So will I.',
    ap: ['You believe it. I can tell. The BNP will not hand this House to the RDP.', 'A good speech. The sweepers in my colony have heard better ones.'],
    cash: 'Hostels and roads for Purvanchal. That is a language my people trust.',
    lean: ['So that is how it is. The BNP will stay out of Shekhawat\u2019s lobby. Purvanchal will remember why.', 'I rose from a sweeper\u2019s broom to this chair. You do not frighten me.'],
    walk: 'Go. I have a state to run.'
  },
  ghosh: {
    g: ['Comrade Prime Minister. Tea? It is terrible, but it is honest.', 'Prime Minister. As the poet said, the hour is late and the motion long. Go on.', 'The ruling class sends its emissary. Speak. I am taking notes.'],
    rem: 'We voted with Shekhawat last time. I washed my hands twice afterwards.',
    ask: 'Politics is an exchange of values. Ours are simple. {D}.',
    none: 'The Lok Morcha does not sell. It occasionally abstains.',
    pay: 'Agreed. I will write it in my diary in red ink. That is how I remember.',
    ap: ['You have read your history. The Lok Morcha will not hand the country to the RDP. We abstain, holding our noses.', 'Fine words. The old poets wrote better ones, and they were also lying.'],
    cash: 'Money for the mills of Gauda. Capital paying its debts. I approve, in principle.',
    lean: ['', 'Threaten a communist? We were threatened by better men, in worse prisons.'],
    walk: 'History will judge this meeting. Lightly.'
  },
  dawa: {
    g: ['Prime Minister. In the mountains we say a guest brings weather. You bring good weather today.', 'Prime Minister. Four seats. You came a long way for four seats.', 'The last time Indrapur visited, it brought a curfew. What do you bring?'],
    rem: 'The HPF voted against you last time. The mountains have long memories. So, I suspect, do you.',
    ask: 'Four votes can tip a scale. {D}.',
    none: 'The mountains want nothing from you this week except honesty.',
    pay: 'Agreed. The glaciers keep records for ten thousand years. So do we.',
    ap: ['You speak plainly. In Himavat that is respected. The HPF will vote with you.', 'Snow does not move because you argue with it, Prime Minister.'],
    cash: 'The mountain highway. We have been promised it four times. A fifth time, with money, is different.',
    lean: ['You have the army and we have patience. Today, you win. The mountain waits.', 'Do your worst. We have survived worse winters than you.'],
    walk: 'The road down is easier than the road up.'
  }
};
const fillD = (s, d) => s.replace('{D}', d ? d[0].toUpperCase() + d.slice(1) : '');
export const meetOpening = (G, k) => {
  const who = LEAD[k], V = VNC[who], c = G.nc.cur, d = c.meet?.d;
  const r = (G.rel[who] || 0) + (k in FACTIONS ? (G.fac[k] - 55) * 0.6 : k in G.trust ? (G.trust[k] - 50) * 0.5 : 0);
  const lines = [V.g[r > 25 ? 0 : r < -15 ? 2 : 1]];
  const rm = (G.nc.rem[k] || []).slice(-1)[0];
  if (rm && rm.how !== 'stood' && G.turn - rm.t <= 8) lines.push(V.rem);
  lines.push(d ? fillD(V.ask, d.desc) : V.none);
  return lines;
};
