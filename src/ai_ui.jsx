// AI director UI: the session's unique situation on the desk, and full Herald articles.
import { h, Fragment } from 'preact';
import { useState, useEffect, useMemo } from 'preact/hooks';
import { register } from './registry.js';
import { Dialogue, Portrait, SceneBg, sfx } from './ui.jsx';
import { CHARS } from './world.js';
import * as AI from './ai.js';
import css from './ai.css';

if (typeof document !== 'undefined') { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

function Waiting({ sc, close }) {
  const n = CHARS.neha;
  return <div class="dialogue aiwait">
    <SceneBg bg="office" />
    <div class="stage"><Portrait id="neha" /><div class="nameplate"><b>{n.n}</b><span>{n.r}</span></div></div>
    <aside class="panel">
      <div class="phead"><b>{sc.title}</b><span>{sc.place}</span></div>
      <div class="log">
        <p class="narr">Neha is on the telephone, writing quickly in the margin of a file. She holds up one finger: a minute.</p>
        <p class="said"><span class="who">{n.n.toUpperCase()}</span> Reports are still coming in, sir. I would rather give you the whole picture than half of it.</p>
        <p class="aiwaitnote">Gathering reports</p>
      </div>
      <div class="choices"><button class="choice aiwaitbtn" onClick={() => { sfx('click'); close(); }}>Come back to it later</button></div>
    </aside>
  </div>;
}

function AiScene({ G, sc, act, close }) {
  const t = sc.turn;
  AI.initAI(G);
  const ev = G.ai.ev[t];
  useEffect(() => {
    if (ev) return;
    let live = true;
    const p = AI.ensure(G);
    if (p) p.then(() => { if (live) act(() => {}); });
    else act(() => {});
    // never keep the player waiting long: after 12 seconds, a locally written situation takes its place
    const timer = setTimeout(() => { if (live && !G.ai.ev[t]) act(g => AI.fallbackNow(g)); }, 12000);
    return () => { live = false; clearTimeout(timer); };
  }, [!!ev]);
  const scene = useMemo(() => ev && AI.toScene(G, t, ev), [ev]);
  if (!scene) return <Waiting sc={sc} close={close} />;
  return <Dialogue G={G} sc={scene} act={act} close={close} />;
}

function Article({ p, it, lead, close }) {
  const G = AI.liveG();
  const [a, setA] = useState(() => (G ? AI.getArticle(G, p, it) : null));
  useEffect(() => {
    if (a || !G) return;
    let live = true;
    AI.fetchArticle(G, p, it, lead).then(x => { if (live) setA(x); });
    return () => { live = false; };
  }, []);
  return <div class="overlay artov" onClick={close}>
    <article class="hart" onClick={e => e.stopPropagation()}>
      <div class="hmast"><span>{p.date}</span><b>The Avanti Herald</b><span>{a ? a.kicker : lead ? 'Front page' : 'News'}</span></div>
      <h2>{it.h}</h2>
      {it.l && !(a && a.paras[0]?.includes(it.l.slice(0, 40))) && <p class="hlede">{it.l}</p>}
      {a ? <>
        <div class="hby">{a.byline}</div>
        <div class="hbody">{a.paras.map((x, i) => <p key={i}>{x}</p>)}</div>
      </> : G ? <div class="hload"><p>The night desk is setting this story in type.</p><div class="hlines"><i /><i /><i /><i /><i /></div></div>
        : <div class="hload"><p>The full story is not available.</p></div>}
      <div class="hfoot"><button class="btn" onClick={() => { sfx('page'); close(); }}>Back to the paper</button></div>
    </article>
  </div>;
}

function StoryLink({ p, it, lead }) {
  const [open, setOpen] = useState(false);
  if (!it || !it.h) return null;
  return <>
    <button class="rfs" onClick={e => { e.stopPropagation(); sfx('page'); setOpen(true); }}>Read the full story</button>
    {open && <Article p={p} it={it} lead={lead} close={() => setOpen(false)} />}
  </>;
}

register({
  id: 'ai',
  init(G) { AI.initAI(G); },
  // prefetch this session's situation while the player reads the newspaper (deferred: the engine sets the phase after this hook)
  startSession(G) { AI.initAI(G); AI.setLive(G); setTimeout(() => { if (!['campaign', 'results', 'ending'].includes(G.phase) && !G.over) AI.ensure(G); }, 0); },
  agenda(G) {
    AI.initAI(G); AI.setLive(G);
    const t = G.turn;
    if (!G.ai.ev[t]) AI.ensure(G);
    const ev = G.ai.ev[t];
    return [ev ? AI.toScene(G, t, ev) : AI.placeholder(t)];
  },
  kinds: { aisit: AiScene },
  kindLabels: { aisit: 'Situation' },
  storyLink: StoryLink
});

if (DEBUG && typeof window !== 'undefined') window.__AI = AI;
