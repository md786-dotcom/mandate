import { h, Fragment } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { CHARS, turnInfo } from './world.js';
import { register } from './registry.js';
import { Portrait, Bar, sfx, E, useReveal, Line, Typing, showReaction, showTerm } from './ui.jsx';
import * as W from './war.js';
import css from './war.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const fmtN = n => Math.round(n).toLocaleString('en-IN');
const rcol = v => v >= 65 ? '#c0604f' : v >= 45 ? '#d08a52' : v >= 25 ? '#c99a4a' : '#7d9a6a';
const sgn = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '\u00b1') + Math.abs(v);

/* ---------- a front's line of control: centre is the pre-war line ---------- */
const Ctl = ({ v }) => <span class="wctl" title={`${v > 0 ? 'Advanced' : v < 0 ? 'Lost ground' : 'On the line'}`}><i class="mid" /><i class={'fill ' + (v >= 0 ? 'up' : 'down')} style={v >= 0 ? { left: '50%', width: v / 60 * 50 + '%' } : { right: '50%', width: -v / 60 * 50 + '%' }} /></span>;
const ctlWord = v => v >= 35 ? 'Deep advance' : v >= 12 ? 'Advancing' : v > -12 ? 'On the line' : v > -35 ? 'Giving ground' : 'Line broken';

function Stats({ A }) {
  return <div class="wstats">
    <div><span>Support at home</span><Bar v={A.sup} col={A.sup < 35 ? '#c0604f' : undefined} /><b>{Math.round(A.sup)}</b></div>
    <div><span>Casualties</span><b>{fmtN(A.cas)}</b></div>
    <div><span>Concord patience</span><Bar v={100 - A.cc} col={A.cc >= 60 ? '#c0604f' : '#8db4d4'} /><b>{Math.round(100 - A.cc)}</b></div>
    <div><span class="term" onClick={() => showTerm('escalation')}>Escalation</span><Bar v={A.esc} col={rcol(A.esc)} /><b>{W.escWord(A.esc)}</b></div>
  </div>;
}

/* ---------- the war council (a desk item each session of the war) ---------- */
const OFFER = {
  victory: { who: 'menon', t: f => `${W.FOE[f]} has asked, through the Concord, for a ceasefire and terms. Their army is falling back.`, o: [['peace', 'Accept: dictate the terms'], ['fight', 'Fight on for more']] },
  talks: { who: 'menon', t: f => `The talks have produced a text: both armies back to the old line, a joint commission, prisoners exchanged.`, o: [['peace', 'Sign the peace'], ['fight', 'Break off the talks']] },
  cease: { who: 'ext', t: f => `${W.FOE[f]} proposes a ceasefire on the present lines. Nobody wins; nobody else dies.`, o: [['peace', 'Accept the ceasefire'], ['fight', 'Fight on']] },
  imposed: { who: 'halvorsen', t: f => `The Concord Council demands a ceasefire within the week. Defying it means sanctions, and every capital lined up against us.`, o: [['peace', 'Accept the Concord ceasefire'], ['defy', 'Defy the Concord']] },
  sue: { who: 'coas', t: f => `The fronts are giving way. ${W.FOE[f]} will grant a ceasefire, on its terms. The General recommends we take it.`, o: [['peace', 'Accept their terms'], ['fight', 'Fight on']] }
};
const STRIKE = [['None', 'No strikes beyond the battlefield.'], ['Military targets', 'Airbases and supply lines. Better odds on every front. Concord patience and escalation suffer.'], ['Deep strikes', 'Ports, depots, railways. Much better odds. The Concord and the escalation meter react sharply.']];
const PRESSD = ['Report freely. Support rises and falls with the truth. Freedom +3.', 'Briefings, not lies. The default.', 'Censor the front. Support steadier; Freedom \u22122 a session, the Herald furious.'];

const phrase = (r, sea) => {
  const W1 = sea ? ['our frigates kept the lanes open', 'their submarines forced our convoys back'] : ['the line held; their attacks broke on our positions', 'we gave ground under heavy shelling'];
  const W2 = sea ? ['our flotilla pushed their navy back towards port', 'the sweep found nothing and lost a ship'] : ['a limited push took the forward heights', 'the push stalled short of its objectives'];
  const W3 = sea ? ['the fleet broke their blockade and closed on their ports', 'the fleet was mauled and pulled back'] : ['our offensive broke through and advanced', 'the offensive was thrown back with heavy losses'];
  return [W1, W2, W3][r.post][r.win ? 0 : 1];
};
const reactions = (G, A, lc, o) => {
  const out = [], land = lc.res.filter(r => r.k !== 'sea'), sea = lc.res.find(r => r.k === 'sea');
  if (lc.end) {
    const L = G.war.last;
    if (L) out.push({ sp: null, text: `The war lasted ${L.s} session${L.s === 1 ? '' : 's'}. ${fmtN(L.kia)} Avanti soldiers were killed and ${fmtN(L.cas - L.kia)} wounded.` });
    out.push({ sp: 'coas', text: { victory: 'They are asking for terms, sir. I would like the men to hear it from you.', stalemate: 'The guns will stop at midnight. I will make sure every post gets the order in time.', peace: 'Then it is over. I will start bringing them home tomorrow.', defeat: 'We will hold what we still have, sir. I am sorry. I will say it to the men as well.' }[lc.end] });
    out.push({ sp: lc.end === 'defeat' ? 'shekhawat' : 'ext', text: { victory: 'Every capital will want to know what we ask for. So will the opposition, sooner.', stalemate: 'A ceasefire is a pause, Prime Minister. What we do with it decides whether it becomes a peace.', peace: 'We will be accused of stopping too soon. I would rather be accused of that than of the other thing.', defeat: 'The House will want an accounting, Kashyap. So will the country.' }[lc.end] });
    return out;
  }
  const big = land.find(r => r.post === 2), lost = land.filter(r => !r.win), won = land.filter(r => r.win);
  const nm = r => r.n.replace(/^The /, '').replace(/^(Western|Southern|Northern|Eastern) /, m => m.toLowerCase());
  out.push({ sp: 'coas', text: !lost.length ? (big ? `The push in the ${nm(big)} went in and held, sir. A costly day. I will have the lists by morning.` : 'Every land front held or gained. The men are tired and they are winning.')
    : !won.length ? 'A bad day on every land front, sir. I will not pretend otherwise. We need to decide what we are asking of them.'
      : big && !big.win ? `The big push in the ${nm(big)} failed, sir. We ${won[0].post ? 'gained' : 'held'} elsewhere, but that is the line the country will read.`
        : `We ${won[0].post ? 'gained' : 'held'} in the ${nm(won[0])} and gave ground in the ${nm(lost[0])}. A war of inches, sir.` });
  if (o.strikes) out.push({ sp: 'rathore', text: o.strikes === 2 ? 'The depots are burning. So, I expect, are the Concord\u2019s telephones.' : 'Their forward airbases are out of action for a week. My crews flew four sorties each.' });
  if (sea) out.push({ sp: 'kuruvilla', text: sea.win ? 'The sea is ours this week, sir. The tankers can sail.' : 'We lost a ship. I will write to the families myself, sir, if you will sign beneath.' });
  if (A.cc >= 60) out.push({ sp: 'halvorsen', text: 'The Concord Council has lost its patience, Prime Minister. I am telling you as a friend before I tell you as an envoy.' });
  else if (A.esc >= 60) out.push({ sp: 'ext', text: 'Every capital is asking how far this goes. Past a certain line, sir, the war stops being ours to end.' });
  if (lc.ds <= -8) out.push({ sp: 'shekhawat', text: 'The House would like to know who in Indrapur is running this war, Kashyap. I am asking on its behalf.' });
  if (o.press !== undefined && o.press !== o.prevPress) out.push({ sp: 'zoya', text: o.press === 2 ? 'Your censors are in my newsroom. I will print what they leave me, and leave the rest blank.' : o.press === 0 ? 'Thank you. We will print the good days and the bad ones. You will hate us for half of them.' : 'Briefings it is. We will read between the lines, Prime Minister. It is our job.' });
  return out.slice(0, 4);
};

function WarCouncil({ G, sc, act, close }) {
  const A = G.war.at, LC = G.war.lc;
  const [post, setPost] = useState(() => A ? Object.fromEntries(Object.entries(A.fr).map(([k, x]) => [k, x.post])) : {});
  const [strikes, setStrikes] = useState(A?.last?.strikes || 0);
  const [press, setPress] = useState(A?.press ?? 1);
  const [diplo, setDiplo] = useState('fight');
  const [ord, setOrd] = useState(null);
  const RV = useReveal(640);
  const ref = useRef();
  useEffect(() => { if (A) sfx('heart'); }, []); // the war room opens on a heartbeat
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [RV.shown.length, RV.typing]);
  // once the orders are issued, the report arrives line by line
  useEffect(() => {
    if (!ord || !LC || LC.t !== G.turn || ord.started) return;
    ord.started = 1;
    const sea = k => k === 'sea';
    const lines = LC.res.map(r => ({ sp: null, re: 1, text: `${r.n}: ${phrase(r, sea(r.k))}. ${fmtN(r.c)} casualties.` }));
    const rx = reactions(G, G.war.at || G.war.last, LC, ord).map(x => ({ ...x, sp: E.speakerId(G, x.sp), re: 1 }));
    sfx(LC.end ? (LC.end === 'victory' || LC.end === 'peace' ? 'bell' : 'fail') : LC.ds >= 0 ? 'tally' : 'hit');
    // the House and the newsrooms react: a murmur under the report
    if (rx.some(x => /shekhawat|zoya/.test(x.sp || '')) || LC.end === 'defeat') setTimeout(() => sfx('murmur'), 900);
    RV.start([...lines, ...rx]);
  }, [ord, LC]);
  if (!A && !ord) return <div class="overlay"><div class="sheet small"><h2>The war is over</h2><div class="sfoot"><button class="btn primary" onClick={() => { act(g => { if (!g.done.includes(sc.id)) g.done.push(sc.id); }); close(); }}>Back to the desk</button></div></div></div>;
  const f = (A || G.war.last).foe, F = W.FRONTS[f];
  const issue = () => {
    sfx('seal');
    const o = { post, strikes, press, diplo, prevPress: A.press };
    act(g => { W.council(g, o); if (!g.done.includes(sc.id)) g.done.push(sc.id); });
    setOrd(o);
  };
  if (ord) {
    const end = LC?.t === G.turn && LC.end;
    const you = ord.diplo === 'peace' ? 'Accept.' : `Orders: ${Object.entries(ord.post).map(([k, p]) => `${F[k].n}, ${W.POSTS[p].toLowerCase()}`).join('; ')}${ord.strikes ? `; ${STRIKE[ord.strikes][0].toLowerCase()} approved` : ''}.`;
    return <div class="overlay"><div class="sheet wide wcouncil wres">
      <div class="kicker">War Council · {end ? 'The end of the war' : `Report from the fronts`}</div>
      <h2>{end ? W.OUTCOME[end] : 'After the orders'}</h2>
      {G.war.at && <Stats A={G.war.at} />}
      <div class="log wlog" ref={ref}><Line G={G} x={{ you: 1, text: you }} />{RV.shown.map((x, i) => <Line G={G} x={x} key={i} />)}{RV.typing && <Typing x={RV.next} />}</div>
      <div class="sfoot">{RV.left ? <button class="btn wnext" onClick={() => RV.step()}>Continue</button> : <button class="btn primary wnext" onClick={() => { sfx('page'); close(); }}>Back to the desk</button>}</div>
    </div></div>;
  }
  const off = A.offer && OFFER[A.offer];
  const dopts = off ? off.o : [['fight', 'Fight on'], ['talks', 'Seek talks through Menon'], ...(A.score <= -20 ? [['sue', 'Ask for terms']] : [])];
  const ending = diplo === 'peace' || diplo === 'sue';
  return <div class="overlay"><div class="sheet wide wcouncil">
    <div class="shead"><Portrait id="coas" /><div style="flex:1"><div class="kicker">War Council · War with {W.FOE[f]} · Session {A.s + 1}</div><h2>The War Room</h2>
      <p class="muted small">Set a posture on each front, approve strikes and decide what the country is told. Odds rest on readiness, kit, morale, terrain and support at home.</p></div></div>
    <Stats A={A} />
    <div class="wgrid">
      <div class={'wfronts' + (ending ? ' dim' : '')}>{Object.entries(F).map(([k, fr]) => {
        const p = W.odds(G, k, post[k], strikes), P = W.frontPower(G, f, k);
        return <div class="wfront"><div class="wf-t"><b>{fr.n}</b><Ctl v={A.fr[k].ctl} /><span class="wcw">{ctlWord(A.fr[k].ctl)}</span></div><span class="muted small wfd">{fr.d}</span>
          <div class="seg">{W.POSTS.map((l, i) => <button class={post[k] === i ? 'on' : ''} onClick={() => { sfx('click'); setPost(p => ({ ...p, [k]: i })); }}>{l}</button>)}</div>
          <span class={'wodds ' + (p >= 0.55 ? 'good' : p < 0.4 ? 'bad' : '')}>Odds {Math.round(p * 100)}% · our strength {P.our} against {P.foe}</span></div>;
      })}</div>
      <div class="wside">
        <div class="kicker">Air strikes</div>
        <div class="seg wstrike">{STRIKE.map(([l], i) => <button class={strikes === i ? 'on' : ''} onClick={() => { sfx('click'); setStrikes(i); }}>{l}</button>)}</div>
        <p class="meff">{STRIKE[strikes][1]}</p>
        <div class="kicker">The press</div>
        <div class="seg wpress">{W.PRESS.map((l, i) => <button class={press === i ? 'on' : ''} onClick={() => { sfx('click'); setPress(i); }}>{l}</button>)}</div>
        <p class="meff">{PRESSD[press]}{G.flags.emergency && press !== 2 ? ' The Emergency is in force.' : ''}</p>
        <div class="kicker">{off ? 'On the table' : 'Diplomacy'}</div>
        {A.hs && <p class="meff">{{ arms: 'Hanlong is arming Mehran and massing troops at Lungpa.', restraint: 'Hanlong is urging Mehran to show restraint.', watch: 'Hanlong is watching, and saying nothing.' }[A.hs]}</p>}
        {A.foe === 'hl' && <p class="meff">Hanlong is the stronger power. Past a certain point, the Concord will end this war for both sides.</p>}
        {off && <div class="woffer">{CHARS[E.speakerId(G, off.who)] && <Portrait id={E.speakerId(G, off.who)} />}<p>{off.t(f)}</p></div>}
        <div class="seg wdip">{dopts.map(([k, l]) => <button class={diplo === k ? 'on' : ''} onClick={() => { sfx('click'); setDiplo(k); }}>{l}</button>)}</div>
        {ending && <p class="meff">The guns stop if you accept. The postures above will not be needed.</p>}
      </div>
    </div>
    <div class="sfoot"><button class="btn primary wgo" onClick={issue}>{ending ? 'Sign it' : 'Issue the orders'}</button></div>
  </div></div>;
}

/* ---------- the Defence tab: war prospects ---------- */
function DipSheet({ G, act, f, close }) {
  const used = G.war.dipT[f] === G.turn;
  const go = k => { sfx(k === 'war' ? 'hit' : 'seal'); if (k === 'warn' || k === 'concede') setTimeout(() => sfx('murmur'), 500); showReaction(G, W.dipText(k, f), W.DIP[k].re(f)); act(g => W.dip(g, k, f)); close(); };
  const keys = ['menon', 'concord', 'concede', 'warn', ...(W.canWar(G, f) ? ['war'] : [])];
  return <div class="overlay" onClick={close}><div class="sheet msheet wdipsheet" onClick={e => e.stopPropagation()}>
    <div class="shead"><Portrait id={E.speakerId(G, 'ext')} /><div style="flex:1"><div class="kicker">Orders · War prospects</div><h2>{W.FOE[f]}</h2>
      <p class="muted">War risk {W.band(G.war.risk[f]).toLowerCase()}, {Math.round(G.war.risk[f])}. {G.war.lad[f] ? `The crisis has reached ${W.LADDER[G.war.lad[f]].toLowerCase()}.` : 'No crisis yet.'} One step a session.</p></div></div>
    {keys.map(k => <div class="mopt"><div class="mo-t"><b>{W.dipText(k, f)}</b><span class="meff">{W.DIP[k].eff}</span><span class="mcost">Cost: {W.DIP[k].pc} political capital</span></div>
      <button class={'btn small' + (k === 'war' ? ' wwar' : '')} disabled={used || G.m.pc < W.DIP[k].pc} onClick={() => go(k)}>{used ? 'Done this session' : G.m.pc < W.DIP[k].pc ? `Need ${W.DIP[k].pc} capital` : k === 'war' ? 'Go to war' : 'Order'}</button></div>)}
    <div class="sfoot"><button class="btn ghost" onClick={close}>Close</button></div>
  </div></div>;
}
function DefPanel({ G, act }) {
  const [sheet, setSheet] = useState(null);
  const Wr = G.war; if (!Wr) return null;
  const A = Wr.at;
  return <div class="wpanel">
    <div class="kicker">War prospects <span class="term" onClick={() => showTerm('war risk')}>?</span></div>
    {A && <div class="watwar"><b>At war with {W.FOE[A.foe]}</b><span class="muted small"> · {A.s} session{A.s === 1 ? '' : 's'} of fighting · {fmtN(A.cas)} casualties · support {Math.round(A.sup)}</span>
      {Object.entries(A.fr).map(([k, x]) => <div class="mrow"><span>{W.FRONTS[A.foe][k].n}</span><Ctl v={x.ctl} /><b>{ctlWord(x.ctl)}</b></div>)}
      <p class="muted small">The War Council meets on your desk every session until the war ends.</p></div>}
    {['hl', 'mh'].map(f => {
      const r = Wr.risk[f], d = Wr.drv[f] || [], up = d.filter(x => x[1] > 0).map(x => x[0]), dn = d.filter(x => x[1] < 0).map(x => x[0]);
      const atw = A?.foe === f;
      return <div class="wrisk"><div class="mrow"><span>{W.FOE[f]}{Wr.lad[f] ? <span class="wlad"> · {W.LADDER[Wr.lad[f]]}</span> : null}</span><Bar v={atw ? 100 : r} col={atw ? '#c0604f' : rcol(r)} /><b class={r >= 45 || atw ? 'bad' : ''}>{atw ? 'At war' : `${W.band(r)} ${Math.round(r)}`}</b>
        {!atw && <button class="btn small wopts" onClick={() => { sfx('page'); setSheet(f); }}>Options</button>}</div>
        {!atw && <p class="wdrv muted small">{up.length ? <>Pushing: {up.join(', ')}.</> : 'Nothing pushing hard.'}{dn.length ? <> Holding back: {dn.join(', ')}.</> : ''}</p>}</div>;
    })}
    {Wr.hist.length > 0 && <p class="muted small">{Wr.hist.map(x => `${W.FOE[x.foe]} war, ${turnInfo(x.t0).start.split(' ')[1]}: ${W.OUTCOME[x.end].toLowerCase()}, ${fmtN(x.kia)} killed.`).join(' ')}</p>}
    {sheet && <DipSheet G={G} act={act} f={sheet} close={() => setSheet(null)} />}
  </div>;
}

// music: the war room and the ladder's crises are tense; the end of a war plays its outcome
const mood = (G, ui = {}) => {
  const Wr = G.war, sc = ui.scene; if (!Wr) return null;
  if (sc?.kind === 'war') return 'tense';
  if (sc?.id === 'war_end') return G.flags.war_res_victory ? 'victory' : G.flags.war_res_defeat ? 'defeat' : 'ending';
  if (sc?.id === 'war_letter') return 'ending';
  if (sc && /^war_((hl|mh)[123]|open|emerg|blame)$/.test(sc.id)) return 'tense';
  if (Wr.at && !sc && !ui.vote && !ui.paper && G.phase === 'desk') return 'tense';
  return null;
};
register({ ...W.WAR, kinds: { war: WarCouncil }, kindLabels: { war: 'War' }, defPanel: DefPanel, mood });
