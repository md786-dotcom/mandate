import { PARTIES, STATES, SORDER, BLOCS, FACTIONS, CHARS, MINISTRIES, MAJ, LS_TOTAL, RS_TOTAL, STATE_POLLS, LAST_TURN, turnInfo, FOREIGN } from './world.js';
import { BILLS, AMENDS } from './laws.js';
import STORY_TXT from './story.txt';
import { MODS } from './registry.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

/* ---------- story parser ---------- */
const parseChoice = s => {
  const [text, fx = '', to = ''] = s.split('|').map(x => x.trim());
  const m = /->\s*(\w+)/.exec(to) || /->\s*(\w+)/.exec(fx);
  return { text, fx: fx.startsWith('->') ? '' : fx, to: m ? m[1] : 'end' };
};
const parseCond = line => {
  const m = /^\?(\S+)\s+/.exec(line);
  return m ? [m[1], line.slice(m[0].length)] : [null, line];
};
export const STORY = {};
export const loadStory = txt => {
  const out = STORY;
  for (const blk of txt.split(/^=== /m).slice(1)) {
    const lines = blk.split('\n');
    const sc = { id: lines[0].trim(), kind: 'story', nodes: {}, turn: 0 };
    let i = 1;
    for (; i < lines.length && lines[i].trim() !== '---'; i++) {
      const m = /^(\w+):\s*(.*)$/.exec(lines[i].trim());
      if (m) sc[m[1]] = m[1] === 'turn' ? +m[2] : m[2];
    }
    let node = { lines: [], choices: [] };
    sc.nodes.start = node;
    for (i++; i < lines.length; i++) {
      const raw = lines[i];
      if (!raw.trim()) continue;
      if (raw.startsWith('--- ')) { node = { lines: [], choices: [] }; sc.nodes[raw.slice(4).trim()] = node; continue; }
      if (/^\s+re:/.test(raw)) { // reaction to the choice above: `re: [?cond] @sp: text` or `re: [?cond] : text`
        const ch = node.choices[node.choices.length - 1];
        const [c, body] = parseCond(raw.replace(/^\s+re:\s*/, ''));
        const k = body.indexOf(':');
        if (!ch || k < 0) continue;
        const sp = body.slice(0, k).trim().replace(/^@/, '');
        (ch.re = ch.re || []).push({ sp: sp || null, text: body.slice(k + 1).trim(), cond: c });
        continue;
      }
      if (/^\s+news:/.test(raw)) {
        const [h, l] = raw.replace(/^\s+news:\s*/, '').split('|').map(x => x.trim());
        node.choices[node.choices.length - 1].news = { h, l };
        continue;
      }
      const [cond, line] = parseCond(raw.trim());
      if (line.startsWith('* ')) node.choices.push({ ...parseChoice(line.slice(2)), cond });
      else if (line.startsWith('@')) { const k = line.indexOf(':'); node.lines.push({ sp: line.slice(1, k), text: line.slice(k + 1).trim(), cond }); }
      else if (line.startsWith(':')) node.lines.push({ sp: null, text: line.slice(1).trim(), cond });
    }
    out[sc.id] = sc;
  }
  return out;
};
loadStory(STORY_TXT);

/* ---------- state ---------- */
export const newGame = (seed = Date.now() % 1e9) => {
  const G = {
    v: 3, seed, turn: 1, phase: 'paper', done: [], flags: {},
    m: { treas: 4.0, gdp: 6.1, inf: 5.4, unemp: 7.8, stab: 58, free: 68, pc: 5, him: 55 },
    blocs: { farm: 50, work: 49, mid: 53, biz: 52, min: 47, youth: 52 },
    fac: { old: 60, ref: 55, pop: 55 },
    trust: { dsk: 60, ksd: 60 },
    coalition: ['jpp', 'dsk', 'ksd'],
    ls: { jpp: 238, rdp: 152, lm: 38, dsk: 24, ksd: 15, bnp: 30, hpf: 4, oth: 42 },
    rs: { jpp: 78, rdp: 70, lm: 22, dsk: 12, ksd: 6, bnp: 18, hpf: 3, oth: 24, nom: 12 },
    gov: Object.fromEntries(SORDER.map(s => [s, STATES[s].gov])),
    stBonus: {}, rel: { dubey: 20, elango: 10, mahender: 10, shekhawat: -30, ghosh: -10, savitri: 0, dawa: 0, cj: 10, zoya: 0, mehra: 10, nandini: 30, kabir: 20 },
    foreign: { hl: -10, mh: -40, cc: 20 },
    cabinet: {}, laws: [], amends: [], failed: [], slots: 3,
    budget: { def: 0, wel: 0, inf: 0, agr: 0, hed: 0, pol: 0, inc: 0, corp: 0 },
    alliance: [], news: [], papers: [], hist: [], log: [], agendaExtra: [], over: null
  };
  for (const m of MODS) m.init?.(G);
  G.hist.push(snap(G));
  G.papers.push(firstPaper(G));
  return G;
};
const snap = G => ({ t: G.turn, appr: approval(G), gdp: G.m.gdp, inf: G.m.inf, unemp: G.m.unemp, treas: G.m.treas, seats: govSeats(G) });
export const save = G => { try { localStorage.setItem('avanti-save', JSON.stringify(G)); } catch {} };
export const load = () => { try { const g = JSON.parse(localStorage.getItem('avanti-save')); if (!g || g.v !== 3) return null; for (const m of MODS) m.init?.(g); return g; } catch { return null; } };
export const wipe = () => { try { localStorage.removeItem('avanti-save'); } catch {} };

export const approval = G => r1(Object.entries(BLOCS).reduce((a, [k, [, w]]) => a + G.blocs[k] * w, 0));
export const govSeats = G => G.coalition.reduce((a, p) => a + (G.ls[p] || 0), 0);
export const minister = (G, k) => G.cabinet[k];
export const speakerId = (G, sp) => MINISTRIES[sp] ? (G.cabinet[sp] || MINISTRIES[sp].cands[0][0]) : sp;
export const charName = id => CHARS[id]?.n || id;

/* ---------- conditions & effects ---------- */
export const cond = (G, c) => {
  if (!c) return true;
  return c.split(/[\s,]+/).filter(Boolean).every(t => {
    const neg = t.startsWith('!'); t = neg ? t.slice(1) : t;
    let v;
    const rm = /^@(\w+)([<>])(-?\d+)$/.exec(t); // relationship test, e.g. @nandini>30
    if (rm) { const r = G.rel[rm[1]] || 0; v = rm[2] === '>' ? r > +rm[3] : r < +rm[3]; }
    else if (t.includes('=')) { const [k, val] = t.split('='); v = speakerId(G, k) === val; }
    else v = !!G.flags[t];
    return neg ? !v : v;
  });
};
const FXRE = /^([@+\-]?)([\w.]+?)([+-][\d.]+)?$/;
export const parseFx = s => (s || '').split(/\s+/).filter(Boolean).map(tok => {
  if (tok[0] === '+' && !/\d/.test(tok)) return { flag: tok.slice(1), on: true };
  if (tok[0] === '-' && !/\d/.test(tok)) return { flag: tok.slice(1), on: false };
  const m = /^(@?[\w.]+?)([+-][\d.]+)$/.exec(tok);
  return m ? { k: m[1], v: +m[2] } : null;
}).filter(Boolean);

const LABELS = { treas: 'Treasury', gdp: 'Growth', inf: 'Inflation', unemp: 'Unemployment', stab: 'Stability', free: 'Freedom', pc: 'Political capital', him: 'Himavat unrest', hl: 'Hanlong', mh: 'Mehran', cc: 'Concord' };
export const fxLabel = k => {
  if (BLOCS[k]) return BLOCS[k][0];
  if (FACTIONS[k]) return FACTIONS[k][0];
  if (LABELS[k]) return LABELS[k];
  if (k.startsWith('tr.')) return PARTIES[k.slice(3)].short;
  if (k.startsWith('st.')) return 'JPP in ' + STATES[k.slice(3)].name;
  for (const md of MODS) { const l = md.label?.(k); if (l) return l; }
  if (k[0] === '@') return (CHARS[k.slice(1)]?.n || k).replace(/^(Gen\. \(retd\) |Dr\. |Ch\. |Justice |President |Ambassador )/, '').split(' ').slice(-1)[0];
  return k;
};
const BAD = { inf: 1, unemp: 1, him: 1 };
// short hint chips: [{t, good}]
export const fxHints = (s, n = 3) => {
  const ops = parseFx(s).filter(o => o.k && !o.k.startsWith('@') && o.k[0] !== '_');
  const scale = k => ['gdp', 'inf', 'unemp'].includes(k) ? 10 : k === 'treas' ? 8 : k === 'pc' ? 3 : 1;
  ops.sort((a, b) => Math.abs(b.v * scale(b.k)) - Math.abs(a.v * scale(a.k)));
  return ops.slice(0, n).map(o => ({ t: `${fxLabel(o.k)} ${o.v > 0 ? '+' : '\u2212'}`, good: (o.v > 0) !== !!(BAD[o.k] || MODS.some(md => md.bad?.(o.k))) }));
};
export const pcCost = s => { const o = parseFx(s).find(o => o.k === 'pc'); return o && o.v < 0 ? -o.v : 0; };

export const applyFx = (G, s, mult = 1) => {
  for (const o of parseFx(s)) {
    if (o.flag) { if (o.on) G.flags[o.flag] = 1; else delete G.flags[o.flag]; continue; }
    const v = o.v * mult, k = o.k;
    if (k in G.m) G.m[k] = k === 'treas' || k === 'gdp' || k === 'inf' || k === 'unemp' ? r1(G.m[k] * 10 + v * 10) / 10 : clamp(G.m[k] + v, 0, k === 'pc' ? 15 : 100);
    // diminishing returns: a bloc that already likes you is harder to please further (balance: keeps landslides rare)
    else if (k in G.blocs) G.blocs[k] = clamp(G.blocs[k] + (v > 0 ? v * clamp((85 - G.blocs[k]) / 35, 0.1, 1) : v), 0, 100);
    else if (k in G.fac) G.fac[k] = clamp(G.fac[k] + v, 0, 100);
    else if (k.startsWith('tr.')) { const p = k.slice(3); if (p in G.trust) G.trust[p] = clamp(G.trust[p] + v, 0, 100); }
    else if (k.startsWith('st.')) { const st = k.slice(3); G.stBonus[st] = (G.stBonus[st] || 0) + v; }
    else if (k in G.foreign) G.foreign[k] = clamp(G.foreign[k] + v, -100, 100);
    else if (k[0] === '@') { const c = k.slice(1); G.rel[c] = clamp((G.rel[c] || 0) + v, -100, 100); }
    else for (const md of MODS) if (md.fx?.(G, k, v)) break;
  }
  G.m.gdp = clamp(G.m.gdp, -4, 11); G.m.inf = clamp(G.m.inf, 0.5, 15); G.m.unemp = clamp(G.m.unemp, 2, 20);
};
export const addNews = (G, h, l, pri = 1) => G.news.push({ h, l, pri });
export const log = (G, s) => G.log.push({ t: G.turn, s });

/* ---------- agenda ---------- */
const startAgenda = G => Object.values(STORY).filter(s => s.turn === G.turn && cond(G, s.if)).map(s => s.id);
export const agenda = G => {
  if (!G.ag) G.ag = startAgenda(G);
  const list = G.ag.map(id => STORY[id]);
  for (const id of G.agendaExtra) list.unshift(SPECIAL[id] || STORY[id]);
  for (const st of STATE_POLLS[G.turn] || []) list.push({ id: 'poll_' + st, kind: 'poll', state: st, title: `${STATES[st].name} goes to the polls`, turn: G.turn });
  for (const md of MODS) if (md.agenda) list.push(...(md.agenda(G) || []));
  return list.filter(Boolean);
};
export const SPECIAL = {
  noconf: { id: 'noconf', kind: 'noconf', title: 'Motion of No-Confidence' },
  challenge: { id: 'challenge', kind: 'challenge', title: 'A Challenge in the Party' }
};
export const pending = G => agenda(G).filter(s => !G.done.includes(s.id));
export const canEnd = G => pending(G).length === 0;

/* ---------- elections ---------- */
const DEFAULT_SH = { jpp: 30, rdp: 30, oth: 10 };
export const stateShares = (G, st, opt = {}) => {
  const S = STATES[st];
  const sh = { ...S.sh };
  const appr = approval(G);
  let swing = (appr - 50) * 0.3 - 1.5 + (G.stBonus[st] || 0) + (opt.extra?.[st] || 0);
  if (opt.general) swing += (opt.campaign?.[st] || 0) - (G.flags.fell ? 2 : 0);
  for (const p of ['dsk', 'ksd']) if (sh[p] && G.coalition.includes(p)) sh[p] += (G.trust[p] - 55) * 0.05;
  if (opt.general) for (const p of G.alliance) if (sh[p]) { sh[p] += 2; swing += 1; }
  if (st === 'him') sh.hpf = (sh.hpf || 0) + (G.m.him - 55) * 0.1;
  const others = Object.keys(sh).filter(p => p !== 'jpp');
  const tot = others.reduce((a, p) => a + sh[p], 0);
  sh.jpp = clamp(sh.jpp + swing, 5, 75);
  const rest = 100 - sh.jpp;
  for (const p of others) sh[p] = Math.max(0.5, sh[p] / tot * rest);
  return sh;
};
export const seatsFrom = (sh, n, k = 3) => {
  const w = Object.fromEntries(Object.entries(sh).map(([p, v]) => [p, Math.pow(v, k)]));
  const W = Object.values(w).reduce((a, b) => a + b, 0);
  const raw = Object.entries(w).map(([p, v]) => [p, v / W * n]);
  const res = Object.fromEntries(raw.map(([p, v]) => [p, Math.floor(v)]));
  let left = n - Object.values(res).reduce((a, b) => a + b, 0);
  raw.sort((a, b) => (b[1] % 1) - (a[1] % 1)).forEach(([p]) => { if (left > 0) { res[p]++; left--; } });
  return res;
};
export const projectLS = (G, opt = {}) => {
  const tot = {}, by = {};
  for (const st of SORDER) {
    const sh = stateShares(G, st, opt);
    if (opt.general) sh.jpp += Math.sin(G.seed * 0.11 + st.charCodeAt(0) * 3.7 + st.charCodeAt(1)) * 1.2;
    const s = seatsFrom(sh, STATES[st].ls, MODS.reduce((k, md) => md.seatPower?.(G, st) || k, 3));
    by[st] = s;
    for (const [p, v] of Object.entries(s)) tot[p] = (tot[p] || 0) + v;
  }
  return { tot, by };
};
export const runStatePoll = (G, st, effort) => {
  const extra = { [st]: effort * 2.5 + (Math.sin(G.seed + G.turn * 7) * 2) };
  const sh = stateShares(G, st, { extra });
  const win = Object.entries(sh).sort((a, b) => b[1] - a[1])[0][0];
  const before = G.gov[st];
  G.gov[st] = win === 'oth' ? before : win;
  const rsN = Math.round(STATES[st].ls * 233 / 543 / 3);
  if (G.gov[st] !== before) {
    const take = Math.min(rsN, G.rs[before] || 0);
    G.rs[before] -= take; G.rs[G.gov[st]] = (G.rs[G.gov[st]] || 0) + take;
  }
  return { sh, win: G.gov[st], before, rsShift: G.gov[st] !== before ? rsN : 0 };
};

/* ---------- parliament ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const LEADERS = { rdp: 'shekhawat', lm: 'ghosh', dsk: 'elango', ksd: 'mahender', bnp: 'savitri', hpf: 'dawa' };
export const stance = (G, bill, p, deals = {}) => {
  if (p === 'jpp' || p === 'nom') return 1;
  let s = 1 - dist(bill.pos, PARTIES[p].ideo) / 1.15;
  s += (bill.ovr?.[p] || 0) * 0.45;
  if (G.coalition.includes(p)) s += 0.25 + ((G.trust[p] ?? 50) - 50) / 100;
  if (LEADERS[p]) s += (G.rel[LEADERS[p]] || 0) / 250;
  if (!G.coalition.includes(p)) s -= p === 'rdp' ? 0.3 : 0.1; // opposition reflex
  s += (deals[p] || 0) * 0.5;
  if (deals.amended && s < 0.2) s += 0.3;
  return s;
};
export const position = s => s >= 0.2 ? 'for' : s <= -0.2 ? 'against' : 'abstain';
// JPP MPs who abstain, split by faction. deals.fac = {old: 0.5, ...} scales a faction's discontent (lobbying).
export const rebelsBy = (G, bill, deals = {}) => {
  const w = {}; let f = 0;
  for (const o of parseFx(bill.fx)) if (o.k in G.fac && o.v < 0) { const x = -o.v * (1 - G.fac[o.k] / 100) * 0.022 * (deals.fac?.[o.k] ?? 1); w[o.k] = (w[o.k] || 0) + x; f += x; }
  const tot = Math.round(G.ls.jpp * Math.min(0.3, f) * (deals.whip ? 0.25 : 1));
  const by = {}; let left = tot;
  const ks = Object.keys(w).sort((a, b) => w[b] - w[a]);
  for (const k of ks) { by[k] = f ? Math.floor(tot * w[k] / f) : 0; left -= by[k]; }
  for (const k of ks) if (left > 0) { by[k]++; left--; }
  return { tot, by };
};
export const rebels = (G, bill, whip, fac) => rebelsBy(G, bill, { whip, fac }).tot;
export const tally = (G, bill, house, deals = {}) => {
  if (house === 'rs' && G.flags.rs_abolished) return { rows: [], ay: 0, no: 0, ab: 0, total: 0, pass: true, need: 0, skip: 1 };
  const seats = house === 'ls' ? G.ls : house === 'rs' ? G.rs : Object.fromEntries(Object.keys({ ...G.ls, ...G.rs }).map(p => [p, (G.ls[p] || 0) + (G.rs[p] || 0)]));
  const rows = [];
  let ay = 0, no = 0, ab = 0;
  for (const p of Object.keys(seats)) {
    const n = seats[p]; if (!n) continue;
    const s = stance(G, bill, p, deals);
    let a = 0, b = 0, c = 0;
    if (p === 'oth') { const fs = clamp(0.45 + s * 0.4 + (deals.oth || 0) * 0.15, 0, 1); a = Math.round(n * fs); b = Math.round((n - a) * 0.7); c = n - a - b; }
    else if (p === 'jpp') { const rb = Math.min(n, Math.round(rebels(G, bill, deals.whip, deals.fac) * n / G.ls.jpp)); a = n - rb; c = rb; }
    else { const pos = position(s); if (pos === 'for') a = n; else if (pos === 'against') b = n; else c = n; }
    ay += a; no += b; ab += c;
    rows.push({ p, n, s, a, b, c, pos: p === 'oth' ? 'split' : p === 'jpp' ? (c ? 'rebels' : 'for') : position(s) });
  }
  const total = Object.values(seats).reduce((x, y) => x + y, 0);
  const amend = !!bill.amend;
  const pass = amend ? ay >= Math.ceil((ay + no) * 2 / 3) && ay > total / 2 : ay > no || (house === 'rs' && !!G.flags.rs_delay);
  return { rows, ay, no, ab, total, pass, need: amend ? Math.max(Math.ceil((ay + no) * 2 / 3), Math.floor(total / 2) + 1) : no + 1 };
};
export const ratify = (G, bill) => {
  const yes = SORDER.filter(st => position(stance(G, bill, G.gov[st])) === 'for');
  return { yes, ok: yes.length >= 7 };
};
export const courtRisk = (G, bill) => {
  if (!bill.basic || G.flags.rf_override) return 0;
  const indep = clamp((G.m.free + (G.flags.court_packed ? -35 : 0) + (G.rel.cj || 0) * 0.15) / 100, 0.1, 1);
  return clamp(bill.basic * indep, 0, 0.95);
};
export const allBills = () => BILLS;
export const allAmends = () => AMENDS.map(a => ({ ...a, amend: 1 }));
export const billById = id => BILLS.find(b => b.id === id) || allAmends().find(a => a.id === id);
export const available = G => [...BILLS, ...allAmends()].filter(b => !G.laws.includes(b.id) && !G.amends.includes(b.id) && (!b.req || G.flags[b.req]));
export const enact = (G, bill, half) => {
  applyFx(G, bill.fx, half ? 0.3 : 0.6);
  (bill.amend ? G.amends : G.laws).push(bill.id);
  if (half) G.flags['half_' + bill.id] = 1;
};

/* ---------- budget & end of session ---------- */
export const BUDGET = {
  def: ['Defence', 0.1, 'Stability, Old Guard'],
  wel: ['Welfare', 0.12, 'Workers, Farmers, Populists'],
  inf: ['Infrastructure', 0.12, 'Growth, Business, Jobs'],
  agr: ['Agriculture', 0.1, 'Farmers, KSD'],
  hed: ['Health and Education', 0.1, 'Middle class, Youth'],
  pol: ['Police and Security', 0.08, 'Stability, less Freedom']
};
export const fiscal = G => {
  const b = G.budget;
  const rev = 3.0 * (1 + (G.m.gdp - 6) / 40) + b.inc * 0.25 + b.corp * 0.25 + (G.flags.mehra_hit ? 0 : 0);
  let spend = 3.0;
  for (const k of Object.keys(BUDGET)) spend += b[k] * BUDGET[k][1];
  for (const id of [...G.laws, ...G.amends]) { const bl = billById(id); if (bl?.cost) spend += bl.cost * (G.flags['half_' + id] ? 0.5 : 1); }
  return { rev: r1(rev * 10) / 10, spend: r1(spend * 10) / 10, bal: Math.round((rev - spend) * 100) / 100 };
};

export const endSession = G => {
  const before = { appr: approval(G), gdp: G.m.gdp, inf: G.m.inf };
  const b = G.budget, m = G.m;
  // recurring law effects
  for (const id of [...G.laws, ...G.amends]) { const bl = billById(id); if (bl?.per) applyFx(G, bl.per, G.flags['half_' + id] ? 0.5 : 1); }
  // budget effects
  applyFx(G, `stab+${b.def * 0.5} old+${b.def * 0.3} work+${b.wel * 0.4} farm+${b.wel * 0.3} min+${b.wel * 0.2} pop+${b.wel * 0.4} gdp+${b.inf * 0.08} biz+${b.inf * 0.4} unemp-${b.inf * 0.05} farm+${b.agr * 0.5} tr.ksd+${b.agr * 0.5} mid+${b.hed * 0.3} youth+${b.hed * 0.4} stab+${b.pol * 0.5} free-${b.pol * 0.3} mid-${b.inc * 0.6} youth-${b.inc * 0.2} biz-${b.corp * 0.6} gdp-${b.corp * 0.04}`.replace(/([+-])-/g, (x, s) => s === '+' ? '-' : '+'));
  const f = fiscal(G);
  m.treas = r1(m.treas + f.bal);
  const fin = MINISTRIES.fin.cands.find(c => c[0] === G.cabinet.fin);
  const comp = fin ? (fin[2] - 6) * 0.06 : 0;
  const shock = Math.sin(G.seed * 0.37 + G.turn * 1.7) * 0.25;
  const deficit = Math.max(0, -m.treas);
  m.gdp = r1(m.gdp * 0.7 + 0.3 * (6.0 + comp + shock - (m.stab < 40 ? 0.8 : 0) - deficit * 0.15 + b.inf * 0.05));
  m.inf = r1(m.inf * 0.7 + 0.3 * (4.8 + Math.max(0, -f.bal) * 1.2 + deficit * 0.25 + Math.cos(G.seed + G.turn) * 0.4));
  m.unemp = r1(clamp(m.unemp + (6.0 - m.gdp) * 0.12, 3, 18));
  // public mood
  const econ = (m.gdp - 5.5) * 0.8 - (m.inf - 5.2) * 0.9 - (m.unemp - 8) * 0.6;
  const W = { farm: .6, work: .9, mid: 1, biz: 1, min: .6, youth: .9 };
  for (const k of Object.keys(G.blocs)) G.blocs[k] = clamp(G.blocs[k] + econ * W[k] * 0.6 + (44 - (G.term > 1 ? G.turn - LAST_TURN * (G.term - 1) + 6 : G.turn) * 0.5 - G.blocs[k]) * 0.15 - (m.treas < 0 && (k === 'mid' || k === 'biz') ? Math.min(2, -m.treas * 0.15) : 0), 0, 100);
  for (const k of Object.keys(G.fac)) G.fac[k] = clamp(G.fac[k] + (55 - G.fac[k]) * 0.05, 0, 100);
  m.stab = clamp(m.stab + (60 - m.stab) * 0.06 - (m.him > 70 ? 1.5 : 0) - (G.m.treas < -3 ? 1 : 0), 0, 100);
  m.him = clamp(m.him + (G.flags.him_hard ? 1.5 : 0) - (G.flags.him_talks ? 2 : 0) - (G.flags.accord ? 3 : 0) + (50 - m.him) * 0.04, 0, 100);
  for (const p of Object.keys(G.trust)) G.trust[p] = clamp(G.trust[p] - 1, 0, 100);
  const appr = approval(G);
  m.pc = clamp(m.pc + clamp(3 + Math.round((appr - 45) / 10), 1, 5), 0, 15);
  for (const md of MODS) md.endSession?.(G, { before });
  // newspaper
  const paper = makePaper(G, before);
  for (const md of MODS) md.paper?.(G, paper);
  G.papers.push(paper);
  G.news = [];
  // consequences
  G.agendaExtra = [];
  for (const p of ['dsk', 'ksd']) if (G.coalition.includes(p) && G.trust[p] < 20) {
    G.coalition = G.coalition.filter(x => x !== p);
    paper.items.unshift({ h: `${PARTIES[p].short} quits the government`, l: `${CHARS[LEADERS[p]].n} withdrew support, leaving the coalition with ${govSeats(G)} seats.` });
    log(G, `${PARTIES[p].name} withdrew from the coalition.`);
  }
  if (govSeats(G) < MAJ && !G.flags.emergency) G.agendaExtra.push('noconf');
  const facAvg = (G.fac.old + G.fac.ref + G.fac.pop) / 3;
  if ((facAvg < 32 || Math.min(G.fac.old, G.fac.ref, G.fac.pop) < 18) && !G.flags.challenged) G.agendaExtra.push('challenge');
  G.hist.push(snap(G));
  G.turn++; G.done = []; delete G.scn; G.slots = 3; G.ag = startAgenda(G);
  for (const md of MODS) md.startSession?.(G);
  G.phase = 'paper';
  if (G.turn > LAST_TURN * (G.term || 1) + (G.delay || 0)) G.phase = 'campaign'; // G.delay: a wartime postponement (war.js)
};

const fmtD = (v, u = '') => (v > 0 ? '+' : '') + r1(v) + u;
const firstPaper = G => ({ turn: 1, date: 'June 2030', lead: { h: 'KASHYAP TAKES CHARGE', l: 'Compromise candidate sworn in as Prime Minister at the head of a three-party coalition. Allies DSK and KSD hold the balance.' }, items: [{ h: 'Coalition clears 272 by five seats', l: 'The Jan Pragati Party\u2019s 238 seats plus 39 from its partners make the slimmest majority in a decade.' }, { h: 'Shekhawat: "This government will not last a year"', l: 'The RDP leader promised a "patriotic opposition" from the benches.' }, { h: 'Curfew continues in Himavat', l: 'Three dead after police firing in Kherpa.' }], stats: { appr: approval(G), gdp: G.m.gdp, inf: G.m.inf } });
const makePaper = (G, before) => {
  const items = [...G.news].sort((a, b) => b.pri - a.pri);
  const appr = approval(G), da = appr - before.appr;
  const econ = { h: G.m.gdp < before.gdp - 0.15 ? `Growth slows to ${G.m.gdp}%` : G.m.gdp > before.gdp + 0.15 ? `Economy picks up: growth at ${G.m.gdp}%` : `Growth steady at ${G.m.gdp}%`, l: `Inflation ${G.m.inf}%, unemployment ${G.m.unemp}%. ${G.m.treas >= 0 ? `The treasury holds \u20b9${G.m.treas} lakh crore.` : `The government is \u20b9${-G.m.treas} lakh crore in debt.`}` };
  const poll = { h: `Government approval ${Math.round(appr)}% (${fmtD(da)})`, l: Math.abs(da) < 1 ? 'Voters are unmoved.' : da > 0 ? 'The government\u2019s numbers are climbing.' : 'Discontent is spreading.' };
  const lead = items.shift() || econ;
  return { turn: G.turn + 1, date: turnInfo(Math.min(G.turn + 1, LAST_TURN * (G.term || 1))).start, lead, items: [...items.slice(0, 3), econ, poll].slice(0, 4), stats: { appr, gdp: G.m.gdp, inf: G.m.inf, da } };
};

/* ---------- general election & endings ---------- */
export const generalElection = (G, campaign) => {
  const res = projectLS(G, { general: true, campaign });
  const t = res.tot;
  const allies = ['jpp', ...G.alliance.filter(p => p !== 'jpp')];
  const bloc = allies.reduce((a, p) => a + (t[p] || 0), 0);
  // post-poll partners: any party with good relations may join if it gets us over
  let gov = bloc, joined = [];
  if (bloc < MAJ && bloc >= 228 && (t.jpp || 0) > (t.rdp || 0) + 25) for (const p of ['bnp', 'dsk', 'ksd', 'hpf', 'lm']) {
    if (allies.includes(p) || gov >= MAJ) continue;
    const ok = p === 'lm' ? (G.rel.ghosh || 0) >= 25 : p in G.trust ? G.trust[p] >= 50 : (G.rel[LEADERS[p]] || 0) >= (p === 'hpf' ? 20 : 15);
    if (ok && (t[p] || 0) > 0) { gov += t[p]; joined.push(p); }
  }
  const outcome = t.jpp >= MAJ ? 'majority' : gov >= MAJ ? 'coalition' : 'defeat';
  const out = { ...res, bloc, gov, joined, outcome, allies };
  for (const md of MODS) md.election?.(G, out, campaign);
  return out;
};

export const ending = (G, res) => {
  const lines = [];
  const appr = approval(G);
  let title, sub;
  if (G.over === 'deposed') { title = 'Deposed'; sub = 'The party you led replaced you in a single night. Dubey read the statement himself.'; }
  else if (G.over === 'dictator') { title = 'The Long Emergency'; sub = 'The elections were postponed, then postponed again. Avanti is quiet. It is not at peace.'; }
  else if (res.outcome === 'majority') { title = res.tot.jpp > 320 ? 'A Landslide' : ['A Second Mandate', 'A Third Mandate', 'A Fourth Mandate', 'A Fifth Mandate', 'The Party Holds'][Math.min(4, (G.term || 1) - 1)]; sub = `The JPP won ${res.tot.jpp} seats on its own. You will be sworn in again.`; }
  else if (res.outcome === 'coalition') { title = 'Coalition Renewed'; sub = `With ${res.gov} seats and its partners, the government survives for another five years.`; }
  else { title = 'The Opposition Benches'; sub = `The JPP fell to ${res.tot.jpp} seats. Rudra Pratap Shekhawat will be Prime Minister.`; }
  if (G.flags.fell) lines.push('Your government fell on the floor of the House before its term was out. The country went to the polls early.');
  for (const t of G.terms || []) lines.push(t.snap ? 'Once, the Lok Sabha threw your government out. The voters sent it back.' : `In ${2030 + 5 * t.term} the country gave you a ${['', 'second', 'third', 'fourth', 'fifth', 'sixth'][t.term] || 'new'} term: ${t.gov} seats for the government, ${t.jpp} of them the JPP\u2019s.`);
  lines.push(G.m.gdp >= 6.5 ? `The economy grew strongly, at ${G.m.gdp}% in your final year.` : G.m.gdp >= 4.5 ? `The economy held steady, growing ${G.m.gdp}% in your final year.` : `The economy faltered, growing only ${G.m.gdp}% in your final year.`);
  if (G.m.treas < -2) lines.push('You left behind an empty treasury and a mountain of debt.');
  lines.push(G.flags.emergency ? 'The Emergency will be remembered as the darkest chapter of the Republic.' : G.m.free >= 70 ? 'Avanti\u2019s courts and newspapers were freer when you left than when you came.' : G.m.free < 45 ? 'Newspapers learned caution under your government. Some never unlearned it.' : 'Avanti\u2019s democracy bent under pressure, but held.');
  lines.push(G.flags.accord ? 'The Himavat Autonomy Accord brought the first peaceful winter in the mountains for a generation.' : G.flags.repeal307 ? 'Article 307 is gone. Himavat is fully integrated, and fully under curfew.' : G.m.him > 70 ? 'Himavat burned for most of your term.' : 'Himavat remained uneasy, neither at war nor at peace.');
  if (G.flags.farm_repealed) lines.push('The farm law you repealed became a lesson taught in political science classes.');
  if (G.flags.farmers_crushed) lines.push('Panchnad\u2019s farmers have not forgiven the night the highways were cleared.');
  if (G.flags.msp_law) lines.push('The price guarantee kept millions of farmers afloat, and the budget underwater.');
  lines.push(G.flags.kabir_trial ? 'Kabir stood trial like any other citizen. He has not spoken to you since. Perhaps one day.' : G.flags.saved_kabir ? 'The case against Kabir disappeared. The whispers did not.' : 'Kabir found his own way, mostly out of your shadow.');
  lines.push(G.flags.promised_home && res.outcome === 'defeat' ? 'You went home to Saagarpur with Nandini. In the evenings, she sings.' : (G.rel.nandini || 0) < 0 ? 'Nandini moved back to Saagarpur alone.' : 'Nandini stood beside you on the last day, as on the first.');
  for (const md of MODS) md.epilogue?.(G, lines, res);
  const nl = G.laws.length, na = G.amends.length;
  lines.push(`${nl} law${nl === 1 ? '' : 's'} and ${na} constitutional amendment${na === 1 ? '' : 's'} passed under your government.`);
  const e = { title, sub, lines, appr };
  for (const md of MODS) md.endingEdit?.(G, res, e);
  return e;
};
export { MAJ, LS_TOTAL, RS_TOTAL, LAST_TURN };
