// headless playthrough of every module with the GST Council and party features exercised (bundled by partysim.mjs)
import '../../src/mods.js';
import * as E from '../../src/engine.js';
import * as C from '../../src/gstc.js';
import * as P from '../../src/party.js';
import { MINISTRIES, CHARS, TERM_LIMIT } from '../../src/world.js';
import * as X from '../../src/elections.js';
const R = s => { let x = s >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; };
function playScene(G, sc, rnd) {
  let node = 'start', n = 0;
  while (node && n++ < 10) {
    const N = sc.nodes?.[node]; if (!N) break;
    const cs = N.choices.filter(c => E.cond(G, c.cond) && E.pcCost(c.fx) <= G.m.pc);
    const c = cs[Math.floor(rnd() * cs.length)];
    if (!c) break;
    E.applyFx(G, c.fx);
    node = c.to && c.to !== 'end' ? c.to : null;
  }
}
export function run(seed, pol) {
  const rnd = R(seed * 7 + 3);
  const G = E.newGame(seed);
  G.cabinet = Object.fromEntries(Object.entries(MINISTRIES).map(([k, m]) => [k, m.cands[0][0]]));
  const st = { gstc: 0, items: {}, moves: [], raised: 0, asks: 0, scandals: 0, pres: [], errs: [] };
  let guard = 0;
  while (guard++ < 90) {
    G.phase = 'desk';
    // party: fundraise and sometimes move against the president
    try {
      const ks = Object.keys(P.SOURCES);
      for (let i = 0; i < 3; i++) { const k = ks[Math.floor(rnd() * ks.length)]; st.raised += P.raise(G, k) || 0; }
      if (P.canMove(G) && rnd() < (pol === 'coup' ? 0.35 : 0.08)) {
        const r = rnd(); const cand = r < 0.4 ? 'you' : ['bajaj', 'yadav', 'patil'][Math.floor(rnd() * 3)];
        if (cand === 'you' && G.party.pres === 'you') P.stepDown(G, 'patil');
        else if (cand !== G.party.pres) P.startMove(G, cand === 'you' ? 'self' : 'oust', cand);
      }
    } catch (e) { st.errs.push('party ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
    for (let pass = 0; pass < 8; pass++) {
      const pend = E.pending(G);
      if (!pend.length) break;
      for (const sc of pend) {
        if (G.done.includes(sc.id)) continue;
        try {
          if (sc.kind === 'gstc') {
            const m = C.mtg(G); st.gstc++;
            if (rnd() < 0.3) C.fast(G, m);
            else {
              m.appr = Object.keys(C.APPROACH)[Math.floor(rnd() * 3)];
              for (const it of m.items) if (rnd() < 0.4) it.v = 'soft';
              for (let i = 0; i < 4; i++) { const s = ['mad', 'pur', 'dak', 'kon', 'gau', 'pan'][Math.floor(rnd() * 6)]; const ok = Object.entries(C.LOBBY).filter(([k, L]) => L.ok(G, s)); const [k] = ok[Math.floor(rnd() * ok.length)]; if (k !== 'call' || G.m.pc >= 1) C.lobby(G, m, s, k); }
              C.vote(G, m);
            }
            for (const x of m.res) st.items[x.id + ':' + x.r] = (st.items[x.id + ':' + x.r] || 0) + 1;
          } else if (sc.kind === 'partymove') {
            const mv = G.party.mv;
            if (mv.goal === 'vac' && !mv.cand) mv.cand = ['you', 'bajaj', 'yadav', 'patil'][Math.floor(rnd() * 4)];
            for (const w of Object.keys(P.WINGS)) mv.off[w] = ['none', 'tickets', 'money', 'berth'][Math.floor(rnd() * 4)];
            if (Object.values(mv.off).filter(k => P.OFFERS[k].cost).length > G.m.pc) mv.off = {};
            P.runVote(G); st.moves.push(`${G.turn}:${mv.goal}:${mv.cand}:${mv.res.pct}:${mv.res.ok ? 'ok' : 'fail'}`);
          } else if (sc.kind === 'partyask') {
            const A = sc.ask === 'scandal' ? { ch: P.SCANDAL.ch(G) } : P.ASKS[sc.ask];
            const ch = A.ch[Math.floor(rnd() * A.ch.length)];
            E.applyFx(G, ch[1]); ch[3]?.(G);
            if (sc.ask === 'scandal') { G.party.scan = null; st.scandals++; } else { const s = G.party.strings.find(s => s.id === sc.id); s.done = 1; st.asks++; }
          } else if (sc.nodes && (sc.kind === 'story' || sc.kind === 'memo')) playScene(G, sc, rnd);
        } catch (e) { st.errs.push(sc.kind + ' ' + e.stack.split('\n').slice(0, 3).join(' | ')); }
        if (!G.done.includes(sc.id)) G.done.push(sc.id);
      }
    }
    try { E.endSession(G); } catch (e) { st.errs.push('end ' + G.turn + ' ' + e.stack.split('\n').slice(0, 4).join(' | ')); break; }
    st.pres.push(G.party.pres);
    if (G.phase === 'campaign') {
      let f; try { f = E.generalElection(G); } catch (e) { st.errs.push('ge ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
      st.ge = (st.ge || []).concat(`${G.term}:${f.outcome}`);
      if (pol === 'win' && f.outcome === 'defeat') f.outcome = 'majority';
      if (f.outcome !== 'defeat' && (G.term || 1) < TERM_LIMIT) { try { X.startNextTerm(G, f); } catch (e) { st.errs.push('nt ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; } }
      else { G.final = f; G.phase = 'ending'; try { st.ending = E.ending(G, f); } catch (e) { st.errs.push('ending ' + e.stack.split('\n').slice(0, 3).join(' | ')); } break; }
    }
    if (G.over) break;
  }
  st.turn = G.turn; st.over = G.over; st.funds = Math.round(G.el.funds); st.gst = G.econ.tax.gst; st.dues = G.gstc.dues;
  st.json = JSON.stringify(G).length; st.term = G.term; st.tl = G.tl && { w: G.tl.water, j: G.tl.jobs, l: G.tl.legacy, h: G.tl.heir }; st.infra = G.infra && { built: G.infra.built.map(b => b.id + '@' + b.t), p: G.infra.p && G.infra.p.id + ':' + G.infra.p.prog }; st.rbi = G.rbi && [G.rbi.met, G.rbi.kept, G.rbi.broken, JSON.stringify(G.rbi.renewed || {})].join(' ');
  st.presLabel = CHARS.dubey.r;
  return st;
}
export function odds() {
  const G = E.newGame(7); const out = [];
  for (const [goal, cand] of [['self', 'you'], ['oust', 'bajaj'], ['oust', 'yadav'], ['oust', 'patil']]) {
    for (const off of [{}, { old: 'tickets', ref: 'berth', pop: 'berth' }, { old: 'berth', ref: 'money', pop: 'tickets' }]) {
      const mv = { goal, cand, off }; out.push(`${goal}:${cand} ${JSON.stringify(off)} -> ${P.tally(G, mv).pct}% [${Object.keys(P.WINGS).map(w => P.support(G, mv, w)).join(',')}]`);
    }
  }
  out.push(JSON.stringify(G.fac) + ' appr ' + E.approval(G) + ' pc ' + G.m.pc);
  return out.join('\n');
}
