import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { register } from './registry.js';
import { CHARS, BLOCS, PARTIES, PORDER, MINISTRIES, turnInfo } from './world.js';
import { Rich, Portrait, SceneBg, Hemicycle, E, sfx, useReveal, Line, Typing } from './ui.jsx';
import { EHints } from './econ_ui.jsx';
import { BillSheet } from './parl_ui.jsx';
import * as M from './econ.js';
import * as B from './budget.js';
import { useMood } from './music.js';
import css from './budget.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const { SPEND, TAX, BORROW, RATINGS, AGENCY } = M;
const r1 = v => Math.round(v * 10) / 10;
const L = v => '\u20b9' + (Math.round(v * 10) / 10).toFixed(1) + ' L Cr';
const sgn = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d);
const lvl = v => v === 0 ? 'baseline' : (v > 0 ? '+' : '\u2212') + Math.abs(v) + ' step' + (Math.abs(v) > 1 ? 's' : '');
const nm = id => CHARS[id]?.n || id;
const DESC = {
  survey: 'The Economic Survey: where the economy stands, and what worries the Chief Economic Adviser',
  consult: 'Pre-budget consultations: two meetings, two asks',
  draft: 'Drafting: rates, allocations, borrowing and the flagship announcements',
  cabinet: 'Cabinet sign-off: the Finance Minister and one dissenter',
  speech: 'The speech: the red ledger, the Lok Sabha, the heckling',
  market: 'The day after: Saagarpur, the rupee, the country, the Herald',
  vote: 'The Finance Bill: a money bill, and a confidence vote in all but name'
};

/* ---------- a scripted conversation with one decision ---------- */
// lines: [{sp, text}], choices: [{t, note, fx, dis}], onPick(c) applies it (in act) and returns reaction lines;
// decided: {text, re} when the decision was already made (reload), end: the buttons once it is over
export function Convo({ G, bg, title, place, lines, choices, onPick, end, decided, roles = {} }) {
  const [shown, setShown] = useState(decided ? lines.length : 1);
  const [you, setYou] = useState(decided ? decided.text : null);
  const [pre] = useState(decided ? decided.re.map(l => ({ ...l, re: 1 })) : []);
  const R = useReveal();
  const ref = useRef();
  const atCh = shown >= lines.length;
  const all = [...lines.slice(0, shown), ...(you ? [{ you: 1, text: you }] : []), ...pre, ...R.shown];
  const speaking = R.next?.sp || [...all].reverse().find(x => x.sp && !x.you)?.sp || lines.find(l => l.sp)?.sp;
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [shown, you, R.shown.length, R.typing]);
  const next = () => { if (you) { R.step(); return; } if (!atCh) { sfx('click'); setShown(shown + 1); } };
  const pick = c => { sfx('choice'); const re = onPick(c) || []; setYou(c.t); R.start(re.map(l => ({ ...l, re: 1 }))); };
  return <div class="bs-talk" onClick={next}>
    <SceneBg bg={bg} />
    <div class="stage">{speaking && CHARS[speaking] && <><Portrait id={speaking} /><div class="nameplate"><b>{CHARS[speaking].n}</b><span>{roles[speaking] || CHARS[speaking].r}</span></div></>}</div>
    <aside class="panel" onClick={e => e.stopPropagation()}>
      <div class="phead"><b>{title}</b><span>{place}</span></div>
      <div class="log" ref={ref} onClick={next}>{all.map((x, i) => <Line G={G} x={x} key={i} />)}{R.typing && <Typing x={R.next} />}</div>
      <div class="choices">
        {you ? (R.left ? <button class="choice cont" onClick={next}>Continue</button> : end)
          : !atCh ? <button class="choice cont" onClick={next}>Continue</button>
            : choices.map((c, i) => <button class="choice" disabled={c.dis} onClick={() => pick(c)}><span class="num">{i + 1}.</span><span><Rich G={G} text={c.t} />{c.note && <span class="cnote">{c.note}</span>}{c.fx && <EHints fx={c.fx} />}</span></button>)}
      </div>
    </aside>
  </div>;
}
const rl = (G, arr) => (arr || []).map(([sp, text]) => ({ sp: sp ? E.speakerId(G, sp) : null, text }));

/* ---------- 0. the chapter card ---------- */
function Open({ G, sc, bs, go, fast }) {
  const fin = B.finId(G), interim = /Interim/.test(sc.title || '');
  return <div class="bs-open">
    <div class="bs-book"><span>Republic of Avanti</span><b>Union Budget</b><i>{B.fy(G)}</i><em>Ministry of Finance<br />North Block</em></div>
    <div class="bs-intro">
      <div class="kicker">{turnInfo(G.turn).label}</div>
      <h1>{interim ? 'The Interim Budget' : 'The Union Budget'} {B.fy(G)}</h1>
      <p class="bs-lede">Once a year the Republic opens its books. On the first of February {nm(fin)} will carry the red ledger down the steps of North Block. What is written in it is up to you.{interim ? ' The election is three months away. Every line will be read as a promise.' : ''}</p>
      <ol class="bs-index">{B.STEPS.map(([k], i) => <li><b>{i + 1}</b><span>{DESC[k]}</span></li>)}</ol>
      <div class="bs-btns"><button class="btn primary" onClick={() => go('survey')}>Begin: the Economic Survey</button><button class="btn ghost" onClick={fast}>Fast track: accept the Finance Ministry's draft</button></div>
    </div>
  </div>;
}

/* ---------- 1. the Economic Survey ---------- */
function Survey({ G, bs, act, go }) {
  const [S] = useState(() => B.survey(G));
  const R = useReveal();
  const [said, setSaid] = useState(bs.frame ? B.FRAMEOPTS.find(o => o.k === bs.frame) : null);
  const pick = o => {
    sfx('choice');
    act(g => { const b = g.econ.bs; if (b.frame) return; b.frame = o.k; E.applyFx(g, o.fx); E.log(g, `Economic Survey framed: ${o.t.toLowerCase()}.`); });
    setSaid(o); R.start(rl(G, o.re).map(l => ({ ...l, re: 1 })));
  };
  const y = B.yearOf(G);
  return <div class="bs-survey">
    <div class="bs-paper">
      <div class="kicker">{`Economic Survey ${y - 1}\u2013${String(y).slice(2)} · Volume I · Tabled in Parliament`}</div>
      <h2>The State of the Economy</h2>
      <div class="bs-figs">{S.figs.map(([l, v]) => <div><span>{l}</span><b>{v}</b></div>)}</div>
      <div class="bs-warn"><div class="kicker">The Adviser's warnings</div>{S.warn.map(([t, x], i) => <p><b>{i + 1}. {t}.</b> {x}</p>)}</div>
      <p class="bs-proj">If rates and allocations are left as they are, the deficit this year will be <b>{S.proj}%</b> of GDP.</p>
    </div>
    <div class="bs-side">
      <div class="bs-who"><Portrait id="bhave" /><div><b>{CHARS.bhave.n}</b><span>{CHARS.bhave.r}</span></div></div>
      <p class="bs-q">"{S.quote}"</p>
      {!said ? <><div class="kicker">The Survey needs a theme for its cover</div>
        {B.FRAMEOPTS.map(o => <button class="bs-opt" onClick={() => pick(o)}><b>{o.t}</b><span>{o.d}</span><EHints fx={o.fx} /></button>)}</>
        : <div class="bs-re log" onClick={() => R.step()}>
          <Line G={G} x={{ you: 1, text: `"${said.t}."` }} />
          {(R.shown.length || R.typing ? R.shown : rl(G, said.re)).map((x, i) => <Line G={G} x={{ ...x, re: 1 }} key={i} />)}
          {R.typing && <Typing x={R.next} />}
          {!R.left && <button class="btn primary" onClick={() => go('consult')}>To the consultations</button>}
        </div>}
    </div>
  </div>;
}

/* ---------- 2. the consultations ---------- */
const OUT = { promise: 'Promised', hear: 'Heard out', refuse: 'Turned down' };
function Consult({ G, bs, act, go }) {
  const k = bs.cur;
  if (k) {
    const Gp = B.GROUPS[k], w = Gp.who(G), it = Gp.item;
    const cost = it.cost ? `${L(it.cost * G.econ.gdp / M.GDP0)} a year` : 'costs nothing, binds you';
    const choices = [
      { k: 'promise', t: Gp.say.promise, note: `Puts "${it.n}" in the draft (${cost}). Dropping it later will cost you.`, fx: B.MEETFX.promise.replace('{w}', w) },
      { k: 'hear', t: Gp.say.hear, note: 'No promise. You can still include it in the draft.' },
      { k: 'refuse', t: Gp.say.refuse, note: 'Rules it out, for now. They will remember the meeting.', fx: B.MEETFX.refuse.replace('{w}', w) + (k === 'party' ? ' old-2 pop-2' : '') }
    ];
    const onPick = c => {
      act(g => {
        const b = g.econ.bs; if (b.asks[k]) return;
        b.asks[k] = c.k; if (!b.met.includes(k)) b.met.push(k);
        const fx = (B.MEETFX[c.k] || '').replace('{w}', w) + (c.k === 'refuse' && k === 'party' ? ' old-2 pop-2' : '');
        if (fx.trim()) E.applyFx(g, fx);
        if (c.k === 'promise' && !b.draft.asks.includes(k)) b.draft.asks.push(k);
        if (c.k === 'refuse') b.draft.asks = b.draft.asks.filter(x => x !== k);
        E.log(g, `Pre-budget meeting with ${nm(w)}: ${OUT[c.k].toLowerCase()}.`);
      });
      return rl(G, B.groupRe(G, k, c.k));
    };
    const st = bs.asks[k];
    return <Convo key={k} G={G} bg={Gp.bg} title={Gp.n} place={Gp.place} lines={rl(G, Gp.lines(G))} choices={choices} onPick={onPick}
      decided={st ? { text: Gp.say[st], re: rl(G, B.groupRe(G, k, st)) } : null}
      end={<button class="choice cont end" onClick={() => { sfx('page'); act(g => { g.econ.bs.cur = null; }); }}>Leave the meeting</button>} />;
  }
  const full = bs.met.length >= B.MEETS;
  return <div class="bs-consult">
    <div class="bs-cbar"><span>Before the draft is locked, North Block holds its consultations. You have time for <b>{B.MEETS}</b>. Whoever you do not see will read about it in the papers.</span><span class="bs-cnt">Meetings <b>{bs.met.length}</b> of {B.MEETS}</span></div>
    <div class="bs-cards">{B.GORDER.map(k => {
      const Gp = B.GROUPS[k], w = Gp.who(G), st = bs.asks[k];
      return <button class={'bs-card' + (st ? ' met' : '')} disabled={!!st || full} onClick={() => { sfx('page'); act(g => { g.econ.bs.cur = k; }); }}>
        <Portrait id={w} /><span><b>{Gp.n}</b><i>{nm(w)} · {Gp.place}</i><em>{st ? `${OUT[st]}: ${Gp.item.n}` : Gp.tease}</em></span>
      </button>;
    })}</div>
    <div class="bs-foot"><span class="muted small">{bs.met.length ? `${bs.met.length} meeting${bs.met.length > 1 ? 's' : ''} held. Their asks are waiting in the draft, under Schemes.` : 'You can skip the consultations. Those left out will notice.'}</span>
      <button class={'btn ' + (full || bs.met.length ? 'primary' : 'ghost')} onClick={() => go('draft')}>{bs.met.length ? 'To the drafting table' : 'Skip the consultations'}</button></div>
  </div>;
}

/* ---------- 3. drafting ---------- */
function Draft({ G, bs, act, go }) {
  const [tab, setTab] = useState('spend');
  const e = G.econ, d = bs.draft, p = bs.prev;
  const o = B.draftO(G, bs);
  const Lv = M.levers(G, o), L0 = M.levers(G), f = Lv.f, f0 = L0.f;
  const fin = B.finId(G);
  const upd = fn => { sfx('click'); act(g => fn(g.econ.bs.draft)); };
  const setS = (k, v) => upd(x => { x.budget[k] = E.clamp((x.budget[k] || 0) + v, -2, 2); });
  const setT = (k, v) => upd(x => { const T = TAX[k]; x.tax[k] = E.clamp(x.tax[k] + v * T.step, T.lo, T.hi); });
  const setW = v => upd(x => { x.borrow = E.clamp(r1(x.borrow + v * BORROW.step), BORROW.lo, BORROW.hi); });
  const reset = () => { sfx('page'); act(g => { const b = g.econ.bs; b.draft.budget = { ...b.prev.budget }; b.draft.tax = { ...b.prev.tax }; b.draft.borrow = b.prev.borrow; }); };
  const cover = () => upd(x => { x.borrow = E.clamp(Math.ceil(f.defPct * 2) / 2, BORROW.lo, BORROW.hi); });
  const tog = (list, k, max) => upd(x => { const a = x[list]; if (a.includes(k)) x[list] = a.filter(y => y !== k); else if (!max || a.length < max) a.push(k); });
  // a year ahead
  const dg = Lv.g - L0.g, di = Lv.i - L0.i;
  const Y1 = e.gdp * (1 + (G.m.gdp + dg + G.m.inf + di) / 100);
  const tr1 = G.m.treas + 3 * f.treasD;
  const debt1 = e.debt + 3 * f.borrowAmt + Math.max(0, -tr1);
  const dp1 = debt1 / Y1 * 100;
  const rt1 = M.ratingFor(M.agencyScore(G, dp1, f.defPct));
  const view = rt1 > e.rating ? ['Upgrade likely', 'good'] : rt1 < e.rating ? ['Downgrade risk', 'bad'] : ['Rating holds', ''];
  const sc = e.gdp / M.GDP0;
  const anchorOn = d.asks.includes('governor'), anchorBad = anchorOn && f.defPct > B.ANCHOR + 0.05;
  const Step = ({ v, sub, onMinus, onPlus }) => <span class="step"><button class="btn small" onClick={onMinus}>−</button><b>{v}<i>{sub}</i></b><button class="btn small" onClick={onPlus}>+</button></span>;
  const Tog = ({ on, dis, onClick, n, cost, fx, tag, bad }) => <button class={'bs-item' + (on ? ' on' : '')} disabled={dis} onClick={onClick}><i class="bs-box" /><span><b>{n}</b>{tag && <em class={bad ? 'bad' : ''}>{tag}</em>}{fx && <EHints fx={fx} n={3} />}</span><span class="bs-cost">{cost ? L(cost * sc) : '\u20b90'}<i>a year</i></span></button>;
  const nSchemes = B.draftItems(G, bs).length;
  const contIds = p.items.map(x => x.id);
  return <div class="bs-draft">
    <div class="bs-dl">
      <div class="seg">{[['spend', 'Spending'], ['tax', 'Taxes and borrowing'], ['sch', `Schemes (${nSchemes})`]].map(([k, l]) => <button class={tab === k ? 'on' : ''} onClick={() => { sfx('click'); setTab(k); }}>{l}</button>)}</div>
      <div class="bs-scroll">
        {tab === 'spend' && <>{Object.entries(SPEND).map(([k, x]) => <div class="brow"><span class="bl"><b>{x.n}</b><span class="muted small">{x.eff}</span></span><Step v={L(f.spend[k] * 3)} sub={lvl(d.budget[k] || 0)} onMinus={() => setS(k, -1)} onPlus={() => setS(k, 1)} /></div>)}
          <div class="brow fixed"><span class="bl"><b>Salaries and the states</b><span class="muted small">Fixed</span></span><span class="step"><b>{L(f.spend.admin * 3)}<i>fixed</i></b></span></div>
          <div class="brow fixed"><span class="bl"><b>Laws in force</b><span class="muted small">The running cost of the laws you have passed</span></span><span class="step"><b>{L(f.spend.laws * 3)}<i>{G.laws.length + G.amends.length} laws</i></b></span></div></>}
        {tab === 'tax' && <>{Object.entries(TAX).map(([k, x]) => <div class="brow"><span class="bl"><b>{x.n}</b><span class="muted small">{x.eff}. Raises {L(f.rev[k] * 3)}</span></span><Step v={d.tax[k] + x.u} sub={d.tax[k] === p.tax[k] ? 'unchanged' : sgn(d.tax[k] - p.tax[k], 0) + ' on last year'} onMinus={() => setT(k, -1)} onPlus={() => setT(k, 1)} /></div>)}
          <div class="brow"><span class="bl"><b>Market borrowing</b><span class="muted small">Covers the deficit. Borrow less and the gap comes out of the treasury.</span></span><Step v={d.borrow.toFixed(1) + '% of GDP'} sub={L(f.borrowAmt * 3)} onMinus={() => setW(-1)} onPlus={() => setW(1)} /></div></>}
        {tab === 'sch' && <>
          <div class="kicker">From the consultations</div>
          {bs.met.length ? bs.met.map(k => { const Gp = B.GROUPS[k], w = Gp.who(G), st = bs.asks[k], on = d.asks.includes(k); return <Tog on={on} onClick={() => tog('asks', k)} n={Gp.item.n} cost={Gp.item.cost} fx={Gp.item.fx}
            tag={k === 'governor' && on ? (anchorBad ? `Broken: the deficit is ${r1(f.defPct)}%` : `Kept: the deficit is ${r1(f.defPct)}%`) : st === 'promise' ? (on ? `Promised to ${nm(w)}` : `Promised to ${nm(w)}. Dropping it breaks your word`) : st === 'refuse' ? `You turned ${nm(w).split(' ').slice(-1)[0]} down. Including it would surprise them` : `${nm(w)} asked for it`} bad={(st === 'promise' && !on) || (k === 'governor' && anchorBad)} />; })
            : <p class="muted small">You held no consultations, so nobody's asks are on the table.</p>}
          <div class="kicker">Flagship announcements · up to {B.HEADS_MAX}, they lead the speech and the papers</div>
          {B.HORDER.filter(k => !contIds.includes(k)).map(k => { const x = B.HEADS[k], on = d.heads.includes(k); return <Tog on={on} dis={!on && d.heads.length >= B.HEADS_MAX} onClick={() => tog('heads', k, B.HEADS_MAX)} n={x.n} cost={x.cost} fx={x.fx} />; })}
          {p.items.length > 0 && <><div class="kicker">Continuing from last year's budget</div>
            {p.items.map(x => { const on = d.keep.includes(x.id); return <Tog on={on} onClick={() => tog('keep', x.id)} n={x.n} cost={x.cost} tag={on ? 'Continues' : 'Wound up'} />; })}</>}
        </>}
      </div>
    </div>
    <div class="bs-dr eledger">
      <div class="bs-fm"><Portrait id={fin} /><p>"{B.FMQ(fin, f.defPct)}"<span>{nm(fin)}, Finance Minister</span></p></div>
      <div><span>Revenue</span><b>{L(f.revT * 3)}</b></div>
      <div><span>Programmes{f.spend.items > 0 ? ' and schemes' : ''}</span><b>{L(f.spendT * 3)}</b></div>
      <div><span>Interest on debt</span><b class={f.interest / f.revT > 0.45 ? 'bad' : ''}>{L(f.interest * 3)}</b></div>
      <div class="tot"><span>Deficit</span><b class={f.defPct > 5.5 ? 'bad' : f.defPct < 3.5 ? 'good' : ''}>{L(f.deficit * 3)} · {r1(f.defPct)}% of GDP</b></div>
      <div><span>Borrowing</span><b>{L(f.borrowAmt * 3)}</b></div>
      <div><span>Treasury, a year on</span><b class={tr1 < 0 ? 'bad' : ''}>{L(tr1)} <i>({sgn(3 * f.treasD)})</i></b></div>
      <div><span>Debt, a year on</span><b class={dp1 > f0.debtPct + 0.5 ? 'bad' : dp1 < f0.debtPct - 0.5 ? 'good' : ''}>{Math.round(dp1)}% of GDP <i>(now {Math.round(f0.debtPct)}%)</i></b></div>
      <div class="tot"><span>Growth, from this budget</span><b class={dg > 0.05 ? 'good' : dg < -0.05 ? 'bad' : ''}>{sgn(dg, 2)} pts</b></div>
      <div><span>Prices, from this budget</span><b class={di > 0.05 ? 'bad' : di < -0.05 ? 'good' : ''}>{sgn(di, 2)} pts</b></div>
      <div><span>{AGENCY}</span><b class={view[1]}>{RATINGS[e.rating]} · {view[0]}</b></div>
      <p class="muted small">Compared with last year's budget. Spending and interest effects take a session or two to show.</p>
    </div>
    <div class="bs-foot"><span class="bsum">Deficit <b>{r1(f.defPct)}%</b> of GDP · debt heading to <b>{Math.round(dp1)}%</b>{d.heads.length ? ` · ${d.heads.length} announcement${d.heads.length > 1 ? 's' : ''}` : ''}</span>
      <button class="btn ghost small" onClick={reset}>Reset</button><button class="btn ghost small" onClick={cover}>Borrow to cover</button>
      <button class="btn primary" onClick={() => go('cabinet', b => { b.dis = B.dissent(G, b); b.cab = null; })}>Send it to the Cabinet</button></div>
  </div>;
}

/* ---------- 4. the cabinet ---------- */
function Cabinet({ G, bs, act, go, present }) {
  const fin = B.finId(G), ds = bs.dis || B.dissent(G, bs);
  const f = M.fiscal(G, B.draftO(G, bs));
  const dn = nm(ds.who).replace(/^(Gen\. \(retd\) |Dr\. |Ch\. )/, '').split(' ').slice(-1)[0];
  const lines = [
    { sp: null, text: `The Cabinet room, South Block. The budget papers sit in red folders in front of every chair, each one numbered and signed for. The Finance Minister walks the table through it in eleven minutes.` },
    { sp: fin, text: B.FMQ(fin, f.defPct) + ` Deficit ${r1(f.defPct)}%, borrowing ${L(f.borrowAmt * 3)}.` },
    { sp: ds.who, text: B.objection(ds) },
    { sp: fin, text: ds.area === 'loose' ? `Every number in this draft has a minister behind it, ${dn}-ji. Pick one.` : ds.area === 'tight' ? 'The agency is the reason we can borrow at all. Somebody has to read their reports.' : `Every ministry says that, ${dn}-ji. Every year.` }
  ];
  const fac = B.dissentFac(ds);
  const choices = [
    { k: 'overrule', t: `"The budget stands as drafted. ${dn}-ji, your objection is noted."`, note: `${nm(ds.who)} will not forget being overruled in front of the Cabinet.`, fx: `@${ds.who}-8${fac && fac in G.fac ? ` ${fac}-2` : ''}` },
    { k: 'half', t: `"Meet ${dn}-ji halfway: ${ds.adjN}."`, note: 'Changes the draft. The Finance Minister will not love it.', fx: `@${ds.who}+3 @${fin}-2` },
    { k: 'back', t: '"Take it back to the drafting table."', note: 'Nothing is lost but an evening.' }
  ];
  const RE = {
    overrule: [[fin, 'Thank you, Prime Minister. I will remember that you stood behind the numbers.'], [ds.who, 'Noted, Prime Minister. So will my objection be. In the minutes.']],
    half: [[ds.who, 'Half a loaf. I have eaten worse.'], [fin, 'It moves the deficit, Prime Minister. Not much. Enough for the agencies to notice.']],
    back: [[fin, 'Back to the spreadsheets, then. I will tell my staff to cancel dinner.']]
  };
  const onPick = c => {
    act(g => {
      const b = g.econ.bs; if (b.cab) return;
      b.cab = c.k; b.dis = ds;
      if (c.fx) E.applyFx(g, c.fx);
      if (c.k === 'half') B.applyAdj(g, b, ds);
      E.log(g, c.k === 'overrule' ? `Overruled ${nm(ds.who)} on the budget.` : c.k === 'half' ? `Met ${nm(ds.who)} halfway on the budget.` : 'Sent the budget back to the drafting table.');
    });
    return RE[c.k].map(([sp, text]) => ({ sp, text }));
  };
  const decided = bs.cab && bs.cab !== 'back' ? { text: choices.find(c => c.k === bs.cab).t, re: RE[bs.cab].map(([sp, text]) => ({ sp, text })) } : null;
  const end = bs.cab === 'back' || (!bs.cab)
    ? <button class="choice cont end" onClick={() => go('draft', b => { b.cab = null; })}>Back to the drafting table</button>
    : <button class="choice cont end" onClick={present}>Present the budget</button>;
  const roles = { [fin]: 'Finance Minister', [ds.who]: ds.min === 'party' ? 'Party President' : `Minister of ${MINISTRIES[ds.min]?.name || 'State'}` };
  return <Convo G={G} bg="office" title="Cabinet sign-off" place="Cabinet room, South Block" lines={lines} choices={choices} onPick={onPick} decided={decided} end={end} roles={roles} />;
}

/* ---------- 5. the speech ---------- */
function Speech({ G, bs, act, go }) {
  const [S] = useState(() => B.speech(G, bs));
  const bi = S.findIndex(l => l.beat);
  const [i, setI] = useState(1);
  const [auto, setAuto] = useState(false);
  const R = useReveal();
  const ref = useRef();
  const fin = B.finId(G);
  const ch = bs.heckle && bs.heckle !== 'skip' ? B.BEAT.ch.find(c => c.k === bs.heckle) : null;
  const atBeat = i > bi && !bs.heckle;
  const shown = [];
  S.slice(0, i).forEach((l, k) => {
    if (!l.beat) { shown.push(l); return; }
    shown.push({ sp: null, text: B.BEAT.q });
    if (ch) { shown.push({ you: 1, text: ch.t }); if (R.shown.length || R.typing) shown.push(...R.shown); else shown.push(...rl(G, ch.re).map(x => ({ ...x, re: 1 }))); }
  });
  const ended = i >= S.length && !R.left;
  const speaking = R.next?.sp || [...shown].reverse().find(x => x.sp && !x.you)?.sp || fin;
  const next = () => { if (R.step()) return; if (atBeat) return; if (i < S.length) { sfx(S[i].fx || 'click'); setI(i + 1); } };
  useEffect(() => { sfx(S[0].fx || 'shutter'); }, []);
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [i, R.shown.length, R.typing, bs.heckle]);
  useEffect(() => { if (auto && !atBeat && !ended) { const t = setTimeout(next, R.left ? 900 : 1700); return () => clearTimeout(t); } }, [auto, i, atBeat, ended, R.shown.length, R.typing]);
  const pick = c => {
    sfx('choice');
    act(g => { const b = g.econ.bs; if (b.heckle) return; b.heckle = c.k; E.applyFx(g, c.fx); if (c.k === 'rise') E.addNews(g, 'Kashyap and Shekhawat trade blows over the budget', 'The Prime Minister rose during the Finance Minister\u2019s speech to answer the Leader of the Opposition, to the delight of the treasury benches and the despair of the Speaker.', 2.2); });
    R.start(rl(G, c.re).map(x => ({ ...x, re: 1 })));
  };
  const skip = () => { sfx('page'); if (!bs.heckle) act(g => { g.econ.bs.heckle = 'skip'; }); R.reset(); setI(S.length); };
  return <div class="bs-talk bs-speech" onClick={next}>
    <SceneBg bg="parl" />
    <div class="stage">{i <= 2 && !R.left ? <div class="bs-photo"><div class="bs-book"><span>Republic of Avanti</span><b>Union Budget</b><i>{B.fy(G)}</i><em>Ministry of Finance<br />North Block</em></div><div class="nameplate"><b>The steps of North Block</b><span>{nm(fin)} holds up the red ledger</span></div></div> : CHARS[speaking] && <><Portrait id={speaking} /><div class="nameplate"><b>{CHARS[speaking].n}</b><span>{speaking === fin ? 'Finance Minister, presenting the budget' : CHARS[speaking].r}</span></div></>}</div>
    <aside class="panel" onClick={e => e.stopPropagation()}>
      <div class="phead"><b>The Budget Speech</b><span>Lok Sabha, Indrapur · 1 February {B.yearOf(G)}</span></div>
      <div class="log" ref={ref} onClick={next}>{shown.map((x, k) => <Line G={G} x={x} key={k} />)}{R.typing && <Typing x={R.next} />}</div>
      <div class="choices">
        {atBeat ? B.BEAT.ch.map((c, k) => <button class="choice" disabled={c.fx.includes('pc-1') && G.m.pc < 1} onClick={() => pick(c)}><span class="num">{k + 1}.</span><span><Rich G={G} text={c.t} /><EHints fx={c.fx} /></span></button>)
          : ended ? <button class="choice cont end" onClick={() => go('market')}>The markets open</button>
            : <div class="bs-sctl"><button class="btn ghost small" onClick={skip}>Skip the speech</button><button class={'btn small' + (auto ? ' on' : '')} onClick={() => setAuto(!auto)}>{auto ? 'Pause' : 'Auto'}</button><button class="choice cont" onClick={next}>Continue</button></div>}
      </div>
    </aside>
  </div>;
}

/* ---------- 6. markets and the country ---------- */
const MOOD = v => v > 1.5 ? ['Pleased', 'good', 0] : v < -1.5 ? ['Angry', 'bad', 2] : ['Unmoved', '', 1];
function Market({ G, bs, go }) {
  const m = bs.mkt;
  const [k, setK] = useState(0);
  useEffect(() => { if (k < m.path.length - 1) { const t = setTimeout(() => { setK(k + 1); if (k % 6 === 0) sfx('click'); }, 65); return () => clearTimeout(t); } else sfx(m.idx >= 0 ? 'pass' : 'fail'); }, [k]);
  const lo = Math.min(-1, ...m.path), hi = Math.max(1, ...m.path);
  const y = v => 54 - (v - lo) / (hi - lo) * 50;
  const pts = m.path.slice(0, k + 1).map((v, i) => `${(i / (m.path.length - 1) * 200).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const cur = m.path[k], lvl0 = m.sx0 * (1 + cur / 100);
  const done = k >= m.path.length - 1;
  const mood = B.blocMood(G, bs);
  const f = M.fiscal(G), d = bs.draft, fin = B.finId(G);
  const head = d.heads.length ? `${B.lastName(fin)}\u2019s budget: ${B.HEADS[d.heads[0]].press}` : f.defPct > 5.5 ? `${B.lastName(fin)} borrows big` : f.defPct < 3.5 ? `${B.lastName(fin)} tightens the belt` : `${B.lastName(fin)} plays it safe`;
  const opp = f.defPct > 5.2 ? '"A budget written in red ink, by a government that will not be here to pay for it."' : d.heads.length ? '"Announcements are cheap. We will judge this budget by what reaches a village, not a headline."' : '"A budget with no ideas, from a government with no majority worth the name."';
  const win = m.sec.filter(x => x[1] > 0).slice(0, 3), lose = m.sec.filter(x => x[1] < 0).slice(-3).reverse();
  return <div class="bs-market">
    <div class="bs-mk1">
      <div class="bs-tick">
        <div class="bs-th"><span>Saagar 50 · Saagarpur Exchange</span><b class={cur >= 0 ? 'good' : 'bad'}>{Math.round(lvl0).toLocaleString('en-IN')} <i>{sgn(cur, 1)}%</i></b></div>
        <svg viewBox="0 0 200 58" preserveAspectRatio="none"><line x1="0" x2="200" y1={y(0)} y2={y(0)} stroke="#3a3832" stroke-dasharray="2 3" vector-effect="non-scaling-stroke" /><polyline points={pts} fill="none" stroke={cur >= 0 ? '#93b27c' : '#d17a6c'} stroke-width="2" vector-effect="non-scaling-stroke" /></svg>
        <div class="bs-tx"><span>Bell 11:00</span><span>{done ? 'Close 15:30' : 'Trading'}</span></div>
        <div class="bs-rup"><span>Rupee</span><b class={m.rp >= 0 ? 'good' : 'bad'}>{'\u20b9'}{(done ? m.r1 : m.r0).toFixed(2)} / $ {done && <i>{m.rp >= 0 ? 'firmer' : 'weaker'} by {Math.abs(m.rp).toFixed(2)}%</i>}</b></div>
      </div>
      <div class="bs-secs">
        <div class="kicker">Winners on the day</div>{!win.length && <p class="muted small">Nothing rose.</p>}{win.map(([n, v]) => <div class="bs-sec"><span>{n}</span><b class={v >= 0 ? 'good' : 'bad'}>{sgn(v)}%</b></div>)}
        <div class="kicker">Losers</div>{!lose.length && <p class="muted small">Nothing fell.</p>}{lose.map(([n, v]) => <div class="bs-sec"><span>{n}</span><b class={v >= 0 ? 'good' : 'bad'}>{sgn(v)}%</b></div>)}
      </div>
    </div>
    <div class="bs-mk2"><div class="kicker">The country reacts</div>
      {Object.entries(BLOCS).map(([b, [n]]) => { const [w, cls, ix] = MOOD(mood[b]); return <div class="bs-bloc"><span class="bs-bn"><b>{n}</b><em class={cls}>{w}</em></span><q>{B.VOX[b][ix]}</q></div>; })}
    </div>
    <div class="bs-herald">
      <div class="bs-mast"><span>1 February {B.yearOf(G)}</span><b>The Avanti Herald</b><span>Budget Special</span></div>
      <h3>{head}</h3>
      <p class="bs-dek">Deficit {r1(f.defPct)}% · Saagar 50 {sgn(m.idx)}% · rupee {m.rp >= 0 ? 'firmer' : 'weaker'}</p>
      <div class="bs-hcols">
        <div><b>What changes for you</b><p>{B.taxLine(G, bs)} {d.heads.length ? `New: ${d.heads.map(x => B.lc1(B.HEADS[x].n)).join('; ')}.` : 'No new flagship schemes.'}</p></div>
        <div><b>Shekhawat: "Red ink"</b><p>The Leader of the Opposition: {opp}</p></div>
        <div><b>Saagarpur {m.idx >= 0 ? 'cheers' : 'sulks'}</b><p>{m.sec[0][0]} led the board; {m.sec[m.sec.length - 1][0].toLowerCase()} {m.sec[m.sec.length - 1][1] < 0 ? `fell ${Math.abs(m.sec[m.sec.length - 1][1])}%` : 'lagged'}. The government will borrow {L(f.borrowAmt * 3)}.</p></div>
      </div>
    </div>
    <div class="bs-foot"><span class="muted small">{done ? `The Saagar 50 closed ${sgn(m.idx)}% at ${m.sx1.toLocaleString('en-IN')}.` : 'Trading...'}</span>{!done && <button class="btn ghost small" onClick={() => setK(m.path.length - 1)}>Skip to the close</button>}<button class="btn primary" disabled={!done} onClick={() => go('vote')}>To the Finance Bill</button></div>
  </div>;
}

/* ---------- 7. the Finance Bill ---------- */
function Vote({ G, bs, act, close }) {
  const [bill, setBill] = useState(null);
  if (bs.vote && !bill) return <Done G={G} bs={bs} close={() => { act(g => { g.econ.bs.step = 'done'; }); close(); }} />;
  const b0 = B.financeBill(G, bs);
  const t = E.tally(G, b0, 'ls');
  const pcols = Object.fromEntries(Object.entries(PARTIES).map(([k, v]) => [k, v.col]));
  const ord = [...G.coalition, ...PORDER.filter(p => !G.coalition.includes(p) && p !== 'rdp' && p !== 'nom'), 'rdp'];
  const rows = t.rows.filter(r => r.n).sort((a, b) => ord.indexOf(a.p) - ord.indexOf(b.p));
  return <div class="bs-vote">
    <div class="bs-vl">
      <div class="kicker">Money bill · Lok Sabha only</div>
      <h2>{b0.t}</h2>
      <p>{b0.d}</p>
      <p class="bs-warnline">If the Finance Bill falls, the budget falls with it. Last year's rates carry on, and the opposition will move a motion of no confidence.</p>
      <div class="bs-fc"><span>Lok Sabha forecast</span><b class={t.pass ? 'good' : 'bad'}>Ayes {t.ay} · Noes {t.no}{t.ab ? ` · abstain ${t.ab}` : ''} · {t.pass ? 'would pass' : 'would fail'}</b></div>
      <div class="bs-prow">{rows.map(r => <span><i style={{ background: PARTIES[r.p].col }} />{PARTIES[r.p].short} {r.n} <em class={r.pos === 'for' ? 'good' : r.pos === 'against' ? 'bad' : ''}>{r.pos === 'for' ? 'aye' : r.pos === 'against' ? 'no' : r.pos === 'rebels' ? `${r.c} abstain` : r.pos === 'split' ? 'split' : 'undecided'}</em></span>)}</div>
      <p class="muted small">Rajya Sabha: may debate the bill for fourteen days and recommend changes. It cannot stop it. You can still lobby before the division.</p>
      <div class="bs-btns"><button class="btn primary" onClick={() => { sfx('page'); setBill(b0); }}>Move the Finance Bill</button></div>
    </div>
    <div class="bs-vr"><Hemicycle seats={G.ls} order={ord} total={Object.values(G.ls).reduce((a, b) => a + b, 0)} colors={pcols} majority={`${E.govSeats(G)} / ${E.MAJ}`} /></div>
    {bill && <BillSheet G={G} bill={bill} act={act} close={() => { if (bs.vote) act(g => { g.econ.bs.step = 'done'; }); setBill(null); }} opts={{ finish: (g, ok, note, r, deals) => B.voteResult(g, g.econ.bs, ok, note, r, deals), free: 1, noWithdraw: 1, doneLabel: 'Back to the budget' }} />}
  </div>;
}
function Done({ G, bs, close }) {
  const f = M.fiscal(G), v = bs.vote || {};
  const items = G.econ.items || [];
  return <div class="bs-done">
    <div class={'bs-stamp ' + (v.ok ? 'good' : 'bad')}>{v.ok ? 'Passed' : 'Defeated'}</div>
    <div class="bs-dsum">
      <h2>The Union Budget {B.fy(G)}</h2>
      <p>{v.ok ? `The Lok Sabha passed the Finance Bill, ${v.ay} to ${v.no}. The budget is law.` : `The Lok Sabha threw out the Finance Bill, ${v.ay} to ${v.no}. Last year's rates carry on, and the opposition has moved a motion of no confidence. It is on your desk.`}</p>
      <div class="eledger">
        <div><span>Deficit</span><b>{r1(f.defPct)}% of GDP</b></div>
        <div><span>Borrowing</span><b>{L(f.borrowAmt * 3)}</b></div>
        <div><span>Revenue</span><b>{L(f.revT * 3)}</b></div>
        {bs.mkt && <div><span>Saagar 50 on the day</span><b class={bs.mkt.idx >= 0 ? 'good' : 'bad'}>{sgn(bs.mkt.idx)}%</b></div>}
        <div class="tot"><span>Schemes this year</span><b>{items.length ? items.map(x => x.n).join('; ') : 'None'}</b></div>
      </div>
    </div>
    <div class="bs-foot"><button class="btn primary" onClick={() => { sfx('page'); close(); }}>Back to the desk</button></div>
  </div>;
}

/* ---------- the session ---------- */
const STEPMOOD = { open: 'paper', survey: 'desk', consult: 'desk', draft: 'desk', cabinet: 'tense', speech: 'parliament', market: 'paper', vote: 'parliament', done: 'desk' };
function BudgetSession({ G, sc, act, close }) {
  const bs = B.bsOf(G, sc);
  const go = (step, fn) => { sfx('page'); act(g => { const b = B.bsOf(g, sc); fn?.(b, g); b.step = step; if (step === 'market') B.applyMarket(g, b); }); };
  const present = () => { sfx('stamp'); sfx('cash'); act(g => { const b = B.bsOf(g, sc); B.present(g, b); b.step = 'speech'; }); };
  const fast = () => { sfx('stamp'); sfx('cash'); act(g => { const b = B.bsOf(g, sc); b.fast = 1; b.cab = 'fast'; b.heckle = 'skip'; B.present(g, b); B.applyMarket(g, b); b.step = 'market'; E.log(g, 'Accepted the Finance Ministry\u2019s draft budget without changes.'); }); };
  const ix = bs.vote ? B.STEPS.length : B.stepIx(bs.step);
  useMood(STEPMOOD[bs.step] || 'desk');
  let body;
  if (bs.step === 'open') body = <Open G={G} sc={sc} bs={bs} go={go} fast={fast} />;
  else if (bs.step === 'survey') body = <Survey G={G} bs={bs} act={act} go={go} />;
  else if (bs.step === 'consult') body = <Consult G={G} bs={bs} act={act} go={go} />;
  else if (bs.step === 'draft') body = <Draft G={G} bs={bs} act={act} go={go} />;
  else if (bs.step === 'cabinet') body = <Cabinet G={G} bs={bs} act={act} go={go} present={present} />;
  else if (bs.step === 'speech') body = <Speech G={G} bs={bs} act={act} go={go} />;
  else if (bs.step === 'market') body = bs.mkt ? <Market G={G} bs={bs} go={go} /> : <div class="bs-done"><button class="btn primary" onClick={() => go('market')}>The markets open</button></div>;
  else if (bs.step === 'vote') body = <Vote G={G} bs={bs} act={act} close={close} />;
  else body = <Done G={G} bs={bs} close={close} />;
  return <div class={'bsx st-' + bs.step}>
    <header class="bs-head">
      <div class="bs-title"><span>{turnInfo(G.turn).label}</span><b>Union Budget {B.fy(G)}</b></div>
      <ol class="bs-steps">{B.STEPS.map(([k, l], i) => <li class={i < ix ? 'done' : i === ix ? 'on' : ''}><b>{i + 1}</b><span>{l}</span></li>)}</ol>
      <button class="btn ghost small" onClick={() => { sfx('page'); close(); }}>{bs.step === 'done' ? 'Close' : 'Set aside'}</button>
    </header>
    <div class="bs-body">{body}</div>
  </div>;
}

/* ---------- the desk banner and the top bar ---------- */
function DeskBanner({ G, open }) {
  if (!turnInfo(G.turn).budget) return null;
  const sc = E.agenda(G).find(s => s.kind === 'budget');
  if (!sc) return null;
  const done = G.done.includes(sc.id), bs = B.bsPeek(G, sc);
  return <div class={'bs-banner' + (done ? ' done' : '')}>
    <div class="bs-mini"><b>Union Budget</b><i>{B.fy(G)}</i></div>
    <div class="bs-btxt"><div class="kicker">Budget Session · {turnInfo(G.turn).start.split(' ')[1]}</div><b>The Union Budget {B.fy(G)}</b><span>{B.status(G, sc)}</span></div>
    {!done && <button class="btn primary" onClick={() => { sfx('page'); open(sc); }}>{!bs || bs.step === 'open' ? 'Open the budget papers' : 'Return to the budget'}</button>}
  </div>;
}

register({
  id: 'budget',
  kinds: { budget: BudgetSession },
  kindLabels: { budget: 'Budget' },
  startSession: B.later,
  deskTop: DeskBanner,
  topTag: G => turnInfo(Math.min(G.turn, 75)).budget && G.phase !== 'campaign' ? { t: 'Budget Session', cls: 'budget' } : null
});
