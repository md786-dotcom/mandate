// The GST Council: a federal bargaining table that meets every third session.
// The Centre holds one third of the vote, the thirteen states two thirds, and a proposal needs three quarters.
// State: G.gstc = { trust: {st: 0..100}, dues (L Cr of unpaid compensation), prom: [{st, due}], hist: [], m: {turn: meeting} }
import { STATES, SORDER, PARTIES, CHARS } from './world.js';
import * as E from './engine.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
export const FAVOURS = 3;
export const NEED = 9; // states needed with the Centre for 75 per cent: 1/3 + 9 x (2/3)/13 = 0.795

// hash-based dice so a reload gives the same result
export const dice = (...a) => { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };

export const FM = {
  mad: 'Rameshwar Tiwari', pur: 'Kamla Devi Paswan', dak: 'P. Senthil Arasu', kon: 'Vinayak Deshmane', gau: 'Arup Sengupta',
  dan: 'Budhram Kunjam', sau: 'Jayesh Bhanushali', mar: 'Kesar Singh Rathore', pan: 'Harjinder Gill', sam: 'Thomas Kuruvilla',
  him: 'Tsering Norbu', sap: 'Lalrin Zama', ind: 'Meera Ahuja'
};
// what kind of economy each state has: prod = makes and ships goods, cons = buys them, farm = farm vote, dep = leans on Centre money
export const TYPE = {
  mad: { cons: 1, farm: 1, dep: 0.6 }, pur: { cons: 1, farm: 1, dep: 1, tex: 1 }, dak: { prod: 1, tex: 1, dep: 0.2 }, kon: { prod: 1, dep: 0.1, start: 1 },
  gau: { prod: 0.5, tex: 1, dep: 0.8 }, dan: { prod: 0.7, dep: 0.7 }, sau: { prod: 1, tex: 1, dep: 0.2 }, mar: { cons: 1, farm: 0.6, dep: 0.6 },
  pan: { cons: 0.5, farm: 1, dep: 0.5 }, sam: { cons: 1, dep: 0.8 }, him: { cons: 1, dep: 1 }, sap: { cons: 1, dep: 1 }, ind: { cons: 0.5, dep: 0.2, start: 0.5 }
};
export const govOf = (G, st) => G.gov?.[st] || STATES[st].gov;

/* ---------- the agenda pool ---------- */
// base(G, st, T) -> support score before politics; full/soft: the Centre's two versions of the proposal
export const ITEMS = {
  cut: {
    t: 'Cut the standard rate by two points', why: 'Cheaper goods before the festive season. Every state loses revenue it has already spent.',
    base: (G, st, T) => -4 - 14 * T.dep + 4 * (T.prod || 0), ok: G => G.econ.tax.gst > 12,
    full: { d: 'Two points off the standard rate', fx: 'eco.gst-2 mid+3 work+3 biz+1 eco.rating-1' },
    soft: { d: 'Cut only household essentials to 5 per cent', fx: 'mid+3 work+2 treas-0.1', sup: 10 }
  },
  raise: {
    t: 'Raise the standard rate by two points', why: 'The treasury needs money. The states share in it, and share the blame.',
    base: (G, st, T) => 6 + 12 * T.dep, unpop: 1, ok: G => G.econ.tax.gst < 24,
    full: { d: 'Two points on the standard rate', fx: 'eco.gst+2 mid-3 work-2 eco.rating+1' },
    soft: { d: 'Only on luxury cars, tobacco and aerated drinks', fx: 'treas+0.15 biz-1 mid-1', sup: 10 }
  },
  cess: {
    t: 'Extend the compensation cess by three years', why: 'The states were promised that GST would never cost them money. That promise runs out this year.',
    base: (G, st, T) => 10 + 20 * T.dep - 4 * (T.prod || 0),
    full: { d: 'Three more years of the cess', fx: 'biz-2 mid-1', after: g => { g.gstc.dues = r2(g.gstc.dues * 0.4); for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + 4, 0, 100); } },
    soft: { d: 'One more year, then review', fx: 'biz-1', sup: -6, after: g => { g.gstc.dues = r2(g.gstc.dues * 0.75); } }
  },
  fuel: {
    t: 'Bring petrol and diesel under GST', why: 'One tax on fuel would cut prices everywhere. It would also take away the states\u2019 last big tax of their own.',
    base: (G, st, T) => -24 - 8 * T.dep + 4 * (T.prod || 0),
    full: { d: 'Petrol, diesel and aviation fuel at 28 per cent', fx: 'inf-0.3 biz+4 mid+4 farm+2 treas-0.2' },
    soft: { d: 'Aviation fuel and natural gas first', fx: 'biz+2 inf-0.1', sup: 16 }
  },
  gaming: {
    t: 'Tax online gaming at 28 per cent of every stake', why: 'The apps are everywhere and the tax take is small. Saagarpur\u2019s start-ups say it will close them.',
    base: (G, st, T) => 8 - 18 * (T.start || 0), ok: G => !G.gstc.did?.gaming,
    full: { d: '28 per cent on the full stake', fx: 'youth-3 biz-2 treas+0.12 mid+1', after: g => { g.gstc.did.gaming = 1; } },
    soft: { d: '28 per cent on the platform fee only', fx: 'youth-1 treas+0.05', sup: 8, after: g => { g.gstc.did.gaming = 1; } }
  },
  farm: {
    t: 'Exempt fertiliser and tractors from GST', why: 'The farm states want it before the sowing season. The others want to know who pays.',
    base: (G, st, T) => -6 + 22 * (T.farm || 0) - 5 * T.dep,
    full: { d: 'Fertiliser, seed and tractors exempt', fx: 'farm+5 treas-0.15 eco.agri+0.2' },
    soft: { d: 'Farm inputs cut to 5 per cent', fx: 'farm+3 treas-0.07', sup: 6 }
  },
  igst: {
    t: 'Settle the IGST dispute in favour of consuming states', why: 'Tax on goods that cross state lines sits in a pool. Who it belongs to has been argued for six years.',
    base: (G, st, T) => 20 * (T.cons || 0) - 24 * (T.prod || 0),
    full: { d: 'Consuming states take the disputed pool', fx: 'stab+1', after: g => { for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + (TYPE[s].prod ? -6 : 4), 0, 100); } },
    soft: { d: 'Split the pool fifty-fifty', fx: 'stab+1', sup: 12 }
  },
  invert: {
    t: 'Fix the inverted duty on textiles and footwear', why: 'Raw material is taxed higher than the finished shirt. Mills claim refunds that take a year to arrive.',
    base: (G, st, T) => 2 + 16 * (T.tex || 0),
    full: { d: 'One rate across the textile chain', fx: 'eco.mfg+0.2 work+2 biz+2 treas-0.05' },
    soft: { d: 'Faster refunds, rates unchanged', fx: 'work+1 biz+1', sup: 6 }
  },
  comply: {
    t: 'E-invoicing for every firm and a crackdown on fake invoices', why: 'Fake invoices cost the states more than the gaming tax will ever bring in. Traders call it harassment.',
    base: (G, st, T) => 12 - 6 * (T.prod || 0),
    full: { d: 'Every firm, every invoice, from April', fx: 'biz-3 treas+0.15 mid+1 free-1' },
    soft: { d: 'Large firms only, small traders later', fx: 'biz-1 treas+0.07', sup: 6 }
  },
  dues: {
    t: 'Clear the compensation arrears owed to the states', why: 'The Centre owes the states money it promised them. They have started to say so in public.',
    base: () => 30, ok: G => G.gstc.dues >= 0.25,
    full: { d: 'Pay everything owed, now', fx: '', after: g => { E.applyFx(g, `treas-${r2(g.gstc.dues)}`); g.gstc.dues = 0; for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + 8, 0, 100); } },
    soft: { d: 'Half now, half after the budget', fx: '', sup: -10, after: g => { const p = r2(g.gstc.dues / 2); E.applyFx(g, `treas-${p}`); g.gstc.dues = r2(g.gstc.dues - p); for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + 3, 0, 100); } }
  }
};

export const APPROACH = {
  consensus: { t: 'Seek consensus. Nothing passes over a state\u2019s objection.', note: 'Every state leans your way, but one firm no defers an item.', sup: 6 },
  vote: { t: 'Take it to a vote. Three quarters is three quarters.', note: 'The rules as written. Losers will remember.', sup: 0 },
  press: { t: 'Remind the poorer states where their grants come from.', note: 'States that rely on the Centre fall in line. The rest dig in, and the press notices.', sup: 0 }
};

// complications: one per meeting, chosen from those that apply
export const TWISTS = {
  bloc: { t: 'Gaudadesh, Samudratir and Purvanchal will vote as one bloc', ok: G => ['gau', 'sam', 'pur'].filter(s => !isFriend(G, s)).length >= 2, apply: (G, m) => { m.bloc = ['gau', 'sam', 'pur'].filter(s => !isFriend(G, s)); } },
  arrears: { t: 'Dakshina threatens to walk out over unpaid compensation', ok: G => G.gstc.dues >= 0.3, apply: (G, m) => { m.mod.dak = (m.mod.dak || 0) - 14; } },
  traders: { t: 'The Konkan Chamber of Commerce is lobbying every delegation', ok: () => true, apply: (G, m) => { m.trade = 1; } },
  polls: { t: 'A state election is weeks away, and nobody wants a rate rise on the record', ok: () => true, apply: (G, m) => { m.polls = 1; } },
  leak: { t: 'The agenda papers leaked to the Herald last night', ok: () => true, apply: (G, m) => { m.leak = 1; } }
};

export const isFriend = (G, st) => { const p = govOf(G, st); return p === 'jpp' || (G.coalition || []).includes(p); };

export function init(G) {
  if (!G.gstc) G.gstc = { trust: {}, dues: 0, prom: [], hist: [], m: {}, did: {} };
  for (const s of SORDER) if (G.gstc.trust[s] == null) G.gstc.trust[s] = isFriend(G, s) ? 60 : 45;
  if (!G.gstc.did) G.gstc.did = {};
  for (const k of Object.keys(G.gstc.m)) if (+k < G.turn) delete G.gstc.m[k];
  if (meets(G) && !G.gstc.m[G.turn]) G.gstc.m[G.turn] = newMeeting(G);
}
export const startSession = G => init(G);
export const meets = G => G.turn >= 2 && G.turn <= 75 && G.turn % 3 === 2 && !!G.econ && G.phase !== 'campaign';

export function newMeeting(G) {
  const used = new Set(G.gstc.hist.slice(-2).flatMap(h => h.items.map(i => i.id)));
  const pool = Object.keys(ITEMS).filter(k => k !== 'dues' && !used.has(k) && (ITEMS[k].ok ? ITEMS[k].ok(G) : true));
  pool.sort((a, b) => dice(G.turn, a, 'pick') - dice(G.turn, b, 'pick'));
  const items = pool.slice(0, ITEMS.dues.ok(G) ? 2 : 3);
  if (ITEMS.dues.ok(G)) items.unshift('dues');
  const tw = Object.keys(TWISTS).filter(k => TWISTS[k].ok(G));
  tw.sort((a, b) => dice(G.turn, a, 'tw') - dice(G.turn, b, 'tw'));
  const m = { step: 'open', items: items.map(id => ({ id, v: 'full', wd: 0 })), fav: FAVOURS, done: {}, mod: {}, twist: tw[0], appr: null, res: null };
  TWISTS[m.twist].apply(G, m);
  return m;
}
export const mtg = (G, turn = G.turn) => { init(G); if (!G.gstc.m[turn]) G.gstc.m[turn] = newMeeting(G); return G.gstc.m[turn]; };

/* ---------- where each state stands ---------- */
export function score(G, m, st, it) {
  const I = ITEMS[it.id], T = TYPE[st], p = govOf(G, st);
  let s = I.base(G, st, T);
  if (it.v === 'soft') s += I[it.v].sup || 0;
  if (p === 'jpp') s += 18;
  else if ((G.coalition || []).includes(p)) s += 6 + ((G.trust?.[p] ?? 50) - 50) * 0.3;
  else s -= 10 + (I.unpop ? 8 : 0);
  s += (G.gstc.trust[st] - 50) * 0.5;
  if (p !== 'jpp') s -= Math.min(20, G.gstc.dues * 14);
  if (m.appr) s += APPROACH[m.appr].sup;
  if (m.appr === 'press') s += T.dep >= 0.7 ? 14 : -5;
  if (m.trade && (it.id === 'comply' || it.id === 'raise')) s -= (T.prod ? 10 : 4);
  if (m.polls && (it.id === 'raise' || it.id === 'fuel')) s -= 8;
  if (m.leak && it.id !== 'dues' && it.id !== 'cess') s -= 3;
  s += m.mod[st] || 0;
  s += (m.done[st] || []).reduce((a, k) => a + LOBBY[k].sup(G, st), 0);
  return Math.round(s);
}
export const stance = v => v >= 8 ? 'yes' : v <= -8 ? 'no' : 'maybe';
export function standings(G, m, it) {
  const out = {};
  for (const st of SORDER) out[st] = score(G, m, st, it);
  if (m.bloc?.length >= 2) { const lo = Math.min(...m.bloc.map(s => out[s])); for (const s of m.bloc) out[s] = Math.round((out[s] + lo * 2) / 3); }
  return out;
}
export const count = (sc) => { const c = { yes: 0, no: 0, maybe: 0 }; for (const v of Object.values(sc)) c[stance(v)]++; return c; };

/* ---------- favours in the corridor ---------- */
export const LOBBY = {
  whip: { t: 'Issue a party direction', d: 'A JPP government votes with the JPP Centre.', ok: (G, st) => govOf(G, st) === 'jpp', cost: '', sup: () => 24 },
  call: { t: 'Call the Chief Minister', d: 'You ask personally. It costs you political capital.', ok: (G, st) => govOf(G, st) !== 'jpp', cost: 'pc-1', sup: (G, st) => isFriend(G, st) ? 18 : 12 },
  topup: { t: 'Top up their compensation', d: 'A cheque from the Union treasury.', ok: () => true, cost: 'treas-0.06', sup: (G, st) => 10 + 14 * TYPE[st].dep, after: (g, st) => { g.gstc.trust[st] = clamp(g.gstc.trust[st] + 4, 0, 100); } },
  project: { t: 'Promise a central project', d: 'Nothing now. The bill arrives in two sessions, and a broken promise costs more.', ok: () => true, cost: '', sup: () => 16, after: (g, st) => { g.gstc.prom.push({ st, due: g.turn + 2 }); } }
};
export function lobby(g, m, st, k) {
  const L = LOBBY[k];
  if (m.fav <= 0 || (m.done[st] || []).includes(k)) return;
  if (L.cost) E.applyFx(g, L.cost);
  L.after?.(g, st);
  m.done[st] = [...(m.done[st] || []), k]; m.fav--;
  E.log(g, `GST Council: ${L.t.toLowerCase()}, ${STATES[st].name}.`);
}

/* ---------- the vote ---------- */
export function vote(g, m) {
  const res = [];
  for (const it of m.items) {
    if (it.wd) { res.push({ id: it.id, r: 'wd' }); continue; }
    const sc = standings(g, m, it), ballots = {};
    for (const st of SORDER) { const v = sc[st]; const s = stance(v); ballots[st] = s === 'maybe' ? (dice(g.turn, it.id, st, 'v') < 0.5 + v / 18 ? 'yes' : 'no') : s; }
    const yes = SORDER.filter(s => ballots[s] === 'yes'), no = SORDER.filter(s => ballots[s] === 'no');
    const share = 1 / 3 + yes.length * (2 / 3) / SORDER.length;
    let r = share >= 0.75 ? (no.length ? 'pass' : 'cons') : 'fail';
    if (m.appr === 'consensus' && no.length) r = 'def';
    res.push({ id: it.id, v: it.v, r, yes: yes.length, no: no.map(s => s), share: Math.round(share * 100) });
    const I = ITEMS[it.id], V = I[it.v];
    if (r === 'pass' || r === 'cons') {
      if (V.fx) E.applyFx(g, V.fx);
      V.after?.(g);
      if (r === 'cons') for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + 2, 0, 100);
      else for (const s of no) { g.gstc.trust[s] = clamp(g.gstc.trust[s] - 5, 0, 100); const p = govOf(g, s); if ((g.coalition || []).includes(p) && p !== 'jpp') E.applyFx(g, `tr.${p}-3`); }
    } else if (r === 'fail') E.applyFx(g, 'pc-1 stab-1');
  }
  if (m.appr === 'consensus') for (const s of SORDER) g.gstc.trust[s] = clamp(g.gstc.trust[s] + 3, 0, 100);
  if (m.appr === 'press') { for (const s of SORDER) if (govOf(g, s) !== 'jpp') g.gstc.trust[s] = clamp(g.gstc.trust[s] - 6, 0, 100); E.applyFx(g, 'free-1 tr.dsk-2'); }
  m.res = res; m.step = 'result';
  g.gstc.hist.push({ t: g.turn, items: res.map(x => ({ id: x.id, r: x.r })) });
  const won = res.filter(x => x.r === 'pass' || x.r === 'cons'), lost = res.filter(x => x.r === 'fail');
  const h = lost.length && !won.length ? 'States defeat the Centre at the GST Council'
    : won.length && !lost.length ? `GST Council backs the Centre on ${won.length === 1 ? ITEMS[won[0].id].t.toLowerCase() : won.length + ' proposals'}`
      : 'A split verdict at the GST Council';
  E.addNews(g, h, res.map(x => `${ITEMS[x.id].t}: ${RESW[x.r]}.`).join(' '), 3);
  E.log(g, 'GST Council: ' + res.map(x => `${ITEMS[x.id].t} (${RESW[x.r]})`).join('; ') + '.');
}
export const RESW = { pass: 'passed over objections', cons: 'adopted by consensus', fail: 'defeated', def: 'deferred for want of consensus', wd: 'withdrawn by the Centre' };

// the Finance Minister chairs it for you: no lobbying, the rules as written
export function fast(g, m) { m.appr = 'vote'; m.fast = 1; vote(g, m); }

export function endSession(G) {
  init(G);
  const g = G.gstc;
  // promises come due
  for (const p of g.prom.filter(p => p.due <= G.turn && !p.paid)) {
    p.paid = 1;
    if (G.m.treas >= 0.5) { E.applyFx(G, 'treas-0.08'); g.trust[p.st] = clamp(g.trust[p.st] + 3, 0, 100); }
    else { g.trust[p.st] = clamp(g.trust[p.st] - 15, 0, 100); E.addNews(G, `${STATES[p.st].name} says the Centre broke its word`, 'A project promised at the GST Council has not been funded. Its finance minister read out the minutes to reporters.', 2); }
  }
  g.prom = g.prom.filter(p => !p.paid);
  // compensation arrears build up when money is short and the cess has not been extended recently
  const cessRecent = g.hist.slice(-2).some(h => h.items.some(i => i.id === 'cess' && (i.r === 'pass' || i.r === 'cons')));
  if (!cessRecent && G.turn > 3) g.dues = r2(g.dues + (G.m.treas < 2 ? 0.1 : 0.05));
  if (g.dues >= 0.6 && G.turn % 3 === 0) E.addNews(G, 'States threaten to go to court over GST compensation', `The Centre owes the states \u20b9${g.dues.toFixed(2)} lakh crore in arrears, by their count.`, 2);
  for (const s of SORDER) { const t = g.trust[s]; g.trust[s] = Math.round(t + (50 - t) * 0.04 - (govOf(G, s) !== 'jpp' && g.dues > 0.4 ? 1 : 0)); }
}

export const agenda = G => {
  if (!meets(G)) return [];
  return [{ id: 'gstc' + G.turn, kind: 'gstc', title: 'The GST Council', place: 'Vigyan Sabha, Indrapur', turn: G.turn, nodes: { start: { lines: [{ sp: 'fin' }], choices: [] } } }];
};
export const fx = (G, k, v) => {
  if (k === 'gstc.trust') { init(G); for (const s of SORDER) G.gstc.trust[s] = clamp(G.gstc.trust[s] + v, 0, 100); return true; }
  if (k === 'gstc.dues') { init(G); G.gstc.dues = Math.max(0, r2(G.gstc.dues + v)); return true; }
  return false;
};
export const label = k => k === 'gstc.trust' ? 'States\u2019 trust' : k === 'gstc.dues' ? 'Compensation owed' : null;
