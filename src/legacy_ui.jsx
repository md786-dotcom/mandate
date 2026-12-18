// The Legacy tab: the five terms, this term's challenge, and the landmark project.
import { h } from 'preact';
import { register } from './registry.js';
import { TERM_LIMIT, ORD } from './world.js';
import { E, Bar } from './ui.jsx';
import * as T from './terms.js';
import * as I from './infra.js';

const TERMNAMES = { 1: 'The First Mandate', 2: 'The Second Mandate', 3: 'The Dry Years', 4: 'The Heirs', 5: 'The Last Mandate' };

function LegacyTab({ G }) {
  const t = G.term || 1, A = T.arc(G), tl = G.tl || {}, inf = G.infra || {}, p = inf.p;
  const P = p && I.PROJECTS[p.id];
  return <div class="pt-tab">
    <div class="pt-col">
      <div class="kicker">Five terms</div>
      <p class="small muted">The Constitution of Avanti allows a Prime Minister five terms. You are in your {ORD[t]}.</p>
      {[1, 2, 3, 4, 5].map(n => <div class={'lg-term' + (n === t ? ' on' : n < t ? ' past' : '')}><b>{n}. {TERMNAMES[n]}</b><span class="small muted">{2025 + 5 * n - 5} to {2030 + 5 * n - 5}</span></div>)}
      {A && <><div class="kicker" style="margin-top:1em">This term</div><p class="small">{A.sum}</p></>}
      {t === 3 && <div class="small">Water crisis <Bar v={tl.water} col="#b44" /> {Math.round(tl.water)}</div>}
      {t === 4 && <><div class="small">Jobs lost to machines <Bar v={tl.jobs} col="#b44" /> {Math.round(tl.jobs)}</div>
        <div class="kicker" style="margin-top:.6em">Who comes after you</div>
        {T.HEIRS.map(h2 => <div class="small">{E.charName(h2)} <Bar v={Math.max(0, tl.heir?.[h2] || 0)} /></div>)}</>}
      {t >= 4 && <div class="small" style="margin-top:.6em">Legacy <Bar v={tl.legacy} /> {Math.round(tl.legacy || 0)}</div>}
    </div>
    <div class="pt-col">
      <div class="kicker">Landmark project</div>
      {P ? <>
        <p><b>{P.n}</b></p><p class="small muted">{P.d}</p>
        {p.fin ? <>
          <div class="small">Built <Bar v={p.prog} /> {p.prog} per cent</div>
          <p class="small">Paid by: {I.FIN[p.fin].n.toLowerCase()}. Land: {I.LAND[p.land]?.n.toLowerCase() || 'not settled'}.</p>
          <p class="small">Spent so far {p.spent} lakh crore. About {I.costLeft(G)} lakh crore and {I.etaSessions(G)} sessions to go.</p>
        </> : <p class="small">The financing and the land are still to be decided on your desk.</p>}
      </> : <p class="small muted">No project under way. The Planning Commission brings its proposals early in each term.</p>}
      {(inf.built || []).length > 0 && <><div class="kicker" style="margin-top:1em">Built</div>{inf.built.map(b => <p class="small">{I.PROJECTS[b.id].n}, opened in session {b.t}</p>)}</>}
      {G.rbi && <><div class="kicker" style="margin-top:1em">Promises to the Reserve Bank</div>
        <p class="small">Kept {G.rbi.kept}, broken {G.rbi.broken}.{G.rbi.prom.filter(x => !x.res).map(x => ` Open: a deficit of ${x.target}% by session ${x.due}.`).join('')}</p></>}
    </div>
  </div>;
}
register({ id: 'legacy_ui', tabs: [{ id: 'legacy', label: 'Legacy', Comp: LegacyTab, before: 'herald' }] });
