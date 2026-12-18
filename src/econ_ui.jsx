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
export function EHints({ fx, n = 4 }) {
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
  const next = () => { if (picked) { R.step(); return; } if (!atChoices) { sfx('click'); setShown(shown + 1); } };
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
          <tr><td>Programmes <i>defence programmes {L(f.spend.mil * 3)}{f.spend.items > 0 ? `, budget schemes ${L(f.spend.items * 3)}` : ''}</i></td><td>{L(f.spendT * 3)}</td></tr>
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
  kinds: { econpol: EconPol, ecoevent: EcoEvent }, // the Union Budget itself lives in budget_ui.jsx
  kindLabels: { econpol: 'Economy', ecoevent: 'Economy' },
  tabs: [{ id: 'econ', label: 'Economy', Comp: EconTab }],
  paper(G, p) {
    const e = G.econ; if (!e) return;
    const it = [p.lead, ...p.items].find(x => /^(Growth|Economy picks up)/.test(x.h));
    const f = fiscal(G);
    if (it) it.l = `Inflation ${G.m.inf}%, unemployment ${G.m.unemp}%. GDP is ${fmtL(e.gdp)} a year; the repo rate is ${e.repo.toFixed(2)}% and the rupee trades at \u20b9${e.rupee.toFixed(1)}. Public debt is ${Math.round(f.debtPct)}% of GDP${G.m.treas < 0 ? `, and the treasury is \u20b9${(-G.m.treas).toFixed(1)} lakh crore overdrawn` : ''}.`;
  }
});
