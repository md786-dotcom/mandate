// President's Rule: a Governor's report, the Cabinet, the President, Parliament, the Supreme Court,
// central rule session by session, and the way out (fresh elections or a restored government).
// State: G.prule[st] = the live case in a state (other modules may read it; see `under`), G.prmeta = history.
// Screens are in prule_ui.jsx. Story text for the governing files is in prule.txt.
import * as E from './engine.js';
import { CHARS, PARTIES, STATES, SORDER, CODEX, STATE_POLLS, turnInfo } from './world.js';
import { MODS } from './registry.js';
import * as X from './elections.js';
import PR_TXT from './prule.txt';

E.loadStory(PR_TXT);

const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
const nm = id => CHARS[id]?.n || id;

/* ---------- the people of Raj Bhavan ---------- */
export const CAPS = { mad: 'Tungaraghat', pur: 'Pataliganj', dak: 'Tungaikottai', kon: 'Saagarpur', gau: 'Kolighat', dan: 'Sargunagar', mar: 'Marugarh', sau: 'Bhadrapattan', pan: 'Panchnagar', sam: 'Kayalpuram', sap: 'Tlangpui', him: 'Kherpa', ind: 'Indrapur' };
const GOVS = {
  mad: ['Satyavrat Mishra', 'A former JPP minister, sent to Raj Bhavan to retire in comfort. Has not retired.', 'm 2 bald w 0 rect kurta #e2dccb 0 o'],
  pur: ['Kishore Lal Ahuja', 'A former RDP member of Parliament. Still dines with his old party.', 'm 3 recede g mou 0 jacket #5a4a3a cap o'],
  dak: ['Justice (retd) A. Rangarajan', 'A retired judge who reads every file twice and signs half of them.', 'm 4 bald w 0 rd jacket #2f3540 0 o'],
  kon: ['Meera Kulkarni', 'A former ambassador. Writes her reports like cables.', 'f 2 bun g 0 rect sari #4a3b5c bindi o'],
  gau: ['Pradyot Sen', 'A former intelligence chief. Speaks little and notes everything.', 'm 1 short g 0 rect suit #2b2b30 0 o'],
  dan: ['Lt. Gen. (retd) J. S. Bhullar', 'Commanded the counter-insurgency grid in the forests for six years.', 'm 3 short w full 0 suit #3a3f33 0 o'],
  mar: ['Bhanwar Lal Sankhla', 'A desert-state veteran of three parties and four Governors\u2019 houses.', 'm 3 short w mou 0 kurta #d8cfb8 0 o'],
  sau: ['Hemant Joshi', 'A former RDP organiser, careful in public, less so at dinner.', 'm 2 side s mou rd jacket #4a3a2a 0 o'],
  pan: ['Air Marshal (retd) Gurcharan Dhillon', 'Flew in two wars. Disapproves of politicians as a class.', 'm 3 short w full 0 suit #2c3440 0 o'],
  sam: ['Dr. Thomas Varghese', 'An economist with a weakness for long reports and short tempers.', 'm 2 recede g 0 rd shirt #e8e8e8 0 o'],
  sap: ['Lalthan Zama', 'A hill-state civil servant, the first from Saptagiri to hold the post.', 'm 2 short k 0 0 jacket #3b4a3a 0 m'],
  him: ['Rajeshwar Kaul', 'A former Home Secretary. Believes in curfews, politely.', 'm 1 recede w 0 rect suit #262a30 0 o'],
  ind: ['Anil Bakshi', 'Lieutenant Governor of the capital. Answers to the Home Ministry, and says so.', 'm 2 short g 0 rect suit #30323a 0 o']
};
for (const [st, [n, bio, p]] of Object.entries(GOVS)) CHARS['gov_' + st] = { n, r: st === 'ind' ? 'Lieutenant Governor of Indrapur' : `Governor of ${STATES[st].name}`, p, bio };
const ADVS = [['pradv1', 'R. K. Sinha', 'm 2 recede g 0 rect suit #3a3a40 0 m'], ['pradv2', 'Usha Nambiar', 'f 2 bun k 0 rect sari #3d4a5a 0 m'], ['pradv3', 'Farid Ansari', 'm 2 short s trim half jacket #3b3a33 0 m']];
for (const [id, n, p] of ADVS) CHARS[id] = { n, r: 'Adviser to the Governor', p, bio: 'A senior civil servant sent from Indrapur to run a state under President\u2019s Rule.' };

// sitting Chief Ministers who are not in the cast (names agree with the states module's profiles)
const CM_FALL = { mad: { rdp: 'Devendra Nath Shastri', bnp: 'Ramkali Devi' }, pur: { rdp: 'Kameshwar Rai' }, dak: { jpp: 'R. Thirumalai', rdp: 'S. Venugopal' }, kon: { jpp: 'Vasant Deshmane', rdp: 'Madhukar Ratnaparkhi' }, gau: { lm: 'Swapna Haldar', jpp: 'Debashis Raha', rdp: 'Tapan Ghatak' }, dan: { jpp: 'Ramdayal Netam', rdp: 'Prakash Sood', lm: 'Phulmani Kujur' }, mar: { rdp: 'Raghuvir Singh Chandawat', jpp: 'Kamala Sethi' }, sau: { rdp: 'Navinchandra Joshipura', jpp: 'Hetal Mankad' }, pan: { ksd: 'Harbans Kaur Sekhon', jpp: 'Amarjit Singh Virk', rdp: 'Rakesh Anand' }, sam: { lm: 'E. P. Sasidharan', jpp: 'Mariamma Kurian' }, sap: { jpp: 'Zorin Kemlo', rdp: 'Hemanta Saikia' }, him: { hpf: 'Pema Ongdi', jpp: 'Tashi Rana', rdp: 'Ashok Raina' }, ind: { jpp: 'Ritu Malhotra', rdp: 'Satish Khurana' } };
const CM_CAST = { pur: { bnp: 'savitri', jpp: 'pal' }, dak: { dsk: 'elango' }, mad: { jpp: 'yadav' } };
export const LEADX = { rdp: 'shekhawat', lm: 'ghosh', dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa' };
export const cmOf = (G, st) => {
  const p = G.gov[st];
  for (const m of MODS) if (m.cmOf) { try { const c = m.cmOf(G, st); if (c?.n) return { id: c.id && CHARS[c.id] ? c.id : null, n: c.n, p }; } catch { } }
  if (p === 'jpp' && G.el?.cms?.[st] && CHARS[G.el.cms[st]]) return { id: G.el.cms[st], n: CHARS[G.el.cms[st]].n, p };
  const own = CM_CAST[st]?.[p];
  if (own) return { id: own, n: CHARS[own].n, p };
  return { id: null, n: CM_FALL[st]?.[p] || `the ${PARTIES[p]?.short || 'state'} Chief Minister`, p };
};

/* ---------- reading the case ---------- */
export const NO = G => !!G.flags.no_prule;
export const STAGES = { report: 'Governor\u2019s report', floor: 'Floor test', president: 'With the President', parl: 'Awaiting Parliament', rule: 'Central rule', poll: 'Elections called' };
export const TRACK = [['report', 'Report'], ['cabinet', 'Cabinet'], ['president', 'President'], ['parl', 'Parliament'], ['rule', 'Central rule'], ['exit', 'Exit']];
// a state is under President's Rule once the proclamation is signed, until the case closes
export const under = (G, st) => ['parl', 'rule', 'poll'].includes(G.prule?.[st]?.stage);
export const cases = G => Object.values(G.prule || {});
export const REASONS = {
  maj: { t: 'Loss of majority', base: 55, un: 35 },
  riot: { t: 'Breakdown of law and order', base: 62, un: 70 },
  insurg: { t: 'Armed insurgency', base: 70, un: 74 },
  defy: { t: 'Defiance of the Union', base: 38, un: 40 },
  req: { t: 'Report requested by the Centre', base: 24, un: 42 }
};
export const meritLabel = m => m >= 70 ? 'A strong case' : m >= 55 ? 'Defensible' : m >= 40 ? 'Thin' : 'Partisan';
export const unrestLabel = u => u >= 70 ? 'Burning' : u >= 50 ? 'Tense' : u >= 30 ? 'Uneasy' : 'Calm';
export const moodLabel = s => s >= 15 ? 'Accepting' : s >= 0 ? 'Grudging' : s >= -15 ? 'Resentful' : 'Hostile';
export const sessionsLeft = (G, c) => c.ends ? Math.max(0, c.ends - G.turn) : null;
const partner = (G, p) => G.coalition.includes(p) && p !== 'jpp';
const leadOf = c => LEADX[c.party] || null;
const leadFx = (c, v) => { const ids = [...new Set([leadOf(c), c.cmId].filter(Boolean))]; return ids.map(i => `@${i}${v >= 0 ? '+' : ''}${v}`).join(' '); };
const lastTurn = G => (G.term === 2 ? 30 : 15);

// how much a real breakdown there is: drives the President, the Court and Parliament
export const merits = (G, c) => {
  let m = REASONS[c.reason].base + (c.sev || 0);
  m += c.party === 'jpp' ? 12 : partner(G, c.party) ? -4 : -6;
  m -= (G.prmeta?.misuse || 0) * 6;
  if (c.reason === 'maj' && !c.floorDone) m -= 22;      // Mallappa: the floor of the House first
  if (c.floorLost) m = Math.max(m, 74);
  return Math.round(cl(m + (c.mAdj || 0), 3, 97));
};
// the President's mood: sign, ask questions, or return it
export const boseView = (G, c) => {
  const s = merits(G, c) + (G.rel.bose || 0) * 0.25 - (G.prmeta?.misuse || 0) * 7 - (G.prmeta?.returned || 0) * 3 + (G.flags.emergency ? 15 : 0) + (c.bose?.asked ? 6 : 0);
  return s >= 60 ? 'sign' : s >= 38 ? 'ask' : 'return';
};
export const courtRisk = (G, c) => {
  const indep = cl((G.m.free + (G.flags.court_packed ? -35 : 0) + (G.rel.cj || 0) * 0.15) / 90, 0.15, 1.1);
  const base = cl((64 - merits(G, c)) / 50, 0.04, 0.92) + (G.prmeta?.misuse || 0) * 0.05;
  return cl(base * indep * (c.court?.mult || 1), 0.02, 0.95);
};
// the statutory resolution approving (or extending) the proclamation, for E.tally
export const resolution = (G, c, ext = 0) => {
  const m = merits(G, c), S = STATES[c.st];
  const ovr = {};
  for (const p of Object.keys(PARTIES)) if (p !== 'jpp' && p !== 'nom') ovr[p] = (m - 50) / 22 - ext * 0.5;
  for (const p of ['dsk', 'ksd', 'bnp']) if (m < 70) ovr[p] -= p === 'dsk' ? 1.2 : 0.8;   // the regional parties fear the precedent
  ovr.lm -= 1; ovr.hpf -= 1.5; ovr.rdp += 0.5;
  if (c.party !== 'jpp') ovr[c.party] = -4;
  if (c.tabled) for (const p of Object.keys(ovr)) if (p !== c.party) ovr[p] += m >= 55 ? 0.4 : -0.3;
  return { id: 'pr_' + c.st, t: ext ? `Resolution extending President\u2019s Rule in ${S.name}` : `Resolution approving the Proclamation in respect of ${S.name}`, pos: [0, 0.1, 0.55], ovr, fx: '' };
};
export const assembly = (G, st) => { const N = X.ASM[st] || 100; return { N, maj: Math.floor(N / 2) + 1 }; };

/* ---------- opening a case ---------- */
const pickAdv = (G, st) => ADVS[Math.floor(X.rnd(G, 'adv' + st) * ADVS.length) % ADVS.length][0];
export const open = (G, st, reason, stage = 'report', src = 'auto', sev = 0) => {
  if (NO(G) || G.prule[st]) return null;
  const A = assembly(G, st), cm = cmOf(G, st);
  const k = reason === 'maj' ? 6 + Math.floor(X.rnd(G, 'def' + st + G.turn) * 9) : 0;
  const c = {
    st, stage, reason, src, since: G.turn, start: G.turn, sev, mAdj: 0,
    party: G.gov[st], cmName: cm.n, cmId: cm.id, governor: CHARS['gov_' + st].n, gov: 'gov_' + st, adv: pickAdv(G, st),
    un: cl(REASONS[reason].un + sev, 0, 100), mood: reason === 'riot' || reason === 'insurg' ? 0 : -8,
    asm: { ...A, def: k, cm: reason === 'maj' ? A.maj - k : A.maj + 6 + Math.floor(X.rnd(G, 'asm' + st) * 18) },
    floorDone: 0, floorLost: 0, bose: {}, court: null, procl: null, ends: null, ext: 0, files: [], did: [], log: []
  };
  if (st === 'pur' && src === 'story') { c.asm.def = 12; c.asm.cm = A.maj - 12; }
  G.prule[st] = c;
  G.prmeta.cool = G.turn + 5;
  G.prmeta.reports = (G.prmeta.reports || 0) + 1;
  note(c, G, `Governor\u2019s report: ${REASONS[reason].t.toLowerCase()}.`);
  E.log(G, `${STATES[st].name}: the Governor reported a breakdown (${REASONS[reason].t.toLowerCase()}).`);
  return c;
};
const note = (c, G, s) => c.log.push({ t: G.turn, s });
// items done this session stay on the desk, stamped
export const markDone = (G, c, sc) => {
  if (!G.done.includes(sc.id)) G.done.push(sc.id);
  if (c && !c.did.some(d => d.id === sc.id && d.t === G.turn)) c.did.push({ id: sc.id, t: G.turn, title: sc.title, place: sc.place, kind: sc.kind, stage: sc.stage || null, st: sc.st, sp: sc.nodes?.start?.lines?.[0]?.sp || null });
};

/* ---------- closing a case ---------- */
const HOW = { forces: 'Central forces sent; government kept', rejected: 'Report rejected', floor_won: 'The Chief Minister won the floor test', alt: 'A new government was formed', withdrawn: 'Advice withdrawn', lapsed: 'Parliament refused to approve it', struck: 'Struck down by the Supreme Court', restored: 'A government was restored', elections: 'Fresh elections were held', abolished: 'Ended by the Federal Compact' };
export const howLabel = k => HOW[k] || k;
export const close = (G, st, how) => {
  const c = G.prule[st]; if (!c) return;
  G.prmeta.hist.push({ st, reason: c.reason, party: c.party, cm: c.cmName, start: c.start, procl: c.procl, to: G.turn, how, m: merits(G, c), ext: c.ext, did: c.did.filter(d => d.t === G.turn) });
  delete G.prule[st];
  if (c.procl) G.flags['pr_' + how + '_' + st] = 1;
  E.log(G, `${STATES[st].name}: ${howLabel(how).toLowerCase()}.`);
};

/* ---------- the Cabinet's decision on the report ---------- */
export const toPresident = (G, st) => { const c = G.prule[st]; c.stage = 'president'; c.since = G.turn; c.bose = {}; note(c, G, 'Advice sent to the President.'); };
export const toFloor = (G, st, mode = 'test') => { const c = G.prule[st]; c.stage = 'floor'; c.floorMode = mode; c.since = G.turn; note(c, G, mode === 'restore' ? 'A government invited to prove its majority.' : 'Floor test ordered.'); };
export const sendForces = (G, st) => {
  const c = G.prule[st];
  E.applyFx(G, `stab+${c.reason === 'riot' || c.reason === 'insurg' ? 3 : 1} treas-0.1 free+1 old-1 ${leadFx(c, 3)}`);
  E.addNews(G, `Central forces for ${STATES[st].name}, no President\u2019s Rule`, `The Centre rejected the Governor\u2019s recommendation and sent paramilitary companies to help ${c.cmName}\u2019s government restore order.`, 4);
  close(G, st, 'forces');
};
export const rejectReport = (G, st) => {
  const c = G.prule[st];
  E.applyFx(G, `free+2 old-2 ${leadFx(c, 7)}${partner(G, c.party) ? ` tr.${c.party}+5` : ''}`);
  E.addNews(G, `Centre rejects Governor\u2019s report on ${STATES[st].name}`, `Raj Bhavan was told the elected government stays. ${c.governor} is said to be "reflecting on his position".`, 3);
  close(G, st, 'rejected');
};

/* ---------- the floor test ---------- */
// how: 'straight' (the Speaker runs it), 'observers' (central observers, video), 'manage' (the party managers work the waverers)
export const floorTest = (G, st, how) => {
  const c = G.prule[st], A = c.asm;
  const rel = (G.rel[c.cmId || leadOf(c)] || 0);
  const tilt = c.party === 'jpp' || partner(G, c.party) ? 1 : -1;     // whom the party managers work for
  let yes;
  if (c.floorMode === 'restore') yes = A.maj - 4 + Math.round(X.nrm(G, 'fr' + st + G.turn) * 6 + (c.mood > 0 ? 3 : 0) + (how === 'manage' ? 7 * tilt : how === 'observers' ? 1 : 0) + (c.party === 'jpp' ? 4 : 0));
  else if (c.reason === 'maj') {
    const back = Math.round(A.def * (0.52 + rel / 250 + (how === 'observers' ? 0.12 : 0)) + X.nrm(G, 'ft' + st + G.turn) * 2.2);
    yes = A.maj - A.def + cl(back, 0, A.def) + (how === 'manage' ? 5 * tilt : 0);
  } else yes = A.cm - Math.round(Math.abs(X.nrm(G, 'fy' + st)) * 4) + (how === 'manage' ? 6 * tilt : 0);
  yes = cl(yes, 0, A.N);
  const pres = A.N - Math.round(A.N * 0.03), no = pres - yes;
  const won = yes > no;
  c.floorDone = 1; c.lastFloor = { yes, no, won, how, mode: c.floorMode };
  const fair = how === 'observers' ? 'free+2' : how === 'manage' ? 'free-3 old+2 @zoya-4' : 'free+1';
  E.applyFx(G, fair);
  if (how === 'manage') G.prmeta.manage = (G.prmeta.manage || 0) + 1;
  note(c, G, `Floor test: ${yes} to ${no}.`);
  if (won) {
    E.applyFx(G, `${leadFx(c, c.floorMode === 'restore' ? 6 : 8)}${partner(G, c.party) ? ` tr.${c.party}+4` : ''}`);
    if (st === 'pur' && c.party === 'bnp') G.flags.floor_test = 1;
    E.addNews(G, c.floorMode === 'restore' ? `${c.cmName} back in office in ${STATES[st].name}` : `${c.cmName} survives the floor test`, `The ${STATES[st].name} assembly voted ${yes} to ${no}.${how === 'manage' ? ' Opposition members alleged that votes had been bought in the corridors.' : ''}`, 4);
    close(G, st, c.floorMode === 'restore' ? 'restored' : 'floor_won');
  } else c.floorLost = 1;
  return { yes, no, won, maj: A.maj, N: A.N };
};
// the largest party that is not the Chief Minister's
export const altParty = (G, c) => {
  const sh = X.elShares(G, c.st);
  return Object.entries(sh).filter(([p]) => p !== c.party && p !== 'oth').sort((a, b) => b[1] - a[1])[0]?.[0] || 'rdp';
};
export const inviteAlt = (G, st) => {
  const c = G.prule[st], p = altParty(G, c), before = G.gov[st];
  G.gov[st] = p;
  E.applyFx(G, `${leadFx(c, -6)} ${p === 'jpp' ? 'old+3 free-2 st.' + st + '+1' : p === 'rdp' ? '@shekhawat+6' : LEADX[p] ? '@' + LEADX[p] + '+6' : ''}`);
  E.addNews(G, `${PARTIES[p].short} forms the government in ${STATES[st].name}`, `The Governor invited the ${PARTIES[p].name} after ${c.cmName} lost the floor test. The ${PARTIES[before].short} called it "a coup by suitcase".`, 4);
  if (st === 'pur') G.flags.pr_lost_pur = 1;
  close(G, st, 'alt');
};

/* ---------- the President ---------- */
export const proclaim = (G, st, protest = false) => {
  const c = G.prule[st], S = STATES[st], m = merits(G, c);
  c.stage = 'parl'; c.since = G.turn; c.procl = G.turn; c.ends = G.turn + 2; c.parlDue = G.turn + 2; c.m0 = m;
  c.bose.protest = protest ? 1 : 0;
  G.flags['pr_' + st] = 1;
  G.prmeta.n++;
  if (m < 45) G.prmeta.misuse++;
  const low = m < 50, hard = c.reason === 'riot' || c.reason === 'insurg';
  const fx = [`free-${low ? 5 : 3}`, 'old+2', hard ? 'stab+3' : 'stab+1', leadFx(c, low ? -25 : -15), `st.${st}${m >= 60 ? '+1' : '-3'}`, low ? '@zoya-6' : '@zoya-2', hard ? 'min+1' : ''];
  if (c.party !== 'dsk' && G.coalition.includes('dsk')) fx.push(`tr.dsk-${low ? 8 : 4}`);
  if (c.party !== 'ksd' && G.coalition.includes('ksd')) fx.push(`tr.ksd-${low ? 4 : 2}`);
  if (partner(G, c.party)) fx.push(`tr.${c.party}-30`);
  if (c.party !== 'bnp') fx.push(`@savitri-${low ? 5 : 2}`);
  E.applyFx(G, fx.join(' '));
  // the dismissed party goes to court
  if (c.party !== 'jpp' && (m < 78 || c.party === 'rdp')) c.court = { filed: G.turn, hear: G.turn + 2, st: 'pending', adj: 0, mult: 1 };
  E.addNews(G, `PRESIDENT\u2019S RULE IN ${S.name.toUpperCase()}`, `${c.cmName}\u2019s government is dismissed and the assembly kept in suspended animation. ${protest ? 'The President signed only after the Cabinet sent the advice back a second time.' : 'President Bose signed the proclamation shortly after midnight.'}`, 8);
  E.addNews(G, c.party === 'jpp' ? `Kashyap dismisses his own party\u2019s government in ${S.name}` : `${PARTIES[c.party].short}: "the murder of a mandate"`, c.party === 'jpp' ? 'Even the opposition conceded that the Prime Minister had not spared his own.' : `${c.cmName} said the ${PARTIES[c.party].short} would fight "in the streets, in Parliament and in the Supreme Court".${low ? ' The Herald called the Governor\u2019s report "a document in search of a crisis".' : ''}`, 5);
  note(c, G, protest ? 'Proclamation signed under protest.' : 'Proclamation signed.');
  E.log(G, `President\u2019s Rule proclaimed in ${S.name}.`);
};
export const returned = (G, st) => { const c = G.prule[st]; c.bose.returned = 1; G.prmeta.returned = (G.prmeta.returned || 0) + 1; E.addNews(G, 'President returns Cabinet advice on ' + STATES[st].name, 'Rashtrapati Sadan sent the proposal for President\u2019s Rule back "for reconsideration". It has happened twice since independence.', 6); note(c, G, 'The President returned the advice.'); };
export const withdraw = (G, st) => { const c = G.prule[st]; E.applyFx(G, `old-2 ${leadFx(c, 4)}`); E.addNews(G, `Centre drops President\u2019s Rule plan for ${STATES[st].name}`, 'The Cabinet withdrew its advice. The opposition claimed a victory it had not had to fight for.', 3); close(G, st, 'withdrawn'); };

/* ---------- Parliament ---------- */
export const parlResult = (G, st, ok, T) => {
  const c = G.prule[st], S = STATES[st];
  const txt = T ? `Lok Sabha ${T.ls.ay} to ${T.ls.no}${T.rs.skip ? '' : `, Rajya Sabha ${T.rs.ay} to ${T.rs.no}`}` : 'Parliament never voted on it';
  if (ok) {
    c.stage = 'rule'; c.approved = G.turn; c.ends = Math.max(c.ends, G.turn + 1); note(c, G, `Approved by Parliament: ${txt}.`);
    E.addNews(G, `Parliament approves President\u2019s Rule in ${S.name}`, `${txt}. The proclamation stands for six months.`, 5);
    E.applyFx(G, 'pc-1');
  } else {
    G.prmeta.revoked = (G.prmeta.revoked || 0) + 1;
    E.applyFx(G, `pc-2 old-3 ref-1 mid-2 youth-1 free+1 ${leadFx(c, 4)}`);
    E.addNews(G, `PARLIAMENT THROWS OUT PRESIDENT\u2019S RULE`, `${txt}. The proclamation lapses and ${c.cmName}\u2019s government returns to office in ${S.name}. ${nm('shekhawat')} called it "the most humiliating night of this government".`, 8);
    close(G, st, 'lapsed');
  }
};
export const defer = (G, st) => { const c = G.prule[st]; c.deferred = G.turn; note(c, G, 'Resolution deferred.'); };

/* ---------- the Supreme Court ---------- */
export const PETITION = (G, c) => `${c.cmName} and another v. Union of Avanti and others`;
// how: 'merits', 'file' (the Governor's sealed file), 'concede' (a floor test under the Court), 'adjourn'
export const hearing = (G, st, how) => {
  const c = G.prule[st], m = merits(G, c);
  if (how === 'adjourn') { c.court.hear = G.turn + 1; c.court.adj++; c.court.mult *= 1.15; E.applyFx(G, 'free-1 @cj-6'); note(c, G, 'The Court granted an adjournment.'); return { adj: 1 }; }
  if (how === 'concede') { c.court.st = 'conceded'; E.applyFx(G, '@cj+4 old-2'); toFloor(G, st, 'restore'); note(c, G, 'The Union agreed to a floor test before the Court.'); return { concede: 1 }; }
  if (how === 'file') c.court.mult *= m >= 55 ? 0.55 : 1.35;
  const risk = courtRisk(G, c), roll = X.rnd(G, 'court' + st + c.start + G.turn);
  const struck = roll < risk;
  const maj = 5 + Math.floor(X.rnd(G, 'bench' + st) * 3) * 2;   // a bench of nine
  c.court.st = struck ? 'struck' : 'upheld'; c.court.risk = risk;
  if (struck) {
    G.prmeta.struck = (G.prmeta.struck || 0) + 1;
    E.applyFx(G, `pc-2 free+2 mid-2 youth-1 old-2 @cj-4 ${leadFx(c, 3)}`);
    E.addNews(G, `SUPREME COURT RESTORES ${c.cmName.toUpperCase()}`, `A nine-judge bench, ${maj} to ${9 - maj}, quashed President\u2019s Rule in ${STATES[st].name}, citing the Mallappa judgment: "majorities are tested on the floor of the House, not in Raj Bhavan".`, 9);
    close(G, st, 'struck');
  } else {
    E.applyFx(G, '@cj+2 stab+1');
    E.addNews(G, `Court upholds President\u2019s Rule in ${STATES[st].name}`, `The bench found "relevant material" before the President, ${maj} to ${9 - maj}. ${c.cmName} said the fight would continue at the ballot box.`, 5);
    note(c, G, 'The Supreme Court upheld the proclamation.');
  }
  return { struck, risk, maj };
};

/* ---------- central rule, session by session ---------- */
const prIssue = (G, st) => {
  const sm = MODS.find(m => m.id === 'states');
  const ids = Object.keys(G.sti || {}).filter(id => id.startsWith(st + '_'));
  if (sm?.label && ids.length) {
    const id = ids.sort((a, b) => (G.sti[b].s || 0) - (G.sti[a].s || 0))[0];
    const t = (sm.label('iss.' + id) || '').replace(/^Salience: /, '');
    if (t) return { id, t };
  }
  const k = (X.STATE_ISSUES[st] || [])[0];
  return { id: null, t: X.ISSUES[k]?.t || 'roads and power' };
};
const GOVFILES = { riot: ['curfew', 'police', 'talks', 'rally', 'scheme', 'budget'], insurg: ['talks', 'curfew', 'police', 'scheme', 'budget', 'locals'], maj: ['rally', 'transfer', 'scheme', 'files', 'budget', 'locals'], defy: ['transfer', 'files', 'rally', 'scheme', 'budget', 'locals'], req: ['rally', 'transfer', 'files', 'scheme', 'police', 'locals'] };
export const nextFile = (G, c) => (GOVFILES[c.reason] || GOVFILES.maj).find(k => !c.files.includes(k) && E.STORY['prg_' + k]) || null;
// the story scene for a governing file, with the state's names filled in
export const fileScene = (G, c, k) => {
  const S = STATES[c.st], I = prIssue(G, c.st), lead = leadOf(c);
  const map = { STATE: S.name, CAPITAL: CAPS[c.st], PARTY: PARTIES[c.party]?.short || 'ruling party', CMNAME: c.cmName, GOVNAME: c.governor, ST: c.st, ISSUE: I.t.charAt(0).toLowerCase() + I.t.slice(1), LEAD: lead || 'none', ADV: c.adv, GOV: c.gov };
  let j = JSON.stringify(E.STORY['prg_' + k]);
  j = j.replace(/\$(ISP|ISS)([+-][\d.]+)/g, (x, kind, v) => I.id ? `${kind.toLowerCase()}.${I.id}${v}` : '');
  j = j.replace(/\$([A-Z]+)/g, (x, t) => map[t] ?? x);
  const sc = JSON.parse(j);
  const N = sc.nodes.start;
  for (const ch of N.choices) {
    ch.fx = ch.fx.split(/\s+/).filter(t => t && !/^@none[+-]/.test(t)).join(' ');
    if (ch.re) ch.re = ch.re.filter(r => r.sp !== 'none');
  }
  N.lines = N.lines.filter(l => l.sp !== 'none');
  return { ...sc, id: `pr_${c.st}_gov`, kind: 'prgov', st: c.st, file: k, title: `${S.name}: ${sc.title}`, place: `Raj Bhavan, ${CAPS[c.st]}` };
};
export const fileDone = (G, st, k) => { const c = G.prule[st]; if (!c) return; c.files.push(k); c.govT = G.turn; };

/* ---------- the end of the six months ---------- */
export const EXT_MAX = 4;
export const canExtend = (G, c) => c.ext < 2 || (c.ext < EXT_MAX && (c.un >= 60 || G.flags.emergency));
export const extCost = c => `pc-${1 + c.ext} free-${1 + c.ext}${c.party !== 'dsk' ? ' tr.dsk-' + (2 + c.ext * 2) : ''}`;
export const extend = (G, st) => {
  const c = G.prule[st], b = resolution(G, c, c.ext + 1);
  const T = { ls: E.tally(G, b, 'ls'), rs: E.tally(G, b, 'rs') };
  const ok = T.ls.pass && T.rs.pass;
  E.applyFx(G, extCost(c));
  const txt = `Lok Sabha ${T.ls.ay} to ${T.ls.no}${T.rs.skip ? '' : `, Rajya Sabha ${T.rs.ay} to ${T.rs.no}`}`;
  if (ok) {
    c.ext++; c.ends = G.turn + 2;
    E.addNews(G, `President\u2019s Rule in ${STATES[st].name} extended`, `${txt}. ${c.ext >= 2 ? 'The state has now been without an elected government for more than a year.' : 'Six more months of central rule.'}`, 4);
    note(c, G, `Extended by Parliament: ${txt}.`);
  } else {
    E.applyFx(G, 'pc-1 mid-1');
    E.addNews(G, `Parliament refuses to extend President\u2019s Rule in ${STATES[st].name}`, `${txt}. Elections must now be held.`, 6);
    callPoll(G, st, true);
  }
  return { ok, T, txt };
};
export const callPoll = (G, st, forced = false) => {
  const c = G.prule[st];
  c.stage = 'poll'; c.since = G.turn;
  c.pollT = G.turn + 1 <= lastTurn(G) ? G.turn + 1 : G.turn;
  E.addNews(G, `${STATES[st].name} to vote ${c.pollT === G.turn ? 'at once' : 'next session'}`, `The assembly has been dissolved. ${forced ? 'The Election Commission set the dates after Parliament refused an extension.' : 'The Election Commission will hold the polls under the Governor\u2019s administration.'}`, 4);
  note(c, G, 'Assembly dissolved; elections called.');
};
const pollItem = (G, c) => ({ id: 'poll_' + c.st, kind: 'poll', state: c.st, title: `${STATES[c.st].name} votes after President\u2019s Rule`, turn: G.turn, place: 'State assembly election' });

/* ---------- requesting a report ---------- */
export const canRequest = (G, st) => {
  if (NO(G)) return [false, 'The Federal Compact abolished President\u2019s Rule.'];
  if (G.prule[st]) return [false, 'A case is already open.'];
  if (G.prmeta.req?.[st]) return [false, 'A report is on its way.'];
  if (G.gov[st] === 'jpp') return [false, 'Your own party governs here.'];
  if (G.m.pc < 2) return [false, 'Needs 2 political capital.'];
  if (G.phase !== 'desk') return [false, ''];
  return [true, ''];
};
export const request = (G, st) => {
  const p = G.gov[st], opp = !partner(G, p);
  E.applyFx(G, `pc-2 ${opp ? 'free-2 @zoya-4' : `tr.${p}-10`} ${LEADX[p] ? '@' + LEADX[p] + '-8' : ''}`);
  G.prmeta.req[st] = G.turn + 1;
  E.addNews(G, `Home Ministry seeks Governor\u2019s report on ${STATES[st].name}`, `The ${PARTIES[p].short} called the letter "the first draft of a dismissal". The Home Ministry said it was "routine".`, 4);
  E.log(G, `Asked the Governor of ${STATES[st].name} for a report.`);
};

/* ---------- automatic triggers ---------- */
const autoCands = G => {
  const out = [];
  for (const st of SORDER) {
    if (G.prule[st] || G.prmeta.req?.[st]) continue;
    if ((st === 'mad' && G.turn <= 10 && G.term !== 2) || (st === 'pur' && G.turn <= 5)) continue; // the story has its own plans for these
    const p = G.gov[st];
    const recent = (G.el?.sres || []).filter(r => r.st === st && r.t >= G.turn - 3).slice(-1)[0];
    if (recent && p !== 'jpp') { const seats = (recent.coal || []).reduce((a, q) => a + (recent.tot?.[q] || 0), 0); if (seats && seats < Math.floor(recent.N / 2) + 5) out.push([st, 'maj', 2]); }
    const order = G.sti?.[st + '_order']?.s || 0;
    if (p !== 'jpp' && (G.m.stab < 47 || order >= 72)) out.push([st, 'riot', (47 - Math.min(47, G.m.stab)) / 8 + (order >= 72 ? 1.5 : 0) + (['mad', 'gau', 'pur', 'sau'].includes(st) ? 0.5 : 0)]);
    if (st === 'dan' && (G.m.stab < 50 || (G.mil?.ins || 0) > 62)) out.push([st, 'insurg', 1]);
    if (st === 'him' && G.m.him > 80 && !G.flags.accord && p !== 'jpp') out.push([st, 'insurg', 1.2]);
    const L = LEADX[p];
    if (L && p !== 'jpp' && (G.rel[L] || 0) < -45 && (p !== 'rdp' || st === 'mad' || st === 'sau' || st === 'mar')) out.push([st, 'defy', 1]);
  }
  return out.filter(x => x[2] > 0);
};
const autoTrigger = G => {
  if (NO(G) || G.turn < 5 || G.turn < (G.prmeta.cool || 0) || cases(G).length >= 2 || G.turn >= lastTurn(G)) return;
  const cs = autoCands(G); if (!cs.length) return;
  const w = cs.reduce((a, x) => a + x[2], 0);
  if (X.rnd(G, 'prauto' + G.turn + (G.term || 1)) > Math.min(0.55, 0.16 * w)) return;
  let r = X.rnd(G, 'prpick' + G.turn) * w, pick = cs[0];
  for (const x of cs) { r -= x[2]; if (r <= 0) { pick = x; break; } }
  const [st, reason] = pick;
  open(G, st, reason, 'report', 'auto', reason === 'riot' ? Math.round((50 - Math.min(50, G.m.stab)) / 3) : 0);
};

/* ---------- desk items ---------- */
const ITEM = {
  report: c => [c.src === 'story' ? `The Cabinet on ${STATES[c.st].name}` : `Governor\u2019s Report: ${STATES[c.st].name}`, 'Cabinet Room, South Block'],
  floor: c => [`Floor Test: ${STATES[c.st].name}`, `${STATES[c.st].name} Legislative Assembly`],
  president: c => [`The Proclamation: ${STATES[c.st].name}`, 'Rashtrapati Sadan'],
  parl: c => [`Parliament: President\u2019s Rule in ${STATES[c.st].name}`, 'Parliament House'],
  court: c => [`${c.cmName} v. Union of Avanti`, 'Supreme Court of Avanti'],
  exp: c => [`${STATES[c.st].name}: Six Months of Central Rule`, `Raj Bhavan, ${CAPS[c.st]}`]
};
export const item = (G, c, stage) => { const [title, place] = ITEM[stage](c); return { id: `pr_${c.st}_${stage}`, kind: 'prule', stage, st: c.st, title, place, nodes: { start: { lines: [{ sp: stage === 'president' ? 'bose' : stage === 'court' ? 'cj' : stage === 'parl' ? 'shekhawat' : stage === 'exp' ? c.adv : c.gov, text: '' }], choices: [] } } }; };
const didItem = d => ({ id: d.id, kind: d.kind, stage: d.stage, st: d.st, title: d.title, place: d.place, nodes: { start: { lines: d.sp ? [{ sp: d.sp, text: '' }] : [], choices: [] } } });
const agenda = G => {
  if (!G.prule) return [];
  const out = [], ids = new Set();
  const push = x => { if (x && !ids.has(x.id)) { ids.add(x.id); out.push(x); } };
  for (const c of cases(G)) {
    for (const d of c.did) if (d.t === G.turn) push(didItem(d));
    const s = c.stage;
    if (s === 'report' && c.since <= G.turn) push(item(G, c, 'report'));
    else if (s === 'floor') push(item(G, c, 'floor'));
    else if (s === 'president') push(item(G, c, 'president'));
    else if (s === 'parl' || s === 'rule') {
      if (G.turn <= c.procl) continue;
      if (s === 'parl' && c.deferred !== G.turn) push(item(G, c, 'parl'));
      if (c.court?.st === 'pending' && c.court.hear <= G.turn) push(item(G, c, 'court'));
      if (G.turn >= c.ends && s === 'rule') push(item(G, c, 'exp'));
      else if (c.govT !== G.turn) { const k = nextFile(G, c); if (k) push(fileScene(G, c, k)); }
    } else if (s === 'poll' && c.pollT === G.turn && !(STATE_POLLS[G.turn] || []).includes(c.st)) push(pollItem(G, c));
  }
  // items finished this session in cases that have since closed
  for (const h of G.prmeta.hist) if (h.to === G.turn) for (const d of h.did || []) push(didItem(d));
  return out;
};

/* ---------- module hooks ---------- */
export const PR_MOD = {
  id: 'prule',
  init(G) {
    if (!G.prule || typeof G.prule !== 'object') G.prule = {};
    if (!G.prmeta) G.prmeta = { n: 0, misuse: 0, struck: 0, revoked: 0, returned: 0, reports: 0, cool: 0, req: {}, hist: [] };
    G.prmeta.req ||= {}; G.prmeta.hist ||= [];
    if (!('bose' in G.rel)) G.rel.bose = 0;
  },
  // story hooks: prr.<st>+N  the report goes to the Cabinet; prf.<st>+N  a floor test now; prp.<st>+N  advice straight to the President.
  // N is the reason: 1 loss of majority, 2 riots, 3 insurgency, 4 defiance of the Union
  fx(G, k, v) {
    const m = /^(prr|prf|prp)\.(\w+)$/.exec(k);
    if (m) {
      const st = m[2]; if (!STATES[st] || NO(G)) return true;
      const reason = ['maj', 'maj', 'riot', 'insurg', 'defy'][Math.round(v)] || 'maj';
      let c = G.prule[st];
      if (!c) c = open(G, st, reason, 'report', 'story', reason === 'riot' ? 8 : 0);
      if (!c || under(G, st)) return true;
      if (m[1] === 'prf') toFloor(G, st);
      else if (m[1] === 'prp') toPresident(G, st);
      return true;
    }
    const q = /^prx\.(\w+)\.(calm|mood)$/.exec(k);
    if (q) { const c = G.prule?.[q[1]]; if (c) { if (q[2] === 'calm') c.un = cl(c.un - v, 0, 100); else c.mood = cl(c.mood + v, -50, 50); } return true; }
    return false;
  },
  label(k) {
    const m = /^(prr|prf|prp)\.(\w+)$/.exec(k);
    if (m) return { prr: 'Governor\u2019s report', prf: 'Floor test', prp: 'Proclamation drafted' }[m[1]];
    const q = /^prx\.(\w+)\.(calm|mood)$/.exec(k);
    if (q) return (q[2] === 'calm' ? 'Calm in ' : 'Mood in ') + (STATES[q[1]]?.name || q[1]);
    return null;
  },
  agenda,
  // the state election after central rule: Neha's opening line
  pollLine(G, st) {
    const c = G.prule?.[st]; if (!c || !c.procl) return null;
    const S = STATES[st], months = Math.max(1, G.turn - c.procl) * 4;
    return `${S.name} has been run from Raj Bhavan for ${months} months. The ${PARTIES[c.party]?.name || 'old government'} will campaign against the Governor, which means against you.${c.mood < -10 ? ' The mood there is sour.' : c.mood > 10 ? ' People there have got used to us. That may be worth something.' : ''}`;
  },
  startSession(G) {
    if (!G.prule) return;
    if (NO(G)) {
      for (const c of cases(G)) { if (c.procl) E.addNews(G, `President\u2019s Rule ends in ${STATES[c.st].name}`, `Under the Federal Compact, ${c.cmName}\u2019s government returns to office.`, 4); close(G, c.st, 'abolished'); }
      G.prmeta.req = {}; return;
    }
    for (const [st, t] of Object.entries(G.prmeta.req)) if (t <= G.turn) { delete G.prmeta.req[st]; if (!G.prule[st] && G.gov[st] !== 'jpp') open(G, st, 'req', 'report', 'req', Math.round(((G.sti?.[st + '_order']?.s || 40) - 40) / 3)); }
    autoTrigger(G);
  },
  endSession(G) {
    if (!G.prule) return;
    for (const c of cases(G)) {
      const st = c.st, S = STATES[st];
      // a state that went to the polls under central rule has an elected government again
      if ((c.stage === 'poll' || under(G, st)) && G.done.includes('poll_' + st)) { E.addNews(G, `President\u2019s Rule ends in ${S.name}`, `The new assembly met and elected a Chief Minister. The Governor handed back the keys of the Secretariat.`, 3); close(G, st, 'elections'); continue; }
      if (c.stage === 'parl' && G.turn >= c.parlDue) { parlResult(G, st, false, null); continue; }
      if (c.stage === 'report' || c.stage === 'floor' || c.stage === 'president') { if (G.turn - c.since >= 1) { E.addNews(G, `Governor\u2019s report on ${S.name} gathers dust`, 'The Centre took no decision. The state government carries on.', 2); close(G, st, 'withdrawn'); } continue; }
      if (!under(G, st)) continue;
      c.un = cl(c.un + (45 - c.un) * 0.12 + X.nrm(G, 'prun' + st + G.turn) * 3 + (c.reason === 'riot' || c.reason === 'insurg' ? -3 : 1), 0, 100);
      c.mood = cl(c.mood * 0.85 - 1, -50, 50);
      const fx = ['free-0.5', leadFx(c, -2)];
      if (partner(G, c.party)) fx.push(`tr.${c.party}-3`);
      else if (c.party !== 'jpp' && G.coalition.includes('dsk')) fx.push('tr.dsk-1');
      if (c.un >= 65) { fx.push('stab-1'); if (G.turn % 2) E.addNews(G, `Unrest in ${S.name} under central rule`, `Protests against the Governor\u2019s administration in ${CAPS[st]} entered another week.`, 3); }
      if (c.mood < -15) fx.push(`st.${st}-0.5`);
      E.applyFx(G, fx.join(' '));
    }
  },
  epilogue(G, lines) {
    const H = G.prmeta?.hist || [], used = H.filter(h => h.procl);
    if (!used.length) { if ((G.prmeta?.reports || 0) >= 2) lines.push('Governors sent you reports recommending President\u2019s Rule. You never once signed the advice, and the states noticed.'); return; }
    const struck = used.filter(h => h.how === 'struck').length, lapsed = used.filter(h => h.how === 'lapsed').length;
    lines.push(`You placed ${used.length === 1 ? 'one state' : used.length + ' states'} under President\u2019s Rule (${used.map(h => STATES[h.st].name).join(', ')}).${struck ? ` The Supreme Court restored ${struck === 1 ? 'one government' : struck + ' governments'} you had dismissed.` : ''}${lapsed ? ` Parliament refused ${lapsed === 1 ? 'one proclamation' : lapsed + ' proclamations'}.` : ''} ${(G.prmeta.misuse || 0) >= 2 ? 'The law reports cite your government as the reason the Mallappa doctrine still matters.' : 'Most of it, the courts agreed, was within the Constitution.'}`);
  },
  endingEdit() { }
};

/* ---------- the archive ---------- */
CODEX["President's Rule"] = 'Article 356. When a Governor reports that a state\u2019s government "cannot be carried on in accordance with the Constitution", the President may dismiss it and rule the state through the Governor. Both Houses must approve the proclamation within two months; it lasts six months at a time. The Mallappa judgment lets the courts undo it.';
CODEX['Mallappa judgment'] = 'Mallappa v. Union of Avanti (1994). Nine judges held that a proclamation under Article 356 can be reviewed on the material behind it, that a Chief Minister\u2019s majority must be tested on the floor of the House, and that an assembly should be kept in suspended animation until Parliament approves.';
CODEX['floor test'] = 'A vote of confidence in a state assembly. Since the Mallappa judgment, the only lawful way to decide whether a Chief Minister still has a majority.';
CODEX['Governor'] = 'The Union\u2019s representative in a state, appointed by the President on the Prime Minister\u2019s advice. Mostly ceremonial, until he writes a report.';
CODEX['suspended animation'] = 'An assembly under President\u2019s Rule that is suspended but not dissolved, so that a government can still be restored if Parliament or the courts say no.';
