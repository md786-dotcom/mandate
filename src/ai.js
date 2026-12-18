// AI director: one unique situation per session, and full Herald articles, written by the /api/ai endpoint
// from a compact summary of the current game. Everything has a local fallback so the game never waits on the network.
import * as E from './engine.js';
import { CHARS, PARTIES, STATES, SORDER, BLOCS, FACTIONS, MINISTRIES, turnInfo } from './world.js';
import { validateEvent, validateArticle } from '../api/ai.js';

const ENDPOINT = '/api/ai';
let curG = null;                 // the live game (set from hooks), used by the Herald reader
let aiDown = false;              // endpoint missing (static hosting) or no key: stop asking this page-load
const inflight = new Map();      // seed:turn -> Promise<event>
const cache = new Map();         // seed:turn -> event (survives a G reload inside one page-load)
export const setLive = G => { curG = G; };
export const liveG = () => curG;

export const initAI = G => {
  if (!G.ai || typeof G.ai !== 'object') G.ai = {};
  const a = G.ai;
  if (!a.ev || typeof a.ev !== 'object') a.ev = {};
  if (!a.art || typeof a.art !== 'object') a.art = {};
  if (!Array.isArray(a.titles)) a.titles = [];
  if (!Array.isArray(a.topics)) a.topics = [];
  if (!Array.isArray(a.artKeys)) a.artKeys = [];
};

/* ---------- utilities ---------- */
const r1 = v => Math.round(v * 10) / 10;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const short = (x, n) => { const s = typeof x === 'string' ? x : x && typeof x === 'object' ? (x.h || x.title || x.text || x.label || x.headline || x.name || '') : x == null ? '' : String(x); return String(s).replace(/\s+/g, ' ').trim().slice(0, n); };
const objNums = (o, n = 6) => o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)).slice(0, n).map(([k, v]) => `${k} ${r1(v)}`).join(', ') : '';
const listTail = (v, n, len) => Array.isArray(v) ? v.slice(-n).map(x => short(x, len)).filter(Boolean) : [];

/* ---------- topic rotation ---------- */
export const TOPICS = ['scandal', 'disaster', 'diplomacy', 'protest', 'economy', 'family', 'party', 'press', 'court', 'security', 'coalition', 'state', 'labour', 'military'];
const TOPIC_TEXT = { scandal: 'a scandal or corruption revelation', disaster: 'a natural or industrial disaster', diplomacy: 'diplomacy with Hanlong, Mehran or the Concord', protest: 'a street protest or civil unrest', economy: 'the economy, prices, jobs or the central bank', family: 'the Prime Minister\u2019s family and private life', party: 'intrigue inside the JPP', press: 'the press and television', court: 'the courts and the Constitution', security: 'internal security or Himavat', coalition: 'the coalition partners', state: 'a state government and federal friction', labour: 'workers, strikes and industry', military: 'the armed forces' };
export function pickTopic(G) {
  const recent = G.ai.topics.slice(-6);
  const w = Object.fromEntries(TOPICS.map(t => [t, recent.includes(t) ? 0 : 1]));
  const m = G.m;
  if (m.inf > 6.5 || m.unemp > 9 || m.treas < 0) w.economy *= 3;
  if (G.econ?.plan?.[G.turn]?.topic) w.economy *= 0.1; // the economy desk already brings an economic meeting this session
  if (m.him > 62) w.security *= 3;
  if (Math.min(...Object.values(G.trust)) < 45) w.coalition *= 3;
  if (m.free < 55) w.press *= 2.5;
  if (Math.min(G.fac.old, G.fac.ref, G.fac.pop) < 40) w.party *= 2.5;
  if (G.laws.length + G.amends.length > 2) w.court *= 1.8;
  if (G.blocs.work < 42) w.labour *= 2;
  if (G.turn === 1) { w.family = 4; w.press = 2; }
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  const R = rng(G.seed * 31 + G.turn * 977 + (G.term || 1));
  let x = R() * (tot || 1);
  for (const t of TOPICS) { x -= w[t]; if (x <= 0 && w[t] > 0) return t; }
  return TOPICS[(G.turn * 5) % TOPICS.length];
}

/* ---------- compact game summary for the model ---------- */
// elections context lives under G.el (polls, state results, the story of the week); G.polls / G.media do not exist
const elPolls = G => {
  const el = G.el; if (!el || !Array.isArray(el.polls)) return [];
  const out = el.polls.filter(p => p && p.kind !== 'state' && p.sh).slice(-2).map(p => `poll t${p.t}: JPP ${Math.round(p.sh.jpp)}%, RDP ${Math.round(p.sh.rdp)}%, JPP seats ${p.seat?.jpp ?? '?'}`);
  for (const r of (el.sres || []).slice(-2)) out.push(`state election ${STATES[r.st]?.name || r.st} t${r.t}: ${(r.coal || []).map(p => PARTIES[p]?.short || p).join('+')} ${r.gov === r.before ? 'held' : 'won'} it`);
  return out.slice(-4);
};
const elMedia = G => {
  const el = G.el; if (!el) return [];
  const out = [];
  if (el.story?.t === G.turn && el.story.pick) out.push(`answered the story of the week: ${short(el.story.pick, 80)}`);
  for (const t of (G.terms || [])) out.push(`won the ${t.snap ? 'snap' : 'general'} election (term ${t.term}): government ${t.gov} seats`);
  if ((el.promises || []).length) out.push(`manifesto promises to keep: ${el.promises.join(', ')}`);
  return out.slice(-4);
};
export function summary(G, topic) {
  const ti = turnInfo(G.turn);
  const rel = Object.entries(G.rel || {}).filter(([k]) => CHARS[k]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 12);
  const heads = [];
  for (const p of (G.papers || []).slice(-2).reverse()) { if (p?.lead?.h) heads.push(p.lead.h); for (const it of p?.items || []) if (it?.h) heads.push(it.h); }
  const extra = [];
  for (const k of ['econ', 'mil', 'camp', 'reform', 'elect', 'states', 'parties']) { const s = objNums(G[k]); if (s) extra.push(`${k}: ${s}`); }
  const ctx = {
    term: G.term || 1, turn: G.turn, date: ti.start, session: ti.label, topic: TOPIC_TEXT[topic] || topic,
    approval: E.approval(G), blocs: Object.fromEntries(Object.entries(G.blocs).map(([k, v]) => [BLOCS[k] ? BLOCS[k][0].replace(/ /g, '_') : k, Math.round(v)])),
    factions: Object.fromEntries(Object.entries(G.fac).map(([k, v]) => [FACTIONS[k] ? FACTIONS[k][0].replace(/ /g, '_') : k, Math.round(v)])),
    economy: { treasury_lakh_crore: G.m.treas, growth_pct: G.m.gdp, inflation_pct: G.m.inf, unemployment_pct: G.m.unemp, stability: Math.round(G.m.stab), freedom: Math.round(G.m.free), himavat_unrest: Math.round(G.m.him), political_capital: G.m.pc },
    trust: G.trust, foreign: { Hanlong: G.foreign.hl, Mehran: G.foreign.mh, Concord: G.foreign.cc },
    seats: E.govSeats(G), majority: E.MAJ, coalition: G.coalition.map(p => PARTIES[p]?.short || p),
    ministers: Object.fromEntries(Object.keys(MINISTRIES).filter(k => G.cabinet[k]).map(k => [k, G.cabinet[k]])),
    relations: Object.fromEntries(rel), states: G.gov, stateStanding: Object.fromEntries(Object.entries(G.stBonus || {}).filter(([, v]) => v)),
    flags: Object.keys(G.flags || {}).slice(-24), laws: G.laws.map(id => E.billById(id)?.t || id).slice(-10), amendments: G.amends.map(id => E.billById(id)?.t || id).slice(-6),
    recent: (G.log || []).slice(-8).map(l => short(l.s, 130)), headlines: heads.slice(0, 6),
    polls: elPolls(G), media: elMedia(G), avoid: G.ai.titles.slice(-8), extra
  };
  // stay well under the endpoint's body cap
  const order = ['extra', 'flags', 'media', 'polls', 'stateStanding', 'relations', 'headlines'];
  while (JSON.stringify(ctx).length > 6500 && order.length) delete ctx[order.shift()];
  return ctx;
}

/* ---------- network ---------- */
async function callApi(kind, ctx, ms) {
  if (aiDown || typeof fetch !== 'function') return null;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), ms);
  try {
    const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, ctx }), signal: ctl?.signal });
    if (r.status === 404 || r.status === 405 || r.status === 501) { aiDown = true; return null; }
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) { if (j && (j.reason === 'nokey' || j.reason === 'auth')) aiDown = true; return null; }
    return j.data || null;
  } catch { return null; } finally { clearTimeout(timer); }
}

/* ---------- events ---------- */
export const evId = t => 'ai_' + t;
const store = (G, t, ev) => {
  if (G.ai.ev[t]) return false;
  G.ai.ev[t] = ev; G.ai.titles.push(ev.title); G.ai.topics.push(ev.topic);
  if (G.ai.titles.length > 30) G.ai.titles.splice(0, G.ai.titles.length - 30);
  if (G.ai.topics.length > 30) G.ai.topics.splice(0, G.ai.topics.length - 30);
  return true;
};
// a locally written situation, avoiding one the player has already seen (the local pool is one scene per topic)
const freshLocal = (G, topic) => {
  for (const tp of [topic, ...TOPICS.filter(x => x !== topic && x !== 'economy')]) { const ev = localEvent(G, tp); if (!G.ai.titles.includes(ev.title)) return { ...ev, src: 'local', topic: tp }; }
  return { ...localEvent(G, topic), src: 'local', topic };
};
export const fallbackNow = G => { const t = G.turn; if (G.ai.ev[t]) return; const topic = pickTopic(G); store(G, t, freshLocal(G, topic)); };
// Start (or join) the request for this session's situation. Returns a promise, or null when already stored.
export function ensure(G) {
  const t = G.turn, key = G.seed + ':' + t;
  if (G.ai.ev[t]) return null;
  if (cache.has(key)) { store(G, t, cache.get(key)); return null; }
  if (inflight.has(key)) return inflight.get(key);
  const topic = pickTopic(G);
  const local = () => freshLocal(G, topic);
  if (aiDown) { const ev = local(); cache.set(key, ev); store(G, t, ev); return null; }
  const pr = callApi('event', summary(G, topic), 50_000)
    .then(d => { const v = d && validateEvent(d, CHARS); return v ? { ...v, src: 'ai', topic } : local(); })
    .catch(() => local())
    .then(ev => { cache.set(key, ev); inflight.delete(key); if (G.turn === t && store(G, t, ev) && G === curG) E.save(G); return ev; });
  inflight.set(key, pr);
  return pr;
}
// Convert stored event data into the scene shape the story parser produces (rendered by the Dialogue component).
export function toScene(G, t, ev) {
  return {
    id: evId(t), kind: 'aisit', turn: t, title: ev.title, place: ev.place, bg: ev.bg, src: ev.src,
    nodes: { start: { lines: ev.lines.map(l => ({ sp: l.sp, text: l.text, cond: null })), choices: ev.choices.map(c => ({ text: c.text, fx: c.fx, to: 'end', cond: null, news: c.h ? { h: c.h, l: c.l } : undefined, re: Array.isArray(c.re) ? c.re.filter(r => r && r.text).map(r => ({ sp: r.sp || null, text: r.text, cond: null })) : undefined })) } }
  };
}
export const placeholder = t => ({ id: evId(t), kind: 'aisit', pending: true, turn: t, title: 'A developing situation', place: 'Prime Minister\u2019s Office', nodes: { start: { lines: [{ sp: 'neha', text: '' }], choices: [] } } });

/* ---------- articles ---------- */
const artKey = (p, it) => (p?.turn ?? 0) + '|' + hash(it.h);
export const getArticle = (G, p, it) => G?.ai?.art?.[artKey(p, it)] || null;
const artInflight = new Map();
export function fetchArticle(G, p, it, lead) {
  const key = artKey(p, it);
  if (G.ai.art[key]) return Promise.resolve(G.ai.art[key]);
  if (artInflight.has(key)) return artInflight.get(key);
  const others = [p.lead, ...(p.items || [])].filter(x => x && x.h && x.h !== it.h).map(x => x.h);
  const ctx = { h: it.h, l: it.l, date: p.date, term: G.term || 1, approval: E.approval(G), seats: E.govSeats(G), lead: !!lead, others,
    economy: { treasury_lakh_crore: G.m.treas, growth_pct: G.m.gdp, inflation_pct: G.m.inf, unemployment_pct: G.m.unemp }, recent: (G.log || []).slice(-5).map(l => short(l.s, 130)) };
  const pr = callApi('article', ctx, 45_000)
    .then(d => { const v = d && validateArticle(d); return v ? { ...v, src: 'ai' } : { ...localArticle(G, p, it, lead), src: 'local' }; })
    .catch(() => ({ ...localArticle(G, p, it, lead), src: 'local' }))
    .then(a => {
      artInflight.delete(key);
      if (a.src !== 'ai') { if (!aiDown) return a; }  // keep fallbacks out of the save so a later visit retries the endpoint
      if (!G.ai.art[key]) { G.ai.art[key] = a; G.ai.artKeys.push(key); while (G.ai.artKeys.length > 40) delete G.ai.art[G.ai.artKeys.shift()]; if (G === curG) E.save(G); }
      return G.ai.art[key];
    });
  artInflight.set(key, pr);
  return pr;
}

const REPORTERS = ['Ananya Deshpande', 'Farhan Siddiqui', 'Meera Pillai', 'Rohan Bhattacharya', 'Kavita Sood', 'Joseph Kurian', 'Tenzin Norbu', 'Ishita Rawal', 'Amrit Grewal', 'Lalitha Subramanian'];
export function localArticle(G, p, it, lead) {
  const R = rng(hash(it.h) + (p?.turn || 0)), pick = a => a[Math.floor(R() * a.length)];
  const appr = Math.round(E.approval(G)), seats = E.govSeats(G), maj = E.MAJ;
  const city = pick(['Indrapur', 'Indrapur', 'Saagarpur']);
  const last = (G.log || []).slice(-3).map(l => l.s.split(':')[0]).filter(Boolean);
  const lede = (it.l || '').trim();
  const paras = [];
  paras.push(`${city.toUpperCase()}. ${lede || it.h + '.'} ${pick(['The development dominated conversation in the corridors of Parliament House on Tuesday.', 'Officials in the Prime Minister\u2019s Office spent the evening briefing editors, and the night returning calls.', 'By nightfall the story had travelled from the capital\u2019s drawing rooms to the tea stalls outside the railway station.'])}`);
  const gov = pick(['a senior minister', 'a government spokesperson', 'an official in the Prime Minister\u2019s Office']);
  const opp = pick([['Rudra Pratap Shekhawat', 'the Leader of the Opposition'], ['Anirban Ghosh', 'the Lok Morcha leader'], ['Savitri Bharti', 'the BNP leader']]);
  paras.push(`${gov[0].toUpperCase() + gov.slice(1)}, speaking on condition of anonymity, said the government ${pick(['had acted within its mandate', 'would not be hurried by headlines', 'had nothing to hide and much to do'])}. ${opp[0]}, ${opp[1]}, was less forgiving: \u2018${pick(['The country deserves answers, not announcements.', 'This government confuses noise with governance.', 'We will raise this on the floor of the House, every day if we must.'])}\u2019`);
  paras.push(`The matter comes as the government\u2019s approval stands at ${appr}% in the Herald\u2019s tracking, with growth at ${G.m.gdp}% and inflation at ${G.m.inf}%. The ruling coalition commands ${seats} seats in the Lok Sabha, ${seats >= maj ? `${seats - maj} more than the ${maj} it needs` : `${maj - seats} short of the ${maj} it needs`}.`);
  paras.push(last.length ? `Observers in the capital linked the episode to the government\u2019s recent course, from ${last.slice(0, 2).map(s => '\u2018' + s + '\u2019').join(' to ')}. What happens next, several of them said, depends less on the facts than on the arithmetic.` : `What happens next, observers in the capital said, depends less on the facts than on the arithmetic of a fragile coalition.`);
  return { byline: `By ${pick(REPORTERS)}, ${city}`, kicker: lead ? 'Front page' : pick(['Politics', 'The Nation', 'Analysis']), paras };
}

/* ---------- local situations (fallback) ---------- */
export function localEvent(G, topic) {
  const R = rng(G.seed * 7 + G.turn * 131 + hash(topic) + (G.term || 1) * 9973), pick = a => a[Math.floor(R() * a.length)];
  const N = id => CHARS[id]?.n || id;
  const sp = k => E.speakerId(G, k);
  const last = (G.log || []).length ? G.log[G.log.length - 1].s : '';
  const lastT = last ? last.split(':')[0].trim() : '';
  const lawId = G.laws[G.laws.length - 1] || G.amends[G.amends.length - 1];
  const law = lawId ? E.billById(lawId)?.t : null;
  const oppStates = SORDER.filter(s => G.gov[s] && G.gov[s] !== 'jpp' && s !== 'ind');
  const st = pick(oppStates.length ? oppStates : SORDER.filter(s => s !== 'ind')), stN = STATES[st].name;
  const anySt = pick(SORDER.filter(s => s !== 'ind')), anyN = STATES[anySt].name;
  const partners = ['dsk', 'ksd'].filter(p => G.coalition.includes(p)).sort((a, b) => G.trust[a] - G.trust[b]);
  const appr = Math.round(E.approval(G));
  const worst = Object.entries(G.blocs).sort((a, b) => a[1] - b[1])[0][0];
  const weakFac = Object.entries(G.fac).sort((a, b) => a[1] - b[1])[0][0];
  const echo = lastT ? `Everyone in Indrapur is still talking about ${lastT.toLowerCase().startsWith('the ') ? lastT : '\u2018' + lastT + '\u2019'}.` : 'The capital is restless, as it always is in the first weeks of a session.';
  const T = {
    scandal: () => ({ title: 'The Contractor\u2019s Diary', place: 'Prime Minister\u2019s Office, Indrapur', bg: 'office', lines: [
      [null, `A plain manila envelope, hand-delivered. Inside, photocopied pages of a road contractor\u2019s diary from ${stN}.`],
      ['zoya', `Prime Minister. I am telling you before I print it. Nineteen payments, initials and dates. Four of them lead to a JPP general secretary who sits on Dubey-ji\u2019s right.`],
      ['neha', `The handwriting matches. Our people checked. The amounts are small, which is worse; it looks like habit.`],
      ['dubey', `Every party has a diary, Arvind-ji. The question is only whose is opened. Close this one and I will remember it.`],
      ['zoya', `I run in four days, with or without your comment. What I want to know is whether your government will still be clean in a week.`]],
      choices: [
        ['"Open an independent inquiry. Today."', 'ref+5 old-6 mid+3 youth+2 @dubey-10 @zoya+8 free+2', `PM orders inquiry into ${stN} road payments`, 'A JPP general secretary has been asked to step aside while investigators examine a contractor\u2019s ledger.', ['dubey', 'An inquiry. How modern of you, Arvind-ji. Do let me know whose name it finds next.']],
        ['"Hold the story a week, Zoya. Let us clean house ourselves."', 'old+3 free-3 @zoya-12 @dubey+4 +ai_herald_held', 'Herald delays diary story at government request', 'Editor Zoya Mirza confirmed the paper had \u2018agreed to a short delay\u2019. Rival papers called it a favour.', ['zoya', 'One week. After that I print it, and I print that you asked.']],
        ['Say nothing. Let the state unit handle it.', 'old+5 mid-4 youth-3 ref-3 @dubey+8', `Silence from PMO as ${stN} diary scandal breaks`, 'The Prime Minister declined to comment on payments recorded in a contractor\u2019s diary.', [null, 'Zoya closes her notebook without writing anything down. Dubey, for the first time this morning, smiles.']]] }),
    disaster: () => ({ title: 'The River Rises', place: `Flood control room, ${anyN}`, bg: 'night', lines: [
      [null, `Rain for nine days. Somewhere upstream an embankment gave way before dawn, and the water found the villages first.`],
      ['home', `Forty thousand displaced in ${anyN}, Prime Minister. The state asks for the army and for money, in that order.`],
      ['fin', `We can release six thousand crore from the contingency fund. After that we are borrowing, and the markets will notice.`],
      ['neha', `Your approval is at ${appr}%. A Prime Minister in gumboots is a photograph that lasts a decade. So is one who stays in Indrapur.`],
      [null, `On the muted television, a woman holds a child above the brown water and looks straight into the camera.`]],
      choices: [
        ['"I am going there tonight. Release the full fund."', `treas-0.6 st.${anySt}+3 farm+3 stab+2 pc-1`, `PM wades into ${anyN} floods, opens relief fund`, 'Arvind Kashyap spent the night in a relief camp as the Centre released \u20b96,000 crore in emergency aid.', ['neha', 'The helicopter can be ready in forty minutes, sir. I will find you boots.']],
        ['"Send the army and two ministers. I will keep the books steady."', `treas-0.2 st.${anySt}+1 biz+2 farm-1`, `Army deployed as ${anyN} floods spread`, 'The Centre sent troops and an inter-ministerial team but held back the full contingency fund.', ['home', 'The first battalion moves at midnight. I will tell the state it is everything we can spare.']],
        ['"The state government ignored every warning. Say so."', `st.${anySt}-2 stab-1 farm-3 old+2`, `Centre blames ${anyN} government for flood toll`, 'Officials accused the state of ignoring repeated embankment warnings. Relief, they said, would follow.', [null, 'Nobody argues. On the television, the woman with the child has been replaced by a panel discussion.']]] }),
    diplomacy: () => pick([
      () => ({ title: 'A Quiet Word from Hanlong', place: 'Sagar Bhavan, Indrapur', bg: 'dinner', lines: [
        [null, 'Tea is served in the small room, the one without photographers. Ambassador Wei Lun admires the carpets for a long time.'],
        ['wei', 'Prime Minister. My government is building a dam in the high passes. Small. For electricity. Nothing that should trouble friends.'],
        ['ext', 'It sits eleven kilometres from the line of control. Our engineers say it can starve two of our rivers in a dry year.'],
        ['wei', 'We could, of course, share the water data. Friends share. Friends also do not sign defence pacts with the Concord.'],
        [null, 'He smiles, and waits. The tea goes cold between you.']],
        choices: [
          ['"Share the data, and we will talk about the rest."', 'hl+8 cc-6 old-3 stab+1 +ai_dam_talks', 'Avanti and Hanlong agree to share river data', 'The agreement, reached quietly in Indrapur, was described by one diplomat as \u2018a pause, not a peace\u2019.', ['wei', 'You see, Prime Minister. Friends. My government will be very pleased, and very patient.']],
          ['"Avanti chooses its friends. Build your dam; we will build ours."', 'hl-10 cc+5 old+4 treas-0.3', 'PM rebuffs Hanlong over Himalayan dam', 'Avanti announced its own hydro project upstream after a frosty meeting with Hanlong\u2019s envoy.', [null, 'Wei Lun sets down his cup, thanks you for the tea, and leaves it exactly half full.']],
          ['"Put it in writing. I will take it to Parliament."', 'hl-2 free+2 ref+3 @wei-5', 'PM takes Hanlong dam dispute to Parliament', 'The government promised a full statement on the high-pass dam, a rare move in foreign affairs.', ['wei', 'Parliament. Of course. We will read the debate with great interest, as we read everything.']]] }),
      () => ({ title: 'The Concord\u2019s Offer', place: 'Ministry of External Affairs, Indrapur', bg: 'office', lines: [
        [null, 'The Concord delegation brought a folder, a trade minister and a promise wrapped in conditions.'],
        ['ext', 'They offer tariff-free access for our textiles and pharmaceuticals. In return they want a seat at our naval exercises, and our silence on their sanctions.'],
        ['leela', 'Two million jobs in five years, Prime Minister. I have run the numbers twice.'],
        ['bajaj', 'Hanlong will read it as a choice. So will Mehran. So will every voter who remembers who sold us rifles in the last war.'],
        ['neha', 'The Concord wants an answer before its summit. That is eleven days.']],
        choices: [
          ['"Sign it. Jobs first."', 'cc+10 hl-8 biz+5 work+3 gdp+0.2 old-3', 'Avanti signs Concord trade deal', 'Textile and pharmaceutical exporters cheered the tariff-free pact; Hanlong recalled its trade attaché.', ['bajaj', 'Two million jobs. Remember the number, Prime Minister. You will need it when Hanlong sends its bill.']],
          ['"Trade, yes. Warships, no."', 'cc+3 hl-2 biz+2 ref+2', 'PM splits Concord deal, keeps navy out', 'Indrapur accepted the trade chapter but struck the military annex, to Concord irritation.', ['ext', 'They will sulk for a month and sign in two. I have seen this play before.']],
          ['"Avanti does not join blocs."', 'cc-6 hl+4 old+3 biz-3', 'Avanti declines Concord pact', 'The government cited its long tradition of non-alignment. Exporters called it a lost decade.', ['leela', 'Non-alignment. A fine word. I will try explaining it to the textile workers in Saurashtra.']]] })
    ])(),
    protest: () => ({ title: 'The Square at Night', place: 'Lokpath, Indrapur', bg: 'street', lines: [
      [null, 'Ten thousand students on Lokpath with candles and photocopies. A national exam paper leaked; two million scripts are now worthless.'],
      ['home', 'The square must be cleared before the morning traffic. Give me the word and it is done by four.'],
      ['nair', 'They are not rioting, Prime Minister. They are reading out their roll numbers. Every television in the country is carrying it.'],
      ['kabir', 'Papa, half my friends are out there. They are not anyone\u2019s vote bank. They just want the exam to mean something.'],
      [null, `Neha slides a note across the desk: Youth approval ${Math.round(G.blocs.youth)}%. Falling.`]],
      choices: [
        ['Walk out to them. Promise a re-exam and a prosecution.', 'youth+6 mid+2 treas-0.2 stab+1 @kabir+8 pc-1', 'PM meets students on Lokpath, orders re-exam', 'The Prime Minister walked into the crowd after midnight and promised a fresh exam within sixty days.', ['kabir', 'Papa. They were still chanting your name when you left. Not the angry way, for once.']],
        ['Order a re-exam, but clear the square.', 'youth-2 stab+2 free-2 @kabir-4', 'Re-exam ordered; police clear Lokpath', 'Students were bussed out before dawn, hours after the government conceded their main demand.', ['kabir', 'You gave them the exam and then you gave them the buses. Guess which one they will remember.']],
        ['"Exams are a state matter. Clear the road."', 'youth-7 stab+1 free-4 old+3 @kabir-12', 'Police disperse exam protest in Indrapur', 'Water cannon was used on Lokpath. The Home Ministry said the exam leak was \u2018under investigation\u2019.', ['nair', 'Every television in the country, Prime Minister. I hope the road was worth it.']]] }),
    economy: () => ({ title: 'The Governor\u2019s Warning', place: 'Central Bank, Saagarpur', bg: 'bank', lines: [
      [null, 'The Governor receives you in the old boardroom, under portraits of men who said no to Prime Ministers.'],
      ['iyer', `Inflation is ${G.m.inf}%. The treasury is ${G.m.treas >= 0 ? 'at \u20b9' + G.m.treas + ' lakh crore' : 'in debt'}. I intend to raise rates by half a point on Thursday. I am telling you as a courtesy.`],
      ['fin', 'A rate rise now kills the growth we need before the state elections. The Governor knows this.'],
      ['iyer', 'The Governor knows that an onion costs a day\u2019s wage in Purvanchal. That is also an election, Minister.'],
      [null, 'Both of them look at you. The independence of the bank is written in law. Its patience is not.']],
      choices: [
        ['"The bank is independent. Do what you must."', 'inf-0.3 gdp-0.2 biz-3 mid+3 @iyer+10', 'Central bank raises rates with PM\u2019s blessing', 'Governor Iyer raised rates half a point. Markets dipped; the rupee firmed.', ['iyer', 'Thank you. I will try not to make you regret it before Thursday.']],
        ['"Wait one quarter, Governor. I am asking."', 'inf+0.2 gdp+0.1 biz+2 @iyer-12 free-2', 'Central bank holds rates amid government pressure', 'Insiders say the Governor deferred a hike after a long meeting with the Prime Minister.', ['iyer', 'One quarter. I will write down that you asked, Prime Minister. Governors keep very good diaries.']],
        ['"Leave rates. I will cap food prices myself."', 'inf-0.2 farm-5 mid+3 work+2 treas-0.3', 'Government caps prices of onions and pulses', 'Farmers\u2019 groups condemned the order; urban households welcomed it.', ['iyer', 'Price controls. My predecessors tried them too. Their portraits are on that wall.']]] }),
    family: () => pick([
      () => ({ title: 'A Quiet Dinner', place: 'The residence, Indrapur', bg: 'home', lines: [
        [null, 'For once there are no aides at the table. Nandini has cooked, which she only does when she has something to say.'],
        ['nandini', `${lastT ? 'I watched the news tonight. \u2018' + lastT + '\u2019, they called it.' : 'I watched you on the news tonight.'} You sounded like Dubey. You never used to sound like anyone.`],
        ['kabir', 'Maa, he is the Prime Minister. He is supposed to sound like a Prime Minister.'],
        ['nandini', 'I have been invited to sing at the Himavat winter festival. The organisers want to know if the Prime Minister\u2019s wife is coming, or just me.'],
        [null, 'The dal is getting cold. Somewhere downstairs a telephone is ringing for you.']],
        choices: [
          ['"Go. Sing. Be yourself there, for both of us."', 'him-3 min+2 old-2 @nandini+12 @dawa+5', 'PM\u2019s wife to perform at Himavat festival', 'Nandini Kashyap will sing in Kherpa next month, the first such visit by a Prime Minister\u2019s family in years.', ['nandini', 'For both of us. All right. Then you will listen to the recording, all of it, without your phone.']],
          ['"Not this year. It will look like a message."', '@nandini-12 old+2', 'PM\u2019s family skips Himavat festival', 'The residence cited security advice.', ['nandini', 'A message. Yes. I suppose that is what I am now.']],
          ['Ignore the telephone. Stay at the table.', '@nandini+8 @kabir+6 pc-1', 'PM takes rare evening off', 'Officials said the Prime Minister was \u2018unavailable until morning\u2019, a first since he took office.', [null, 'The telephone rings eleven times and stops. Nandini puts a second helping on your plate without asking.']]] }),
      () => ({ title: 'Kabir\u2019s Pitch', place: 'The residence, Indrapur', bg: 'home', lines: [
        [null, 'Kabir arrives with a laptop and the energy of a man who has not slept.'],
        ['kabir', 'Papa, our software can track every ration card in the country. No leaks, no ghosts. The ministry has a tender out. We are the best bid. Honestly.'],
        ['neha', 'He may well be the best bid, sir. That will not be the headline.'],
        ['nandini', 'He has worked for two years for this. Do not make him pay for your surname.'],
        ['kabir', 'I am not asking for a favour. I am asking you not to block me because of who you are.']],
        choices: [
          ['"Then you withdraw. I am sorry."', '@kabir-15 @nandini-5 mid+3 ref+3', 'PM\u2019s son withdraws from ration-card tender', 'Kabir Kashyap\u2019s firm pulled out of the bid, citing \u2018the appearance of conflict\u2019.', ['kabir', 'Two years, Papa. Fine. I hope the headline is worth it.']],
          ['"Bid. And I recuse myself, in public."', '@kabir+8 mid-2 free+2', 'PM recuses from tender involving his son', 'The Prime Minister announced he would play no part in the ration-card contract award.', ['kabir', 'In public. So everyone knows I needed you to step aside. Thanks, I think.']],
          ['"Let the officials decide. Quietly."', '@kabir+12 mid-5 youth-2 old+2 +ai_kabir_tender', 'PM\u2019s son wins ration-card contract', 'Opposition parties demanded to see the evaluation file.', ['neha', 'Quietly, sir. I will make sure the file is very thick and very boring.']]] })
    ])(),
    party: () => ({ title: 'Forty Signatures', place: 'JPP headquarters, Indrapur', bg: 'hall', lines: [
      [null, `A letter is circulating among JPP MPs. It praises your leadership in the first paragraph and buries it in the third.`],
      ['neha', `Forty signatures so far, mostly ${FACTIONS[weakFac][0]}. Their faction mood is at ${Math.round(G.fac[weakFac])}. They feel spent and unthanked.`],
      ['pal', 'Nobody wants to replace you, Prime Minister. We want to be heard before the decisions, not after the headlines.'],
      ['dubey', 'I did not write the letter. I also did not tear it up. A party president must listen to his members.'],
      [null, 'Dubey\u2019s glass of water is untouched. He has never needed to drink while others sweat.']],
      choices: [
        ['Invite all forty to breakfast. Listen for three hours.', `${weakFac}+7 pc-1 @dubey+3`, 'PM hosts rebel MPs at breakfast', 'Forty JPP MPs left the residence describing the meeting as \u2018frank and long\u2019.', ['pal', 'Three hours, Prime Minister. That is two hours and fifty minutes more than we expected.']],
        ['"Names. I want every name, and their portfolios."', `${weakFac}-6 old+2 stab+1 @dubey-6 @pal-10`, 'PM moves against letter-writing MPs', 'Two signatories lost committee posts within a day.', ['dubey', 'Names. Of course. Only remember, Arvind-ji, a list can be written in both directions.']],
        ['Ask Dubey to make it go away, at his price.', `${weakFac}+3 old+5 ref-3 @dubey+10 +ai_owes_dubey`, 'JPP dissent fizzles after Dubey intervenes', 'The letter has quietly disappeared. Its signatories, aides say, have been \u2018reassured\u2019.', ['dubey', 'Consider it gone. We will discuss the price another day, when you are less busy.']]] }),
    press: () => ({ title: 'Prime Time', place: 'Nation First TV studios, Saagarpur', bg: 'press', lines: [
      [null, 'Vikrant Oberoi\u2019s programme has run the same graphic for six nights: your face, split down the middle, under the word WEAK.'],
      ['oberoi', `Prime Minister, come on the show. One hour. The nation has questions${lastT ? ' about \u2018' + lastT + '\u2019' : ''}, and so do I.`],
      ['neha', 'He interrupts every guest every eleven seconds. We timed it. It is also the highest-rated hour on television.'],
      ['mehra', 'Vikrant is a performer, Arvind. A licence review at the ministry would calm him. I am only saying what you are thinking.'],
      ['zoya', 'If you touch his licence, you will have made him a martyr, and you will have made me next.']],
      choices: [
        ['Go on the show. Take every question.', 'mid+3 youth+3 pc-1 @oberoi+8', 'PM faces Oberoi in combative interview', 'The hour-long interview drew record ratings. Both men claimed victory.', ['oberoi', 'Wonderful. Wear something light, Prime Minister. The studio lights are very hot.']],
        ['Ignore him. Give a long interview to the Herald instead.', 'mid+2 free+2 @zoya+8 @oberoi-8', 'PM snubs Nation First, talks to the Herald', 'In a rare long-form interview, Kashyap spoke about doubt, coalition and his father.', ['zoya', 'A long interview. Good. I will ask you about your father, and you will answer.']],
        ['Order a review of the channel\u2019s licence.', 'free-6 old+3 mid-3 @oberoi-20 @mehra+5 @zoya-10', 'Ministry reviews Nation First licence', 'Press bodies called the review \u2018a warning shot at every newsroom\u2019.', ['zoya', 'There it is. Tell Vikrant he owes you his ratings for a year.']]] }),
    court: () => ({ title: 'Notice from the Bench', place: 'Supreme Court, Indrapur', bg: 'court', lines: [
      [null, 'The registry sends notice before lunch. The Chief Justice has taken up the matter on his own motion.'],
      ['cj', law ? `The Court will examine whether the ${law} respects the basic structure. The government will be heard. It will not be hurried.` : 'The Court has before it eleven deaths in police custody this year. The Court would like to know what the Union intends to do about them.'],
      ['home', 'The Bench is reaching, Prime Minister. If we bend now, every policy goes through that courtroom first.'],
      ['fatima', 'Or we go in with clean hands and win. Courts are kind to governments that are not afraid of them.'],
      [null, 'The Attorney General waits on the line for instructions.']],
      choices: [
        ['"Cooperate fully. Send our best lawyer."', 'free+3 ref+3 old-2 @cj+10', 'Government welcomes Supreme Court scrutiny', 'The Attorney General promised \u2018every document the Bench requires\u2019.', ['fatima', 'Clean hands, then. I will send you the names of three people who should argue it.']],
        ['"Argue jurisdiction. Delay."', 'free-2 old+3 @cj-8', 'Centre questions Court\u2019s jurisdiction', 'Government lawyers argued the matter belonged to Parliament, not the Bench.', ['fatima', 'Delay. The Bench will notice. Benches always notice.']],
        ['"Brief the press on judicial overreach."', 'free-5 old+5 mid-3 @cj-20 +ai_court_feud', 'Ministers attack \u2018judicial overreach\u2019', 'Two Cabinet ministers criticised the Bench in unusually sharp terms.', [null, 'The line to the Attorney General is quiet for a long moment. Then she asks you to repeat the instruction, slowly.']]] }),
    security: () => ({ title: 'The Convoy at Kherpa', place: 'Situation room, Indrapur', bg: 'mountain', lines: [
      [null, `Unrest in Himavat stands at ${Math.round(G.m.him)}. At dawn a paramilitary convoy was ambushed on the Kherpa road. Six dead.`],
      ['home', 'The group is new. It calls itself the Snow Lions. They want the valley to see that the Centre bleeds.'],
      ['grewal', 'My men can seal the district in twelve hours. Sealing it will not make it love us.'],
      ['dawa', 'Every time you send more trucks, my boys stop listening to me and start listening to them. Give me something to carry home.'],
      [null, 'The bodies will arrive at the airport tonight. The cameras are already there.']],
      choices: [
        ['Seal the district. Hunt them down.', 'him+6 stab+3 old+4 min-3 free-3 @dawa-12 @grewal+6', 'Army seals Kherpa district after ambush', 'Troops began house-to-house searches; mobile networks were cut.', ['dawa', 'Then I have nothing to carry home. They will find something else to carry.']],
        ['Receive the bodies yourself, then announce talks with Dawa.', 'him-5 stab-1 old-4 min+3 @dawa+12 pc-1', 'PM mourns soldiers, offers Himavat talks', 'Kashyap stood at the airport for two hours before announcing a new dialogue with the HPF.', ['grewal', 'There will be an honour guard at the airport. The men will be watching your face, sir.']],
        ['Quiet intelligence work. No announcements.', 'him-1 stab+1 free-1', 'Centre stays silent on Kherpa ambush', 'Officials refused to comment on the response, saying operations were \u2018ongoing\u2019.', ['home', 'No announcements. The cameras will make one for us by tonight.']]] }),
    coalition: () => {
      const p = partners[0];
      if (p === 'ksd') return { title: 'The Kisan Ultimatum', place: 'Kisan Bhavan, Indrapur', bg: 'field', lines: [
        [null, `Mahender Singh has not taken his shoes off, which means the meeting will be short. KSD trust stands at ${Math.round(G.trust.ksd)}.`],
        ['mahender', 'Hail flattened the wheat in Panchnad. Insurance companies say \u2018act of God\u2019. My farmers say \u2018act of government\u2019.'],
        ['agri', 'A special payout would cost four thousand crore. Every other state will ask for the same tomorrow.'],
        ['mahender', 'Fifteen seats, Prime Minister. I have never had to count them aloud before. Do not make me start.'],
        [null, 'He finally sits. That is not a good sign either.']],
        choices: [
          ['"Pay the farmers in full."', 'treas-0.4 farm+4 tr.ksd+10 st.pan+2 biz-2', 'Centre announces Panchnad hail relief', 'KSD chief Mahender Singh called the package \u2018a promise kept\u2019.', ['mahender', 'Good. I will tell them in Panchnad that Indrapur still remembers where its food comes from.']],
          ['"Half now, and a proper crop-insurance law."', 'treas-0.2 farm+2 tr.ksd+4 ref+2', 'Panchnad farmers get partial relief', 'The government promised a reformed crop-insurance scheme by the Budget.', ['mahender', 'Half, and a law. My farmers cannot eat a law, Prime Minister. But I will carry it to them.']],
          ['"Count them aloud, then."', 'tr.ksd-12 old+2 treas+0.1 @mahender-10', 'KSD-government rift widens', 'Mahender Singh walked out of the meeting without comment.', [null, 'Mahender Singh stands, counts to fifteen under his breath, and leaves without another word.']]] };
      return { title: 'The Southern Price', place: 'Dakshina Bhavan, Indrapur', bg: 'dinner', lines: [
        [null, `Elango hosts dinner, which means he has a list. DSK trust stands at ${Math.round(G.trust.dsk ?? 50)}.`],
        ['elango', 'The Centre has made Hindavi compulsory in the new civil-service exam. My students write in their mother tongue, or they do not write.'],
        ['neha', 'It was a ministry circular, sir. Nobody upstairs saw it. Nobody upstairs will be believed.'],
        ['elango', 'Twenty-four seats, Arvind. I ask for a circular to be withdrawn. Next time I will not ask.'],
        [null, 'The food is excellent. Nobody is eating.']],
        choices: [
          ['"Withdrawn by morning, with an apology."', 'tr.dsk+10 st.dak+2 old-3 @elango+10', 'Centre withdraws Hindavi exam circular', 'DSK leaders celebrated in Dakshina; RDP leaders called it \u2018surrender\u2019.', ['elango', 'An apology too. Then eat, Arvind. The food was never the problem.']],
          ['"Every language, every exam. Let us widen it."', 'tr.dsk+6 treas-0.2 min+2 ref+2', 'Civil-service exam to be held in all languages', 'The government expanded the exam to every scheduled language.', ['elango', 'Every language. You turned my complaint into your policy. That is either generous or clever.']],
          ['"The circular stays. It is one exam."', 'tr.dsk-12 old+3 st.dak-2 @elango-12', 'Elango warns Centre over language row', 'The DSK chief said his party would \u2018reconsider its options\u2019.', ['elango', 'One exam. Then I will need only one reason.']]] };
    },
    state: () => ({ title: 'The Governor\u2019s Report', place: 'Home Ministry, Indrapur', bg: 'office', lines: [
      [null, `A sealed report from the Governor of ${stN}, which is ruled by the ${PARTIES[G.gov[st]]?.short || 'opposition'}.`],
      G.flags.no_prule ? ['home', `Riots in two districts, the state police standing aside. Under the Federal Compact the Governor can only recommend that we offer help.`] : ['home', `Riots in two districts, the state police standing aside. The Governor recommends President\u2019s Rule. Constitutionally, we are covered.`],
      ['fatima', 'Constitutionally, we are always covered. That is what makes it dangerous.'],
      G.flags.no_prule ? ['dubey', `You gave away the Centre\u2019s brake on the states, Arvind-ji. Now we watch ${stN} burn politely.`] : ['dubey', `Six months of central rule and we contest ${stN} with the machine in our hands. I would not waste this.`],
      [null, 'The President will sign whatever the Cabinet sends him. He has said so, with visible reluctance.']],
      choices: [
        ['Send central forces, but leave the state government in place.', `stab+3 st.${st}+1 free+1 treas-0.1`, `Central forces sent to ${stN}, no President\u2019s Rule`, 'The Centre deployed forces at the state\u2019s request and rejected calls to dismiss its government.', ['fatima', 'Help without the takeover. They will call it weakness, and they will be wrong.']],
        ...(G.flags.no_prule || G.prule?.[st] ? [] : [['Advise President\u2019s Rule. Send the proclamation to the President.', `stab+1 old+3 pc-1 prp.${st}+2`, `Cabinet advises President\u2019s Rule in ${stN}`, 'Opposition parties called it \u2018a murder of federalism\u2019. The President has yet to sign.', ['dubey', 'Good. Now let us hope Bose remembers that he signs what the Cabinet sends him, Arvind-ji.']]]),
        ['Call the Chief Minister. Offer help, in private.', `stab+1 st.${st}-1 ref+2${CHARS[PARTIES[G.gov[st]]?.leader] ? ' @' + PARTIES[G.gov[st]].leader + '+6' : ''}`, `PM calls ${stN} CM amid riots`, 'The two leaders spoke for forty minutes. Neither side would describe the call.', ['home', 'A private call. If it goes wrong, sir, it will not stay private for long.']]] }),
    labour: () => ({ title: 'The Mill Gates', place: 'Jute mills, Gaudadesh', bg: 'field', lines: [
      [null, `Fourteen jute mills on strike. Two hundred thousand workers. Worker approval: ${Math.round(G.blocs.work)}%.`],
      ['ghosh', 'The owners closed three mills to move to Hanlong-made synthetics. Your ministry approved it in a week. My workers waited eleven years for a wage board.'],
      ['leela', 'The mills are losing money on every bale. Propping them up is a pension scheme with machines.'],
      ['pal', 'Then call it a pension scheme. These are our people. They voted for us before they voted for Ghosh.'],
      [null, 'Ghosh lights a cigarette in the Prime Minister\u2019s office. Nobody stops him.']],
      choices: [
        ['Set up the wage board and a mill revival fund.', 'work+6 treas-0.4 biz-3 pop+4 @ghosh+10', 'Centre announces jute wage board and revival fund', 'Unions called off the strike after the Centre promised \u20b94,000 crore.', ['ghosh', 'Eleven years. I will tell them it took a strike and a Prime Minister. In that order.']],
        ['Retraining and severance, not subsidies.', 'work-2 ref+4 biz+3 treas-0.2 gdp+0.1', 'Jute workers offered retraining, not revival', 'The package drew cautious praise from economists and anger at the mill gates.', ['ghosh', 'Retraining. For what, Prime Minister? The mills were the only thing in those towns.']],
        ['Invoke the Essential Services Act. End the strike.', 'work-7 biz+4 free-3 stab+2 @ghosh-15', 'Government invokes essential services law against jute strike', 'The order makes further strikes in the mills a criminal offence.', [null, 'Ghosh stubs the cigarette out on the edge of your desk and leaves the mark there.']]] }),
    military: () => ({ title: 'The Colonel\u2019s Letter', place: 'Defence Ministry, Indrapur', bg: 'border', lines: [
      [null, 'A letter from a serving colonel has reached every newsroom: rifles that jam, boots that split, radios bought in 2009.'],
      ['grewal', 'He broke the chain of command. He also told the truth. I would like to be allowed to say both.'],
      ['def', 'The procurement files are worse than the letter. Three contracts, one middleman, and his name keeps appearing at party fundraisers.'],
      ['nair', 'If we court-martial the colonel, every officer learns silence. If we do not, every officer learns letters.'],
      [null, `Treasury: \u20b9${G.m.treas} lakh crore. Emergency procurement would cost a fifth of it.`]],
      choices: [
        ['Protect the colonel. Order emergency procurement.', 'treas-0.6 stab+2 old-3 ref+3 @grewal+12', 'PM shields whistleblower, orders new rifles', 'The colonel will face no action. The Defence Ministry fast-tracked a rifle tender.', ['grewal', 'Thank you, sir. I will tell him he was right, and that he must never do it again.']],
        ['Discipline the colonel. Audit the contracts quietly.', 'stab+1 free-2 @grewal-6 @nair+5', 'Colonel removed from command; contracts under audit', 'The Army confirmed disciplinary proceedings. The Defence Ministry said an audit was under way.', ['nair', 'Every officer learns silence, then. I hope the audit is louder than he was.']],
        ['"Name the middleman. Whoever he dines with."', 'mid+4 ref+5 old-7 @goenka-15 @dubey-6 pc-1', 'Defence middleman named; JPP donors exposed', 'The Defence Minister tabled the procurement files. Several JPP fundraisers went quiet.', ['def', 'Then you should know, Prime Minister. One of those dinners was at the party treasurer\u2019s house.']]] })
  };
  const make = T[topic] || T.economy;
  const s = make();
  const used = new Set(G.ai?.titles || []);
  let sc = s;
  if (used.has(sc.title)) { for (const t of TOPICS) { const alt = T[t](); if (!used.has(alt.title)) { sc = alt; break; } } }
  return {
    title: sc.title, place: sc.place, bg: sc.bg,
    lines: sc.lines.map(([sp, text]) => ({ sp, text })),
    choices: sc.choices.map(([text, fx, h, l, re]) => ({ text, fx, h, l, ...(re ? { re: [{ sp: re[0], text: re[1] }] } : {}) }))
  };
}
