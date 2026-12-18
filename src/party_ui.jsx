import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { register } from './registry.js';
import { CHARS, turnInfo } from './world.js';
import { E, sfx, Bar, Portrait, Hints, showReaction } from './ui.jsx';
import { Convo } from './budget_ui.jsx';
import { useMood } from './music.js';
import * as P from './party.js';
import css from './party.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const cr = v => '\u20b9' + Math.round(v) + ' cr';
const nm = id => id === 'you' ? 'You' : CHARS[id]?.n || id;
const FACN = { old: 'Old Guard', ref: 'Reformist', pop: 'Populist' };
const rl = (G, arr) => (arr || []).map(([sp, text]) => ({ sp: sp ? E.speakerId(G, sp) : null, text }));
const NEC = id => ({ id: `nec${id}`, kind: 'partymove', title: 'The National Executive', place: 'JPP headquarters, Indrapur', turn: id });

/* ---------- the Party tab ---------- */
function PartyTab({ G, act, setScene }) {
  const Pt = G.party || {};
  const [mode, setMode] = useState(null);
  if (!G.party) return null;
  const pres = Pt.pres, vac = pres === 'vacant', you = pres === 'you';
  const left = P.fundsLeft(G), can = P.canMove(G);
  const raise = k => { sfx('cash'); const S = P.SOURCES[k]; act(g => { P.raise(g, k); }); showReaction(G, S.n, [[S.who === 'menon' ? 'neha' : S.who, k === 'bonds' ? 'Bonds bought, names kept. The cleanest dirty money in the Republic.' : k === 'builders' ? 'It is done. Nobody saw anything, which is how they like it.' : k === 'small' ? 'The servers held. Mostly hundreds, some thousands, one very loud uncle.' : k === 'mehra' ? 'The Mehra Group is always glad to help. Do give my regards to the Prime Minister.' : k === 'diaspora' ? 'Four cities, four halls, a great many selfies. The cheques cleared.' : k === 'gala' ? 'The Chamber ate well and gave well. They will be in touch.' : 'The members have paid. Some of them twice, if you count the complaining.']]); };
  const move = (goal, cand) => { sfx('stamp'); act(g => { P.startMove(g, goal, cand); }); setMode(null); setScene(NEC(G.turn)); };
  const open = () => setScene(NEC(G.turn));
  const cands = Object.keys(P.CANDS).filter(c => c !== 'you' && c !== pres && !(c === 'dubey' && G.flags.party_dubey_out));
  return <div class="pt-tab">
    <div class="pt-col">
      <div class="kicker">Party president</div>
      <div class="pt-pres">
        {!vac && !you && CHARS[pres] && <Portrait id={pres} />}
        <div><b>{vac ? 'Vacant' : you ? 'You, as well as Prime Minister' : nm(pres)}</b>
          <span class="small muted">{vac ? 'The National Executive must choose' : you ? 'One person, two posts. The Old Guard calls it a takeover.' : `${FACN[P.CANDS[pres]?.fac] || ''} · since session ${Pt.since}`}</span>
          {!vac && !you && <span class="pt-loy small">Loyalty to you <Bar v={Math.max(0, P.loyalty(G))} /></span>}</div>
      </div>
      <p class="small pt-note">{vac ? 'The party has no president. Tickets, money and discipline wait on the choice.' : you ? 'You control tickets and the treasury. You raise money faster, and every scandal lands on you.' : P.loyalty(G) < 0 ? 'The president works against you in party meetings. Expect it to cost you.' : P.loyalty(G) >= 50 ? 'The machine is with you. It delivers political capital now and then.' : 'Correct, cordial and watching.'}</p>
      {Pt.mv && Pt.mv.t === G.turn ? <button class="btn primary" onClick={open}>{Pt.mv.step === 'result' ? 'See the National Executive result' : 'Go to the National Executive meeting'}</button>
        : !can ? <p class="small muted">{Pt.cool > G.turn ? `The party will not hear another challenge until session ${Pt.cool}.` : 'No National Executive can be called now.'}</p>
          : vac ? null
            : !mode ? <div class="pt-acts">
              <button class="mchoice" onClick={() => { sfx('click'); setMode('oust'); }}><b>Remove the president</b><span class="small">Call the National Executive and put up a successor. If it fails, the party will remember.</span></button>
              {!you && <button class="mchoice" onClick={() => move('self', 'you')}><b>Become party president yourself</b><span class="small">Take the organisation, the tickets and the money. The Old Guard will hate it.</span></button>}
              {you && <button class="mchoice" onClick={() => { sfx('click'); setMode('down'); }}><b>Step down and hand it on</b><span class="small">No vote needed. The Old Guard relaxes.</span></button>}
            </div>
              : <div class="pt-acts">
                <div class="small muted">{mode === 'down' ? 'Hand the party to:' : 'Who should replace them?'}</div>
                {cands.map(c => <button class="mchoice" onClick={() => mode === 'down' ? (sfx('stamp'), act(g => P.stepDown(g, c)), setMode(null)) : move('oust', c)}><b>{nm(c)} <span class="muted small">{FACN[P.CANDS[c].fac]}</span></b><span class="small">{P.CANDS[c].pitch}</span></button>)}
                <button class="btn ghost small" onClick={() => setMode(null)}>Back</button>
              </div>}
    </div>
    <div class="pt-col">
      <div class="kicker">Party treasury</div>
      <div class="pt-figs"><span><i>Party funds</i>{cr(G.el.funds)}</span><span><i>Scandal risk</i>{P.riskWord(Pt.heat)}</span><span><i>Favours owed</i>{Pt.strings.filter(s => !s.done).length}</span></div>
      <p class="small muted">Party funds pay for state campaigns, the general election and advertising. Treasurer: {Pt.treasOut ? 'acting treasurer, after Goenka stepped down' : 'Harish Goenka'}.</p>
      <div class="pt-ledger">{Pt.ledger.slice(-5).reverse().map(l => <div class="small"><span>Session {l.t}</span><span>{P.SOURCES[l.src]?.n}</span><b>{cr(l.f)}</b></div>)}{!Pt.ledger.length && <span class="small muted">Nothing raised yet.</span>}</div>
    </div>
    <div class="pt-col pt-wide">
      <div class="kicker">Fundraising · {left > 0 ? `${left} ${left === 1 ? 'ask' : 'asks'} left this session` : 'done for this session'}</div>
      <div class="pt-srcs">{Object.entries(P.SOURCES).map(([k, S]) => {
        const ok = !S.ok || S.ok(G), used = Pt.uses[k] === G.turn, y = P.yieldOf(G, k), tir = P.tired(G, k) < 1;
        return <button class="mchoice pt-src" disabled={!ok || used || left <= 0} onClick={() => raise(k)}>
          <b>{S.n}</b><span class="small">{ok ? S.d : S.no || S.d}</span>
          <span class="small pt-y">About {cr(y)}{S.heat ? ` · scandal risk +${S.heat}` : ''}{S.str ? ' · they will want something back' : ''}{used ? ' · asked this session' : tir ? ' · asked recently, half as much' : ''}</span>
          {S.fx && S.fx(G) ? <Hints fx={S.fx(G)} /> : null}
        </button>;
      })}</div>
    </div>
  </div>;
}

/* ---------- the National Executive meeting ---------- */
function PartyMove({ G, sc, act, close }) {
  const mv = G.party?.mv;
  useMood(mv?.step === 'result' ? 'paper' : 'tense');
  const [pick, setPick] = useState(null);
  if (!mv) return <div class="bsx"><div class="bs-body pt-mv"><p>The meeting has been called off.</p><button class="btn primary" onClick={close}>Back</button></div></div>;
  const fin = () => { sfx('page'); act(g => { if (!g.done.includes(sc.id)) g.done.push(sc.id); }); close(); };
  const Pt = G.party, inc = Pt.pres;
  const head = <header class="bs-head"><div class="bs-title"><span>{turnInfo(G.turn).label}</span><b>JPP National Executive</b></div>
    <ol class="bs-steps">{[['open', 'The ask'], ['whip', 'Whipping'], ['result', 'The vote']].map(([k, l], i, a) => { const ix = a.findIndex(x => x[0] === mv.step); return <li class={i < ix ? 'done' : i === ix ? 'on' : ''}><b>{i + 1}</b><span>{l}</span></li>; })}</ol>
    <button class="btn ghost small" onClick={() => { sfx('page'); mv.step === 'result' ? fin() : close(); }}>{mv.step === 'result' ? 'Close' : 'Set aside'}</button></header>;
  let body;
  if (mv.step === 'open') {
    if (mv.goal === 'vac' && !mv.cand) {
      const cs = Object.keys(P.CANDS).filter(c => !(c === 'dubey'));
      body = <div class="pt-mv"><div class="kicker">The party needs a president</div><h2>Who leads the JPP?</h2>
        <p class="small">Dubey has left the party office. The National Executive will vote on a name. You can put up your own, or take it yourself.</p>
        <div class="pt-acts">{cs.map(c => <button class={'mchoice' + (pick === c ? ' sel' : '')} onClick={() => { sfx('click'); setPick(c); }}><b>{nm(c)} {c !== 'you' && <span class="muted small">{FACN[P.CANDS[c].fac]}</span>}</b><span class="small">{P.CANDS[c].pitch}</span></button>)}</div>
        <div class="bs-foot"><button class="btn primary" disabled={!pick} onClick={() => { sfx('stamp'); act(g => { g.party.mv.cand = pick; g.party.mv.step = 'whip'; }); }}>Put the name forward</button></div></div>;
    } else {
      const incN = inc === 'you' ? 'you' : nm(inc);
      const lines = mv.goal === 'self'
        ? [{ sp: null, text: 'JPP headquarters, the evening before the National Executive. Somebody has already told the Herald.' }, { sp: 'neha', text: `You want the party as well as the government. ${incN === 'Bhagwati Prasad Dubey' ? 'Dubey built that building. He will not hand you the keys.' : `${incN} will fight it.`}` }, ...(inc === 'dubey' ? [{ sp: 'dubey', text: 'Prime Minister and party president. Even the founder did not ask for both, Arvind-ji.' }] : []), { sp: 'neha', text: 'One hundred and fifty members vote. You need seventy-six. Do you go through with it?' }]
        : [{ sp: null, text: 'JPP headquarters, the evening before the National Executive. The corridors are full of people pretending not to count.' }, { sp: 'neha', text: `You want ${nm(mv.cand)} in place of ${incN}. The members will ask what changed, and what it is worth to them.` }, ...(inc === 'dubey' ? [{ sp: 'dubey', text: 'I chose you, Arvind-ji. A man who unchooses his maker should be sure of the arithmetic.' }] : []), { sp: 'neha', text: 'One hundred and fifty members vote. You need seventy-six. Do you go through with it?' }];
      body = <Convo G={G} bg="office" title="The National Executive" place="JPP headquarters" lines={lines}
        choices={[{ t: 'Go through with it.', k: 'go' }, { t: 'Call it off before it starts.', k: 'off', note: 'The rumour alone will cost you with the president.' }]}
        onPick={c => { if (c.k === 'off') { act(g => { E.applyFx(g, inc !== 'you' && inc !== 'vacant' ? `@${inc}-8` : ''); g.party.mv = null; g.party.cool = g.turn + 2; if (!g.done.includes(sc.id)) g.done.push(sc.id); }); return [{ sp: 'neha', text: 'Called off. The rumour will take a week to die.' }]; } act(g => { g.party.mv.step = 'whip'; }); return [{ sp: 'neha', text: 'Then let us find you seventy-six votes.' }]; }}
        end={<button class="choice cont" onClick={() => { sfx('page'); if (!G.party.mv) close(); }}>{G.party.mv ? 'Continue' : 'Back to the desk'}</button>} />;
    }
  } else if (mv.step === 'whip') {
    const T = P.tally(G, mv);
    const funds = Object.values(mv.off).reduce((a, k) => a + (P.OFFERS[k].funds || 0), 0), pc = Object.values(mv.off).filter(k => P.OFFERS[k].cost).length;
    const setOff = (w, k) => { sfx('click'); act(g => { g.party.mv.off[w] = k; }); };
    body = <div class="pt-mv">
      <div class="kicker">The National Executive · {mv.cand === 'you' ? 'You, for party president' : `${nm(mv.cand)} for party president`}</div>
      <div class="pt-wings">{Object.entries(P.WINGS).map(([w, W]) => { const s = P.support(G, mv, w); return <div class="pt-wing">
        <b>{W.n} <span class="muted small">{W.seats} members</span></b>
        <span class="small">Leaning {s}% for · faction mood {Math.round(G.fac[w])}</span><Bar v={s} col={s < 45 ? '#b05a50' : s > 55 ? '#7d9a66' : undefined} />
        <div class="pt-offs">{Object.entries(P.OFFERS).map(([k, O]) => <button class={'pt-off' + ((mv.off[w] || 'none') === k ? ' on' : '')} title={O.d} onClick={() => setOff(w, k)}>{O.t}</button>)}</div>
      </div>; })}</div>
      <p class="small muted">Count: about {T.yes} of {T.all} ({T.pct}%). The real vote can swing a few points either way. Offers cost {pc} political capital and {cr(funds)} of party funds.</p>
      <div class="bs-foot"><button class="btn primary" disabled={pc > G.m.pc || funds > G.el.funds} onClick={() => { sfx('gavel'); sfx('tally'); act(g => P.runVote(g)); }}>Call the vote</button></div>
    </div>;
  } else {
    const r = mv.res || {};
    const sp = r.ok ? (mv.cand === 'you' ? 'neha' : mv.cand) : (inc === 'vacant' || inc === 'you' ? 'neha' : inc);
    const line = r.ok ? (mv.cand === 'you' ? 'The party is yours, Prime Minister. So is everything that goes wrong in it.' : 'Thank you, Prime Minister. I will remember who counted the votes.')
      : (sp === 'dubey' ? 'Seventy-six is a large number, Arvind-ji. Larger than it looks from the Prime Minister\u2019s chair.' : sp === 'neha' ? 'We came up short. The party will want to know who was on which side.' : 'You tried, Prime Minister. Now we both know where we stand.');
    body = <div class="pt-mv pt-res">
      <div class="kicker">The National Executive has voted</div>
      <h2>{r.ok ? (mv.cand === 'you' ? 'You are party president' : `${nm(mv.cand)} is party president`) : 'The motion fails'}</h2>
      <p>{r.pct} per cent of the members voted for {mv.cand === 'you' ? 'you' : nm(mv.cand)}.</p>
      {sp && CHARS[sp] && <p class="gc-quote"><b>{nm(sp)}:</b> {line}</p>}
      <div class="bs-foot"><button class="btn primary" onClick={fin}>Back to the desk</button></div>
    </div>;
  }
  return <div class={'bsx ptx st-' + mv.step}>{head}<div class="bs-body">{body}</div></div>;
}

/* ---------- a donor calls in a favour, or a scandal breaks ---------- */
function PartyAsk({ G, sc, act, close }) {
  useMood('tense');
  const A = sc.ask === 'scandal' ? { ...P.SCANDAL, lines: P.SCANDAL.lines(G), ch: P.SCANDAL.ch(G) } : P.ASKS[sc.ask];
  const lines = rl(G, A.lines);
  const choices = A.ch.map(([t, fx], i) => ({ t, fx, i }));
  const onPick = c => {
    const ch = A.ch[c.i];
    act(g => {
      E.applyFx(g, ch[1]); ch[3]?.(g);
      if (sc.ask === 'scandal') g.party.scan = null; else { const s = g.party.strings.find(s => s.id === sc.id); if (s) s.done = 1; }
      E.log(g, `${A.title}: ${ch[0].replace(/"/g, '')}`);
      if (!g.done.includes(sc.id)) g.done.push(sc.id);
    });
    return rl(G, ch[2]);
  };
  return <div class="bsx ptx"><header class="bs-head"><div class="bs-title"><span>The party</span><b>{A.title}</b></div><span /><button class="btn ghost small" onClick={() => { sfx('page'); close(); }}>Set aside</button></header>
    <div class="bs-body"><Convo G={G} bg="office" title={A.title} place={A.place} lines={lines} choices={choices} onPick={onPick}
      end={<button class="choice cont" onClick={() => { sfx('page'); close(); }}>End conversation</button>} /></div></div>;
}

register({
  id: 'party',
  init: P.init,
  startSession: P.startSession,
  endSession: P.endSession,
  agenda: P.agenda,
  fx: P.fx,
  label: P.label,
  kinds: { partymove: PartyMove, partyask: PartyAsk },
  kindLabels: { partymove: 'Party', partyask: 'Party' },
  tabs: [{ id: 'party', label: 'Party', Comp: PartyTab, before: 'herald' }]
});
