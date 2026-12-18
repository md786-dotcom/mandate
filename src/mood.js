// Which piece of music fits the moment. One place, read from game state and the App's open screens;
// a module may answer first through its registry hook mood(G, ui), and overlays may push one with useMood().
import * as E from './engine.js';
import { MODS } from './registry.js';

const FAM = ['nandini', 'kabir', 'amma'];
const CRISIS = /^(mil_(lungpa|missile|naval|ambush|coup|warn|heli)|attack|riots|emergency|himburn|border1|rfx_protest|floods|dam|mehran2|kabircall)/;
const ELEGY = /funeral|^(ammalast|dubeyend)$/;
const fam = new Map();
const family = sc => { if (!fam.has(sc.id)) fam.set(sc.id, Object.values(sc.nodes || {}).some(n => n.lines?.some(l => FAM.includes(l.sp)))); return fam.get(sc.id); };
const urgent = sc => sc.kind === 'noconf' || sc.kind === 'challenge' || CRISIS.test(sc.id || '');

export function pickMood(G, ui = {}) {
  if (!G) return 'title';
  if (G.phase === 'ending' || G.phase === 'milcoup') return 'ending';
  for (const m of MODS) { const x = m.mood?.(G, ui); if (x) return x; }
  if (G.phase === 'results') return G.final?.outcome === 'defeat' ? 'defeat' : 'victory';
  if (G.phase === 'campaign') { const st = G.el?.lsc?.step; return st === 'count' || st === 'exit' ? 'counting' : st === 'post' ? 'tense' : 'campaign'; }
  const sc = ui.scene;
  if (sc) {
    if (sc.kind === 'poll') { const s = G.el?.sc; return !s ? 'campaign' : s.step === 'count' || s.step === 'hung' ? 'counting' : s.step === 'result' ? (s.out?.won ? 'victory' : 'defeat') : 'campaign'; }
    if (urgent(sc)) return 'tense';
    if (ELEGY.test(sc.id || '')) return 'ending';
    if (sc.bg === 'parl') return 'parliament';
    if (sc.bg === 'home' || sc.bg === 'dinner' || sc.bg === 'night' || (sc.kind === 'story' && family(sc))) return 'personal';
    return 'desk';
  }
  if (ui.vote) return 'parliament';
  if (G.phase === 'paper' || ui.paper) return 'paper';
  if (E.pending(G).some(urgent)) return 'tense';
  return 'desk';
}
if (DEBUG) window.__pickMood = pickMood;
