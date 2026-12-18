import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { register, MODS } from './registry.js';
import { PARTIES, PORDER, CHARS, STATES, SORDER, turnInfo } from './world.js';
import { Hints, Portrait, Hemicycle, E, sfx, showTerm } from './ui.jsx';
import * as P from './parl.js';
import { useMood } from './music.js';
import css from './parl.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const AY = '#93b27c', NO = '#d17a6c', AB = '#77736a';
const POS = { for: 'For', against: 'Against', abstain: 'Undecided', split: 'Split', rebels: 'Some rebels' };
const nm = id => CHARS[id]?.n || id;
const SHORT = { mahender: 'Mahender', savitri: 'Savitri', dawa: 'Dawa', leela: 'Leela Rao' };
const lastName = id => SHORT[id] || nm(id).split(' ').slice(-1)[0];
const pcols = Object.fromEntries(Object.entries(PARTIES).map(([k, v]) => [k, v.col]));
const seatOrder = G => [...G.coalition, 'nom', ...PORDER.filter(p => !G.coalition.includes(p) && p !== 'rdp' && p !== 'nom'), 'rdp'];

/* ---------- hemicycle with per-seat vote colours ---------- */
const PTS = {};
const points = total => {
  if (PTS[total]) return PTS[total];
  const rows = total > 600 ? 14 : total > 400 ? 12 : 8, R0 = 0.35, pts = [];
  const rs = Array.from({ length: rows }, (_, i) => R0 + (1 - R0) * i / (rows - 1));
  const tl = rs.reduce((a, b) => a + b, 0);
  let made = 0;
  rs.forEach((r, i) => {
    const n = i === rows - 1 ? total - made : Math.round(total * r / tl); made += n;
    for (let k = 0; k < n; k++) { const a = Math.PI * (1 - (k + 0.5) / n); pts.push([r * Math.cos(a), r * Math.sin(a), a]); }
  });
  pts.sort((a, b) => b[2] - a[2]);
  return (PTS[total] = { pts, dot: 0.62 / rows / 2.2 });
};
// rv: {party: {a, b, c}} revealed votes; null = show projection for every seat
// flip: Ayes drawn red and Noes green (a motion against the government)
export function Seats({ G, t, rv, label, flip }) {
  const { pts, dot } = points(t.total);
  const cols = [];
  const [CA, CN] = flip ? [NO, AY] : [AY, NO];
  for (const p of seatOrder(G)) {
    const r = t.rows.find(x => x.p === p); if (!r) continue;
    const v = rv ? rv[p] || { a: 0, b: 0, c: 0 } : r;
    for (let i = 0; i < v.a; i++) cols.push([CA, 1]);
    for (let i = 0; i < v.c; i++) cols.push([AB, 1]);
    for (let i = 0; i < v.b; i++) cols.push([CN, 1]);
    for (let i = v.a + v.b + v.c; i < r.n; i++) cols.push([pcols[p], 0]);
  }
  return <svg viewBox="-1.05 -1.05 2.1 1.1" class="pv-hemi">
    {pts.map((q, i) => <circle cx={q[0]} cy={-q[1]} r={dot} fill={cols[i]?.[0] || '#26262a'} opacity={cols[i] && !cols[i][1] ? 0.32 : 1} class={cols[i]?.[1] && rv ? 'lit' : ''} />)}
    {label && <text x="0" y="-0.05" text-anchor="middle" font-size=".13" fill="#ece6d8" font-family="var(--serif)">{label}</text>}
  </svg>;
}
export function Bar({ t, ay = t.ay, no = t.no, ab = t.ab }) {
  return <div class="tbar pv-bar"><i class="ay" style={{ width: ay / t.total * 100 + '%' }} /><i class="ab" style={{ width: ab / t.total * 100 + '%' }} /><i class="no" style={{ width: no / t.total * 100 + '%' }} /><span class="need" style={{ left: Math.min(100, t.need / t.total * 100) + '%' }} /></div>;
}
// Rajya Sabha status for this bill: null = a normal vote
const rsNote = (G, bill) => G.flags.rs_abolished ? 'Abolished. The Lok Sabha decides alone.'
  : bill.money ? 'Money bill: the Rajya Sabha can only recommend changes.'
    : G.flags.rs_delay && !bill.amend ? 'Can delay, not block.' : null;
function Forecast({ G, bill, t, house }) {
  const note = house === 'rs' ? rsNote(G, bill) : null;
  const hard = house === 'rs' && (G.flags.rs_abolished || bill.money);
  return <div class="pv-fc">
    <div class="pv-fct"><b>{house === 'ls' ? 'Lok Sabha' : 'Rajya Sabha'}</b>
      {!hard && <span class={t.pass ? 'good' : 'bad'}>{note && t.ay <= t.no && t.pass ? 'Delayed, then passes' : t.pass ? 'Would pass' : bill.amend ? `Short of ${t.need}` : 'Would fail'}</span>}</div>
    {!hard && <Bar t={t} />}
    {!hard && <div class="pv-fcn">Ayes <em class="good">{t.ay}</em> Noes <em class="bad">{t.no}</em>{t.ab ? <> Abst. <em>{t.ab}</em></> : null}{bill.amend ? <> Need <em>{t.need}</em></> : null}</div>}
    {note && <div class="pv-note">{note}</div>}
  </div>;
}

/* ---------- the parliament tab ---------- */
function ParlTab({ G, act }) {
  const [house, setHouse] = useState('ls');
  const [vote, setVote] = useState(null);
  P.init(G);
  const seats = house === 'ls' ? G.ls : G.rs;
  const total = Object.values(seats).reduce((a, b) => a + b, 0);
  const av = E.available(G);
  const ord = seatOrder(G).filter(p => house === 'rs' || p !== 'nom');
  const govN = (house === 'ls' ? G.coalition : [...G.coalition, 'nom']).reduce((a, p) => a + (seats[p] || 0), 0);
  const open = P.openObl(G), past = G.parl.obl.filter(o => o.st !== 'open').slice(-3).reverse();
  return <div class="parl">
    <div class="pleft">
      <div class="seg"><button class={house === 'ls' ? 'on' : ''} onClick={() => setHouse('ls')}>Lok Sabha</button>{!G.flags.rs_abolished && <button class={house === 'rs' ? 'on' : ''} onClick={() => setHouse('rs')}>Rajya Sabha</button>}</div>
      <Hemicycle seats={seats} order={ord} total={total} colors={pcols} majority={`${govN} / ${Math.floor(total / 2) + 1}`} />
      <div class="legend">{ord.filter(p => seats[p]).map(p => <span><i style={{ background: PARTIES[p].col }} />{PARTIES[p].short} {seats[p]}{G.coalition.includes(p) ? '*' : ''}</span>)}</div>
      <p class="muted small">* Governing coalition. {house === 'rs' ? (G.flags.rs_delay ? 'The Rajya Sabha can delay ordinary bills, not block them.' : 'The Rajya Sabha can block ordinary bills, but not money bills.') : 'A simple majority passes a bill. Amendments need two-thirds.'}</p>
      {(open.length > 0 || past.length > 0) && <div class="pv-obls">
        <div class="kicker">Promises you owe</div>
        {open.map(o => <div class="obl"><Portrait id={o.who} /><span><b>{P.nameOf(o.k)} · {o.short}</b><em class={o.due <= G.turn ? 'bad' : ''}>{o.kind === 'oppose' ? 'Until' : 'By'} {o.by}{o.due <= G.turn ? ' (this session)' : ''}</em></span>
          {P.canDeliver(o) && <button class="btn small" disabled={o.kind === 'grant' && G.m.treas < o.amt - 3} onClick={() => { sfx(o.kind === 'grant' ? 'cash' : 'stamp'); act(g => P.deliver(g, g.parl.obl.find(x => x.id === o.id))); }}>{o.kind === 'grant' ? `Release \u20b9${o.amt}` : 'Appoint'}</button>}</div>)}
        {!open.length && <p class="muted small">None outstanding.</p>}
        {past.map(o => <div class="obl past"><span><b>{P.nameOf(o.k)} · {o.short}</b><em class={o.st === 'kept' ? 'good' : 'bad'}>{o.st === 'kept' ? 'Kept' : 'Broken'}</em></span></div>)}
      </div>}
      {MODS.map(m => m.parlPanel ? h(m.parlPanel, { G, act }) : null)}
    </div>
    <div class="pright">
      <div class="kicker">On the table · {G.slots} slot{G.slots === 1 ? '' : 's'} left this session</div>
      <div class="bills">{av.map(b => { const ag = P.promisedAgainst(G, b.id), fo = P.promisedFor(G, b.id); return <div class="bill"><div><b>{b.t}</b><span class="tags">{b.amend ? <span class="tag a">Amendment</span> : <span class="tag">{b.min}</span>}{!!b.money && <span class="tag m">Money bill</span>}{!!b.fed && <span class="tag">Needs states</span>}{b.basic ? <span class="tag a">Court risk</span> : null}{fo.length > 0 && <span class="tag pv-owe">Promised to {fo.map(o => P.nameOf(o.k)).join(', ')}</span>}{ag.length > 0 && <span class="tag pv-bad">Promised {ag.map(o => P.nameOf(o.k)).join(', ')} to block</span>}</span><p>{b.d}</p><Hints fx={b.fx} /></div>
        <button class="btn small" disabled={!G.slots || G.m.pc < 1 || G.failed.includes(b.id + G.turn)} onClick={() => { sfx('page'); setVote(b); }}>Introduce</button></div>; })}</div>
      {(G.laws.length + G.amends.length) > 0 && <><div class="kicker">Statute book</div><div class="statute">{[...G.amends, ...G.laws].map(id => <span>{E.billById(id).t}</span>)}</div></>}
    </div>
    {vote && <BillSheet G={G} bill={vote} act={act} close={() => setVote(null)} />}
  </div>;
}

/* ---------- a lobbying meeting ---------- */
function Meeting({ G, bill, m, deals, choose, leave }) {
  const who = P.WHO[m.k];
  const ref = useRef();
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [m.said, m.shown]);
  const lines = m.lines.slice(0, m.shown);
  const more = m.shown < m.lines.length;
  const opts = [];
  if (!m.said && !more) {
    const ep = P.effect(G, m.k, bill, 'principle');
    opts.push(['principle', 'Appeal to principle', ep.works ? 'Likely to persuade' : 'Unlikely to persuade', ep.works]);
    if (m.dm && !P.burned(G, m.k)) opts.push(['trade', `Accept the trade: ${m.dm.desc}`, `Their votes now. You owe it ${m.dm.kind === 'oppose' ? 'until' : 'by'} ${m.dm.by}`, true]);
    if (!deals.amended) opts.push(['concession', 'Offer to water down the bill', 'Every waverer softens; the law does less', null]);
    const ex = P.effect(G, m.k, bill, 'pressure');
    opts.push(['pressure', m.k === 'rdp' ? 'Threaten to shame him in public' : 'Lean on them', m.k === 'rdp' ? 'He is unlikely to bend' : `1 capital · ${lastName(who)} ${ex.cost}`, m.k === 'rdp' ? false : null, G.m.pc < 2]);
  }
  return <div class="pv-meet">
    <div class="pv-who"><Portrait id={who} /><div class="nameplate"><b>{nm(who)}</b><span>{CHARS[who].r}</span></div></div>
    <div class="pv-talk">
      <div class="phead"><b>{P.isFac(m.k) ? `${P.nameOf(m.k)}, JPP` : PARTIES[m.k].name}</b><span>On the {bill.t}</span></div>
      <div class="log" ref={ref} onClick={() => more && m.next()}>
        {lines.map(l => <p><span class="who">{nm(who).toUpperCase()}</span> {l}</p>)}
        {m.said && <p class="you"><span class="who">YOU</span> {m.said}</p>}
        {m.rep && <p><span class="who">{nm(who).toUpperCase()}</span> {m.rep}</p>}
        {m.delta && <p class="pv-delta">{m.delta}</p>}
      </div>
      <div class="choices">
        {more ? <button class="choice cont" onClick={m.next}>Continue</button>
          : m.said ? <button class="choice cont" onClick={leave}>Leave the room</button>
            : <>{opts.map(([k, t, hint, good, dis], i) => <button class="choice" disabled={dis} onClick={() => choose(k)}><span class="num">{i + 1}.</span><span>{t} <span class={'hint ' + (good === true ? 'up' : good === false ? 'down' : 'neutral')}>{hint}</span></span></button>)}
              <button class="choice" onClick={() => choose('walk')}><span class="num">{opts.length + 1}.</span><span>Walk away</span></button></>}
      </div>
    </div>
  </div>;
}

/* ---------- the division ---------- */
const SPK = { ls: 'THE SPEAKER', rs: 'THE CHAIRMAN', joint: 'THE SPEAKER' };
const HNAME = { ls: 'Lok Sabha', rs: 'Rajya Sabha', joint: 'Joint sitting' };
const entriesOf = (G, bill, t, house, deals) => {
  const rows = t.rows.filter(r => r.n);
  const jpp = rows.find(r => r.p === 'jpp');
  const rest = rows.filter(r => r.p !== 'jpp').sort((a, b) => {
    const da = a.p === 'rdp' ? 10 : a.p === 'nom' ? 9 : Math.abs(a.s), db = b.p === 'rdp' ? 10 : b.p === 'nom' ? 9 : Math.abs(b.s);
    const fa = da >= 0.45, fb = db >= 0.45;
    return fa !== fb ? (fa ? -1 : 1) : da >= 9 || db >= 9 ? db - da : fa ? b.n - a.n : db - da;
  });
  const out = [];
  if (jpp) {
    out.push({ p: 'jpp', a: jpp.a, b: 0, c: 0, txt: 'Aye' });
    if (jpp.c) { const by = E.rebelsBy(G, bill, deals).by; const tot = Object.values(by).reduce((a, b) => a + b, 0) || 1; out.push({ p: 'jpp', reb: 1, a: 0, b: 0, c: jpp.c, txt: 'Abstain', sub: Object.entries(by).filter(([, n]) => n).map(([f, n]) => `${P.nameOf(f)} ${Math.round(n * jpp.c / tot)}`).join(', ') }); }
  }
  for (const r of rest) out.push({ p: r.p, a: r.a, b: r.b, c: r.c, txt: r.p === 'oth' ? `${r.a} Aye, ${r.b} No${r.c ? `, ${r.c} abstain` : ''}` : r.a ? 'Aye' : r.b ? 'No' : 'Abstain' });
  return out;
};
// optional overrides for other motions (e.g. no-confidence): ents (roll-call entries, may carry `name`), q (opening lines),
// verdict (the Speaker's ruling), good (government won: picks the sounds), needText
export function Division({ G, bill, t, house, deals, fast, onDone, children, ents: given, q, verdict: vtext, good, needText, flip }) {
  const [ents] = useState(() => given || entriesOf(G, bill, t, house, deals));
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(!!fast);
  const [ph, setPh] = useState('call'); // call -> roll -> count -> verdict
  const ref = useRef();
  const rv = {};
  for (const e of ents.slice(0, i)) { const r = rv[e.p] ||= { a: 0, b: 0, c: 0 }; r.a += e.a; r.b += e.b; r.c += e.c; }
  const sum = k => Object.values(rv).reduce((a, r) => a + r[k], 0);
  const ay = sum('a'), no = sum('b'), ab = sum('c');
  const numbers = bill.amend ? t.ay >= Math.ceil((t.ay + t.no) * 2 / 3) && t.ay > t.total / 2 : t.ay > t.no;
  const step = () => {
    if (ph === 'call') { sfx('gavel'); setPh('roll'); return; }
    if (ph !== 'roll') return;
    if (i < ents.length) { sfx('tally'); setI(i + 1); if (i + 1 >= ents.length) setPh('count'); }
  };
  const skip = () => { setI(ents.length); setPh('count'); };
  useEffect(() => { if (ph === 'count') { const ok = good ?? t.pass; const k = setTimeout(() => { sfx(ok ? 'pass' : 'fail'); sfx('gavel'); sfx((good ?? numbers) ? 'cheer' : 'murmur'); setPh('verdict'); }, 1100); return () => clearTimeout(k); } }, [ph]);
  useEffect(() => { if (auto && (ph === 'roll' || ph === 'call')) { const k = setTimeout(step, ph === 'call' ? 900 : fast ? 420 : 750); return () => clearTimeout(k); } }, [auto, ph, i]);
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [i, ph]);
  const motion = bill.amend ? 'Amendment' : 'Bill';
  const spk = SPK[house];
  const verdict = vtext || (numbers
    ? `Ayes ${t.ay}, Noes ${t.no}. The Ayes have it, the Ayes have it.${bill.amend ? ' The Amendment is passed by the special majority.' : ` The ${motion} is passed.`}`
    : t.pass ? `Ayes ${t.ay}, Noes ${t.no}. The Noes have it. Under the new rules this House may only delay: the ${motion} will pass after the delay.`
      : bill.amend && t.ay > t.no ? `Ayes ${t.ay}, Noes ${t.no}. The Ayes are more, but short of two-thirds. The Amendment is lost.`
        : `Ayes ${t.ay}, Noes ${t.no}. The Noes have it. The ${motion} is negatived.`);
  return <div class={'pv-div' + (flip ? ' flip' : '')}>
    <div class="pv-dl">
      <div class="pv-house">{HNAME[house]} · Division</div>
      <Seats G={G} t={t} rv={rv} flip={flip} />
      <div class="pv-count"><span class={flip ? 'bad' : 'good'}><b>{ay}</b>Ayes</span><span class={flip ? 'good' : 'bad'}><b>{no}</b>Noes</span><span><b>{ab}</b>Abstain</span></div>
      <Bar t={t} ay={ay} no={no} ab={ab} />
      <div class="pv-need muted small">{needText || (bill.amend ? `Needs two-thirds of those voting and ${Math.floor(t.total / 2) + 1} of ${t.total}` : `More Ayes than Noes. ${t.total} members.`)}</div>
    </div>
    <div class="pv-dr">
      <div class="log pv-roll" ref={ref}>
        {q || <><p><span class="who">{spk}</span> The question is that the {bill.t} be passed. As many as are of that opinion will say Aye.</p>
        <p class="narr">Aye! (The government benches.) Those against will say No. No! (The opposition benches, louder.)</p></>}
        {ph !== 'call' && <p><span class="who">{spk}</span> Division. Ayes to the right, Noes to the lobby.</p>}
        {ents.slice(0, i).map(e => <p class="pv-ent"><span class="sw" style={{ background: PARTIES[e.p].col }} /><b>{e.name || (e.reb ? 'JPP rebels' : PARTIES[e.p].short)}</b> <span class="muted">{e.a + e.b + e.c}</span> <span class={(e.b > e.a) !== !!flip ? (e.a || e.b ? 'bad' : 'muted') : e.a || e.b ? 'good' : 'muted'}>{e.txt}</span>{e.sub && <span class="muted small"> ({e.sub})</span>}</p>)}
        {(ph === 'count' || ph === 'verdict') && <p class="narr">The tellers hand the slip to the {house === 'rs' ? 'Chairman' : 'Speaker'}. The House goes quiet.</p>}
        {ph === 'verdict' && <p class="pv-verdict"><span class="who">{spk}</span> {verdict}</p>}
      </div>
      <div class="pv-ctl">
        {ph === 'verdict' ? children || <button class="btn primary" onClick={onDone}>Continue</button>
          : ph === 'count' ? <span class="muted small">Counting...</span>
            : <><button class="btn ghost small" onClick={skip}>Skip</button><button class={'btn small' + (auto ? ' on' : '')} onClick={() => setAuto(!auto)}>{auto ? 'Pause' : 'Auto'}</button><button class="btn primary" onClick={step}>{ph === 'call' ? 'Call the division' : `Next: ${ents[i].name || (ents[i].reb ? 'JPP rebels' : PARTIES[ents[i].p].short)}`}</button></>}
      </div>
    </div>
  </div>;
}

/* ---------- the bill, from lobbying to the statute book ---------- */
// opts (used by the Union Budget's Finance Bill): {finish(g, ok, note, r) replaces the normal enactment, free: calling the
// division costs nothing, noWithdraw, doneLabel}
export function BillSheet({ G, bill, act, close, opts = {} }) {
  useMood('parliament');
  const [deals, setDeals] = useState({});
  const [stage, setStage] = useState('lobby');
  const [met, setMet] = useState([]);
  const [trades, setTrades] = useState([]);
  const [m, setM] = useState(null);
  const [res, setRes] = useState({});
  const [out, setOut] = useState(null);
  const lsT = E.tally(G, bill, 'ls', deals), rsT = E.tally(G, bill, 'rs', deals);
  const tg = P.targets(G, bill, deals);
  const meetsLeft = P.MEET_MAX - met.length;
  const kicker = `${bill.amend ? 'Constitutional amendment' : bill.money ? 'Money bill' : 'Bill'} · ${bill.amend ? 'Constitution of Avanti' : bill.min || 'Law'}`;

  const openMeet = k => {
    sfx('door');
    act(g => E.applyFx(g, `pc-${P.MEET_PC}`));
    const t = tg.find(x => x.k === k);
    const dm = P.demandFor(G, k, bill);
    const lines = P.opening(G, k, bill, t, dm);
    setMet([...met, k]);
    setM({ k, dm, lines, shown: 1 });
    setStage('meet');
  };
  const posLabel = (k, d) => {
    if (P.isFac(k)) { const n = E.rebelsBy(G, bill, d).by[k] || 0; return n ? `${n} would abstain` : 'loyal'; }
    const r = E.tally(G, bill, 'ls', d).rows.find(x => x.p === k); return r ? POS[r.pos] : '';
  };
  const choose = how => {
    sfx(how === 'trade' ? 'coin' : 'choice');
    const k = m.k, fac = P.isFac(k);
    const eff = P.effect(G, k, bill, how);
    const d = { ...deals, fac: { ...(deals.fac || {}) } };
    const before = posLabel(k, deals);
    if (how === 'principle' || how === 'trade' || how === 'pressure') {
      if (fac) d.fac[k] = (d.fac[k] ?? 1) * eff.mult; else d[k] = (d[k] || 0) + eff.units;
    }
    if (how === 'concession') { d.amended = 1; if (!fac) d[k] = (d[k] || 0) + 0.3; else d.fac[k] = (d.fac[k] ?? 1) * 0.7; }
    const who = P.WHO[k];
    act(g => {
      if (how === 'principle' && eff.works) E.applyFx(g, `@${who}+3`);
      if (how === 'concession') E.applyFx(g, `@${who}+2`);
      if (how === 'pressure') { E.applyFx(g, `pc-1 @${who}${eff.cost}`); if (k in g.trust) E.applyFx(g, `tr.${k}-8`); if (fac) E.applyFx(g, `${k}-6`); }
      if (how !== 'walk') E.log(g, `Met ${nm(who)} on the ${bill.t}.`);
    });
    if (how === 'trade') setTrades([...trades, { k, dm: m.dm }]);
    setDeals(d);
    const after = posLabel(k, d);
    const seats = fac ? '' : ` (${lsT.rows.find(x => x.p === k)?.n || 0} seats)`;
    const delta = how === 'walk' ? null : before === after ? `${P.nameOf(k)}: still ${before.toLowerCase()}${seats}${how === 'concession' ? '. The bill is watered down.' : '.'}` : `${P.nameOf(k)}: ${before} \u2192 ${after}${seats}${how === 'concession' ? '. The bill is watered down.' : '.'}`;
    setM({ ...m, said: P.speech(G, k, bill, how, m.dm), rep: P.reply(G, k, how, eff), delta });
  };

  const finish = (ok, note, r) => {
    if (ok) sfx('seal');
    const short = P.bshort(bill);
    const hd = ok ? `Parliament passes the ${short} ${bill.amend ? 'Amendment' : 'Bill'}` : `Defeat for government on the ${short} ${bill.amend ? 'Amendment' : 'Bill'}`;
    const ld = ok ? `${bill.d} ${note}` : note;
    if (opts.finish) act(g => { opts.finish(g, ok, note, r, deals); P.check(g, false); });
    else act(g => {
      g.slots--; E.applyFx(g, 'pc-1');
      if (ok) { E.enact(g, bill, deals.amended); E.addNews(g, hd, ld, bill.amend ? 5 : 3); E.log(g, `Passed: ${bill.t}`); }
      else { g.failed.push(bill.id + g.turn); E.applyFx(g, 'pc-1'); E.addNews(g, hd, ld, 3); E.log(g, `Failed: ${bill.t}`); }
      P.check(g, false);
    });
    setOut({ ok, note, hd, ld, rx: P.reactions(G, bill, ok, r.ls || lsT, met) });
    setRes(r); setStage('done');
  };
  const callDivision = () => {
    sfx('stamp');
    const ls = E.tally(G, bill, 'ls', deals);
    const owed = trades.filter(tr => P.isFac(tr.k) || ls.rows.find(x => x.p === tr.k)?.pos === 'for').map(tr => tr.dm);
    if (owed.length) act(g => { for (const dm of owed) P.commit(g, dm, bill); });
    setRes({ ls, owed }); setStage('ls');
  };
  const afterLS = () => {
    const ls = res.ls;
    if (!ls.pass) return finish(false, `The Lok Sabha rejected it, ${ls.ay} to ${ls.no}.`, res);
    if (G.flags.rs_abolished || bill.money) { setStage('rsnote'); return; }
    setRes({ ...res, rs: E.tally(G, bill, 'rs', deals) }); setStage('rs');
  };
  const afterRS = () => {
    const rs = res.rs;
    if (rs && !rs.pass) { if (bill.amend) return finish(false, `The Rajya Sabha blocked it, ${rs.ay} to ${rs.no}.`, res); setStage('jointask'); return; }
    afterHouses(res);
  };
  const afterHouses = r => {
    if (bill.fed && !r.rat) { setRes({ ...r, rat: E.ratify(G, bill) }); setStage('states'); return; }
    if (r.rat && !r.rat.ok) return finish(false, `Only ${r.rat.yes.length} of 13 states ratified it.`, r);
    if (bill.basic && !r.court) {
      const risk = E.courtRisk(G, bill); const roll = (Math.sin(G.seed * 13 + G.turn * 7 + bill.id.length) + 1) / 2;
      setRes({ ...r, court: roll < risk ? 'struck' : 'upheld' }); setStage('court'); return;
    }
    if (r.court === 'struck') { act(g => E.applyFx(g, '@cj-10')); return finish(false, 'The Supreme Court struck it down as a violation of the basic structure of the Constitution.', r); }
    finish(true, `Passed by ${r.ls.ay} votes in the Lok Sabha${r.joint ? `, then ${r.joint.ay} to ${r.joint.no} at a joint sitting` : r.rs ? (r.rs.ay > r.rs.no ? ' and carried in the Rajya Sabha' : ', delayed but not stopped in the Rajya Sabha') : ''}${r.rat ? `, ratified by ${r.rat.yes.length} states` : ''}${r.court ? ', and upheld by the Supreme Court' : ''}.`, r);
  };
  const joint = () => { act(g => E.applyFx(g, 'pc-2')); setRes({ ...res, joint: E.tally(G, bill, 'joint', deals) }); setStage('joint'); };
  const afterJoint = () => res.joint.pass ? afterHouses(res) : finish(false, `Defeated at a joint sitting, ${res.joint.ay} to ${res.joint.no}.`, res);

  const head = <div class="pv-head"><div class="kicker">{kicker}</div><h2>{bill.t}</h2>{stage === 'lobby' && <p>{bill.d} <Hints fx={bill.fx} /></p>}</div>;
  let body;
  if (stage === 'lobby') {
    const facs = tg.filter(x => x.fac && x.open);
    const parts = tg.filter(x => !x.fac);
    const order = [...G.coalition.filter(p => p !== 'jpp'), ...PORDER.filter(p => !G.coalition.includes(p))];
    parts.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
    const jr = lsT.rows.find(r => r.p === 'jpp'), oth = lsT.rows.find(r => r.p === 'oth');
    const canMeet = meetsLeft > 0 && G.m.pc >= P.MEET_PC + 1;
    const Row = ({ t, name, seats, rs, pos, cls, children }) => <div class={'pv-row ' + (cls || '')}><span class="pv-pn">{t}{name}</span><span class="pv-n">{seats}</span><span class="pv-n rsn">{rs}</span><span class={'pos ' + (POS[pos] ? pos : /abstain/.test(pos) ? 'rebels' : 'for')}>{POS[pos] || pos}</span><span class="pv-act">{children}</span></div>;
    const rsr = p => rsT.skip ? '' : (rsT.rows.find(r => r.p === p)?.n || '');
    const meetBtn = t => met.includes(t.k) ? <span class="pv-met">Met</span> : t.open ? <button class="btn small" disabled={!canMeet} onClick={() => openMeet(t.k)}>Meet {lastName(P.WHO[t.k])}</button> : null;
    body = <div class="pv-body">
      <div class="pv-l">
        <Seats G={G} t={lsT} label={`${lsT.ay} \u2013 ${lsT.no}`} />
        <div class="pv-key"><span><i style={{ background: AY }} />Aye</span><span><i style={{ background: NO }} />No</span><span><i style={{ background: AB }} />Abstain</span></div>
        <Forecast G={G} bill={bill} t={lsT} house="ls" />
        <Forecast G={G} bill={bill} t={rsT} house="rs" />
      </div>
      <div class="pv-r">
        <div class="pv-meta"><span>Meetings left <b>{meetsLeft}</b> of {P.MEET_MAX}</span><span>Political capital <b>{G.m.pc}</b></span><span class="muted">Each meeting costs {P.MEET_PC}</span></div>
        <div class="pv-rows">
          <div class="pv-row pv-th"><span class="pv-pn">Party</span><span class="pv-n">LS</span><span class="pv-n rsn">{rsT.skip ? '' : 'RS'}</span><span>Position</span><span class="pv-act" /></div>
          <Row t={<span class="sw" style={{ background: PARTIES.jpp.col }} />} name="JPP" seats={jr.n} rs={rsr('jpp')} pos={jr.c ? 'rebels' : 'for'}>
            <button class="btn small" disabled={deals.whip || G.m.pc < 2} onClick={() => { sfx('click'); act(g => E.applyFx(g, 'pc-1')); setDeals({ ...deals, whip: 1 }); }}>{deals.whip ? 'Whip issued' : 'Three-line whip (1)'}</button></Row>
          {facs.map(t => <Row cls="fac" t={<span class="sw" />} name={P.nameOf(t.k)} seats="" rs="" pos={t.n ? `${t.n} abstain` : 'Loyal'}>{meetBtn(t)}</Row>)}
          {parts.map(t => <Row t={<span class="sw" style={{ background: PARTIES[t.k].col }} />} name={<>{PARTIES[t.k].short}{G.coalition.includes(t.k) ? '*' : ''}</>} seats={t.n} rs={rsr(t.k)} pos={t.pos}>{meetBtn(t)}</Row>)}
          {oth && <Row t={<span class="sw" style={{ background: PARTIES.oth.col }} />} name="IND" seats={oth.n} rs={rsr('oth')} pos="split"><button class="btn small" disabled={(deals.oth || 0) >= 2 || G.m.treas < -6} onClick={() => { sfx('coin'); act(g => E.applyFx(g, 'treas-0.3')); setDeals({ ...deals, oth: (deals.oth || 0) + 1 }); }}>{(deals.oth || 0) >= 2 ? 'Bought' : 'Buy votes \u20b90.3'}</button></Row>}
          {rsT.rows.find(r => r.p === 'nom') && !rsT.skip && <Row t={<span class="sw" style={{ background: PARTIES.nom.col }} />} name="NOM" seats="" rs={rsr('nom')} pos="for" />}
        </div>
        {trades.length > 0 && <div class="pv-tr">If they vote aye, you will owe: {trades.map(x => `${P.nameOf(x.k)} (${x.dm.short})`).join(', ')}.</div>}
      </div>
    </div>;
    body = <>{body}<div class="sfoot">{!opts.noWithdraw && <button class="btn ghost" onClick={close}>Withdraw</button>}<button class="btn" disabled={deals.amended} onClick={() => { sfx('click'); setDeals({ ...deals, amended: 1 }); }}>{deals.amended ? 'Bill watered down' : 'Water down the bill'}</button><button class="btn primary" disabled={!opts.free && G.m.pc < 1} onClick={callDivision}>{!opts.free && G.m.pc < 1 ? 'No capital left to call a vote' : 'Call the division'}</button></div></>;
  } else if (stage === 'meet') {
    body = <Meeting G={G} bill={bill} deals={deals} m={{ ...m, next: () => { sfx('keys'); setM({ ...m, shown: m.shown + 1 }); } }} choose={choose} leave={() => { sfx('page'); setM(null); setStage('lobby'); }} />;
  } else if (stage === 'ls') body = <Division key="ls" G={G} bill={bill} t={res.ls} house="ls" deals={deals} onDone={afterLS} />;
  else if (stage === 'rs') body = <Division key="rs" G={G} bill={bill} t={res.rs} house="rs" deals={deals} fast onDone={afterRS} />;
  else if (stage === 'joint') body = <Division key="joint" G={G} bill={bill} t={res.joint} house="joint" deals={deals} fast onDone={afterJoint} />;
  else if (stage === 'rsnote') body = <Card who={G.flags.rs_abolished ? 'bose' : null} title="Rajya Sabha" text={G.flags.rs_abolished ? 'There is no Rajya Sabha any more. The Bill goes from the Lok Sabha straight to the President.' : 'Money bill. The Rajya Sabha debates it for a day and returns it with recommendations. The Lok Sabha need not accept them.'} next="Continue" go={() => afterHouses(res)} />;
  else if (stage === 'jointask') body = <Card title="Blocked in the Rajya Sabha" text={<>The Rajya Sabha rejected the Bill, {res.rs.ay} to {res.rs.no}. You can ask the President to summon a <span class="term" onClick={() => showTerm('joint sitting')}>joint sitting</span> of both Houses, where the Lok Sabha's numbers count.</>}>
    <button class="btn ghost" onClick={() => finish(false, `The Rajya Sabha blocked it, ${res.rs.ay} to ${res.rs.no}.`, res)}>Let it die</button><button class="btn primary" disabled={G.m.pc < 2} onClick={joint}>Joint sitting (2 capital)</button></Card>;
  else if (stage === 'states') body = <States G={G} rat={res.rat} go={() => afterHouses(res)} />;
  else if (stage === 'court') body = <Card who="cj" title="The Supreme Court" text={res.court === 'upheld' ? '"Parliament may amend the Constitution. This amendment does not destroy it. The petitions are dismissed."' : '"Parliament may amend the Constitution. It may not destroy it. This amendment offends the basic structure and is struck down."'} next="Continue" go={() => afterHouses(res)} />;
  else if (stage === 'done') body = <Done G={G} out={out} res={res} owed={res.owed || []} close={close} label={opts.doneLabel} />;
  return <div class="overlay"><div class={'sheet wide pv pv-' + stage}>{head}{body}</div></div>;
}
function Card({ who, title, text, next, go, children }) {
  return <div class="pv-card">{who && <Portrait id={who} />}<div><b>{title}</b><p>{text}</p><div class="sfoot">{children || <button class="btn primary" onClick={go}>{next}</button>}</div></div></div>;
}
function States({ G, rat, go }) {
  const [n, setN] = useState(0);
  useEffect(() => { if (n < SORDER.length) { const k = setTimeout(() => { sfx('tally'); setN(n + 1); }, 260); return () => clearTimeout(k); } }, [n]);
  const shown = SORDER.slice(0, n), yes = shown.filter(s => rat.yes.includes(s)).length;
  return <div class="pv-card"><div><b>Ratification by the states</b><p class="muted small">Seven of thirteen state assemblies must ratify. {yes} so far.</p>
    <div class="pv-states">{SORDER.map((s, i) => <span class={i < n ? (rat.yes.includes(s) ? 'y' : 'n') : ''}><i style={{ background: PARTIES[G.gov[s]].col }} />{STATES[s].name}</span>)}</div>
    <div class="sfoot">{n < SORDER.length ? <button class="btn ghost" onClick={() => setN(SORDER.length)}>Skip</button> : <button class="btn primary" onClick={go}>{rat.ok ? `Ratified by ${rat.yes.length}. Continue` : `Only ${rat.yes.length}. Continue`}</button>}</div></div></div>;
}
function Done({ G, out, res, owed, close, label }) {
  const line = (l, t) => t && !t.skip && <span><b>{l}</b> {t.ay}–{t.no} <em class={t.pass ? 'good' : 'bad'}>{t.pass ? (t.ay > t.no ? 'carried' : 'delayed') : 'lost'}</em></span>;
  return <div class="pv-done">
    <div class="pv-dleft">
      <div class={'pv-res ' + (out.ok ? 'good' : 'bad')}>{out.ok ? 'Passed' : 'Defeated'}</div>
      <p class="pv-dnote">{out.note}</p>
      <div class="pv-tl">{line('Lok Sabha', res.ls)}{line('Rajya Sabha', res.rs)}{line('Joint sitting', res.joint)}{res.rat && <span><b>States</b> {res.rat.yes.length} of 13</span>}{res.court && <span><b>Court</b> {res.court}</span>}</div>
      <div class="pv-herald"><span>The Avanti Herald · tomorrow</span><b>{out.hd}</b></div>
      {owed.length > 0 && <p class="small pv-owed">You now owe: {owed.map(o => `${nm(o.who)} (${o.short}, ${o.kind === 'oppose' ? 'until' : 'by'} ${o.by})`).join('; ')}.</p>}
    </div>
    <div class="pv-rx">{out.rx.map(r => <div class="pv-q"><Portrait id={r.who} /><span><b>{nm(r.who)}</b><q>{r.text}</q></span></div>)}
      <div class="sfoot"><button class="btn primary" onClick={close}>{label || 'Back to Parliament'}</button></div></div>
  </div>;
}

register({ ...P.MOD, tabs: [{ id: 'parl', label: 'Parliament', Comp: ParlTab }] });
