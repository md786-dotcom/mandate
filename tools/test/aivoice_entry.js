// headless check of the AI director's client side: two slots, voice rewrite applied to a scripted scene, herald swap
import '../../src/mods.js';
import * as E from '../../src/engine.js';
import * as AI from '../../src/ai.js';
const calls = [];
globalThis.fetch = async (url, o) => {
  const b = JSON.parse(o.body); calls.push(b.kind);
  if (b.kind === 'voice') return { status: 200, json: async () => ({ ok: true, data: { t: b.ctx.items.map(x => 'Freshly put: ' + x.t.replace(/[\u00ab\u00bb]/g, '')) } }) };
  if (b.kind === 'herald') return { status: 200, json: async () => ({ ok: true, data: { lead: { h: 'NEW ' + b.ctx.lead.h, l: 'new lede' }, items: b.ctx.items.map(i => ({ h: 'NEW ' + i.h, l: i.l })), extra: [{ h: 'Extra story', l: 'x' }] } }) };
  return { status: 200, json: async () => ({ ok: false, reason: 'parse' }) };
};
export async function run() {
  const G = E.newGame ? E.newGame(7) : null;
  AI.initAI(G); AI.setLive(G);
  E.endSession(G); E.startSession ? E.startSession(G) : null;
  const sc = E.agenda(G).find(s => s && s.nodes && s.kind !== 'aisit');
  console.log('turn', G.turn, 'slots', AI.slots(G), 'scene', sc && sc.id);
  await AI.voiceEnsure(G, sc);
  const v = AI.voiced(G, sc);
  const n0 = Object.keys(sc.nodes)[0];
  console.log('orig:', sc.nodes[n0].lines[0].text.slice(0, 90));
  console.log('new :', v.nodes[n0].lines[0].text.slice(0, 110));
  console.log('choice:', v.nodes[n0].choices[0]?.text.slice(0, 90), '| fx kept', v.nodes[n0].choices[0]?.fx === sc.nodes[n0].choices[0]?.fx);
  const p = G.papers[G.papers.length - 1];
  const h = await AI.heraldFetch(G, p);
  console.log('herald', h && h.lead.h, h && h.extra.length, 'saved', !!G.papers[G.papers.length - 1].ai);
  await Promise.all(AI.slots(G).map(s => AI.ensure(G, s)));
  console.log('events', Object.keys(G.ai.ev), Object.values(G.ai.ev).map(e => e.src + ':' + e.title));
  console.log('calls', calls);
}
