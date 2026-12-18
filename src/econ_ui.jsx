import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { register } from './registry.js';
import { CHARS, BLOCS, turnInfo } from './world.js';
import { Rich, Bar, pct, Portrait, SceneBg, E, sfx, reLines, useReveal, Line, Typing, ReplyNote } from './ui.jsx';
import * as M from './econ.js';
import { TOPICS, EVENTS, relWord } from './econ_desk.js';
import css from './econ.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const { SPEND, TAX, BORROW, RATINGS, AGENCY, fiscal, levers, fmtL } = M;
const r1 = v => Math.round(v * 10) / 10;
const clamp = E.clamp;
const L = v => '\u20b9' + (Math.round(v * 10) / 10).toFixed(1) + ' L Cr';
const sgn = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(d);
const strip = s => s.replace(/"/g, '');

/* ---------- effect chips ---------- */
function EHints({ fx, n = 4 }) {
  const ops = E.parseFx(fx).filter(o => o.k && o.k[0] !== '@' && !M.HIDEKEYS(o.k));
  const w = k => ['gdp', 'inf', 'unemp', 'eco.inf', 'eco.mfg', 'eco.agri', 'eco.svc', 'eco.repo'].includes(k) ? 10 : k === 'treas' || k === 'eco.debt' ? 8 : k === 'eco.res' ? 0.15 : 1;
  ops.sort((a, b) => Math.abs(b.v * w(b.k)) - Math.abs(a.v * w(a.k)));
  const hs = ops.slice(0, n).map(o => ({ t: `${E.fxLabel(o.k)} ${o.v > 0 ? '+' : '\u2212'}`, good: (o.v > 0) !== !!M.BADKEYS[o.k] }));
  return hs.length ? <span class="hints">{hs.map(x => <span class={'hint ' + (x.good ? 'up' : 'down')}>{x.t}</span>)}</span> : null;
}

/* ---------- the policy meeting (a Suzerain-style conversation) ---------- */
function EconPol({ G, sc, act, close }) {
  const [S] = useState(() => TOPICS[sc.topic](G));
  const [shown, setShown] = useState(1);
  const [picked, setPicked] = useState(null);
  const R = useReveal();
  const ref = useRef();
  const lines = S.lines.map(([sp, text]) => ({ sp, text }));
  const atChoices = shown >= lines.length;
  const all = [...lines.slice(0, shown), ...(picked ? [{ you: 1, text: picked.text }, ...R.shown] : [])];
  const speaking = R.next?.sp || [...all].reverse().find(x => x.sp && !x.you)?.sp || lines.find(x => x.sp)?.sp;
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [shown, picked, R.shown.length, R.typing]);
  const next = () => { if (picked) { R.step(); return; } if (!atChoices) { sfx('keys'); setShown(shown + 1); } };
  const choose = c => {
    sfx('choice');
    // c.res(G): legacy reaction tuples; c.re: reaction lines in the shared shape (see reLines in ui.jsx)
    const rs = [...(c.res ? c.res(G) : []).map(([sp, text]) => ({ sp, text })), ...reLines(G, c.re)].map(l => ({ ...l, re: 1 }));
    act(g => {
      E.applyFx(g, c.fx); if (c.resFx) E.applyFx(g, c.resFx);
      if (c.ask) g.econ.ask = c.ask;
      c.after?.(g); S.after?.(g);
      if (c.news) E.addNews(g, c.news.h, c.news.l, 3);
      E.log(g, `${S.title}: ${strip(c.text)}`);
      if (!g.done.includes(sc.id)) g.done.push(sc.id);
    });
    setPicked(c); R.start(rs);
  };
  return <div class="dialogue econpol" onClick={next}>
    <SceneBg bg={S.bg} />
    <div class="stage">{speaking && CHARS[speaking] && <><Portrait id={speaking} /><div class="nameplate"><b>{CHARS[speaking].n}</b><span>{CHARS[speaking].r}</span></div></>}</div>
    <aside class="panel" onClick={e => e.stopPropagation()}>
      <div class="phead"><b>{S.title}</b><span>{S.place}</span></div>
      {S.figs && <div class="efigs">{S.figs.map(([l, v]) => <span><i>{l}</i>{v}</span>)}</div>}
      <div class="log" ref={ref} onClick={next}>{all.map((x, i) => <Line G={G} x={x} key={i} />)}{R.typing && <Typing x={R.next} />}</div>
      <div class="choices">
        {picked ? (R.left ? <button class="choice cont" onClick={next}>Continue</button> : <button class="choice cont" onClick={() => { sfx('page'); close(); }}>End conversation</button>)
          : !atChoices ? <button class="choice cont" onClick={next}>Continue</button>
            : S.choices.map((c, i) => { const cost = E.pcCost(c.fx); const dis = cost > G.m.pc; return <button class="choice" disabled={dis} onClick={() => choose(c)}><span class="num">{i + 1}.</span><span><Rich G={G} text={c.text} />{cost ? <span class="cost"> [{cost} political capital]</span> : null}{c.note && <span class="cnote">{c.note}</span>}<EHints fx={c.fx} /></span></button>; })}
      </div>
    </aside>
  </div>;
}

/* ---------- economic events (memos) ---------- */
function EcoEvent({ G, sc, act, close }) {
  const [S] = useState(() => EVENTS[sc.ev](G));
  const [reply, setReply] = useState(null);
  const choose = c => {
    sfx('stamp');
    const re = reLines(G, c.re);
    act(g => { E.applyFx(g, c.fx); c.after?.(g); E.addNews(g, S.title, `The Prime Minister\u2019s decision: ${c.text}`, 2.2); E.log(g, `${S.title}: ${c.text}`); if (!g.done.includes(sc.id)) g.done.push(sc.id); });
    if (re.length) setReply({ c, lines: re }); else close();
  };
  return <div class="overlay"><div class="memo paperbox ememo">
    <div class="ememoh"><div><div class="kicker">Memorandum · From: {S.from}</div><h2>{S.title}</h2></div>{CHARS[S.sp] && <Portrait id={S.sp} />}</div>
    {S.paras.map(p => <p><Rich G={G} text={p} /></p>)}
    <div class="efigp">{S.figs.map(([l, v]) => <div><span>{l}</span><b>{v}</b></div>)}</div>
    {S.aside && <p class="aside">{S.aside}</p>}
    {reply ? <ReplyNote G={G} c={reply.c} lines={reply.lines} close={close} />
      : <div class="mchoices">{S.choices.map(c => <button class="mchoice" onClick={() => choose(c)}><b>{c.text}</b>{c.note && <span class="enote">{c.note}</span>}<EHints fx={c.fx} /></button>)}</div>}
  </div></div>;
}

/* ---------- the Union Budget ---------- */
const FMQ = (fin, d) => {
  if (fin === 'leela') return d > 5.5 ? 'Above five and a half percent the agencies stop reading and start downgrading.' : d < 3.5 ? 'Prudent. The bond market will notice. So will the Populists.' : 'Defensible. Barely. Which is what a budget is.';
  if (fin === 'goenka') return d > 5.5 ? 'Our friends in business will want to see a smaller number than that, Prime Minister.' : d < 3.5 ? 'Tight. Do remember there is an election at the end of all this.' : 'Something for everyone, and the bill for later. A good budget.';
  if (fin === 'pal') return d > 5.5 ? 'Let them downgrade us. Hungry people do not read ratings.' : d < 3.5 ? 'You are balancing the books on the backs of the poor, Prime Minister.' : 'It will do. The poor will notice what is in it, and what is not.';
  return d > 5.5 ? 'This deficit will be expensive. Not this year. Soon.' : d < 3.5 ? 'A careful budget. Nobody will thank you for it.' : 'Every rupee you give one ministry is a rupee another will not forgive.';
};
const lvl = v => v === 0 ? 'baseline' : (v > 0 ? '+' : '\u2212') + Math.abs(v) + ' step' + (Math.abs(v) > 1 ? 's' : '');
function Budget({ G, sc, act, close }) {
  const e = G.econ;
  const [b, setB] = useState(() => ({ ...G.budget }));
  const [tx, setTx] = useState(() => ({ ...e.tax }));
  const [bw, setBw] = useState(e.borrow);
  const o = { budget: b, tax: tx, borrow: bw };
  const Lv = levers(G, o), L0 = levers(G), f = Lv.f, f0 = L0.f;
  const fin = E.speakerId(G, 'fin');
  const setS = (k, d) => { sfx('click'); setB({ ...b, [k]: clamp((b[k] || 0) + d, -2, 2) }); };
  const setT = (k, d) => { const T = TAX[k]; sfx('click'); setTx({ ...tx, [k]: clamp(tx[k] + d * T.step, T.lo, T.hi) }); };
  const setW = d => { sfx('click'); setBw(clamp(r1(bw + d * BORROW.step), BORROW.lo, BORROW.hi)); };
  const reset = () => { sfx('page'); setB({ ...G.budget }); setTx({ ...e.tax }); setBw(e.borrow); };
  // a year ahead
  const dg = Lv.g - L0.g, di = Lv.i - L0.i;
  const Y1 = e.gdp * (1 + (G.m.gdp + dg + G.m.inf + di) / 100);
  const tr1 = G.m.treas + 3 * f.treasD;
  const debt1 = e.debt + 3 * f.borrowAmt + Math.max(0, -tr1);
  const dp1 = debt1 / Y1 * 100;
  const s1 = M.agencyScore(G, dp1, f.defPct), rt1 = M.ratingFor(s1);
  const view = rt1 > e.rating ? ['Upgrade likely', 'good'] : rt1 < e.rating ? ['Downgrade risk', 'bad'] : ['Rating holds', ''];
  const progT = Object.keys(SPEND).reduce((a, k) => a + f.spend[k], 0) * 3;
  const Step = ({ v, sub, onMinus, onPlus }) => <span class="step"><button class="btn small" onClick={onMinus}>−</button><b>{v}<i>{sub}</i></b><button class="btn small" onClick={onPlus}>+</button></span>;
  const ok = () => {
    sfx('stamp'); sfx('cash');
    const ch = [];
    for (const k of Object.keys(TAX)) if (tx[k] !== e.tax[k]) ch.push(`${TAX[k].n.split(',')[0].replace(/^(?!GST)\w/, c => c.toLowerCase())} ${tx[k] > e.tax[k] ? 'raised' : 'cut'} to ${tx[k]}${TAX[k].u}`);
    for (const k of Object.keys(SPEND)) if ((b[k] || 0) !== (G.budget[k] || 0)) ch.push(`${SPEND[k].n.toLowerCase()} ${(b[k] || 0) > (G.budget[k] || 0) ? 'up' : 'down'}`);
    const yr = turnInfo(G.turn).start.split(' ')[1];
    act(g => {
      g.budget = { ...g.budget, ...b }; g.econ.tax = { ...tx }; g.econ.borrow = bw; M.syncBudget(g);
      E.addNews(g, f.defPct > 5.5 ? `Budget ${yr}: a ${r1(f.defPct)}% deficit` : f.defPct < 3.5 ? `Budget ${yr}: belt-tightening, deficit ${r1(f.defPct)}%` : `Budget ${yr}: deficit held at ${r1(f.defPct)}%`, (ch.length ? ch.slice(0, 3).join(', ').replace(/^./, c => c.toUpperCase()) + '. ' : 'No change in rates or allocations. ') + `The government will borrow ${L(f.borrowAmt * 3)} this year.`, 2.5);
      E.log(g, `Budget presented: deficit ${r1(f.defPct)}% of GDP${ch.length ? '; ' + ch.slice(0, 3).join(', ') : ''}.`);
      g.done.push(sc.id);
    });
    close();
  };
  return <div class="overlay"><div class="sheet wide budget ebudget">
    <div class="shead"><Portrait id={fin} /><div><div class="kicker">{sc.title} · {turnInfo(G.turn).start}</div><h2>Finance Minister {CHARS[fin].n}</h2><p class="fmq">"{FMQ(fin, f.defPct)}"</p></div></div>
    <div class="ebcols">
      <div><div class="kicker">Spending, a year</div>
        {Object.entries(SPEND).map(([k, d]) => <div class="brow"><span class="bl"><b>{d.n}</b><span class="muted small">{d.eff}</span></span><Step v={L(f.spend[k] * 3)} sub={lvl(b[k] || 0)} onMinus={() => setS(k, -1)} onPlus={() => setS(k, 1)} /></div>)}
        <div class="brow fixed"><span class="bl"><b>Salaries and the states</b><span class="muted small">Fixed</span></span><span class="step"><b>{L(f.spend.admin * 3)}<i>fixed</i></b></span></div>
        <div class="brow fixed"><span class="bl"><b>Laws in force</b><span class="muted small">The running cost of the laws you have passed</span></span><span class="step"><b>{L(f.spend.laws * 3)}<i>{G.laws.length + G.amends.length} laws</i></b></span></div>
      </div>
      <div><div class="kicker">Taxes and borrowing</div>
        {Object.entries(TAX).map(([k, d]) => <div class="brow"><span class="bl"><b>{d.n}</b><span class="muted small">{d.eff}. Raises {L(f.rev[k] * 3)}</span></span><Step v={tx[k] + d.u} sub={tx[k] === d.def ? 'standard' : sgn(tx[k] - d.def, 0) + ' from standard'} onMinus={() => setT(k, -1)} onPlus={() => setT(k, 1)} /></div>)}
        <div class="brow"><span class="bl"><b>Market borrowing</b><span class="muted small">Covers the deficit. Borrow less and the gap comes out of the treasury.</span></span><Step v={bw.toFixed(1) + '% of GDP'} sub={L(f.borrowAmt * 3)} onMinus={() => setW(-1)} onPlus={() => setW(1)} /></div>
      </div>
      <div class="eledger"><div class="kicker">The numbers, a year</div>
        <div><span>Revenue</span><b>{L(f.revT * 3)}</b></div>
        <div><span>Programmes</span><b>{L(f.spendT * 3)}</b></div>
        <div><span>Interest on debt</span><b class={f.interest / f.revT > 0.45 ? 'bad' : ''}>{L(f.interest * 3)}</b></div>
        <div class="tot"><span>Deficit</span><b class={f.defPct > 5.5 ? 'bad' : f.defPct < 3.5 ? 'good' : ''}>{L(f.deficit * 3)} · {r1(f.defPct)}% of GDP</b></div>
        <div><span>Borrowing</span><b>{L(f.borrowAmt * 3)}</b></div>
        <div><span>Treasury, a year on</span><b class={tr1 < 0 ? 'bad' : ''}>{L(tr1)} <i>({sgn(3 * f.treasD)})</i></b></div>
        <div><span>Debt, a year on</span><b class={dp1 > f0.debtPct + 0.5 ? 'bad' : dp1 < f0.debtPct - 0.5 ? 'good' : ''}>{Math.round(dp1)}% of GDP <i>(now {Math.round(f0.debtPct)}%)</i></b></div>
        <div class="tot"><span>Growth, from this budget</span><b class={dg > 0.05 ? 'good' : dg < -0.05 ? 'bad' : ''}>{sgn(dg, 2)} pts</b></div>
        <div><span>Prices, from this budget</span><b class={di > 0.05 ? 'bad' : di < -0.05 ? 'good' : ''}>{sgn(di, 2)} pts</b></div>
        <div><span>{AGENCY}</span><b class={view[1]}>{RATINGS[e.rating]} · {view[0]}</b></div>
        <p class="muted small">Growth and prices are compared with last year's budget. Spending and interest effects take a session or two to show.</p>
      </div>
    </div>
    <div class="sfoot"><span class="bsum">Deficit <b>{r1(f.defPct)}%</b> of GDP · debt heading to <b>{Math.round(dp1)}%</b></span><button class="btn ghost" onClick={reset}>Reset</button><button class="btn ghost" onClick={() => { sfx('click'); setBw(clamp(Math.ceil(f.defPct * 2) / 2, BORROW.lo, BORROW.hi)); }}>Borrow to cover</button><button class="btn primary" onClick={ok}>Present the budget</button></div>
  </div></div>;
}

/* ---------- the Economy tab ---------- */
function Chart({ data, k, label, unit = '', dec = 1, band, fmt }) {
  let v = data.map(d => d[k]).filter(x => x !== undefined);
  if (v.length < 2) v = [v[0], v[0]];
  let lo = Math.min(...v), hi = Math.max(...v);
  if (band) { lo = Math.min(lo, band[0]); hi = Math.max(hi, band[1]); }
  const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
  const y = x => 58 - (x - lo) / (hi - lo) * 56;
  const pts = v.map((x, i) => `${(i / (v.length - 1) * 200).toFixed(1)},${y(x).toFixed(1)}`).join(' ');
  const cur = v[v.length - 1], f = fmt || (x => x.toFixed(dec) + unit);
  const t0 = turnInfo(Math.max(1, data[0].t || 1)).start, t1 = turnInfo(Math.max(1, data[data.length - 1].t || 1)).start;
  return <div class="echart">
    <div class="ect"><span>{label}</span><b>{f(cur)}</b></div>
    <div class="ecw"><svg viewBox="0 0 200 60" preserveAspectRatio="none">
      {band && <rect x="0" width="200" y={y(band[1])} height={y(band[0]) - y(band[1])} fill="#d4a65a" opacity=".08" />}
      <polyline points={`0,60 ${pts} 200,60`} fill="#d4a65a" opacity=".07" stroke="none" />
      <polyline points={pts} fill="none" stroke="#d6a656" stroke-width="2" vector-effect="non-scaling-stroke" />
    </svg><span class="ax hi">{f(hi - pad)}</span><span class="ax lo">{f(lo + pad)}</span></div>
    <div class="ecx"><span>{data[0].t ? t0 : 'June 2030'}</span><span>{t1}</span></div>
  </div>;
}
const trend = (hs, k, thr, unitWord = '') => {
  if (hs.length < 2) return 'first reading';
  const a = hs[Math.max(0, hs.length - 4)][k], b = hs[hs.length - 1][k], d = b - a;
  const since = hs.length >= 4 ? 'a year ago' : 'at the start';
  return Math.abs(d) < thr ? `steady, ${a}${unitWord} ${since}` : `${d > 0 ? 'rising' : 'falling'}, from ${a}${unitWord} ${since}`;
};
function EconTab({ G }) {
  const e = G.econ, hs = e.hist, f = fiscal(G), m = G.m, sh = M.shares(G);
  const T = ({ l, v, s, cls }) => <div class={'etile ' + (cls || '')}><span>{l}</span><b>{v}</b><i>{s}</i></div>;
  const gov = M.governor(G);
  const bp = Math.round(f.interest / f.revT * 100);
  return <div class="econ2">
    <div class="etiles">
      <T l="GDP, a year" v={L(e.gdp)} s={hs.length > 1 ? `growing, from ${L(hs[Math.max(0, hs.length - 4)].gdp)}` : 'first reading'} />
      <T l="Growth" v={m.gdp + '%'} s={trend(hs, 'g', 0.25, '%')} cls={m.gdp < 4.5 ? 'bad' : m.gdp >= 7 ? 'good' : ''} />
      <T l="Inflation" v={m.inf + '%'} s={trend(hs, 'inf', 0.25, '%')} cls={m.inf > 6.5 ? 'bad' : ''} />
      <T l="Unemployment" v={m.unemp + '%'} s={trend(hs, 'u', 0.2, '%')} cls={m.unemp > 9 ? 'bad' : m.unemp < 6.5 ? 'good' : ''} />
      <T l="Repo rate" v={e.repo.toFixed(2) + '%'} s={trend(hs, 'repo', 0.1, '%')} />
      <T l="Public debt" v={Math.round(f.debtPct) + '% of GDP'} s={trend(hs, 'debt', 0.8, '%')} cls={f.debtPct > 70 ? 'bad' : ''} />
      <T l="Credit rating" v={RATINGS[e.rating]} s={`outlook ${e.outlook}`} cls={e.rating <= 1 ? 'bad' : e.rating >= 4 ? 'good' : ''} />
      <T l="Rupee" v={'\u20b9' + e.rupee.toFixed(1) + ' / $'} s={e.depr > 0.6 ? 'weakening' : e.depr < -0.3 ? 'strengthening' : 'stable'} cls={e.depr > 1.4 ? 'bad' : ''} />
      <T l="Foreign reserves" v={'$' + e.res + ' bn'} s={trend(hs, 'res', 8, '')} cls={e.res < 560 ? 'bad' : ''} />
      <T l="Foreign investment" v={'$' + e.fdi + ' bn a year'} s={trend(hs, 'fdi', 1, '')} />
      <T l="Poverty" v={e.pov + '%'} s={trend(hs, 'pov', 0.3, '%')} cls={e.pov < 12 ? 'good' : ''} />
      <T l="Jobs created" v={Math.round(e.jobs) + ' lakh'} s="last session, 40 lakh needed" cls={e.jobs < 34 ? 'bad' : e.jobs >= 42 ? 'good' : ''} />
    </div>
    <div class="echarts">
      <Chart data={hs} k="gdp" label="GDP, lakh crore" fmt={x => '\u20b9' + Math.round(x)} />
      <Chart data={hs} k="g" label="Growth" unit="%" band={[5, 7]} />
      <Chart data={hs} k="inf" label="Inflation" unit="%" band={[2, 6]} />
      <Chart data={hs} k="u" label="Unemployment" unit="%" />
      <Chart data={hs} k="debt" label="Debt, % of GDP" unit="%" dec={0} />
      <Chart data={hs} k="repo" label="Repo rate" unit="%" dec={2} />
    </div>
    <div class="ecols">
      <div><div class="kicker">The economy by sector</div>
        {[['agri', 'Farms'], ['mfg', 'Factories'], ['svc', 'Services']].map(([k, n]) => <div class="mrow"><span>{n}</span><Bar v={sh[k] * 100} max={70} /><b>{Math.round(sh[k] * 100)}%</b><b class={e.sg[k] < 0 ? 'bad' : ''}>{sgn(e.sg[k])}%</b></div>)}
        <p class="muted small">Share of GDP, and growth last session. Factories pay the best wages and grow fastest when credit is cheap.</p>
        <div class="kicker">Households</div>
        <div class="mrow"><span>Below the poverty line</span><b>{e.pov}%</b></div>
        <div class="mrow"><span>Jobs created last session</span><b>{Math.round(e.jobs)} lakh</b></div>
        <div class="mrow"><span>Monsoon</span><b class={e.rain < -2 ? 'bad' : ''}>{e.rain < -2 ? 'Failed' : e.rain > 0.8 ? 'Good' : 'Normal'}</b></div>
      </div>
      <div><div class="kicker">Public finances, a year</div>
        <table class="ftable"><tbody>
          {Object.entries(TAX).map(([k, d]) => <tr><td>{d.n.split(',')[0]} <i>{e.tax[k]}{d.u}</i></td><td>{L(f.rev[k] * 3)}</td></tr>)}
          <tr><td>Other receipts</td><td>{L(f.rev.non * 3)}</td></tr>
          <tr class="tot"><td>Revenue</td><td>{L(f.revT * 3)}</td></tr>
          <tr><td>Programmes <i>defence programmes {L(f.spend.mil * 3)}</i></td><td>{L(f.spendT * 3)}</td></tr>
          <tr><td>Interest <i>{bp} paise per rupee</i></td><td class={bp > 45 ? 'bad' : ''}>{L(f.interest * 3)}</td></tr>
          <tr class="tot"><td>Deficit <i>{r1(f.defPct)}% of GDP</i></td><td class={f.defPct > 5.5 ? 'bad' : ''}>{L(f.deficit * 3)}</td></tr>
          <tr><td>Borrowing <i>{e.borrow}% of GDP</i></td><td>{L(f.borrowAmt * 3)}</td></tr>
          <tr><td>Treasury</td><td class={m.treas < 0 ? 'bad' : ''}>{L(m.treas)}</td></tr>
          <tr><td>Public debt</td><td>{L(f.debtT)}</td></tr>
        </tbody></table>
      </div>
      <div><div class="kicker">Money and markets</div>
        <div class="ladder">{[...RATINGS].map((r, i) => [r, i]).reverse().map(([r, i]) => <span class={(i === e.rating ? 'on ' : '') + (i === 2 ? 'junk' : '')}>{r}</span>)}</div>
        <p class="muted small">{AGENCY}, outlook {e.outlook}. Below BBB- is junk.</p>
        <div class="mrow"><span>Ten-year bond yield</span><b>{e.yld.toFixed(2)}%</b></div>
        <div class="mrow"><span>Bad loans</span><b class={e.bank < 45 ? 'bad' : ''}>{r1((100 - e.bank) / 6)}%</b></div>
        <div class="mrow"><span>Crude oil</span><b>${Math.round(e.oil)}</b></div>
        <div class="mrow"><span>Reserve Bank Governor</span><b>{CHARS[gov].n.replace('Dr. ', '')}</b></div>
        <div class="mrow"><span>{gov === 'iyer' ? 'Her view of you' : 'Stance'}</span><b>{gov === 'iyer' ? relWord(G.rel.iyer || 0) : 'Pliant'}</b></div>
        <div class="mrow"><span>Bank credibility</span><Bar v={e.cred} /><b>{Math.round(e.cred)}</b></div>
      </div>
      <div><div class="kicker">Public approval</div>
        {Object.entries(BLOCS).map(([k, [n]]) => <div class="mrow"><span>{n}</span><Bar v={G.blocs[k]} /><b>{pct(G.blocs[k])}</b></div>)}
        <div class="kicker">The Republic</div>
        <div class="mrow"><span>Stability</span><Bar v={m.stab} /><b>{Math.round(m.stab)}</b></div>
        <div class="mrow"><span>Freedom</span><Bar v={m.free} /><b>{Math.round(m.free)}</b></div>
        <div class="mrow"><span>Himavat unrest</span><Bar v={m.him} col="#b05a50" /><b>{Math.round(m.him)}</b></div>
      </div>
    </div>
  </div>;
}

/* ---------- registration ---------- */
const deskItems = G => {
  const e = G.econ; if (!e) return [];
  const p = e.plan[G.turn]; if (!p) return [];
  const out = [];
  // the one Union Budget for a Budget session with no story budget scene (term 2); the elections module no longer adds one
  if (G.turn > 15 && turnInfo(G.turn).budget && !Object.values(E.STORY).some(s => s.kind === 'budget' && s.turn === G.turn)) out.push({ id: 'ebudget' + G.turn, kind: 'budget', title: 'The Union Budget', place: 'Lok Sabha', turn: G.turn });
  if (TOPICS[p.topic]) {
    const T = TOPICS[p.topic](G), first = T.lines.find(l => l[0])?.[0];
    if (!p.tt) { p.tt = T.title; p.tp = T.place; } // keep the card's title fixed once shown, even after the choice changes the numbers
    out.push({ id: `eco${G.turn}_${p.topic}`, kind: 'econpol', topic: p.topic, title: p.tt, place: p.tp, turn: G.turn, nodes: { start: { lines: first ? [{ sp: first }] : [], choices: [] } } });
  }
  if (p.event && EVENTS[p.event]) {
    const V = EVENTS[p.event](G);
    if (!p.et) p.et = V.title;
    out.push({ id: `eve${G.turn}_${p.event}`, kind: 'ecoevent', ev: p.event, title: p.et, place: 'From: ' + V.from, turn: G.turn, nodes: { start: { lines: V.sp ? [{ sp: V.sp }] : [], choices: [] } } });
  }
  return out;
};

register({
  id: 'econ',
  init: M.init,
  endSession: M.endSession,
  startSession: M.startSession,
  agenda: deskItems,
  fx: M.fx,
  label: M.label,
  kinds: { budget: Budget, econpol: EconPol, ecoevent: EcoEvent },
  kindLabels: { econpol: 'Economy', ecoevent: 'Economy' },
  tabs: [{ id: 'econ', label: 'Economy', Comp: EconTab }],
  paper(G, p) {
    const e = G.econ; if (!e) return;
    const it = [p.lead, ...p.items].find(x => /^(Growth|Economy picks up)/.test(x.h));
    const f = fiscal(G);
    if (it) it.l = `Inflation ${G.m.inf}%, unemployment ${G.m.unemp}%. GDP is ${fmtL(e.gdp)} a year; the repo rate is ${e.repo.toFixed(2)}% and the rupee trades at \u20b9${e.rupee.toFixed(1)}. Public debt is ${Math.round(f.debtPct)}% of GDP${G.m.treas < 0 ? `, and the treasury is \u20b9${(-G.m.treas).toFixed(1)} lakh crore overdrawn` : ''}.`;
  }
});
