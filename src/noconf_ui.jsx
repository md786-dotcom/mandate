import { h, Fragment } from 'preact';
import { useState, useEffect, useRef, useLayoutEffect } from 'preact/hooks';
import { register } from './registry.js';
import { PARTIES, CHARS, STATES, MAJ, turnInfo } from './world.js';
import { Portrait, E, sfx, showTerm, Line, Typing, useReveal, reLines, Dialogue, showReaction } from './ui.jsx';
import { Seats, Division } from './parl_ui.jsx';
import * as NC from './noconf.js';
import css from './noconf.css';

{ const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

const PA = G => G.flags.neha_gone ? 'desai' : 'neha';
const lastN = id => ({ mahender: 'Mahender', savitri: 'Savitri', dawa: 'Dawa', leela: 'Leela Rao' })[id] || NC.nm(id).split(' ').slice(-1)[0];
const CATCLS = { c: 'good', l: 'good', w: 'warn', la: 'bad', x: 'bad' };
const NOTICE = {
  seats: 'The government has fewer than two hundred and seventy-two members behind it. It is governing on borrowed votes, and the lenders want them back.',
  walkout: 'A partner has walked out of this government. The rest of the House is entitled to ask why it should stay.',
  scandal: 'The country is asking questions this government will not answer outside this House. Let it answer them inside.',
  war: 'Our soldiers paid for this government\u2019s mistakes in the high passes. The House will now decide who pays for them in Indrapur.',
  budget: 'The House has rejected the government\u2019s Finance Bill. A government without a budget is a government without a mandate.',
  reform: 'The Prime Minister wants to rewrite the Constitution. First let him show he still commands this House.',
  weak: 'Every poll in the country says this government has lost the people. Let us see whether it has lost the House as well.',
  general: 'This government has run out of road. The RDP intends to say so, on the record, with a division.'
};

/* ---------- a conversation whose choice is saved on G (reload-safe) ---------- */
// lines: [{sp,text}]; choices: [{id, text, hint, good, dis}]; picked: {text, re} from G; onPick(choice) applies it
function Talk({ G, title, sub, lines, choices, picked, onPick, onNext, nextLabel = 'Continue', who }) {
  const [n, setN] = useState(picked ? lines.length : 1);
  const R = useReveal();
  const ref = useRef();
  const began = useRef(!!picked), anim = useRef(false);
  // a fresh pick reveals its reactions one by one; after a reload they are simply there
  useLayoutEffect(() => { if (picked && !began.current) { began.current = true; anim.current = true; R.start(picked.re.map(l => ({ ...l, re: 1 }))); } }, [picked]);
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [n, picked, R.shown.length, R.typing]);
  const reShown = picked ? (anim.current ? R.shown : picked.re) : [];
  const all = [...lines.slice(0, n), ...(picked ? [{ you: 1, text: picked.text }, ...reShown] : [])];
  const sp = R.next?.sp || [...all].reverse().find(x => x.sp && !x.you)?.sp || who;
  const more = !picked && n < lines.length;
  const next = () => { if (more) { sfx('keys'); setN(n + 1); } else if (picked && anim.current && R.left) R.step(); };
  return <div class="pv-meet nc-talk">
    <div class="pv-who">{sp && CHARS[sp] && <><Portrait id={sp} /><div class="nameplate"><b>{CHARS[sp].n}</b><span>{CHARS[sp].r}</span></div></>}</div>
    <div class="pv-talk">
      <div class="phead"><b>{title}</b><span>{sub}</span></div>
      <div class="log" ref={ref} onClick={next}>{all.map((x, i) => x.delta ? <p class="pv-delta">{x.text}</p> : <Line G={G} x={x} key={i} />)}{R.typing && <Typing x={R.next} />}</div>
      <div class="choices">
        {more || (picked && anim.current && R.left) ? <button class="choice cont" onClick={next}>Continue</button>
          : picked ? <button class="choice cont" onClick={() => { sfx('page'); onNext(); }}>{nextLabel}</button>
            : choices.map((c, i) => <button class="choice" disabled={c.dis} onClick={() => { sfx('choice'); onPick(c); }}><span class="num">{i + 1}.</span><span>{c.text}{c.hint && <span class={'hint ' + (c.good === true ? 'up' : c.good === false ? 'down' : 'neutral')}>{c.hint}</span>}</span></button>)}
      </div>
    </div>
  </div>;
}
// reaction lines in the {sp, text} form, conditions read now
const RE = (G, arr) => reLines(G, arr.filter(Boolean));

/* ---------- the whip's count ---------- */
const projT = cnt => {
  const by = {};
  for (const r of cnt.rows) { const x = by[r.p] ||= { p: r.p, n: 0, a: 0, b: 0, c: 0 }; x.n += r.n; x.a += r.g; x.b += r.o; x.c += r.a; }
  return { rows: Object.values(by), total: cnt.total };
};
function Numbers({ G, c, cnt }) {
  const ok = c.self ? cnt.g > cnt.o : cnt.g >= cnt.o;
  const m = Math.abs(cnt.g - cnt.o);
  return <div class="nc-num">
    <Seats G={G} t={projT(cnt)} label={`${cnt.g} \u2013 ${cnt.o}`} />
    <div class="pv-key"><span><i style={{ background: '#93b27c' }} />With you</span><span><i style={{ background: '#d17a6c' }} />Against</span><span><i style={{ background: '#77736a' }} />Abstain</span></div>
    <div class={'nc-fore ' + (ok ? 'good' : 'bad')}>{ok ? (m === 0 ? 'A tie. The Speaker\u2019s casting vote saves you' : `You would survive by ${m}`) : `You would fall by ${m}`}</div>
    <div class="muted small nc-rule">{c.self ? 'You need more Ayes than Noes.' : 'The motion needs more Ayes than Noes. Abstentions lower the bar for both sides.'}</div>
  </div>;
}
const GROUPS = [['The Jan Pragati Party', r => r.kind === 'fac'], ['Partners', r => r.kind === 'party' && r.co], ['The rest of the House', r => r.kind === 'party' && !r.co && r.k !== 'rdp'], ['Independents and the RDP', r => r.kind === 'ind' || r.k === 'rdp']];
function Board({ G, c, act }) {
  const cnt = NC.count(G);
  const canMeet = k => c.moves > 0 && G.m.pc >= 1 && !c.met.includes(k) && NC.LEAD[k] && NC.VNC[NC.LEAD[k]] && k !== 'rdp';
  const meet = k => { sfx('door'); act(g => { NC.openMeet(g, k); const m = g.nc.cur.meet; m.lines = NC.meetOpening(g, k).map(t => ({ sp: NC.LEAD[k], text: t })); g.nc.cur.stage = 'meet'; }); };
  const doAct = k => { sfx(k === 'grants' || k === 'cash' ? 'coin' : k === 'address' ? 'phone' : 'click'); act(g => { const b = NC.count(g); const r = NC.doAct(g, k); const a = NC.count(g);
    const moved = a.rows.map(x => { const y = b.rows.find(z => z.k === x.k); return y && y.g !== x.g ? `${NC.unitName(x)} ${y.g} \u2192 ${x.g}` : null; }).filter(Boolean);
    g.nc.cur.flash = { k, lines: r.lines.map(([sp, text]) => ({ sp, text })), moved }; }); };
  const fl = c.flash;
  return <div class="nc-board pv-body">
    <div class="pv-l"><Numbers G={G} c={c} cnt={cnt} />
      <div class="nc-acts">
        {['reshuffle', 'address', 'threat'].map(k => <button class="btn small" title={NC.ACTS[k].d} disabled={!NC.canAct(G, k)} onClick={() => doAct(k)}>{NC.ACTS[k].t}{NC.ACTS[k].pc ? ` (${NC.ACTS[k].pc})` : ''}</button>)}
        <button class="btn small" title="Draft the letter, in case. Costs nothing" disabled={c.letter} onClick={() => { sfx('rustle'); act(g => NC.draftLetter(g)); }}>{c.letter ? 'The letter is drafted' : 'Prepare to resign'}</button>
      </div></div>
    <div class="pv-r">
      <div class="pv-meta"><span>Days before the debate <b>{c.moves}</b></span><span>Political capital <b>{G.m.pc}</b></span><span class="muted">A meeting takes a day and 1 capital</span></div>
      <div class="nc-rows">{GROUPS.map(([gname, f]) => { const rs = cnt.rows.filter(f); return rs.length ? <><div class="nc-gh">{gname}</div>{rs.map(r => <div class="nc-row">
        <span class="nc-pn"><span class="sw" style={{ background: r.kind === 'fac' ? 'transparent' : PARTIES[r.p]?.col }} />{NC.unitName(r)}{r.who && r.kind !== 'ind' ? <em> {lastN(r.who)}</em> : null}</span>
        <span class="pv-n">{r.n}</span>
        <span class={'nc-cat ' + CATCLS[r.cat[2]]}>{r.k === 'rdp' ? 'Moving it' : r.cat[1]}</span>
        <span class="nc-split muted">{r.g}<i>/</i>{r.a}<i>/</i>{r.o}</span>
        <span class="pv-act">{r.kind === 'ind' ? <><button class="btn small" disabled={!NC.canAct(G, 'grants')} onClick={() => doAct('grants')}>Grants {'\u20b9'}0.3</button><button class="btn small" disabled={!NC.canAct(G, 'cash')} onClick={() => doAct('cash')}>A fixer</button></>
          : c.met.includes(r.k) ? <span class="pv-met">Met</span> : canMeet(r.k) || (NC.VNC[NC.LEAD[r.k]] && r.k !== 'rdp') ? <button class="btn small" disabled={!canMeet(r.k)} onClick={() => meet(r.k)}>Meet {lastN(NC.LEAD[r.k])}</button> : null}</span>
      </div>)}</> : null; })}</div>
      {fl && <div class="nc-flash">{fl.lines.map(l => <p>{l.sp ? <><b>{NC.nm(l.sp)}</b> {l.text}</> : <i>{l.text}</i>}</p>)}<p class="nc-mv">{fl.moved?.length ? `With you: ${fl.moved.join(', ')}.` : 'Nobody has moved yet.'}</p><button class="btn ghost small" onClick={() => act(g => { delete g.nc.cur.flash; })}>Dismiss</button></div>}
    </div>
    <div class="sfoot nc-foot"><span class="muted small">{c.moves ? 'Unused days are lost when the debate begins.' : 'No time left. The House sits.'}</span><button class="btn primary" onClick={() => { sfx('gavel'); act(g => { const k = g.nc.cur; delete k.flash; k.deb = NC.debate(g); k.stage = 'debate'; }); }}>To the debate</button></div>
  </div>;
}

/* ---------- a meeting in the lobby ---------- */
function Meet({ G, c, act }) {
  const m = c.meet, k = m.k, who = NC.LEAD[k], V = NC.VNC[who], d = m.d;
  const o = NC.meetOpts(G, k), fac = k in NC.LEAD && ['old', 'ref', 'pop'].includes(k), co = G.coalition.includes(k);
  const st = o.cash && STATES[o.cash.st]?.name;
  const choices = [
    { id: 'ap', text: fac ? '"The party chose me. I am asking it to stand by that choice for one more Thursday."' : '"Look at who is waiting to take this chair. Then tell me your MPs would rather have him."', hint: o.ap.ok ? 'Likely to help' : 'Unlikely to move them', good: o.ap.ok },
    d && { id: 'pay', text: `"Agreed. I will ${d.desc}."`, hint: d.kind === 'parl' ? 'Their votes now. You owe it later' : d.kind === 'repeal' ? 'Their votes, and a climbdown' : d.kind === 'resign' ? 'Their votes, and a minister\u2019s head' : 'Their votes, and a ministry', good: true },
    o.cash && { id: 'cash', text: `"Not that. But ${st} gets its package, this month, in writing."`, hint: '\u20b90.3 L Cr', good: null, dis: G.m.treas < -6 },
    { id: 'lean', text: fac ? '"The ticket lists for the next election are drawn up in my office. Remember that on Thursday."' : co ? '"Your ministers serve at my pleasure. Thursday would be a bad day to test it."' : '"Central grants for your state come up for review next month. Let us keep things friendly."', hint: k === 'lm' ? 'He will not bend' : `1 capital \u00b7 ${lastN(who)} will resent it`, good: k === 'lm' ? false : null, dis: G.m.pc < 1 },
    { id: 'walk', text: '"I can see we are wasting each other\u2019s time."' }
  ].filter(Boolean);
  const pick = ch => {
    const before = NC.count(G).rows.find(r => r.k === k);
    const reply = ch.id === 'ap' ? V.ap[o.ap.ok ? 0 : 1] : ch.id === 'pay' ? V.pay : ch.id === 'cash' ? V.cash : ch.id === 'lean' ? V.lean[o.lean.ok ? 0 : 1] : V.walk;
    sfx(ch.id === 'pay' || ch.id === 'cash' ? 'coin' : ch.id === 'lean' ? 'hit' : 'choice');
    act(g => {
      if (ch.id !== 'walk') NC.meetPick(g, k, ch.id, d);
      const after = NC.count(g).rows.find(r => r.k === k);
      const delta = !before || !after ? null : before.cat[2] === after.cat[2] ? `${NC.unitName(after)}: still ${after.cat[1].toLowerCase()} (${after.g} with you).` : `${NC.unitName(after)}: ${before.cat[1]} \u2192 ${after.cat[1]} (${after.g} with you).`;
      g.nc.cur.picked = { text: ch.text, re: [{ sp: who, text: reply }, ...(delta && ch.id !== 'walk' ? [{ sp: null, text: delta, delta: 1 }] : [])] };
      E.log(g, `Met ${NC.nm(who)} before the confidence vote.`);
    });
  };
  return <Talk G={G} who={who} title={fac ? `${NC.unitName({ kind: 'fac', k })}, JPP` : PARTIES[k]?.name} sub="Before the confidence vote" lines={m.lines || []} choices={choices} picked={c.picked} onPick={pick} nextLabel="Back to the count"
    onNext={() => act(g => { const x = g.nc.cur; delete x.picked; delete x.meet; x.stage = 'board'; })} />;
}

/* ---------- the notice and the Speaker ---------- */
function Notice({ G, c, act }) {
  const sigs = 50 + (G.ls.rdp || 0) % 37 + 11;
  const lines = [
    { sp: null, text: c.delayed ? 'The notice is back on the Speaker\u2019s desk. The same signatures, and eleven more.' : `Tuesday, 11:02. A notice under Rule 198 reaches the Lok Sabha Secretariat with ${sigs} signatures. It needs fifty.` },
    { sp: 'shekhawat', text: NOTICE[c.cause] || NOTICE.general },
    { sp: null, text: 'By noon, the Speaker has asked to see you in his chamber. The tea arrives before you do.' },
    { sp: 'speaker', text: c.delayed ? 'I sat on it once, Prime Minister. I will not sit on it twice. Thursday.' : 'The notice is in order. Convention says I admit it and fix the debate within ten days. I intend to follow convention, unless you give me a reason not to.' }
  ];
  const ok = NC.canLean(G);
  const choices = [
    { id: 'admit', text: '"Admit it. Let the House decide."', hint: 'The Speaker warms to you', good: true },
    !c.delayed && { id: 'lean', text: '"Surely the signatures need checking, Keshav-ji. Thoroughly."', hint: ok ? '3 capital \u00b7 Freedom \u2212 \u00b7 delays it a session' : '1 capital \u00b7 he may refuse', good: false, dis: G.m.pc < (ok ? 3 : 1) }
  ].filter(Boolean);
  const pick = ch => {
    sfx(ch.id === 'admit' ? 'stamp' : 'murmur');
    act(g => {
      const x = g.nc.cur;
      if (ch.id === 'admit') { NC.admit(g); x.stage = 'notice'; x.picked = { text: ch.text, re: RE(g, [['speaker', 'Thank you, Prime Minister. Thursday, then. I will see that the galleries are full.'], [null, 'He walks you to the door himself. In this building, that is a statement.']]) }; x.next = 'board'; }
      else { const done = NC.lean(g); x.stage = 'notice'; x.picked = { text: ch.text, re: RE(g, done ? [['speaker', 'They will be checked. Thoroughly. Until the session ends. Do not ask me again, Prime Minister.'], [null, 'He does not stand when you leave.']] : [['speaker', 'The numbers are in every newspaper, Prime Minister. I cannot pretend I cannot count. Thursday.'], [null, 'The tea goes cold between you.']]) }; x.next = done ? 'delayed' : 'board'; }
    });
  };
  const next = () => act(g => { const x = g.nc.cur; const to = x.next; delete x.picked; delete x.next; if (to === 'delayed') { if (!g.done.includes(x.id)) g.done.push(x.id); g.nc.cur = null; } else x.stage = to; });
  return <Talk G={G} who="shekhawat" title="The Speaker's chamber" sub="Parliament House" lines={lines} choices={choices} picked={c.picked} onPick={pick} onNext={() => { next(); if (c.next === 'delayed') close.current?.(); }} nextLabel={c.next === 'delayed' ? 'Back to the desk' : 'To the whip\u2019s count'} />;
}
const close = { current: null };

/* ---------- the debate and your reply ---------- */
function Debate({ G, c, act }) {
  const lines = (c.deb || []).map(([sp, text]) => ({ sp, text }));
  const [n, setN] = useState(1);
  const ref = useRef();
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [n]);
  useEffect(() => { sfx('murmur'); }, []);
  const shown = lines.slice(0, n), more = n < lines.length;
  const sp = [...shown].reverse().find(x => x.sp)?.sp || 'shekhawat';
  const step = () => { if (more) { sfx(n % 3 === 2 ? 'murmur' : 'keys'); setN(n + 1); } };
  return <div class="pv-meet nc-talk">
    <div class="pv-who">{CHARS[sp] && <><Portrait id={sp} /><div class="nameplate"><b>{CHARS[sp].n}</b><span>{CHARS[sp].r}</span></div></>}</div>
    <div class="pv-talk">
      <div class="phead"><b>The debate</b><span>Lok Sabha, Thursday</span></div>
      <div class="log" ref={ref} onClick={step}>{shown.map((x, i) => <Line G={G} x={x} key={i} />)}</div>
      <div class="choices">{more ? <div class="nc-row2"><button class="choice cont" onClick={step}>Continue</button><button class="btn ghost small" onClick={() => setN(lines.length)}>Skip</button></div>
        : <button class="choice cont" onClick={() => { sfx('page'); act(g => { g.nc.cur.stage = 'reply'; }); }}>Rise to reply</button>}</div>
    </div>
  </div>;
}
function Reply({ G, c, act }) {
  const [tone, setTone] = useState(null);
  const [ids, setIds] = useState([]);
  const pts = NC.POINTS(G);
  const tog = id => { sfx('click'); setIds(ids.includes(id) ? ids.filter(x => x !== id) : ids.length >= 3 ? ids : [...ids, id]); };
  const go = () => { sfx('stamp'); act(g => { const r = NC.reply(g, tone, ids); g.nc.cur.swing = r; g.nc.cur.stage = 'swing'; }); };
  return <div class="nc-reply">
    <div class="nc-col"><div class="kicker">Your tone</div>
      {Object.entries(NC.TONES).map(([k, T]) => <button class={'mchoice ' + (tone === k ? 'sel' : '')} onClick={() => { sfx('click'); setTone(k); }}><b>{T.t}</b><span class="muted small">{T.d}</span></button>)}</div>
    <div class="nc-col"><div class="kicker">Two or three points ({ids.length} chosen)</div>
      <div class="nc-pts">{pts.map(p => <button class={'mchoice ' + (ids.includes(p.id) ? 'sel' : '')} onClick={() => tog(p.id)}><b>{p.t} <span class={'hint ' + (p.ok ? 'up' : 'down')}>{p.ok ? 'Strong' : 'Risky'}</span></b><span class="muted small">{p.d}</span></button>)}</div></div>
    <div class="sfoot nc-foot"><span class="muted small">Shekhawat is still on his feet when you rise. The House goes quiet for you, briefly.</span><button class="btn primary" disabled={!tone || ids.length < 2} onClick={go}>Deliver the reply</button></div>
  </div>;
}
const TONE_RX = { defiant: 'The treasury benches thump their desks. The DSK benches do not.', concil: 'The House is quieter than it has been all day. Elango writes something down.', states: 'Even the press gallery stops typing for the last two minutes.', attack: 'Shekhawat laughs, loudly, for the cameras. His front bench does not.' };
function Swing({ G, c, act }) {
  const S = c.swing;
  const lines = [...S.lines, { sp: null, text: TONE_RX[S && c.speech?.tone] || '' }, ...S.moved.map(m => ({ sp: null, delta: 1, text: `${m.name}: ${m.from} \u2192 ${m.to}` })), ...(S.moved.length ? [] : [{ sp: null, delta: 1, text: 'Nobody in the House has changed their mind. Yet.' }]), ...S.press.map(([sp, text]) => ({ sp, text }))].filter(x => x.text);
  const [n, setN] = useState(1);
  const ref = useRef();
  useEffect(() => { if (ref.current) ref.current.scrollTop = 1e6; }, [n]);
  const more = n < lines.length;
  const shown = lines.slice(0, n);
  const sp = [...shown].reverse().find(x => x.sp)?.sp || 'tara';
  const step = () => { if (more) { sfx(n === 1 ? 'applause' : 'keys'); setN(n + 1); } };
  const cnt = NC.count(G);
  return <div class="nc-swing pv-body">
    <div class="pv-l"><Numbers G={G} c={c} cnt={cnt} /></div>
    <div class="pv-r nc-sr">
      <div class="log" ref={ref} onClick={step}>{shown.map((x, i) => x.delta ? <p class="pv-delta">{x.text}</p> : <Line G={G} x={x} key={i} />)}</div>
      <div class="choices">{more ? <button class="choice cont" onClick={step}>Continue</button>
        : <button class="choice cont" onClick={() => { sfx('bell'); act(g => NC.division(g)); }}>Call the division</button>}</div>
    </div>
  </div>;
}

/* ---------- the verdict and after ---------- */
function Result({ G, c, act }) {
  const T = c.tally, O = c.out, win = O.res !== 'lost';
  const reb = Object.entries(O.rebels || {});
  const hd = O.res === 'comfortable' ? (c.self ? `KASHYAP WINS CONFIDENCE, ${T.g}\u2013${T.o}` : `MOTION ROUTED, ${T.o}\u2013${T.g}`) : O.res === 'narrow' ? `SURVIVED, BY ${O.margin}` : 'GOVERNMENT FALLS';
  const rx = win ? [['shekhawat', O.res === 'comfortable' ? 'The government has bought another season. The country will send the bill.' : `By ${O.margin}. The Prime Minister should frame that number. He will not see it again.`], [O.res === 'comfortable' ? 'dubey' : PA(G), O.res === 'comfortable' ? 'The family held, Arvind-ji. Do not take that for granted. Families never do.' : 'We are still here, sir. The list of what we owe is longer than the list of who stood with us.']]
    : [['shekhawat', 'The House has spoken. I would ask the Prime Minister to listen, for once.'], ['dubey', 'Arvind-ji. Whatever you decide tonight, decide it before the television does.']];
  // a decision's reactions stay on this screen; the button then moves on
  const discipline = how => {
    const w = reb.sort((a, b) => b[1] - a[1])[0];
    const lead = w && NC.LEAD[w[0]];
    sfx(how === 'strip' ? 'stamp' : 'page');
    act(g => { g.nc.cur.decRe = { text: how === 'strip' ? 'Strip the rebels of their party posts.' : 'Let it pass. We need every one of them.', re: how === 'strip' ? [[lead, 'You have made your point, Prime Minister. My people will remember how you made it.'], [null, 'By morning the whips\u2019 office has three new vacancies and no shortage of applicants.']] : [[lead, 'Generous. The ones who stayed away will be generous too, until they are not.'], [null, 'Nobody is punished. Everybody notices.']] }; NC.discipline(g, how); });
  };
  const decide = how => {
    sfx(how === 'resign' ? 'door' : 'steps');
    act(g => { g.nc.cur.decRe = { text: how === 'resign' ? 'Drive to Rashtrapati Sadan and resign.' : 'Ask the President to dissolve the House.', re: how === 'resign' ? [[PA(g), c.letter ? 'The letter is in the second drawer, sir. I took the liberty of having it typed.' : 'I will have the letter typed, sir. Two lines. The shorter they are, the longer they are quoted.'], [null, 'The car is brought round without anyone being asked.']] : [['dubey', 'An election in forty days. The party has no money and no slogan. Fine. We have had worse.'], [null, 'The car is brought round. The driver takes the long way, past the dome.']] }; NC.decide(g, how); });
  };
  const D = c.decRe;
  const shown = D ? D.re : rx;
  const go = () => { sfx('page'); act(g => { const x = g.nc.cur; x.stage = x.end === 'dissolve' ? 'pres' : 'night'; }); };
  return <div class="nc-res pv-done">
    <div class="pv-dleft">
      <div class={'pv-res ' + (win ? 'good' : 'bad')}>{win ? (O.res === 'comfortable' ? 'The government stands' : 'Survived') : 'The government falls'}</div>
      <p class="pv-dnote">With the government {T.g}. Against {T.o}. Abstained {T.a}.{reb.length ? ` From your own benches, ${reb.map(([k, n]) => `${NC.unitName({ kind: 'fac', k })} ${n}`).join(', ')} did not vote with you.` : ''}{O.defect.length ? ` The ${O.defect.map(p => PARTIES[p].short).join(' and ')} did not vote with you.` : ''}</p>
      <div class="pv-herald"><span>The Avanti Herald · tomorrow</span><b>{hd}</b></div>
      {(c.paid || []).length > 0 && <p class="small pv-owed">The price of the week: {c.paid.map(x => x.short).join('; ')}.</p>}
    </div>
    <div class="pv-rx">{D && <p class="nc-you"><span>You</span> {D.text}</p>}{shown.map(([w, t]) => w ? <div class="pv-q"><Portrait id={w} /><span><b>{NC.nm(w)}</b><q>{t}</q></span></div> : <p class="nc-narr">{t}</p>)}
      <div class="nc-dec">
        {D ? <button class="btn primary" onClick={go}>{c.end === 'dissolve' ? 'To Rashtrapati Sadan' : 'That night'}</button>
        : <>{win && reb.length > 0 && <><button class="mchoice" onClick={() => discipline('strip')}><b>Strip the rebels of their party posts</b><span class="muted small">The other factions approve. The rebels will not forget.</span></button><button class="mchoice" onClick={() => discipline('let')}><b>Let it pass</b><span class="muted small">You need every one of them next time.</span></button></>}
        {win && !reb.length && <button class="btn primary" onClick={() => { sfx('page'); act(g => { g.nc.cur.stage = 'night'; }); }}>That night</button>}
        {!win && <><button class="mchoice" onClick={() => decide('dissolve')}><b>Advise the President to dissolve the House</b><span class="muted small">A snap election in forty days. The President may have his own view.</span></button><button class="mchoice" onClick={() => decide('resign')}><b>Resign</b><span class="muted small">The President will invite Shekhawat. The game ends.</span></button></>}</>}
      </div>
    </div>
  </div>;
}
function Pres({ G, c, act }) {
  const ok = c.pres === 'grant';
  const lines = ok ? ['Sit, Arvind. I read the division list over dinner. It was a short dinner.', 'This House cannot give you a government, and I do not believe it can give anyone else one either. Perhaps the country can. I will sign the order tonight.']
    : [`Mr Shekhawat was here an hour before you, with letters from ${c.tally.o} members.`, 'The Constitution asks me whether a government can be formed from this House before I send nine hundred million people to the polls. He says it can. I am obliged to let him try.'];
  return <div class="pv-card nc-pres"><Portrait id="bose" /><div><b>Rashtrapati Sadan, 11:40 at night</b>{lines.map(l => <p>"{l}"</p>)}
    <div class="sfoot"><button class="btn primary" onClick={() => { sfx(ok ? 'seal' : 'door'); act(g => { g.nc.cur.stage = 'night'; }); }}>{ok ? 'Drive home' : 'Leave Rashtrapati Sadan'}</button></div></div></div>;
}

/* ---------- the motion, start to finish ---------- */
function NoConf({ G, sc, act, close: closeScene }) {
  const c = G.nc?.cur;
  const fresh = !c || c.id !== sc.id || c.t !== G.turn;
  const over = G.done.includes(sc.id);
  useEffect(() => { if (fresh && !over) act(g => NC.begin(g, sc)); }, [fresh, over]);
  close.current = closeScene;
  if (fresh || over) return null;
  const st = c.stage;
  if (st === 'night') {
    const ns = E.STORY[NC.nightScene(c)];
    return <Dialogue key={ns.id} G={G} sc={ns} act={act} close={() => { act(g => NC.finish(g)); closeScene(); }} />;
  }
  const kicker = `Lok Sabha \u00b7 ${c.self ? 'Motion of Confidence' : 'Motion of No-Confidence'}`;
  const title = { notice: 'A notice of no confidence', board: 'The whip\u2019s count', meet: 'The whip\u2019s count', debate: 'The debate', reply: 'Your reply', swing: 'Your reply', division: 'The division', result: 'The verdict', pres: 'The President' }[st];
  const why = c.self ? 'You have asked the House whether it still trusts you.' : NC.CAUSE[c.cause] + '.';
  let body;
  if (st === 'notice') body = <Notice G={G} c={c} act={act} />;
  else if (st === 'board') body = <Board G={G} c={c} act={act} />;
  else if (st === 'meet' && c.meet) body = <Meet G={G} c={c} act={act} />;
  else if (st === 'debate') body = <Debate G={G} c={c} act={act} />;
  else if (st === 'reply') body = <Reply G={G} c={c} act={act} />;
  else if (st === 'swing') body = <Swing G={G} c={c} act={act} />;
  else if (st === 'division') { const { t, ents } = NC.divTable(G, c); body = <Division key="ncdiv" G={G} bill={{ id: '_nc', t: c.self ? 'motion of confidence' : 'motion of no confidence' }} t={t} house="ls" deals={{}} ents={ents} flip={!c.self} good={NC.won(c)} verdict={NC.verdictText(c)} needText={`More Ayes than Noes carries it. ${t.total} members.`}
    q={<><p><span class="who">THE SPEAKER</span> The question is: "That this House expresses its {c.self ? '' : 'want of '}confidence in the Council of Ministers." As many as are of that opinion will say Aye.</p><p class="narr">{c.self ? 'Aye. (The treasury benches, on their feet.) Those against will say No. No. (The opposition, louder.)' : 'Aye. (The opposition benches, on their feet.) Those against will say No. No. (The treasury benches, louder than they feel.)'}</p></>}
    onDone={() => act(g => NC.settle(g))}><button class="btn primary" onClick={() => act(g => NC.settle(g))}>The verdict</button></Division>; }
  else if (st === 'result') body = <Result G={G} c={c} act={act} />;
  else if (st === 'pres') body = <Pres G={G} c={c} act={act} />;
  else body = <div class="sfoot"><button class="btn primary" onClick={() => act(g => { g.nc.cur.stage = 'board'; })}>Continue</button></div>;
  return <div class="overlay nc-ov"><div class={'sheet wide nc nc-' + st}>
    <div class="pv-head nc-head"><div class="kicker">{kicker}</div><h2>{title}</h2>{['board', 'result'].includes(st) && <p>{why}{c.delayed ? ' The Speaker will not delay it again.' : ''}</p>}</div>
    {body}
  </div></div>;
}

/* ---------- Parliament tab: the confidence of the House ---------- */
const RES = { comfortable: 'Defeated comfortably', narrow: 'Defeated narrowly', resigned: 'Carried. You resigned', dissolved: 'Carried. Snap election', replaced: 'Carried. Shekhawat formed a government', withdrawn: 'Not put to a vote' };
const RES_SELF = { comfortable: 'Carried comfortably', narrow: 'Carried narrowly', resigned: 'Lost. You resigned', dissolved: 'Lost. Snap election', replaced: 'Lost. Shekhawat formed a government' };
export const canSeek = G => {
  const N = G.nc;
  if (!N || N.cur || G.flags.emergency || G.flags.pres_full) return [false, G.flags.pres_full ? 'The presidency answers to no confidence vote.' : 'Not now.'];
  if (N.selfTerm === (G.term || 1)) return [false, 'You have already asked the House once this Parliament.'];
  if (E.pending(G).some(s => s.kind === 'noconf')) return [false, 'A motion is already before the House.'];
  const t = G.turn % 15;
  if (t === 1 || t === 0) return [false, 'Not in the first or last session of a Parliament.'];
  if (G.m.pc < 2) return [false, 'Needs 2 political capital.'];
  return [true, 'Win it and no motion can be moved against you for months. Lose it and you fall. 1 capital, and the week before the vote.'];
};
function ParlPanel({ G, act }) {
  if (!G.nc) return null;
  const N = G.nc, cnt = NC.count(G);
  const [ok, why] = canSeek(G);
  const [asked, setAsked] = useState(false);
  return <div class="nc-panel">
    <div class="kicker">Confidence of the House</div>
    <p class="small">Whip's count today: <b class="good">{cnt.g}</b> with you, <b class="bad">{cnt.o}</b> against, {cnt.a} undecided.{N.cool > G.turn ? ' The opposition cannot move another motion yet.' : ''}</p>
    <button class="btn small" disabled={!ok} onClick={() => { sfx('stamp'); setAsked(true); showReaction(G, 'Give notice: "That this House expresses its confidence in the Council of Ministers."', [[PA(G), 'Notice given, sir. Shekhawat will be delighted. He has waited two years to vote against you on your own motion.'], ['dubey', 'Asking the House if it loves you, Arvind-ji. Make sure you already know the answer.']]); act(g => { g.agendaExtra.push('ncself'); E.applyFx(g, 'pc-1'); E.log(g, 'Gave notice of a motion of confidence in your own government.'); }); }}>Seek a vote of confidence</button>
    <p class="muted small">{asked ? 'Notice given. The motion is on your desk.' : why}</p>
    {N.hist.length > 0 && <div class="nc-hist">{[...N.hist].reverse().map(x => <div class="nc-h"><span>{turnInfo(x.t).label}</span><b>{x.self ? 'Your motion of confidence' : 'No-confidence motion'}</b><em class={['comfortable', 'narrow'].includes(x.res) ? 'good' : 'bad'}>{(x.self ? RES_SELF : RES)[x.res]} {x.self ? `${x.g}\u2013${x.o}` : `${x.o}\u2013${x.g}`}</em></div>)}</div>}
  </div>;
}

register({ ...NC.MOD, kinds: { noconf: NoConf }, kindLabels: { noconf: 'Urgent' }, parlPanel: ParlPanel });
