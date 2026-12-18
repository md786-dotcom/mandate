import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { CHARS } from './world.js';
import { register } from './registry.js';
import { Portrait, Bar, Rich, Hints, sfx, E, showTerm, Dialogue, ReplyNote, reLines, showReaction } from './ui.jsx';
import * as D from './diplo.js';
import css from './diplo.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const { C, NB, ALL, TARIFF, ISS } = D;
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const sg = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(Math.round(v * 100) / 100);
const relCol = v => `hsl(${Math.round(4 + (Math.max(-100, Math.min(100, v)) + 100) / 200 * 104)},${30}%,${36}%)`;
const riskCol = v => v >= 55 ? '#c0604f' : v >= 40 ? '#c99a4a' : '#7d9a6a';
const short = k => C[k].n.replace(/^The /, '');

/* ---------- the map ---------- */
const SHAPE = {
  hl: 'M60,0 L420,0 L420,112 L395,108 L372,98 L330,104 L325,86 L300,80 L275,92 L245,82 L205,72 L160,78 L120,95 L70,50 Z',
  mh: 'M0,55 L70,50 L120,95 L100,120 L105,150 L115,180 L80,192 L40,186 L0,190 Z',
  ts: 'M275,92 L300,80 L325,86 L330,104 L305,112 L280,106 Z',
  nd: 'M318,140 L350,135 L362,150 L372,165 L356,182 L336,188 L322,170 Z',
  vl: 'M256,280 L274,272 L290,284 L291,306 L276,320 L259,311 L252,295 Z'
};
const AVANTI = 'M120,95 L160,78 L205,72 L245,82 L275,92 L280,106 L305,112 L330,104 L372,98 L395,108 L392,150 L372,165 L362,150 L350,135 L318,140 L322,170 L300,195 L262,245 L232,292 L214,294 L186,250 L160,215 L115,180 L105,150 L100,120 Z';
const FILL = ['M0,0 L60,0 L70,50 L0,55 Z', 'M395,108 L420,112 L420,178 L392,150 Z'];
const EDGE = {
  hl: 'M120,95 L160,78 L205,72 L245,82 L275,92 M330,104 L372,98 L395,108',
  mh: 'M120,95 L100,120 L105,150 L115,180',
  ts: 'M275,92 L280,106 L305,112 L330,104',
  nd: 'M322,170 L318,140 L350,135 L362,150 L372,165',
  vl: 'M232,292 L253,292'
};
const LBL = { hl: [250, 36, 'HANLONG'], mh: [50, 128, 'MEHRAN'], ts: [303, 99, 'TSENKAR', 1], nd: [343, 163, 'NADIRA', 1], vl: [296, 300, 'VELANTRA', 1, 'start'] };
const MARK = { hl: [205, 64], mh: [92, 138], ts: [305, 124], nd: [340, 128], vl: [243, 284] };

function Map({ G, sel, pick }) {
  const W = G.world;
  return <svg class="wd-map" viewBox="0 0 420 330" preserveAspectRatio="xMidYMid meet">
    <rect x="0" y="0" width="420" height="330" class="wd-sea" />
    <text x="70" y="314" class="wd-seaname">SOUTHERN SEA</text>
    <text x="388" y="236" class="wd-seaname" text-anchor="end">EASTERN BAY</text>
    {FILL.map(d => <path d={d} class="wd-other" />)}
    <path d={AVANTI} class={'wd-av' + (sel === null ? ' on' : '')} onClick={() => pick(null)} />
    {NB.map(k => <path d={SHAPE[k]} fill={relCol(G.foreign[k] ?? 0)} class={'wd-c' + (sel === k ? ' on' : '')} onClick={() => pick(k)} />)}
    {NB.map(k => {
      const r = D.risk(G, k), war = D.atWar(G, k);
      if (!war && r.v < 40) return null;
      const [x, y] = MARK[k];
      return <g class="wd-tens" pointer-events="none"><path d={EDGE[k]} class={war ? 'war' : r.v >= 55 ? 'hi' : 'mid'} />
        <text x={x} y={y} text-anchor="middle" class={'wd-tl ' + (war ? 'war' : r.v >= 55 ? 'hi' : 'mid')}>{war ? 'AT WAR' : r.v >= 55 ? 'TENSION' : 'UNEASY'}</text></g>;
    })}
    <circle cx="244" cy="299" r="2.2" class="wd-isle" />
    <circle cx="176" cy="112" r="3" class="wd-cap" /><text x="182" y="115" class="wd-town">Indrapur</text>
    <circle cx="160" cy="214" r="2.2" class="wd-cap" /><text x="166" y="217" class="wd-town">Saagarpur</text>
    <text x="210" y="168" class="wd-avname" text-anchor="middle">AVANTI</text>
    {NB.map(k => { const [x, y, t, sm, an] = LBL[k]; return <text x={x} y={y} text-anchor={an || 'middle'} class={'wd-name' + (sm ? ' sm' : '') + (sel === k ? ' on' : '')} pointer-events="none">{t}</text>; })}
    <g class={'wd-cc' + (sel === 'cc' ? ' on' : '')} onClick={() => pick('cc')}>
      <path d="M160,215 Q110,262 10,268" class="wd-route" />
      <path d="M10,268 l9,-6 M10,268 l10,3" class="wd-arrow" />
      <path d="M160,215 Q110,262 10,268" class="wd-hit" />
      <rect x="4" y="248" width="118" height="38" fill="transparent" style="cursor:pointer" />
      <text x="12" y="258" class="wd-ccname">TO THE CONCORD</text>
      <text x="12" y="280" class="wd-ccsub">{D.relWord(G.foreign.cc)} {sg(G.foreign.cc)}</text>
    </g>
  </svg>;
}

/* ---------- pieces ---------- */
const RelBar = ({ v }) => { const p = (Math.max(-100, Math.min(100, v)) + 100) / 2; return <span class="wd-rb"><i style={{ left: Math.min(50, p) + '%', width: Math.abs(p - 50) + '%', background: relCol(v) }} /><b /></span>; };
const SwayBar = ({ v, a = 'Hanlong', b = 'Avanti' }) => { const p = (Math.max(-100, Math.min(100, v)) + 100) / 2; return <span class="wd-sway"><span>{a}</span><span class="wd-rb"><i style={{ left: Math.min(50, p) + '%', width: Math.abs(p - 50) + '%', background: v >= 0 ? '#6f9a6a' : '#a0584c' }} /><b /></span><span>{b}</span></span>; };

function Overview({ G, pick }) {
  const W = G.world, T = D.totals(G);
  return <div class="wd-ov">
    <div class="kicker">The neighbourhood</div>
    <p class="muted small wd-lede">Five neighbours share Avanti's borders; the Concord trades from across the western sea. External Affairs can carry <b>{W.cap - W.used} of {W.cap}</b> initiatives this session. Political capital {G.m.pc}.</p>
    {ALL.map(k => { const s = W.n[k], t = D.trade(G, k), r = D.risk(G, k), war = D.atWar(G, k), v = G.foreign[k] ?? 0;
      return <button class="wd-row" onClick={() => pick(k)}>
        <span class="wd-sw" style={{ background: relCol(v) }} />
        <span class="wd-rn"><b>{C[k].n}</b><span class="muted">{C[k].dir}{s.is.length ? ` · ${s.is.length} open issue${s.is.length > 1 ? 's' : ''}` : ''}</span></span>
        <span class="wd-rt"><span>Exports {f2(t.ex)} · Imports {f2(t.im)}</span>{k !== 'cc' && <span style={{ color: war ? '#d1503f' : riskCol(r.v) }}>{war ? 'At war' : `${r.mil ? 'War risk' : 'Tension'} ${D.riskWord(r.v)}`}</span>}</span>
        <span class="wd-rv"><b>{D.relWord(v)}</b><span>{sg(v)}</span></span>
      </button>; })}
    <div class="wd-tot">
      <div class="mrow"><span>Trade per session, lakh crore</span><b>{f2(T.ex)} out · {f2(T.im)} in</b></div>
      <div class="mrow"><span>Effect on growth this session</span><b class={T.gdp < 0 ? 'bad' : T.gdp > 0 ? 'good' : ''}>{sg(T.gdp)} pts</b></div>
      <div class="mrow"><span>Effect on the treasury a session</span><b class={T.treas < 0 ? 'bad' : T.treas > 0 ? 'good' : ''}>{sg(T.treas)}</b></div>
      <div class="mrow"><span>Alignment</span><SwayBar v={W.align} b="Concord" /></div>
      <p class="muted small">Alignment: Hanlong on the left, the Concord on the right. Closeness to one costs you with the other.</p>
    </div>
  </div>;
}

function Card({ G, k, open, summit, back }) {
  const W = G.world, s = W.n[k], c = C[k], t = D.trade(G, k), r = D.risk(G, k), war = D.atWar(G, k), v = G.foreign[k] ?? 0;
  const L = D.leader(G, k), left = W.cap - W.used;
  const ag = [s.fta && 'Free-trade agreement', s.aid > 0 && `Credit line, ${s.aid} session${s.aid > 1 ? 's' : ''} left`, k === 'hl' && W.jade && (W.jade.left > 0 ? `Jade Road loans: building, ${W.jade.left} left` : W.jade.pay > 0 ? `Jade Road loans: repaying, ${W.jade.pay} left` : 'Jade Road loans: repaid'),
    k === 'cc' && W.cc.partner && 'Strategic partnership', k === 'cc' && W.cc.tech && 'Investment compact'].filter(Boolean);
  const tr = s.tr.map(id => D.TREATY[k].find(x => x.id === id)?.n).filter(Boolean);
  return <div class="wd-card">
    <button class="wd-back" onClick={back}>All neighbours</button>
    <div class="wd-head"><Portrait id={L} /><div>
      <div class="kicker">{c.dir}</div><h2><span class="term" onClick={() => showTerm(c.n.replace(/^The /, ''))}>{c.n}</span></h2>
      <span class="muted small">{CHARS[L]?.n}, {CHARS[L]?.r}. {D.regime(G, k)}. Economy: {c.econ}.</span>
    </div></div>
    <div class="mrow"><span>Relations</span><RelBar v={v} /><b style={{ color: relCol(v) }}>{D.relWord(v)} {sg(v)}</b></div>
    {k !== 'cc' && <div class="mrow"><span>{war ? 'At war' : r.mil ? 'War risk' : 'Border tension'} <span class="muted">· {r.src}</span></span><Bar v={war ? 100 : r.v} col={war ? '#d1503f' : riskCol(r.v)} /><b style={{ color: war ? '#d1503f' : riskCol(r.v) }}>{war ? 'War' : `${D.riskWord(r.v)} ${r.v}`}</b></div>}
    {s.lean !== undefined && <div class="mrow"><span>Who it leans to</span><SwayBar v={s.lean} /></div>}
    <div class="kicker">Trade per session · lakh crore</div>
    <div class="wd-trade">
      <span><i>Exports</i><b>{f2(t.ex)}</b></span><span><i>Imports</i><b>{f2(t.im)}</b></span><span><i>Balance</i><b class={t.ex - t.im < 0 ? 'bad' : 'good'}>{sg(t.ex - t.im)}</b></span><span><i>Tariffs</i><b>{s.fta ? 'Free trade' : TARIFF[s.t]}</b></span>
    </div>
    <p class="muted small wd-goods">They sell Avanti {c.sells}; they buy {c.buys}.</p>
    {(ag.length > 0 || tr.length > 0) && <div class="wd-chips">{[...ag, ...tr].map(x => <span>{x}</span>)}</div>}
    <p class="small wd-wants"><b>Wants.</b> {c.wants}</p>
    {s.is.length > 0 && <><div class="kicker">Open issues</div>{s.is.map(i => <p class="wd-iss small"><b>{ISS[i][1]}.</b> {ISS[i][2]}</p>)}</>}
    <div class="kicker">Initiatives · {left} of {W.cap} left this session · capital {G.m.pc}</div>
    <div class="wd-acts">{D.menu(G, k).map(([a, l, note, why]) => <button class="wd-act" disabled={!!why} onClick={() => { sfx('page'); a === 'summit' ? summit(k) : open(a); }}><b>{l}</b><span>{why || note}</span></button>)}</div>
  </div>;
}

/* ---------- action sheets ---------- */
const fxText = s => E.parseFx(s).filter(o => o.k && o.k !== 'pc').map(o => {
  const l = E.fxLabel(o.k);
  if (o.k === 'treas') return `Treasury ${o.v > 0 ? '+' : '\u2212'}\u20b9${Math.abs(o.v)} L Cr`;
  if (/^(gdp|inf|unemp)$/.test(o.k)) return `${l} ${o.v > 0 ? '+' : '\u2212'}${Math.abs(o.v)} pts`;
  if (/^dip\.open/.test(o.k)) return `${l} ${o.v > 0 ? 'opens' : 'closes'}`;
  if (/^dip\.aid/.test(o.k)) return `${l} for ${o.v} sessions`;
  return `${l} ${o.v > 0 ? '+' : '\u2212'}${Math.abs(o.v)}`;
}).join(', ');
const TITLES = { mission: 'Send Kiran Menon', trade: 'Trade', aid: 'Aid and credit', sanc: 'Sanctions', treaty: 'Treaties', jade: 'The Jade Road', ccdeal: 'Partnership with the Concord' };
const INTRO = {
  mission: G => G.cabinet?.ext === 'menon' ? 'Your Foreign Minister will go herself. Thirty years in embassies: she knows who to call.' : 'Kiran Menon, the career diplomat, goes as your special envoy. The Foreign Minister will pretend he asked for it.',
  trade: (G, k) => `Avanti buys ${C[k].sells} and sells ${C[k].buys}. Lower tariffs: cheaper goods and more trade, angrier factories. Higher: the reverse, and prices rise.`,
  aid: (G, k) => `Money buys goodwill, and sway against Hanlong. Treasury now \u20b9${G.m.treas} lakh crore.`,
  sanc: (G, k) => `Sanctions hurt ${C[k].n} and Avanti both. ${k === 'hl' ? 'Hanlong is Avanti\u2019s largest supplier.' : ''}`,
  treaty: () => 'Treaties settle open issues for good. They need goodwill first, and every one of them has someone at home who will hate it.',
  jade: () => 'Hanlong offers ₹1.2 lakh crore for ports, freight rail and power lines, at low interest, built by Hanlong\u2019s firms. The Concord has made its views clear.',
  ccdeal: () => 'The Concord wants a partner against Hanlong. Every step towards it is a step away from Hanlong.'
};
function Sheet({ G, k, a, act, close }) {
  const opts = D.options(G, a, k);
  const go = o => { sfx(a === 'aid' || a === 'jade' ? 'cash' : a === 'treaty' || o.id === 'fta' || o.id === 'partner' ? 'seal' : 'stamp'); showReaction(G, o.t, o.re); act(g => D.doOption(g, k, a, o)); close(); };
  const who = a === 'mission' ? 'menon' : a === 'jade' ? 'wei' : D.leader(G, k);
  return <div class="overlay" onClick={close}><div class="sheet wd-sheet" onClick={e => e.stopPropagation()}>
    <div class="shead"><Portrait id={who} /><div style="flex:1"><div class="kicker">{C[k].n} · {TITLES[a]}</div><h2>{TITLES[a]}{a === 'mission' ? ` to ${short(k) === 'Concord' ? 'the Concord' : short(k)}` : ''}</h2><p class="muted small">{INTRO[a](G, k)}</p></div></div>
    {opts.length ? opts.map(o => { const cost = E.pcCost(o.fx); const poor = cost > G.m.pc; const dis = o.dis || poor;
      return <div class="wd-opt"><div class="wd-ot"><b>{o.t}</b><span class="muted small">{o.d}</span><span class="wd-eff">{fxText(o.fx)}</span><span class="wd-cost">Cost: {cost} political capital</span></div>
        <button class="btn small" disabled={dis} onClick={() => go(o)}>{dis ? (o.dis ? o.why : `Need ${cost} capital`) : 'Order'}</button></div>; })
      : <p class="muted">Nothing left to offer here for now.</p>}
    <div class="sfoot"><button class="btn ghost" onClick={close}>Close</button></div>
  </div></div>;
}

/* ---------- the tab ---------- */
function WorldTab({ G, act, setScene }) {
  const [sel, setSel] = useState(null);
  const [sheet, setSheet] = useState(null);
  const pick = k => { sfx('click'); setSel(k); };
  const summit = k => { act(g => D.startSummit(g, k)); setScene(E.STORY['dip_sum_' + k]); };
  return <div class="wd">
    <div class="wd-mapbox"><Map G={G} sel={sel} pick={pick} />
      <div class="wd-key"><span><i style={{ background: relCol(-80) }} />Hostile</span><span><i style={{ background: relCol(0) }} />Wary</span><span><i style={{ background: relCol(80) }} />Friendly</span><span><i class="dash" />Border tension</span></div></div>
    <div class="wd-side">{sel ? <Card G={G} k={sel} open={setSheet} summit={summit} back={() => pick(null)} /> : <Overview G={G} pick={pick} />}</div>
    {sheet && sel && <Sheet G={G} k={sel} a={sheet} act={act} close={() => setSheet(null)} />}
  </div>;
}

/* ---------- diplomatic cables on the desk ---------- */
function Cable({ G, sc, act, close }) {
  const N = sc.nodes.start;
  const [reply, setReply] = useState(null);
  const choose = c => {
    sfx('stamp');
    const re = reLines(G, c.re);
    act(g => { E.applyFx(g, c.fx); if (c.news) E.addNews(g, c.news.h, c.news.l, 2.5); E.log(g, `${sc.title}: ${c.text}`); if (!g.done.includes(sc.id)) g.done.push(sc.id); });
    if (re.length) setReply({ c, lines: re }); else close();
  };
  return <div class="overlay"><div class="memo paperbox wd-cable">
    <div class="kicker">Diplomatic cable · {sc.place}</div>
    <h2>{sc.title}</h2>
    {N.lines.filter(l => E.cond(G, l.cond)).map(l => <p><Rich G={G} text={l.text} /></p>)}
    {reply ? <ReplyNote G={G} c={reply.c} lines={reply.lines} close={close} />
      : <div class="mchoices">{N.choices.filter(c => E.cond(G, c.cond)).map(c => <button class="mchoice" disabled={E.pcCost(c.fx) > G.m.pc} onClick={() => choose(c)}><b>{c.text}</b><Hints fx={c.fx} /></button>)}</div>}
  </div></div>;
}

register({
  ...D.WORLD,
  tabs: [{ id: 'world', label: 'World', Comp: WorldTab, before: 'def' }],
  kinds: { dipl: Dialogue, dipm: Cable },
  kindLabels: { dipl: 'Diplomacy', dipm: 'Cable' }
});
