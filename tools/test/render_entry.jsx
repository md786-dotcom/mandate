import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import '../../src/mods.js';
import { MODS } from '../../src/registry.js';
import * as E from '../../src/engine.js';
import * as C from '../../src/gstc.js';
import * as P from '../../src/party.js';
export function go() {
  const out = [], kinds = {}, tabs = {};
  for (const m of MODS) { Object.assign(kinds, m.kinds || {}); for (const t of m.tabs || []) tabs[t.id] = t.Comp; }
  const G = E.newGame(7); const act = f => f && f(G); const close = () => {};
  const R = (name, el) => { try { const s = renderToString(el); out.push(name + ' ok ' + s.length + ' ' + s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 160)); } catch (e) { out.push(name + ' ERR ' + e.stack.split('\n').slice(0, 4).join(' | ')); } };
  R('party tab', h(tabs.party, { G, act, setScene() {} }));
  for (let t = 0; t < 3 && !G.econ; t++) {}
  G.turn = 2; for (const m of MODS) m.init && m.init(G);
  const m = C.mtg(G); out.push('meeting ' + (m ? m.items.map(i => i.id || i).join(',') : 'none') + ' econ ' + !!G.econ);
  const sc = (C.agenda(G) || [])[0] || { id: 'gstc2', kind: 'gstc' };
  for (const step of ['open', 'brief', 'room']) { if (m) m.step = step; R('gstc ' + step, h(kinds.gstc, { G, sc, act, close })); }
  if (m) { try { C.vote(G, m); } catch (e) { out.push('vote ERR ' + e.message); } m.step = 'result'; R('gstc result', h(kinds.gstc, { G, sc, act, close })); }
  P.startMove(G, 'oust', 'bajaj'); const ag = P.agenda(G) || [];
  for (const it of ag) R(it.kind + ' ' + it.id, h(kinds[it.kind], { G, sc: it, act, close }));
  G.party.heat = 40; G.party.strings = [{ id: 'strx', src: 'mehra', due: G.turn }]; for (const it of P.agenda(G) || []) R('agenda ' + it.kind + ' ' + it.id, h(kinds[it.kind], { G, sc: it, act, close }));
  return out;
}
