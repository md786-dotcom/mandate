// Terms three to five: each has its own arc of scenes and a meter that bites.
// Term 3 "The Dry Years": water crisis. Term 4 "The Heirs": succession and the machines. Term 5 "The Last Mandate": legacy and the limit.
// State: G.tl = { water, jobs, legacy, heir: {leela, pal, bajaj, kabir}, plan: {term: [ids by offset]} }
import { register } from './registry.js';
import * as E from './engine.js';
import { termStart } from './world.js';
import TXT from './story_terms.txt';
E.loadStory(TXT);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dice = (...a) => { let h = 2166136261; for (const c of a.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
export const HEIRS = ['leela', 'pal', 'bajaj', 'kabir'];

export const ARCS = {
  3: { name: 'The Dry Years', sum: 'Three monsoons have failed. Rivers, states and farmers are at war over water.', open: 't3_open', close: 't3_close',
    pool: ['t3_tanker', 't3_tribunal', 't3_dam', 't3_suicides', 't3_rain', 't3_city', 't3_canal'], fixed: {} },
  4: { name: 'The Heirs', sum: 'The party is counting the years until you go. Machines are taking the jobs, and four people want your chair.', open: 't4_open', close: 't4_close',
    pool: ['t4_machines', 't4_kabir_seat', 't4_bajaj', 't4_leela_budget', 't4_pal_rally', 't4_deepfake', 't4_health', 't4_media'], fixed: {} },
  5: { name: 'The Last Mandate', sum: 'The Constitution allows five terms. This is the last. What you leave behind is all that is left to decide.', open: 't5_open', close: 't5_close',
    pool: ['t5_memoir', 't5_bill', 't5_reconcile', 't5_statue'], fixed: { 4: 't5_limit' } }
};
const SLOTS = [2, 4, 6, 8, 10, 12];

const ensure = G => {
  if (!G.tl) G.tl = { water: 0, jobs: 0, legacy: 0, heir: { leela: 0, pal: 0, bajaj: 0, kabir: 0 }, plan: {} };
  return G.tl;
};
// a seeded, per-playthrough order of the pool, so each game meets the scenes in a different order
const planFor = (G, term) => {
  const T = ensure(G), A = ARCS[term];
  if (!A) return null;
  if (!T.plan[term]) {
    const pool = [...A.pool].sort((a, b) => dice(G.seed, term, a) - dice(G.seed, term, b));
    const p = {}; p[0] = A.open; p[13] = A.close;
    for (const [o, id] of Object.entries(A.fixed)) p[o] = id;
    for (const o of SLOTS) if (!p[o] && pool.length) p[o] = pool.shift();
    T.plan[term] = p;
  }
  return T.plan[term];
};
export const arc = G => ARCS[G.term || 1] || null;
export const offset = G => G.turn - termStart(G);

register({
  id: 'terms',
  init: G => { ensure(G); },
  agenda: G => {
    const p = planFor(G, G.term || 1);
    if (!p) return [];
    const id = p[offset(G)];
    return id && E.STORY[id] ? [E.STORY[id]] : [];
  },
  newTerm: G => {
    const T = ensure(G);
    if (G.term === 3) { T.water = 40; E.addNews(G, 'THIRD MONSOON FAILS', 'The Met Office says two hundred districts face drought as the Prime Minister begins his third term.', 3); }
    if (G.term === 4) { T.jobs = 30; for (const h of HEIRS) T.heir[h] = Math.max(T.heir[h], (G.rel[h] || 0) / 4); E.addNews(G, 'WHO COMES AFTER KASHYAP', 'The JPP begins its succession race as the Prime Minister starts a fourth term.', 3); }
    if (G.term === 5) T.legacy = Math.max(T.legacy, 20);
    planFor(G, G.term);
  },
  startSession: G => {
    const T = ensure(G), t = G.term || 1;
    if (t === 3) {
      T.water = clamp(T.water + 3 + Math.round(dice(G.seed, G.turn, 'w') * 4), 0, 100);
      if (T.water >= 60) { E.applyFx(G, 'farm-1 inf+0.1'); }
      if (T.water >= 80) { E.applyFx(G, 'stab-1 work-1'); if (dice(G.seed, G.turn, 'riot') < 0.4) E.addNews(G, 'WATER RIOTS IN THE PLAINS', 'Crowds attacked tankers in three districts as the drought deepened.', 2); }
    }
    if (t === 4) {
      T.jobs = clamp(T.jobs + 2 + Math.round(dice(G.seed, G.turn, 'j') * 3), 0, 100);
      if (T.jobs >= 50) E.applyFx(G, 'unemp+0.1 youth-1');
      if (T.jobs >= 75) E.applyFx(G, 'work-1 stab-1');
    }
    if (t === 5) E.applyFx(G, 'old-0.5'); // a lame duck: the party starts looking past you
    if (t >= 4) { const lead = leader(G); if (lead && dice(G.seed, G.turn, 'rival') < 0.2) E.addNews(G, `${E.charName(lead).toUpperCase()} GAINS IN PARTY RACE`, 'Party insiders say the contest to succeed the Prime Minister is tightening.', 1); }
  },
  fx: (G, k, v) => {
    const T = ensure(G);
    if (k === 'tl.water' || k === 'tl.jobs' || k === 'tl.legacy') { const f = k.slice(3); T[f] = clamp((T[f] || 0) + v, 0, 100); return true; }
    if (k.startsWith('heir.')) { const h = k.slice(5); T.heir[h] = clamp((T.heir[h] || 0) + v, -50, 100); return true; }
    return false;
  },
  label: k => ({ 'tl.water': 'Water crisis', 'tl.jobs': 'Jobs lost to machines', 'tl.legacy': 'Legacy' })[k] || (k.startsWith('heir.') ? E.charName(k.slice(5)) + "'s claim" : null),
  bad: k => k === 'tl.water' || k === 'tl.jobs',
  endingEdit: (G, res, e) => {
    const T = ensure(G);
    if ((G.term || 1) < 5) return;
    const h = heirChosen(G);
    if (res?.outcome !== 'defeat') e.sub = (e.sub || '') + (h ? ` ${E.charName(h)} leads the party into the new era.` : ' The party chose its own leader after you.');
    else e.sub = (e.sub || '') + ' The party lost the first election without you.';
  },
  epilogue: (G, lines) => {
    const T = ensure(G), t = G.term || 1;
    if (t >= 3) lines.push(T.water >= 60 ? 'The dry years left scars. Farmers in the Tungara basin still speak of them as the years the Centre came too late.' : 'The country came through the dry years. The river tribunal and the canals outlived the drought that made them.');
    if (t >= 4) lines.push(T.jobs >= 60 ? 'The machines took more work than your government replaced. A generation of packers and drivers learned that the hard way.' : 'Avanti met the machines with a plan. Fewer people were left behind than anyone had feared.');
    if (t >= 5) {
      lines.push(G.flags.kept_limit ? 'You walked away when the Constitution said you must, and gave the Republic a precedent stronger than any law.' : G.flags.limit_debate ? 'You let the party debate ending the limit. Historians still argue about what you would have done if it had passed.' : 'You served five terms, the most the Constitution allows.');
      lines.push(T.legacy >= 60 ? 'History has been kind to you. Schoolchildren learn your name for what you built, not how long you stayed.' : T.legacy >= 35 ? 'History has not settled on you. That may be the most honest verdict there is.' : 'History remembers the length of your rule more than what it was for.');
    }
  }
});
export const heirChosen = G => HEIRS.find(h => G.flags['heir_' + h]) || null;
export const leader = G => { const T = ensure(G); return HEIRS.slice().sort((a, b) => T.heir[b] - T.heir[a])[0]; };
