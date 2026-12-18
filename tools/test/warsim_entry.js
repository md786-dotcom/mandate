// headless war-frequency simulation (bundled by warsim.mjs)
import * as E from '../../src/engine.js';
import { register } from '../../src/registry.js';
import * as M from '../../src/military.js';
import * as W from '../../src/war.js';
import * as X from '../../src/econ.js';
import { MINISTRIES } from '../../src/world.js';
register({ ...M.MIL }); register({ ...W.WAR });
register({ id: 'econ', init: X.init, endSession: X.endSession, startSession: X.startSession, fx: X.fx, label: X.label });

const R = s => { let x = s >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
const hint = c => E.fxHints(c.fx || '', 6).reduce((a, h) => a + (h.good ? 1 : -1), 0);
const hawkScore = c => { const f = c.fx || ''; let v = 0; if (/war\.start/.test(f)) v += 5; if (/war\.(hl|mh)-/.test(f)) v += 3; if (/war\.cool/.test(f)) v -= 4; if (/war\.(hl|mh)\+/.test(f)) v -= 2; if (/\+strike|mil\.op|mil\.mob|old\+/.test(f)) v += 1; return v; };
const goodScore = c => { const f = c.fx || ''; let v = hint(c); if (/war\.start/.test(f)) v -= 6; if (/war\.cool|war\.(hl|mh)\+/.test(f)) v += 2; if (/\+emergency/.test(f)) v -= 9; if (/war\.delay/.test(f)) v -= 5; return v; };
function pick(G, cs, pol, rnd) {
  if (!cs.length) return null;
  if (pol === 'good') return cs.map((c, i) => [goodScore(c) - i * 0.01, c]).sort((a, b) => b[0] - a[0])[0][1];
  if (pol === 'hawk') return cs.map((c, i) => [hawkScore(c) + rnd() * 0.5, c]).sort((a, b) => b[0] - a[0])[0][1];
  return cs[Math.floor(rnd() * cs.length)];
}
function playScene(G, sc, pol, rnd) {
  let node = 'start', n = 0;
  while (node && n++ < 10) {
    const N = sc.nodes[node]; if (!N) break;
    const cs = N.choices.filter(c => E.cond(G, c.cond) && E.pcCost(c.fx) <= G.m.pc);
    const c = pick(G, cs.length ? cs : N.choices.filter(c => E.cond(G, c.cond)), pol, rnd);
    if (!c) break;
    E.applyFx(G, c.fx);
    node = c.to && c.to !== 'end' ? c.to : null;
  }
}
function council(G, pol, rnd) {
  const A = G.war.at, post = {}, f = A.foe;
  for (const k of Object.keys(A.fr)) {
    if (pol === 'good') post[k] = W.odds(G, k, 1, 0) >= 0.58 ? 1 : 0;
    else if (pol === 'hawk' || pol === 'bad') post[k] = 2;
    else post[k] = Math.floor(rnd() * 3);
  }
  const strikes = pol === 'hawk' ? 2 : pol === 'good' ? 0 : pol === 'bad' ? 1 : Math.floor(rnd() * 3);
  let diplo = 'fight';
  if (A.offer) {
    if (pol === 'good') diplo = 'peace';
    else if (pol === 'hawk') diplo = A.offer === 'victory' ? 'peace' : A.offer === 'imposed' ? (A.defy ? 'peace' : 'defy') : 'fight';
    else if (pol === 'bad') diplo = A.offer === 'imposed' ? 'peace' : 'fight';
    else diplo = rnd() < 0.6 ? 'peace' : 'fight';
  } else if (pol === 'good' && A.s >= 1 && A.score < 20) diplo = 'talks';
  if (process.env.D) console.log('council', G.turn, f, 'pow', JSON.stringify(Object.keys(A.fr).map(k => W.frontPower(G, f, k))), 'odds', Object.keys(A.fr).map(k => W.odds(G, k, post[k], strikes).toFixed(2)).join(','), 'score', A.score, 'sup', A.sup, 'esc', A.esc, 'cc', A.cc, 'offer', A.offer, diplo);
  W.council(G, { post, strikes, press: pol === 'hawk' ? 2 : 1, diplo, prevPress: A.press });
}
export function run(seed, pol) {
  const rnd = R(seed * 7 + 3);
  const G = E.newGame(seed);
  G.cabinet = Object.fromEntries(Object.entries(MINISTRIES).map(([k, m]) => [k, m.cands[0][0]]));
  if (pol === 'bad') G.budget.def = -1; if (pol === 'hawk') G.budget.def = 1;
  const stat = { wars: [], lad: { hl: 0, mh: 0 }, maxRisk: { hl: 0, mh: 0 }, post: 0, emerg: 0 };
  let guard = 0;
  while (guard++ < 60) {
    G.phase = 'desk';
    for (let pass = 0; pass < 8; pass++) {
      const pend = E.pending(G);
      if (!pend.length) break;
      for (const sc of pend) {
        if (G.done.includes(sc.id)) continue;
        if (sc.kind === 'war') { if (G.war.at) council(G, pol, rnd); G.done.push(sc.id); continue; }
        if (sc.nodes && (sc.kind === 'story' || sc.kind === 'memo')) playScene(G, sc, pol, rnd);
        G.done.push(sc.id);
      }
    }
    // defence orders and diplomacy
    const D = G.mil;
    if (pol === 'good' || pol === 'hawk') {
      if (D.proj.length < 2 && G.m.pc >= 2) { const k = ['roads', 'jets', 'shield', 'subs'].find(k => !D.got.includes(k) && !D.proj.some(p => p.k === k)); if (k) M.ORD.procure(G, k, 'dom'); }
      if (G.turn % 3 === 0 && G.m.pc >= 2 && M.canOrder(G)) M.ORD.exercise(G, 'joint');
    }
    for (const f of ['hl', 'mh']) {
      if (G.war.at || G.war.dipT[f] === G.turn) continue;
      const r = G.war.risk[f];
      if (pol === 'good' && r >= 40 && G.m.pc >= 2) W.dip(G, 'menon', f);
      else if (pol === 'mix' && r >= 45 && G.m.pc >= 2 && rnd() < 0.4) W.dip(G, 'menon', f);
      else if (pol === 'hawk' && r >= 25 && G.m.pc >= 2) W.dip(G, W.canWar(G, f) && rnd() < 0.3 ? 'war' : 'warn', f);
    }
    for (const f of ['hl', 'mh']) { stat.lad[f] = Math.max(stat.lad[f], G.war.lad[f]); stat.maxRisk[f] = Math.max(stat.maxRisk[f], Math.round(G.war.risk[f])); }
    E.endSession(G);
    if (G.phase === 'campaign') { if ((G.term || 1) === 1) { G.term = 2; G.turn = 16; G.ag = null; G.done = []; } else break; }
    if (G.over) break;
  }
  stat.wars = G.war.hist.map(h => `${h.foe}@${h.t0}-${h.t1}:${h.end}:${h.how}:${h.kia}`);
  if (G.war.at) stat.wars.push(`${G.war.at.foe}@${G.war.at.t0}-:ongoing`);
  stat.post = G.flags.war_postponed ? 1 : 0; stat.emerg = G.flags.emergency ? 1 : 0; stat.turn = G.turn; stat.over = G.over;
  return stat;
}
export function dbg(seed, pol) {
  const orig = W.council;
  return run(seed, pol);
}
