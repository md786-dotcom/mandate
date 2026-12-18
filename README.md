# Mandate

A Suzerain-style political drama set in the fictional Republic of Avanti. You play Prime Minister Arvind Kashyap over two five-year terms (30 sessions of Parliament). Landscape web game for phone (844x390) and desktop.

Live: https://mandate-india-isa-ec2c.vercel.app (Vercel project `mandate-india`)

## Stack
- Preact 10 with hooks, bundled by esbuild. No framework, no CSS library.
- All art is flat SVG drawn in code (`src/art.jsx`); all music and sound is synthesized with WebAudio (`src/music.js`, `src/sound.js`). No asset files.
- Story content is plain-text DSL files (`src/*.txt`) loaded at build time.
- One serverless function, `api/ai.js`, calls the Anthropic API for AI-written situations and Herald articles. It needs `ANTHROPIC_API_KEY` in the Vercel project's environment; without it the game falls back to local content.

## Run it
```
npm install
node tools/build.mjs --debug      # dev build into site/ (exposes window.__G, __E, __act)
cd site && python3 -m http.server 8790
```
`node tools/build.mjs` (no flag) is the production build. It gzips the bundle and splits it into `site/m-<hash>-<n>.bin` pieces that `site/index.html` reassembles in the browser. `const P` in `tools/build.mjs` sets the piece size.

## Layout
- `src/main.jsx`: entry. Imports `mods.js` (feature modules) and renders `App`.
- `src/engine.js`: game state `G`, sessions, effects (`applyFx`), parliament maths (stance, tally, ratification, court), elections (cube-law seats), the story DSL parser (`loadStory`).
- `src/ui.jsx`: App shell, top bar, nav tabs, desk, Dialogue (with reactions), Memo, Nation tab, newspaper.
- `src/world.js`: parties, 13 states, characters (`CHARS` with portrait parameters), ministries, codex. `src/laws.js`: bills and amendments.
- `src/registry.js` and `src/mods.js`: the plug-in system. Each feature registers hooks (init, startSession, endSession, agenda, fx, label, kinds, tabs, mood, nationPanel, parlPanel, topTag, deskTop, ...). The hook list is documented at the top of `registry.js`.
- Feature modules, each mostly self-contained (`*.js` logic, `*_ui.jsx` screens, `*.txt` scenes, `*.css`):
  - `ai*`: AI director, client side.
  - `econ*`, `budget*`: economy model, policy meetings, the 7-step Budget session.
  - `military*`, `war*`: Defence tab, procurement, crises, coups, war risk, escalation ladder and wars.
  - `reform*`: 8 radical constitutional reforms and the Constitution tab.
  - `elections*`: state and Lok Sabha campaigns, pollsters, media, counting day, the second term.
  - `parl*`: Lawgivers-style bill passage (lobbying, trades and obligations, live division).
  - `noconf*`: no-confidence motions.
  - `prule*`: President's Rule.
  - `accord*`: Himavat peace process.
  - `states*`, `statedata.js`: state profiles and live issues.
  - `diplo*`, `world_ui.jsx`: World tab, neighbours, diplomacy and trade.
  - `story2.js`, `story.txt`, `story_term2.txt`: main story for terms 1 and 2.
  - `music.js`, `mood.js`, `sound.js`: adaptive score and sound effects.
- `api/ai.js`: the AI endpoint, with schema validation, effect clamps, name filtering and rate limiting. It is ESM; `package.json` on the deployed site needs `{"type":"module"}`.

## Story DSL (src/*.txt)
```
=== scene_id
turn: 5            kind: scene|memo|...   if: flag !flag ministry=id @char>N
bg: office         title: The Kingmaker   place: Party HQ
---
: Narration line.
@dubey: A spoken line.
?flag @neha: A line shown only if the flag is set.
* "What the PM says." | old+4 biz-2 @dubey-10 +flag_name -> next_node
  re: @dubey: His reaction after you choose.
  re: : Narration reaction.
  news: Herald headline | One-line lede
--- next_node
...
```
Effect keys: voter blocs `farm work mid biz min youth`; factions `old ref pop`; `treas gdp inf unemp stab free pc him`; partner trust `tr.dsk tr.ksd`; foreign relations `hl mh cc` (plus the World tab's neighbour keys); `st.<state>`; `@char`; `+flag` / `-flag`; module keys such as `eco.*`, `mil.*`. A choice with no `->`, or `-> end`, ends the scene.

## Testing
Python Playwright with Chromium (`pip install playwright`).
- `tools/test/abot.py <outdir> <seed> <good|mix|bad|reform|emerg>`: plays a whole game and prints TERMS, FINAL, BUDGETS and `OK ERRORS n`. Set `URL=http://localhost:8790/`. `AIMOCK=0` turns off the fake AI responses; `T1=1` stops after term 1.
- `tools/test/av.py <outdir> <WxH> <steps...>`: scripted screenshots. Steps are `btn:` `click:` `css:` `nav:` `shot:` `js:` and `wait:`.
- `node tools/test/ai_handler.test.mjs`: unit tests for the AI endpoint.
- `node tools/test/warsim.mjs 60`: headless war-frequency simulation.

## Deploying
The site is static apart from `api/ai.js`. Deploy `site/` plus `api/ai.js` and a `package.json` containing `{"type":"module"}`, with Vercel project settings framework none, build command `echo static` and output directory `.`. Easiest is the Vercel CLI from a folder holding those files (`vercel deploy --prod`).

## Known gaps
- In term 2, wars, the Himavat accord, President's Rule and no-confidence motions were each tested on their own but not yet inside a full two-term bot game.
- Himavat ratification needs two-thirds of the Rajya Sabha, which is hard to reach. Hawkish play beats Mehran too easily. Good play still wins most state elections.
- The desk shows both the new Budget banner and the old budget folder.
- `ui.jsx` still holds the old `NoConf`, `Vote` and `Parliament` components, which are no longer used.
</content>
</invoke>
<invoke name="Bash">
<parameter name="command">cd /home/claude/avanti && printf "node_modules/\nsite/\n__pycache__/\n*.pyc\n" > .gitignore && git rm -r -q --cached tools/test/__pycache__ 2>/dev/null; git add -A && git commit -qm "README and gitignore for handoff" && git log --oneline -1 && mkdir -p /home/claude/out && rm -f /home/claude/out/mandate-source.zip && cd /home/claude && zip -qr out/mandate-source.zip avanti -x "avanti/node_modules/*" "avanti/site/*" "*/__pycache__/*" && ls -la out/mandate-source.zip && unzip -l out/mandate-source.zip | tail -1