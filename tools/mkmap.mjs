import { Delaunay } from 'd3-delaunay';
import pc from 'polygon-clipping';
import fs from 'fs';
// Invented outline of the Republic of Avanti (viewBox 0 0 1000 1000)
const outline = [[250,60],[330,30],[420,50],[470,20],[540,40],[600,90],[650,120],[720,150],[800,170],[880,150],[950,190],[940,260],[880,300],[820,290],[760,330],[720,360],[700,420],[660,470],[640,540],[600,610],[560,690],[520,760],[490,840],[460,920],[430,960],[400,930],[380,860],[350,780],[320,700],[290,620],[250,560],[200,520],[140,500],[80,470],[60,420],[110,380],[160,340],[170,280],[200,220],[210,150]];
// jitter the coast a little so it reads as land, deterministic
let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const coast = [];
for (let i = 0; i < outline.length; i++) {
  const a = outline[i], b = outline[(i + 1) % outline.length];
  for (let k = 0; k < 4; k++) { const t = k / 4; coast.push([a[0] + (b[0] - a[0]) * t + (r() - .5) * 14, a[1] + (b[1] - a[1]) * t + (r() - .5) * 14]); }
}
const seeds = { him:[390,95], pan:[255,205], mar:[165,400], sau:[255,545], mad:[455,265], pur:[610,265], gau:[680,400], sap:[860,225], dan:[490,455], kon:[355,640], dak:[540,620], sam:[430,840] };
const ids = Object.keys(seeds), pts = ids.map(k => seeds[k]);
// relax borders: add wobble by subdividing voronoi edges after clipping
const vor = Delaunay.from(pts).voronoi([0, 0, 1000, 1000]);
const land = [[...coast, coast[0]]];
const out = {};
const f = n => Math.round(n);
ids.forEach((id, i) => {
  const cell = vor.cellPolygon(i);
  const clip = pc.intersection([cell], [land]);
  out[id] = clip.map(poly => 'M' + poly[0].map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z').join('');
});
const centroid = id => { const c = vor.cellPolygon(ids.indexOf(id)); return seeds[id]; };
const coastPath = 'M' + coast.map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z';
fs.writeFileSync(new URL('../src/mapdata.js', import.meta.url), `export const MAP=${JSON.stringify(out)};export const COAST=${JSON.stringify(coastPath)};export const LABEL=${JSON.stringify(seeds)};`);
console.log('map ok', Object.keys(out).length);
