// Vercel build entry (project build command: `node build.mjs`): builds the game into site/,
// then copies it to public/ (Vercel's default output folder) and to the root (if the output folder is ".").
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
execFileSync(process.execPath, ['tools/build.mjs'], { stdio: 'inherit' });
fs.rmSync('public', { recursive: true, force: true }); fs.mkdirSync('public');
for (const f of fs.readdirSync('site')) { fs.copyFileSync(`site/${f}`, `public/${f}`); fs.copyFileSync(`site/${f}`, f); }
console.log('copied', fs.readdirSync('site').length, 'files to public/ and the root');
