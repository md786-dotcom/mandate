// pos = [economy (-state, +market), society (-secular/liberal, +traditional), centre (-federal, +central)]
// ovr: party stance nudges (-2..+2). fx: one-off effects. per: effects each session. cost: treasury per session (negative = revenue).
// money: Rajya Sabha cannot block. req: story flag needed before it can be drafted.
export const BILLS = [
  { id: 'reg', t: 'Rural Employment Guarantee Bill', min: 'Rural Development', d: '150 days of paid work a year for every rural household.', pos: [-0.6, 0, 0], fx: 'farm+6 work+4 biz-3 pop+6 ref-2', per: 'unemp-0.12', cost: 0.25 },
  { id: 'lokpal', t: 'Anti-Corruption Ombudsman Bill', min: 'Law', d: 'An independent ombudsman empowered to investigate ministers.', pos: [0, -0.2, -0.2], ovr: { rdp: 1, lm: 1 }, fx: 'mid+6 youth+5 old-9 ref+6 free+4' },
  { id: 'labour', t: 'Labour Codes Bill', min: 'Labour', d: 'Merge 29 labour laws into four; easier hiring and firing.', pos: [0.8, 0, 0.3], ovr: { lm: -2, bnp: -1 }, fx: 'biz+8 work-8 ref+5 pop-5', per: 'gdp+0.06 unemp-0.05' },
  { id: 'port', t: 'Ports Privatisation Bill', min: 'Shipping', d: 'Lease twelve major ports to private operators for 30 years.', pos: [0.9, 0, 0.2], req: 'mehra_ports', fx: 'biz+6 work-4 ref+3 pop-3 treas+1.2 +port_law @mehra+15' },
  { id: 'farm', t: 'Farm Produce Markets Bill', min: 'Agriculture', d: 'Let farmers sell outside state-run mandis, to anyone.', pos: [0.8, 0, 0.5], ovr: { ksd: -2 }, fx: 'biz+6 farm-10 ref+6 pop-4 tr.ksd-25 +farm_law', per: 'gdp+0.05' },
  { id: 'fuel', t: 'Fuel Price Relief Bill', min: 'Petroleum', d: 'Cut excise to bring fuel down by \u20b98 a litre.', pos: [-0.5, 0, 0], money: 1, fx: 'mid+5 farm+4 work+4 inf-0.5', cost: 0.3 },
  { id: 'water', t: 'Inter-State River Waters Bill', min: 'Jal Shakti', d: 'A central tribunal with the final word on river disputes.', pos: [0, 0, 0.7], req: 'tribunal', ovr: { dsk: -2, hpf: -1, rdp: 1 }, fx: 'stab+3 tr.dsk-15 +water_law' },
  { id: 'msp', t: 'Minimum Support Price Guarantee Bill', min: 'Agriculture', d: 'A legal guarantee that the state buys key crops at a fixed price.', pos: [-0.7, 0.1, 0], req: 'msp_demand', ovr: { ksd: 2 }, fx: 'farm+12 biz-6 pop+6 ref-5 tr.ksd+20 +msp_law', per: 'inf+0.05', cost: 0.35 },
  { id: 'ucc', t: 'Common Civil Code Bill', min: 'Law', d: 'One personal law for marriage and inheritance, replacing community codes.', pos: [0, 0.5, 0.6], ovr: { rdp: 2, lm: -1, dsk: -1, bnp: -1, hpf: -2 }, fx: 'min-14 mid+4 stab-4 old+2 ref-2 +ucc_law' },
  { id: 'ncr', t: 'National Citizens\u2019 Register Bill', min: 'Home Affairs', d: 'Verify the citizenship of every resident of Avanti.', pos: [0, 0.8, 0.8], ovr: { rdp: 2 }, fx: 'min-18 stab-6 free-5 old+3 ref-6 +ncr_law' },
  { id: 'police', t: 'Police Reform Bill', min: 'Home Affairs', d: 'Fixed tenures for police chiefs and an independent complaints board.', pos: [0, -0.2, -0.3], fx: 'stab+3 free+4 mid+3 min+3 old-4' },
  { id: 'sedition', t: 'Sedition Repeal Bill', min: 'Law', d: 'Scrap the colonial-era sedition law.', pos: [0, -0.7, -0.3], ovr: { rdp: -2 }, fx: 'free+8 youth+4 min+3 old-3 ref+4' },
  { id: 'press', t: 'Broadcast Regulation Bill', min: 'Information', d: 'Government licences for news channels and online news sites.', pos: [0.1, 0.3, 0.8], ovr: { lm: -1 }, fx: 'free-12 stab+2 old+3 ref-6 +press_law @zoya-25' },
  { id: 'health', t: 'Arogya Universal Health Bill', min: 'Health', d: 'Free hospital care for the poorest 500 million Avantis.', pos: [-0.6, -0.1, 0.1], fx: 'work+5 farm+5 min+4 mid+2 pop+5 +health_law', cost: 0.35 },
  { id: 'edu', t: 'Right to Education (Secondary) Bill', min: 'Education', d: 'Free and compulsory schooling up to age 18.', pos: [-0.4, -0.2, 0.1], fx: 'youth+6 mid+3 work+3', cost: 0.2 },
  { id: 'psu', t: 'Public Sector Disinvestment Bill', min: 'Finance', d: 'Sell majority stakes in 20 state-owned companies.', pos: [0.9, 0, 0.2], ovr: { lm: -2 }, fx: 'treas+2 biz+6 work-6 ref+4 pop-4', per: 'gdp+0.04' },
  { id: 'taxcut', t: 'Middle Class Tax Relief Bill', min: 'Finance', d: 'Raise the income-tax exemption to \u20b910 lakh.', pos: [0.4, 0, 0], money: 1, fx: 'mid+8 youth+3', cost: 0.3 },
  { id: 'wealth', t: 'Super-Rich Tax Bill', min: 'Finance', d: 'A 2% annual tax on fortunes above \u20b9100 crore.', pos: [-0.8, 0, 0], money: 1, ovr: { rdp: -1 }, fx: 'biz-10 work+4 farm+2 pop+5 ref-3 @mehra-20', cost: -0.25 },
  { id: 'land', t: 'Land Acquisition Bill', min: 'Rural Development', d: 'Faster land acquisition for industry, mines and highways.', pos: [0.7, 0, 0.5], ovr: { lm: -2, ksd: -1 }, fx: 'biz+7 farm-6 stab-2 ref+3', per: 'gdp+0.06' },
  { id: 'green', t: 'Clean Energy Transition Bill', min: 'Power', d: 'No new coal plants after 2035; subsidies for solar.', pos: [0.2, -0.3, 0], fx: 'youth+5 mid+2 work-2 biz-2 cc+10', cost: 0.1 },
  { id: 'gig', t: 'Gig Workers\u2019 Security Bill', min: 'Labour', d: 'Insurance and minimum pay for delivery and ride-hailing workers.', pos: [-0.5, 0, 0], fx: 'youth+5 work+4 biz-4 pop+3' },
  { id: 'twochild', t: 'Population Control Bill', min: 'Health', d: 'A two-child rule for government jobs and benefits.', pos: [0, 0.4, 0.6], ovr: { rdp: 1, bnp: -1 }, fx: 'min-8 farm-3 mid+3 free-3' },
  { id: 'lang', t: 'Official Language Promotion Bill', min: 'Home Affairs', d: 'Make Hindavi compulsory in central exams and offices.', pos: [0, 0.5, 0.8], ovr: { dsk: -2, rdp: 2 }, fx: 'tr.dsk-30 stab-4 old+3 +lang_law' },
  { id: 'defence', t: 'Defence Modernisation Bill', min: 'Defence', d: '\u20b93 lakh crore for jets, submarines and roads to the border.', pos: [0.2, 0.3, 0.4], money: 1, fx: 'stab+2 old+2 +defence_law', cost: 0.3 },
  { id: 'caste', t: 'Caste Census Bill', min: 'Home Affairs', d: 'Count every caste in the next census.', pos: [-0.3, -0.3, 0], ovr: { bnp: 2, rdp: -1 }, fx: 'farm+3 work+3 biz-2 old-3 pop+4 stab-2 @savitri+20' },
  { id: 'bonds', t: 'Election Funding Transparency Bill', min: 'Law', d: 'Publish every political donation above \u20b920,000.', pos: [0, -0.2, 0], ovr: { rdp: -1, dsk: -1 }, fx: 'free+4 mid+4 old-10 biz-3 ref+5 @dubey-15' },
  { id: 'sez', t: 'Special Economic Zones Bill', min: 'Commerce', d: 'Tax-free export zones on the coasts.', pos: [0.7, 0, 0.2], fx: 'biz+6 farm-3 ref+3', per: 'gdp+0.05 unemp-0.04' }
];

// Constitutional amendments: two-thirds of those present in both Houses (and a majority of the whole House).
// fed: also needs ratification by 7 of 13 state assemblies. basic: risk the Supreme Court strikes it down.
export const AMENDS = [
  { id: 'a_women', t: 'Women\u2019s Reservation Amendment', d: 'A third of all legislative seats reserved for women.', pos: [0, -0.3, 0], ovr: { rdp: 1, ksd: 0, oth: 1 }, fed: 1, basic: 0, fx: 'mid+5 youth+4 ref+4 old-3' },
  { id: 'a_sim', t: 'Simultaneous Elections Amendment', d: 'One date for national and state elections, every five years.', pos: [0.2, 0.2, 0.8], ovr: { dsk: -2, lm: -1 }, fed: 1, basic: 0.3, fx: 'stab+3 free-3 tr.dsk-10' },
  { id: 'a_gst', t: 'Unified Goods and Services Tax Amendment', d: 'Replace seventeen state and central taxes with one.', pos: [0.6, 0, 0.6], ovr: { dsk: -1 }, fed: 1, basic: 0, fx: 'biz+6 farm-2 ref+4', per: 'gdp+0.08', cost: -0.15 },
  { id: 'a_307', t: 'Repeal of Article 307', d: 'End Himavat\u2019s special status and fully integrate it.', pos: [0, 0.6, 1], ovr: { rdp: 2, hpf: -2, lm: -2, dsk: -2 }, fed: 0, basic: 0.5, fx: 'him+40 stab-5 min-6 old+4 +repeal307' },
  { id: 'a_accord', t: 'Himavat Autonomy Accord', d: 'Entrench Himavat\u2019s self-government and its own police.', pos: [0, -0.3, -0.9], req: 'him_talks', ovr: { rdp: -2, hpf: 2 }, fed: 0, basic: 0, fx: 'him-30 stab+4 old-3 +accord' },
  { id: 'a_njac', t: 'Judicial Appointments Amendment', d: 'A government-led commission appoints the judges.', pos: [0, 0, 0.7], fed: 1, basic: 0.7, fx: 'free-3 @cj-30 +court_packed' },
  { id: 'a_work', t: 'Right to Work Amendment', d: 'Make employment a fundamental right.', pos: [-0.7, 0, 0.1], ovr: { lm: 2 }, fed: 0, basic: 0, fx: 'work+6 farm+4 biz-5 pop+5', cost: 0.2 },
  { id: 'a_term', t: 'Prime Ministerial Term Limit Amendment', d: 'No Prime Minister may serve more than two terms.', pos: [0, -0.2, -0.2], fed: 0, basic: 0, fx: 'free+6 mid+3 old-6 +term_limit' },
  { id: 'a_emerg', t: 'Emergency Powers Amendment', d: 'Let the Cabinet declare an emergency without parliamentary approval.', pos: [0.2, 0.4, 1], ovr: { lm: -2, dsk: -2 }, fed: 0, basic: 0.9, fx: 'free-15 stab+4 +emerg_powers' },
  { id: 'a_vote16', t: 'Voting Age Amendment', d: 'Lower the voting age to sixteen.', pos: [0, -0.4, 0], fed: 1, basic: 0, fx: 'youth+8 old-2' }
];
