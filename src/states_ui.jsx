// State profiles and live issues: the Nation-tab state card, the hot-issues list, and the pre-election dossier.
import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { register } from './registry.js';
import { PARTIES, STATES, CHARS, BLOCS, turnInfo } from './world.js';
import { Bar, pct, Portrait, sfx, E } from './ui.jsx';
import { Board, Shares, lastStatePolls, scMods } from './elections_ui.jsx';
import * as X from './elections.js';
import * as S from './states.js';
import css from './states.css';

if (typeof document !== 'undefined') { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const P = p => PARTIES[p] || PARTIES.oth;
const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(Math.round(v * 10) / 10);
const recCls = v => v >= 0.1 ? 'good' : v <= -0.1 ? 'bad' : 'muted';
const salCol = s => s >= 70 ? '#c0624f' : s >= 50 ? '#d4a65a' : s >= 30 ? '#9a8f6e' : '#5d5a52';
const Sw = ({ p }) => <span class="sw" style={{ background: P(p).col }} />;
const lean = p => p === 'split' ? 'Split' : P(p).short;
const cs = G => (G.flags.neha_gone ? 'desai' : 'neha');
const lc = S.lcTitle;

// one issue: salience bar, record, top reason
function IssueRow({ G, x, full }) {
  const rs = S.reasons(G, x.I.id);
  return <div class="stx-iss">
    <div class="stx-ih"><b>{x.I.t}</b><span class="stx-sal" style={{ color: salCol(x.s) }}>{S.salLabel(x.s)} {x.s}{x.tr ? <span class="muted"> ({sg(x.tr)})</span> : null}</span></div>
    <span class="stx-sbar"><i style={{ width: x.s + '%', background: salCol(x.s) }} /></span>
    {full && <span class="small muted">{x.I.d}</span>}
    <span class="small"><span class={recCls(x.v)}>{S.stanceLabel(x.v)}</span>{rs[0] ? <span class="muted">: {rs.slice(0, full ? 2 : 1).map(r => `${r[1]} ${r[0] > 0 ? '(helps)' : '(hurts)'}`).join('; ')}</span> : <span class="muted"> yet</span>}</span>
    {full && <span class="small stx-want">They want: {x.I.want}</span>}
  </div>;
}

function lastResult(G, st) {
  const r = [...(G.el?.sres || [])].reverse().find(x => x.st === st);
  if (r) return { t: `${r.coal.map(p => P(p).short).join(' + ')} won ${r.coal.reduce((a, p) => a + (r.tot[p] || 0), 0)} of ${r.N} seats`, w: turnInfo(r.t).label, sh: r.sh };
  return { t: `${P(STATES[st].gov).short} formed the government`, w: 'Before you took office', sh: STATES[st].sh };
}
const shLine = sh => Object.entries(sh || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, v]) => `${P(p).short} ${Math.round(v)}`).join(' · ');

/* ---------- the pre-election dossier ---------- */
export function Dossier({ G, st, rival, label = 'Close', onDone }) {
  const St = STATES[st], Pr = S.PROFILES[st], cm = S.cmOf(G, st);
  const iss = S.issuesOf(G, st), top = iss[0];
  const rv = rival || S.rivalOf(G, st);
  const lr = lastResult(G, st), lp = lastStatePolls(G, st).slice(-1)[0], est = X.elShares(G, st);
  const stand = S.standing(G, st), recs = S.recommend(G, st, 3);
  const nx = S.nextElection(G, st);
  const who = cs(G);
  const line = `${St.name} is voting on ${lc(top.I.t)}${iss[1] ? `, and on ${lc(iss[1].I.t)}` : ''}. ${top.v >= 0.1 ? 'Your record on the first is something we can sell.' : top.v <= -0.1 ? 'Your record on the first is held against you, so be careful how loudly we say it.' : 'Nobody yet knows where you stand on it. We get to decide.'} ${stand >= 0.5 ? `All told, your record is worth about ${sg(stand)} points to us here.` : stand <= -0.5 ? `All told, your record costs us about ${sg(stand).slice(1)} points here.` : 'All told, your record neither helps nor hurts us yet.'}`;
  return <div class="stx-dos"><Board bg="office" kicker={`${St.name} · State dossier`} title={`What ${St.name} is voting on`} sub={`${X.ASM[st]} assembly seats · ${Math.floor(X.ASM[st] / 2) + 1} for a majority${nx ? ` · polls ${nx === G.turn ? 'this session' : turnInfo(nx).label}` : ''}`}
    foot={<button class="btn primary" onClick={onDone}>{label}</button>}>
    <div class="stx-brief"><span class="stx-ava"><Portrait id={who} /></span><p class="ex-line"><span class="who">{CHARS[who].n.toUpperCase()}</span> {line}</p></div>
    <div class="stx-dgrid">
      <section>
        <div class="kicker">The state</div>
        <div class="stx-cm">{cm.id && CHARS[cm.id] ? <span class="stx-ava sm"><Portrait id={cm.id} /></span> : null}<span><b>{cm.n}</b><span class="small muted"> Chief Minister, {P(cm.p).short}</span><br /><span class="small muted">{cm.d}</span></span></div>
        <div class="mrow"><span>Capital</span><b>{Pr.cap}</b></div>
        <div class="mrow"><span>People</span><b>{Pr.pop} million</b></div>
        <div class="mrow"><span>Economy</span><b class="small">{Pr.econ.inc}, jobless {S.stateUnemp(G, st)}%</b></div>
        <div class="mrow"><span>Last time</span><b class="small">{lr.t}</b></div>
        <div class="mrow"><span>{lp ? X.FIRMS[lp.firm].n : 'Our estimate'}</span><b class="small">{shLine(lp ? lp.sh : est)}</b></div>
        <div class="mrow"><span>Your record here</span><b class={recCls(stand / 3)}>{sg(stand)} pts</b></div>
        <div class="mrow"><span>Language</span><b class="small">{Pr.lang}</b></div>
        <div class="mrow"><span>With the Centre</span><b class={'small ' + S.relCentre(G, st)[1]}>{S.relCentre(G, st)[0]}</b></div>
        <p class="small muted stx-hist">{Pr.hist}</p>
      </section>
      <section>
        <div class="kicker">Live issues</div>
        {iss.map(x => <IssueRow G={G} x={x} full />)}
      </section>
      <section>
        <div class="kicker">Who votes</div>
        {Pr.comm.map(([n, sh, p, w]) => <div class="stx-comm"><span><b>{n}</b> <span class="muted small">{sh}% · {lean(p)}</span></span><span class="small muted">{w}</span></div>)}
        <div class="kicker">The {P(rv).short}'s pitch</div>
        <p class="small stx-pitch"><Sw p={rv} />{S.pitchOf(G, st, rv)}</p>
        <div class="kicker">Themes to run on</div>
        {recs.map(([t, v]) => { const mi = S.matchInfo(G, st, t); return <div class="mrow"><span>{X.ISSUES[t].t}{mi.list.length ? <span class="small muted"> · {mi.list[0].I.t}</span> : null}</span><b class={v > 0.05 ? 'good' : v < -0.05 ? 'bad' : ''}>{sg(v)}</b></div>; })}
      </section>
    </div>
  </Board></div>;
}

/* ---------- Nation tab: state card and hot issues ---------- */
export function StatePanel({ G, st, setSel }) {
  const [mode, setMode] = useState('state');
  const [dos, setDos] = useState(false);
  const St = STATES[st], Pr = S.PROFILES[st], cm = S.cmOf(G, st), rel = S.relCentre(G, st);
  const nx = S.nextElection(G, st), sh = X.elShares(G, st), stand = S.standing(G, st);
  const tabs = <div class="stx-tabs"><button class={mode === 'state' ? 'on' : ''} onClick={() => { sfx('click'); setMode('state'); }}>{St.name}</button><button class={mode === 'hot' ? 'on' : ''} onClick={() => { sfx('click'); setMode('hot'); }}>Hot issues</button></div>;
  if (mode === 'hot') return <div class="stp">{tabs}
    <p class="small muted">What each state is angriest about, hottest first. Tap one to open its state.</p>
    {S.hotIssues(G, 12).map(x => <button class="stx-hot" onClick={() => { sfx('click'); setSel(x.st); setMode('state'); }}>
      <span class="stx-ih"><b>{x.I.t}</b><span class="stx-sal" style={{ color: salCol(x.s) }}>{x.s}{x.tr ? <span class="muted"> {sg(x.tr)}</span> : null}</span></span>
      <span class="small"><span class="muted">{STATES[x.st].name}</span> · <span class={recCls(x.v)}>{S.stanceLabel(x.v)}</span></span>
    </button>)}
  </div>;
  return <div class="stp">{tabs}
    {dos && <Dossier G={G} st={st} onDone={() => setDos(false)} />}
    <h2>{St.name}</h2><p class="muted">{St.note}</p>
    <div class="stx-cm">{cm.id && CHARS[cm.id] ? <span class="stx-ava sm"><Portrait id={cm.id} /></span> : <Sw p={cm.p} />}<span><b>{cm.n}</b><span class="small muted"> Chief Minister, {P(cm.p).short}</span></span></div>
    <div class="mrow"><span>With the Centre</span><b class={rel[1]}>{rel[0]}</b></div>
    <div class="mrow"><span>Capital, people</span><b>{Pr.cap}, {Pr.pop}m</b></div>
    <div class="mrow"><span>Lok Sabha seats</span><b>{St.ls}</b></div>
    <div class="mrow"><span>Next state election</span><b>{nx ? turnInfo(nx).label : 'None this term'}</b></div>
    {nx && <button class="btn small stx-dosbtn" onClick={() => { sfx('page'); setDos(true); }}>{nx <= G.turn + 1 ? 'Read the election dossier' : 'Open the dossier'}</button>}
    <div class="kicker">Live issues</div>
    {S.issuesOf(G, st).map(x => <IssueRow G={G} x={x} />)}
    <div class="mrow"><span>Your record is worth</span><b class={recCls(stand / 3)}>{sg(stand)} pts</b></div>
    <div class="kicker">If the vote were today</div>
    {Object.entries(sh).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, v]) => <div class="mrow"><span>{P(p).short}</span><Bar v={v} max={60} col={P(p).col} /><b>{pct(v)}</b></div>)}
    {st === 'him' && <div class="mrow"><span>Unrest</span><Bar v={G.m.him} col="#b05a50" /><b>{Math.round(G.m.him)}</b></div>}
    <div class="kicker">Economy</div>
    <p class="small">{Pr.econ.sec}. Income {Pr.econ.inc.toLowerCase()} (about ₹{Pr.econ.pc} lakh a head); unemployment {S.stateUnemp(G, st)}%. Speaks {Pr.lang}.</p>
    <div class="kicker">Communities</div>
    {Pr.comm.map(([n, s, p, w]) => <div class="stx-comm"><span><b>{n}</b> <span class="muted small">{s}% · {lean(p)}</span></span><span class="small muted">{w}</span></div>)}
    <div class="kicker">Voters by bloc</div>
    <p class="small muted">{Object.entries(X.SB[st]).sort((a, b) => b[1] - a[1]).map(([b, v]) => `${BLOCS[b][0]} ${Math.round(v * 100)}%`).join(' · ')}</p>
    <div class="kicker">People to know</div>
    {Pr.figs.map(([n, r]) => <div class="mrow"><span>{S.nameOf(n)}</span><b class="small">{r}</b></div>)}
    <div class="kicker">History and the Centre</div>
    <p class="small">{Pr.hist}</p><p class="small muted">{Pr.centre}</p>
  </div>;
}

register({ ...S.MOD, dossier: Dossier, statePanel: StatePanel });
if (DEBUG && typeof window !== 'undefined') {
  window.__ST = S;
  // counterfactual for the test bot: the same count without theme matching and without your issue record
  window.__STcf = G => {
    const c = G.el?.sc; if (!c || !c.res || !c.sh) return null;
    const st = c.st, ally = c.ally && (c.ally.how === 'full' || c.ally.how === 'counter') ? c.ally : null;
    const m = scMods(G, c), bonus = S.themeBonus(G, st, c.issues), stand = S.standing(G, st);
    const noise = X.nrm(G, 'sv' + st + G.turn) * 1.4;
    const cfSh = X.elShares(G, st, { d: m.d + noise - bonus - stand, bl: m.bl });
    const cf = X.assemblyCount(G, st, cfSh, 'ac' + st + G.turn, ally);
    const side = r => (r.tot.jpp || 0) + (ally ? r.tot[ally.p] || 0 : 0);
    const iev = (c.evs || []).filter(e => String(e).startsWith('iss_'));
    return { st, t: G.turn, themes: c.issues, bonus: Math.round(bonus * 10) / 10, stand: Math.round(stand * 10) / 10, iev, ievPts: iev.reduce((a, e) => a + (c.evd?.[e] || 0), 0),
      jpp: Math.round(c.sh.jpp * 10) / 10, jppCf: Math.round(cfSh.jpp * 10) / 10, seats: c.res.tot.jpp || 0, seatsCf: cf.tot.jpp || 0, side: side(c.res), sideCf: side(cf), maj: c.res.maj, N: c.res.N };
  };
}
