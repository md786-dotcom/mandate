// Landmark infrastructure: one great project at a time, from the engineers' proposal to the ribbon.
// State: G.infra = { p: {id, fin, land, prog, spent, since, sets, ms}, built: [{id, t}], offered: {term: 1} }
// Desk items are generated as ordinary story scenes; their fx keys start with '_inf.' (hidden from hint chips).
import { register } from './registry.js';
import * as E from './engine.js';
import { termStart, termEnd } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const dice = (...a) => { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };

// cost in lakh crore over the build, len = sessions at normal pace
export const PROJECTS = {
  corridor: { n: 'The Indrapur to Saagarpur high-speed corridor', s: 'High-speed corridor', cost: 4.2, len: 9, st: ['ind', 'mad', 'kon'], who: 'mid+4 biz+4', perm: 'gdp+0.3', place: 'Rail Bhavan, Indrapur',
    d: 'Fourteen hundred kilometres of track. Five hours become ninety minutes, and every town on the line becomes a suburb of something.' },
  dam: { n: 'The Tungara Grand Dam', s: 'Grand Dam', cost: 3.4, len: 10, st: ['mad', 'dak', 'dan'], who: 'farm+6', perm: 'tl.water-20 gdp+0.1', place: 'Central Water Commission',
    d: 'The tallest dam on the continent. Water for three states and power for eight, at the price of a valley and the villages in it.' },
  bridge: { n: 'The Pavalam Strait Bridge', s: 'Strait Bridge', cost: 2.6, len: 7, st: ['dak', 'sam'], who: 'biz+3 mid+2', perm: 'gdp+0.15 tr.dsk+6', place: 'Ministry of Shipping',
    d: 'Thirty-one kilometres over open sea, joining the southern coast to the islands. The engineers say the monsoon winds are the only enemy.' },
  capital: { n: 'Navapur, a new capital', s: 'Navapur', cost: 5.4, len: 12, st: ['mad', 'ind'], who: 'mid+3 work+3', perm: 'gdp+0.2 stab+3', place: 'Ministry of Urban Development',
    d: 'A planned capital in the centre of the country, built from nothing. Indrapur is choking. Navapur would breathe for a century.' },
  tunnel: { n: 'The Himavat all-weather tunnel', s: 'Himavat tunnel', cost: 2.2, len: 8, st: ['him'], who: 'old+3', perm: 'him-10 stab+2', place: 'Border Roads Organisation',
    d: 'Nine kilometres under the high pass. The valley stays open in winter, and the army can reach the frontier in hours, not days.' }
};
export const FIN = {
  treasury: { n: 'Pay from the treasury', d: 'No debts and no partners. The whole cost lands on the budget.', share: 1, pace: 1, fx: 'ref+2', risk: 0 },
  ppp: { n: 'Partner with the Mehra Group', d: 'Mehra pays half and collects tolls for thirty years. Faster, cheaper now, dearer later.', share: 0.5, pace: 1.15, fx: '@mehra+10 biz+3 work-2', risk: 0.1 },
  hanlong: { n: 'A loan from Hanlong', d: 'Cheap money and Hanlong engineers. The loan is secured on the project itself.', share: 0.2, pace: 1.2, fx: 'hl+10 cc-6 old-3', risk: 0.08 },
  concord: { n: 'The Concord development bank', d: 'Patient money with conditions: audits, fair land prices, open tenders.', share: 0.45, pace: 0.85, fx: 'cc+6 ref+2', risk: -0.05 },
  bonds: { n: 'Sell infrastructure bonds', d: 'Borrow from the public. The debt grows, and so does a nation of small owners.', share: 0.35, pace: 1, fx: 'mid+2 eco.rating-1 inf+0.1', risk: 0 }
};
export const LAND = {
  fair: { n: 'Buy the land at four times market value', d: 'Slow and expensive. Nobody loses their home without a fair price.', pace: 0.9, cost: 1.12, fx: 'farm+3', risk: -0.05 },
  forced: { n: 'Acquire it under the emergency clause', d: 'Fast. The courts and the villages will fight you all the way.', pace: 1.2, cost: 1, fx: 'farm-5 min-2 free-2 old+2', risk: 0.15 },
  consent: { n: 'Only with the consent of the villages', d: 'Every gram sabha votes. The slowest way, and the least likely to end in blood.', pace: 0.75, cost: 1.05, fx: 'ref+3 farm+2 free+1', risk: -0.12 }
};
// setbacks: [id, title, place, bg, speaker lines, choices [text, fx(+_inf.prog/_inf.cost)]]
const SETBACKS = [
  ['slide', 'The Landslide', 'Site office, kilometre ninety', 'mountain', [['agri', 'A hillside came down on the work camp at night. Eleven workers are missing.'], ['neha', 'The contractor wants to resume in a week. The families want the site closed until there is an inquiry.']],
    [['Close the site. A full inquiry first.', '_inf.prog-8 work+3 stab+1'], ['Resume in a week, with double safety pay.', '_inf.prog-3 _inf.cost+0.15 work+1'], ['Resume tomorrow. The schedule is the schedule.', 'work-4 min-1 _inf.prog+2']]],
  ['bribe', 'The Contractor\u2019s Envelope', 'Prime Minister\u2019s Office', 'office', [['tara', 'I have the invoices, Prime Minister. The concrete on your project costs three times what it costs anywhere else.'], ['goenka', 'Every great project leaks a little. The question is whether we mop or we look away.']],
    [['Cancel the contract and re-tender it.', '_inf.prog-10 ref+3 @tara+6'], ['Quietly recover the money. No headlines.', '_inf.cost-0.2 old+2 free-1 @tara-6'], ['Look away. The work goes on.', '_inf.prog+3 old+2 @tara-10 +infra_graft']]],
  ['protest', 'The Sit-In', 'Project site', 'field', [['fatima', 'Four thousand villagers are sitting on the survey line. They say they were never asked.'], ['home', 'We can clear them in an afternoon, sir. I would rather not be asked to.']],
    [['Go there yourself and listen.', 'pc-1 _inf.prog-4 farm+3 min+2'], ['Raise the compensation and keep building.', '_inf.cost+0.25 farm+2 _inf.prog-1'], ['Clear the line.', 'free-3 farm-4 min-2 stab-2 _inf.prog+2']]],
  ['overrun', 'The Overrun', 'Ministry of Finance, North Block', 'bank', [['fin', 'The project is forty per cent over budget, Prime Minister. Steel prices, the rupee and three redesigns.'], ['leela', 'We can cut the scope, slow the pace or find the money. Choose two of those to hate.']],
    [['Find the money.', '_inf.cost+0.5 treas-0.2'], ['Cut the scope. Build a smaller version.', '_inf.prog+4 _inf.cost-0.3 mid-2'], ['Slow it down to spread the cost.', '_inf.prog-6']]],
  ['stay', 'The Court\u2019s Stay', 'Supreme Court, Indrapur', 'court', [['cj', 'A petition says the environmental clearance was granted in nine days. The bench has stayed the work for now.'], ['neha', 'The Solicitor General can argue national importance. Or we can redo the clearance properly.']],
    [['Redo the clearance properly.', '_inf.prog-7 ref+2 @cj+4'], ['Argue national importance.', 'pc-1 _inf.prog-2 free-1'], ['Pass an ordinance exempting the project.', '_inf.prog+2 free-4 @cj-10 old+3']]],
  ['strike', 'The Strike', 'Workers\u2019 camp', 'street', [['pal', 'Eight thousand workers have downed tools. They sleep in tin sheds and were paid late three months running.'], ['mehra', 'Strikes are contagious, Prime Minister. Pay them and every site in the country will strike next week.']],
    [['Pay them, and build proper housing.', '_inf.cost+0.2 work+4 @pal+6'], ['Negotiate. Half now, half on completion.', '_inf.prog-2 work+1'], ['Bring in new workers.', '_inf.prog+1 work-5 @pal-8 stab-1']]],
  ['flood', 'The Flood', 'Project site', 'field', [['agri', 'The river came over the cofferdam. Six months of work is under water.'], ['neha', 'The insurers are already disputing the claim, sir.']],
    [['Rebuild at once, whatever it costs.', '_inf.cost+0.4 _inf.prog-3'], ['Rebuild after the monsoon.', '_inf.prog-9'], ['Make the insurers pay, through the courts.', '_inf.prog-6 _inf.cost-0.1 biz-1']]],
  ['spy', 'The Engineers', 'Intelligence Bureau', 'night', [['home', 'Two foreign engineers on the project photographed the control systems. Their embassy says they were tourists.'], ['ext', 'Expelling them will cost us the supplier. Keeping them will cost us something else.']],
    [['Expel them and replace the supplier.', '_inf.prog-6 _inf.cost+0.2 old+3'], ['Watch them quietly.', 'free-1 _inf.prog+1'], ['Let it go. Nothing was proved.', 'old-3 _inf.prog+2']]]
];

const ensure = G => { if (!G.infra) G.infra = { p: null, built: [], offered: {} }; return G.infra; };
export const active = G => ensure(G).p;
export const costLeft = G => { const p = active(G); if (!p) return 0; const P = PROJECTS[p.id]; return r2((P.cost * (p.cmul || 1)) * (1 - p.prog / 100) * FIN[p.fin || 'treasury'].share); };
export const etaSessions = G => { const p = active(G); if (!p || !p.fin) return null; const P = PROJECTS[p.id]; return Math.max(1, Math.ceil((100 - p.prog) / (100 / P.len * pace(p)))); };
const pace = p => FIN[p.fin]?.pace * (LAND[p.land]?.pace || 1);

// the proposal scene: project, then money, then land
const proposal = G => {
  const ids = Object.keys(PROJECTS).filter(k => !ensure(G).built.some(b => b.id === k));
  const nodes = {
    start: { lines: [
      { sp: 'neha', text: 'The Planning Commission has sent up its list of landmark projects, sir. Each would take most of a term and a great deal of money.' },
      { sp: 'leela', text: 'One at a time, Prime Minister. Countries that build three monuments at once finish none of them.' }
    ], choices: [...ids.map(k => ({ text: `${PROJECTS[k].n}. ${PROJECTS[k].d}`, fx: `_inf.pick.${k}+1`, to: 'fin' })), { text: 'Not this term. The country has other needs.', fx: '_inf.skip+1', to: 'end' }] },
    fin: { lines: [{ sp: 'fin', text: 'Now the money. Each way of paying for it comes with a partner, and partners have opinions.' }],
      choices: Object.entries(FIN).map(([k, f]) => ({ text: `${f.n}. ${f.d}`, fx: `_inf.fin.${k}+1 ${f.fx}`, to: 'land' })) },
    land: { lines: [{ sp: 'agri', text: 'And the land. Every project needs some, and somebody lives on all of it.' }],
      choices: Object.entries(LAND).map(([k, l]) => ({ text: `${l.n}. ${l.d}`, fx: `_inf.land.${k}+1 ${l.fx}`, to: 'end' })) }
  };
  return { id: 'infra_pick' + (G.term || 1), kind: 'story', bg: 'office', title: 'The Landmark Project', place: 'Planning Commission, Indrapur', nodes, turn: G.turn };
};
const setback = (G, k) => {
  const S = SETBACKS.find(s => s[0] === k), P = PROJECTS[active(G).id];
  return { id: 'infra_set_' + G.turn, kind: 'story', bg: S[3], title: `${S[1]}: ${P.s}`, place: S[2], turn: G.turn, inf: 1,
    nodes: { start: { lines: S[4].map(([sp, text]) => ({ sp, text })), choices: S[5].map(([text, fx]) => ({ text, fx, to: 'end' })) } } };
};
const opening = G => {
  const p = active(G), P = PROJECTS[p.id];
  return { id: 'infra_open_' + p.id, kind: 'story', bg: 'hall', title: `Opening ${P.s}`, place: P.place, turn: G.turn,
    nodes: { start: { lines: [
      { sp: null, text: `${P.n} is finished, ${G.turn - p.since} sessions after the first stone. A crowd of two hundred thousand has come to see it.` },
      { sp: 'neha', text: 'There is one pair of scissors and three people who expect to hold them, sir.' },
      ...(G.flags.infra_graft ? [{ sp: 'tara', text: 'The Herald will print the concrete invoices on the same page as the photographs, Prime Minister. I thought you should know.' }] : [])
    ], choices: [
      { text: 'Cut the ribbon yourself. This is the government\u2019s achievement.', fx: `_inf.open+1 mid+3 pc+1 ${P.who}` },
      { text: 'Hand the scissors to the oldest worker on the site.', fx: `_inf.open+1 work+4 ${P.who} _inf.leg+4` },
      { text: 'Let the Chief Minister cut it. Share the credit.', fx: `_inf.open+1 ${P.who} ${P.st.map(s => 'st.' + s + '+2').join(' ')}` }
    ] } } };
};

register({
  id: 'infra',
  init: G => { ensure(G); },
  agenda: G => {
    const I = ensure(G), out = [], t = G.term || 1, off = G.turn - termStart(G);
    if (((!I.p && !I.offered[t]) || (I.p && !I.p.land)) && off === (t === 1 ? 2 : 1) && G.turn < termEnd(G) - 3) out.push(proposal(G));
    if (I.p && I.p.fin && I.p.prog >= 100 && !I.p.opened) out.push(opening(G));
    else if (I.p?.set === G.turn && I.p.setK) out.push(setback(G, I.p.setK));
    return out;
  },
  startSession: G => {
    const I = ensure(G), p = I.p;
    if (!p || !p.fin || !p.land || p.prog >= 100) return;
    const P = PROJECTS[p.id];
    const step = 100 / P.len * pace(p) * (0.65 + dice(G.seed, G.turn, 'pr') * 0.7);
    const before = p.prog;
    p.prog = clamp(Math.round(p.prog + step), 0, 100);
    const spend = r2(P.cost * (p.cmul || 1) * FIN[p.fin].share * (p.prog - before) / 100 * LAND[p.land].cost);
    G.m.treas = Math.round((G.m.treas - spend) * 10) / 10; p.spent = r2((p.spent || 0) + spend);
    for (const m of [25, 50, 75]) if (before < m && p.prog >= m) E.addNews(G, `${P.s.toUpperCase()} ${m === 50 ? 'HALF BUILT' : m === 25 ? 'A QUARTER DONE' : 'THREE QUARTERS DONE'}`, `Engineers say ${P.n.replace(/^The /, 'the ')} is ${m} per cent complete.`, 2);
    // a setback this session?
    const risk = 0.28 + FIN[p.fin].risk + LAND[p.land].risk + (G.flags.infra_graft ? 0.1 : 0);
    if (p.prog < 100 && dice(G.seed, G.turn, 'sb') < risk) {
      const used = p.sets || [], pool = SETBACKS.map(s => s[0]).filter(k => !used.includes(k));
      const k = (pool.length ? pool : SETBACKS.map(s => s[0]))[Math.floor(dice(G.seed, G.turn, 'sk') * (pool.length || SETBACKS.length))];
      p.set = G.turn; p.setK = k; p.sets = [...used, k];
    }
  },
  fx: (G, k, v) => {
    if (!k.startsWith('_inf.')) return false;
    const I = ensure(G), t = G.term || 1, sub = k.slice(5);
    if (sub.startsWith('pick.')) { I.p = { id: sub.slice(5), prog: 0, spent: 0, since: G.turn, sets: [] }; I.offered[t] = 1; }
    else if (sub === 'skip') I.offered[t] = 1;
    else if (sub.startsWith('fin.') && I.p) I.p.fin = sub.slice(4);
    else if (sub.startsWith('land.') && I.p) { I.p.land = sub.slice(5); E.addNews(G, `WORK BEGINS ON ${PROJECTS[I.p.id].s.toUpperCase()}`, `The Prime Minister laid the first stone of ${PROJECTS[I.p.id].n.replace(/^The /, 'the ')}.`, 3); E.log(G, `First stone: ${PROJECTS[I.p.id].n}`); }
    else if (sub === 'prog' && I.p) I.p.prog = clamp(I.p.prog + v, 0, 99);
    else if (sub === 'cost' && I.p) I.p.cmul = r2((I.p.cmul || 1) + v / PROJECTS[I.p.id].cost);
    else if (sub === 'leg') E.applyFx(G, `tl.legacy+${v}`);
    else if (sub === 'open' && I.p) {
      const P = PROJECTS[I.p.id];
      E.applyFx(G, `${P.perm} tl.legacy+15`);
      I.built.push({ id: I.p.id, t: G.turn }); I.p.opened = 1;
      E.addNews(G, `${P.s.toUpperCase()} OPENS`, `${P.n} was opened to the public after ${G.turn - I.p.since} sessions of work.`, 4);
      E.log(G, `Opened ${P.n}`); I.p = null;
    }
    return true;
  },
  epilogue: (G, lines) => {
    const I = ensure(G);
    for (const b of I.built) lines.push(`${PROJECTS[b.id].n} still stands, and people still argue about what it cost.`);
    if (I.p) lines.push(`${PROJECTS[I.p.id].n} was ${I.p.prog} per cent built when you left. Your successor will cut its ribbon.`);
  }
});
