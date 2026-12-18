// Radical constitutional reform: multi-session campaigns that remake the Republic.
// State lives in G.rf. UI and registration are in reform_ui.jsx.
import * as E from './engine.js';
import { CHARS, PARTIES, STATES, SORDER, MAJ } from './world.js';
import RF_TXT from './reform.txt';

E.loadStory(RF_TXT);

// Two new people for the commissions. Added to the cast at import.
CHARS.sethi = { n: 'Justice (retd) Kamala Sethi', r: 'Former Supreme Court judge', p: 'f 4 bun w 0 rect robe #1f1f24 0 o', bio: 'Retired from the bench in 2028 with a dissent still quoted in law schools. Chairs commissions nobody else will.' };
CHARS.haider = { n: 'Prof. Imtiaz Haider', r: 'Constitutional scholar', p: 'm 2 recede g trim rd jacket #5b4a3a 0 o', bio: 'Wrote the standard commentary on the Constitution of Avanti. Has opinions on every comma.' };
const CJ_OLD = { ...CHARS.cj };
const CJ_NEW = { n: 'Justice M. K. Barua', r: 'Chief Justice of Avanti', p: 'm 3 short g 0 rd robe #111 bands m', bio: 'Elevated after the retirement purge. Polite to the government, careful with everyone else.' };

export const STAGES = { propose: 'Proposal', committee: 'Commission', draft: 'Drafting', consult: 'Consultation', vote: 'Parliament', states: 'States', ref: 'Referendum', court: 'Supreme Court' };
const hasEm = G => !!G.flags.emergency;
const appr = G => E.approval(G);
const seats = G => E.govSeats(G);

/* ---------- the reforms ---------- */
// pos/ovr/basic/fed shape the amendment for E.tally / E.ratify / E.courtRisk.
// chairs and clause options add to pos, basic, ovr and support (sup); clause fx apply on enactment.
// set: flags switched on when the reform is enacted with that option. ref: ratified by referendum instead of states.
export const REFORMS = [
  {
    id: 'pres', t: 'The Presidential Republic', amendT: 'Constitution (Executive Presidency) Amendment', short: 'Presidency',
    d: 'Replace the parliamentary executive with a President elected directly by the people.',
    pitch: 'Coalitions have made every Prime Minister a hostage of his partners. A President chosen by six hundred million voters would answer to them alone. The opposition calls it the end of Parliament.',
    pc: 5, pos: [0.2, 0.25, 0.75], ovr: { lm: -1, dsk: -1, hpf: -1 }, basic: 0.45, fed: 1, heat: 45, sup: -4, nc: 1,
    req: G => appr(G) >= 52 || seats(G) >= 310 || hasEm(G), reqT: 'Approval of 52% or more, 310 seats, or an Emergency',
    propFx: 'old-3 ref-4 free-3 tr.dsk-10 tr.ksd-6 @shekhawat-10 @dubey-5 @bose-10',
    fx: 'pc+3 stab+3 free-5 old+3 ref-5 tr.dsk-12 +rf_presidency',
    chairs: [
      { id: 'dubey', line: 'A President must be strong, Arvind-ji, or why bother? Give me the pen and I will give you a throne.', note: 'A strong presidency. The Old Guard is delighted.', pos: [0, 0, 0.15], basic: 0.1, fx: 'old+6 ref-3 @dubey+10' },
      { id: 'fatima', line: 'If you want a President, build the cage first. Courts, Parliament, term limits. I will write the bars.', note: 'Checks and balances. Far safer in court.', pos: [0, -0.1, -0.2], basic: -0.2, fx: 'ref+5 free+2 @fatima+10' },
      { id: 'haider', line: 'Every republic that tried this became either a strong republic or a junta. Let me show you the difference.', note: 'A scholar\u2019s draft. The public trusts it.', pos: [0, 0, -0.05], basic: -0.1, sup: 6, fx: '@haider+10' }
    ],
    clauses: [
      { k: 'term', t: 'Term of office', opts: [
        { t: 'Two terms of five years', d: 'The familiar limit. Nobody can call it a power grab.', basic: -0.05, fx: 'free+2' },
        { t: 'Two terms of seven years', d: 'Fourteen years to finish what you start.', basic: 0.05, pos: [0, 0, 0.1], fx: 'old+2' },
        { t: 'No limit while the people re-elect', d: 'The voters decide, every time. The Herald will call it a life presidency.', basic: 0.25, pos: [0, 0.1, 0.25], sup: -6, fx: 'free-6 ref-4 @zoya-10', set: 'pres_unlimited' }
      ] },
      { k: 'conf', t: 'Answerable to whom', opts: [
        { t: 'Semi-presidential: a Prime Minister still answers to the Lok Sabha', d: 'Parliament keeps its no-confidence vote over the cabinet.', basic: -0.1, pos: [0, 0, -0.15] },
        { t: 'Full presidency: impeachment only, no confidence votes', d: 'No more no-confidence motions. Removal needs two-thirds of both Houses.', basic: 0.1, pos: [0, 0, 0.15], set: 'pres_full' }
      ] },
      { k: 'rat', t: 'Ratified by', opts: [
        { t: 'Seven of thirteen state assemblies', d: 'The usual route, through the Chief Ministers.' },
        { t: 'A national referendum', d: 'Skip the states. Ask the people directly, and live with the answer.', ref: 1, basic: 0.05 }
      ] }
    ],
    news: ['THE PRESIDENTIAL REPUBLIC', 'Avanti will elect its head of government directly at the next election. Kashyap is expected to stand.'],
    eff: G => 'At the general election you face Shekhawat in a direct presidential vote, and that vote decides who governs. The office brings +1 political capital every session.' + (G.flags.pres_full ? ' No-confidence motions can no longer be moved against you.' : ' The Lok Sabha can still vote no confidence in the cabinet.'),
    epi: G => G.flags.pres_unlimited ? 'You turned the Republic into a presidency with no term limit. Your successors thanked you for it, one after another, for a very long time.' : 'Avanti became a presidential republic under your hand. Every President since has had to campaign in all thirteen states, and none has forgotten who built the office.'
  },
  {
    id: 'rs', t: 'Abolition of the Rajya Sabha', amendT: 'Constitution (Council of States) Amendment', short: 'Upper House',
    d: 'End the Council of States, or remake it, so that the elected Lok Sabha has the final word.',
    pitch: 'The upper house is chosen by state assemblies, and the opposition controls it. It has blocked bills the people voted for. It is also the only chamber where the small states are heard.',
    pc: 4, pos: [0.2, 0.1, 0.6], ovr: { rdp: -1, dsk: -1, hpf: -1 }, basic: 0.4, fed: 1, heat: 30, sup: 0,
    req: G => G.turn >= 3 || seats(G) >= 300, reqT: 'After your first year in office, or with 300 seats',
    propFx: 'tr.dsk-8 @shekhawat-15 @elango-8 old-2 ref+2',
    fx: 'pc+2 stab+2 free-3 @shekhawat-15 +rf_upper',
    chairs: [
      { id: 'goenka', line: 'The upper house is a retirement home with a veto. Close it and nobody will march for it.', note: 'Abolition, quick and clean.', pos: [0, 0, 0.15], basic: 0.1, fx: 'old+5 @goenka+10' },
      { id: 'elango', line: 'Abolish the Council of States and you abolish the states. Reform it, and the south will vote with you.', note: 'A states\u2019 chamber. The DSK comes on board.', pos: [0, 0, -0.35], basic: -0.15, ovr: { dsk: 2 }, fx: 'tr.dsk+12 @elango+12 old-2' },
      { id: 'sethi', line: 'Whatever you build, build it so my old colleagues cannot knock it down. I will not chair a draft that dies in court.', note: 'Drafted to survive the Supreme Court.', basic: -0.2, fx: '@sethi+10' }
    ],
    clauses: [
      { k: 'fate', t: 'What becomes of it', opts: [
        { t: 'Abolish it outright', d: 'One House, one mandate. Future bills need only the Lok Sabha.', pos: [0, 0, 0.25], basic: 0.2, ovr: { dsk: -1, hpf: -1 }, set: 'rs_abolished' },
        { t: 'A new Council of States: five members per state, chosen by its government', d: 'Equal voice for every state. Whoever wins the states will hold the Council.', pos: [0, 0, -0.3], basic: -0.15, ovr: { dsk: 1, hpf: 1, bnp: 1 }, set: 'rs_council' },
        { t: 'Keep it, but it may only delay ordinary bills, never block them', d: 'A revising chamber. The opposition keeps its seats and loses its veto.', basic: -0.1, set: 'rs_delay' }
      ] },
      { k: 'nom', t: 'Nominated members', opts: [
        { t: 'End nominations', d: 'No more seats in the government\u2019s gift.', fx: 'free+2 old-2', set: 'rs_nonom' },
        { t: 'Keep the twelve nominated seats', d: 'Artists, scientists, and the occasional loyalist.', fx: 'old+2' }
      ] }
    ],
    news: ['UPPER HOUSE REMADE', 'The Council of States, which blocked eleven government bills since 1990, will not block another.'],
    eff: G => G.flags.rs_abolished ? 'There is no upper house. Bills and amendments need only the Lok Sabha.' : G.flags.rs_council ? 'The Council of States has five seats per state, held by each state\u2019s ruling party and recalculated every session. Winning state elections now wins the upper house.' : 'The Rajya Sabha can no longer block ordinary bills. Amendments still need it.',
    epi: G => G.flags.rs_abolished ? 'You abolished the Rajya Sabha. Its red benches became a museum, and the Lok Sabha learned to govern without a second opinion.' : G.flags.rs_council ? 'You rebuilt the upper house as a true Council of States. The Chief Ministers now sit in Indrapur, and quarrel there instead of on the streets.' : 'You took the Rajya Sabha\u2019s veto. It still debates every bill, beautifully, and changes none of them.'
  },
  {
    id: 'fed', t: 'The New Federal Compact', amendT: 'Constitution (Union and States) Amendment', short: 'Federalism',
    d: 'Redraw the bargain between Indrapur and the thirteen states: who taxes, who polices, who decides.',
    pitch: 'The states raise a third of the revenue and spend two-thirds of the budget. Dakshina wants its taxes back. Madhyadesh wants the centre to stay strong. Both are right, and both vote.',
    pc: 4, pos: [0, 0, -0.2], ovr: {}, basic: 0.25, fed: 1, heat: 30, sup: 2,
    req: G => G.turn >= 2, reqT: 'After your first session',
    propFx: 'tr.dsk+6 @elango+6 old-2 @shekhawat-5',
    fx: 'stab+2 +rf_federal',
    chairs: [
      { id: 'elango', line: 'Give the states their own money and their own police, and Dakshina will never ask for anything again. Well. Almost never.', note: 'A devolutionist chair. The DSK warms.', pos: [0, 0, -0.3], ovr: { dsk: 1 }, fx: 'tr.dsk+10 @elango+10' },
      { id: 'yadav', line: 'The heartland built this country. Weaken Indrapur and you weaken the heartland. I will make sure nobody does.', note: 'A heartland chair. Populists and Madhyadesh pleased.', pos: [0, 0, 0.3], fx: 'pop+4 st.mad+2 @yadav+10' },
      { id: 'haider', line: 'Federalism is a ledger, Prime Minister. Every power you hand down is a power someone must answer for.', note: 'A balanced draft. Easier to defend in public.', basic: -0.1, sup: 4, fx: '@haider+10' }
    ],
    clauses: [
      { k: 'dir', t: 'The direction', opts: [
        { t: 'Devolve: states keep half of every rupee raised in them', d: 'The south and the hills cheer. The treasury loses \u20b90.12 L Cr a session.', pos: [0, 0, -0.6], ovr: { dsk: 2, hpf: 1, lm: 1, rdp: -1 }, set: 'fed_devolve' },
        { t: 'Co-operate: a standing council of Chief Ministers with a say on shared laws', d: 'A middle way. Slower decisions, fewer fights.', pos: [0, 0, -0.2], set: 'fed_coop' },
        { t: 'Centralise: one national police, one curriculum, one tax', d: 'Order and uniformity. The regions will call it conquest.', pos: [0, 0.1, 0.8], basic: 0.3, ovr: { rdp: 1, dsk: -2, hpf: -2 }, sup: -4, set: 'fed_central' }
      ] },
      { k: 'map', t: 'The map', opts: [
        { t: 'Leave the borders alone', d: 'No new states.' },
        { t: 'Split Madhyadesh into three smaller states', d: 'Closer government, and the end of the RDP\u2019s heartland fortress.', basic: 0.1, ovr: { rdp: -2, bnp: 1 }, fx: '@shekhawat-20 st.mad+4', set: 'fed_split' },
        { t: 'A path to statehood for the Himavat valleys', d: 'Peace in the mountains. Fury on the right.', ovr: { hpf: 2, rdp: -1 }, fx: 'him-15 @dawa+20', set: 'fed_him' }
      ] },
      { k: 'art', t: 'President\u2019s Rule', opts: [
        { t: 'Keep President\u2019s Rule as it is', d: 'The centre keeps its emergency brake on the states.' },
        { t: 'Abolish President\u2019s Rule', d: 'No more dismissing elected state governments from Indrapur.', pos: [0, -0.1, -0.25], basic: -0.05, ovr: { dsk: 1, lm: 1, bnp: 1 }, fx: 'free+3', set: 'no_prule' }
      ] }
    ],
    news: ['A NEW FEDERAL COMPACT', 'The thirteen states and the Union have a new bargain. The Chief Ministers will meet in Indrapur next month to see who won.'],
    eff: G => (G.flags.fed_devolve ? 'States keep half their taxes: the treasury loses \u20b90.12 L Cr and Himavat unrest falls 1.5 every session. The JPP gained ground in the south and the hills, and lost some in the heartland.' : G.flags.fed_central ? 'Every session: stability +0.5, Himavat unrest +1.5, DSK trust \u22121. The JPP gained in the heartland and lost the south and the hills.' : 'A Council of Chief Ministers meets every quarter. DSK and KSD trust rose.') + (G.flags.fed_split ? ' Madhyadesh is three states; the RDP lost six upper-house seats.' : '') + (G.flags.fed_him ? ' Himavat\u2019s valleys are on the path to statehood.' : ''),
    epi: G => G.flags.fed_devolve ? 'The Federal Compact gave the states their money and their voice. Dakshina stopped talking about leaving. Indrapur stopped being able to do much about anything.' : G.flags.fed_central ? 'You centralised the Union. Trains, exams and police answer to Indrapur now, and in the south they still call it the Annexation.' : 'The Council of Chief Ministers you created outlived you, arguing every quarter and settling most things.'
  },
  {
    id: 'pr', t: 'Proportional Representation', amendT: 'Constitution (Representation of the People) Amendment', short: 'Electoral system',
    d: 'Seats in the Lok Sabha in proportion to votes, instead of first-past-the-post.',
    pitch: 'In 2030 the JPP won 44% of the seats with 31% of the vote. Fairness says change it. Self-interest says the JPP is the party the old rules reward.',
    pc: 3, pos: [0, -0.2, -0.3], ovr: { lm: 2, bnp: 2, hpf: 1, dsk: 1, ksd: 1, rdp: -1 }, basic: 0.15, fed: 0, heat: 15, sup: 4,
    req: () => true, reqT: 'None',
    propFx: 'old-8 ref+4 @ghosh+10 @savitri+10 tr.dsk+5 tr.ksd+5 @dubey-10',
    fx: 'free+4 min+4 youth+4 old-6 +rf_pr',
    chairs: [
      { id: 'ghosh', line: 'Every vote counted, comrade, even the ones you would rather not count. I have waited forty years to write this.', note: 'Pure proportionality. The Lok Morcha signs up.', pos: [-0.1, -0.1, -0.1], ovr: { lm: 1 }, fx: '@ghosh+12 old-3' },
      { id: 'nair', line: 'Half constituencies, half lists. Voters keep their MP and get a fair House. It is boring, which is why it works.', note: 'A mixed system. Reformists pleased.', sup: 3, fx: 'ref+4 @nair+10' },
      { id: 'goenka', line: 'Fine, have your fairness. But a high threshold, closed lists, and the party picks the names. Otherwise I fight it.', note: 'The Old Guard keeps control of the lists.', pos: [0.1, 0, 0.1], ovr: { lm: -1, hpf: -1 }, sup: -3, fx: 'old+6 ref-2 @goenka+10' }
    ],
    clauses: [
      { k: 'sys', t: 'The system', opts: [
        { t: 'Pure list PR: seats follow the vote share', d: 'Seats track votes almost exactly. Majorities become rare.', ovr: { lm: 1, bnp: 1, hpf: 1 }, set: 'lspr_pure' },
        { t: 'Mixed: half the seats by constituency, half by list', d: 'Softer. Big parties still win a bonus, but a smaller one.', basic: -0.05, set: 'lspr_mixed' }
      ] },
      { k: 'thr', t: 'Threshold', opts: [
        { t: 'A five per cent national threshold', d: 'Keeps the fringe out. Also the HPF and the KSD.', ovr: { hpf: -2, ksd: -1 }, fx: 'stab+2' },
        { t: 'No threshold', d: 'Every movement gets a voice, and a bargaining chip.', ovr: { hpf: 1, ksd: 1 }, fx: 'stab-2' }
      ] },
      { k: 'list', t: 'Who picks the candidates', opts: [
        { t: 'Closed lists: the party decides', d: 'The party machine ranks the names. Dubey approves.', fx: 'old+6 ref-3' },
        { t: 'Open lists: voters rank the candidates', d: 'Voters can punish a bad MP without punishing the party.', fx: 'ref+5 old-5 free+2' }
      ] }
    ],
    news: ['EVERY VOTE TO COUNT', 'The next Lok Sabha will be elected by proportional representation. Analysts expect the end of single-party majorities.'],
    eff: G => G.flags.lspr_pure ? 'From the next general election, Lok Sabha seats follow the vote share almost exactly. Single-party majorities become rare.' : 'From the next general election, half the seats are allocated by list. Big parties keep a smaller bonus.',
    epi: G => 'Proportional representation changed Avanti\u2019s politics for good. No party has won a majority alone since, and the coalition table became the true centre of power.'
  },
  {
    id: 'jud', t: 'The Judicial Overhaul', amendT: 'Constitution (Judicial Appointments and Tenure) Amendment', short: 'Judiciary',
    d: 'Take appointments out of the judges\u2019 own hands, and reshape the Supreme Court.',
    pitch: 'Judges appoint judges in Avanti, in secret, and the backlog is forty million cases. Every government has wanted to fix it. Every government has wanted to fix it in its own favour.',
    pc: 4, pos: [0, 0, 0.5], ovr: { lm: -1 }, basic: 0.5, fed: 1, heat: 25, sup: 0,
    req: G => G.turn >= 3 || G.flags.njac_push || G.flags.judges_backed || (G.rel.cj || 0) <= -10, reqT: 'After your first year, or once you have quarrelled with the courts',
    propFx: '@cj-25 free-2 old+3 @fatima-5',
    fx: 'stab+1 +rf_judiciary',
    chairs: [
      { id: 'fatima', line: 'Independence first. Transparency second. Speed third. Change that order and I resign before the first sitting.', note: 'An independent commission. Safer in court.', pos: [0, -0.1, -0.25], basic: -0.25, fx: 'ref+4 free+2 @fatima+10' },
      { id: 'thakur', line: 'The courts protect the guilty and delay the innocent. Let elected people pick the judges. That is democracy.', note: 'Executive control. The Old Guard cheers.', pos: [0, 0.1, 0.3], basic: 0.15, fx: 'old+5 @thakur+10' },
      { id: 'sethi', line: 'I sat on that bench for eleven years. I know where the bodies are buried, and which reforms the Court will swallow.', note: 'An insider\u2019s draft. The Chief Justice is reassured.', basic: -0.15, fx: '@cj+10 @sethi+10' }
    ],
    clauses: [
      { k: 'app', t: 'Who appoints judges', opts: [
        { t: 'A Judicial Commission with a government majority', d: 'The Law Minister\u2019s list, the President\u2019s seal.', pos: [0, 0, 0.2], basic: 0.2, fx: 'free-5 @cj-15', set: 'court_packed' },
        { t: 'A Commission with judges in the majority', d: 'Openness without capture.', basic: -0.05, fx: 'free+1' },
        { t: 'Keep the collegium, but publish its reasons', d: 'The lightest touch. Sunlight, not control.', pos: [0, 0, -0.3], basic: -0.3, fx: 'free+4 old-2' }
      ] },
      { k: 'size', t: 'The bench', opts: [
        { t: 'Expand the Supreme Court from 34 to 50 judges', d: 'Sixteen new judges, all appointed this year.', basic: 0.1, fx: 'free-3 @cj-15', set: 'court_packed' },
        { t: 'Regional benches in four cities', d: 'Justice closer to home. The backlog starts to fall.', fx: 'farm+2 mid+2 treas-0.2' }
      ] },
      { k: 'ret', t: 'Retirement age', opts: [
        { t: 'Keep it at sixty-five', d: 'Nobody leaves early.' },
        { t: 'Lower it to sixty-two', d: 'The Chief Justice and five senior judges retire at once.', basic: 0.15, fx: '@cj-40 free-3', set: 'cj_out' }
      ] }
    ],
    news: ['THE COURTS REMADE', 'The judiciary has a new appointments system. Lawyers wore black armbands outside the Supreme Court.'],
    eff: G => (G.flags.court_packed ? 'The government shapes the bench: the risk that the Supreme Court strikes down an amendment falls sharply.' : 'Appointments are open, and the Court remains independent.') + (G.flags.cj_out ? ' A new Chief Justice sits.' : ''),
    epi: G => G.flags.court_packed ? 'You remade the courts in your government\u2019s image. Your judges outlasted you, and ruled on your successors\u2019 laws with the same obliging care.' : 'Your judicial reform opened the courts\u2019 doors without breaking their locks. The backlog fell by a third.'
  },
  {
    id: 'ovr', t: 'The Sovereignty of Parliament', amendT: 'Constitution (Parliamentary Sovereignty) Amendment', short: 'Basic structure override',
    d: 'A clause letting Parliament overrule the Supreme Court and place laws beyond judicial review.',
    pitch: 'For sixty years the Court has decided which parts of the Constitution the people may change. This would end the doctrine. It would also remove the last brake on any government, including the next one.',
    pc: 6, pos: [0.2, 0.3, 0.9], ovr: { lm: -2, dsk: -2, hpf: -2, bnp: -1, rdp: 1 }, basic: 0.95, fed: 0, heat: 55, sup: -10, nc: 1,
    req: G => G.flags.court_packed || hasEm(G) || (G.rf?.struck || 0) >= 1 || (G.rel.cj || 0) <= -30, reqT: 'Only after a clash with the Court: a packed bench, a struck-down amendment, an open feud with the Chief Justice, or an Emergency',
    propFx: 'free-5 ref-6 @cj-30 @zoya-15 @fatima-15 min-4',
    fx: 'free-10 pc+3 old+4 ref-8 @cj-40 +rf_override',
    chairs: [
      { id: 'dubey', line: 'Judges are not elected, Arvind-ji. I have been elected eleven times. You see the difference.', note: 'Unlimited override. The Old Guard rallies.', pos: [0, 0, 0.1], fx: 'old+5 @dubey+10' },
      { id: 'thakur', line: 'Every week a court frees a man I arrested. Give Parliament the last word and the country will thank you.', note: 'Order first. Freedom pays.', pos: [0, 0.1, 0.1], fx: 'old+4 stab+2 free-2 @thakur+10' },
      { id: 'haider', line: 'A narrow override, time-limited, debated in daylight. Older democracies than ours have one. You might even defend it.', note: 'A narrow clause. Much safer in court.', pos: [0, -0.1, -0.15], basic: -0.15, sup: 5, fx: '@haider+10' }
    ],
    clauses: [
      { k: 'scope', t: 'How Parliament overrides', opts: [
        { t: 'Any law, by a simple majority, may be placed beyond review', d: 'The Court can advise. It can no longer stop anything.', pos: [0, 0.1, 0.2], sup: -6, fx: 'free-6' },
        { t: 'Only by two-thirds of both Houses, and only for five years', d: 'A brake with a timer. Every override must be renewed.', pos: [0, 0, -0.15], basic: -0.15, fx: 'free+2' }
      ] },
      { k: 'rights', t: 'Fundamental rights', opts: [
        { t: 'Fundamental rights stay beyond reach', d: 'Speech, faith and liberty remain for the courts alone.', basic: -0.15 },
        { t: 'Rights may be overridden too', d: 'Nothing in the Constitution is out of Parliament\u2019s reach.', basic: 0.05, ovr: { lm: -1, bnp: -1 }, fx: 'free-8 min-6' }
      ] }
    ],
    news: ['PARLIAMENT ABOVE THE COURT', 'The basic structure doctrine is dead. Parliament may now place any law beyond the reach of judges.'],
    eff: G => 'No amendment can now be struck down by the Supreme Court. Freedom falls by 0.5 every session.',
    epi: G => 'You ended the basic structure doctrine. Parliament became sovereign in fact as well as in name, and every government after yours used the override more freely than the last.'
  },
  {
    id: 'recall', t: 'The Right to Recall', amendT: 'Constitution (Recall of Representatives) Amendment', short: 'Recall',
    d: 'Let voters remove their MP in mid-term, by petition and a fresh vote.',
    pitch: 'Avantis vote once in five years and are forgotten for the other four. A recall would make every MP afraid of the voters, which is the point. Your own backbenchers have noticed.',
    pc: 3, pos: [-0.1, -0.2, -0.1], ovr: { lm: 1, rdp: -1 }, basic: 0.15, fed: 0, heat: 10, sup: 8,
    req: G => G.turn >= 2, reqT: 'After your first session',
    propFx: 'pop+6 old-8 youth+4 mid+3 @dubey-8',
    fx: 'youth+5 mid+4 free+3 old-8 +rf_recall',
    chairs: [
      { id: 'pal', line: 'Let the slums sack their MP. You will see how fast the drains get fixed.', note: 'An easy recall. The Populists are thrilled.', pos: [-0.1, 0, 0], sup: 4, fx: 'pop+6 @pal+10' },
      { id: 'nair', line: 'Recall with safeguards: a petition, an audit, then a vote. Accountability, not mob rule.', note: 'A careful design. Reformists pleased.', fx: 'ref+4 @nair+8' },
      { id: 'goenka', line: 'If we must, make the petition so hard that nobody ever completes one. Then we can all say we tried.', note: 'Hard to use. The Old Guard relaxes.', pos: [0.1, 0, 0], sup: -4, fx: 'old+5 @goenka+8' }
    ],
    clauses: [
      { k: 'trig', t: 'The trigger', opts: [
        { t: 'A petition signed by a fifth of voters', d: 'Real teeth. Expect recalls within a year.', sup: 4, fx: 'old-6 pop+4', set: 'recall_easy' },
        { t: 'A petition signed by half of voters', d: 'A high bar. Only the truly hated will fall.', fx: 'old-1' }
      ] },
      { k: 'who', t: 'Whom it covers', opts: [
        { t: 'Members of Parliament only', d: 'A national reform. No state ratification needed.' },
        { t: 'MPs and members of the state assemblies', d: 'Stronger, but the states must ratify it.', fed: 1, ovr: { dsk: -1 }, fx: 'youth+3' }
      ] }
    ],
    news: ['VOTERS CAN NOW SACK THEIR MP', 'The right to recall is law. The first petitions were being printed before the President signed.'],
    eff: G => `Every second session, if approval is below 46%, ${G.flags.recall_easy ? 'four' : 'two'} JPP MPs are recalled. Above 54%, RDP MPs are recalled instead.`,
    epi: G => 'The right to recall made Avanti\u2019s MPs visit their constituencies again. A few of yours never came back from the visit.'
  },
  {
    id: 'sec', t: 'The Second Republic', amendT: 'Constituent Assembly (Second Republic) Act', short: 'New constitution',
    d: 'Summon a Constituent Assembly and write a new Constitution for Avanti.',
    pitch: 'The founders wrote for a poor, newly free country. You could write for the one that exists now. Every faction will try to write itself into the text, and the Court has never accepted that Parliament can replace the Constitution outright.',
    pc: 8, pos: [0.1, 0.1, 0.4], ovr: {}, basic: 0.8, fed: 1, heat: 50, sup: -5, nc: 1,
    req: G => (G.rf?.passed.length || 0) >= 2 || hasEm(G) || (appr(G) >= 58 && seats(G) >= 330), reqT: 'Two radical reforms already in force, a landslide (58% approval and 330 seats), or an Emergency',
    propFx: 'old-4 ref-4 pop-4 stab-4 @shekhawat-10 @dubey-10 @bose+5',
    fx: 'pc+5 stab+6 +second_republic',
    chairs: [
      { id: 'haider', line: 'I have spent my life annotating the old Constitution. I would like to spend what is left writing the new one.', note: 'A scholar\u2019s assembly. Coherent, and harder to strike down.', basic: -0.15, sup: 5, fx: '@haider+15' },
      { id: 'sethi', line: 'If you are going to do this, do it so that no court will ever have to ask whether it was done lawfully.', note: 'A judge\u2019s assembly. The safest in court.', basic: -0.2, fx: '@sethi+10 @cj+10' },
      { id: 'bose', line: 'The President of the Republic presiding over its rebirth. It has a certain symmetry, Prime Minister.', note: 'The President lends his office. The country watches.', sup: 10, fx: '@bose+15 old+2' }
    ],
    clauses: [
      { k: 'char', t: 'The character of the Republic', opts: [
        { t: 'A civic republic: secular, plural, federal', d: 'Citizenship by law, not by birth or faith.', pos: [0, -0.6, -0.4], ovr: { lm: 2, dsk: 2, hpf: 1, bnp: 1, rdp: -2 }, fx: 'min+12 youth+5 old-5', set: 'sr_civic' },
        { t: 'A civilisational republic: one people, one heritage', d: 'The old faith written into the new founding text.', pos: [0.2, 0.8, 0.6], ovr: { rdp: 2, lm: -2, dsk: -2, hpf: -2 }, fx: 'min-15 old+6 stab-3', set: 'sr_civ' }
      ] },
      { k: 'econ', t: 'The economic charter', opts: [
        { t: 'Social rights: work, health and housing guaranteed', d: 'Promises the courts can enforce. Expensive ones.', pos: [-0.6, 0, 0], ovr: { lm: 1 }, fx: 'work+6 farm+4 biz-6' },
        { t: 'A market charter: property and enterprise protected', d: 'Investors will read it twice and smile.', pos: [0.6, 0, 0], fx: 'biz+8 work-4 gdp+0.3' }
      ] },
      { k: 'rat', t: 'Ratified by', opts: [
        { t: 'Seven of thirteen state assemblies', d: 'The states consent to the new Union.' },
        { t: 'A national referendum', d: 'We the people, in the most literal sense.', ref: 1 }
      ] }
    ],
    news: ['THE SECOND REPUBLIC IS BORN', 'A new Constitution comes into force at midnight. The old one goes to the National Archives, under glass.'],
    eff: G => 'Political capital was refilled to the maximum. ' + (G.flags.sr_civ ? 'Minorities and the south recoil; Himavat unrest rose.' : 'Minorities and the south embraced the new charter; Himavat unrest fell.'),
    epi: G => G.flags.sr_civ ? 'You founded the Second Republic on faith and heritage. Half the country celebrates its birthday. The other half does not leave the house that day.' : 'You founded the Second Republic as a civic, plural union. Schoolchildren learn your preamble by heart. Some of them even believe it.'
  }
];
export const REF = Object.fromEntries(REFORMS.map(r => [r.id, r]));

/* ---------- helpers ---------- */
export const frac = (G, salt) => { const x = Math.sin(G.seed * 12.9898 + G.turn * 78.233 + salt * 37.719) * 43758.5453; return x - Math.floor(x); };
export const passedIds = G => (G.rf?.passed || []).map(p => p.id);
const cl = (v, a, b) => Math.max(a, Math.min(b, v));

// the amendment as it stands (or would stand with default choices)
export const billOf = (G, id, R) => {
  const ref = REF[id];
  const pos = [...ref.pos], ovr = { ...ref.ovr };
  let basic = ref.basic, fed = ref.fed, refm = 0;
  const fxs = [ref.fx], sets = [];
  const add = o => {
    if (!o) return;
    if (o.pos) o.pos.forEach((v, i) => { pos[i] += v; });
    basic += o.basic || 0;
    for (const [p, v] of Object.entries(o.ovr || {})) ovr[p] = (ovr[p] || 0) + v;
    if (o.fed) fed = 1;
    if (o.ref) refm = 1;
    if (o.fx) fxs.push(o.fx);
    if (o.set) sets.push(o.set);
  };
  const chair = R?.chair && ref.chairs.find(c => c.id === R.chair);
  if (chair) { pos.forEach((_, i) => { pos[i] += chair.pos?.[i] || 0; }); basic += chair.basic || 0; for (const [p, v] of Object.entries(chair.ovr || {})) ovr[p] = (ovr[p] || 0) + v; }
  for (const c of ref.clauses) add(c.opts[R?.d?.[c.k] ?? 0]);
  if (R?.watered) { ovr.rdp = (ovr.rdp || 0) + 1; basic -= 0.05; }
  if (R?.readdown) basic *= 0.5;
  for (let i = 0; i < 3; i++) pos[i] = cl(pos[i], -1, 1);
  basic = cl(Math.round(basic * 100) / 100, 0, 0.95);
  return { id: 'rf_' + id, t: ref.amendT, amend: 1, pos, ovr, basic, fed, refm, sets, fx: fxs.join(' ') + ' ' + sets.map(s => '+' + s).join(' '), d: ref.d };
};
export const stagesOf = (G, id, R) => {
  const b = billOf(G, id, R);
  const s = ['propose', 'committee', 'draft', 'consult', 'vote'];
  if (b.refm) s.push('ref'); else if (b.fed) s.push('states');
  if (b.basic > 0.05 && !G.flags.rf_override) s.push('court');
  return s;
};
// public pressure: popular reforms sway the smaller parties
export const pressure = R => R ? cl((R.sup - 50) / 40, -0.5, 0.5) : 0;
export const withPressure = (G, R, deals = {}) => {
  const d = { ...deals }, pr = pressure(R);
  if (pr) for (const p of Object.keys(PARTIES)) if (p !== 'jpp' && p !== 'nom') d[p] = (d[p] || 0) + pr;
  return d;
};
export const ratifyWith = (G, b, R) => {
  const pr = pressure(R) * 0.5;
  const bought = R?.stBuy || [];
  const rows = SORDER.map(st => {
    const p = G.gov[st];
    const s = E.stance(G, b, p) + pr;
    const yes = p === 'jpp' || E.position(s) === 'for' || bought.includes(st);
    return { st, p, s, yes, bought: bought.includes(st) };
  });
  const base = E.ratify(G, b).yes;
  for (const r of rows) if (base.includes(r.st)) r.yes = true;
  const yes = rows.filter(r => r.yes).map(r => r.st);
  return { rows, yes, ok: yes.length >= 7 };
};
export const project = (G, id, R, deals = {}) => {
  const b = billOf(G, id, R);
  const dd = withPressure(G, R, deals);
  return { b, ls: E.tally(G, b, 'ls', dd), rs: E.tally(G, b, 'rs', dd), rat: ratifyWith(G, b, R), risk: E.courtRisk(G, b), ref: refProj(G, R) };
};
export const refProj = (G, R) => cl(Math.round(50 + ((R?.sup ?? 45) - 50) * 0.55 + (appr(G) - 50) * 0.35 + (R?.refBoost || 0)), 10, 90);

// can the player propose this reform now? returns [ok, reason]
export const canPropose = (G, id) => {
  const ref = REF[id], RF = G.rf;
  if (passedIds(G).includes(id)) return [false, 'Already in force.'];
  if (RF.act) return [false, RF.act.id === id ? 'In progress.' : `One revolution at a time: the ${REF[RF.act.id].short} reform is under way.`];
  if ((RF.cool[id] || 0) > G.turn) return [false, `Defeated recently. It can return in ${RF.cool[id] - G.turn} session${RF.cool[id] - G.turn > 1 ? 's' : ''}.`];
  if (!ref.req(G)) return [false, 'Condition not met: ' + ref.reqT + '.'];
  if (G.m.pc < costOf(G, id)) return [false, `Needs ${costOf(G, id)} political capital.`];
  return [true, ''];
};
export const costOf = (G, id) => Math.max(1, REF[id].pc - (hasEm(G) ? 2 : 0));

/* ---------- actions (call inside act) ---------- */
export const propose = (G, id) => {
  const ref = REF[id], RF = G.rf;
  E.applyFx(G, `pc-${costOf(G, id)} ${ref.propFx}`);
  RF.act = { id, stage: 'propose', since: G.turn, start: G.turn, chair: null, d: {}, sup: cl(Math.round(38 + (appr(G) - 45) * 0.8 + ref.sup), 5, 90), heat: ref.heat + (hasEm(G) ? -20 : 0), deals: {}, stBuy: [], fails: 0, next: null };
  G.flags['rf_on_' + id] = 1;
  if (ref.nc && seats(G) < 330 && !hasEm(G)) { RF.act.ncDue = G.turn + 1; E.addNews(G, `${CHARS.shekhawat.n.split(' ').pop()} vows to bring down the government`, `The RDP will move a motion of no-confidence over the ${ref.short.toLowerCase()} plan when Parliament next sits.`, 5); }
  E.addNews(G, `Kashyap unveils plan: ${ref.t}`, ref.d + ' The opposition called it "an assault on the Constitution".', 6);
  E.log(G, `Proposed a radical reform: ${ref.t}.`);
};
const finishStage = (G, next) => { const R = G.rf.act; R.next = next; };
export const nextStage = (G) => { const R = G.rf.act; const st = stagesOf(G, R.id, R); return st[st.indexOf(R.stage) + 1]; };
export const appoint = (G, cid) => {
  const R = G.rf.act, ref = REF[R.id], c = ref.chairs.find(x => x.id === cid);
  R.chair = cid; R.sup = cl(R.sup + (c.sup || 0), 0, 100);
  E.applyFx(G, c.fx || '');
  E.addNews(G, `${CHARS[cid].n} to chair ${ref.short} commission`, c.note, 3);
  E.log(G, `${CHARS[cid].n} appointed to chair the commission on ${ref.t}.`);
  finishStage(G, nextStage(G));
};
export const publishDraft = (G, d) => {
  const R = G.rf.act, ref = REF[R.id];
  R.d = { ...d };
  for (const c of ref.clauses) R.sup = cl(R.sup + (c.opts[d[c.k] ?? 0].sup || 0), 0, 100);
  const b = billOf(G, R.id, R);
  E.addNews(G, `Draft ${ref.short.toLowerCase()} amendment published`, ref.clauses.map(c => c.opts[d[c.k] ?? 0].t).join('. ') + '.', 4);
  E.log(G, `Published the draft of the ${ref.amendT}.`);
  finishStage(G, R.consulted ? 'vote' : nextStage(G)); // a redraft goes straight back to Parliament
  return b;
};
export const rest = G => { const R = G.rf.act; R.rested = (R.rested || 0) + 1; E.log(G, `The ${REF[R.id].short} reform was left to rest for a session.`); };
export const abandon = (G, why = 'withdrawn') => {
  const RF = G.rf, R = RF.act; if (!R) return;
  const ref = REF[R.id];
  RF.failed.push({ id: R.id, t: G.turn, why });
  RF.cool[R.id] = G.turn + 4;
  delete G.flags['rf_on_' + R.id];
  RF.act = null;
  E.applyFx(G, 'pc-1 ref-2');
  E.addNews(G, `${ref.t}: the government retreats`, why === 'withdrawn' ? 'The reform has been withdrawn. The opposition is celebrating in the streets it filled.' : `The reform is dead: ${why}.`, 5);
  E.log(G, `${ref.t} ${why === 'withdrawn' ? 'withdrawn' : 'defeated: ' + why}.`);
};
export const enactReform = (G, note) => {
  const RF = G.rf, R = RF.act, ref = REF[R.id];
  const b = billOf(G, R.id, R);
  const mult = (R.watered ? 0.7 : 1) * (R.readdown ? 0.6 : 1);
  E.applyFx(G, b.fx, mult);
  onEnact[R.id]?.(G, R);
  RF.passed.push({ id: R.id, t: G.turn, d: { ...R.d }, chair: R.chair, mult });
  delete G.flags['rf_on_' + R.id];
  RF.done = { turn: G.turn, id: R.id };
  G.done.push('rf_enacted');
  RF.act = null;
  E.addNews(G, ref.news[0], ref.news[1] + (note ? ' ' + note : ''), 9);
  E.log(G, `${ref.amendT} came into force.`);
};
// one-off structural effects of each reform
const onEnact = {
  pres: G => { E.addNews(G, 'Shekhawat: "We will contest the presidency, and win it"', 'The RDP named its leader as its presidential candidate within the hour.', 4); },
  rs: G => {
    if (G.flags.rs_abolished) { for (const p of Object.keys(G.rs)) G.rs[p] = 0; delete G.flags.rs_delay; }
    if (G.flags.rs_council) councilSeats(G);
    else if (G.flags.rs_nonom) G.rs.nom = 0;
  },
  fed: G => {
    if (G.flags.fed_devolve) E.applyFx(G, 'st.dak+3 st.pan+2 st.gau+2 st.sam+2 st.him+3 st.sap+2 st.mad-2 st.sau-2 tr.dsk+15 him-8 @elango+15');
    if (G.flags.fed_central) E.applyFx(G, 'st.mad+3 st.sau+2 st.mar+2 st.dak-4 st.gau-3 st.sam-3 st.him-4 st.pan-2 tr.dsk-25 him+12 stab+3 @elango-25 @dawa-20');
    if (G.flags.fed_coop) E.applyFx(G, 'tr.dsk+6 tr.ksd+4 st.dak+1 st.pan+1');
    if (G.flags.fed_split) { const t = Math.min(6, G.rs.rdp || 0); G.rs.rdp -= t; G.rs.jpp = (G.rs.jpp || 0) + Math.ceil(t / 2); G.rs.bnp = (G.rs.bnp || 0) + Math.floor(t / 2); }
  },
  jud: G => { if (G.flags.cj_out) { G.rel.cj = 25; setCJ(G); E.addNews(G, 'Chief Justice Venkatachalam retires', `${CJ_NEW.n} is sworn in as Chief Justice. Five senior judges leave with his predecessor.`, 5); } },
  ovr: () => {},
  recall: G => {},
  sec: G => { G.m.pc = 12; if (G.flags.sr_civ) E.applyFx(G, 'him+10 tr.dsk-15'); else E.applyFx(G, 'him-6 tr.dsk+8'); }
};
const setCJ = G => { Object.assign(CHARS.cj, G.flags.cj_out ? CJ_NEW : CJ_OLD); };
// Council of States: five members per state for its ruling party
export const councilSeats = G => {
  const rs = Object.fromEntries(Object.keys(G.rs).map(p => [p, 0]));
  for (const st of SORDER) { const p = G.gov[st]; rs[p] = (rs[p] || 0) + 5; }
  rs.nom = G.flags.rs_nonom ? 0 : 12;
  G.rs = rs;
};

/* ---------- module hooks (engine side) ---------- */
export const RF_MOD = {
  id: 'reform',
  init(G) {
    if (!G.rf) G.rf = { act: null, passed: [], failed: [], cool: {}, struck: 0, done: null };
    for (const k of ['sethi', 'haider']) if (!(k in G.rel)) G.rel[k] = 0;
    setCJ(G);
  },
  fx(G, k, v) {
    if (k === 'rf.sup') { if (G.rf?.act) G.rf.act.sup = cl(G.rf.act.sup + v, 0, 100); return true; }
    if (k === 'rf.calm') { if (G.rf?.act) G.rf.act.heat = cl(G.rf.act.heat - v, 0, 100); return true; }
    return false;
  },
  label(k) { return k === 'rf.sup' ? 'Reform support' : k === 'rf.calm' ? 'Calm streets' : null; },
  agenda(G) {
    const RF = G.rf, R = RF?.act, out = [];
    if (RF?.done?.turn === G.turn) out.push(stageItem(G, RF.done.id, 'enacted'));
    if (!R) return out;
    if (R.stage === 'propose') { if (R.since === G.turn && E.STORY['rfp_' + R.id]) out.push(E.STORY['rfp_' + R.id]); }
    else out.push(stageItem(G, R.id, R.stage));
    if (R.stage !== 'propose' && R.heat >= 60) out.push(E.STORY.rfx_protest);
    if (R.stage === 'consult' && !R.cjWarned && billOf(G, R.id, R).basic >= 0.55 && E.STORY.rfx_cj) out.push(E.STORY.rfx_cj);
    return out;
  },
  endSession(G) {
    const RF = G.rf, R = RF.act;
    perSession(G);
    if (!R) return;
    const ref = REF[R.id];
    if (G.done.includes('rfx_cj')) R.cjWarned = 1;
    if (R.stage === 'propose') { R.stage = 'committee'; R.since = G.turn + 1; }
    else if (R.next) { R.stage = R.next; R.next = null; R.since = G.turn + 1; }
    else R.sup = cl(R.sup - 3, 0, 100);
    // the street and the public
    R.sup = cl(R.sup + (appr(G) - R.sup) * 0.08, 0, 100);
    R.heat = cl(R.heat + ref.heat * 0.08 + (R.sup < 40 ? 4 : -3) - (hasEm(G) ? 8 : 0), 0, 100);
    if (R.heat >= 70) { E.applyFx(G, 'stab-2'); E.addNews(G, `Protests against the ${ref.short.toLowerCase()} plan enter another week`, `Marches in ${['Indrapur', 'Saagarpur', 'Kolanur', 'Sitapur'][G.turn % 4]} drew tens of thousands. Police estimate fewer.`, 4); }
  },
  startSession(G) {
    const R = G.rf.act;
    if (R?.ncDue === G.turn) { if (!G.agendaExtra.includes('noconf')) G.agendaExtra.push('noconf'); R.ncDue = null; }
    if (G.flags.pres_full) G.agendaExtra = G.agendaExtra.filter(x => x !== 'noconf');
    if (G.flags.rs_council) councilSeats(G);
    if (G.flags.rs_abolished) for (const p of Object.keys(G.rs)) G.rs[p] = 0;
  },
  // presidential contest on top of the Lok Sabha count
  election(G, out, campaign = {}) {
    if (!G.flags.rf_presidency) return;
    const cv = Object.values(campaign || {}); const camp = cv.length ? cv.reduce((a, b) => a + b, 0) / cv.length : 0;
    const you = cl(Math.round((50 + (appr(G) - 50) * 0.9 + camp * 1.5 + (frac(G, 91) - 0.5) * 4 + (G.flags.fell ? -2 : 0)) * 10) / 10, 20, 80);
    const lsWin = out.outcome !== 'defeat';
    out.pres = { you, rival: Math.round((100 - you) * 10) / 10, win: you > 50, lsWin };
    out.outcome = out.pres.win ? (lsWin ? out.outcome : 'coalition') : 'defeat';
    out.note = out.pres.win ? `Presidential vote: Kashyap ${you}%, Shekhawat ${out.pres.rival}%. You are re-elected President${lsWin ? '.' : ', but the Lok Sabha belongs to the opposition.'}` : `Presidential vote: Shekhawat ${out.pres.rival}%, Kashyap ${you}%. The presidency you built passes to your rival.`;
  },
  seatPower(G) { return G.flags.rf_pr ? (G.flags.lspr_pure ? 1.1 : 2) : 0; },
  endingEdit(G, res, e) {
    const RF = G.rf; if (!RF) return;
    const lines = RF.passed.map(p => REF[p.id].epi(G));
    if (RF.act) { const where = RF.act.stage === 'vote' ? 'before Parliament' : 'at the ' + STAGES[RF.act.stage].toLowerCase() + ' stage'; lines.push(res?.outcome === 'defeat' || G.over ? `Your ${REF[RF.act.id].short.toLowerCase()} reform was still ${where} when your time ran out. It died with your government.` : `Your ${REF[RF.act.id].short.toLowerCase()} reform was still ${where} when the country voted. It waits on your desk.`); }
    if (RF.failed.length && !RF.passed.length) lines.push(`You tried to remake the Republic ${RF.failed.length > 1 ? RF.failed.length + ' times' : 'once'}, and the Republic refused.`);
    if (res?.pres) {
      if (res.pres.win && !res.pres.lsWin) { e.title = 'President, Without a House'; e.sub = `You won the presidency with ${res.pres.you}% of the vote. Shekhawat\u2019s RDP holds the Lok Sabha. Five years of cohabitation begin.`; }
      else if (res.pres.win) { e.title = 'President of the Republic'; e.sub = `Six hundred million voters chose you directly, ${res.pres.you}% to ${res.pres.rival}%. No coalition partner can bring you down now.`; }
      else { e.title = 'The Office You Built'; e.sub = `Rudra Pratap Shekhawat takes the presidency with ${res.pres.rival}% of the vote. He thanked you, in his speech, for the office.`; }
    }
    const i = e.lines.length - 1, n = RF.passed.length;
    if (n && i >= 0) e.lines[i] = e.lines[i].replace(/\.$/, `, and ${n === 1 ? 'one radical reform' : n + ' radical reforms'} that remade the Republic.`);
    e.lines.splice(i < 0 ? 0 : i, 0, ...lines);
  }
};
const perSession = G => {
  const f = G.flags;
  if (f.rf_presidency) E.applyFx(G, 'pc+1');
  if (f.fed_devolve) E.applyFx(G, 'treas-0.12 him-1.5 tr.dsk+1');
  if (f.fed_central) E.applyFx(G, 'stab+0.5 him+1.5 tr.dsk-1 treas+0.05');
  if (f.rf_override) E.applyFx(G, 'free-0.5');
  if (f.rf_recall && G.turn % 2 === 0) {
    const a = appr(G), n = f.recall_easy ? 4 : 2;
    if (a < 46 && G.ls.jpp > 200) { const k = Math.min(n, G.ls.jpp); G.ls.jpp -= k; G.ls.rdp += Math.ceil(k / 2); G.ls.oth += Math.floor(k / 2); E.addNews(G, `Recall: ${k} JPP MPs unseated`, `Voters in ${STATES[SORDER[G.turn % 13]].name} petitioned and won. The government now has ${E.govSeats(G)} seats.`, 5); }
    else if (a > 54 && G.ls.rdp > 60) { const k = Math.min(n, G.ls.rdp); G.ls.rdp -= k; G.ls.jpp += k; E.addNews(G, `Recall: ${k} RDP MPs lose their seats`, 'The JPP won every resulting by-election.', 4); }
  }
};
// desk item for a stage
const SPK = { committee: 'neha', draft: null, consult: 'zoya', vote: 'shekhawat', states: 'elango', ref: 'neha', court: 'cj', enacted: 'bose' };
const PLACE = { committee: 'Cabinet Secretariat', draft: 'From: the Commission', consult: 'The country', vote: 'Parliament House', states: 'Thirteen state assemblies', ref: 'Every polling station in Avanti', court: 'Supreme Court of Avanti', enacted: 'Rashtrapati Bhavan' };
const TITLE = { committee: 'Appoint the commission', draft: 'The draft amendment', consult: 'The country answers', vote: 'The vote in Parliament', states: 'Ratification by the states', ref: 'The referendum', court: 'Judgment day', enacted: 'The new order' };
export const stageItem = (G, id, stage) => {
  const R = G.rf.act;
  const ps = G.flags.neha_gone ? 'desai' : 'neha';
  const sp = stage === 'draft' ? (R?.chair || ps) : SPK[stage] === 'neha' ? ps : SPK[stage];
  return { id: 'rf_' + stage, kind: 'rf', stage, rid: id, title: `${REF[id].short}: ${TITLE[stage]}`, place: PLACE[stage], nodes: { start: { lines: [{ sp, text: '' }], choices: [] } } };
};
export { MAJ };
