// The neighbourhood: five neighbours on the map (Hanlong, Mehran, Tsenkar, Nadira, Velantra) and the Concord
// as a distant trading bloc. Relations live in G.foreign (effect keys hl, mh, cc, ts, nd, vl); everything else in G.world.
import { CHARS, CODEX } from './world.js';
import * as E from './engine.js';
import TXT from './diplo.txt';

E.loadStory(TXT);

const clamp = E.clamp;
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const rnd = (G, salt) => { const x = Math.sin(G.seed * 7.1373 + G.turn * 91.733 + salt * 13.17) * 43758.5453; return x - Math.floor(x); };

Object.assign(CODEX, {
  'Tsenkar': 'A Himalayan kingdom of seven hundred thousand people between Avanti and Hanlong. Its hydropower lights Saptagiri; its plateaus overlook both its neighbours.',
  'Nadira': 'The river-delta republic to the east of Gaudadesh. Garments, fish and a hundred and sixty million people on land that floods every year.',
  'Velantra': 'An island republic across the Pavalam Strait from Dakshina. Tea, tourism, a deep-water port and a great deal of debt to Hanlong.',
  'Pavalam Island': 'A rock of coral and a church in the Pavalam Strait, claimed by both Avanti and Velantra. Fishermen from both shores dry their nets on it.',
  'Vahini Waters Treaty': 'The 1962 treaty that shares the rivers of the west between Avanti and Mehran. It has survived three wars. It may not survive a fourth.',
  'Meghavati': 'The great river of the east. It runs through Gaudadesh, over the Kalindi barrage, and into Nadira\u2019s delta.',
  'Jade Road': 'Hanlong\u2019s lending programme for ports, railways and power lines across the region. Cheap money, long memories.',
  'Sershong plateau': 'A high pasture where Tsenkar, Hanlong and Avanti\u2019s Saptagiri almost meet. Whoever holds it looks down on Avanti\u2019s only road to the north-east.',
  'Siangma': 'A river that rises in Hanlong and falls through Saptagiri into the eastern plains. Hanlong is damming it.',
  'World': 'The World tab: Avanti\u2019s neighbours, trade, treaties and open quarrels. External Affairs can carry two initiatives a session.'
});

/* ---------- the countries ---------- */
// ex0/im0: Avanti's exports to / imports from them, lakh crore a session, at standard tariffs and neutral relations
export const C = {
  hl: { n: 'Hanlong', dir: 'North', ldr: 'lu', env: 'wei', reg: 'One-party state', econ: 'Five times Avanti\u2019s', ex0: 0.7, im0: 3.0, infW: 0.3,
    sells: 'electronics, machinery, solar panels, steel', buys: 'iron ore, cotton, medicines',
    wants: 'Avanti out of the Concord\u2019s camp, quiet on the passes, and its ports open to the Jade Road.',
    dn: 'hl+6 biz+2 mid+2 work-3 cc-2', up: 'hl-8 work+3 biz-2 mid-2 cc+2 old+1', fta: 'hl+12 biz+4 mid+3 work-6 farm-2 cc-6 ref+2 old-2', ftaMin: 15,
    sanx: 'biz-3 mid-2 work-1 cc+5' },
  mh: { n: 'Mehran', dir: 'West', ldr: 'qasimi', reg: 'Military-guided republic', econ: 'A fifth of Avanti\u2019s', ex0: 0.03, im0: 0.02, infW: 0.01,
    sells: 'dried fruit, cement, rock salt', buys: 'sugar, medicines, cotton yarn',
    wants: 'A say over Himavat, the western rivers flowing, and to be treated as an equal.',
    dn: 'mh+4 old-2 biz+1', up: 'mh-4 old+1', fta: 'mh+10 old-5 biz+1 min+1', ftaMin: 20, sanx: 'old+1' },
  ts: { n: 'Tsenkar', dir: 'North-east', ldr: 'jamyang', reg: 'Constitutional monarchy', econ: 'Tiny: hydropower and pilgrims', ex0: 0.09, im0: 0.07, infW: 0.01,
    sells: 'hydropower, cardamom, timber', buys: 'fuel, rice, cement, vehicles',
    wants: 'A buyer for its rivers, a friend against Hanlong\u2019s road-builders, and to be left alone.',
    dn: 'ts+5 biz+1', up: 'ts-6 work+1', fta: 'ts+10 biz+1', ftaMin: 15, sanx: 'stab-1 st.sap-1' },
  nd: { n: 'Nadira', dir: 'East', ldr: 'talukdar', reg: 'Parliamentary republic', econ: 'Half of Avanti\u2019s, and growing faster', ex0: 0.6, im0: 0.15, infW: 0.04,
    sells: 'garments, fish, jute goods', buys: 'cotton, power, onions, vehicles',
    wants: 'Its share of the Meghavati, an open market for its garments, and an end to the word "infiltrator".',
    dn: 'nd+6 mid+1 work-2 biz+1', up: 'nd-7 work+2 mid-1', fta: 'nd+12 biz+2 mid+1 work-4 st.gau-1', ftaMin: 20, sanx: 'biz-1 st.gau-1' },
  vl: { n: 'Velantra', dir: 'South, across the strait', ldr: 'dewapura', reg: 'Presidential republic', econ: 'A twentieth of Avanti\u2019s', ex0: 0.25, im0: 0.06, infW: 0.02,
    sells: 'tea, spices, rubber, coconut', buys: 'fuel, medicines, cars, rice',
    wants: 'Its fishing grounds, Pavalam Island, and money: from Avanti if possible, from Hanlong if not.',
    dn: 'vl+6 mid+1 farm-2 tr.dsk-2', up: 'vl-6 farm+2', fta: 'vl+12 farm-4 mid+1 biz+1 tr.dsk-3', ftaMin: 20, sanx: 'tr.dsk-2' },
  cc: { n: 'The Concord', dir: 'Distant, by sea', ldr: 'marsh', reg: 'Bloc of western democracies', econ: 'The world\u2019s largest market', ex0: 2.4, im0: 1.6, infW: 0.1, far: 1,
    sells: 'machinery, aircraft, dairy, wine', buys: 'software, medicines, textiles, cars',
    wants: 'A partner against Hanlong: a navy in the southern sea, a vote in the Assembly of Nations, its farmers in Avanti\u2019s markets.',
    dn: 'cc+6 biz+3 mid+1 farm-3 work-1 hl-2', up: 'cc-7 work+2 farm+2 biz-2', fta: 'cc+12 biz+5 mid+2 farm-6 tr.ksd-6 work-1 hl-5 ref+3', ftaMin: 20 }
};
export const NB = ['hl', 'mh', 'ts', 'nd', 'vl'];
export const ALL = [...NB, 'cc'];
const SMALL = ['ts', 'nd', 'vl'];
export const TARIFF = ['Low', 'Standard', 'High', 'Embargo'];
const TM = { ex: [1.2, 1, 0.82, 0], im: [1.3, 1, 0.72, 0], rate: [0.02, 0.08, 0.18, 0] };

// open quarrels: [country, short title, line]
export const ISS = {
  border: ['hl', 'The high passes', 'Two thousand kilometres of border nobody has ever agreed on. Patrols meet at Lungpa every week.'],
  deficit: ['hl', 'Trade deficit', 'Avanti buys four rupees from Hanlong for every one it sells. Cheap steel is closing mills in Dandakaranya.'],
  dam: ['hl', 'Dam on the Siangma', 'Hanlong is damming the river that waters Saptagiri, and shares no data on its flow.'],
  jadeport: ['hl', 'The Jade Road terms', 'Hanlong wants a port terminal in Saagarpur against its loans.'],
  militants: ['mh', 'Fighters crossing into Himavat', 'Armed men cross the western line before every winter. Mehran says it cannot stop them; Avanti says it will not.'],
  closed: ['mh', 'Closed border', 'No flights, no trains, no trade except through third countries.'],
  water: ['mh', 'The western rivers', 'Drought in Mehran has turned the Vahini treaty into a weapon in both capitals.'],
  hwater: ['nd', 'Sharing the Meghavati', 'The Kalindi barrage takes the river\u2019s summer flow for Gaudadesh. Nadira\u2019s delta turns salty.'],
  migrants: ['nd', 'Migrants in Gaudadesh', 'Millions have crossed over the decades. In Gaudadesh it is a vote bank; in Indrapur, a slogan.'],
  smuggling: ['nd', 'Smuggling on the eastern border', 'Cattle, gold and cough syrup cross the river at night, with border guards paid to look away.'],
  junta: ['nd', 'Military rule in Nadira', 'The army holds Nadira\u2019s capital and has promised elections "when conditions allow".'],
  fish: ['vl', 'Fishermen in the strait', 'Velantra\u2019s navy arrests Dakshina\u2019s trawlers for fishing its waters. Dakshina says the waters were theirs first.'],
  island: ['vl', 'Pavalam Island', 'A disputed rock in the strait, claimed by both, sacred to both shores\u2019 fishermen.'],
  debt: ['vl', 'Debt to Hanlong', 'Velantra owes Hanlong a third of its national income. Hanlong is patient, and wants its southern port.'],
  hlport: ['vl', 'Hanlong\u2019s port in Velantra', 'Hanlong survey ships now berth sixty miles from Dakshina\u2019s coast.'],
  rebels: ['ts', 'Saptagiri rebels in Tsenkar', 'Insurgent camps in Tsenkar\u2019s southern forests, a day\u2019s walk from Saptagiri.'],
  hydro: ['ts', 'The price of power', 'Tsenkar sells its hydropower to Avanti at a price fixed in 1998. It wants more.'],
  road: ['ts', 'Hanlong\u2019s road on the Sershong plateau', 'Hanlong\u2019s road crews are building towards the Sershong plateau, on land Tsenkar calls its own.'],
  align: ['cc', 'Choosing sides', 'The Concord wants Avanti in its camp against Hanlong, and says so in every meeting.']
};

// border and water treaties: req = minimum relation
export const TREATY = {
  hl: [
    { id: 'hl_border', n: 'Border peace and tranquillity agreement', d: 'Patrol rules, hotlines, and no new posts within ten kilometres of the line in the high passes. It settles nothing and calms everything.', req: -25, fx: 'hl+10 old-4 mid-1 cc-2 dip.calm.hl+20 pc-2 +border_talks', res: [], news: ['Avanti and Hanlong sign border peace agreement', 'Hotlines and patrol rules for the high passes. The RDP called it "a map drawn in Hanlong\u2019s ink".'] },
    { id: 'hl_dam', n: 'Siangma river data-sharing pact', d: 'Hanlong shares flood data from its dams; Avanti stops raising them abroad.', req: -35, need: 'dam', fx: 'hl+4 st.sap+1 min+1 dip.calm.hl+6 pc-1', res: ['dam'], news: ['Hanlong to share Siangma flood data', 'Saptagiri\u2019s flood warnings will now come from Hanlong\u2019s dams. Activists asked who will check them.'] }
  ],
  mh: [
    { id: 'mh_vahini', n: 'Vahini Waters Treaty', d: 'In force since 1962. Honour it to the letter and open talks on the drought, or suspend it and let the rivers speak.', fixed: 1 },
    { id: 'mh_cease', n: 'Ceasefire and border trade agreement', d: 'A ceasefire on the western line, two trade crossings and a bus service. Mehran must act against the camps.', req: -35, fx: 'mh+12 old-5 min+2 @shekhawat-6 dip.calm.mh+20 pc-2', res: ['closed'], news: ['Avanti and Mehran agree ceasefire, open border trade', 'Trucks will cross the western line for the first time in eleven years. Shekhawat called it "trade with terror".'] }
  ],
  ts: [
    { id: 'ts_friend', n: 'Treaty of friendship and mutual security', d: 'Avanti trains Tsenkar\u2019s army and guarantees its borders. Hanlong will read it as a line drawn on its map.', req: 30, fx: 'ts+12 hl-8 old+3 dip.sway.ts+20 dip.calm.hl-5 pc-2', res: [], news: ['Avanti and Tsenkar sign security treaty', 'The King said the treaty "protects a small country\u2019s right to be small". Hanlong summoned Avanti\u2019s ambassador.'] },
    { id: 'ts_hydro', n: 'Hydropower compact', d: 'A fair price for Tsenkar\u2019s power, paid by Avanti\u2019s treasury, and three new dams built by Avanti firms.', req: 10, fx: 'ts+10 treas-0.15 biz+2 st.sap+1 pc-1', res: ['hydro'], news: ['Avanti agrees to pay more for Tsenkar\u2019s power', 'The compact doubles the price Avanti pays for hydropower and funds three new dams in the kingdom.'] }
  ],
  nd: [
    { id: 'nd_water', n: 'Meghavati water-sharing treaty', d: 'A guaranteed share of the summer flow for Nadira. Gaudadesh\u2019s farmers will get less.', req: 10, fx: 'nd+14 st.gau-1.5 @ghosh-5 farm-1 dip.calm.nd+10 pc-2', res: ['hwater'], news: ['Meghavati treaty signed after thirty years', 'Nadira gets a guaranteed share of the summer flow. Gaudadesh\u2019s Chief Minister called it "a gift of our water".'] },
    { id: 'nd_border', n: 'Border management agreement', d: 'Joint patrols, a fenced river line and the return of documented migrants.', req: 0, fx: 'nd+6 mid+2 old+1 min-1 dip.calm.nd+10 pc-1', res: ['smuggling'], news: ['Avanti and Nadira agree joint border patrols', 'Smugglers on the Meghavati will face both countries\u2019 guards. Human-rights groups asked about the migrants.'] }
  ],
  vl: [
    { id: 'vl_fish', n: 'Joint fishing zone in the strait', d: 'Licensed fishing on both sides of the line, no arrests, a joint coastguard patrol.', req: 15, fx: 'vl+10 tr.dsk+6 @elango+6 work+1 dip.calm.vl+12 pc-2', res: ['fish'], news: ['Fishermen\u2019s truce in the Pavalam Strait', 'Licensed trawlers from Dakshina may fish Velantra\u2019s side of the line. Elango called it "the first good news from the sea in years".'] },
    { id: 'vl_island', n: 'Recognise Velantra\u2019s claim to Pavalam Island', d: 'Give up the rock, win the island republic. Dakshina will call it a betrayal.', req: 0, fx: 'vl+22 tr.dsk-12 @elango-12 old-4 mid-1 dip.sway.vl+15 pc-2', res: ['island'], news: ['Avanti cedes claim to Pavalam Island', 'Velantra celebrated. In Dakshina, fishermen burned the Prime Minister in effigy on the beach at Kadalvai.'] }
  ],
  cc: []
};

/* ---------- characters ---------- */
export const SHORT = { lu: 'Chairman Lu', qasimi: 'Qasimi', jamyang: 'the King', talukdar: 'Talukdar', sarwar: 'Sarwar', dewapura: 'Dewapura', halpe: 'Halpe', marsh: 'Marsh' };
export const PEOPLE = ['lu', 'qasimi', 'jamyang', 'talukdar', 'sarwar', 'dewapura', 'halpe', 'marsh'];

/* ---------- state ---------- */
const N0 = {
  hl: { is: ['border', 'deficit'], tr: [] },
  mh: { is: ['militants', 'closed'], tr: ['mh_vahini'] },
  ts: { is: ['rebels', 'hydro'], tr: [], lean: 40 },
  nd: { is: ['hwater', 'migrants', 'smuggling'], tr: [], lean: 10 },
  vl: { is: ['fish', 'island', 'debt'], tr: [], lean: -10 },
  cc: { is: ['align'], tr: [] }
};
const REL0 = { ts: 40, nd: 20, vl: 10 };
export function init(G) {
  for (const [k, v] of Object.entries(REL0)) if (!(k in G.foreign)) G.foreign[k] = v;
  const W = G.world || (G.world = {});
  W.n = W.n || {};
  for (const k of ALL) {
    const s = W.n[k] || (W.n[k] = {});
    const z = N0[k];
    if (s.t === undefined) s.t = 1;
    s.fta = s.fta || 0; s.aid = s.aid || 0;
    s.is = s.is || [...z.is]; s.tr = s.tr || [...z.tr];
    if (s.lean === undefined && z.lean !== undefined) s.lean = z.lean;
    s.sum = s.sum ?? -9; s.inc = s.inc || 0;
  }
  W.used = W.used || 0; W.cap = W.cap || 2;
  W.q = W.q || []; W.seen = W.seen || {}; W.log = W.log || [];
  W.jade = W.jade || null; W.cc = W.cc || {};
  if (!W.ten) refresh(G);
}

/* ---------- helpers that other modules may call ---------- */
export const rel = (G, k) => G.foreign[k] ?? 0;
export const relWord = v => v > 40 ? 'Ally' : v > 10 ? 'Friendly' : v > -20 ? 'Wary' : v > -50 ? 'Hostile' : 'Enemy';
export const leader = (G, k) => G.world?.n[k]?.ldr || C[k].ldr;
export const regime = (G, k) => G.world?.n[k]?.reg || C[k].reg;
// a war the war module reports with this country (read defensively; the war module owns wars)
export const atWar = (G, k) => {
  const w = G.war;
  if (G.flags?.['war_' + k] || G.flags?.['at_war_' + k]) return true;
  if (!w) return false;
  const a = w.at || w.active || w.cur || w.war; // war module: G.war.at = {foe, ...} while a war runs
  if (a && (a === k || a.foe === k || a.k === k || a.with === k) && !a.over && !a.ended) return true;
  if (w.on && w.on[k]) return true;
  if (w.at === k || w.foe === k) return !w.over;
  return false;
};
// war risk 0-100: the war module's number for Hanlong and Mehran if it has one, else the diplomatic tension
export const risk = (G, k) => {
  const w = G.war;
  const cands = [w?.risk?.[k], w?.thr?.[k], w?.[k]?.risk, G.mil?.thr?.[k]];
  const v = cands.find(x => typeof x === 'number' && isFinite(x));
  if (v !== undefined) return { v: Math.round(v), src: G.war ? 'South Block' : 'South Block threat estimate', mil: 1 };
  return { v: Math.round(G.world?.ten?.[k] ?? 30), src: 'External Affairs estimate', mil: 0 };
};
export const riskWord = v => v >= 70 ? 'Severe' : v >= 55 ? 'High' : v >= 40 ? 'Elevated' : v >= 25 ? 'Low' : 'Minimal';

/* ---------- trade ---------- */
const grow = G => 1 + (G.turn - 1) * 0.015;
export function trade(G, k) {
  const c = C[k], s = G.world.n[k], g = grow(G), war = atWar(G, k);
  const relM = 1 + rel(G, k) / 300, f = s.fta ? 1.1 : 1, tech = k === 'cc' && G.world.cc.tech ? 1.12 : 1;
  const ex = war ? 0 : c.ex0 * g * relM * TM.ex[s.t] * f * tech;
  const im = war ? 0 : c.im0 * g * TM.im[s.t] * f;
  return { ex: r2(ex), im: r2(im), rev: r2(im * TM.rate[s.t]), exB: c.ex0 * g, imB: c.im0 * g };
}
// growth delta (percentage points) from trade with the neighbourhood and the Concord, plus Hanlong's loans
export function tradeGdp(G) {
  if (!G.world) return 0;
  let d = 0;
  for (const k of ALL) { const t = trade(G, k); d += (t.ex - t.exB) * 0.35 + (t.im - t.imB) * 0.06; }
  if (G.world.jade && G.world.jade.left > 0) d += 0.12;
  return r2(clamp(d, -0.9, 0.7));
}
// treasury delta (lakh crore a session): tariff revenue above the baseline, minus credit lines and loan repayments
export function tradeTreas(G) {
  if (!G.world) return 0;
  let d = 0;
  for (const k of ALL) { const t = trade(G, k), s = G.world.n[k]; d += t.rev - t.imB * 0.08; if (s.aid > 0) d -= 0.1; }
  const J = G.world.jade;
  if (J && J.left <= 0 && J.pay > 0) d -= 0.08;
  return r2(d);
}
export function totals(G) {
  let ex = 0, im = 0;
  for (const k of ALL) { const t = trade(G, k); ex += t.ex; im += t.im; }
  return { ex: r2(ex), im: r2(im), bal: r2(ex - im), gdp: tradeGdp(G), treas: tradeTreas(G) };
}

/* ---------- tension, alignment and who sides with whom ---------- */
export function refresh(G) {
  const W = G.world;
  W.ten = W.ten || {}; W.side = W.side || {};
  for (const k of NB) {
    const s = W.n[k], r = rel(G, k);
    const base = k === 'hl' ? 42 : k === 'mh' ? 40 : 22;
    W.ten[k] = Math.round(clamp(base - r * 0.4 + s.is.length * 3 + (s.t === 3 ? 15 : s.t === 2 ? 5 : 0) + s.inc, 0, 100));
    W.side[k] = k === 'mh' ? 'hanlong' : k === 'hl' ? 'hanlong' : (s.lean ?? 0) > 25 && r > 0 ? 'avanti' : (s.lean ?? 0) < -25 ? 'hanlong' : 'neutral';
  }
  W.align = Math.round(clamp((rel(G, 'cc') - rel(G, 'hl')) / 2 + (W.cc.partner ? 15 : 0) - (W.jade ? 15 : 0), -100, 100));
}

/* ---------- effects owned by this module ---------- */
// dip.open.<k>±n  tariff steps (+ = more open);  dip.calm.<k>±n  incidents (+ = calmer)
// dip.sway.<k>±n  Avanti's sway in a small neighbour vs Hanlong;  dip.aid.<k>+n  credit line for n sessions
export function fx(G, k, v) {
  const m = /^dip\.(open|calm|sway|aid)\.(\w+)$/.exec(k);
  if (!m || !G.world?.n[m[2]]) return false;
  const s = G.world.n[m[2]];
  if (m[1] === 'open') { s.t = clamp(s.t - Math.round(v), 0, Math.max(2, s.t)); if (s.t > 0) s.fta = 0; if (s.t === 3) s.aid = 0; }
  else if (m[1] === 'calm') s.inc = clamp(s.inc - v, -20, 40);
  else if (m[1] === 'sway') s.lean = clamp((s.lean || 0) + v, -100, 100);
  else if (m[1] === 'aid') s.aid = Math.max(s.aid, Math.round(v));
  refresh(G);
  return true;
}
export function label(k) {
  if (C[k]) return C[k].n.replace(/^The /, '');
  const m = /^dip\.(open|calm|sway|aid)\.(\w+)$/.exec(k);
  if (!m || !C[m[2]]) return null;
  const n = C[m[2]].n.replace(/^The /, '');
  return { open: 'Trade with ' + n, calm: 'Calm with ' + n, sway: 'Sway in ' + n, aid: 'Credit line, ' + n }[m[1]];
}

/* ---------- initiatives ---------- */
const extMin = G => G.cabinet?.ext;
const sp = (G, k) => leader(G, k);
const nm = k => C[k].n;
const fxj = (...a) => a.filter(Boolean).join(' ');
// every option: {id, t, d, fx, dis, why, re: [[speaker, text]], news: [h, l], run(G)}
export function options(G, a, k) {
  const W = G.world, s = W.n[k], r = rel(G, k), war = atWar(G, k), L = sp(G, k), c = C[k];
  const o = [];
  const war_ = war ? 'Not while the guns are firing.' : '';
  if (a === 'mission') {
    const em = extMin(G), gain = 6 + (em === 'menon' ? 3 : 0) - (em === 'bajaj' && (k === 'hl' || k === 'mh') ? 2 : 0) - (r < -50 ? 3 : 0);
    const who = em === 'menon' ? 'Your Foreign Minister' : 'As your special envoy, she';
    o.push({ id: 'mend', t: 'Mend fences', d: `${who} spends a week in ${k === 'cc' ? 'the Concord\u2019s capitals' : nm(k) + '\u2019s capital'}: ministers, editors, old friends from her embassy years.`,
      fx: `${k}+${gain} dip.calm.${k}+8 @menon+2 pc-1`, dis: war, why: war_,
      re: [['menon', r < -30 ? `They received me, which is more than they did last year. I would not call it warmth. I would call it a door that is no longer locked.` : `It went well, Prime Minister. ${SHORT[L] ? SHORT[L].replace(/^the/, 'The') : 'Their leader'} asked after you by name, twice. In diplomacy that is practically an embrace.`]],
      news: [`Menon in ${nm(k).replace(/^The /, 'the ')} for talks`, `Kiran Menon spent five days in talks${r < -30 ? ' that one diplomat called "cold but useful"' : ' described by both sides as "warm and substantive"'}.`] });
    if (SMALL.includes(k)) o.push({ id: 'sway', t: 'Counter Hanlong\u2019s offers', d: `Menon meets ${nm(k)}\u2019s ministers one by one with Avanti\u2019s offers: scholarships, a power line, a hospital. Hanlong\u2019s envoy will hear about it.`,
      fx: `dip.sway.${k}+12 ${k}+2 hl-2 @menon+1 pc-1`, dis: war, why: war_, re: [['menon', `Hanlong has been there before us with cheaper money. But they do not send anyone who speaks the language. We do.`]], news: [`Avanti steps up courtship of ${nm(k)}`, `Diplomats say Indrapur is matching Hanlong offer for offer.`] });
    else if (k === 'cc') o.push({ id: 'market', t: 'Lobby for market access', d: 'Menon works the Concord\u2019s trade council for quotas on Avanti\u2019s textiles and medicines.', fx: 'cc+3 biz+2 work+1 pc-1', re: [['menon', 'They want our navy more than our shirts. But they will take the shirts to keep us talking.']], news: ['Concord eases quotas on Avanti textiles', 'A modest win for Saagarpur\u2019s exporters.'] });
    else o.push({ id: 'calm', t: 'Talk down the border', d: `Quiet meetings with ${nm(k)}\u2019s generals and diplomats to lower the temperature on the line.`,
      fx: `dip.calm.${k}+16 ${k}+2 old-1 @menon+1 pc-1`, dis: war, why: war_, re: [['menon', `Their generals want what ours want: to be home for the winter. I reminded them of that. Politely.`]], news: [`Avanti and ${nm(k)} agree to lower tensions`, 'Officials described "frank" talks on the border.'] });
  }
  if (a === 'trade') {
    const lock = s.t === 3 ? 'Embargo in force: lift it first.' : war ? war_ : '';
    const lbl = ['Cut tariffs', 'Standard tariffs', 'Raise tariffs'];
    for (const lv of [0, 1, 2]) if (lv !== s.t && !(s.fta && lv === 0)) {
      const down = lv < s.t;
      o.push({ id: 'tar' + lv, t: lbl[lv], d: down ? `Cheaper ${c.sells} for Avanti, more competition for Avanti\u2019s factories.` : `Protects Avanti\u2019s producers from ${c.sells}; prices rise and ${nm(k)} will answer in kind.`,
        fx: fxj(down ? c.dn : c.up, `dip.open.${k}${down ? '+' : '-'}${Math.abs(lv - s.t)} pc-1`), dis: !!lock, why: lock,
        re: [[k === 'cc' ? 'marsh' : (C[k].env || L), down ? `We welcome it, Prime Minister. Our exporters will be in Saagarpur by the end of the month.` : `We will study the measures carefully. And then, I expect, we will respond to them.`]],
        news: [`Avanti ${down ? 'cuts' : 'raises'} tariffs on ${nm(k).replace(/^The /, 'the ')}`, down ? `Importers welcomed the move. Unions warned of "a flood".` : `Unions welcomed the move. Importers warned of higher prices.`] });
    }
    if (!s.fta) o.push({ id: 'fta', t: 'Sign a free-trade agreement', d: `Tariffs to the floor, locked in by treaty. Trade with ${nm(k)} grows by a tenth on top. Needs relations of ${c.ftaMin} or better.`,
      fx: fxj(c.fta, 'pc-2'), dis: !!lock || r < c.ftaMin, why: lock || `Relations ${Math.round(r)}, need ${c.ftaMin}`, run: g => { g.world.n[k].fta = 1; g.world.n[k].t = 0; },
      re: [[k === 'cc' ? 'marsh' : L, `Then we have a market of a billion people, and you have ours. The negotiators will say it took ten years. We will say it took one afternoon.`], ['fin', `The unions will be at my door by Monday, Prime Minister. I will tell them it was your idea.`]],
      news: [`Avanti signs free-trade pact with ${nm(k).replace(/^The /, 'the ')}`, 'Business groups hailed "a generational opening". Farmers\u2019 and workers\u2019 unions called a day of protest.'] });
    else o.push({ id: 'unfta', t: 'Renegotiate the free-trade agreement', d: 'Pull the agreement back to standard tariffs. Protects Avanti\u2019s producers, at a cost to trust.',
      fx: fxj(c.up, `${k}-6 dip.open.${k}-1 pc-1`), dis: !!lock, why: lock, run: g => { g.world.n[k].fta = 0; g.world.n[k].t = 1; },
      re: [[k === 'cc' ? 'marsh' : L, `A treaty is a promise, Prime Minister. We will remember how long this one lasted.`]], news: [`Avanti reopens trade pact with ${nm(k).replace(/^The /, 'the ')}`, 'Tariffs go back to standard rates.'] });
  }
  if (a === 'aid') {
    if (k === 'mh') o.push({ id: 'relief', t: 'Humanitarian aid after the floods', d: 'Wheat, medicines and a field hospital through the frontier relief committees. Mehran\u2019s generals will take the photographs.', fx: 'mh+6 old-3 min+1 treas-0.1 pc-1', dis: war, why: war_,
      re: [['qasimi', 'We did not ask for it. We will not refuse it. Tell your Prime Minister that my soldiers carried the sacks themselves.']], news: ['Avanti sends flood relief to Mehran', 'The first aid convoy across the western line in a decade.'] });
    else {
      o.push({ id: 'grant', t: 'A grant: schools, roads and a hospital', d: `₹0.15 lakh crore, spent where ${nm(k)}\u2019s voters can see it.`, fx: `${k}+7 dip.sway.${k}+8 treas-0.15 pc-1`, dis: war, why: war_,
        re: [[L, `We will put Avanti\u2019s name on the hospital. Hanlong puts its name on bridges, but people remember who was there when their children were sick.`]], news: [`Avanti funds hospital and schools in ${nm(k)}`, 'A grant of fifteen thousand crore.'] });
      o.push({ id: 'credit', t: 'A credit line: ₹0.6 lakh crore over six sessions', d: `Cheaper than Hanlong\u2019s money, with fewer conditions. ₹0.1 lakh crore a session out of Avanti\u2019s treasury.`, fx: `${k}+12 dip.sway.${k}+16 dip.aid.${k}+6 hl-3 pc-1`, dis: war || s.aid > 0, why: s.aid > 0 ? `Running: ${s.aid} sessions left` : war_,
        re: [[L, `Six sessions, and at a rate Hanlong would laugh at. My finance minister will not believe it.`], ['wei', `Avanti is generous with its neighbours, Prime Minister. Generosity is expensive. We know.`]], news: [`Avanti opens credit line for ${nm(k)}`, 'Sixty thousand crore over two years, at a rate below Hanlong\u2019s.'] });
    }
  }
  if (a === 'sanc') {
    if (s.t < 2) o.push({ id: 'targ', t: 'Targeted sanctions', d: `Asset freezes on ${nm(k)}\u2019s ruling circle, high tariffs, no visas for its officials.`, fx: fxj(`${k}-12 old+2 mid+1 dip.calm.${k}-8 pc-1`), run: g => { g.world.n[k].t = 2; g.world.n[k].fta = 0; },
      re: [[C[k].env || L, `Sanctions are a message. We have received it. You will receive our reply.`]], news: [`Avanti imposes sanctions on ${nm(k)}`, 'The measures target the ruling circle\u2019s assets abroad.'] });
    if (s.t < 3) o.push({ id: 'emb', t: 'A full trade embargo', d: `All trade stops. ${k === 'hl' ? 'Hanlong sells Avanti three lakh crore a session: factories will run short and prices will climb.' : 'Avanti loses a market and some cheap imports.'}`, fx: fxj(`${k}-25 old+3 biz-2 dip.calm.${k}-15 pc-1`, c.sanx), run: g => { const x = g.world.n[k]; x.t = 3; x.fta = 0; x.aid = 0; },
      re: [[C[k].env || L, `You have closed a door that took forty years to open, Prime Minister. It will not open again for you.`], ['fin', k === 'hl' ? `Half our pharmaceutical inputs come from Hanlong, sir. I will find out how much we have in the warehouses.` : `It is a small market. The point is the message, I assume.`]], news: [`Avanti imposes trade embargo on ${nm(k)}`, 'Customs posts closed to all trade from midnight.'] });
    if (s.t >= 2) o.push({ id: 'lift', t: 'Lift the sanctions', d: 'Back to standard tariffs and normal visas.', fx: `${k}+8 old-2 biz+1 dip.calm.${k}+6 pc-1`, run: g => { g.world.n[k].t = 1; },
      re: [[L, `A wise decision. Let us both pretend it was a misunderstanding.`]], news: [`Avanti lifts sanctions on ${nm(k)}`, 'Trade resumes at standard tariffs.'] });
  }
  if (a === 'treaty') {
    for (const T of TREATY[k] || []) {
      if (T.fixed) {
        const susp = !!G.flags.dip_vahini_susp;
        if (!susp) {
          o.push({ id: 'vah_keep', t: 'Honour the Vahini treaty and open drought talks', d: 'Release the summer flow in full and offer a joint commission. Panchnad\u2019s farmers will say their water is going west.', fx: 'mh+8 farm-2 tr.ksd-3 @mahender-4 old-3 dip.calm.mh+10 pc-2', dis: war || G.world.cc.vah === G.turn, why: war ? war_ : 'Done this session', run: g => { g.world.cc.vah = g.turn; g.world.n.mh.is = g.world.n.mh.is.filter(i => i !== 'water'); },
            re: [['qasimi', 'A treaty honoured in a drought is worth ten signed in the rain. I will tell my officers so.'], ['mahender', 'The western canals were half empty last summer, Prime Minister. My farmers will want to know whose side you are on.']], news: ['Kashyap honours Vahini treaty in full', 'Avanti will release the summer flow and set up a joint drought commission.'] });
          o.push({ id: 'vah_susp', t: 'Suspend the Vahini Waters Treaty', d: 'The rivers rise in Avanti. Keep the water for Panchnad and let Mehran feel what its militants cost.', fx: 'mh-20 farm+3 tr.ksd+4 @mahender+5 old+4 mid+1 cc-3 dip.calm.mh-20 pc-2 +dip_vahini_susp', dis: war, why: war_, run: g => { g.world.n.mh.tr = g.world.n.mh.tr.filter(t => t !== 'mh_vahini'); if (!g.world.n.mh.is.includes('water')) g.world.n.mh.is.push('water'); },
            re: [['qasimi', 'Water is life, Prime Minister. To take it is an act of war. My generals will read it so, whatever your lawyers call it.'], ['mahender', 'Panchnad thanks you. I never thought I would hear a Prime Minister say it.']], news: ['AVANTI SUSPENDS VAHINI WATERS TREATY', 'The sixty-year-old treaty survived three wars. Mehran called the suspension "an act of aggression".'] });
        } else o.push({ id: 'vah_back', t: 'Restore the Vahini Waters Treaty', d: 'Back to the 1962 shares. Panchnad\u2019s farmers lose the extra water.', req: -80, fx: 'mh+12 farm-3 tr.ksd-4 old-3 dip.calm.mh+15 pc-2 -dip_vahini_susp', dis: war, why: war_, run: g => { const x = g.world.n.mh; if (!x.tr.includes('mh_vahini')) x.tr.push('mh_vahini'); },
          re: [['qasimi', 'The rivers will remember it, even if the newspapers do not.']], news: ['Vahini treaty restored', 'Avanti returns to the 1962 water shares.'] });
        continue;
      }
      if (s.tr.includes(T.id)) continue;
      if (T.need && !s.is.includes(T.need)) continue;
      o.push({ id: T.id, t: T.n, d: T.d, fx: T.fx, dis: war || r < T.req, why: war ? war_ : `Relations ${Math.round(r)}, need ${T.req}`, treaty: T,
        run: g => { const x = g.world.n[k]; x.tr.push(T.id); x.is = x.is.filter(i => !T.res.includes(i)); },
        re: [[L, k === 'hl' ? 'Lines on maps are the work of centuries, Prime Minister. Lines on paper, fortunately, take only an afternoon.' : `My people will hold you to every word of this, Prime Minister. So will I.`], ['menon', `The drafting took eleven months. The signing took four minutes. That is diplomacy.`]], news: T.news });
    }
  }
  if (a === 'jade') {
    const J = W.jadeDone;
    o.push({ id: 'join', t: 'Join the Jade Road', d: 'Hanlong lends ₹1.2 lakh crore for ports, freight rail and power lines: ₹0.4 lakh crore lands now, the projects add growth for six sessions, and repayments follow. The Concord will be furious.',
      fx: 'hl+15 cc-12 ts-4 biz+3 work+2 old+2 ref-3 free-1 treas+0.4 pc-2 +dip_jade', dis: !!J, why: 'Decided', run: g => { g.world.jade = { t: g.turn, left: 6, pay: 8 }; g.world.jadeDone = 'join'; },
      re: [['wei', 'A wise choice, Prime Minister. The first engineers arrive next month. They are very punctual.'], ['marsh', 'We had hoped Avanti would build its future with its friends. We will be watching what you build with Hanlong\u2019s.']], news: ['AVANTI JOINS HANLONG\u2019S JADE ROAD', 'Loans worth ₹1.2 lakh crore for ports, rail and power. The Concord said it was "deeply disappointed".'] });
    o.push({ id: 'refuse', t: 'Refuse the Jade Road loans', d: 'Build with Avanti\u2019s own money, or the Concord\u2019s. Hanlong will take it personally.', fx: 'hl-6 cc+6 old+1 ref+2 pc-1 +dip_jade_no', dis: !!J, why: 'Decided', run: g => { g.world.jadeDone = 'refuse'; },
      re: [['wei', 'A pity. The offer was made in friendship. Friendship, of course, can be offered only so many times.']], news: ['Avanti turns down Jade Road loans', 'Indrapur said it would "build on its own terms".'] });
  }
  if (a === 'ccdeal') {
    const D = W.cc;
    o.push({ id: 'partner', t: 'A strategic partnership', d: 'Joint naval patrols in the southern sea, shared intelligence on Hanlong, and Concord technology for Avanti\u2019s factories. Hanlong will treat Avanti as a member of the camp.', fx: 'cc+15 hl-12 mh-5 ts+3 old+3 ref+2 pop-2 dip.calm.hl-8 pc-2 +dip_cc_partner', dis: !!D.partner || r < 20, why: D.partner ? 'Signed' : `Relations ${Math.round(r)}, need 20`, run: g => { g.world.cc.partner = g.turn; g.world.n.cc.is = g.world.n.cc.is.filter(i => i !== 'align'); },
      re: [['marsh', 'Then we stand together, Prime Minister. My President will call you tonight. She is not a woman who calls often.'], ['wei', 'Avanti has chosen a side. It is a long way to the Concord, Prime Minister, and a short way to Hanlong.']], news: ['Avanti and the Concord sign strategic partnership', 'Naval patrols and intelligence sharing. Hanlong warned of "a new cold war in our region".'] });
    o.push({ id: 'tech', t: 'Chips and medicines investment compact', d: 'Concord firms build fabs and drug plants in Konkan and Dakshina; Avanti exports to the Concord grow by an eighth.', fx: 'cc+8 biz+3 youth+2 farm-1 hl-4 pc-1 +dip_cc_tech', dis: !!D.tech, why: 'Signed', run: g => { g.world.cc.tech = g.turn; },
      re: [['marsh', 'Three fabs by 2034. Our companies wanted Hanlong. We told them Avanti has courts.'], ['fin', 'Fifty thousand jobs, if they keep their word, sir. I will believe it when the cranes arrive.']], news: ['Concord chipmakers to build in Konkan', 'An investment compact brings three fabs and five drug plants.'] });
    o.push({ id: 'distance', t: 'Keep the Concord at arm\u2019s length', d: 'Non-alignment: decline the joint patrols for now, and tell Hanlong so.', fx: 'cc-8 hl+6 pop+2 old-1 pc-1', dis: D.dist === G.turn, why: 'Done this session', run: g => { g.world.cc.dist = g.turn; },
      re: [['marsh', 'Avanti\u2019s famous non-alignment. We have heard of it. We had hoped it was historical.']], news: ['Kashyap: "Avanti will not join any camp"', 'The Concord\u2019s envoy left the meeting early.'] });
  }
  return o;
}
// which initiatives a country card offers: [id, label, note, why-disabled]
export function menu(G, k) {
  const W = G.world, s = W.n[k], r = rel(G, k), left = W.cap - W.used, war = atWar(G, k);
  const busy = left <= 0 ? 'External Affairs is busy until next session.' : '';
  const sumWhy = war ? 'At war' : G.turn - s.sum < 3 ? `Last summit ${G.turn - s.sum === 0 ? 'this session' : (G.turn - s.sum) + ' sessions ago'}` : r < -65 ? 'They will not come' : G.m.pc < 2 ? 'Need 2 capital' : '';
  const m = [
    ['mission', 'Send Menon on a mission', '1 capital', busy || (G.m.pc < 1 ? 'Need 1 capital' : '')],
    ['summit', k === 'cc' ? 'Summit with the Concord' : `Invite ${SHORT[leader(G, k)] || CHARS[leader(G, k)]?.n} to a summit`, '2 capital', busy || sumWhy],
    ['trade', s.fta ? 'Trade agreement' : 'Tariffs and trade deals', '1\u20132 capital', busy || (G.m.pc < 1 ? 'Need 1 capital' : '')]
  ];
  if (SMALL.includes(k) || k === 'mh') m.push(['aid', 'Aid or a credit line', '1 capital, treasury', busy || (G.m.pc < 1 ? 'Need 1 capital' : '')]);
  if (k !== 'cc') m.push(['sanc', s.t >= 2 ? 'Sanctions in force' : 'Sanctions or embargo', '1 capital', busy || (r > 30 && s.t < 2 ? 'No case against a friend' : G.m.pc < 1 ? 'Need 1 capital' : '')]);
  if (k !== 'cc') m.push(['treaty', k === 'mh' ? 'Water and border treaties' : k === 'vl' ? 'Strait and island treaties' : k === 'hl' ? 'Border and river treaties' : k === 'nd' ? 'Water and border treaties' : 'Security and power treaties', '1\u20132 capital', busy || (G.m.pc < 1 ? 'Need 1 capital' : '')]);
  if (k === 'hl') m.push(['jade', W.jadeDone === 'join' ? 'Jade Road: joined' : W.jadeDone === 'refuse' ? 'Jade Road: refused' : 'Hanlong\u2019s Jade Road loans', '1\u20132 capital', W.jadeDone ? 'Decided' : busy]);
  if (k === 'cc') m.push(['ccdeal', 'Partnership deals', '1\u20132 capital', busy]);
  return m;
}
export function doOption(G, k, a, o) {
  const W = G.world;
  E.applyFx(G, o.fx);
  o.run?.(G);
  W.used++;
  if (o.news) E.addNews(G, o.news[0], o.news[1], a === 'jade' || a === 'ccdeal' || o.id === 'emb' || o.id === 'vah_susp' ? 3.5 : 2.2);
  const line = `${C[k].n}: ${o.t}.`;
  E.log(G, line);
  W.log.push({ t: G.turn, k, s: o.t });
  refresh(G);
}
export function startSummit(G, k) {
  const W = G.world;
  W.n[k].sum = G.turn; W.used++;
  E.applyFx(G, 'pc-2');
  E.log(G, `Summit with ${C[k].n}.`);
  W.log.push({ t: G.turn, k, s: 'Summit' });
  for (const x of ALL) delete G.flags['dsum_' + x];
  G.flags['dsum_' + k] = 1;
  if (G.done.includes('dip_sum_' + k)) G.done = G.done.filter(d => d !== 'dip_sum_' + k);
}

/* ---------- diplomacy events on the desk ---------- */
// fresh events: min turn, once or cooldown, and a condition
const EV = [
  { id: 'dip_smuggling', k: 'nd', min: 2, w: 1 },
  { id: 'dip_fishermen', k: 'vl', min: 2, w: 1.3 },
  { id: 'dip_refugees', k: 'nd', min: 3, w: 1.2 },
  { id: 'dip_dam', k: 'hl', min: 3, w: 1 },
  { id: 'dip_insurgents', k: 'ts', min: 3, w: 1 },
  { id: 'dip_trade', k: 'hl', min: 4, w: 1, when: G => G.world.n.hl.t < 3 && !atWar(G, 'hl') },
  { id: 'dip_mh_water', k: 'mh', min: 4, w: 1, when: G => !G.flags.dip_vahini_susp && !atWar(G, 'mh') },
  { id: 'dip_quake', k: 'ts', min: 4, w: 0.9 },
  { id: 'dip_coup', k: 'nd', min: 5, w: 1, when: G => rel(G, 'nd') < 40 || G.flags.dip_ref_push },
  { id: 'dip_mh_gesture', k: 'mh', min: 5, w: 0.9, when: G => rel(G, 'mh') > -60 && !G.flags.dip_vahini_susp && !atWar(G, 'mh') },
  { id: 'dip_vl_election', k: 'vl', min: 6, w: 1.4 },
  { id: 'dip_ts_road', k: 'ts', min: 6, w: 1.2, when: G => !atWar(G, 'hl') },
  { id: 'dip_cc_ask', k: 'cc', min: 6, w: 1 },
  { id: 'dip_vl_port', k: 'vl', min: 8, w: 1, when: G => (G.world.n.vl.lean ?? 0) < 30 }
];
// follow-ups: come back `gap` sessions after the event they follow
const FOLLOW = [
  { id: 'dip_ref_later', after: 'dip_refugees', gap: 3 },
  { id: 'dip_fish_after', after: 'dip_fishermen', gap: 2, when: G => G.flags.dip_fish_quiet || G.flags.dip_fish_tit },
  { id: 'dip_coup_after', after: 'dip_coup', gap: 3 },
  { id: 'dip_vl_result', after: 'dip_vl_election', gap: 1 },
  { id: 'dip_quake_after', after: 'dip_quake', gap: 3 },
  { id: 'dip_road_after', after: 'dip_ts_road', gap: 3 },
  { id: 'dip_jade_due', after: 'jade', gap: 4, when: G => G.world.jadeDone === 'join' }
];
export function startSession(G) {
  const W = G.world;
  W.used = 0; W.q = [];
  for (const x of ALL) delete G.flags['dsum_' + x];
  // a restored government in Nadira
  if (G.flags.dip_nd_restore && W.n.nd.ldr) {
    delete W.n.nd.ldr; delete W.n.nd.reg; delete G.flags.dip_nd_restore; G.flags.dip_nd_restored = 1;
    W.n.nd.is = W.n.nd.is.filter(i => i !== 'junta');
    E.addNews(G, 'Nadira votes; Talukdar returns to power', 'The army handed back the capital after an election that observers called "flawed but real". Roksana Talukdar thanked "friends who did not forget us".', 3);
  }
  if (G.turn < 2) return;
  const seenAt = id => id === 'jade' ? W.jade?.t : W.seen[id];
  const fol = FOLLOW.find(f => seenAt(f.after) !== undefined && W.seen[f.id] === undefined && G.turn - seenAt(f.after) >= f.gap && (!f.when || f.when(G)));
  if (fol) queue(G, fol.id);
  const last = Math.max(-9, ...EV.map(e => W.seen[e.id] ?? -9));
  const p = fol ? 0.3 : G.turn - last >= 2 ? 0.85 : 0.55;
  if (rnd(G, 5) < p) {
    const ok = EV.filter(e => W.seen[e.id] === undefined && G.turn >= e.min && (!e.when || e.when(G)) && !atWar(G, e.k));
    if (ok.length) {
      const tot = ok.reduce((a, e) => a + e.w, 0);
      let x = rnd(G, 9) * tot, pick = ok[0];
      for (const e of ok) { x -= e.w; if (x <= 0) { pick = e; break; } }
      queue(G, pick.id);
    }
  }
}
function queue(G, id) {
  const W = G.world;
  W.seen[id] = G.turn; W.q.push(id);
  // situations the event creates before you read it
  if (id === 'dip_coup') { W.n.nd.ldr = 'sarwar'; W.n.nd.reg = 'Military council'; W.n.nd.lean = (W.n.nd.lean || 0) - 10; if (!W.n.nd.is.includes('junta')) W.n.nd.is.push('junta'); G.flags.dip_nd_coup = 1; E.addNews(G, 'ARMY SEIZES POWER IN NADIRA', 'Tanks surrounded parliament overnight. Prime Minister Roksana Talukdar is under house arrest.', 4); }
  if (id === 'dip_dam' && !W.n.hl.is.includes('dam')) W.n.hl.is.push('dam');
  if (id === 'dip_ts_road' && !W.n.ts.is.includes('road')) W.n.ts.is.push('road');
  if (id === 'dip_mh_water' && !W.n.mh.is.includes('water')) W.n.mh.is.push('water');
  if (id === 'dip_jade_due' && !W.n.hl.is.includes('jadeport')) W.n.hl.is.push('jadeport');
  if (id === 'dip_vl_result') {
    const s = W.n.vl;
    const pw = clamp(0.5 + (s.lean || 0) / 160 + (G.flags.dip_vl_fund ? 0.15 : 0) + (G.flags.dip_vl_credit ? 0.12 : 0) + (rel(G, 'vl') - 10) / 300, 0.1, 0.9);
    const win = rnd(G, 21) < pw;
    G.flags[win ? 'dip_vl_dew' : 'dip_vl_halpe'] = 1;
    if (!win) { s.ldr = 'halpe'; s.lean = clamp((s.lean || 0) - 25, -100, 100); }
    else s.lean = clamp((s.lean || 0) + 8, -100, 100);
    if (G.flags.dip_vl_fund && rnd(G, 23) < 0.45) G.flags.dip_vl_caught = 1;
    E.addNews(G, win ? 'Dewapura re-elected in Velantra' : 'Halpe wins Velantra presidency', win ? 'The incumbent won a second term on a promise of "friends on every shore".' : 'The challenger campaigned on Hanlong\u2019s money and Avanti\u2019s fishermen. She won by four points.', 3);
  }
  if (id === 'dip_quake') { E.addNews(G, 'Earthquake devastates Tsenkar', 'A 7.4 tremor struck the kingdom\u2019s central valleys. Hundreds are feared dead.', 3); }
  refresh(G);
}
export const agenda = G => (G.world?.q || []).map(id => E.STORY[id]).filter(Boolean);

/* ---------- the session step ---------- */
export function endSession(G) {
  const W = G.world;
  // without the economy module, apply trade to growth and the treasury here (with it, econ reads tradeGdp/tradeTreas)
  if (!G.econ) { G.m.gdp = r1(clamp(G.m.gdp + tradeGdp(G) * 0.45, -4, 11)); G.m.treas = r1(G.m.treas + tradeTreas(G)); }
  // prices: losing cheap imports pushes inflation up
  let inf = 0;
  for (const k of ALL) { const t = trade(G, k); inf += (t.imB - t.im) / Math.max(0.01, t.imB) * C[k].infW; }
  if (Math.abs(inf) > 0.01) G.m.inf = r1(clamp(G.m.inf + inf, 0.5, 15));
  // record the session's trade
  for (const k of ALL) { const t = trade(G, k), s = W.n[k]; s.ex = t.ex; s.im = t.im; }
  W.last = { t: G.turn, ...totals(G) };
  // credit lines and loans run down
  for (const k of ALL) if (W.n[k].aid > 0) W.n[k].aid--;
  if (W.jade) { if (W.jade.left > 0) W.jade.left--; else if (W.jade.pay > 0) W.jade.pay--; }
  // drift: small neighbours warm towards whoever pays; Hanlong buys sway where Avanti is absent
  for (const k of SMALL) {
    const s = W.n[k];
    s.lean = clamp((s.lean || 0) - 1.5 + (s.aid > 0 ? 2 : 0) + (rel(G, k) - 20) * 0.04, -100, 100);
  }
  for (const k of NB) { const s = W.n[k]; s.inc = r1(s.inc * 0.6); }
  // relations drift a little towards their resting point; Hanlong cools as Avanti warms to the Concord
  const rest = { hl: -10 - Math.max(0, rel(G, 'cc') - 30) * 0.2, mh: -40, ts: 35, nd: 15, vl: 5, cc: 15 - Math.max(0, rel(G, 'hl') - 10) * 0.2 };
  for (const k of ALL) G.foreign[k] = Math.round(clamp(rel(G, k) + (rest[k] - rel(G, k)) * 0.06, -100, 100));
  // a neighbour under embargo unsettles the border districts
  if (W.n.hl.t === 3 || W.n.mh.t === 3) E.applyFx(G, 'stab-0.5');
  // headlines
  const H = W.hl || (W.hl = {});
  const bal = trade(G, 'hl');
  if (bal.im - bal.ex > 2.6 && !H.def) { H.def = 1; E.addNews(G, 'Trade deficit with Hanlong hits record', `Avanti bought ₹${bal.im} lakh crore of Hanlong\u2019s goods this session and sold ₹${bal.ex} lakh crore back.`, 1.4); }
  refresh(G);
}

/* ---------- epilogue ---------- */
export function epilogue(G, lines) {
  if (!G.world) return;
  const best = NB.reduce((a, k) => rel(G, k) > rel(G, a) ? k : a, 'ts'), worst = NB.reduce((a, k) => rel(G, k) < rel(G, a) ? k : a, 'mh');
  const W = G.world;
  const bits = [];
  if (W.jadeDone === 'join') bits.push('Hanlong\u2019s Jade Road ran through Avanti\u2019s ports, and its loans through Avanti\u2019s budgets');
  else if (W.cc.partner) bits.push('Avanti sailed with the Concord\u2019s navies in the southern sea');
  if (G.flags.dip_vahini_susp) bits.push('the Vahini treaty, which outlived three wars, did not outlive you');
  lines.push(`Abroad, ${C[best].n} ${rel(G, best) > 40 ? 'counted Avanti as its closest friend' : 'was the warmest of the neighbours'}, and ${C[worst].n} ${rel(G, worst) < -50 ? 'its bitterest enemy' : 'the coldest'}${bits.length ? '; ' + bits.join('; ') : ''}.`);
}

// music: the diplomatic crises get the tense score
const TENSE = /^dip_(coup|ts_road|refugees|mh_water|vl_port|dam|insurgents|jade_due)$/;
export const mood = (G, ui) => ui?.scene && TENSE.test(ui.scene.id || '') ? 'tense' : null;

export const WORLD = { id: 'world', init, endSession, startSession, agenda, fx, label, epilogue, mood, tradeGdp, tradeTreas };
