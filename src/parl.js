// Passing bills, Lawgivers-style: lobbying meetings, logrolling obligations, and the division.
// The engine's E.stance / E.tally stay the source of truth; lobbying only adds to the `deals` they already read:
//   deals[party] (+0.5 stance per unit), deals.fac[faction] (multiplies that faction's rebels), deals.amended, deals.whip, deals.oth.
import { PARTIES, CHARS, STATES, FACTIONS, turnInfo } from './world.js';
import * as E from './engine.js';

export const MEET_MAX = 3;     // meetings per bill
export const MEET_PC = 1;      // political capital per meeting
export const WHO = { dsk: 'elango', ksd: 'mahender', bnp: 'savitri', lm: 'ghosh', hpf: 'dawa', rdp: 'shekhawat', old: 'dubey', ref: 'leela', pop: 'pal' };
export const isFac = k => k in FACTIONS;
export const nameOf = k => isFac(k) ? FACTIONS[k][0] : PARTIES[k]?.short || k;
export const bshort = b => b.t.replace(/ (Bill|Amendment)$/, '');
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const last = n => CHARS[n]?.n.split(' ').slice(-1)[0];

export const init = G => {
  G.parl ||= {};
  const P = G.parl;
  P.obl ||= []; P.mem ||= {}; P.burn ||= {}; P.n ||= 0;
};

/* ---------- what each side wants (logrolling) ---------- */
// [kind, target, extra]  kinds: bill (pass it), oppose (keep it off the books), grant (state money), post (a berth)
const DEM = {
  dsk: [['oppose', 'lang'], ['oppose', 'water'], ['grant', 'dak', 0.4, 'the Tungara delta canals'], ['oppose', 'a_sim'], ['post', 'dsk', 'give a DSK MP a Cabinet berth', 'A Cabinet berth for the DSK']],
  ksd: [['post', 'agri', 'give the Agriculture ministry to Mahender Singh', 'Agriculture for Mahender'], ['bill', 'msp'], ['oppose', 'farm'], ['grant', 'pan', 0.3, 'new procurement centres'], ['oppose', 'land']],
  bnp: [['bill', 'caste'], ['grant', 'pur', 0.4, 'hostels for Dalit students'], ['oppose', 'twochild'], ['oppose', 'ucc']],
  lm: [['bill', 'gig'], ['oppose', 'labour'], ['oppose', 'psu'], ['bill', 'health'], ['bill', 'reg']],
  hpf: [['oppose', 'a_307'], ['bill', 'a_accord'], ['grant', 'him', 0.2, 'the mountain highway']],
  rdp: [['bill', 'ucc'], ['bill', 'lang'], ['oppose', 'sedition'], ['bill', 'defence']],
  old: [['oppose', 'bonds'], ['oppose', 'lokpal'], ['post', 'old', 'give Rohit Bajaj a ministry', 'A ministry for Bajaj']],
  ref: [['bill', 'labour'], ['bill', 'lokpal'], ['bill', 'psu'], ['bill', 'sez'], ['bill', 'bonds']],
  pop: [['bill', 'reg'], ['grant', 'pur', 0.3, 'free rations in the Purvanchal slums'], ['bill', 'health'], ['bill', 'edu']]
};
const DUE = { bill: 4, oppose: 6, grant: 2, post: 2 };
const enacted = (G, id) => G.laws.includes(id) || G.amends.includes(id);
export const demandFor = (G, k, bill) => {
  init(G);
  const open = G.parl.obl.filter(o => o.st === 'open');
  const av = E.available(G).map(b => b.id);
  const ok = ([kind, tg]) => {
    if (open.some(o => o.k === k && o.kind === kind && o.target === tg)) return false;
    if (kind === 'bill') return tg !== bill.id && av.includes(tg) && !open.some(o => o.kind === 'oppose' && o.target === tg);
    if (kind === 'oppose') return tg !== bill.id && !enacted(G, tg) && !open.some(o => o.kind === 'bill' && o.target === tg);
    if (kind === 'post' && tg === 'agri') return G.cabinet.agri !== 'mahender';
    return true;
  };
  const list = (DEM[k] || []).filter(ok);
  if (!list.length) return null;
  const d = list[(G.turn + bill.id.length) % list.length];
  return mkDemand(G, k, d);
};
const mkDemand = (G, k, [kind, target, a, b]) => {
  const B = kind === 'bill' || kind === 'oppose' ? E.billById(target) : null;
  const due = G.turn + DUE[kind] - 1;
  const by = turnInfo(Math.min(due, 30)).label;
  const desc = kind === 'bill' ? `pass the ${bshort(B)} ${B.amend ? 'Amendment' : 'Bill'}` : kind === 'oppose' ? `keep the ${bshort(B)} ${B.amend ? 'Amendment' : 'Bill'} off the statute book` : kind === 'grant' ? `release \u20b9${a} lakh crore for ${b} in ${STATES[target].name}` : a;
  const short = kind === 'bill' ? `Pass ${bshort(B)}` : kind === 'oppose' ? `Block ${bshort(B)}` : kind === 'grant' ? `\u20b9${a} L Cr for ${STATES[target].name}` : b;
  return { k, who: WHO[k], kind, target, amt: kind === 'grant' ? a : 0, desc, short, due, by };
};

/* ---------- obligations ---------- */
export const openObl = G => (G.parl?.obl || []).filter(o => o.st === 'open');
export const promisedAgainst = (G, id) => openObl(G).filter(o => o.kind === 'oppose' && o.target === id);
export const promisedFor = (G, id) => openObl(G).filter(o => o.kind === 'bill' && o.target === id);
export const commit = (G, dm, bill) => {
  init(G);
  const o = { id: ++G.parl.n, ...dm, t: G.turn, for: bill.t, st: 'open' };
  G.parl.obl.push(o);
  E.log(G, `Promised ${CHARS[o.who].n} to ${o.desc}, for votes on the ${bshort(bill)}.`);
  return o;
};
const rel = (G, o, v) => {
  E.applyFx(G, `@${o.who}${v >= 0 ? '+' : ''}${v}`);
  if (o.k in G.trust) E.applyFx(G, `tr.${o.k}${v >= 0 ? '+' : ''}${v}`);
  if (isFac(o.k)) E.applyFx(G, `${o.k}${v >= 0 ? '+' : ''}${Math.round(v * 0.6)}`);
};
const remember = (G, o, kept) => { (G.parl.mem[o.who] ||= []).push({ t: G.turn, kept: kept ? 1 : 0, desc: o.desc }); };
export const keep = (G, o) => {
  o.st = 'kept'; o.done = G.turn;
  rel(G, o, 6); remember(G, o, true);
  E.log(G, `Kept a promise to ${CHARS[o.who].n}: ${o.desc}.`);
};
export const breakObl = (G, o) => {
  o.st = 'broken'; o.done = G.turn;
  rel(G, o, -20); remember(G, o, false);
  G.parl.burn[o.k] = G.turn + 4;
  const V = VOICE[o.who];
  const nm = CHARS[o.who].n;
  E.addNews(G, isFac(o.k) ? `${last(o.who)}: the Prime Minister broke his word` : `${PARTIES[o.k].short} accuses Kashyap of betrayal`,
    `${nm} says the government promised to ${o.desc} in return for votes on the ${o.for}, and never did. "${V.betray}"`, 4);
  E.log(G, `Broke a promise to ${nm}: ${o.desc}.`);
};
export const deliver = (G, o) => {
  if (o.kind === 'grant') E.applyFx(G, `treas-${o.amt} st.${o.target}+0.6`);
  else if (o.kind === 'post') {
    if (o.target === 'agri') { G.cabinet.agri = 'mahender'; E.applyFx(G, 'ref-3'); }
    else E.applyFx(G, o.target === 'old' ? 'ref-3 pop-2' : 'old-3');
  }
  keep(G, o);
};
export const canDeliver = o => o.st === 'open' && (o.kind === 'grant' || o.kind === 'post');
// end of session (and after each vote, without deadlines)
export const check = (G, eos) => {
  init(G);
  for (const o of openObl(G)) {
    if (o.kind === 'bill') { if (enacted(G, o.target)) keep(G, o); else if (eos && G.turn >= o.due) breakObl(G, o); }
    else if (o.kind === 'oppose') { if (enacted(G, o.target)) breakObl(G, o); else if (eos && G.turn >= o.due) keep(G, o); }
    else if (eos && G.turn >= o.due) breakObl(G, o);
  }
};
export const burned = (G, k) => (G.parl?.burn?.[k] || 0) > G.turn;

/* ---------- lobbying maths ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const FAC_IDEO = { old: [0.3, 0.4, 0.5], ref: [0.6, -0.4, 0.1], pop: [-0.6, 0.1, 0.1] };
export const relOf = (G, k) => (G.rel[WHO[k]] || 0) + (isFac(k) ? (G.fac[k] - 55) * 0.6 : 0);
export const mood = (G, k) => { const r = relOf(G, k); return r > 25 ? 0 : r < -15 ? 2 : 1; };
// how far a meeting option moves them: party units (x0.5 stance) or a faction rebel multiplier
export const effect = (G, k, bill, how) => {
  const fac = isFac(k);
  const near = 1 - dist(bill.pos, fac ? FAC_IDEO[k] : PARTIES[k].ideo) / 1.15;
  const r = relOf(G, k) / 200;
  if (how === 'principle') { const u = cl(0.15 + near * 0.55 + r, 0.05, 0.7); return fac ? { mult: cl(1 - u, 0.35, 0.95), works: u >= 0.4 } : { units: u, works: u >= 0.4 }; }
  if (how === 'trade') return fac ? { mult: 0.2, works: true } : { units: 1.1, works: true };
  if (how === 'pressure') {
    if (k === 'rdp') return { units: 0, works: false, cost: -10 };
    if (fac) return { mult: 0.5, works: true, cost: -8 };
    const co = G.coalition.includes(k);
    return { units: co ? 1.0 : 0.6, works: true, cost: co ? -12 : -15 };
  }
  return {};
};
// who is worth meeting for this bill: parties not firmly for it, factions with rebels
export const targets = (G, bill, deals) => {
  const t = E.tally(G, bill, 'ls', deals);
  const out = [];
  for (const r of t.rows) {
    if (!WHO[r.p]) continue;
    out.push({ k: r.p, n: r.n, s: r.s, pos: r.pos, open: r.pos !== 'for' });
  }
  const rb = E.rebelsBy(G, bill, deals);
  const raw = E.rebelsBy(G, bill, { fac: deals.fac });
  for (const f of ['old', 'ref', 'pop']) if (raw.by[f] !== undefined) out.push({ k: f, n: rb.by[f] || 0, fac: 1, pos: (rb.by[f] || 0) > 0 ? 'rebels' : 'for', open: (raw.by[f] || 0) > 0 });
  return out;
};

/* ---------- voices ---------- */
// g: greeting [warm, cool, hostile]; v: view of the bill [soft for, wavering, against]; ask: names the price ({d});
// pr: [principle works, fails]; deal; conc; thr: [yields, defies]; walk; kept / broke: memory ({o}); betray: Herald quote;
// rx: after the vote [ally pass, ally fail, opponent pass, opponent fail]
export const VOICE = {
  elango: {
    g: ['Prime Minister. Sit, sit. Dakshina always has time for a friend.', 'Prime Minister. My secretary said you wanted ten minutes. I have nine.', 'So the north remembers our address. What is it this time?'],
    v: ['The {b}? We can live with it. Living is not the same as cheering.', 'The {b} has good lines and bad lines. My MPs read only the bad ones.', 'The {b} is written in Indrapur, for Indrapur. Dakshina will not lift a finger for it.'],
    ask: 'Twenty-four votes do not come free. {d}, and the DSK stands with you.',
    pr: ['You argue like a Saagarpur lawyer. Fine. I will tell my MPs it is good for the south.', 'Principles. Very nice. My voters cannot eat principles, Prime Minister.'],
    deal: 'Done. Write it down somewhere you will not lose it. I will not lose my copy.',
    conc: 'A smaller bill is a safer bill. My people will call it a southern victory, and I will let them.',
    thr: ['You would really cut Dakshina\u2019s share? All right. This once. Remember that I remember.', 'Threats? From a man with a five-seat majority? Count again, Prime Minister.'],
    walk: 'Go, then. The door opens both ways.',
    kept: 'You kept your word: {o}. In the south that is rarer than rain.',
    broke: 'Last time you promised to {o}. Dakshina is still waiting.',
    betray: 'Indrapur writes its promises on water.',
    rx: ['The south voted with you today. Do not make me regret it on the evening news.', 'We lost. Next time, count before you call, Prime Minister.', 'Indrapur has its law. Dakshina has a long memory.', 'For once, the House listened to the south.']
  },
  mahender: {
    g: ['Kashyap-ji! Come, have some lassi. Real milk, from Panchnad.', 'Kashyap-ji. The sowing has started and you call me to Indrapur. Speak.', 'My farmers ask me why I still sit with you. I have no good answer.'],
    v: ['The {b} does not hurt the fields. I can carry my boys on it.', 'The {b}. Half my MPs say yes, half say no, and the other half want to know what is in it for the village.', 'The {b} is a city man\u2019s law. My farmers will not swallow it.'],
    ask: 'A wrestler does not give away a hold for nothing. {d}. Then we talk votes.',
    pr: ['Hm. Put like that, it is not so bad for the village. Fine, fine.', 'Big words, Kashyap-ji. Big words do not fill a granary.'],
    deal: 'Shake my hand. In Panchnad, a handshake is a contract. Do not make me sue.',
    conc: 'Softer is better. The village does not like sudden things.',
    thr: ['You play rough for a lawyer. Fine. The KSD votes aye. But the mandi will hear of this.', 'Throw me out of the coalition, then. See who carries Panchnad for you.'],
    walk: 'Walk, then. The fields will still be there tomorrow. Will you?',
    kept: 'You did what you said: {o}. My farmers noticed.',
    broke: 'You promised to {o}. My farmers have not forgotten. Neither have I.',
    betray: 'In Panchnad we have a word for a man who breaks a handshake. I will not use it in a newspaper.',
    rx: ['The farmers stood with you today, Kashyap-ji. Remember who planted the seed.', 'We lost the bout. Get up, dust off. That is wrestling.', 'You have your law. Pray it rains for you.', 'The House said no. Even the city sometimes listens to the village.']
  },
  savitri: {
    g: ['Prime Minister. You came yourself. My people will notice that.', 'Prime Minister. Purvanchal is listening. It usually is not listened to.', 'You need my votes. You did not need my people last month.'],
    v: ['The {b} does no harm to my people. That is a low bar. You cleared it.', 'The {b} could help my people, or help the same families it always helps. Tell me which.', 'The {b} will be paid for by the people at the bottom. It always is.'],
    ask: 'I do not sell votes. I trade them for my people. {d}.',
    pr: ['You believe it. I can tell. Very well, I will carry the BNP.', 'A good speech. I have heard many. The sweepers in my colony have heard more.'],
    deal: 'Then we have an agreement. My people will hold you to it, and so will I.',
    conc: 'A smaller step is still a step. We will take it.',
    thr: ['So that is how it is. The BNP will vote aye. Purvanchal will remember why.', 'I rose from a sweeper\u2019s broom to this chair, Prime Minister. You do not frighten me.'],
    walk: 'Go. I have a state to run.',
    kept: 'You kept your word: {o}. My people saw it.',
    broke: 'You promised to {o}. My people are used to broken promises. I hoped yours would be different.',
    betray: 'The powerful always forget the promises they make to the poor.',
    rx: ['Today the bottom of Avanti had a vote. Keep it that way.', 'We lost. The poor are used to losing. I am not.', 'The government has its law. My people have the bill for it.', 'The House said no. Somebody remembered who pays.']
  },
  ghosh: {
    g: ['Comrade Prime Minister! Tea? It is terrible, but it is honest.', 'Prime Minister. As the poet said, the hour is late and the agenda long. Go on.', 'The ruling class sends its emissary. Speak, I am taking notes.'],
    v: ['The {b} is not socialism. But it is not a crime. We might abstain in its favour.', 'The {b}. On Monday it looks like progress, on Tuesday like a gift to the bosses. Today is Wednesday.', 'The {b} is a gift to capital with a ribbon on it. The Lok Morcha will vote no.'],
    ask: 'Politics is an exchange of values, Prime Minister. Ours are simple. {d}.',
    pr: ['You have read your history, I see. Very well. The workers can live with this.', 'Fine words. The old poets wrote better ones, and they also wanted something in return.'],
    deal: 'A deal, then. I will write it in my diary in red ink. That is how I remember.',
    conc: 'A smaller compromise with capital. That is almost a victory. I will call it one.',
    thr: ['The last Emergency taught us how to bend without breaking. We bend. This time.', 'Threaten a communist? We were threatened by better men, in worse prisons.'],
    walk: 'History will judge this meeting. Lightly, I suspect.',
    kept: 'You honoured your word: {o}. I have crossed it out in red ink. Fondly.',
    broke: 'You promised to {o}. It is still in my diary, in red.',
    betray: 'A bourgeois promise is a cheque drawn on an empty account.',
    rx: ['A small step for the working class. I will write a small poem about it.', 'Defeat is a teacher. Today it taught arithmetic.', 'The House has passed another gift to the rich. The streets will reply.', 'The House said no. Somewhere a mill worker is smiling and does not know why.']
  },
  dawa: {
    g: ['Prime Minister. In the mountains we say a guest brings weather. You bring good weather today.', 'Prime Minister. Four seats. You came a long way for four seats.', 'The last time Indrapur visited, it brought a curfew. What do you bring?'],
    v: ['The {b} does not touch the mountains. We can be generous.', 'The {b}. We will think about it. We think slowly; we think well.', 'The {b} is one more thing decided in the plains for the mountains. No.'],
    ask: 'Four votes can tip a scale. {d}.',
    pr: ['You speak plainly. In Himavat that is respected. We will vote with you.', 'Snow does not move because you argue with it, Prime Minister.'],
    deal: 'Agreed. The glaciers keep records for ten thousand years. So do we.',
    conc: 'Smaller is wiser. The HPF can carry this.',
    thr: ['You have the army and we have patience. Today, you win. The mountain waits.', 'Do your worst. We have survived worse winters than you.'],
    walk: 'The road down is easier than the road up.',
    kept: 'You kept your word: {o}. The mountains noticed.',
    broke: 'You promised to {o}. The snow melted. The promise did not come.',
    betray: 'The plains make promises in summer and forget them by winter.',
    rx: ['The mountains voted with the plains today. Do not let it be the last time.', 'We lost. In Himavat, we are used to waiting.', 'Another law from the plains. The mountains will read it slowly.', 'For once, four votes mattered.']
  },
  shekhawat: {
    g: ['Prime Minister. To what do I owe the honour? Do sit. The chair is comfortable. I have tried it in my dreams.', 'Prime Minister. You need the opposition. How the wheel turns.', 'The Prime Minister comes begging. Let the record show I offered him water.'],
    v: ['The {b} is, I admit, a patriotic measure. I do not enjoy admitting it.', 'The {b}. My party might support it. My party might also enjoy watching you lose.', 'The {b} is a disgrace, and the RDP will say so on every channel in the country.'],
    ask: 'Nothing in politics is free, Prime Minister. Not even patriotism. {d}.',
    pr: ['Very well. The RDP puts the nation first. You will notice that I said so first.', 'A fine speech. Save it for the House, where it will also fail.'],
    deal: 'Done. I look forward to reminding you of it in public.',
    conc: 'A weaker bill from a weaker government. I accept your surrender.',
    thr: ['Careful, Prime Minister. Very well, I will not oppose it. I will simply remember.', 'You threaten me? I commanded a battalion on the northern front.'],
    walk: 'Leaving so soon? The nation will be relieved.',
    kept: 'You delivered: {o}. I was almost disappointed.',
    broke: 'You promised to {o}. I have it on tape, Prime Minister.',
    betray: 'The Prime Minister\u2019s word is worth exactly what he paid for it.',
    rx: ['Even a stopped clock. The RDP voted for the nation, not for him.', 'The government cannot count. How will it run a country?', 'Today the government passed a law. Tomorrow the people will pass judgment.', 'The government cannot even pass its own bills. How long can it last?']
  },
  dubey: {
    g: ['Arvind-ji, beta. Come. You never visit an old man unless you need something. Good. That is politics.', 'Arvind-ji. The party is like a joint family. Everyone eats, everyone complains.', 'Prime Minister. You remembered the way to my house. The MPs have been asking if you would.'],
    v: ['The {b}? The Old Guard will grumble and vote. That is our nature.', 'The {b}. Some of my people are unhappy. Unhappy people need attention.', 'The {b} cuts the people who carried you into that chair. They will not vote for their own funeral.'],
    ask: 'Loyalty is a two-way road, Arvind-ji. {d}, and the Old Guard is with you.',
    pr: ['You talk like a statesman now. I made a good choice. Fine, I will speak to them.', 'Ideals are for the Reformists, Arvind-ji. My boys need something they can hold.'],
    deal: 'That is how a family works. Give and take. I will tell them tonight.',
    conc: 'Good. Never take the whole meal when half will do.',
    thr: ['So the student teaches the teacher. Very well. They will vote. I will not forget the lesson.', 'Threaten me? I chose you, Arvind-ji. I can unchoose.'],
    walk: 'Go. But a Prime Minister who does not listen to his party stops being one.',
    kept: 'You kept your word: {o}. The old men noticed.',
    broke: 'You promised to {o}. In this party, Arvind-ji, we remember debts.',
    betray: 'In my day, a leader who forgot his promises did not stay leader long.',
    rx: ['The family held together. Do not take that for granted.', 'We lost. In fifty years I have lost many times. Never because I could not count.', 'They passed it. Fine. Everything passes in the end.', 'The House said no. Perhaps now you will listen to old men.']
  },
  leela: {
    g: ['Prime Minister. Good. I have charts. You will like the third one.', 'Prime Minister. I have twelve minutes before a call with the Reserve Bank.', 'Ah. The Prime Minister remembers the Reformists exist.'],
    v: ['The {b} is not elegant, but the numbers hold. The Reformists will vote for it.', 'The {b}? Half of it is reform. The other half is a pension for someone\u2019s cousin.', 'The {b} is bad economics dressed as kindness. Our MPs will not put their names to it.'],
    ask: 'I want something measurable. {d}, by a date I can circle.',
    pr: ['Fine. Your argument is better than your bill. I will whip our people.', 'That is a slogan, Prime Minister, not an argument.'],
    deal: 'Agreed. I am putting it in a spreadsheet. Spreadsheets do not forget.',
    conc: 'A narrower bill does less damage. I can sell that to the young MPs.',
    thr: ['So it is like that now. Very well. They will vote. I will update my priors about you.', 'Sack us, then. Explain it to the bond markets.'],
    walk: 'Fine. I will be at my desk, doing the government\u2019s homework.',
    kept: 'You delivered: {o}. On time, almost. That is new for this government.',
    broke: 'You promised to {o}. The deadline passed. I keep a spreadsheet.',
    betray: 'A promise without a deadline is a press release.',
    rx: ['The numbers held. Now make it work in the districts.', 'We lost because we did not do the arithmetic. Next time, I do it.', 'They passed it anyway. I will write the memo explaining why it fails.', 'Defeated. Perhaps now we can draft it properly.']
  },
  pal: {
    g: ['PM sahib! Come, come, the people of Purvanchal salute you!', 'PM sahib. The slums are watching what you do this session.', 'Oh, now the PM remembers the poor man\u2019s MP.'],
    v: ['The {b}? Fine for the poor. I can sell it in a rally.', 'The {b}. My people ask one thing: what is in it for the man with no roof?', 'The {b} is a gift to the bankers. The Populists will not touch it.'],
    ask: 'The poor do not eat speeches, PM sahib. {d}. Then my boys will vote.',
    pr: ['When you say it like that, I can sell it on a stage. Done.', 'Beautiful words, PM sahib. Say them in a slum and see who claps.'],
    deal: 'Done! I will announce it at my rally on Sunday. Do not make a liar of me.',
    conc: 'Softer! Good. Hard laws always land on soft people.',
    thr: ['You would take my ticket? Fine, fine. We vote. But the people will hear of this.', 'Throw me out! I will hold a rally outside your office the same day.'],
    walk: 'Go, go. The people are patient. Up to a point.',
    kept: 'You kept your word: {o}. I told the whole of Purvanchal.',
    broke: 'You promised to {o}. I told the whole of Purvanchal. Now I have to tell them again.',
    betray: 'The PM promised the poor and paid the rich. Same old story.',
    rx: ['A good day for the common man! I am calling a rally.', 'We lost, but the people will remember who stood with them.', 'They passed it. I will be at the slums tomorrow, explaining.', 'Defeated! The people win one, for once.']
  }
};
const SPEECH = {
  principle: ['Forget the party for a minute. Is the {b} good for the people who sent you here?', 'Read it again. This is what your voters asked for, even if they did not ask for me.', 'History will ask who stood up for the {b}. I would like your name on the right side.'],
  trade: 'Agreed. I will {d}. You have my word.',
  concession: 'Suppose we soften it. Narrower scope, slower rollout. Would that bring you over?',
  pressure: { co: 'Your ministers serve at my pleasure. I would hate to reshuffle in the middle of a session.', opp: 'The central grants for your state come up for review next month. Let us keep things friendly.', fac: 'The ticket lists for 2035 are drawn up in my office. Remember that.', rdp: 'Vote against this and I will tell the country you put party before nation.' },
  walk: 'I can see we are wasting each other\u2019s time.'
};
const fill = (s, o) => s.replace(/\{(\w)\}/g, (m, k) => o[k] ?? m);
export const opening = (G, k, bill, t, dm) => {
  const who = WHO[k], V = VOICE[who];
  const lines = [];
  const mem = (G.parl?.mem?.[who] || []).filter(m => G.turn - m.t <= 6).slice(-1)[0];
  lines.push(mem ? fill(mem.kept ? V.kept : V.broke, { o: mem.desc }) : V.g[mood(G, k)]);
  const vi = t.fac ? (t.n === 0 ? 0 : t.n > 12 ? 2 : 1) : t.s >= 0.2 ? 0 : t.s > -0.2 ? 1 : 2;
  lines.push(fill(V.v[vi], { b: bill.t }));
  if (dm && !burned(G, k)) lines.push(fill(V.ask, { d: dm.desc[0].toUpperCase() + dm.desc.slice(1) }));
  else if (burned(G, k)) lines.push('And do not offer me another promise. I have seen what yours are worth.');
  return lines;
};
export const speech = (G, k, bill, how, dm) => {
  const b = bill.t;
  if (how === 'principle') return fill(SPEECH.principle[(G.turn + k.length) % 3], { b });
  if (how === 'trade') return fill(SPEECH.trade, { d: dm.desc });
  if (how === 'pressure') return SPEECH.pressure[k === 'rdp' ? 'rdp' : isFac(k) ? 'fac' : G.coalition.includes(k) ? 'co' : 'opp'];
  return SPEECH[how];
};
export const reply = (G, k, how, eff) => {
  const V = VOICE[WHO[k]];
  if (how === 'principle') return V.pr[eff.works ? 0 : 1];
  if (how === 'trade') return V.deal;
  if (how === 'concession') return V.conc;
  if (how === 'pressure') return V.thr[eff.works ? 0 : 1];
  return V.walk;
};

/* ---------- after the vote ---------- */
export const reactions = (G, bill, ok, ls, met) => {
  const row = p => ls.rows.find(r => r.p === p);
  const ally = met.find(k => isFac(k) || row(k)?.pos === 'for') || (G.coalition.find(p => p !== 'jpp' && row(p)?.pos === 'for')) || 'old';
  const allyWho = WHO[ally] || 'dubey';
  const noes = ls.rows.filter(r => r.p !== 'oth' && r.pos === 'against' && WHO[r.p] && r.p !== ally).sort((a, b) => b.n - a.n);
  const opp = noes[0]?.p || (ally !== 'rdp' ? 'rdp' : 'lm');
  return [
    { who: allyWho, text: VOICE[allyWho].rx[ok ? 0 : 1] },
    { who: WHO[opp], text: VOICE[WHO[opp]].rx[ok ? 2 : 3] }
  ];
};
export const MOD = { id: 'parl', init, endSession(G) { check(G, true); } };
