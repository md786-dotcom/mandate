// State profiles and live issues for the thirteen states of Avanti. Invented places, people and communities.
// Profiles are flavour plus a few numbers the UI shows; issues are the live politics (see states.js for the dynamics).

const L = (G, id) => G.laws.includes(id) || G.amends.includes(id);
const F = (G, f) => !!G.flags[f];
const B = (G, k) => G.budget?.[k] || 0;
const MIL = G => G.mil || {};
// the Himavat peace process (accord.js), if loaded: stage is a string ('open' .. 'impl', 'done', 'collapsed', 'walked', 'closed')
const ACC = G => G.accord && typeof G.accord === 'object' ? G.accord : null;
const ACC_N = { open: 1, cease: 2, talks: 3, frame: 4, ratify: 5, impl: 6, done: 7 };
const accN = G => ACC_N[ACC(G)?.stage] || 0; // how far the process has come, 0 when none or ended
const accCf = G => ACC(G)?.cfs || 'none'; // 'none' | 'holding' | 'strained' | 'broken'
const accTr = G => { const t = +ACC(G)?.trust; return Number.isFinite(t) ? t : 0; };
const unemp = G => G.m.unemp - 7.8, infl = G => G.m.inf - 5.4, slow = G => 6 - G.m.gdp, unrest = G => 60 - G.m.stab;
const session = G => ['Monsoon', 'Winter', 'Budget'][(G.turn - 1) % 3];
// a reason line: [value, text] kept only when the condition holds
const R = (on, v, t) => (on ? [[v, t]] : []);

/* ---------- profiles ---------- */
// cm: party -> [name or character id, one line]; the incumbent's entry is the sitting Chief Minister.
// comm: [community, share %, leaning party or 'split', what they want]. figs: [name or character id, role].
// econ: sectors, income band, income per head (lakh rupees a year), unemployment at the start (%).
export const PROFILES = {
  mad: {
    cap: 'Tungaraghat', pop: 118, lang: 'Hindavi; Bundeli on the plateau',
    econ: { sec: 'Wheat, sugarcane and pulses; brick kilns; small-town trade', inc: 'Low', pc: 0.9, un: 9.2 },
    cm: { rdp: ['Devendra Nath Shastri', 'Former temple-trust lawyer. Built the Tungara dams and dares Indrapur to touch them.'], jpp: ['yadav', 'The heartland\u2019s great vote-gatherer, finally in the chair.'], bnp: ['Ramkali Devi', 'BNP state chief, a former panchayat head from the Bundel Plateau.'] },
    comm: [['Old landholding families', 17, 'rdp', 'Order on the streets, the dams kept full, respect for the temples'], ['Backward farming communities', 34, 'jpp', 'Fair crop prices and a real share of government jobs'], ['Oppressed communities', 20, 'bnp', 'Quotas filled in full and protection from village violence'], ['Religious minorities', 14, 'jpp', 'Safety in the market towns'], ['Unemployed graduates', 15, 'split', 'Recruitment exams that do not leak']],
    figs: [['yadav', 'Commands a million votes here'], ['Devendra Nath Shastri', 'Chief Minister, RDP'], ['Mahant Ugranath', 'Temple preacher with a television channel']],
    hist: 'The old kingdoms of the Doab became one state in 1956; it has sent more Prime Ministers to Indrapur than any other.',
    centre: 'Ruled by the opposition. Every central scheme is a JPP poster to Shastri, and every water order is theft.',
    pitch: { rdp: 'Shastri runs on the dams, the temples and a strong police: "Indrapur wants our river for the south."', bnp: 'The BNP runs on dignity: "They count our votes, never our children."' }
  },
  pur: {
    cap: 'Pataliganj', pop: 64, lang: 'Hindavi and Purbi',
    econ: { sec: 'Rice and maize, money sent home by migrant workers, sand and stone quarries', inc: 'Lowest in Avanti', pc: 0.6, un: 11.5 },
    cm: { bnp: ['savitri', 'Rose from a sweeper\u2019s family to rule the state.'], jpp: ['pal', 'The JPP\u2019s firebrand of welfare.'], rdp: ['Kameshwar Rai', 'RDP leader of the opposition, a quarry owner.'] },
    comm: [['Oppressed communities', 24, 'bnp', 'Land titles, quotas filled, and an end to bonded labour'], ['Backward farming communities', 30, 'jpp', 'Work at home so their sons need not leave'], ['Old landholding families', 12, 'rdp', 'Order, and their old standing back'], ['Religious minorities', 16, 'bnp', 'Safety and full ration cards'], ['Migrant households', 18, 'split', 'Train seats, wages paid on time, respect in the cities']],
    figs: [['savitri', 'Chief Minister, BNP leader'], ['pal', 'JPP MP, champion of the slums'], ['Kameshwar Rai', 'RDP leader in the assembly']],
    hist: 'Once the seat of ancient empires, now the poorest state in Avanti. Its workers built every city but their own.',
    centre: 'Savitri Bharti takes the Centre\u2019s money and keeps her own counsel. Courted by everyone, owned by no one.',
    pitch: { bnp: 'Savitri runs on dignity: "For fifty years they ruled us. For five years we ruled ourselves."', rdp: 'The RDP promises order and blames BNP misrule for the trains full of migrants.' }
  },
  dak: {
    cap: 'Tungaikottai', pop: 58, lang: 'Dravani; Hindavi is resented',
    econ: { sec: 'Car plants, textiles, software parks, and the Kaveri Delta rice bowl', inc: 'Upper middle', pc: 2.3, un: 6.1 },
    cm: { dsk: ['elango', 'Rules Dakshina and twenty-four of your seats.'], jpp: ['R. Thirumalai', 'JPP state chief, a factory-town mayor.'], rdp: ['S. Venugopal', 'RDP\u2019s lone southern face, from the Western Hills.'] },
    comm: [['Delta farming communities', 22, 'dsk', 'Their share of the Tungara, every season, in writing'], ['Factory and mill workers', 26, 'jpp', 'Wages, safety, and the plants kept open'], ['Urban professionals', 22, 'jpp', 'Metro lines, good schools, and no Hindavi in the exams'], ['Hill traditionalists', 10, 'rdp', 'Their festivals and temples left alone'], ['Religious minorities', 10, 'dsk', 'Equal citizenship']],
    figs: [['elango', 'Chief Minister, DSK chief'], ['kalai', 'State Finance Minister, Elango\u2019s heir'], ['R. Thirumalai', 'JPP state chief']],
    hist: 'The language marches of 1968 made the DSK, and it has ruled Dakshina for most years since.',
    centre: 'Your coalition partner. Elango backs you in Indrapur and fights you over water, money and language.',
    pitch: { dsk: 'Elango runs on pride: "Our water, our language, our taxes."', rdp: 'The RDP promises temples in the hills and calls the DSK a family firm.' }
  },
  kon: {
    cap: 'Saagarpur', pop: 52, lang: 'Konkavi and Hindavi; English on the exchange floor',
    econ: { sec: 'Finance, film, ports and shipping; sugar co-operatives and orchards inland', inc: 'Highest of the large states', pc: 3.1, un: 6.8 },
    cm: { jpp: ['Vasant Deshmane', 'Your friend from the Saagarpur bar. Steady, and slightly too fond of builders.'], rdp: ['Madhukar Ratnaparkhi', 'RDP leader from the Ghats, sugar baron.'] },
    comm: [['Salaried middle class', 26, 'jpp', 'Homes they can afford and trains that run in the rain'], ['Mill and dock workers', 22, 'split', 'Jobs on the waterfront, homes that are not bulldozed'], ['Traders and financiers', 16, 'jpp', 'Stable markets, low taxes, no raids'], ['Ghats farming communities', 14, 'rdp', 'Co-op water and fair sugar prices'], ['Fishing villages and minorities', 12, 'jpp', 'Their coast back from the port companies']],
    figs: [['Vasant Deshmane', 'Chief Minister, JPP'], ['patil', 'Built the irrigation co-ops'], ['mehra', 'Owns the ports and half the skyline']],
    hist: 'Seven fishing islands joined by landfill became Saagarpur. The Varsoli evictions made your name there.',
    centre: 'Your home state and your party\u2019s showcase. A defeat here would be read as personal.',
    pitch: { rdp: 'The RDP runs on the floods: "The JPP builds for Mehra, not for you."', lm: 'The left runs on the Varsoli slums and the dock jobs.' }
  },
  gau: {
    cap: 'Kolighat', pop: 49, lang: 'Gaudi',
    econ: { sec: 'Jute and engineering mills, rice, tea gardens in the north', inc: 'Lower middle', pc: 1.2, un: 9.8 },
    cm: { lm: ['Swapna Haldar', 'A union organiser who never lost her accent or her temper.'], jpp: ['Debashis Raha', 'JPP state chief, a surgeon.'], rdp: ['Tapan Ghatak', 'RDP leader from the tea hills.'] },
    comm: [['Mill workers', 24, 'lm', 'The mills reopened, or pensions that arrive'], ['Delta farmers', 26, 'lm', 'Fair rice prices and seed on time'], ['Religious minorities', 17, 'lm', 'Safety, and no citizenship register'], ['Educated middle class', 16, 'jpp', 'Jobs at home for their children, less street violence'], ['Tea garden labour', 7, 'rdp', 'Wages above the old plantation rates']],
    figs: [['ghosh', 'Lok Morcha leader'], ['Swapna Haldar', 'Chief Minister, LM'], ['Tapan Ghatak', 'RDP leader in the tea hills']],
    hist: 'The delta\u2019s poets led the freedom movement; its students have led every protest since.',
    centre: 'Ruled by the left, which opposes you on the floor and bargains with you in the lobbies.',
    pitch: { lm: 'Haldar runs on the mills: "The Centre sold our factories to its friends."', rdp: 'The RDP runs on the border and the register.' }
  },
  dan: {
    cap: 'Sargunagar', pop: 34, lang: 'Hindavi, Dandavi and a dozen forest tongues',
    econ: { sec: 'Coal, iron ore and steel towns; forest produce', inc: 'Low, with rich mining towns', pc: 0.9, un: 8.9 },
    cm: { jpp: ['Ramdayal Netam', 'A forest-village schoolteacher caught between the mines and his voters.'], rdp: ['Prakash Sood', 'RDP leader, a mining contractor from the steel towns.'], lm: ['Phulmani Kujur', 'Lok Morcha, organiser of the pit workers.'] },
    comm: [['Forest peoples', 32, 'jpp', 'Land titles, their forests, their own village councils'], ['Mine and steel workers', 26, 'lm', 'Safe pits and steady wages'], ['Settler traders', 14, 'rdp', 'Roads, police, and the rebels gone'], ['Religious minorities', 14, 'jpp', 'Peace, and no pressure to convert or reconvert'], ['Young men without work', 12, 'split', 'A job that is not a gun']],
    figs: [['Ramdayal Netam', 'Chief Minister, JPP'], ['Prakash Sood', 'RDP leader'], ['Comrade Bhima', 'Rebel commander, never photographed']],
    hist: 'Carved from three older states in 2000 for its forest peoples. Its mines have made others rich.',
    centre: 'Your party governs, and depends on central forces in the forest districts.',
    pitch: { rdp: 'The RDP promises to crush the rebels and open the forests to mining.', lm: 'The left runs on land titles and the pits.' }
  },
  mar: {
    cap: 'Marugarh', pop: 30, lang: 'Marwani and Hindavi',
    econ: { sec: 'Livestock, mustard and millet, marble, tourism, solar parks', inc: 'Lower middle', pc: 1.3, un: 8.4 },
    cm: { rdp: ['Raghuvir Singh Chandawat', 'A former cavalry officer who calls the Tungara "Avanti\u2019s river, not Dakshina\u2019s".'], jpp: ['Kamala Sethi', 'JPP state chief, ran the women\u2019s water committees.'] },
    comm: [['Desert farming communities', 34, 'rdp', 'Canal water, tankers in summer, fodder in drought'], ['Old princely families', 8, 'rdp', 'Respect and their forts'], ['Town traders', 16, 'jpp', 'Roads and tourists'], ['Border villages', 10, 'rdp', 'Bunkers, compensation and the army nearby'], ['Religious minorities', 10, 'jpp', 'Calm in the old cities'], ['Herders', 8, 'split', 'Grazing land the solar parks have not taken']],
    figs: [['Raghuvir Singh Chandawat', 'Chief Minister, RDP'], ['Kamala Sethi', 'JPP state chief']],
    hist: 'Twenty-two desert kingdoms joined Avanti in 1949; the canal from the north turned a quarter of it green.',
    centre: 'RDP-ruled and close: the JPP polls within a few points. Water decides it.',
    pitch: { rdp: 'Chandawat runs on the border and the canal: "Indrapur gives our water to the south."' }
  },
  sau: {
    cap: 'Bhadrapattan', pop: 26, lang: 'Saurashtri',
    econ: { sec: 'Ports, diamond cutting, chemicals, cotton', inc: 'Upper middle', pc: 2.6, un: 5.6 },
    cm: { rdp: ['Navinchandra Joshipura', 'Merchant manners, temple-trust friends, twenty years in power.'], jpp: ['Hetal Mankad', 'JPP state chief, a diamond exporter\u2019s daughter.'] },
    comm: [['Trading communities', 18, 'rdp', 'Low taxes, smooth ports, a strong rupee'], ['Temple-going middle class', 24, 'rdp', 'The temple corridor finished, and pride in their faith'], ['Diamond and port workers', 18, 'jpp', 'Wages after the slump'], ['Cotton farmers', 20, 'split', 'Prices, and power for the pumps'], ['Religious minorities', 8, 'jpp', 'Not to be blamed for everything']],
    figs: [['Navinchandra Joshipura', 'Chief Minister, RDP'], ['mehra', 'His ports line the coast'], ['Hetal Mankad', 'JPP state chief']],
    hist: 'The temple on the coast was rebuilt five times, and the RDP was born in its shadow.',
    centre: 'An RDP fortress at every level. The ports make it rich whoever rules Indrapur.',
    pitch: { rdp: 'Joshipura runs on the temple corridor and the ports: "Faith and trade built this coast."' }
  },
  pan: {
    cap: 'Panchnagar', pop: 24, lang: 'Panchnadi',
    econ: { sec: 'Wheat and rice, dairies, small industry; one family in six has a soldier', inc: 'Upper middle, slipping', pc: 2.0, un: 8.8 },
    cm: { ksd: ['Harbans Kaur Sekhon', 'Mahender Singh\u2019s sister-in-law, and the better administrator, people say.'], jpp: ['Amarjit Singh Virk', 'JPP state chief, a retired colonel.'], rdp: ['Rakesh Anand', 'RDP leader from the Majha towns.'] },
    comm: [['Landowning farmers', 30, 'ksd', 'Guaranteed prices, and the mandis kept'], ['Landless farm labour', 12, 'jpp', 'Wages and a plot of their own'], ['Soldiers\u2019 families', 14, 'ksd', 'Pensions, honour, and long-service jobs'], ['Town traders', 14, 'rdp', 'Order and lower power bills'], ['Young people leaving abroad', 14, 'split', 'A reason to stay']],
    figs: [['mahender', 'KSD leader, your coalition partner'], ['Harbans Kaur Sekhon', 'Chief Minister, KSD'], ['sandhu', 'Former Army Chief, the state\u2019s favourite son']],
    hist: 'Five rivers, a dozen invasions and the Green Revolution. It fed Avanti through two famines.',
    centre: 'Your partner\u2019s home. Mahender\u2019s fifteen seats in Indrapur depend on how the mandis feel.',
    pitch: { ksd: 'Sekhon runs on the mandis: "Only the KSD stood between you and the farm law."', rdp: 'The RDP runs on soldiers\u2019 pensions and the border.' }
  },
  sam: {
    cap: 'Kayalpuram', pop: 21, lang: 'Malyani',
    econ: { sec: 'Money from workers abroad, spices, tourism, fisheries', inc: 'High by spending, low by jobs', pc: 2.2, un: 10.4 },
    cm: { lm: ['E. P. Sasidharan', 'Seventy-four, a schoolmaster\u2019s patience, poetry at budget meetings.'], jpp: ['Mariamma Kurian', 'JPP state chief, ran the cyclone relief camps.'] },
    comm: [['Households with workers abroad', 20, 'jpp', 'Help when the jobs abroad dry up'], ['Fishing communities', 14, 'lm', 'Their beaches kept from the port companies'], ['Educated unemployed', 16, 'lm', 'Jobs that do not need a passport'], ['Religious minorities', 18, 'split', 'Their schools and hospitals left alone'], ['Plantation workers', 10, 'lm', 'Wages and housing on the estates']],
    figs: [['leela', 'Samudratir\u2019s most famous economist, now with you'], ['E. P. Sasidharan', 'Chief Minister, LM'], ['Mariamma Kurian', 'JPP state chief']],
    hist: 'Avanti\u2019s first elected left government took office here in 1957, and the state still reads more newspapers than any other.',
    centre: 'Swings between you and the left every five years. This time it is a dead heat.',
    pitch: { lm: 'Sasidharan runs on the fishermen and the hospitals: "We built this state; Indrapur sends bills."' }
  },
  sap: {
    cap: 'Tlangpui', pop: 14, lang: 'Seven hill languages; Brahmavi in the valley',
    econ: { sec: 'Tea, oil, bamboo, border trade', inc: 'Low', pc: 1.0, un: 9.6 },
    cm: { jpp: ['Zorin Kemlo', 'A former football captain who holds seven hill councils together with charm and road contracts.'], rdp: ['Hemanta Saikia', 'RDP leader from the Brahma Valley.'] },
    comm: [['Hill peoples', 30, 'jpp', 'Roads, and their own customs untouched'], ['Valley farmers', 25, 'rdp', 'Land, and limits on newcomers'], ['Settlers and minorities', 22, 'split', 'Not to be driven out'], ['Young people', 12, 'split', 'Jobs that do not need a train ticket out']],
    figs: [['Zorin Kemlo', 'Chief Minister, JPP'], ['Hemanta Saikia', 'RDP leader in the valley']],
    hist: 'Seven hill peoples signed seven accords with Avanti. None of them reads the others\u2019 the same way.',
    centre: 'JPP-ruled, far away, and loyal as long as the money and the roads keep coming.',
    pitch: { rdp: 'The RDP runs in the valley on land and on limits for newcomers.' }
  },
  him: {
    cap: 'Kherpa', pop: 9, lang: 'Himavati and Kherpali',
    econ: { sec: 'Apples, tourism, hydropower, and the army', inc: 'Lower middle', pc: 1.4, un: 12.2 },
    cm: { hpf: ['Pema Ongdi', 'A cautious lawyer who governs while Dawa Lhamo leads.'], jpp: ['Tashi Rana', 'JPP state chief from the Southern Foothills.'], rdp: ['Ashok Raina', 'RDP leader, wants Article 307 gone.'] },
    comm: [['Valley majority', 48, 'hpf', 'Article 307 kept and the army back in its barracks'], ['Southern foothill communities', 25, 'rdp', 'Full integration and an end to special status'], ['Highland herders', 15, 'split', 'Grazing rights near the border'], ['Young people', 12, 'hpf', 'Jobs, and an end to curfews']],
    figs: [['dawa', 'Leads the HPF'], ['Pema Ongdi', 'Chief Minister, HPF'], ['Ashok Raina', 'RDP leader in the foothills']],
    hist: 'Joined Avanti in 1948 on the promise of Article 307. Every curfew since has been counted against that promise.',
    centre: 'Mistrustful. The HPF\u2019s four MPs remember every firing.',
    pitch: { hpf: 'The HPF runs on Article 307 and the names of the dead.', rdp: 'The RDP promises one flag, one law, and the army.' }
  },
  ind: {
    cap: 'Indrapur', pop: 13, lang: 'Hindavi, Panchnadi and every language of Avanti',
    econ: { sec: 'Government, services, construction, trade', inc: 'Highest', pc: 4.0, un: 7.0 },
    cm: { jpp: ['Ritu Malhotra', 'A former municipal commissioner who fights the smog with press conferences.'], rdp: ['Satish Khurana', 'RDP leader, Old City trader.'] },
    comm: [['Officials and professionals', 34, 'jpp', 'Clean air, safe streets, honest government'], ['Migrant workers', 24, 'jpp', 'Housing, water, and not being bulldozed'], ['Old City traders', 16, 'rdp', 'Parking, low taxes, the old markets left alone'], ['Religious minorities', 8, 'jpp', 'Safety after Chandni Market'], ['Students', 14, 'split', 'Jobs, and air they can breathe']],
    figs: [['Ritu Malhotra', 'Chief Minister, JPP'], ['Satish Khurana', 'RDP leader'], ['zoya', 'Her paper sets the capital\u2019s mood']],
    hist: 'Seven cities were built on the same ridge. The eighth is the one you govern from.',
    centre: 'The capital territory. The Centre controls its police and land, so every failure is yours.',
    pitch: { rdp: 'The RDP runs on the smog, crime and "a government that cannot clean its own front yard".' }
  }
};

/* ---------- live issues ---------- */
// base salience, drv(G) extra salience, pos(G) -> [[value, reason]] your record (-1 bad .. +1 good),
// th: campaign themes (elections.js ISSUES ids) that speak to it, want: what voters ask, news: headline when it boils over,
// ev: a campaign event for this issue (choices: [text, JPP points, effects, 'pc'|'f', cost])
export const ISSUES = [
  /* Madhyadesh */
  { id: 'mad_jobs', st: 'mad', t: 'Jobs and leaked exams', d: 'Two million graduates, a few thousand posts, and papers that leak.', base: 55, drv: G => unemp(G) * 6,
    pos: G => [...R(L(G, 'reg'), 0.25, 'Rural employment guarantee'), ...R(L(G, 'edu'), 0.1, 'Secondary schooling for all'), ...R(B(G, 'inf') > 0, 0.1 * B(G, 'inf'), 'Infrastructure budget'), ...R(G.m.unemp > 9, -0.3, `Unemployment at ${G.m.unemp}%`)],
    th: ['jobs'], want: 'Exams held on time, posts filled, factories in the Doab', news: ['Graduates block the rails in Madhyadesh', 'The constable exam leaked for the third time; forty thousand candidates sat on the tracks at Prayagpur.'],
    ev: { t: 'The paper leaked again', who: 'neha', l: S => `The ${S} constable exam has leaked for the third time. Forty thousand candidates are sitting on the rail tracks at Prayagpur, and they want to hear from you.`, ch: [['Promise a central recruitment board and fresh exams in sixty days', 1.0, 'youth+1 treas-0.05 isp.mad_jobs+0.2 iss.mad_jobs-8'], ['Demand that Shastri resign over the leak', 0.4, 'iss.mad_jobs+5 @shekhawat-4'], ['Say exams are a state matter', -0.8, 'youth-1 isp.mad_jobs-0.1']] } },
  { id: 'mad_order', st: 'mad', t: 'Law and order', d: 'Clashes in the market towns, and a police force that takes sides.', base: 42, drv: G => unrest(G) * 0.8 + (F(G, 'riot_army') || F(G, 'shutdown') ? 10 : 0),
    pos: G => [...R(F(G, 'went_sitapur'), 0.4, 'You walked the streets of Sitapur'), ...R(F(G, 'riot_army'), 0.15, 'Army sent to Sitapur'), ...R(F(G, 'shutdown'), -0.3, 'Internet shut down in the riots'), ...R(F(G, 'pr_mad'), -0.5, 'President\u2019s Rule imposed on the state'), ...R(L(G, 'police'), 0.3, 'Police Reform Act'), ...R(B(G, 'pol') !== 0, 0.08 * B(G, 'pol'), 'Police budget')],
    th: ['order'], want: 'Safe markets, and police who answer to the law', news: ['Curfew in three Madhyadesh towns', 'Shops burned overnight after a procession turned violent.'] },
  { id: 'mad_water', st: 'mad', t: 'The Tungara dams', d: 'Upstream dams that Dakshina wants opened, and Madhyadesh will not.', base: 30, drv: G => (G.turn >= 3 ? 12 : 0) + (F(G, 'water_order') ? 25 : 0) + (F(G, 'tribunal') ? 8 : 0) + (L(G, 'water') ? 12 : 0),
    pos: G => [...R(F(G, 'water_order'), -0.6, 'You ordered the dams opened for Dakshina'), ...R(L(G, 'water'), -0.2, 'Central river tribunal law'), ...R(F(G, 'prio_water'), 0.3, 'National canal grid'), ...R(B(G, 'agr') > 0, 0.08 * B(G, 'agr'), 'Agriculture budget')],
    th: ['water', 'farm'], want: 'The dams kept, and canals for the plateau', news: ['Madhyadesh farmers guard the Tungara dams', 'Villagers have camped on the sluice gates since the order came from Indrapur.'] },
  { id: 'mad_dig', st: 'mad', t: 'Quotas and dignity', d: 'The backward and oppressed communities want their share counted and paid.', base: 44, drv: G => (L(G, 'caste') ? 10 : 0) + (F(G, 'quota_promise') ? 8 : 0),
    pos: G => [...R(L(G, 'caste'), 0.45, 'Caste census ordered'), ...R(F(G, 'quota_promise'), 0.3, 'Quota promise to Savitri Bharti'), ...R(L(G, 'twochild'), -0.25, 'Two-child rule for benefits'), ...R(L(G, 'a_women'), 0.1, 'Women\u2019s reservation')],
    th: ['justice'], want: 'A count of every community, and quotas filled', news: ['Quota marches fill Tungaraghat', 'Students from the backward communities demand the posts promised to them a decade ago.'] },
  /* Purvanchal */
  { id: 'pur_migr', st: 'pur', t: 'Migration and jobs', d: 'Every train out of Pataliganj is full of young men going to build someone else\u2019s city.', base: 66, drv: G => unemp(G) * 7,
    pos: G => [...R(L(G, 'reg'), 0.45, 'Rural employment guarantee'), ...R(L(G, 'gig'), 0.15, 'Gig workers\u2019 security'), ...R(L(G, 'labour'), -0.3, 'Labour codes'), ...R(L(G, 'a_work'), 0.3, 'Right to work'), ...R(B(G, 'inf') !== 0, 0.08 * B(G, 'inf'), 'Infrastructure budget'), ...R(G.m.unemp > 9.5, -0.25, `Unemployment at ${G.m.unemp}%`)],
    th: ['jobs', 'welfare'], want: 'Work at home, and dignity on the trains', news: ['Stampede at Pataliganj station', 'Migrant workers fought for seats on the last train south; eleven were hurt.'],
    ev: { t: 'The trains home', who: 'neha', l: S => `A stampede at Pataliganj station: migrant workers going home to vote fought for seats on the last train. Eleven are in hospital, and the cameras are there.`, ch: [['Run free special trains until polling day', 1.0, 'treas-0.05 work+1 isp.pur_migr+0.1'], ['Announce a factory corridor for Purvanchal', 0.7, 'biz+1 isp.pur_migr+0.2 iss.pur_migr+5'], ['Say the Railways are handling it', -0.7, 'isp.pur_migr-0.1']] } },
  { id: 'pur_ration', st: 'pur', t: 'Rations and hunger', d: 'Ration shops that open twice a month, and prices that rise every week.', base: 46, drv: G => infl(G) * 8,
    pos: G => [...R(L(G, 'health'), 0.3, 'Universal health scheme'), ...R(B(G, 'wel') !== 0, 0.12 * B(G, 'wel'), 'Welfare budget'), ...R(F(G, 'austerity'), -0.4, 'Austerity'), ...R(G.m.inf > 7, -0.25, `Inflation at ${G.m.inf}%`)],
    th: ['welfare', 'prices'], want: 'Full ration cards and cheap grain', news: ['Hunger deaths reported in Purvanchal', 'Officials deny it; the families have the empty ration cards.'] },
  { id: 'pur_dig', st: 'pur', t: 'Dignity and quotas', d: 'Savitri Bharti made the oppressed communities proud; they want proof Indrapur respects that.', base: 52, drv: G => (F(G, 'pr_pur') ? 25 : 0) + (L(G, 'caste') ? 6 : 0),
    pos: G => [...R(L(G, 'caste'), 0.45, 'Caste census ordered'), ...R(F(G, 'quota_promise'), 0.3, 'Quota promise to Savitri Bharti'), ...R(F(G, 'pr_pur'), -0.6, 'President\u2019s Rule on Savitri\u2019s government'), ...R(F(G, 'floor_test'), 0.15, 'You ordered a floor test, not central rule')],
    th: ['justice'], want: 'Quotas filled, land titles, and respect for their government', news: ['Purvanchal shuts down for Savitri', 'A state-wide bandh in defence of the BNP government.'] },
  { id: 'pur_flood', st: 'pur', t: 'Kosi floods', d: 'The river moves every monsoon, and takes villages with it.', base: 28, drv: G => session(G) === 'Monsoon' ? 22 : 0,
    pos: G => [...R(B(G, 'inf') !== 0, 0.12 * B(G, 'inf'), 'Infrastructure budget'), ...R(B(G, 'wel') > 0, 0.06 * B(G, 'wel'), 'Welfare budget')],
    th: ['roads', 'welfare'], want: 'Embankments that hold and relief that arrives', news: ['Kosi breaks its banks again', 'Two hundred villages are cut off in Purvanchal.'] },
  /* Dakshina */
  { id: 'dak_lang', st: 'dak', t: 'Language', d: 'Any whiff of Hindavi imposition and the south remembers 1968.', base: 36, drv: G => (L(G, 'lang') ? 40 : 0),
    pos: G => [...R(L(G, 'lang'), -0.8, 'Official Language Promotion Act'), ...R(F(G, 'south_share'), 0.15, 'Deal with Elango'), ...R(F(G, 'heir_kalai'), 0.1, 'Kalaivani Selvam as your heir')],
    th: ['pride'], want: 'Dravani in every central office and exam', news: ['Hindavi signboards blacked out across Dakshina', 'Students took ladders and tar to every highway in the state.'],
    ev: { t: 'Signboards blacked out', who: 'neha', l: S => `Students have blacked out the Hindavi signboards on every highway in ${S}. The RDP wants arrests; the DSK is handing out the tar.`, ch: [['Say every language of Avanti is national, and mean it', 1.0, 'old-1 isp.dak_lang+0.2'], ['Order the signs restored and the students charged', -1.2, 'old+1 isp.dak_lang-0.3 iss.dak_lang+10'], ['Speak only Dravani at your next rally', 0.6, 'tr.dsk+2']] } },
  { id: 'dak_river', st: 'dak', t: 'The Tungara share', d: 'The delta\u2019s crops wait for water that Madhyadesh dams upstream.', base: 46, drv: G => (G.turn >= 3 ? 10 : 0) - (F(G, 'water_order') ? 18 : 0) - (F(G, 'tribunal') ? 6 : 0) + (session(G) === 'Monsoon' ? -6 : 6),
    pos: G => [...R(F(G, 'water_order'), 0.7, 'You ordered the water released'), ...R(F(G, 'tribunal'), 0.2, 'A tribunal on the Tungara'), ...R(L(G, 'water'), -0.35, 'Central river tribunal law'), [((G.trust?.dsk ?? 55) - 55) / 120, 'Relations with the DSK']],
    th: ['water', 'pride'], want: 'Their share of the river, guaranteed', news: ['Delta farmers block the Tungara bridge', 'Paddy is dying in the Kaveri Delta, and Dakshina blames the dams upstream.'] },
  { id: 'dak_funds', st: 'dak', t: 'Taxes and seats', d: 'The south pays more than it gets, and fears losing seats to the north.', base: 38, drv: G => (F(G, 'delim_redraw') ? 30 : 0) - (F(G, 'delim_freeze') ? 10 : 0) + (F(G, 'fed_central') ? 12 : 0),
    pos: G => [...R(F(G, 'south_share'), 0.45, 'Larger tax share for the south'), ...R(F(G, 'delim_freeze'), 0.4, 'Seat freeze extended'), ...R(F(G, 'delim_redraw'), -0.7, 'Seats redrawn by population'), ...R(L(G, 'a_gst'), -0.15, 'Unified GST'), ...R(F(G, 'fed_devolve'), 0.4, 'States keep half their taxes'), ...R(F(G, 'fed_central'), -0.4, 'Powers centralised')],
    th: ['pride', 'growth'], want: 'Their taxes back, and their seats kept', news: ['Dakshina threatens to withhold taxes', 'Elango\u2019s cabinet says the state will pay "what the north pays, per head".'] },
  { id: 'dak_jobs', st: 'dak', t: 'Factories and wages', d: 'The car plants are automating, and the textile mills are moving abroad.', base: 32, drv: G => unemp(G) * 4 + slow(G) * 4,
    pos: G => [...R(L(G, 'sez'), 0.3, 'Export zones on the coast'), ...R(L(G, 'labour'), -0.1, 'Labour codes'), ...R(B(G, 'inf') !== 0, 0.08 * B(G, 'inf'), 'Infrastructure budget'), ...R(G.m.gdp > 6.8, 0.2, `Growth at ${G.m.gdp}%`)],
    th: ['growth', 'jobs'], want: 'New plants, and wages that keep up', news: ['Car plant lays off four thousand in Dakshina', 'The robots arrived in March; the notices in May.'] },
  /* Konkan */
  { id: 'kon_house', st: 'kon', t: 'Housing in Saagarpur', d: 'Rents double every few years; the slums are next to the towers.', base: 46, drv: G => infl(G) * 5 + (L(G, 'port') ? 6 : 0),
    pos: G => [...R(L(G, 'port'), -0.25, 'Ports privatised'), ...R(F(G, 'mehra_hit'), 0.2, 'Mehra took the bank losses'), ...R(F(G, 'mehra_owed'), -0.2, 'A debt to Mehra'), ...R(F(G, 'varsoli_school'), 0.2, 'The Varsoli school'), ...R(G.m.inf > 7, -0.2, `Inflation at ${G.m.inf}%`)],
    th: ['prices', 'clean'], want: 'Homes they can afford, and no bulldozers', news: ['Varsoli slum razed overnight', 'Two thousand families woke to the sound of the Mehra bulldozers, again.'] },
  { id: 'kon_flood', st: 'kon', t: 'Traffic and floods', d: 'Two hours to cross Saagarpur on a dry day; on a wet one, the city stops.', base: 40, drv: G => session(G) === 'Monsoon' ? 22 : 0,
    pos: G => [...R(B(G, 'inf') !== 0, 0.15 * B(G, 'inf'), 'Infrastructure budget')],
    th: ['roads'], want: 'Drains, trains and an end to the toll queues', news: ['Saagarpur under water', 'Local trains stopped, the airport closed, and the expressway became a river.'],
    ev: { t: 'Saagarpur under water', who: 'neha', l: S => `A cloudburst has stopped Saagarpur. The local trains are off, and the new expressway is a river. Deshmane wants you to wade through the flood with him for the cameras.`, ch: [['Wade through Saagarpur South with Deshmane', 0.8, 'mid+1 isp.kon_flood+0.1', 'pc', 1], ['Fund the storm drains; skip the photographs', 0.6, 'treas-0.1 isp.kon_flood+0.25'], ['Blame the municipal corporation', -0.5, 'isp.kon_flood-0.1']] } },
  { id: 'kon_mkt', st: 'kon', t: 'Saagarpur\u2019s markets', d: 'The exchange, the banks and the film studios want calm and low taxes.', base: 36, drv: G => slow(G) * 6,
    pos: G => [...R(L(G, 'psu'), 0.2, 'Disinvestment'), ...R(L(G, 'labour'), 0.15, 'Labour codes'), ...R(L(G, 'wealth'), -0.4, 'Super-rich tax'), ...R(L(G, 'sez'), 0.15, 'Export zones'), ...R(F(G, 'rbi_free'), 0.2, 'Reserve Bank left independent'), ...R(F(G, 'rbi_leaned'), -0.3, 'You leaned on the Reserve Bank'), ...R(G.m.gdp > 6.5, 0.2, `Growth at ${G.m.gdp}%`)],
    th: ['growth'], want: 'Steady growth and fewer surprises from Indrapur', news: ['Saagarpur Exchange falls for a fifth day', 'Brokers blame Indrapur; Indrapur blames the world.'] },
  /* Gaudadesh */
  { id: 'gau_mills', st: 'gau', t: 'Mills closing', d: 'The jute mills that fed the delta for a century are shutting one by one.', base: 56, drv: G => slow(G) * 5 + unemp(G) * 4 + (L(G, 'psu') ? 8 : 0),
    pos: G => [...R(L(G, 'psu'), -0.45, 'State companies sold'), ...R(L(G, 'labour'), -0.45, 'Labour codes'), ...R(F(G, 'wage_commission'), 0.4, 'Wage commission for the strikers'), ...R(L(G, 'a_work'), 0.3, 'Right to work'), ...R(L(G, 'reg'), 0.15, 'Rural employment guarantee')],
    th: ['jobs', 'welfare'], want: 'The mills reopened as co-operatives, or real pensions', news: ['The last shift at Hooghlypara', 'The oldest jute mill in the delta closed its gates; four thousand workers sat outside all night.'],
    ev: { t: 'The last shift at Hooghlypara', who: 'neha', l: S => `The oldest jute mill in ${S} closed its gates this morning. Four thousand workers are sitting outside, and Ghosh is on the way with a loudhailer.`, ch: [['A central package to reopen it as a workers\u2019 co-operative', 1.1, 'treas-0.1 work+1 isp.gau_mills+0.25'], ['Promise retraining and full severance', 0.4, 'treas-0.05'], ['Say the market has spoken', -1.1, 'biz+1 isp.gau_mills-0.2']] } },
  { id: 'gau_reg', st: 'gau', t: 'The border and the register', d: 'A porous border, and fear of a citizenship register among the delta\u2019s minorities.', base: 32, drv: G => (L(G, 'ncr') ? 35 : 0),
    pos: G => [...R(L(G, 'ncr'), -0.55, 'National Citizens\u2019 Register'), ...R(L(G, 'ucc'), -0.2, 'Common Civil Code')],
    th: ['justice', 'security'], want: 'No register, and a border that is guarded without terror', news: ['Queues at every records office in Gaudadesh', 'Families search for grandparents\u2019 land deeds to prove they belong.'] },
  { id: 'gau_street', st: 'gau', t: 'Street violence', d: 'Party workers fight with bombs and bamboo before every election.', base: 36, drv: G => unrest(G) * 0.6,
    pos: G => [...R(L(G, 'police'), 0.3, 'Police Reform Act'), ...R(L(G, 'press'), -0.25, 'Broadcast licences'), ...R(L(G, 'sedition'), 0.15, 'Sedition law repealed')],
    th: ['order', 'clean'], want: 'Elections without blood', news: ['Six killed in Gaudadesh poll violence', 'Party offices burned in two districts.'] },
  { id: 'gau_tea', st: 'gau', t: 'Tea garden wages', d: 'Pickers in the north still earn the old plantation rates.', base: 24, drv: G => infl(G) * 4,
    pos: G => [...R(F(G, 'wage_commission'), 0.35, 'Wage commission'), ...R(B(G, 'wel') !== 0, 0.08 * B(G, 'wel'), 'Welfare budget')],
    th: ['welfare'], want: 'A living wage on the estates', news: ['Tea pickers strike in the North Hills', 'The auction houses in Kolighat stand empty.'] },
  /* Dandakaranya */
  { id: 'dan_ins', st: 'dan', t: 'The forest insurgency', d: 'Whole blocks no longer see a government official.', base: 48, drv: G => ((MIL(G).ins ?? 50) - 50) * 0.9,
    pos: G => [...R(F(G, 'dan_talks'), 0.35, 'Talks through the tribal councils'), ...R(!!MIL(G).dep?.dan, -0.1, 'Army in the forest'), [(50 - (MIL(G).ins ?? 50)) / 80, 'How the forest war is going']],
    th: ['order', 'security'], want: 'Peace, and no more raids on their villages from either side', news: ['Rebels tighten grip on Dandakaranya', 'District officials say entire blocks no longer see a government official.'],
    ev: { t: 'Ambush on the Bastarpur road', who: 'neha', l: S => `Rebels ambushed a police convoy on the Bastarpur road last night. Nine dead. Comrade Bhima\u2019s pamphlet calls the election "a festival for the mining companies".`, ch: [['Order an offensive in the forest districts', 0.3, 'stab+1 min-1 isp.dan_ins+0.05'], ['Offer talks through the village councils', 0.6, 'min+1 old-1 isp.dan_ins+0.2'], ['Postpone polling in the forest districts', -0.6, 'free-1']] } },
  { id: 'dan_mine', st: 'dan', t: 'Mines and forest land', d: 'Coal and iron under the sacred groves, and villages that were never asked.', base: 44, drv: G => (L(G, 'land') ? 20 : 0) + (L(G, 'green') ? -6 : 0),
    pos: G => [...R(L(G, 'land'), -0.5, 'Land Acquisition Act'), ...R(L(G, 'green'), 0.15, 'No new coal plants'), ...R(F(G, 'dan_talks'), 0.15, 'Tribal councils heard')],
    th: ['justice', 'welfare'], want: 'Consent before any mine, and a share of what comes out', news: ['Villagers block the Korbaghat mine', 'Women from eleven villages lay across the haul road.'] },
  { id: 'dan_svc', st: 'dan', t: 'Schools and clinics', d: 'A doctor visits the forest villages once a month, if the road is open.', base: 34, drv: G => 0,
    pos: G => [...R(L(G, 'health'), 0.3, 'Universal health scheme'), ...R(L(G, 'edu'), 0.2, 'Secondary schooling'), ...R(B(G, 'wel') !== 0, 0.1 * B(G, 'wel'), 'Welfare budget'), ...R(B(G, 'hed') !== 0, 0.1 * B(G, 'hed'), 'Health and education budget')],
    th: ['welfare', 'roads'], want: 'Teachers who stay, and roads the rains do not wash away', news: ['Fever kills forty children in Dandakaranya', 'The nearest hospital was a day\u2019s walk away.'] },
  /* Marudesh */
  { id: 'mar_water', st: 'mar', t: 'Water', d: 'Tankers, wells gone salt, and a canal that stops short.', base: 70, drv: G => (G.turn >= 4 ? 8 : 0) + (session(G) === 'Budget' ? 6 : 0) - (F(G, 'prio_water') ? 12 : 0),
    pos: G => [...R(F(G, 'prio_water'), 0.55, 'National canal grid'), ...R(L(G, 'water'), 0.15, 'Central river tribunal'), ...R(B(G, 'agr') !== 0, 0.1 * B(G, 'agr'), 'Agriculture budget'), ...R(B(G, 'inf') !== 0, 0.08 * B(G, 'inf'), 'Infrastructure budget')],
    th: ['water', 'farm'], want: 'The canal extended, and tankers until it comes', news: ['Water riot in Marudesh', 'A woman died in a fight at a tanker in Barmergarh.'],
    ev: { t: 'The tanker queue', who: 'neha', l: S => `A woman died in a fight at a water tanker in Barmergarh this morning. Chandawat says Indrapur sends the river south and the tankers late.`, ch: [['Announce the canal extension, with a date', 1.1, 'treas-0.1 farm+1 isp.mar_water+0.25 iss.mar_water-5'], ['Send army water tankers to every district', 0.6, 'treas-0.05 stab+1'], ['Blame the state government', -0.4, '']] } },
  { id: 'mar_border', st: 'mar', t: 'The western border', d: 'Border villages live with shelling, smuggling and bunkers.', base: 34, drv: G => Math.max(0, -(G.foreign.mh ?? -40) - 40) * 0.4 + ((MIL(G).thr?.mh ?? 45) - 45) * 0.5,
    pos: G => [...R(F(G, 'strike'), 0.3, 'You struck the camp across the border'), ...R(L(G, 'defence'), 0.25, 'Defence modernisation'), ...R(F(G, 'mehran_peace'), 0.1, 'Peace with Mehran'), ...R(!!MIL(G).dep && MIL(G).dep.west === 2, 0.15, 'Western front reinforced')],
    th: ['security'], want: 'Bunkers, compensation, and the army close by', news: ['Shelling on the Marudesh border', 'Villagers in the Kutch and Thar fringe spent the night in bunkers.'] },
  { id: 'mar_solar', st: 'mar', t: 'Solar parks and grazing land', d: 'Panels on the commons; herders pushed out.', base: 26, drv: G => (L(G, 'green') ? 10 : 0),
    pos: G => [...R(L(G, 'green'), 0.25, 'Clean energy push'), ...R(L(G, 'land'), -0.25, 'Land Acquisition Act')],
    th: ['growth', 'jobs'], want: 'Jobs at the parks and grazing land kept', news: ['Herders march on the solar parks', 'Camel caravans blocked the Marugarh highway.'] },
  /* Saurashtra */
  { id: 'sau_temple', st: 'sau', t: 'Temple politics', d: 'The temple corridor on the coast is the RDP\u2019s monument and its campaign.', base: 48, drv: G => (F(G, 'ugranath_rise') ? 15 : 0) + (L(G, 'ucc') ? 5 : 0),
    pos: G => [...R(L(G, 'ucc'), 0.35, 'Common Civil Code'), ...R(L(G, 'ncr'), 0.15, 'Citizens\u2019 Register'), ...R(L(G, 'sedition'), -0.15, 'Sedition law repealed'), ...R(F(G, 'riot_deal'), 0.1, 'A deal with Shekhawat in Sitapur')],
    th: ['faith', 'order'], want: 'Their faith honoured in public life', news: ['Temple corridor opens in Saurashtra', 'Two lakh pilgrims and every RDP leader in the country.'],
    ev: { t: 'The temple corridor', who: 'dubey', l: S => `The RDP has invited you to the consecration of the temple corridor at Somnathpur. Shekhawat will be on the stage. If you go, you stand beside him; if not, he stands alone.`, ch: [['Go, and pray for all of Avanti', 0.6, 'min-1 old+1 isp.sau_temple+0.2'], ['Send a minister and a message of goodwill', 0.0, ''], ['Stay away and say faith is private', -0.6, 'min+1 youth+1 isp.sau_temple-0.2']] } },
  { id: 'sau_ports', st: 'sau', t: 'Ports and the coast', d: 'The ports make the state rich, and Mehra richer.', base: 40, drv: G => (L(G, 'port') ? 12 : 0) + (F(G, 'hl_deal') ? 10 : 0),
    pos: G => [...R(L(G, 'port'), 0.3, 'Ports privatised'), ...R(L(G, 'sez'), 0.3, 'Export zones'), ...R(F(G, 'hl_deal'), -0.25, 'Hanlong port deal'), ...R(L(G, 'a_gst'), 0.15, 'Unified GST')],
    th: ['growth', 'roads'], want: 'Faster ports and fewer inspectors', news: ['Saurashtra ports jammed', 'Ships wait a week to berth; traders blame Indrapur\u2019s customs rules.'] },
  { id: 'sau_dia', st: 'sau', t: 'Diamond slump', d: 'The cutting towns are idle; orders have gone abroad.', base: 30, drv: G => slow(G) * 6,
    pos: G => [...R(L(G, 'taxcut'), 0.2, 'Middle-class tax relief'), ...R(G.m.gdp > 6.5, 0.2, `Growth at ${G.m.gdp}%`), ...R(G.m.gdp < 4.5, -0.25, `Growth at ${G.m.gdp}%`)],
    th: ['growth', 'jobs'], want: 'Credit for the workshops, and the orders back', news: ['Diamond workers\u2019 suicides in Suratganj', 'Unpaid for four months, the cutters are leaving the towns.'] },
  /* Panchnad */
  { id: 'pan_msp', st: 'pan', t: 'Crop prices and the MSP', d: 'Wheat sells below cost when the government does not buy it.', base: 62, drv: G => (F(G, 'farm_law') ? 25 : 0) + (F(G, 'msp_demand') ? 8 : 0) - (F(G, 'msp_law') ? 18 : 0),
    pos: G => [...R(L(G, 'msp'), 0.8, 'Price guarantee law'), ...R(F(G, 'farm_law'), -0.7, 'Farm markets law in force'), ...R(F(G, 'farm_repealed'), 0.25, 'Farm law repealed'), ...R(F(G, 'farmers_crushed'), -0.9, 'The highways were cleared by force'), ...R(F(G, 'loan_waiver'), 0.3, 'Farm loans waived'), ...R(B(G, 'agr') !== 0, 0.1 * B(G, 'agr'), 'Agriculture budget')],
    th: ['farm'], want: 'A legal price for wheat and rice, and the mandis kept', news: ['Tractors block Panchnad\u2019s highways', 'Farmers say they will stay until the price guarantee is law.'],
    ev: { t: 'Tractors on the highway', who: 'mahender', l: S => `Thirty thousand tractors are parked across the ${S} highway. The unions say they will stay until there is a legal price for wheat. Mahender is standing with them, and watching you.`, ch: [['Promise a legal price guarantee within a year', 1.2, 'farm+1 biz-1 +msp_demand isp.pan_msp+0.2'], ['Meet the unions with Mahender beside you', 0.6, 'tr.ksd+3'], ['Have the police clear the highway', -1.4, 'stab+1 farm-2 isp.pan_msp-0.3']] } },
  { id: 'pan_water', st: 'pan', t: 'The falling water table', d: 'Tubewells go deeper every year; the canals are silted.', base: 32, drv: G => 0,
    pos: G => [...R(F(G, 'prio_water'), 0.3, 'National canal grid'), ...R(B(G, 'agr') !== 0, 0.08 * B(G, 'agr'), 'Agriculture budget')],
    th: ['water'], want: 'Canals cleaned and free power for pumps', news: ['Panchnad\u2019s wells run dry', 'Hydrologists say the water table has fallen a metre in a year.'] },
  { id: 'pan_army', st: 'pan', t: 'Soldiers\u2019 families', d: 'One family in six has someone in uniform, and they watch the border and the pensions.', base: 30, drv: G => ((MIL(G).thr?.mh ?? 45) - 45) * 0.4 + ((MIL(G).thr?.hl ?? 45) - 45) * 0.2,
    pos: G => [...R(L(G, 'defence'), 0.25, 'Defence modernisation'), ...R(MIL(G).rec === 'short', -0.4, 'Short-service recruitment'), ...R(F(G, 'strike'), 0.2, 'The strike across the border'), ...R(B(G, 'def') !== 0, 0.08 * B(G, 'def'), 'Defence budget')],
    th: ['security'], want: 'Pensions, honour, and long-service jobs', news: ['Veterans return their medals in Panchnagar', 'They say the new recruitment rules insult the regiments.'] },
  /* Samudratir */
  { id: 'sam_remit', st: 'sam', t: 'Workers abroad', d: 'One household in five lives on money from the Gulf ports; the jobs there are drying up.', base: 42, drv: G => unemp(G) * 3 + (G.econ?.oil ? Math.max(0, 80 - G.econ.oil) * 0.2 : 0),
    pos: G => [...R(L(G, 'edu'), 0.15, 'Secondary schooling'), ...R(B(G, 'hed') !== 0, 0.08 * B(G, 'hed'), 'Health and education budget'), ...R(F(G, 'concord_treaty'), 0.1, 'Concord treaty'), ...R(G.m.unemp > 9, -0.2, `Unemployment at ${G.m.unemp}%`)],
    th: ['jobs', 'prices'], want: 'Help for returning workers, and jobs at home', news: ['Forty thousand workers return to Samudratir', 'The ports abroad laid them off; the airport arrivals hall is full of suitcases.'] },
  { id: 'sam_fish', st: 'sam', t: 'Fishermen and the sea', d: 'Port dredging, trawlers and cyclones have emptied the nets.', base: 40, drv: G => (G.turn >= 7 ? 8 : 0) + (L(G, 'port') ? 10 : 0),
    pos: G => [...R(L(G, 'port'), -0.35, 'Ports privatised'), ...R(L(G, 'sez'), -0.15, 'Coastal export zones'), ...R(B(G, 'wel') !== 0, 0.1 * B(G, 'wel'), 'Welfare budget')],
    th: ['welfare'], want: 'Their beaches kept, and help after every storm', news: ['Fishing boats blockade the new port', 'Three hundred boats ring the dredger at Alappuzhapuram.'],
    ev: { t: 'Boats against the port', who: 'neha', l: S => `Three hundred fishing boats have ringed the dredger at the new ${S} port. The fishermen say the sand pumps have killed the shoals.`, ch: [['Halt the dredging until the fishermen are heard', 1.0, 'biz-1 isp.sam_fish+0.25 @mehra-4'], ['Offer compensation and new boats', 0.5, 'treas-0.05'], ['Call the port a national project', -0.9, 'biz+1 isp.sam_fish-0.2']] } },
  { id: 'sam_care', st: 'sam', t: 'Hospitals and the old', d: 'The oldest population in Avanti, and young people abroad.', base: 30, drv: G => 0,
    pos: G => [...R(L(G, 'health'), 0.4, 'Universal health scheme'), ...R(B(G, 'hed') !== 0, 0.1 * B(G, 'hed'), 'Health and education budget'), ...R(F(G, 'austerity'), -0.3, 'Austerity')],
    th: ['welfare', 'clean'], want: 'Hospitals and pensions that keep up', news: ['Pensioners march in Kayalpuram', 'They have not been paid in three months.'] },
  /* Saptagiri */
  { id: 'sap_road', st: 'sap', t: 'Roads and rail', d: 'One railway line, one highway, and landslides on both.', base: 56, drv: G => session(G) === 'Monsoon' ? 10 : 0,
    pos: G => [...R(B(G, 'inf') !== 0, 0.15 * B(G, 'inf'), 'Infrastructure budget'), ...R(Array.isArray(MIL(G).got) && MIL(G).got.includes('roads'), 0.2, 'Border roads built')],
    th: ['roads'], want: 'A road that stays open all year', news: ['Saptagiri cut off by landslides', 'The only highway into the hills has been shut for eleven days.'] },
  { id: 'sap_eth', st: 'sap', t: 'Hill and valley tension', d: 'Land, newcomers, and old accords read differently by each people.', base: 42, drv: G => unrest(G) * 0.5 + (L(G, 'ncr') ? 25 : 0),
    pos: G => [...R(L(G, 'ncr'), -0.45, 'Citizens\u2019 Register'), ...R(L(G, 'police'), 0.1, 'Police Reform Act'), ...R(F(G, 'fed_devolve'), 0.2, 'More powers for the states')],
    th: ['autonomy', 'order'], want: 'Their customs protected, and peace between villages', news: ['Villages burned in the Brahma Valley', 'A land dispute between hill and valley communities turned violent.'],
    ev: { t: 'Clashes in the Brahma Valley', who: 'neha', l: S => `Two villages in the Brahma Valley burned last night after a land dispute between hill and valley communities. Both councils say the other started it.`, ch: [['Fly in and sit with both councils', 0.9, 'stab+1 isp.sap_eth+0.2', 'pc', 1], ['Send central forces and a curfew', 0.2, 'stab+1 free-1'], ['Leave it to the state', -0.8, '']] } },
  { id: 'sap_border', st: 'sap', t: 'Hanlong across the ridge', d: 'Hanlong\u2019s roads reach the ridge; Avanti\u2019s stop thirty kilometres short.', base: 26, drv: G => ((MIL(G).thr?.hl ?? 45) - 45) * 0.6 + Math.max(0, -(G.foreign.hl ?? -10)) * 0.2,
    pos: G => [...R(F(G, 'border_hold'), 0.25, 'You held the line at Lungpa'), ...R(F(G, 'hl_deal'), -0.25, 'Deal with Hanlong'), ...R(L(G, 'defence'), 0.15, 'Defence modernisation')],
    th: ['security'], want: 'Roads to the border and the army on the ridge', news: ['Hanlong patrol crosses the Saptagiri ridge', 'Villagers say the soldiers stayed for two days.'] },
  /* Himavat */
  { id: 'him_auto', st: 'him', t: 'Autonomy and Article 307', d: 'The valley\u2019s special status, and whether Indrapur will keep its word.', base: 60, drv: G => (G.m.him - 55) * 0.6 + (F(G, 'repeal307') ? 25 : 0) - (F(G, 'accord') ? 15 : 0) - Math.min(12, accN(G) * 2) + (F(G, 'acc_betrayed') ? 18 : F(G, 'acc_failed') ? 8 : 0),
    pos: G => [...R(F(G, 'accord'), 0.8, 'The Autonomy Accord'), ...R(F(G, 'repeal307'), -1, 'Article 307 repealed'), ...R(F(G, 'him_talks') && !F(G, 'accord') && !accN(G), 0.25, 'Talks in Kherpa'), ...R(F(G, 'him_hard'), -0.35, 'A hard line in the valley'), ...R(F(G, 'kherpa_apology'), 0.3, 'The apology for Kherpa'), ...R(F(G, 'tenzin_amnesty'), 0.15, 'Amnesty for Tenzin'), ...R(!F(G, 'accord') && accN(G) > 0, Math.min(0.4, accN(G) * 0.08), 'Peace process under way'), ...R(F(G, 'acc_done'), 0.2, 'The accord carried out'), ...R(F(G, 'acc_betrayed'), -0.7, 'The accord betrayed'), ...R(F(G, 'acc_failed') && !F(G, 'acc_betrayed'), -0.3, 'The peace process failed'), ...R(accN(G) > 0 && accTr(G) > 60, 0.1, 'The valley trusts the talks')],
    th: ['autonomy'], want: 'Article 307 kept and their own police', news: ['Himavat shuts down over Article 307', 'Black flags on every rooftop in Kherpa.'],
    ev: { t: 'Black flags in Kherpa', who: 'neha', l: S => `The HPF\u2019s youth wing has hung black flags on every rooftop in Kherpa and called for a boycott of the vote. Dawa Lhamo has not endorsed it, and has not condemned it either.`, ch: [['Promise talks on Article 307 after the vote', 1.0, 'old-1 him-2 isp.him_auto+0.2 @dawa+5'], ['Say the Constitution is not up for negotiation', -0.4, 'old+1 him+3 isp.him_auto-0.2'], ['Lift the curfew for polling week', 0.6, 'him-1 stab-1']] } },
  { id: 'him_curfew', st: 'him', t: 'Curfews and the army', d: 'Checkpoints, night curfews and the memory of every firing.', base: 46, drv: G => (G.m.him - 50) * 0.9 + (MIL(G).dep?.him ? 8 : 0) - (accCf(G) === 'holding' ? 15 : accCf(G) === 'strained' ? 6 : 0) + (accCf(G) === 'broken' ? 8 : 0),
    pos: G => [...R(F(G, 'him_army'), -0.4, 'Army sent into the valley'), ...R(!!MIL(G).dep?.him, -0.15, 'Troops still deployed'), ...R(F(G, 'him_soft'), 0.3, 'You pulled the army back a mile'), ...R(accCf(G) === 'holding', 0.3, 'Ceasefire holds'), ...R(accCf(G) === 'strained', 0.1, 'Ceasefire under strain'), ...R(accCf(G) === 'broken', -0.2, 'Ceasefire broken'), ...R(G.m.him > 70, -0.25, 'Unrest at its worst')],
    th: ['order', 'autonomy'], want: 'The checkpoints gone and the army in barracks', news: ['Curfew returns to Kherpa', 'Shops shuttered for the ninth day; the internet is off again.'] },
  { id: 'him_jobs', st: 'him', t: 'Tourism and jobs', d: 'Hotels empty when the valley burns; graduates have nowhere to go.', base: 32, drv: G => unemp(G) * 3 + Math.max(0, G.m.him - 60) * 0.4,
    pos: G => [...R(B(G, 'inf') !== 0, 0.1 * B(G, 'inf'), 'Infrastructure budget'), ...R(G.m.him > 65, -0.25, 'Tourists stay away from the unrest'), ...R(G.m.him < 45, 0.2, 'A quieter valley')],
    th: ['jobs', 'roads'], want: 'Tourists back and hydropower jobs for locals', news: ['Himavat\u2019s hotels stand empty', 'Bookings are down by four-fifths this season.'] },
  /* Indrapur */
  { id: 'ind_air', st: 'ind', t: 'The air', d: 'Every winter the capital disappears into smog.', base: 40, drv: G => session(G) === 'Winter' ? 30 : 0,
    pos: G => [...R(L(G, 'green'), 0.4, 'Clean energy push'), ...R(B(G, 'hed') !== 0, 0.05 * B(G, 'hed'), 'Health budget')],
    th: ['air'], want: 'Air their children can breathe', news: ['Schools shut as smog chokes Indrapur', 'The air quality index passed 900 at the Lokpath crossing.'],
    ev: { t: 'The air turns grey', who: 'neha', l: S => `The smog came down on ${S} on the first day of polling week. Schools are shut. The RDP is handing out masks with Shekhawat\u2019s face on them.`, ch: [['Order traffic limits and shut the nearby coal plants', 0.8, 'biz-1 mid+1 isp.ind_air+0.25'], ['Hand out masks at every rally', 0.2, ''], ['Blame Panchnad\u2019s stubble fires', -0.3, 'tr.ksd-3 farm-1']] } },
  { id: 'ind_safe', st: 'ind', t: 'Crime and women\u2019s safety', d: 'The capital\u2019s police answer to you, and so do its failures.', base: 40, drv: G => unrest(G) * 0.4,
    pos: G => [...R(L(G, 'police'), 0.4, 'Police Reform Act'), ...R(B(G, 'pol') !== 0, 0.08 * B(G, 'pol'), 'Police budget'), ...R(F(G, 'went_sitapur'), 0.05, 'You went to Sitapur')],
    th: ['order'], want: 'Safe streets and buses at night', news: ['Indrapur marches after a bus attack', 'Candlelight crowds fill the Lokpath for a third night.'] },
  { id: 'ind_clean', st: 'ind', t: 'Clean government', d: 'The capital reads the Herald, and the Herald reads the files.', base: 40, drv: G => (F(G, 'kabir_exposed') ? 15 : 0) + (F(G, 'saved_kabir') ? 10 : 0) + (F(G, 'mehra_owed') ? 8 : 0),
    pos: G => [...R(L(G, 'lokpal'), 0.45, 'Anti-corruption ombudsman'), ...R(L(G, 'bonds'), 0.3, 'Donations made public'), ...R(F(G, 'saved_kabir'), -0.5, 'The Kabir case vanished'), ...R(F(G, 'kabir_trial'), 0.3, 'Kabir stood trial'), ...R(F(G, 'mehra_owed'), -0.25, 'A debt to Mehra')],
    th: ['clean'], want: 'Ministers who go to jail like anyone else', news: ['Indrapur turns on the government', 'The Herald\u2019s latest file dominates every dinner table in the capital.'] }
];
export const ISSUE = Object.fromEntries(ISSUES.map(i => [i.id, i]));
export const BY_STATE = ISSUES.reduce((o, i) => ((o[i.st] ||= []).push(i), o), {});

/* ---------- reactions to the issue-event choices ---------- */
// issue id -> one [speaker, line] per choice; 'cs' is Neha (Desai once she is gone), 'rival' the rival party's leader
export const ISSUE_RE = {
  mad_jobs: [['cs', 'Sixty days is a date they will hold you to. They went home, though, and that is something.'], ['yadav', 'Shastri will not resign, Prime Minister. But he will not sleep tonight either.'], ['cs', 'They heard "not my problem". Every one of those forty thousand has a family that votes.']],
  pur_migr: [['cs', 'The trains are full and the men on them are waving our flags. For a week, at least.'], ['savitri', 'A corridor. Indrapur has promised us roads to nowhere before, Prime Minister. We will see where this one goes.'], ['cs', 'The Railways put out a statement. Eleven families put out the photographs.']],
  dak_lang: [['elango', 'You said it in Indrapur and you said it here. That is rarer than you think.'], ['cs', 'The students have been charged. Their mothers have not forgiven it, and neither has the DSK.'], ['elango', 'Your Dravani is terrible, Prime Minister. They loved you for trying.']],
  kon_flood: [['cs', 'The photographs are everywhere. So is the water, which Deshmane would rather nobody mentioned.'], ['cs', 'Nobody saw you, and the drains will be built. In Saagarpur that is a strange kind of politics.'], ['rival', 'The JPP rules the state and blames the city. Saagarpur can count, Prime Minister.']],
  gau_mills: [['ghosh', 'A co-operative. I have been asking for that for eleven years. Do not make me regret saying thank you.'], ['cs', 'The severance is generous. The gates are still shut, and that is the picture on every front page.'], ['ghosh', 'The market has spoken. Four thousand workers heard it too, Prime Minister.']],
  dan_ins: [['cs', 'The forces are moving in. The villages between them and the rebels are packing what they can carry.'], ['cs', 'The councils will talk. Bhima has not answered, which in the forest counts as a yes.'], ['rival', 'Too frightened to hold an election. Remember that the next time they lecture us about democracy.']],
  mar_water: [['cs', 'A date, in writing. The farmers in Barmergarh have framed promises before, but they came to the rally.'], ['cs', 'The tankers are rolling. It buys us the fortnight; it does not buy us the canal.'], ['rival', 'The Centre blames the state, the state blames the Centre, and the woman is still dead.']],
  sau_temple: [['dubey', 'You prayed for all of Avanti. The priests heard the RDP\u2019s name in it anyway, but the people heard yours.'], ['cs', 'The minister went and smiled. Nobody remembers his name, which may be the point.'], ['shekhawat', 'The Prime Minister finds faith private. The voters of Saurashtra will keep their vote private too.']],
  pan_msp: [['mahender', 'Within a year. I will be counting the days, and so will every tractor on that road.'], ['mahender', 'You sat with them and did not look at your watch. They noticed.'], ['mahender', 'The highway is clear. So is every village in Panchnad about what you think of them.']],
  sam_fish: [['cs', 'The dredger has stopped. Mehra has called three times and I have answered none of them.'], ['cs', 'They took the boats. They have not stopped talking about the shoals.'], ['rival', 'A national project. The fishermen have been a national afterthought for thirty years.']],
  sap_eth: [['cs', 'Both councils sat in the same room for an hour. Nobody walked out, which counts for a great deal up there.'], ['cs', 'The curfew holds. So does the silence, and silence in the valley is never peace.'], ['rival', 'Two villages burned and the Prime Minister sent a press note. The hills will remember the press note.']],
  him_auto: [['dawa', 'After the vote. I have heard that before, Prime Minister. This time I will hold you to it in writing.'], ['dawa', 'The Constitution also promised us Article 307. You choose which parts to read aloud.'], ['cs', 'The streets filled after dark for the first time in months. Nobody threw anything. Yet.']],
  ind_air: [['cs', 'The sky is a little bluer and the power companies are a lot angrier. The schools reopen on Monday.'], ['cs', 'The masks went fast. So did the joke about masks being our only policy.'], ['mahender', 'You blamed our farmers for your smoke. Panchnad heard it, Prime Minister.']]
};
