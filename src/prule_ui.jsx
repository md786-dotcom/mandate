// President's Rule screens: the Governor's report in the Cabinet Room, the floor test, Rashtrapati Sadan,
// Parliament's resolution, the Supreme Court, the Governor's files, the six-month review, and a Nation panel.
import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { register } from './registry.js';
import { PARTIES, STATES, CHARS, turnInfo } from './world.js';
import { Rich, Hints, Bar, pct, Portrait, SceneBg, E, sfx, reLines, useReveal, Line, Typing, ReplyNote } from './ui.jsx';
import { Division } from './parl_ui.jsx';
import * as PR from './prule.js';
import css from './prule.css';

if (typeof document !== 'undefined') { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const nm = id => CHARS[id]?.n || id;
const last = id => nm(id).split(' ').slice(-1)[0];
const ps = G => G.flags.neha_gone ? 'desai' : 'neha';
const P = p => PARTIES[p] || PARTIES.oth;
const when = G => turnInfo(Math.min(G.turn, 30)).start;
const SN = st => STATES[st].name;
const ORD = n => ['', 'first', 'second', 'third', 'fourth', 'fifth'][n] || n + 'th';
const stepOf = (c, stage) => stage === 'report' || stage === 'floor' ? 1 : stage === 'president' ? 2 : stage === 'parl' ? 3 : stage === 'exp' || stage === 'poll' ? 5 : 4;

function Track({ at }) {
  return <div class="prtrack">{PR.TRACK.map(([k, l], i) => <span class={i < at ? 'did' : i === at ? 'now' : ''}><i>{i + 1}</i>{l}</span>)}</div>;
}

/* ---------- documents ---------- */
function Gazette({ no, date, title, sub, children, sig, note }) {
  return <div class="gz">
    <div class="gz-top"><span>Regd. No. IND/{no}</span><span>{date}</span></div>
    <div class="gz-name">The Gazette of Avanti</div>
    <div class="gz-kind">Extraordinary</div>
    <div class="gz-part">Part II · Section 3 · Sub-section (i)</div>
    <div class="gz-auth">Published by Authority</div>
    {title && <h3 class="gz-title">{title}</h3>}
    {sub && <div class="gz-sub">{sub}</div>}
    <div class="gz-body">{children}</div>
    {sig && <div class="gz-sig">{sig}</div>}
    {note && <div class="gz-note">{note}</div>}
  </div>;
}
const reportParas = (G, c) => {
  const S = STATES[c.st], A = c.asm, cap = PR.CAPS[c.st];
  const m = {
    maj: [`On the night of the ${ORD(2 + (G.turn % 3))} of this month, ${A.def} members of the ${P(c.party).name} legislature party wrote to me withdrawing their support from the Ministry headed by ${c.cmName}. They are at present outside the State${c.st === 'pur' ? ', at a resort in Saurashtra' : ''}, and have not answered my office.`, `The Legislative Assembly has ${A.N} members; ${A.maj} are required for a majority. On the letters before me the Ministry commands ${A.maj - A.def}.`, `The Chief Minister has asked for time to prove the Ministry\u2019s majority on the floor of the House, and alleges that the members were induced to leave by money and threats.`],
    riot: [`Communal violence that began in ${cap} has spread to ${4 + (G.turn % 4)} districts. ${18 + (G.turn * 7) % 23} persons are dead. Shops and places of worship have been burned on both sides.`, `The State Police have not acted, and in places have stood aside while crowds moved through. Two Ministers of the State Government made speeches on the first evening that my officers regard as incitement.`, `The Chief Minister has declined my advice to call in central forces, describing the violence as "a spontaneous reaction".`],
    insurg: [`Armed groups now move openly in ${3 + (G.turn % 3)} districts of ${S.name}. Police stations have been abandoned after dark. District officers report that rents are collected by the insurgents, not the State.`, `The State Government has opened talks with the groups without informing the Union, and has withdrawn police from the roads they asked it to leave.`, `I am informed that elections to local bodies cannot be held in a third of the State.`],
    defy: [`The State Government has refused, by a resolution of its Cabinet, to implement directions issued by the Union, and the Chief Minister has said on television that "the State will not obey Indrapur".`, `District officers have been instructed in writing to ignore communications from the Union ministries. Two central officers have been prevented from entering the Secretariat.`, `The administration otherwise continues to function.`],
    req: [`I refer to the Ministry of Home Affairs' letter asking for a report on the situation in the State.`, `There have been incidents of violence in ${2 + (G.turn % 3)} districts, and protests against the State Government in ${cap}. The administration is under strain, and the opposition alleges corruption in several departments.`, `The Government of the State is, however, functioning, and commands a majority in the Assembly.`]
  }[c.reason];
  const rec = c.reason === 'req' ? 'I leave it to the Union Government to take such action as it may deem fit.' : 'I am satisfied that a situation has arisen in which the Government of the State cannot be carried on in accordance with the provisions of the Constitution, and I recommend action under Article 356(1).';
  return [...m, rec];
};
function ReportDoc({ G, c }) {
  const S = STATES[c.st];
  return <div class="gz gz-rep">
    <div class="gz-stamp">Secret</div>
    <div class="gz-top"><span>Raj Bhavan, {PR.CAPS[c.st]}</span><span>{when(G)}</span></div>
    <div class="gz-name sm">Report of the Governor of {S.name}</div>
    <div class="gz-part">Under Article 356(1) of the Constitution</div>
    <div class="gz-to">To: The President of Avanti<br />Through: The Ministry of Home Affairs, Indrapur</div>
    <div class="gz-body">{reportParas(G, c).map((p, i) => <p><b>{i + 1}.</b> {p}</p>)}</div>
    <div class="gz-sig">{c.governor}<span>{c.st === 'ind' ? 'Lieutenant Governor' : 'Governor of ' + S.name}</span></div>
  </div>;
}
function Proclamation({ G, c, close }) {
  const S = STATES[c.st];
  return <div class="overlay prdocov"><div class="prdocsheet sheet">
    <Gazette no={`${2030 + Math.floor(G.turn / 3)}/${300 + G.turn * 7 + S.ls}`} date={`Indrapur, ${when(G)}`} title="Proclamation" sub={`Under article 356 of the Constitution, in relation to the State of ${S.name}`}
      sig={<>Gyanendra Bose<span>President of Avanti</span></>} note={c.bose.protest ? 'Signed on the second submission of the Council of Ministers\u2019 advice. The President\u2019s note of dissent is on the file.' : c.bose.pressed ? 'Signed on the advice of the Council of Ministers. The President has recorded his reservations.' : null}>
      <p>Whereas I, Gyanendra Bose, President of Avanti, have received a report from the Governor of the State of {S.name} and, after considering the report and other information received by me, am satisfied that a situation has arisen in which the Government of that State cannot be carried on in accordance with the provisions of the Constitution;</p>
      <p>Now, therefore, in exercise of the powers conferred by article 356 of the Constitution, I hereby proclaim that I</p>
      <p class="gz-cl">(a) assume to myself as President of Avanti all functions of the Government of the State of {S.name}, and all powers vested in or exercisable by the Governor of that State;</p>
      <p class="gz-cl">(b) declare that the powers of the Legislature of the said State shall be exercisable by or under the authority of Parliament;</p>
      <p class="gz-cl">(c) direct that the Legislative Assembly of the State shall be kept in suspended animation.</p>
    </Gazette>
    <p class="prsheet-note">Both Houses of Parliament must approve the proclamation within two sessions, or it lapses. {c.court ? `${c.cmName} has already filed a petition in the Supreme Court.` : ''}</p>
    <div class="sfoot"><button class="btn primary" onClick={() => { sfx('page'); close(); }}>Back to the desk</button></div>
  </div></div>;
}
function Judgment({ G, c, r, close }) {
  const S = STATES[c.st], yr = 2030 + Math.floor(G.turn / 3);
  return <div class="overlay prdocov"><div class="prdocsheet sheet">
    <div class="gz gz-court">
      <div class="gz-top"><span>Reportable</span><span>{when(G)}</span></div>
      <div class="gz-name sm">In the Supreme Court of Avanti</div>
      <div class="gz-part">Civil Original Jurisdiction · Writ Petition (Civil) No. {180 + G.turn * 3} of {yr}</div>
      <div class="gz-parties"><span>{c.cmName} and another</span><em>Petitioners</em><span class="vs">versus</span><span>Union of Avanti and others</span><em>Respondents</em></div>
      <h3 class="gz-title">{r.struck ? 'Judgment: the proclamation is quashed' : 'Judgment: the petition is dismissed'}</h3>
      <div class="gz-body">
        {r.struck ? <>
          <p><b>1.</b> In Mallappa v. Union of Avanti this Court held that the satisfaction of the President under article 356 is not immune from review, and that it must rest on material which a reasonable person could act upon.</p>
          <p><b>2.</b> {c.reason === 'maj' ? 'The majority of a Ministry is to be tested on the floor of the House and not in the drawing room of Raj Bhavan. No such test was held.' : c.reason === 'req' ? 'The Governor\u2019s report was solicited by the Union and itself records that the Government of the State was functioning. It cannot bear the weight placed upon it.' : 'The material shows disorder, which the Constitution answers with article 355 and central forces. It does not show a failure of the constitutional machinery.'}</p>
          <p><b>3.</b> The proclamation is quashed. The Ministry headed by {c.cmName} stands restored with immediate effect. Majority of the bench: {r.maj} to {9 - r.maj}.</p>
        </> : <>
          <p><b>1.</b> Mallappa v. Union of Avanti permits this Court to examine the material before the President. It does not permit the Court to substitute its own satisfaction for his.</p>
          <p><b>2.</b> The Governor\u2019s report and the papers placed before us disclose relevant material bearing on {c.reason === 'maj' ? 'the loss of the Ministry\u2019s majority, which was tested and found wanting' : c.reason === 'insurg' ? 'the collapse of the administration in the affected districts' : 'a failure of the State Government to discharge its constitutional duties'}.</p>
          <p><b>3.</b> The petition is dismissed. Majority of the bench: {r.maj} to {9 - r.maj}. {9 - r.maj > 0 ? 'A dissent is recorded separately, and will be quoted for longer than the majority.' : ''}</p>
        </>}
      </div>
      <div class="gz-sig">{nm('cj')}<span>Chief Justice of Avanti</span></div>
    </div>
    <p class="prsheet-note">{r.struck ? `The odds against you were ${pct(r.risk * 100)}. ${SN(c.st)} has its government back, and the Court has its precedent.` : `The risk had been ${pct(r.risk * 100)}. President\u2019s Rule in ${SN(c.st)} continues.`}</p>
    <div class="sfoot"><button class="btn primary" onClick={() => { sfx('page'); close(); }}>Back to the desk</button></div>
  </div></div>;
}

/* ---------- a scene in the process ---------- */
// step: {lines, choices, side}; a choice: {text, fx, re, run(g) -> {next?: step, say?: lines, end?: label, sheet?, chain?}, note, hide, dis}
const norm = (G, ls) => reLines(G, ls || []);
function PrScene({ G, act, close, bg, left, who, title, place, cast, first, at, onEnd }) {
  const [step, setStep] = useState(first);
  const [log, setLog] = useState([]);
  const [res, setRes] = useState(null);
  const RV = useReveal(400);
  const ref = useRef();
  useEffect(() => { RV.start(norm(G, step.lines)); }, [step]);
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [RV.shown.length, RV.typing, res, step]);
  const all = [...log, ...RV.shown];
  const speaking = RV.next?.sp || [...all].reverse().find(x => x.sp && !x.you)?.sp || who;
  const pick = c => {
    sfx('choice');
    const re = reLines(G, c.re).map(l => ({ ...l, re: 1 }));
    let out = null;
    act(g => { if (c.fx) E.applyFx(g, c.fx); out = c.run ? c.run(g) || {} : {}; });
    setLog([...all, { you: 1, text: c.text }]);
    setRes(out);
    RV.start([...re, ...norm(G, out.say).map(l => ({ ...l, re: 1 }))]);
  };
  const goOn = () => { sfx('click'); setLog(all); setRes(null); setStep(res.next); };
  const fin = () => { sfx('page'); onEnd ? onEnd(res) : close(); };
  const choices = step.choices.filter(c => !c.hide);
  return <div class="dialogue prdlg" onClick={() => RV.step()}>
    <SceneBg bg={bg} />
    {left ? <div class="prleft" onClick={e => e.stopPropagation()}>{left}</div>
      : <div class="stage">{speaking && CHARS[speaking] && <><Portrait id={speaking} /><div class="nameplate"><b>{nm(speaking)}</b><span>{CHARS[speaking].r}</span></div></>}</div>}
    <aside class="panel" onClick={e => e.stopPropagation()}>
      <div class="phead"><b>{title}</b><span>{place}</span>{at != null && <Track at={at} />}</div>
      {cast && <div class="prcast">{cast.filter(Boolean).map(id => <span class={'prc' + (E.speakerId(G, id) === speaking ? ' on' : '')} title={nm(E.speakerId(G, id))}><Portrait id={E.speakerId(G, id)} /><em>{last(E.speakerId(G, id))}</em></span>)}</div>}
      <div class="log" ref={ref} onClick={() => RV.step()}>
        {step.side}
        {all.map((x, i) => <Line G={G} x={x} key={i} />)}
        {RV.typing && <Typing x={RV.next} />}
        {res?.side}
      </div>
      <div class="choices">
        {RV.left ? <button class="choice cont" onClick={() => RV.step()}>Continue</button>
          : res ? (res.next ? <button class="choice cont" onClick={goOn}>Continue</button> : <button class="choice cont end" onClick={fin}>{res.end || 'Back to the desk'}</button>)
            : choices.map((c, i) => { const cost = E.pcCost(c.fx || ''); const dis = cost > G.m.pc || c.dis; return <button class="choice" disabled={dis} onClick={() => pick(c)}><span class="num">{i + 1}.</span><span><Rich G={G} text={c.text} />{cost ? <span class="cost"> [{cost} political capital]</span> : null}{c.note && <span class="cost"> [{c.note}]</span>}<Hints fx={c.fx || ''} /></span></button>; })}
      </div>
    </aside>
  </div>;
}
function Dossier({ G, c, rows }) {
  return <div class="prdos">{rows.filter(Boolean).map(([k, v, cls]) => <div><span>{k}</span><b class={cls || ''}>{v}</b></div>)}</div>;
}
const mClass = m => m >= 60 ? 'good' : m < 45 ? 'bad' : '';

/* ---------- 1. the Governor's report, in the Cabinet ---------- */
const HOME = {
  thakur: { maj: 'A government that cannot count its own legislators cannot govern, sir. Impose it, and let the dust settle under the Governor.', riot: 'The state police stood and watched. Give me the state for six months and I will give you back a quiet one.', insurg: 'They negotiate with the men who shoot my constables. Central rule, and let the forces do their work.', defy: 'A Chief Minister who tears up the Union\u2019s orders on television is daring us. I would take the dare.', req: 'The report is what we asked for. The Governor has done his part. Now we do ours.' },
  fatima: { maj: 'The Chief Minister claims the numbers. There is a place to find out: the floor of the House. Anything else, the Court will undo.', riot: 'Send the forces, by all means. Dismissing the government is a different thing, and the Court has said so.', insurg: 'If the state cannot hold its own districts, the case is real. I still want the Governor\u2019s evidence in writing before anyone signs.', defy: 'Defiance is a dispute, Prime Minister, not a breakdown. Disputes go to the Supreme Court, not to Rashtrapati Sadan.', req: 'We asked for this report. Everyone in Avanti will know we asked. I would not stake the government on it.' },
  yadav: { maj: 'Dismiss them and we look like the RDP in the old days. Give her a floor test. If she falls, let her fall by herself.', riot: 'My people in the villages want the burning stopped. They do not care who signs the order, only that someone does.', insurg: 'The forest people have been promised everything by everyone. Central rule will not feed them, but it might stop the shooting.', defy: 'He wants a fight because a fight is good for him. Central rule would be the best present we could give him.', req: 'The Governor wrote what we asked him to write. The voters can read too.' },
  x: { maj: 'The numbers have gone, sir. The question is whether we test them on the floor or in Raj Bhavan.', riot: 'The state police have failed. The constitutional question is whether the state government has, too.', insurg: 'The state has lost control of its own districts. That is the strongest case the Constitution allows.', defy: 'They have refused the Union\u2019s orders in writing. It is a provocation. Whether it is a breakdown is another matter.', req: 'The report is thin, sir. It says what we asked, and not much more.' }
};
function cabinet(G, c) {
  const S = STATES[c.st], hm = HOME[G.cabinet.home] ? G.cabinet.home : 'x';
  const ifM = PR.merits(G, { ...c, floorDone: c.floorDone });
  const prt = c.party === 'dsk' ? null : G.coalition.includes('dsk') ? 'elango' : G.coalition.includes('ksd') && c.party !== 'ksd' ? 'mahender' : null;
  const L = [[null, `The Cabinet Room, a little after nine. The Governor\u2019s report from ${S.name} lies on the table in a red folder marked Secret.${c.src === 'req' ? ' It arrived three weeks after the Home Ministry asked for it.' : ''}`], ['home', HOME[hm][c.reason]]];
  if (prt === 'elango') L.push(['elango', c.party === 'jpp' ? 'Your own state, Arvind. At least nobody can say you only do it to your enemies. I would still like it in writing that this is not a habit.' : `Today it is ${S.name}. Every Chief Minister in the south is asking whose turn it is tomorrow. Perhaps mine. Think carefully before you teach the Governors this trick.`]);
  else if (prt === 'mahender') L.push(['mahender', `My farmers do not care for Governors. But I care what a Prime Minister can do to a state that disagrees with him. Panchnad disagrees with you often.`]);
  if (c.party === 'dsk' || c.party === 'ksd') L.push([ps(G), `${nm(PR.LEADX[c.party])} has called eleven times, sir. If his government is dismissed, his party leaves yours the same hour. He did not raise his voice once, which worried me more.`]);
  L.push(['dubey', c.party === 'jpp' ? 'Our own government, Arvind-ji. If you must, do it quickly, and let me choose the next Chief Minister.' : G.coalition.includes(c.party) ? 'Dismissing an ally? Even I would not, Arvind-ji, and I have done most things.' : `Six months of central rule, and we fight ${S.name} with the machine in our hands. I would not waste this, Arvind-ji.`]);
  L.push([ps(G), `The Attorney General\u2019s note runs to one page. ${ifM >= 60 ? 'She thinks the material would satisfy the Court.' : ifM >= 45 ? 'She calls the material arguable and the bench unpredictable.' : 'She does not think it would survive the Supreme Court. She has underlined the word Mallappa twice.'}${c.reason === 'maj' && !c.floorDone ? ' She would hold a floor test first.' : ''}`]);
  return { L, prt, ifM };
}
function ReportStage({ G, sc, act, close, chain }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st, S = STATES[st];
  const [{ L, prt, ifM }] = useState(() => cabinet(G, c));
  const mark = g => PR.markDone(g, g.prule[st], sc);
  const hard = c.reason === 'riot' || c.reason === 'insurg';
  const choices = [
    { text: `Impose President\u2019s Rule. The advice goes to the President tonight.`, fx: 'pc-1', run: g => { mark(g); PR.toPresident(g, st); return { end: 'To Rashtrapati Sadan', chain: 'president' }; },
      re: [['home', G.cabinet.home === 'fatima' ? 'Then I will draft it myself, sir, so that at least it is drafted properly.' : 'The proclamation will be with the President by midnight.'], prt ? [prt, prt === 'elango' ? 'I will tell Dakshina you thought about it for an evening. They will draw their own conclusions.' : 'I will not vote against it. I will not forget it either.'] : [null, `Nobody looks at the red folder now. Dubey is already writing names on the back of an envelope.`]] },
    { text: c.reason === 'maj' ? `Give ${c.cmName} a floor test. Let the Assembly decide.` : `Ask ${c.cmName} to prove a majority on the floor first.`, fx: 'free+1', hide: c.floorDone, run: g => { mark(g); PR.toFloor(g, st); return { end: 'To the Assembly', chain: 'floor' }; },
      re: [['home', 'I will have the Governor summon the Assembly within the week. With observers, if you want it clean.'], ['dubey', 'A floor test. In my day we called that leaving it to chance.']] },
    { text: hard ? 'Send central forces, but leave the state government in place.' : 'Send central forces and a stern letter. The government stays.', run: g => { mark(g); PR.sendForces(g, st); return { end: 'Back to the desk' }; },
      re: [[G.cabinet.home === 'fatima' ? 'home' : ps(G), 'Help without the takeover. They will call it weakness, and they will be wrong.'], [null, `${c.cmName}\u2019s office issues a statement thanking the Centre for its "cooperation". The word is in quotation marks in every newspaper.`]] },
    { text: 'Reject the report. The Governor has overstepped.', run: g => { mark(g); PR.rejectReport(g, st); return { end: 'Back to the desk' }; },
      re: [['dubey', 'You are throwing away a gift, Arvind-ji. The other side would not have.'], [null, `In ${PR.CAPS[st]}, ${c.governor} reads the Home Ministry\u2019s reply twice, and cancels his dinner.`]] }
  ];
  const side = <Dossier G={G} c={c} rows={[['Grounds', PR.REASONS[c.reason].t], ['State government', `${P(c.party).short}, ${c.cmName}`], ['Assembly', `${c.asm.N} seats, ${c.asm.maj} for a majority`], ['If imposed today', PR.meritLabel(ifM), mClass(ifM)], ['The President', { sign: 'Likely to sign', ask: 'Will want answers', return: 'May send it back' }[PR.boseView(G, c)]]]} />;
  return <PrScene G={G} act={act} close={close} bg="office" left={<ReportDoc G={G} c={c} />} title={sc.title} place={sc.place} at={1} cast={['home', prt, 'dubey', ps(G)]}
    first={{ lines: L, choices, side }} onEnd={r => r?.chain ? chain(r.chain) : close()} />;
}

/* ---------- 2. the floor test ---------- */
function FloorTally({ r }) {
  return <div class="prtally"><div class="prtl"><span>Ayes <b>{r.yes}</b></span><span>Noes <b>{r.no}</b></span><span class={r.won ? 'good' : 'bad'}>{r.won ? 'Majority proved' : 'Majority lost'}</span></div>
    <div class="tbar"><i class="ay" style={{ width: r.yes / r.N * 100 + '%' }} /><i class="no" style={{ width: r.no / r.N * 100 + '%' }} /><span class="need" style={{ left: r.maj / r.N * 100 + '%' }} /></div></div>;
}
function FloorStage({ G, sc, act, close, chain }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st, S = STATES[st], A = c.asm, restore = c.floorMode === 'restore';
  const alt = PR.altParty(G, c);
  const mark = g => PR.markDone(g, g.prule[st], sc);
  const lines = [
    [null, `The ${S.name} Legislative Assembly meets under armed guard. ${A.N} members; ${A.maj} make a majority. ${restore ? `The Governor has invited ${c.cmName} to prove that the ${P(c.party).short} can still command the House.` : c.reason === 'maj' ? `The ${A.def} legislators who left are back from ${st === 'pur' ? 'Saurashtra' : 'their resort'}, in a bus with the curtains drawn.` : `${c.cmName} claims ${A.cm} members.`}`],
    [c.gov, restore ? 'The House has been asleep for months, Prime Minister. It will wake up hungry.' : 'The Speaker is the Chief Minister\u2019s man. The members are their own men, mostly. The vote is by division, and the cameras are in.'],
    [ps(G), 'Our party managers say a few members are "open to conversation". They would like to know whether you want them to have it.']
  ];
  const go = how => g => {
    mark(g);
    const r = PR.floorTest(g, st, how);
    const say = [[null, `The Speaker reads the slip twice before he reads it out. Ayes ${r.yes}. Noes ${r.no}.`]];
    if (r.won) { say.push([null, restore ? `${c.cmName} is Chief Minister again. President\u2019s Rule in ${S.name} is over.` : `${c.cmName} has the majority. The Governor\u2019s report goes back into its red folder, permanently.`]); return { say, side: <FloorTally r={r} />, end: 'Back to the desk' }; }
    say.push([null, `${c.cmName} has lost the House. Outside, the ${P(alt).short} is already handing out sweets.`]);
    const next = {
      lines: [[c.gov, `The ${P(alt).name} says it can form a government. ${restore ? 'Or the Assembly can be dissolved and the people asked.' : 'Or the Cabinet can advise the President, and this time the case is strong.'}`]],
      side: <FloorTally r={r} />,
      choices: [
        { text: `Let the Governor invite the ${P(alt).short} to form a government.`, run: g2 => { PR.markDone(g2, g2.prule[st], sc); PR.inviteAlt(g2, st); return { end: 'Back to the desk' }; }, re: [[c.gov, `I will swear them in at ten tomorrow. ${alt === 'jpp' ? 'Your party will want the larger hall.' : 'The outgoing Chief Minister has asked not to attend.'}`]] },
        restore ? { text: 'Dissolve the Assembly. Fresh elections.', run: g2 => { PR.markDone(g2, g2.prule[st], sc); PR.callPoll(g2, st); return { end: 'Back to the desk' }; }, re: [[ps(G), 'The Election Commission can hold it next session, sir. The Governor stays in charge until then.']] }
          : { text: 'Advise President\u2019s Rule. The Assembly has had its chance.', fx: 'pc-1', run: g2 => { PR.markDone(g2, g2.prule[st], sc); PR.toPresident(g2, st); return { end: 'To Rashtrapati Sadan', chain: 'president' }; }, re: [['home', 'The floor test was held, the majority failed. Even Mallappa is on our side tonight.']] }
      ]
    };
    return { say, side: <FloorTally r={r} />, next };
  };
  const choices = [
    { text: 'Let the Speaker conduct it by the book.', run: go('straight'), re: [[c.gov, 'By the book, then. I will sit in the gallery and look impartial. It is most of the job.']] },
    { text: 'Send central observers and film every vote.', fx: 'treas-0.01', run: go('observers'), re: [[ps(G), 'Three observers and four cameras, sir. Nobody will be able to say afterwards that they were not seen.']] },
    { text: 'Let the party managers talk to the waverers.', run: go('manage'), note: 'the press will hear of it', re: [['dubey', 'Talk is cheap, Arvind-ji. That is why it works so well.'], [null, 'Two members of the Assembly are seen leaving a hotel in the small hours. They do not look at the photographers.']] }
  ];
  return <PrScene G={G} act={act} close={close} bg="parl" who={c.gov} title={sc.title} place={sc.place} at={1} first={{ lines, choices, side: <Dossier rows={[['Majority needed', `${A.maj} of ${A.N}`], ['Claimed by the Chief Minister', restore ? 'Unknown' : c.reason === 'maj' ? `${A.maj - A.def} plus the ${A.def} who left` : A.cm], ['Grounds', PR.REASONS[c.reason].t]]} /> }} onEnd={r => r?.chain ? chain(r.chain) : close()} />;
}

/* ---------- 3. the President ---------- */
const BOSE_Q = {
  maj: ['The Governor says the Chief Minister has lost the majority. The Chief Minister says otherwise. The Constitution has a room for settling that question, Prime Minister, and it is not this one.', 'Has the Chief Minister been allowed to prove a majority on the floor of the House?'],
  riot: ['I count the districts in the Governor\u2019s report. There are two pages of them. I also count the districts where nothing is burning, and there are more.', 'Is this a breakdown of the constitutional machinery, or of law and order? The answer to one is soldiers. The answer to the other is me.'],
  insurg: ['The Governor writes that the State has lost a third of its territory to men with rifles. I believe him. I would like to know why it took a year for anyone to write it down.', 'If I sign, what will the Union do in six months that the State could not?'],
  defy: ['A Chief Minister defies a central direction. It is unpleasant. It has happened before, and the Supreme Court sorted it out without me.', 'Why does a dispute between governments come to me, and not to the Court?'],
  req: ['This report was written after the Home Ministry asked for it. I have been in public life for forty years, Prime Minister. I know what a commissioned report reads like.', 'Who wrote the first draft?']
};
function PresStage({ G, sc, act, close, chain, show }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st, S = STATES[st];
  const [view] = useState(() => c.bose.returned ? 'return' : PR.boseView(G, c));
  const m = PR.merits(G, c);
  const mark = g => PR.markDone(g, g.prule[st], sc);
  const sign = (g, protest) => { mark(g); PR.proclaim(g, st, protest); return { end: 'Read the proclamation', sheet: 'procl' }; };
  const floorOpt = { text: 'Then let the Assembly decide. We will order a floor test.', hide: c.floorDone, run: g => { mark(g); PR.toFloor(g, st); return { end: 'To the Assembly', chain: 'floor' }; }, re: [['bose', 'Thank you. I find I sleep better when the Assembly does the counting.']] };
  const dropOpt = { text: 'Withdraw the advice. The government stays.', run: g => { mark(g); PR.withdraw(g, st); return { end: 'Back to the desk' }; }, re: [['bose', 'A Prime Minister who can change his mind. Do not tell the newspapers; they will think it a weakness.']] };
  const sendBack = { text: 'Send it back unchanged. The Cabinet has reconsidered, and advises the same.', fx: 'pc-1 free-2 @bose-15', run: g => sign(g, true), re: [['bose', 'Then I will sign it, and I will write a note for the file. One day someone will read the file.'], [null, 'He signs slowly, in full, with the fountain pen he used at his swearing-in.']] };
  const retLines = [['bose', 'I am returning the Cabinet\u2019s advice for reconsideration. You may send it back to me. If you do, I will sign it, because the Constitution says I must.'], ['bose', 'I would like you to think, before you do, about what it means for a President to sign something because he must.']];
  const returnStep = { lines: retLines, choices: [sendBack, floorOpt, dropOpt] };
  const open = [null, `Rashtrapati Sadan, a quarter to midnight. President Bose receives you in the small study, not the Durbar Hall. The Cabinet\u2019s advice on ${S.name} lies open on his desk, under his reading glasses.`];
  let lines, choices;
  if (view === 'sign') {
    lines = [open, ['bose', `I have read the Governor\u2019s report twice, Prime Minister, and the Cabinet\u2019s note once, which was enough.`], ['bose', m >= 60 ? 'The material is sufficient. I do not enjoy this part of the office. I will sign.' : 'The material is thin in places, but it is material. I will sign, and I will hope the Court reads it the way I have.']];
    choices = [{ text: '"Thank you, Mr President."', run: g => sign(g, false), re: [['bose', 'Do not thank me. I have just dismissed a government that lakhs of people voted for. Thank me if it was worth it.']] }, dropOpt];
  } else if (view === 'ask') {
    const [q1, q2] = BOSE_Q[c.reason];
    lines = [open, ['bose', q1], ['bose', q2]];
    const decide = (g, bonus) => { const cc = g.prule[st]; cc.bose.asked = 1; cc.mAdj += bonus; if (PR.boseView(g, cc) === 'sign') return { ...sign(g, false), say: [['bose', 'Very well. I will sign. Give me the pen before I think of another question.']] }; PR.returned(g, st); return { next: returnStep }; };
    choices = [
      { text: 'You are right to ask. Here is the whole file, including what does not help us.', fx: '@bose+8', run: g => decide(g, m >= 50 ? 4 : -4), re: [[null, 'He reads for twenty minutes without speaking. Once he underlines something. Once he takes his glasses off and rubs his eyes.']] },
      { text: 'The Governor\u2019s material is sound. The Cabinet stands behind every word of it.', fx: '@bose-3', run: g => decide(g, 0), re: [['bose', 'Every word. That is a great many words to stand behind, Prime Minister.']] },
      { text: 'With respect, Mr President, the Cabinet\u2019s advice binds you.', fx: '@bose-15 free-1', run: g => { g.prule[st].bose.pressed = 1; return sign(g, false); }, re: [['bose', 'It does. I will sign. I will also write down what I think of it, for whoever reads these files after both of us are gone.']] },
      floorOpt
    ];
  } else {
    // returned at once: the return is recorded with whatever the Prime Minister does next
    lines = [open, ['bose', BOSE_Q[c.reason][0]], ...retLines];
    choices = returnStep.choices.map(x => ({ ...x, run: g => { PR.returned(g, st); return x.run(g); } }));
  }
  return <PrScene G={G} act={act} close={close} bg="hall" who="bose" title={sc.title} place={sc.place} at={2} first={{ lines, choices, side: <Dossier rows={[['Grounds', PR.REASONS[c.reason].t], ['The case', PR.meritLabel(m), mClass(m)], ['Your standing with him', (G.rel.bose || 0) >= 15 ? 'Warm' : (G.rel.bose || 0) <= -15 ? 'Cold' : 'Correct']]} /> }}
    onEnd={r => r?.sheet ? show(r.sheet) : r?.chain ? chain(r.chain) : close()} />;
}

/* ---------- 4. Parliament ---------- */
const POSN = { for: 'For', against: 'Against', abstain: 'Undecided', split: 'Split', rebels: 'Some rebels' };
function ParlStage({ G, sc, act, close }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st, S = STATES[st];
  const [deals, setDeals] = useState({});
  const [ph, setPh] = useState('plan');
  const [T, setT] = useState(null);
  const [out, setOut] = useState(null);
  const bill = PR.resolution(G, c);
  const ls = E.tally(G, bill, 'ls', deals), rs = E.tally(G, bill, 'rs', deals);
  const canDefer = c.deferred == null && G.turn < c.parlDue;
  const lastCall = G.turn >= c.parlDue;
  const persuade = (p, how) => { sfx('click'); act(g => E.applyFx(g, how === 'pc' ? 'pc-2' : 'treas-0.3')); setDeals({ ...deals, [p]: (deals[p] || 0) + 1 }); };
  const table = () => { sfx('page'); act(g => { g.prule[st].tabled = 1; E.applyFx(g, 'free+1'); }); };
  const move = () => { sfx('bell'); setT({ ls: E.tally(G, bill, 'ls', deals), rs: E.tally(G, bill, 'rs', deals) }); setPh('ls'); };
  const finish = () => {
    const ok = T.ls.pass && (T.rs.skip || T.rs.pass);
    const re = ok ? [['shekhawat', c.party === 'rdp' ? 'You have the numbers tonight. The people of ' + S.name + ' will have theirs at the next election.' : 'We voted for order, Prime Minister. Do not mistake it for trust.'], [null, `${c.cmName} watches from the visitors\u2019 gallery and leaves before the Speaker has finished.`]]
      : [['shekhawat', 'The most humiliating night of this government. I would say I enjoyed it, but I was taught to be gracious.'], [null, `In ${PR.CAPS[st]} the dismissed ministers walk back into the Secretariat. Someone has already rehung the Chief Minister\u2019s portrait.`]];
    act(g => { PR.markDone(g, g.prule[st], sc); g.slots = Math.max(0, g.slots - 1); PR.parlResult(g, st, ok, T); });
    setOut({ ok, re: reLines(G, re) }); setPh('done');
  };
  const deferIt = () => { sfx('page'); act(g => { PR.markDone(g, g.prule[st], sc); PR.defer(g, st); }); close(); };
  if (ph === 'ls' || ph === 'rs') {
    const house = ph, t = T[house];
    const after = () => { if (house === 'ls' && t.pass && !T.rs.skip) setPh('rs'); else finish(); };
    return <div class="overlay"><div class="sheet wide prsheet prparl prdiv">
      <div class="prhead"><div class="kicker">Statutory resolution · {house === 'ls' ? 'Lok Sabha' : 'Rajya Sabha'}</div><h2>{bill.t}</h2></div>
      <Division G={G} bill={bill} t={t} house={house} deals={deals} onDone={after} key={house} />
    </div></div>;
  }
  if (ph === 'done') return <div class="overlay"><div class="sheet prsheet prparl">
    <div class="prhead"><div class="kicker">Statutory resolution · Result</div><h2>{out.ok ? `Parliament approves President\u2019s Rule in ${S.name}` : 'The proclamation lapses'}</h2><Track at={out.ok ? 4 : 3} /></div>
    <p class="rfserif">{out.ok ? `Lok Sabha ${T.ls.ay} to ${T.ls.no}${T.rs.skip ? '' : `, Rajya Sabha ${T.rs.ay} to ${T.rs.no}`}. Central rule stands until the end of the next session; then you must extend it, call elections, or hand ${S.name} back.` : `${T.ls.pass ? `The Rajya Sabha voted it down, ${T.rs.ay} to ${T.rs.no}` : `The Lok Sabha voted it down, ${T.ls.ay} to ${T.ls.no}`}. ${c.cmName}\u2019s government returns to office. Two political capital lost, and the opposition has its headline for the month.`}</p>
    <div class="mreply">{out.re.map(l => l.sp ? <p class="mre">{CHARS[l.sp] && <Portrait id={l.sp} />}<span><b>{nm(l.sp)}:</b> {l.text}</span></p> : <p class="mre narr">{l.text}</p>)}</div>
    <div class="sfoot"><button class="btn primary" onClick={() => { sfx('page'); close(); }}>Back to the desk</button></div>
  </div></div>;
  const rows = ls.rows.filter(r => r.p !== 'nom' && r.p !== 'jpp');
  const m = PR.merits(G, c);
  return <div class="overlay"><div class="sheet wide prsheet prparl">
    <div class="prhead"><div class="kicker">Statutory resolution · Article 356(3)</div><h2>{bill.t}</h2><Track at={3} />
      <p class="prsheet-note">The proclamation lapses unless {G.flags.rs_abolished ? 'the Lok Sabha approves' : 'both Houses approve'} it {lastCall ? 'this session' : 'by the end of next session'}. A simple majority of those voting. {G.flags.rs_abolished ? 'There is no upper house.' : G.flags.rs_delay ? 'The Rajya Sabha may only delay.' : rs.pass ? 'The Rajya Sabha will follow the Lok Sabha, on present counts.' : 'The opposition holds the Rajya Sabha.'}</p></div>
    <div class="prparl-g">
      <div>
        <div class="prmeters">
          <div class={'prmeter ' + (ls.pass ? 'ok' : 'no')}><span>Lok Sabha</span><b>{ls.ay} to {ls.no}</b><em>{ls.pass ? 'Would carry' : 'Would fall'}</em></div>
          {rs.skip ? <div class="prmeter ok"><span>Rajya Sabha</span><b>None</b><em>Abolished</em></div> : <div class={'prmeter ' + (rs.pass ? 'ok' : 'no')}><span>Rajya Sabha</span><b>{rs.ay} to {rs.no}</b><em>{rs.pass ? (rs.ay > rs.no ? 'Would carry' : 'Can only delay') : 'Would fall'}</em></div>}
          <div class={'prmeter ' + (m >= 55 ? 'ok' : m < 45 ? 'no' : '')}><span>The case</span><b>{PR.meritLabel(m)}</b><em>{PR.REASONS[c.reason].t}</em></div>
        </div>
        <table class="ptable"><thead><tr><th>Party</th><th>LS</th><th>RS</th><th>Position</th><th>Persuade</th></tr></thead><tbody>
          {rows.map(r => { const rr = rs.rows.find(x => x.p === r.p); const can = r.pos !== 'for' && r.p !== c.party; return <tr><td><span class="sw" style={{ background: P(r.p).col }} />{P(r.p).short}{r.p === c.party ? ' (dismissed)' : ''}</td><td>{r.n}</td><td>{rs.skip ? '\u2013' : rr?.n || 0}</td><td class={'pos ' + r.pos}>{POSN[r.pos]}</td>
            <td>{can && <span class="pbtns"><button class="btn small" disabled={G.m.pc < 2} onClick={() => persuade(r.p, 'pc')}>A favour (2)</button>{r.p !== 'rdp' && <button class="btn small" disabled={G.m.treas < -6} onClick={() => persuade(r.p, 'money')}>A package ₹0.3</button>}</span>}</td></tr>; })}
        </tbody></table>
      </div>
      <div class="prparl-r">
        <div class="kicker">On the floor</div>
        <button class="mchoice" disabled={c.tabled} onClick={table}><b>{c.tabled ? 'The Governor\u2019s report is on the table' : 'Table the Governor\u2019s report in full'}</b><span class="small muted">{m >= 55 ? 'The material is strong. Members who read it will be persuaded.' : 'The material is thin. Members who read it may turn against you.'}</span></button>
        <p class="small muted">{c.party !== 'jpp' ? `The ${P(c.party).short} will vote against whatever you offer. ` : ''}Coalition partners fear the precedent unless the case is strong.</p>
      </div>
    </div>
    <div class="sfoot">{canDefer && <button class="btn ghost" onClick={deferIt}>Wait for next session</button>}<button class="btn primary" onClick={move}>Move the resolution</button></div>
  </div></div>;
}

/* ---------- 5. the Supreme Court ---------- */
function CourtStage({ G, sc, act, close, chain, show }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st;
  const risk = PR.courtRisk(G, c), m = PR.merits(G, c);
  const yrs = 2030 + Math.floor(G.turn / 3) - 1994;
  const mark = g => PR.markDone(g, g.prule[st], sc);
  const lines = [
    [null, `Court Number One. A bench of nine. ${PR.PETITION(G, c)}. The petitioners call the proclamation "a dismissal dressed as a report".`],
    ['cj', `${yrs} years ago, in Mallappa, this Court said that the President\u2019s satisfaction is not a locked room. The question is whether there was anything in the room.`],
    [ps(G), `The Attorney General puts our chances at ${pct((1 - risk) * 100)}. She asks whether she may show the bench the Governor\u2019s sealed file.`]
  ];
  const verdict = how => g => { mark(g); const r = PR.hearing(g, st, how); return { end: 'Hear the judgment', sheet: 'judgment', r }; };
  const choices = [
    { text: 'Let the Attorney General argue it on the record.', run: verdict('merits'), re: [['cj', 'The Court is obliged to the Attorney General. Judgment is reserved.']] },
    { text: 'Place the Governor\u2019s sealed file before the bench.', run: verdict('file'), note: m >= 55 ? 'the file helps' : 'the file is thin', re: [[null, 'Nine judges read in silence. The Chief Justice turns one page back, and reads it again.']] },
    { text: `Concede. Let ${c.cmName} face a floor test under the Court\u2019s eye.`, fx: 'pc-1', run: g => { mark(g); PR.hearing(g, st, 'concede'); return { end: 'To the Assembly', chain: 'floor' }; }, re: [['cj', 'A concession the Court is glad to record. The Assembly will meet within the week, and the Court will be watching.']] },
    { text: 'Ask for time. The state will have voted before they rule.', hide: c.court.adj > 0, run: g => { mark(g); PR.hearing(g, st, 'adjourn'); return { end: 'Back to the desk' }; }, re: [['cj', 'Four weeks, Mr Attorney General. Not a day more. The Court has a long memory and a short temper.']] }
  ];
  return <PrScene G={G} act={act} close={close} bg="court" who="cj" title={sc.title} place={sc.place} at={4} first={{ lines, choices, side: <Dossier rows={[['Grounds', PR.REASONS[c.reason].t], ['The case', PR.meritLabel(m), mClass(m)], ['Risk of being struck down', pct(risk * 100), risk > 0.5 ? 'bad' : risk < 0.25 ? 'good' : '']]} /> }}
    onEnd={r => r?.sheet ? show(r.sheet, r.r) : r?.chain ? chain(r.chain) : close()} />;
}

/* ---------- 6. the Governor's files ---------- */
function GovFile({ G, sc, act, close }) {
  const [c] = useState(() => G.prule[sc.st]);
  const [reply, setReply] = useState(null);
  const N = sc.nodes.start;
  const choose = ch => {
    sfx('stamp');
    const re = reLines(G, ch.re);
    act(g => { E.applyFx(g, ch.fx); if (ch.news) E.addNews(g, ch.news.h, ch.news.l, 3); E.log(g, `${sc.title}: ${ch.text}`); PR.fileDone(g, sc.st, sc.file); PR.markDone(g, g.prule[sc.st], sc); });
    if (re.length) setReply({ c: ch, lines: re }); else close();
  };
  const cc = G.prule[sc.st] || c;
  return <div class="overlay"><div class="memo paperbox prfile">
    <div class="prfile-h"><span>Raj Bhavan, {PR.CAPS[sc.st]}</span><span>File No. PR/{sc.st.toUpperCase()}/{cc.files.length + 1 - (reply ? 1 : 0)}</span></div>
    <div class="kicker">For the orders of the Governor · President&rsquo;s Rule in {SN(sc.st)}</div>
    <h2>{sc.title.split(': ').slice(1).join(': ')}</h2>
    <div class="prfile-s"><span>Mood in the state: <b>{PR.moodLabel(cc.mood)}</b></span><span>Unrest: <b>{PR.unrestLabel(cc.un)}</b></span><span>{cc.ends ? `${PR.sessionsLeft(G, cc)} session${PR.sessionsLeft(G, cc) === 1 ? '' : 's'} left` : ''}</span></div>
    {N.lines.filter(l => E.cond(G, l.cond)).map(l => l.sp ? <p class="prq">{CHARS[E.speakerId(G, l.sp)] && <Portrait id={E.speakerId(G, l.sp)} />}<span><b>{nm(E.speakerId(G, l.sp))}:</b> <Rich G={G} text={l.text} /></span></p> : <p><Rich G={G} text={l.text} /></p>)}
    {reply ? <ReplyNote G={G} c={reply.c} lines={reply.lines} close={close} />
      : <div class="mchoices">{N.choices.filter(x => E.cond(G, x.cond)).map(x => <button class="mchoice" disabled={E.pcCost(x.fx) > G.m.pc} onClick={() => choose(x)}><b>{x.text}</b><Hints fx={x.fx} /></button>)}</div>}
  </div></div>;
}

/* ---------- 7. six months on ---------- */
function ExpStage({ G, sc, act, close }) {
  const [c] = useState(() => G.prule[sc.st]);
  const st = c.st, S = STATES[st];
  const [reply, setReply] = useState(null);
  const canExt = PR.canExtend(G, c);
  const mark = g => PR.markDone(g, g.prule[st], sc);
  const opts = [
    canExt && { k: 'ext', text: `Extend President\u2019s Rule for six more months.`, d: `Parliament must vote again. ${c.ext >= 1 ? 'Each extension costs more, in capital and in trust.' : 'The opposition will call it an occupation.'}${c.ext >= 2 ? ' Beyond a year, only because the Election Commission says it cannot hold a poll.' : ''}`, fx: PR.extCost(c),
      re: [['home', c.un >= 60 ? 'Six more months, sir. The forces need them.' : 'Six more months, sir. I will need a reason to give the House that is not "because we can".']] },
    { k: 'poll', text: 'Dissolve the Assembly and hold fresh elections.', d: `The Governor stays in charge until ${S.name} votes${G.turn + 1 <= (G.term === 2 ? 30 : 15) ? ', next session' : ', at once'}. Six months of your administration are on the ballot.`, fx: 'free+1',
      re: [[c.adv, 'The Election Commission will want the rolls revised, sir. And every officer we transferred will be asked whom he works for now.']] },
    { k: 'restore', text: `Invite ${c.cmName} to prove a majority and take the state back.`, d: 'A floor test this session. If the old government still commands the House, President\u2019s Rule ends tonight.', fx: '',
      re: [[c.gov, 'I will send the invitation myself. I expect it will be the shortest letter of my career, and the most read.']] }
  ].filter(Boolean);
  const pick = o => {
    sfx('stamp');
    const re = reLines(G, o.re);
    let note = '';
    act(g => {
      mark(g);
      if (o.k === 'ext') { const r = PR.extend(g, st); note = r.ok ? `Parliament extends it: ${r.txt}.` : `Parliament refuses: ${r.txt}. ${S.name} goes to the polls.`; }
      else if (o.k === 'poll') { E.applyFx(g, o.fx); PR.callPoll(g, st); note = `The Assembly is dissolved. ${S.name} votes ${g.prule[st]?.pollT === g.turn ? 'this session' : 'next session'}.`; }
      else { PR.toFloor(g, st, 'restore'); note = 'The Assembly is recalled from suspended animation. The floor test is on your desk.'; }
    });
    setReply({ c: { text: o.text }, lines: [...re, { sp: null, text: note }] });
  };
  return <div class="overlay"><div class="memo paperbox prfile prexp">
    <div class="prfile-h"><span>Raj Bhavan, {PR.CAPS[st]}</span><span>{when(G)}</span></div>
    <div class="kicker">President&rsquo;s Rule in {S.name} · {c.ext ? `Extension ${c.ext} ends` : 'The first six months end'}</div>
    <h2>The proclamation lapses this session</h2>
    <Track at={5} />
    <div class="prfile-s"><span>Mood in the state: <b>{PR.moodLabel(c.mood)}</b></span><span>Unrest: <b>{PR.unrestLabel(c.un)}</b></span><span>JPP in {S.name}: <b>{(G.stBonus[st] || 0) >= 0 ? '+' : ''}{Math.round((G.stBonus[st] || 0) * 10) / 10}</b></span><span>Court: <b>{c.court ? { pending: 'Pending', upheld: 'Upheld', conceded: 'Conceded' }[c.court.st] || '' : 'No challenge'}</b></span></div>
    <p class="prq"><Portrait id={c.adv} /><span><b>{nm(c.adv)}:</b> {c.un >= 60 ? `The districts are still not safe, sir. I can hold them. I cannot hold them and run an election at the same time.` : c.mood < -10 ? `The state is quiet, sir, the way a house is quiet after an argument. They want their own government back. Whom they want is another question.` : `The administration runs. People have stopped staring at the Governor\u2019s car. That is either acceptance or boredom.`}</span></p>
    {reply ? <ReplyNote G={G} c={reply.c} lines={reply.lines} close={close} />
      : <div class="mchoices">{opts.map(o => <button class="mchoice" disabled={E.pcCost(o.fx) > G.m.pc} onClick={() => pick(o)}><b>{o.text}</b><span class="small">{o.d}</span><Hints fx={o.fx} /></button>)}</div>}
  </div></div>;
}

/* ---------- the desk item ---------- */
const STAGE_C = { report: [ReportStage, 'report'], floor: [FloorStage, 'floor'], president: [PresStage, 'president'], parl: [ParlStage, 'parl'], court: [CourtStage, null], exp: [ExpStage, 'rule'] };
function PrKind(props) {
  const { G, sc, close } = props;
  const [cur, setCur] = useState(sc);
  const [sheet, setSheet] = useState(null);
  const [c0] = useState(() => G.prule[sc.st]);
  const [ok] = useState(() => { const c = G.prule[sc.st], [C, need] = STAGE_C[sc.stage] || []; return !!(C && c && (need ? c.stage === need : c.court?.st === 'pending')); });
  if (sheet) return sheet.k === 'procl' ? <Proclamation G={G} c={G.prule[cur.st] || c0} close={close} /> : <Judgment G={G} c={c0} r={sheet.r} close={close} />;
  const [C] = STAGE_C[cur.stage] || [];
  if (!ok || !C) { setTimeout(close, 0); return null; }
  return h(C, { ...props, sc: cur, key: cur.id, chain: s => { const cc = G.prule[cur.st]; if (cc && STAGE_C[s]) setCur(PR.item(G, cc, s)); else close(); }, show: (k, r) => setSheet({ k, r }) });
}

/* ---------- the Nation panel ---------- */
function PrPanel({ G, act, st }) {
  const [ask, setAsk] = useState(null);
  const list = PR.cases(G), H = G.prmeta?.hist || [];
  const c = G.prule?.[st];
  const [ok, why] = PR.canRequest(G, st);
  const opp = !G.coalition.includes(G.gov[st]);
  const next = c => c.stage === 'report' ? 'Cabinet decision this session' : c.stage === 'floor' ? 'Floor test this session' : c.stage === 'president' ? 'Awaiting the President' : c.stage === 'parl' ? `Parliament must approve by ${turnInfo(Math.min(c.parlDue, 30)).label}` : c.stage === 'poll' ? `Elections ${c.pollT === G.turn ? 'this session' : turnInfo(Math.min(c.pollT, 30)).label}` : G.turn >= c.ends ? 'Extend, elect or restore: this session' : `Lapses after ${turnInfo(Math.min(c.ends, 30)).label}`;
  return <div class="prpanel">
    <div class="kicker">President&rsquo;s Rule</div>
    {PR.NO(G) ? <p class="small muted">Abolished by the Federal Compact. No elected state government can be dismissed from Indrapur.</p> : <>
      {list.length ? list.map(x => <div class={'prcase' + (x.st === st ? ' on' : '')}>
        <div class="prct"><b>{SN(x.st)}</b><span class={PR.under(G, x.st) ? 'bad' : ''}>{PR.STAGES[x.stage]}</span></div>
        <div class="small muted">{PR.REASONS[x.reason].t}. {P(x.party).short} government of {x.cmName}{PR.under(G, x.st) ? ' dismissed' : ''}.</div>
        <div class="small">{next(x)}{x.court?.st === 'pending' ? ` · Supreme Court hearing ${x.court.hear <= G.turn ? 'this session' : turnInfo(Math.min(x.court.hear, 30)).label}` : x.court ? ` · Court: ${x.court.st}` : ''}</div>
        {PR.under(G, x.st) && <div class="prmini"><span>Unrest</span><Bar v={x.un} col="#b05a50" /><span>Mood</span><b>{PR.moodLabel(x.mood)}</b>{x.ends && <span class="muted">{PR.sessionsLeft(G, x)} left</span>}</div>}
      </div>) : <p class="small muted">No state is under central rule.</p>}
      {!c && G.gov[st] !== 'jpp' && <div class="prask">
        {ask === st ? <><p class="small">{opp ? `Asking for a report on an opposition state will be read as the first step to dismissing it. The ${P(G.gov[st]).short} will say so, loudly.` : `The ${P(G.gov[st]).short} is your partner. Asking for a report on its state will cost you its trust.`}</p>
          <div class="sfoot"><button class="btn ghost small" onClick={() => setAsk(null)}>Not now</button><button class="btn small primary" disabled={!ok} onClick={() => { sfx('stamp'); act(g => PR.request(g, st)); setAsk(null); }}>Send the letter (2 capital)</button></div></>
          : <button class="btn small" disabled={!ok} onClick={() => { sfx('click'); setAsk(st); }} title={why}>{G.prmeta?.req?.[st] ? 'Report requested' : `Ask the Governor of ${SN(st)} for a report`}</button>}
        {!ok && why && !G.prmeta?.req?.[st] && <span class="small muted"> {why}</span>}
      </div>}
      {H.length > 0 && <div class="prhist">{H.slice(-4).reverse().map(x => <div class="small"><b>{SN(x.st)}</b> <span class="muted">{turnInfo(Math.min(x.start, 30)).label}</span> · {PR.howLabel(x.how)}</div>)}</div>}
    </>}
  </div>;
}

const prMood = (G, ui) => { const sc = ui?.scene; if (sc?.kind === 'prule') return sc.stage === 'parl' ? 'parliament' : 'tense'; return null; };
register({ ...PR.PR_MOD, mood: prMood, kinds: { prule: PrKind, prgov: GovFile }, kindLabels: { prule: 'Federal', prgov: 'Raj Bhavan' }, nationPanel: PrPanel });

if (DEBUG && typeof window !== 'undefined') window.__PR = PR;
