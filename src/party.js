// The party: who runs the JPP organisation, and where its money comes from.
// G.party = { pres, since, cool, mv (a National Executive meeting), heat, fn (fund actions used), ft (turn of fn),
//             strings: [{id, src, due, done}], scan (scandal pending), uses: {src: lastTurn}, ledger: [{t, src, f}], treas }
// Party funds live in G.el.funds (elections.js), so everything here feeds the existing campaigns.
import { CHARS, FACTIONS } from './world.js';
import * as E from './engine.js';
import { dice } from './gstc.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BASE_ROLE = {};
const role = (id, r) => { if (!CHARS[id]) return; if (BASE_ROLE[id] == null) BASE_ROLE[id] = CHARS[id].r; CHARS[id].r = r ?? BASE_ROLE[id]; };

// who could lead the party, and which wing each speaks for
export const CANDS = {
  dubey: { fac: 'old', pitch: 'The party\u2019s kingmaker for twenty years.' },
  bajaj: { fac: 'old', pitch: 'Dubey\u2019s protege. The Old Guard\u2019s continuity, with younger teeth.' },
  yadav: { fac: 'pop', pitch: 'A million votes in Madhyadesh. The heartland\u2019s man, and nobody\u2019s.' },
  patil: { fac: 'ref', pitch: 'Built Konkan\u2019s irrigation co-ops. Clean books, few friends in the old offices.' },
  you: { fac: null, pitch: 'Prime Minister and party president. One person, two posts.' }
};
export const presFac = G => G.party.pres === 'you' ? null : CANDS[G.party.pres]?.fac || 'old';
export const presName = G => G.party.pres === 'you' ? 'You' : CHARS[G.party.pres]?.n || G.party.pres;
export const loyalty = G => G.party.pres === 'you' ? 100 : (G.rel[G.party.pres] ?? 10);

export function sync(G) {
  const p = G.party?.pres || 'dubey';
  for (const id of Object.keys(CANDS)) if (id !== 'you') role(id);
  role('goenka');
  if (p !== 'dubey') role('dubey', G.flags?.dubey_retired ? BASE_ROLE.dubey && 'Governor of Saptagiri' : 'Former JPP President');
  if (p !== 'you' && p !== 'dubey') role(p, 'JPP President');
  if (G.party?.treasOut) role('goenka', 'Former JPP Treasurer');
}

export function init(G) {
  if (!G.party) G.party = { pres: 'dubey', since: 1, cool: 0, mv: null, heat: 0, fn: 0, ft: 0, strings: [], uses: {}, ledger: [], scan: null, hist: [] };
  if (!G.el) G.el = {};
  if (G.el.funds == null) G.el.funds = 90;
  sync(G);
}
export const fundsLeft = G => { const P = G.party; return (P.pres === 'you' ? 3 : 2) - (P.ft === G.turn ? P.fn : 0); };

/* ---------- fundraising ---------- */
// y(G) -> crore raised; heat: scandal risk added; str: a favour that comes due later; fx: side effects now
export const SOURCES = {
  levy: { n: 'Party levy on MPs and MLAs', who: 'goenka', d: 'Every elected member pays a share of their salary. They grumble if you ask twice in a row.', y: G => 6 * (presFac(G) === 'pop' ? 1.5 : G.party.pres === 'you' ? 1.2 : 1), fx: G => G.party.uses.levy === G.turn - 1 ? 'old-1 pop-1 ref-1' : '' },
  small: { n: 'Small-donor drive', who: 'kabir', d: 'An online appeal, a hundred rupees at a time. Clean money, and it only flows when people like you.', y: G => Math.max(3, (2 + E.approval(G) * 0.09 + G.blocs.youth * 0.03) * (presFac(G) === 'ref' ? 1.5 : 1)), fx: () => 'youth+1' },
  gala: { n: 'Dinner with the Konkan Chamber of Commerce', who: 'goenka', d: 'Two thousand rupees a plate, two crore a table. The Chamber will want its view on tax heard.', y: G => 13 * (presFac(G) === 'pop' ? 0.8 : 1), heat: 1, str: 'chamber', fx: () => 'biz+1', ok: G => !G.party.chamberCold, no: 'The Chamber is dining elsewhere this year.' },
  mehra: { n: 'A private meeting with Siddharth Mehra', who: 'mehra', d: 'Ports, power and television. The Mehra Group gives generously and keeps a list.', y: G => 26 * (presFac(G) === 'old' ? 1.25 : 1), heat: 3, str: 'mehra', fx: () => '@mehra+5', ok: G => !G.party.mehraCold, no: 'Mehra is not taking your calls.' },
  bonds: { n: 'Anonymous electoral bonds', who: 'goenka', d: 'Legal, untraceable, and the Herald has been asking who buys them.', y: G => 17 * (presFac(G) === 'old' ? 1.25 : 1), heat: 4, fx: () => 'free-1', ok: G => presFac(G) !== 'ref' && !G.flags.bonds_banned, no: 'Patil will not touch anonymous money.' },
  builders: { n: 'Cash from Indrapur\u2019s builders', who: 'goenka', d: 'Bags of it, delivered to the state offices. Nobody writes anything down, which is the point.', y: () => 20, heat: 7, str: 'builders', ok: G => presFac(G) !== 'ref', no: 'Patil has closed this door.' },
  diaspora: { n: 'A diaspora tour', who: 'menon', d: 'Avantian associations in four cities abroad. It takes your time and costs political capital.', y: () => 10, fx: () => 'pc-1 mid+1', ok: G => G.m.pc >= 1 }
};
export const RISK = { 0: 'None', 1: 'Low', 3: 'Moderate', 6: 'High', 10: 'Very high' };
export const riskWord = h => h >= 10 ? 'Very high' : h >= 6 ? 'High' : h >= 3 ? 'Moderate' : h > 0 ? 'Low' : 'None';

// a source asked again too soon gives less
export const tired = (G, k) => { const u = G.party.uses[k]; return u && G.turn - u < 3 ? 0.5 : 1; };
export const yieldOf = (G, k) => Math.round(SOURCES[k].y(G) * tired(G, k));
export function raise(g, k) {
  init(g);
  const S = SOURCES[k], P = g.party;
  if (fundsLeft(g) <= 0 || P.uses[k] === g.turn || (S.ok && !S.ok(g))) return 0;
  const f = yieldOf(g, k);
  g.el.funds += f;
  if (S.fx) { const x = S.fx(g); if (x) E.applyFx(g, x); }
  P.heat = Math.round(((P.heat || 0) + (S.heat || 0) * (P.pres === 'you' ? 1.3 : 1)) * 10) / 10;
  if (P.ft !== g.turn) { P.ft = g.turn; P.fn = 0; }
  P.fn++; P.uses[k] = g.turn;
  P.ledger.push({ t: g.turn, src: k, f });
  if (P.ledger.length > 30) P.ledger.splice(0, P.ledger.length - 30);
  if (S.str && !P.strings.some(s => s.src === S.str && !s.done)) P.strings.push({ id: `str${g.turn}_${S.str}`, src: S.str, due: g.turn + 2 + Math.floor(dice(g.turn, k) * 2) });
  E.log(g, `Party funds: ${S.n.toLowerCase()} raised \u20b9${f} cr.`);
  return f;
}

// what a donor asks for when the favour comes due; each choice: [text, fx, reaction lines, after]
export const ASKS = {
  chamber: { title: 'The Chamber Wants a Word', who: 'goenka', place: 'JPP headquarters', lines: [[null, 'Harish Goenka has the Chamber\u2019s letter in one hand and the dinner\u2019s receipts in the other.'], ['goenka', 'The Konkan Chamber would like packaged food moved to the lower GST slab. They were very generous at dinner, Arvind-ji.'], ['neha', 'It is a modest cut. It is also exactly what they paid for, and the Herald can count.']],
    ch: [['"Tell the Finance Ministry to take it to the next council."', 'biz+3 mid+1 treas-0.06 free-1', [['goenka', 'They will be very pleased. Pleased donors are repeat donors.']]],
      ['"They bought a dinner, not a tax rate."', 'biz-2 ref+2', [['goenka', 'Then next year they will eat somewhere else. Remember that when the campaign needs posters.']], g => { g.party.chamberCold = 1; }]] },
  mehra: { title: 'Mehra Calls In His Favour', who: 'mehra', place: 'The Mehra Group, Saagarpur', lines: [[null, 'Mehra\u2019s office is forty floors above the harbour. The view is mostly his.'], ['mehra', 'The Saagarpur container terminal goes to tender next month. We would like the tender written with us in mind.'], ['mehra', 'I am not asking for anything illegal, Prime Minister. Only for the sentences to be in a helpful order.']],
    ch: [['"Have the ports ministry talk to your people."', 'biz+3 free-2 mid-2 @mehra+12 +party_mehra_tender', [['mehra', 'You are a practical man. Avanti needs more of those.']], g => { g.party.heat += 3; }],
      ['"The tender will be open. Bid like everyone else."', '@mehra-15 ref+3 mid+2', [['mehra', 'Of course. And I will donate like everyone else, which is to say, less.']], g => { g.party.mehraCold = 1; }]] },
  builders: { title: 'The Builders\u2019 Bill', who: 'goenka', place: 'JPP state office, Indrapur', lines: [[null, 'A file arrives without a covering note. Inside: a change to Indrapur\u2019s land-use rules that would turn green belt into towers.'], ['goenka', 'The builders were there when the party needed them. Now they need a signature from the Urban Development Ministry.'], ['neha', 'Prime Minister, the cash had no receipts. This file has your government\u2019s name on it.']],
    ch: [['"Sign it. Quietly."', 'biz+2 mid-2 free-1', [['goenka', 'Quietly is the only way anything gets built in this city.']], g => { g.party.heat += 4; }],
      ['"Send the file back. And no more bags."', 'ref+3 old-3', [['goenka', 'As you wish. The state units will notice the difference by the next election.']], g => { E.applyFx(g, 'funds-15'); g.party.heat = Math.max(0, g.party.heat - 3); }]] }
};

export const SCANDAL = {
  title: 'The Party\u2019s Books', who: 'zoya', place: 'The Herald, Indrapur',
  lines: G => [[null, 'The Herald has a ledger. It is not yours, but the money in it is.'], ['zoya', `Donations to the JPP that nobody declared. ${G.party.pres === 'you' ? 'And you are the party\u2019s president, Prime Minister, so the question comes to you.' : 'Your party president says he knows nothing. Do you?'}`], ['neha', 'The story runs tonight. What we say before nine o\u2019clock decides how it reads.']],
  ch: G => [
    ['"We return every rupee we cannot account for."', `ref+4 mid+3 old-3 funds-${Math.min(Math.max(0, Math.round(G.el.funds)), 30)}`, [['zoya', 'That is a sentence I did not expect to write. I will write it.']], g => { g.party.heat = 0; }],
    ['"The party\u2019s accounts are audited and in order."', G.party.pres === 'you' ? 'mid-5 youth-3 ref-3 free-1' : 'mid-3 youth-2 ref-2', [['zoya', 'Then you will not mind if we print the audit next to the ledger.']], g => { g.party.heat = Math.max(0, g.party.heat - 3); }],
    ...(G.party.treasOut ? [] : [['"The treasurer will step down while it is examined."', 'old-6 ref+2 mid+1 @goenka-30', [['goenka', 'Twenty years of raising your money, and this is the receipt. I will remember it, Arvind-ji.']], g => { g.party.heat = 0; g.party.treasOut = 1; sync(g); }]])
  ]
};

/* ---------- the National Executive ---------- */
// three wings of the executive, by seat
export const WINGS = { old: { n: 'Old Guard', seats: 60 }, ref: { n: 'Reformists', seats: 45 }, pop: { n: 'Populists', seats: 45 } };
export const OFFERS = {
  none: { t: 'No offer', d: 'Let them vote their conscience.', sup: 0 },
  tickets: { t: 'Tickets for their people', d: 'Seats in the next elections. Costs 1 political capital.', sup: 14, cost: 'pc-1' },
  berth: { t: 'A cabinet berth', d: 'The other wings will resent it. Costs 1 political capital.', sup: 18, cost: 'pc-1', other: -2 },
  money: { t: 'Party money for their state units', d: '\u20b915 cr from party funds.', sup: 12, funds: 15 }
};
// goal: 'oust' (remove the president, install cand), 'self' (take it yourself), 'vac' (fill a vacancy)
export function support(G, mv, w) {
  const P = G.party, cand = mv.cand, cf = cand === 'you' ? null : CANDS[cand]?.fac, inc = P.pres, incF = inc === 'you' ? null : CANDS[inc]?.fac;
  let s = 36 + (G.fac[w] - 50) * 0.6;
  if (cf === w) s += 24; else if (cf) s -= 5;
  if (mv.goal !== 'vac' && incF === w) s -= 16 + (inc === 'dubey' ? 6 : 0);
  if (mv.goal === 'vac') s += 12;
  if (cand === 'you') s += (w === 'old' ? -8 : w === 'pop' ? 8 : 4) + (E.approval(G) - 50) * 0.4;
  else s += ((G.rel[cand] ?? 10) - 10) * 0.1;
  s += (G.m.pc - 5) * 1.2;
  const o = OFFERS[mv.off?.[w] || 'none'];
  s += o.sup;
  for (const [k, x] of Object.entries(mv.off || {})) if (k !== w && OFFERS[x].other) s += OFFERS[x].other;
  return Math.round(clamp(s, 3, 97));
}
export function tally(G, mv) {
  let yes = 0, all = 0;
  for (const [w, W] of Object.entries(WINGS)) { yes += W.seats * support(G, mv, w) / 100; all += W.seats; }
  return { yes: Math.round(yes), all, pct: Math.round(yes / all * 100) };
}
export const canMove = G => G.party.cool <= G.turn && !G.party.mv && G.turn <= 75 && G.phase !== 'campaign';

export function startMove(g, goal, cand) {
  init(g);
  g.party.mv = { t: g.turn, goal, cand, step: 'open', off: {} };
}
export function runVote(g) {
  const P = g.party, mv = P.mv;
  for (const [w, k] of Object.entries(mv.off)) { const o = OFFERS[k]; if (o.cost) E.applyFx(g, o.cost); if (o.funds) g.el.funds -= o.funds; }
  const T = tally(g, mv);
  const roll = (dice(g.turn, mv.goal, mv.cand, 'nec') - 0.5) * 12;
  const pct = Math.round(T.pct + roll), ok = pct > 50;
  mv.res = { pct, ok }; mv.step = 'result';
  const old = P.pres, cn = mv.cand === 'you' ? 'the Prime Minister' : CHARS[mv.cand].n;
  if (ok) {
    P.pres = mv.cand; P.since = g.turn;
    if (old === 'dubey') { g.flags.party_dubey_out = 1; E.applyFx(g, mv.goal === 'vac' ? '' : 'old-8 @dubey-30'); }
    else if (old !== 'you' && mv.goal !== 'vac') E.applyFx(g, `@${old}-25 ${CANDS[old]?.fac || 'old'}-5`);
    if (mv.cand === 'you') E.applyFx(g, 'old-5 ref-2 pc+1');
    else E.applyFx(g, `@${mv.cand}+20 ${CANDS[mv.cand].fac}+5`);
    E.addNews(g, mv.cand === 'you' ? 'Prime Minister takes charge of the JPP as party president' : `${cn} elected JPP president`, mv.goal === 'vac' ? `The National Executive filled the vacancy with ${pct} per cent of the vote.` : `The National Executive voted ${pct} per cent to replace ${old === 'you' ? 'the Prime Minister' : CHARS[old]?.n} at the head of the party.`, 3);
    E.log(g, `JPP National Executive: ${cn} elected party president (${pct}%).`);
  } else {
    E.applyFx(g, `pc-2 ${mv.goal === 'vac' ? '' : 'old-6 ref-3 pop-3'} ${old !== 'you' && mv.goal !== 'vac' ? '@' + old + '-25' : ''}`);
    P.cool = g.turn + (mv.goal === 'vac' ? 1 : 5);
    if (mv.goal !== 'vac') g.flags.party_coup_failed = 1;
    E.addNews(g, mv.goal === 'vac' ? 'JPP fails to agree on a new president' : 'Move against the JPP president collapses', `Only ${pct} per cent of the National Executive backed ${cn}.${mv.goal === 'vac' ? ' The post stays empty for now.' : ' The Prime Minister\u2019s office declined to comment.'}`, 3);
    E.log(g, `JPP National Executive: the move for ${cn} failed (${pct}%).`);
  }
  P.hist.push({ t: g.turn, goal: mv.goal, cand: mv.cand, ok, pct });
  sync(g);
}
export function stepDown(g, cand) {
  const P = g.party;
  if (P.pres !== 'you') return;
  P.pres = cand; P.since = g.turn;
  E.applyFx(g, `old+3 @${cand}+15 ${CANDS[cand].fac}+3`);
  E.addNews(g, `Prime Minister hands JPP presidency to ${CHARS[cand].n}`, 'One person, one post again, said a party spokesperson.', 2);
  E.log(g, `Stepped down as party president. ${CHARS[cand].n} takes over.`);
  sync(g);
}

/* ---------- each session ---------- */
export function startSession(G) {
  init(G);
  const P = G.party;
  // Dubey leaves the party office for a higher one: the post falls vacant
  if (P.pres === 'dubey' && (G.flags.dubey_retired || G.flags.pres_dubey || G.flags.dubey_dead) && !P.vac) {
    P.vac = G.turn; P.pres = 'vacant'; G.flags.party_dubey_out = 1;
    E.addNews(G, 'Dubey steps down as JPP president', 'The party\u2019s National Executive must choose a successor.', 2);
  }
  if (P.pres === 'vacant' && !P.mv && P.cool <= G.turn) P.mv = { t: G.turn, goal: 'vac', cand: null, step: 'open', off: {} };
  if (P.mv && P.mv.t < G.turn && P.mv.step !== 'result') P.mv.t = G.turn; // carry an unfinished meeting forward
  if (P.mv && P.mv.step === 'result' && P.mv.t < G.turn) P.mv = null;
  sync(G);
}
export function endSession(G) {
  init(G);
  const P = G.party, f = presFac(G);
  if (P.pres === 'vacant') return;
  if (f) E.applyFx(G, `${f}+0.5`);
  if (P.pres === 'you') { E.applyFx(G, 'old-0.4'); G.el.funds += 3; }
  const L = loyalty(G);
  if (P.pres !== 'you' && L < 0 && dice(G.turn, 'pres') < 0.35) { E.applyFx(G, 'pc-1'); E.addNews(G, `JPP president ${presName(G)} questions the government\u2019s direction`, 'The remarks, made at a party meeting in Madhyadesh, were not cleared with the Prime Minister\u2019s office.', 2); }
  if (P.pres !== 'you' && L >= 50 && G.turn % 3 === 0) E.applyFx(G, 'pc+1');
  // scandal: heat turns into a story
  P.heat = Math.max(0, Math.round((P.heat - (f === 'ref' ? 1.5 : 0.5)) * 10) / 10);
  if (!P.scan && P.heat > 0 && dice(G.turn, 'scan') < P.heat * 0.02) { P.scan = G.turn + 1; E.addNews(G, 'Herald questions undeclared JPP donations', 'The newspaper says it has seen a ledger of payments to the ruling party.', 3); }
}

export const agenda = G => {
  init(G);
  const P = G.party, out = [];
  if (P.mv && P.mv.t === G.turn) out.push({ id: `nec${G.turn}`, kind: 'partymove', title: P.mv.goal === 'vac' ? 'Who Leads the Party' : 'The National Executive', place: 'JPP headquarters, Indrapur', turn: G.turn, nodes: { start: { lines: [{ sp: 'neha' }], choices: [] } } });
  const s = P.strings.find(s => !s.done && s.due <= G.turn);
  if (s) out.push({ id: s.id, kind: 'partyask', ask: s.src, title: ASKS[s.src].title, place: ASKS[s.src].place, turn: G.turn, nodes: { start: { lines: [{ sp: ASKS[s.src].who }], choices: [] } } });
  if (P.scan && P.scan <= G.turn) out.push({ id: `scan${P.scan}`, kind: 'partyask', ask: 'scandal', title: SCANDAL.title, place: SCANDAL.place, turn: G.turn, nodes: { start: { lines: [{ sp: 'zoya' }], choices: [] } } });
  return out;
};
export const fx = (G, k, v) => {
  if (k === 'funds' || k === 'party.heat') return k === 'party.heat' ? (init(G), G.party.heat = Math.max(0, G.party.heat + v), true) : false;
  return false;
};
export const label = k => k === 'party.heat' ? 'Scandal risk' : null;
