// The Republic of Avanti: an invented country. Any likeness to real people is coincidental.
export const COUNTRY = 'Avanti';
export const MAJ = 272, LS_TOTAL = 543, RS_TOTAL = 245;

export const PARTIES = {
  jpp: { name: 'Jan Pragati Party', short: 'JPP', col: '#4f8f8a', ideo: [0.2, 0.0, 0.2], leader: 'you', desc: 'Your party. A big tent of the centre, held together by power and by Bhagwati Prasad Dubey.' },
  rdp: { name: 'Rashtra Dharma Party', short: 'RDP', col: '#c98a4b', ideo: [0.4, 0.9, 0.8], leader: 'shekhawat', desc: 'The main opposition. Nationalist, devout, disciplined, and hungry.' },
  lm: { name: 'Lok Morcha', short: 'LM', col: '#b05a50', ideo: [-0.9, -0.6, -0.2], leader: 'ghosh', desc: 'The left front. Strong in Gaudadesh and Samudratir, unions and campuses.' },
  dsk: { name: 'Dakshin Swabhiman Kazhagam', short: 'DSK', col: '#8a6aa8', ideo: [-0.2, -0.5, -0.9], leader: 'elango', desc: 'Southern pride party ruling Dakshina. Your coalition partner, for a price.' },
  ksd: { name: 'Kisan Shakti Dal', short: 'KSD', col: '#6f9a5a', ideo: [-0.5, 0.3, -0.4], leader: 'mahender', desc: 'The farmers\u2019 party of Panchnad. Your coalition partner.' },
  bnp: { name: 'Bahujan Nyaya Party', short: 'BNP', col: '#5f73b5', ideo: [-0.5, -0.4, -0.1], leader: 'savitri', desc: 'Party of the oppressed castes, ruling Purvanchal. Courted by everyone, owned by no one.' },
  hpf: { name: 'Himavat People\u2019s Front', short: 'HPF', col: '#a39566', ideo: [-0.2, -0.3, -1.0], leader: 'dawa', desc: 'Mountain autonomists. Four seats and a long memory.' },
  oth: { name: 'Independents and others', short: 'IND', col: '#7a7a7a', ideo: [0, 0, 0], desc: 'Small parties and independents. Their votes can be found, and bought.' },
  nom: { name: 'Nominated members', short: 'NOM', col: '#555', ideo: [0.2, 0, 0.2], desc: 'Twelve Rajya Sabha members nominated by the government.' }
};
export const PORDER = ['jpp', 'dsk', 'ksd', 'bnp', 'lm', 'hpf', 'oth', 'rdp', 'nom'];

// ls seats, rs seats (elected share), ruling party in the state assembly, vote shares (%), elasticity
export const STATES = {
  mad: { name: 'Madhyadesh', ls: 104, gov: 'rdp', sh: { jpp: 37, rdp: 41, bnp: 16, oth: 10 }, note: 'The vast Hindavi-speaking heartland. Whoever holds it holds Avanti.' },
  pur: { name: 'Purvanchal', ls: 66, gov: 'bnp', sh: { jpp: 33, rdp: 28, bnp: 36, oth: 8 }, note: 'Poor, crowded, restless. It exports workers to every city.' },
  dak: { name: 'Dakshina', ls: 68, gov: 'dsk', sh: { jpp: 35, dsk: 33, rdp: 14, lm: 8, oth: 10 }, note: 'Industrial south, proud of its language and its rivers.' },
  kon: { name: 'Konkan', ls: 56, gov: 'jpp', sh: { jpp: 44, rdp: 34, lm: 6, oth: 20 }, note: 'Home of Saagarpur, the financial capital, and of you.' },
  gau: { name: 'Gaudadesh', ls: 48, gov: 'lm', sh: { jpp: 30, lm: 40, rdp: 24, oth: 10 }, note: 'Eastern delta of poets, jute mills and street politics.' },
  dan: { name: 'Dandakaranya', ls: 48, gov: 'jpp', sh: { jpp: 43, rdp: 33, lm: 10, oth: 18 }, note: 'Forest, coal and iron. Tribal land, and a long insurgency.' },
  sau: { name: 'Saurashtra', ls: 30, gov: 'rdp', sh: { jpp: 37, rdp: 52, oth: 15 }, note: 'Trading coast, temples and capital. An RDP fortress.' },
  mar: { name: 'Marudesh', ls: 32, gov: 'rdp', sh: { jpp: 42, rdp: 46, oth: 16 }, note: 'Desert state. Water is politics here.' },
  pan: { name: 'Panchnad', ls: 26, gov: 'ksd', sh: { jpp: 30, ksd: 42, rdp: 18, oth: 14 }, note: 'Breadbasket of five rivers. Farmers and soldiers.' },
  sam: { name: 'Samudratir', ls: 24, gov: 'lm', sh: { jpp: 42, lm: 42, rdp: 8, oth: 12 }, note: 'Literate, coastal, remittance-rich. Votes left.' },
  him: { name: 'Himavat', ls: 14, gov: 'hpf', sh: { jpp: 34, hpf: 40, rdp: 20, oth: 10 }, note: 'Mountain region with special status under Article 307.' },
  sap: { name: 'Saptagiri', ls: 20, gov: 'jpp', sh: { jpp: 46, rdp: 26, oth: 32 }, note: 'Seven hill peoples of the north-east, far from the capital.' },
  ind: { name: 'Indrapur', ls: 7, gov: 'jpp', sh: { jpp: 48, rdp: 40, oth: 16 }, note: 'The capital territory. Power lives here.' }
};
export const SORDER = ['mad', 'pur', 'dak', 'kon', 'gau', 'dan', 'mar', 'sau', 'pan', 'sam', 'sap', 'him', 'ind'];

export const BLOCS = { farm: ['Farmers', .25], work: ['Workers', .2], mid: ['Middle class', .2], biz: ['Business', .1], min: ['Minorities', .12], youth: ['Youth', .13] };
export const FACTIONS = { old: ['Old Guard', 'Dubey\u2019s patronage machine'], ref: ['Reformists', 'Technocrats and young MPs'], pop: ['Populists', 'Welfare and mass politics'] };

// portrait: g skin hair hairCol beard glasses attire col acc age
export const CHARS = {
  neha: { n: 'Neha Saxena', r: 'Principal Secretary', p: 'f 2 bun k 0 rect blazer #2f3a46 0 m', bio: 'Your chief of staff. Unflappable, precise, and the only person who tells you the truth before breakfast.' },
  nandini: { n: 'Nandini Kashyap', r: 'Your wife', p: 'f 2 wave k 0 0 sari #7b3b4a bindi m', bio: 'Classical vocalist and former journalist. She married a lawyer, not a Prime Minister.' },
  kabir: { n: 'Kabir Kashyap', r: 'Your son', p: 'm 2 side k stub 0 tee #3a4a5a 0 y', bio: 'Twenty-eight, startup founder, certain the world owes him a meeting.' },
  dubey: { n: 'Bhagwati Prasad Dubey', r: 'JPP President', p: 'm 3 bald w mou 0 kurta #e8e2d4 cap o', bio: 'Kingmaker of the Old Guard. He chose you. He can unchoose you.' },
  leela: { n: 'Dr. Leela Rao', r: 'Economist, Reformist', p: 'f 3 bob s 0 rd sari #3c5a6e 0 m', bio: 'Former development-bank economist from Samudratir. Brilliant, impatient.' },
  goenka: { n: 'Harish Goenka', r: 'JPP Treasurer, Old Guard', p: 'm 2 recede g 0 half jacket #4a4038 0 o', bio: 'Raises the party\u2019s money and remembers who gave it.' },
  pal: { n: 'Sudhir Pal', r: 'MP, Populist', p: 'm 4 curly k mou 0 kurta #c9b48a 0 m', bio: 'Firebrand of welfare from Purvanchal. Loved in the slums, feared by bankers.' },
  thakur: { n: 'Ajay Thakur', r: 'Former police chief, Old Guard', p: 'm 3 short g trim 0 jacket #2b2b2b 0 o', bio: 'Believes order comes first and explanations later.' },
  fatima: { n: 'Fatima Qureshi', r: 'Civil-rights lawyer, Reformist', p: 'f 3 long k 0 0 blazer #1f2d3d scarf m', bio: 'Argued and won the privacy case of 2026. Does not do small talk.' },
  yadav: { n: 'Raghunath Yadav', r: 'Heartland leader, Populist', p: 'm 4 short s mou 0 kurta #f0ece2 0 o', bio: 'Commands a million votes in Madhyadesh and a hundred favours in Indrapur.' },
  menon: { n: 'Kiran Menon', r: 'Career diplomat', p: 'f 2 bob g 0 rect blazer #3b3b4a 0 o', bio: 'Thirty years in embassies. Speaks six languages and means half of what she says.' },
  bajaj: { n: 'Rohit Bajaj', r: 'MP, Old Guard hawk', p: 'm 2 side k 0 0 suit #26303b pin m', bio: 'Dubey\u2019s protege. Wants Avanti feared abroad.' },
  sandhu: { n: 'Gen. (retd) Baldev Sandhu', r: 'Former Army Chief', p: 'm 3 short w full 0 suit #34392f 0 o', bio: 'Commanded the northern front. Plain-spoken, and proud of it.' },
  nair: { n: 'Priya Nair', r: 'MP, Reformist', p: 'f 3 braid k 0 0 blazer #2e4a3e 0 y', bio: 'Chairs the defence committee at thirty-four. Reads every contract.' },
  mahender: { n: 'Ch. Mahender Singh', r: 'KSD leader', p: 'm 3 short w full 0 kurta #e9e4d6 0 o', bio: 'Farmer, wrestler, coalition partner. His fifteen seats keep you in office.' },
  patil: { n: 'Anita Patil', r: 'MP, Reformist', p: 'f 3 bun s 0 half sari #4d6b3c bindi m', bio: 'Agronomist from Konkan who built the state\u2019s irrigation co-ops.' },
  elango: { n: 'T. R. Elango', r: 'DSK chief, CM of Dakshina', p: 'm 4 side k mou 0 shirt #f2f2f2 shawl o', bio: 'Rules Dakshina and twenty-four of your seats. Speaks for the south, loudly.' },
  shekhawat: { n: 'Rudra Pratap Shekhawat', r: 'RDP leader, Opposition', p: 'm 2 short k trim 0 kurta #c98a4b 0 m', bio: 'Ex-army officer and the best orator in Parliament. He wants your chair.' },
  ghosh: { n: 'Anirban Ghosh', r: 'Lok Morcha leader', p: 'm 2 recede s 0 rd kurta #9a9488 0 o', bio: 'Old communist, sharp tongue, soft spot for poetry.' },
  savitri: { n: 'Savitri Bharti', r: 'BNP leader, CM of Purvanchal', p: 'f 4 bun k 0 0 sari #5f73b5 0 m', bio: 'Rose from a sweeper\u2019s family to rule sixty million people.' },
  dawa: { n: 'Dawa Lhamo', r: 'HPF leader, Himavat', p: 'f 2 braid k 0 0 shawl #7a3a2e earrings m', bio: 'Leads the mountain autonomists. Patient as the glaciers.' },
  cj: { n: 'Justice R. Venkatachalam', r: 'Chief Justice of Avanti', p: 'm 4 recede w 0 rect robe #111 bands o', bio: 'Guardian of the basic structure. Courteous, unbending.' },
  bose: { n: 'President Gyanendra Bose', r: 'President of the Republic', p: 'm 2 bald w 0 rd jacket #d8d0c0 0 o', bio: 'Ceremonial head of state. Ceremonial, mostly.' },
  mehra: { n: 'Siddharth Mehra', r: 'Chairman, Mehra Group', p: 'm 2 side s 0 0 suit #1d1d22 0 m', bio: 'Ports, power plants and television. Avanti\u2019s richest man.' },
  zoya: { n: 'Zoya Mirza', r: 'Editor, The Avanti Herald', p: 'f 2 long b 0 rd shirt #e9e9e9 0 m', bio: 'Runs the last newspaper nobody owns.' },
  iyer: { n: 'Dr. Meenakshi Iyer', r: 'Governor, Reserve Bank', p: 'f 3 bun g 0 rect sari #2c3e50 bindi o', bio: 'Guards the rupee and her independence, in that order.' },
  grewal: { n: 'Gen. Harpreet Grewal', r: 'Chief of Army Staff', p: 'm 3 short k full 0 uniform #4a5238 peak m', bio: 'The serving Army Chief. Loyal to the Constitution, he says.' },
  wei: { n: 'Ambassador Wei Lun', r: 'Envoy of Hanlong', p: 'm 1 side k 0 rect suit #222 0 m', bio: 'Hanlong\u2019s man in Indrapur. Smiles while he measures.' },
  oberoi: { n: 'Vikrant Oberoi', r: 'Anchor, Nation First TV', p: 'm 2 wave k stub 0 suit #3a1f1f 0 m', bio: 'Prime-time shouter. Owned by Mehra, loyal to ratings.' },
  // story agent additions
  amma: { n: 'Sharada Deshpande', r: 'Nandini\u2019s mother', p: 'f 2 bun w 0 rd sari #6b4e3d 0 o', bio: 'Retired schoolteacher in Saagarpur. Asks whether you are eating before she asks anything else.' },
  tara: { n: 'Tara Joseph', r: 'Correspondent, The Avanti Herald', p: 'f 2 long k 0 0 shirt #b8a27a earrings y', bio: 'Covers the Home Ministry for Zoya Mirza. Kabir\u2019s choice, and nobody else\u2019s.' },
  desai: { n: 'Vikram Desai', r: 'Principal Secretary', p: 'm 2 short s 0 rect suit #2a3340 0 m', bio: 'Neha\u2019s successor. Correct, careful, and not yet sure what you are.' },
  kalai: { n: 'Kalaivani Selvam', r: 'DSK, Finance Minister of Dakshina', p: 'f 3 braid k 0 0 sari #8a6aa8 bindi m', bio: 'Elango\u2019s chosen heir. Forty-one, clean, and better at Hindavi than most northerners.' },
  // world agent additions: the neighbours' leaders
  lu: { n: 'Chairman Lu Zhenhai', r: 'Leader of Hanlong', p: 'm 1 short g 0 0 suit #26282c 0 o', bio: 'Rules a billion and a half people from a room nobody outside has seen. Patient, precise, and never in a hurry.' },
  qasimi: { n: 'Field Marshal Daud Qasimi', r: 'Chief Executive of Mehran', p: 'm 3 short w trim 0 uniform #3e4a36 peak o', bio: 'Fought Avanti twice as a young officer. Now he runs Mehran, and says he wants to be remembered for peace.' },
  jamyang: { n: 'King Jamyang Tsering', r: 'King of Tsenkar', p: 'm 2 short k 0 0 shawl #7a3a2e 0 y', bio: 'Thirty-four, educated in Saagarpur, crowned at twenty-six. Rules a kingdom of mountains between two giants.' },
  talukdar: { n: 'Roksana Talukdar', r: 'Prime Minister of Nadira', p: 'f 3 bun k 0 rect sari #2f5a4a 0 m', bio: 'Daughter of Nadira\u2019s founder, survivor of two coups. Needs Avanti, and cannot be seen to.' },
  sarwar: { n: 'Gen. Iqbal Sarwar', r: 'Army Chief of Nadira', p: 'm 3 short k mou 0 uniform #4a5238 peak m', bio: 'A soldier who says he dislikes politics, and has spent his career in it.' },
  dewapura: { n: 'Ishan Dewapura', r: 'President of Velantra', p: 'm 3 side s 0 rd shirt #f2f2f2 0 m', bio: 'A tea planter turned president, juggling Avanti\u2019s goodwill and Hanlong\u2019s money.' },
  halpe: { n: 'Varuni Halpe', r: 'Opposition leader, Velantra', p: 'f 3 long k 0 0 blazer #5a2f3a earrings m', bio: 'Velantra\u2019s most gifted speaker. Says Avanti treats her island as a district.' },
  marsh: { n: 'Ambassador Helena Marsh', r: 'Envoy of the Concord', p: 'f 1 bob w 0 0 suit #2a3340 0 o', bio: 'The Concord\u2019s woman in Indrapur. Charming at dinner, relentless in the morning.' }
};

// Ministries and candidates: faction, competence (1-10), loyalty (1-10)
export const MINISTRIES = {
  fin: { name: 'Finance', cands: [['leela', 'ref', 9, 6], ['goenka', 'old', 6, 8], ['pal', 'pop', 5, 7]] },
  home: { name: 'Home Affairs', cands: [['thakur', 'old', 7, 5], ['fatima', 'ref', 7, 8], ['yadav', 'pop', 5, 6]] },
  ext: { name: 'External Affairs', cands: [['menon', 'ref', 9, 7], ['bajaj', 'old', 6, 8]] },
  def: { name: 'Defence', cands: [['sandhu', 'old', 8, 6], ['nair', 'ref', 6, 9]] },
  agri: { name: 'Agriculture', cands: [['mahender', 'ksd', 6, 5], ['patil', 'ref', 8, 8]] }
};

export const FOREIGN = { hl: ['Hanlong', 'The northern giant. Disputed border in the high passes.'], mh: ['Mehran', 'Western neighbour. Three wars, no peace.'], cc: ['The Concord', 'Western trading bloc. Wants a partner against Hanlong.'], ts: ['Tsenkar', 'Himalayan kingdom between Avanti and Hanlong.'], nd: ['Nadira', 'Eastern river-delta republic.'], vl: ['Velantra', 'Island republic across the Pavalam Strait.'] };

// 15 parliamentary sessions, June 2030 to May 2035
const SES = ['Monsoon', 'Winter', 'Budget'];
export const turnInfo = t => {
  const i = t - 1, s = SES[i % 3], y = 2030 + Math.floor((i + 1) / 3);
  return { start: (s === 'Monsoon' ? 'June ' : s === 'Winter' ? 'October ' : 'February ') + y, session: s, label: `${s} Session ${y}`, year: Math.floor(i / 3) + 1, months: s === 'Monsoon' ? `Jun\u2013Sep ${y}` : s === 'Winter' ? `Oct ${y}\u2013Jan ${y + 1}` : `Feb\u2013May ${y}`, budget: s === 'Budget' };
};
export const CHAPTERS = ['The Compromise', 'Bread and Salt', 'Fault Lines', 'The Long Night', 'The Mandate'];
export const STATE_POLLS = { 2: ['kon'], 5: ['mad'], 8: ['gau', 'dak'], 11: ['pan', 'sau'] };
export const LAST_TURN = 15;
export const TERM_LIMIT = 5; // the Constitution of Avanti allows a Prime Minister five terms
export const MAX_TURN = LAST_TURN * TERM_LIMIT;
export const termEnd = G => LAST_TURN * ((G && G.term) || 1);
export const termStart = G => LAST_TURN * (((G && G.term) || 1) - 1) + 1;
export const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

export const CODEX = {
  'Lok Sabha': 'The House of the People. 543 elected members. A government needs 272 to survive.',
  'Rajya Sabha': 'The Council of States, elected by state assemblies. 245 members. The opposition controls it.',
  'Article 307': 'The constitutional article that gives Himavat its own flag, land laws and limits on central power.',
  'joint sitting': 'If the Rajya Sabha blocks an ordinary bill, the President can summon both Houses to vote together. Money bills cannot be blocked at all.',
  'money bill': 'A bill on taxes or spending. The Rajya Sabha can delay it but cannot reject it.',
  'basic structure': 'The Supreme Court\u2019s doctrine that some parts of the Constitution cannot be amended away: democracy, federalism, judicial review.',
  'mandi': 'State-regulated wholesale markets where farmers sell crops at guaranteed procedures and prices.',
  'MSP': 'Minimum Support Price. The price at which the state promises to buy key crops.',
  "President's Rule": 'Central rule over a state, imposed on the Governor\u2019s report when its government \u201ccannot function\u201d. A blunt weapon.',
  'whip': 'A party order on how to vote. Defy a three-line whip and you can lose your seat.',
  'Hindavi': 'The most widely spoken language of Avanti, and the most resented in the south.',
  'Tungara': 'The great river rising in Madhyadesh and reaching the sea through Dakshina. Shared, and fought over.',
  'Hanlong': 'The northern superpower. Avanti\u2019s largest trade partner and its most dangerous neighbour.',
  'Mehran': 'The western neighbour. Hostile since partition.',
  'Concord': 'A bloc of Western democracies. Offers jets and trade in exchange for alignment.',
  'no-confidence': 'If a majority of the Lok Sabha votes no confidence, the government falls and Avanti goes to the polls.',
  'Emergency': 'Article 352. In war or \u201cinternal disturbance\u201d the government may suspend rights and postpone elections. It has happened once before.',
  'Saagarpur': 'Avanti\u2019s financial capital on the Konkan coast.',
  'Indrapur': 'The capital.',
  'Old Guard': 'Dubey\u2019s faction of the JPP: patronage, seniority and money.',
  'Reformists': 'The JPP\u2019s technocratic wing: markets, rights and clean government.',
  'Populists': 'The JPP\u2019s mass wing: welfare, subsidies and rallies.'
};
