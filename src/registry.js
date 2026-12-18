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
//  storyLink: Component          - rendered under each newspaper story, props {p, it, lead}
//  epilogue(G, lines, res)       - may push lines onto the ending's epilogue
export const MODS = [];
export const register = m => { MODS.push(m); return m; };
