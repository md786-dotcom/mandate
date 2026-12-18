// usage: node tools/test/warsim.mjs [n=40] [policies=good,mix,bad,hawk]
import * as esb from 'esbuild';
import fs from 'fs';
const r = await esb.build({ entryPoints: ['tools/test/warsim_entry.js'], bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.txt': 'text', '.css': 'text' }, define: { DEBUG: 'false' } });
const f = '/tmp/warsim_bundle.mjs'; fs.writeFileSync(f, r.outputFiles[0].text);
const { run } = await import(f);
const n = +(process.argv[2] || 40), pols = (process.argv[3] || 'good,mix,bad,hawk').split(',');
for (const pol of pols) {
  let games = 0, wars = 0, withWar = 0; const ends = {}, foes = {}, lad = [0, 0, 0, 0]; let risk = 0, post = 0;
  for (let s = 1; s <= n; s++) {
    const st = run(1000 + s * 37, pol); games++;
    wars += st.wars.length; if (st.wars.length) withWar++;
    for (const w of st.wars) { const [a, e] = w.split(':'); const fo = a.split('@')[0]; foes[fo] = (foes[fo] || 0) + 1; ends[e || 'ongoing'] = (ends[e || 'ongoing'] || 0) + 1; }
    lad[Math.max(st.lad.hl, st.lad.mh)]++; risk += Math.max(st.maxRisk.hl, st.maxRisk.mh); post += st.post;
    if (process.env.V) console.log(pol, s, JSON.stringify(st));
  }
  console.log(pol.padEnd(5), `games ${games} | games with war ${withWar} (${Math.round(withWar / games * 100)}%) | wars ${wars} | by foe ${JSON.stringify(foes)} | ends ${JSON.stringify(ends)} | max ladder rung reached [none,incident,mob,ultimatum] ${JSON.stringify(lad)} | avg peak risk ${Math.round(risk / games)} | postponed ${post}`);
}
