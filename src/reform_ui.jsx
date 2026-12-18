import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { register } from './registry.js';
import { PARTIES, STATES, SORDER, CHARS, turnInfo } from './world.js';
import { Rich, Hints, Bar, pct, money, showTerm, Portrait, SceneBg, E, sfx, reLines, useReveal, Line, Typing } from './ui.jsx';
import { REFORMS, REF, STAGES, RF_MOD, billOf, stagesOf, project, canPropose, costOf, propose, appoint, publishDraft, rest, abandon, enactReform, withPressure, ratifyWith, refProj, frac, passedIds, pressure } from './reform.js';
import css from './reform.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const short = id => REF[id].short;
const nm = id => CHARS[id]?.n || id;
const POSN = { for: 'For', against: 'Against', abstain: 'Undecided', split: 'Split', rebels: 'Some rebels' };

/* ---------- shared pieces ---------- */
function Tracker({ G, id, R }) {
  const st = stagesOf(G, id, R);
  const cur = R ? st.indexOf(R.stage) : -1;
  const passed = passedIds(G).includes(id);
  return <div class="rftrack">{st.map((s, i) => <span class={passed || i < cur ? 'did' : i === cur ? (R?.next ? 'did now' : 'now') : ''}><i>{i + 1}</i>{STAGES[s]}</span>)}</div>;
}
function Meter({ label, val, sub, ok }) {
  return <div class={'rfmeter ' + (ok === true ? 'ok' : ok === false ? 'no' : '')}><span>{label}</span><b>{val}</b><em>{sub}</em></div>;
}
function Proj({ G, id, R, deals }) {
  const p = project(G, id, R, deals);
  const st = stagesOf(G, id, R);
  return <div class="rfproj">
    <Meter label="Lok Sabha" val={`${p.ls.ay} / ${p.ls.need}`} sub={p.ls.pass ? 'Two-thirds reached' : `${p.ls.need - p.ls.ay > 0 ? p.ls.need - p.ls.ay + ' short' : 'Short'}`} ok={p.ls.pass} />
    {p.rs.skip ? <Meter label="Rajya Sabha" val="Abolished" sub="No second vote" ok /> : <Meter label="Rajya Sabha" val={`${p.rs.ay} / ${p.rs.need}`} sub={p.rs.pass ? 'Two-thirds reached' : 'Short'} ok={p.rs.pass} />}
    {st.includes('ref') ? <Meter label="Referendum" val={pct(p.ref)} sub="Projected yes" ok={p.ref > 50} />
      : st.includes('states') ? <Meter label="States" val={`${p.rat.yes.length} / 13`} sub="Need 7" ok={p.rat.ok} />
        : <Meter label="States" val="Not needed" sub="Union matter" ok />}
    {st.includes('court') ? <Meter label="Supreme Court" val={pct(p.risk * 100)} sub="Risk of strike-down" ok={p.risk < 0.3 ? true : p.risk > 0.55 ? false : undefined} /> : <Meter label="Supreme Court" val={G.flags.rf_override ? 'Overridden' : 'No review'} sub="Basic structure safe" ok />}
  </div>;
}
const pc = G => <span class="rfpc">{G.m.pc} political capital</span>;
function StageFoot({ G, act, close, sc, children }) {
  const [sure, setSure] = useState(false);
  const restIt = () => { sfx('page'); act(g => { rest(g); g.done.push(sc.id); }); close(); };
  const quit = () => { sfx('fail'); act(g => { abandon(g); g.done.push(sc.id); }); close(); };
  return <div class="sfoot rffoot">
    {sure ? <><span class="muted small">Withdraw the reform? It cannot return for four sessions.</span><button class="btn ghost" onClick={() => setSure(false)}>Keep it</button><button class="btn" onClick={quit}>Withdraw it</button></>
      : <><button class="btn ghost" onClick={() => setSure(true)}>Withdraw</button><button class="btn ghost" onClick={restIt}>Let it rest a session</button>{children}</>}
  </div>;
}
function Head({ G, R, kicker, title, children }) {
  return <div class="rfhead"><div class="kicker">{kicker}</div><h2>{title}</h2>{children}<Tracker G={G} id={R.id} R={R} /></div>;
}

/* ---------- stage: commission ---------- */
function Committee({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [sel, setSel] = useState(null);
  const go = () => { sfx('stamp'); act(g => { appoint(g, sel); g.done.push(sc.id); }); close(); };
  const tag = c => {
    const t = [];
    if (c.basic) t.push([c.basic < 0 ? 'Court risk lower' : 'Court risk higher', c.basic < 0]);
    if (c.sup) t.push([c.sup > 0 ? 'Public support up' : 'Public support down', c.sup > 0]);
    if (c.pos?.[2] > 0.1) t.push(['Leans to the centre', null]); else if (c.pos?.[2] < -0.1) t.push(['Leans to the states', null]);
    return t;
  };
  return <div class="overlay"><div class="sheet wide rfsheet">
    <Head G={G} R={R} kicker={`${ref.t} · Commission`} title="Who will write it?">
      <p class="rfintro">The chair of the commission holds the pen. Whoever you choose will shape the draft, and the Republic will read their name on it.</p>
    </Head>
    <div class="rfchairs">{ref.chairs.map(c => <button class={'rfchair ' + (sel === c.id ? 'sel' : '')} onClick={() => { sfx('click'); setSel(c.id); }}>
      <Portrait id={c.id} />
      <span class="rfci"><b>{nm(c.id)}</b><span class="muted small">{CHARS[c.id].r}</span>
        <q>{c.line}</q>
        <span class="rfnote">{c.note}</span>
        <span class="rftags">{tag(c).map(([t, g]) => <span class={'hint ' + (g === true ? 'up' : g === false ? 'down' : 'neutral')}>{t}</span>)}</span>
        <Hints fx={c.fx} /></span>
    </button>)}</div>
    <StageFoot G={G} act={act} close={close} sc={sc}><button class="btn primary" disabled={!sel} onClick={go}>Appoint {sel ? nm(sel).split(' ').slice(-1)[0] : 'the chair'}</button></StageFoot>
  </div></div>;
}

/* ---------- stage: drafting ---------- */
const optTags = o => {
  const t = [];
  if (o.basic >= 0.05) t.push(['Court risk higher', false]); else if (o.basic <= -0.05) t.push(['Court risk lower', true]);
  if (o.ref) t.push(['Referendum, not states', null]);
  if (o.fed) t.push(['Needs the states', false]);
  if (o.sup) t.push([o.sup > 0 ? 'Public support up' : 'Public support down', o.sup > 0]);
  const ov = Object.entries(o.ovr || {});
  const pl = ov.filter(([, v]) => v > 0).map(([p]) => PARTIES[p].short), mi = ov.filter(([, v]) => v < 0).map(([p]) => PARTIES[p].short);
  if (pl.length) t.push([pl.join(', ') + ' warmer', true]);
  if (mi.length) t.push([mi.join(', ') + ' cooler', false]);
  return t;
};
function Draft({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [d, setD] = useState(Object.fromEntries(ref.clauses.map(c => [c.k, R.d[c.k] ?? 0])));
  const tmp = { ...R, d };
  const go = () => { sfx('stamp'); act(g => { publishDraft(g, d); g.done.push(sc.id); }); close(); };
  const ch = R.chair;
  return <div class="overlay"><div class="sheet wide rfsheet">
    <Head G={G} R={R} kicker={`${ref.t} · Drafting`} title="The draft on your desk" />
    <div class="rfdraft">
      <div class="paperbox rfdoc">
        <div class="kicker">Draft · {ref.amendT}</div>
        {ch && <p class="rfby">Prepared by the commission chaired by {nm(ch)}. Three decisions remain yours.</p>}
        {ref.clauses.map((c, ci) => <div class="rfclause"><b>Clause {ci + 1}. {c.t}</b>
          <div class="rfopts">{c.opts.map((o, i) => <button class={'mchoice ' + (d[c.k] === i ? 'sel' : '')} onClick={() => { sfx('click'); setD({ ...d, [c.k]: i }); }}>
            <b>{o.t}</b><span class="small">{o.d}</span><span class="rftags">{optTags(o).map(([t, g]) => <span class={'hint ' + (g === true ? 'up' : g === false ? 'down' : 'neutral')}>{t}</span>)}{o.fx && <Hints fx={o.fx} />}</span></button>)}</div></div>)}
      </div>
      <div class="rfside">
        {ch && <div class="rfwho"><Portrait id={ch} /><p>"{ref.chairs.find(c => c.id === ch).line}"</p></div>}
        <div class="kicker">If it went to Parliament today</div>
        <Proj G={G} id={R.id} R={tmp} />
        <div class="mrow"><span>Public support</span><Bar v={R.sup} /><b>{pct(R.sup)}</b></div>
        <p class="muted small">Two-thirds of members present and a majority of the whole House, in both Houses.{stagesOf(G, R.id, tmp).includes('states') ? ' Then 7 of 13 state assemblies.' : ''}</p>
      </div>
    </div>
    <StageFoot G={G} act={act} close={close} sc={sc}><button class="btn primary" onClick={go}>Publish the draft</button></StageFoot>
  </div></div>;
}

/* ---------- scene-style stages (consultation, court) ---------- */
function SceneStage({ G, sc, act, close, bg, speaker, title, place, lines, choices, after, side }) {
  const [out, setOut] = useState(null);
  const RV = useReveal();
  const R = G.rf.act;
  const pick = c => { sfx('choice'); const re = reLines(G, c.re).map(l => ({ ...l, re: 1 })); let res; act(g => { if (c.fx) E.applyFx(g, c.fx); res = c.run?.(g); }); setOut({ c, res }); RV.start(re); };
  const fin = () => { act(g => { if (!g.done.includes(sc.id)) g.done.push(sc.id); after?.(g, out); }); close(); };
  return <div class="dialogue rfscene">
    <SceneBg bg={bg} />
    <div class="stage">{speaker && <><Portrait id={speaker} /><div class="nameplate"><b>{nm(speaker)}</b><span>{CHARS[speaker]?.r}</span></div></>}</div>
    <aside class="panel">
      <div class="phead"><b>{title}</b><span>{place}</span></div>
      {R && <div class="rfmini"><Tracker G={G} id={R.id} R={R} /></div>}
      <div class="log">
        {side}
        {lines.map(l => <p class={l.sp ? 'said' : 'narr'}>{l.sp ? <><span class="who">{nm(l.sp).toUpperCase()}</span> <Rich G={G} text={l.text} /></> : <Rich G={G} text={l.text} />}</p>)}
        {out && <><Line G={G} x={{ you: 1, text: out.c.text }} />{(out.res || out.c.res) && <p class="narr">{out.res || out.c.res}</p>}{RV.shown.map(x => <Line G={G} x={x} />)}{RV.typing && <Typing x={RV.next} />}</>}
      </div>
      <div class="choices">
        {out ? (RV.left ? <button class="choice cont" onClick={() => RV.step()}>Continue</button> : <button class="choice cont" onClick={fin}>{out.c.contLabel || 'Continue'}</button>)
          : choices.filter(c => !c.hide).map((c, i) => { const cost = E.pcCost(c.fx || ''); const dis = cost > G.m.pc || c.dis; return <button class="choice" disabled={dis} onClick={() => pick(c)}><span class="num">{i + 1}.</span><span>{c.text}{cost ? <span class="cost"> [{cost} political capital]</span> : null}{c.note && <span class="cost"> [{c.note}]</span>}<Hints fx={c.fx || ''} /></span></button>; })}
      </div>
    </aside>
  </div>;
}

function Consult({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [{ s, hot, w0 }] = useState({ s: R.sup, hot: R.heat, w0: R.watered });
  const lines = [
    { sp: null, text: `Three months of hearings, rallies and talk shows. Public support for the ${ref.short.toLowerCase()} plan stands at ${Math.round(s)}%. ${hot >= 60 ? 'The streets are angry.' : hot >= 35 ? 'There are marches every weekend.' : 'The streets are quiet, for now.'}` },
    { sp: 'zoya', text: s >= 55 ? 'For once the country is ahead of Parliament, Prime Minister. My readers want this. Their MPs are the ones hesitating.' : s >= 40 ? 'The country has not made up its mind. Half my letters call you a reformer. The other half use words I cannot print.' : 'My readers are frightened, Prime Minister. They think you are rewriting the rules because you are losing the game.' },
    { sp: 'shekhawat', text: w0 ? 'The government has met us halfway. We will see if it stays there.' : 'The RDP will not lend its votes to this. Not unless the Prime Minister learns the meaning of the word compromise.' },
    { sp: G.flags.neha_gone ? 'desai' : 'neha', text: 'The vote is next session. How do you want to spend the time we have?' }
  ];
  const done = g => { g.rf.act.next = 'vote'; g.rf.act.consulted = 1; };
  const choices = [
    { text: 'Take it to the people: a rally in every state capital.', fx: 'pc-2 rf.sup+12 rf.calm-5 pop+3', res: 'Thirteen cities in twenty days. The crowds were large, and the speeches got better as your voice got worse.', run: g => { done(g); E.addNews(g, `Kashyap tours the nation for ${ref.short.toLowerCase()} reform`, 'The Prime Minister addressed rallies in all thirteen state capitals.', 3); }, re: [{ sp: 'zoya', text: 'Thirteen cities, Prime Minister. My reporters counted the promises and ran out of column inches.' }] },
    { text: 'Open a public consultation: hearings in every district.', fx: 'rf.sup+6 rf.calm+12 free+2 treas-0.1', res: 'Forty thousand submissions arrived. The commission read some of them. The protesters had somewhere to go that was not the street.', run: g => { done(g); }, re: [{ sp: 'zoya', text: 'Hearings in every district. For once my readers have somewhere to send their letters other than me.' }] },
    { text: 'Strike a deal with Shekhawat. Concede a clause.', fx: 'pc-1 @shekhawat+12 ref-3 rf.calm+8', hide: w0, res: 'The RDP gets its amendment to the preamble. The reform is softer now. Shekhawat\u2019s whips will go easy on it.', run: g => { g.rf.act.watered = 1; done(g); E.addNews(g, 'Government and RDP reach deal on reform', 'The opposition secured changes. Reformists in the JPP called the result "a reform of the reform".', 3); }, re: [{ sp: 'shekhawat', text: 'You see, Prime Minister? Compromise. The word did not kill you.' }] },
    { text: 'Ban the marches. The debate belongs in Parliament.', fx: 'rf.calm+30 rf.sup-6 free-8 min-3 @zoya-10', res: 'Section 144 in nine cities. The marches stopped. The Herald printed a blank editorial column.', run: g => { done(g); E.addNews(g, 'Protests banned in nine cities ahead of reform vote', 'Rights groups said the ban was unconstitutional. The police said it was temporary.', 4); }, re: [{ sp: 'zoya', text: 'I hope you enjoy blank columns, Prime Minister. We have a great many of them.' }] },
    { text: 'No more talk. Go straight to the vote.', fx: 'rf.sup-4 rf.calm-10', res: 'You told the Cabinet the consultation was over. Neha wrote it down without a word.', run: g => { done(g); }, re: [{ sp: G.flags.neha_gone ? 'desai' : 'neha', text: 'I will tell the whips, sir. They will want to know how many votes we have. So will I.' }] }
  ];
  return <SceneStage G={G} sc={sc} act={act} close={close} bg={hot >= 50 ? 'street' : 'press'} speaker="zoya" title={`${short(R.id)}: the country answers`} place="Consultation" lines={lines} choices={choices}
    side={<div class="rfbars"><div class="mrow"><span>Public support</span><Bar v={s} /><b>{pct(s)}</b></div><div class="mrow"><span>Street anger</span><Bar v={hot} col="#b05a50" /><b>{Math.round(hot)}</b></div></div>} />;
}

function Court({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const b = billOf(G, R.id, R);
  const risk = E.courtRisk(G, b);
  const lines = [
    { sp: null, text: `Constitution Bench, thirteen judges. The ${ref.amendT} is challenged by ${R.id === 'ovr' ? 'every bar association in Avanti' : 'the opposition and eleven civil-society groups'}.` },
    { sp: 'cj', text: b.basic >= 0.6 ? 'The question before us is not whether Parliament may amend the Constitution. It is whether what remains is still the Constitution.' : 'The Court will examine whether the amendment touches the basic structure. It is a narrow question, and we will answer it narrowly.' },
    { sp: G.flags.neha_gone ? 'desai' : 'neha', text: `The Attorney General puts our chances at ${pct((1 - risk) * 100)}. She would like to know if there is anything else she should know.` }
  ];
  const mk = (text, fx, mult, res, extra = {}) => ({ text, fx, res, ...extra, contLabel: 'Hear the judgment', run: g => { g.rf.act.courtMult = mult; (extra.pre || (() => {}))(g); return res; } });
  const choices = [
    mk('Let the Attorney General argue it on the merits.', 'free+1', 1, 'The arguments ran for eleven days. The Attorney General was very good. The judges took notes and gave nothing away.', { re: [{ sp: 'cj', text: 'The Court is obliged to the Attorney General. Judgment is reserved.' }] }),
    mk('Pack the bench first: appoint six new judges before the hearing.', 'pc-2 free-8 @cj-25 ref-4', 1, 'Six new judges were sworn in on a Sunday. Two of them used to work for the Law Ministry.', { re: [{ sp: 'cj', text: 'Welcome to the Bench. You will find the Constitution in the library. I recommend the early chapters.' }], hide: G.flags.court_packed, pre: g => { g.flags.court_packed = 1; E.addNews(g, 'Six new Supreme Court judges sworn in on eve of hearing', 'The Bar Association called it "court-packing in broad daylight".', 5); } }),
    mk('Offer to accept a narrower reading of the amendment.', 'ref+2', 0.5, 'The Attorney General conceded two clauses in open court. The amendment that survives will be smaller.', { re: [{ sp: 'cj', text: 'The Court notes the concession, Madam Attorney General. It is wiser than the amendment.' }], pre: g => { g.rf.act.readdown = 1; } }),
    mk('Suspend the hearing under the Emergency.', 'free-10 @cj-30', 0.25, 'The Constitution Bench was "reconstituted for reasons of national security". The new bench sat for one day.', { re: [{ sp: 'cj', text: 'The Bench rises. I do not think it will be allowed to sit again in my time.' }], hide: !G.flags.emergency })
  ];
  return <SceneStage G={G} sc={sc} act={act} close={close} bg="court" speaker="cj" title={`${short(R.id)}: judgment day`} place="Supreme Court of Avanti" lines={lines} choices={choices}
    side={<div class="rfbars"><div class="mrow"><span>Risk of strike-down</span><Bar v={risk * 100} col="#b05a50" /><b>{pct(risk * 100)}</b></div></div>}
    after={() => {}} />;
}
// the court stage resolves when the judgment is read: wrap to run the verdict on Continue
function CourtStage(props) {
  const [verdict, setVerdict] = useState(null);
  const { G, sc, act, close } = props;
  if (verdict) return <div class="overlay"><div class="sheet rfsheet rfverdict"><div class="row"><Portrait id="cj" /><div><div class="kicker">Judgment</div><h2>{verdict.ok ? 'Upheld' : 'Struck down'}</h2><p class="rfserif">{verdict.text}</p></div></div><div class="sfoot"><button class="btn primary" onClick={() => { close(); }}>Back to the desk</button></div></div></div>;
  return <Court {...props} close={() => {
    let text, ok;
    act(g => { const RR = g.rf.act; if (!RR) return; const id = RR.id; text = courtVerdict(g); ok = passedIds(g).includes(id); });
    sfx(ok ? 'pass' : 'fail'); setVerdict({ text, ok });
  }} />;
}
const courtVerdict = g => {
  const RR = g.rf.act, ref = REF[RR.id], bb = billOf(g, RR.id, RR);
  const rk = Math.min(0.97, E.courtRisk(g, bb) * (RR.courtMult || 1));
  const roll = frac(g, RR.id.length * 3 + 5);
  if (roll < rk) {
    g.rf.struck = (g.rf.struck || 0) + 1;
    E.applyFx(g, '@cj-10');
    abandon(g, 'struck down by the Supreme Court');
    const maj = 7 + Math.floor(roll * 5);
    E.addNews(g, 'SUPREME COURT STRIKES DOWN AMENDMENT', `By ${maj} votes to ${13 - maj}, the Court held that the ${ref.amendT} violates the basic structure of the Constitution.`, 9);
    return `${nm('cj')} read the judgment himself, ${maj} votes to ${13 - maj}: the amendment "destroys what it claims to amend". The odds against you were ${pct(rk * 100)}. The reform is dead.`;
  }
  E.applyFx(g, '@cj-3');
  enactReform(g, 'The Supreme Court upheld it.');
  return `The Court found the amendment "bold, but within the power of Parliament". The risk had been ${pct(rk * 100)}. ${ref.t} is now the law of the land.`;
};

/* ---------- stage: Parliament ---------- */
function Tally({ t, label }) {
  if (t.skip) return <div class="tally"><div class="tl"><b>{label}</b><span>Abolished. No vote needed.</span></div></div>;
  return <div class="tally"><div class="tl"><b>{label}</b><span>Ayes {t.ay} · Noes {t.no} · Abstain {t.ab} · Need {t.need}</span><span class={t.pass ? 'good' : 'bad'}>{t.pass ? 'Carried' : 'Lost'}</span></div><div class="tbar"><i class="ay" style={{ width: t.ay / t.total * 100 + '%' }} /><i class="no" style={{ width: t.no / t.total * 100 + '%' }} /><span class="need" style={{ left: Math.min(100, t.need / t.total * 100) + '%' }} /></div></div>;
}
function Vote({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [deals, setDeals] = useState({ ...(R.deals || {}) });
  const [res, setRes] = useState(null);
  const b = billOf(G, R.id, R);
  const dd = withPressure(G, R, deals);
  const ls = E.tally(G, b, 'ls', dd), rs = E.tally(G, b, 'rs', dd);
  const persuade = (p, how) => { sfx('click'); act(g => E.applyFx(g, how === 'pc' ? 'pc-2' : 'treas-0.3')); setDeals({ ...deals, [p]: (deals[p] || 0) + 1 }); };
  const call = () => {
    const L = E.tally(G, b, 'ls', dd), S = E.tally(G, b, 'rs', dd);
    const ok = L.pass && S.pass;
    sfx(ok ? 'pass' : 'fail');
    act(g => {
      g.slots = Math.max(0, g.slots - 1); E.applyFx(g, 'pc-1');
      const RR = g.rf.act; RR.deals = deals;
      if (ok) {
        RR.next = stagesOf(g, RR.id, RR)[stagesOf(g, RR.id, RR).indexOf('vote') + 1] || null;
        E.addNews(g, `Parliament passes ${ref.short.toLowerCase()} amendment`, `The Lok Sabha voted ${L.ay} to ${L.no}${S.skip ? '' : `, the Rajya Sabha ${S.ay} to ${S.no}`}. ${RR.next === 'states' ? 'It now goes to the states.' : RR.next === 'ref' ? 'The people will decide.' : RR.next === 'court' ? 'The Supreme Court will hear the challenge.' : ''}`, 6);
        E.log(g, `Parliament passed the ${ref.amendT}.`);
        if (!RR.next) { enactReform(g, 'It needs no ratification and faces no challenge.'); }
      } else {
        RR.fails = (RR.fails || 0) + 1;
        E.applyFx(g, 'pc-1 rf.sup-4');
        E.addNews(g, `Reform defeated in the ${L.pass ? 'Rajya Sabha' : 'Lok Sabha'}`, `The ${ref.amendT} fell short of two-thirds${L.pass ? `, ${S.ay} to ${S.no} in the upper house` : `, ${L.ay} to ${L.no}`}. A blow for the Prime Minister.`, 6);
        E.log(g, `The ${ref.amendT} failed in Parliament.`);
      }
      if (!g.done.includes(sc.id)) g.done.push(sc.id);
    });
    setRes({ L, S, ok });
  };
  const after = how => { sfx('page'); act(g => { if (how === 'redraft') { g.rf.act.next = 'draft'; E.log(g, 'The reform was sent back to the drafting table.'); } else abandon(g, 'defeated in Parliament'); }); close(); };
  const noSlots = G.slots < 1;
  return <div class="overlay"><div class="sheet wide rfsheet vote">
    <Head G={G} R={R} kicker={`Constitutional amendment · ${ref.short}`} title={ref.amendT}>
      <p class="rfintro">Two-thirds of members present and voting, and a majority of the whole House, in each House. No joint sitting can save an amendment.</p>
    </Head>
    {!res ? <>
      <table class="ptable"><thead><tr><th>Party</th><th>LS</th><th>RS</th><th>Position</th><th>Persuade</th></tr></thead><tbody>
        {ls.rows.filter(r => r.p !== 'nom').map(r => { const rr = rs.rows.find(x => x.p === r.p); const can = r.p !== 'jpp' && r.pos !== 'for'; return <tr><td><span class="sw" style={{ background: PARTIES[r.p].col }} />{PARTIES[r.p].short}</td><td>{r.n}</td><td>{rs.skip ? '\u2013' : rr?.n || 0}</td><td class={'pos ' + r.pos}>{POSN[r.pos]}{r.p === 'jpp' && r.c ? ` (${r.c})` : ''}</td>
          <td>{can && <span class="pbtns"><button class="btn small" disabled={G.m.pc < 2} onClick={() => persuade(r.p, 'pc')}>A favour (2)</button>{r.p !== 'rdp' && <button class="btn small" onClick={() => persuade(r.p, 'money')}>Funds ₹0.3</button>}</span>}
            {r.p === 'jpp' && <button class="btn small" disabled={deals.whip || G.m.pc < 1} onClick={() => { sfx('click'); act(g => E.applyFx(g, 'pc-1')); setDeals({ ...deals, whip: 1 }); }}>{deals.whip ? 'Whip issued' : 'Three-line whip (1)'}</button>}</td></tr>; })}
      </tbody></table>
      <Tally t={ls} label="Lok Sabha forecast" /><Tally t={rs} label="Rajya Sabha forecast" />
      <p class="muted small">Public support {pct(R.sup)}: {pressure(R) > 0 ? 'the smaller parties feel the pressure to vote yes.' : pressure(R) < 0 ? 'wavering members feel safe voting no.' : 'no effect on the waverers.'} {noSlots && <b class="bad">No parliamentary time left this session.</b>}</p>
      <StageFoot G={G} act={act} close={close} sc={sc}><button class="btn primary" disabled={noSlots || G.m.pc < 1} onClick={call}>Call the division (1 capital)</button></StageFoot>
    </> : <div class="results">
      <Tally t={res.L} label="Lok Sabha" />{res.L.pass && <Tally t={res.S} label="Rajya Sabha" />}
      <p class="rfserif">{res.ok ? (G.rf.act ? `The amendment clears Parliament. Next: ${STAGES[G.rf.act.next] || ''}.` : `${ref.t} is now part of the Constitution.`) : 'The amendment has failed. You can send it back to the drafting table and try again, or let it go.'}</p>
      <div class="sfoot">{res.ok ? <button class="btn primary" onClick={close}>Back to the desk</button> : <><button class="btn ghost" onClick={() => after('abandon')}>Let it die</button><button class="btn primary" onClick={() => after('redraft')}>Back to the drafting table</button></>}</div>
    </div>}
  </div></div>;
}

/* ---------- stage: states ---------- */
function States({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [res, setRes] = useState(null);
  const b = billOf(G, R.id, R);
  const rat = ratifyWith(G, b, R);
  const buy = (st, how) => { sfx('click'); act(g => { E.applyFx(g, how === 'pc' ? 'pc-2' : 'treas-0.4'); g.rf.act.stBuy.push(st); }); };
  const go = () => {
    const r = ratifyWith(G, b, R);
    sfx(r.ok ? 'pass' : 'fail');
    act(g => {
      if (!g.done.includes(sc.id)) g.done.push(sc.id);
      const RR = g.rf.act;
      if (r.ok) {
        E.addNews(g, `${r.yes.length} states ratify the ${ref.short.toLowerCase()} amendment`, `${13 - r.yes.length} assemblies voted against. ${stagesOf(g, RR.id, RR).includes('court') ? 'The Supreme Court hears the challenge next.' : ''}`, 5);
        RR.next = stagesOf(g, RR.id, RR).includes('court') ? 'court' : null;
        if (!RR.next) enactReform(g, `Ratified by ${r.yes.length} states.`);
      } else { E.addNews(g, 'States reject the amendment', `Only ${r.yes.length} of 13 assemblies ratified it. Seven were needed.`, 6); E.applyFx(g, 'rf.sup-5 pc-1'); }
    });
    setRes(r);
  };
  const after = how => { sfx('page'); act(g => { if (how === 'redraft') g.rf.act.next = 'draft'; else abandon(g, 'rejected by the states'); }); close(); };
  return <div class="overlay"><div class="sheet wide rfsheet">
    <Head G={G} R={R} kicker={`${ref.t} · Ratification`} title="Seven of thirteen assemblies">
      <p class="rfintro">Each state votes as its ruling party decides. Friendly governments can be helped along with grants; hostile ones only with favours.</p>
    </Head>
    {!res ? <>
      <div class="rfstates">{rat.rows.map(r => {
        const can = !r.yes && r.s > (r.p === 'rdp' ? -0.5 : -0.9);
        return <div class={'rfst ' + (r.yes ? 'yes' : 'no')}><span class="sw" style={{ background: PARTIES[r.p].col }} /><b>{STATES[r.st].name}</b><span class="muted small">{PARTIES[r.p].short}</span>
          <span class={'pos ' + (r.yes ? 'for' : 'against')}>{r.yes ? (r.bought ? 'Persuaded' : 'Will ratify') : can ? 'Persuadable' : 'Opposed'}</span>
          {can && <span class="pbtns">{r.p !== 'rdp' && <button class="btn small" onClick={() => buy(r.st, 'money')}>Grant ₹0.4</button>}<button class="btn small" disabled={G.m.pc < 2} onClick={() => buy(r.st, 'pc')}>Favour (2)</button></span>}</div>;
      })}</div>
      <p class="rfcount"><b class={rat.ok ? 'good' : 'bad'}>{rat.yes.length} of 13</b> would ratify today. Seven needed. Treasury {money(G.m.treas)}, {pc(G)}.</p>
      <StageFoot G={G} act={act} close={close} sc={sc}><button class="btn primary" onClick={go}>Put it to the states</button></StageFoot>
    </> : <div class="results"><p class="rfserif"><b>{res.yes.length} of 13 states ratified.</b> {res.ok ? (G.rf.act ? 'The amendment goes to the Supreme Court.' : `${ref.t} is now part of the Constitution.`) : 'Not enough. The amendment cannot come into force.'}</p>
      <div class="sfoot">{res.ok ? <button class="btn primary" onClick={close}>Back to the desk</button> : <><button class="btn ghost" onClick={() => after('abandon')}>Let it die</button><button class="btn primary" onClick={() => after('redraft')}>Back to the drafting table</button></>}</div></div>}
  </div></div>;
}

/* ---------- stage: referendum ---------- */
function Referendum({ G, sc, act, close }) {
  const [R] = useState(G.rf.act); const ref = REF[R.id];
  const [res, setRes] = useState(null);
  const proj = refProj(G, R);
  const boost = (fx, n, key) => { sfx('click'); act(g => { E.applyFx(g, fx); g.rf.act.refBoost = (g.rf.act.refBoost || 0) + n; g.rf.act['rb_' + key] = 1; }); };
  const go = () => {
    let out;
    act(g => {
      const RR = g.rf.act;
      const yes = Math.round((refProj(g, RR) + (frac(g, 77) - 0.5) * 6) * 10) / 10;
      out = { yes, ok: yes > 50 };
      if (!g.done.includes(sc.id)) g.done.push(sc.id);
      if (out.ok) {
        E.applyFx(g, 'pc+2');
        E.addNews(g, `Avanti votes YES: ${yes}%`, `Turnout was the highest since independence. ${stagesOf(g, RR.id, RR).includes('court') ? 'The Supreme Court must still rule.' : ''}`, 8);
        RR.next = stagesOf(g, RR.id, RR).includes('court') ? 'court' : null;
        if (RR.next) RR.courtMult = 0.8;
        else enactReform(g, `Approved by ${yes}% of voters.`);
      } else {
        E.applyFx(g, 'pc-3 mid-4 youth-3 ref-4 old-4 pop-4');
        abandon(g, `rejected by the people, ${Math.round((100 - yes) * 10) / 10}% to ${yes}%`);
      }
    });
    sfx(out.ok ? 'pass' : 'fail'); setRes(out);
  };
  return <div class="overlay"><div class="sheet rfsheet">
    <Head G={G} R={R} kicker={`${ref.t} · Referendum`} title="The people decide" />
    {!res ? <>
      <p class="rfserif">Every adult in Avanti gets one question and two boxes. Projected yes: <b>{pct(proj)}</b>. A narrow loss would end the reform, and a good part of your authority with it.</p>
      <div class="mrow"><span>Projected yes</span><Bar v={proj} col={proj > 50 ? '#93b27c' : '#d17a6c'} /><b>{pct(proj)}</b></div>
      <div class="mchoices">
        <button class="mchoice" disabled={R.rb_tour || G.m.pc < 2} onClick={() => boost('pc-2', 3, 'tour')}><b>Campaign yourself, state by state</b><span class="muted small">2 political capital. Yes +3.</span></button>
        <button class="mchoice" disabled={R.rb_ads} onClick={() => boost('treas-0.5 free-1', 2, 'ads')}><b>A national publicity blitz</b><span class="muted small">₹0.5 L Cr from the treasury. Yes +2.</span></button>
        <button class="mchoice" disabled={R.rb_deal} onClick={() => boost('old-4 @dubey+5', 2, 'deal')}><b>Let Dubey's machine get out the vote</b><span class="muted small">The Old Guard will want its reward. Yes +2.</span></button>
      </div>
      <StageFoot G={G} act={act} close={close} sc={sc}><button class="btn primary" onClick={go}>Hold the referendum</button></StageFoot>
    </> : <div class="results"><div class="result"><b>{res.ok ? 'YES' : 'NO'}: {res.ok ? res.yes : Math.round((100 - res.yes) * 10) / 10}%</b></div>
      <div class="tbar"><i class="ay" style={{ width: res.yes + '%' }} /><i class="no" style={{ width: 100 - res.yes + '%' }} /><span class="need" style={{ left: '50%' }} /></div>
      <p class="rfserif">{res.ok ? (G.rf.act ? 'The people have spoken. The Supreme Court will hear the case, with the result ringing in its ears.' : `${ref.t} is now part of the Constitution.`) : 'The people have said no. The reform is dead, and the opposition is calling it a vote of no confidence in you.'}</p>
      <div class="sfoot"><button class="btn primary" onClick={close}>Back to the desk</button></div></div>}
  </div></div>;
}

// the stage component is fixed when the paper is opened, so result screens survive the reform finishing
const STAGE_C = { committee: Committee, draft: Draft, consult: Consult, vote: Vote, states: States, ref: Referendum, court: CourtStage };
function RfStage(props) {
  const { G, sc, close } = props;
  const [C] = useState(() => G.rf.act && G.rf.act.stage === sc.stage ? STAGE_C[sc.stage] : null);
  if (!C) { setTimeout(close, 0); return null; }
  return h(C, props);
}

/* ---------- the Constitution tab ---------- */
function ProposeSheet({ G, id, act, close }) {
  const ref = REF[id];
  const go = () => { sfx('stamp'); act(g => propose(g, id)); close(); };
  return <div class="overlay"><div class="sheet rfsheet">
    <div class="kicker">Radical reform · Proposal</div><h2>{ref.t}</h2>
    <p class="rfserif">{ref.pitch}</p>
    <div class="mrow"><span>Cost to propose</span><b>{costOf(G, id)} capital</b></div>
    <div class="mrow"><span>Immediate reaction</span><Hints fx={ref.propFx} /></div>
    <div class="mrow"><span>Stages</span><span class="muted small">{stagesOf(G, id, null).map(s => STAGES[s]).join(' · ')}. One per session.</span></div>
    {ref.nc && E.govSeats(G) < 330 && !G.flags.emergency && <p class="bad small">The opposition will answer with a motion of no-confidence next session.</p>}
    <div class="sfoot"><button class="btn ghost" onClick={close}>Not yet</button><button class="btn primary" onClick={go}>Announce it</button></div>
  </div></div>;
}
function ConstTab({ G, act }) {
  const RF = G.rf;
  const [sel, setSel] = useState(RF.act?.id || 'pres');
  const [prop, setProp] = useState(null);
  const ref = REF[sel], R = RF.act?.id === sel ? RF.act : null;
  const inForce = passedIds(G).includes(sel);
  const [ok, why] = canPropose(G, sel);
  const status = id => passedIds(G).includes(id) ? ['In force', 'good'] : RF.act?.id === id ? [STAGES[RF.act.stage], 'now'] : canPropose(G, id)[0] ? ['Available', ''] : REF[id].req(G) ? ['Waiting', 'muted'] : ['Locked', 'muted'];
  const nextTxt = R ? (R.next ? `Stage complete. ${STAGES[R.next]} next session.` : R.stage === 'propose' ? 'Answer the reaction on your desk. The commission is appointed next session.' : `This session: ${STAGES[R.stage].toLowerCase()}. The desk has the papers.`) : '';
  const ord = G.amends.length;
  return <div class="consttab">
    <div class="rflist">
      <div class="kicker">The Constitution of Avanti</div>
      <p class="muted small">{ord} ordinary amendment{ord === 1 ? '' : 's'} and {RF.passed.length} radical reform{RF.passed.length === 1 ? '' : 's'} under your government.</p>
      {REFORMS.map(r => { const [s, c] = status(r.id); return <button class={'rfitem ' + (sel === r.id ? 'on' : '')} onClick={() => { sfx('click'); setSel(r.id); }}><b>{r.t}</b><span class={c}>{s}</span></button>; })}
    </div>
    <div class="rfdetail">
      <div class="kicker">{inForce ? 'In force' : R ? 'Under way' : 'Radical reform'} · {ref.short}</div>
      <h2>{ref.t}</h2>
      <p class="rfserif">{ref.pitch}</p>
      <Tracker G={G} id={sel} R={R || (inForce ? RF.passed.find(x => x.id === sel) : null)} />
      {inForce ? <div class="rfdone">{(() => { const p = RF.passed.find(x => x.id === sel); return <><p class="rfserif">Came into force in the {p ? turnInfo(p.t).label : 'past'}{p?.chair ? `, drafted by the commission of ${nm(p.chair)}` : ''}.</p><ul>{ref.clauses.map(c => <li>{c.t}: <b>{c.opts[p?.d?.[c.k] ?? 0].t}</b></li>)}</ul><div class="kicker">What it changed</div><p class="rfnext">{ref.eff(G)}</p></>; })()}</div>
        : <>
          <div class="kicker">{R ? 'Where the votes stand' : 'If proposed today'}</div>
          <Proj G={G} id={sel} R={R} />
          {R && <div class="rfstate">
            <div class="mrow"><span>Public support</span><Bar v={R.sup} /><b>{pct(R.sup)}</b></div>
            <div class="mrow"><span>Street anger</span><Bar v={R.heat} col="#b05a50" /><b>{Math.round(R.heat)}</b></div>
            {R.chair && <div class="mrow"><span>Commission chair</span><b class="rfw">{nm(R.chair)}</b></div>}
            {R.watered && <div class="mrow"><span>Deal with the RDP</span><b class="rfw">Clause conceded</b></div>}
          </div>}
          {!R && <div class="rfreq">
            <div class="mrow"><span>Condition</span><b class={'rfw ' + (ref.req(G) ? 'good' : 'bad')}>{ref.reqT}</b></div>
            <div class="mrow"><span>Cost to propose</span><b class={'rfw ' + (G.m.pc >= costOf(G, sel) ? '' : 'bad')}>{costOf(G, sel)} political capital (you have {G.m.pc})</b></div>
            <div class="mrow"><span>Needs</span><b class="rfw">Two-thirds in both Houses{ref.fed ? ', 7 of 13 states' : ''}{ref.basic > 0.05 ? ', Supreme Court review' : ''}</b></div>
          </div>}
          <div class="rfact">{R ? <><span class="rfnext">{nextTxt}</span></> : <><span class={'rfnext ' + (ok ? '' : 'muted')}>{ok ? 'Ready. Announcing it will cost political capital and provoke a reaction.' : why}</span><button class="btn primary" disabled={!ok || G.phase !== 'desk'} onClick={() => { sfx('page'); setProp(sel); }}>Propose</button></>}</div>
        </>}
    </div>
    {prop && <ProposeSheet G={G} id={prop} act={act} close={() => setProp(null)} />}
  </div>;
}

register({ ...RF_MOD, tabs: [{ id: 'const', label: 'Constitution', Comp: ConstTab, before: 'herald' }], kinds: { rf: RfStage }, kindLabels: { rf: 'Constitution' } });
