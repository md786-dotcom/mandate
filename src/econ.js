// Economy model for Mandate. State lives in G.econ; the base engine's G.m.gdp/inf/unemp/treas are driven from here.
// All money is in lakh crore rupees (L Cr). GDP is annual and nominal; budget flows are per session (a third of a year).
import * as E from './engine.js';
import { MODS } from './registry.js';
import { turnInfo, CHARS, CODEX, BLOCS } from './world.js';
import { runTotal } from './military.js';

export const GDP0 = 96;
export const RATINGS = ['BB', 'BB+', 'BBB-', 'BBB', 'A', 'AA', 'AAA'];
const SPREAD = [2.2, 1.3, 0.45, 0.15, -0.15, -0.35, -0.55];
const RTH = [-1e9, 32, 47, 68, 78, 88, 96]; // minimum agency score to hold each rating
export const AGENCY = 'Meridian Ratings';

export const SPEND = {
  def: { n: 'Defence', base: 0.50, step: 0.10, eff: 'Stability, the Old Guard and the generals' },
  wel: { n: 'Welfare and pensions', base: 0.45, step: 0.12, eff: 'Workers and farmers; poverty falls' },
  inf: { n: 'Infrastructure', base: 0.55, step: 0.12, eff: 'Growth, factories and jobs' },
  agr: { n: 'Agriculture', base: 0.30, step: 0.10, eff: 'Farm output, farmers, the KSD' },
  hed: { n: 'Health and Education', base: 0.40, step: 0.10, eff: 'Middle class, youth, services' },
  pol: { n: 'Police and Security', base: 0.20, step: 0.08, eff: 'Stability, at some cost to freedom' },
  sub: { n: 'Food and fertiliser subsidy', base: 0.30, step: 0.10, eff: 'The poor and farmers; holds prices down' },
  ind: { n: 'Industrial incentives', base: 0.15, step: 0.05, eff: 'Manufacturing, business, foreign capital' }
};
export const ADMIN = 0.40; // salaries, pensions of the state, transfers to the states
export const LAWCOST = 0.45; // bill costs (base units) are scaled down to fit a GDP-sized budget
export const TAX = {
  inc: { n: 'Income tax, top rate', u: '%', def: 30, lo: 22, hi: 38, step: 2, share: 2.6, el: 0.012, eff: 'The middle class and the young pay' },
  corp: { n: 'Corporate tax', u: '%', def: 25, lo: 17, hi: 33, step: 2, share: 2.4, el: 0.015, eff: 'Business, factories, foreign capital' },
  gst: { n: 'GST, standard rate', u: '%', def: 18, lo: 12, hi: 24, step: 2, share: 3.2, el: 0.01, eff: 'Prices in every shop; the poor feel it' },
  fuel: { n: 'Fuel excise', u: ' ₹/litre', def: 25, lo: 13, hi: 37, step: 4, share: 1.0, el: 0.008, eff: 'Prices, farmers, commuters' }
};
export const BORROW = { lo: 0, hi: 9, step: 0.5, def: 4.5 };

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const clamp = E.clamp;
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
export const rnd = (G, k) => { const x = Math.sin((G.seed % 99991) * 12.9898 + G.turn * 78.233 + k * 37.719) * 43758.5453; return x - Math.floor(x); };
export const lawOn = (G, id) => (G.laws.includes(id) || G.amends.includes(id)) ? (G.flags['half_' + id] ? 0.5 : 1) : 0;
export const governor = G => G.flags.eco_iyer_out ? 'venu' : 'iyer';

/* ---------- world additions: an acting governor and economic terms ---------- */
CHARS.venu = { n: 'Dr. Prakash Venugopal', r: 'Governor, Reserve Bank (acting)', p: 'm 2 recede s 0 rect suit #3a4652 0 m', bio: 'The Deputy Governor who stepped up when Iyer walked out. Agreeable, which is the problem.' };
Object.assign(CODEX, {
  'repo rate': 'The rate at which the Reserve Bank lends to banks. Raise it and loans get dearer, prices cool and growth slows, about two sessions later.',
  'fiscal deficit': 'How much more the government spends, interest included, than it collects. Covered by borrowing or by drawing down the treasury.',
  'credit rating': `${AGENCY} grades Avanti's debt from AAA down to BB. Below BBB- is junk: borrowing gets far dearer and foreign money leaves.`,
  'debt-to-GDP': 'Public debt as a share of the whole economy. Above about 70% the agencies, and the markets, get nervous.',
  'GST': 'Goods and Services Tax, charged on nearly everything sold. The biggest single source of revenue, and the most felt.',
  'bad loans': 'Loans the banks will never get back. Too many and banks stop lending, or fail.',
  'foreign reserves': 'Dollars held by the Reserve Bank. They defend the rupee. When they run low, the rupee runs.',
  'disinvestment': 'Selling the state\u2019s shares in public companies. Cash today, a smaller state tomorrow.'
});

/* ---------- state ---------- */
const DEF = () => ({
  gdp: GDP0, sec: { agri: 16.3, mfg: 24.0, svc: 55.7 }, sg: { agri: 3.4, mfg: 6.3, svc: 6.9 },
  debt: 54.7, rate: 7.3, yld: 7.85, repo: 6.5, rating: 2, score: 61, outlook: 'stable',
  fdi: 48, rupee: 92.0, depr: 0.3, res: 650, oil: 82, jobs: 40, pov: 18.5, bank: 62, cred: 70,
  tax: { inc: 30, corp: 25, gst: 18, fuel: 25 }, borrow: BORROW.def,
  mod: { mfg: 0, agri: 0, svc: 0, fdi: 0, inf: 0, jobs: 0, score: 0, rupee: 0 }, pot: 0, stim: 0, bias: 0,
  ask: null, items: [], sx: 61240, rain: 0, rainFail: 0, oilT: null, plan: {}, used: {}, ms: {}, hist: [], last: null, news: []
});
const clone = o => JSON.parse(JSON.stringify(o));
export function init(G) {
  if (G.budget.sub === undefined) G.budget.sub = 0;
  if (G.budget.ind === undefined) G.budget.ind = 0;
  const d = DEF();
  if (!G.econ) G.econ = d;
  const e = G.econ;
  for (const k of Object.keys(d)) if (e[k] === undefined) e[k] = clone(d[k]);
  for (const k of Object.keys(d.mod)) if (e.mod[k] === undefined) e.mod[k] = 0;
  if (!e.oilT) e.oilT = [4 + (G.seed % 4), 17 + (G.seed % 5)];
  if (!e.hist.length) { e.last = summary(fiscal(G)); e.hist.push(snapE(G)); }
  if (!e.plan[G.turn]) planSession(G);
}
const snapE = G => {
  const e = G.econ, f = fiscal(G);
  return { t: G.hist?.length ? G.turn : G.turn - 1, gdp: r1(e.gdp), g: G.m.gdp, inf: G.m.inf, u: G.m.unemp, debt: r1(f.debtPct), repo: e.repo, rupee: r1(e.rupee), res: Math.round(e.res), pov: r1(e.pov), fdi: r1(e.fdi), jobs: Math.round(e.jobs), def: r1(f.defPct), rating: e.rating, treas: G.m.treas };
};
const summary = f => ({ revT: r2(f.revT), spendT: r2(f.spendT), interest: r2(f.interest), deficit: r2(f.deficit), defPct: r1(f.defPct), borrowAmt: r2(f.borrowAmt) });

/* ---------- public finances ---------- */
// o may override {budget, tax, borrow} to preview a budget
export function fiscal(G, o = {}) {
  const e = G.econ, b = o.budget || G.budget, t = o.tax || e.tax, bp = o.borrow ?? e.borrow;
  const Y = e.gdp, sc = Y / GDP0, cyc = 1 + (G.m.gdp - 6) / 40;
  const rev = {};
  for (const [k, d] of Object.entries(TAX)) rev[k] = Y * d.share / 100 * (t[k] / d.def) * (1 - d.el * (t[k] - d.def)) * cyc / 3;
  rev.non = Y * 0.006 / 3;
  const spend = {};
  for (const [k, d] of Object.entries(SPEND)) spend[k] = Math.max(0.02, d.base + d.step * (b[k] || 0)) * sc;
  spend.admin = ADMIN * sc;
  let laws = 0;
  for (const id of [...G.laws, ...G.amends]) { const bl = E.billById(id); if (bl?.cost) laws += bl.cost * (G.flags['half_' + id] ? 0.5 : 1); }
  spend.laws = laws * LAWCOST * sc;
  spend.mil = G.mil ? -runTotal(G) : 0; // defence programmes, pensions and deployments (South Block)
  spend.items = itemsCost(o.items || e.items) * sc / 3; // this year's budget schemes (annual cost at the starting GDP's scale)
  const revT = sum(rev), spendT = sum(spend);
  const debtT = e.debt + Math.max(0, -G.m.treas);
  const interest = debtT * e.rate / 100 / 3;
  const deficit = spendT + interest - revT;
  const borrowAmt = Y * bp / 100 / 3;
  return { rev, spend, revT, spendT, interest, deficit, defPct: deficit * 3 / Y * 100, primary: revT - spendT, borrowAmt, treasD: borrowAmt - deficit, debtT, debtPct: debtT / Y * 100, Y };
}

// the budget's named schemes: [{id, n, cost}] with cost in lakh crore a year at the starting GDP's scale
export const itemsCost = items => (items || []).reduce((a, x) => a + (x.cost || 0), 0);

// how the budget levers push growth and prices (points of annual growth / inflation), shared by the model and the budget preview
export function levers(G, o = {}) {
  const e = G.econ, b = o.budget || G.budget, t = o.tax || e.tax;
  const f = fiscal(G, o);
  const imp = clamp(f.defPct - 4.4, -3, 4);
  const sh = shares(G);
  const sec = {
    agri: (b.agr || 0) * 0.35 + (b.sub || 0) * 0.15,
    mfg: (b.inf || 0) * 0.25 + (b.ind || 0) * 0.4 - (t.corp - 25) * 0.07,
    svc: (b.hed || 0) * 0.15 + (b.inf || 0) * 0.1 - (t.gst - 18) * 0.06 - (t.inc - 30) * 0.03
  };
  const crowd = Math.max(0, f.defPct - 5.5) * 0.2;
  const g = sh.agri * sec.agri + sh.mfg * sec.mfg + sh.svc * sec.svc + clamp(imp * 0.12, -0.4, 0.3) - crowd;
  const i = (t.gst - 18) * 0.07 + (t.fuel - 25) * 0.035 + (imp > 0 ? imp * 0.3 : imp * 0.15) - (b.sub || 0) * 0.12;
  return { g, i, sec, imp, f };
}
export const shares = G => { const s = G.econ.sec, T = s.agri + s.mfg + s.svc; return { agri: s.agri / T, mfg: s.mfg / T, svc: s.svc / T }; };

export function agencyScore(G, debtPct, defPct) {
  const e = G.econ, m = G.m;
  return 60 - (debtPct - 57) * 1.4 - (defPct - 4.4) * 6.5 + (m.gdp - 6) * 2.5 - Math.max(0, m.inf - 6) * 3 + (e.res - 650) * 0.03 + (m.stab - 55) * 0.2 - (e.bank < 40 ? 6 : 0) - Math.max(0, -m.treas) / e.gdp * 100 * 1.2 + e.mod.score;
}
export const ratingFor = s => { let i = 0; for (let k = 0; k < RTH.length; k++) if (s >= RTH[k]) i = k; return i; };

/* ---------- helpers ---------- */
const lawPer = G => {
  const o = { gdp: 0, inf: 0, unemp: 0 };
  for (const id of [...G.laws, ...G.amends]) {
    const bl = E.billById(id); if (!bl?.per) continue;
    const mult = G.flags['half_' + id] ? 0.5 : 1;
    for (const x of E.parseFx(bl.per)) if (x.k in o) o[x.k] += x.v * mult;
  }
  return o;
};
export const storyHas = (G, re) => (G.ag || []).some(id => { const s = E.STORY[id]; return s && (re.test(id) || re.test(s.title || '')); });
const tok = (k, v) => Math.abs(v) < 0.005 ? '' : `${k}${v >= 0 ? '+' : ''}${r2(v)}`;
const fxs = (o) => Object.entries(o).map(([k, v]) => tok(k, v)).join(' ');
const moodOf = (g, i, u) => (g - 5.5) * 0.8 - (i - 5.2) * 0.9 - (u - 8) * 0.6;
const MOODW = { farm: .6, work: .9, mid: 1, biz: 1, min: .6, youth: .9 };
const news = (G, h, l, pri) => E.addNews(G, h, l, pri);
export const fmtL = v => '\u20b9' + (Math.round(v * 10) / 10).toFixed(1) + ' lakh crore';
export const fmtCr = v => '\u20b9' + Math.round(v * 1e5).toLocaleString('en-IN') + ' crore';

/* ---------- effects owned by this module: eco.* and bud.* ---------- */
const BUDKEYS = ['def', 'wel', 'inf', 'agr', 'hed', 'pol', 'sub', 'ind'];
export function fx(G, k, v) {
  if (k.startsWith('bud.')) {
    const kk = k.slice(4); if (!BUDKEYS.includes(kk)) return false;
    G.budget[kk] = clamp((G.budget[kk] || 0) + v, -2, 2); return true;
  }
  if (!k.startsWith('eco.')) return false;
  const e = G.econ, kk = k.slice(4);
  if (!e) return true;
  if (TAX[kk]) { e.tax[kk] = clamp(e.tax[kk] + v, TAX[kk].lo, TAX[kk].hi); syncBudget(G); return true; }
  switch (kk) {
    case 'repo': e.repo = clamp(r2(e.repo + v), 3, 10); break;
    case 'debt': e.debt = r2(e.debt + v * e.gdp / GDP0); break;
    case 'oil': e.oil = clamp(e.oil + v, 40, 160); break;
    case 'pov': e.pov = clamp(e.pov + v, 2, 45); break;
    case 'res': e.res = Math.max(150, e.res + v); break;
    case 'rupee': e.rupee = r2(e.rupee * (1 - v / 100)); break;
    case 'pot': e.pot = r2(e.pot + v); break;
    case 'stim': e.stim = clamp(e.stim + v, 0, 6); break;
    case 'bank': e.bank = clamp(e.bank + v, 0, 100); break;
    case 'cred': e.cred = clamp(e.cred + v, 0, 100); break;
    case 'rating': e.mod.score += v; break;
    case 'borrow': e.borrow = clamp(e.borrow + v, BORROW.lo, BORROW.hi); break;
    default: if (kk in e.mod) e.mod[kk] += v; else return true;
  }
  return true;
}
export function syncBudget(G) {
  const t = G.econ.tax;
  G.budget.inc = r2((t.inc - 30) / 4);
  G.budget.corp = r2((t.corp - 25) / 4);
}
const LBL = { fdi: 'Foreign investment', repo: 'Interest rates', debt: 'Public debt', oil: 'Oil price', pov: 'Poverty', res: 'Reserves', rupee: 'Rupee', pot: 'Long-run growth', stim: 'Stimulus', bank: 'Bank health', cred: 'RBI credibility', rating: 'Credit outlook', mfg: 'Manufacturing', agri: 'Farm output', svc: 'Services', inf: 'Prices', jobs: 'Jobs', score: 'Credit outlook', borrow: 'Borrowing', inc: 'Income tax', corp: 'Corporate tax', gst: 'GST', fuel: 'Fuel excise' };
export function label(k) {
  if (k.startsWith('eco.')) return LBL[k.slice(4)] || null;
  if (k.startsWith('bud.')) return SPEND[k.slice(4)]?.n || null;
  return null;
}
export const BADKEYS = { inf: 1, unemp: 1, him: 1, 'eco.debt': 1, 'eco.oil': 1, 'eco.pov': 1, 'eco.inf': 1, 'eco.repo': 1, 'eco.borrow': 1 };
export const HIDEKEYS = k => /^eco\.(inc|corp|gst|fuel)$/.test(k) || k.startsWith('bud.') || k === 'pc';

/* ---------- the session step ---------- */
export function endSession(G, ctx) {
  const e = G.econ, m = G.m, b = G.budget, t = e.tax, B = ctx.before || {};
  const ti = turnInfo(G.turn);
  const lp = lawPer(G);
  // 1. recover what the base engine did, and take over
  const gAt = clamp(r1((B.gdp ?? m.gdp) + lp.gdp + (b.inf || 0) * 0.08 - (b.corp || 0) * 0.04), -4, 11);
  const fb = E.fiscal({ ...G, m: { ...m, gdp: gAt } });
  const treas0 = B.treas ?? r2(m.treas - fb.bal);
  const u0 = B.unemp !== undefined ? B.unemp + lp.unemp - (b.inf || 0) * 0.05 : m.unemp - (6.0 - m.gdp) * 0.12;
  const base = { g: m.gdp, i: m.inf, u: m.unemp };
  const g0 = B.gdp ?? m.gdp, i0 = B.inf ?? m.inf;
  const prev = e.hist[e.hist.length - 1] || snapE(G);
  m.treas = treas0; m.gdp = g0;
  // 2. budget flows
  const L = levers(G), f = L.f;
  m.treas = r1(treas0 + f.treasD);
  m.treas = r1(m.treas + MODS.reduce((x, md) => x + (md.tradeTreas?.(G) || 0), 0)); // trade and aid (World module)
  e.debt = r2(e.debt + f.borrowAmt);
  // 3. growth by sector
  const repoLag = (e.hist[e.hist.length - 2] || prev).repo ?? e.repo;
  const rl = repoLag - 6.0;
  const debtPct0 = f.debtPct;
  const sg = {
    agri: 3.4 + e.rain + L.sec.agri + lawOn(G, 'farm') * 0.5 + lawOn(G, 'msp') * 0.2 + e.mod.agri,
    mfg: 6.6 + L.sec.mfg - rl * 0.55 + (e.fdi - 48) * 0.035 + lawOn(G, 'labour') * 0.6 + lawOn(G, 'port') * 0.2 + lawOn(G, 'sez') * 0.3 - (e.oil - 80) * 0.02 + e.mod.mfg + e.stim * 0.15,
    svc: 7.1 + L.sec.svc - rl * 0.35 + (e.fdi - 48) * 0.02 + e.mod.svc + e.stim * 0.1
  };
  const sh = shares(G);
  const core = sh.agri * sg.agri + sh.mfg * sg.mfg + sh.svc * sg.svc;
  const common = L.g - (sh.agri * L.sec.agri + sh.mfg * L.sec.mfg + sh.svc * L.sec.svc) - Math.max(0, e.yld - 8.2) * 0.3 + (m.stab < 40 ? -0.8 : 0) - Math.max(0, debtPct0 - 70) * 0.04 - Math.max(0, i0 - 7.5) * 0.2 - (e.rating <= 1 ? 0.4 : 0) + e.pot + (G.flags.emergency ? -0.3 : 0) - Math.max(0, m.him - 75) * 0.02 - (e.bank < 40 ? 0.5 : 0);
  const gStar = core + common;
  m.gdp = r1(clamp(0.55 * g0 + 0.45 * gStar + lp.gdp, -4, 11));
  m.gdp = r1(clamp(m.gdp + 0.45 * MODS.reduce((x, md) => x + (md.tradeGdp?.(G) || 0), 0), -4, 11)); // trade (World module)
  const diff = m.gdp - core;
  for (const s of ['agri', 'mfg', 'svc']) e.sg[s] = r1(sg[s] + diff);
  // 4. prices
  const piStar = 4.4 + L.i + (e.oil - 80) * 0.025 - rl * 0.5 + (m.gdp - 6.5) * 0.25 + e.depr * 0.12 + (70 - e.cred) * 0.03 + (e.rain < -2 ? 1.2 : 0) + lawOn(G, 'msp') * 0.2 + Math.max(0, -m.treas) / e.gdp * 100 * 0.12 + e.mod.inf;
  m.inf = r1(clamp(0.6 * i0 + 0.4 * piStar + lp.inf, 0.5, 15));
  // 5. jobs and unemployment
  e.jobs = r1(40 + (m.gdp - 6.3) * 5 + (e.sg.mfg - 6.6) * 0.8 + (b.inf || 0) * 0.5 + e.mod.jobs);
  m.unemp = r1(clamp(u0 + (40 - e.jobs) * 0.02 + (6.2 - u0) * 0.08, 3, 18));
  // 6. GDP size, nominal
  for (const s of ['agri', 'mfg', 'svc']) e.sec[s] = r2(e.sec[s] * (1 + (e.sg[s] + m.inf) / 300));
  e.gdp = r2(e.sec.agri + e.sec.mfg + e.sec.svc);
  // 7. the Reserve Bank
  rbi(G, ti);
  // 8. money, markets, households
  e.oil = r1(clamp(e.oil + (80 - e.oil) * 0.2 + (rnd(G, 3) - 0.5) * 8, 40, 160));
  const fdiT = 46 + (e.rating - 2) * 4 - (t.corp - 25) * 0.8 + (m.stab - 55) * 0.25 - Math.max(0, m.him - 65) * 0.2 + (m.gdp - 6) * 2 + (G.foreign.cc || 0) * 0.06 + (G.foreign.hl || 0) * 0.03 + e.mod.fdi + (b.ind || 0) * 1.5 + (G.flags.emergency ? -8 : 0);
  e.fdi = r1(Math.max(5, 0.7 * e.fdi + 0.3 * fdiT));
  e.depr = r2((m.inf - 3.5) * 0.22 - (e.fdi - 48) * 0.03 + (e.oil - 80) * 0.02 - (e.repo - 6) * 0.15 + (e.rating <= 1 ? 1.2 : 0) + (e.res < 560 ? 0.8 : 0) + (rnd(G, 5) - 0.5) * 0.6 - e.mod.rupee);
  e.depr = clamp(e.depr, -3, 4);
  e.rupee = r2(e.rupee * (1 + e.depr / 100));
  e.res = Math.round(Math.max(150, e.res + (e.fdi - 40) * 0.35 - (e.oil - 80) * 0.45 - (m.gdp - 6.5) * 1.5 + (rnd(G, 7) - 0.5) * 6));
  e.pov = r1(clamp(e.pov - (m.gdp - 3.5) * 0.09 - (b.wel || 0) * 0.08 - (b.sub || 0) * 0.05 - lawOn(G, 'reg') * 0.1 - lawOn(G, 'health') * 0.08 - lawOn(G, 'msp') * 0.05 + Math.max(0, m.inf - 5.5) * 0.2 + Math.max(0, m.unemp - 8) * 0.06 + (e.rain < -2 ? 0.4 : 0), 2, 45));
  const fNow = fiscal(G);
  e.bank = r1(clamp(e.bank + (m.gdp - 5) * 0.8 - Math.max(0, e.repo - 7) * 1.5 - Math.max(0, fNow.debtPct - 75) * 0.2 + (65 - e.bank) * 0.03, 0, 100));
  e.cred = r1(clamp(e.cred + (70 - e.cred) * 0.05, 0, G.flags.eco_iyer_out ? 45 : 100));
  e.yld = r2(e.repo + 0.9 + SPREAD[e.rating] + Math.max(0, fNow.debtPct - 65) * 0.05 + Math.max(0, fNow.defPct - 5) * 0.2);
  e.rate = r2(e.rate + (e.yld - e.rate) * 0.1);
  // 9. the agencies
  ratingReview(G, ti, fNow);
  // 10. who feels it: extra levers, and correct the base engine's mood for our numbers
  const gS = (t.gst - 18) / 2, fS = (t.fuel - 25) / 4, sub = b.sub || 0, ind = b.ind || 0;
  const dm = moodOf(m.gdp, m.inf, m.unemp) - moodOf(base.g, base.i, base.u);
  const bl = { farm: -0.2 * gS - 0.4 * fS + 0.4 * sub, work: -0.3 * gS - 0.2 * fS + 0.3 * sub, mid: -0.3 * gS - 0.3 * fS, min: -0.2 * gS, biz: 0.4 * ind, youth: 0.15 * ind };
  for (const k of Object.keys(MOODW)) bl[k] = (bl[k] || 0) + dm * MOODW[k] * 0.6;
  E.applyFx(G, fxs({ ...bl, pop: 0.3 * sub, ref: -0.2 * sub + 0.2 * ind }));
  // 11. decay
  for (const k of Object.keys(e.mod)) e.mod[k] = r2(e.mod[k] * 0.8);
  e.stim = Math.max(0, e.stim - 1);
  e.ask = null;
  // 12. progress and the papers
  e.last = summary(fNow);
  const cur = snapE(G); cur.t = G.turn;
  milestones(G, prev, cur);
  e.hist.push(cur);
}

function rbi(G, ti) {
  const e = G.econ, m = G.m, gov = governor(G), ask = e.ask;
  if (ask === 'cut') e.bias -= 0.5;
  if (ask === 'force') e.bias -= 0.9;
  if (ask === 'hike') e.bias += 0.5;
  if (ask === 'free') e.bias *= 0.5;
  if (gov === 'venu') e.bias = Math.max(-1.5, e.bias - 0.4);
  const tgt = clamp(6.0 + 1.3 * (m.inf - 4.5) + 0.35 * (m.gdp - 6.5) + (e.res < 560 || e.depr > 2 ? 0.5 : 0) + e.bias, 3.5, 10);
  e.bias = r2(e.bias * 0.75);
  const gap = tgt - e.repo, lim = ask === 'force' || gov === 'venu' ? 0.75 : Math.abs(gap) >= 1 ? 0.5 : 0.25;
  const mv = Math.abs(gap) < 0.2 && ask !== 'cut' && ask !== 'force' && ask !== 'hike' ? 0 : Math.sign(gap) * Math.min(lim, Math.max(0.25, Math.round(Math.abs(gap) * 4) / 4));
  const old = e.repo;
  e.repo = clamp(r2(e.repo + mv), 3, 10);
  const gn = CHARS[gov].n;
  if (mv < 0) news(G, `Reserve Bank cuts repo rate to ${e.repo.toFixed(2)}%`, gov === 'venu' ? `${gn}, the acting Governor, said the Bank "supports the government\u2019s priorities". Bond traders read it as a promise of more inflation.` : ask === 'force' ? `${gn} cut under open pressure from the government. The minutes record her dissent in unusually plain words.` : ask === 'cut' ? `${gn} said inflation at ${m.inf}% left "room, but not a lot of it". North Block welcomed the move.` : `${gn} cited growth of ${m.gdp}% and inflation of ${m.inf}%. Home loans should get cheaper by spring.`, 1.6);
  else if (mv > 0) news(G, `Reserve Bank raises repo rate to ${e.repo.toFixed(2)}%`, `"Inflation at ${m.inf}% is a tax on the poor," said ${gn}. Borrowers groaned; the rupee steadied.`, 1.6);
  else if (ask === 'cut_refused') news(G, `Iyer holds rates at ${old.toFixed(2)}%, rebuffs North Block`, `The Governor said the Bank "takes advice from data, not from ministers". Markets took it calmly. The Finance Ministry did not.`, 2);
}

function ratingReview(G, ti, f) {
  const e = G.econ;
  e.score = r1(agencyScore(G, f.debtPct, f.defPct));
  const tgt = ratingFor(e.score), prevOut = e.outlook;
  e.outlook = tgt > e.rating && e.score >= RTH[e.rating + 1] + 1 ? 'positive' : tgt < e.rating ? 'negative' : 'stable';
  const emergency = e.score < RTH[e.rating] - 10 && G.turn - (e.rtT || 0) >= 3;
  if (!ti.budget && !emergency) return;
  const old = e.rating;
  if (e.outlook === 'positive' && prevOut === 'positive') e.rating = Math.min(6, e.rating + 1);
  else if (tgt < e.rating && (prevOut === 'negative' || emergency)) e.rating = Math.max(0, e.rating - 1);
  if (e.rating === old) return;
  const up = e.rating > old, R = RATINGS[e.rating];
  e.outlook = 'stable'; e.rtT = G.turn;
  if (up) news(G, `${AGENCY} upgrades Avanti to ${R}`, `The agency praised "a credible fiscal path". Government bonds rallied; borrowing costs should ease by ${Math.round((SPREAD[old] - SPREAD[e.rating]) * 100)} basis points.`, 3.5);
  else news(G, `${AGENCY} downgrades Avanti to ${R}${e.rating <= 1 ? ': junk' : ''}`, e.rating <= 1 ? `Avanti's debt is now below investment grade. Pension funds abroad must sell. The rupee fell at the open.` : `The agency cited debt at ${Math.round(f.debtPct)}% of GDP and a deficit of ${r1(f.defPct)}%. Borrowing will cost more.`, 3.5);
  E.log(G, `${AGENCY} ${up ? 'upgraded' : 'downgraded'} Avanti to ${R}.`);
}

function milestones(G, p, c) {
  const e = G.econ, ms = e.ms, h = e.hist;
  const out = [];
  const once = (k, fn) => { if (!ms[k]) { ms[k] = G.turn; out.push(fn()); } };
  for (const v of [100, 125, 150, 175, 200, 250, 300]) if (p.gdp < v && c.gdp >= v) once('gdp' + v, () => [`Avanti's economy crosses \u20b9${v} lakh crore`, `National income reached ${fmtL(c.gdp)} this session${v === 100 ? ', a number the Finance Ministry had printed on a cake' : ''}. Growth is running at ${c.g}%.`, 3]);
  if (c.g >= 8 && p.g < 8) out.push([`Growth hits ${c.g}%, fastest in a decade`, `Factories ran at ${e.sg.mfg}% and services at ${e.sg.svc}%. Economists began using the word "boom", carefully.`, 2.8]);
  if (c.g < 4 && p.g >= 4) out.push([`Growth slumps to ${c.g}%`, `The slowest pace in years. ${Math.round(e.jobs)} lakh jobs were created this session, against forty lakh new workers.`, 2.8]);
  const maxU = Math.max(...h.map(x => x.u)), minU = Math.min(...h.map(x => x.u));
  if (c.u > maxU && c.u >= 8.5) out.push([`Unemployment at record ${c.u}%`, `The highest since the series began. Graduates queued for clerks' posts in Madhyadesh.`, 2.6]);
  if (c.u < minU && c.u <= 7) out.push([`Unemployment falls to ${c.u}%, a record low`, `${Math.round(e.jobs)} lakh jobs created this session. Factory gates in Konkan have "Hiring" boards again.`, 2.6]);
  for (const v of [15, 12, 10, 7, 5]) if (p.pov > v && c.pov <= v) once('pov' + v, () => [`Poverty falls below ${v}%`, `${r1(c.pov)}% of Avantis now live below the poverty line, the lowest on record.`, 2.5]);
  for (const v of [65, 70, 80, 90]) if (p.debt < v && c.debt >= v) once('debt' + v, () => [`Public debt passes ${v}% of GDP`, `Interest now eats ${Math.round(e.last.interest / e.last.revT * 100)} paise of every rupee the government collects.`, 2.4]);
  if (c.inf >= 8 && p.inf < 8) out.push([`Inflation at ${c.inf}%`, `Dal, oil and onions lead the climb. The Reserve Bank is under pressure to act.`, 2.7]);
  if (c.inf < 4 && p.inf >= 4) out.push([`Inflation cools to ${c.inf}%`, `Prices are rising at the slowest pace in years.`, 1.8]);
  for (const v of [100, 110, 120]) if (p.rupee < v && c.rupee >= v) once('rupee' + v, () => [`Rupee crosses ${v} to the dollar`, `A record low. Importers rushed to buy dollars; Saagarpur's money changers raised their rates twice in a day.`, 2.6]);
  for (const v of [700, 800, 900]) if (p.res < v && c.res >= v) once('res' + v, () => [`Foreign reserves top $${v} billion`, `The Reserve Bank's war chest is the largest it has ever been.`, 1.8]);
  if (c.res < 520 && p.res >= 520) out.push([`Reserves fall to $${c.res} billion`, `The Reserve Bank has been selling dollars to hold the rupee. Traders are counting how many it has left.`, 2.5]);
  out.sort((a, b) => b[2] - a[2]).slice(0, 2).forEach(([hh, l, pri]) => news(G, hh, l, pri));
}

/* ---------- the next session's desk ---------- */
export function startSession(G) {
  const e = G.econ, ti = turnInfo(G.turn);
  if (ti.session === 'Monsoon') {
    const r = rnd(G, 11);
    e.rain = storyHas(G, /drought|monsoon|rain/i) ? -4 : G.turn > 1 && r < 0.18 ? -4 : r > 0.72 ? 1.2 : r1((r - 0.45) * 1.2);
    e.rainFail = e.rain < -2 ? 1 : 0;
  } else { e.rain = r1(e.rain * (ti.session === 'Winter' ? 0.6 : 0.3)); e.rainFail = 0; }
  if (storyHas(G, /oil|crude/i)) e.oil = Math.max(e.oil, 118);
  planSession(G);
  if (e.plan[G.turn].event === 'oil') e.oil = Math.max(e.oil + 32, 112);
}
import { pickTopic, pickEvent } from './econ_desk.js';
export function planSession(G) {
  const e = G.econ;
  const topic = pickTopic(G), event = G.turn > 1 ? pickEvent(G) : null;
  e.plan[G.turn] = { topic, event };
  e.used[topic] = G.turn;
  if (event) e.used['ev_' + event] = G.turn;
  for (const k of Object.keys(e.plan)) if (+k < G.turn - 2) delete e.plan[k];
}
