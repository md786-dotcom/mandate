import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { register } from './registry.js';
import { STATES, SORDER, PARTIES, CHARS, turnInfo } from './world.js';
import { E, sfx, Bar } from './ui.jsx';
import { EHints } from './econ_ui.jsx';
import { Convo } from './budget_ui.jsx';
import { useMood } from './music.js';
import * as C from './gstc.js';
import css from './gstc.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const STEPS = [['open', 'Agenda'], ['brief', 'Briefing'], ['room', 'The room'], ['result', 'The vote']];
const nm = id => CHARS[id]?.n || id;
const short = p => PARTIES[p]?.short || p;
const SW = { yes: 'For', no: 'Against', maybe: 'Undecided' };
const fmtFx = fx => fx ? <EHints fx={fx} /> : null;

/* ---------- 0. the agenda papers ---------- */
function Open({ G, m, go, fast }) {
  const g = G.gstc;
  return <div class="gc-open">
    <div class="gc-intro">
      <div class="kicker">{turnInfo(G.turn).label} · Meeting of the GST Council</div>
      <h1>The GST Council</h1>
      <p class="gc-lede">Thirteen state finance ministers and the Centre around one table. The Centre holds a third of the vote. Nothing passes without three quarters, which means you need {C.NEED} of the 13 states.</p>
      <ol class="gc-agenda">{m.items.map((it, i) => { const I = C.ITEMS[it.id]; return <li><b>{i + 1}</b><span><em>{I.t}</em><i>{I.why}</i></span></li>; })}</ol>
      <p class="gc-twist"><b>Before the meeting:</b> {C.TWISTS[m.twist].t}.</p>
      <p class="small muted">Compensation owed to the states: {g.dues > 0 ? `\u20b9${g.dues.toFixed(2)} L Cr` : 'nothing'} · Average trust of the states: {Math.round(SORDER.reduce((a, s) => a + g.trust[s], 0) / SORDER.length)}</p>
      <div class="gc-btns"><button class="btn primary" onClick={() => go('brief')}>Read the briefing</button><button class="btn ghost" onClick={fast}>Let the Finance Minister chair it</button></div>
    </div>
  </div>;
}

/* ---------- 1. the briefing: choose how to run the room ---------- */
function Brief({ G, m, act }) {
  const fin = E.speakerId(G, 'fin');
  const first = C.ITEMS[m.items[0].id];
  const lines = [
    { sp: null, text: 'The Finance Ministry conference room, the night before. Files on every chair, a flask of tea nobody has touched.' },
    { sp: fin, text: `Prime Minister, ${m.items.length} items tomorrow. The first is the hard one: ${first.t.toLowerCase()}.` },
    { sp: fin, text: m.twist === 'arrears' ? 'Dakshina is angry about the arrears, and Elango never sends his minister to lose quietly.' : m.twist === 'bloc' ? 'The eastern states have agreed to vote together. Move one of them and you move none.' : m.twist === 'traders' ? 'The Konkan Chamber has booked every room in the hotel next door. Expect our friends to be less friendly.' : m.twist === 'polls' ? 'There is an election coming. Nobody will vote for a rise in anything that the voter can see.' : 'The papers leaked. Every minister arrives with a statement already written.' },
    { sp: 'neha', text: 'The question is how you want to chair it. The rules allow a vote. Tradition prefers consensus. Both have a price.' }
  ];
  const choices = Object.entries(C.APPROACH).map(([k, A]) => ({ t: A.t, note: A.note, k }));
  const onPick = c => { act(g => { const mm = C.mtg(g); mm.appr = c.k; }); return [{ sp: c.k === 'press' ? 'neha' : fin, text: c.k === 'consensus' ? 'Consensus, then. It will take all night, and some of it will not get done.' : c.k === 'vote' ? 'A vote. I will have the count ready by breakfast.' : 'Understood. I will see that certain ministers are reminded. Quietly, if quietly is possible.' }]; };
  return <Convo G={G} bg="hall" title="The night before" place="North Block" lines={lines} choices={choices} onPick={onPick}
    decided={m.appr ? { text: C.APPROACH[m.appr].t, re: [] } : null}
    end={<button class="choice cont" onClick={() => { sfx('page'); act(g => { C.mtg(g).step = 'room'; }); }}>Into the council chamber</button>} />;
}

/* ---------- 2. the room ---------- */
function Room({ G, m, act }) {
  const [sel, setSel] = useState(null);
  const live = m.items.filter(it => !it.wd);
  const stand = m.items.map(it => it.wd ? null : C.standings(G, m, it));
  const lob = (st, k) => { sfx('stamp'); act(g => { const mm = C.mtg(g); C.lobby(g, mm, st, k); }); };
  const setV = (i, v) => { sfx('click'); act(g => { const it = C.mtg(g).items[i]; it.v = v; }); };
  const wd = i => { sfx('click'); act(g => { const it = C.mtg(g).items[i]; it.wd = it.wd ? 0 : 1; }); };
  const go = () => { sfx('gavel'); sfx('tally'); act(g => { C.vote(g, C.mtg(g)); }); };
  return <div class="gc-room">
    <div class="gc-items">
      {m.items.map((it, i) => {
        const I = C.ITEMS[it.id], sc = stand[i], c = sc ? C.count(sc) : null;
        return <div class={'gc-item' + (it.wd ? ' wd' : '')}>
          <div class="gc-ihead"><b>{i + 1}. {I.t}</b>{c && <span class={'gc-cnt ' + (c.yes >= C.NEED ? 'ok' : c.yes + c.maybe >= C.NEED ? 'close' : 'bad')}>{c.yes} for · {c.maybe} undecided · {c.no} against</span>}</div>
          <div class="gc-vers">
            {['full', 'soft'].map(v => <button class={'gc-ver' + (it.v === v ? ' on' : '')} disabled={!!it.wd} onClick={() => setV(i, v)}><span>{I[v].d}</span>{fmtFx(I[v].fx)}</button>)}
            <button class="btn ghost small" onClick={() => wd(i)}>{it.wd ? 'Put it back' : 'Withdraw'}</button>
          </div>
        </div>;
      })}
    </div>
    <div class="gc-table">
      <div class="gc-row gc-hrow"><span>State and finance minister</span><span>Trust</span>{m.items.map((it, i) => <span class="gc-col">{i + 1}</span>)}<span /></div>
      {SORDER.map(st => {
        const p = C.govOf(G, st), done = m.done[st] || [];
        return <div class={'gc-row' + (sel === st ? ' sel' : '') + (m.bloc?.includes(st) ? ' bloc' : '')} onClick={() => setSel(sel === st ? null : st)}>
          <span class="gc-st"><b>{STATES[st].name}</b><i>{C.FM[st]} · {short(p)}{m.bloc?.includes(st) ? ' · bloc' : ''}{done.length ? ' · ' + done.map(k => C.LOBBY[k].t.split(' ')[0].toLowerCase()).join(', ') : ''}</i></span>
          <span class="gc-tr"><Bar v={G.gstc.trust[st]} /></span>
          {m.items.map((it, i) => { const v = stand[i]?.[st]; if (v == null) return <span class="gc-col">-</span>; const s = C.stance(v); return <span class={'gc-col gc-' + s} title={SW[s]}>{s === 'yes' ? 'For' : s === 'no' ? 'No' : '?'}</span>; })}
          <span class="gc-more">{sel === st ? 'Close' : 'Lobby'}</span>
          {sel === st && <div class="gc-lob" onClick={e => e.stopPropagation()}>
            {Object.entries(C.LOBBY).filter(([k, L]) => L.ok(G, st)).map(([k, L]) => {
              const used = done.includes(k), dis = used || m.fav <= 0 || (k === 'call' && G.m.pc < 1) || (k === 'topup' && G.m.treas < 0.1);
              return <button class="mchoice" disabled={dis} onClick={() => lob(st, k)}><b>{L.t}</b><span class="small">{L.d}</span><span class="small gc-cost">{k === 'call' ? '1 political capital' : k === 'topup' ? '\u20b90.06 L Cr' : k === 'project' ? '\u20b90.08 L Cr in two sessions' : 'Free'} · about +{L.sup(G, st)}</span></button>;
            })}
          </div>}
        </div>;
      })}
    </div>
    <div class="bs-foot"><span class="small muted">Favours left {m.fav} of {C.FAVOURS} · Chair: {C.APPROACH[m.appr]?.t.split('.')[0] || ''} · Need {C.NEED} states with you</span>
      <button class="btn primary" disabled={!live.length} onClick={go}>Call the vote</button></div>
  </div>;
}

/* ---------- 3. the result ---------- */
function Result({ G, m, close }) {
  const res = m.res || [];
  const lost = res.filter(x => x.r === 'fail'), won = res.filter(x => x.r === 'pass' || x.r === 'cons');
  const sp = lost.length ? (C.govOf(G, 'dak') === 'dsk' ? 'elango' : 'ghosh') : 'neha';
  const line = lost.length ? (sp === 'elango' ? 'The states are not your branch offices, Prime Minister. Today the table remembered it.' : 'Three quarters is a high bar. You tripped on it.')
    : won.length ? 'A good day at the table. The states will want something for it next time.' : 'Nothing passed, and nothing broke. The council will meet again.';
  return <div class="gc-res">
    <div class="kicker">The GST Council · {m.fast ? 'chaired by the Finance Minister' : 'chaired by the Centre'}</div>
    <div class="gc-rlist">{res.map(x => { const I = C.ITEMS[x.id]; return <div class={'gc-r gc-r-' + x.r}>
      <b>{I.t}</b>
      <span>{C.RESW[x.r]}{x.share != null && x.r !== 'wd' ? ` · ${x.yes} of 13 states, ${x.share} per cent of the vote` : ''}</span>
      {x.no?.length > 0 && x.r !== 'wd' && <i class="small muted">Against: {x.no.map(s => STATES[s].name).join(', ')}</i>}
      {(x.r === 'pass' || x.r === 'cons') && fmtFx(I[x.v].fx)}
    </div>; })}</div>
    <p class="gc-quote"><b>{nm(sp)}:</b> {line}</p>
    <div class="gc-btns"><button class="btn primary" onClick={close}>Back to the desk</button></div>
  </div>;
}

const MOOD = { open: 'paper', brief: 'desk', room: 'tense', result: 'paper' };
function GstCouncil({ G, sc, act, close }) {
  const m = G.gstc?.m?.[sc.turn || G.turn];
  useMood(MOOD[m?.step] || 'desk');
  if (!m) { setTimeout(() => act(g => { C.mtg(g); }), 0); return null; }
  const go = step => { sfx('page'); act(g => { C.mtg(g).step = step; }); };
  const fast = () => { sfx('gavel'); act(g => { C.fast(g, C.mtg(g)); if (!g.done.includes(sc.id)) g.done.push(sc.id); }); };
  const fin = () => { sfx('page'); act(g => { if (!g.done.includes(sc.id)) g.done.push(sc.id); }); close(); };
  const ix = STEPS.findIndex(s => s[0] === m.step);
  const body = m.step === 'open' ? <Open G={G} m={m} go={go} fast={fast} /> : m.step === 'brief' ? <Brief G={G} m={m} act={act} />
    : m.step === 'room' ? <Room G={G} m={m} act={act} /> : <Result G={G} m={m} close={fin} />;
  return <div class={'bsx gcx st-' + m.step}>
    <header class="bs-head">
      <div class="bs-title"><span>{turnInfo(G.turn).label}</span><b>The GST Council</b></div>
      <ol class="bs-steps">{STEPS.map(([k, l], i) => <li class={i < ix ? 'done' : i === ix ? 'on' : ''}><b>{i + 1}</b><span>{l}</span></li>)}</ol>
      <button class="btn ghost small" onClick={() => { sfx('page'); m.step === 'result' ? fin() : close(); }}>{m.step === 'result' ? 'Close' : 'Set aside'}</button>
    </header>
    <div class="bs-body">{body}</div>
  </div>;
}

register({
  id: 'gstc',
  init: C.init,
  endSession: C.endSession,
  startSession: C.startSession,
  agenda: C.agenda,
  fx: C.fx,
  label: C.label,
  kinds: { gstc: GstCouncil },
  kindLabels: { gstc: 'GST Council' }
});
