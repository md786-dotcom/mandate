import { h, Fragment } from 'preact';
import { useState, useEffect, useRef, useMemo } from 'preact/hooks';
import { PARTIES, PORDER, STATES, SORDER, BLOCS, FACTIONS, CHARS, MINISTRIES, FOREIGN, CODEX, CHAPTERS, STATE_POLLS, turnInfo } from './world.js';
import { MAP, COAST, LABEL } from './mapdata.js';
import * as E from './engine.js';
import { Portrait, SceneBg, Hemicycle } from './art.jsx';
import { sfx, soundOn, setSound, sceneSfx } from './sound.js';
import { setBase, musicOn, setMusic, musicVol, setMusicVol } from './music.js';
import { pickMood } from './mood.js';
import { MODS } from './registry.js';

const { STORY, MAJ } = E;
let openTerm = () => {};
export const showTerm = t => openTerm(t);

/* ---------- text helpers ---------- */
const fill = (G, t) => t.replace(/\{(\w+)\}/g, (m, k) => E.charName(E.speakerId(G, k)));
export function Rich({ G, text }) {
  const parts = fill(G, text).split(/\[([^\]]+)\]/);
  return <>{parts.map((p, i) => i % 2 ? <span class="term" onClick={e => { e.stopPropagation(); openTerm(p); }}>{p}</span> : p)}</>;
}
export const Hints = ({ fx }) => { const hs = E.fxHints(fx); return hs.length ? <span class="hints">{hs.map(x => <span class={'hint ' + (x.good ? 'up' : 'down')}>{x.t}</span>)}</span> : null; };
export const pct = v => Math.round(v) + '%';
export const money = v => '₹' + (Math.round(v * 10) / 10).toFixed(1) + ' L Cr';
export const Bar = ({ v, max = 100, col }) => <span class="bar"><i style={{ width: Math.max(0, Math.min(100, v / max * 100)) + '%', background: col }} /></span>;

/* ---------- codex popup ---------- */
function Codex() {
  const [t, setT] = useState(null);
  openTerm = x => { sfx('click'); setT(x); };
  if (!t) return null;
  const key = Object.keys(CODEX).find(k => k.toLowerCase() === t.toLowerCase());
  const party = Object.values(PARTIES).find(p => p.short === t);
  return <div class="codexpop" onClick={() => setT(null)}><div class="paperbox" onClick={e => e.stopPropagation()}><div class="kicker">Archive</div><h3>{t}</h3><p>{key ? CODEX[key] : party ? party.name + '. ' + party.desc : 'No entry.'}</p><button class="btn" onClick={() => setT(null)}>Close</button></div></div>;
}

/* ---------- top bar & nav ---------- */
function TopBar({ G, onMenu }) {
  const ti = turnInfo(Math.min(G.turn, 15 * (G.term || 1)));
  const appr = E.approval(G), gs = E.govSeats(G);
  const M = ({ l, v, cls }) => <div class={'metric ' + (cls || '')}><span>{l}</span><b>{v}</b></div>;
  return <header class="top">
    <div class="when"><b>Year {ti.year} · {CHAPTERS[ti.year - 1]}</b><span>{ti.label}</span></div>
    {MODS.map(m => m.topTag?.(G)).filter(Boolean).slice(0, 1).map(t => <span class={'toptag ' + (t.cls || '')}>{t.t}</span>)}
    <div class="metrics">
      <M l="Approval" v={pct(appr)} cls={appr < 40 ? 'bad' : ''} />
      <M l="Treasury" v={money(G.m.treas)} cls={G.m.treas < 0 ? 'bad' : ''} />
      <M l="Growth" v={G.m.gdp + '%'} />
      <M l="Inflation" v={G.m.inf + '%'} cls={G.m.inf > 7 ? 'bad' : ''} />
      <M l="Pol. capital" v={G.m.pc} />
      <M l="Majority" v={`${gs}/${MAJ}`} cls={gs < MAJ ? 'bad' : ''} />
    </div>
    <button class="btn ghost small" onClick={onMenu}>Menu</button>
  </header>;
}
const TABS = [['desk', 'Desk'], ['parl', 'Parliament'], ['cab', 'Cabinet'], ['nation', 'Nation'], ['econ', 'Economy'], ['herald', 'Herald'], ['archive', 'Archive']];

/* ---------- desk ---------- */
export { Portrait, SceneBg, Hemicycle, E, sfx };
const KIND = { story: 'Meeting', memo: 'Memo', cabinet: 'Cabinet', budget: 'Budget', poll: 'Election', noconf: 'Urgent', challenge: 'Urgent', alliance: 'Strategy' };
function firstSpeaker(G, sc) { const l = sc.nodes?.start.lines.find(l => l.sp && E.cond(G, l.cond)); return l ? E.speakerId(G, l.sp) : sc.kind === 'budget' ? E.speakerId(G, 'fin') : sc.kind === 'cabinet' ? 'dubey' : sc.kind === 'poll' ? (G.flags.neha_gone ? 'desai' : 'neha') : sc.kind === 'noconf' ? 'shekhawat' : sc.kind === 'challenge' ? 'dubey' : sc.kind === 'alliance' ? 'neha' : null; }
function Desk({ G, open, act }) {
  const ag = E.agenda(G), left = E.pending(G).length;
  const ti = turnInfo(G.turn);
  const brief = left ? `${left} matter${left > 1 ? 's' : ''} need${left > 1 ? '' : 's'} your decision before the session closes.` : 'Your desk is clear. Parliament awaits, or close the session.';
  return <div class="desk">
    <div class="note paperbox"><div class="kicker">From the Principal Secretary</div><p><b>{ti.label}.</b> {brief}</p><p class="muted">Parliamentary time left: {G.slots} bill{G.slots === 1 ? '' : 's'}. Political capital: {G.m.pc}.</p></div>
    {MODS.filter(m => m.deskTop).map(m => h(m.deskTop, { G, open, act }))}
    <div class="docs">{ag.map(sc => {
      const done = G.done.includes(sc.id), sp = firstSpeaker(G, sc);
      return <button class={'doc ' + (done ? 'done ' : '') + (sc.kind === 'noconf' || sc.kind === 'challenge' ? 'urgent' : '')} onClick={() => !done && (sfx('rustle'), open(sc))} disabled={done}>
        {sp && CHARS[sp] && <Portrait id={sp} />}
        <span class="dk">{MODS.find(m => m.kindLabels?.[sc.kind])?.kindLabels[sc.kind] || KIND[sc.kind] || 'Meeting'}</span>
        <b>{sc.title}</b>
        <span class="dp">{sc.place || (sc.kind === 'poll' ? 'State assembly election' : '')}</span>
        {done && <span class="stamp">Done</span>}
      </button>;
    })}</div>
    <div class="deskfoot"><button class="btn primary" disabled={!E.canEnd(G)} onClick={() => { sfx('stamp'); act(g => E.endSession(g)); }}>{G.turn % 15 === 0 && !G.delay || G.delay && G.turn === 15 * (G.term || 1) + G.delay ? 'Call the general election' : 'Close the session'}</button></div>
  </div>;
}

/* ---------- reactions after a choice ---------- */
// A choice may carry `re`: reaction lines shown after the Prime Minister's words. Accepts the parser's
// [{sp, text, cond}], JS tuples [[sp, text]], or a function (G) => either. Conditions are read against the
// state as it was when the choice was made (call this before applying the choice's effects).
export const reLines = (G, re) => {
  const arr = typeof re === 'function' ? re(G) : re;
  return (Array.isArray(arr) ? arr : []).map(r => Array.isArray(r) ? { sp: r[0], text: r[1], cond: r[2] } : r)
    .filter(r => r && r.text && E.cond(G, r.cond)).map(r => ({ sp: r.sp ? E.speakerId(G, String(r.sp).replace(/^@/, '')) : null, text: r.text }));
};
// reveal a list of lines one at a time, each after a short "typing" beat; step() advances (or skips the beat)
export function useReveal(delay = 520) {
  const [st, setSt] = useState({ lines: [], n: 0, typing: false });
  const tm = useRef();
  useEffect(() => () => clearTimeout(tm.current), []);
  const land = () => setSt(x => ({ ...x, n: Math.min(x.lines.length, x.n + 1), typing: false }));
  const beat = s => { clearTimeout(tm.current); sfx('keys'); setSt({ ...s, typing: true }); tm.current = setTimeout(land, delay); };
  return {
    shown: st.lines.slice(0, st.n), typing: st.typing, next: st.typing ? st.lines[st.n] : null,
    left: st.typing || st.n < st.lines.length,
    start: lines => { clearTimeout(tm.current); if (lines.length) beat({ lines, n: 0 }); else setSt({ lines: [], n: 0, typing: false }); },
    step: () => { if (st.typing) { clearTimeout(tm.current); land(); return true; } if (st.n < st.lines.length) { beat(st); return true; } return false; },
    reset: () => { clearTimeout(tm.current); setSt({ lines: [], n: 0, typing: false }); }
  };
}
const isSpeech = t => /^\s*["\u201c']/.test(t);
// one transcript line: {sp, text} spoken, {sp:null} narration, {you:1} the Prime Minister
export function Line({ G, x }) {
  if (x.you) return <p class={'you' + (isSpeech(x.text) ? '' : ' act')}><span class="who">YOU</span> <Rich G={G} text={x.text} /></p>;
  if (x.sp) return <p class={'said' + (x.re ? ' re' : '')}><span class="who">{E.charName(x.sp).toUpperCase()}</span> <Rich G={G} text={x.text} /></p>;
  return <p class={'narr' + (x.re ? ' re' : '')}><Rich G={G} text={x.text} /></p>;
}
export const Typing = ({ x }) => <p class={'typing ' + (x?.sp ? 'said' : 'narr')}>{x?.sp && <><span class="who">{E.charName(x.sp).toUpperCase()}</span> </>}<i class="dots"><b /><b /><b /></i></p>;
// the reply note under a memo once a decision is made
export function ReplyNote({ G, c, lines, close, label = 'Back to the desk' }) {
  return <div class="mreply">
    <p class="mpick"><span class="who">Your decision</span> <Rich G={G} text={c.text} /></p>
    {lines.map(l => l.sp ? <p class="mre">{CHARS[l.sp] && <Portrait id={l.sp} />}<span><b>{E.charName(l.sp)}:</b> <Rich G={G} text={l.text} /></span></p> : <p class="mre narr"><Rich G={G} text={l.text} /></p>)}
    <button class="btn primary" onClick={() => { sfx('page'); close(); }}>{label}</button>
  </div>;
}

// A reaction pop-up for choices made outside a dialogue (campaign events and other one-step screens):
// call showReaction(G, choiceText, re) BEFORE applying the choice; it does nothing when there are no lines.
let openReact = () => {};
export const showReaction = (G, text, re) => { const lines = reLines(G, re).map(l => ({ ...l, re: 1 })); if (lines.length) openReact({ text, lines }); };
function ReactPop({ G }) {
  const [r, setR] = useState(null);
  const RV = useReveal();
  const ref = useRef();
  openReact = x => { setR(x); RV.start(x.lines); };
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [RV.shown.length, RV.typing]);
  if (!r || !G) return null;
  const sp = RV.next?.sp || [...RV.shown].reverse().find(x => x.sp)?.sp;
  const adv = () => { if (!RV.step()) { sfx('page'); setR(null); } };
  return <div class="overlay reactpop" onClick={adv}>
    <div class="rpanel" onClick={e => { e.stopPropagation(); adv(); }}>
      {sp && CHARS[sp] && <Portrait id={sp} />}
      <div class="rbody">
        <div class="log" ref={ref}><Line G={G} x={{ you: 1, text: r.text }} />{RV.shown.map((x, i) => <Line G={G} x={x} key={i} />)}{RV.typing && <Typing x={RV.next} />}</div>
        <button class="choice cont" onClick={e => { e.stopPropagation(); adv(); }}>{RV.left ? 'Continue' : 'Close'}</button>
      </div>
    </div>
  </div>;
}

/* ---------- dialogue (story scenes) ---------- */
// Picking a choice applies everything at once (effects, news, and the scene's done-mark if it ends the scene);
// a mid-scene choice records the node reached in G.scn so a reload resumes there instead of replaying effects.
// The transcript then shows the PM's words and the choice's `re` lines one by one before moving on.
export function Dialogue({ G, sc: sc0, act, close }) {
  // fresh words from the AI director, fixed for the life of this scene (same speakers, choices and effects)
  const sc = useMemo(() => { const V = MODS.find(m => m.voice)?.voice; try { return V ? V(G, sc0) : sc0; } catch { return sc0; } }, [sc0.id]);
  const [node, setNode] = useState(() => G.scn && G.scn.id === sc.id && sc.nodes[G.scn.node] ? G.scn.node : 'start');
  const [shown, setShown] = useState(1);
  const [log, setLog] = useState([]);
  const [after, setAfter] = useState(null); // after a choice: 'end' or the next node id
  const R = useReveal();
  const ref = useRef();
  const N = sc.nodes[node];
  const lines = N.lines.filter(l => E.cond(G, l.cond));
  const cur = after ? R.shown : lines.slice(0, shown).map(l => ({ sp: l.sp && E.speakerId(G, l.sp), text: l.text }));
  const all = [...log, ...cur];
  const speaking = R.next?.sp || [...all].reverse().find(x => x.sp && !x.you)?.sp;
  const choices = N.choices.filter(c => E.cond(G, c.cond));
  const atChoices = !after && shown >= lines.length;
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [shown, node, after, R.shown.length, R.typing]);
  useEffect(() => sceneSfx(sc), [sc.id]);
  const goOn = () => { sfx('click'); setLog(all); setNode(after); setShown(1); setAfter(null); R.reset(); };
  const next = () => {
    if (after) { if (!R.step() && after !== 'end') goOn(); return; }
    if (!atChoices) { sfx('keys'); setShown(shown + 1); }
  };
  const choose = c => {
    sfx('choice');
    const to = c.to && c.to !== 'end' && sc.nodes[c.to] ? c.to : 'end';
    const re = reLines(G, c.re).map(l => ({ ...l, re: 1 }));
    act(g => {
      E.applyFx(g, c.fx); if (c.news) E.addNews(g, c.news.h, c.news.l, 4); E.log(g, `${sc.title}: ${c.text.replace(/"/g, '')}`);
      if (to === 'end') { if (!g.done.includes(sc.id)) g.done.push(sc.id); if (g.scn?.id === sc.id) delete g.scn; }
      else g.scn = { id: sc.id, node: to };
    });
    const nl = [...all, { you: 1, text: c.text }];
    setLog(nl);
    if (!re.length && to !== 'end') { setNode(to); setShown(1); return; }
    setAfter(to); R.start(re);
  };
  return <div class="dialogue" onClick={next}>
    <SceneBg bg={sc.bg} />
    <div class="stage">{speaking && <><Portrait id={speaking} /><div class="nameplate"><b>{CHARS[speaking]?.n}</b><span>{CHARS[speaking]?.r}</span></div></>}</div>
    <aside class="panel" onClick={e => e.stopPropagation()}>
      <div class="phead"><b>{sc.title}</b><span>{sc.place}</span></div>
      <div class="log" ref={ref} onClick={next}>{all.map((x, i) => <Line G={G} x={x} key={i} />)}{R.typing && <Typing x={R.next} />}</div>
      <div class="choices">
        {after ? (R.left ? <button class="choice cont" onClick={next}>Continue</button>
          : after === 'end' ? <button class="choice cont end" onClick={() => { sfx('page'); close(); }}>End conversation</button>
            : <button class="choice cont" onClick={goOn}>Continue</button>)
          : !atChoices ? <button class="choice cont" onClick={next}>Continue</button>
            : choices.map((c, i) => { const cost = E.pcCost(c.fx); const dis = cost > G.m.pc; return <button class="choice" disabled={dis} onClick={() => choose(c)}><span class="num">{i + 1}.</span><span><Rich G={G} text={c.text} />{cost ? <span class="cost"> [{cost} political capital]</span> : null}<Hints fx={c.fx} /></span></button>; })}
      </div>
    </aside>
  </div>;
}

/* ---------- memo ---------- */
function Memo({ G, sc, act, close }) {
  const N = sc.nodes.start;
  const [reply, setReply] = useState(null);
  const choose = c => {
    sfx('stamp');
    const re = reLines(G, c.re);
    act(g => { E.applyFx(g, c.fx); if (c.news) E.addNews(g, c.news.h, c.news.l, 2); E.log(g, `${sc.title}: ${c.text}`); if (!g.done.includes(sc.id)) g.done.push(sc.id); });
    if (re.length) setReply({ c, lines: re }); else close();
  };
  return <div class="overlay"><div class="memo paperbox">
    <div class="kicker">Memorandum · {sc.place}</div>
    <h2>{sc.title}</h2>
    {N.lines.filter(l => E.cond(G, l.cond)).map(l => <p><Rich G={G} text={l.text} /></p>)}
    {reply ? <ReplyNote G={G} c={reply.c} lines={reply.lines} close={close} />
      : <div class="mchoices">{N.choices.filter(c => E.cond(G, c.cond)).map(c => <button class="mchoice" disabled={E.pcCost(c.fx) > G.m.pc} onClick={() => choose(c)}><b>{c.text}</b><Hints fx={c.fx} /></button>)}</div>}
  </div></div>;
}

/* ---------- cabinet formation ---------- */
function Cabinet({ G, sc, act, close }) {
  const [pick, setPick] = useState({ fin: null, home: null, ext: null, def: null, agri: null });
  const [ports, setPorts] = useState(true);
  const ready = Object.values(pick).every(Boolean);
  const confirm = () => {
    sfx('stamp');
    act(g => {
      g.cabinet = { ...pick };
      for (const [k, id] of Object.entries(pick)) {
        const c = MINISTRIES[k].cands.find(c => c[0] === id);
        if (c[1] in g.fac) E.applyFx(g, `${c[1]}+5`);
      }
      E.applyFx(g, pick.agri === 'mahender' ? 'tr.ksd+12 @mahender+10' : 'tr.ksd-15 @mahender-10 farm+2');
      E.applyFx(g, ports ? 'tr.dsk+12 old-3 @elango+10' : 'tr.dsk-15 @elango-15');
      E.addNews(g, 'Kashyap names his cabinet', `${E.charName(pick.fin)} at Finance, ${E.charName(pick.home)} at Home. ${ports ? 'The DSK gets Shipping.' : 'The DSK was left out of the big ministries.'}`, 4);
      E.log(g, 'Cabinet sworn in.');
      g.done.push(sc?.id || 'cabinet');
    });
    close();
  };
  return <div class="overlay"><div class="sheet wide">
    <div class="shead"><div><div class="kicker">Forming the Cabinet</div><h2>Choose your ministers</h2></div><p class="muted">Every choice pleases a faction and disappoints another. Your partners are watching.</p></div>
    <div class="cabgrid">{Object.entries(MINISTRIES).map(([k, mn]) => <div class="ministry"><div class="mname">{mn.name}</div>{mn.cands.map(([id, fac, comp, loy]) => <button class={'cand ' + (pick[k] === id ? 'sel' : '')} onClick={() => { sfx('click'); setPick({ ...pick, [k]: id }); }}>
      <Portrait id={id} /><span class="ci"><b>{CHARS[id].n}</b><span>{fac === 'ksd' ? 'KSD (coalition partner)' : FACTIONS[fac][0]}</span><span class="stat">Competence <Bar v={comp} max={10} /></span><span class="stat">Loyalty <Bar v={loy} max={10} /></span></span></button>)}</div>)}
      <div class="ministry"><div class="mname">Shipping</div><label class="toggle"><input type="checkbox" checked={ports} onChange={e => setPorts(e.target.checked)} /> Give the Shipping ministry to the DSK, as Dubey promised</label><p class="muted small">Keeps T. R. Elango close. The Old Guard wanted it for themselves.</p></div>
    </div>
    <div class="sfoot"><button class="btn primary" disabled={!ready} onClick={confirm}>Swear in the cabinet</button></div>
  </div></div>;
}

/* ---------- budget ---------- */
function Budget({ G, sc, act, close }) {
  const [b, setB] = useState({ ...G.budget });
  const tmp = { ...G, budget: b };
  const f = E.fiscal(tmp);
  const fin = E.speakerId(G, 'fin');
  const set = (k, d, lo, hi) => { sfx('click'); setB({ ...b, [k]: Math.max(lo, Math.min(hi, b[k] + d)) }); };
  const Row = ({ k, label, eff, lo = -2, hi = 2, tax }) => <div class="brow"><span class="bl"><b>{label}</b><span class="muted small">{eff}</span></span><span class="step"><button class="btn small" onClick={() => set(k, -1, lo, hi)}>−</button><b>{tax ? ['Low', 'Standard', 'High'][b[k] + 1] : b[k] === 0 ? 'Baseline' : (b[k] > 0 ? '+' : '') + b[k]}</b><button class="btn small" onClick={() => set(k, 1, lo, hi)}>+</button></span></div>;
  const ok = () => { sfx('stamp'); act(g => { g.budget = { ...b }; E.addNews(g, f.bal >= 0 ? 'A budget that balances the books' : `Budget runs a deficit of ${money(-f.bal)} a session`, `Defence ${b.def >= 0 ? 'up' : 'down'}, welfare ${b.wel >= 0 ? 'protected' : 'trimmed'}, infrastructure ${b.inf > 0 ? 'boosted' : 'flat'}.`, 2); E.log(g, 'Budget presented.'); g.done.push(sc.id); }); close(); };
  return <div class="overlay"><div class="sheet budget">
    <div class="shead"><Portrait id={fin} /><div><div class="kicker">{sc.title}</div><h2>Finance Minister {CHARS[fin].n}</h2><p class="muted">"Every rupee you give one ministry is a rupee another will not forgive."</p></div></div>
    <div class="bcols"><div>
      <div class="kicker">Spending</div>
      {Object.entries(E.BUDGET).map(([k, [l, , eff]]) => <Row k={k} label={l} eff={eff} />)}
    </div><div>
      <div class="kicker">Taxes</div>
      <Row k="inc" label="Income tax" eff="Revenue, but the middle class pays" lo={-1} hi={1} tax />
      <Row k="corp" label="Corporate tax" eff="Revenue, but business and growth suffer" lo={-1} hi={1} tax />
      <div class="ledger"><div><span>Revenue per session</span><b>{money(f.rev)}</b></div><div><span>Spending per session</span><b>{money(f.spend)}</b></div><div class={f.bal < 0 ? 'bad' : 'good'}><span>Balance</span><b>{(f.bal >= 0 ? '+' : '−') + money(Math.abs(f.bal)).slice(1)}</b></div><div><span>Treasury now</span><b>{money(G.m.treas)}</b></div></div>
    </div></div>
    <div class="sfoot"><button class="btn primary" onClick={ok}>Present the budget</button></div>
  </div></div>;
}

/* ---------- state election ---------- */
function Poll({ G, sc, act, close }) {
  const st = sc.state, S = STATES[st];
  const [res, setRes] = useState(null);
  const sh = E.stateShares(G, st);
  const go = effort => {
    sfx('stamp');
    let out;
    act(g => {
      if (effort) E.applyFx(g, `pc-${effort}`);
      out = E.runStatePoll(g, st, effort);
      const w = PARTIES[out.win];
      E.addNews(g, out.win === out.before ? `${w.short} holds ${S.name}` : `${w.short} wins ${S.name}`, out.win === out.before ? `The incumbent ${w.name} was re-elected.` : `${PARTIES[out.before].short} loses power. The result shifts ${out.rsShift} Rajya Sabha seats.`, 4);
      E.log(g, `${S.name} election: ${w.name} ${out.win === out.before ? 'held' : 'won'} the state.`);
      g.done.push(sc.id);
    });
    setRes(out);
  };
  const Shares = ({ sh }) => <div class="shares">{Object.entries(sh).sort((a, b) => b[1] - a[1]).map(([p, v]) => <div class="srow"><span class="sw" style={{ background: PARTIES[p].col }} /><span>{PARTIES[p].short}</span><Bar v={v} max={60} col={PARTIES[p].col} /><b>{pct(v)}</b></div>)}</div>;
  return <div class="overlay"><div class="sheet">
    <div class="kicker">State assembly election</div><h2>{S.name} goes to the polls</h2>
    <p class="muted">{S.note} Ruled by the {PARTIES[G.gov[st]].name}. A change of government here moves Rajya Sabha seats.</p>
    {!res ? <><div class="kicker">Latest survey</div><Shares sh={sh} />
      <div class="mchoices">
        <button class="mchoice" disabled={G.m.pc < 2} onClick={() => go(2)}><b>Campaign hard</b><span class="muted small">Lead twenty rallies yourself. 2 political capital.</span></button>
        <button class="mchoice" disabled={G.m.pc < 1} onClick={() => go(1)}><b>A light campaign</b><span class="muted small">Two rallies and a roadshow. 1 political capital.</span></button>
        <button class="mchoice" onClick={() => go(0)}><b>Stay out of it</b><span class="muted small">Let the state unit fight alone.</span></button>
      </div></>
      : <><div class="result"><span class="sw big" style={{ background: PARTIES[res.win].col }} /><b>{PARTIES[res.win].name} {res.win === res.before ? 'holds' : 'wins'} {S.name}</b></div><Shares sh={res.sh} /><div class="sfoot"><button class="btn primary" onClick={close}>Back to the desk</button></div></>}
  </div></div>;
}

/* ---------- no-confidence, challenge, alliance ---------- */
const LEAD = { rdp: 'shekhawat', lm: 'ghosh', dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa' };
function NoConf({ G, sc, act, close }) {
  const [res, setRes] = useState(null);
  const [inds, setInds] = useState(0);
  const gs = E.govSeats(G) + inds;
  const cands = ['bnp', 'dsk', 'ksd', 'hpf', 'lm'].filter(p => !G.coalition.includes(p) && G.ls[p]);
  const willing = p => p === 'lm' ? (G.rel.ghosh || 0) > 15 : p in G.trust ? G.trust[p] >= 25 : (G.rel[LEAD[p]] || 0) >= -10;
  const bring = p => { sfx('stamp'); act(g => { E.applyFx(g, `pc-3`); g.coalition.push(p); if (p in g.trust) g.trust[p] = 45; E.applyFx(g, `@${LEAD[p]}+10 old-4`); E.log(g, `${PARTIES[p].name} joined the government.`); }); };
  const vote = () => {
    const win = gs >= MAJ;
    sfx(win ? 'pass' : 'fail'); sfx(win ? 'applause' : 'murmur');
    act(g => { E.applyFx(g, `treas-${inds * 0.05}`); g.done.push(sc.id); if (win) { E.addNews(g, 'Government survives no-confidence vote', `The motion was defeated. The government counted ${gs} votes.`, 5); E.applyFx(g, 'pc+1'); } else { g.flags.fell = 1; E.addNews(g, 'GOVERNMENT FALLS', `Kashyap loses the vote with ${gs} supporters. Avanti goes to early elections.`, 9); g.phase = 'campaign'; } });
    setRes(win);
    if (!win) close(); // the campaign takes over; do not leave a stale motion open behind it
  };
  return <div class="overlay"><div class="sheet">
    <div class="kicker">Lok Sabha · Urgent</div><h2>Motion of No-Confidence</h2>
    <p>The opposition has moved a <span class="term" onClick={() => openTerm('no-confidence')}>no-confidence</span> motion. You have {gs} certain votes. You need {MAJ}.</p>
    {res === null ? <><div class="mchoices">{cands.map(p => <button class="mchoice" disabled={!willing(p) || G.m.pc < 3} onClick={() => bring(p)}><b>Bring the {PARTIES[p].short} into government ({G.ls[p]} seats)</b><span class="muted small">{willing(p) ? 'Ministries and promises. 3 political capital.' : `${E.charName(LEAD[p])} will not take your calls.`}</span></button>)}
      <button class="mchoice" disabled={inds >= Math.min(20, G.ls.oth)} onClick={() => { sfx('coin'); setInds(inds + 5); }}><b>Win over five independents</b><span class="muted small">Funds for their constituencies. ₹0.25 L Cr each.</span></button></div>
      <div class="sfoot"><button class="btn primary" onClick={vote}>Face the vote</button></div></>
      : <><div class="result"><b>{res ? 'The motion is defeated. The government survives.' : 'The motion carries. Your government has fallen.'}</b></div><div class="sfoot"><button class="btn primary" onClick={close}>{res ? 'Back to the desk' : 'To the campaign'}</button></div></>}
  </div></div>;
}
function Challenge({ G, sc, act, close }) {
  const go = k => { sfx('stamp'); act(g => { g.flags.challenged = 1; g.done.push(sc.id); if (k === 'rally') E.applyFx(g, 'pc-3 old+12 ref+12 pop+12'); else if (k === 'deal') E.applyFx(g, 'old+22 ref-6 @dubey+20'); else { g.over = 'deposed'; g.phase = 'ending'; } }); close(); };
  return <div class="overlay"><div class="sheet"><div class="kicker">JPP Parliamentary Party · Urgent</div><h2>A Challenge in the Party</h2>
    <div class="row"><Portrait id="dubey" /><p>"The MPs are restless, Arvind-ji. Eighty of them have signed a letter. I can make the letter disappear, or I can deliver it."</p></div>
    <div class="mchoices"><button class="mchoice" disabled={G.m.pc < 3} onClick={() => go('rally')}><b>Rally the MPs yourself</b><span class="muted small">Every faction warms to you. 3 political capital.</span></button>
      <button class="mchoice" onClick={() => go('deal')}><b>Make a deal with Dubey</b><span class="muted small">The Old Guard is satisfied. The Reformists are not.</span></button>
      <button class="mchoice" onClick={() => go('resign')}><b>Resign as Prime Minister</b><span class="muted small">The game ends.</span></button></div></div></div>;
}
function Alliance({ G, sc, act, close }) {
  const opts = ['dsk', 'ksd', 'bnp', 'lm', 'hpf'];
  const willing = p => G.coalition.includes(p) ? (G.trust[p] ?? 50) >= 30 : p === 'lm' ? (G.rel.ghosh || 0) >= 15 : (G.rel[LEAD[p]] || 0) >= 10;
  const [sel, setSel] = useState(opts.filter(p => G.coalition.includes(p) && willing(p)));
  const ok = () => { sfx('stamp'); act(g => { g.alliance = sel; E.applyFx(g, `old-${sel.length}`); E.addNews(g, sel.length ? `JPP seals pre-poll pact with ${sel.map(p => PARTIES[p].short).join(', ')}` : 'JPP to go it alone', 'Seat-sharing talks ended late on Sunday night.', 3); g.done.push(sc.id); }); close(); };
  return <div class="overlay"><div class="sheet"><div class="kicker">Election strategy</div><h2>Partners for the Election</h2>
    <p class="muted">Allies transfer votes in their strongholds. Each one costs your own candidates some seats, and the Old Guard some patience.</p>
    <div class="mchoices">{opts.map(p => <button class={'mchoice ' + (sel.includes(p) ? 'sel' : '')} disabled={!willing(p)} onClick={() => { sfx('click'); setSel(sel.includes(p) ? sel.filter(x => x !== p) : [...sel, p]); }}><b><span class="sw" style={{ background: PARTIES[p].col }} /> {PARTIES[p].name}</b><span class="muted small">{willing(p) ? (sel.includes(p) ? 'In the alliance' : 'Willing to talk') : 'Not interested'}</span></button>)}</div>
    <div class="sfoot"><button class="btn primary" onClick={ok}>Announce the alliance</button></div></div></div>;
}

/* ---------- parliament ---------- */
function Parliament({ G, act, openVote }) {
  const [house, setHouse] = useState('ls');
  const seats = house === 'ls' ? G.ls : G.rs;
  const total = Object.values(seats).reduce((a, b) => a + b, 0);
  const av = E.available(G);
  const ord = [...G.coalition, ...PORDER.filter(p => !G.coalition.includes(p) && p !== 'rdp'), 'rdp'];
  const govN = (house === 'ls' ? G.coalition : [...G.coalition, 'nom']).reduce((a, p) => a + (seats[p] || 0), 0);
  return <div class="parl">
    <div class="pleft">
      <div class="seg"><button class={house === 'ls' ? 'on' : ''} onClick={() => setHouse('ls')}>Lok Sabha</button>{!G.flags.rs_abolished && <button class={house === 'rs' ? 'on' : ''} onClick={() => setHouse('rs')}>Rajya Sabha</button>}</div>
      <Hemicycle seats={seats} order={ord} total={total} colors={Object.fromEntries(Object.entries(PARTIES).map(([k, v]) => [k, v.col]))} majority={`${govN} / ${Math.floor(total / 2) + 1}`} />
      <div class="legend">{ord.filter(p => seats[p]).map(p => <span><i style={{ background: PARTIES[p].col }} />{PARTIES[p].short} {seats[p]}{G.coalition.includes(p) ? '*' : ''}</span>)}</div>
      <p class="muted small">* Governing coalition. {house === 'rs' ? 'The Rajya Sabha can block ordinary bills, but not money bills.' : 'A simple majority passes a bill. Amendments need two-thirds.'}</p>
    </div>
    <div class="pright">
      <div class="kicker">On the table · {G.slots} slot{G.slots === 1 ? '' : 's'} left this session</div>
      <div class="bills">{av.map(b => <div class="bill"><div><b>{b.t}</b><span class="tags">{b.amend ? <span class="tag a">Amendment</span> : <span class="tag">{b.min}</span>}{!!b.money && <span class="tag m">Money bill</span>}{!!b.fed && <span class="tag">Needs states</span>}{b.basic ? <span class="tag a">Court risk</span> : null}</span><p>{b.d}</p><Hints fx={b.fx} /></div>
        <button class="btn small" disabled={!G.slots || G.m.pc < 1 || G.failed.includes(b.id + G.turn)} onClick={() => { sfx('page'); openVote(b); }}>Introduce</button></div>)}</div>
      {(G.laws.length + G.amends.length) > 0 && <><div class="kicker">Statute book</div><div class="statute">{[...G.amends, ...G.laws].map(id => <span>{E.billById(id).t}</span>)}</div></>}
    </div>
  </div>;
}

function Vote({ G, bill, act, close }) {
  const [deals, setDeals] = useState({});
  const [stage, setStage] = useState('lobby');
  const [res, setRes] = useState({});
  const lsT = E.tally(G, bill, 'ls', deals);
  const spendPC = n => act(g => E.applyFx(g, `pc-${n}`));
  const persuade = (p, how) => { sfx('click'); if (how === 'pc') spendPC(2); else act(g => E.applyFx(g, 'treas-0.3')); setDeals({ ...deals, [p]: (deals[p] || 0) + 1 }); };
  const finish = (ok, note) => {
    act(g => {
      g.slots--; E.applyFx(g, 'pc-1');
      if (ok) { E.enact(g, bill, deals.amended); E.addNews(g, `${bill.t.replace(/ (Bill|Amendment)$/, '')} ${bill.amend ? 'amendment' : 'bill'} passed`, `${bill.d} ${note}`, bill.amend ? 5 : 3); E.log(g, `Passed: ${bill.t}`); }
      else { g.failed.push(bill.id + g.turn); E.applyFx(g, 'pc-1'); E.addNews(g, `Defeat for government on ${bill.t.replace(/ (Bill|Amendment)$/, '')}`, note, 3); E.log(g, `Failed: ${bill.t}`); }
    });
  };
  const callVote = () => {
    const ls = E.tally(G, bill, 'ls', deals);
    const r = { ls };
    if (!ls.pass) { sfx('fail'); setRes(r); setStage('done'); finish(false, `The Lok Sabha rejected it, ${ls.ay} to ${ls.no}.`); return; }
    if (bill.money) { sfx('pass'); setRes(r); setStage('done'); finish(true, `Passed ${ls.ay} to ${ls.no}. As a money bill it needs nothing more.`); return; }
    const rs = E.tally(G, bill, 'rs', deals); r.rs = rs;
    if (!rs.pass) { sfx('fail'); setRes(r); setStage(bill.amend ? 'done' : 'joint'); if (bill.amend) finish(false, `The Rajya Sabha blocked it, ${rs.ay} to ${rs.no}.`); return; }
    afterHouses(r);
  };
  const afterHouses = r => {
    if (bill.fed) { r.rat = E.ratify(G, bill); if (!r.rat.ok) { sfx('fail'); setRes(r); setStage('done'); finish(false, `Only ${r.rat.yes.length} of 13 states ratified it.`); return; } }
    if (bill.basic) { const risk = E.courtRisk(G, bill); const roll = (Math.sin(G.seed * 13 + G.turn * 7 + bill.id.length) + 1) / 2; r.court = roll < risk ? 'struck' : 'upheld'; if (r.court === 'struck') { sfx('fail'); setRes(r); setStage('done'); act(g => E.applyFx(g, '@cj-10')); finish(false, 'The Supreme Court struck it down as a violation of the basic structure of the Constitution.'); return; } }
    sfx('pass'); setRes(r); setStage('done'); finish(true, `Passed by both Houses${r.rat ? `, ratified by ${r.rat.yes.length} states` : ''}${r.court ? ', and upheld by the Supreme Court' : ''}.`);
  };
  const joint = () => { act(g => E.applyFx(g, 'pc-2')); const j = E.tally(G, bill, 'joint', deals); const r = { ...res, joint: j }; if (!j.pass) { sfx('fail'); setRes(r); setStage('done'); finish(false, `Defeated at a joint sitting, ${j.ay} to ${j.no}.`); return; } afterHouses(r); };
  const pos = { for: 'For', against: 'Against', abstain: 'Undecided', split: 'Split', rebels: 'Some rebels' };
  const Tally = ({ t, label }) => <div class="tally"><div class="tl"><b>{label}</b><span>Ayes {t.ay} · Noes {t.no} · Abstain {t.ab}</span><span class={t.pass ? 'good' : 'bad'}>{t.pass ? 'Carried' : 'Lost'}</span></div><div class="tbar"><i class="ay" style={{ width: t.ay / t.total * 100 + '%' }} /><i class="no" style={{ width: t.no / t.total * 100 + '%' }} /><span class="need" style={{ left: Math.min(100, t.need / t.total * 100) + '%' }} /></div></div>;
  const rsT = E.tally(G, bill, 'rs', deals);
  return <div class="overlay"><div class="sheet wide vote">
    <div class="shead"><div><div class="kicker">{bill.amend ? 'Constitutional amendment' : bill.money ? 'Money bill' : 'Bill'} · {bill.amend ? 'Constitution of Avanti' : bill.min || 'Law'}</div><h2>{bill.t}</h2><p>{bill.d} <Hints fx={bill.fx} /></p></div></div>
    {stage === 'lobby' && <>
      <table class="ptable"><thead><tr><th>Party</th><th>Lok Sabha</th>{!rsT.skip && <th>Rajya Sabha</th>}<th>Position</th><th>Persuade</th></tr></thead><tbody>
        {lsT.rows.filter(r => r.p !== 'nom').map(r => { const rr = rsT.rows.find(x => x.p === r.p); const can = !['jpp', 'nom'].includes(r.p) && r.pos !== 'for'; return <tr><td><span class="sw" style={{ background: PARTIES[r.p].col }} />{PARTIES[r.p].short}</td><td>{r.n}</td>{!rsT.skip && <td>{rr?.n || 0}</td>}<td class={'pos ' + r.pos}>{pos[r.pos]}{r.p === 'jpp' && r.c ? ` (${r.c})` : ''}</td>
          <td>{can && <span class="pbtns"><button class="btn small" disabled={G.m.pc < 2} onClick={() => persuade(r.p, 'pc')}>A favour (2)</button>{r.p !== 'rdp' && <button class="btn small" onClick={() => persuade(r.p, 'money')}>{r.p === 'oth' ? 'Funds' : 'State funds'} ₹0.3</button>}</span>}
            {r.p === 'jpp' && <button class="btn small" disabled={deals.whip || G.m.pc < 1} onClick={() => { spendPC(1); setDeals({ ...deals, whip: 1 }); sfx('click'); }}>{deals.whip ? 'Whip issued' : 'Three-line whip (1)'}</button>}</td></tr>; })}
      </tbody></table>
      <Tally t={lsT} label="Lok Sabha forecast" />{!bill.money && !rsT.skip && <Tally t={rsT} label="Rajya Sabha forecast" />}
      <div class="sfoot"><button class="btn ghost" onClick={close}>Withdraw</button><button class="btn" disabled={deals.amended} onClick={() => { sfx('click'); setDeals({ ...deals, amended: 1 }); }}>{deals.amended ? 'Bill watered down' : 'Water down the bill'}</button><button class="btn primary" disabled={G.m.pc < 1} onClick={callVote}>{G.m.pc < 1 ? 'No capital left to call a vote' : 'Call the vote'}</button></div>
    </>}
    {stage !== 'lobby' && <div class="results">
      {res.ls && <Tally t={res.ls} label="Lok Sabha" />}
      {res.rs && !res.rs.skip && <Tally t={res.rs} label="Rajya Sabha" />}
      {res.joint && <Tally t={res.joint} label="Joint sitting" />}
      {res.rat && <p><b>States:</b> {res.rat.yes.length} of 13 ratified{res.rat.ok ? '.' : ', not enough.'}</p>}
      {res.court && <p><b>Supreme Court:</b> {res.court === 'upheld' ? 'The amendment is upheld.' : 'Struck down. It violates the basic structure.'}</p>}
      {stage === 'joint' && <p>The Rajya Sabha has blocked the bill. You can ask the President to summon a <span class="term" onClick={() => openTerm('joint sitting')}>joint sitting</span>.</p>}
      <div class="sfoot">{stage === 'joint' ? <><button class="btn ghost" onClick={() => { setStage('done'); finish(false, `The Rajya Sabha blocked it, ${res.rs.ay} to ${res.rs.no}.`); }}>Let it die</button><button class="btn primary" disabled={G.m.pc < 2} onClick={joint}>Joint sitting (2 capital)</button></> : <button class="btn primary" onClick={close}>Back to Parliament</button>}</div>
    </div>}
  </div></div>;
}

/* ---------- cabinet tab ---------- */
function CabinetTab({ G }) {
  const people = Object.keys(G.rel).filter(k => CHARS[k]);
  const Rel = v => v > 30 ? 'Warm' : v > 5 ? 'Cordial' : v > -15 ? 'Cool' : v > -40 ? 'Hostile' : 'Enemy';
  return <div class="cabtab">
    <div class="kicker">Council of Ministers</div>
    <div class="mins">{Object.entries(MINISTRIES).map(([k, m]) => { const id = G.cabinet[k]; return <div class="minc">{id ? <Portrait id={id} /> : <div class="portrait empty" />}<b>{id ? CHARS[id].n : 'Vacant'}</b><span>{m.name}</span></div>; })}</div>
    <div class="cols2">
      <div><div class="kicker">Coalition</div>{['dsk', 'ksd'].map(p => <div class="mrow"><span>{PARTIES[p].short} {G.coalition.includes(p) ? 'trust' : '(left government)'}</span><Bar v={G.trust[p]} col={PARTIES[p].col} /><b>{Math.round(G.trust[p])}</b></div>)}<p class="muted small">Below 20, a partner walks out.</p></div>
      <div><div class="kicker">JPP factions</div>{Object.entries(FACTIONS).map(([k, [n]]) => <div class="mrow"><span>{n}</span><Bar v={G.fac[k]} /><b>{Math.round(G.fac[k])}</b></div>)}<p class="muted small">If all three sour, the party turns on you.</p></div>
    </div>
    <div class="kicker">Dossiers</div>
    <div class="people">{Object.keys(CHARS).filter(k => !Object.values(G.cabinet).includes(k)).map(k => <div class="person" title={CHARS[k].bio}><Portrait id={k} /><span><b>{CHARS[k].n}</b><span>{CHARS[k].r}</span>{k in G.rel && <span class={G.rel[k] < -15 ? 'bad' : G.rel[k] > 5 ? 'good' : ''}>{Rel(G.rel[k])}</span>}</span></div>)}</div>
  </div>;
}

/* ---------- nation tab ---------- */
function Nation({ G, act }) {
  const [sel, setSel] = useState('mad');
  const S = STATES[sel], sh = E.stateShares(G, sel);
  const next = Object.entries(STATE_POLLS).find(([t, l]) => l.includes(sel) && +t >= G.turn);
  const SP = MODS.find(m => m.statePanel)?.statePanel; // state profile and live issues (states_ui.jsx)
  return <div class="nation">
    <div class="gov-wrap"><svg viewBox="40 0 940 990" class="map">
      <path d={COAST} fill="#1b1d20" stroke="#3a3830" stroke-width="6" />
      {SORDER.filter(s => MAP[s]).map(s => <path d={MAP[s]} fill={PARTIES[G.gov[s]].col} stroke={sel === s ? '#f2e2b8' : '#0e0f11'} stroke-width={sel === s ? 8 : 3} onClick={() => { sfx('click'); setSel(s); }} class="st" />)}
      {SORDER.filter(s => MAP[s] && s === sel).map(s => <path d={MAP[s]} fill="none" stroke="#f2e2b8" stroke-width="8" pointer-events="none" />)}
      <circle cx="350" cy="250" r="20" fill={PARTIES[G.gov.ind].col} stroke={sel === 'ind' ? '#f2e2b8' : '#0e0f11'} stroke-width={sel === 'ind' ? 7 : 3} onClick={() => setSel('ind')} class="st" />
      {SORDER.filter(s => LABEL[s]).map(s => <text x={LABEL[s][0]} y={LABEL[s][1]} class="mlabel">{STATES[s].name}</text>)}
    </svg>
    <div class="legend gov-leg"><span class="muted">Governing party</span>{PORDER.filter(p => SORDER.some(s => G.gov[s] === p)).map(p => <span><i style={{ background: PARTIES[p].col }} />{PARTIES[p].short} {SORDER.filter(s => G.gov[s] === p).length}</span>)}</div></div>
    <div class="sinfo">
      {SP ? h(SP, { G, st: sel, setSel }) : <>
      <div class="kicker">State</div><h2>{S.name}</h2><p class="muted">{S.note}</p>
      <div class="mrow"><span>Lok Sabha seats</span><b>{S.ls}</b></div>
      <div class="mrow"><span>Governed by</span><b>{PARTIES[G.gov[sel]].name}</b></div>
      <div class="mrow"><span>Next state election</span><b>{next ? turnInfo(+next[0]).label : 'None this term'}</b></div>
      <div class="kicker">If the vote were today</div>
      {Object.entries(sh).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([p, v]) => <div class="mrow"><span>{PARTIES[p].short}</span><Bar v={v} max={60} col={PARTIES[p].col} /><b>{pct(v)}</b></div>)}
      {sel === 'him' && <div class="mrow"><span>Unrest</span><Bar v={G.m.him} col="#b05a50" /><b>{Math.round(G.m.him)}</b></div>}
      {MODS.filter(m => m.nationPanel).map(m => h(m.nationPanel, { G, act, st: sel }))}</>}
      <div class="kicker">Abroad</div>
      {Object.entries(FOREIGN).map(([k, [n]]) => <div class="mrow"><span>{n}</span><b class={G.foreign[k] < -20 ? 'bad' : G.foreign[k] > 20 ? 'good' : ''}>{G.foreign[k] > 40 ? 'Ally' : G.foreign[k] > 10 ? 'Friendly' : G.foreign[k] > -20 ? 'Wary' : G.foreign[k] > -50 ? 'Hostile' : 'Enemy'}</b></div>)}
    </div>
  </div>;
}

/* ---------- economy tab ---------- */
function Chart({ data, k, label, unit = '' }) {
  const v = data.map(d => d[k]); if (v.length < 2) v.unshift(v[0]);
  const lo = Math.min(...v) - 1, hi = Math.max(...v) + 1;
  const pts = v.map((x, i) => `${i / (v.length - 1) * 200},${60 - (x - lo) / (hi - lo) * 56}`).join(' ');
  return <div class="chart"><span>{label}</span><b>{v[v.length - 1]}{unit}</b><svg viewBox="0 -2 200 64" preserveAspectRatio="none"><polyline points={pts} fill="none" stroke="#d6a656" stroke-width="2" vector-effect="non-scaling-stroke" /></svg></div>;
}
function Econ({ G }) {
  const f = E.fiscal(G);
  const hist = [...G.hist];
  return <div class="econ">
    <div class="charts"><Chart data={hist} k="appr" label="Approval" unit="%" /><Chart data={hist} k="gdp" label="Growth" unit="%" /><Chart data={hist} k="inf" label="Inflation" unit="%" /><Chart data={hist} k="unemp" label="Unemployment" unit="%" /></div>
    <div class="cols3">
      <div><div class="kicker">Public approval</div>{Object.entries(BLOCS).map(([k, [n]]) => <div class="mrow"><span>{n}</span><Bar v={G.blocs[k]} /><b>{pct(G.blocs[k])}</b></div>)}</div>
      <div><div class="kicker">Treasury</div><div class="mrow"><span>Reserves</span><b>{money(G.m.treas)}</b></div><div class="mrow"><span>Revenue / session</span><b>{money(f.rev)}</b></div><div class="mrow"><span>Spending / session</span><b>{money(f.spend)}</b></div><div class="mrow"><span>Balance</span><b class={f.bal < 0 ? 'bad' : 'good'}>{f.bal >= 0 ? '+' : ''}{f.bal}</b></div><p class="muted small">The budget can only be changed in Budget sessions.</p></div>
      <div><div class="kicker">The Republic</div><div class="mrow"><span>Stability</span><Bar v={G.m.stab} /><b>{Math.round(G.m.stab)}</b></div><div class="mrow"><span>Freedom</span><Bar v={G.m.free} /><b>{Math.round(G.m.free)}</b></div><div class="mrow"><span>Himavat unrest</span><Bar v={G.m.him} col="#b05a50" /><b>{Math.round(G.m.him)}</b></div></div>
    </div>
  </div>;
}

/* ---------- newspaper ---------- */
function Paper({ p, onClose, label = 'To the desk' }) {
  // the front page is printed from the game's facts at once; the AI's sharper headlines replace it when they arrive
  const [ai, setAi] = useState(p.ai || null);
  useEffect(() => sfx('rustle'), [p]);
  useEffect(() => {
    setAi(p.ai || null);
    if (p.ai) return;
    const HF = MODS.find(m => m.herald)?.herald;
    let live = true;
    const pr = HF && HF(p);
    if (pr) pr.then(x => { if (live && x) setAi(x); });
    return () => { live = false; };
  }, [p]);
  const lead = ai?.lead || p.lead;
  const items = [...p.items.map((it, i) => ai?.items?.[i] || it), ...(ai?.extra || [])];
  return <div class="overlay paperov"><div class={'newspaper' + (ai ? ' late' : '')}>
    <div class="mast"><span>{p.date}</span><h1>The Avanti Herald</h1><span>{ai ? 'Late edition' : 'Indrapur'} · ₹5</span></div>
    <div class="lead"><h2>{lead.h}</h2><p>{lead.l}</p></div>
    <div class="ncols">{items.map(it => <div class="story"><h3>{it.h}</h3><p>{it.l}</p></div>)}</div>
    <div class="nfoot"><span>Approval {pct(p.stats.appr)}</span><span>Growth {p.stats.gdp}%</span><span>Inflation {p.stats.inf}%</span><button class="btn primary" onClick={() => { sfx('page'); onClose(); }}>{label}</button></div>
  </div></div>;
}
function Herald({ G, show }) {
  return <div class="herald"><div class="kicker">Archive of the Avanti Herald</div><div class="papers">{[...G.papers].reverse().map(p => <button class="pthumb" onClick={() => show(p)}><span>{p.date}</span><b>{(p.ai?.lead || p.lead).h}</b></button>)}</div></div>;
}
function Archive({ G }) {
  return <div class="archive cols2">
    <div><div class="kicker">Chronicle</div><div class="chron">{[...G.log].reverse().map(l => <p><span class="muted">{turnInfo(Math.min(l.t, 75)).label}</span> {l.s}</p>)}</div></div>
    <div><div class="kicker">Terms</div>{Object.entries(CODEX).map(([k, v]) => <p class="cdx"><b>{k}</b> {v}</p>)}</div>
  </div>;
}

/* ---------- campaign, results, ending ---------- */
function Campaign({ G, act, done }) {
  const [focus, setFocus] = useState([]);
  const [debate, setDebate] = useState(null);
  const pcLeft = G.m.pc - focus.length;
  const proj = E.projectLS(G, { general: true, campaign: Object.fromEntries(focus.map(s => [s, 1.5])) });
  const go = extend => {
    sfx('stamp');
    if (extend) { act(g => { g.over = 'dictator'; g.phase = 'ending'; }); return; }
    const camp = Object.fromEntries(focus.map(s => [s, 1.5]));
    const d = debate === 'attack' ? 0.4 : debate === 'record' ? (E.approval(G) > 50 ? 0.7 : -0.7) : debate === 'vision' ? 0.3 : -0.4;
    for (const s of SORDER) camp[s] = (camp[s] || 0) + d;
    act(g => { E.applyFx(g, `pc-${focus.length}`); g.final = E.generalElection(g, camp); g.phase = 'results'; });
  };
  return <div class="campaign"><SceneBg bg="street" /><div class="cpanel">
    <div class="kicker">{G.flags.fell ? 'Snap general election' : 'General election 2035'}</div><h2>The Campaign</h2>
    <p class="muted">Choose where to spend your last political capital. Each state you visit costs 1. Projected seats update as you plan.</p>
    <div class="cstates">{SORDER.map(s => <button class={'cst ' + (focus.includes(s) ? 'sel' : '')} disabled={!focus.includes(s) && pcLeft <= 0} onClick={() => { sfx('click'); setFocus(focus.includes(s) ? focus.filter(x => x !== s) : [...focus, s]); }}><b>{STATES[s].name}</b><span>{STATES[s].ls} seats · JPP {proj.by[s].jpp || 0}</span></button>)}</div>
    <div class="kicker">The televised debate with Shekhawat</div>
    <div class="dchoices">{[['record', 'Defend your record'], ['vision', 'Sell a vision'], ['attack', 'Go on the attack'], ['skip', 'Skip the debate']].map(([k, l]) => <button class={'mchoice ' + (debate === k ? 'sel' : '')} onClick={() => { sfx('click'); setDebate(k); }}><b>{l}</b></button>)}</div>
    <div class="cfoot"><span>Projection: JPP <b>{proj.tot.jpp}</b> · RDP <b>{proj.tot.rdp}</b> · {MAJ} for a majority</span>
      {G.flags.emergency && <button class="btn" onClick={() => go(true)}>Extend the Emergency. Postpone the election.</button>}
      <button class="btn primary" disabled={!debate} onClick={() => go(false)}>Go to the polls</button></div>
  </div></div>;
}
function Results({ G, act }) {
  const r = G.final;
  const ord = ['jpp', ...r.allies.filter(p => p !== 'jpp'), ...r.joined, ...PORDER.filter(p => p !== 'jpp' && !r.allies.includes(p) && !r.joined.includes(p) && p !== 'nom')];
  return <div class="overlay"><div class="sheet wide resultsheet">
    <div class="kicker">Counting day</div><h2>{r.outcome === 'majority' ? 'The JPP wins a majority' : r.outcome === 'coalition' ? 'A hung House, and you have the numbers' : 'The JPP is defeated'}</h2>{r.note && <p class="lede">{r.note}</p>}
    <div class="row"><Hemicycle seats={r.tot} order={ord} total={543} colors={Object.fromEntries(Object.entries(PARTIES).map(([k, v]) => [k, v.col]))} majority={`${r.gov} / ${MAJ}`} w={320} />
      <div class="legend col">{ord.filter(p => r.tot[p]).map(p => <span><i style={{ background: PARTIES[p].col }} />{PARTIES[p].name} <b>{r.tot[p]}</b></span>)}{r.joined.length > 0 && <p class="muted small">Joined after the count: {r.joined.map(p => PARTIES[p].short).join(', ')}</p>}</div></div>
    <div class="sfoot"><button class="btn primary" onClick={() => { sfx('bell'); act(g => { g.phase = 'ending'; }); }}>Epilogue</button></div>
  </div></div>;
}
function Ending({ G, restart }) {
  const res = G.final || { outcome: 'none', tot: {} };
  const e = E.ending(G, res);
  return <div class="ending"><SceneBg bg={G.over === 'dictator' ? 'night' : res.outcome === 'defeat' ? 'home' : 'hall'} /><div class="epanel">
    <div class="kicker">Epilogue</div><h1>{e.title}</h1><p class="lede">{e.sub}</p>
    {e.lines.map(l => <p>{l}</p>)}
    <div class="sfoot"><button class="btn primary" onClick={restart}>Play again</button></div>
  </div></div>;
}

/* ---------- title & app ---------- */
function Title({ start, cont, hasSave }) {
  const [snd, setSnd] = useState(soundOn());
  const fs = () => { const d = document.documentElement; (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d)?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); };
  return <div class="title"><SceneBg bg="hall" /><div class="tpanel">
    <div class="kicker">The Republic of Avanti · 2030</div>
    <h1>Mandate</h1>
    <p>You are Arvind Kashyap, the compromise candidate, sworn in at the head of a fragile coalition. Five years. Fifteen sessions of Parliament. Then the people decide.</p>
    <div class="tbtns">{hasSave && <button class="btn primary" onClick={cont}>Continue</button>}<button class={'btn ' + (hasSave ? '' : 'primary')} onClick={start}>New game</button>
      {document.fullscreenEnabled && matchMedia('(pointer:coarse)').matches && <button class="btn ghost" onClick={fs}>Fullscreen</button>}
      <button class="btn ghost" onClick={() => { setSound(!snd); setSnd(!snd); }}>Sound: {snd ? 'on' : 'off'}</button><MusicCtl cls="btn ghost" /></div>
    <p class="muted small">A work of fiction. Avanti, its parties and its people are invented.</p>
  </div></div>;
}

export function App() {
  const [G, setG] = useState(null);
  const [, bump] = useState(0);
  const [tab, setTab] = useState('desk');
  const [scene, setScene] = useState(null);
  const [vote, setVote] = useState(null);
  const [paper, setPaper] = useState(null);
  const [menu, setMenu] = useState(false);
  if (DEBUG) { window.__G = G; window.__E = E; window.__act = fn => act(fn); window.__react = showReaction; }
  useEffect(() => setBase(pickMood(G, { scene, vote, paper, tab })));
  useEffect(() => { if (G && G.turn > 1 && G.phase === 'desk') sfx('chime'); }, [G?.turn]);
  const act = fn => { setG(g => { fn(g); E.save(g); return g; }); bump(x => x + 1); };
  const start = () => { sfx('bell'); const g = E.newGame(); E.save(g); setG(g); setTab('desk'); };
  const cont = () => { sfx('page'); setG(E.load()); setTab('desk'); };
  if (!G) return <><Title start={start} cont={cont} hasSave={!!E.load()} /><Rotate /></>;
  if (G.phase === 'ending') return <><Ending G={G} restart={() => { E.wipe(); setG(null); }} /><Rotate /></>;
  const ph = MODS.find(m => m.phases?.[G.phase])?.phases[G.phase];
  if (ph) return <>{h(ph, { G, act })}<Codex /><ReactPop G={G} /><Rotate /></>;
  if (G.phase === 'campaign') return <><Campaign G={G} act={act} /><Codex /><ReactPop G={G} /><Rotate /></>;
  if (G.phase === 'results') return <><Results G={G} act={act} /><Rotate /></>;
  const close = () => setScene(null);
  const sc = scene;
  const modTabs = MODS.flatMap(m => m.tabs || []);
  const tabs = TABS.filter(([k]) => !modTabs.some(t => t.id === k) || true).map(([k, l]) => { const o = modTabs.find(t => t.id === k); return [k, o ? o.label : l]; });
  for (const t of modTabs) if (!tabs.some(([k]) => k === t.id)) { const i = tabs.findIndex(([k]) => k === (t.before || 'herald')); tabs.splice(i < 0 ? tabs.length : i, 0, [t.id, t.label]); }
  const mt = modTabs.find(t => t.id === tab);
  const view = mt ? h(mt.Comp, { G, act, setScene }) : { desk: <Desk G={G} act={act} open={setScene} />, parl: <Parliament G={G} act={act} openVote={setVote} />, cab: <CabinetTab G={G} />, nation: <Nation G={G} act={act} />, econ: <Econ G={G} />, herald: <Herald G={G} show={setPaper} />, archive: <Archive G={G} /> }[tab];
  const MK = sc && MODS.find(m => m.kinds?.[sc.kind])?.kinds[sc.kind];
  const pend = E.pending(G).length;
  return <div class="game">
    <TopBar G={G} onMenu={() => setMenu(true)} />
    <div class="main"><nav class="nav">{tabs.map(([k, l]) => <button class={tab === k ? 'on' : ''} onClick={() => { sfx('click'); setTab(k); }}>{l}{k === 'desk' && pend ? <i>{pend}</i> : null}</button>)}</nav><section class="view">{view}</section></div>
    {sc && (MK ? h(MK, { G, sc, act, close }) : sc.kind === 'story' ? <Dialogue G={G} sc={sc} act={act} close={close} /> : sc.kind === 'memo' ? <Memo G={G} sc={sc} act={act} close={close} /> : sc.kind === 'cabinet' ? <Cabinet G={G} sc={sc} act={act} close={close} /> : sc.kind === 'budget' ? <Budget G={G} sc={sc} act={act} close={close} /> : sc.kind === 'poll' ? <Poll G={G} sc={sc} act={act} close={close} /> : sc.kind === 'noconf' ? <NoConf G={G} sc={sc} act={act} close={close} /> : sc.kind === 'challenge' ? <Challenge G={G} sc={sc} act={act} close={close} /> : sc.kind === 'alliance' ? <Alliance G={G} sc={sc} act={act} close={close} /> : null)}
    {vote && <Vote G={G} bill={vote} act={act} close={() => setVote(null)} />}
    {G.phase === 'paper' && <Paper p={G.papers[G.papers.length - 1]} onClose={() => { setTab('desk'); act(g => { g.phase = 'desk'; }); }} />}
    {paper && <Paper p={paper} onClose={() => setPaper(null)} label="Close" />}
    {menu && <div class="overlay" onClick={() => setMenu(false)}><div class="sheet small" onClick={e => e.stopPropagation()}><h2>Menu</h2><div class="mchoices"><button class="mchoice" onClick={() => setMenu(false)}><b>Resume</b></button><button class="mchoice" onClick={() => { setSound(!soundOn()); bump(x => x + 1); }}><b>Sound: {soundOn() ? 'on' : 'off'}</b></button><MusicCtl cls="mchoice" /><button class="mchoice" onClick={() => { setMenu(false); setG(null); }}><b>Save and quit to title</b></button></div></div></div>}
    <Codex /><ReactPop G={G} /><Rotate />
  </div>;
}
// Music on/off and its volume (the title screen and the in-game menu)
function MusicCtl({ cls }) {
  const [, r] = useState(0);
  return <><button class={cls} onClick={() => { setMusic(!musicOn()); r(x => x + 1); }}>{cls === 'mchoice' ? <b>Music: {musicOn() ? 'on' : 'off'}</b> : `Music: ${musicOn() ? 'on' : 'off'}`}</button>
    {musicOn() && <label class="mvol"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" value={musicVol()} onInput={e => { setMusicVol(+e.currentTarget.value); r(x => x + 1); }} /></label>}</>;
}
function Rotate() { return <div class="rotate"><div><b>Turn your phone sideways</b><p>Mandate is played in landscape.</p></div></div>; }
