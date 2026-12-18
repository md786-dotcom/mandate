// The Union Budget as a session of its own: survey, consultations, drafting, cabinet, speech, markets, Finance Bill.
// Progress lives in G.econ.bs (one per budget scene id), so a reload resumes at the same step; every effect is applied
// inside one act() and guarded by a flag on bs, so it happens once. All money comes from econ.js fiscal().
import * as E from './engine.js';
import { CHARS, MINISTRIES, turnInfo } from './world.js';
import * as M from './econ.js';

/* ---------- people ---------- */
CHARS.bhave = { n: 'Dr. Siddhant Bhave', r: 'Chief Economic Adviser', p: 'm 2 side s 0 rect blazer #2f3b35 0 m', bio: 'Writes the Economic Survey every January. Believes every number has a mother, and that he has met most of them.' };
CHARS.sethi = { n: 'Vandana Sethi', r: 'President, Avanti Chamber of Commerce', p: 'f 2 bob k 0 0 blazer #3a2f3f earrings m', bio: 'Runs a steel-pipe empire in Konkan and speaks for forty thousand firms. Patient, until the third meeting.' };

export const STEPS = [['survey', 'Survey'], ['consult', 'Consult'], ['draft', 'Draft'], ['cabinet', 'Cabinet'], ['speech', 'Speech'], ['market', 'Markets'], ['vote', 'Finance Bill']];
export const stepIx = s => s === 'open' ? -1 : s === 'done' ? STEPS.length : STEPS.findIndex(x => x[0] === s);
export const MEETS = 2, HEADS_MAX = 3, ANCHOR = 4.5;
export const yearOf = G => +turnInfo(G.turn).start.split(' ')[1];
export const fy = G => { const y = yearOf(G); return `${y}\u2013${String(y + 1).slice(2)}`; };
export const finId = G => E.speakerId(G, 'fin');
export const lastName = id => (CHARS[id]?.n || id).replace(/^(Dr\. |Ch\. |Gen\. \(retd\) )/, '').split(' ').slice(-1)[0];
const r1 = v => Math.round(v * 10) / 10;
export const Lc = v => '\u20b9' + (Math.round(v * 100) / 100).toFixed(2) + ' L Cr';
// lower-case only the first letter, so proper names inside survive
export const lc1 = s => s.replace(/^\w/, c => c.toLowerCase());
export const L1 = v => '\u20b9' + r1(v).toFixed(1) + ' L Cr';

/* ---------- state ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
export function bsOf(G, sc) {
  const e = G.econ;
  if (!e.bs || e.bs.id !== sc.id) {
    const items = clone(e.items || []);
    e.bs = {
      id: sc.id, t: G.turn, step: 'open', frame: null, met: [], asks: {}, cur: null, cab: null, heckle: null, applied: 0, mkt: null, vote: null, fast: 0,
      draft: { budget: { ...G.budget }, tax: { ...e.tax }, borrow: e.borrow, keep: items.map(x => x.id), asks: [], heads: [] },
      prev: { budget: { ...G.budget }, tax: { ...e.tax }, borrow: e.borrow, items }
    };
  }
  return e.bs;
}
export const bsPeek = (G, sc) => G.econ?.bs?.id === sc.id ? G.econ.bs : null;

/* ---------- the consultations ---------- */
const gov = G => M.governor(G);
const party2 = G => finId(G) === 'pal' ? 'yadav' : 'pal';
export const GROUPS = {
  chamber: {
    n: 'The Chamber of Commerce', place: 'Chamber House, Saagarpur', bg: 'bank', who: () => 'sethi', tease: 'Industry wants a reason to build here',
    item: { id: 'acc_dep', n: 'Accelerated depreciation for new factories', cost: 0.25, fx: 'biz+3 eco.mfg+0.3 eco.fdi+1.5', spk: 'For industry: accelerated depreciation on all new plant and machinery. If you build in Avanti, the tax code will help you pay for it.' },
    lines: G => [
      [null, 'A boardroom on the thirtieth floor. Forty chief executives, forty glasses of water nobody touches, and the harbour behind them like a promise.'],
      ['sethi', 'Prime Minister. Forty of our members flew in for this. Most of them would like to know whether to build their next plant in Avanti or in the Concord.'],
      ['sethi', G.econ.tax.corp >= 25 ? `Corporate tax is ${G.econ.tax.corp}%. Our neighbours charge less and ask fewer questions.` : 'You have been kind on rates. Kind is not the same as competitive.'],
      ['sethi', 'One line in the budget will do it. Accelerated depreciation on new plant and machinery. You lose a little revenue now. You get the factories.']
    ],
    re: {
      promise: [['sethi', 'Then I will tell them tonight. In writing, if you do not mind. Businessmen trust ink.'], [null, 'Forty phones come out of forty pockets before you reach the door.']],
      hear: [['sethi', 'Weighed. Of course. We will read the budget closely, Prime Minister. Every line.']],
      refuse: [['sethi', 'Then they will find customers, and factories, somewhere else.'], [null, 'Her smile does not move. Two of the forty are already looking at their watches.']]
    },
    say: { promise: '"You will have it. Tell your members to start building."', hear: '"I hear you. The Finance Minister will weigh it against everything else."', refuse: '"Factories need customers more than tax breaks. Not this year."' },
    broke: ['Industry says budget ignored its one request', 'Vandana Sethi said the Chamber "was promised a line and got a footnote". Two members announced plants in the Concord the same afternoon.'], brokeFx: 'biz-3 eco.fdi-1'
  },
  unions: {
    n: 'The Trade Unions', place: 'Mazdoor Bhavan, Indrapur', bg: 'street', who: () => 'ghosh', tease: 'The unions want a pension people can live on',
    item: { id: 'pension', n: 'Minimum pension raised to \u20b93,000 a month', cost: 0.3, fx: 'work+3 pop+2 eco.pov-0.3', spk: 'The minimum pension will rise to three thousand rupees a month. Those who built this country will not count coins in their old age.' },
    lines: G => [
      [null, 'A hall that smells of tea and old posters. Eleven union leaders at one long table, and Anirban Ghosh at its head as if he had built it himself.'],
      ['ghosh', G.m.unemp > 8 ? `Unemployment is ${G.m.unemp}%, comrade Prime Minister. The young cannot find work and the old cannot afford to stop.` : `Prices are up ${G.m.inf}% and the minimum pension has not moved in six years. Our retired members do arithmetic every morning.`],
      ['ghosh', 'Our charter has twenty-two demands. I will give you one, as a courtesy. Raise the minimum pension to three thousand rupees a month.']
    ],
    re: {
      promise: [['ghosh', 'In the speech. I have heard many speeches.'], [null, 'But he writes the figure on the back of his hand in blue ink, and shows it to the table.']],
      hear: [['ghosh', 'Listening is free. The pension is not. We will see which of the two you can afford.']],
      refuse: [['ghosh', 'The treasury carries the Mehra Group well enough.'], [null, 'Someone at the back starts to clap, slowly. Ghosh does not stop him.']]
    },
    say: { promise: '"Three thousand. It will be in the speech."', hear: '"I cannot promise numbers in a room like this. But I am listening."', refuse: '"The treasury cannot carry it. Not this year."' },
    broke: ['Unions call budget "a betrayal of the pensioner"', 'Anirban Ghosh held up his hand at a rally in Gaudadesh, the figure still written on it. "Three thousand," he said. "He said it to my face."'], brokeFx: 'work-3'
  },
  farmers: {
    n: 'The Farmers', place: 'Kisan Ghat, Panchnad', bg: 'field', who: () => 'mahender', tease: 'The village wants cheaper fertiliser',
    item: { id: 'fert', n: 'Fertiliser price freeze and a procurement bonus', cost: 0.35, fx: 'farm+3 tr.ksd+5 eco.agri+0.3', spk: 'For the farmer: the price of fertiliser is frozen for a year, and every quintal sold at procurement earns a bonus on top of the support price.' },
    lines: G => [
      [null, 'A shamiana at the edge of a wheat field. Charpoys, a loudspeaker nobody has switched off, and Mahender Singh in a clean white kurta.'],
      ['mahender', G.econ.rain < -2 ? 'The monsoon failed us, Kashyap-ji. The fields did their part. The sky did not.' : 'Diesel up, urea up, and the mandi price where it was when my father sold wheat. The village is doing sums it cannot win.'],
      ['mahender', 'Freeze the fertiliser price for a year and give a bonus at procurement. Small things. The village notices small things.']
    ],
    re: {
      promise: [['mahender', 'Shake on it. In Panchnad, a handshake is the budget.'], [null, 'His grip is a wrestler\u2019s. You feel it for an hour.']],
      hear: [['mahender', 'Numbers. The city always needs numbers first. The village needs rain, and you.']],
      refuse: [['mahender', 'Fix the mandis. Very good. My farmers will eat that next year, then.'], [null, 'The loudspeaker crackles into a film song. Nobody laughs.']]
    },
    say: { promise: '"Done. Tell the village it is coming."', hear: '"I need to see the numbers first, Mahender-ji."', refuse: '"Subsidies are not a plan. I want to fix the mandis instead."' },
    broke: ['KSD: "The handshake was a lie"', 'Mahender Singh told farmers at Kisan Ghat that the Prime Minister shook his hand on fertiliser prices and then "washed it". KSD ministers skipped the cabinet tea.'], brokeFx: 'farm-3 tr.ksd-8'
  },
  states: {
    n: 'The State Finance Ministers', place: 'Vigyan Mandapam, Indrapur', bg: 'office', who: () => 'elango', tease: 'The states want their share back',
    item: { id: 'states', n: 'Special assistance to the states, the Tungara delta canals named', cost: 0.4, fx: 'tr.dsk+6 st.dak+0.5 stab+1', spk: 'Special assistance to the states, untied, and in it the canals of the Tungara delta, by name. The Union is only as strong as its poorest state.' },
    lines: G => [
      [null, 'Thirteen state finance ministers around a horseshoe table. Each has brought a letter. Each letter is longer than the last.'],
      ['kalai', 'Dakshina sends the Centre two rupees in tax for every rupee it gets back, Prime Minister. We are not complaining. We are counting.'],
      ['elango', G.flags.tribunal ? 'Your tribunal is sitting on the Tungara. The canals in the delta cannot sit and wait with it.' : 'The delta canals are silting up while the heartland builds dams. Indrapur knows. Indrapur does nothing.'],
      ['elango', 'Special assistance to the states. A real figure, in the budget, with the Tungara delta canals named in it. The opposition states will thank you too. They will not say it aloud.']
    ],
    re: {
      promise: [['elango', 'Then I will sit in the gallery and listen for my canals.'], ['kalai', 'I will draft the press release now, sir. Before anyone in North Block changes their mind.']],
      hear: [['elango', 'The Centre\u2019s purse has limits for the south. For Madhyadesh it is a well with no bottom.']],
      refuse: [['elango', 'Raise our own revenue. We raise yours, Prime Minister. That is the whole problem.'], [null, 'Kalaivani Selvam closes her folder very gently. It is somehow worse than a slammed door.']]
    },
    say: { promise: '"Name the canals. You will hear them in the speech."', hear: '"The Centre\u2019s purse has limits. I will do what it allows."', refuse: '"The states must raise their own revenue first."' },
    broke: ['Dakshina: "Our canals were promised, then forgotten"', 'T. R. Elango walked out of the gallery during the speech. Kalaivani Selvam released the minutes of the meeting, with the Prime Minister\u2019s words underlined.'], brokeFx: 'tr.dsk-8 st.dak-0.5'
  },
  governor: {
    n: 'The Reserve Bank', place: 'Mint Street, Saagarpur', bg: 'bank', who: gov, tease: 'The Governor wants a number she can hold you to',
    item: { id: 'anchor', n: `A deficit anchor of ${ANCHOR}% of GDP, stated in the speech`, cost: 0, pledge: ANCHOR, fx: 'eco.cred+4 eco.score+2', spk: `And we commit, in this House, to a fiscal deficit no higher than ${ANCHOR} percent of national income. Hold us to it.` },
    lines: G => gov(G) === 'iyer' ? [
      [null, 'The Governor\u2019s office has no art on the walls. Only a clock, set two minutes fast.'],
      ['iyer', `Inflation is ${G.m.inf}%. ${G.m.inf > 6 ? 'That is above our band, and I am the one who has to bring it down.' : 'Inside our band, for now. Budgets are how that changes.'}`],
      ['iyer', `Last year\u2019s deficit was ${G.econ.last?.defPct ?? '?'}% of GDP. Every rupee you borrow, I have to stop from becoming a price rise.`],
      ['iyer', `I am not asking for money. I am asking for a number. Write a deficit anchor of ${ANCHOR}% into the speech, and keep it.`]
    ] : [
      [null, 'The Governor\u2019s office. Venugopal has hung three new photographs, all of himself with ministers.'],
      ['venu', 'The Bank is entirely at the government\u2019s disposal, Prime Minister. I say that with respect.'],
      ['venu', `Inflation is ${G.m.inf}%. The markets ask me whether anyone in Indrapur is still counting.`],
      ['venu', `If you could say a number in the speech. A deficit anchor, ${ANCHOR}%. It would help me look like a central bank.`]
    ],
    re: {
      promise: G => gov(G) === 'iyer' ? [['iyer', 'Words are cheap, Prime Minister. Numbers in a speech are not. Thank you.']] : [['venu', 'Thank you, Prime Minister. I will try to look surprised when you say it.']],
      hear: G => gov(G) === 'iyer' ? [['iyer', 'Aims are what we have when we do not want to be held to anything.']] : [['venu', 'Of course. Of course. Aims are good.']],
      refuse: G => gov(G) === 'iyer' ? [['iyer', 'It always can wait. Until the day it cannot, and then it is my day, not yours.'], [null, 'She stands before you do, which governors do not do.']] : [['venu', 'Growth first. Yes. I will tell the markets something.']]
    },
    say: { promise: `"${ANCHOR} percent. You have my word, and it will be in the speech."`, hear: '"I will aim for it. I will not put it in writing."', refuse: '"Growth first. The deficit can wait a year."' },
    broke: ['Reserve Bank: the government missed its own deficit anchor', 'The Governor said a target "is only useful if it is hit". Bond yields rose eight basis points by the close.'], brokeFx: 'eco.cred-6 eco.score-3'
  },
  party: {
    n: 'The Party', place: 'JPP headquarters, Indrapur', bg: 'office', who: () => 'dubey', tease: 'The party wants something the voters can see',
    item: { id: 'waiver', n: 'Farm loan waiver for small farmers', cost: 0.6, fx: 'farm+4 pop+4 old+2 ref-3 eco.score-2 eco.bank-3', spk: 'For every farmer with less than five acres, outstanding crop loans up to one lakh rupees are waived. The slate is clean.' },
    lines: G => [
      [null, 'The President\u2019s room at party headquarters. Marigolds, a portrait of the founder, and the smell of sugar in the tea.'],
      ['dubey', 'Arvind-ji. The budget is the one day a year the voter believes the government has money. Let us not disappoint him.'],
      [party2(G), party2(G) === 'pal' ? 'PM sahib, a loan waiver. Every farmer under five acres. The rallies will write themselves.' : 'Prime Minister, a loan waiver. In Madhyadesh that is not a scheme. It is a religion.'],
      ['dubey', 'The economists will say the bond markets will cry. Let them cry. Bond markets do not vote in Madhyadesh. A farm loan waiver, beta. That is the party\u2019s price for a quiet session.']
    ],
    re: {
      promise: G => [['dubey', 'Good. See, it is not so difficult to be loved.'], [party2(G), party2(G) === 'pal' ? 'I am announcing it on Sunday, PM sahib. Before the Finance Ministry finds a calculator.' : 'Madhyadesh will light lamps for you.']],
      hear: () => [['dubey', 'The Finance Ministry. Yes. Remind me, who appointed the Finance Minister?']],
      refuse: () => [['dubey', 'You have started to sound like a man who does not need the party.'], [null, 'Nobody says anything. The tea goes cold in eleven cups.']]
    },
    say: { promise: '"The party will have its waiver."', hear: '"Let me see what the Finance Ministry says."', refuse: '"No waiver. It rewards the banks, not the farmers."' },
    broke: ['Dubey camp fumes as loan waiver vanishes from budget', 'Party workers in Madhyadesh tore down posters announcing the waiver. "Somebody in Indrapur has forgotten who carries the flag," Bhagwati Prasad Dubey said.'], brokeFx: 'old-5 pop-4'
  }
};
export const GORDER = ['chamber', 'unions', 'farmers', 'states', 'governor', 'party'];
export const MEETFX = { promise: '@{w}+3', hear: '', refuse: '@{w}-5' };
const fxw = (s, w) => s.replace(/\{w\}/g, w);
export const groupRe = (G, k, how) => { const r = GROUPS[k].re[how]; return typeof r === 'function' ? r(G) : r; };
export const askItem = (G, k) => ({ ...GROUPS[k].item, k, fx: GROUPS[k].item.fx + (k === 'governor' ? ` @${gov(G)}+5` : '') });

/* ---------- flagship announcements ---------- */
export const HEADS = {
  jobs: { n: 'Rural jobs guarantee: 150 days of work', press: 'A hundred and fifty days of work', cost: 0.35, fx: 'work+2 farm+2 pop+3 eco.pov-0.2', spk: 'Every rural household will be guaranteed one hundred and fifty days of work a year. Not a dole. A wage, for a day\u2019s work.' },
  medical: { n: 'A hundred new medical colleges', press: 'A hundred medical colleges', cost: 0.2, fx: 'mid+2 youth+2 eco.svc+0.1', spk: 'We will build one hundred new medical colleges, one in every district that has never had one.' },
  startup: { n: 'A five-year tax holiday for startups', press: 'A tax holiday for startups', cost: 0.12, fx: 'youth+3 biz+1 ref+2 eco.svc+0.2', spk: 'Any company founded in Avanti in the next three years will pay no tax on its profits for five. Build here.' },
  defence: { n: 'A defence modernisation fund', press: 'A war chest for the forces', cost: 0.3, fx: 'stab+1 old+3 eco.mfg+0.1', spk: 'A defence modernisation fund that does not lapse at the end of March, so our soldiers stop waiting for the next budget to replace the last war\u2019s rifles.' },
  corridor: { n: 'The Saagarpur\u2013Indrapur freight corridor', press: 'The great freight corridor', cost: 0.4, fx: 'biz+3 eco.pot+0.1 eco.jobs+1 st.kon+0.4', spk: 'Work begins this year on a dedicated freight corridor from the port of Saagarpur to Indrapur. Fourteen hundred kilometres. Goods that take nine days will take two.' },
  gas: { n: 'Free cooking gas for poor households', press: 'Free gas for the poor', cost: 0.25, fx: 'min+2 work+2 pop+2 farm+1', spk: 'Every household below the poverty line gets a free cooking gas connection and two cylinders a year. No woman in Avanti should cook in smoke.' },
  broadband: { n: 'Broadband for every panchayat', press: 'Broadband for every village', cost: 0.15, fx: 'youth+2 farm+1 eco.svc+0.1', spk: 'Every one of our two lakh panchayats will have a fibre connection by the end of the year after next.' },
  bonds: { n: 'Savings bonds for women at a guaranteed 8%', press: 'Savings bonds for women', cost: 0.1, fx: 'mid+2 min+1', spk: 'A new savings bond, for women only, at a guaranteed eight percent. The safest place in Avanti for a household\u2019s savings will be in her name.' }
};
export const HORDER = Object.keys(HEADS);

/* ---------- the draft ---------- */
// the schemes the draft would put on the books: continuing ones kept, consultation asks included, new announcements
export const draftItems = (G, bs) => {
  const d = bs.draft, out = [];
  for (const x of bs.prev.items) if (d.keep.includes(x.id)) out.push({ id: x.id, n: x.n, cost: x.cost });
  for (const k of d.asks) { const it = GROUPS[k].item; if (!out.some(x => x.id === it.id)) out.push({ id: it.id, n: it.n, cost: it.cost }); }
  for (const k of d.heads) if (!out.some(x => x.id === k)) out.push({ id: k, n: HEADS[k].n, cost: HEADS[k].cost });
  return out;
};
export const draftO = (G, bs) => ({ budget: bs.draft.budget, tax: bs.draft.tax, borrow: bs.draft.borrow, items: draftItems(G, bs) });
export const has = (G, bs, id) => draftItems(G, bs).some(x => x.id === id);

/* ---------- the cabinet: who objects ---------- */
const facOf = (min, id) => MINISTRIES[min]?.cands.find(c => c[0] === id)?.[1];
export function dissent(G, bs) {
  const d = bs.draft, p = bs.prev, f = M.fiscal(G, draftO(G, bs));
  const db = k => (d.budget[k] || 0) - (p.budget[k] || 0);
  const c = G.cabinet, out = [];
  const add = (min, area, g, adj, adjN) => { if (c[min]) out.push({ who: c[min], min, area, g, adj, adjN }); };
  add('def', 'def', -db('def') * 3, ['def', 1], 'restore a step of Defence');
  add('agri', 'agri', -db('agr') * 3 - db('sub') * 3 + Math.max(0, d.tax.fuel - p.tax.fuel) / 2, db('sub') < db('agr') ? ['sub', 1] : ['agr', 1], db('sub') < db('agr') ? 'restore a step of the fertiliser subsidy' : 'restore a step of Agriculture');
  const home = c.home;
  if (home === 'yadav') add('home', 'welfare', -db('wel') * 3 - db('sub') * 2 + Math.max(0, d.tax.gst - p.tax.gst) * 1.2, ['wel', 1], 'restore a step of welfare');
  else if (home === 'fatima') add('home', 'civil', db('pol') * 2.5, ['pol', -1], 'take back the police increase');
  else add('home', 'police', -db('pol') * 3, ['pol', 1], 'restore a step of Police');
  if (c.ext === 'bajaj') add('ext', 'def', -db('def') * 2, ['def', 1], 'restore a step of Defence');
  else add('ext', 'loose', Math.max(0, f.defPct - 5.5) * 3, 'trim', 'trim the biggest increase');
  out.sort((a, b) => b.g - a.g);
  if (out[0]?.g > 0.5) return out[0];
  // nobody is hurt: someone objects to the shape of it
  const any = min => c[min] ? min : ['ext', 'home', 'agri', 'def'].find(m => c[m] && c[m] !== finId(G));
  const mk = (min, area, adj, adjN) => { const m = any(min); return { who: m ? c[m] : 'dubey', min: m || 'party', area, g: 0, adj, adjN }; };
  if (f.defPct > 5.2) return mk(c.ext ? 'ext' : 'home', 'loose', 'trim', 'trim the biggest increase');
  if (f.defPct < 3.8) return mk('home', 'tight', ['wel', 1], 'add a step of welfare');
  return mk('agri', 'village', ['agr', 1], 'add a step of Agriculture');
}
export const dissentFac = ds => facOf(ds.min, ds.who);
const OBJ = {
  def: { sandhu: 'Defence down, in a year when Hanlong is moving divisions in the high passes? I will not sign that, Prime Minister.', nair: 'I have read every contract on that list. The cut lands on spares and ammunition, not on the waste. That is the wrong cut.', bajaj: 'You are cutting the army to pay for slogans. Avanti will be the only country in the region disarming by spreadsheet.' },
  agri: { mahender: 'You cut the farmers and call it prudence. My MPs will call it something else, and they will call it loudly.', patil: 'The cut lands on the irrigation co-operatives. They are the only line in this budget that pays for itself.' },
  welfare: { yadav: 'The pension and the ration are all Madhyadesh sees of the government. You are cutting the only part they can see.' },
  civil: { fatima: 'More money for police, less for courts. I have read this budget before, Prime Minister, in other countries.' },
  police: { thakur: 'Police modernisation down? Fine. Then the Finance Ministry can patrol Kherpa.', yadav: 'The constables in Madhyadesh have not had new vehicles in nine years. Now they will walk.', fatima: 'I asked for less on riot gear and more on training. This cuts both.' },
  loose: { menon: 'Investors abroad read our deficit before they read our constitution. At this number they stop reading.', bajaj: 'We are borrowing like a country that expects to win the next election and lose the one after.', thakur: 'This much borrowing is how governments end up asking the army what to do.', fatima: 'A deficit this size is a tax on the next government. It may be ours.', yadav: 'Even I think this is too much, Prime Minister. And I have never seen a scheme I did not like.' },
  tight: { thakur: 'This is a budget for the rating agency. The voters were not consulted.', fatima: 'Austerity always arrives first in the poorest districts. It never seems to reach the capital.', yadav: 'You have balanced the books, Prime Minister. On Madhyadesh\u2019s back.' },
  village: { mahender: 'There is nothing in here for the village. Nothing they will notice, anyway.', patil: 'Not a rupee more for irrigation. The co-ops will hold, this year. Ask me again next year.' }
};
export const objection = ds => OBJ[ds.area]?.[ds.who] || 'I have read it twice, Prime Minister. I cannot defend it to my ministry, or to my constituency.';
export const FMQ = (fin, d) => {
  if (fin === 'leela') return d > 5.5 ? 'Above five and a half percent the agencies stop reading and start downgrading.' : d < 3.5 ? 'Prudent. The bond market will notice. So will the Populists.' : 'Defensible. Barely. Which is what a budget is.';
  if (fin === 'goenka') return d > 5.5 ? 'Our friends in business will want to see a smaller number than that, Prime Minister.' : d < 3.5 ? 'Tight. Do remember there is an election at the end of all this.' : 'Something for everyone, and the bill for later. A good budget.';
  if (fin === 'pal') return d > 5.5 ? 'Let them downgrade us. Hungry people do not read ratings.' : d < 3.5 ? 'You are balancing the books on the backs of the poor, Prime Minister.' : 'It will do. The poor will notice what is in it, and what is not.';
  return d > 5.5 ? 'This deficit will be expensive. Not this year. Soon.' : d < 3.5 ? 'A careful budget. Nobody will thank you for it.' : 'Every rupee you give one ministry is a rupee another will not forgive.';
};
export const applyAdj = (G, bs, ds) => {
  const d = bs.draft;
  if (ds.adj === 'trim') {
    const ks = Object.keys(M.SPEND).map(k => [k, (d.budget[k] || 0) - (bs.prev.budget[k] || 0)]).sort((a, b) => b[1] - a[1]);
    if (ks[0][1] > 0) d.budget[ks[0][0]] -= 1;
    else if (d.heads.length) d.heads = d.heads.slice(0, -1);
    else d.budget.ind = E.clamp((d.budget.ind || 0) - 1, -2, 2);
  } else { const [k, v] = ds.adj; d.budget[k] = E.clamp((d.budget[k] || 0) + v, -2, 2); }
};

/* ---------- presenting the budget (applied once) ---------- */
export function present(g, bs) {
  if (bs.applied) return;
  const e = g.econ, d = bs.draft;
  const items = draftItems(g, bs);
  g.budget = { ...g.budget, ...d.budget }; e.tax = { ...d.tax }; e.borrow = d.borrow; M.syncBudget(g);
  e.items = items.filter(x => x.id !== 'anchor'); // the anchor is a pledge, not a scheme
  const f = M.fiscal(g);
  const unmet = [], later = [];
  for (const k of GORDER) {
    const G0 = GROUPS[k], w = G0.who(g), st = bs.asks[k], inc = d.asks.includes(k);
    const broken = k === 'governor' && inc && f.defPct > ANCHOR + 0.05;
    if (inc && !broken) { E.applyFx(g, askItem(g, k).fx); E.applyFx(g, `@${w}${st === 'promise' ? '+4' : st === 'refuse' ? '+5' : '+2'}`); }
    else if (st === 'promise' || broken) { E.applyFx(g, `@${w}-12 ${G0.brokeFx}`); E.addNews(g, G0.broke[0], G0.broke[1], 4); E.log(g, `Budget: broke a promise to ${CHARS[w].n}.`); later.push({ k, how: 'broke' }); }
    else if (st === 'refuse') later.push({ k, how: 'refuse' });
    else if (st === 'hear') E.applyFx(g, `@${w}-3`);
    else if (!st && !bs.fast) { E.applyFx(g, `@${w}-1`); unmet.push(k); }
  }
  if (unmet.length >= 3) E.addNews(g, 'Groups left out of budget talks complain', `${unmet.slice(0, 3).map(k => GROUPS[k].n.replace(/^The /, 'the ')).join(', ').replace(/^./, c => c.toUpperCase())} said they were not consulted before the budget was drafted.`, 1.5);
  for (const k of d.heads) E.applyFx(g, HEADS[k].fx);
  E.log(g, `Union Budget ${fy(g)} presented: deficit ${r1(f.defPct)}% of GDP${d.heads.length ? '; ' + d.heads.map(k => lc1(HEADS[k].n)).join(', ') : ''}.`);
  if (later.length) e.bsLater = { t: g.turn, list: later };
  bs.applied = 1; bs.defPct = r1(f.defPct);
}

/* ---------- what comes back a session later ---------- */
// a broken promise or a refusal returns as next session's trouble; the refusal costs less than the broken word
export const LATER = {
  chamber: ['Two Chamber members open plants in the Concord', 'Vandana Sethi went to neither opening. Her statement said only that "capital goes where it is wanted".', 'eco.fdi-1.5 biz-2', 'eco.fdi-0.5 biz-1'],
  unions: ['Unions call a one-day strike over pensions', 'Buses stayed in their depots in Indrapur and Gaudadesh. Anirban Ghosh spoke to the strikers with a figure written on his hand.', 'eco.mfg-0.2 work-3', 'work-1'],
  farmers: ['Farmers block the trunk road to Indrapur', 'Tractors from Panchnad stood across four lanes for a day and a night. The banners said one word: "Handshake".', 'farm-3 stab-1 tr.ksd-4', 'farm-1 tr.ksd-2'],
  states: ['Southern states stay away from the finance council', 'Dakshina and two neighbours sent no one to Indrapur. Their empty chairs were the only item on the agenda.', 'tr.dsk-4 stab-1', 'tr.dsk-2'],
  governor: ['Reserve Bank lifts rates, and names the budget', 'The minutes cite the government\u2019s deficit by name. Home loans will cost more by summer.', 'eco.repo+0.25 eco.cred-3', 'eco.cred-1'],
  party: ['Dubey loyalists skip the party executive', 'Half the chairs at the JPP executive were empty. Each had a name card on it, turned face down.', 'old-3 pop-3', 'old-1 pop-1']
};
export function later(G) {
  const q = G.econ?.bsLater;
  if (!q || q.t >= G.turn) return;
  G.econ.bsLater = null;
  q.list.sort((a, b) => (b.how === 'broke') - (a.how === 'broke')).slice(0, 2).forEach(({ k, how }) => {
    const x = LATER[k]; if (!x) return;
    E.applyFx(G, how === 'broke' ? x[2] : x[3]);
    if (how === 'broke' || q.list.length === 1) { E.addNews(G, x[0], x[1], how === 'broke' ? 3 : 1.6); E.log(G, `After the budget: ${x[0]}.`); }
  });
}

/* ---------- markets on the day ---------- */
const seeded = (G, k) => M.rnd(G, 40 + k);
export function market(G, bs) {
  const d = bs.draft, p = bs.prev, f = M.fiscal(G);
  const db = k => (d.budget[k] || 0) - (p.budget[k] || 0), dt = k => d.tax[k] - p.tax[k];
  const on = id => (G.econ.items || []).some(x => x.id === id);
  const anchorKept = d.asks.includes('governor') && f.defPct <= ANCHOR + 0.05;
  const n = seeded(G, 1) - 0.5;
  let idx = (4.6 - f.defPct) * 0.55 - dt('corp') * 0.11 + db('ind') * 0.35 + db('inf') * 0.25 - Math.max(0, dt('inc')) * 0.05 - Math.max(0, dt('gst')) * 0.08
    + (on('corridor') ? 0.4 : 0) + (on('startup') ? 0.3 : 0) + (on('acc_dep') ? 0.45 : 0) - (on('waiver') ? 0.7 : 0) + (anchorKept ? 0.3 : 0) + n * 0.9;
  idx = r1(E.clamp(idx, -5.5, 5.5));
  const rp = Math.round(E.clamp((4.6 - f.defPct) * 0.25 + (anchorKept ? 0.2 : 0) - (on('waiver') ? 0.2 : 0) + n * 0.3, -1.6, 1.6) * 100) / 100;
  const sec = [
    ['Banks', (4.6 - f.defPct) * 1.1 - (on('waiver') ? 2.2 : 0) + (anchorKept ? 0.5 : 0)],
    ['Cement and steel', db('inf') * 1.6 + (on('corridor') ? 2 : 0) + (on('states') ? 0.6 : 0)],
    ['Consumer goods', -dt('gst') * 0.5 - dt('inc') * 0.12 + db('wel') * 0.6 + db('sub') * 0.4 + (on('jobs') ? 1 : 0) + (on('gas') ? 0.6 : 0) + (on('pension') ? 0.5 : 0)],
    ['Carmakers', -dt('fuel') * 0.18 - dt('inc') * 0.25 - dt('gst') * 0.2 + (on('corridor') ? 0.5 : 0)],
    ['Defence makers', db('def') * 1.8 + (on('defence') ? 2.4 : 0)],
    ['Fertiliser and agri', db('agr') * 1.2 + db('sub') * 1.4 + (on('fert') ? 1.8 : 0) + (on('waiver') ? 0.8 : 0)],
    ['Software and startups', -dt('corp') * 0.2 + (on('startup') ? 2.2 : 0) + (on('broadband') ? 0.8 : 0)],
    ['Hospitals and pharma', db('hed') * 1.2 + (on('medical') ? 1.8 : 0)],
    ['Factories', db('ind') * 1.6 - dt('corp') * 0.25 + (on('acc_dep') ? 2 : 0)]
  ].map(([n0, v], i) => [n0, r1(E.clamp(v + idx * 0.5 + (seeded(G, 10 + i) - 0.5) * 0.8, -8, 8))]).sort((a, b) => b[1] - a[1]);
  // an intraday path: the bell, a wobble while the speech runs, then the move
  const path = [];
  let v = 0;
  for (let i = 0; i <= 40; i++) { const tgt = idx * Math.min(1, Math.max(0, (i - 6) / 26)); v = v + (tgt - v) * 0.35 + (seeded(G, 100 + i) - 0.5) * 0.35 * (1 - i / 48); path.push(r1(i === 40 ? idx : v)); }
  return { idx, rp, sec, path, sx0: Math.round(G.econ.sx || 61240), r0: G.econ.rupee };
}
export function applyMarket(g, bs) {
  if (bs.mkt) return;
  const m = market(g, bs), e = g.econ;
  e.sx = Math.round(m.sx0 * (1 + m.idx / 100));
  E.applyFx(g, `eco.rupee${m.rp >= 0 ? '+' : ''}${m.rp} eco.fdi${m.idx >= 0 ? '+' : ''}${r1(m.idx * 0.25)}`);
  m.sx1 = e.sx; m.r1 = e.rupee;
  bs.mkt = m;
  const f = M.fiscal(g), d = bs.draft, fin = finId(g);
  const h = d.heads.length ? `Budget ${fy(g)}: ${HEADS[d.heads[0]].press}, deficit at ${r1(f.defPct)}%` : f.defPct > 5.5 ? `Budget ${fy(g)}: a ${r1(f.defPct)}% deficit` : f.defPct < 3.5 ? `Budget ${fy(g)}: belt-tightening, deficit ${r1(f.defPct)}%` : `Budget ${fy(g)}: deficit held at ${r1(f.defPct)}%`;
  E.addNews(g, h, `${lastName(fin)} presented the budget in the Lok Sabha. ${taxLine(g, bs)} The Saagar 50 ${m.idx >= 0 ? 'rose' : 'fell'} ${Math.abs(m.idx)}% on the day; the government will borrow ${L1(f.borrowAmt * 3)} this year.`, 6);
}
export function taxLine(G, bs) {
  const d = bs.draft, p = bs.prev, ch = [];
  for (const k of Object.keys(M.TAX)) if (d.tax[k] !== p.tax[k]) ch.push(`${M.TAX[k].n.split(',')[0].replace(/^(?!GST)\w/, c => c.toLowerCase())} ${d.tax[k] > p.tax[k] ? 'up' : 'down'} to ${d.tax[k]}${M.TAX[k].u}`);
  return ch.length ? ch.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : 'Tax rates were left unchanged.';
}

/* ---------- how each bloc takes it ---------- */
export function blocMood(G, bs) {
  const d = bs.draft, p = bs.prev, f = M.fiscal(G, draftO(G, bs));
  const db = k => (d.budget[k] || 0) - (p.budget[k] || 0), dt = k => (d.tax[k] - p.tax[k]) / M.TAX[k].step;
  const on = id => has(G, bs, id) ? 1 : 0;
  return {
    farm: (db('agr') + db('sub')) * 2 + db('wel') - dt('fuel') * 1.5 + on('fert') * 3 + on('waiver') * 4 + on('jobs') * 2 + on('gas') + on('broadband'),
    work: db('wel') * 2 + db('sub') - dt('gst') * 1.5 - dt('fuel') + on('pension') * 3 + on('jobs') * 2 + on('gas') * 2,
    mid: -dt('inc') * 2 - dt('gst') * 1.5 - dt('fuel') + db('hed') * 1.5 + on('medical') * 2 + on('bonds') * 2,
    biz: -dt('corp') * 2 + db('ind') * 2 + db('inf') * 1.5 + on('acc_dep') * 3 + on('corridor') * 3 + on('startup') + (4.6 - f.defPct) * 0.6 - on('waiver'),
    min: db('wel') + db('sub') - dt('gst') + on('gas') * 2 + on('bonds'),
    youth: db('hed') * 1.5 - dt('inc') + on('startup') * 3 + on('medical') * 2 + on('broadband') * 2 + db('ind')
  };
}
export const VOX = {
  farm: ['"Fertiliser cheaper, and a bonus. Kashyap remembered the village," says a wheat farmer in Panchnad.', '"Nothing for us. Same as last year, same as every year," says a farmer at the Kisan Ghat mandi.', '"They cut the farm budget and they call it reform. Reform the sky, then," says a farmer in Marudesh.'],
  work: ['"For once the budget had a line for people like us," says a loom worker in Gaudadesh.', '"I listened to the whole speech. I am still waiting for my part," says a bus conductor in Indrapur.', '"Everything is dearer from tomorrow. Thank you, Finance Minister," says a mill worker in Samudratir.'],
  mid: ['"My tax bill went down and my daughter might get a medical seat. I will take it," says an accountant in Saagarpur.', '"The middle class pays for everything and gets a mention in paragraph forty," says a commuter in Saagarpur.', '"More tax, dearer petrol, and they want us to clap," says a schoolteacher in Konkan.'],
  biz: ['"A budget you can build a factory on," says a steel-maker in Konkan. The Chamber called it "serious".', '"Neither good nor bad. We will wait for the rules," says a fund manager in Saagarpur.', '"Every number in it says: invest somewhere else," says a manufacturer in Dakshina.'],
  min: ['"Free gas and a bond in my name. My mother never had either," says a tailor in Purvanchal.', '"The speech did not seem to know we exist," says a shopkeeper in Purvanchal.', '"GST up again. The poor pay it on every cup of tea," says a vegetable seller in Indrapur.'],
  youth: ['"A tax holiday for startups and fibre in my village. I might stay," says an engineering student in Saptagiri.', '"Nothing about jobs. Nothing," says a graduate queueing for a clerk\u2019s exam in Madhyadesh.', '"They cut education and gave us a slogan," says a student leader in Indrapur.']
};

/* ---------- the speech ---------- */
const OPEN = {
  leela: 'Honourable Speaker, I rise to present the budget for {fy}. I will be brief, because numbers do not improve with adjectives.',
  goenka: 'Honourable Speaker, the old merchants of Saagarpur say a man who counts only his profit dies rich and alone. I present a budget for everyone.',
  pal: 'Honourable Speaker, I present a budget written for the man at the back of the queue. He has waited long enough.'
};
const CLOSE = { leela: 'I commend the budget to the House. The arithmetic is attached.', goenka: 'With these words, and with the blessings of the House, I commend the budget.', pal: 'This budget belongs to the people who will never read it. I commend it to the House.' };
const FRAMES = {
  growth: 'The Economic Survey called this the year of growth. This budget is built to deliver it.',
  prudence: 'The Economic Survey asked us to put our house in order. This budget begins with the foundations.',
  fair: 'The Economic Survey asked who our growth is for. This budget gives an answer.'
};
export const BEAT = {
  q: 'Shekhawat is on his feet, shouting across the aisle. The Speaker is calling for order. Every camera in the gallery turns to you.',
  ch: [
    { k: 'calm', t: 'Let the Minister continue. Keep your eyes on the papers.', fx: 'mid+1', re: [[null, 'You do not look up. After a moment {fin} turns the page and goes on, and the noise has nowhere to land.'], ['shekhawat', 'The Prime Minister is busy reading. Good. Somebody should.']] },
    { k: 'rise', t: '"The honourable member had ten years to write a budget. He wrote slogans."', fx: 'pc-1 old+2 pop+1 @shekhawat-4', re: [[null, 'The treasury benches erupt. Desks thump for a full half-minute.'], ['shekhawat', 'And this one is written in borrowed ink, Prime Minister. We will see whose slogans last.']] },
    { k: 'smile', t: 'Thump the desk, and smile at him.', fx: 'youth+1', re: [[null, 'You thump the desk twice and give Shekhawat a small, friendly nod. Two RDP backbenchers laugh before they can stop themselves.'], ['shekhawat', 'Smile, Prime Minister. The markets open in an hour.']] }
  ]
};
// lines: {sp, text} | {beat: 1}; {fin} in narration is filled by the UI's Rich component
export function speech(G, bs) {
  const fin = finId(G), d = bs.draft, p = bs.prev, f = M.fiscal(G);
  const L = [], fn = CHARS[fin].n, ln = lastName(fin);
  const db = k => (d.budget[k] || 0) - (p.budget[k] || 0);
  L.push({ sp: null, text: `North Block, 10:40. ${fn} comes down the steps holding the red ledger, the bahi-khata: cloth-bound, tied with a string of raw cotton, as every Finance Minister has carried it since the first budget of the Republic. The photographers count down. Flashbulbs.`, fx: 'shutter' });
  L.push({ sp: null, text: `In the Lok Sabha the Speaker calls the Finance Minister. In Saagarpur a clerk strikes the exchange\u2019s old brass bell, once, and trading stops. ${ln} unties the cotton string. The House goes quiet.`, fx: 'bell' });
  L.push({ sp: fin, text: (OPEN[fin] || 'Honourable Speaker, I rise to present the budget for {fy}.').replace('{fy}', fy(G)) + (bs.frame ? ' ' + FRAMES[bs.frame] : '') });
  L.push({ sp: fin, text: `This year the Union will spend ${L1((f.spendT + f.interest) * 3)}, against receipts of ${L1(f.revT * 3)}. The fiscal deficit will be ${r1(f.defPct)} percent of national income.` });
  const taxUp = Object.keys(M.TAX).some(k => d.tax[k] > p.tax[k]);
  L.push({ sp: 'shekhawat', text: f.defPct > 5.2 ? 'Write it in red, then. The ledger is the right colour for it.' : taxUp ? 'Taxes up, and he calls it reform.' : 'A budget for the next election, not the next generation.', fx: 'murmur' });
  L.push({ beat: 1, fx: 'gavel' });
  const tx = taxLine(G, bs);
  L.push({ sp: fin, text: tx === 'Tax rates were left unchanged.' ? 'Tax rates are unchanged. Stability, too, is a policy.' : tx.replace(/\.$/, '') + '.' });
  const ups = Object.keys(M.SPEND).filter(k => db(k) > 0).map(k => M.SPEND[k].n.toLowerCase()), downs = Object.keys(M.SPEND).filter(k => db(k) < 0).map(k => M.SPEND[k].n.toLowerCase());
  if (ups.length || downs.length) L.push({ sp: fin, text: [ups.length && `Allocations rise for ${ups.join(', ')}.`, downs.length && `We will spend less on ${downs.join(', ')}, and spend it better.`].filter(Boolean).join(' ') });
  const thumps = ['Desk-thumping from the treasury benches.', 'The treasury benches thump their desks. Somebody in the gallery claps and is told not to.', 'More desk-thumping. The opposition benches study the ceiling.'];
  d.heads.forEach((k, i) => { L.push({ sp: fin, text: HEADS[k].spk }); L.push({ sp: null, text: thumps[i % 3], fx: 'applause' }); });
  const ghoshCue = d.tax.corp < p.tax.corp || db('wel') < 0 || db('sub') < 0 || d.asks.includes('chamber');
  for (const k of d.asks.filter(k => k !== 'governor')) L.push({ sp: fin, text: GROUPS[k].item.spk });
  if (ghoshCue) L.push({ sp: 'ghosh', text: 'A gift for the boardrooms. What does the mill worker get, comrade, a speech?', fx: 'murmur' });
  else if (d.heads.length) L.push({ sp: 'ghosh', text: 'Very poetic. Who pays for the poetry?', fx: 'murmur' });
  if (d.asks.includes('governor')) {
    if (f.defPct <= ANCHOR + 0.05) L.push({ sp: fin, text: GROUPS.governor.item.spk });
    else { L.push({ sp: fin, text: `We remain committed to a deficit of ${ANCHOR} percent. Not this year. But we remain committed.` }); L.push({ sp: 'shekhawat', text: 'Committed. The Governor in the gallery has stopped taking notes.' }); }
  }
  L.push({ sp: fin, text: CLOSE[fin] || 'I commend the budget to the House.' });
  L.push({ sp: null, text: 'The treasury benches rise and thump their desks. The opposition benches stay seated, arms folded, for the cameras.', fx: 'applause' });
  L.push({ sp: null, text: 'In Saagarpur the brass bell is struck a second time. On every screen on the trading floor, the numbers begin to move.', fx: 'bell' });
  return L;
}

/* ---------- the Finance Bill ---------- */
export function financeBill(G, bs) {
  const d = bs.draft, p = bs.prev, f = M.fiscal(G);
  const db = k => (d.budget[k] || 0) - (p.budget[k] || 0), dt = k => (d.tax[k] - p.tax[k]) / M.TAX[k].step;
  const inc = k => d.asks.includes(k), broke = k => bs.asks[k] === 'promise' && !inc(k);
  const right = -(db('wel') + db('sub') + db('agr')) * 0.1 - (dt('corp') + dt('inc')) * 0.08 + db('ind') * 0.08 + (inc('waiver') ? -0.15 : 0) + (inc('pension') ? -0.1 : 0);
  const pos = [E.clamp(0.2 + right, -1, 1), E.clamp(0.05 + db('def') * 0.1 + db('pol') * 0.05 + (d.heads.includes('defence') ? 0.1 : 0), -1, 1), E.clamp(0.2 - (inc('states') ? 0.35 : 0), -1, 1)];
  const ovr = {
    ksd: (inc('farmers') ? 1 : 0) + (inc('party') ? 0.4 : 0) - (broke('farmers') ? 1.2 : 0) - Math.max(0, -db('agr') - db('sub')) * 0.4,
    dsk: (inc('states') ? 1 : 0) - (broke('states') ? 1.2 : 0),
    lm: (inc('unions') ? 0.7 : 0) - (dt('corp') < 0 ? 0.4 : 0) - (broke('unions') ? 0.4 : 0),
    bnp: (d.heads.includes('gas') ? 0.5 : 0) + (d.heads.includes('jobs') ? 0.4 : 0) - Math.max(0, dt('gst')) * 0.3,
    rdp: d.heads.includes('defence') ? 0.4 : 0,
    hpf: inc('states') ? 0.5 : 0
  };
  const fac = {
    pop: Math.max(0, -db('wel') - db('sub')) * 3 + Math.max(0, dt('gst')) * 2 + (broke('party') ? 4 : 0) + (inc('party') ? -2 : 0),
    old: Math.max(0, -db('def')) * 3 + (bs.asks.party === 'refuse' || broke('party') ? 5 : 0),
    ref: Math.max(0, f.defPct - 5.5) * 4 + (inc('party') ? 3 : 0)
  };
  const fx = Object.entries(fac).filter(([, v]) => v > 0.5).map(([k, v]) => `${k}-${Math.round(v)}`).join(' ');
  return {
    id: 'finbill' + G.turn, t: `Finance Bill ${yearOf(G)}`, min: 'Finance', money: 1, pos, ovr, fx,
    d: `Gives effect to the Union Budget ${fy(G)}: the rates of tax, borrowing of ${L1(f.borrowAmt * 3)}, and ${(G.econ.items || []).length ? `${G.econ.items.length} named scheme${G.econ.items.length > 1 ? 's' : ''}` : 'no new schemes'}. A money bill: the Lok Sabha decides; the Rajya Sabha may only recommend.`
  };
}
export function voteResult(g, bs, ok, note, r, deals) {
  if (bs.vote) return;
  const ls = r.ls || { ay: 0, no: 0 };
  bs.vote = { ok, ay: ls.ay, no: ls.no };
  if (!g.done.includes(bs.id)) g.done.push(bs.id);
  if (ok) {
    E.addNews(g, `Lok Sabha passes the Finance Bill, ${ls.ay} to ${ls.no}`, `The budget is law.${deals?.amended ? ' The government accepted amendments on the floor to get it through.' : ''} The Rajya Sabha returned it with recommendations, which the Lok Sabha did not take up.`, 2.6);
    E.log(g, `Finance Bill ${yearOf(g)} passed, ${ls.ay} to ${ls.no}.`);
    if (deals?.amended) E.applyFx(g, 'pc-1');
    return;
  }
  // a defeated money bill: the old rates carry on, and the opposition smells blood
  const e = g.econ, p = bs.prev;
  g.budget = { ...g.budget, ...p.budget }; e.tax = { ...p.tax }; e.borrow = p.borrow; e.items = clone(p.items); M.syncBudget(g);
  E.applyFx(g, 'pc-2 stab-4 biz-3 eco.score-3');
  E.addNews(g, 'GOVERNMENT LOSES FINANCE BILL', `The Lok Sabha threw out the budget, ${ls.ay} to ${ls.no}: the first defeat of a Finance Bill in the Republic\u2019s history. Last year\u2019s rates stay in force on a vote on account. Shekhawat has demanded a vote of confidence.`, 9);
  E.log(g, `Finance Bill ${yearOf(g)} defeated, ${ls.ay} to ${ls.no}.`);
  g.flags.finbill_lost = g.turn; g.flags.nc_cause = 'finbill'; // read by the no-confidence module, if any
  if (!g.flags.emergency && !g.flags.pres_full && !g.agendaExtra.includes('noconf') && !g.done.includes('noconf')) g.agendaExtra.push('noconf');
}

/* ---------- the Economic Survey ---------- */
export function survey(G) {
  const e = G.econ, m = G.m, f = M.fiscal(G), last = e.last || {};
  const bp = Math.round(f.interest / f.revT * 100);
  const figs = [
    ['Growth', m.gdp + '%'], ['Inflation', m.inf + '%'], ['Unemployment', m.unemp + '%'], ['GDP', L1(e.gdp)],
    ['Deficit, last budget', (last.defPct ?? r1(f.defPct)) + '% of GDP'], ['Public debt', Math.round(f.debtPct) + '% of GDP'],
    ['Interest', bp + ' paise per rupee'], [M.AGENCY, `${M.RATINGS[e.rating]}, ${e.outlook}`], ['Rupee', '\u20b9' + e.rupee.toFixed(1) + ' / $'], ['Treasury', L1(m.treas)]
  ];
  const w = [];
  if (f.debtPct > 65) w.push(['Debt', `Public debt is ${Math.round(f.debtPct)}% of GDP. Above seventy, every downturn becomes a debt crisis.`]);
  if (bp > 40) w.push(['Interest', `Interest eats ${bp} paise of every rupee the Union collects. It is the fastest-growing line in the budget, and nobody votes for it.`]);
  if (m.inf > 6) w.push(['Prices', `Inflation at ${m.inf}% is above the Reserve Bank\u2019s band. A loose budget will be answered with dearer loans.`]);
  if (e.outlook === 'negative' || e.rating <= 2) w.push(['Rating', `${M.AGENCY} has Avanti at ${M.RATINGS[e.rating]}${e.outlook === 'negative' ? ' with a negative outlook' : ''}. One notch down and the pension funds abroad must sell.`]);
  if (m.unemp > 8.5) w.push(['Jobs', `Unemployment is ${m.unemp}%. Forty lakh young people join the workforce every session; last session made ${Math.round(e.jobs)} lakh jobs.`]);
  if (m.gdp < 5) w.push(['Growth', `Growth of ${m.gdp}% is not enough to absorb the young. The Survey does not see it recovering on its own.`]);
  if (e.oil > 100) w.push(['Oil', `Crude at $${Math.round(e.oil)} is a tax on every truck and tractor. The import bill is pressing on the rupee.`]);
  if (e.rain < -2) w.push(['Monsoon', 'The failed monsoon will cut farm incomes into next year. Rural demand is already falling.']);
  if (m.treas < 0) w.push(['Treasury', `The treasury is ${L1(-m.treas)} overdrawn. The Survey recommends that borrowing cover the deficit in full.`]);
  if (w.length < 2) w.push(['Jobs', `Forty lakh young people join the workforce every session. Last session the economy made ${Math.round(e.jobs)} lakh jobs.`]);
  if (w.length < 2) w.push(['Debt', `Debt is ${Math.round(f.debtPct)}% of GDP: manageable, as long as growth stays above the interest rate.`]);
  const proj = r1(f.defPct);
  const quote = f.defPct > 5.5 ? `If nothing changes, the deficit will be ${proj}% this year. That is not a plan, Prime Minister. That is a drift.` : m.gdp < 5 ? `The economy needs a push. The question is whether you can afford one at ${Math.round(f.debtPct)}% debt.` : `The numbers give you room. Not much. Use it on things that pay back.`;
  return { figs, warn: w.slice(0, 3), quote, proj };
}
export const FRAMEOPTS = [
  { k: 'growth', t: 'The year of growth', d: 'Lead with investment and jobs', fx: 'biz+1 youth+1', re: [['bhave', 'Growth it is. I will put the factory output chart on the cover. Economists love a chart that goes up.']] },
  { k: 'prudence', t: 'Putting the house in order', d: 'Lead with debt, deficits and the rating', fx: 'eco.score+1 ref+1', re: [['bhave', 'Order, then. The agencies read the first chapter and nothing else. This will be a good first chapter.']] },
  { k: 'fair', t: 'Growth for whom?', d: 'Lead with the poor, the farmer and the worker', fx: 'work+1 farm+1 pop+1', re: [['bhave', 'A brave cover. North Block will say it reads like a manifesto. I will tell them it reads like the data.']] }
];

/* ---------- desk banner status ---------- */
export const status = (G, sc) => {
  const bs = bsPeek(G, sc);
  if (G.done.includes(sc.id)) return bs?.vote ? (bs.vote.ok ? `Presented. Deficit ${bs.defPct}%. Finance Bill passed, ${bs.vote.ay} to ${bs.vote.no}.` : `The Finance Bill was defeated, ${bs.vote.ay} to ${bs.vote.no}.`) : 'Presented.';
  if (!bs || bs.step === 'open') return 'The budget papers are waiting. Seven steps from the Survey to the Finance Bill.';
  const i = stepIx(bs.step);
  return `Step ${i + 1} of ${STEPS.length}: ${STEPS[i][1]}.`;
};
