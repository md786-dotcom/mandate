import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { register } from './registry.js';
import { PARTIES, CHARS, turnInfo } from './world.js';
import { Rich, Hints, Bar, pct, money, Portrait, E, sfx, reLines, useReveal, Line, Typing } from './ui.jsx';
import { Division } from './parl_ui.jsx';
import * as AC from './accord.js';
import css from './accord.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const nm = id => CHARS[id]?.n || id;
const last = id => (CHARS[id]?.n || id).replace(/^(Gen\. |Justice \(retd\) |Ambassador )/, '').split(' ').slice(-1)[0];
const chief = G => G.mil?.chief || 'grewal';
const L = (G, sp, text) => ({ sp: sp ? E.speakerId(G, sp) : null, text });
const signed = v => (v >= 0 ? '+' : '') + v;

/* ---------- the ridge: the process as a climb ---------- */
const RP = [[0, 62], [30, 55], [55, 58], [90, 45], [118, 50], [150, 39], [175, 43], [210, 32], [240, 36], [270, 26], [300, 30], [335, 20], [360, 24], [395, 15], [425, 19], [465, 10], [495, 13], [540, 5], [570, 8], [600, 2]];
const yAt = x => { for (let i = 1; i < RP.length; i++) if (x <= RP[i][0]) { const [x0, y0] = RP[i - 1], [x1, y1] = RP[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return 2; };
const CAMPS = [55, 150, 240, 335, 425, 495];
const pts = arr => arr.map(p => p.join(',')).join(' ');
const RIDGE_T = ['Channel', 'Ceasefire', 'Talks', 'Framework', 'Ratify', 'Implement'];
export function Ridge({ G, big, mini }) {
  const A = G.accord, st = A.stage;
  const idx = AC.ACTIVE.indexOf(st);
  const fail = ['collapsed', 'walked', 'closed'].includes(st);
  const lastIdx = fail && A.last ? AC.ACTIVE.indexOf(A.last.stage) : -1;
  const cur = st === 'done' ? 6 : idx >= 0 ? idx : fail ? lastIdx : -1;
  const reach = cur < 0 ? 0 : cur >= 6 ? 600 : CAMPS[cur];
  const climbed = RP.filter(p => p[0] <= reach).concat(reach ? [[reach, yAt(reach)]] : []);
  return <svg class={'ridge' + (big ? ' big' : '') + (mini ? ' mini' : '')} viewBox="0 0 600 82" preserveAspectRatio="xMidYMid meet" aria-label="Progress of the Himavat process">
    <polygon points={pts([[0, 70], [60, 52], [130, 60], [220, 30], [300, 44], [380, 16], [450, 30], [520, 8], [600, 20], [600, 82], [0, 82]])} fill="#141518" />
    <polygon points={pts([...RP, [600, 82], [0, 82]])} fill="url(#accsnow)" />
    <defs><linearGradient id="accsnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26272b" /><stop offset=".7" stop-color="#111214" /></linearGradient></defs>
    <polyline points={pts(RP)} fill="none" stroke="#3d3b35" stroke-width="1.6" />
    {climbed.length > 1 && <polyline points={pts(climbed)} fill="none" stroke={fail ? '#8a5a50' : 'var(--accent)'} stroke-width="2.2" />}
    {AC.STAGES.map(([k, t], i) => {
      const x = CAMPS[i], y = yAt(x);
      const s = fail ? (i < lastIdx ? 'did' : i === lastIdx ? 'fell' : '') : i < cur ? 'did' : i === cur ? 'now' : '';
      return <g class={'camp ' + s}>
        <line x1={x} y1={y + 5} x2={x} y2="70" stroke="#2a2925" stroke-dasharray="2 3" />
        {s === 'now' && <circle cx={x} cy={y} r="8" fill="none" stroke="var(--accent)" stroke-opacity=".45" />}
        <circle cx={x} cy={y} r="4.2" />
        {(!mini || s === 'now' || s === 'fell') && <text x={x} y="80" text-anchor="middle">{RIDGE_T[i]}</text>}
      </g>;
    })}
    <g class={'camp summit ' + (st === 'done' ? 'now' : '')}><circle cx="590" cy={yAt(590)} r="3.6" />{(!mini || st === 'done') && <text x="598" y="80" text-anchor="end">Peace</text>}</g>
  </svg>;
}
function Meter({ label, v, sub, col, word }) {
  return <div class="accm"><span>{label}</span><b>{word ?? Math.round(v)}</b>{v != null && <Bar v={v} col={col} />}{sub && <em>{sub}</em>}</div>;
}
const cfWord = A => ({ none: 'None', holding: 'Holding', strained: 'Strained', broken: 'Broken' })[A.cfs];
export function Meters({ G }) {
  const A = G.accord;
  return <div class="accms">
    <Meter label="HPF trust" v={A.trust} col={A.trust >= 50 ? 'var(--good)' : A.trust < 25 ? 'var(--bad)' : 'var(--accent)'} />
    <Meter label="Fighters" v={A.hard} col="#8c8a7c" />
    <Meter label="Ceasefire" word={cfWord(A)} v={A.cf?.on ? A.cf.str : null} col={A.cfs === 'holding' ? 'var(--good)' : '#c2954f'} />
    <Meter label="Unrest" v={G.m.him} col="#b05a50" />
  </div>;
}
function Shell({ G, kicker, title, cls, children, foot }) {
  return <div class="overlay accov"><div class={'acc ' + (cls || '')}>
    <div class="acchead"><div class="accti"><div class="kicker">{kicker}</div><h2>{title}</h2></div><Ridge G={G} mini /><Meters G={G} /></div>
    <div class="accbody">{children}</div>
    {foot && <div class="accfoot">{foot}</div>}
  </div></div>;
}
function Log({ G, lines, RV, children }) {
  const ref = useRef();
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [lines.length, RV?.shown.length, RV?.typing]);
  return <div class="acclog log" ref={ref}>{lines.map((x, i) => <Line G={G} x={x} key={i} />)}{RV?.shown.map((x, i) => <Line G={G} x={x} key={'r' + i} />)}{RV?.typing && <Typing x={RV.next} />}{children}</div>;
}
const Opt = ({ o, sel, onClick, dis, G }) => <button class={'accopt' + (sel ? ' sel' : '')} disabled={dis} data-bot={o.bot || ''} onClick={onClick}>
  <b><Rich G={G} text={o.t} /></b>{o.d && <span class="accd">{o.d}</span>}{o.note && <span class="accnote">{o.note}</span>}{(o.hint || o.fx) && <Hints fx={o.hint || o.fx} />}</button>;
// after an action: the Prime Minister's words, then reactions one by one, then a single closing button
function After({ G, out, RV, onDone, label = 'Back to the desk' }) {
  return <>{out.res && <p class="accres">{out.res}</p>}<div class="accaft"><button class="btn primary acc-cont" onClick={() => { if (!RV.step()) onDone(); }}>{RV.left ? 'Continue' : label}</button></div></>;
}

/* ---------- a scene in steps (the back channel, a broken ceasefire) ---------- */
function Steps({ G, act, close, sc, kicker, title, steps, finish }) {
  const [i, setI] = useState(0);
  const [log, setLog] = useState(() => steps[0].lines.map(l => L(G, l[0], l[1])));
  const [picked, setPicked] = useState(null);
  const RV = useReveal();
  const st = steps[i];
  const pick = o => {
    sfx(o.sfx || 'choice');
    const re = reLines(G, o.re).map(l => ({ ...l, re: 1 }));
    act(g => { if (o.fx) E.applyFx(g, o.fx); o.run?.(g); });
    setLog([...log, { you: 1, text: o.t }]); setPicked(o); RV.start(re);
  };
  const next = () => {
    if (RV.step()) return;
    if (picked.end || i + 1 >= steps.length) { act(g => { finish?.(g, picked); AC.markDone(g, sc.key); }); sfx('page'); close(); return; }
    const nl = [...log, ...RV.shown, ...steps[i + 1].lines.map(l => L(G, l[0], l[1]))];
    RV.reset(); setPicked(null); setI(i + 1); setLog(nl);
  };
  const lastStep = picked && (picked.end || i + 1 >= steps.length);
  return <Shell G={G} kicker={kicker} title={title} cls="accsteps">
    <div class="acc2">
      <Log G={G} lines={log} RV={RV} />
      <div class="accside">
        <div class="kicker">{steps.length > 1 ? `${i + 1} of ${steps.length} · ` : ''}{st.q}</div>
        {!picked ? <div class="accopts">{st.opts.filter(o => !o.hide).map(o => <Opt G={G} o={o} dis={E.pcCost(o.fx || o.hint || '') > G.m.pc} onClick={() => pick(o)} />)}</div>
          : <div class="accaft"><button class="btn primary acc-cont" onClick={next}>{RV.left ? 'Continue' : lastStep ? 'Back to the desk' : 'Next'}</button></div>}
      </div>
    </div>
  </Shell>;
}

/* ---------- 1. the back channel ---------- */
function Open(props) {
  const { G } = props, ps = AC.ps(G), rc = G.rel[chief(G)] || 0;
  const steps = [
    { q: 'Who carries the message?', lines: [[null, 'No minutes, no cameras. Three people in Indrapur know what you are about to try.'], [ps, 'Sir, a back channel needs a carrier. Whoever we send, Dawa will read our intentions in the choice.'], ['coas', 'If you must talk, Prime Minister, talk through people who know the hills. My intelligence officers have kept a line to the fighters for years.']],
      opts: [
        { t: '"Kiran Menon. Thirty years of saying nothing in six languages."', d: 'A diplomat\u2019s channel: discreet, patient, trusted in Kherpa.', fx: 'acc.trust+6 acc.hard+2', run: g => { g.accord.envoy = 'menon'; }, sfx: 'steps', re: [['menon', 'I will need a car with no flag and a week with no questions. You will get a telephone call when there is something worth one.']], bot: 'p' },
        { t: `"Go yourself, ${CHARS[ps].n.split(' ')[0]}. They should hear it from my own office."`, d: 'The most direct signal you can send.', fx: 'pc-1 acc.trust+10', run: g => { g.accord.envoy = 'ps'; }, sfx: 'steps', re: [[ps, 'Myself. Then I will need warm clothes and a cover story. Something dull. A conference on apricots.']] },
        { t: '"The army\u2019s channel. The General\u2019s men know where Rabten sleeps."', d: 'The fighters respect it. Dawa will wonder why you came with soldiers.', fx: `acc.hard+12 acc.trust-4 @${chief(G)}+8`, run: g => { g.accord.envoy = 'army'; }, sfx: 'steps', re: [['coas', 'Thank you, Prime Minister. We will be careful. We are always careful.']] },
        { t: '"Let the channel go quiet. There will be no talks."', d: 'The HPF will hear the silence. The hard line, by default.', end: 1, run: g => AC.walkAway(g), re: [[ps, 'I will let it go quiet, sir. Dawa will hear the silence. She listens for it.']], bot: 'i' }
      ] },
    { q: 'And the man on the ridge?', lines: [[null, 'Your envoy comes back with two answers. Dawa\u2019s runs to four pages. The other is one line in pencil on the back of a ration card.'], ['dawa', 'I can bring the villages. I cannot bring Rabten. He has two thousand men and a grudge older than I am.'], [null, 'The pencil line reads: "Tell the lawyer in Indrapur that I have buried eleven ceasefires. I will come to the table when the army leaves it."']],
      opts: [
        { t: 'Offer Pema Rabten his own seat at the table.', d: 'The fighters are in the room. Dawa shares it with a man who called her a collaborator.', fx: `acc.hard+15 acc.trust-2 old-3 @${chief(G)}-5`, run: g => { g.accord.seat = 1; g.flags.acc_seat = 1; }, re: [['dawa', 'Then I will sit beside a man who called me Indrapur\u2019s servant on the radio. For peace I can do that. Once.'], [null, 'Three days later a second ration card arrives. It says only: "Which chair?"']], bot: 'p' },
        { t: 'Dawa speaks for Himavat. Rabten comes through her, or not at all.', d: 'The HPF is honoured. The fighters are left outside the tent.', fx: 'acc.trust+8 acc.hard-10', re: [['dawa', 'You are giving me a heavy thing to carry, Prime Minister. I will carry it.'], [null, 'Rabten does not reply. The silence from the ridge is the loudest thing in the valley.']] },
        { t: 'Let him come. And have the army mark where he sleeps.', d: 'A seat at the table, and a file at Northern Command. Nobody needs to know.', fx: `acc.hard+10 old-1 @${chief(G)}+6`, run: g => { g.accord.seat = 1; g.flags.acc_seat = 1; g.flags.acc_mark = 1; }, re: [['coas', 'Marked. It stays in a drawer until you open it, sir.'], [ps, 'Sir, I would like it noted that I was not in the room for that.']] }
      ] },
    { q: 'What do you offer?', lines: [['coas', rc >= 20 ? 'I will hold my men if you order it, Prime Minister. I want the order in writing, and I want it to say who gave it.' : 'My view, since you ask: a ceasefire is a gift to men who need time to rearm. If we stop, we stop on our terms.'], ['dawa', 'Silence the guns first. Then we may be able to hear each other.']],
      opts: [
        { t: 'A unilateral ceasefire. The army stops all offensive operations.', d: 'The strongest start. The army will feel it was told to stand still.', hint: 'acc.cf+20 ' + AC.CEASE.uni.fx, run: g => AC.offerCease(g, 'uni'), sfx: 'seal', re: [['coas', 'In writing, sir. I will want it in writing.'], ['dawa', 'You stopped first. In Kherpa that will be remembered longer than anything you sign.']] },
        { t: 'A mutual ceasefire. Both sides hold their positions, under joint monitors.', d: 'Fair to both sides, and fragile for the same reason.', hint: 'acc.cf+10 ' + AC.CEASE.mut.fx, run: g => AC.offerCease(g, 'mut'), sfx: 'seal', re: [['coas', 'Joint monitors. My men will walk the valley with theirs. Interesting times.'], ['dawa', 'Fair. Fair is a good place to start.']], bot: 'p' },
        { t: 'A conditional ceasefire. The fighters lay down their arms first.', d: 'Safe for the army. The ridge will read it as a demand to surrender.', hint: AC.CEASE.cond.fx, run: g => AC.offerCease(g, 'cond'), sfx: 'stamp', re: [['coas', 'Sensible, sir. If they disarm, we will know they mean it.'], [null, 'The reply from the ridge is a ration card with one word on it: "First."']] }
      ] }
  ];
  return <Steps {...props} kicker="Himavat · Back channel" title="The back channel" steps={steps} />;
}

/* ---------- 2. the ceasefire ---------- */
const POSTURE = {
  barracks: { t: 'Keep the army in barracks. Let the monitors patrol.', d: 'The truce strengthens fastest. Holdouts may test it, and the army resents it.', fx: '@grewal-4 old-1', re: ['coas', 'Barracks. The men will play a great deal of cricket, sir, and think a great deal.'] },
  patrol: { t: 'Normal patrols, no offensive operations.', d: 'Steady, and familiar to both sides.', re: ['coas', 'Patrols, no operations. Understood. We have done this before.'], bot: 'p' },
  hunt: { t: 'Hunt Rabten\u2019s holdouts, and nobody else.', d: 'Fewer attacks, a weaker truce.', fx: '@grewal+4 acc.hard-6', re: ['coas', 'Only the holdouts. We will need good intelligence. We will get it.'] }
};
const MEDLINE = { none: 'Face to face, then. Good. I have looked at Indrapur through other people for too long.', sethi: 'Justice Sethi. She once ruled against my father, fairly. I will accept her.', cc: 'The Concord. They will bring money and photographers. We will take the money.' };
function Cease({ G, sc, act, close }) {
  const A = G.accord;
  const [post, setPost] = useState(A.cf?.posture || 'patrol');
  const [med, setMed] = useState(null);
  const [out, setOut] = useState(null);
  const RV = useReveal();
  const cf = A.cf || { str: 0, held: 0 };
  const report = cf.str >= 60 ? 'The monitors\u2019 first report is short. No shots fired in the upper valley. Two shepherds crossed a line they had not crossed in six years and nobody stopped them.' : cf.str >= 40 ? 'The monitors report four violations, none fatal. A school in Sangdo reopened. Soldiers and fighters can see each other\u2019s cooking fires.' : 'The monitors report shots most nights. Nobody has died yet. Everyone in the valley says "yet".';
  const commit = () => {
    sfx('seal');
    const P = POSTURE[post];
    const re = reLines(G, [P.re, ['dawa', MEDLINE[med]]]).map(l => ({ ...l, re: 1 }));
    act(g => { AC.setPosture(g, post); if (P.fx) E.applyFx(g, P.fx.replace('@grewal', '@' + chief(g))); AC.setMed(g, med); AC.openTalks(g); AC.markDone(g, sc.key); });
    setOut({ you: `${P.t} ${AC.MEDS[med].t}` }); RV.start(re);
  };
  const rest = () => { sfx('page'); act(g => { E.applyFx(g, 'acc.trust-2'); AC.markDone(g, sc.key); }); close(); };
  return <Shell G={G} kicker="Himavat · Ceasefire" title="The ceasefire" cls="acccease"
    foot={out ? null : <><button class="btn ghost acc-rest" onClick={rest}>Let it hold another session</button><button class="btn primary acc-go" disabled={!med} onClick={commit}>Seal it and open the talks</button></>}>
    <div class="acc2">
      {!out ? <div class="accledger">
        <div class="kicker">The ledger</div>
        <div class="accbig"><b class={A.cfs}>{cfWord(A)}</b><span>{cf.kind ? `A ${AC.CEASE[cf.kind].t} ceasefire, since ${turnInfo(cf.since).label}` : ''}</span></div>
        <div class="mrow"><span>Strength</span><Bar v={cf.str} col={cf.str >= 40 ? 'var(--good)' : '#c2954f'} /><b>{Math.round(cf.str)}</b></div>
        <div class="mrow"><span>Breaches so far</span><b>{A.breaks}</b></div>
        <p class="accrep">{report}</p>
        <p class="muted small">Each session the truce firms up with trust and with the fighters’ goodwill, and weakens with unrest and incidents. Below 20 it breaks.</p>
      </div> : <Log G={G} lines={[{ you: 1, text: out.you }]} RV={RV} />}
      <div class="accside">
        {!out ? <>
          <div class="kicker">Security posture</div>
          <div class="accopts acc-grp">{Object.entries(POSTURE).map(([k, o]) => <Opt G={G} o={o} sel={post === k} onClick={() => { sfx('click'); setPost(k); }} />)}</div>
          <div class="kicker">Who chairs the talks</div>
          <div class="accopts acc-grp">{Object.entries(AC.MEDS).map(([k, o]) => <Opt G={G} o={{ t: { none: 'No mediator', sethi: 'Justice (retd) Kamala Sethi', cc: 'A Concord envoy' }[k], d: o.t, fx: o.fx, bot: k === 'sethi' ? 'p' : '' }} sel={med === k} onClick={() => { sfx('click'); setMed(k); }} />)}</div>
        </> : <After G={G} out={{ res: 'The talks open at Sangdo next session.' }} RV={RV} onDone={() => { sfx('page'); close(); }} />}
      </div>
    </div>
  </Shell>;
}

/* ---------- 3. the talks ---------- */
const STAT = (G, id) => { const I = G.accord.issues[id]; return I?.st === 'agreed' ? ['Agreed', 'agreed', AC.POSN[I.pos]] : I?.st === 'deferred' ? ['Deferred', 'deferred', ''] : I?.tries ? ['Deadlocked', 'dead', `${I.tries} attempt${I.tries > 1 ? 's' : ''}`] : ['Open', 'open', '']; };
function Talks({ G, sc, act, close }) {
  const A = G.accord;
  const first = AC.IORDER.find(id => A.issues[id]?.st !== 'agreed') || 'powers';
  const [sel, setSel] = useState(first);
  const [out, setOut] = useState(null);
  const RV = useReveal();
  const ri = AC.roundInfo(G);
  const I = AC.ISSUES[sel];
  const agreed = A.issues[sel]?.st === 'agreed';
  const choose = pos => {
    sfx('choice');
    let r;
    act(g => { r = AC.negotiate(g, sel, pos); });
    setTimeout(() => sfx(r.ok ? 'chime' : 'fail'), 450);
    const re = r.lines.map(l => ({ sp: l.sp ? E.speakerId(G, l.sp) : null, text: l.text, re: 1 }));
    setOut({ you: `On ${I.t.toLowerCase()}: ${I.pos[pos].t}.`, r, pos }); RV.start(re);
  };
  const nextRound = () => { if (RV.step()) return; sfx('page'); RV.reset(); setOut(null); const nx = AC.IORDER.find(id => G.accord.issues[id]?.st !== 'agreed'); if (nx) setSel(nx); };
  const adjourn = rested => { sfx('page'); act(g => { if (rested) AC.adjourn(g, 'rest'); AC.markDone(g, sc.key); }); close(); };
  const frame = () => { sfx('stamp'); act(g => { AC.toFramework(g); AC.markDone(g, sc.key); }); close(); };
  const roundsT = ri.free ? `Round ${ri.used + 1} of ${AC.ROUNDS} this session` : ri.left ? 'A further round costs 2 political capital' : 'No more rounds this session';
  const can = ri.free || (ri.left && G.m.pc >= 2);
  const red = I.ask.red;
  return <Shell G={G} kicker={`Himavat · Talks${A.med && A.med !== 'none' ? ' · Mediator: ' + (A.med === 'cc' ? 'the Concord' : 'Justice Sethi') : ''}`} title="The table at Sangdo" cls="acctalks"
    foot={out ? null : <><span class="accfi">{roundsT}. {A.agreed.length} of 8 agreed; {AC.NEED} needed, self-government among them.</span>
      <button class="btn ghost acc-rest" onClick={() => adjourn(ri.used === 0)}>{ri.used ? 'Adjourn' : 'Not this session'}</button>
      <button class="btn primary acc-go" disabled={!AC.canFrame(G)} onClick={frame}>Draft the framework</button></>}>
    <div class="acc2 talks">
      <div class="accissues">{AC.IORDER.map(id => { const [s, c, sub] = STAT(G, id); return <button class={'acciss ' + c + (sel === id ? ' on' : '')} disabled={!!out} onClick={() => { sfx('click'); setSel(id); }}><b>{AC.ISSUES[id].t}</b><span>{s}{sub ? ` · ${sub}` : ''}</span></button>; })}</div>
      {!out ? <div class="accside acccard">
        <h3>{I.q}</h3>
        <div class="accasks">
          <p><span class="who">DAWA</span> <Rich G={G} text={I.ask.dawa} /></p>
          <p><span class="who">RABTEN</span> <Rich G={G} text={I.ask.rabten} /></p>
          <p><span class="who">{last(E.speakerId(G, red[0])).toUpperCase()}</span> {red[1]}</p>
        </div>
        {agreed ? <p class="accnote">Agreed: {I.pos[A.issues[sel].pos].t}.</p>
          : <div class="accopts">{['concede', 'comp', 'hold'].map(p => { const P = I.pos[p], od = AC.odds(G, sel, p); return <button class={'accopt pos-' + p} disabled={!can} onClick={() => choose(p)}><b>{AC.POSN[p]}: {P.t}</b><span class="accodds">{AC.oddsWord(od)}{od < 1 ? ` (${Math.round(od * 100)}%)` : ''}</span><Hints fx={`acc.trust${signed(P.tr)} acc.hard${signed(P.hd)} ${P.fx}`} /></button>; })}</div>}
      </div> : <div class="accside acctalk">
        <Log G={G} lines={[{ you: 1, text: out.you }]} RV={RV}>{!RV.left && <p class={'accverdict ' + (out.r.ok ? 'good' : 'bad')}>{out.r.ok ? 'Agreed' : 'No agreement'}<span>Trust {signed(out.r.dT)}, fighters {signed(out.r.dH)}</span></p>}</Log>
        <div class="accaft"><button class="btn primary acc-cont" onClick={nextRound}>{RV.left ? 'Continue' : 'Back to the table'}</button></div>
      </div>}
    </div>
  </Shell>;
}

/* ---------- 4. the framework ---------- */
const VIEW = { home: 'Home', def: 'Defence', ext: 'External Affairs', fin: 'Finance', dubey: 'Party' };
function Frame({ G, sc, act, close }) {
  const A = G.accord;
  const [out, setOut] = useState(null);
  const RV = useReveal();
  const cab = AC.cabinet(G);
  const sign = () => {
    sfx('seal');
    let left;
    const pre = cab.filter(c => c.dissent && !c.won);
    act(g => { left = AC.sign(g); AC.markDone(g, sc.key); });
    const lines = pre.map(c => L(G, c.id, c.k === 'dubey' ? 'Sign it, then. I will tell the Old Guard you asked my opinion. I will not tell them you ignored it.' : `For the minutes, Prime Minister: I dissent on ${AC.ISSUES[c.worst]?.t.toLowerCase() || 'the accord'}. I will still carry it out.`));
    lines.push(L(G, 'dawa', A.seat && !G.flags.rabten_dead ? 'Then we sign at Sangdo, all three of us. Rabten has asked for a chair without arms. He says he has sat in enough of the other kind.' : 'Then we sign at Sangdo. The monks have offered the courtyard. They say it has seen worse agreements and better weather.'));
    setOut({ res: `The framework is signed. ${A.agreed.length} points agreed${8 - A.agreed.length ? `, ${8 - A.agreed.length} sent to a joint commission` : ''}. Next: Parliament, then Himavat.` }); RV.start(lines.map(l => ({ ...l, re: 1 })));
  };
  const back = () => { sfx('page'); act(g => { AC.backToTable(g); AC.markDone(g, sc.key); }); close(); };
  const rest = () => { sfx('page'); act(g => { E.applyFx(g, 'acc.trust-2'); AC.markDone(g, sc.key); }); close(); };
  const willSign = AC.dawaSigns(G);
  return <Shell G={G} kicker="Himavat · Framework agreement" title="The framework" cls="accframe"
    foot={out ? null : <><span class="accfi">{willSign ? 'Dawa Lhamo will sign this text.' : 'Dawa Lhamo will not sign yet: her council does not trust Indrapur enough (trust 35 needed).'}</span>
      <button class="btn ghost acc-rest" onClick={rest}>Not this session</button><button class="btn ghost" onClick={back}>Back to the table</button>
      <button class="btn primary acc-go" disabled={!willSign} onClick={sign}>Sign the framework</button></>}>
    <div class="acc2 frame">
      <div class="paperbox accdoc">
        <div class="kicker">Draft · The Himavat Accord</div>
        <p class="accpre">The Government of Avanti and the Himavat People’s Front{A.seat && !G.flags.rabten_dead ? ', with the commanders of the Himavat Liberation Army,' : ''} agree as follows.</p>
        {AC.IORDER.map((id, i) => { const p0 = AC.posOf(G, id), p = p0 === 'deferred' ? null : p0; return <p class={'acccl ' + (p ? '' : 'def')}><b>{i + 1}. {AC.ISSUES[id].t}.</b> {p ? AC.ISSUES[id].pos[p].cl : 'Referred to a joint commission, to report within two years.'}</p>; })}
      </div>
      <div class="accside">
        {!out ? <>
          <div class="kicker">The Cabinet</div>
          <div class="acccab">{cab.map(c => <div class={'acccm ' + (c.dissent && !c.won ? 'no' : 'yes')}>
            <Portrait id={c.id} />
            <span><b>{nm(c.id)}</b><em>{VIEW[c.k]}</em></span>
            <span class="accv">{c.dissent ? (c.won ? 'Won over' : `Dissents: ${AC.ISSUES[c.worst]?.t || 'the accord'}`) : 'Agrees'}</span>
            {c.dissent && !c.won && <button class="btn small acc-win" disabled={G.m.pc < 1} onClick={() => { sfx('click'); act(g => AC.winOver(g, c.id)); }}>Talk him round (1)</button>}
          </div>)}</div>
          <p class="muted small">Dissent you sign over is minuted, and costs you with the minister and his faction.</p>
        </> : <><Log G={G} lines={[{ you: 1, text: 'Sign it.' }]} RV={RV} /><After G={G} out={out} RV={RV} onDone={() => { sfx('page'); close(); }} /></>}
      </div>
    </div>
  </Shell>;
}

/* ---------- 5a. the amendment in Parliament ---------- */
const POS = { for: 'For', against: 'Against', abstain: 'Undecided', split: 'Split', rebels: 'Some rebels' };
function Parl({ G, sc, act, close }) {
  const A = G.accord;
  const [deals, setDeals] = useState({ ...(A.deals || {}) });
  const [stage, setStage] = useState('lobby');
  const [res, setRes] = useState(null);
  const bill = AC.accBill(G);
  const ls = E.tally(G, bill, 'ls', deals), rs = E.tally(G, bill, 'rs', deals);
  const persuade = (p, how) => { sfx('click'); act(g => AC.persuade(g, p, how)); setDeals({ ...deals, [p]: (deals[p] || 0) + 1 }); };
  const call = () => { sfx('gavel'); setRes({ L: E.tally(G, bill, 'ls', deals), S: E.tally(G, bill, 'rs', deals) }); setStage('ls'); };
  const fin = ok => { act(g => { AC.parlDone(g, ok, res.L, res.S); AC.markDone(g, sc.key); }); setStage(ok ? 'won' : 'lost'); sfx(ok ? 'applause' : 'murmur'); };
  const afterLS = () => { if (!res.L.pass) return fin(false); if (res.S.skip) return fin(true); setStage('rs'); };
  const afterRS = () => fin(res.S.pass);
  const later = () => { sfx('page'); close(); };
  const back = () => { sfx('page'); act(g => { AC.backToTable(g); g.accord.rat = {}; }); close(); };
  const noSlots = G.slots < 1;
  if (stage === 'ls' || stage === 'rs') return <Shell G={G} kicker="Himavat · Ratification · Constitutional amendment" title="The division" cls="accparl">
    <Division key={stage} G={G} bill={bill} t={stage === 'ls' ? res.L : res.S} house={stage} deals={deals} fast={stage === 'rs'} onDone={stage === 'ls' ? afterLS : afterRS} />
  </Shell>;
  if (stage === 'won' || stage === 'lost') return <Shell G={G} kicker="Himavat · Ratification" title={stage === 'won' ? 'Parliament says yes' : 'Short of two-thirds'} cls="accparl"
    foot={stage === 'won' ? <button class="btn primary acc-cont" onClick={later}>Back to the desk</button> : <><button class="btn ghost" onClick={back}>Back to the table</button><button class="btn primary acc-cont" onClick={later}>Try again next session</button></>}>
    <div class="accres2"><p class="accres">{stage === 'won' ? `The Lok Sabha voted ${res.L.ay} to ${res.L.no}${res.S.skip ? '' : `, the Rajya Sabha ${res.S.ay} to ${res.S.no}`}. The amendment now goes to Himavat itself.` : `The amendment fell short${res.L.pass ? ` in the Rajya Sabha, ${res.S.ay} to ${res.S.no}` : `, ${res.L.ay} to ${res.L.no}`}. You can try again next session with more votes, or take the text back to Sangdo.`}</p>
      <div class="accrt"><Tally t={res.L} label="Lok Sabha" /><Tally t={res.S} label="Rajya Sabha" /></div>
      <div class="accq"><Portrait id="dawa" /><q>{stage === 'won' ? 'Seventy years, and two-thirds of Indrapur said yes in one afternoon. Now my people get to say it too, or not.' : 'Himavat has waited seventy years, Prime Minister. It can count. Count better.'}</q></div></div>
  </Shell>;
  const rows = ls.rows.filter(r => r.p !== 'nom');
  return <Shell G={G} kicker="Himavat · Ratification · Constitutional amendment" title={bill.t} cls="accparl"
    foot={<><span class="accfi">Two-thirds of those voting and a majority of the whole House, in each House.{noSlots ? ' No parliamentary time left this session.' : ''}</span>
      <button class="btn ghost acc-rest" onClick={() => { sfx('page'); act(g => { E.applyFx(g, 'acc.trust-1'); AC.markDone(g, sc.key); }); close(); }}>Not this session</button>
      <button class="btn primary acc-go" disabled={noSlots || G.m.pc < 1} onClick={call}>Call the division (1 capital)</button></>}>
    <div class="acc2 parl">
      <table class="ptable accpt"><thead><tr><th>Party</th><th>LS</th><th>RS</th><th>Position</th><th /></tr></thead><tbody>
        {rows.map(r => { const rr = rs.rows.find(x => x.p === r.p); const can = r.p !== 'jpp' && r.pos !== 'for'; return <tr><td><span class="sw" style={{ background: PARTIES[r.p].col }} />{PARTIES[r.p].short}</td><td>{r.n}</td><td>{rs.skip ? '\u2013' : rr?.n || 0}</td><td class={'pos ' + r.pos}>{POS[r.pos]}{r.p === 'jpp' && r.c ? ` (${r.c})` : ''}</td>
          <td>{can && <span class="pbtns"><button class="btn small acc-fav" disabled={G.m.pc < 2} onClick={() => persuade(r.p, 'pc')}>A favour (2)</button>{r.p !== 'rdp' && <button class="btn small acc-fund" disabled={G.m.treas < -6} onClick={() => persuade(r.p, 'money')}>Funds {'\u20b9'}0.3</button>}</span>}
            {r.p === 'jpp' && <button class="btn small acc-whip" disabled={deals.whip || G.m.pc < 1} onClick={() => { sfx('click'); act(g => E.applyFx(g, 'pc-1')); setDeals({ ...deals, whip: 1 }); }}>{deals.whip ? 'Whip issued' : 'Three-line whip (1)'}</button>}</td></tr>; })}
      </tbody></table>
      <div class="accside">
        <Tally t={ls} label="Lok Sabha" /><Tally t={rs} label="Rajya Sabha" />
        <p class="muted small">The amendment carries the framework’s concessions. The more you gave at Sangdo, the more the Old Guard rebels and the harder the RDP fights.</p>
      </div>
    </div>
  </Shell>;
}
function Tally({ t, label }) {
  if (t.skip) return <div class="tally acctl"><div class="tl"><b>{label}</b><span>Abolished. No vote.</span></div></div>;
  return <div class="tally acctl"><div class="tl"><b>{label}</b><span>Ayes {t.ay} · Noes {t.no} · Need {t.need}</span><span class={t.pass ? 'good' : 'bad'}>{t.pass ? 'Would pass' : 'Short'}</span></div><div class="tbar"><i class="ay" style={{ width: t.ay / t.total * 100 + '%' }} /><i class="no" style={{ width: t.no / t.total * 100 + '%' }} /><span class="need" style={{ left: Math.min(100, t.need / t.total * 100) + '%' }} /></div></div>;
}

/* ---------- 5b. Himavat decides; the court ---------- */
function Him({ G, sc, act, close }) {
  const A = G.accord;
  const [route, setRoute] = useState(null);
  const [boost, setBoost] = useState({});
  const [out, setOut] = useState(null);
  const b = Object.values(boost).reduce((a, x) => a + x, 0);
  const proj = AC.himRef(G, b), asm = AC.asmYes(G), risk = AC.courtRisk(G);
  const gp = G.gov?.him || 'hpf';
  const boosts = [
    ['dawa', 'Dawa tours the villages', A.trust >= 50 ? 'She is willing. Free.' : 'She will not campaign for a text she half trusts.', 4, '', A.trust < 50],
    ['you', 'You campaign in Kherpa yourself', '1 political capital. The Old Guard frowns.', 3, 'pc-1 old-2', G.m.pc < 1],
    ['rab', 'Ask Rabten to tell the hills to vote', A.seat && !G.flags.rabten_dead && A.hard >= 50 ? 'He is willing, for a price: amnesty paperwork first.' : 'He will not.', 4, `@${chief(G)}-4`, !(A.seat && !G.flags.rabten_dead && A.hard >= 50)]
  ];
  const go = () => { sfx('stamp'); let r; act(g => { if (route === 'ref') for (const [k, , , , fx] of boosts) if (boost[k] && fx) E.applyFx(g, fx); r = AC.himDecide(g, route, b); AC.markDone(g, sc.key); }); sfx(r.ok ? 'cheer' : 'fail'); setOut(r); };
  const back = () => { sfx('page'); act(g => { AC.backToTable(g); g.accord.rat = {}; }); close(); };
  if (out) return <Shell G={G} kicker="Himavat · Ratification" title={out.ok ? 'Himavat says yes' : 'Himavat says no'} cls="acchim"
    foot={out.ok ? <button class="btn primary acc-cont" onClick={() => { sfx('page'); close(); }}>Back to the desk</button> : <><button class="btn ghost" onClick={back}>Back to the table</button><button class="btn primary acc-cont" onClick={() => { sfx('page'); close(); }}>Try again next session</button></>}>
    <div class="accres2">
      {out.route === 'ref' ? <><div class="result accref"><b>{out.ok ? 'YES' : 'NO'} {out.ok ? out.yes : Math.round((100 - out.yes) * 10) / 10}%</b></div><div class="tbar"><i class="ay" style={{ width: out.yes + '%' }} /><i class="no" style={{ width: 100 - out.yes + '%' }} /><span class="need" style={{ left: '50%' }} /></div></>
        : <p class="accres">{out.ok ? 'The Himavat assembly ratified the accord by acclamation. The speaker read the result in Himavati first.' : 'The Himavat assembly would not ratify it.'}</p>}
      {out.court && <div class="accq"><Portrait id="cj" /><q>{out.court === 'upheld' ? 'Federalism is part of the basic structure, not a threat to it. The petitions are dismissed.' : 'Parliament may share its power. It may not surrender it to a state assembly. The Article 307 clause is struck out; the rest of the accord stands.'}</q></div>}
      <div class="accq"><Portrait id="dawa" /><q>{out.ok ? (out.court === 'severed' ? 'They cut one line. The rest is ours. We have survived worse editors.' : 'It is law, Prime Minister. Now comes the part where we find out what law is worth up here.') : 'Not this text. Not yet. We will need to go back up the mountain and listen again.'}</q></div>
    </div>
  </Shell>;
  return <Shell G={G} kicker="Himavat · Ratification" title="Himavat decides" cls="acchim"
    foot={<><button class="btn ghost acc-rest" onClick={() => { sfx('page'); act(g => { E.applyFx(g, 'acc.trust-2'); AC.markDone(g, sc.key); }); close(); }}>Not this session</button><button class="btn primary acc-go" disabled={!route} onClick={go}>Put it to Himavat</button></>}>
    <div class="acc2">
      <div class="accopts acc-grp routes">
        <Opt G={G} o={{ t: 'The Himavat assembly ratifies', d: `Quick. The assembly is held by the ${PARTIES[gp].short}. ${asm ? 'It will vote yes.' : 'It would vote no.'}${A.hard < 40 ? ' Rabten\u2019s men will call it a vote of Indrapur\u2019s puppets.' : ''}`, note: asm ? 'Expected: yes' : 'Expected: no', bot: asm && proj < 58 ? 'p' : '' }} sel={route === 'asm'} onClick={() => { sfx('click'); setRoute('asm'); }} />
        <Opt G={G} o={{ t: 'A referendum across Himavat', d: 'Slower and riskier. A yes would bind the hills as well as the valley: more trust, fewer fighters left out, safer implementation.', note: `Projected yes: ${proj}%`, bot: !asm || proj >= 58 ? 'p' : '' }} sel={route === 'ref'} onClick={() => { sfx('click'); setRoute('ref'); }} />
        {risk > 0 && <p class="accnote">The RDP’s legal cell will challenge the Article 307 clause in the Supreme Court. Risk it is struck out: {pct(risk * 100)}.</p>}
      </div>
      <div class="accside">
        <div class="kicker">The campaign{route !== 'ref' ? ' (referendum only)' : ''}</div>
        <div class="accopts">{boosts.map(([k, t, d, n, fx, dis]) => <Opt G={G} o={{ t: `${t} (+${n})`, d, fx }} sel={boost[k]} dis={dis || route !== 'ref'} onClick={() => { sfx('click'); setBoost({ ...boost, [k]: boost[k] ? 0 : n }); }} />)}</div>
      </div>
    </div>
  </Shell>;
}

/* ---------- 6. implementation ---------- */
const STEP_RE = {
  amnesty: { full: ['dawa', 'Open gates. Some of them will walk down still not believing it. Let them walk.'], phased: ['coas', 'Screening at every camp. Thank you, sir. It will be slower. It will be safer.'] },
  council: { full: ['dawa', 'Anyone may stand. Even the ones who used to shoot at polling booths. Especially them.'], phased: ['dawa', 'Vetted by the Home Ministry. My people will ask who vets the Home Ministry.'] },
  police: { full: ['home', 'Every station on one day. I will have officers standing by in case the new men need help, and in case they do not want it.'], phased: ['dawa', 'A joint command for a year. My constables will learn quickly. Yours will learn slowly. We will see who teaches whom.'] },
  troops: { full: ['coas', 'The battalions will move north by the end of the month. I want the record to show the valley was quiet when we left it.'], phased: ['coas', 'District by district. Kherpa first, as agreed. The men will understand a plan. They do not understand a hurry.'] }
};
function Impl({ G, sc, act, close }) {
  const A = G.accord;
  const ph = AC.phase(G);
  const todo = AC.STEPS.filter(s => s.ph === ph && !A.steps[s.id]?.done);
  const [plan, setPlan] = useState(() => Object.fromEntries(todo.map(s => [s.id, null])));
  const [rep, setRep] = useState(null);
  const RV = useReveal();
  const ready = todo.every(s => plan[s.id]);
  const go = () => {
    sfx('stamp'); let r;
    act(g => { r = AC.carryOut(g, plan); AC.markDone(g, sc.key); });
    const re = [];
    for (const x of r) if (!x.delayed) { const q = STEP_RE[x.id][x.pace]; re.push(L(G, q[0], q[1])); }
    if (r.some(x => x.delayed)) re.push(L(G, 'dawa', 'Postponed. I have used that word to my people before, Prime Minister, about Indrapur. I would rather not use it about you.'));
    if (r.some(x => x.bad)) re.push(L(G, 'dawa', 'People died today who should have lived to see this. Do not let it stop us. That is what it was for.'));
    setTimeout(() => sfx(r.some(x => x.bad) ? 'hit' : r.every(x => x.delayed) ? 'fail' : 'chime'), 300);
    setRep(r); RV.start(re.map(l => ({ ...l, re: 1 })));
  };
  const rest = () => { sfx('page'); act(g => { AC.carryOut(g, Object.fromEntries(todo.map(s => [s.id, 'delay']))); AC.markDone(g, sc.key); }); close(); };
  return <Shell G={G} kicker={`Himavat · Implementation · Phase ${ph === 1 ? 'one' : 'two'} of two`} title={ph === 1 ? 'Amnesty and the ballot' : 'The police and the army'} cls="accimpl"
    foot={rep ? null : <><span class="accfi">Delays so far: {A.delays} (three and the HPF walks out).</span><button class="btn ghost acc-rest" onClick={rest}>Postpone this phase</button><button class="btn primary acc-go" disabled={!ready} onClick={go}>Carry it out</button></>}>
    {!rep ? <div class="accsteps2">{todo.map(s => <div class="accstep acc-grp">
      <div class="kicker">{s.t}</div><p class="accst">{AC.stepText(G, s.id)}</p>
      <div class="accpaces">{['full', 'phased', 'delay'].map(p => { const r = p === 'delay' ? null : AC.stepRisk(G, s.id, p); return <button class={'accopt' + (plan[s.id] === p ? ' sel' : '')} data-bot={p} data-risk={r ?? ''} onClick={() => { sfx('click'); setPlan({ ...plan, [s.id]: p }); }}>
        <b>{AC.PACE[p].t}</b><span class="accodds">{p === 'delay' ? 'HPF trust \u22127' : `Risk of violence ${Math.round(r * 100)}%`}</span>{p !== 'delay' && <Hints fx={`acc.trust${signed(AC.PACE[p].tr)} acc.hard${signed(AC.PACE[p].hd)} ${AC.PACE_FX[s.id][p]}`} />}</button>; })}</div>
    </div>)}</div>
      : <div class="acc2">
        <div class="accreps">{rep.map(x => { const s = AC.STEPS.find(z => z.id === x.id); return <div class={'accrep2 ' + (x.delayed ? 'del' : x.bad ? 'bad' : 'ok')}><b>{s.t}</b><span>{x.delayed ? 'Postponed to next session' : x.bad ? 'Carried out, with bloodshed' : 'Carried out'}</span></div>; })}</div>
        <div class="accside"><Log G={G} lines={[{ you: 1, text: 'Carry it out.' }]} RV={RV} /><After G={G} out={{}} RV={RV} onDone={() => { sfx('page'); close(); }} /></div>
      </div>}
  </Shell>;
}

/* ---------- a broken ceasefire ---------- */
function Broken(props) {
  const { G } = props;
  useEffect(() => { sfx('hit'); }, []);
  const steps = [{ q: 'What now?', lines: [[null, `The ceasefire is gone. ${G.accord.breaks > 1 ? 'It is the second time. The monitors have started packing.' : 'The monitors counted fourteen exchanges of fire in one week.'}`], ['coas', 'My men are being shot at from positions we agreed not to watch, Prime Minister. I need an answer, not a meeting.'], ['dawa', 'I cannot hold the villages much longer. Give me something to hold them with.']],
    opts: [
      { t: 'Restore it. New monitors, a new hotline, my personal guarantee.', d: 'Costs this session and 2 political capital. The talks pause until next session.', hint: 'pc-2 acc.trust-4 acc.cf+40', run: g => AC.restoreCease(g), re: [['dawa', 'Your personal guarantee. I will hold you to it personally.'], ['coas', 'New monitors. Understood. Ours will be the ones with the better maps.']], bot: 'p' },
      { t: 'Let it cool. Nothing moves until the shooting stops.', d: 'The process waits. Trust frays.', fx: 'acc.trust-4', re: [['dawa', 'Waiting is the one thing we are good at. It is not the same as peace.']], bot: 'i' },
      { t: 'It is over. The army resumes operations.', d: 'The process ends. The hard line returns.', end: 1, run: g => AC.collapse(g, 'breaks'), re: [['coas', 'Understood, sir. By morning.'], ['dawa', 'Then we go back to counting our dead. You will count yours. Neither of us will be good at it.']] }
    ] }];
  return <Steps {...props} kicker="Himavat · Ceasefire" title="The ceasefire has broken" steps={steps} />;
}

const STAGE_C = { open: Open, cease: Cease, talks: Talks, frame: Frame, parl: Parl, him: Him, impl: Impl, broken: Broken };
function AccStage(props) {
  const { sc, close } = props;
  const [C] = useState(() => STAGE_C[sc.key] || null);
  if (!C) { setTimeout(close, 0); return null; }
  return h(C, props);
}

/* ---------- the Himavat tab ---------- */
function HimTab({ G, act }) {
  const A = G.accord;
  const [sure, setSure] = useState(false);
  const [ok, why] = AC.canBegin(G);
  const live = AC.active(G);
  const sp = AC.spoilers(G);
  const next = (() => {
    const k = AC.stageKey(G);
    if (A.stage === 'none') return G.flags.him_hard ? 'You chose the hard line. The Liberation Army grows in the hills. A back channel is still possible.' : 'There is no process. Unrest drifts, and the HPF waits to see what kind of government you are.';
    if (A.stage === 'closed') return 'Article 307 is gone. There is no one left to talk to.';
    if (A.stage === 'done') return 'The accord is in force. Keep the army out of the valley and it will hold.';
    if (!live) return A.cool > G.turn ? `The HPF will not answer for ${A.cool - G.turn} more session${A.cool - G.turn > 1 ? 's' : ''}.` : 'You can open a new back channel. The HPF remembers how the last one ended.';
    if (G.flags.acc_pause) return 'The talks are suspended for this session.';
    if (A.since > G.turn) return `${AC.STAGE_T[A.stage]} begins next session.`;
    if (A.next) return `${AC.STAGE_T[A.next]} next session.`;
    if (k === 'broken') return 'The ceasefire has broken. Restore it before anything else can move.';
    return { open: 'Choose an envoy and make an offer: the papers are on your desk.', cease: 'Set the security posture and choose who chairs the talks.', talks: `Negotiate at Sangdo: ${A.agreed.length} of 8 agreed, ${AC.NEED} needed including self-government.`, frame: 'The framework text needs the Cabinet\u2019s assent and Dawa\u2019s signature.', ratify: A.rat.parl ? 'Parliament has passed it. Himavat must ratify it.' : 'The amendment needs two-thirds of both Houses.', impl: `Phase ${AC.phase(G) === 1 ? 'one: the amnesty and the council elections' : 'two: the police handover and the drawdown'}.` }[A.stage];
  })();
  return <div class="himtab">
    <div class="hthead"><div><div class="kicker">Himavat · Article 307</div><h2>{A.stage === 'none' ? 'The Himavat question' : AC.STAGE_T[A.stage]}</h2><p class="htnext">{next}</p></div><Meters G={G} /></div>
    <Ridge G={G} big />
    <div class="htgrid">
      <div class="htcol">
        <div class="kicker">The table</div>
        <div class="htiss">{AC.IORDER.map(id => { const [s, c, sub] = STAT(G, id); const p = AC.posOf(G, id); return <div class={'htrow ' + c}><b>{AC.ISSUES[id].t}</b><span>{p && p !== 'deferred' ? AC.POSN[p] : s}{A.issues[id]?.sev ? ' · struck by the Court' : ''}</span></div>; })}</div>
        {(A.envoy || A.med) && <div class="htmeta">{A.envoy && <span>Envoy: {{ menon: 'Kiran Menon', ps: nm(AC.ps(G)), army: 'the army\u2019s channel' }[A.envoy]}</span>}{A.med && <span>Chair: {{ none: 'no mediator', sethi: 'Justice Sethi', cc: 'a Concord envoy' }[A.med]}</span>}{A.seat ? <span>{G.flags.rabten_dead ? 'Rabten: dead' : 'Rabten has a seat'}</span> : null}</div>}
        {A.stage === 'impl' || A.stage === 'done' ? <><div class="kicker">Carrying it out</div><div class="htiss">{AC.STEPS.map(s => { const x = A.steps[s.id]; return <div class={'htrow ' + (x?.done ? (x.bad ? 'dead' : 'agreed') : 'open')}><b>{s.t}</b><span>{x?.done ? (x.bad ? 'Done, with violence' : x.pace === 'full' ? 'Done, in full' : 'Done, phased') : 'To come'}</span></div>; })}</div></> : null}
      </div>
      <div class="htcol">
        <div class="kicker">Spoilers</div>
        {live || A.stage === 'done' ? Object.entries(sp).map(([k, v]) => <div class="mrow htsp"><span>{AC.SPOIL_T[k][0]}<em>{AC.SPOIL_T[k][1]}</em></span><Bar v={v} max={50} col={v >= 35 ? 'var(--bad)' : v >= 22 ? '#c2954f' : '#6f6a5e'} /><b>{AC.level(v)}</b></div>)
          : <div class="mrow htsp"><span>Himavat Liberation Army<em>Fighters in the hills under Pema Rabten</em></span><Bar v={A.hla} col="var(--bad)" /><b>{Math.round(A.hla)}</b></div>}
        <div class="kicker">The record</div>
        <div class="htlog">{(A.log || []).slice(-6).reverse().map(l => <p><span>{turnInfo(l.t).label}</span>{l.s}</p>)}{!(A.log || []).length && <p class="muted">Nothing yet.</p>}</div>
        <div class="htact">
          {!live && A.stage !== 'done' && A.stage !== 'closed' && <><span class={'muted small'}>{ok ? `Opening a back channel costs ${AC.beginCost(G)} political capital.` : why}</span><button class="btn primary acc-begin" disabled={!ok || G.phase !== 'desk'} onClick={() => { sfx('phone'); act(g => AC.begin(g, 'tab')); }}>Open a back channel</button></>}
          {live && (sure ? <><span class="small bad">{['ratify', 'impl'].includes(A.stage) ? 'Tearing up a signed accord will be remembered as a betrayal.' : 'The HPF will not answer for four sessions.'}</span><button class="btn ghost" onClick={() => setSure(false)}>Stay</button><button class="btn" onClick={() => { sfx('fail'); act(g => AC.walkAway(g)); setSure(false); }}>Walk away</button></> : <button class="btn ghost acc-walk" onClick={() => setSure(true)}>Walk away from the process</button>)}
        </div>
      </div>
    </div>
  </div>;
}

register({ ...AC.ACC_MOD, tabs: [{ id: 'himavat', label: 'Himavat', Comp: HimTab, before: 'herald' }], kinds: { acc: AccStage }, kindLabels: { acc: 'Himavat' } });
