import * as E from '../src/engine.js';
const G = E.newGame(5);
console.log('appr', E.approval(G), JSON.stringify(E.projectLS(G).tot));
for (const a of [40, 45, 50, 55, 60]) { for (const k in G.blocs) G.blocs[k] = a; console.log(a, JSON.stringify(E.projectLS(G, { general: true }).tot)); }
