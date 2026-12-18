// Elections module: state assembly campaigns, the Lok Sabha campaign, pollsters,
// media and communications, and the second term. Model and data live here; screens in elections_ui.jsx.
import * as E from './engine.js';
import { MODS } from './registry.js';
import { PARTIES, STATES, SORDER, BLOCS, CHARS, STATE_POLLS, CHAPTERS, MAJ } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

/* ---------- deterministic randomness (reloads give the same results) ---------- */
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const rnd = (G, k) => hash(G.seed + ':' + k);
export const nrm = (G, k) => (rnd(G, k + 'a') + rnd(G, k + 'b') + rnd(G, k + 'c') - 1.5) * 2;
export const pick = (G, k, arr) => arr[Math.floor(rnd(G, k) * arr.length) % arr.length];
const shuffle = (G, k, arr) => arr.map((x, i) => [rnd(G, k + i), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

/* ---------- schedule ---------- */
// every state votes once a term, 1 to 3 a year; the second term repeats the cycle five years on
const SCHED = { 2: ['kon'], 3: ['sap'], 4: ['mar'], 5: ['mad'], 6: ['ind'], 8: ['gau', 'dak'], 9: ['him'], 10: ['sam'], 11: ['pan', 'sau'], 13: ['pur', 'dan'] };
for (const k of Object.keys(STATE_POLLS)) delete STATE_POLLS[k];
for (const [t, l] of Object.entries(SCHED)) for (let k = 0; k < 5; k++) STATE_POLLS[+t + 15 * k] = [...l];
const MORE_CH = ['The Oath Again', 'The Weight of Office', 'Old Debts', 'Legacy', 'The Mandate Renewed',
  'The Dry Years', 'Thirst', 'The River Wars', 'Rain at Last', 'A Third Verdict',
  'The Heirs', 'Machines and Men', 'The Court of Succession', 'The Pretenders', 'A Fourth Verdict',
  'The Last Oath', 'The Limit', 'Monuments', 'The Handover', 'The Last Mandate'];
while (CHAPTERS.length < 25) CHAPTERS.push(MORE_CH[CHAPTERS.length - 5]);
export const lastTurn = G => 15 * (G.term || 1);

/* ---------- geography: voter blocs by state, regions, assemblies ---------- */
// share of each voter bloc in a state's electorate
export const SB = {
  mad: { farm: .36, work: .17, mid: .13, biz: .06, min: .14, youth: .14 },
  pur: { farm: .38, work: .2, mid: .08, biz: .04, min: .16, youth: .14 },
  dak: { farm: .2, work: .26, mid: .2, biz: .1, min: .1, youth: .14 },
  kon: { farm: .14, work: .22, mid: .26, biz: .16, min: .1, youth: .12 },
  gau: { farm: .26, work: .24, mid: .16, biz: .05, min: .17, youth: .12 },
  dan: { farm: .32, work: .26, mid: .1, biz: .06, min: .14, youth: .12 },
  mar: { farm: .34, work: .16, mid: .16, biz: .1, min: .1, youth: .14 },
  sau: { farm: .2, work: .18, mid: .24, biz: .18, min: .08, youth: .12 },
  pan: { farm: .42, work: .14, mid: .14, biz: .08, min: .08, youth: .14 },
  sam: { farm: .16, work: .24, mid: .24, biz: .06, min: .18, youth: .12 },
  sap: { farm: .3, work: .18, mid: .14, biz: .04, min: .22, youth: .12 },
  him: { farm: .3, work: .14, mid: .14, biz: .04, min: .26, youth: .12 },
  ind: { farm: .04, work: .24, mid: .34, biz: .16, min: .08, youth: .14 }
};
export const ASM = { mad: 403, pur: 243, dak: 234, kon: 288, gau: 294, dan: 90, mar: 200, sau: 182, pan: 117, sam: 140, sap: 120, him: 87, ind: 70 };
// regions: name, share of seats, jpp offset, {party: offset}, a key constituency
export const REG = {
  mad: [['Doab', .3, 2, { rdp: 1 }, 'Kannauj Khas'], ['Bundel Plateau', .2, -3, { bnp: 3 }, 'Jhansiwara'], ['Tungara Valley', .32, 0, { rdp: 2 }, 'Prayagpur'], ['Awadh Terai', .18, 1, { bnp: 2 }, 'Bahraich Nagar']],
  pur: [['Kosi Belt', .35, -1, { bnp: 3 }, 'Saharsa'], ['Magadh', .4, 1, { rdp: 1 }, 'Gayapur'], ['Chhota Plateau', .25, 0, { bnp: -2 }, 'Ranchiganj']],
  dak: [['Kaveri Delta', .4, -2, { dsk: 4 }, 'Tanjavur'], ['Steel Coast', .35, 3, { lm: 2 }, 'Vizhinagar'], ['Western Hills', .25, -1, { rdp: 3 }, 'Kodaimalai']],
  kon: [['Saagarpur Metro', .3, 3, { rdp: -1 }, 'Saagarpur South'], ['Western Ghats', .35, -2, { rdp: 3 }, 'Ratnagad'], ['Deccan Plateau', .35, 0, { lm: 1 }, 'Kolagad Peth']],
  gau: [['Delta Mills', .4, -1, { lm: 3 }, 'Hooghlypara'], ['North Tea Hills', .25, 2, { rdp: 2 }, 'Siliguda'], ['Jungle Mahal', .35, 0, { lm: -1 }, 'Purulia Bazar']],
  dan: [['Coal Belt', .4, 1, { lm: 2 }, 'Korbaghat'], ['Forest Districts', .35, -2, { rdp: 1 }, 'Bastarpur'], ['Steel Towns', .25, 2, {}, 'Bhilainagar']],
  mar: [['Thar Fringe', .4, -2, { rdp: 2 }, 'Barmergarh'], ['Aravalli', .35, 1, {}, 'Udaisar'], ['Canal Colonies', .25, 2, { rdp: -1 }, 'Ganganagar']],
  sau: [['Temple Coast', .4, -2, { rdp: 2 }, 'Somnathpur'], ['Diamond Towns', .35, 2, { rdp: -1 }, 'Suratganj'], ['Kutch Desert', .25, -1, {}, 'Bhujwadi']],
  pan: [['Doaba', .35, 1, { ksd: 1 }, 'Jalandhara'], ['Malwa', .45, -2, { ksd: 3 }, 'Bathindapur'], ['Majha', .2, 2, { rdp: 1 }, 'Amritnagar']],
  sam: [['Backwaters', .4, 1, { lm: -1 }, 'Alappuzhapuram'], ['Malabar Coast', .35, -1, { lm: 2 }, 'Kozhikara'], ['Cardamom Hills', .25, 0, {}, 'Munnarkad']],
  sap: [['Seven Hills', .45, 1, {}, 'Kohimapur'], ['Brahma Valley', .55, -1, { rdp: 2 }, 'Guwahatipur']],
  him: [['Kherpa Valley', .5, -3, { hpf: 4 }, 'Kherpa'], ['Lungpa Highlands', .25, 1, { rdp: 2 }, 'Lungpa'], ['Southern Foothills', .25, 3, { hpf: -3 }, 'Jammupura']],
  ind: [['Old City', .4, -1, { rdp: 1 }, 'Chandni Mahal'], ['New Indrapur', .35, 2, {}, 'Lutyenpur'], ['Outer Villages', .25, 0, { rdp: 1 }, 'Narela Kalan']]
};
// regional parties and where they matter (for alliances)
export const PRES = { dsk: ['dak'], ksd: ['pan'], bnp: ['pur', 'mad'], lm: ['gau', 'sam', 'dak', 'kon', 'dan'], hpf: ['him'] };
export const LEAD = { rdp: 'shekhawat', lm: 'ghosh', dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa' };
export const rsSeats = st => Math.round(STATES[st].ls * 233 / 543 / 3);

/* ---------- media ---------- */
export const OUTLETS = {
  herald: { n: 'The Avanti Herald', k: 'Print', own: 'Independent trust', lean: 'Liberal, sceptical', who: 'zoya', reach: { mid: .5, youth: .3, biz: .2 }, st: ['ind', 'kon', 'sam'] },
  nftv: { n: 'Nation First TV', k: 'Television', own: 'Mehra Group', lean: 'Loud, nationalist', who: 'oberoi', reach: { mid: .3, work: .3, farm: .2, youth: .2 }, st: ['mad', 'mar', 'sau', 'ind'] },
  awaaz: { n: 'Lok Awaaz', k: 'Hindavi daily', own: 'Family-owned', lean: 'Rural, populist', reach: { farm: .6, work: .4 }, st: ['mad', 'pur', 'pan', 'mar'] },
  murasu: { n: 'Dakshin Murasu', k: 'Southern daily', own: 'Close to the DSK', lean: 'Regionalist', reach: { work: .4, mid: .4, farm: .2 }, st: ['dak', 'sam'] },
  ledger: { n: 'The Ledger', k: 'Business paper', own: 'Saagarpur Exchange families', lean: 'Pro-market', reach: { biz: .7, mid: .3 }, st: ['kon', 'sau'] },
  chaupal: { n: 'Chaupal', k: 'Video network', own: 'Venture-funded app', lean: 'Viral, fickle', reach: { youth: .7, work: .3 }, st: [] }
};
export const outletRel = (G, o) => OUTLETS[o].who ? clamp(50 + (G.rel[OUTLETS[o].who] || 0) / 2, 0, 100) : G.el.media[o];
export const bumpOutlet = (G, o, v) => { if (OUTLETS[o].who) E.applyFx(G, `@${OUTLETS[o].who}${v >= 0 ? '+' : ''}${v * 2}`); else G.el.media[o] = clamp(G.el.media[o] + v, 0, 100); };
// how favourable the press is in a state, roughly -2..+2 points of vote share
export const tone = (G, st) => {
  let t = 0, w = 0;
  for (const [o, O] of Object.entries(OUTLETS)) { const k = 1 + (O.st.includes(st) ? 1.5 : 0) + (o === 'nftv' ? 0.8 : 0) + (o === 'chaupal' ? 0.6 : 0); t += (outletRel(G, o) - 50) / 50 * k; w += k; }
  return clamp(t / w * 2.2, -2.2, 2.2);
};

/* ---------- pollsters ---------- */
export const FIRMS = {
  janmat: { n: 'Janmat Surveys', m: 'Face-to-face, door to door', n0: 18000, moe: 1.8, house: { jpp: 1.2 }, note: 'Big samples, slow. Leans slightly toward whoever is in power.' },
  pulse: { n: 'Avanti Pulse', m: 'Phone and IVR', n0: 6200, moe: 2.9, house: { rdp: 1.8, jpp: -0.6 }, note: 'Fast and cheap. Its numbers have flattered the RDP for a decade.' },
  ces: { n: 'Centre for Electoral Studies', m: 'Academic panel, Indrapur', n0: 9500, moe: 2.3, house: {}, note: 'The most respected and the least frequent.' },
  pollmitra: { n: 'PollMitra for Nation First', m: 'Online panel', n0: 12000, moe: 3.4, house: 'mehra', note: 'Owned by the Mehra Group. Its numbers drift with its owner\u2019s mood.' },
  analytica: { n: 'Saagarpur Analytica', m: 'Small sample, modelled', n0: 3100, moe: 3.0, house: { jpp: -0.4 }, note: 'Data scientists with a good record on seats, a poor one on states.' }
};
const houseOf = (G, f) => FIRMS[f].house === 'mehra' ? { jpp: clamp((G.rel.mehra || 0) / 12, -3, 3), rdp: -clamp((G.rel.mehra || 0) / 15, -2.5, 2.5) } : FIRMS[f].house;

/* ---------- vote share model ---------- */
const norm = sh => { const t = Object.values(sh).reduce((a, b) => a + b, 0); for (const p in sh) sh[p] = sh[p] / t * 100; return sh; };
export const blocShift = (st, bl = {}) => { let d = 0; for (const b in bl) d += (bl[b] || 0) * (SB[st][b] || 0) * 0.45; return d; };
// shares for one state. mods: d (JPP points), bl (bloc deltas), p (party deltas), general
export const elShares = (G, st, mods = {}) => {
  const appr = E.approval(G), w = SB[st];
  let d = 0;
  for (const b in w) d += (G.blocs[b] - appr) * w[b] * 0.35;
  d += blocShift(st, mods.bl) + tone(G, st) + ((G.el.mor.jpp - G.el.mor.rdp) * 0.03);
  d += (G.m.stab - 55) * 0.03 + (G.m.gdp - 5.8) * 0.5 - Math.max(0, G.m.inf - 6) * 0.45;
  if (mods.general && G.flags.fell) d -= 2;
  if (mods.general && G.term > 1) d -= [0, 4, 5, 6, 7][Math.min(4, G.term - 1)]; // ten years in office: the voters are tired of you
  for (const md of MODS) if (md.stateMod) d += md.stateMod(G, st) || 0; // e.g. your record on the state's live issues (states.js)
  d += mods.d || 0;
  const sh = E.stateShares(G, st, { extra: { [st]: d } });
  for (const p in mods.p || {}) sh[p] = Math.max(0.5, (sh[p] || 0) + mods.p[p]);
  return norm(sh);
};
export const natShares = (G, c = {}) => {
  const out = {};
  for (const st of SORDER) { const sh = elShares(G, st, { d: (c.nat || 0) + (c.st?.[st] || 0), bl: c.bl, general: true }); for (const [p, v] of Object.entries(sh)) out[p] = (out[p] || 0) + v * STATES[st].ls / 543; }
  return out;
};

/* ---------- alliances ---------- */
// willingness of a party to sit with the JPP: positive = willing
export const warmth = (G, p) => {
  if (p === 'dsk' || p === 'ksd') return (G.coalition.includes(p) ? G.trust[p] : G.trust[p] - 20) - 30;
  if (p === 'lm') return (G.rel.ghosh || 0) - 15;
  if (p === 'bnp') return (G.rel.savitri || 0) - 5 + (G.coalition.includes('bnp') ? 25 : 0);
  if (p === 'hpf') return (G.rel.dawa || 0) - 10 + (G.flags.accord ? 30 : 0) - (G.flags.repeal307 ? 60 : 0) + (G.coalition.includes('hpf') ? 20 : 0);
  return -50;
};
export const demand = (G, p, st) => { const sh = elShares(G, st); const k = (sh[p] || 0) > (sh.jpp || 0) ? 1.12 : 0.95; return clamp(Math.round(STATES[st].ls * (sh[p] || 0) / ((sh[p] || 0) + sh.jpp) * k), 1, STATES[st].ls - 1); };
export const askOf = (G, p) => Object.fromEntries(PRES[p].map(st => [st, demand(G, p, st)]).filter(([, n]) => n >= 2));
// a deal: {st:{dak:30}, eff, how:'full'|'counter'|'refused'|'walked'}
export const efficiency = (G, p, how) => clamp(0.66 + warmth(G, p) / 260 - (how === 'counter' ? 0.07 : 0), 0.5, 0.85); // balance: partners' voters do not all follow the handshake
export const counterOk = (G, p) => warmth(G, p) >= 14;
export const foeOf = (G, p) => p !== 'lm' && p !== 'hpf' && warmth(G, p) < -22;

/* ---------- Lok Sabha model ---------- */
// c: {nat, st:{}, bl:{}, noise:key}
export const lsModel = (G, c = {}) => {
  const tot = {}, by = {}, shs = {};
  const deals = G.el.deals || {};
  const allies = Object.keys(deals).filter(p => deals[p].how === 'full' || deals[p].how === 'counter');
  const foes = Object.keys(PRES).filter(p => !allies.includes(p) && (deals[p]?.how === 'foe'));
  const natN = c.noise ? nrm(G, c.noise + 'nat') * 1.1 : 0;
  for (const st of SORDER) {
    const d = (c.nat || 0) + (c.st?.[st] || 0) + natN + (c.noise ? nrm(G, c.noise + st) * 1.7 : 0);
    const sh = elShares(G, st, { d, bl: c.bl, general: true });
    shs[st] = { ...sh };
    const blk = { ...sh };
    const mine = allies.filter(p => (deals[p].st || {})[st] && sh[p]), theirs = foes.filter(p => PRES[p].includes(st) && sh[p]);
    let J = blk.jpp; delete blk.jpp;
    for (const p of mine) { const e = deals[p].eff; J += sh[p] * e; blk.rdp = (blk.rdp || 0) + sh[p] * (1 - e) * 0.4; blk.oth = (blk.oth || 0) + sh[p] * (1 - e) * 0.6; delete blk[p]; }
    let R = blk.rdp || 0; delete blk.rdp;
    for (const p of theirs) { R += sh[p] * 0.72; blk.oth = (blk.oth || 0) + sh[p] * 0.28; delete blk[p]; }
    const seats = E.seatsFrom({ J, R, ...blk }, STATES[st].ls, MODS.reduce((k, md) => md.seatPower?.(G, st) || k, 3));
    const out = {};
    let j = seats.J || 0;
    for (const p of mine) { const f = deals[p].st[st] / STATES[st].ls; const strike = clamp((sh[p] / f) / (sh.jpp / Math.max(0.05, 1 - f)), 0.6, 1.3); const n = Math.min(j, Math.round(j * f * strike)); out[p] = n; j -= n; }
    out.jpp = j;
    let r = seats.R || 0;
    for (const p of theirs) { const n = Math.round(r * sh[p] * 0.72 / R); out[p] = (out[p] || 0) + n; r -= n; }
    out.rdp = r;
    for (const [p, v] of Object.entries(seats)) if (p !== 'J' && p !== 'R') out[p] = (out[p] || 0) + v;
    by[st] = out;
    for (const [p, v] of Object.entries(out)) if (v) tot[p] = (tot[p] || 0) + v;
  }
  return { tot, by, sh: shs, allies, foes };
};
export const allySeats = (G, tot) => ['jpp', ...Object.keys(G.el.deals || {}).filter(p => ['full', 'counter'].includes(G.el.deals[p].how))].reduce((a, p) => a + (tot[p] || 0), 0);
export const foeSeats = (G, tot) => ['rdp', ...Object.keys(G.el.deals || {}).filter(p => G.el.deals[p].how === 'foe')].reduce((a, p) => a + (tot[p] || 0), 0);

/* ---------- polls ---------- */
const SH_KEYS = ['jpp', 'rdp', 'lm', 'bnp', 'reg', 'oth'];
const groupSh = sh => ({ jpp: sh.jpp || 0, rdp: sh.rdp || 0, lm: sh.lm || 0, bnp: sh.bnp || 0, reg: (sh.dsk || 0) + (sh.ksd || 0) + (sh.hpf || 0), oth: sh.oth || 0 });
// publish a national poll. c = campaign mods currently in force
export const takePoll = (G, firm, key, c = {}, kind = 'nat') => {
  const F = FIRMS[firm], hs = houseOf(G, firm);
  const truth = groupSh(natShares(G, c));
  const err = nrm(G, key + firm) * F.moe / 2, err2 = nrm(G, key + firm + 'r') * F.moe / 2.4;
  const sh = { ...truth };
  sh.jpp += (hs.jpp || 0) + err; sh.rdp += (hs.rdp || 0) + err2 - err * 0.4;
  for (const k of ['lm', 'bnp', 'reg']) sh[k] += nrm(G, key + firm + k) * 0.6;
  sh.oth = 100 - sh.jpp - sh.rdp - sh.lm - sh.bnp - sh.reg;
  const swing = sh.jpp - truth.jpp;
  const proj = lsModel(G, { ...c, nat: (c.nat || 0) + swing });
  const hasDeals = Object.values(G.el.deals || {}).some(d => d.how === 'full' || d.how === 'counter');
  const seat = { jpp: allySeats(G, proj.tot) + (hasDeals ? 0 : G.coalition.filter(p => p !== 'jpp').reduce((a, p) => a + (proj.tot[p] || 0), 0)), rdp: foeSeats(G, proj.tot) };
  seat.oth = 543 - seat.jpp - seat.rdp;
  return { t: G.turn, firm, kind, n: F.n0 + Math.round(nrm(G, key + 'n') * 400), moe: F.moe, sh: Object.fromEntries(Object.entries(sh).map(([k, v]) => [k, r1(v)])), seat, ph: c.phase };
};
export const statePoll = (G, firm, st, key, d = 0) => {
  const F = FIRMS[firm], hs = houseOf(G, firm);
  const sh = elShares(G, st, { d: d + (hs.jpp || 0) + nrm(G, key + firm + st) * F.moe * 0.8 });
  if (hs.rdp && sh.rdp) sh.rdp += hs.rdp;
  norm(sh);
  return { t: G.turn, firm, kind: 'state', st, n: Math.round(F.n0 / 5), moe: r1(F.moe * 1.8), sh: Object.fromEntries(Object.entries(sh).map(([k, v]) => [k, r1(v)])) };
};
const pushPoll = (G, p) => { G.el.polls.push(p); if (G.el.polls.length > 140) G.el.polls.splice(0, G.el.polls.length - 140); };

/* ---------- news cycle (one story a session, for the Media desk) ---------- */
export const STORIES = [
  { id: 'prices', if: G => G.m.inf > 6.4, h: 'Onion at \u20b9140 a kilo', l: 'Kitchen budgets are the only thing on prime time. Oberoi has a vegetable seller in the studio every night.', dmg: 'work-2 mid-2 farm+1', r: [['Release buffer stocks and ban exports', 'farm-2 work+1 mid+1 treas-0.1', 1], ['Order raids on hoarders, on camera', 'biz-2 work+1 free-1', 0.7], ['Blame the monsoon and global prices', 'mid-1', 0.3]] },
  { id: 'jobs', if: G => G.m.unemp > 8.4, h: 'Two lakh graduates for 900 clerk posts', l: 'A photograph of the queue outside the Indrapur exam hall is everywhere. Chaupal has made it a meme.', dmg: 'youth-3 mid-1', r: [['Announce an apprenticeship drive', 'youth+1 treas-0.15', 1], ['Point to the private-sector numbers', 'biz+1 youth-1', 0.4], ['Promise a recruitment calendar for every ministry', 'youth+1 pc-1', 0.8]] },
  { id: 'himavat', if: G => G.m.him > 62, h: 'Three more dead in Kherpa', l: 'The Herald prints the names of the dead on its front page. Nation First TV calls them stone-pelters.', dmg: 'min-3 free-1 st.him-1', r: [['Order a judicial inquiry', 'min+1 old-2 @dawa+5', 1], ['Back the security forces without reservation', 'old+2 min-2 @dawa-8', 0.5], ['Visit the families yourself', 'pc-1 min+2 @dawa+8 st.him+1', 1]] },
  { id: 'press', if: G => G.m.free < 56, h: 'Two reporters held under the sedition law', l: 'Press clubs in four cities have called a black-armband day. Zoya Mirza has written to you personally.', dmg: 'mid-2 youth-2 @zoya-6', r: [['Have the charges dropped', 'free+3 old-2 @zoya+8', 1], ['Say the law must take its course', 'old+1 @zoya-6', 0.2], ['Invite the editors to Panchavati', 'pc-1 @zoya+4 mid+1', 0.7]] },
  { id: 'kabir', if: G => !!(G.flags.saved_kabir || G.flags.kabir_trial), h: 'Questions over Kabir Kashyap\u2019s funding round', l: 'A port operator with links to Hanlong was among the investors. The Herald has the term sheet.', dmg: 'mid-3 youth-1 @kabir-3', r: [['Say your son answers for himself', 'mid+1 @kabir-8 @nandini-3', 1], ['Have the party\u2019s lawyers threaten a suit', 'free-1 @zoya-10 old+1', 0.5], ['Take a question on it at a press conference', 'pc-1 mid+2 @zoya+5', 1]] },
  { id: 'scam', if: G => G.m.treas < -1 || G.fac.old > 66, h: 'The highway contracts scandal', l: 'Twelve road contracts in a JPP-run state went to one firm owned by a party treasurer\u2019s brother-in-law.', dmg: 'mid-2 biz-1 youth-1', r: [['Cancel the contracts and order an audit', 'old-4 ref+3 mid+1', 1], ['Defend the tendering process', 'old+2 mid-1', 0.3], ['Ask Goenka to resign as treasurer', 'old-6 ref+4 @goenka-20 mid+2', 1]] },
  { id: 'ally', if: G => G.coalition.includes('dsk') && G.trust.dsk < 40, h: 'Elango: "Indrapur treats the south like a colony"', l: 'A rally speech in Tanjavur has gone viral in two languages. Dakshin Murasu ran it on the front page.', dmg: 'tr.dsk-3 st.dak-1', r: [['Call Elango and listen', 'tr.dsk+4 pc-1', 1], ['Announce a southern infrastructure fund', 'treas-0.2 st.dak+1 tr.dsk+3', 1], ['Let the Hindavi papers answer him', 'tr.dsk-3 st.mad+0.5', 0.2]] },
  { id: 'growth', if: G => G.m.gdp >= 6.8, good: 1, h: 'Avanti the fastest-growing large economy', l: 'A good number. It will be forgotten in a week unless someone repeats it.', dmg: '', r: [['Put it on every bus stop in the country', 'mid+2 biz+1 youth+1', 1], ['A modest statement from the Finance Ministry', 'biz+1', 0.5]] },
  { id: 'rift', if: G => Math.min(G.fac.old, G.fac.ref, G.fac.pop) < 40, h: 'Cabinet rift spills into the open', l: 'Two ministers briefed against each other on the same evening. Oberoi called it "a government at war with itself".', dmg: 'mid-1 old-2 ref-2 pop-2', r: [['Summon both ministers and make them appear together', 'pc-1 old+2 ref+2 pop+2', 1], ['Pretend nothing happened', '', 0.2]] },
  { id: 'crime', if: () => true, h: 'Outrage over a custodial death in Indrapur', l: 'A twenty-year-old delivery worker died in a police station. His mother has been sitting outside it for two days.', dmg: 'work-1 youth-2 min-1', r: [['Suspend the officers and order a central inquiry', 'youth+1 work+1 old-1', 1], ['Wait for the police inquiry', 'old+1 youth-1', 0.3], ['Meet the mother', 'pc-1 youth+2 work+1 min+1', 1]] }
];
const pickStory = G => { const ok0 = STORIES.filter(s => s.if(G)), ok = ok0.filter(s => s.id !== G.el?.story?.id).length ? ok0.filter(s => s.id !== G.el?.story?.id) : ok0; const bad = ok.filter(s => !s.good); const pool = bad.length > 1 ? ok.filter(s => s.id !== 'crime') : ok; return pick(G, 'story' + G.turn, pool).id; };

/* ---------- state: init, hooks ---------- */
const initEl = G => {
  G.term ||= 1;
  G.terms ||= [];
  const el = G.el ||= {};
  el.polls ||= []; el.media ||= { awaaz: 48, murasu: 50, ledger: 55, chaupal: 50 };
  el.mor ||= { jpp: 55, rdp: 55 };
  el.funds ??= 90;
  el.sres ||= []; el.cms ||= {}; el.promises ||= []; el.deals ||= {};
  el.commsT ??= 0; el.prep ||= {};
  el.lc ||= {};
  for (const [id, c] of Object.entries(el.lc)) if (!CHARS[id]) CHARS[id] = c;
  if (!el.story && G.turn === 1) el.story = { id: pickStory(G), t: 1, done: 0 };
  if (!el.polls.length && G.turn === 1) { pushPoll(G, takePoll(G, 'janmat', 'p0')); pushPoll(G, takePoll(G, 'pulse', 'p0b')); }
};
// a fresh pair of national polls each session, and state polls ahead of elections
const sessionPolls = G => {
  const fs = Object.keys(FIRMS);
  const f1 = fs[G.turn % fs.length], f2 = fs[(G.turn * 3 + 2) % fs.length];
  // between elections the pollsters measure against the same baseline as the war room (the opposition campaigns too)
  const c = { nat: OPP_PUSH };
  pushPoll(G, takePoll(G, f1, 's' + G.turn, c));
  if (f2 !== f1 && G.turn % 2) pushPoll(G, takePoll(G, f2, 's2' + G.turn, c));
  for (const st of STATE_POLLS[G.turn + 1] || []) for (const f of [f1, f2]) pushPoll(G, statePoll(G, f, st, 'sp' + G.turn));
  const p = G.el.polls[G.el.polls.length - 1];
  return p;
};

export const startTerm2 = (G, res) => startNextTerm(G, res);
const NUMW = ['', 'first', 'second', 'third', 'fourth', 'fifth'];
export const startNextTerm = (G, res) => {
  G.terms.push({ term: G.term, outcome: res.outcome, jpp: res.tot.jpp, gov: res.gov, snap: !!G.flags.fell, turn: G.turn });
  const allies = res.allies.filter(p => p !== 'jpp' && res.tot[p]), joined = res.joined || [];
  G.term = (G.term || 1) + 1;
  const T0 = 15 * (G.term - 1) + 1, YR = 2030 + 5 * (G.term - 1);
  const ls = { jpp: 0, rdp: 0, lm: 0, dsk: 0, ksd: 0, bnp: 0, hpf: 0, oth: 0 };
  for (const [p, v] of Object.entries(res.tot)) ls[p] = (ls[p] || 0) + v;
  G.ls = ls;
  G.coalition = ['jpp', ...allies, ...joined.filter(p => !allies.includes(p))];
  for (const p of G.coalition) if (p !== 'jpp') G.trust[p] = Math.max(G.trust[p] ?? 55, 55);
  if (G.flags.fell) { delete G.flags.fell; G.flags.fell_once = 1; }
  G.flags['term' + G.term] = 1; G.alliance = []; G.el.deals = {}; G.el.lsc = null;
  G.el.promises = [...(G.el.pend || [])]; G.el.pend = [];
  E.applyFx(G, 'farm+3 work+3 mid+3 biz+3 min+3 youth+3 old+5 ref+5 pop+5');
  G.m.pc = Math.max(G.m.pc, 7);
  G.el.mor.jpp = 70; G.el.mor.rdp = 40;
  G.turn = T0; G.done = []; G.slots = 3; G.ag = null; G.agendaExtra = [];
  G.el.story = { id: pickStory(G), t: T0, done: 0 };
  G.papers.push({ turn: T0, date: 'June ' + YR, lead: { h: G.term === 5 ? 'KASHYAP SWORN IN FOR A FIFTH AND FINAL TERM' : 'KASHYAP SWORN IN AGAIN', l: `The Jan Pragati Party returns with ${res.tot.jpp} seats${G.coalition.length > 1 ? `; the government counts ${E.govSeats(G)} with its partners` : ''}. A ${NUMW[G.term]} five-year term begins under the dome of Rashtrapati Sadan.${G.term === 5 ? ' Under the Constitution it is the last one he may serve.' : ''}` }, items: [{ h: 'Shekhawat concedes, "for now"', l: `The RDP won ${res.tot.rdp || 0} seats. Its leader promised to "hold every promise to account".` }, { h: 'A new cabinet within the week', l: 'Every faction of the JPP has sent the Prime Minister a list. The lists do not agree.' }, ...(G.el.promises.length ? [{ h: 'The bill for the manifesto arrives', l: 'Economists estimate the campaign promises will cost the exchequer every session from now on.' }] : [])], stats: { appr: E.approval(G), gdp: G.m.gdp, inf: G.m.inf } });
  E.log(G, `Sworn in for a ${NUMW[G.term]} term with ${E.govSeats(G)} seats.`);
  for (const md of MODS) md.newTerm?.(G);
  G.hist.push({ t: T0, appr: E.approval(G), gdp: G.m.gdp, inf: G.m.inf, unemp: G.m.unemp, treas: G.m.treas, seats: E.govSeats(G) });
  G.phase = 'paper';
};
// after a snap election victory the new House serves out the term
export const continueAfterSnap = (G, res) => {
  G.terms.push({ term: G.term, outcome: res.outcome, jpp: res.tot.jpp, gov: res.gov, snap: 1, turn: G.turn });
  const ls = { jpp: 0, rdp: 0, lm: 0, dsk: 0, ksd: 0, bnp: 0, hpf: 0, oth: 0 };
  for (const [p, v] of Object.entries(res.tot)) ls[p] = (ls[p] || 0) + v;
  G.ls = ls;
  const allies = res.allies.filter(p => p !== 'jpp' && res.tot[p]);
  G.coalition = ['jpp', ...allies, ...(res.joined || []).filter(p => !allies.includes(p))];
  for (const p of G.coalition) if (p !== 'jpp') G.trust[p] = Math.max(G.trust[p] ?? 50, 50);
  delete G.flags.fell; G.flags.fell_once = 1; G.flags.snap_won = 1;
  G.el.promises = [...(G.el.promises || []), ...(G.el.pend || [])]; G.el.pend = []; G.el.lsc = null; G.el.deals = {};
  G.alliance = [];
  E.applyFx(G, 'farm+2 work+2 mid+2 biz+2 min+2 youth+2 old+3 ref+3 pop+3');
  G.el.mor.jpp = 65;
  G.papers.push({ turn: G.turn, date: 'After the snap poll', lead: { h: 'KASHYAP IS BACK', l: `The voters overruled the Lok Sabha. The JPP returns with ${res.tot.jpp} seats and a government of ${E.govSeats(G)}.` }, items: [{ h: 'Opposition stunned', l: 'Shekhawat had predicted a "historic verdict". He got one.' }], stats: { appr: E.approval(G), gdp: G.m.gdp, inf: G.m.inf } });
  E.log(G, `Won the snap election with ${E.govSeats(G)} seats.`);
  G.phase = 'paper';
};

/* ---------- manifesto planks ---------- */
export const PLANKS = [
  { id: 'waiver', t: 'Farm loan waiver', d: 'Wipe out crop loans under three lakh rupees.', bl: { farm: 9, work: 1 }, st: { pan: 1.5, mad: 1, mar: 1 }, fx: 'pop+5 ref-4', cost: 0.2, m: 'm_welfare' },
  { id: 'jobs', t: 'Ten million jobs', d: 'Apprenticeships, factory parks and a recruitment calendar.', bl: { youth: 8, mid: 3, work: 2 }, fx: 'ref+3', cost: 0.1, m: 'm_growth' },
  { id: 'ops', t: 'The old pension scheme', d: 'Guaranteed pensions for government employees, again.', bl: { mid: 6, work: 3 }, fx: 'ref-5 pop+3', cost: 0.2 },
  { id: 'cash', t: 'Cash for every poor household', d: 'Six thousand rupees a month to the woman of the house.', bl: { farm: 5, work: 6, min: 4, biz: -3 }, fx: 'pop+6 ref-3', cost: 0.25, m: 'm_welfare' },
  { id: 'tax', t: 'Middle-class tax cut', d: 'No income tax up to twelve lakh rupees.', bl: { mid: 8, biz: 2, work: -1 }, fx: 'ref+2', cost: 0.15, m: 'm_growth' },
  { id: 'nation', t: 'A strong Avanti', d: 'Defence modernisation and a hard line at the borders.', bl: { mid: 3, biz: 2, min: -5 }, st: { sau: 1, mar: 1, pan: 0.5 }, fx: 'old+4', cost: 0.1, m: 'm_nation' },
  { id: 'clean', t: 'Lokpal and clean funding', d: 'An anti-corruption ombudsman and public party accounts.', bl: { mid: 6, youth: 5 }, fx: 'old-6 ref+5', cost: 0, m: 'm_clean' },
  { id: 'census', t: 'Caste census and fair shares', d: 'Count every community, and share the jobs accordingly.', bl: { min: 5, work: 4, farm: 2, mid: -5 }, st: { pur: 1.5, mad: 0.5 }, fx: 'old-4 pop+4 @savitri+10', cost: 0.05 },
  { id: 'women', t: 'One-third for women', d: 'A third of all legislative seats reserved for women.', bl: { mid: 3, youth: 3, farm: 1, work: 1 }, fx: 'old-3', cost: 0 },
  { id: 'south', t: 'No language imposed', d: 'Hindavi stays optional, in law and in exams.', bl: { min: 2 }, st: { dak: 2.5, sam: 1.5, gau: 1, sap: 1, mad: -1 }, fx: 'old-2 tr.dsk+6', cost: 0 },
  { id: 'hills', t: 'Talks for Himavat', d: 'Open dialogue with the HPF on autonomy and the curfew.', bl: { min: 3, mid: -1 }, st: { him: 3, sap: 0.5 }, fx: 'old-4 @dawa+10', cost: 0 }
];
// credibility: costly promises from a broke government convince fewer people
export const plankMult = (G, pl) => (pl.m && G.flags[pl.m] ? 1.3 : 1) * (pl.cost >= 0.15 && G.m.treas < -2 ? 0.7 : 1) * (pl.id === 'clean' && (G.el.lsc?.donors || []).some(d => ['mehra', 'bonds', 'hanlong'].includes(d)) ? 0.4 : 1);

/* ---------- donors ---------- */
export const DONORS = [
  { id: 'cadre', n: 'The party levy', who: 'goenka', amt: 40, d: 'Goenka squeezes every MP and minister for a month\u2019s salary and more.', fx: 'old+3 ref-1', s: 'Old Guard pleased' },
  { id: 'small', n: 'Small donors, online', who: 'kabir', amt: 25, d: 'A ten-rupee campaign built by volunteers. Kabir has offered to run the app.', fx: 'youth+2 mid+1 pc-1 @kabir+5', s: 'Costs 1 political capital of your time' },
  { id: 'chamber', n: 'Konkan Chamber of Commerce', amt: 60, d: 'Saagarpur\u2019s traders will pay. They expect the tax council to remember.', fx: 'biz+2 work-1', s: 'Business will want favours' },
  { id: 'mehra', n: 'The Mehra Group', who: 'mehra', amt: 120, d: 'Siddharth Mehra offers the biggest cheque in the country, and his channel\u2019s goodwill.', fx: '@mehra+15 @oberoi+12 @zoya-6 +mehra_owed', s: 'A debt to Mehra; Nation First softens' },
  { id: 'bonds', n: 'Anonymous electoral bonds', amt: 80, d: 'Untraceable, legal, and exactly what the Herald has been waiting for.', fx: 'free-2 @zoya-10', s: 'A scandal could surface', risk: 0.45 },
  { id: 'hanlong', n: 'A port operator from Hanlong', amt: 100, d: 'Through three shell companies in Saagarpur. Wei Lun smiled when the name came up.', fx: 'hl+10 +hl_money', s: 'If it leaks, it is treason on prime time', risk: 0.7 }
];

/* ---------- campaign phases ---------- */
export const PHASES = [['sap', 'him', 'pan'], ['mar', 'sau'], ['kon', 'sam'], ['dak'], ['mad'], ['pur', 'dan'], ['gau', 'ind']];
export const SNAP_PHASES = [['sap', 'him', 'pan', 'mar', 'sau'], ['kon', 'sam', 'dak', 'ind'], ['mad', 'pur', 'dan', 'gau']];
export const METHODS = {
  rally: { n: 'Rally', d: 'You, a stage and two lakh people', pc: 1, f: 0, v: 1.7 },
  road: { n: 'Roadshow', d: 'Open jeep through the towns', pc: 0, f: 20, v: 1.0 },
  ads: { n: 'Ad blitz', d: 'Television, papers and Chaupal', pc: 0, f: 30, v: 0.9 },
  booth: { n: 'Booth workers', d: 'Goenka\u2019s machine, door to door', pc: 0, f: 15, v: 0.7 }
};
export const pull = G => 0.55 + E.approval(G) / 100;
export const methodVal = (G, m, st, lsc) => {
  const M = METHODS[m];
  const prev = (lsc.acts || []).filter(a => a.st === st).length;
  let v = M.v * K.act * Math.pow(0.7, prev);
  if (m === 'rally') v *= pull(G);
  if (m === 'booth') v *= 0.7 + G.fac.old / 100;
  if (m === 'road') v *= 1 + SB[st].youth + SB[st].mid - 0.3;
  if (m === 'ads') v *= 1 + (OUTLETS.nftv.st.includes(st) ? 0.2 : 0);
  return r1(v);
};
export const THEMES = [
  { id: 'econ', t: 'Our record on the economy', bl: G => { const k = clamp((G.m.gdp - 5.5) - (G.m.inf - 5.5) * 0.8, -2, 2); return { mid: 3 * k, biz: 3 * k, youth: 2 * k }; } },
  { id: 'welfare', t: 'Welfare delivered', bl: G => ({ farm: 3, work: 3, min: 2, mid: -1 }) },
  { id: 'nation', t: 'Security and the nation', bl: G => ({ mid: 2, biz: 1, min: -3, farm: 1 }) },
  { id: 'attack', t: 'Attack Shekhawat', bl: G => ({ min: 2, youth: 1, mid: -1 }), nat: 0.4 },
  { id: 'unity', t: 'One Avanti, many voices', bl: G => ({ min: 3, youth: 1 }), st: { dak: 1, sam: 1, gau: 1, sap: 1, him: 1 } }
];

/* ---------- state campaign data ---------- */
const NAMES = {
  north: [['m', 'Ramakant Tiwari'], ['f', 'Sunita Chaudhary'], ['m', 'Brijesh Pathak'], ['m', 'Vikram Rawat'], ['f', 'Kamla Devi Ahirwar'], ['m', 'Jagdish Saini'], ['f', 'Rekha Shukla'], ['m', 'Om Prakash Kushwaha']],
  south: [['m', 'K. Selvaraj'], ['f', 'Revathi Anandan'], ['m', 'P. Murugesan'], ['f', 'Lakshmi Narayanan'], ['m', 'Joseph Mathai'], ['f', 'Anitha Varghese']],
  east: [['m', 'Subrata Mitra'], ['f', 'Mousumi Das'], ['m', 'Biren Mahato'], ['f', 'Sraboni Pal'], ['m', 'Lalit Oraon']],
  west: [['m', 'Dilip Deshmukh'], ['f', 'Hetal Parekh'], ['m', 'Bhavesh Solanki'], ['f', 'Sneha Gaikwad'], ['m', 'Narayan Bhosale-Desai']],
  hills: [['f', 'Tsering Yangzom'], ['m', 'Lalthan Zama'], ['m', 'Ranjit Bodo'], ['f', 'Imna Ao'], ['m', 'Karma Wangdi']],
  panj: [['m', 'Gurnam Singh Brar'], ['f', 'Harleen Kaur Sidhu'], ['m', 'Balwinder Dhillon']]
};
const ZONE = { mad: 'north', pur: 'north', mar: 'north', ind: 'north', dak: 'south', sam: 'south', gau: 'east', dan: 'east', kon: 'west', sau: 'west', sap: 'hills', him: 'hills', pan: 'panj' };
export const TRAITS = {
  clean: { n: 'Clean image', d: 'Never been near a scandal.', bl: { mid: 4, youth: 3 }, v: 0.5, fac: 'ref' },
  caste: { n: 'Caste arithmetic', d: 'Brings a community that votes as one.', bl: { farm: 4, work: 2 }, v: 1.0 },
  orator: { n: 'Firebrand orator', d: 'Fills grounds. Says things.', bl: { youth: 4, work: 3 }, v: 0.8, risk: 1 },
  machine: { n: 'Party machine', d: 'Knows every booth agent by name. Brings money.', bl: {}, v: 0.6, funds: 10, fac: 'old' },
  dynast: { n: 'Dynasty', d: 'Third generation in the seat. Rural voters know the name.', bl: { farm: 3, mid: -2 }, v: 0.6 },
  admin: { n: 'Administrator', d: 'Former collector. Gets things built.', bl: { biz: 4, mid: 3 }, v: 0.5, fac: 'ref' },
  grass: { n: 'Grassroots hero', d: 'Led the water protests. Not a Dubey man.', bl: { farm: 3, work: 3 }, v: 1.2, fac: 'pop', oldMinus: 1 },
  tainted: { n: 'Pending case', d: 'Strong base. A land case in the High Court.', bl: { mid: -3 }, v: 1.3, risk: 2 },
  woman: { n: 'Women voters', d: 'Ran the self-help groups across the state.', bl: { farm: 2, work: 2, mid: 2 }, v: 0.6, fac: 'pop' }
};
const PP = { m: ['short', 'side', 'recede', 'curly', 'bald'], f: ['bun', 'long', 'braid', 'bob', 'wave'], att: ['kurta', 'jacket', 'shirt', 'half', 'suit'], fatt: ['sari', 'blazer', 'sari', 'shawl'], col: ['#e8e2d4', '#4a5a6a', '#7b4b3a', '#3c5a4e', '#a88a5a', '#5a3d5c', '#2f3a46'] };
export const localCands = (G, st) => {
  const pool = NAMES[ZONE[st]], used = new Set(), out = [];
  const trs = Object.keys(TRAITS);
  const facs = ['old', 'ref', 'pop'];
  for (let i = 0; i < 3; i++) {
    let k = Math.floor(rnd(G, st + 'n' + i) * pool.length);
    while (used.has(k)) k = (k + 1) % pool.length;
    used.add(k);
    const [g, n] = pool[k];
    const t1 = trs[Math.floor(rnd(G, st + 't' + i) * trs.length)];
    let t2 = trs[Math.floor(rnd(G, st + 'u' + i) * trs.length)]; if (t2 === t1) t2 = trs[(trs.indexOf(t1) + 3) % trs.length];
    const fac = facs[(i + Math.floor(rnd(G, st + 'f') * 3)) % 3];
    const id = 'lc_' + st + i;
    const p = [g, 1 + Math.floor(rnd(G, id + 's') * 4), g === 'm' ? pick(G, id + 'h', PP.m) : pick(G, id + 'h', PP.f), rnd(G, id + 'c') < 0.3 ? 'g' : 'k', g === 'm' && rnd(G, id + 'b') < 0.4 ? 'mou' : '0', rnd(G, id + 'g') < 0.3 ? 'rect' : '0', g === 'm' ? pick(G, id + 'a', PP.att) : pick(G, id + 'a', PP.fatt), pick(G, id + 'k', PP.col), g === 'f' && rnd(G, id + 'i') < 0.5 ? 'bindi' : '0', rnd(G, id + 'o') < 0.4 ? 'o' : 'm'].join(' ');
    out.push({ id, n, g, fac, tr: [t1, t2], p, age: 42 + Math.floor(rnd(G, id + 'y') * 26) });
  }
  return out;
};
export const ensureChar = (G, c, role) => { const def = { n: c.n, r: role, p: c.p, bio: `${c.tr.map(t => TRAITS[t].n).join(', ')}. ${c.age} years old.` }; CHARS[c.id] = def; G.el.lc[c.id] = def; };

export const ISSUES = {
  water: { t: 'Water and canals', d: 'Every village has a dry tap and a story about it.', bl: { farm: 7, mid: 1 } },
  jobs: { t: 'Jobs for the young', d: 'Degrees without work, and a lot of anger about it.', bl: { youth: 8, work: 3 }, k: G => clamp(1 - (G.m.unemp - 8) * 0.25, -0.5, 1.3) },
  prices: { t: 'Prices in the bazaar', d: 'Onions, cooking gas, school fees.', bl: { work: 5, mid: 5 }, k: G => clamp((6.2 - G.m.inf) / 1.5, -1.5, 1.4) },
  growth: { t: 'Factories and investment', d: 'Bring the plants, the ports and the money.', bl: { biz: 7, mid: 4 }, k: G => clamp((G.m.gdp - 5.2) / 1.4, -1, 1.5) },
  order: { t: 'Law and order', d: 'Safe streets, a strong police.', bl: { mid: 5, biz: 2, min: -3 }, k: G => clamp((G.m.stab - 45) / 20, -1, 1.4) },
  pride: { t: 'Regional pride', d: 'Our language, our rivers, our say.', bl: { work: 3, mid: 3, farm: 3 }, k: () => 0.8, fx: 'old-2' },
  farm: { t: 'Crop prices', d: 'The mandi, the MSP, the moneylender.', bl: { farm: 9 }, k: G => G.flags.farmers_crushed ? -0.6 : G.flags.msp_law || G.flags.farm_repealed ? 1.4 : 1 },
  welfare: { t: 'Rations and welfare', d: 'Free grain, gas cylinders, pensions.', bl: { farm: 3, work: 4, min: 3, biz: -2 } },
  clean: { t: 'Clean government', d: 'Throw the scoundrels out. All of them.', bl: { mid: 6, youth: 4 }, k: G => G.flags.saved_kabir || G.flags.mehra_owed ? -0.6 : 1 },
  justice: { t: 'Social justice', d: 'Quotas, dignity and a fair share for the backward castes.', bl: { min: 5, work: 4, mid: -4 } },
  security: { t: 'Security and the border', d: 'A firm hand with Mehran and Hanlong.', bl: { mid: 3, biz: 1, min: -4, farm: 1 }, k: G => G.foreign.mh < -30 || G.foreign.hl < -20 ? 1.2 : 0.7 },
  autonomy: { t: 'Autonomy and Article 307', d: 'Respect for the mountains\u2019 special status.', bl: { min: 6, farm: 2 }, k: G => G.flags.accord ? 1.4 : G.flags.repeal307 ? -1 : 0.8 },
  faith: { t: 'Faith and tradition', d: 'Temples, festivals, and pride in the old ways.', bl: { mid: 4, biz: 2, farm: 2, min: -6 }, fx: 'ref-1' },
  air: { t: 'Clean air', d: 'Shut the smoke stacks, clean the roads, plant the ridge.', bl: { mid: 6, youth: 5, biz: -2 } },
  roads: { t: 'Roads, power, rail', d: 'Show them the new highway.', bl: { biz: 3, farm: 3, mid: 2 }, k: G => 0.7 + (G.budget.inf || 0) * 0.3 }
};
export const STATE_ISSUES = {
  mad: ['farm', 'jobs', 'justice', 'order', 'water'], pur: ['jobs', 'justice', 'welfare', 'order', 'prices'], dak: ['pride', 'growth', 'jobs', 'water', 'prices'],
  kon: ['growth', 'prices', 'clean', 'roads', 'jobs'], gau: ['jobs', 'welfare', 'pride', 'order', 'clean'], dan: ['welfare', 'jobs', 'roads', 'order', 'justice'],
  mar: ['water', 'security', 'farm', 'roads', 'jobs'], sau: ['growth', 'security', 'faith', 'order', 'roads', 'clean'], pan: ['farm', 'water', 'jobs', 'security', 'prices'],
  sam: ['jobs', 'welfare', 'clean', 'prices', 'pride'], sap: ['roads', 'autonomy', 'jobs', 'welfare', 'pride'], him: ['autonomy', 'jobs', 'security', 'roads', 'welfare'],
  ind: ['clean', 'air', 'prices', 'order', 'jobs', 'roads']
};
export const issueVal = (G, st, id) => { const I = ISSUES[id]; return r1(blocShift(st, I.bl) * (I.k ? I.k(G) : 1)); };

// events in a state campaign. d = JPP share points; fx applied to the country
export const SEVENTS = [
  { id: 'gaffe', if: (G, c) => c.face && c.face.tr.some(t => TRAITS[t].risk), t: 'A slip of the tongue', who: 'neha', l: (G, c, S) => `${c.face.n} called migrant workers in ${S.name} "outsiders who should go home". The clip has four million views.`, ch: [['Make the candidate apologise, on camera', -0.3, 'mid+1'], ['Defend it as local pride', -0.6, 'old+1 work-1'], ['Say nothing and let it pass', -1.1, '']] },
  { id: 'defect', if: () => true, t: 'Defections on the eve of polls', who: 'dubey', l: (G, c, S) => `Four sitting JPP MLAs in ${S.name} have crossed over to the ${PARTIES[c.rival].short}. They took their booth workers with them.`, ch: [['Poach four of theirs in return', 1.0, 'free-1 @zoya-4', 'pc', 1], ['Buy back the waverers with tickets and funds', 0.4, '', 'f', 12], ['Let them go. Good riddance.', -0.9, 'ref+2']] },
  { id: 'riot', if: (G, c) => G.m.stab < 62 || c.st === 'mad' || c.st === 'gau', t: 'Clashes in a market town', who: 'neha', l: (G, c, S) => `Shops burned overnight in ${c.reg[1][0]} after a procession turned violent. Each side blames the other, and both blame you.`, ch: [['Send central forces and impose a curfew', 0.3, 'stab+2 min-2 free-1'], ['Go there yourself and walk the streets', 0.9, 'min+2 stab+1', 'pc', 1], ['Leave it to the state police', -0.8, '']] },
  { id: 'viral', if: () => true, t: 'The video everyone is sharing', who: 'neha', l: (G, c, S) => `A Chaupal video of ${c.face ? c.face.n : 'your state chief'} carrying an old woman through a flooded lane has gone viral. It may have been staged.`, ch: [['Push it everywhere', 0.9, 'youth+1'], ['Push it, but quietly check the story first', 0.5, ''], ['Have it taken down before it unravels', -0.2, 'free-1 @zoya+2']] },
  { id: 'cash', if: (G, c) => c.money >= 30, t: 'Cash seized from a party car', who: 'neha', l: (G, c, S) => `Election officials found \u20b93.2 crore in a car with a JPP sticker near ${c.reg[0][4]}. Nation First has the footage.`, ch: [['Disown the driver and the car', -0.4, ''], ['Call it a conspiracy by the state police', -0.7, 'free-1'], ['Suspend the district president at once', 0.0, 'old-2 ref+1']] },
  { id: 'star', if: () => true, t: 'The opposition\u2019s great rally', who: 'dubey', l: (G, c, S) => `${c.rival === 'rdp' ? 'Shekhawat' : E.charName(LEAD[c.rival] || 'shekhawat')} drew three lakh people to the state capital. The papers say the wind has turned.`, ch: [['Answer with a bigger rally the next day', 0.9, '', 'pc', 1], ['Run ads on his record in office', 0.5, '', 'f', 10], ['Ignore it. Crowds are not votes.', -0.5, '']] },
  { id: 'flood', if: (G, c) => ['dak', 'gau', 'pur', 'sam', 'kon', 'dan'].includes(c.st), t: 'The river breaks its banks', who: 'neha', l: (G, c, S) => `Floods in ${c.reg[c.reg.length - 1][0]} have cut off forty villages. Campaigning has stopped; relief has not started.`, ch: [['Release central relief funds at once', 1.2, 'treas-0.2 farm+1'], ['Send the army and keep campaigning elsewhere', 0.4, 'stab+1'], ['Say relief is a state subject', -1.2, '']] },
  { id: 'ec', if: (G, c) => c.issues.includes('security') || c.issues.includes('order') || c.issues.includes('justice'), t: 'Notice from the Election Commission', who: 'neha', l: (G, c, S) => 'The Commission has warned a JPP star campaigner for a speech it calls communal. A 48-hour campaign ban is likely.', ch: [['Accept the ban and apologise', -0.2, 'min+1 free+1'], ['Attack the Commission as biased', 0.2, 'free-2 min-2 old+1'], ['Withdraw the speaker from the state', -0.4, '']] }
];

/* ---------- state election: assembly counting ---------- */
export const assemblyCount = (G, st, sh, noiseKey, ally) => {
  const N = ASM[st], regs = REG[st];
  let left = N;
  const rows = regs.map(([name, frac, dj, po, key], i) => {
    const n = i === regs.length - 1 ? left : Math.round(N * frac); left -= n;
    const r = { ...sh };
    r.jpp = Math.max(1, r.jpp + dj + nrm(G, noiseKey + 'r' + i) * 1.6);
    for (const [p, v] of Object.entries(po)) if (r[p] != null) r[p] = Math.max(0.5, r[p] + v);
    norm(r);
    // alliance: the partner and the JPP pool votes and split seats
    let seats;
    if (ally) {
      const pool = { ...r }; const J = pool.jpp + (pool[ally.p] || 0) * ally.eff; const lost = (pool[ally.p] || 0) * (1 - ally.eff); delete pool.jpp; delete pool[ally.p]; pool.oth = (pool.oth || 0) + lost;
      const s = E.seatsFrom({ J, ...pool }, n); const share = (r[ally.p] || 0) / ((r[ally.p] || 0) + r.jpp);
      const pn = Math.round((s.J || 0) * (ally.frac * 0.6 + share * 0.4));
      seats = { ...s, jpp: (s.J || 0) - pn, [ally.p]: pn }; delete seats.J;
    } else seats = E.seatsFrom(r, n);
    const ord = Object.entries(r).sort((a, b) => b[1] - a[1]);
    const kw = ord[0][0], margin = Math.round((ord[0][1] - ord[1][1]) * 1700 + 400 + rnd(G, noiseKey + key) * 900);
    return { name, n, sh: r, seats, key, kw, k2: ord[1][0], margin };
  });
  const tot = {};
  for (const r of rows) for (const [p, v] of Object.entries(r.seats)) if (v) tot[p] = (tot[p] || 0) + v;
  return { rows, tot, N, maj: Math.floor(N / 2) + 1 };
};
// parties that would back the JPP side in a hung assembly
export const asmWilling = (G, p, st) => p === 'jpp' ? true : p === 'oth' ? true : p === 'rdp' ? false : warmth(G, p) >= -8;

/* ---------- lifecycle hooks ---------- */
export const STATE_PREP = [
  { k: 'early', t: 'Send the party machine in early', d: 'Booth committees, a war room, three months of salaries.', f: 15, v: 1.2 },
  { k: 'package', t: 'Announce a package for the state', d: 'A bridge, a medical college, a cheque.', treas: 0.2, v: 1.4, fx: 'biz+1' },
  { k: 'none', t: 'Leave it to the state unit', d: 'They know the ground. They also lost it last time.', v: 0 }
];

const agendaItems = G => {
  const out = [];
  const next = STATE_POLLS[G.turn + 1] || [];
  if (next.length && G.turn + 1 <= lastTurn(G)) out.push({ id: 'pollnote_' + G.turn, kind: 'pollnote', title: `Elections in ${next.map(s => STATES[s].name).join(' and ')} next session`, place: 'From the Election Commission', states: next, turn: G.turn });
  if (G.term > 1 && G.turn === 15 * (G.term - 1) + 1) out.push({ id: 'cabinet' + G.term, kind: 'cabinet', title: `The ${['', 'First', 'Second', 'Third', 'Fourth', 'Fifth'][G.term]} Cabinet`, place: 'Rashtrapati Sadan', turn: G.turn });
  // second-term budgets come from the economy module (econ_ui.jsx agenda), one per Budget session
  if (G.term > 1 && G.turn === 15 * G.term - 3) out.push({ id: 'alliance' + G.term, kind: 'alliance', title: 'Partners for the Election', place: 'JPP War Room', turn: G.turn });
  return out;
};

export const mod = {
  id: 'elections',
  init: initEl,
  agenda: agendaItems,
  startSession(G) {
    if (G.turn <= lastTurn(G)) G.el.story = { id: pickStory(G), t: G.turn, done: 0 };
  },
  endSession(G) {
    const el = G.el;
    // party funds trickle in; the Old Guard raises more
    el.funds = Math.round(el.funds + 12 + (G.fac.old - 50) * 0.2);
    // unanswered stories do their damage
    if (el.story && el.story.t === G.turn && !el.story.done) { const S = STORIES.find(s => s.id === el.story.id); if (S?.dmg) { E.applyFx(G, S.dmg); E.addNews(G, S.h, S.l + ' The government did not respond.', 2); } }
    // morale drifts back
    el.mor.jpp += (55 - el.mor.jpp) * 0.15; el.mor.rdp += (55 - el.mor.rdp) * 0.15;
    // promises cost money in the term after they were made
    let cost = 0; for (const id of el.promises || []) cost += PLANKS.find(p => p.id === id)?.cost || 0;
    if (cost) G.m.treas = r1(G.m.treas - cost * 0.4);
    const p = sessionPolls(G);
    if (p?.kind === 'nat') E.addNews(G, `${FIRMS[p.firm].n} poll: JPP ${Math.round(p.sh.jpp)}%, RDP ${Math.round(p.sh.rdp)}%`, `Seat projection: JPP and allies ${p.seat.jpp}, RDP and allies ${p.seat.rdp}. Sample ${p.n.toLocaleString('en-IN')}, margin of error ${p.moe} points.`, 0.5);
  },
  fx(G, k, v) {
    if (k === 'funds') { G.el.funds = Math.max(0, G.el.funds + v); return true; }
    if (k.startsWith('med.')) { const o = k.slice(4); if (OUTLETS[o]) { bumpOutlet(G, o, v); return true; } }
    if (k === 'mor') { G.el.mor.jpp = clamp(G.el.mor.jpp + v, 0, 100); return true; }
  },
  label(k) { if (k === 'funds') return 'Party funds'; if (k.startsWith('med.')) return OUTLETS[k.slice(4)]?.n; if (k === 'mor') return 'Party morale'; }
};

/* ---------- Lok Sabha campaign: controversies, events, debate ---------- */
// ch: [text, national points, fx, cost kind, cost, {state: points}]
export const CONTROVERSIES = [
  { id: 'nephew', who: 'dubey', t: 'A ticket for the nephew', l: 'Dubey wants Saagarpur North for his nephew Ankit. "Thirty-one, Oxford, and family. What more do you want?" The sitting MP has held it for three terms.', ch: [['Give Ankit the ticket', -0.2, 'old+5 @dubey+10 ref-3', '', 0, { kon: -0.6 }], ['Keep the sitting MP', 0.1, 'old-5 @dubey-12 ref+3', '', 0, { kon: 0.4 }]] },
  { id: 'tainted', who: 'goenka', t: 'Bhola Prasad wants his seat back', l: 'Bhola Prasad is charged in a land scam and carries two lakh votes in the Kosi belt. Goenka says the case is political. The Herald says it is not.', ch: [['Renominate him', -0.3, '@zoya-6 old+2', '', 0, { pur: 1.0 }], ['Drop him and take the hit', 0.3, 'ref+3 old-2', '', 0, { pur: -0.9 }]] },
  { id: 'cricket', who: 'neha', t: 'The cricketer', l: 'Imran Dhillon, who captained Avanti to the world title, wants to contest from Amritnagar. He has never voted in his life. He has nine million followers.', ch: [['Field him', 0.3, 'youth+2 old-3', '', 0, { pan: 1.0 }], ['Thank him and say no', 0, 'old+1', '', 0, {}]] },
  { id: 'turncoat', who: 'goenka', t: 'A defector with a following', l: 'Mahavir Rathore, an RDP MLA from the Thar, offers to come over with four colleagues and his whole caste. In return he wants two tickets and a ministry.', ch: [['Take him in', 0.1, 'ref-3 free-1 @shekhawat-8', '', 0, { mar: 1.4 }], ['Refuse. We are not a lodge for turncoats.', 0.1, 'ref+2', '', 0, {}]] },
  { id: 'kabir', who: 'kabir', t: 'Your son wants a ticket', l: '"Saagarpur South, Papa. I grew up there. I know the issues better than any of these old men." Nandini has gone very quiet.', ch: [['Give him the ticket', -0.3, '@kabir+15 @nandini-8 ref-3 old+2 +kabir_mp +dynasty', '', 0, { kon: 0.4 }], ['Tell him to earn it in the party first', 0.1, '@kabir-12 @nandini+5 ref+2', '', 0, {}]] },
  { id: 'women', who: 'patil', t: 'The Mahila wing\u2019s demand', l: 'Anita Patil has the women\u2019s wing behind her: a third of all tickets for women, now, not in the next manifesto. Sixty sitting MPs would lose their seats.', ch: [['Agree. One in three.', 0.6, 'old-6 ref+3 mid+2', '', 0, {}], ['Offer fifty seats instead', 0.2, 'old-1', '', 0, {}], ['Not this election', -0.3, 'old+2 mid-1', '', 0, {}]] },
  { id: 'celeb', who: 'oberoi', t: 'Oberoi wants to run', l: 'Vikrant Oberoi, the loudest anchor on Nation First, wants an Indrapur seat. He says he can deliver the channel. Mehra has not said no.', ch: [['Give him Indrapur East', 0.2, '@oberoi+20 @mehra+8 @zoya-8 free-1', '', 0, { ind: 0.8 }], ['Keep journalists out of the party', 0, '@oberoi-12 @zoya+4', '', 0, {}]] }
];
export const LEVENTS = [
  { id: 'gaffe', t: 'A remark on the campaign trail', who: 'neha', l: () => 'At a rally you said southern ministers "eat more than they work". It was a joke about a dinner. Nobody heard the dinner part.', ch: [['Apologise in Dravida, on Dakshin Murasu', 0.0, 'med.murasu+8', '', 0, { dak: 0.6, sam: 0.4 }], ['Clarify, and change the subject', -0.3, '', '', 0, { dak: -0.4 }], ['Double down: "the south must work harder"', -0.4, 'old+2 tr.dsk-8', '', 0, { mad: 0.6, dak: -1.6, sam: -1 }]] },
  { id: 'bonds', if: (G, L) => L.donors.includes('bonds') || L.donors.includes('hanlong'), t: 'The Herald follows the money', who: 'zoya', l: (G, L) => L.donors.includes('hanlong') ? 'Zoya Mirza has traced \u20b9100 crore of your campaign money through three shell companies to a port operator in Hanlong. She is giving you a chance to comment before she prints.' : 'Zoya Mirza has the list of who bought the anonymous electoral bonds that funded your campaign. She is giving you a chance to comment before she prints.', ch: [['Return the money and name the donors', 0.2, 'funds-60 free+2 @zoya+8 +money_returned', '', 0, {}], ['Call it a smear and threaten to sue', -0.9, '@zoya-15 free-2', '', 0, {}], ['Say nothing', -1.3, '', '', 0, {}]] },
  { id: 'rally', t: 'Shekhawat\u2019s million', who: 'dubey', l: () => 'The RDP has filled the Maidan in Indrapur with a million people. Shekhawat spoke for two hours without notes. Nation First carried all of it.', ch: [['Hold a bigger rally the next morning', 0.6, '', 'pc', 1, {}], ['Answer with ads on his party\u2019s record', 0.4, '', 'f', 25, {}], ['Ignore it. Crowds are not votes.', -0.5, '', '', 0, {}]] },
  { id: 'deepfake', t: 'A video that never happened', who: 'neha', l: () => 'A video of you promising to "end reservations" is everywhere on Chaupal. It is fake. It is also very good.', ch: [['Go live on Chaupal to debunk it', 0.4, 'youth+1 med.chaupal+5', '', 0, {}], ['Ask the police to arrest the uploaders', -0.2, 'free-2 youth-2', '', 0, {}], ['Let the fact-checkers handle it', -0.6, '', '', 0, {}]] },
  { id: 'border', if: G => G.foreign.hl < 0 || G.foreign.mh < -30, t: 'Firing on the border', who: 'sandhu', l: G => G.foreign.hl < G.foreign.mh ? 'Hanlong troops have crossed the line at Lungpa. Two of ours are injured. The cameras are already there.' : 'Mehran has shelled three villages near the western line. Two dead.', ch: [['Order a firm, measured response', 0.6, 'stab+1 old+2', '', 0, {}], ['Cancel the rallies and go to the border', 0.9, '', 'pc', 1, {}], ['Keep it quiet until after the vote', -0.7, '', '', 0, {}]] },
  { id: 'onion', if: G => G.m.inf > 6, t: 'Prices, again', who: 'leela', l: G => `Inflation is ${G.m.inf}%. A wholesale onion shortage has doubled prices in a week, in the middle of the campaign.`, ch: [['Ban exports and flood the markets', 0.5, 'treas-0.2 farm-2', '', 0, {}], ['Blame hoarders and raid warehouses', 0.2, 'biz-2', '', 0, {}], ['Explain the global causes', -0.6, '', '', 0, {}]] },
  { id: 'ally', if: (G, L) => Object.values(G.el.deals).some(d => d.how === 'counter'), t: 'Friendly fight', who: 'elango', l: (G, L) => { const p = Object.keys(G.el.deals).find(p => G.el.deals[p].how === 'counter'); return `Rebels from the ${PARTIES[p].short} are contesting as independents in seats you kept for the JPP. ${E.charName(LEAD[p])} says he "cannot control his cadre".`; }, ch: [['Give them three more seats', 0.4, 'old-2', '', 0, {}], ['Hold a joint rally to show unity', 0.5, '', 'pc', 1, {}], ['Let the voters decide', -0.6, '', '', 0, {}]] },
  { id: 'unity', t: 'The opposition shares a stage', who: 'neha', l: () => 'Shekhawat and four regional leaders stood on one stage in Indrapur and raised linked hands. The photograph is on every front page.', ch: [['Mock it as a "coalition of chaos"', 0.4, 'mid+1', '', 0, {}], ['Woo one of them quietly', 0.5, '', 'pc', 1, {}], ['Stay positive. Talk about your record.', 0.1, '', '', 0, {}]] },
  { id: 'heat', t: 'Heatwave on polling day', who: 'neha', l: () => 'It is forty-seven degrees. Turnout in the cities is collapsing; the villages are still queuing.', ch: [['Pay for buses to the booths', 0.5, '', 'f', 15, {}], ['Ask the Commission to extend polling hours', 0.2, '', '', 0, {}], ['Nothing to be done', -0.2, '', '', 0, {}]] },
  { id: 'leak', if: G => Math.min(G.fac.old, G.fac.ref, G.fac.pop) < 45, t: 'A leaked memo', who: 'dubey', l: () => 'A JPP internal memo predicting defeat in forty seats has been leaked to Nation First. Somebody in your own party wanted it out.', ch: [['Find the leaker and expel him', 0.0, 'old-3 ref+1', '', 0, {}], ['Laugh it off on television', 0.3, '', '', 0, {}], ['Bring the factions to one stage', 0.6, 'old+2 ref+2 pop+2', 'pc', 1, {}]] },
  { id: 'endorse', if: G => G.rel.zoya > 15 || G.rel.oberoi > 25, t: 'An endorsement', who: 'neha', l: G => G.rel.zoya > 15 ? 'The Avanti Herald has endorsed a party for the first time in twenty years. It is yours, with reservations printed in full.' : 'Nation First TV has decided, on air, that you are the patriotic choice.', ch: [['Thank them publicly', 0.6, '', '', 0, {}], ['Say nothing. Let it work.', 0.4, '', '', 0, {}]] },
  { id: 'quiet', if: () => false, t: 'A quiet week', who: 'neha', l: () => 'No scandal, no gaffe, no riot. The cameras followed you from rally to rally and found nothing to say. Neha calls it the best kind of week and the most dangerous: the voters are making up their minds on their own.', ch: [['Use it: three more rallies in the next phase', 0.3, '', 'pc', 1, {}], ['Rest the candidate. Let the party machine work.', 0.1, '', '', 0, {}]] }
];
// televised debate: each round is a question and three answers scored by the state of the country
export const debateRounds = G => {
  const R = [];
  const econOk = G.m.gdp - Math.max(0, G.m.inf - 5) > 5;
  R.push({ q: `Prime Minister, inflation is ${G.m.inf}% and growth ${G.m.gdp}%. Are Avantians better off than five years ago?`, s: econOk ? '"The numbers look fine in Indrapur. Ask a woman buying dal in Gayapur what she thinks of them."' : `"Five years, and prices have run away from wages. This government has the economics of a pickpocket."`,
    a: [[`"${G.m.gdp}% growth. New roads in every district. Those are not Indrapur numbers, General; they are Gayapur\u2019s."`, econOk ? 0.7 : -0.4], ['"I know what an empty kitchen feels like. Here is what we did."', 0.4], ['"When the RDP ran Madhyadesh, prices rose faster than anywhere."', Object.values(G.gov).filter(p => p === 'rdp').length >= 4 ? 0.6 : 0.1]] });
  const him = G.flags.accord ? 'You signed away Himavat to separatists.' : G.flags.repeal307 ? 'Even your own allies say Himavat is a prison now.' : G.m.him > 62 ? 'Himavat burns, and you send condolences.' : 'You are weak with Hanlong and weaker with Mehran.';
  R.push({ q: 'On security. The opposition says you have made the country less safe.', s: `"${him}"`,
    a: [['"Peace is harder than war. I chose the harder thing."', G.flags.accord ? 0.8 : G.m.him > 62 ? -0.2 : 0.3], ['"Our soldiers answered every bullet. Ask them, not him."', G.m.stab > 55 ? 0.6 : 0.2], ['"The general would like a war. I would like a country."', 0.3]] });
  const ch = G.flags.emergency ? 'You suspended the Constitution. You are asking for votes from people you jailed.' : G.flags.saved_kabir ? 'Your son\u2019s case vanished. Every other father in Avanti waits in court.' : G.m.free < 50 ? 'Journalists are in jail. Tell the people why.' : 'You are a compromise, Prime Minister. Dubey\u2019s puppet. Who really runs this country?';
  R.push({ q: 'A last question on character. Why should anyone trust you?', s: `"${ch}"`,
    a: [['"I have made mistakes. I will tell you which ones, and what they taught me."', G.flags.emergency || G.flags.saved_kabir ? 0.7 : 0.2], ['"Every decision I took, I would take again. Ask me about any one of them."', G.flags.emergency ? -0.8 : G.m.free < 50 ? -0.3 : 0.4], ['Turn it on him: "The general has never won anything he could not order"', 0.3]] });
  return R;
};

export const newLsc = G => ({ step: 'manifesto', snap: !!G.flags.fell, planks: [], donors: [], st: {}, acts: [], themes: [], evs: [], ph: 0, sub: 'plan', pp: {}, ci: 0, cands: shuffle(G, 'cands' + G.term, CONTROVERSIES.filter(c => c.id !== 'kabir' || !(G.flags.kabir_trial || G.flags.dynasty))).slice(0, 3).map(c => c.id), deb: null, res: null, rev: 0, joined: [], spent: 0 });
export const lsPhases = L => L.snap ? SNAP_PHASES : PHASES;
export const remaining = (L, i) => lsPhases(L).slice(i).flat();
export const addNat = (L, v, from) => { for (const s of remaining(L, from)) L.st[s] = (L.st[s] || 0) + v; };
export const addSt = (L, m) => { for (const [s, v] of Object.entries(m || {})) L.st[s] = (L.st[s] || 0) + v; };
export const addBl = (L, bl, from, k = 1) => { for (const s of remaining(L, from)) L.st[s] = (L.st[s] || 0) + blocShift(s, bl) * k; };
// the opposition campaigns too; the general election's baseline
export const OPP_PUSH = -6.0;
// campaign strengths (tuned so that governing well matters more than campaigning well)
export const K = { plank: 0.3, theme: 0.3, ev: 0.6, act: 0.6, deb: 0.65 };
// scale an effect string (used for partial damage after a rapid response)
export const scaleFx = (s, k) => k <= 0.01 ? '' : E.parseFx(s).filter(o => o.k).map(o => `${o.k}${o.v * k >= 0 ? '+' : ''}${Math.round(o.v * k * 10) / 10}`).join(' ');
export const pcOf = s => E.pcCost(s);
// lock in the real result when the last phase has voted
export const toExit = (G, L) => { const r = lsModel(G, { st: L.st, nat: OPP_PUSH, noise: 'ge' + G.term + G.turn }); L.res = { tot: r.tot, by: r.by, sh: r.sh }; L.step = 'exit'; };

/* ---------- reactions after campaign choices (shown by ui.jsx showReaction / reLines) ---------- */
// [speaker, line] per choice index; speaker is a character id or cs (Neha, or Desai once she has gone),
// face (the state campaign's candidate), rival (the state rival's leader), partner (the sulking ally's leader)
const RX = {
  'se:gaffe': [['face', 'I said sorry on camera, Prime Minister, and I will be saying it in my sleep until polling day.'], ['zoya', S => `The migrant colonies of ${S} have stopped answering our reporters, and I suspect they will not answer your canvassers either.`], ['oberoi', 'The JPP has chosen silence, and Nation First will be happy to fill it for them every night this week.']],
  'se:defect': [['rival', 'Four of mine for four of yours, Prime Minister; at this rate we will both run out of MLAs before the voters do.'], ['goenka', 'The waverers are back, and each of them is now a little more expensive than he was on Monday.'], ['cs', 'The reformers are delighted, and the booth workers in four constituencies have gone home.']],
  'se:riot': [['cs', 'The curfew is holding, and so are the complaints from every community leader in the town.'], ['zoya', 'I was in the market when you walked through it, Prime Minister, and I have to admit the shopkeepers noticed.'], ['rival', S => `The Prime Minister has discovered that law and order is a state subject, and we will remind ${S} of it on polling day.`]],
  'se:viral': [['cs', 'Eleven million views by lunch, and nobody has found the woman yet, which is either very good or very bad.'], ['cs', 'The story checks out, more or less, and the video is still doing its work.'], ['zoya', 'Taking it down made it a story, Prime Minister, and the Herald would like to know who filed the request.']],
  'se:cash': [['oberoi', 'The JPP has never seen this car, this driver or this sticker, and the nation is invited to believe it.'], ['zoya', 'Calling the state police conspirators is a bold strategy, and the Herald will print their side tomorrow.'], ['dubey', 'You have suspended a man who brought forty thousand votes in every election since 1998, Arvind-ji, and I hope the gesture was worth it.']],
  'se:star': [['face', S => `Our crowd was bigger, and for one evening that was the only number anybody in ${S} talked about.`], ['goenka', 'The ads are running, and his record is long enough to fill every slot we bought.'], ['rival', 'The Prime Minister says crowds are not votes, and we shall see on counting day how many of them he can count.']],
  'se:flood': [['face', 'The relief trucks reached the villages before the cameras did, and for once nobody asked who sent them.'], ['cs', 'The army is doing the work and getting the credit, which is not quite the same as the party getting it.'], ['rival', 'Forty villages under water and the Prime Minister sends a constitutional lecture, which floats poorly.']],
  'se:ec': [['cs', 'The Commission has accepted the apology, and the speaker has accepted that he will not speak for a while.'], ['zoya', 'The Election Commission has never had so many friends in the press as it has had since this morning.'], ['cs', 'The speaker is on a train back to Indrapur, sulking, and the story will be on page six by Thursday.']],
  'le:gaffe': [['elango', 'An apology in our own language, Prime Minister, is a small thing, and the south remembers small things.'], ['zoya', 'Your clarification is being read in the south as a second insult, only longer.'], ['elango', 'The south will work harder, Prime Minister, mostly at voting you out.']],
  'le:bonds': [['zoya', 'I will print the names, and I will print that you gave them to me, which is more than any Prime Minister has done.'], ['zoya', 'Your lawyers have written, and the Herald will print the letter alongside the story.'], ['zoya', 'Silence is also a comment, Prime Minister, and it will be on the front page tomorrow.']],
  'le:rally': [['dubey', 'Our crowd was bigger by every count except Nation First\u2019s, and their count does not vote.'], ['goenka', 'Twenty-five crore of advertising, and his party\u2019s record fills every second of it.'], ['shekhawat', 'The Prime Minister says crowds are not votes, and I hope he goes on saying it until counting day.']],
  'le:deepfake': [['cs', 'Two million people watched you debunk it live, which is more than watched the fake on its first day.'], ['zoya', 'Three of the uploaders are students, and now the story is about them and not the video.'], ['cs', 'The fact-checkers have published, and the video has been shared another four million times.']],
  'le:border': [['sandhu', 'The line is quiet tonight, Prime Minister, and the men know their government stood behind them.'], ['sandhu', 'The soldiers saw their Prime Minister on the line, and so did every television in the country.'], ['zoya', 'The families of the injured have called the Herald, Prime Minister, because nobody in Indrapur called them.']],
  'le:onion': [['leela', 'Prices will fall within a week, and the farmers who lost their export orders will remember who made them fall.'], ['oberoi', 'Nation First has footage of the raids, and the warehouse owners look exactly as guilty as the government hoped.'], ['leela', 'The explanation was correct in every detail, and nobody who buys onions listened to a word of it.']],
  'le:ally': [['partner', 'Three seats will calm my boys, Prime Minister, and calm boys vote the way they are told.'], ['partner', 'We raised our hands together on one stage, and for a week the rebels have looked foolish.'], ['partner', 'The voters will decide, and so will my cadre, and you may not enjoy either decision.']],
  'le:unity': [['oberoi', 'Coalition of chaos is trending, and the Prime Minister\u2019s people are pretending they did not write it.'], ['dubey', 'One of them has taken my call, Arvind-ji, and he asked for nothing that cannot be denied later.'], ['cs', 'Your record speech was dignified, Prime Minister, and the photograph of the five of them is still on every front page.']],
  'le:heat': [['goenka', 'Fifteen crore of buses, and every one of them came back full of voters and empty water bottles.'], ['cs', 'The Commission gave us one more hour, and the cities used about half of it.'], ['cs', 'The villages voted and the cities stayed home, and we will know in May what that cost us.']],
  'le:leak': [['dubey', 'You have expelled a man who knew where the memo came from, Arvind-ji, which is not the same as the man who wrote it.'], ['oberoi', 'The Prime Minister laughed it off on air, and it is now the most watched laugh of the campaign.'], ['dubey', 'Three factions on one stage and smiling for the cameras; I have not seen that since your swearing-in.']],
  'le:endorse': [['cs', 'The endorsement is on every bus stop by morning, Prime Minister, and the voters seem to have read it.'], ['cs', 'You said nothing, and the endorsement did its work without your fingerprints on it.']],
  'le:quiet': [['cs', 'Three more rallies, and three more days of you saying the same thing very well.'], ['cs', 'The machine is working, and you look rested for the first time since March.']],
  'co:nephew': [['dubey', 'Ankit will make a fine MP, Arvind-ji, and I will make sure he remembers who gave him the seat.'], ['dubey', 'The sitting MP thanks you, and my nephew has decided that he never wanted politics anyway.']],
  'co:tainted': [['zoya', 'The Herald will print his charge sheet on the day he files his nomination, Prime Minister.'], ['goenka', 'Bhola Prasad has taken his two lakh votes home to sulk, and I do not know who will carry the Kosi belt now.']],
  'co:cricket': [['cs', 'He filed his nomination in his World Cup blazer, and the cameras followed him all the way to the counter.'], ['cs', 'He took it graciously, and then posted a photograph with Shekhawat, which was less gracious.']],
  'co:turncoat': [['shekhawat', 'Rathore has gone to the Prime Minister, and he will go to the next one too, whoever that is.'], ['cs', 'Rathore has gone back to the RDP for a better price, and the reformers are telling everyone you have principles.']],
  'co:kabir': [['nandini', 'He is happy, and I am trying to be, and we will talk about this when the cameras are gone.'], ['kabir', 'Fine, Papa, I will earn it, and you will have to watch me do it.']],
  'co:women': [['patil', 'One in three, Prime Minister; some of the old men will never forgive you, and the women will never forget.'], ['patil', 'Fifty seats is a beginning, and I will be at your door again the day after the results.'], ['patil', 'Not this election, and not the last one, and not the one before that; I am keeping a list.']],
  'co:celeb': [['oberoi', 'Indrapur East will not regret it, Prime Minister, and Nation First will not let it.'], ['zoya', 'The Herald approves, for once, and Oberoi has already called you a coward on air.']],
  'st:prices': [['leela', 'The buffer stocks are moving, and the price will be back under a hundred by the weekend.'], ['oberoi', 'Nation First had cameras inside the warehouses, and the hoarders were as guilty as the government needed them to be.'], ['zoya', 'The monsoon has been blamed, and the women in the onion queue have been told it is nobody\u2019s fault.']],
  'st:jobs': [['cs', 'The apprenticeship scheme has had forty thousand applications since breakfast, which tells us something about the queue.'], ['zoya', 'The graduates in the photograph have read your private-sector numbers, Prime Minister, and they are still in the queue.'], ['cs', 'Every ministry now has a recruitment calendar, and every secretary is quietly furious with you.']],
  'st:himavat': [['dawa', 'An inquiry is not justice, Prime Minister, but in Kherpa it is more than we have been given before.'], ['dawa', 'The families in Kherpa heard your statement, and they will not forget which side you stood on.'], ['dawa', 'You sat with the mothers in Kherpa, Prime Minister, and for one afternoon the valley was quiet.']],
  'st:press': [['zoya', 'The charges are dropped, both of my colleagues are home, and I will remember that.'], ['zoya', 'The law will take its course, Prime Minister, and so will the Herald.'], ['zoya', 'The editors came to Panchavati, ate your biscuits, and went back to write exactly what they would have written anyway.']],
  'st:kabir': [['nandini', 'He called me after your statement, and he did not ask for you.'], ['zoya', 'Your lawyers have written to us, Prime Minister, and the Herald will print the letter beside the term sheet.'], ['zoya', 'You answered the question in public, which is more than most fathers in Indrapur would have done.']],
  'st:scam': [['dubey', 'You have cancelled twelve contracts and made twelve enemies, Arvind-ji, and the brother-in-law is only the first of them.'], ['zoya', 'The Herald has the tender documents, Prime Minister, and they are not as defensible as your statement.'], ['goenka', 'I have resigned, Prime Minister, and I have kept copies of everything.']],
  'st:ally': [['elango', 'You listened for an hour, Prime Minister, which is fifty-nine minutes longer than Indrapur usually manages.'], ['elango', 'A southern fund is welcome, and we will be counting every rupee of it.'], ['elango', 'Your newspapers answered me in Hindavi, Prime Minister, which proves my point better than my speech did.']],
  'st:growth': [['oberoi', 'The number is on every bus stop in the country, and even Nation First has run it twice.'], ['leela', 'A modest statement for a good number; the markets noticed, and the voters did not.']],
  'st:rift': [['cs', 'They stood side by side for the cameras and did not look at each other once, which will have to do.'], ['oberoi', 'The government says nothing happened, and Nation First will explain what did not happen every night this week.']],
  'st:crime': [['cs', 'The officers are suspended, and the mother has gone home for the first time in three days.'], ['zoya', 'The police are investigating themselves, Prime Minister, and the mother is still sitting outside the station.'], ['cs', 'You sat with her for forty minutes, and she asked the cameras to leave before she spoke to you.']],
  'cm:presser': [['zoya', 'You took every question, Prime Minister, including two you should not have, and the room respected it.']],
  'cm:int': [['cs', 'The interview ran in full, and the other outlets are already sulking about not getting it.']],
  'cm:ads': [['goenka', 'The ads are running, and the party accounts look a little thinner and a little braver.']],
  'cm:msg': [['cs', 'Every minister repeated the line today, and two of them even said it correctly.']]
};
const reSpeaker = (G, sp) => {
  const cs = G.flags.neha_gone ? 'desai' : 'neha', sc = G.el?.sc;
  const ally = Object.keys(G.el?.deals || {}).find(p => G.el.deals[p].how === 'counter');
  const id = sp === 'cs' ? cs : sp === 'face' ? sc?.face?.id : sp === 'rival' ? (LEAD[sc?.rival] || 'shekhawat') : sp === 'partner' ? LEAD[ally] : sp;
  return id && CHARS[id] ? id : cs;
};
const reOf = (key, k) => G => { const r = RX[key]?.[k]; if (!r) return []; const S = STATES[G.el?.sc?.st]?.name || 'the state'; return [[reSpeaker(G, r[0]), typeof r[1] === 'function' ? r[1](S) : r[1]]]; };
// attach as the optional 7th element of each choice tuple (4th for story answers) unless the data already has one
for (const [arr, pre] of [[SEVENTS, 'se'], [LEVENTS, 'le'], [CONTROVERSIES, 'co']]) for (const ev of arr) ev.ch.forEach((ch, k) => { if (ch[6] == null && RX[`${pre}:${ev.id}`]?.[k]) { ch[6] = reOf(`${pre}:${ev.id}`, k); } });
for (const st of STORIES) st.r.forEach((r, k) => { if (r[3] == null && RX['st:' + st.id]?.[k]) r[3] = reOf('st:' + st.id, k); });
export const COMMS_RE = Object.fromEntries(['presser', 'int', 'ads', 'msg'].map(k => [k, reOf('cm:' + k, 0)]));
