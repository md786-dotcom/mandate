// usage: node tools/test/partysim.mjs [n=20] [pol=mix|coup]
import * as esb from 'esbuild';
import fs from 'fs';
globalThis.document = { createElement: () => ({ style: {} }), head: { appendChild() {} }, addEventListener() {}, body: {} };
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const r = await esb.build({ entryPoints: ['tools/test/termsim_entry.js'], bundle: true, write: false, format: 'esm', platform: 'node', jsxFactory: 'h', jsxFragment: 'Fragment', loader: { '.txt': 'text', '.css': 'text' }, define: { DEBUG: 'false' } });
const f = '/tmp/termsim_bundle.mjs'; fs.writeFileSync(f, r.outputFiles[0].text);
const { run, odds } = await import(f);
if (process.argv[3] === 'odds') { console.log(odds()); process.exit(0); }
const n = +(process.argv[2] || 20), pol = process.argv[3] || 'mix';
let errs = 0;
for (let s = 1; s <= n; s++) {
  const st = run(500 + s * 31, pol);
  errs += st.errs.length;
  console.log(s, `T${st.term} ge ${(st.ge||[]).join(',')} tl ${JSON.stringify(st.tl)} infra ${JSON.stringify(st.infra)} rbi ${st.rbi} end ${st.ending?.title}`); console.log('  ', `turn ${st.turn} over ${st.over} gstc ${st.gstc} gst ${st.gst} dues ${st.dues} funds ${st.funds} raised ${st.raised} asks ${st.asks} scandals ${st.scandals} moves ${st.moves.join(',')} pres ${[...new Set(st.pres)].join('>')} save ${st.json}`);
  if (s === 1) console.log(JSON.stringify(st.items));
  for (const e of st.errs.slice(0, 3)) console.log('  ERR', e);
}
console.log('errors', errs);
