// The Governor's Table: a deeper meeting with the Reserve Bank Governor every third session.
// She remembers what you promised. Each meeting has two issues, chosen from the state of the economy,
// and her answers depend on her trust in you (rel.iyer), the Bank's credibility (econ.cred) and inflation.
// Her term comes up for renewal every three years (nine sessions).
// State: G.rbi = { prom: [{k, due, target, made}], kept, broken, renew: turn, met: n, last: [issue keys] }
import { register } from './registry.js';
import * as E from './engine.js';
import { governor, fiscal } from './econ.js';

const r1 = v => Math.round(v * 10) / 10;
const dice = (...a) => { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
const ensure = G => { if (!G.rbi) G.rbi = { prom: [], kept: 0, broken: 0, renew: 12, met: 0, last: [] }; return G.rbi; };
const trust = G => (G.rel.iyer || 0) + ((G.econ?.cred || 70) - 70) / 2;
const isMeet = G => G.turn > 1 && G.turn % 3 === 0;
const defPct = G => { try { return r1(G.econ.last?.defPct ?? fiscal(G).defPct); } catch { return 4.5; } };

// issues: when(G) -> weight; build(G, gov) -> {lines, choices}
const ISSUES = {
  path: {
    when: () => 3,
    build: (G, gov) => {
      const e = G.econ, m = G.m, t = trust(G), dove = m.inf < 5 && m.gdp < 6.5;
      const yes = (m.inf < 6.5 && t >= 5) || (m.inf < 5 && t >= -15);
      return { lines: [[gov, dove ? `Inflation is ${m.inf}% and falling. I am minded to ease. I want to know what the government will do with cheaper money before I give it to you.` : `Inflation is ${m.inf}%. The repo rate is ${e.repo.toFixed(2)}%. I am not in a hurry to move in either direction.`]],
        choices: [
          { text: '"Cut, Governor. I will match it with a tighter budget."', fx: `_rbi.ask.${yes ? 'cut' : 'cut_refused'}+1 _rbi.prom.def+1 biz+1`, re: [{ sp: gov, text: yes ? 'A cut for a promise. I will hold you to the promise more tightly than you hold me to the cut.' : `With inflation at ${m.inf}%? I will write your promise down anyway. Keep it and we will talk again.` }] },
          { text: '"Hold steady. Predictability is worth more than a quarter point."', fx: '_rbi.ask.free+1 @iyer+4 eco.cred+2', re: [{ sp: gov, text: 'Boring is underrated, Prime Minister. I am glad one of us in this room agrees.' }] },
          ...(m.inf >= 5.5 ? [{ text: '"Raise rates. I will stand next to you when you announce it."', fx: '_rbi.ask.hike+1 @iyer+8 mid+1 biz-2 eco.cred+4', re: [{ sp: gov, text: 'Next to me. Not behind me. I will remember which.' }] }] : [])
        ] };
    }
  },
  dividend: {
    when: G => G.m.treas < 2 ? 6 : 1.5,
    build: (G, gov) => {
      const t = trust(G), amt = t >= 10 ? 0.6 : 0.3;
      return { lines: [['fin', 'The Bank is sitting on a surplus, Governor. The government would like it transferred to the treasury this year, all of it.'], [gov, t >= 10 ? 'The Bank\u2019s reserves are a cushion, not a piggy bank. But I can see the treasury is bleeding. I can find something.' : 'My predecessors were asked the same thing. The ones who said yes are not remembered kindly.']],
        choices: [
          { text: `"All of it. The country needs it more than the Bank's balance sheet."`, fx: `treas+${amt + 0.3} eco.cred-6 @iyer-10 biz-1`, re: [{ sp: gov, text: t >= 10 ? 'All of it. I will put my objection in the minutes and the money in your account.' : 'Then you will have it, with my dissent attached. The markets read minutes, Prime Minister.' }] },
          { text: '"Whatever the Bank can spare without weakening itself."', fx: `treas+${amt} @iyer+3`, re: [{ sp: gov, text: 'That is a sentence I have waited four years to hear from North Block.' }] },
          { text: '"Keep it. A strong Bank is worth more to us than one year\u2019s money."', fx: 'eco.cred+5 @iyer+8 eco.rating+1 @leela-2', re: [{ sp: gov, text: 'Thank you. I will try to make sure you never need it.' }] }
        ] };
    }
  },
  forex: {
    when: G => (G.econ?.depr || 0) > 1 || (G.econ?.rupee || 92) > 98 ? 7 : 1,
    build: (G, gov) => {
      const e = G.econ;
      return { lines: [[gov, `The rupee is at ${Math.round(e.rupee)} to the dollar. We hold ${Math.round(e.res)} billion in reserves. I can defend the currency, but every dollar I sell is gone.`], ['ext', 'Hanlong has offered a currency swap line. Very generous terms. Very long memories.']],
        choices: [
          { text: '"Defend it. Spend what you must."', fx: 'eco.rupee+3 eco.res-45 mid+2 eco.cred+1', re: [{ sp: gov, text: 'Forty-five billion, then. I will spend it quickly and loudly. Slowly and quietly never works.' }] },
          { text: '"Let it fall. Our exporters will thank us."', fx: 'eco.rupee-2 biz+2 mid-2 inf+0.2 @iyer+3', re: [{ sp: gov, text: 'A brave answer. The importers will call you, not me.' }] },
          { text: '"Take Hanlong\u2019s swap line."', fx: 'eco.res+40 eco.rupee+2 hl+8 cc-5 @iyer-4 old-2', re: [{ sp: gov, text: 'It will hold the rupee. I would like it noted that I asked what it costs, and nobody would tell me.' }] }
        ] };
    }
  },
  monetise: {
    when: G => defPct(G) > 5.5 ? 6 : 0.5,
    build: (G, gov) => {
      const t = trust(G);
      return { lines: [['fin', `The deficit is ${defPct(G)}% and the bond market wants more for every rupee. Governor, the Bank could buy the government's bonds directly.`], [gov, 'Print money to pay for the budget. Every country that tried it remembers the year it started. None of them remembers the year it stopped.']],
        choices: [
          { text: '"Do it, Governor. Just this once."', fx: `treas+0.8 inf+0.4 eco.cred-12 @iyer-${t > 20 ? 12 : 20} eco.rating-2`, re: [{ sp: gov, text: t > 20 ? 'Just this once. I will write those three words in very large letters and frame them.' : 'Then you will need a Governor who believes in once. It will not be me for long.' }] },
          { text: '"No. I will cut the deficit instead, and I give you my word on the number."', fx: '_rbi.prom.def+1 @iyer+6 eco.cred+3', re: [{ sp: gov, text: 'Your word on a number. I will write the number down. I always do.' }] },
          { text: '"Buy them on the open market, slowly, as policy, not as a favour."', fx: 'treas+0.3 inf+0.1 eco.cred-3 @iyer-2', re: [{ sp: gov, text: 'Slowly is still printing, Prime Minister. But I accept it is printing with manners.' }] }
        ] };
    }
  },
  liquidity: {
    when: G => (G.econ?.bank || 62) < 50 ? 7 : 1,
    build: (G, gov) => ({ lines: [[gov, 'Two mid-sized banks cannot meet their withdrawals by Friday. I can open a liquidity window. The question is who pays if they fail anyway.'], ['mehra', 'One of them holds my group\u2019s salary accounts, Prime Minister. I mention it only as a citizen.']],
      choices: [
        { text: '"Open the window. Nobody loses their savings on my watch."', fx: 'eco.bank+8 inf+0.1 mid+3 eco.cred-2', re: [{ sp: gov, text: 'Open by midnight. Savers will sleep. The bankers will sleep better, which is the problem.' }] },
        { text: '"Open it, and replace both boards."', fx: 'eco.bank+6 ref+3 @mehra-6 @iyer+5 biz-1', re: [{ sp: gov, text: 'Money for the banks and a door for their bosses. I approve of both.' }] },
        { text: '"Let them fail. Moral hazard."', fx: 'eco.bank-6 mid-4 eco.cred+3 stab-2 @iyer+2', re: [{ sp: gov, text: 'Textbooks will agree with you. Depositors will not. I will guarantee the small accounts myself.' }] }
      ] })
  },
  digital: {
    when: G => G.turn > 20 ? 2 : 0.5,
    build: (G, gov) => ({ lines: [[gov, 'The digital rupee is ready. Every payment visible to the Bank, every subsidy straight into a wallet, no middlemen.'], ['fatima', 'Every payment visible to the state, Governor. You said that part quite quickly.']],
      choices: [
        { text: '"Launch it, with strong privacy rules written into law."', fx: 'ref+3 free+1 youth+2 eco.cred+2 treas-0.1', re: [{ sp: gov, text: 'Privacy in law, not in a press release. Good.' }] },
        { text: '"Launch it. Route every subsidy through it by next year."', fx: 'treas+0.3 free-3 farm-2 youth+1 @fatima-6', re: [{ sp: 'fatima', text: 'Efficient. So was every census that was later used for something else.' }] },
        { text: '"Not yet. Cash is still how this country breathes."', fx: 'farm+2 work+1 ref-2', re: [{ sp: gov, text: 'Then we wait. The technology will be better. The temptation will be the same.' }] }
      ] })
  },
  framework: {
    when: G => !G.flags.rbi_framework && G.turn > 8 ? 2.5 : 0,
    build: (G, gov) => ({ lines: [[gov, 'I want something before my term ends. A law that fixes the Bank\u2019s inflation target and protects the Governor from being fired for doing her job.'], ['goenka', 'A law that protects her from us, Prime Minister. Let us be clear about who wrote it.']],
      choices: [
        { text: '"You will have it. Draft it and I will move it in Parliament."', fx: '+rbi_framework eco.cred+12 @iyer+15 old-4 pc-1', re: [{ sp: gov, text: 'Then my successors will owe you something they will never know about. That is the best kind of debt.' }] },
        { text: '"A target, yes. Protection from dismissal, no."', fx: 'eco.cred+5 @iyer-2', re: [{ sp: gov, text: 'Half a law. The half that binds me. I suppose that is the usual half.' }] },
        { text: '"No. The elected government answers to the people. The Bank answers to the government."', fx: 'eco.cred-4 @iyer-10 old+4', re: [{ sp: gov, text: 'Then let us hope the people never want cheap money in an election year.' }] }
      ] })
  }
};

const pick = G => {
  const R = ensure(G), w = Object.entries(ISSUES).map(([k, I]) => [k, I.when(G) * (R.last.includes(k) ? 0.3 : 1)]).filter(([, x]) => x > 0);
  const out = [];
  for (let n = 0; n < 2 && w.length; n++) {
    const tot = w.reduce((a, [, x]) => a + x, 0); let r = dice(G.seed, G.turn, 'rb', n) * tot, i = 0;
    for (; i < w.length - 1 && (r -= w[i][1]) > 0; i++);
    out.push(w[i][0]); w.splice(i, 1);
  }
  return out;
};

const memoryLine = (G, gov) => {
  const R = ensure(G), last = R.prom.filter(p => p.res && p.res >= G.turn - 3).slice(-1)[0];
  if (gov !== 'iyer') return [null, 'Acting Governor Venu stands when you enter and remains standing until you sit.'];
  if (last?.res && last.ok) return [gov, `You promised me a deficit of ${last.target}%, and you delivered it. I do not say this often: thank you.`];
  if (last?.res && !last.ok) return [gov, `The last time we sat here you promised me a deficit of ${last.target}%. It came in higher. I have not forgotten, and neither have the markets.`];
  const open = R.prom.find(p => !p.res);
  if (open) return [gov, `Your promise is still on my desk, Prime Minister. A deficit of ${open.target}% by session ${open.due}. I check it every morning.`];
  if (R.broken > R.kept + 1) return [gov, 'I have a file of your government\u2019s promises. It is thicker than I would like.'];
  return [null, (G.rel.iyer || 0) >= 30 ? 'Dr. Iyer has the tea ready and the chart face down. She turns it over only after you sit.' : (G.rel.iyer || 0) <= -20 ? 'Dr. Iyer looks at her watch as you come in. She does not offer tea.' : 'Dr. Iyer pours the tea and slides a chart across the table.'];
};

const meeting = G => {
  const R = ensure(G), gov = governor(G), keys = R.cur && R.cur.t === G.turn ? R.cur.k : pick(G);
  const renew = G.turn >= R.renew && !R.renewed?.[R.renew];
  const nodes = {};
  const first = ISSUES[keys[0]].build(G, gov), second = keys[1] ? ISSUES[keys[1]].build(G, gov) : null;
  const mk = (sp, text) => ({ sp, text });
  const nextOf = i => i === 0 ? (second ? 'b' : renew ? 'renew' : 'end') : renew ? 'renew' : 'end';
  nodes.start = { lines: [memoryLine(G, gov), ...first.lines].map(([s, t]) => mk(s, t)), choices: first.choices.map(c => ({ ...c, fx: `_rbi.meet+1 ${c.fx}`, to: nextOf(0) })) };
  if (second) nodes.b = { lines: [[gov, 'There is one more thing.'], ...second.lines].map(([s, t]) => mk(s, t)), choices: second.choices.map(c => ({ ...c, to: nextOf(1) })) };
  if (renew) {
    const iy = gov === 'iyer';
    nodes.renew = { lines: (iy ? [[null, 'The meeting is over, but she does not stand.'], [gov, 'My term ends this quarter, Prime Minister. I am told you have three names on your desk. Mine is one of them. I would like to know which one you will sign.'], ['goenka', 'Deputy Governor Venu has let it be known that he is available. And flexible.']]
      : [['neha', 'The Acting Governor\u2019s term is up for confirmation, sir. Dr. Iyer\u2019s office says she would consider returning, on her old terms.'], ['goenka', 'Venu has been very easy to work with, Prime Minister. That is not a small thing.']]).map(([s, t]) => mk(s, t)),
      choices: [
        { text: iy ? '"Another three years, Governor. On the same terms."' : '"Bring Iyer back."', fx: '_rbi.renew.iyer+1 eco.cred+8 @iyer+12 ref+2 biz+1', re: [{ sp: 'iyer', text: iy ? 'The same terms. You will regret it at least twice. I will try to make it only twice.' : 'I left because I was told what to do. I come back because I was asked. Remember the difference.' }] },
        { text: '"Appoint Venu. The Bank should row in the same direction as the government."', fx: '_rbi.renew.venu+1 eco.cred-18 old+3 biz+2 @iyer-25', re: [{ sp: 'goenka', text: 'An excellent appointment. The markets will settle down once they understand him.' }] },
        { text: iy ? '"One more year, Governor. Then we will see."' : '"Keep Venu on, but only for a year."', fx: iy ? '_rbi.renew.short+1 eco.cred-2 @iyer-6' : '_rbi.renew.short+1 eco.cred-2', re: [{ sp: iy ? 'iyer' : 'neha', text: iy ? 'A year. Long enough to be blamed, too short to be listened to. I accept.' : 'A year. The markets will read it as indecision, sir, which I suppose it is.' }] }
      ] };
  }
  return { id: 'rbi_meet_' + G.turn, kind: 'story', bg: 'bank', title: renew ? 'The Governor\u2019s Term' : R.met ? 'The Governor\u2019s Table' : 'Tea with the Governor', place: 'Reserve Bank of Avanti, Saagarpur', turn: G.turn, nodes };
};

register({
  id: 'rbi',
  init: G => { ensure(G); },
  startSession: G => {
    const R = ensure(G);
    if (isMeet(G)) R.cur = { t: G.turn, k: pick(G) };
    // promises fall due
    for (const p of R.prom) if (!p.res && G.turn >= p.due) {
      const d = defPct(G); p.res = G.turn; p.ok = d <= p.target + 0.05;
      if (p.ok) { R.kept++; E.applyFx(G, '@iyer+10 eco.cred+5'); E.addNews(G, 'Government meets its deficit pledge', `The fiscal deficit came in at ${d}%, inside the ${p.target}% the Prime Minister promised the Reserve Bank.`, 2); }
      else { R.broken++; E.applyFx(G, `@iyer-${G.flags.eco_iyer_out ? 4 : 14} eco.cred-6`); E.addNews(G, 'Deficit overshoots promise to RBI', `The deficit reached ${d}%, above the ${p.target}% pledged at the Governor's table. Bond yields rose.`, 2); }
    }
  },
  agenda: G => isMeet(G) && G.econ ? [meeting(G)] : [],
  fx: (G, k, v) => {
    if (!k.startsWith('_rbi.')) return false;
    const R = ensure(G), sub = k.slice(5);
    if (sub === 'meet') { R.met++; R.last = R.cur?.k || []; if (G.econ) G.econ.ms.metIyer = 1; }
    else if (sub.startsWith('ask.') && G.econ) G.econ.ask = sub.slice(4);
    else if (sub === 'prom.def') { if (!R.prom.some(p => !p.res)) R.prom.push({ k: 'def', made: G.turn, due: G.turn + 3, target: r1(Math.max(2.5, defPct(G) - 0.5)) }); }
    else if (sub.startsWith('renew.')) {
      const who = sub.slice(6); R.renewed = { ...(R.renewed || {}), [R.renew]: who }; R.renew = G.turn + 9;
      if (who === 'venu') { G.flags.eco_iyer_out = 1; E.addNews(G, 'Venu named Reserve Bank Governor', 'Markets fell as the government chose the Deputy Governor over Meenakshi Iyer.', 3); }
      else if (who === 'iyer') { delete G.flags.eco_iyer_out; E.addNews(G, 'Iyer gets another term at the Reserve Bank', 'The Governor was reappointed for three years. Bond yields fell.', 2); }
      else { R.renew = G.turn + 3; E.addNews(G, 'Governor given a one-year extension', 'The government extended the Reserve Bank Governor\u2019s term by a year, declining a full reappointment.', 1); }
      E.log(G, `Reserve Bank Governor: ${who === 'venu' ? 'Venu appointed' : who === 'iyer' ? 'Iyer reappointed' : 'one-year extension'}`);
    }
    return true;
  }
});
