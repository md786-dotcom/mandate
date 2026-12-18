// The Himavat Accord: a peace process over many sessions, from a secret back channel to troops leaving the valley.
// UI and registration live in accord_ui.jsx; dialogue scenes (spoilers, incidents, ceremonies) in accord.txt.
//
// State lives in G.accord and is meant to be read by other modules:
//   stage   'none' (never begun) | 'open' (back channel) | 'cease' (ceasefire) | 'talks' | 'frame' (framework)
//           | 'ratify' | 'impl' (implementation) | 'done' (accord in force and carried out)
//           | 'collapsed' | 'walked' (process ended; can reopen after `cool`) | 'closed' (Article 307 repealed)
//   trust   0-100  the HPF's trust in the process (Dawa Lhamo)
//   hard    0-100  how far the armed hardliners (Pema Rabten's Himavat Liberation Army) go along
//   cfs     'none' | 'holding' | 'strained' | 'broken'   ceasefire status (detail in cf = {on, str, held, posture})
//   agreed  issue ids settled at the table (ISSUES below); issues[id] = {st, pos, tries}
//   hla     0-100  strength of the armed insurgency when there is no process (grows under the hard line)
// accordStatus(G) -> {stage, label, score}: score -1 (betrayed / 307 repealed) .. 0 (nothing) .. +1 (accord carried out).
// Flags: `him_talks` while a process is alive; `accord` from ratification on (removed if the accord collapses);
// `acc_done` once implemented; `acc_failed` / `acc_betrayed` after a collapse.
import * as E from './engine.js';
import { CHARS, CODEX, MINISTRIES } from './world.js';
import { AMENDS } from './laws.js';
import ACC_TXT from './accord.txt';

E.loadStory(ACC_TXT);

CHARS.rabten = { n: 'Pema Rabten', r: 'Commander, Himavat Liberation Army', p: 'm 4 short s full 0 jacket #3f4436 0 o', bio: 'Went into the hills after the 2009 firing at Lungpa and never came down. Has outlasted eleven ceasefires and four army chiefs.' };
if (!('coas' in CHARS)) Object.defineProperty(CHARS, 'coas', { enumerable: false, configurable: true, get: () => CHARS.grewal });
Object.assign(CODEX, {
  'Himavat Liberation Army': 'The armed wing of the Himavat movement, about two thousand fighters in the high valleys, led by Pema Rabten. The HPF condemns its killings and shares its grievances.',
  'Territorial Council': 'The elected body the Himavat Accord creates to run the valley\u2019s police, land and schools.',
  'Sangdo': 'A monastery town in the upper Kherpa valley, neutral ground for every round of Himavat talks since 1998.',
  'Lhoyul': 'The river that rises in Hanlong and runs through Himavat. Its dams light three states and drowned eleven villages.'
});

// the old route (pass the amendment from the Parliament tab once talks open) is replaced by the process
const AA = AMENDS.find(a => a.id === 'a_accord');
if (AA) AA.req = 'acc_via_process';

export const STAGES = [['open', 'Back channel'], ['cease', 'Ceasefire'], ['talks', 'Talks'], ['frame', 'Framework'], ['ratify', 'Ratification'], ['impl', 'Implementation']];
export const STAGE_T = { ...Object.fromEntries(STAGES), none: 'No process', done: 'Accord in force', collapsed: 'Collapsed', walked: 'Abandoned', closed: 'Closed' };
export const ACTIVE = STAGES.map(s => s[0]);
export const active = G => ACTIVE.includes(G.accord?.stage);
export const ps = G => G.flags.neha_gone ? 'desai' : 'neha';
export const frac = (G, salt) => { const x = Math.sin(G.seed * 12.9898 + G.turn * 78.233 + salt * 37.719) * 43758.5453; return x - Math.floor(x); };
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
const minister = (G, k) => G.cabinet?.[k] || MINISTRIES[k].cands[0][0];
export const capT = G => 100 - (G.accord?.dist || 0);
const note = (G, s) => { const A = G.accord; (A.log ||= []).push({ t: G.turn, s }); if (A.log.length > 40) A.log.shift(); E.log(G, s); };

/* ---------- the eight issues ---------- */
// pos: concede / comp / hold. tr, hd: change in HPF trust and fighters' disposition. fx: cost elsewhere (applied on agreement,
// and for a failed hold). cl: the clause in the framework text. ease: easier (+) or harder (-) to compromise on.
// dawa / rabten: their answers. hawk(G): who objects in Indrapur when you concede.
export const ISSUES = {
  powers: {
    t: 'Self-government', q: 'What may Himavat decide for itself?', ease: -0.05,
    ask: { dawa: 'A legislature that makes our laws, all of them, except war, treaties and money.', rabten: 'A sovereign council. Indrapur keeps the flag and nothing else.', red: ['home', 'The Governor keeps a veto on anything that touches security.'] },
    pos: {
      concede: { t: 'Full legislative powers, except defence, foreign affairs and currency', cl: 'Himavat shall have a legislature with power over every subject save defence, foreign affairs and currency.', fx: 'old-3 mid-1 @shekhawat-5', tr: 9, hd: 5 },
      comp: { t: 'Wide powers, with a Governor\u2019s reserve on security', cl: 'Himavat shall legislate on all state subjects; the Governor may reserve bills touching internal security.', fx: 'old-1', tr: 4, hd: 1 },
      hold: { t: 'Delegated powers the Union may recall', cl: 'Powers shall be delegated to Himavat by Act of Parliament, and may be recalled by it.', fx: 'old+2', tr: -7, hd: -4 }
    },
    dawa: { concede: 'Then the valley writes its own laws. My father waited forty years to hear that sentence. He did not wait quite long enough.', comp: 'A Governor\u2019s reserve. We have had Governors. But a reserve on security only, and only that. I can carry that up the mountain.', hold: 'Powers you can recall are not powers, Prime Minister. They are a loan.' },
    rabten: { concede: 'Laws are paper. But it is our paper now. I will read it to the men.', comp: 'The Governor keeps his veto. So we keep our rifles a little longer.', hold: 'A loan, from the people who took everything. The men laughed when I read it out.' },
    hawk: G => ['shekhawat', 'A legislature for Kherpa today, a flag tomorrow, an embassy the day after. I will read this clause aloud in every district of Madhyadesh.']
  },
  art307: {
    t: 'Article 307', q: 'Can a future Parliament take Himavat\u2019s status away?', ease: -0.1,
    ask: { dawa: 'No change to Article 307 without the consent of Himavat\u2019s own assembly.', rabten: 'Article 307 made permanent, beyond the reach of any Parliament.', red: ['dubey', 'Parliament is sovereign. It cannot tie the hands of the next one.'] },
    pos: {
      concede: { t: 'No change to Article 307 without the Himavat assembly\u2019s consent', cl: 'No amendment to Article 307 shall take effect without the consent of the Legislative Assembly of Himavat.', fx: 'old-4 mid-2 @shekhawat-8', tr: 10, hd: 4, court: 0.5 },
      comp: { t: 'Changes to 307 need two-thirds of both Houses and a hearing in Kherpa', cl: 'Article 307 may be amended only by two-thirds of each House, after a public hearing in Kherpa.', fx: 'old-2 @shekhawat-3', tr: 4, hd: 1, court: 0.22 },
      hold: { t: 'Article 307 stays amendable like any other article', cl: 'Article 307 shall continue in force, subject to the ordinary power of amendment.', fx: 'old+2', tr: -6, hd: -3 }
    },
    dawa: { concede: 'For seventy years every government has kept a knife at Article 307. You are the first to hand the knife to us.', comp: 'Two-thirds and a hearing in Kherpa. Hard to change, then. Not impossible. I will tell my people that the difference is worth something.', hold: 'So a future Parliament can undo all of it on a Tuesday afternoon. Then what are we signing, Prime Minister? A ceasefire with paperwork?' },
    rabten: { concede: 'Permanent. Indrapur has used that word before. Never in writing.', comp: 'A hearing in Kherpa. They will come, they will listen, and they will vote in Indrapur.', hold: 'Written in pencil. I told Dawa. I tell everyone.' },
    hawk: G => ['dubey', 'Arvind-ji, a Parliament that cannot amend its own Constitution is not a Parliament. The courts will say so, if I do not say it first.']
  },
  police: {
    t: 'Policing', q: 'Who keeps order in the valley?', ease: 0,
    ask: { dawa: 'A Himavat Police that answers to Kherpa. The central battalions go home.', rabten: 'The fighters become the police. Who else knows the hills?', red: ['home', 'Central forces must hold the highways and the border districts.'] },
    pos: {
      concede: { t: 'A Himavat Police under the state; central forces leave the valley', cl: 'Public order in Himavat shall be the charge of a Himavat Police; central armed police shall withdraw from the valley.', fx: 'old-2 stab-1', tr: 8, hd: 5, rel: ['home', -6] },
      comp: { t: 'A Himavat Police for law and order; central forces keep the highways and border', cl: 'A Himavat Police shall keep public order; central forces shall hold the national highways and the border districts.', fx: 'old-1', tr: 4, hd: 2 },
      hold: { t: 'State police under a central Inspector-General', cl: 'The police in Himavat shall continue under an Inspector-General appointed by the Union.', fx: 'old+1 stab+1', tr: -6, hd: -5 }
    },
    dawa: { concede: 'Our own police. When a mother goes to the station to ask where her son is, the man behind the desk will speak her language.', comp: 'The highways stay yours. The villages are ours. It is a map we can both read.', hold: 'A central Inspector-General. We know him. He signed the curfew orders.' },
    rabten: { concede: 'Some of my men will want those uniforms. They are better than the ones they wear now.', comp: 'The battalions keep the roads. The roads are where they shoot us.', hold: 'The same police on new letterhead.' },
    hawk: G => { const h = minister(G, 'home'); return h === 'fatima' ? ['fatima', 'Good. A police that answers to the people it polices. I will draft the transfer rules myself, before anyone can draft them badly.'] : h === 'yadav' ? ['yadav', 'Sitapur will ask why Kherpa gets its own police and Sitapur gets mine. I will need an answer by the next rally.'] : ['thakur', 'Arming a force half of whose recruits were shooting at my men last winter. I want my objection minuted, Prime Minister.']; }
  },
  land: {
    t: 'Land, water and mines', q: 'Who owns the valley\u2019s rivers and rocks?', ease: 0.05,
    ask: { dawa: 'Land, water and minerals belong to Himavat. No new dam on the [Lhoyul] without our consent.', rabten: 'Stop the Lhoyul dams. Every one of them.', red: ['mehra', 'The Lhoyul cascade lights three states, and the mining leases are signed.'] },
    pos: {
      concede: { t: 'Land, water and minerals vested in Himavat; dams need its consent', cl: 'Land, water and minerals in Himavat shall vest in the State; no dam shall be built without its consent, and royalties shall remain in Himavat.', fx: 'biz-4 treas-0.1 @mehra-6', tr: 8, hd: 4 },
      comp: { t: 'A joint board for the dams; royalties shared 60:40 for Himavat', cl: 'A Joint Rivers and Minerals Board shall decide on dams and mines; royalties shall be shared sixty to forty in Himavat\u2019s favour.', fx: 'biz-2 treas-0.05', tr: 4, hd: 1 },
      hold: { t: 'The Union keeps the dams and mines; compensation for the displaced', cl: 'Dams and mines shall remain with the Union; families displaced by them shall be compensated.', fx: 'biz+2', tr: -6, hd: -3 }
    },
    dawa: { concede: 'The Lhoyul has drowned eleven villages to light other people\u2019s houses. The twelfth will be asked first.', comp: 'Sixty to forty. The river does not know about percentages. The schools will.', hold: 'Compensation. That is the word for what you pay after you have decided.' },
    rabten: { concede: 'If the dams stop, half my reasons stop with them.', comp: 'A board. Indrapur loves boards. They meet in Indrapur.', hold: 'Then the turbines are targets. I said so in 2019. I say it again.' },
    hawk: G => ['mehra', 'Prime Minister, I have four thousand crore in the Lhoyul cascade. A veto in Kherpa is a veto on my balance sheet, and the markets will notice before I do.']
  },
  lang: {
    t: 'Language and schools', q: 'In what language do Himavat\u2019s children learn?', ease: 0.12,
    ask: { dawa: 'Himavati as the first official language, and in every school to class eight.', rabten: 'Hindavi out of the schools. All of it.', red: ['shekhawat', 'Hindavi must stay compulsory. One nation needs one link language.'] },
    pos: {
      concede: { t: 'Himavati the first official language; schooling in Himavati to class eight', cl: 'Himavati shall be the first official language of Himavat and the medium of instruction to class eight.', fx: 'old-2 @shekhawat-4 tr.dsk+3', tr: 7, hd: 2 },
      comp: { t: 'Himavati co-official with Hindavi; primary schools in the mother tongue', cl: 'Himavati and Hindavi shall be the official languages of Himavat; primary schooling shall be in the mother tongue.', fx: 'tr.dsk+1', tr: 4, hd: 1 },
      hold: { t: 'Hindavi stays official; Himavati an optional subject', cl: 'Hindavi shall remain the official language; Himavati may be offered as a subject.', fx: 'old+2', tr: -5, hd: -2 }
    },
    dawa: { concede: 'My grandmother wrote letters she never posted, because no clerk could read the address. Thank you.', comp: 'Both languages on the door of every office. The clerks will complain. Clerks always do.', hold: 'Optional. Like the children who speak it.' },
    rabten: { concede: 'Good. The boys will read the accord in their own tongue before they decide.', comp: 'Two languages, and one of them gives the orders.', hold: 'They will not even let us count in our own words.' },
    hawk: G => ['shekhawat', 'First their own laws, now their own alphabet. What will Kherpa want next year, its own time zone?']
  },
  amnesty: {
    t: 'Amnesty', q: 'What happens to the men with guns?', ease: -0.05,
    ask: { dawa: 'A general amnesty for every fighter who lays down arms.', rabten: 'Amnesty for all of us and trials for none. Ours or yours.', red: ['coas', 'No amnesty for men who killed soldiers.'] },
    pos: {
      concede: { t: 'A general amnesty for all who lay down arms, killings included', cl: 'Every person who lays down arms within six months shall be granted amnesty for offences committed in the conflict.', fx: 'old-4 mid-3', tr: 7, hd: 14, rel: ['coas', -10] },
      comp: { t: 'Amnesty for membership and lesser crimes; killings to a truth commission', cl: 'Amnesty shall extend to membership and lesser offences; killings shall go before a Truth and Justice Commission.', fx: 'old-1', tr: 4, hd: 6, rel: ['coas', -4] },
      hold: { t: 'Surrender first; every case goes to court', cl: 'Those who surrender shall be tried under ordinary law, with remission for cooperation.', fx: 'old+2', tr: -4, hd: -12, rel: ['coas', 4] }
    },
    dawa: { concede: 'This time the mothers will come down to the checkpoint to meet their sons, not their coffins.', comp: 'A truth commission. The families want the truth more than the trials. Most of them.', hold: 'Courts. Your courts have forty million cases waiting. The boys will be old men before they are tried, and they know it.' },
    rabten: { concede: 'Then I can ask the men to come down. I cannot order it. But I can ask.', comp: 'A commission will ask me what I did in 2027. I will tell it. Will your colonels?', hold: 'Surrender first. I have heard that sentence in three languages. It always ends in a cell.' },
    hawk: G => ['coas', 'Nine of my men died in the Kherpa convoy. Their killers will now draw pensions. I will carry out the order, Prime Minister. I will not pretend to like it.']
  },
  troops: {
    t: 'The army in the valley', q: 'When do the soldiers leave?', ease: -0.05,
    ask: { dawa: 'The army leaves the villages within a year, and the special powers lapse.', rabten: 'Every soldier out of Himavat. Every one.', red: ['coas', 'The army stays until the Home Ministry certifies the peace.'] },
    pos: {
      concede: { t: 'The army leaves the valley within a year; special powers lapse', cl: 'The armed forces shall withdraw from the Kherpa valley to the border districts within one year, and the Special Powers Act shall lapse.', fx: 'old-3 stab-1', tr: 9, hd: 12, rel: ['coas', -12] },
      comp: { t: 'A phased drawdown over three years, district by district', cl: 'The armed forces shall draw down over three years; special powers shall be lifted district by district.', fx: 'old-1', tr: 4, hd: 5, rel: ['coas', -5] },
      hold: { t: 'The army stays until the Home Ministry certifies peace', cl: 'Troop levels shall be reviewed when the Ministry of Home Affairs certifies a return to normalcy.', fx: 'old+2 stab+1', tr: -6, hd: -12, rel: ['coas', 5] }
    },
    dawa: { concede: 'A year. The children in Sangdo have never seen their school without sandbags on the roof.', comp: 'Three years, district by district. Start with Kherpa. Kherpa has earned it.', hold: 'Until the Home Ministry certifies. The Home Ministry has never certified anything in its life.' },
    rabten: { concede: 'When the last truck goes down the pass I will be watching. So will two thousand men.', comp: 'Three years is a long time on a hillside.', hold: 'Then they stay, and so do we.' },
    hawk: G => ['coas', 'Pull out of the valley and the border districts sit next door to nothing. I have put my view in writing, Prime Minister. It is on your desk.']
  },
  border: {
    t: 'The border and Hanlong', q: 'Who speaks for the high passes?', ease: 0.05,
    ask: { dawa: 'Reopen the grazing passes and the old trade north, and give Himavat a voice in the border talks.', rabten: 'Open the passes, and Indrapur stays out of what we say to the other side.', red: ['ext', 'The border is a Union matter. Not one Himavati word at the table with Hanlong.'] },
    pos: {
      concede: { t: 'Passes and northern trade reopened; Himavat sits in the border talks', cl: 'The grazing passes and the northern trade routes shall reopen; Himavat shall be represented in all border talks with Hanlong.', fx: 'old-3 hl+5', tr: 7, hd: 6, rel: ['coas', -6] },
      comp: { t: 'Grazing passes reopened under army watch; a Himavati adviser on the delegation', cl: 'Grazing passes shall reopen under army supervision; a Himavati adviser shall join the border delegation.', fx: 'hl+2', tr: 4, hd: 2, rel: ['coas', -2] },
      hold: { t: 'The border stays a Union matter; the passes stay shut', cl: 'The border and its passes shall remain an exclusive concern of the Union.', fx: 'old+2 hl-3', tr: -5, hd: -6 }
    },
    dawa: { concede: 'In June the herders will take the yaks over the Lhoyul pass, like their grandfathers. Wei Lun will hate it. Good.', comp: 'One adviser, one chair at the table. We have started with less.', hold: 'Then Hanlong will go on talking to our young men instead of you. It has been very patient.' },
    rabten: { concede: 'Hanlong has offered me rifles for ten years. Now I can tell them we are not for sale.', comp: 'Grazing with an army escort. Very dignified, for the yaks.', hold: 'Hanlong\u2019s man sent me a letter last month. I did not answer it. I may now.' },
    hawk: G => minister(G, 'ext') === 'bajaj' ? ['bajaj', 'You are inviting the mountain people to negotiate our border with the people who want it. I will be saying so in the House.'] : ['menon', 'Hanlong will read a Himavati chair at the table as a crack in the wall. I can manage that, Prime Minister. It will cost something elsewhere.']
  }
};
export const IORDER = Object.keys(ISSUES);
export const NEED = 5; // agreed issues for a framework, self-government among them
const DAWA_GEN = {
  compFail: ['Close, Prime Minister. Close is what Indrapur always offers. Come back with the rest of it.', 'My council will not carry that up the mountain. Not yet. Ask me again when the snow is softer.', 'You moved. I saw it. Move a little further and we can both stop standing.'],
  holdOk: ['We can live with it. Living with things is what Himavat does best.', 'Very well. Not because you are right, but because the rest of the text is good enough to carry this.'],
  holdFail: ['Then write it down as Indrapur\u2019s position, and I will write down ours. We will see whose ink lasts.', 'I came down the mountain for this? My council will ask me why, and tonight I will not have an answer.', 'No. Put it back on the table for another day, if there is another day.']
};
export const POSN = { concede: 'Concede', comp: 'Compromise', hold: 'Hold the line' };

/* ---------- state ---------- */
const fresh = () => ({ stage: 'none', since: 0, start: 0, n: 0, trust: 0, hard: 20, cf: null, cfs: 'none', issues: {}, agreed: [], steps: {}, rat: {}, envoy: null, med: null, seat: 0, dist: 0, cool: 0, hla: 30, breaks: 0, delays: 0, ev: null, seen: {}, log: [], hist: [], last: null, after: 0 });
export const init = G => {
  if (!G.accord) G.accord = fresh();
  const f = fresh();
  for (const k of Object.keys(f)) if (G.accord[k] === undefined) G.accord[k] = f[k];
  if (G.flags?.repeal307 && G.accord.stage === 'none') G.accord.stage = 'closed';
  if (G.flags?.accord && G.accord.stage === 'none') G.accord.stage = 'done'; // saves from before the process existed
  sync(G);
};
export const sync = G => {
  const A = G.accord;
  A.agreed = IORDER.filter(id => A.issues[id]?.st === 'agreed');
  A.cfs = !A.cf ? 'none' : !A.cf.on ? 'broken' : A.cf.str < 40 ? 'strained' : 'holding';
};
export const accordStatus = G => {
  const A = G.accord || fresh();
  const score = A.stage === 'done' ? 1 : A.stage === 'impl' ? 0.8 : A.stage === 'ratify' ? 0.6 : A.stage === 'frame' ? 0.5 : A.stage === 'talks' ? 0.4 : A.stage === 'cease' ? 0.3 : A.stage === 'open' ? 0.15
    : A.stage === 'closed' ? -1 : G.flags.acc_betrayed ? -0.8 : A.stage === 'collapsed' ? -0.5 : A.stage === 'walked' ? -0.3 : G.flags.him_hard ? -0.3 : 0;
  return { stage: A.stage, label: STAGE_T[A.stage], score };
};

/* ---------- derived numbers ---------- */
export const posOf = (G, id) => { const I = G.accord.issues[id]; return I?.st === 'agreed' ? I.pos : I?.st === 'deferred' ? 'deferred' : null; };
// weighted count of concessions (concede 1, compromise 0.5)
export const concessions = (G, ids = IORDER) => ids.reduce((a, id) => a + ({ concede: 1, comp: 0.5 }[posOf(G, id)] || 0), 0);
export const canFrame = G => G.accord.agreed.length >= NEED && G.accord.agreed.includes('powers');
export const odds = (G, id, pos) => {
  const A = G.accord, I = ISSUES[id];
  if (pos === 'concede') return 1;
  const med = A.med === 'cc' ? 0.08 : A.med === 'sethi' ? 0.05 : 0;
  const cfm = !A.cf?.on ? -0.2 : A.cf.str < 40 ? -0.08 : 0.02;
  const tries = A.issues[id]?.tries || 0;
  if (pos === 'comp') return r1(cl(0.2 + A.trust * 0.0065 + I.ease + med + cfm + tries * 0.06, 0.08, 0.95) * 100) / 100;
  return r1(cl(-0.28 + A.trust * 0.005 + I.ease + med * 0.5 + cfm + tries * 0.03, 0.03, 0.6) * 100) / 100;
};
export const oddsWord = p => p >= 0.99 ? 'Certain' : p >= 0.7 ? 'Likely' : p >= 0.45 ? 'Even' : p >= 0.2 ? 'Unlikely' : 'Very unlikely';
export const spoilers = G => {
  const A = G.accord, cf = A.cf, post = cf?.posture;
  const armyC = concessions(G, ['troops', 'amnesty', 'police', 'border']);
  const coas = G.rel[G.mil?.chief || 'grewal'] || 0;
  return {
    mil: Math.round(cl(8 + (60 - A.hard) * 0.4 + (G.m.him - 50) * 0.3 - (cf?.on ? cf.str * 0.15 : 0) + (post === 'barracks' ? 4 : post === 'hunt' ? -6 : 0), 0, 60)),
    army: Math.round(cl(4 + armyC * 9 + (coas < -10 ? 8 : 0) + (post === 'barracks' ? 6 : 0) + (G.flags.acc_mark ? 6 : 0), 0, 45)),
    rdp: Math.round(cl(6 + concessions(G) * 5 + (A.stage === 'ratify' ? 10 : 0) + ((G.rel.shekhawat || 0) < -40 ? 5 : 0), 0, 45)),
    hl: Math.round(cl(4 + ((G.mil?.thr?.hl ?? 46) - 45) * 0.5 + (-(G.foreign.hl || 0)) / 8 + (A.issues.border?.st === 'agreed' ? -6 : 6) + (A.hlLetter ? 8 : 0), 0, 35))
  };
};
export const SPOIL_T = { mil: ['Militant spoilers', 'Rabten\u2019s holdouts and splinter cells'], army: ['The army', 'Generals who think the talks are a surrender'], rdp: ['The RDP and the hawks', 'Shekhawat, Bajaj and Nation First'], hl: ['Hanlong', 'Wei Lun\u2019s interest in the passes'] };
export const level = v => v >= 35 ? 'Dangerous' : v >= 22 ? 'Rising' : v >= 12 ? 'Watchful' : 'Quiet';

/* ---------- actions ---------- */
export const canBegin = G => {
  const A = G.accord;
  if (G.flags.repeal307) return [false, 'Article 307 has been repealed. Dawa Lhamo says there is nothing left to negotiate.'];
  if (active(G)) return [false, 'The process is under way.'];
  if (A.stage === 'done') return [false, 'The accord is in force.'];
  if (A.cool > G.turn) return [false, `Too soon after the last attempt. The HPF will not answer for ${A.cool - G.turn} more session${A.cool - G.turn > 1 ? 's' : ''}.`];
  if (G.turn < 2) return [false, 'Not in your first session. The curfew is still a day old.'];
  if (G.m.pc < beginCost(G)) return [false, `Needs ${beginCost(G)} political capital.`];
  return [true, ''];
};
export const beginCost = G => G.flags.him_hard || G.accord.stage === 'collapsed' ? 3 : 2;
export const begin = (G, how) => {
  const A = G.accord;
  if (how === 'tab') E.applyFx(G, `pc-${beginCost(G)}`);
  A.stage = 'open'; A.since = how === 'story' ? G.turn + 1 : G.turn; A.start = A.since; A.n++;
  A.trust = Math.round(cl(26 + (G.rel.dawa || 0) * 0.3 + (G.flags.him_soft ? 8 : 0) - (G.flags.him_army ? 6 : 0) - A.dist * 0.5, 5, capT(G)));
  A.hard = Math.round(cl(22 - (G.flags.him_army ? 8 : 0) + (G.flags.tenzin_amnesty ? 10 : 0) - A.dist * 0.3, 0, 100));
  Object.assign(A, { cf: null, issues: {}, steps: {}, rat: {}, envoy: null, med: null, seat: 0, breaks: 0, delays: 0, rt: null, ev: null, signedT: 0, dissent: null, last: null, hlLetter: 0 });
  delete G.flags.acc_mark; delete G.flags.acc_seat;
  G.flags.him_talks = 1;
  note(G, how === 'story' ? 'Agreed with Dawa Lhamo to negotiate a Himavat accord.' : 'Opened a back channel to the HPF.');
  sync(G);
};
const go = (G, next) => { G.accord.next = next; };
// the back channel: envoy, the hardliners, and the ceasefire offer
export const ENVOYS = {
  menon: { fx: 'acc.trust+6 acc.hard+2' }, ps: { fx: 'pc-1 acc.trust+10' }, army: { fx: 'acc.hard+12 acc.trust-4' }
};
export const CEASE = {
  uni: { str: 65, fx: 'acc.trust+10 acc.hard+8 old-4', rel: -12, t: 'unilateral' },
  mut: { str: 50, fx: 'acc.trust+4 acc.hard+3', rel: 0, t: 'mutual' },
  cond: { str: 30, fx: 'acc.trust-8 acc.hard-12 old+2', rel: 6, t: 'conditional' }
};
export const offerCease = (G, k) => {
  const A = G.accord, c = CEASE[k];
  E.applyFx(G, c.fx + (c.rel ? ` @${G.mil?.chief || 'grewal'}${c.rel > 0 ? '+' : ''}${c.rel}` : ''));
  A.cf = { on: 1, str: c.str, held: 0, posture: k === 'uni' ? 'barracks' : 'patrol', kind: k, since: G.turn };
  E.addNews(G, k === 'cond' ? 'Centre offers Himavat ceasefire, on conditions' : 'Guns fall silent in Himavat', k === 'uni' ? 'The army suspended offensive operations in the Kherpa valley at midnight. The HPF welcomed it; the RDP called it "a surrender in installments".' : k === 'mut' ? 'Both sides agreed to hold their positions. Monitors from both sides will walk the valley together.' : 'The government will stop operations once the fighters lay down their arms. Rabten\u2019s men did not reply.', 5);
  note(G, `Offered a ${c.t} ceasefire in Himavat.`);
  go(G, 'cease'); sync(G);
};
export const setPosture = (G, p) => { const A = G.accord; if (A.cf) A.cf.posture = p; };
export const MEDS = {
  none: { fx: 'old+1', t: 'No mediator. Indrapur and Kherpa, face to face.' },
  sethi: { fx: 'acc.trust+3', t: 'Justice (retd) Kamala Sethi, who has chaired commissions nobody else would.' },
  cc: { fx: 'cc+6 hl-5 old-3 acc.trust+5', t: 'A Concord envoy, with Concord money for reconstruction.' }
};
export const setMed = (G, k) => { const A = G.accord; A.med = k; E.applyFx(G, MEDS[k].fx); note(G, k === 'none' ? 'The talks will be held without a mediator.' : k === 'cc' ? 'A Concord envoy will mediate the Himavat talks.' : 'Justice Kamala Sethi will mediate the Himavat talks.'); };
export const openTalks = G => { go(G, 'talks'); E.addNews(G, 'Himavat talks to open at Sangdo monastery', 'The government and the HPF will meet next session. Pema Rabten\u2019s fighters have not said whether they will send anyone.', 4); };

// a round at the table
export const ROUNDS = 2;
export const roundInfo = G => { const A = G.accord; const used = A.rt?.t === G.turn ? A.rt.n : 0; return { used, left: Math.max(0, ROUNDS + 1 - used), free: used < ROUNDS }; };
export const negotiate = (G, id, pos) => {
  const A = G.accord, I = ISSUES[id], P = I.pos[pos];
  const ri = roundInfo(G);
  if (!ri.free) E.applyFx(G, 'pc-2');
  A.rt = { t: G.turn, n: ri.used + 1 };
  const p = odds(G, id, pos);
  const ok = pos === 'concede' || frac(G, 31 + IORDER.indexOf(id) * 7 + ri.used * 13) < p;
  const prev = A.issues[id] || { tries: 0 };
  const dawaLine = !ok ? DAWA_GEN[pos === 'comp' ? 'compFail' : 'holdFail'][(G.turn + prev.tries) % (pos === 'comp' ? 3 : 3)] : pos === 'hold' ? DAWA_GEN.holdOk[G.turn % 2] : I.dawa[pos];
  let dT, dH;
  if (ok) {
    A.issues[id] = { st: 'agreed', pos, t: G.turn, tries: prev.tries };
    dT = pos === 'hold' ? 1 : P.tr; dH = pos === 'hold' ? Math.round(P.hd / 2) : P.hd;
    E.applyFx(G, P.fx + (P.rel ? ` @${P.rel[0] === 'coas' ? (G.mil?.chief || 'grewal') : minister(G, P.rel[0])}${P.rel[1] > 0 ? '+' : ''}${P.rel[1]}` : '') + (pos !== 'hold' ? ' him-1' : ''));
    note(G, `Himavat talks: agreed on ${I.t.toLowerCase()} (${POSN[pos].toLowerCase()}).`);
  } else {
    A.issues[id] = { st: 'open', pos: null, t: G.turn, tries: prev.tries + 1, last: pos };
    dT = pos === 'comp' ? -3 : P.tr; dH = pos === 'comp' ? 0 : P.hd;
    if (pos === 'hold') { E.applyFx(G, 'old+1'); if (id === 'border') A.hlLetter = 1; }
    note(G, `Himavat talks: no agreement on ${I.t.toLowerCase()}.`);
  }
  A.trust = cl(A.trust + dT, 0, capT(G)); A.hard = cl(A.hard + dH, 0, 100);
  sync(G);
  const lines = [{ sp: 'dawa', text: dawaLine }];
  const rb = (ok ? I.rabten[pos] : pos === 'comp' ? I.rabten.comp : I.rabten.hold);
  lines.push(A.seat ? { sp: 'rabten', text: rb } : { sp: null, text: `${G.flags.rabten_dead ? 'A note from the ridge, in a hand nobody knows' : 'A note from the ridge, in pencil'}: \u201c${rb}\u201d` });
  if (ok && pos === 'concede') { const [sp, text] = I.hawk(G); lines.push({ sp, text }); }
  return { ok, p, dT, dH, lines };
};
export const adjourn = (G, why) => { if (why === 'rest') { G.accord.trust = cl(G.accord.trust - 2, 0, 100); note(G, 'The Himavat talks were adjourned for a session.'); } };
export const toFramework = G => { go(G, 'frame'); E.addNews(G, 'Himavat talks: negotiators begin drafting a framework', `Agreement on ${G.accord.agreed.length} of eight issues, sources at Sangdo said. Both sides refused to confirm.`, 4); note(G, 'Asked the negotiators to draft a framework agreement.'); };

// the framework: what goes in, who dissents
export const CAB = [['home', { police: 1.2, amnesty: 1, troops: 0.6, powers: 0.6 }], ['def', { troops: 1.3, border: 1, amnesty: 0.8 }], ['ext', { border: 1.2, powers: 0.4, art307: 0.4 }], ['fin', { land: 1.3, powers: 0.4 }], ['dubey', { art307: 1.1, lang: 0.8, powers: 0.8 }]];
const LEAN = { old: 1, pop: 0.6, ref: 0.25, ksd: 0.5 };
const facOf = (k, id) => k === 'dubey' ? 'old' : (MINISTRIES[k].cands.find(c => c[0] === id) || [0, 'old'])[1];
export const cabinet = G => CAB.map(([k, w]) => {
  const id = k === 'dubey' ? 'dubey' : minister(G, k), fac = facOf(k, id);
  const sc = Object.entries(w).reduce((a, [i, x]) => a + x * ({ concede: 1, comp: 0.45, deferred: 0.2 }[posOf(G, i)] || 0), 0) * (LEAN[fac] ?? 0.6);
  const thr = 1.1 + ((G.rel[id] || 0) > 30 ? 0.3 : 0);
  const worst = Object.keys(w).filter(i => posOf(G, i) === 'concede').sort((a, b) => w[b] - w[a])[0] || Object.keys(w).filter(i => posOf(G, i) === 'comp')[0];
  return { k, id, fac, sc: r1(sc), dissent: sc >= thr, worst, won: !!G.accord.dissent?.[id] };
});
export const winOver = (G, id) => { E.applyFx(G, `pc-1 @${id}+3`); (G.accord.dissent ||= {})[id] = 1; };
export const dawaSigns = G => G.accord.trust >= 35;
export const sign = G => {
  const A = G.accord;
  for (const id of IORDER) if (A.issues[id]?.st !== 'agreed') A.issues[id] = { ...(A.issues[id] || { tries: 0 }), st: 'deferred' };
  const left = cabinet(G).filter(c => c.dissent && !c.won);
  for (const c of left) { E.applyFx(G, `@${c.id}-8 ${c.fac in G.fac ? c.fac + '-3' : ''}`); E.addNews(G, `${CHARS[c.id].n.split(' ').slice(-1)[0]} records dissent on Himavat framework`, `${CHARS[c.id].n} told the Cabinet the ${ISSUES[c.worst]?.t.toLowerCase() || 'accord'} clause "goes too far", and asked that it be minuted.`, 3); }
  if (left.length >= 3) E.applyFx(G, 'stab-1 old-3');
  A.signedT = G.turn; A.deals = {}; A.trust = cl(A.trust + 5, 0, capT(G)); A.hard = cl(A.hard + (A.seat ? 6 : -3), 0, 100);
  E.applyFx(G, 'him-4 min+2 @dawa+8');
  E.addNews(G, 'HIMAVAT FRAMEWORK SIGNED AT SANGDO', `${A.agreed.length} points agreed${IORDER.length - A.agreed.length ? `, ${IORDER.length - A.agreed.length} sent to a joint commission` : ''}. The accord now goes to Parliament as a constitutional amendment. Shekhawat called it "a surrender with a seal on it".`, 8);
  note(G, `Signed the Himavat framework agreement (${A.agreed.length} points agreed).`);
  go(G, 'ratify'); sync(G);
  return left;
};
export const backToTable = G => { E.applyFx(G, 'acc.trust-3'); go(G, 'talks'); note(G, 'Sent the Himavat framework back to the negotiators.'); };

// ratification: the amendment, built from what was agreed
export const accBill = G => {
  const base = E.billById('a_accord'), c = concessions(G);
  const ovr = { ...(base.ovr || {}), rdp: -2, hpf: 2 };
  if (posOf(G, 'lang') === 'concede') ovr.dsk = (ovr.dsk || 0) + 1;
  if (posOf(G, 'amnesty') === 'concede' || posOf(G, 'troops') === 'concede') ovr.lm = (ovr.lm || 0) + 0.5;
  return { ...base, amend: 1, pos: [0, -0.3, cl(-0.55 - c * 0.05, -1, 1)], ovr, fx: `old-${Math.round(1 + c * 0.6)} min+2 stab+1`, basic: 0, fed: 0 };
};
export const persuade = (G, p, how) => { E.applyFx(G, how === 'pc' ? 'pc-2' : 'treas-0.3'); const A = G.accord; (A.deals ||= {})[p] = (A.deals[p] || 0) + 1; };
export const parlDone = (G, ok, L, S) => {
  const A = G.accord;
  G.slots = Math.max(0, G.slots - 1); E.applyFx(G, 'pc-1');
  if (ok) {
    A.rat.parl = G.turn;
    E.addNews(G, 'Parliament passes the Himavat Accord amendment', `The Lok Sabha voted ${L.ay} to ${L.no}${S && !S.skip ? `, the Rajya Sabha ${S.ay} to ${S.no}` : ''}. Himavat must now ratify it.`, 7);
    note(G, 'Parliament passed the Himavat Accord amendment.');
  } else {
    A.rat.pfail = (A.rat.pfail || 0) + 1;
    E.applyFx(G, 'acc.trust-6 pc-1');
    E.addNews(G, 'Himavat Accord falls short in Parliament', `The amendment failed to win two-thirds${L.pass ? ` in the Rajya Sabha, ${S.ay} to ${S.no}` : `, ${L.ay} to ${L.no}`}. Dawa Lhamo said Himavat "has waited seventy years and can count".`, 7);
    note(G, 'The Himavat Accord amendment failed in Parliament.');
  }
};
export const himRef = (G, boost = 0) => { const A = G.accord; return Math.round(cl(36 + A.trust * 0.35 + concessions(G) * 1.4 + (A.hard - 40) * 0.1 - (G.m.him - 50) * 0.15 + (A.hard >= 55 ? 4 : 0) + boost, 12, 92)); };
export const asmYes = G => { const p = G.gov?.him || 'hpf', A = G.accord; return p === 'hpf' ? A.trust >= 30 : p === 'jpp' ? true : E.position(E.stance(G, accBill(G), p)) === 'for'; };
export const courtRisk = G => { const p = posOf(G, 'art307'); const b = ISSUES.art307.pos[p]?.court || 0; return b ? E.courtRisk(G, { basic: b }) : 0; };
// Himavat's own verdict, then the court; returns a report
export const himDecide = (G, route, boost) => {
  const A = G.accord, out = { route };
  if (route === 'ref') {
    const yes = Math.round((himRef(G, boost) + (frac(G, 57) - 0.5) * 8) * 10) / 10;
    out.yes = yes; out.ok = yes > 50;
  } else out.ok = asmYes(G);
  if (!out.ok) {
    A.rat.hfail = (A.rat.hfail || 0) + 1;
    E.applyFx(G, 'acc.trust-10 acc.hard-6 him+4');
    E.addNews(G, route === 'ref' ? `Himavat votes NO to the accord: ${Math.round((100 - out.yes) * 10) / 10}%` : 'Himavat assembly rejects the accord', route === 'ref' ? 'Turnout was high in the valley and low in the hills. Rabten had told his villages to stay home.' : 'The assembly vote fell short. Dawa Lhamo said the text "is not yet the one Himavat can live with".', 7);
    note(G, 'Himavat rejected the accord.');
    return out;
  }
  A.rat.him = route;
  if (route === 'ref') { E.applyFx(G, 'acc.trust+8 acc.hard+6'); A.rat.yes = out.yes; }
  else E.applyFx(G, A.hard < 40 ? 'acc.hard-8' : 'acc.hard-2');
  const risk = courtRisk(G);
  out.risk = risk;
  if (risk > 0) {
    out.court = frac(G, 63) < risk ? 'severed' : 'upheld';
    if (out.court === 'severed') { A.issues.art307.sev = 1; E.applyFx(G, 'acc.trust-10 @cj-5'); E.addNews(G, 'Supreme Court strikes the Article 307 clause from the accord', 'The Court held that no Parliament may surrender its power of amendment to a state assembly. The rest of the accord stands.', 7); }
    else E.addNews(G, 'Supreme Court upholds the Himavat Accord', 'The petition by the RDP\u2019s legal cell was dismissed. "Federalism is part of the basic structure, not a threat to it," the Chief Justice wrote.', 5);
  }
  ratified(G, out);
  return out;
};
const ratified = (G, out) => {
  const A = G.accord;
  G.flags.accord = 1;
  if (!G.amends.includes('a_accord')) G.amends.push('a_accord');
  E.applyFx(G, 'him-10 stab+3 min+3 @dawa+12');
  E.addNews(G, 'THE HIMAVAT ACCORD', `The accord is law. ${out.route === 'ref' ? `Himavat voted yes by ${out.yes}%.` : 'The Himavat assembly ratified it by acclamation.'} Implementation begins next session: amnesty, council elections, the police, and the army.`, 9);
  note(G, 'The Himavat Accord was ratified. Implementation begins.');
  A.ratT = G.turn; A.steps = {};
  go(G, 'impl'); sync(G);
};

// implementation: four steps in two phases; each with a pace and a risk
export const STEPS = [
  { id: 'amnesty', ph: 1, t: 'The amnesty', iss: 'amnesty' },
  { id: 'council', ph: 1, t: 'The council elections', iss: 'powers' },
  { id: 'police', ph: 2, t: 'The police handover', iss: 'police' },
  { id: 'troops', ph: 2, t: 'The drawdown', iss: 'troops' }
];
export const stepText = (G, id) => {
  const p = posOf(G, STEPS.find(s => s.id === id).iss);
  const D = {
    amnesty: { concede: 'Every fighter who comes down is free to go home.', comp: 'Fighters are amnestied for membership; killings go to the Truth Commission.', hold: 'The accord offers only surrender and trial. Few will come.', deferred: 'The amnesty was left to the joint commission. The fighters wait to see.' },
    council: { concede: 'A legislature with real powers, elected for the first time.', comp: 'A council with wide powers, the Governor holding a security reserve.', hold: 'A council with delegated powers the Union can recall.', deferred: 'An interim council, its powers still to be settled.' },
    police: { concede: 'Every police station passes to a Himavat Police; the central battalions leave.', comp: 'A Himavat Police takes the towns; central forces keep the highways and the border.', hold: 'The police stay under a central Inspector-General. The handover is a change of badges.', deferred: 'Policing was left to the joint commission. A joint command, for now.' },
    troops: { concede: 'The battalions leave the valley for the border within the year.', comp: 'The army thins out district by district over three years. Kherpa first.', hold: 'The army stays. The drawdown is a gesture: a few posts, a few roads.', deferred: 'Troop levels were left to the joint commission. The army waits for orders.' }
  };
  return D[id][p || 'deferred'];
};
export const PACE = {
  full: { t: 'In full, on the agreed day', tr: 5, hd: 6, risk: 0.04 },
  phased: { t: 'Phased, with safeguards', tr: 0, hd: 1, risk: -0.05 },
  delay: { t: 'Postpone it a session', tr: -7, hd: -5, risk: 0 }
};
export const PACE_FX = {
  amnesty: { full: 'old-2', phased: '' }, council: { full: 'acc.hard+4', phased: 'old+1' },
  police: { full: 'stab-1', phased: 'stab+1' }, troops: { full: 'old-2', phased: '' }
};
export const phase = G => STEPS.find(s => !G.accord.steps[s.id]?.done)?.ph || 3;
export const stepRisk = (G, id, pace) => {
  const A = G.accord, p = posOf(G, STEPS.find(s => s.id === id).iss);
  const deferred = IORDER.filter(i => A.issues[i]?.st === 'deferred').length;
  return r1(cl(0.08 + PACE[pace].risk + (50 - A.trust) * 0.004 + (50 - A.hard) * 0.004 + (A.cf?.on && A.cf.str < 40 ? 0.06 : 0) + deferred * 0.02 - (A.rat.him === 'ref' ? 0.04 : 0) + (p === 'hold' ? 0.08 : p === 'deferred' ? 0.05 : 0), 0.02, 0.55) * 100) / 100;
};
const STEP_NEWS = {
  amnesty: { ok: ['Eleven hundred fighters come down from the hills', 'They handed in their rifles at reception camps in Sangdo and Kherpa. Some had not seen their families in nine years.'], bad: ['Gunmen fire on surrender camp at Sangdo', 'Four men waiting to hand in their weapons were shot dead. Both the HLA and the army denied responsibility.'] },
  council: { ok: ['Himavat votes for its first Territorial Council', 'Turnout was seventy-one per cent. The HPF won a majority; two former fighters took seats in the hills.'], bad: ['Bomb at Kherpa polling station; council vote marred', 'Six died at a school used as a booth. Rabten\u2019s splinter called the election "Indrapur\u2019s puppet show".'] },
  police: { ok: ['Himavat Police takes charge of the valley', 'The central battalions drove out of Kherpa to applause and a few stones. The new constables wore borrowed boots.'] , bad: ['Clash between Himavat Police and central forces at Lungpa', 'Two died in a standoff over a checkpoint that both forces claimed. Each blamed the other.'] },
  troops: { ok: ['The last convoy leaves Kherpa', 'The army handed its valley posts to the Himavat Police and moved north to the border. Women lined the road in silence.'], bad: ['Attack in the vacuum: HLA splinter strikes as troops withdraw', 'An outpost abandoned that morning was burned by nightfall. The army said it had warned the government.'] }
};
export const carryOut = (G, plan) => {
  const A = G.accord, rep = [];
  A.phT = { t: G.turn, ph: phase(G) };
  for (const [id, pace] of Object.entries(plan)) {
    const P = PACE[pace];
    if (pace === 'delay') {
      A.delays++; E.applyFx(G, `acc.trust${P.tr} acc.hard${P.hd}`);
      rep.push({ id, pace, delayed: 1 }); note(G, `Postponed ${STEPS.find(s => s.id === id).t.toLowerCase()} in Himavat.`);
      continue;
    }
    const risk = stepRisk(G, id, pace);
    const bad = frac(G, 71 + STEPS.findIndex(s => s.id === id) * 11) < risk;
    A.steps[id] = { done: 1, pace, bad: bad ? 1 : 0, t: G.turn };
    E.applyFx(G, `acc.trust+${P.tr} acc.hard+${P.hd} ${PACE_FX[id][pace]}`);
    const n = STEP_NEWS[id][bad ? 'bad' : 'ok'];
    if (bad) { E.applyFx(G, 'him+6 acc.trust-8 acc.cf-15 stab-1'); E.addNews(G, n[0], n[1], 6); }
    else { E.applyFx(G, `him-${pace === 'full' ? 5 : 3}`); E.addNews(G, n[0], n[1], 5); }
    if (id === 'troops' && posOf(G, 'troops') !== 'hold' && G.mil?.dep) G.mil.dep.him = 0;
    if (id === 'amnesty' && posOf(G, 'amnesty') !== 'hold' && !bad) G.flags.acc_amnesty = 1;
    if (id === 'council' && !bad) G.flags.acc_council = 1;
    rep.push({ id, pace, bad, risk });
    note(G, `${STEPS.find(s => s.id === id).t} in Himavat: ${bad ? 'carried out amid violence' : 'carried out'}.`);
  }
  sync(G);
  if (STEPS.every(s => A.steps[s.id]?.done)) A.finishT = G.turn;
  return rep;
};
const finish = G => {
  const A = G.accord;
  A.stage = 'done'; A.doneT = G.turn; G.flags.acc_done = 1;
  E.applyFx(G, 'him-10 stab+3 min+3 @dawa+10 cc+4');
  E.addNews(G, 'THE HIMAVAT ACCORD IS COMPLETE', 'Amnesty, elections, a valley police and the army on the border: every step is done. Kherpa is preparing for its first winter without a curfew in a generation.', 9);
  note(G, 'The Himavat Accord was carried out in full.');
  A.ev = { id: 'acc_done', t: G.turn + 1 };
};

// endings of the process
export const collapse = (G, why) => {
  const A = G.accord, was = !!G.flags.accord;
  const betray = ['walk_late', 'delays', 'troops_back', 'quit'].includes(why);
  A.last = { stage: A.stage, why, t: G.turn };
  A.stage = why === 'repeal' ? 'closed' : why === 'walk' || why === 'walk_late' ? 'walked' : 'collapsed';
  if (A.cf) A.cf.on = 0;
  delete G.flags.him_talks; delete G.flags.accord;
  G.flags.acc_failed = 1; if (betray) G.flags.acc_betrayed = 1;
  A.dist = cl(A.dist + (betray ? 30 : 15), 0, 70);
  A.cool = G.turn + (why === 'repeal' ? 99 : 4); A.after = G.turn + (was ? 6 : 4);
  A.trust = Math.min(A.trust, 10); A.hla = cl(A.hla + (was ? 20 : 12), 0, 95);
  E.applyFx(G, `him+${was ? 16 : 8} stab-2 @dawa-${betray ? 25 : 12}`);
  const H = {
    walk: ['Government walks out of Himavat talks', 'The Prime Minister\u2019s office said "the conditions for dialogue no longer exist". Dawa Lhamo said nothing for a day, then said: "Again."'],
    walk_late: ['Kashyap tears up the Himavat Accord', 'The government suspended the accord it had signed. In Kherpa, the new police took down their signboards before dark.'],
    delays: ['Himavat Accord collapses after months of delay', 'The HPF withdrew from the Territorial Council, saying Indrapur had "postponed peace once too often". Rabten\u2019s men are back in the hills.'],
    troops_back: ['Army returns to Kherpa; HPF quits the accord', 'Troops retook the valley posts they had left. Dawa Lhamo resigned from the Territorial Council the same afternoon.'],
    quit: ['Talks are over, says Kashyap, after Himavat killings', 'The government ended the Himavat process and ordered the army back on the offensive. The HPF called it "the answer the killers wanted".'],
    breaks: ['Himavat ceasefire collapses for good', 'After the third breach in a year, the HPF said it could no longer guarantee anything. The army resumed operations at dawn.'],
    trust: ['HPF walks out: "Indrapur does not want peace"', 'Dawa Lhamo left Sangdo before the session ended. "We will talk again when somebody in Indrapur means it," she said.'],
    repeal: ['Article 307 repealed; HPF ends all contact', 'Dawa Lhamo said the repeal had "answered every question we were going to ask". The talks are over.'],
    fail: ['The Himavat Accord falls apart', 'Violence returned to the valley as the accord\u2019s institutions emptied. Both sides blamed the other.']
  }[why] || ['The Himavat peace process collapses', 'The HPF says it will not return to the table.'];
  E.addNews(G, H[0], H[1], 8);
  note(G, `The Himavat process ended: ${why}.`);
  if (why !== 'repeal') A.ev = { id: 'acc_collapse', t: G.turn + 1 };
  sync(G);
};
export const walkAway = G => collapse(G, ['ratify', 'impl'].includes(G.accord.stage) ? 'walk_late' : 'walk');

// a broken ceasefire
export const restoreCease = G => { const A = G.accord; E.applyFx(G, 'pc-2 acc.trust-4'); A.cf.on = 1; A.cf.str = 40; A.cf.held = 0; A.restT = G.turn; note(G, 'Restored the Himavat ceasefire.'); E.addNews(G, 'Himavat ceasefire restored', 'Monitors returned to the valley after a week of shooting. Both sides promised "maximum restraint". Nobody believed them, and the guns stayed quiet anyway.', 5); sync(G); };

/* ---------- events: spoilers, incidents, and the hard line ---------- */
const EV = {
  mil: [['acc_massacre', 1, G => G.accord.hard < 40 && G.turn >= 3], ['acc_bomb', 1, G => G.accord.hard < 45], ['acc_inc_patrol', 3], ['acc_inc_market', 3], ['acc_inc_wedding', 3]],
  army: [['acc_shot', 1, G => G.flags.acc_mark && G.accord.stage === 'talks'], ['acc_army', 1], ['acc_raid', 1, G => G.accord.cf?.on]],
  rdp: [['acc_rdp', 1], ['acc_leak', 1, G => ['talks', 'frame'].includes(G.accord.stage)]],
  hl: [['acc_wei', 1], ['acc_arms', 1, G => G.accord.hard < 60]]
};
export const TENSE_EV = /^acc_(inc_|massacre|bomb|raid|shot|army|arms|hl_ambush|hl_hanlong|wei)/;
const HARD_EV = [['acc_hl_ambush', 4], ['acc_hl_students', 1], ['acc_hl_hanlong', 1, G => (G.mil?.thr?.hl ?? 46) > 40 || G.flags.repeal307], ['acc_reopen', 6, G => !G.flags.repeal307 && G.accord.cool <= G.turn + 1 && (G.rel.dawa || 0) > -70]];
const pickFrom = (G, list, salt) => {
  const A = G.accord;
  const ok = list.filter(([id, cd, c]) => E.STORY[id] && (!c || c(G)) && (cd === 1 ? !A.seen[id] : (A.seen[id] || -99) + cd <= G.turn + 1));
  return ok.length ? ok[Math.floor(frac(G, salt) * ok.length)][0] : null;
};
const pickEvent = G => {
  const A = G.accord;
  if (A.ev && A.ev.t > G.turn) return;
  if (['cease', 'talks', 'frame', 'ratify', 'impl'].includes(A.stage)) {
    const R = spoilers(G);
    if (A.stage === 'impl') R.rdp *= 0.5;
    const tot = Object.values(R).reduce((a, b) => a + b, 0);
    if (frac(G, 101) >= Math.min(0.8, tot / 100)) return;
    let x = frac(G, 103) * tot, kind = 'mil';
    for (const [k, v] of Object.entries(R)) { if (x < v) { kind = k; break; } x -= v; }
    const id = pickFrom(G, EV[kind], 107) || pickFrom(G, EV.mil, 109);
    if (id) { A.ev = { id, t: G.turn + 1, k: kind }; A.seen[id] = G.turn + 1; }
    return;
  }
  const hardLine = G.flags.him_hard || G.flags.repeal307 || ['collapsed', 'walked', 'closed'].includes(A.stage);
  if (!hardLine || G.turn < 3 || A.stage === 'done') return;
  if (frac(G, 113) > 0.3 + A.hla / 250) return;
  const id = pickFrom(G, HARD_EV, 117);
  if (id) { A.ev = { id, t: G.turn + 1, k: 'hard' }; A.seen[id] = G.turn + 1; }
};

/* ---------- desk items ---------- */
const PLACE = { open: 'A safe house above Kherpa', cease: 'Monitors\u2019 post, Sangdo', talks: 'Sangdo Monastery, Himavat', frame: 'Cabinet Room, Indrapur', parl: 'Parliament House', him: 'Kherpa, Himavat', impl: 'Himavat', broken: 'Northern Command' };
const SPK = { open: 'dawa', cease: 'coas', talks: 'dawa', frame: 'dubey', parl: 'shekhawat', him: 'dawa', impl: 'dawa', broken: 'coas' };
export const itemOf = (G, key) => {
  const A = G.accord;
  const ph = A.phT?.t === G.turn ? A.phT.ph : phase(G);
  const T = { open: 'The back channel', cease: 'The ceasefire', talks: `The Sangdo talks${A.talksN ? ', round ' + (A.talksN + 1) : ''}`, frame: 'The framework agreement', parl: 'The accord in Parliament', him: 'Himavat decides', impl: `The accord, phase ${ph === 1 ? 'one' : 'two'}`, broken: 'The ceasefire has broken' };
  return { id: 'acc_' + key, kind: 'acc', key, title: T[key], place: PLACE[key], nodes: { start: { lines: [{ sp: SPK[key], text: '' }], choices: [] } } };
};
export const stageKey = G => {
  const A = G.accord;
  if (!active(G) || A.since > G.turn || G.flags.acc_quit || G.flags.acc_pause) return null;
  if ((A.next || A.restT === G.turn || (A.stage === 'impl' && phase(G) > 2)) && A.lastKey?.t === G.turn) return A.lastKey.k;
  if (A.next || (A.stage === 'impl' && phase(G) > 2)) return null;
  if (A.cf && !A.cf.on && A.stage !== 'open') return 'broken';
  if (A.stage === 'ratify') return A.rat.parl ? 'him' : 'parl';
  return A.stage;
};
// a stage screen is finished for this session
export const markDone = (G, key) => { if (!G.done.includes('acc_' + key)) G.done.push('acc_' + key); G.accord.lastKey = { t: G.turn, k: key }; };

/* ---------- module hooks ---------- */
export const ACC_MOD = {
  id: 'accord',
  init(G) { init(G); if (!('rabten' in G.rel)) G.rel.rabten = -20; },
  fx(G, k, v) {
    const A = G.accord; if (!A) return false;
    if (k === 'acc.trust') { A.trust = cl(A.trust + v, 0, capT(G)); return true; }
    if (k === 'acc.hard') { A.hard = cl(A.hard + v, 0, 100); return true; }
    if (k === 'acc.cf') { if (A.cf?.on) A.cf.str = cl(A.cf.str + v, 0, 100); sync(G); return true; }
    if (k === 'acc.hla') { A.hla = cl(A.hla + v, 0, 100); return true; }
    return false;
  },
  label(k) { return { 'acc.trust': 'HPF trust', 'acc.hard': 'Fighters', 'acc.cf': 'Ceasefire', 'acc.hla': 'Insurgency' }[k] || null; },
  // tense while blood is on the table (incidents, a broken or fraying truce); quiet and personal for the talking itself
  mood(G, ui) {
    const A = G.accord, sc = ui?.scene;
    if (!A || !sc) return null;
    if (sc.kind === 'acc') {
      if (sc.key === 'broken' || (A.cf?.on && A.cf.str < 30 && ['cease', 'talks'].includes(sc.key))) return 'tense';
      if (sc.key === 'parl') return 'parliament';
      return 'personal';
    }
    if (TENSE_EV.test(sc.id || '')) return 'tense';
    if (/^acc_(signing|done|reopen|collapse|hl_students)$/.test(sc.id || '')) return 'personal';
    return null;
  },
  agenda(G) {
    const A = G.accord, out = [];
    if (!A) return out;
    if (A.ev && A.ev.t === G.turn && E.STORY[A.ev.id]) out.push(E.STORY[A.ev.id]);
    if (A.signedT === G.turn && E.STORY.acc_signing) out.push(E.STORY.acc_signing);
    const k = stageKey(G);
    if (k) out.push(itemOf(G, k));
    return out;
  },
  endSession(G) {
    const A = G.accord, F = G.flags;
    if (!A) return;
    // flags set by scenes
    if (F.acc_quit) { delete F.acc_quit; if (active(G)) collapse(G, 'quit'); }
    if (F.acc_pause) { delete F.acc_pause; note(G, 'The Himavat talks were suspended for a session.'); }
    if (F.rabten_dead) { A.seat = 0; delete F.acc_seat; }
    if (F.acc_reopen) { delete F.acc_reopen; if (!active(G) && !F.repeal307) { A.cool = 0; begin(G, 'story'); } }
    if (F.repeal307 && A.stage !== 'closed') { if (active(G) || A.stage === 'done') collapse(G, 'repeal'); else { A.stage = 'closed'; A.cool = 99; } }
    if (A.stage === 'none' && F.him_talks && !F.repeal307) begin(G, 'story');
    if (A.stage === 'talks' && A.rt?.t === G.turn) A.talksN = (A.talksN || 0) + 1;
    // the ceasefire
    const cf = A.cf;
    if (active(G) && cf?.on && A.stage !== 'open') {
      const P = { barracks: 5, patrol: 2, hunt: -2 }[cf.posture] ?? 2;
      cf.str = cl(cf.str + 2 + P + (A.trust - 50) * 0.08 + (A.hard - 40) * 0.08 - (G.m.him - 50) * 0.06 - (G.mil?.dep?.him && A.stage !== 'impl' ? 2 : 0), 0, 100);
      cf.held++;
      if (cf.str < 20) {
        cf.on = 0; A.breaks++;
        E.applyFx(G, 'him+6 acc.trust-6 stab-1');
        E.addNews(G, 'Himavat ceasefire breaks down', `Firing at three posts above Kherpa ended ${cf.held} session${cf.held > 1 ? 's' : ''} of quiet. Each side says the other fired first.`, 7);
        note(G, 'The Himavat ceasefire broke down.');
        if (A.breaks >= 3) collapse(G, 'breaks');
      } else if (A.stage !== 'impl') E.applyFx(G, 'him-1.5');
    }
    // walk-outs and betrayals
    if (active(G) && A.trust < 12 && ['talks', 'frame', 'ratify'].includes(A.stage)) collapse(G, 'trust');
    if (active(G) && A.stage === 'impl' && A.delays >= 3) collapse(G, 'delays');
    if (active(G) && A.stage === 'impl' && A.trust < 15) collapse(G, 'fail');
    if (A.stage === 'done' && G.mil?.dep?.him && !A.backT) { A.backT = G.turn; E.applyFx(G, 'acc.trust-15'); E.addNews(G, 'Troops return to Kherpa valley posts', 'The army has redeployed into the valley it left under the accord. The Territorial Council called an emergency session.', 6); if (A.trust < 25) collapse(G, 'troops_back'); }
    if (A.stage === 'done' && !G.mil?.dep?.him) { A.backT = 0; A.trust = cl(A.trust + 1, 0, capT(G)); }
    // stage changes
    if (A.next) { A.stage = A.next; A.next = null; A.since = G.turn + 1; }
    if (A.stage === 'impl' && A.finishT) finish(G);
    // the hard line
    const hardLine = (F.him_hard && !active(G) && A.stage !== 'done') || F.repeal307 || ['collapsed', 'walked'].includes(A.stage);
    A.hla = cl(A.hla + (hardLine ? 2.5 + (F.repeal307 ? 3 : 0) : active(G) ? -1.5 : -0.5) + (G.m.him - 60) * 0.04 - (G.mil?.dep?.him ? 1 : 0), 5, 95);
    if (hardLine && A.hla > 60) E.applyFx(G, 'stab-0.5 cc-0.5');
    if (A.after > G.turn) E.applyFx(G, 'him+1.5');
    pickEvent(G);
    A.hist.push({ t: G.turn, trust: Math.round(A.trust), hard: Math.round(A.hard), cf: cf?.on ? Math.round(cf.str) : null, st: A.stage });
    if (A.hist.length > 40) A.hist.shift();
    sync(G);
  },
  endingEdit(G, res, e) {
    const A = G.accord; if (!A) return;
    const i = e.lines.findIndex(l => /^(The Himavat Autonomy Accord|Article 307 is gone|Himavat burned|Himavat remained uneasy)/.test(l));
    const line = endingLine(G);
    if (!line) return;
    if (i >= 0) e.lines[i] = line; else e.lines.push(line);
  }
};
export const endingLine = G => {
  const A = G.accord, where = { open: 'a secret back channel', cease: 'a ceasefire', talks: 'the Sangdo talks', frame: 'a framework waiting for signatures', ratify: 'an amendment waiting for ratification', impl: 'an accord half carried out' }[A.stage];
  if (A.stage === 'done') return `The Himavat Accord held. ${G.flags.acc_council ? 'Dawa Lhamo\u2019s council governs the valley, ' : 'The valley governs itself, '}the army watches the border instead of the villages, and Kherpa had its first winter without a curfew in a generation.${A.issues.art307?.sev ? ' The Supreme Court cut one clause from it, and the rest outlived you.' : ''}`;
  if (where) return `The Himavat peace process was ${where} when your time ran out. ${A.trust >= 50 ? 'Dawa Lhamo still believed you meant it.' : 'Dawa Lhamo had stopped saying whether she believed you.'}`;
  if (A.stage === 'closed') return null;
  if (G.flags.acc_betrayed) return 'You signed a peace with Himavat and then broke it. In Kherpa they say Indrapur\u2019s word lasts one winter. They say it about you.';
  if (A.stage === 'collapsed') return 'The Himavat talks collapsed under your government. The fighters went back into the hills, and the valley went back under curfew.';
  if (A.stage === 'walked') return 'You walked away from the Himavat talks. The valley stayed quiet for a while, the way valleys do before a storm.';
  if (G.flags.him_hard && A.hla > 60) return 'You chose the hard line in Himavat. The army held the valley; the Liberation Army held the hills, and neither side won.';
  return null;
};
