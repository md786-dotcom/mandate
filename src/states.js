// Live state issues: salience that moves with events and your record, a per-state standing from your record,
// campaign theme matching, and issue events for state campaigns. Data in statedata.js; screens in states_ui.jsx.
import * as E from './engine.js';
import { STATES, SORDER, PARTIES, CHARS, STATE_POLLS } from './world.js';
import * as X from './elections.js';
import { PROFILES, ISSUES, ISSUE, BY_STATE, ISSUE_RE } from './statedata.js';

export { PROFILES, ISSUES, ISSUE, BY_STATE };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;

/* ---------- salience ---------- */
const target = (G, I) => { let v = I.base; try { v += I.drv(G) || 0; } catch { } return clamp(v, 5, 95); };
const rec = (G, id) => G.sti?.[id] || { s: target(G, ISSUE[id]), b: 0, p: 0, h: [] };
export const salience = (G, id) => Math.round(clamp(rec(G, id).s, 0, 100));
export const trend = (G, id) => { const h = rec(G, id).h || []; return h.length ? salience(G, id) - h[h.length - 1] : 0; };

/* ---------- your record on an issue ---------- */
export const reasons = (G, id) => { let r = []; try { r = ISSUE[id].pos(G) || []; } catch { } const p = rec(G, id).p || 0; if (Math.abs(p) >= 0.05) r.push([p, p > 0 ? 'What you said and did on the campaign trail' : 'Your handling on the ground']); return r.filter(x => Math.abs(x[0]) >= 0.02).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])); };
export const stance = (G, id) => clamp(reasons(G, id).reduce((a, x) => a + x[0], 0), -1, 1);
export const stanceLabel = v => v >= 0.35 ? 'Strong record' : v >= 0.1 ? 'Some credit' : v > -0.1 ? 'No record' : v > -0.35 ? 'Doubts' : 'Held against you';
export const salLabel = s => s >= 70 ? 'Burning' : s >= 50 ? 'High' : s >= 30 ? 'Simmering' : 'Low';
export const issuesOf = (G, st) => (BY_STATE[st] || []).map(I => ({ I, s: salience(G, I.id), v: stance(G, I.id), tr: trend(G, I.id) })).sort((a, b) => b.s - a.s);

// JPP vote-share points from your record on what the state cares about (balance: kept within +-3)
export const STAND_K = 1.6;
export const standing = (G, st) => clamp((BY_STATE[st] || []).reduce((a, I) => a + stance(G, I.id) * salience(G, I.id) / 100 * STAND_K, 0), -3, 3);

/* ---------- campaign themes that match live issues ---------- */
// a theme (elections.js ISSUES id) matching a live issue is worth salience x (0.6 + record) x 1.6 points; a bad record can make it backfire
export const MATCH_K = 1.6;
export const matchInfo = (G, st, theme) => {
  const list = issuesOf(G, st).filter(x => x.I.th.includes(theme)).map(x => ({ ...x, m: x.s / 100 * (0.6 + x.v) * MATCH_K }));
  const best = list.sort((a, b) => b.s - a.s)[0];
  return { v: best ? r1(best.m) : 0, list };
};
export const matchVal = (G, st, theme) => matchInfo(G, st, theme).v;
export const themeBonus = (G, st, themes) => clamp((themes || []).reduce((a, t) => a + matchVal(G, st, t), 0), -2, 3);
// the campaign themes worth running on: base value plus match
export const themeScore = (G, st, theme) => r1(X.issueVal(G, st, theme) * 0.6 + matchVal(G, st, theme));
export const recommend = (G, st, n = 3) => (X.STATE_ISSUES[st] || []).map(t => [t, themeScore(G, st, t)]).sort((a, b) => b[1] - a[1]).slice(0, n);

/* ---------- people ---------- */
export const nameOf = x => CHARS[x]?.n || x;
export const cmOf = (G, st) => {
  const gov = G.gov[st], P = PROFILES[st];
  if (st === 'him' && gov === 'hpf' && G.flags.accord) return { id: 'dawa', n: CHARS.dawa.n, d: 'Sworn in under the Autonomy Accord.', p: gov };
  if (gov === 'jpp' && G.el?.cms?.[st] && CHARS[G.el.cms[st]]) return { id: G.el.cms[st], n: CHARS[G.el.cms[st]].n, d: 'Your choice, elected on your campaign.', p: gov };
  const e = P.cm[gov];
  if (e) return { id: CHARS[e[0]] ? e[0] : null, n: nameOf(e[0]), d: e[1], p: gov };
  return { id: null, n: `${PARTIES[gov]?.short || 'Coalition'} government`, d: `The ${PARTIES[gov]?.name || 'new government'} has named a caretaker.`, p: gov };
};
export const rivalOf = (G, st) => Object.entries(X.elShares(G, st)).filter(([p]) => p !== 'jpp' && p !== 'oth').sort((a, b) => b[1] - a[1])[0]?.[0] || 'rdp';
const GENERIC_PITCH = { rdp: 'The RDP runs on order, faith and a strong Centre against "a government of deals".', lm: 'The Lok Morcha runs on wages, rations and the factories sold off.', bnp: 'The BNP runs on dignity and quotas.', dsk: 'The DSK runs on southern pride.', ksd: 'The KSD runs on crop prices.', hpf: 'The HPF runs on Article 307.' };
export const pitchOf = (G, st, p) => PROFILES[st].pitch?.[p] || GENERIC_PITCH[p] || 'Local candidates and local grievances.';
export const relCentre = (G, st) => {
  const g = G.gov[st];
  if (g === 'jpp') return ['Your party governs', 'good'];
  if (G.coalition.includes(g)) { const t = G.trust[g] ?? 50; return [t >= 55 ? 'Partner, content' : t >= 35 ? 'Partner, restless' : 'Partner, bitter', t >= 55 ? 'good' : t >= 35 ? '' : 'bad']; }
  const lead = PARTIES[g]?.leader, r = lead && lead !== 'you' ? G.rel[lead] || 0 : -10;
  return [r >= 20 ? 'Opposition, cordial' : r >= -10 ? 'Opposition, wary' : 'Opposition, hostile', r >= 20 ? 'good' : r >= -10 ? '' : 'bad'];
};
export const stateUnemp = (G, st) => r1(PROFILES[st].econ.un + (G.m.unemp - 7.8) * 0.9);
export const nextElection = (G, st) => Object.entries(STATE_POLLS).map(([k, l]) => [+k, l]).filter(([k, l]) => l.includes(st) && k >= G.turn && k <= X.lastTurn(G)).sort((a, b) => a[0] - b[0])[0]?.[0] || null;
export const hotIssues = (G, n = 8) => SORDER.flatMap(st => issuesOf(G, st).map(x => ({ ...x, st }))).sort((a, b) => b.s - a.s).slice(0, n);

/* ---------- campaign events ---------- */
// one issue event per state campaign, for the hottest issue that has one
// reactions ride as the 7th element of each choice tuple (elections_ui.jsx shows them with showReaction)
const reSp = (G, sp) => {
  const cs = G.flags.neha_gone ? 'desai' : 'neha';
  const id = sp === 'cs' ? cs : sp === 'rival' ? X.LEAD[G.el?.sc?.rival] : sp;
  return id && CHARS[id] ? id : cs;
};
for (const I of ISSUES) if (I.ev) {
  const ch = I.ev.ch.map((c, k) => { const x = [...c]; while (x.length < 6) x.push(undefined); const r = ISSUE_RE[I.id]?.[k]; if (r) x[6] = G => [[reSp(G, r[0]), r[1]]]; return x; });
  X.SEVENTS.push({ id: 'iss_' + I.id, issue: I.id, if: () => false, t: I.ev.t, who: I.ev.who, l: (G, c, S) => I.ev.l(S.name), ch });
}
export const stateEvent = (G, c) => { const x = issuesOf(G, c.st).find(y => y.I.ev); return x ? 'iss_' + x.I.id : null; };

/* ---------- lifecycle ---------- */
const init = G => {
  G.sti ||= {};
  for (const I of ISSUES) if (!G.sti[I.id]) G.sti[I.id] = { s: target(G, I), b: 0, p: 0, h: [] };
};
const endSession = G => {
  for (const I of ISSUES) {
    const r = G.sti[I.id] || (G.sti[I.id] = { s: target(G, I), b: 0, p: 0, h: [] });
    const before = r.s;
    r.h = [...(r.h || []), Math.round(r.s)].slice(-5);
    r.s = clamp(r.s + (target(G, I) + r.b - r.s) * 0.5 + X.nrm(G, 'iss' + I.id + G.turn) * 2.5, 2, 98);
    r.b = Math.round(r.b * 0.55 * 10) / 10;
    r.p = Math.round(r.p * 0.9 * 100) / 100; // words fade; laws stay
    if (before < 72 && r.s >= 72 && I.news) E.addNews(G, I.news[0], I.news[1], 2);
  }
};
const fx = (G, k, v) => {
  if (k.startsWith('iss.') && ISSUE[k.slice(4)]) { init(G); G.sti[k.slice(4)].b += v; G.sti[k.slice(4)].s = clamp(G.sti[k.slice(4)].s + v * 0.5, 2, 98); return true; }
  if (k.startsWith('isp.') && ISSUE[k.slice(4)]) { init(G); const r = G.sti[k.slice(4)]; r.p = clamp((r.p || 0) + v, -0.6, 0.6); return true; }
};
const label = k => { if (k.startsWith('isp.') && ISSUE[k.slice(4)]) return 'Record: ' + ISSUE[k.slice(4)].t; if (k.startsWith('iss.') && ISSUE[k.slice(4)]) return 'Salience: ' + ISSUE[k.slice(4)].t; };

export const lcTitle = t => /^(Saagarpur|Tungara|Kosi|Hanlong|Article|Konkan|Indrapur)/.test(t) ? t : t[0].toLowerCase() + t.slice(1);
export const MOD = {
  id: 'states', init, endSession, fx, label,
  stateMod: (G, st) => standing(G, st),
  matchVal, matchInfo, themeBonus, stateEvent,
  issueLine: (G, st) => `Voters here are angriest about ${issuesOf(G, st).slice(0, 2).map(x => `${lcTitle(x.I.t)} (${x.s})`).join(' and ')}.`
};
