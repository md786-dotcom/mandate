// AI director UI: the session's unique situations on the desk, fresh dialogue and the Herald's AI front page.
import { h, Fragment } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { register } from './registry.js';
import { Dialogue, Portrait, SceneBg, sfx } from './ui.jsx';
import { CHARS } from './world.js';
import * as AI from './ai.js';
import * as E from './engine.js';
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
  const k = sc.aik || String(sc.turn), slot = k.endsWith('b') ? 'b' : '';
  AI.initAI(G);
  const ev = G.ai.ev[k];
  useEffect(() => {
    if (ev) return;
    let live = true;
    const p = AI.ensure(G, slot);
    if (p) p.then(() => { if (live) act(() => {}); });
    else act(() => {});
    // never keep the player waiting long: after 12 seconds, a locally written situation takes its place
    const timer = setTimeout(() => { if (live && !G.ai.ev[k]) act(g => AI.fallbackNow(g, slot)); }, 12000);
    return () => { live = false; clearTimeout(timer); };
  }, [!!ev]);
  const scene = useMemo(() => ev && !ev.skip && AI.toScene(G, k, ev), [ev]);
  if (ev?.skip) { setTimeout(close, 0); return null; }
  if (!scene) return <Waiting sc={sc} close={close} />;
  return <Dialogue G={G} sc={scene} act={act} close={close} />;
}

register({
  id: 'ai',
  init(G) { AI.initAI(G); },
  // prefetch this session's situations and fresh dialogue for its scripted scenes while the player reads the newspaper
  // (deferred: the engine sets the phase after this hook)
  startSession(G) {
    AI.initAI(G); AI.setLive(G);
    setTimeout(() => {
      if (['campaign', 'results', 'ending'].includes(G.phase) || G.over) return;
      for (const s of AI.slots(G)) AI.ensure(G, s);
      let list = [];
      try { list = E.agenda(G); } catch { list = []; }
      for (const sc of list) if (sc && sc.nodes && sc.kind !== 'aisit' && !G.done.includes(sc.id)) AI.voiceEnsure(G, sc);
    }, 0);
  },
  agenda(G) {
    AI.initAI(G); AI.setLive(G);
    const t = G.turn, out = [];
    for (const s of AI.slots(G)) {
      const k = t + s;
      if (!G.ai.ev[k]) AI.ensure(G, s);
      const ev = G.ai.ev[k];
      if (ev?.skip) continue;
      out.push(ev ? AI.toScene(G, k, ev) : AI.placeholder(k));
    }
    return out;
  },
  kinds: { aisit: AiScene },
  kindLabels: { aisit: 'Situation' },
  // fresh words for a scripted scene, applied as it opens
  voice: (G, sc) => AI.voiced(G, sc),
  // the Herald's front page, rewritten by the AI (headlines and ledes only)
  herald: p => AI.heraldFetch(AI.liveG(), p)
});

if (DEBUG && typeof window !== 'undefined') window.__AI = AI;
