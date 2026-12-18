// Armed forces module: services, procurement, borders, deployments, civil-military relations, crises.
import { CHARS, CODEX, MINISTRIES, turnInfo } from './world.js';
import * as E from './engine.js';
import MIL_TXT from './military.txt';

E.loadStory(MIL_TXT);

/* ---------- people (added at runtime, world.js untouched) ---------- */
Object.assign(CHARS, {
  kuruvilla: { n: 'Adm. Thomas Kuruvilla', r: 'Chief of Naval Staff', p: 'm 3 short g trim 0 uniform #e9e6dc peak o', bio: 'Forty years at sea. Talks about ships the way other men talk about their children.' },
  rathore: { n: 'Air Chf. Mshl. Sunita Rathore', r: 'Chief of Air Staff', p: 'f 2 bun k 0 0 uniform #50617a peak m', bio: 'First woman to command a fighter squadron. Counts aircraft the way bankers count money.' },
  chauhan: { n: 'Lt. Gen. Meera Chauhan', r: 'Vice Chief of Army Staff', p: 'f 3 bun s 0 rect uniform #4a5238 peak m', bio: 'Engineer, logistician, author of the army\u2019s only honest audit. Has no friends in politics, by design.' },
  rana: { n: 'Lt. Gen. Vikram Rana', r: 'GOC Western Command', p: 'm 2 short k mou 0 uniform #4a5238 peak m', bio: 'Charming, political, and very close to the Old Guard. Owes his last two promotions to Dubey\u2019s friends.' }
});
// "coas" always speaks as whoever is Army Chief now (hidden from dossier lists)
let CUR_CHIEF = 'grewal';
Object.defineProperty(CHARS, 'coas', { enumerable: false, configurable: true, get: () => ({ ...CHARS[CUR_CHIEF], r: 'Chief of Army Staff' }) });
Object.assign(CODEX, {
  'Defence': 'The Defence tab: the three services, border threats, deployments and procurement. South Block can carry out two of your orders each session.',
  'Lungpa Pass': 'A 5,200-metre pass on the disputed northern border with Hanlong. Whoever holds the ridge above it can see thirty kilometres into the other country.',
  'Kharovia': 'A former arms supplier of Avanti, today close to Hanlong. Its weapons are cheap and its friendship is conditional.',
  'Veer Seva': 'A short-service recruitment scheme: four-year tours, no pension for most. Cheaper and younger, and unpopular in the regiments.',
  'readiness': 'How quickly and how well a service can fight tomorrow: training, spares, fuel and morale. It decays unless it is paid for.',
  'Dandakaranya insurgency': 'A forty-year rebellion in the forests of Dandakaranya, fed by land seizures and mining. The state police cannot hold the forest.'
});

/* ---------- data ---------- */
export const SVC = { army: 'Army', navy: 'Navy', air: 'Air Force' };
export const SUP = {
  dom: { n: 'Domestic', l: 'Avanti Defence Works', d: 'Slower and dearer, but the money and the jobs stay at home. Can slip.' },
  cc: { n: 'The Concord', l: 'Concord consortium', d: 'Fast and modern. Pleases the Concord, angers Hanlong.' },
  kh: { n: 'Kharovia', l: 'Kharovian state arsenal', d: 'Cheapest. Kharovia is close to Hanlong; the Concord will notice.' }
};
// cost = total in lakh crore, t = sessions
export const PROJ = {
  jets: { n: 'Multirole fighter jets', e: 'new fighter jets', d: 'Two squadrons to replace fighters older than their pilots.', svc: 'air', m: 22, r: 6, sup: { dom: { cost: 1.2, t: 7, ind: 12 }, cc: { cost: 1.5, t: 4, ind: 3, fx: 'cc+10 hl-6' }, kh: { cost: 1.0, t: 5, ind: 2, fx: 'hl+5 cc-8' } } },
  subs: { n: 'Attack submarines', e: 'attack submarines', d: 'Two hunter-killer boats for the southern sea lanes.', svc: 'navy', m: 22, r: 6, sup: { dom: { cost: 1.0, t: 8, ind: 12 }, cc: { cost: 1.3, t: 5, ind: 3, fx: 'cc+8 hl-6' }, kh: { cost: 0.9, t: 5, ind: 2, fx: 'hl+4 cc-6' } } },
  roads: { n: 'Lungpa border roads', e: 'roads to Lungpa Pass', d: 'All-weather roads, a tunnel and forward airstrips in the high passes.', svc: 'army', m: 6, r: 8, on: 'mil.nb+10 old+2', note: 'Big edge in any fight at Lungpa', sup: { dom: { cost: 0.4, t: 4, ind: 6 } } },
  drones: { n: 'Armed drone fleet', e: 'an armed drone fleet', d: 'Long-endurance drones to watch the borders and the forest canopy.', svc: 'air', m: 10, r: 6, on: 'mil.dan+8', note: 'Edge against insurgents and at sea', sup: { dom: { cost: 0.35, t: 5, ind: 6 }, cc: { cost: 0.5, t: 3, ind: 1, fx: 'cc+5 hl-3' }, kh: { cost: 0.3, t: 3, ind: 1, fx: 'hl+3 cc-4' } } },
  rifles: { n: 'Rifle factory, Dandakaranya', e: 'a rifle factory in Dandakaranya', d: 'An indigenous rifle line in the forest belt: arms for the army, jobs for the state.', svc: 'army', m: 10, r: 3, on: 'st.dan+2 work+3 unemp-0.2 mil.dan+3', note: 'Jobs in Dandakaranya', sup: { dom: { cost: 0.25, t: 5, ind: 10 } } },
  shield: { n: 'Air defence shield', e: 'an air defence shield', d: 'Long-range radars and interceptors across the western frontier.', svc: 'air', m: 8, r: 8, on: 'mil.wb+10', note: 'Edge against Mehran missiles', sup: { dom: { cost: 0.7, t: 7, ind: 8 }, cc: { cost: 0.9, t: 4, ind: 2, fx: 'cc+6 hl-3' }, kh: { cost: 0.6, t: 4, ind: 1, fx: 'hl+3 cc-6' } } }
};
export const REC = {
  reg: { n: 'Regular service', d: 'Long careers and full pensions. The regiments\u2019 preference.', per: 'Pensions \u20b90.06 a session, morale +0.6 a session' },
  short: { n: 'Veer Seva, four-year tours', d: 'Most recruits serve four years, no pension. Cheaper, younger, resented in the regiments and in Panchnad.', per: 'Saves \u20b90.08 a session, army morale \u22121 a session', on: 'youth-5 farm-3 st.pan-1.5 @grewal-6 mil.civ-5' },
  big: { n: 'Mass recruitment drive', d: 'Two hundred thousand new jobs in uniform, with full pensions.', per: 'Costs \u20b90.15 a session, manpower +20k a session', on: 'youth+4 work+2 unemp-0.3 old+2' }
};
export const CHIEFS = {
  grewal: { t: 'proud', d: 'Proud and popular with the ranks. Takes slights personally.' },
  chauhan: { t: 'pro', d: 'A professional. Readiness up a little every session; no politics.' },
  rana: { t: 'loyal', d: 'A loyalist. Will never move against you, but the ranks see a courtier.' }
};
const POST = ['Thin', 'Normal', 'Reinforced'];

/* ---------- helpers ---------- */
const clamp = E.clamp;
const r1 = v => Math.round(v * 10) / 10;
const rnd = (G, salt) => { const x = Math.sin(G.seed * 12.9898 + G.turn * 78.233 + salt * 37.719) * 43758.5453; return x - Math.floor(x); };
const hash = s => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
export const eff = (G, s) => Math.round(G.mil.sv[s].r * 0.6 + G.mil.sv[s].m * 0.4);
export const avgMo = G => Math.round((G.mil.sv.army.mo * 0.5 + G.mil.sv.navy.mo * 0.2 + G.mil.sv.air.mo * 0.3));
export const avgEff = G => Math.round(eff(G, 'army') * 0.45 + eff(G, 'air') * 0.35 + eff(G, 'navy') * 0.2);
export const word = v => v >= 70 ? 'Strong' : v >= 58 ? 'Good' : v >= 45 ? 'Adequate' : v >= 32 ? 'Poor' : 'Hollow';
export const thrWord = v => v >= 75 ? 'Critical' : v >= 60 ? 'High' : v >= 45 ? 'Tense' : v >= 30 ? 'Watchful' : 'Quiet';
export const coupWord = v => v >= 60 ? 'Severe' : v >= 40 ? 'High' : v >= 25 ? 'Elevated' : v >= 10 ? 'Low' : 'Negligible';
export const postWord = v => POST[v];
export const sessLabel = t => turnInfo(t).label;
export const defMin = G => G.cabinet?.def;
// cost multiplier and slip chance from the Defence Minister
export const minMods = G => {
  const c = MINISTRIES.def.cands.find(x => x[0] === defMin(G));
  return { cost: defMin(G) === 'nair' ? 0.9 : 1, slip: c ? clamp(0.32 - (c[2] - 6) * 0.06, 0.1, 0.45) : 0.35 };
};
export const supCost = (G, k, s) => r1(PROJ[k].sup[s].cost * (s === 'dom' ? minMods(G).cost : 1) * (s === 'dom' ? 1 - Math.min(0.2, G.mil.ind / 400) : 1) * 10) / 10;

/* ---------- state ---------- */
const fresh = () => ({
  v: 1,
  sv: { army: { r: 58, m: 42, mo: 62 }, navy: { r: 55, m: 48, mo: 60 }, air: { r: 52, m: 36, mo: 58 } },
  man: 1380, rec: 'reg', proj: [], got: [], ind: 20,
  thr: { hl: 46, mh: 50 }, dep: { lungpa: 1, west: 1, him: 0, dan: 0 }, ins: 54,
  civ: 62, coup: 0, warn: 0, chief: 'grewal', mob: 0,
  used: 0, cap: 2, q: [], seen: {}, wins: 0, losses: 0, kia: 0, lost: 0, khEver: 0, log: []
});
export const init = G => {
  if (!G.mil) G.mil = fresh();
  const f = fresh();
  for (const k of Object.keys(f)) if (G.mil[k] === undefined) G.mil[k] = f[k];
  if (G.flags?.him_army) G.mil.dep.him = 1;
  CUR_CHIEF = G.mil.chief;
  sync(G);
};
// flags that scene text reads
export const sync = G => {
  const M = G.mil, F = G.flags;
  CUR_CHIEF = M.chief;
  for (const k of Object.keys(F)) if (k.startsWith('mil_') && !k.startsWith('mil_p_')) delete F[k];
  const set = (k, v) => { if (v) F[k] = 1; };
  for (const s of Object.keys(SVC)) { set(`mil_${s}_strong`, eff(G, s) >= 62); set(`mil_${s}_weak`, eff(G, s) < 45); }
  set('mil_strong', eff(G, 'army') >= 62); set('mil_weak', eff(G, 'army') < 45);
  for (const k of M.got) set('mil_' + k, 1);
  set('mil_kh', M.proj.some(p => p.sup === 'kh') || M.khEver);
  set('mil_lungpa_reinf', M.dep.lungpa === 2); set('mil_lungpa_thin', M.dep.lungpa === 0);
  set('mil_west_reinf', M.dep.west === 2);
  set('mil_dan_army', M.dep.dan); set('mil_mob', M.mob > 0); set('mil_short', M.rec === 'short');
  set('mil_chief_' + M.chief, 1); set('mil_lowciv', M.civ < 40);
};
const note = (G, s) => { G.mil.log.push({ t: G.turn, s }); E.log(G, s); };

/* ---------- running costs ---------- */
export const running = G => {
  const M = G.mil, rows = [];
  for (const p of M.proj) rows.push([PROJ[p.k].n + ' (' + SUP[p.sup].n + ')', -p.per]);
  if (M.rec === 'reg') rows.push(['Pensions, regular service', -0.06]);
  if (M.rec === 'short') rows.push(['Veer Seva savings', 0.08]);
  if (M.rec === 'big') rows.push(['Recruitment drive', -0.15]);
  if (M.dep.lungpa === 2) rows.push(['Reinforced at Lungpa', -0.05]);
  if (M.dep.west === 2) rows.push(['Reinforced on the western front', -0.05]);
  if (M.dep.him) rows.push(['Army in Himavat', -0.05]);
  if (M.dep.dan) rows.push(['Army in Dandakaranya', -0.05]);
  if (M.mob) rows.push(['Mobilisation', -0.2]);
  // wartime costs (war module): operations while fighting, pensions and rebuilding after
  const W = G.war;
  if (W?.at) rows.push(['War operations', -(0.25 + Object.values(W.at.fr).reduce((x, y) => x + y.post, 0) * 0.06 + (W.at.last?.strikes || 0) * 0.05)]);
  if (W?.after?.n > 0) rows.push(['War pensions and rebuilding', -W.after.c]);
  return rows.map(([l, v]) => [l, r1(v * 100) / 100]);
};
export const runTotal = G => Math.round(running(G).reduce((a, [, v]) => a + v, 0) * 100) / 100;

/* ---------- per-session update ---------- */
export const endSession = G => {
  const M = G.mil, def = G.budget?.def || 0, ch = CHIEFS[M.chief].t;
  // treasury
  if (!G.econ) G.m.treas = r1(G.m.treas + runTotal(G)); // with the economy module, fiscal() carries these costs
  // services
  for (const [s, S] of Object.entries(M.sv)) {
    S.r = clamp(S.r + (50 + def * 8 - S.r) * 0.1 - 0.5 + (S.mo - 55) * 0.04 + (ch === 'pro' ? 0.8 : 0) + (ch === 'loyal' ? -0.4 : 0) - (M.rec === 'big' && s === 'army' ? 0.5 : 0), 5, 100);
    S.m = clamp(S.m - 0.8 + def * 0.3, 5, 100);
    let tgt = 60 + def * 4 + (M.rec === 'reg' ? 3 : M.rec === 'short' && s === 'army' ? -8 : 0) + (ch === 'loyal' ? -4 : 0);
    if (s === 'army') tgt -= (M.dep.lungpa === 2 ? 3 : 0) + (M.dep.him ? 4 : 0) + (M.dep.dan ? 4 : 0) + (G.flags.emergency ? 6 : 0);
    if (s === 'army' && M.chief === 'grewal') tgt += (G.rel.grewal || 0) / 10;
    if (M.mob) tgt -= 5;
    S.mo = clamp(S.mo + (tgt - S.mo) * 0.15, 5, 100);
  }
  M.man = Math.round(M.man + (M.rec === 'big' ? 20 : M.rec === 'short' ? -5 : 0));
  // procurement
  const mm = minMods(G);
  for (const p of [...M.proj]) {
    if (p.sup === 'dom' && p.left > 1 && rnd(G, hash(p.k)) < mm.slip) { p.slip++; E.addNews(G, `${PROJ[p.k].n} delayed again`, `Avanti Defence Works blamed "supply-chain issues". Delivery slips to the ${sessLabel(G.turn + p.left)} session.`, 1); continue; }
    p.left--;
    if (p.left <= 0) deliver(G, p);
  }
  M.ind = clamp(M.ind + M.proj.filter(p => p.sup === 'dom').length * 1.5 - 0.5, 0, 100);
  // threats
  const deter = avgEff(G) + (M.mob ? 10 : 0);
  const n1 = (rnd(G, 11) - 0.5) * 4, n2 = (rnd(G, 12) - 0.5) * 4;
  M.thr.hl = clamp(M.thr.hl + 0.6 + (-(G.foreign.hl || 0)) / 40 - (deter - 55) / 8 - (M.dep.lungpa - 1) * 2.5 - (M.got.includes('roads') ? 1.5 : 0) - (G.flags.border_talks ? 1 : 0) + (45 - M.thr.hl) * 0.11 + n1, 5, 95);
  M.thr.mh = clamp(M.thr.mh + 0.2 + (-(G.foreign.mh || 0)) / 40 - (deter - 55) / 8 - (M.dep.west - 1) * 2.5 - (M.got.includes('shield') ? 1.5 : 0) + (G.flags.strike ? 1 : 0) + (G.flags.covert ? 0.5 : 0) + (45 - M.thr.mh) * 0.11 + n2, 5, 95);
  // insurgency
  M.ins = clamp(M.ins + 0.6 + (50 - M.ins) * 0.05 - (M.dep.dan ? 4 : 0) - (M.got.includes('drones') ? 1 : 0) - (G.budget?.pol || 0) * 1 + (G.m.unemp - 8) * 0.3 - (G.flags.dan_talks ? 1.5 : 0), 5, 95);
  if (M.dep.dan) E.applyFx(G, 'free-0.5 st.dan-0.3');
  if (M.dep.him) E.applyFx(G, 'stab+0.5 him+1');
  if (M.ins > 65) E.applyFx(G, 'stab-1 st.dan-0.5');
  if (M.thr.hl > 70 || M.thr.mh > 70) E.applyFx(G, 'stab-1 biz-1');
  // civil-military relations and coup risk
  const civT = 55 + def * 6 + (M.chief === 'grewal' ? (G.rel.grewal || 0) / 8 : M.chief === 'rana' ? 8 : 0) - (G.flags.emergency ? 10 : 0) - M.lost * 3 + (M.rec === 'short' ? -4 : 0);
  M.civ = clamp(M.civ + (civT - M.civ) * 0.15, 0, 100);
  const raw = (G.flags.emergency ? 20 : 0) + Math.max(0, 45 - M.civ) * 1.3 + Math.max(0, 45 - avgMo(G)) + (def <= -2 ? 8 : def === -1 ? 3 : 0) + (M.mob ? 4 : 0) + Math.max(0, 40 - avgEff(G)) * 0.8 + M.lost * 4
    + (G.m.stab < 35 ? 8 : 0) + (E.approval(G) < 35 ? 6 : 0) + (ch === 'proud' && (G.rel.grewal || 0) < -20 ? 8 : ch === 'pro' ? -10 : ch === 'loyal' ? -20 : 0);
  M.coup = Math.round(clamp(M.coup * 0.5 + raw * 0.5, 0, 100));
  M.lost = Math.max(0, r1(M.lost - 0.1));
  if (M.mob) { M.mob--; if (!M.mob) E.addNews(G, 'Mobilisation ends; troops return to barracks', 'Reservists were released after the stand-down order.', 1); }
  // headlines when things cross lines
  const H = M.hl || (M.hl = {});
  if (M.thr.hl >= 60 && !H.hl) { H.hl = 1; E.addNews(G, 'Hanlong build-up reported opposite Lungpa', 'Satellite images show new barracks and a helipad within ten kilometres of the pass.', 2); } else if (M.thr.hl < 50) H.hl = 0;
  if (M.thr.mh >= 60 && !H.mh) { H.mh = 1; E.addNews(G, 'Mehran moves strike corps towards the frontier', 'Mehran called it a "routine winter exercise".', 2); } else if (M.thr.mh < 50) H.mh = 0;
  if (M.ins >= 62 && !H.ins) { H.ins = 1; E.addNews(G, 'Rebels tighten grip on Dandakaranya forest', 'District officials say entire blocks no longer see a government official.', 2); } else if (M.ins < 52) H.ins = 0;
  sync(G);
};
const deliver = (G, p) => {
  const M = G.mil, P = PROJ[p.k], S = M.sv[P.svc];
  M.proj = M.proj.filter(x => x !== p); M.got.push(p.k);
  S.m = clamp(S.m + P.m, 0, 100); S.r = clamp(S.r + P.r, 0, 100); S.mo = clamp(S.mo + 4, 0, 100);
  if (P.on) E.applyFx(G, P.on);
  E.applyFx(G, 'old+2 mid+1');
  if (p.sup === 'dom') E.applyFx(G, 'work+2 biz+2');
  E.addNews(G, `${P.n} enter service`, `${SUP[p.sup].l} delivered ${p.slip ? `${p.slip} session${p.slip > 1 ? 's' : ''} late` : 'on schedule'}. The ${SVC[P.svc]} called it "a generational leap".`, 3);
  note(G, `${P.n} delivered by ${SUP[p.sup].l}.`);
};

/* ---------- crises ---------- */
const CRISES = [
  { id: 'mil_coup', pri: 100, when: G => G.mil.warn >= 2 && G.mil.coup >= 62, cd: 99 },
  { id: 'mil_warn2', pri: 90, when: G => G.mil.warn === 1 && G.mil.coup >= 48, cd: 99 },
  { id: 'mil_warn1', pri: 80, when: G => G.mil.warn === 0 && G.mil.coup >= 34, cd: 99 },
  { id: 'mil_funeral', pri: 60, when: G => G.flags.mil_p_kia, cd: 6 },
  { id: 'mil_lungpa', pri: 50, when: G => G.mil.thr.hl >= 60 && G.turn !== 4, cd: 6 },
  { id: 'mil_missile', pri: 45, when: G => G.mil.thr.mh >= 60 && G.turn !== 7, cd: 6 },
  { id: 'mil_ambush', pri: 40, when: G => G.mil.ins >= 60, cd: 5 },
  { id: 'mil_naval', pri: 30, when: G => G.turn >= 5 && G.mil.thr.hl >= 48 && rnd(G, 77) < 0.45, cd: 9 },
  { id: 'mil_heli', pri: 20, when: G => G.turn >= 4 && (eff(G, 'air') < 42 || G.flags.mil_kh || G.mil.sv.army.m < 36) && rnd(G, 91) < 0.35, cd: 12 }
];
export const startSession = G => {
  const M = G.mil;
  M.used = 0; M.q = [];
  if (G.turn > 1) G.m.gdp = r1(G.m.gdp + (M.ind - 20) * 0.004); // after the economy's step, so it is not overwritten
  for (const f of Object.keys(G.flags)) if (f.startsWith('mop_')) delete G.flags[f];
  if (G.turn < 3) { sync(G); return; }
  const last = Math.max(0, ...Object.values(M.seen));
  const ok = CRISES.filter(c => (G.turn - (M.seen[c.id] || -99)) >= c.cd && c.when(G) && (c.pri >= 60 || G.turn - last >= 2)).sort((a, b) => b.pri - a.pri);
  if (ok[0]) { M.q.push(ok[0].id); M.seen[ok[0].id] = G.turn; if (ok[0].id === 'mil_funeral') delete G.flags.mil_p_kia; if (ok[0].id === 'mil_warn1') M.warn = 1; if (ok[0].id === 'mil_warn2') M.warn = 2; }
  sync(G);
};
export const agenda = G => (G.mil?.q || []).map(id => E.STORY[id]).filter(Boolean);

// odds and outcomes of military gambles: key mil.op.<crisis>, value*100 = aggressiveness (3 bold, 2 measured)
const OPS = {
  lungpa: { svc: 'army', bonus: G => (G.mil.dep.lungpa - 1) * 0.08 + (G.mil.got.includes('roads') ? 0.12 : 0) + (G.flags.border_hold ? 0.06 : 0) + (eff(G, 'air') - 50) / 200,
    ok: 'stab+3 mid+3 youth+3 old+4 hl-8 mil.nb+22 mil.army.mo+6 mil.civ+4 @grewal+8', bad: 'stab-4 mid-4 youth-3 old-3 hl-3 mil.nb+4 mil.army.mo-6 mil.civ-3 @grewal-4 +lungpa_lost',
    news: { ok3: ['Avanti retakes Lungpa ridge', 'Troops cleared Point 5180 before dawn. Hanlong called the operation "a grave provocation".'], bad3: ['Assault on Lungpa ridge fails', 'The army lost men in a night attack. Hanlong still holds Point 5180.'], ok2: ['Line holds at Lungpa', 'Hanlong troops pulled back from the ridge after a night of firing.'], bad2: ['Hanlong digs in at Lungpa', 'Avanti troops held their posts but lost the ridge above them.'] }, kia: [4, 19] },
  missile: { svc: 'air', bonus: G => (G.mil.got.includes('shield') ? 0.2 : 0) + (G.mil.dep.west - 1) * 0.05,
    ok: 'stab+2 mid+3 old+3 mh-4 mil.wb+18 mil.air.mo+5', bad: 'stab-2 mid-3 old-2 mil.wb+4 mil.air.mo-5 @zoya-3',
    news: { ok3: ['Avanti answers Mehran with a test of its own', 'The missile flew 1,800 km and splashed down on target. Mehran asked for talks.'], bad3: ['Avanti missile breaks up over the sea', 'The failed test was filmed by fishermen. Mehran television ran it all night.'], ok2: ['Air defences on alert; Concord briefed', 'Mehran stood down its launch units within the week.'], bad2: ['Second Mehran missile flies unchallenged', 'Radars on the western coast failed to track the launch for nine minutes.'] } },
  naval: { svc: 'navy', bonus: G => (G.mil.got.includes('subs') ? 0.2 : 0) + (G.mil.got.includes('drones') ? 0.05 : 0),
    ok: 'stab+2 old+3 mid+2 tr.dsk+5 hl-4 mil.nb+8 mil.navy.mo+6', bad: 'stab-2 old-3 mid-3 tr.dsk-5 hl-2 mil.navy.mo-6 mil.navy.r-6',
    news: { ok3: ['Hanlong ships leave Avanti waters', 'The survey ship sailed north after three days shadowed by the Avanti navy.'], bad3: ['Collision at sea: Avanti frigate damaged', 'A Hanlong destroyer struck an Avanti frigate in the Dakshina zone. Nobody was killed.'], ok2: ['Concord carrier joins Avanti navy off Dakshina', 'Hanlong\u2019s ships left within a day of the carrier\u2019s arrival.'], bad2: ['Hanlong ships stay put despite Concord carrier', 'The joint patrol ended with the survey ship still at anchor.'] } },
  ambush: { svc: 'army', bonus: G => (G.mil.got.includes('drones') ? 0.15 : 0) + (G.mil.dep.dan ? 0.1 : 0) + (G.mil.got.includes('rifles') ? 0.03 : 0),
    ok: 'stab+3 old+2 mid+2 mil.dan+20 mil.army.mo+3', bad: 'stab-3 min-4 free-2 mil.dan+3 mil.army.mo-4 st.dan-1.5',
    news: { ok3: ['Army destroys rebel headquarters in Dandakaranya', 'The operation recovered the rifles taken at Sonhat. Rebel leaders fled south.'], bad3: ['Village burned during forest operation', 'Families in Sonhat district say soldiers set fire to their homes. The army denies it.'], ok2: ['Police operation clears Sonhat road', 'Drones and helicopters guided police units to two rebel camps.'], bad2: ['Second convoy ambushed in Dandakaranya', 'The rebels struck again a week after the police operation began.'] }, kia: [3, 14] },
  coup: { svc: 'army', bonus: G => G.mil.civ / 150 + (G.mil.chief === 'rana' ? 0.3 : 0) - 0.15, bonus2: G => E.approval(G) / 130 + G.m.free / 400 - 0.15,
    ok: 'stab-4 mil.civ+6', bad: 'stab-10', news: { ok3: ['Coup attempt fails; tanks return to barracks', 'Commanders loyal to the government refused to move. Several officers are under arrest.'], ok2: ['Coup attempt fails; tanks return to barracks', 'The Prime Minister\u2019s televised address was watched by ninety million.'], bad3: ['', ''], bad2: ['', ''] } }
};
export const odds = (G, op, agg) => {
  const O = OPS[op];
  const b = agg === 2 && O.bonus2 ? O.bonus2(G) : O.bonus(G);
  return clamp(0.35 + (eff(G, O.svc) - 50) / 60 + b + (G.mil.mob ? 0.1 : 0) + (agg === 2 ? 0.18 : 0), 0.08, 0.93);
};
const resolve = (G, op, agg) => {
  const O = OPS[op], M = G.mil;
  const win = rnd(G, hash(op) + agg) < odds(G, op, agg);
  for (const f of Object.keys(G.flags)) if (f.startsWith('mop_')) delete G.flags[f];
  G.flags[win ? 'mop_ok' : 'mop_bad'] = 1; G.flags['mop_' + (win ? 'ok' : 'bad') + agg] = 1;
  E.applyFx(G, win ? O.ok : O.bad, agg === 3 ? 1 : 0.6);
  const nw = O.news[(win ? 'ok' : 'bad') + agg];
  if (nw && nw[0]) E.addNews(G, nw[0], nw[1], 6);
  if (op !== 'coup') { if (win) M.wins++; else { M.losses++; M.lost++; } }
  if (O.kia) { const n = Math.round((win ? O.kia[0] : O.kia[1]) * (agg === 3 ? 1.4 : 0.8)); M.kia += n; G.flags.mil_p_kia = 1; }
  note(G, `${{ lungpa: 'Lungpa clash', missile: 'Mehran missile test', naval: 'Naval standoff', ambush: 'Sonhat ambush', coup: 'Coup attempt' }[op]}: ${win ? 'success' : 'failure'}.`);
  sync(G);
};

/* ---------- effect keys ---------- */
export const fx = (G, k, v) => {
  if (!k.startsWith('mil.') || !G.mil) return false;
  const M = G.mil, p = k.split('.');
  if (p[1] === 'op') { resolve(G, p[2], Math.round(v * 100)); return true; }
  if (p[1] === 'fall') { G.over = 'coup'; G.phase = 'milcoup'; return true; }
  if (p[1] === 'fire') { replaceChief(G, M.chief === 'chauhan' ? 'rana' : 'chauhan', true); return true; }
  if (p[1] === 'nb') M.thr.hl = clamp(M.thr.hl - v, 5, 95);
  else if (p[1] === 'wb') M.thr.mh = clamp(M.thr.mh - v, 5, 95);
  else if (p[1] === 'dan') M.ins = clamp(M.ins - v, 5, 95);
  else if (p[1] === 'civ') M.civ = clamp(M.civ + v, 0, 100);
  else if (p[1] === 'loyal') M.coup = clamp(M.coup - v, 0, 100);
  else if (p[1] === 'mob') M.mob = Math.max(M.mob, Math.round(v));
  else if (p[1] === 'r' || p[1] === 'mo' || p[1] === 'm') for (const s of Object.values(M.sv)) s[p[1]] = clamp(s[p[1]] + v, 0, 100);
  else if (SVC[p[1]]) M.sv[p[1]][p[2]] = clamp(M.sv[p[1]][p[2]] + v, 0, 100);
  else return false;
  return true;
};
const LBL = { 'mil.nb': 'Northern border', 'mil.wb': 'Western border', 'mil.dan': 'Forest security', 'mil.civ': 'Army trust', 'mil.loyal': 'Army loyalty', 'mil.fall': 'The Republic', 'mil.fire': 'Army Chief', 'mil.r': 'Readiness', 'mil.mo': 'Morale', 'mil.m': 'Modernisation', 'mil.op': 'Battle odds', 'mil.mob': 'Mobilisation' };
export const label = k => {
  if (!k.startsWith('mil.')) return null;
  const p = k.split('.');
  if (SVC[p[1]]) return `${SVC[p[1]]} ${{ r: 'readiness', mo: 'morale', m: 'kit' }[p[2]]}`;
  return LBL['mil.' + p[1]] || 'Armed forces';
};

/* ---------- player orders (from the Defence tab) ---------- */
export const canOrder = G => G.mil.used < G.mil.cap;
const spend = (G, pc, money) => { G.mil.used++; E.applyFx(G, `pc-${pc} treas-${money}`); };
export const ORD = {
  procure: (G, k, s) => {
    const c = supCost(G, k, s), t = PROJ[k].sup[s].t;
    spend(G, 1, 0);
    G.mil.proj.push({ k, sup: s, left: t, tot: t, per: Math.round(c / t * 100) / 100, cost: c, slip: 0, at: G.turn });
    if (PROJ[k].sup[s].fx) E.applyFx(G, PROJ[k].sup[s].fx);
    E.applyFx(G, s === 'dom' ? 'old+2 work+1' : 'old+1');
    if (s === 'kh') G.mil.khEver = 1;
    E.addNews(G, `Avanti signs \u20b9${c} lakh crore deal for ${PROJ[k].n.toLowerCase()}`, `The contract went to ${SUP[s].l}. First delivery is due in the ${sessLabel(G.turn + t)} session.`, 3);
    note(G, `Ordered ${PROJ[k].n} from ${SUP[s].l}.`);
  },
  cancel: (G, i) => {
    const p = G.mil.proj[i]; if (!p) return;
    G.mil.used++; G.mil.proj.splice(i, 1);
    E.applyFx(G, `old-3 mil.civ-4 ${p.sup === 'cc' ? 'cc-6' : p.sup === 'kh' ? 'hl-3' : 'work-2'}`);
    E.addNews(G, `Government cancels ${PROJ[p.k].n.toLowerCase()} contract`, 'The money already paid will not come back. The service chiefs were not consulted.', 3);
    note(G, `Cancelled ${PROJ[p.k].n}.`);
  },
  exercise: (G, kind) => {
    if (kind === 'joint') { spend(G, 1, 0.2); E.applyFx(G, 'mil.r+5 mil.mo+2 old+1'); E.addNews(G, 'Tri-service exercise "Agni Rekha" ends', 'Fifty thousand troops, two carriers and three hundred aircraft took part.', 1); }
    else { spend(G, 1, 0.1); E.applyFx(G, 'mil.navy.r+6 mil.air.r+3 cc+6 hl-5 mil.nb+3'); E.addNews(G, 'Avanti and Concord navies exercise together', 'Hanlong\u2019s foreign ministry warned against "bloc confrontation".', 2); }
    note(G, kind === 'joint' ? 'Ordered a tri-service exercise.' : 'Held naval exercises with the Concord.');
  },
  post: (G, front, lvl) => {
    const M = G.mil, old = M.dep[front];
    spend(G, 1, 0); M.dep[front] = lvl;
    const d = lvl - old, nb = front === 'lungpa';
    if (d > 0) E.applyFx(G, nb ? `hl-4 mil.nb+6 old+2 stab+1` : `mh-4 mil.wb+6 old+2 stab+1`);
    else E.applyFx(G, nb ? `hl+3 mil.nb-3 old-2 mil.civ-2` : `mh+3 mil.wb-3 old-2 mil.civ-2`);
    E.addNews(G, nb ? (d > 0 ? 'More troops sent to Lungpa' : 'Troops thinned out at Lungpa') : (d > 0 ? 'Western front reinforced' : 'Troops pulled back from the western front'), d > 0 ? 'The Defence Ministry called it "a precautionary step".' : 'The opposition accused the government of "lowering our guard".', 2);
    note(G, `${nb ? 'Lungpa' : 'Western front'} posture set to ${POST[lvl]}.`);
  },
  him: (G, on) => {
    spend(G, 1, 0); G.mil.dep.him = on ? 1 : 0;
    if (on) { G.flags.him_army = 1; E.applyFx(G, 'stab+3 him+4 free-2 min-3 old+2 @dawa-10 @grewal+5'); E.addNews(G, 'Army deployed across Himavat', 'Soldiers took over checkpoints from the state police.', 3); }
    else { delete G.flags.him_army; E.applyFx(G, 'him-4 stab-2 old-3 min+2 @dawa+8 @grewal-5 mil.civ-3'); E.addNews(G, 'Army withdraws from Himavat towns', 'Dawa Lhamo welcomed "a first step". Shekhawat called it surrender.', 3); }
    note(G, on ? 'Army deployed in Himavat.' : 'Army withdrawn from Himavat.');
  },
  dan: (G, on) => {
    spend(G, 1, 0); G.mil.dep.dan = on ? 1 : 0;
    if (on) { E.applyFx(G, 'mil.dan+6 stab+1 min-2 free-1 old+2'); E.addNews(G, 'Army moves into Dandakaranya forest', 'Four brigades will support police counter-insurgency operations.', 3); }
    else { E.applyFx(G, 'mil.dan-3 min+1 mil.civ+2'); E.addNews(G, 'Army hands Dandakaranya back to police', 'The soldiers leave behind new roads and old grievances.', 2); }
    note(G, on ? 'Army deployed in Dandakaranya.' : 'Army withdrawn from Dandakaranya.');
  },
  rec: (G, k) => {
    spend(G, 2, 0); G.mil.rec = k; if (REC[k].on) E.applyFx(G, REC[k].on);
    E.addNews(G, k === 'short' ? 'Government launches Veer Seva four-year army tours' : k === 'big' ? 'Army to recruit two lakh soldiers' : 'Government restores regular army recruitment', k === 'short' ? 'Protests broke out at recruitment rallies in Panchnad and Madhyadesh.' : k === 'big' ? 'Recruitment offices in Purvanchal saw queues around the block.' : 'Veterans\u2019 groups welcomed the decision.', 3);
    note(G, `Recruitment changed to ${REC[k].n}.`);
  },
  honour: G => { spend(G, 1, 0); E.applyFx(G, `mil.civ+8 old+3 ${G.mil.chief === 'grewal' ? '@grewal+12' : ''} mil.army.mo+2`); E.addNews(G, `Army Chief ${CHARS[G.mil.chief].n} decorated`, 'The Prime Minister pinned the medal himself at the Republic Day investiture.', 1); note(G, 'Decorated the Army Chief.'); },
  pay: G => { G.mil.paidT = G.turn; spend(G, 1, 0.3); E.applyFx(G, 'mil.mo+7 mil.civ+5 old+2 farm+1'); E.addNews(G, 'Arrears of the defence pay commission cleared', 'Fourteen lakh soldiers and veterans will be paid by Diwali.', 2); note(G, 'Cleared defence pay arrears.'); },
  replace: (G, id) => { spend(G, 2, 0); replaceChief(G, id, false); },
  mobilise: G => {
    spend(G, 2, 0.4); G.mil.mob = 2;
    E.applyFx(G, 'mil.r+12 mil.nb+10 mil.wb+10 hl-8 mh-8 stab+2 mid+2 gdp-0.2 biz-2');
    E.addNews(G, 'AVANTI MOBILISES', 'Reservists recalled, leave cancelled, trains requisitioned. Both neighbours put their forces on alert.', 6);
    note(G, 'Ordered general mobilisation.');
  }
};
function replaceChief(G, id, sudden) {
  const M = G.mil, old = M.chief;
  M.chief = id; CUR_CHIEF = id; M.coup = Math.round(M.coup * 0.3);
  E.applyFx(G, `mil.civ-${sudden ? 8 : 6} old-${id === 'rana' ? 0 : 4} mil.army.mo-3 ${id === 'rana' ? 'old+4 free-2 ref-3' : 'ref+3'}`);
  if (old === 'grewal') { G.rel.grewal = clamp((G.rel.grewal || 0) - 40, -100, 100); G.flags.mil_p_grewal_out = 1; }
  E.addNews(G, `${CHARS[old].n.replace(/^Gen\. |Lt\. Gen\. /, 'General ')} retired; ${CHARS[id].n} is new Army Chief`, old === 'grewal' ? 'Grewal left South Block without a farewell parade. Shekhawat called it "a political purge".' : 'The change was announced in a one-line statement.', 4);
  note(G, `${CHARS[id].n} appointed Army Chief.`);
  sync(G);
}

/* ---------- epilogue ---------- */
export const epilogue = (G, lines, res) => {
  const gone = G.over || !res || res.outcome === 'defeat' || res.outcome === 'none';
  const M = G.mil; if (!M) return;
  const got = M.got.map(k => PROJ[k].e);
  if (G.flags.lungpa_lost) lines.push('Point 5180 above Lungpa Pass flies Hanlong\u2019s flag now. Schoolbooks on both sides tell the story differently.');
  else if (M.seen.mil_lungpa && M.wins) lines.push('The ridge at Lungpa held. A memorial stone there carries the names of the men who held it.');
  if (got.length) lines.push(`Your government equipped the armed forces with ${got.length > 1 ? got.slice(0, -1).join(', ') + ' and ' + got[got.length - 1] : got[0]}${M.ind >= 40 ? ', much of it built in Avanti' : ''}.`);
  const ae = avgEff(G);
  lines.push(ae >= 62 ? 'The armed forces were sharper at the end of your term than at its start.' : ae >= 45 ? 'The armed forces at the end of your term were neither hollow nor ready, like most armies.' : gone ? 'Your successor inherited a hollow army: old kit, thin ranks and tired men.' : 'You begin your next term with a hollow army: old kit, thin ranks and tired men.');
  if (M.seen.mil_coup && G.over !== 'coup') lines.push('The night of the tanks is still not taught in schools. The officers who refused to move are.');
  if (M.chief !== 'grewal') lines.push(`${CHARS[M.chief].n} commanded the army in your last years. ${M.chief === 'rana' ? 'Loyal to you, people said, before they said loyal to Avanti.' : 'She kept the army out of politics, as she had promised.'}`);
  if (M.rec === 'short') lines.push('The Veer Seva scheme outlived your government. So did the resentment in Panchnad\u2019s villages.');
  if (M.kia > 0) lines.push(`${M.kia} soldiers died in the operations you ordered.`);
};

export const MIL = { id: 'military', init, endSession, startSession, agenda, fx, label, epilogue };
