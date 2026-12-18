import * as esb from 'esbuild';
import fs from 'fs';
globalThis.document = { createElement: () => ({ style: {} }), head: { appendChild() {} }, addEventListener() {}, body: {} };
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const r = await esb.build({ entryPoints: ['/home/claude/mandate/tools/test/aivoice_entry.js'], bundle: true, write: false, format: 'esm', platform: 'node', jsxFactory: 'h', jsxFragment: 'Fragment', loader: { '.txt': 'text', '.css': 'text' }, define: { DEBUG: 'false' } });
const f = '/tmp/aiv_b.mjs'; (await import('node:fs')).writeFileSync(f, r.outputFiles[0].text);
const m = await import(f); await m.run();
