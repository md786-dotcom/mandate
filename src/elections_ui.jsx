import { h, Fragment } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import { register, MODS } from './registry.js';
import { PARTIES, PORDER, STATES, SORDER, BLOCS, CHARS, FACTIONS, STATE_POLLS, MAJ, turnInfo, TERM_LIMIT, ORD } from './world.js';
import { MAP, COAST, LABEL } from './mapdata.js';
import { Rich, Bar, Hints, pct, money, Portrait, SceneBg, Hemicycle, E, sfx, reLines, showReaction } from './ui.jsx';
import * as X from './elections.js';
import css from './elections.css';

if (typeof document !== 'undefined') { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const P = p => PARTIES[p] || PARTIES.oth;
const COLS = Object.fromEntries(Object.entries(PARTIES).map(([k, v]) => [k, v.col]));
const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 10) / 10);
const cr = v => '₹' + Math.round(v) + ' cr';
const nm = id => CHARS[id]?.n || id;
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const warmLabel = w => w >= 20 ? 'Warm' : w >= 5 ? 'Open' : w >= -10 ? 'Wary' : w >= -25 ? 'Cold' : 'Hostile';
const Sw = ({ p }) => <span class="sw" style={{ background: P(p).col }} />;

/* ---------- shared layout: a scene with a speaker on the left, a panel on the right ---------- */
export function Scene({ bg = 'office', who, line, kicker, title, sub, children, foot, cls = '' }) {
  return <div class={'ex-scene ' + cls}>
    <SceneBg bg={bg} />
    <div class="ex-stage">{who && CHARS[who] && <><Portrait id={who} /><div class="nameplate"><b>{CHARS[who].n}</b><span>{CHARS[who].r}</span></div></>}</div>
    <aside class="ex-panel">
      <div class="ex-head"><div class="kicker">{kicker}</div><h2>{title}</h2>{sub && <p class="muted small">{sub}</p>}</div>
      <div class="ex-body">{line && who && <p class="ex-line"><span class="who">{nm(who).toUpperCase()}</span> <Rich G={null} text={line} /></p>}{children}</div>
      {foot && <div class="ex-foot">{foot}</div>}
    </aside>
  </div>;
}
// a wide board for data-heavy screens
export function Board({ bg = 'night', kicker, title, sub, children, foot, side }) {
  return <div class="ex-scene ex-boardwrap"><SceneBg bg={bg} />
    <div class="ex-board">
      <div class="ex-bhead"><div><div class="kicker">{kicker}</div><h2>{title}</h2></div>{sub && <p class="muted small">{sub}</p>}</div>
      <div class={'ex-bbody' + (side ? ' split' : '')}>{side && <div class="ex-side">{side}</div>}<div class="ex-main">{children}</div></div>
      {foot && <div class="ex-foot">{foot}</div>}
    </div></div>;
}
export const Shares = ({ sh, max = 60, top = 5 }) => <div class="shares">{Object.entries(sh).sort((a, b) => b[1] - a[1]).slice(0, top).map(([p, v]) => <div class="srow"><Sw p={p} /><span>{P(p).short}</span><Bar v={v} max={max} col={P(p).col} /><b>{pct(v)}</b></div>)}</div>;
const Opt = ({ sel, dis, onClick, title, children, right }) => <button class={'ex-opt' + (sel ? ' sel' : '')} disabled={dis} onClick={() => { sfx('click'); onClick(); }}><span class="ex-ot"><b>{title}</b>{right && <span class="ex-or">{right}</span>}</span>{children}</button>;
const Eff = ({ v, unit = ' pts' }) => <span class={'ex-eff ' + (v > 0.05 ? 'up' : v < -0.05 ? 'down' : '')}>{sg(v)}{unit}</span>;
function TallyBar({ parts, total, need, label }) {
  return <div class="ex-tally">{label && <div class="ex-tl">{label}</div>}<div class="ex-tbar">{parts.map(([p, n, c, ld]) => n > 0 && <i class={ld ? 'ld' : ''} style={{ width: n / total * 100 + '%', background: c || P(p).col }} title={p} />)}<span class="need" style={{ left: need / total * 100 + '%' }} /></div></div>;
}

/* ---------- map ---------- */
export function MiniMap({ fill, op, sel, onSel, mark, txt }) {
  return <svg viewBox="40 0 940 990" class="ex-map">
    <path d={COAST} fill="#1b1d20" stroke="#3a3830" stroke-width="6" />
    {SORDER.filter(s => MAP[s]).map(s => <path d={MAP[s]} fill={fill(s)} opacity={op ? op(s) : 0.85} stroke={sel === s ? '#f2e2b8' : '#0e0f11'} stroke-width={sel === s ? 8 : 3} onClick={() => onSel?.(s)} class={onSel ? 'st' : ''} />)}
    <circle cx="350" cy="250" r="24" fill={fill('ind')} opacity={op ? op('ind') : 0.85} stroke={sel === 'ind' ? '#f2e2b8' : '#0e0f11'} stroke-width={sel === 'ind' ? 7 : 3} onClick={() => onSel?.('ind')} class={onSel ? 'st' : ''} />
    {SORDER.filter(s => LABEL[s]).map(s => <text x={LABEL[s][0]} y={LABEL[s][1]} class="mlabel">{STATES[s].name}</text>)}
    {txt && SORDER.filter(s => LABEL[s] && txt(s)).map(s => <text x={LABEL[s][0]} y={LABEL[s][1] + 26} class="ex-mtxt">{txt(s)}</text>)}
    {mark && SORDER.filter(s => LABEL[s] && mark(s)).map(s => <circle cx={LABEL[s][0]} cy={LABEL[s][1] - 34} r="11" fill="#f2e2b8" stroke="#111" stroke-width="3" />)}
  </svg>;
}

/* ================= COUNTING DAY (shared by state and Lok Sabha counts) ================= */
// presentation only: the engine's result is split into declarations revealed one at a time; totals are unchanged
const hstr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const prng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const addTo = (o, s) => { for (const [p, v] of Object.entries(s)) if (v > 0) o[p] = (o[p] || 0) + v; return o; };
const clockAt = (i, K, a, b) => { const m = Math.round((a + (b - a) * i / Math.max(1, K)) / 5) * 5, h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const fade = c => (c && c.length === 7 ? c + '59' : c);
const chips = seats => Object.entries(seats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([p, v]) => <span class="ex-chip"><Sw p={p} />{P(p).short} {v}</span>);

// milestones along the count: what the war room says, and when
function countEvents(steps, ours, foe, N, maj) {
  const ev = [null], tot = {};
  let d = 0, closeUsed = false;
  steps.forEach((x, k) => {
    const i = k + 1, po = ours(tot), pt = foe(tot), pd = d;
    addTo(tot, x.seats); d += x.n;
    const o = ours(tot), t = foe(tot), lead = o - t, plead = po - pt, rem = N - d;
    const mood = Math.abs(lead) <= Math.max(2, d * 0.04) ? 'close' : lead > 0 ? 'ahead' : 'behind';
    let e = null;
    if (o >= maj && po < maj) e = 'maj_us';
    else if (t >= maj && pt < maj) e = 'maj_them';
    else if (o + rem < maj && po + (N - pd) >= maj) e = 'short';
    else if (i === steps.length) e = 'final';
    else if (i >= 3 && lead * plead < 0) e = 'flip';
    else if (d >= N / 2 && pd < N / 2) e = 'half';
    else if (!closeUsed && i >= 2 && (mood === 'close' || x.close)) { e = 'close'; closeUsed = true; }
    else if (i === 1) e = 'first';
    ev.push(e && { e, i, mood: e === 'final' ? (o >= maj ? 'won' : t >= maj ? 'lost' : 'hung') : e === 'flip' ? (lead > 0 ? 'ahead' : 'behind') : mood });
  });
  return ev;
}
// one sentence each; S is the state for an assembly count, null for the Lok Sabha
function reaction(ev, S, x) {
  const k = ev ? ev.e : 'intro', m = ev ? ev.mood : 'close', cs = x.cs, csN = cs === 'desai' ? 'Desai' : 'Neha';
  const pick = o => o[m] || o.close || Object.values(o)[0];
  if (k === 'intro') return { who: cs, at: 'In the war room', t: S ? `The first trends from ${S} will be in within the hour; the postal ballots always flatter us, so nobody smiles yet.` : 'Postal ballots come first, Prime Minister, and they always flatter the government, so nobody in this room smiles before ten.' };
  if (k === 'first') return { who: 'oberoi', at: 'Nation First TV, live', t: pick(S ? {
    ahead: `The first rounds from ${S} lean towards the JPP, and the party office in Indrapur is already ordering sweets.`,
    behind: `Early rounds from ${S} are bad for the JPP, and somebody in the state unit is learning how short a career can be.`,
    close: `The first rounds from ${S} are split down the middle, so do not touch that remote.` } : {
    ahead: 'The first state has gone the Prime Minister\u2019s way, and Shekhawat\u2019s people will be calling it a fluke until lunch.',
    behind: 'First blood to Shekhawat, and somewhere in Panchavati a very expensive war room has gone very quiet.',
    close: 'One state declared and nothing to separate them, so stay with Nation First, because this will be a long day.' }) };
  if (k === 'half') return { who: cs, at: 'In the war room', t: pick(S ? {
    ahead: `Half of ${S} has declared and we are ahead; I would like the rest of the day to be very boring.`,
    behind: `Half of ${S} has declared and we are trailing, so I have asked the state unit to put its excuses in writing.`,
    close: `Half of ${S} is in, and the two sides are separated by a handful of seats and a great deal of shouting.` } : {
    ahead: 'Half the House is declared and we are in front, so nobody in this room says the word majority until I do.',
    behind: 'Half the House is declared and we are behind where we needed to be, so I have started a list of phone numbers.',
    close: 'Half the House is in, and the gap is smaller than the margin of error of every poll we paid for.' }) };
  if (k === 'close') return { who: 'dubey', at: 'JPP headquarters', t: pick({
    ahead: 'We are in front by a whisker, Arvind-ji, and whiskers have a way of falling off.',
    behind: 'We are behind by a whisker, and in forty years I have seen whiskers decide more governments than manifestos.',
    close: S ? `${S} is a coin toss now, Arvind-ji, and I have never trusted coins.` : 'Every state still counting is a coin toss now, Arvind-ji, and I have never trusted coins.' }) };
  if (k === 'flip') return { who: 'oberoi', at: 'Nation First TV, live', t: m === 'ahead'
    ? (S ? `The lead in ${S} has changed hands, and the JPP is in front again.` : 'The lead has changed hands, the Prime Minister is back in front, and somewhere Shekhawat is reaching for the remote.')
    : (S ? `The lead in ${S} has changed hands, and the JPP\u2019s state office has stopped answering its phones.` : 'The lead has changed hands, and for the first time today the opposition is in front.') };
  if (k === 'maj_us') return { who: 'nandini', at: x.away ? 'On the phone from Saagarpur' : 'At home', t: S
    ? (x.away ? `They are saying ${S} is yours on the radio in Amma\u2019s kitchen, and the neighbours are pretending they always voted for you.` : `They are saying ${S} is yours on every channel, and even the cook is pretending he always voted for you.`)
    : (x.away ? `They are setting off crackers in the lane outside Amma\u2019s flat, and I wanted you to hear it from me before you heard it from ${csN}.` : 'They have just said the number on Oberoi\u2019s channel, and he looked like a man swallowing a fishbone, so come home when you can.') };
  if (k === 'maj_them') return { who: x.rival, at: S ? `${P(x.rp).short} headquarters` : 'RDP headquarters', t: S ? `${S} has made its choice, Prime Minister, and it was not you.` : 'The country has counted, Kashyap, and I would advise you to leave Panchavati with more dignity than you governed it.' };
  if (k === 'short') return { who: 'dubey', at: 'JPP headquarters', t: S ? `The arithmetic in ${S} is gone, Arvind-ji, and whatever happens next happens in the Governor\u2019s drawing room or not at all.` : 'Even if we win every seat still being counted we cannot reach the line, Arvind-ji, so think about whose call you will take tonight.' };
  return { who: cs, at: 'In the war room', t: pick(S ? {
    won: `${S} is ours, Prime Minister, and the Rajya Sabha has just become a little less hostile.`,
    hung: `Nobody has a majority in ${S}, so the Governor\u2019s telephone is now the most important instrument in the state.`,
    lost: `${S} is lost, Prime Minister; the state unit will say it was your fault, and I have already drafted the reply.` } : {
    won: 'It is done, Prime Minister, and for once the exit polls can say they were not wrong about everything.',
    hung: 'Nobody has the numbers, which means the next six hours will matter more than the last ninety days.',
    lost: 'It is over, Prime Minister; I will draft the letter to the President whenever you are ready.' }) };
}
/* The board. steps: [{name, sub, n, seats, note, tag, close}]; ours: our side (JPP first); right: parties anchored on the right, centre to edge */
function CountBoard({ G, kicker, S, steps, N, maj, ours, left, right, rev, setRev, verdict, rival, rp, clock, map, LEADS = 2 }) {
  const [auto, setAuto] = useState(false);
  const K = steps.length, done = rev >= K;
  const won = {}, lead = {};
  for (const x of steps.slice(0, rev)) addTo(won, x.seats);
  for (const x of steps.slice(rev, rev + LEADS)) addTo(lead, x.seats);
  const oursF = t => ours.reduce((a, p) => a + (t[p] || 0), 0);
  // Lok Sabha: the whole opposing bloc; state: the largest single rival
  const foe = S ? t => Math.max(0, ...[...right, ...left].filter(p => !ours.includes(p) && p !== 'oth').map(p => t[p] || 0)) : t => right.reduce((a, p) => a + (t[p] || 0), 0);
  const ev = countEvents(steps, oursF, foe, N, maj);
  let ri = rev; while (ri > 0 && !ev[ri]) ri--;
  const R = reaction(ri ? ev[ri] : null, S, { cs: G.flags.neha_gone ? 'desai' : 'neha', away: !!G.flags.nandini_saagarpur, rival, rp });
  const decl = sum(won), led = sum(lead), ow = oursF(won), ol = oursF(lead);
  const go = n => {
    const e = ev[n];
    sfx(e?.e === 'maj_us' ? 'pass' : e?.e === 'maj_them' || e?.e === 'short' ? 'fail' : n >= K ? 'bell' : 'page');
    setRev(n);
  };
  const next = () => go(Math.min(K, rev + 1));
  const skip = () => { setAuto(false); go(K); };
  useEffect(() => {
    if (!auto || done) return;
    const id = setTimeout(next, ev[rev] && rev ? 2600 : 1200);
    return () => clearTimeout(id);
  }, [auto, rev, done]);
  // hemicycle and tally: our side builds from the left, the rival from the right, undeclared in the middle
  const hs = {}, hc = { ...COLS, _: '#2a2b2e' }, hord = [], bar = [];
  for (const p of left) { hs[p] = won[p] || 0; hs[p + '~'] = lead[p] || 0; hc[p + '~'] = fade(P(p).col); hord.push(p, p + '~'); bar.push([p, won[p] || 0], [p, lead[p] || 0, fade(P(p).col), 1]); }
  hs._ = N - decl - led; hord.push('_'); bar.push(['_', N - decl - led, 'transparent']);
  for (const p of right) { hs[p] = won[p] || 0; hs[p + '~'] = lead[p] || 0; hc[p + '~'] = fade(P(p).col); hord.push(p + '~', p); bar.push([p, lead[p] || 0, fade(P(p).col), 1], [p, won[p] || 0]); }
  const hemi = <Hemicycle seats={hs} order={hord} total={N} colors={hc} majority={`${ow} / ${maj}`} />;
  const mid = left.filter(p => !ours.includes(p));
  const cell = (lbl, col, w, l) => <span class="cn-cell"><i style={{ background: col }} />{lbl}<b>{w}</b>{l > 0 && <small>+{l}</small>}</span>;
  const cur = rev > 0 ? steps[rev - 1] : null;
  const upcoming = steps.slice(rev, rev + LEADS);
  const side = map ? map(rev) : <>{hemi}<div class="legend">{[...left, ...right.slice().reverse()].filter(p => won[p] || lead[p]).map(p => <span><i style={{ background: P(p).col }} />{P(p).short} {won[p] || 0}{lead[p] ? <span class="muted"> +{lead[p]}</span> : ''}</span>)}</div></>;
  return <Board bg="night" kicker={`${kicker} · ${clockAt(rev, K, clock[0], clock[1])}`}
    title={done ? `All ${N} seats declared` : cur ? `${cur.name} declares` : 'Counting begins'}
    sub={`${maj} for a majority · ${decl} of ${N} declared${led ? ` · leads in ${led} more` : ''}`}
    side={side}
    foot={done ? <button class="btn primary" onClick={() => { sfx('bell'); verdict(); }}>The verdict</button> : <>
      <button class={'btn ghost cn-auto' + (auto ? ' on' : '')} onClick={() => { sfx('click'); setAuto(!auto); }}>{auto ? 'Auto: on' : 'Auto: off'}</button>
      <button class="btn" onClick={skip}>Skip to the end</button>
      <button class="btn primary" onClick={() => { setAuto(false); next(); }}>Next result</button></>}>
    <div class="cn-main">
      <div class="cn-top">{map && <div class="cn-hemi">{hemi}</div>}
        <div class="cn-score">
          <div class="cn-head"><span>{ours.length > 1 ? 'JPP and allies' : 'JPP'}</span><b class={ow >= maj ? 'good' : ''}>{ow}</b><span class="muted">won{ol ? ` · ${ol} leading` : ''} · {Math.max(0, maj - ow)} short of {maj}</span></div>
          <div class="cn-parts">{ours.map(p => cell(P(p).short, P(p).col, won[p] || 0, lead[p] || 0))}
            {mid.length > 0 && cell('Others', P('oth').col, mid.reduce((a, p) => a + (won[p] || 0), 0), mid.reduce((a, p) => a + (lead[p] || 0), 0))}
            {right.slice().reverse().map(p => cell(P(p).short, P(p).col, won[p] || 0, lead[p] || 0))}</div>
          <TallyBar parts={bar} total={N} need={maj} />
        </div></div>
      {cur ? <div class="cn-decl" key={'d' + rev}>
        <div class="cn-dh"><b>{cur.name}</b><span class="muted small">{cur.sub}</span>{cur.tag && <span class="cn-tag">{cur.tag}</span>}</div>
        <div class="cn-seats">{chips(cur.seats)}</div>{cur.note && <div class="cn-note">{cur.note}</div>}
      </div> : <div class="cn-decl" key="d0"><div class="cn-dh"><b>Early trends</b><span class="muted small">Postal ballots and the first rounds</span></div>
        <div class="cn-seats">Leading in {led}: {chips(lead)}</div></div>}
      <div class={'cn-react' + (ri === rev ? '' : ' old')} key={'r' + ri}><Portrait id={R.who} />
        <div><div class="cn-rw"><b>{nm(R.who)}</b> · {R.at}</div><p class="cn-rl">{R.t}</p></div></div>
      <div class="cn-log">
        {upcoming.map(x => <div class="cn-row lead"><span>{x.name} <span class="small">counting</span></span><span>Leading: {chips(x.seats)}</span></div>)}
        {steps.slice(0, Math.max(0, rev - 1)).map((x, i) => [x, i]).reverse().map(([x]) => <div class="cn-row"><span><b>{x.name}</b> <span class="muted small">{x.short || ''}</span></span><span>{chips(x.seats)}</span></div>)}
      </div>
    </div>
  </Board>;
}
// an assembly's regions, each declared over two to five rounds, interleaved across the state
function stateSteps(c) {
  const r = c.res, N = r.N, out = [];
  r.rows.forEach((row, ri) => {
    const pool = [];
    for (const p of Object.keys(row.seats).sort()) for (let i = 0; i < Math.max(0, row.seats[p] || 0); i++) pool.push(p);
    const rn = prng(hstr(c.st + row.name + (c.t || 0)));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rn() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const k = Math.max(2, Math.min(5, Math.round(pool.length / N * 12))), L = pool.length;
    for (let j = 0; j < k; j++) {
      const a = Math.round(L * j / k), b = Math.round(L * (j + 1) / k), seats = {};
      for (const p of pool.slice(a, b)) seats[p] = (seats[p] || 0) + 1;
      const top = Object.values(seats).sort((x, y) => y - x);
      out.push({ ri, j, k, row, n: b - a, seats, close: b - a >= 6 && (top[0] || 0) - (top[1] || 0) <= 1, ord: (j + 1) / k + ri * 1e-3 });
    }
  });
  return out.sort((a, b) => a.ord - b.ord);
}

// who governs each state, for maps that are not showing a projection or a count
const govFill = G => s => P(G.gov[s] || 'oth').col;
const GovLegend = ({ G }) => <div class="legend gov-leg2"><span class="muted">Governing party</span>{PORDER.filter(p => SORDER.some(s => G.gov[s] === p)).map(p => <span><i style={{ background: P(p).col }} />{P(p).short} {SORDER.filter(s => G.gov[s] === p).length}</span>)}</div>;
// a projection or result map with a switch to the governing-party view
function MapBox({ G, label, cap, ...m }) {
  const [gov, setGov] = useState(false);
  const tab = (on, t, v) => <button class={'ex-tab' + (on ? ' on' : '')} onClick={() => { sfx('click'); setGov(v); }}>{t}</button>;
  return <div class="ex-mapbox">
    <div class="ex-mtog">{tab(!gov, label, false)}{tab(gov, 'Governing party', true)}</div>
    {gov ? <><MiniMap fill={govFill(G)} op={() => 1} sel={m.sel} onSel={m.onSel} mark={m.mark} /><GovLegend G={G} /></> : <><MiniMap {...m} />{cap}</>}
  </div>;
}

/* ================= STATE ELECTIONS ================= */
// live state issues (states.js), if loaded
const STM = () => MODS.find(m => m.matchVal);
const DOS = () => MODS.find(m => m.dossier)?.dossier;
const DAYS = [{ n: 'Stay in Indrapur', pc: 0, v: 0 }, { n: 'Two days', pc: 1, v: 0.6 }, { n: 'Four days', pc: 2, v: 1.0 }, { n: 'A full week', pc: 3, v: 1.3 }];
const MONEY = [{ n: 'Lean', f: 0, v: 0 }, { n: 'Standard', f: 15, v: 0.4 }, { n: 'Heavy', f: 30, v: 0.7 }, { n: 'Flood the state', f: 50, v: 0.9 }];
const stateAlly = (G, st) => {
  const sh = X.elShares(G, st);
  const c = Object.keys(X.PRES).filter(p => X.PRES[p].includes(st) && (sh[p] || 0) >= 5 && X.warmth(G, p) > -25).sort((a, b) => sh[b] - sh[a]);
  return c[0] ? { p: c[0], sh: sh[c[0]], jsh: sh.jpp } : null;
};
export const lastStatePolls = (G, st) => G.el.polls.filter(p => p.kind === 'state' && p.st === st).slice(-2);
export const scMods = (G, c) => {
  let d = (G.el.prep[c.st] || 0) + sum(c.evd || {}) - (G.gov[c.st] === 'jpp' ? 2 : 0) + (E.approval(G) - 48) * 0.15 - 9 - [0, 2, 3, 4, 5][Math.min(4, (G.term || 1) - 1)];
  const bl = {};
  const add = (o, k) => { for (const b in o) bl[b] = (bl[b] || 0) + o[b] * k; };
  if (c.face) for (const t of c.face.tr) { d += X.TRAITS[t].v * 0.6; add(X.TRAITS[t].bl, 0.6); }
  else d += (E.approval(G) - 48) * 0.12;
  for (const i of c.issues || []) { const I = X.ISSUES[i]; add(I.bl, (I.k ? I.k(G) : 1) * 0.6); }
  d += STM()?.themeBonus(G, c.st, c.issues) || 0; // themes that speak to the state's live issues
  d += DAYS[c.days || 0].v * X.pull(G) + MONEY[c.money || 0].v;
  return { d, bl };
};
const scShares = (G, c, noise) => { const m = scMods(G, c); return X.elShares(G, c.st, { d: m.d + (noise ? X.nrm(G, 'sv' + c.st + G.turn) * 1.4 : 0), bl: m.bl }); };

function PollNote({ G, sc, act, close }) {
  const [ch, setCh] = useState({});
  const [dos, setDos] = useState(null);
  if (dos && DOS()) return h(DOS(), { G, st: dos, label: 'Back to the note', onDone: () => setDos(null) });
  const cost = sc.states.reduce((a, s) => a + (X.STATE_PREP.find(o => o.k === ch[s])?.f || 0), 0);
  const ok = sc.states.every(s => ch[s]) && cost <= G.el.funds;
  const go = () => { sfx('stamp'); act(g => { for (const s of sc.states) { const o = X.STATE_PREP.find(x => x.k === ch[s]); if (o.f) g.el.funds -= o.f; if (o.treas) E.applyFx(g, `treas-${o.treas}`); if (o.fx) E.applyFx(g, o.fx); g.el.prep[s] = o.v; E.log(g, `${STATES[s].name}: ${o.t.toLowerCase()} before the state election.`); } g.done.push(sc.id); }); close(); };
  return <div class="overlay"><div class="memo paperbox ex-memo">
    <div class="kicker">Election Commission of Avanti · Press note</div>
    <h2>{sc.title}</h2>
    <p>The Commission will hold assembly elections next session. {G.flags.neha_gone ? 'Desai' : 'Neha'} has put the file on your desk with a note: <i>"What we do now matters more than what we do in the last fortnight."</i></p>
    {sc.states.map(s => { const sh = X.elShares(G, s); const lp = lastStatePolls(G, s).slice(-1)[0]; const a = stateAlly(G, s); return <div class="ex-pn">
      <div class="ex-pnh"><b>{STATES[s].name}</b><span>{X.ASM[s]} seats · {Math.floor(X.ASM[s] / 2) + 1} for a majority · ruled by the {P(G.gov[s]).short} · {X.rsSeats(s)} Rajya Sabha seats at stake</span>{DOS() && <button class="btn small stx-dosbtn" onClick={() => { sfx('page'); setDos(s); }}>Read the dossier</button>}</div>
      <p class="small">{STATES[s].note} {lp ? `Latest poll (${X.FIRMS[lp.firm].n}): ${Object.entries(lp.sh).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, v]) => `${P(p).short} ${Math.round(v)}`).join(', ')}.` : `Our estimate: JPP ${Math.round(sh.jpp)}%.`}{a ? ` The ${P(a.p).short} is a factor here.` : ''}{STM()?.issueLine ? ` ${STM().issueLine(G, s)}` : ''}</p>
      <div class="mchoices ex-row3">{X.STATE_PREP.map(o => <button class={'mchoice ' + (ch[s] === o.k ? 'sel' : '')} disabled={o.f > G.el.funds} onClick={() => { sfx('click'); setCh({ ...ch, [s]: o.k }); }}><b>{o.t}</b><span class="small">{o.d}</span><span class="small ex-cost">{o.f ? `Party funds ${cr(o.f)}` : o.treas ? `Treasury ${money(o.treas)}` : 'No cost'}{o.v ? ` · JPP +${o.v} pts` : ''}</span></button>)}</div>
    </div>; })}
    <div class="sfoot"><span class="muted small ex-funds">Party funds {cr(G.el.funds)}</span><button class="btn primary" disabled={!ok} onClick={go}>Send the instructions</button></div>
  </div></div>;
}

function StateCampaign({ G, sc, act, close }) {
  const st = sc.state, S = STATES[st];
  const c = G.el.sc && G.el.sc.st === st && G.el.sc.t === G.turn ? G.el.sc : null;
  const set = f => act(g => f(g.el.sc));
  const nextStep = (g, step) => { g.el.sc.step = step; };
  const head = `${S.name} assembly election`;
  if (!c) {
    const sh = X.elShares(G, st), polls = lastStatePolls(G, st), a = stateAlly(G, st);
    // one state campaign at a time: another state's campaign this session must be finished first
    const busy = !!(G.el.sc && G.el.sc.t === G.turn && G.el.sc.st !== st && !G.done.includes('poll_' + G.el.sc.st));
    const begin = () => { sfx('page'); act(g => { const cands = X.localCands(g, st); const rival = Object.entries(X.elShares(g, st)).filter(([p]) => p !== 'jpp' && p !== 'oth').sort((a, b) => b[1] - a[1])[0][0]; g.el.sc = { st, t: g.turn, step: DOS() ? 'dossier' : 'face', cands, face: null, ally: null, issues: [], days: 0, money: 0, evs: [], evd: {}, rival, reg: X.REG[st], before: g.gov[st] }; }); };
    return <Scene bg="street" who={G.flags.neha_gone ? 'desai' : 'neha'} kicker={head} title={`${S.name} goes to the polls`} sub={`${X.ASM[st]} seats · ${Math.floor(X.ASM[st] / 2) + 1} for a majority · ${X.rsSeats(st)} Rajya Sabha seats ride on it`}
      line={MODS.map(m => m.pollLine?.(G, st)).find(Boolean) || (G.gov[st] === 'jpp' ? `We run ${S.name}, and five years of running it has made us enemies. If we lose here, the Rajya Sabha gets harder and Dubey's people start talking.` : `The ${P(G.gov[st]).name} has held ${S.name} for five years. A win here puts ${X.rsSeats(st)} more of our people in the Rajya Sabha, and tells the country the wind is ours.`)}
      foot={<><button class="btn ghost" onClick={close}>Later</button><button class="btn primary" disabled={busy} onClick={begin}>{busy ? `Finish ${STATES[G.el.sc.st].name} first` : 'Open the campaign file'}</button></>}>
      <p class="small muted">{S.note}</p>
      <div class="ex-cols2"><div><div class="kicker">Our estimate today</div><Shares sh={sh} /></div>
        <div><div class="kicker">Published polls</div>{polls.length ? polls.map(p => <div class="ex-pl"><b>{X.FIRMS[p.firm].n}</b><span>{Object.entries(p.sh).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q, v]) => `${P(q).short} ${Math.round(v)}`).join(' · ')}</span><span class="muted">n={p.n}, ±{p.moe}</span></div>) : <p class="small muted">No published polls yet.</p>}
          {G.el.prep[st] ? <p class="small good">The party machine has been working the state since last session.</p> : <p class="small muted">No groundwork was laid last session.</p>}
          {a && <p class="small">The {P(a.p).name} polls {Math.round(a.sh)}% here.</p>}</div></div>
    </Scene>;
  }
  const step = c.step;
  /* ----- state dossier (states_ui.jsx) ----- */
  if (step === 'dossier' && DOS()) return h(DOS(), { G, st, rival: c.rival, label: 'On to the campaign', onDone: () => { sfx('page'); act(g => { g.el.sc.step = 'face'; }); } });
  /* ----- chief ministerial face ----- */
  if (step === 'face') {
    for (const k of c.cands) if (!CHARS[k.id]) CHARS[k.id] = { n: k.n, r: `JPP leader, ${S.name}`, p: k.p, bio: '' };
    const [sel, setSel] = [c.pick, v => set(s => { s.pick = v; })];
    const machine = c.cands.find(k => k.fac === 'old') || c.cands[0];
    const choose = () => { sfx('stamp'); act(g => { const s = g.el.sc; const k = s.cands.find(x => x.id === s.pick) || null; s.face = k; for (const o of s.cands) if (o !== k) delete CHARS[o.id]; if (k) { X.ensureChar(g, k, `JPP chief ministerial candidate, ${S.name}`); E.applyFx(g, `${k.fac}+4`); if (k.tr.some(t => X.TRAITS[t].funds)) g.el.funds += 10; if (k.tr.includes('grass')) E.applyFx(g, 'old-3'); } else E.applyFx(g, 'old-2 ref-1 pop-1'); s.step = stateAlly(g, st) ? 'ally' : 'issues'; }); };
    const who = c.pick && c.pick !== 'none' ? c.pick : 'dubey';
    return <Scene bg="office" who={who} kicker={head} title="Who will be Chief Minister?" sub="Your choice of face shapes who turns out, and which faction owes you."
      line={c.pick && c.pick !== 'none' ? (X.TRAITS[c.cands.find(k => k.id === c.pick).tr[0]].n === 'Pending case' ? 'Prime Minister-ji, the case is political. Everyone in the state knows it. My people will vote for me, not for the High Court.' : `Give me this state, Prime Minister, and I will give you ${S.name}. I have waited a long time for this.`) : `${machine.n} has served the party for twenty years, Arvind-ji. Loyalty should be rewarded. Or you could make it about yourself, and own whatever happens.`}
      foot={<button class="btn primary" disabled={!c.pick} onClick={choose}>{c.pick === 'none' ? 'Campaign on my own name' : 'Name the candidate'}</button>}>
      <div class="ex-cands">{c.cands.map(k => <Opt sel={c.pick === k.id} onClick={() => setSel(k.id)} title={k.n} right={FACTIONS[k.fac][0]}>
        <span class="ex-cand"><Portrait id={k.id} /><span>{k.tr.map(t => <span class="ex-tr"><b>{X.TRAITS[t].n}.</b> {X.TRAITS[t].d}</span>)}<span class="muted small">Age {k.age}</span></span></span></Opt>)}
        <Opt sel={c.pick === 'none'} onClick={() => setSel('none')} title="No face. Run on my name." right="Your approval decides it"><span class="small muted">Approval {pct(E.approval(G))}. Win and the credit is yours; lose and so is the blame.</span></Opt></div>
    </Scene>;
  }
  /* ----- seat sharing ----- */
  if (step === 'ally') {
    const a = stateAlly(G, st), p = a.p, w = X.warmth(G, p), lead = a.sh > a.jsh;
    const ask = Math.round(X.ASM[st] * a.sh / (a.sh + a.jsh) * (lead ? 1.1 : 0.95));
    const opts = [
      { k: 'full', t: lead ? `Join as junior partner: ${P(p).short} contests ${ask}, leads the government` : `Lead an alliance: the ${P(p).short} contests ${ask} seats`, d: 'Their votes transfer to us and ours to them.', ok: w > -10, fx: `@${X.LEAD[p]}+8` + (p in G.trust ? ` tr.${p}+6` : '') + ' old-2', eff: X.efficiency(G, p, 'full'), frac: ask / X.ASM[st] },
      { k: 'counter', t: `Offer them ${Math.round(ask * 0.7)} seats`, d: X.counterOk(G, p) ? 'They will grumble, and probably accept.' : 'They will likely walk out.', ok: w > -10, fx: X.counterOk(G, p) ? (p in G.trust ? `tr.${p}-3` : `@${X.LEAD[p]}-3`) : (p in G.trust ? `tr.${p}-10` : `@${X.LEAD[p]}-10`), eff: X.efficiency(G, p, 'counter'), frac: ask * 0.7 / X.ASM[st] },
      { k: 'alone', t: 'Go it alone', d: G.coalition.includes(p) ? `Fighting a partner on its own ground will cost trust in Indrapur.` : 'Keep every seat. Split the vote.', ok: true, fx: G.coalition.includes(p) ? `tr.${p}-8 @${X.LEAD[p]}-6 old+2` : 'old+2' }
    ];
    const go = o => { sfx('stamp'); act(g => { const s = g.el.sc; E.applyFx(g, o.fx); s.ally = o.k === 'alone' || (o.k === 'counter' && !X.counterOk(G, p)) ? { p, how: o.k === 'alone' ? 'alone' : 'walked' } : { p, how: o.k, eff: o.eff, frac: o.frac }; if ((s.ally.how === 'full' || s.ally.how === 'counter') && s.rival === p) { const sh = X.elShares(g, st); s.rival = Object.keys(sh).filter(q => q !== 'jpp' && q !== 'oth' && q !== p).sort((x, y) => sh[y] - sh[x])[0] || 'rdp'; } s.step = 'issues'; }); };
    return <Scene bg="dinner" who={X.LEAD[p]} kicker={head} title={`Seat-sharing with the ${P(p).short}`} sub={`${P(p).name} polls ${Math.round(a.sh)}% here; the JPP ${Math.round(a.jsh)}%. Relations: ${warmLabel(w)}.`}
      line={lead ? `This is our state, Prime Minister. We will take ${ask} seats and the Chief Minister's chair. You may have the rest, and our gratitude.` : `${ask} seats. Not one less. Without our votes you lose half the districts you are dreaming about.`}>
      <div class="ex-opts">{opts.map(o => <Opt dis={!o.ok} onClick={() => go(o)} title={o.t}><span class="small">{o.d}</span>{o.eff && <span class="small muted">Vote transfer about {Math.round(o.eff * 100)}%</span>}<Hints fx={o.fx} /></Opt>)}</div>
    </Scene>;
  }
  /* ----- issues ----- */
  if (step === 'issues') {
    const iss = X.STATE_ISSUES[st];
    const tog = i => set(s => { s.issues = s.issues.includes(i) ? s.issues.filter(x => x !== i) : s.issues.length < 2 ? [...s.issues, i] : s.issues; });
    return <Scene bg="press" who={G.flags.neha_gone ? 'desai' : 'neha'} kicker={head} title="What is this election about?" sub="Choose two issues. Each one moves particular voters; the numbers depend on your record."
      line={`Our survey people say ${S.name} votes on ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][iss.length] || iss.length} things. We can only shout about two of them.${STM() ? ' The ones that speak to what people are angry about right now will carry furthest.' : ''}`}
      foot={<button class="btn primary" disabled={c.issues.length < 2} onClick={() => { sfx('stamp'); act(g => { for (const i of g.el.sc.issues) if (X.ISSUES[i].fx) E.applyFx(g, X.ISSUES[i].fx); g.el.sc.step = 'spend'; }); }}>Print the posters</button>}>
      <div class="ex-opts">{iss.map(i => { const I = X.ISSUES[i]; const mi = STM()?.matchInfo?.(G, st, i); const v = X.issueVal(G, st, i) * 0.6 + (mi?.v || 0); return <Opt sel={c.issues.includes(i)} dis={!c.issues.includes(i) && c.issues.length >= 2} onClick={() => tog(i)} title={I.t} right={<Eff v={v} />}>
        {mi?.list.length ? <span class={'small stx-match ' + (mi.v > 0.05 ? 'good' : mi.v < -0.05 ? 'bad' : '')}>Speaks to {mi.list.map(x => `${x.I.t} (${x.s})`).join(', ')}, adds {mi.v >= 0 ? '+' : '−'}{Math.abs(mi.v)}{mi.v < 0 ? ', your record undercuts it' : ''}</span> : null}
        <span class="small">{I.d}</span><span class="small muted">Moves {Object.entries(I.bl).filter(([, x]) => x > 0).map(([b]) => BLOCS[b][0]).join(', ')}{Object.entries(I.bl).some(([, x]) => x < 0) ? `; costs ${Object.entries(I.bl).filter(([, x]) => x < 0).map(([b]) => BLOCS[b][0]).join(', ')}` : ''}</span></Opt>; })}</div>
    </Scene>;
  }
  /* ----- resources ----- */
  if (step === 'spend') {
    const pd = DAYS[c.days], pm = MONEY[c.money];
    const go = () => { sfx('stamp'); act(g => { const s = g.el.sc; E.applyFx(g, `pc-${pd.pc}`); g.el.funds -= pm.f; s.step = 'ev0'; s.evs = pickStateEvents(g, s); }); };
    return <Scene bg="bank" who="goenka" kicker={head} title="Your days, and the party's money" sub={`Political capital ${G.m.pc} · Party funds ${cr(G.el.funds)}`}
      line={`Every rupee I give ${S.name} is a rupee I do not have for the Lok Sabha. Every day you spend there is a day Indrapur runs without you. Choose.`}
      foot={<button class="btn primary" disabled={pd.pc > G.m.pc || pm.f > G.el.funds} onClick={go}>Commit</button>}>
      <div class="kicker">Your own time</div>
      <div class="ex-seg">{DAYS.map((o, i) => <Opt sel={c.days === i} dis={o.pc > G.m.pc} onClick={() => set(s => { s.days = i; })} title={o.n}><span class="small">{o.pc ? `${o.pc} political capital` : 'Free'}</span><Eff v={o.v * X.pull(G)} /></Opt>)}</div>
      <div class="kicker">Party money</div>
      <div class="ex-seg">{MONEY.map((o, i) => <Opt sel={c.money === i} dis={o.f > G.el.funds} onClick={() => set(s => { s.money = i; })} title={o.n}><span class="small">{o.f ? cr(o.f) : 'Nothing'}</span><Eff v={o.v} /></Opt>)}</div>
      <p class="small muted">Your rallies are worth more when you are popular (approval {pct(E.approval(G))}).</p>
    </Scene>;
  }
  /* ----- events ----- */
  if (step === 'ev0' || step === 'ev1') {
    const i = +step[2], ev = X.SEVENTS.find(e => e.id === c.evs[i]);
    if (!ev) return <Scene kicker={head} title="A quiet fortnight" foot={<button class="btn primary" onClick={() => act(g => { g.el.sc.step = 'poll'; })}>Polling day</button>} />;
    const ctx = { ...c, money: MONEY[c.money].f };
    const go = ch => { sfx('choice'); showReaction(G, ch[0], ch[6]); act(g => { const s = g.el.sc; s.evd[ev.id] = ch[1]; if (ch[2]) E.applyFx(g, ch[2]); if (ch[3] === 'pc') E.applyFx(g, `pc-${ch[4]}`); if (ch[3] === 'f') g.el.funds -= ch[4]; s.evc = { ...(s.evc || {}), [ev.id]: ch[0] }; s.step = i === 0 && s.evs[1] ? 'ev1' : 'poll'; }); };
    return <Scene bg={ev.id === 'riot' || ev.id === 'star' ? 'street' : ev.id === 'flood' ? 'field' : 'press'} who={ev.who === 'neha' && G.flags.neha_gone ? 'desai' : ev.who} kicker={`${head} · Day ${i ? 11 : 4} of the campaign`} title={ev.t}>
      <p class="ex-narr">{ev.l(G, ctx, S)}</p>
      <div class="ex-opts">{ev.ch.map((ch, k) => { const dis = (ch[3] === 'pc' && G.m.pc < ch[4]) || (ch[3] === 'f' && G.el.funds < ch[4]); return <button class="choice" disabled={dis} onClick={() => go(ch)}><span class="num">{k + 1}.</span><span>{ch[0]}{ch[3] ? <span class="cost"> [{ch[3] === 'pc' ? `${ch[4]} political capital` : cr(ch[4])}]</span> : null}<span class="ex-ev">JPP in {S.name} <Eff v={ch[1]} /></span><Hints fx={ch[2]} /></span></button>; })}</div>
    </Scene>;
  }
  /* ----- polling day and exit polls ----- */
  if (step === 'poll') {
    const sh = scShares(G, c, true);
    const ally = c.ally && (c.ally.how === 'full' || c.ally.how === 'counter') ? c.ally : null;
    const exits = ['janmat', 'pulse', 'pollmitra'].map(f => { const hs = X.FIRMS[f]; const s2 = { ...sh }; s2.jpp += (typeof hs.house === 'object' ? hs.house.jpp || 0 : 0) + X.nrm(G, 'ex' + f + st + G.turn) * 2.2; const r = X.assemblyCount(G, st, s2, 'exn' + f + G.turn, ally); return { f, tot: r.tot }; });
    const count = () => { sfx('bell'); act(g => { const s = g.el.sc; s.sh = sh; s.res = X.assemblyCount(g, st, sh, 'ac' + st + g.turn, ally); s.rev = 0; s.cr = 0; s.step = 'count'; }); };
    const turnout = Math.round(58 + X.rnd(G, 'to' + st + G.turn) * 16);
    return <Board bg="street" kicker={`${head} · Polling day`} title={`${S.name} has voted. Turnout ${turnout}%.`} sub="Exit polls close at six. Counting begins at eight the next morning."
      foot={<button class="btn primary" onClick={count}>Begin counting</button>}>
      <div class="kicker">Exit polls</div>
      <table class="ptable ex-xt"><thead><tr><th>Agency</th>{['jpp', ...(ally ? [ally.p] : []), c.rival, 'oth'].map(p => <th><Sw p={p} />{P(p).short}</th>)}<th>Verdict</th></tr></thead><tbody>
        {exits.map(e => { const side = (e.tot.jpp || 0) + (ally ? e.tot[ally.p] || 0 : 0); const maj = Math.floor(X.ASM[st] / 2) + 1; return <tr><td>{X.FIRMS[e.f].n}</td>{['jpp', ...(ally ? [ally.p] : []), c.rival, 'oth'].map(p => <td>{e.tot[p] || 0}</td>)}<td class={side >= maj ? 'good' : (e.tot[c.rival] || 0) >= maj ? 'bad' : ''}>{side >= maj ? (ally ? 'Alliance majority' : 'JPP majority') : (e.tot[c.rival] || 0) >= maj ? `${P(c.rival).short} majority` : 'Hung'}</td></tr>; })}
      </tbody></table>
      <p class="small muted">Exit polls have been wrong before. In {S.name} they were wrong last time by forty seats.</p>
    </Board>;
  }
  /* ----- counting ----- */
  if (step === 'count' || step === 'hung' || step === 'result') return <StateCount G={G} c={c} act={act} close={close} sc={sc} />;
  return null;
}
const pickStateEvents = (G, c) => {
  const ctx = { ...c, money: MONEY[c.money].f };
  const ok = X.SEVENTS.filter(e => e.if(G, ctx));
  const sh = ok.map(e => [X.rnd(G, 'se' + c.st + G.turn + e.id), e.id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const iev = STM()?.stateEvent?.(G, c); // the state's hottest live issue gets its own moment
  return iev ? [sh[0], iev].filter(Boolean) : sh.slice(0, 2);
};

function StateCount({ G, c, act, close, sc }) {
  const st = c.st, S = STATES[st], r = c.res, maj = r.maj;
  const ally = c.ally && (c.ally.how === 'full' || c.ally.how === 'counter') ? c.ally.p : null;
  const side = (r.tot.jpp || 0) + (ally ? r.tot[ally] || 0 : 0);
  const big = Object.entries(r.tot).filter(([p]) => p !== 'oth').sort((a, b) => b[1] - a[1])[0];
  const finishCount = () => act(g => { const s = g.el.sc; if (side >= maj) settle(g, s, (r.tot.jpp || 0) >= (r.tot[ally] || 0) ? 'jpp' : ally, ['jpp', ...(ally ? [ally] : [])]); else if (big[1] >= maj) settle(g, s, big[0], [big[0]]); else s.step = 'hung'; });
  if (c.step === 'result') return <StateResult G={G} c={c} close={close} sc={sc} act={act} />;
  if (c.step === 'hung') return <StateHung G={G} c={c} act={act} />;
  const ours = ['jpp', ...(ally ? [ally] : [])];
  const others = Object.keys(r.tot).filter(p => !ours.includes(p) && p !== 'oth').sort((a, b) => r.tot[b] - r.tot[a]);
  const right = others.slice(0, 1), left = [...ours, ...others.slice(1), 'oth'];
  const prev = [...G.el.sres].reverse().find(x => x.st === st && x.sh)?.sh || S.sh;
  const steps = stateSteps(c).map(x => {
    const row = x.row, sw = (row.sh.jpp || 0) - ((prev.jpp || 0) + (X.REG[st][x.ri]?.[2] || 0));
    const last = x.j === x.k - 1, mine = row.kw === 'jpp' || row.kw === ally, face = last && x.ri === 0 && c.face;
    return { ...x, name: row.name, short: `round ${x.j + 1} of ${x.k}`, sub: `Round ${x.j + 1} of ${x.k} · ${x.n} seats`, tag: face ? (mine ? `${c.face.n} wins` : `${c.face.n} loses`) : x.close ? 'Photo finish' : null,
      note: <>JPP vote here {(+row.sh.jpp).toFixed(1)}% <span class={sw > 0.3 ? 'good' : sw < -0.3 ? 'bad' : 'muted'}>({sg(sw)} since last time)</span>{last && <> · Key seat {row.key}: <b style={{ color: P(row.kw).col }}>{P(row.kw).short}</b> by {row.margin.toLocaleString('en-IN')} votes{face ? <span class="muted"> ({c.face.n}'s seat)</span> : ''}</>}</> };
  });
  const rev = c.cr ?? (c.rev >= r.rows.length ? steps.length : 0);
  const rp = right[0] || 'rdp';
  return <CountBoard G={G} kicker={`${S.name} · Counting day`} S={S.name} steps={steps} N={r.N} maj={maj} ours={ours} left={left} right={right} rev={rev}
    setRev={v => act(g => { g.el.sc.cr = v; })} verdict={finishCount} rival={CHARS[X.LEAD[rp]] ? X.LEAD[rp] : 'shekhawat'} rp={rp} clock={[480, 930]} />;
}
// who governs after a state election, and what it costs or wins
function settle(g, s, gov, coal) {
  const st = s.st, S = STATES[st], before = g.gov[st];
  if (gov === 'oth') gov = before;
  g.gov[st] = gov;
  const rsN = X.rsSeats(st);
  let shift = 0;
  if (gov !== before) { shift = Math.min(rsN, g.rs[before] || 0); g.rs[before] -= shift; g.rs[gov] = (g.rs[gov] || 0) + shift; }
  const won = coal.includes('jpp');
  const el = g.el;
  if (won) { el.mor.jpp = Math.min(100, el.mor.jpp + 8); el.mor.rdp = Math.max(0, el.mor.rdp - 5); E.applyFx(g, `pc+1 st.${st}+0.5`); }
  else { el.mor.jpp = Math.max(0, el.mor.jpp - 7); if (gov === 'rdp') el.mor.rdp = Math.min(100, el.mor.rdp + 6); E.applyFx(g, 'old-2'); }
  if (s.face) { E.applyFx(g, `${s.face.fac}${won ? '+4' : '-4'}`); if (won && gov === 'jpp') { el.cms[st] = s.face.id; X.ensureChar(g, s.face, `Chief Minister of ${S.name}`); } else { delete el.lc[s.face.id]; delete CHARS[s.face.id]; } }
  else E.applyFx(g, won ? 'farm+1 work+1 mid+1 biz+1 min+1 youth+1' : 'pc-1 farm-1 work-1 mid-1 biz-1 min-1 youth-1');
  if (s.ally) { const p = s.ally.p; if (coal.includes(p) && p in g.trust) E.applyFx(g, before === p && gov !== p ? `tr.${p}-6 @${X.LEAD[p]}-6` : `tr.${p}+5`); if (!coal.includes(p) && gov === p && g.coalition.includes(p) && s.ally.how === 'alone') E.applyFx(g, `tr.${p}-4`); }
  s.out = { gov, before, coal, shift, won };
  s.step = 'result';
  el.sres.push({ st, t: g.turn, gov, before, tot: s.res.tot, N: s.res.N, coal, face: s.face?.n || null, sh: s.sh });
  const w = P(gov);
  E.addNews(g, gov === before ? `${w.short} holds ${S.name}` : `${w.short} sweeps to power in ${S.name}`, `${coal.map(p => P(p).short).join('-')} ${coal.length > 1 ? 'alliance' : ''} wins ${coal.reduce((a, p) => a + (s.res.tot[p] || 0), 0)} of ${s.res.N} seats.${shift ? ` ${shift} Rajya Sabha seats change hands.` : ''}`, 4);
  E.log(g, `${S.name} election: ${w.name} ${gov === before ? 'held' : 'won'} the state${coal.length > 1 ? ' in coalition' : ''}.`);
}
function StateHung({ G, c, act }) {
  const r = c.res, maj = r.maj, S = STATES[c.st];
  const ally = c.ally && (c.ally.how === 'full' || c.ally.how === 'counter') ? c.ally.p : null;
  const [pk, setPk] = useState([]);
  const base = (r.tot.jpp || 0) + (ally ? r.tot[ally] || 0 : 0);
  const others = Object.keys(r.tot).filter(p => p !== 'jpp' && p !== ally && p !== 'rdp' && r.tot[p]);
  const indMax = r.tot.oth || 0;
  const [ind, setInd] = useState(0);
  const tot = base + pk.reduce((a, p) => a + r.tot[p], 0) + ind;
  const pcNeed = pk.length;
  const fNeed = ind * 2;
  const big = Object.entries(r.tot).filter(([p]) => p !== 'oth' && p !== 'jpp' && p !== ally).sort((a, b) => b[1] - a[1])[0];
  const claim = () => { sfx('stamp'); act(g => { E.applyFx(g, `pc-${pcNeed}`); g.el.funds -= fNeed; for (const p of pk) E.applyFx(g, `@${X.LEAD[p]}+5`); const coal = ['jpp', ...(ally ? [ally] : []), ...pk]; settle(g, g.el.sc, (r.tot.jpp || 0) >= Math.max(0, ...coal.filter(p => p !== 'jpp').map(p => r.tot[p] || 0)) ? 'jpp' : coal.filter(p => p !== 'jpp').sort((a, b) => r.tot[b] - r.tot[a])[0], coal); }); };
  const concede = () => { sfx('fail'); act(g => settle(g, g.el.sc, big ? big[0] : g.gov[c.st], [big ? big[0] : g.gov[c.st]])); };
  return <Board bg="dinner" kicker={`${S.name} · Hung assembly`} title="Nobody has a majority" sub={`${maj} needed. The Governor will invite whoever proves they have the numbers.`}
    foot={<><button class="btn ghost" onClick={concede}>Concede. Let the {big ? P(big[0]).short : 'opposition'} try.</button><button class="btn primary" disabled={tot < maj || pcNeed > G.m.pc || fNeed > G.el.funds} onClick={claim}>Stake a claim with {tot}</button></>}>
    <TallyBar parts={[['jpp', r.tot.jpp || 0], ...(ally ? [[ally, r.tot[ally] || 0]] : []), ...pk.map(p => [p, r.tot[p]]), ['oth', ind]]} total={r.N} need={maj} label={`Your side: ${tot} of ${maj}`} />
    <div class="ex-opts">
      {others.filter(p => p !== 'oth').map(p => { const ok = X.asmWilling(G, p, c.st); return <Opt sel={pk.includes(p)} dis={!ok} onClick={() => setPk(pk.includes(p) ? pk.filter(x => x !== p) : [...pk, p])} title={`${P(p).name}: ${r.tot[p]} MLAs`} right={ok ? 'Will talk' : 'Will not take your call'}><span class="small">Deputy Chief Minister and two departments. 1 political capital.</span></Opt>; })}
      {indMax > 0 && <div class="ex-opt"><span class="ex-ot"><b>Independents and small parties: {indMax}</b><span class="ex-or">{ind} with you</span></span><span class="small">Each wants a road, a post or a cheque. {cr(2)} of party funds per MLA.</span><span class="ex-step"><button class="btn small" disabled={ind <= 0} onClick={() => setInd(ind - 1)}>−</button><button class="btn small" disabled={ind >= indMax || (ind + 1) * 2 > G.el.funds} onClick={() => setInd(ind + 1)}>+</button></span></div>}
    </div>
  </Board>;
}
function StateResult({ G, c, close, sc, act }) {
  const o = c.out, S = STATES[c.st];
  const finish = () => { act(g => { g.done.push(sc.id); g.el.sc = null; }); close(); };
  const w = P(o.gov);
  return <Scene bg={o.won ? 'hall' : 'night'} who={o.won && c.face && CHARS[c.face.id] ? c.face.id : o.won ? 'neha' : 'dubey'} kicker={`${S.name} · Result`} title={o.won ? (o.gov === 'jpp' ? `The JPP will govern ${S.name}` : `The ${w.short} will govern ${S.name}, with us`) : `The ${w.short} wins ${S.name}`}
    line={o.won ? (c.face && CHARS[c.face.id] ? `I will not forget this, Prime Minister. ${S.name} will not forget it either.` : 'A good night. The country will read it as a verdict on you, and tonight that is a compliment.') : `The state unit will blame you, Arvind-ji, and you will blame the state unit. ${c.face ? `${c.face.n} has already given an interview.` : 'You put your own face on it. That was brave.'}`}
    foot={<button class="btn primary" onClick={finish}>Back to the desk</button>}>
    <div class="ex-facts">
      <div><span>Government</span><b><Sw p={o.gov} />{o.coal.map(p => P(p).short).join(' + ')}</b></div>
      <div><span>Seats won</span><b>{o.coal.reduce((a, p) => a + (c.res.tot[p] || 0), 0)} of {c.res.N}</b></div>
      <div><span>Rajya Sabha</span><b>{o.shift ? `${o.shift} seats move from the ${P(o.before).short} to the ${w.short}` : 'No change'}</b></div>
      <div><span>Party morale</span><b class={o.won ? 'good' : 'bad'}>{o.won ? 'Rising' : 'Shaken'}</b></div>
      {c.face && <div><span>{FACTIONS[c.face.fac][0]}</span><b class={o.won ? 'good' : 'bad'}>{o.won ? 'Vindicated' : 'Humiliated'}</b></div>}
    </div>
    <Shares sh={c.sh} />
  </Scene>;
}

/* ================= ALLIANCE TALKS (pre-poll, Lok Sabha) ================= */
function AllianceTalks({ G, act, onDone, kicker = 'Election strategy' }) {
  const deals = G.el.deals || {};
  const parts = Object.keys(X.PRES).filter(p => Object.keys(X.askOf(G, p)).length);
  const [cur, setCur] = useState(parts[0]);
  const p = cur, w = X.warmth(G, p), ask = X.askOf(G, p), n = sum(ask), d = deals[p];
  const talk = w >= -10;
  const settle = how => { sfx(how === 'refused' ? 'fail' : 'stamp'); act(g => {
    const dl = g.el.deals;
    const tf = v => p in g.trust ? `tr.${p}${v >= 0 ? '+' : ''}${v}` : `@${X.LEAD[p]}${v >= 0 ? '+' : ''}${v}`;
    if (how === 'full') { dl[p] = { st: { ...ask }, eff: X.efficiency(g, p, 'full'), how: 'full' }; E.applyFx(g, `${tf(6)} old-${Math.ceil(n / 15)}`); }
    else if (how === 'counter') { if (X.counterOk(g, p)) { dl[p] = { st: Object.fromEntries(Object.entries(ask).map(([s, v]) => [s, Math.max(1, Math.round(v * 0.75))])), eff: X.efficiency(g, p, 'counter'), how: 'counter' }; E.applyFx(g, tf(-3)); } else { E.applyFx(g, tf(-12)); dl[p] = { how: X.foeOf(g, p) ? 'foe' : 'walked' }; } }
    else { E.applyFx(g, `${tf(-10)} old+1`); dl[p] = { how: X.foeOf(g, p) ? 'foe' : 'refused' }; }
    g.alliance = Object.keys(dl).filter(q => ['full', 'counter'].includes(dl[q].how));
  }); };
  const proj = X.lsModel(G, { nat: X.OPP_PUSH });
  const status = q => { const s = deals[q]?.how; return s === 'full' ? 'Allied' : s === 'counter' ? 'Allied, grudgingly' : s === 'walked' ? 'Walked out' : s === 'refused' ? 'Going alone' : s === 'foe' ? 'With the RDP' : null; };
  const finish = () => { act(g => { for (const q of parts) if (!g.el.deals[q]) g.el.deals[q] = { how: X.foeOf(g, q) ? 'foe' : 'alone' }; g.alliance = Object.keys(g.el.deals).filter(q => ['full', 'counter'].includes(g.el.deals[q].how)); E.addNews(g, g.alliance.length ? `JPP seals pre-poll pact with ${g.alliance.map(q => P(q).short).join(', ')}` : 'JPP to go it alone', Object.entries(g.el.deals).filter(([, v]) => v.how === 'foe').length ? `The ${Object.entries(g.el.deals).filter(([, v]) => v.how === 'foe').map(([q]) => P(q).short).join(' and ')} will fight alongside the RDP.` : 'Seat-sharing talks ended late on Sunday night.', 3); }); onDone(); };
  return <Scene bg="dinner" who={X.LEAD[p]} kicker={kicker} title="Seat-sharing talks" sub={`Projected now: JPP and allies ${X.allySeats(G, proj.tot)} · RDP and allies ${X.foeSeats(G, proj.tot)} · ${MAJ} for a majority`}
    line={!talk ? 'Tell the Prime Minister we have nothing to discuss.' : d ? (d.how === 'full' || d.how === 'counter' ? 'We have an understanding. Do not make me regret it.' : 'You have made your choice. We will make ours.') : `${n} seats: ${Object.entries(ask).map(([s, v]) => `${v} in ${STATES[s].name}`).join(', ')}. That is our price, and it is a fair one.`}
    foot={<button class="btn primary" onClick={finish}>Announce the alliance</button>}>
    <div class="ex-tabs">{parts.map(q => <button class={'ex-tab' + (q === p ? ' on' : '')} onClick={() => { sfx('click'); setCur(q); }}><Sw p={q} />{P(q).short}{status(q) && <span class="muted"> · {status(q)}</span>}</button>)}</div>
    <p class="small"><b>{P(p).name}.</b> Relations: <b>{warmLabel(w)}</b>{p in G.trust ? ` (trust ${Math.round(G.trust[p])})` : ''}. Holds {G.ls[p] || 0} Lok Sabha seats today. {X.foeOf(G, p) ? 'If you refuse them, they will go to Shekhawat.' : 'If you refuse them, they will fight alone and split the vote.'}</p>
    {!d && talk && <div class="ex-opts">
      <Opt onClick={() => settle('full')} title={`Accept: ${n} seats for the ${P(p).short}`} right={`Transfer ${Math.round(X.efficiency(G, p, 'full') * 100)}%`}><span class="small">Their votes come to us across their states. Old Guard MPs lose {n} tickets to fight for.</span></Opt>
      <Opt onClick={() => settle('counter')} title={`Counter-offer: ${Math.round(n * 0.75)} seats`} right={X.counterOk(G, p) ? 'Likely to accept' : 'Likely to walk'}><span class="small">Rebels may contest the seats they lose. Vote transfer about {Math.round(X.efficiency(G, p, 'counter') * 100)}%.</span></Opt>
      <Opt onClick={() => settle('refused')} title="Refuse"><span class="small">Keep every seat for the JPP.</span></Opt>
    </div>}
    {!talk && !d && <p class="small bad">They will not negotiate. Better relations with {nm(X.LEAD[p])} might have changed that.</p>}
  </Scene>;
}

function AllianceKind({ G, sc, act, close }) {
  return <AllianceTalks G={G} act={act} onDone={() => { act(g => { g.done.push(sc.id); }); close(); }} />;
}

/* ================= LOK SABHA CAMPAIGN ================= */
const lsAllies = G => Object.keys(G.el.deals || {}).filter(p => ['full', 'counter'].includes(G.el.deals[p].how));
const proj = (G, L) => X.lsModel(G, { st: L.st, nat: X.OPP_PUSH });
function Campaign({ G, act }) {
  const L = G.el.lsc;
  if (!L) return <LsIntro G={G} act={act} />;
  const up = f => act(g => f(g.el.lsc, g));
  if (L.step === 'manifesto') return <Manifesto G={G} L={L} act={act} />;
  if (L.step === 'alliance') return <AllianceTalks G={G} act={act} kicker={L.snap ? 'Snap election · Seat-sharing' : 'General election · Seat-sharing'} onDone={() => up(l => { l.step = l.snap ? 'phase' : 'cands'; })} />;
  if (L.step === 'cands') return <Controversy G={G} L={L} act={act} />;
  if (L.step === 'funds') return <Funds G={G} L={L} act={act} />;
  if (L.step === 'phase') return L.sub === 'plan' ? <PhasePlan G={G} L={L} act={act} /> : L.sub === 'event' ? <PhaseEvent G={G} L={L} act={act} /> : <PhasePolls G={G} L={L} act={act} />;
  if (L.step === 'debate') return <Debate G={G} L={L} act={act} />;
  if (L.step === 'exit') return <ExitPolls G={G} L={L} act={act} />;
  if (L.step === 'count') return <Counting G={G} L={L} act={act} />;
  if (L.step === 'post') return <PostPoll G={G} L={L} act={act} />;
  return null;
}
function LsIntro({ G, act }) {
  const snap = !!G.flags.fell;
  const p = X.lsModel(G, { nat: X.OPP_PUSH });
  const polls = G.el.polls.filter(x => x.kind !== 'state').slice(-3);
  const begin = () => { sfx('bell'); act(g => { g.el.lsc = X.newLsc(g); if (!Object.keys(g.el.deals).length && g.alliance?.length) for (const q of g.alliance) g.el.deals[q] = { st: X.askOf(g, q), eff: X.efficiency(g, q, 'full'), how: 'full' }; }); };
  const year = 2030 + Math.floor(G.turn / 3);
  return <Scene bg={snap ? 'night' : 'parl'} who={snap ? 'dubey' : 'neha'} kicker={snap ? 'Snap general election' : `General election ${2030 + 5 * (G.term || 1)}`} title={snap ? 'The House has fallen' : 'The country decides'}
    sub={`${snap ? 'Three phases' : 'Seven phases'} of polling. 543 seats. ${MAJ} for a majority.`}
    line={snap ? 'Forty days, Arvind-ji. That is all the Commission gives us. The money is thin and the knives are out. Decide quickly.' : `Seven phases, ninety days, nine hundred million voters. Shekhawat has been campaigning since the day you took office. It is your turn.`}
    foot={<>{G.flags.emergency && <button class="btn" onClick={() => { sfx('stamp'); act(g => { g.over = 'dictator'; g.phase = 'ending'; }); }}>Extend the Emergency. Postpone the election.</button>}<button class="btn primary" onClick={begin}>Open the war room</button></>}>
    <div class="ex-facts">
      <div><span>Approval</span><b>{pct(E.approval(G))}</b></div>
      <div><span>Growth · Inflation</span><b>{G.m.gdp}% · {G.m.inf}%</b></div>
      <div><span>Party funds</span><b>{cr(G.el.funds)}</b></div>
      <div><span>Political capital</span><b>{G.m.pc}</b></div>
      <div><span>War-room projection</span><b>JPP {p.tot.jpp || 0}{X.allySeats(G, p.tot) + (Object.keys(G.el.deals || {}).length ? 0 : G.coalition.filter(q => q !== 'jpp').reduce((a, q) => a + (p.tot[q] || 0), 0)) > (p.tot.jpp || 0) ? ` (with partners ${X.allySeats(G, p.tot) + (Object.keys(G.el.deals || {}).length ? 0 : G.coalition.filter(q => q !== 'jpp').reduce((a, q) => a + (p.tot[q] || 0), 0))})` : ''} · RDP {p.tot.rdp || 0}</b></div>
    </div>
    <div class="kicker">Latest published polls</div>
    {polls.map(x => <div class="ex-pl"><b>{X.FIRMS[x.firm].n}</b><span>JPP {Math.round(x.sh.jpp)}% · RDP {Math.round(x.sh.rdp)}%</span><span class="muted">JPP+ {x.seat.jpp} seats</span></div>)}
  </Scene>;
}
function Manifesto({ G, L, act }) {
  const [pk, setPk] = useState([]);
  const max = L.snap ? 2 : 3;
  const val = pl => { let v = 0; for (const s of SORDER) v += (X.blocShift(s, pl.bl) + (pl.st?.[s] || 0)) * X.K.plank * STATES[s].ls / 543; return v * X.plankMult(G, pl); };
  const go = () => { sfx('stamp'); act(g => { const l = g.el.lsc; l.planks = pk; for (const id of pk) { const pl = X.PLANKS.find(x => x.id === id); const m = X.plankMult(g, pl) * X.K.plank; X.addBl(l, pl.bl, 0, m); X.addSt(l, Object.fromEntries(Object.entries(pl.st || {}).map(([s, v]) => [s, v * m]))); E.applyFx(g, pl.fx); } g.el.pend = pk.filter(id => X.PLANKS.find(x => x.id === id).cost > 0); E.addNews(g, 'JPP releases its manifesto', pk.map(id => X.PLANKS.find(x => x.id === id).t).join('; ') + '.', 3); l.step = 'alliance'; }); };
  const costT = pk.reduce((a, id) => a + X.PLANKS.find(x => x.id === id).cost, 0);
  return <Scene bg="office" who="leela" kicker="The manifesto" title={`Choose ${max} promises`} sub={`Promises cost money if you win: ${money(costT)} a session so far. Treasury ${money(G.m.treas)}.`}
    line={G.m.treas < -2 ? 'We are broke, Prime Minister. Voters can count. Every costly promise from an empty treasury sounds like a lie.' : 'Every promise in this book is a cheque. If we win, they will cash it.'}
    foot={<button class="btn primary" disabled={pk.length < max} onClick={go}>Release the manifesto</button>}>
    <div class="ex-opts ex-grid2">{X.PLANKS.map(pl => { const on = pk.includes(pl.id); return <Opt sel={on} dis={!on && pk.length >= max} onClick={() => setPk(on ? pk.filter(x => x !== pl.id) : [...pk, pl.id])} title={pl.t} right={<Eff v={val(pl)} />}>
      <span class="small">{pl.d}</span><span class="small muted">{pl.cost ? `Costs ${money(pl.cost)} a session` : 'Costs nothing'}{pl.m && G.flags[pl.m] ? ' · Matches your manifesto idea' : ''}</span><Hints fx={pl.fx} /></Opt>; })}</div>
  </Scene>;
}
function Controversy({ G, L, act }) {
  const c = X.CONTROVERSIES.find(x => x.id === L.cands[L.ci]);
  const go = ch => { sfx('choice'); showReaction(G, ch[0], ch[6]); act(g => { const l = g.el.lsc; X.addNat(l, ch[1] * X.K.ev, 0); X.addSt(l, Object.fromEntries(Object.entries(ch[5] || {}).map(([s, v]) => [s, v * X.K.ev]))); if (ch[2]) E.applyFx(g, ch[2]); E.log(g, `Ticket row: ${c.t}. ${ch[0]}.`); l.ci++; if (l.ci >= l.cands.length) l.step = 'funds'; }); };
  return <Scene bg="office" who={c.who} kicker={`Candidate selection · ${L.ci + 1} of ${L.cands.length}`} title={c.t}>
    <p class="ex-narr">{c.l}</p>
    <div class="ex-opts">{c.ch.map((ch, k) => <button class="choice" onClick={() => go(ch)}><span class="num">{k + 1}.</span><span>{ch[0]}<VoteFx ch={ch} where="Nationally" /><Hints fx={ch[2]} /></span></button>)}</div>
  </Scene>;
}
function Funds({ G, L, act }) {
  const [pk, setPk] = useState([]);
  const add = pk.reduce((a, id) => a + X.DONORS.find(d => d.id === id).amt, 0);
  const go = () => { sfx('stamp'); act(g => { const l = g.el.lsc; l.donors = pk; for (const id of pk) { const d = X.DONORS.find(x => x.id === id); g.el.funds += d.amt; E.applyFx(g, d.fx); } l.step = 'phase'; l.sub = 'plan'; }); };
  return <Scene bg="bank" who="goenka" kicker="The war chest" title="Who pays for the campaign?" sub={`Party funds ${cr(G.el.funds)}${add ? ` + ${cr(add)}` : ''}. Roadshows cost ${cr(20)}, ad blitzes ${cr(30)}.`}
    line={G.el.funds < 80 ? 'We have enough for a fortnight of a campaign that needs ninety days. Somebody will have to pay, and everybody who pays wants something.' : 'The coffers are healthy. Healthy is not enough. Shekhawat has Saurashtra’s traders behind him.'}
    foot={<button class="btn primary" disabled={pk.includes('small') && G.m.pc < 1} onClick={go}>Close the books</button>}>
    <div class="ex-opts ex-grid2">{X.DONORS.map(d => { const on = pk.includes(d.id); return <Opt sel={on} onClick={() => setPk(on ? pk.filter(x => x !== d.id) : [...pk, d.id])} title={`${d.n}: ${cr(d.amt)}`}><span class="small">{d.d}</span><span class={'small ' + (d.risk ? 'bad' : 'muted')}>{d.s}</span><Hints fx={d.fx} /></Opt>; })}</div>
  </Scene>;
}
function projFill(G, L, by) { return s => { if (!by[s]) return '#333'; const t = by[s]; const j = ['jpp', ...lsAllies(G)].reduce((a, p) => a + (t[p] || 0), 0); const top = Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]; return j > STATES[s].ls / 2 ? PARTIES.jpp.col : P(top).col; }; }
function PhasePlan({ G, L, act }) {
  const PH = X.lsPhases(L), i = L.ph, now = PH[i], rem = X.remaining(L, i);
  const [sel, setSel] = useState(now[0]);
  const mine = L.acts.filter(a => a.ph === i);
  const pr = proj(G, L);
  const theme = L.themes[i];
  const doAct = m => { const M = X.METHODS[m]; sfx('stamp'); act(g => { const l = g.el.lsc; const v = X.methodVal(g, m, sel, l); l.st[sel] = (l.st[sel] || 0) + v; l.acts.push({ ph: i, st: sel, m, v }); if (M.pc) E.applyFx(g, `pc-${M.pc}`); if (M.f) g.el.funds -= M.f; }); };
  const setTheme = t => { sfx('click'); act(g => { const l = g.el.lsc; if (l.themes[i]) return; l.themes[i] = t.id; X.addBl(l, t.bl(g), i, X.K.theme); if (t.nat) X.addNat(l, t.nat * X.K.theme * 2, i); X.addSt(l, Object.fromEntries(Object.entries(t.st || {}).filter(([s]) => X.remaining(l, i).includes(s)).map(([s, v]) => [s, v * X.K.theme]))); }); };
  const date = ['April 11', 'April 18', 'April 25', 'May 2', 'May 9', 'May 16', 'May 23'];
  const fill = projFill(G, L, pr.by);
  const s = sel, t = pr.by[s] || {};
  const voted = PH.slice(0, i).flat();
  return <Board bg="street" kicker={`${L.snap ? 'Snap election' : 'General election'} · Phase ${i + 1} of ${PH.length}`} title={`${now.map(x => STATES[x].name).join(', ')} vote${L.snap ? ' next' : ` on ${date[i]}`}`}
    sub={`Political capital ${G.m.pc} · Party funds ${cr(G.el.funds)} · Two campaign stops this phase`}
    side={<MapBox G={G} label="Projected leader" fill={fill} op={x => voted.includes(x) ? 0.3 : now.includes(x) ? 1 : 0.7} sel={sel} onSel={x => rem.includes(x) && (sfx('click'), setSel(x))} mark={x => now.includes(x)} txt={x => voted.includes(x) ? 'voted' : null}
      cap={<p class="small muted ex-cap">Colour: projected leader; JPP colour where JPP and allies lead. Marked: voting this phase. Projection JPP+ {X.allySeats(G, pr.tot)} · RDP+ {X.foeSeats(G, pr.tot)}</p>} />}
    foot={<button class="btn primary" disabled={!theme} onClick={() => { sfx('page'); act(g => { const l = g.el.lsc; l.sub = 'event'; l.evs[i] = pickLsEvent(g, l); }); }}>{theme ? `Phase ${i + 1}: polling day` : 'Choose the message of the week'}</button>}>
    <div class="ex-sel"><b>{STATES[s].name}</b> <span class="muted">{STATES[s].ls} seats{now.includes(s) ? ' · votes this phase' : ''}</span><span class="ex-proj">{Object.entries(t).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, v]) => <span class="ex-chip"><Sw p={p} />{P(p).short} {v}</span>)}</span></div>
    <div class="ex-meths">{Object.entries(X.METHODS).map(([k, M]) => <Opt dis={mine.length >= 2 || (M.pc && G.m.pc < M.pc) || (M.f && G.el.funds < M.f) || !rem.includes(s)} onClick={() => doAct(k)} title={M.n} right={<Eff v={X.methodVal(G, k, s, L)} />}><span class="small">{M.d}</span><span class="small muted">{M.pc ? `${M.pc} political capital` : cr(M.f)}</span></Opt>)}</div>
    {mine.length > 0 && <p class="small">This phase: {mine.map(a => `${X.METHODS[a.m].n} in ${STATES[a.st].name} (+${a.v})`).join('; ')}.</p>}
    <div class="kicker">Message of the week</div>
    <div class="ex-themes">{X.THEMES.map(t => { const v = rem.reduce((a, x) => a + (X.blocShift(x, t.bl(G)) + (t.st?.[x] || 0)) * X.K.theme * STATES[x].ls, 0) / Math.max(1, rem.reduce((a, x) => a + STATES[x].ls, 0)) + (t.nat || 0) * X.K.theme * 2; return <Opt sel={theme === t.id} dis={!!theme && theme !== t.id} onClick={() => setTheme(t)} title={t.t} right={<Eff v={v} />} />; })}</div>
  </Board>;
}
const pickLsEvent = (G, L) => { const used = L.evs.filter(Boolean); const ok = X.LEVENTS.filter(e => !used.includes(e.id) && (!e.if || e.if(G, L))); const s = ok.map(e => [X.rnd(G, 'le' + G.term + L.ph + e.id) - (e.id === 'bonds' ? 0.6 : 0), e.id]).sort((a, b) => a[0] - b[0]); return s[0]?.[1] || 'quiet'; };
function PhaseEvent({ G, L, act }) {
  const i = L.ph, ev = X.LEVENTS.find(e => e.id === L.evs[i]);
  let who = ev.who; if (ev.id === 'ally') { const p = Object.keys(G.el.deals).find(q => G.el.deals[q].how === 'counter'); who = X.LEAD[p] || 'neha'; }
  if (!CHARS[who]) who = 'neha';
  const go = ch => { sfx('choice'); showReaction(G, ch[0], ch[6]); act(g => { const l = g.el.lsc; X.addNat(l, ch[1] * X.K.ev, i); X.addSt(l, Object.fromEntries(Object.entries(ch[5] || {}).map(([s, v]) => [s, v * X.K.ev]))); if (ch[2]) E.applyFx(g, ch[2]); if (ch[3] === 'pc') E.applyFx(g, `pc-${ch[4]}`); if (ch[3] === 'f') g.el.funds = Math.max(0, g.el.funds - ch[4]); l.sub = 'polls'; const fs = Object.keys(X.FIRMS); for (const k of [0, 1]) { const f = fs[(i * 2 + k + g.turn) % fs.length]; const p = X.takePoll(g, f, 'cp' + g.term + i + k, { st: l.st, nat: X.OPP_PUSH, phase: i + 1 }, 'camp'); p.ph = i + 1; g.el.polls.push(p); (l.pp[i] ||= []).push(p); } }); };
  return <Scene bg={ev.id === 'border' ? 'border' : ev.id === 'rally' || ev.id === 'unity' ? 'street' : 'press'} who={who} kicker={`Phase ${i + 1} · The campaign trail`} title={ev.t}>
    <p class="ex-narr">{ev.l(G, L)}</p>
    <div class="ex-opts">{ev.ch.map((ch, k) => { const dis = (ch[3] === 'pc' && G.m.pc < ch[4]) || (ch[3] === 'f' && G.el.funds < ch[4]); return <button class="choice" disabled={dis} onClick={() => go(ch)}><span class="num">{k + 1}.</span><span>{ch[0]}{ch[3] ? <span class="cost"> [{ch[3] === 'pc' ? `${ch[4]} political capital` : cr(ch[4])}]</span> : null}<VoteFx ch={ch} where="States still to vote" /><Hints fx={ch[2]} /></span></button>; })}</div>
  </Scene>;
}
// a campaign choice's effect on the vote: national points, then state by state
const VoteFx = ({ ch, where }) => <span class="ex-ev">{where} <Eff v={ch[1] * X.K.ev} />{Object.entries(ch[5] || {}).map(([s, v]) => <> · {STATES[s].name} <Eff v={v * X.K.ev} /></>)}</span>;
function PhasePolls({ G, L, act }) {
  const PH = X.lsPhases(L), i = L.ph, pp = L.pp[i] || [];
  const prev = L.pp[i - 1] || [];
  const avg = a => a.length ? a.reduce((x, p) => x + p.sh.jpp - p.sh.rdp, 0) / a.length : null;
  const d = prev.length ? avg(pp) - avg(prev) : null;
  const next = () => { sfx('page'); act(g => { const l = g.el.lsc; if (!l.snap && i === 2 && !l.deb) { l.step = 'debate'; l.deb = { r: 0, v: 0, log: [] }; return; } l.ph++; l.sub = 'plan'; if (l.ph >= X.lsPhases(l).length) X.toExit(g, l); }); };
  const pr = proj(G, L);
  return <Board bg="press" kicker={`After phase ${i + 1}`} title="The polls move" sub={d == null ? 'First polls of the campaign.' : `Average JPP lead ${d >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(d * 10) / 10)} points since the last phase.`}
    side={<MapBox G={G} label="Projected leader" fill={projFill(G, L, pr.by)} op={x => PH.slice(0, i + 1).flat().includes(x) ? 0.35 : 0.85} txt={x => { const v = L.st[x] || 0; return Math.abs(v) >= 0.5 ? sg(v) : null; }} cap={<p class="small muted ex-cap">Colour: projected leader. Numbers: your campaign's swing in each state so far.</p>} />}
    foot={<button class="btn primary" onClick={next}>{i + 1 >= PH.length ? 'Polls close' : !L.snap && i === 2 && !L.deb ? 'To the television debate' : `On to phase ${i + 2}`}</button>}>
    <table class="ptable"><thead><tr><th>Agency</th><th>Sample</th><th>JPP</th><th>RDP</th><th>LM</th><th>Others</th><th>Seats JPP+ / RDP+</th></tr></thead><tbody>
      {pp.map(p => <tr><td>{X.FIRMS[p.firm].n}</td><td>{p.n.toLocaleString('en-IN')} ±{p.moe}</td><td>{(+p.sh.jpp).toFixed(1)}</td><td>{(+p.sh.rdp).toFixed(1)}</td><td>{(+p.sh.lm).toFixed(1)}</td><td>{(p.sh.bnp + p.sh.reg + p.sh.oth).toFixed(1)}</td><td><b>{p.seat.jpp}</b> / {p.seat.rdp}</td></tr>)}
    </tbody></table>
    <p class="small muted">Polls carry each agency's house effect and margin of error. Your war room projects JPP and allies at {X.allySeats(G, pr.tot)}, RDP and allies at {X.foeSeats(G, pr.tot)}.</p>
  </Board>;
}
function Debate({ G, L, act }) {
  const R = X.debateRounds(G), D = L.deb, r = R[D.r];
  const go = a => { sfx('choice'); act(g => { const d = g.el.lsc.deb; d.log.push({ q: R[d.r].q, s: R[d.r].s, a: a[0] }); d.v += a[1]; d.r++; }); };
  if (!r) {
    const v = Math.max(-1.6, Math.min(1.6, D.v)) * X.K.deb, you = Math.round(44 + v * 7), him = Math.round(44 - v * 6);
    return <Scene bg="press" who="shekhawat" kicker="The televised debate" title={v > 0.2 ? 'You won the night' : v < -0.2 ? 'Shekhawat won the night' : 'A draw, say the pundits'} sub={`Snap poll of viewers: you ${you}%, Shekhawat ${him}%, undecided ${100 - you - him}%.`}
      line={v > 0.2 ? 'Enjoy the headlines, Prime Minister. Debates are not elections.' : 'You looked tired, Prime Minister. The country noticed.'}
      foot={<button class="btn primary" onClick={() => { sfx('page'); act(g => { const l = g.el.lsc; X.addNat(l, v, 3); E.applyFx(g, v > 0 ? '@shekhawat-5' : '@shekhawat+0'); E.addNews(g, v > 0.2 ? 'Kashyap wins the great debate' : v < -0.2 ? 'Shekhawat dominates the debate' : 'Debate ends level', `Viewers' snap poll: Kashyap ${you}%, Shekhawat ${him}%.`, 3); l.ph++; l.sub = 'plan'; l.step = 'phase'; }); }}>Back to the campaign</button>}>
      {D.log.map(x => <p class="small"><span class="who">YOU</span> {x.a}</p>)}
    </Scene>;
  }
  return <Scene bg="press" who="shekhawat" kicker={`The televised debate · Question ${D.r + 1} of 3`} title="Kashyap versus Shekhawat" sub="Ninety million people are watching.">
    {D.log.map(x => <><p class="small muted ex-narr">{x.q}</p><p class="small"><span class="who">YOU</span> {x.a}</p></>)}
    <p class="ex-narr">{r.q}</p>
    <p class="ex-line"><span class="who">SHEKHAWAT</span> {r.s}</p>
    <div class="ex-opts">{r.a.map((a, k) => <button class="choice" onClick={() => go(a)}><span class="num">{k + 1}.</span><span>{a[0]}</span></button>)}</div>
  </Scene>;
}
function ExitPolls({ G, L, act }) {
  const real = L.res.tot, a = X.allySeats(G, real), f = X.foeSeats(G, real);
  const ex = ['janmat', 'pulse', 'ces', 'pollmitra'].map(k => { const hs = X.FIRMS[k].house; const hj = typeof hs === 'object' ? (hs.jpp || 0) - (hs.rdp || 0) : (G.rel.mehra || 0) / 10; const e = Math.round(X.nrm(G, 'xp' + k + G.term + G.turn) * 24 + hj * 9); const ra = Math.max(80, f - Math.round(e * 0.8)), ja = Math.min(543 - ra, Math.max(100, a + e)); return { k, ja, ra, ot: Math.max(0, 543 - ja - ra) }; });
  return <Board bg="night" kicker="Exit polls · 6:30 pm" title="The channels call it" sub="Four agencies, four answers. The counting starts tomorrow at eight."
    foot={<button class="btn primary" onClick={() => { sfx('bell'); act(g => { g.el.lsc.step = 'count'; g.el.lsc.rev = 0; }); }}>Counting day</button>}>
    <table class="ptable"><thead><tr><th>Agency</th><th>JPP and allies</th><th>RDP and allies</th><th>Others</th><th>Call</th></tr></thead><tbody>
      {ex.map(e => <tr><td>{X.FIRMS[e.k].n}</td><td><b>{e.ja}</b></td><td>{e.ra}</td><td>{e.ot}</td><td class={e.ja >= MAJ ? 'good' : e.ra >= MAJ ? 'bad' : ''}>{e.ja >= MAJ ? 'Kashyap returns' : e.ra >= MAJ ? 'Shekhawat wins' : 'Hung'}</td></tr>)}
    </tbody></table>
    <p class="small muted">{nm('oberoi')} is shouting. {nm('zoya')} is waiting. Neha has turned off the television.</p>
  </Board>;
}
const COUNT_ORDER = ['ind', 'sap', 'him', 'pan', 'mar', 'sau', 'kon', 'sam', 'dak', 'gau', 'dan', 'pur', 'mad'];
function Counting({ G, L, act }) {
  const R = L.res, rev = L.rev || 0;
  const al = ['jpp', ...lsAllies(G)], fo = ['rdp', ...Object.keys(G.el.deals).filter(p => G.el.deals[p].how === 'foe')];
  const mid = PORDER.filter(p => !al.includes(p) && !fo.includes(p) && p !== 'nom');
  const prevF = G.final && G.final.by ? G.final : null; // the last general election, if this game has had one
  const steps = COUNT_ORDER.map(s => {
    const seats = R.by[s] || {}, n = sum(seats), a = al.reduce((x, p) => x + (seats[p] || 0), 0), f = fo.reduce((x, p) => x + (seats[p] || 0), 0);
    const sh = R.sh?.[s], ps = prevF?.sh?.[s] || STATES[s].sh, sw = sh ? (sh.jpp || 0) - (ps.jpp || 0) : null;
    const pa = prevF ? (prevF.allies || ['jpp']).reduce((x, p) => x + (prevF.by[s]?.[p] || 0), 0) : null;
    const close = n >= 6 && Math.abs(a - f) <= 2;
    return { s, name: STATES[s].name, sub: `${n} seats`, short: `JPP+ ${a} of ${n}`, n, seats, close,
      tag: close ? 'Photo finish' : pa != null && (pa > n / 2) !== (a > n / 2) ? (a > n / 2 ? 'Gain' : 'Loss') : null,
      note: <>JPP and allies <b class={a > n / 2 ? 'good' : a < f ? 'bad' : ''}>{a}</b> of {n}{pa != null ? ` (${pa} last time)` : ''}{sh ? <> · JPP vote {(+sh.jpp).toFixed(1)}% <span class={sw > 0.3 ? 'good' : sw < -0.3 ? 'bad' : 'muted'}>({sg(sw)})</span> · RDP {(+(sh.rdp || 0)).toFixed(1)}%</> : ''}</> };
  });
  const col = s => al.reduce((a, p) => a + (R.by[s][p] || 0), 0) > STATES[s].ls / 2 ? PARTIES.jpp.col : P(Object.entries(R.by[s]).sort((a, b) => b[1] - a[1])[0][0]).col;
  const map = n => { const at = s => COUNT_ORDER.indexOf(s); return <MapBox G={G} label="Result" fill={s => at(s) < n + 2 ? col(s) : '#2a2b2e'} op={s => at(s) < n ? 0.95 : at(s) < n + 2 ? 0.4 : 0.9} sel={COUNT_ORDER[n - 1]} txt={s => at(s) < n ? al.reduce((a, p) => a + (R.by[s][p] || 0), 0) + '/' + STATES[s].ls : null}
    cap={<p class="small muted ex-cap">Solid: declared, with JPP and allies' seats. Faint: leading.</p>} />; };
  const fin = () => act(g => { const l = g.el.lsc; const A = X.allySeats(g, R.tot); if (A >= MAJ) finishLs(g, l, []); else l.step = 'post'; });
  return <CountBoard G={G} kicker={L.snap ? 'Snap election · Counting day' : 'Counting day'} S={null} steps={steps} N={543} maj={MAJ} ours={al} left={[...al, ...mid]} right={fo.slice().reverse()} rev={rev}
    setRev={v => act(g => { g.el.lsc.rev = v; })} verdict={fin} rival="shekhawat" rp="rdp" clock={[480, 1350]} map={map} />;
}
function finishLs(g, l, joined) {
  const R = l.res, allies = ['jpp', ...lsAllies(g)];
  const A = X.allySeats(g, R.tot) + joined.reduce((a, p) => a + (p === 'oth' ? l.ind || 0 : R.tot[p] || 0), 0);
  const outcome = (R.tot.jpp || 0) >= MAJ ? 'majority' : A >= MAJ ? 'coalition' : 'defeat';
  g.final = { tot: R.tot, by: R.by, sh: R.sh, gov: A, bloc: X.allySeats(g, R.tot), allies, joined: joined.filter(p => p !== 'oth'), outcome, snap: l.snap, term: g.term };
  for (const md of MODS) md.election?.(g, g.final, l.st || {}); // e.g. a presidential vote after the reform
  E.log(g, `General election: JPP ${R.tot.jpp} seats, government ${outcome === 'defeat' ? 'defeated' : 'formed with ' + A}.`);
  g.phase = 'results';
}
function PostPoll({ G, L, act }) {
  const R = L.res, base = X.allySeats(G, R.tot), foes = X.foeSeats(G, R.tot);
  const cands = Object.keys(R.tot).filter(p => !['jpp', 'rdp', 'oth'].includes(p) && !lsAllies(G).includes(p) && G.el.deals[p]?.how !== 'foe' && R.tot[p]);
  const [pk, setPk] = useState([]);
  const [ind, setInd] = useState(0);
  const lead = base > foes;
  const willing = p => X.warmth(G, p) + (lead ? 15 : -10) >= -12;
  const tot = base + pk.reduce((a, p) => a + R.tot[p], 0) + ind;
  const pcN = pk.filter(p => X.warmth(G, p) < 10).length, fN = ind * 4;
  const indMax = Math.min(R.tot.oth || 0, 20);
  return <Board bg="dinner" kicker="A hung Lok Sabha" title={`JPP and allies: ${base}. You need ${MAJ}.`} sub={`RDP and allies ${foes}. The President will invite whoever proves a majority first.`}
    foot={<><button class="btn ghost" onClick={() => { sfx('fail'); act(g => finishLs(g, g.el.lsc, [])); }}>Concede to Shekhawat</button><button class="btn primary" disabled={tot < MAJ || pcN > G.m.pc || fN > G.el.funds} onClick={() => { sfx('stamp'); act(g => { const l = g.el.lsc; l.ind = ind; E.applyFx(g, `pc-${pcN}`); g.el.funds -= fN; for (const p of pk) E.applyFx(g, `@${X.LEAD[p]}+10`); finishLs(g, l, [...pk, ...(ind ? ['oth'] : [])]); }); }}>Claim a majority of {tot}</button></>}>
    <TallyBar parts={[['jpp', base], ...pk.map(p => [p, R.tot[p]]), ['oth', ind]]} total={543} need={MAJ} label={`Your numbers: ${tot}`} />
    <div class="ex-opts">{cands.map(p => <Opt sel={pk.includes(p)} dis={!willing(p)} onClick={() => setPk(pk.includes(p) ? pk.filter(x => x !== p) : [...pk, p])} title={`${P(p).name}: ${R.tot[p]} MPs`} right={willing(p) ? 'Willing to talk' : `${nm(X.LEAD[p])} will not come`}><span class="small">Two cabinet berths and a package for their states. {X.warmth(G, p) >= 10 ? 'Friends ask for nothing more.' : '1 political capital.'}</span></Opt>)}
      {indMax > 0 && <div class="ex-opt"><span class="ex-ot"><b>Independents: {R.tot.oth || 0}</b><span class="ex-or">{ind} with you</span></span><span class="small">{cr(4)} of party funds each, and a lifetime of favours.</span><span class="ex-step"><button class="btn small" disabled={ind <= 0} onClick={() => setInd(ind - 1)}>−</button><button class="btn small" disabled={ind >= indMax || (ind + 1) * 4 > G.el.funds} onClick={() => setInd(ind + 1)}>+</button></span></div>}
    </div>
    {!cands.length && !indMax && <p class="small">There is nobody left to call.</p>}
  </Board>;
}
function Results({ G, act }) {
  const r = G.final;
  const al = r.allies || ['jpp'], jn = r.joined || [];
  const ord = [...al, ...jn, ...PORDER.filter(p => !al.includes(p) && !jn.includes(p) && p !== 'nom')];
  const win = r.outcome !== 'defeat';
  const late = gg => gg.turn >= X.lastTurn(gg) - 2;
  const next = () => { sfx('bell'); act(g => { const f = g.final; if (f.outcome !== 'defeat' && f.snap && !late(g)) X.continueAfterSnap(g, f); else if (f.outcome !== 'defeat' && (g.term || 1) < TERM_LIMIT) X.startNextTerm(g, f); else g.phase = 'ending'; }); };
  const label = win && r.snap && !late(G) ? 'Return to Panchavati' : win && (G.term || 1) < TERM_LIMIT ? 'Take the oath' : 'Epilogue';
  return <Board bg={win ? 'hall' : 'home'} kicker={r.snap ? 'Snap election · Result' : 'Counting day · Result'} title={r.pres ? (r.pres.win ? (r.pres.lsWin ? 'Re-elected President, with the House' : 'Re-elected President, without the House') : 'Shekhawat wins the presidency') : r.outcome === 'majority' ? 'The JPP wins a majority on its own' : r.outcome === 'coalition' ? `A government of ${r.gov}, with your partners` : 'The JPP is defeated'}
    sub={win ? ((G.term || 1) >= TERM_LIMIT ? 'Your party keeps power. Under the Constitution, your successor takes the oath.' : !r.snap ? `A ${ORD[(G.term || 1) + 1]} term begins in June.` : r.snap ? 'The new House will serve out the term.' : 'The country has asked you to stay.') : 'Rudra Pratap Shekhawat will be Prime Minister.'}
    side={<><Hemicycle seats={r.tot} order={ord} total={543} colors={COLS} majority={`${r.gov} / ${MAJ}`} />
      <div class="legend col">{ord.filter(p => r.tot[p]).map(p => <span><i style={{ background: P(p).col }} />{P(p).name} <b>{r.tot[p]}</b>{(G.ls[p] || 0) !== r.tot[p] ? <span class="muted"> ({sg(r.tot[p] - (G.ls[p] || 0)).replace(/\.0$/, '')})</span> : ''}{al.includes(p) && p !== 'jpp' ? ' ally' : jn.includes(p) ? ' joined' : ''}</span>)}</div></>}
    foot={<button class="btn primary resultsgo" onClick={next}>{label}</button>}>
    {r.note && <p class="lede">{r.note}</p>}
    <div class="ex-res">
      {r.by && <MapBox G={G} label="Result" fill={s => { const t = r.by[s]; return al.reduce((a, p) => a + (t[p] || 0), 0) > STATES[s].ls / 2 ? PARTIES.jpp.col : P(Object.entries(t).sort((a, b) => b[1] - a[1])[0][0]).col; }} txt={s => { const t = r.by[s]; return al.reduce((a, p) => a + (t[p] || 0), 0) + '/' + STATES[s].ls; }}
        cap={<p class="small muted ex-cap">Lok Sabha result: JPP colour where JPP and allies won most seats, otherwise the largest party. Numbers: your side's seats.</p>} />}
      <div>
        <div class="ex-facts">
          <div><span>JPP</span><b>{r.tot.jpp || 0} seats ({sg((r.tot.jpp || 0) - (G.ls.jpp || 0)).replace(/\.0$/, '')})</b></div>
          <div><span>Government side</span><b>{r.gov}</b></div>
          <div><span>Rashtra Dharma Party</span><b>{r.tot.rdp || 0} seats</b></div>
          <div><span>Approval on polling day</span><b>{pct(E.approval(G))}</b></div>
        </div>
        <p class="small">{win ? (r.outcome === 'majority' ? 'The JPP crossed the line on its own. The partners will be polite for a while.' : `The partners${jn.length ? ' and the late arrivals' : ''} carried you over the line. Every one of them will send a bill.`) : X.foeSeats(G, r.tot) >= MAJ ? 'The RDP and its friends have the numbers outright.' : 'Nobody had a majority. Shekhawat moved faster, and the regional parties chose the winning side.'}</p>
        {G.el.pend?.length > 0 && win && <p class="small muted">Promises to keep: {G.el.pend.map(id => X.PLANKS.find(x => x.id === id).t).join(', ')}. They will cost {money(G.el.pend.reduce((a, id) => a + X.PLANKS.find(x => x.id === id).cost, 0))} a session.</p>}
      </div>
    </div>
  </Board>;
}

/* ================= POLLS TAB ================= */
function TrackChart({ polls, keys, lo = 0, hi = 50, t0, t1 }) {
  const W = 300, H = 120;
  const x = t => (t - t0) / Math.max(1, t1 - t0) * (W - 20) + 10, y = v => H - 10 - (v - lo) / (hi - lo) * (H - 20);
  const avg = k => { const by = {}; for (const p of polls) (by[p.t] ||= []).push(p.sh[k]); return Object.entries(by).map(([t, a]) => [+t, a.reduce((m, v) => m + v, 0) / a.length]).sort((a, b) => a[0] - b[0]); };
  return <svg viewBox={`0 0 ${W} ${H}`} class="ex-chart">
    {[lo, (lo + hi) / 2, hi].map(v => <><line x1="10" x2={W - 10} y1={y(v)} y2={y(v)} stroke="#2a2925" /><text x="2" y={y(v) - 2} class="ex-ax">{Math.round(v)}</text></>)}
    {keys.map(k => <><polyline points={avg(k).map(([t, v]) => `${x(t)},${y(v)}`).join(' ')} fill="none" stroke={P(k === 'reg' ? 'dsk' : k).col} stroke-width="2" />{polls.map(p => <circle cx={x(p.t) + (p.firm.length % 5 - 2) * 1.2} cy={y(p.sh[k])} r="1.8" fill={P(k === 'reg' ? 'dsk' : k).col} opacity=".6" />)}</>)}
  </svg>;
}
function PollsTab({ G }) {
  const [st, setSt] = useState(null);
  const nat = G.el.polls.filter(p => p.kind !== 'state');
  const t0 = 15 * ((G.term || 1) - 1) + 1, t1 = X.lastTurn(G);
  const np = nat.filter(p => p.t >= t0);
  const sp = G.el.polls.filter(p => p.kind === 'state');
  const sts = [...new Set(sp.map(p => p.st))];
  const s = st || sts[sts.length - 1];
  const sps = sp.filter(p => p.st === s);
  const upcoming = Object.entries(STATE_POLLS).filter(([t]) => +t >= G.turn && +t <= t1).slice(0, 3);
  return <div class="ex-polls">
    <div>
      <div class="kicker">National vote share · {turnInfo(t0).start} to now</div>
      <TrackChart polls={np} keys={['jpp', 'rdp', 'lm']} lo={0} hi={50} t0={t0} t1={Math.max(G.turn, t0 + 2)} />
      <div class="legend"><span><i style={{ background: P('jpp').col }} />JPP</span><span><i style={{ background: P('rdp').col }} />RDP</span><span><i style={{ background: P('lm').col }} />LM</span><span class="muted">Dots: single polls. Lines: average.</span></div>
      <table class="ptable"><thead><tr><th>When</th><th>Agency</th><th>n</th><th>JPP</th><th>RDP</th><th>LM</th><th>Seats JPP+</th></tr></thead><tbody>
        {np.slice(-7).reverse().map(p => <tr><td>{turnInfo(Math.min(p.t, 75)).start}{p.kind === 'camp' ? ` (ph ${p.ph})` : ''}</td><td>{X.FIRMS[p.firm].n}</td><td>{p.n.toLocaleString('en-IN')}</td><td>{(+p.sh.jpp).toFixed(1)}</td><td>{(+p.sh.rdp).toFixed(1)}</td><td>{(+p.sh.lm).toFixed(1)}</td><td>{p.seat.jpp}</td></tr>)}
      </tbody></table>
    </div>
    <div>
      <div class="kicker">State polls</div>
      {sts.length ? <><div class="ex-tabs">{sts.map(x => <button class={'ex-tab' + (x === s ? ' on' : '')} onClick={() => setSt(x)}>{STATES[x].name}</button>)}</div>
        <TrackChart polls={sps} keys={[...new Set(sps.flatMap(p => Object.keys(p.sh)))].filter(k => k !== 'oth').slice(0, 3)} lo={0} hi={60} t0={Math.min(...sps.map(p => p.t)) - 1} t1={Math.max(...sps.map(p => p.t)) + 1} />
        {sps.slice(-3).reverse().map(p => <div class="ex-pl"><b>{X.FIRMS[p.firm].n}</b><span>{Object.entries(p.sh).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q, v]) => `${P(q).short} ${Math.round(v)}`).join(' · ')}</span><span class="muted">±{p.moe}</span></div>)}</>
        : <p class="small muted">Agencies poll a state in the session before it votes.</p>}
      <div class="kicker">Coming elections</div>
      {upcoming.length ? upcoming.map(([t, l]) => <div class="mrow"><span>{l.map(x => STATES[x].name).join(', ')}</span><b class="ex-wide">{turnInfo(+t).label}</b></div>) : <p class="small muted">Only the general election remains.</p>}
      {G.el.sres.length > 0 && <><div class="kicker">State results this term</div>{G.el.sres.filter(r => r.t >= t0).map(r => <div class="mrow"><span>{STATES[r.st].name}</span><b class="ex-wide" style={{ color: P(r.gov).col }}>{r.coal.map(p => P(p).short).join('+')} {r.gov === r.before ? 'held' : 'gained'}</b></div>)}</>}
    </div>
    <div>
      <div class="kicker">The pollsters</div>
      {Object.entries(X.FIRMS).map(([k, F]) => <div class="ex-firm"><b>{F.n}</b><span class="small">{F.m}. Sample about {F.n0.toLocaleString('en-IN')}, ±{F.moe}.</span><span class="small muted">{F.note}</span></div>)}
    </div>
  </div>;
}

/* ================= MEDIA TAB ================= */
const ADS = { tv: { n: 'Television', f: 25, bl: { farm: 0.5, work: 1, mid: 0.5 }, o: 'nftv' }, print: { n: 'Newspapers', f: 12, bl: { mid: 1, biz: 0.5 }, o: 'herald' }, social: { n: 'Chaupal and social', f: 15, bl: { youth: 1.5 }, o: 'chaupal' } };
const PRESSER = G => { const k = G.m.free >= 55 ? 1 : 0.5; return `mid+${1 * k} youth+${0.5 * k} pc-1`; };
function MediaTab({ G, act }) {
  const used = G.el.commsT === G.turn;
  const S = X.STORIES.find(s => s.id === G.el.story?.id), live = S && G.el.story.t === G.turn;
  const [mode, setMode] = useState(null);
  const [ad, setAd] = useState('tv');
  const [tgt, setTgt] = useState(null);
  const spend = (fx, note, f = 0, kind) => { sfx('stamp'); showReaction(G, note, X.COMMS_RE[kind]); act(g => { g.el.commsT = g.turn; if (f) g.el.funds -= f; E.applyFx(g, fx); E.log(g, note); }); setMode(null); };
  const respond = r => { sfx('stamp'); act(g => { const st = g.el.story; st.done = 1; st.pick = r[0]; E.applyFx(g, r[1]); const D = X.scaleFx(S.dmg, 1 - r[2]); if (D) E.applyFx(g, D); E.log(g, `${S.h}: ${r[0]}.`); if (!S.good) E.addNews(g, S.h, `${S.l} The government's answer: ${r[0].toLowerCase()}.`, 2); }); };
  const tone = SORDER.reduce((a, s) => a + X.tone(G, s) * STATES[s].ls, 0) / 543;
  return <div class="ex-media">
    <div>
      <div class="kicker">The press · coverage tone {sg(tone)} pts</div>
      {Object.entries(X.OUTLETS).map(([k, O]) => { const r = X.outletRel(G, k); return <div class="ex-outlet"><div><b>{O.n}</b><span class="small muted">{O.k} · {O.own} · {O.lean}</span>{O.who && <span class="small muted">{nm(O.who)}</span>}</div><span class="ex-ob"><Bar v={r} col={r < 35 ? '#b05a50' : r > 60 ? '#7d9a66' : undefined} /><b>{r < 30 ? 'Hostile' : r < 45 ? 'Critical' : r < 60 ? 'Fair' : r < 75 ? 'Friendly' : 'Loyal'}</b></span></div>; })}
    </div>
    <div>
      <div class="kicker">The story of the week</div>
      {live ? <div class="paperbox ex-story"><h3>{S.h}</h3><p>{S.l}</p>
        {G.el.story.done ? <><p class="small"><b>Your answer:</b> {G.el.story.pick}.</p>{reLines(G, S.r.find(r => r[0] === G.el.story.pick)?.[3]).map(l => <p class="small ex-re">{l.sp ? <><b>{E.charName(l.sp)}:</b> <Rich G={G} text={l.text} /></> : <i><Rich G={G} text={l.text} /></i>}</p>)}</> : <><p class="small muted">{S.good ? 'A chance, if you take it.' : 'Unanswered, it will do damage when the session closes.'}</p><div class="mchoices">{S.r.map(r => <button class="mchoice" disabled={X.pcOf(r[1]) > G.m.pc} onClick={() => respond(r)}><b>{r[0]}</b><Hints fx={r[1]} /></button>)}</div></>}
      </div> : <p class="small muted">A quiet week. Enjoy it.</p>}
    </div>
    <div>
      <div class="kicker">Communications · {used ? 'done this session' : 'one action this session'}</div>
      {used ? <p class="small muted">Your press office has used its week. Next session brings another.</p> : !mode ? <div class="ex-opts">
        <Opt dis={G.m.pc < 1} onClick={() => spend(PRESSER(G) + ' med.awaaz+3 med.murasu+3 med.ledger+3 @zoya+3 @oberoi+2', 'Held a press conference.', 0, 'presser')} title="Press conference" right="1 capital"><span class="small">Take every question. Middle class and youth like a leader who answers.</span><Hints fx={PRESSER(G)} /></Opt>
        <Opt onClick={() => setMode('int')} title="An exclusive interview"><span class="small">One outlet, one hour. Its audience listens; its rivals sulk.</span></Opt>
        <Opt onClick={() => setMode('ads')} title="An advertising campaign"><span class="small">Paid from party funds ({cr(G.el.funds)}).</span></Opt>
        <Opt onClick={() => setMode('msg')} title="Message of the week"><span class="small">Every minister repeats one line until the country hears it.</span></Opt>
      </div> : mode === 'int' ? <div class="ex-opts">{Object.entries(X.OUTLETS).map(([k, O]) => { const fx = Object.entries(O.reach).map(([b, w]) => `${b}+${Math.round(w * 20) / 10}`).join(' ') + (O.who ? ` @${O.who}+8` : ` med.${k}+8`); return <Opt onClick={() => spend(fx + (k === 'nftv' ? ' @zoya-3' : k === 'herald' ? ' @oberoi-3' : ''), `Gave an interview to ${O.n}.`, 0, 'int')} title={O.n}><Hints fx={fx} /></Opt>; })}<button class="btn ghost small" onClick={() => setMode(null)}>Back</button></div>
        : mode === 'ads' ? <div><div class="ex-seg">{Object.entries(ADS).map(([k, A]) => <Opt sel={ad === k} onClick={() => setAd(k)} title={A.n}><span class="small">{cr(A.f)}</span></Opt>)}</div>
          <p class="small">Target a state (adds {cr(10)}):</p><div class="ex-stchips">{SORDER.map(s => <button class={'ex-tab' + (tgt === s ? ' on' : '')} onClick={() => setTgt(tgt === s ? null : s)}>{STATES[s].name}</button>)}</div>
          <div class="sfoot"><button class="btn ghost" onClick={() => setMode(null)}>Back</button><button class="btn primary" disabled={ADS[ad].f + (tgt ? 10 : 0) > G.el.funds} onClick={() => spend(Object.entries(ADS[ad].bl).map(([b, v]) => `${b}+${v}`).join(' ') + (tgt ? ` st.${tgt}+1.2` : ''), `Ran a ${ADS[ad].n.toLowerCase()} campaign${tgt ? ' in ' + STATES[tgt].name : ''}.`, ADS[ad].f + (tgt ? 10 : 0), 'ads')}>Run it ({cr(ADS[ad].f + (tgt ? 10 : 0))})</button></div></div>
          : <div class="ex-opts">{X.THEMES.map(t => { const bl = t.bl(G); const fx = Object.entries(bl).filter(([, v]) => Math.abs(v) >= 0.5).map(([b, v]) => `${b}${v >= 0 ? '+' : ''}${Math.round(v * 0.3 * 10) / 10}`).join(' '); return <Opt onClick={() => spend(fx, `Message of the week: ${t.t}.`, 0, 'msg')} title={t.t}><Hints fx={fx} /></Opt>; })}<button class="btn ghost small" onClick={() => setMode(null)}>Back</button></div>}
    </div>
  </div>;
}

register({
  ...X.mod,
  kinds: { poll: StateCampaign, pollnote: PollNote, alliance: AllianceKind },
  kindLabels: { poll: 'Election', pollnote: 'Notice', alliance: 'Strategy' },
  phases: { campaign: Campaign, results: Results },
  tabs: [{ id: 'polls', label: 'Polls', Comp: PollsTab, before: 'herald' }, { id: 'media', label: 'Media', Comp: MediaTab, before: 'herald' }]
});

if (DEBUG && typeof window !== 'undefined') window.__X = X;
