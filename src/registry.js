// Plug-in registry. A module is an object with any of:
//  id, init(G)            - add its own state to G (must be idempotent: only set what is missing; also runs on load)
//  endSession(G, ctx)     - runs at the end of each session, before the newspaper is printed (ctx.before = {appr,gdp,inf})
//  startSession(G)        - runs after the turn advances
//  agenda(G) -> [scene]   - extra desk items for this session ({id, kind, title, place, ...}); mark done via G.done.push(id)
//  fx(G, key, value) -> true if it handled an effect key it owns (e.g. 'mil.morale')
//  label(key) -> string   - short label for an effect key it owns, for choice hints
//  kinds: {kind: Component}      - desk item renderers, props {G, sc, act, close}; override built-ins of the same kind
//  kindLabels: {kind: 'Label'}   - folder label on the desk
//  tabs: [{id, label, Comp, before}] - left-nav tabs, props {G, act, setScene}; same id overrides a built-in tab
//  phases: {phase: Component}    - full-screen phases (e.g. 'campaign', 'results'), props {G, act}
//  paper(G, paper)               - may edit the newspaper object after it is made
//  voice(G, sc) -> sc            - fresh words for a scripted scene as it opens (AI director)
//  herald(p) -> Promise|null    - AI headlines for a newspaper (AI director)
//  epilogue(G, lines, res)       - may push lines onto the ending's epilogue
//  election(G, out, campaign)    - may edit the general election result (outcome, note) after it is counted
//  endingEdit(G, res, e)         - may edit the ending {title, sub, lines}
//  topTag(G) -> {t, cls}         - a tag beside the session name in the top bar (first module to return one wins)
//  deskTop: Component            - rendered above the desk folders, props {G, open, act}
//  nationPanel: Component        - a section in the Nation tab's state column, props {G, act, st}
//  pollLine(G, st) -> string    - Neha's opening line for a state election (first non-empty wins)
//  mood(G, ui) -> string       - background music mood to force (see music.js MOODS); ui = {scene, vote, paper, tab}
//  seatPower(G, st) -> number    - seat formula exponent for projectLS (3 = first-past-the-post, ~1 = proportional); 0/undefined = no change
export const MODS = [];
export const register = m => { MODS.push(m); return m; };
