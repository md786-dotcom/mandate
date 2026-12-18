import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { CHARS, MINISTRIES, turnInfo } from './world.js';
import { register, MODS } from './registry.js';
import { Portrait, SceneBg, Bar, money, sfx, E, showTerm } from './ui.jsx';
import * as M from './military.js';
import css from './military.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const { PROJ, SUP, SVC, REC, CHIEFS, ORD } = M;
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const mny = v => '₹' + (Math.round(Math.abs(v) * 100) / 100).toFixed(2).replace(/0$/, '') + ' L Cr';
const tcol = v => v >= 60 ? '#c0604f' : v >= 45 ? '#c99a4a' : '#7d9a6a';
const VB = { r: 'Readiness', m: 'Kit', mo: 'Morale' };

/* ---------- small atoms ---------- */
const Row = ({ l, v, n, col, max = 100, cls }) => <div class={'mrow ' + (cls || '')}><span>{l}</span>{v !== undefined && <Bar v={v} max={max} col={col} />}<b>{n}</b></div>;
function Cost({ pc = 0, m = 0, per, extra }) {
  const parts = [];
  if (pc) parts.push(`${pc} political capital`);
  if (m) parts.push(mny(m) + ' now');
  if (per) parts.push(per);
  if (extra) parts.push(extra);
  return <span class="mcost">Cost: {parts.length ? parts.join(' · ') : 'nothing'}</span>;
}
const Eff = ({ t }) => <span class="meff">{t}</span>;

/* ---------- service card ---------- */
function Svc({ G, s }) {
  const S = G.mil.sv[s], e = M.eff(G, s);
  return <div class="msvc">
    <div class="msh"><b>{SVC[s]}</b><span class={e < 45 ? 'bad' : e >= 62 ? 'good' : ''}>{M.word(e)} {e}</span></div>
    {Object.entries(VB).map(([k, l]) => <div class="mstat"><span>{l}</span><Bar v={S[k]} col={S[k] < 40 ? '#c0604f' : undefined} /><b>{Math.round(S[k])}</b></div>)}
  </div>;
}

/* ---------- the tab ---------- */
function DefenceTab({ G, act }) {
  const [sheet, setSheet] = useState(null);
  const D = G.mil, left = D.cap - D.used, can = left > 0;
  const def = G.budget?.def || 0, run = M.runTotal(G);
  const chief = D.chief, dm = M.defMin(G) || MINISTRIES.def.cands[0][0];
  const maxThr = Math.max(D.thr.hl, D.thr.mh);
  const ords = [
    ['procure', 'Order equipment', D.proj.length >= 3 ? 'Three projects running: cancel one to sign another' : `1 capital · paid per session`, null],
    ['exercise', 'Run an exercise', '1 capital · ₹0.1–0.2', null],
    ['post', 'Border posture', '1 capital per change', null],
    ['internal', 'Internal deployments', '1 capital per change', null],
    ['rec', 'Recruitment scheme', '2 capital', null],
    ['chief', 'The Army Chief', '1–2 capital', null],
    ['pay', 'Clear pay arrears', '1 capital · ₹0.3', D.paidT && G.turn - D.paidT < 6 ? `Paid in ${turnInfo(D.paidT).label}.` : null],
    ['mob', 'Mobilise', '2 capital · ₹0.4', D.mob > 0 ? 'Mobilisation already in force.' : maxThr < 55 && !D.q.length ? 'Only when a border threat is High, or in a crisis.' : null]
  ];
  return <div class="mil">
    <div class="mcol">
      <div class="mhead">
        <div><div class="kicker">Ministry of Defence · South Block</div><h2>The Armed Forces</h2>
          <p class="muted small">Defence budget <b>{def === 0 ? 'baseline' : sgn(def)}</b> (set in Budget sessions) · Manpower {(D.man / 1000).toFixed(2)} million · Defence industry {Math.round(D.ind)}</p></div>
      </div>
      <div class="msvcs">{Object.keys(SVC).map(s => <Svc G={G} s={s} />)}</div>
      <p class="muted small mnote">Combat power is readiness plus kit. Readiness drifts towards what the budget pays for; kit ages a point a session until new equipment arrives. Low morale drags <span class="term" onClick={() => showTerm('readiness')}>readiness</span> down.</p>
      <div class="kicker">Borders and deployments</div>
      <Row l={<>Northern border, Hanlong <span class="muted">· Lungpa {M.postWord(D.dep.lungpa)}</span></>} v={D.thr.hl} col={tcol(D.thr.hl)} n={`${M.thrWord(D.thr.hl)} ${Math.round(D.thr.hl)}`} />
      <Row l={<>Western border, Mehran <span class="muted">· {M.postWord(D.dep.west)}</span></>} v={D.thr.mh} col={tcol(D.thr.mh)} n={`${M.thrWord(D.thr.mh)} ${Math.round(D.thr.mh)}`} />
      <Row l={<>Dandakaranya insurgency <span class="muted">· {D.dep.dan ? 'Army deployed' : 'Police only'}</span></>} v={D.ins} col={tcol(D.ins)} n={Math.round(D.ins)} />
      <Row l={<>Himavat unrest <span class="muted">· {D.dep.him ? 'Army deployed' : 'Police only'}</span></>} v={G.m.him} col={tcol(G.m.him)} n={Math.round(G.m.him)} />
      {D.mob > 0 && <Row l="Mobilisation in force" n={`${D.mob} session${D.mob > 1 ? 's' : ''}`} cls="warn" />}
      <p class="muted small">A threat above 60 brings a crisis to your desk. Its outcome rides on the readiness of the service that has to fight it.</p>
      {(() => { const WP = MODS.find(m => m.defPanel)?.defPanel; return WP ? h(WP, { G, act }) : null; })()}
      <div class="kicker">Civil-military relations</div>
      <div class="mchief"><Portrait id={chief} /><div><b>{CHARS[chief].n}</b><span class="muted small">Chief of Army Staff. {CHIEFS[chief].d}</span>
        <Row l="Army's trust in the government" v={D.civ} col={D.civ < 40 ? '#c0604f' : undefined} n={Math.round(D.civ)} />
        <Row l="Coup risk" v={D.coup} col="#c0604f" n={`${M.coupWord(D.coup)} ${D.coup}`} cls={D.coup >= 25 ? 'warn' : ''} /></div></div>
      <div class="mchief"><Portrait id={dm} /><div><b>{CHARS[dm].n}</b><span class="muted small">Defence Minister. {dm === 'nair' ? 'Reads every contract: domestic deals cost 10% less.' : 'Knows the system: fewer delays at Avanti Defence Works.'} Slip chance per session {Math.round(M.minMods(G).slip * 100)}%.</span></div></div>
    </div>
    <div class="mcol">
      <div class="kicker">Orders this session · {left} of {D.cap} left · Political capital {G.m.pc}</div>
      <div class="mords">{ords.map(([k, t, c, why]) => <button class="mord" disabled={!can || !!why} onClick={() => { sfx('page'); setSheet(k); }}><b>{t}</b><span>{why || (can ? c : 'South Block is busy until next session.')}</span></button>)}</div>
      <div class="kicker">Procurement</div>
      {D.proj.length ? D.proj.map(p => <div class="mproj"><div><b>{PROJ[p.k].n}</b><span class="muted small">{SUP[p.sup].l} · {mny(p.per)} a session{p.slip ? ` · ${p.slip} delay${p.slip > 1 ? 's' : ''}` : ''}</span></div>
        <div class="meta"><span>{p.left} session{p.left > 1 ? 's' : ''}</span><span class="muted small">{turnInfo(G.turn + p.left).label}</span></div>
        <Bar v={p.tot - p.left} max={p.tot + p.slip} /></div>) : <p class="muted small">Nothing on order. Kit ages a point every session.</p>}
      {D.got.length > 0 && <div class="mgot">{D.got.map(k => <span>{PROJ[k].n}</span>)}</div>}
      <div class="kicker">Defence running costs per session</div>
      {M.running(G).map(([l, v]) => <div class="mrow"><span>{l}</span><b class={v < 0 ? '' : 'good'}>{v < 0 ? '−' : '+'}{mny(v).slice(1)}</b></div>)}
      <div class="mrow tot"><span>Total, paid from the treasury</span><b class={run < 0 ? 'bad' : 'good'}>{run < 0 ? '−' : '+'}{mny(run).slice(1)}</b></div>
      <p class="muted small">Counted in the budget deficit, on top of the defence line. Each delay adds another session's payment.</p>
      {D.log.length > 0 && <><div class="kicker">Service record</div><div class="mlog">{[...D.log].reverse().slice(0, 6).map(l => <p><span class="muted">{turnInfo(l.t).label}</span> {l.s}</p>)}</div></>}
    </div>
    {sheet && <Sheet G={G} act={act} k={sheet} close={() => setSheet(null)} />}
  </div>;
}

/* ---------- order sheets ---------- */
function Opt({ t, d, cost, eff, dis, why, on, sel, btn }) {
  return <div class={'mopt ' + (sel ? 'sel' : '')}><div class="mo-t"><b>{t}</b>{d && <span class="muted small">{d}</span>}{eff && <Eff t={eff} />}{cost}</div>
    <button class="btn small" disabled={dis} onClick={on}>{dis && why ? why : btn || 'Order'}</button></div>;
}
function Sheet({ G, act, k, close }) {
  const D = G.mil;
  const go = fn => { sfx('stamp'); act(fn); close(); };
  const pc = n => G.m.pc < n;
  const Head = ({ kick, t, p, who }) => <div class="shead">{who && <Portrait id={who} />}<div style="flex:1"><div class="kicker">{kick}</div><h2>{t}</h2>{p && <p class="muted">{p}</p>}</div></div>;
  let body;
  if (k === 'procure') return <Procure G={G} act={act} close={close} />;
  if (k === 'exercise') body = <><Head kick="Orders · Training" t="Run an exercise" who={'coas'} p="Exercises buy readiness quickly. It fades unless the budget keeps paying." />
    <Opt t="Tri-service exercise Agni Rekha" d="Fifty thousand troops, two carriers, three hundred aircraft." eff="All services: readiness +5, morale +2. Old Guard +1." cost={<Cost pc={1} m={0.2} />} dis={pc(1)} why="Need 1 capital" on={() => go(g => ORD.exercise(g, 'joint'))} />
    <Opt t="Naval exercise with the Concord" d="A carrier group in the southern sea, under the cameras." eff="Navy readiness +6, Air Force +3. Concord +6, Hanlong −5. Northern threat −3." cost={<Cost pc={1} m={0.1} />} dis={pc(1)} why="Need 1 capital" on={() => go(g => ORD.exercise(g, 'cc'))} /></>;
  if (k === 'post') body = <><Head kick="Orders · Borders" t="Border posture" who="coas" p="More troops forward deter attacks and win fights, but cost money and tire the army." />
    {[['lungpa', 'Lungpa Pass, facing Hanlong', D.thr.hl, 'Hanlong'], ['west', 'Western front, facing Mehran', D.thr.mh, 'Mehran']].map(([f, n, thr, who]) => <div class="mfront"><div class="mo-t"><b>{n}</b><span class="muted small">Threat {M.thrWord(thr)} {Math.round(thr)} · now {M.postWord(D.dep[f])}</span>
      <Eff t={`Reinforcing: threat −6, ${who} −4, Old Guard +2, Stability +1, then ₹0.05 and army morale a session. Thinning: threat +3, ${who} +3, army trust −2.`} /><Cost pc={1} /></div>
      <div class="seg">{[0, 1, 2].map(l => <button class={D.dep[f] === l ? 'on' : ''} disabled={D.dep[f] === l || pc(1)} onClick={() => go(g => ORD.post(g, f, l))}>{M.postWord(l)}</button>)}</div></div>)}</>;
  if (k === 'internal') body = <><Head kick="Orders · Internal security" t="Internal deployments" who="coas" p="Soldiers can hold a district. They are not trained to win it." />
    <Opt t={D.dep.him ? 'Withdraw the army from Himavat' : 'Deploy the army in Himavat'} d={`Unrest ${Math.round(G.m.him)}. ${D.dep.him ? 'The army has held the checkpoints for months.' : 'The state police are stretched and hated.'}`}
      eff={D.dep.him ? 'Unrest −4, Stability −2, Minorities +2, Dawa +8, Old Guard −3, Grewal −5, army trust −3.' : 'Stability +3, Unrest +4, Freedom −2, Minorities −3, Dawa −10, Old Guard +2. Then Stability +0.5, Unrest +1 and ₹0.05 a session.'} cost={<Cost pc={1} />} dis={pc(1)} why="Need 1 capital" btn={D.dep.him ? 'Withdraw' : 'Deploy'} on={() => go(g => ORD.him(g, !D.dep.him))} />
    <Opt t={D.dep.dan ? 'Withdraw the army from Dandakaranya' : 'Deploy the army in Dandakaranya'} d={`Insurgency ${Math.round(D.ins)}. ${D.dep.dan ? 'Four brigades are in the forest.' : 'The rebels hold the forest at night.'}`}
      eff={D.dep.dan ? 'Insurgency +3, Minorities +1, army trust +2.' : 'Insurgency −6 now and −4 a session. Minorities −2, Freedom −1, Old Guard +2. Then ₹0.05 and army morale a session.'} cost={<Cost pc={1} />} dis={pc(1)} why="Need 1 capital" btn={D.dep.dan ? 'Withdraw' : 'Deploy'} on={() => go(g => ORD.dan(g, !D.dep.dan))} /></>;
  if (k === 'rec') body = <><Head kick="Orders · Manpower" t="Recruitment scheme" who="coas" p={`${(D.man / 1000).toFixed(2)} million in uniform. How Avanti recruits decides who serves, and who is angry about it.`} />
    {Object.entries(REC).map(([r, R]) => <Opt t={R.n} sel={D.rec === r} d={R.d} eff={`${R.per}.${r === 'short' ? ' On launch: Youth −5, Farmers −3, Panchnad −1.5, army trust −5.' : r === 'big' ? ' On launch: Youth +4, Workers +2, Unemployment −0.3, Old Guard +2.' : ''}`} cost={<Cost pc={2} />} dis={D.rec === r || pc(2)} why={D.rec === r ? 'In force' : 'Need 2 capital'} btn="Adopt" on={() => go(g => ORD.rec(g, r))} />)}</>;
  if (k === 'chief') {
    const early = G.turn < 8;
    body = <><Head kick="Orders · High command" t="The Army Chief" who={D.chief} p={`${CHARS[D.chief].n}. ${CHIEFS[D.chief].d}`} />
      <Opt t="Decorate the Chief" d="A medal at the investiture, a word in his ear, a photograph." eff={`Army trust +8, Old Guard +3, army morale +2${D.chief === 'grewal' ? ', Grewal +12' : ''}.`} cost={<Cost pc={1} />} dis={pc(1)} why="Need 1 capital" btn="Decorate" on={() => go(g => ORD.honour(g))} />
      {['chauhan', 'rana'].filter(id => id !== D.chief).map(id => <div class="mcand"><Portrait id={id} /><Opt t={`Appoint ${CHARS[id].n}`} d={`${CHARS[id].bio} ${CHIEFS[id].d}`} eff={`Coup risk cut to a third. Army trust −6, army morale −3, ${id === 'rana' ? 'Old Guard +4, Freedom −2, Reformists −3' : 'Old Guard −4, Reformists +3'}.${D.chief === 'grewal' ? ' Grewal will not forgive it.' : ''}`} cost={<Cost pc={2} />} dis={early || pc(2)} why={early ? 'From Winter 2032' : 'Need 2 capital'} btn="Appoint" on={() => go(g => ORD.replace(g, id))} /></div>)}
      {early && <p class="muted small">A chief's tenure is protected for his first two years. You can replace him from the Winter Session of 2032.</p>}</>;
  }
  if (k === 'pay') body = <><Head kick="Orders · Welfare" t="Clear the pay arrears" who="coas" p="The seventh pay commission's arrears have been owed to soldiers and veterans for three years." />
    <Opt t="Pay the arrears by Diwali" eff="All services: morale +7. Army trust +5, Old Guard +2, Farmers +1." cost={<Cost pc={1} m={0.3} />} dis={pc(1)} why="Need 1 capital" btn="Pay" on={() => go(g => ORD.pay(g))} /></>;
  if (k === 'mob') body = <><Head kick="Orders · War footing" t="General mobilisation" who="coas" p="Recall the reserves, cancel leave, requisition the railways. Both neighbours will see it within the hour." />
    <Opt t="Mobilise for two sessions" eff="All readiness +12, both border threats −10, Hanlong and Mehran −8, Stability +2, Middle class +2, Growth −0.2, Business −2. Battle odds +10% while in force. Then ₹0.2 and army morale a session, and coup risk rises." cost={<Cost pc={2} m={0.4} />} dis={pc(2)} why="Need 2 capital" btn="Mobilise" on={() => go(g => ORD.mobilise(g))} /></>;
  return <div class="overlay" onClick={close}><div class="sheet msheet" onClick={e => e.stopPropagation()}>{body}<div class="sfoot"><button class="btn ghost" onClick={close}>Close</button></div></div></div>;
}

function Procure({ G, act, close }) {
  const D = G.mil;
  const avail = Object.keys(PROJ).filter(k => !D.got.includes(k) && !D.proj.some(p => p.k === k));
  const [sel, setSel] = useState(avail[0]);
  const P = PROJ[sel];
  const go = (s) => { sfx('stamp'); act(g => ORD.procure(g, sel, s)); close(); };
  const fxText = s => { const f = P.sup[s].fx || ''; const o = E.parseFx(f).map(x => `${E.fxLabel(x.k)} ${sgn(x.v)}`); return o.join(', '); };
  return <div class="overlay" onClick={close}><div class="sheet wide msheet" onClick={e => e.stopPropagation()}>
    <div class="shead"><Portrait id={M.defMin(G) || 'sandhu'} /><div style="flex:1"><div class="kicker">Orders · Procurement</div><h2>Order equipment</h2><p class="muted">Every contract is paid a slice per session until delivery. Treasury now {money(G.m.treas)}.</p></div></div>
    {!avail.length ? <p>Every programme is ordered or delivered.</p> : <div class="mproc">
      <div class="mplist">{avail.map(k => <button class={'mchoice ' + (sel === k ? 'sel' : '')} onClick={() => { sfx('click'); setSel(k); }}><b>{PROJ[k].n}</b><span class="muted small">{SVC[PROJ[k].svc]}</span></button>)}</div>
      <div><p class="mpd"><b>{P.n}.</b> {P.d} <Eff t={`On delivery: ${SVC[P.svc]} kit +${P.m}, readiness +${P.r}, morale +4. Old Guard +2.${P.note ? ' ' + P.note + '.' : ''}`} /></p>
        {Object.keys(P.sup).map(s => { const c = M.supCost(G, sel, s), t = P.sup[s].t; const f = fxText(s); return <Opt t={`${SUP[s].n}: ${SUP[s].l}`} d={SUP[s].d}
          eff={`${t} sessions, due ${turnInfo(G.turn + t).label}. ${s === 'dom' ? `Defence industry +1.5 a session, jobs, Workers +1. Slip risk ${Math.round(M.minMods(G).slip * 100)}% a session.` : 'Arrives on time.'}${f ? ' ' + f + '.' : ''}`}
          cost={<Cost pc={1} per={`${mny(c)} total, ${mny(c / t)} a session`} />} dis={G.m.pc < 1 || D.proj.length >= 3} why={D.proj.length >= 3 ? 'Three running' : 'Need 1 capital'} btn="Sign" on={() => go(s)} />; })}
      </div></div>}
    {D.proj.length > 0 && <><div class="kicker">Cancel a programme</div>{D.proj.map((p, i) => <Opt t={`Cancel ${PROJ[p.k].n}`} d="Money already paid is lost." eff={`Old Guard −3, army trust −4, ${p.sup === 'cc' ? 'Concord −6' : p.sup === 'kh' ? 'Hanlong −3' : 'Workers −2'}. Saves ${mny(p.per)} a session.`} cost={<Cost />} btn="Cancel" on={() => { sfx('stamp'); act(g => ORD.cancel(g, i)); close(); }} />)}</>}
    <div class="sfoot"><button class="btn ghost" onClick={close}>Close</button></div>
  </div></div>;
}

/* ---------- coup ending ---------- */
function CoupEnd({ G }) {
  const lines = ['The Army Council announced on the radio that the Republic was "in safe hands". Parliament was suspended the same morning.', 'You were taken to a guest house in the cantonment. The tea was good. The door was locked.'];
  if (G.flags.emergency) lines.push('The generals cited your own Emergency as their precedent. The irony was not lost on the foreign press, who were expelled a week later.');
  if (G.mil.kia) lines.push(`${G.mil.kia} soldiers had died under your orders. None of them, the Council said, had died for this.`);
  lines.push((G.rel.nandini || 0) >= 0 ? 'Nandini was allowed one visit a month. She brought newspapers. Most of the pages were blank.' : 'Nandini did not visit.');
  lines.push(`${G.laws.length} laws and ${G.amends.length} amendments passed under your government. The Council suspended all of them.`);
  return <div class="ending"><SceneBg bg="night" /><div class="epanel">
    <div class="kicker">Epilogue</div><h1>The Generals' Republic</h1><p class="lede">The army took Indrapur in a single night. Avanti did not resist; it waited, and then it was too late.</p>
    {lines.map(l => <p>{l}</p>)}
    <div class="sfoot"><button class="btn primary" onClick={() => { E.wipe(); location.reload(); }}>Play again</button></div>
  </div></div>;
}

register({ ...M.MIL, tabs: [{ id: 'def', label: 'Defence', Comp: DefenceTab, before: 'econ' }], phases: { milcoup: CoupEnd } });
