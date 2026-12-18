// Economic desk: the once-a-session policy meeting (kind 'econpol') and state-driven economic events (kind 'ecoevent').
import * as E from './engine.js';
import { CHARS } from './world.js';
import { governor, fmtL, fmtCr, fiscal, RATINGS, AGENCY, rnd, GDP0 } from './econ.js';

const r1 = v => Math.round(v * 10) / 10;
const sp = (G, k) => E.speakerId(G, k);
const ps = G => G.flags.neha_gone ? 'desai' : 'neha'; // who speaks as Principal Secretary in reactions
const relWord = v => v >= 40 ? 'Warm' : v >= 15 ? 'Cordial' : v > -15 ? 'Correct' : v > -40 ? 'Cool' : 'Hostile';
const sc = G => G.econ.gdp / GDP0;
const npa = G => r1((100 - G.econ.bank) / 6);
const pctRev = G => { const l = G.econ.last; return l ? Math.round(l.interest / l.revT * 100) : 40; };
const other = (G, a, b) => sp(G, 'fin') === a ? b : a;

/* ---------- policy meetings ---------- */
export const TOPICS = {
  rates(G) {
    const e = G.econ, m = G.m, gov = governor(G), F = sp(G, 'fin'), rel = G.rel.iyer || 0;
    const first = !e.ms.metIyer;
    const figs = [['Repo rate', e.repo.toFixed(2) + '%'], ['Inflation', m.inf + '%'], ['Growth', m.gdp + '%'], ['Governor', relWord(rel)]];
    if (gov === 'venu') {
      return {
        title: 'The Acting Governor', place: 'Reserve Bank of Avanti, Saagarpur', bg: 'bank', figs: figs.slice(0, 3), lines: [
          [null, 'Iyer\u2019s chair is occupied by her former deputy, who stands up when you enter and stays standing until you sit.'],
          [gov, `Prime Minister. The Bank stands ready to support the government\u2019s priorities. Inflation is ${m.inf}%, which is, ah, a concern. But the Bank is flexible.`],
          [F, `The bond market has noticed how flexible, Governor. Ten-year yields are at ${e.yld.toFixed(2)}%.`],
          ['neha', `Dr. Iyer is lecturing at the university in Saagarpur, sir. She has not said a word about you in public. Yet.`]
        ], choices: [
          { text: '"Then be flexible. Cut again."', fx: 'biz+2 eco.cred-5', ask: 'force', note: 'He will cut. Markets will price in more inflation.', res: () => [[gov, 'Of course, Prime Minister. I will draft the statement myself.']] },
          { text: '"Run the Bank as she would have. I will not call again."', fx: 'eco.cred+6 ref+2', ask: 'free', res: () => [[gov, 'I... yes. Thank you, Prime Minister. I will try.']] },
          { text: '"Get me Meenakshi Iyer on the phone."', fx: 'pc-1 ref+3 biz+1', note: 'Ask her to come back. She may refuse.', res: g => (g.rel.iyer || 0) > -70 ? [['neha', 'She took the call. She listened for four minutes. Then she said: "My terms are in writing. Read them."'], [null, 'Her terms are simple. No calls. No speeches about cheap money. She is back by Monday.']] : [['neha', 'She took the call, sir. She said no, politely, and then she said it again less politely.']], after: g => { if ((g.rel.iyer || 0) > -70) { delete g.flags.eco_iyer_out; g.rel.iyer = 10; g.econ.cred = Math.min(100, g.econ.cred + 18); E.addNews(g, 'Iyer returns to the Reserve Bank', 'The former Governor accepted the Prime Minister\u2019s invitation "on conditions he has accepted in writing". Bond yields fell sharply.', 3); E.log(g, 'Meenakshi Iyer returned as Governor of the Reserve Bank.'); } } }
        ]
      };
    }
    const view = m.inf > 6.5 ? 'Prices are running ahead of wages. If I cut now, the vegetable sellers will know before the bond traders do.'
      : m.inf < 4.3 && m.gdp < 6 ? 'Inflation is under control and growth is soft. I can see the case for easing. I can also see the case for patience.'
        : m.gdp < 5 ? `Growth at ${m.gdp}% worries me too. But I will not buy one quarter of growth with a year of inflation.`
          : 'The economy is doing roughly what it should. I see no reason to be clever.';
    const fin = F === 'leela' ? `Governor, the deficit is ${e.last.defPct}%. We cannot cut spending and you will not cut rates. One of us has to blink.`
      : F === 'goenka' ? 'Industry is asking for cheaper credit, Prime Minister. Loudly. Some of them are the party\u2019s friends.'
        : F === 'pal' ? 'Every point on that rate is a farmer\u2019s loan he cannot repay. Ask her for a cut, Prime Minister.'
          : `Every quarter point costs us ${fmtCr(e.debt * 0.0025)} a year in interest on our own debt.`;
    const lines = first ? [
      [null, 'The Governor\u2019s office looks over Saagarpur harbour. Dr. Iyer pours the tea herself and slides a single chart across the table.'],
      [gov, `Congratulations, Prime Minister. Inflation is ${m.inf}%, the repo rate is ${e.repo.toFixed(2)}%, and I intend to keep both numbers boring.`],
      [gov, 'Your predecessor called me every week. I let it go to voicemail. I tell you so that we understand each other.'],
      [F, `The government only wants to know where rates are heading, Governor. Every quarter point is ${fmtCr(e.debt * 0.0025)} a year in interest.`],
      [gov, view]
    ] : [
      [null, rel <= -20 ? 'Another meeting, another chart. Dr. Iyer does not offer you a second cup.' : rel >= 30 ? 'Another meeting, another chart. Dr. Iyer has remembered that you take your tea without sugar.' : 'Another meeting, another chart. The lines on it have moved.'],
      [gov, `Inflation is ${m.inf}%. Growth is ${m.gdp}%. The repo rate stands at ${e.repo.toFixed(2)}%.`],
      [gov, view],
      [F, fin]
    ];
    const agree = (m.inf < 6.5 && rel >= 5) || (m.inf < 5 && rel >= -15);
    const choices = [
      { text: '"Cut rates, Governor. Growth pays for everything else."', fx: 'biz+1', note: `She decides. Your standing with her: ${relWord(rel)}.`, ask: agree ? 'cut' : 'cut_refused', res: () => agree ? [[gov, 'A quarter point beyond what I had planned. Do not mistake it for a habit.']] : [[gov, `With inflation at ${m.inf}%? No. You may tell the press I was difficult. I usually am.`]], resFx: agree ? '@iyer-3 biz+1' : '@iyer-4 biz-1' },
      { text: '"The Bank is independent. Decide as you see fit, and I will defend you."', fx: '@iyer+10 ref+2 eco.cred+4', ask: 'free', res: () => rel >= 20 ? [[gov, 'Then I shall try to deserve it.']] : [[gov, 'Prime Ministers have said that before. One or two of them even meant it.']] }
    ];
    if (m.inf > 6) choices.push({ text: '"Raise rates if you must. I will take the heat for dearer loans."', fx: '@iyer+6 mid+2 biz-3 eco.cred+3', ask: 'hike', res: () => [[gov, 'That is the first time a Prime Minister has said that to me. I will remember it.']] });
    else choices.push({
      text: '"I will say it in public: this government wants cheaper money."', fx: 'pc-1 @iyer-18 eco.cred-6 biz+3 free-1', ask: 'force', note: 'A cut is certain. So is a fight.',
      res: () => rel - 18 < -30 ? [[gov, 'Then you want a different Governor. You will have my letter by this evening.'], [null, 'She stands, collects her chart, and leaves you alone with the tea.']] : [[gov, 'You will have your cut. You will also have my dissent in the minutes. They are published.']],
      after: g => { if ((g.rel.iyer || 0) < -30) { g.flags.eco_iyer_out = 1; g.econ.cred = Math.max(0, g.econ.cred - 20); E.addNews(g, 'Reserve Bank Governor Iyer resigns', 'In a two-line letter, Meenakshi Iyer cited "differences on the independence of the Bank". The rupee fell at the open; her deputy takes charge.', 4); E.log(g, 'Meenakshi Iyer resigned as Governor of the Reserve Bank.'); } }
    });
    return { title: first ? 'Tea with the Governor' : 'The Monetary Policy Meeting', place: 'Reserve Bank of Avanti, Saagarpur', bg: 'bank', figs, lines, choices, after: g => { g.econ.ms.metIyer = 1; } };
  },

  disinvest(G) {
    const e = G.econ, F = sp(G, 'fin'), k = (e.ms.dis || 0) % 3;
    const [firm, what, plant] = [['Avanti Petroleum Corporation', 'refineries', 'Konkan refinery'], ['the National Steel Authority', 'steel mills', 'Dandakaranya works'], ['Avanti Air', 'an airline', 'maintenance hangars']][k];
    const big = r1(1.5 * sc(G)), small = r1(0.5 * sc(G));
    return {
      title: 'The Family Silver', place: 'North Block, Ministry of Finance', bg: 'office',
      figs: [['Treasury', '\u20b9' + G.m.treas.toFixed(1) + ' L Cr'], ['Controlling stake', '+' + fmtL(big)], ['A tenth', '+' + fmtL(small)]],
      lines: [
        [F, `${firm[0].toUpperCase() + firm.slice(1)} is worth ${fmtL(big * 3)} on the Saagarpur exchange. It pays us a dividend I could post in an envelope.`],
        [F, F === 'pal' ? 'I have been asked to present this, Prime Minister. I have not been asked to like it.' : `Sell a controlling stake and the treasury gets ${fmtL(big)}. List a tenth of it and we get ${fmtL(small)}.`],
        ['neha', `The union at the ${plant} has printed its banners already, sir. ${F === 'pal' ? 'Raghunath Yadav' : 'Sudhir Pal'} has agreed to address them.`],
        ['neha', `The treasury holds \u20b9${G.m.treas.toFixed(1)} lakh crore. ${G.m.treas < 1 ? 'That is not a cushion. It is a bedsheet.' : 'Comfortable, for now.'}`]
      ],
      choices: [
        { text: `"Sell the controlling stake. The state should not be running ${what}."`, fx: `treas+${big} biz+5 work-5 pop-4 ref+4 eco.fdi+2 eco.pot+0.05`, news: { h: `Government sells control of ${firm}`, l: `The sale raised ${fmtL(big)}. Unions called a one-day strike.` }, re: [{ sp: F, text: F === 'pal' ? 'Then I will sign it, Prime Minister. I will not be at the ceremony.' : 'The bankers will be in my office by lunch. The union will be outside it by tea.' }] },
        { text: '"List a tenth. Let the market tell us what it is worth."', fx: `treas+${small} biz+2 work-1`, news: { h: `${firm[0].toUpperCase() + firm.slice(1)} shares listed`, l: `A tenth of the company sold for ${fmtL(small)}.` }, re: [{ sp: F, text: 'A tenth. Enough to learn the price, not enough to lose the company. Cautious, Prime Minister.' }] },
        { text: '"It stays public. Profit is not its only job."', fx: 'work+3 pop+3 ref-3 biz-2', re: [{ sp: ps(G), text: `The union at the ${plant} has taken its banners down, sir. Folded, not thrown away.` }] }
      ],
      after: g => { g.econ.ms.dis = (g.econ.ms.dis || 0) + 1; }
    };
  },

  trade(G) {
    const e = G.econ, X = sp(G, 'ext'), F = sp(G, 'fin');
    if ((e.ms.trade || 0) % 2 === 0) return {
      title: 'An Offer from the Concord', place: 'South Block, External Affairs', bg: 'office',
      figs: [['Foreign investment', '$' + e.fdi + ' bn a year'], ['Concord', G.foreign.cc > 20 ? 'Friendly' : 'Wary'], ['Hanlong', G.foreign.hl > 10 ? 'Friendly' : G.foreign.hl > -20 ? 'Wary' : 'Hostile']],
      lines: [
        [X, 'The Concord has sent its final text. Tariffs on our textiles and software fall to zero. In return they want our markets open to their cars, their wine and their dairy.'],
        ['mahender', 'Dairy? Every second family in Panchnad keeps a buffalo, Prime Minister. Their milk against ours is a massacre.'],
        [F, `Their investors are waiting on this. $${e.fdi} billion came in last year. Their chambers of commerce say they could add a third.`],
        [X, 'Hanlong will read it as a choice of sides. It is one.']
      ],
      choices: [
        { text: '"Sign it. All of it. We cannot grow behind a wall."', fx: 'cc+12 hl-6 biz+5 farm-5 tr.ksd-6 eco.fdi+6 eco.mfg+0.3', news: { h: 'Avanti signs Concord trade pact', l: 'Exporters cheered. Dairy farmers blocked the Panchnad highway.' }, re: [{ sp: 'mahender', text: 'Then you will explain it in Panchnad yourself, Prime Minister. I will not be standing next to you.' }] },
        { text: '"Sign, but dairy and grain stay out."', fx: 'cc+5 biz+2 eco.fdi+3 eco.mfg+0.1 farm+1', news: { h: 'A trade deal, with the farms fenced off', l: 'The Concord accepted the exclusions "with regret".' }, re: [{ sp: 'mahender', text: 'The buffaloes of Panchnad thank you, Prime Minister. So do I, though I will deny it at home.' }] },
        { text: '"Walk away. We will not trade our farmers for their cars."', fx: 'farm+3 work+2 biz-3 cc-6 tr.ksd+4', re: [{ sp: X, text: 'I will tell the Concord. They will say they are disappointed, which in their language means angry.' }] }
      ],
      after: g => { g.econ.ms.trade = (g.econ.ms.trade || 0) + 1; }
    };
    return {
      title: 'Factories from Hanlong', place: 'Prime Minister\u2019s Office', bg: 'office',
      figs: [['Foreign investment', '$' + e.fdi + ' bn a year'], ['Manufacturing growth', e.sg.mfg + '%'], ['Unemployment', G.m.unemp + '%']],
      lines: [
        [null, 'Ambassador Wei arrives with an architect\u2019s model of a factory, under glass, and sets it on your desk as if it were already built.'],
        ['wei', 'Hanxin Electronics will build three plants in Dandakaranya. Two hundred thousand jobs. All we ask is a fair welcome.'],
        [X, 'And a waiver on security screening for their telecom equipment, which is not in the press release.'],
        ['neha', 'The Defence Ministry is more than nervous, sir. The Herald is already asking who wrote the waiver.']
      ],
      choices: [
        { text: '"Avanti welcomes Hanxin. Build the plants."', fx: 'hl+12 cc-8 eco.fdi+8 eco.mfg+0.4 eco.jobs+4 old-2 st.dan+2', news: { h: 'Hanlong giant to build three plants in Dandakaranya', l: 'Two lakh jobs promised. The Concord embassy said it was "studying the details".' }, re: [{ sp: 'wei', text: 'A wise decision, Prime Minister. Hanlong remembers its friends.' }, { sp: ps(G), text: 'The Defence Ministry has asked to put its objection in writing, sir. The objection, not the decision.' }] },
        { text: '"With local partners, and with full screening."', fx: 'hl+3 eco.fdi+3 eco.mfg+0.15', re: [{ sp: 'wei', text: 'Screening. Of course. We will be screened, and we will be patient.' }, { sp: null, text: 'He lifts the model from your desk and hands it to an aide, carefully, as if it might still be built.' }] },
        { text: '"Thank the Ambassador. The answer is no."', fx: 'hl-10 cc+6 old+3 biz-2', re: [{ sp: 'wei', text: 'I will convey your answer to Hanlong, Prime Minister. Exactly as you gave it.' }, { sp: null, text: 'He leaves the glass case on your desk. Nobody comes back for it.' }] }
      ],
      after: g => { g.econ.ms.trade = (g.econ.ms.trade || 0) + 1; }
    };
  },

  stimulus(G) {
    const e = G.econ, F = sp(G, 'fin'), P = other(G, 'pal', 'yadav'), m = G.m;
    return {
      title: 'The Slowdown', place: 'North Block, Ministry of Finance', bg: 'office',
      figs: [['Growth', m.gdp + '%'], ['Jobs last session', Math.round(e.jobs) + ' lakh'], ['Deficit', e.last.defPct + '% of GDP'], ['Rating', RATINGS[e.rating] + ', ' + e.outlook]],
      lines: [
        [F, `Growth is ${m.gdp}%. ${Math.round(e.jobs)} lakh jobs were created last session, against forty lakh young people looking for one.`],
        ['neha', 'Contractors have stopped work on the Saagarpur Expressway in three districts. The Herald counted the idle cranes and printed the number.'],
        [F, `I can find ${fmtL(1.5 * sc(G))} for a stimulus. It would all be borrowed. ${AGENCY} has us at ${RATINGS[e.rating]}, outlook ${e.outlook}.`],
        [P, 'Build roads if you like. Put money in people\u2019s pockets and they will build their own.']
      ],
      choices: [
        { text: '"Build. Highways, rail, ports. Start this month."', fx: 'eco.debt+1.5 eco.stim+3 biz+3 work+3 eco.rating-1', note: `Borrow ${fmtL(1.5 * sc(G))}. Growth for about three sessions.`, news: { h: 'Kashyap unveils infrastructure stimulus', l: `${fmtL(1.5 * sc(G))} for roads, rail and ports. The bond market winced.` }, re: [{ sp: F, text: 'Then I will find the money and you will find the cranes. Someone tell the Herald to count them again next month.' }] },
        { text: '"Put cash in people\u2019s hands."', fx: 'eco.debt+1 work+4 farm+4 pop+4 eco.pov-0.8 eco.svc+0.4 inf+0.2 eco.rating-1', note: `Borrow ${fmtL(1 * sc(G))}. Quick relief, some inflation.`, news: { h: 'Cash transfers to 10 crore households', l: 'Shops in Purvanchal reported their best week in a year.' }, re: [{ sp: P, text: P === 'pal' ? 'Now you sound like a Prime Minister of the poor. Keep practising.' : 'The heartland will feel that by Diwali, Prime Minister. They will remember who sent it.' }] },
        { text: `"Hold the line. The deficit is already ${e.last.defPct}%."`, fx: 'ref+3 eco.rating+2 work-2 biz-1', re: [{ sp: F, text: 'The agencies will approve, Prime Minister. The forty lakh will not, and there are more of them.' }] }
      ]
    };
  },

  mfg(G) {
    const e = G.econ, F = sp(G, 'fin'), s = e.sec, share = Math.round(s.mfg / e.gdp * 100);
    const cost = r1(0.05 * 3 * sc(G));
    return {
      title: 'Made in Avanti', place: 'Prime Minister\u2019s Office', bg: 'office',
      figs: [['Manufacturing', share + '% of GDP'], ['Growing at', e.sg.mfg + '%'], ['Corporate tax', e.tax.corp + '%']],
      lines: [
        [F, `Manufacturing grew ${e.sg.mfg}% last session. It is ${share}% of the economy. In Hanlong it is nearly twice that.`],
        ['mehra', 'Give us the incentives, Prime Minister, and the Mehra Group will build the first chip plant on the Konkan coast. Land, power, and a little patience from the tax man.'],
        ['neha', 'The coastal villages marked for the zone have held two meetings already, sir. Neither was friendly.']
      ],
      choices: [
        { text: '"A national incentive scheme. Every factory that hires, we pay."', fx: 'bud.ind+1 biz+4 youth+2 eco.fdi+3 @mehra+8', note: `Industrial incentives up one step: about ${fmtL(cost)} a year.`, re: [{ sp: 'mehra', text: 'Then the foundation stone will have your name on it, Prime Minister. The cheque will have mine.' }] },
        { text: '"Export zones on the coast. Fast land, fast permits."', fx: 'eco.mfg+0.3 st.kon+2 farm-3 eco.fdi+2 @mehra+4 biz+2', re: [{ sp: 'mehra', text: 'Fast land. Music, Prime Minister.' }, { sp: ps(G), text: 'The coastal villages will call a third meeting, sir. I would not expect it to be friendlier.' }] },
        { text: '"Skills, not subsidies. Train the workers and the factories will come."', fx: 'eco.debt+0.3 youth+4 eco.jobs+2 @mehra-5 ref+2', re: [{ sp: 'mehra', text: 'Workers without factories, Prime Minister, are just very well trained unemployed.' }] }
      ]
    };
  },

  banks(G) {
    const e = G.econ, gov = governor(G), F = sp(G, 'fin'), n = npa(G);
    return {
      title: 'Bad Loans', place: 'Reserve Bank of Avanti, Saagarpur', bg: 'bank',
      figs: [['Bad loans', n + '% of lending'], ['Bank health', Math.round(e.bank) + ' / 100'], ['Repo rate', e.repo.toFixed(2) + '%']],
      lines: [
        [gov, `Bad loans are ${n}% of everything our banks have lent. ${n > 7 ? 'That is not a number, Prime Minister. It is a warning.' : 'Manageable, if we act before it is not.'}`],
        [F, 'Half of it is owed by ten industrial families. You have met most of them at weddings.'],
        [gov, 'I can make the banks admit their losses. Someone will have to fill the hole they leave.']
      ],
      choices: [
        { text: '"The state recapitalises its banks. Clean them, then let them lend."', fx: 'eco.debt+1.2 eco.bank+15 biz+3 mid+1', note: `Borrow ${fmtL(1.2 * sc(G))}.`, re: [{ sp: gov, text: gov === 'iyer' ? 'Clean first, then lend. In that order, Prime Minister, or we will be back in this room in three years.' : 'An excellent decision, Prime Minister. The banks will be most grateful.' }] },
        { text: '"A bad bank. Move the rotten loans out and chase the families."', fx: 'eco.debt+0.5 eco.bank+10 ref+3 @mehra-6 @iyer+4', re: [{ sp: gov, text: gov === 'iyer' ? 'Chase them properly. Some of them will call you before they call their lawyers.' : 'The families will telephone, Prime Minister. I will refer them to you.' }, { sp: F, text: 'Two wedding invitations have already been withdrawn. I will try to bear it.' }] },
        { text: '"Give the banks time. Do not force the losses into the open."', fx: 'eco.bank-6 biz+2 @iyer-8 old+2', re: [{ sp: gov, text: gov === 'iyer' ? 'Time is what bad loans like best, Prime Minister. They grow in it.' : 'Of course. The Bank will be patient.' }] }
      ]
    };
  },

  gst(G) {
    const e = G.econ, F = sp(G, 'fin'), pt = fiscal(G).rev.gst * 3 / e.tax.gst;
    return {
      title: 'The GST Council', place: 'Vigyan Sabha, Indrapur', bg: 'hall',
      figs: [['GST rate', e.tax.gst + '%'], ['GST revenue', fmtL(fiscal(G).rev.gst * 3) + ' a year'], ['Inflation', G.m.inf + '%']],
      lines: [
        [null, 'Thirteen state finance ministers, one round table, and no agreement since breakfast.'],
        ['elango', 'Dakshina sends you a rupee in GST and gets back sixty paise. The heartland eats our taxes and lectures us on unity.'],
        [F, `The standard rate is ${e.tax.gst}%. Each point is worth ${fmtCr(pt)} a year.`],
        ['neha', 'Small traders want fewer slabs. The states want more money. The voters want lower prices. Pick two, sir.']
      ],
      choices: [
        { text: '"Raise the standard rate by two points."', fx: 'eco.gst+2 mid-3 work-2 eco.rating+1', note: `GST ${e.tax.gst}% to ${Math.min(24, e.tax.gst + 2)}%: about +${fmtCr(pt * 2)} a year.`, re: [{ sp: 'elango', text: 'Two more points of our money to Indrapur. Dakshina will be delighted.' }, { sp: null, text: 'Around the table, thirteen finance ministers write down the same number.' }] },
        { text: '"Fewer slabs, simpler forms. And Dakshina gets a bigger share."', fx: `biz+3 ref+2 eco.svc+0.25 treas-${r1(0.2 * sc(G))} tr.dsk+3 @elango+6`, re: [{ sp: 'elango', text: 'A bigger share. I will measure it to the paisa, Prime Minister, and so will my voters.' }] },
        { text: '"Cut it by two points. Let people keep their money."', fx: 'eco.gst-2 mid+3 work+3 biz+1 eco.rating-1', note: `GST ${e.tax.gst}% to ${Math.max(12, e.tax.gst - 2)}%: about \u2212${fmtCr(pt * 2)} a year.`, re: [{ sp: F, text: 'The traders will cheer. I will be the one explaining the hole in March.' }] }
      ]
    };
  },

  jobs(G) {
    const e = G.econ, F = sp(G, 'fin');
    return {
      title: 'Twelve Million a Year', place: 'Prime Minister\u2019s Residence', bg: 'home',
      figs: [['Unemployment', G.m.unemp + '%'], ['Jobs last session', Math.round(e.jobs) + ' lakh'], ['New workers', '40 lakh a session']],
      lines: [
        ['neha', 'The railway board advertised ninety thousand posts, sir. It received one crore and twenty lakh applications.'],
        [F, `Unemployment is ${G.m.unemp}%. Among graduates it is nearly double that.`],
        ['kabir', 'Papa, half my friends from college are preparing for government exams. For the fourth year. They ask me what you are going to do. I never know what to say.']
      ],
      choices: [
        { text: '"An apprenticeship guarantee. Every graduate, a year in a real workplace."', fx: 'eco.debt+0.5 youth+5 eco.jobs+5 biz+1 @kabir+5', re: [{ sp: 'kabir', text: 'A year in a real workplace. Okay, Papa. That I can tell them.' }] },
        { text: '"Back the industries that hire by the thousand: garments, leather, toys."', fx: 'eco.mfg+0.2 eco.jobs+3 biz+3 work-1', re: [{ sp: 'kabir', text: 'Garments and toys. My friends have engineering degrees, Papa. But fine. A job is a job.' }] },
        { text: '"Fill the vacant government posts. All of them."', fx: 'eco.debt+0.8 youth+4 eco.jobs+3 ref-2 eco.pot-0.03', re: [{ sp: 'kabir', text: 'They will all apply, Papa. Every single one of them. You know that, right?' }, { sp: F, text: 'And they will all be on the payroll for thirty years.' }] }
      ]
    };
  },

  fuel(G) {
    const e = G.econ, F = sp(G, 'fin'), step = fiscal(G).rev.fuel * 3 / e.tax.fuel * 4;
    return {
      title: 'At the Pump', place: 'Prime Minister\u2019s Residence', bg: 'home',
      figs: [['Crude oil', '$' + Math.round(e.oil) + ' a barrel'], ['Excise', '\u20b9' + e.tax.fuel + ' a litre'], ['Inflation', G.m.inf + '%']],
      lines: [
        [F, `Crude is at $${Math.round(e.oil)} a barrel. ${e.oil > 95 ? 'Petrol is at a record.' : 'Pump prices are steady, for now.'} We take \u20b9${e.tax.fuel} a litre in excise.`],
        ['nandini', 'Arvind, our driver asked me today if petrol will come down before his daughter\u2019s wedding. I said I would ask you. So I am asking.'],
        [F, `Every four rupees of excise is ${fmtCr(step)} a year to the treasury.`]
      ],
      choices: [
        { text: '"Cut the excise by four rupees."', fx: 'eco.fuel-4 mid+3 farm+3 work+2 @nandini+3', note: `About \u2212${fmtCr(step)} a year. Prices ease.`, re: [{ sp: 'nandini', text: 'I will tell him. He will tell the whole street that he asked the Prime Minister himself.' }] },
        { text: '"Hold it where it is."', fx: 'ref+1', re: [{ sp: 'nandini', text: 'Then I will tell him to keep saving.' }] },
        { text: '"Raise it by four. We need the money more than they need cheap petrol."', fx: 'eco.fuel+4 mid-3 farm-2 eco.rating+1 @nandini-3', note: `About +${fmtCr(step)} a year. Prices rise.`, re: [{ sp: 'nandini', text: 'Then you tell him, Arvind. He drives you every morning.' }] }
      ]
    };
  },

  farmcredit(G) {
    const e = G.econ, F = sp(G, 'fin');
    return {
      title: 'Debt in the Fields', place: 'Kisan Bhawan, Panchnad', bg: 'field',
      figs: [['Farm output', (e.sg.agri >= 0 ? '+' : '') + e.sg.agri + '%'], ['Farmers', Math.round(G.blocs.farm) + '% approve'], ['Repo rate', e.repo.toFixed(2) + '%']],
      lines: [
        ['mahender', `Farm output grew ${e.sg.agri}% last session. ${e.rain < -2 ? 'The rains failed. ' : ''}A tractor loan costs ${(e.repo + 5).toFixed(1)}%. My people borrow from moneylenders at thirty.`],
        [F, `A full loan waiver would cost ${fmtL(1.5 * sc(G))}. The agencies would notice. So would every other state.`],
        ['neha', 'The KSD has called a farmers\u2019 convention in Panchnad next month, sir. They have booked the big ground.']
      ],
      choices: [
        { text: '"Cheap credit through the co-operative banks. Seven percent, guaranteed."', fx: 'eco.debt+0.4 farm+5 tr.ksd+5 eco.agri+0.3 @mahender+5', re: [{ sp: 'mahender', text: 'Seven percent. The moneylenders of Panchnad will have a bad year. I will not weep for them.' }] },
        { text: '"Fix crop insurance so it pays out in weeks, not years."', fx: 'eco.debt+0.2 farm+3 eco.agri+0.2 ref+2', re: [{ sp: 'mahender', text: 'Weeks, not years. I will believe it when the first cheque comes before the next harvest.' }] },
        { text: '"The Centre cannot carry every loan in Avanti."', fx: 'biz+1 farm-3 tr.ksd-5 @mahender-5', re: [{ sp: 'mahender', text: 'Then the KSD will carry the convention, Prime Minister. The big ground is already booked.' }] }
      ]
    };
  },

  inflation(G) {
    const e = G.econ, gov = governor(G), F = sp(G, 'fin'), P = other(G, 'pal', 'yadav');
    return {
      title: 'The Price of Everything', place: 'North Block, Ministry of Finance', bg: 'office',
      figs: [['Inflation', G.m.inf + '%'], ['Repo rate', e.repo.toFixed(2) + '%'], ['Crude', '$' + Math.round(e.oil)]],
      lines: [
        [null, `Inflation is ${G.m.inf}%. In Indrapur, tomatoes are being sold by the piece.`],
        [F, 'Food is the worst of it. Fuel next. Rent after that.'],
        [gov, 'I can raise rates, Prime Minister. It works. Slowly, and painfully.'],
        [P, 'Raid the hoarders! Fill the jails and empty the godowns!']
      ],
      choices: [
        { text: '"Raid the hoarders and ban grain exports."', fx: 'eco.inf-0.4 mid+3 farm-4 biz-2 free-1', re: [{ sp: P, text: P === 'pal' ? 'Finally. Open the godowns and let the cameras in.' : 'Good. The heartland wants to see somebody in handcuffs.' }] },
        { text: '"Cut import duties on food and oil."', fx: 'eco.inf-0.3 biz-1 farm-2 eco.res-10', re: [{ sp: F, text: 'Cheaper oil, cheaper dal, fewer dollars in the vault. I will tell the Bank before it reads it in the papers.' }] },
        { text: '"Governor, raise rates. You have my support."', fx: '@iyer+6 biz-3 mid+1 eco.cred+3', ask: 'hike', re: [{ sp: gov, text: gov === 'iyer' ? 'Thank you, Prime Minister. It will hurt, and you will be blamed. I will make sure it works.' : 'If the Prime Minister wishes it. Yes. Of course.' }] }
      ]
    };
  },

  austerity(G) {
    const e = G.econ, F = sp(G, 'fin'), f = fiscal(G);
    return {
      title: 'The Agencies Are Watching', place: 'North Block, Ministry of Finance', bg: 'office',
      figs: [['Rating', RATINGS[e.rating] + ', ' + e.outlook], ['Debt', Math.round(f.debtPct) + '% of GDP'], ['Interest', pctRev(G) + '% of revenue']],
      lines: [
        [F, `${AGENCY} has us at ${RATINGS[e.rating]}, outlook ${e.outlook}. Debt is ${Math.round(f.debtPct)}% of GDP. Interest eats ${pctRev(G)} paise of every rupee we collect.`],
        ['neha', 'Their analysts land in Indrapur on Tuesday. They have asked to see you, sir, not the Finance Minister.'],
        [F, 'We can cut, we can sell, or we can smile at them. Smiling is the cheapest option this year.']
      ],
      choices: [
        { text: '"Cut. Welfare and subsidies, one step each."', fx: 'bud.wel-1 bud.sub-1 eco.rating+5 pop-4 work-3 farm-2 ref+3', note: 'Both spending lines fall by one step until the next budget.', re: [{ sp: F, text: F === 'pal' ? 'You will have it, Prime Minister. You will not have my face at the announcement.' : 'The analysts will be pleased on Tuesday. The Populists will be on the street by Wednesday.' }] },
        { text: '"Sell assets and show them the cheque."', fx: `treas+${r1(0.8 * sc(G))} eco.rating+2 work-2 biz+2`, re: [{ sp: F, text: 'A cheque is the only thing they read twice, Prime Minister.' }] },
        { text: '"Smile at them."', fx: 'eco.rating-1 biz-1', re: [{ sp: F, text: 'I will order the good biscuits. It is the one thing in this budget I can still afford.' }] }
      ]
    };
  }
};

export function pickTopic(G) {
  if (G.turn === 1) return 'rates';
  const e = G.econ, m = G.m, f = fiscal(G), u = e.used, t = G.turn;
  const S = {
    rates: 3.5 + (m.inf > 6.5 || m.gdp < 5 ? 2.5 : 0),
    inflation: m.inf >= 7 ? 9 : 0,
    austerity: e.outlook === 'negative' || f.debtPct > 68 || f.defPct > 6.5 ? 8 : 0,
    disinvest: G.m.treas < 1.5 ? 5 : 2.5,
    stimulus: m.gdp < 5.5 ? 7 : 2,
    trade: 3 + (e.fdi < 45 ? 2 : 0),
    mfg: 3 + (m.unemp > 8.5 ? 2 : 0),
    banks: e.bank < 50 ? 7 : 1.5,
    gst: 0, // the GST Council now meets on its own desk item (gstc.js)
    jobs: m.unemp > 8.5 ? 6 : 1.5,
    fuel: e.oil > 95 ? 7 : 1.5,
    farmcredit: G.blocs.farm < 42 ? 5 : 1.5
  };
  const ag = (G.ag || []).join(' ');
  if (/\b(iyer|reserves|bonds)\b/.test(ag)) S.rates = S.inflation = 0;
  if (G.rbi && t % 3 === 0) S.rates = 0; // the Governor's own meeting (rbi.js) covers rates this session
  if (/\boil\b/.test(ag)) S.fuel = 0;
  if (/\bbank\b/.test(ag)) S.banks = 0;
  if (/drought/.test(ag)) S.farmcredit = 0;
  let best = 'disinvest', bs = -1;
  for (const [k, v] of Object.entries(S)) {
    if (v <= 0) continue;
    const gap = u[k] ? t - u[k] : 99;
    if (gap < (k === 'rates' ? 3 : 4)) continue;
    const s = v + rnd(G, k.length * 7 + k.charCodeAt(0)) * 2.5 + Math.min(gap, 8) * 0.25;
    if (s > bs) { bs = s; best = k; }
  }
  return best;
}

/* ---------- economic events (memos) ---------- */
export const EVENTS = {
  rupee(G) {
    const e = G.econ, gov = governor(G), h = e.hist, past = h[Math.max(0, h.length - 4)];
    const drop = r1((e.rupee / past.rupee - 1) * 100);
    return {
      title: 'The Rupee Falls', from: 'Governor, Reserve Bank', sp: gov,
      paras: [`The rupee closed at \u20b9${e.rupee.toFixed(1)} to the dollar today, ${drop > 0 ? drop + '% weaker than a year ago' : 'and falling'}. Importers are hoarding dollars and the oil companies are buying ahead.`, `The Reserve Bank holds $${e.res} billion. It can defend the currency for a while. It cannot defend it for ever.`],
      figs: [['Rupee', '\u20b9' + e.rupee.toFixed(1) + ' / $'], ['Reserves', '$' + e.res + ' bn'], ['Rating', RATINGS[e.rating]], ['Inflation', G.m.inf + '%']],
      choices: [
        { text: 'Spend the reserves. Hold the line at any price.', fx: 'eco.res-45 eco.rupee+3 biz+2', note: 'About $45 billion of reserves.', re: [{ sp: gov, text: 'We will hold the line, Prime Minister. Every dollar spent on it is a dollar we will not have next time.' }] },
        { text: 'An emergency rate rise. Make the rupee worth holding.', fx: 'eco.repo+0.75 eco.rupee+2 biz-3 mid-2', re: [{ sp: gov, text: gov === 'iyer' ? 'Done at nine tomorrow. The rupee will notice before the borrowers do.' : 'Yes, Prime Minister. At once.' }] },
        { text: 'Let it find its level. Exporters will thank us.', fx: 'eco.rupee-4 eco.inf+0.5 biz-2 eco.mfg+0.2', re: [{ sp: gov, text: 'As you wish. The exporters will send flowers. The oil companies will send invoices.' }] }
      ]
    };
  },
  bank(G) {
    const F = sp(G, 'fin');
    return {
      title: 'Run on Saagarpur Mercantile', from: 'Ministry of Finance', sp: F,
      paras: ['Queues formed outside Saagarpur Mercantile Bank at dawn. By noon it had stopped paying out. Two crore depositors, most of them in Konkan and Madhyadesh.', `Bad loans across the system stand at ${npa(G)}%. If Mercantile goes, three other mid-sized banks will have queues by Monday.`],
      figs: [['Bad loans', npa(G) + '%'], ['Bank health', Math.round(G.econ.bank) + ' / 100'], ['Treasury', '\u20b9' + G.m.treas.toFixed(1) + ' L Cr']],
      aside: 'N.S. Your sister-in-law banks with Mercantile. She has called twice.',
      choices: [
        { text: 'Guarantee every deposit and recapitalise the bank.', fx: 'eco.debt+1 eco.bank+12 mid+3 st.kon+1', note: `Borrow ${fmtL(1 * sc(G))}.`, re: [{ sp: F, text: 'The queues will be gone by tomorrow. So will a good deal of money.' }, { sp: null, text: 'Your sister-in-law calls a third time, to say thank you.' }] },
        { text: 'Fold it into the State Bank of Avanti by Monday.', fx: 'eco.bank+6 work-2 mid+1', re: [{ sp: F, text: 'The State Bank will grumble and swallow it. That is what it is for.' }] },
        { text: 'Let it fail. Banks must learn that someone pays.', fx: 'eco.bank-5 mid-6 stab-3 biz-3 ref+2', re: [{ sp: F, text: 'The lesson will be expensive, Prime Minister, and the people paying for it are not the ones who needed it.' }, { sp: null, text: 'Your sister-in-law does not call again.' }] }
      ]
    };
  },
  boom(G) {
    const e = G.econ, F = sp(G, 'fin'), w = r1(0.8 * sc(G));
    return {
      title: 'A Record on the Saagar 50', from: 'Ministry of Finance', sp: F,
      paras: [`The Saagar 50 closed at a record for the third day running. Growth is ${G.m.gdp}%, and tax receipts are ${fmtL(w)} ahead of the budget estimate.`, 'Every ministry in Indrapur has already written to ask for it.'],
      figs: [['Growth', G.m.gdp + '%'], ['Windfall', fmtL(w)], ['Debt', Math.round(fiscal(G).debtPct) + '% of GDP']],
      choices: [
        { text: 'Bank it. Pay down what we owe.', fx: `treas+${w} eco.rating+3 ref+2`, re: [{ sp: F, text: 'The agencies will like that. Nobody else will notice, which is the point.' }] },
        { text: 'A festival bonus for pensioners and workers.', fx: `treas+${r1(w * 0.4)} pop+3 work+3 farm+2`, re: [{ sp: F, text: 'A good Diwali, Prime Minister. Every ministry that wrote to me will now write again.' }] },
        { text: 'Cut the top income-tax rate by two points.', fx: `eco.inc-2 mid+5 biz+3 treas+${r1(w * 0.5)}`, re: [{ sp: F, text: 'The Saagar 50 will make it four records in a row. The Herald will ask who it was for.' }] }
      ]
    };
  },
  oil(G) {
    const e = G.econ, F = sp(G, 'fin');
    return {
      title: `Crude at $${Math.round(e.oil)}`, from: 'Ministry of Petroleum', sp: F,
      paras: ['Fighting in the oil states has closed a shipping lane, and the tankers bound for Avanti are waiting at anchor.', `We import four barrels in every five. Crude is at $${Math.round(e.oil)}, and every ten dollars adds about a quarter point to inflation.`],
      figs: [['Crude', '$' + Math.round(e.oil)], ['Fuel excise', '\u20b9' + e.tax.fuel + ' / litre'], ['Inflation', G.m.inf + '%'], ['Reserves', '$' + e.res + ' bn']],
      choices: [
        { text: 'Cut fuel excise by four rupees a litre.', fx: 'eco.fuel-4 mid+2 farm+2', note: 'Less revenue, gentler prices.', re: [{ sp: F, text: 'Gentler at the pump, harder in the books. I will find the difference somewhere.' }] },
        { text: 'Pass it on. The pumps charge what oil costs.', fx: 'mid-4 farm-3 work-2 eco.inf+0.4', re: [{ sp: F, text: 'Honest pricing, Prime Minister. The pumps will have queues, and the queues will have opinions.' }] },
        { text: 'Have the state oil companies absorb it, on bonds.', fx: 'eco.debt+0.8 mid+1 eco.rating-1', note: `About ${fmtL(0.8 * sc(G))} of hidden debt.`, re: [{ sp: F, text: 'Off our books and onto theirs. The agencies will find it eventually. They always do.' }] }
      ]
    };
  },
  monsoon(G) {
    const A = sp(G, 'agri');
    return {
      title: 'The Rains Fail', from: 'Ministry of Agriculture', sp: A,
      paras: ['The monsoon is a third below normal. Sowing is down across Madhyadesh, Marudesh and Panchnad. Farm output will shrink this year.', 'Grain stocks will cover the cities. The villages are another matter.'],
      figs: [['Rainfall', '34% below normal'], ['Farm output', 'Shrinking'], ['Farmers', Math.round(G.blocs.farm) + '% approve']],
      choices: [
        { text: 'A drought relief package for the worst districts.', fx: `treas-${r1(0.5 * sc(G))} farm+5 tr.ksd+4 eco.pov-0.3`, re: [{ sp: A, text: 'The worst districts first. I will be in Madhyadesh by Monday to see it arrive.' }] },
        { text: 'Import grain and cap food prices.', fx: `treas-${r1(0.3 * sc(G))} eco.inf-0.4 farm-2 mid+2`, re: [{ sp: A, text: 'The cities will eat. The farmers will sell for less than it cost them to sow. I hope you know that.' }] },
        { text: 'Relief is a state subject. Let the states handle it.', fx: 'farm-5 st.pan-2 tr.ksd-4', re: [{ sp: A, text: 'A state subject. I will tell the farmers in Panchnad which state to blame.' }] }
      ]
    };
  },
  inflation(G) {
    const gov = governor(G);
    return {
      title: `Inflation at ${G.m.inf}%`, from: 'Governor, Reserve Bank', sp: gov,
      paras: [`Consumer prices rose ${G.m.inf}% over the year, the fastest in a decade. Wages are not keeping up.`, `The Bank proposes an emergency rise of three quarters of a point. I would prefer to do it with the government\u2019s support.`],
      figs: [['Inflation', G.m.inf + '%'], ['Repo rate', G.econ.repo.toFixed(2) + '%'], ['Rupee', '\u20b9' + G.econ.rupee.toFixed(1)]],
      choices: [
        { text: 'Support the emergency rise.', fx: 'eco.repo+0.75 @iyer+8 biz-3 mid+2 eco.cred+4', re: [{ sp: gov, text: gov === 'iyer' ? 'Thank you. It is easier to be unpopular in company.' : 'Thank you, Prime Minister. The Bank will act tomorrow.' }] },
        { text: 'Price controls on essentials instead.', fx: 'eco.inf-0.5 biz-4 farm-2 free-1 @iyer-4', re: [{ sp: gov, text: gov === 'iyer' ? 'Price controls empty shelves, Prime Minister. I will say so in the minutes, politely.' : 'If the government feels that is best.' }] },
        { text: 'Blame global prices and wait.', fx: 'mid-3 eco.cred-3', re: [{ sp: gov, text: gov === 'iyer' ? 'The world will not mind being blamed. The vegetable sellers will not be fooled.' : 'Yes. The global situation is certainly a factor.' }] }
      ]
    };
  },
  ratingwatch(G) {
    const e = G.econ, F = sp(G, 'fin'), f = fiscal(G);
    return {
      title: `${AGENCY}: Outlook Negative`, from: 'Ministry of Finance', sp: F,
      paras: [`${AGENCY} has put Avanti\u2019s ${RATINGS[e.rating]} rating on negative watch. It cites debt at ${Math.round(f.debtPct)}% of GDP and a deficit of ${r1(f.defPct)}%.`, `A downgrade would add to everything we borrow${e.rating === 2 ? ', and it would push us into junk' : ''}.`],
      figs: [['Rating', RATINGS[e.rating]], ['Debt', Math.round(f.debtPct) + '%'], ['Deficit', r1(f.defPct) + '%'], ['Bond yield', e.yld.toFixed(2) + '%']],
      choices: [
        { text: 'Promise consolidation: welfare and infrastructure down one step.', fx: 'bud.wel-1 bud.inf-1 eco.rating+6 pop-3 work-2 ref+2', re: [{ sp: F, text: 'They will put that in their report in bold. So will the Opposition.' }] },
        { text: 'Send the Finance Minister to make the case.', fx: 'eco.rating+2', re: [{ sp: F, text: 'I will pack my best charts and my worst jokes, Prime Minister.' }] },
        { text: 'Dismiss it. Agencies do not vote.', fx: 'eco.rating-2 biz-3 old+1', re: [{ sp: F, text: 'Agencies do not vote, Prime Minister. The people who lend us money read what they write.' }] }
      ]
    };
  },
  jobs(G) {
    return {
      title: 'Graduates on the Streets', from: 'Principal Secretary', sp: 'neha',
      paras: [`Forty thousand young people marched through Indrapur today behind a banner reading "Degree in hand, nothing in pocket". Unemployment is ${G.m.unemp}%.`, 'The Home Ministry wants to clear the square before the evening news.'],
      figs: [['Unemployment', G.m.unemp + '%'], ['Youth', Math.round(G.blocs.youth) + '% approve'], ['Jobs last session', Math.round(G.econ.jobs) + ' lakh']],
      aside: 'N.S. Kabir was seen near the square. Not marching. Watching.',
      choices: [
        { text: 'An emergency hiring drive, announced tonight.', fx: 'eco.debt+0.6 youth+5 eco.jobs+4', re: [{ sp: ps(G), text: 'The announcement will be ready by eight, sir. The marchers will want to see the posts, not the speech.' }] },
        { text: 'Meet their leaders. Listen first.', fx: 'youth+3 mid+1 old-1', re: [{ sp: ps(G), text: 'Three of them are already waiting at the gate, sir. One of them knows Kabir.' }] },
        { text: 'Clear the square.', fx: 'stab+1 youth-5 free-2', re: [{ sp: ps(G), text: 'The square was cleared by nine, sir. Kabir was not among those detained. I checked.' }] }
      ]
    };
  }
};

export function pickEvent(G) {
  const e = G.econ, m = G.m, u = e.used, t = G.turn;
  const cands = {
    rupee: e.depr > 1.4 || e.res < 560 || (e.rating <= 1 && e.depr > 0.8) ? 9 : 0,
    monsoon: e.rainFail && !G.ag?.some(id => /drought|monsoon|rain/i.test(id + (E.STORY[id]?.title || ''))) ? 8 : 0,
    inflation: m.inf >= 7.8 ? 8 : 0,
    bank: e.bank < 42 && !G.ag?.some(id => /bank/i.test(id + (E.STORY[id]?.title || ''))) ? 8 : 0,
    oil: e.oilT?.includes(t) && !G.ag?.some(id => /oil|crude/i.test(id + (E.STORY[id]?.title || ''))) ? 7 : 0,
    ratingwatch: e.outlook === 'negative' ? 7 : 0,
    jobs: m.unemp >= 9.8 ? 6 : 0,
    boom: m.gdp >= 7.3 && m.inf < 6.5 ? 5 : 0
  };
  let best = null, bs = 0;
  for (const [k, v] of Object.entries(cands)) {
    if (!v) continue;
    const gap = u['ev_' + k] ? t - u['ev_' + k] : 99;
    if (gap < (k === 'rupee' || k === 'inflation' ? 3 : 5)) continue;
    if (v > bs) { bs = v; best = k; }
  }
  if (best && bs < 7 && rnd(G, 91) > 0.65) return null;
  return best;
}
export { relWord };
