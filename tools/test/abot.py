import asyncio, os, sys, json, random
from playwright.async_api import async_playwright
# Unified bot: abot.py outdir seed policy(good|bad|mix|emerg|reform|hawk) [shots]
# env FORCEWAR=<turn>[:hl|mh] starts a war at that turn (via __act) so the war screens get driven
# env AIMOCK=1 (default) routes /api/ai to a mock; AIMOCK=0 leaves it to the static server (no endpoint -> local fallback)
out=sys.argv[1]; seed=int(sys.argv[2]); pol=sys.argv[3]; SHOTS=len(sys.argv)>4
rnd=random.Random(seed)
REACT=[0,0]  # memo reply notes, dialogue clicks with reactions on screen
WT=[0]; WORLD=[0,0]  # world tab: last visit turn; [actions, summits]
GOOD=pol in ('good','reform')
XP={'reform':'good','hawk':'mix'}.get(pol,pol)
HAWK=('Strike first','Strike','Mobilise','Take the ridge','Shoot down','Raze','Return fire','next shell','We stay','No arbitration','Tell him Avanti','Not while','Avanti will decide','Demand him back','censors','Every inch','Escort')
WARS={'councils':0,'reports':0,'dip':0}  # election screens: reform plays like good
async def vis(pg,sel):
    l=pg.locator(sel); return await l.count()>0 and await l.first.is_visible()

import re as _re
async def btn(pg,name,exact=False):
    b=pg.get_by_role('button',name=name,exact=exact)
    if await b.count():
        for i in range(await b.count()):
            x=b.nth(i)
            try:
                if await x.is_visible() and await x.is_enabled(): await x.click(timeout=15000); return True
            except Exception as e: print('BTNFAIL',name,str(e)[:80]); return False  # re-rendered under us: the loop comes back
    return False
async def enabled(loc):
    return [x for x in await loc.all() if await x.is_enabled()]
async def effv(x):
    t=await x.inner_text(); m=_re.findall(r'([+\u2212\u00b1])([\d.]+) pts',t)
    if not m: return 0
    s,v=m[-1]; return (-1 if s=='\u2212' else 1)*float(v)
NEXTS=[0]
STCF_SEEN=set()  # state counts already logged with their no-issue-matching counterfactual
PRS=[0]
async def ex(pg,pol,rnd,out,G):
    """drive the elections module screens; True if it acted"""
    if await vis(pg,'.ex-memo'):
        for blk in await pg.locator('.ex-pn').all():
            ch=await enabled(blk.locator('.mchoice'))
            await ch[0 if pol=='good' else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))].click()
        if not await btn(pg,'Send the instructions'):
            for blk in await pg.locator('.ex-pn').all(): await blk.locator('.mchoice').last.click()
            await btn(pg,'Send the instructions')
        return True
    if not await vis(pg,'.ex-scene'): return False
    if pol=='emerg' and await btn(pg,'Extend the Emergency. Postpone the election.'): return True
    for n in ['Open the campaign file','On to the campaign','Open the war room','Begin counting','Counting day','Back to the campaign','Next ticket row','To the war chest','See the polls','The verdict']:
        if await btn(pg,n): NEXTS[0]=0; return True
    # counting day: reveal a few results one by one, then skip to the end
    if await vis(pg,'.cn-main'):
        cf=await pg.evaluate("()=>window.__STcf&&__STcf(__G)")
        if cf and (cf['st'],cf['t']) not in STCF_SEEN:
            STCF_SEEN.add((cf['st'],cf['t'])); print('STCF',json.dumps(cf))
        if NEXTS[0]<4 and await btn(pg,'Next result'): NEXTS[0]+=1; return True
        if await btn(pg,'Skip to the end'): return True
    head=(await pg.locator('.ex-scene h2').first.inner_text()).strip()
    if await vis(pg,'.resultsgo'):
        print('GENERAL',G and G['t'],head,await pg.evaluate("()=>JSON.stringify({tot:__G.final.tot,gov:__G.final.gov,out:__G.final.outcome,snap:__G.final.snap,term:__G.term,appr:__E.approval(__G)})"))
        await pg.screenshot(path=f'{out}/general_t{G and G["t"]}.png'); await pg.locator('.resultsgo').click(); return True
    if await vis(pg,'.ex-cands'):
        o=await enabled(pg.locator('.ex-cands .ex-opt')); await o[0 if pol=='good' else rnd.randrange(len(o))].click()
        await btn(pg,'Name the candidate') or await btn(pg,'Campaign on my own name'); return True
    if head=='What is this election about?':
        o=await enabled(pg.locator('.ex-opts .ex-opt')); vals=[await effv(x) for x in o]
        idx=sorted(range(len(o)),key=lambda i:vals[i],reverse=(pol!='bad'))[:2] if pol!='mix' else rnd.sample(range(len(o)),2)
        for i in idx: await o[i].click()
        await btn(pg,'Print the posters'); return True
    if head.startswith('Your days'):
        segs=pg.locator('.ex-seg')
        for k in range(2):
            o=segs.nth(k).locator('.ex-opt'); n=await o.count()
            want=2 if pol=='good' else (0 if pol=='bad' else rnd.randrange(3))
            for j in range(want,-1,-1):
                if await o.nth(j).is_enabled(): await o.nth(j).click(); break
        await btn(pg,'Commit'); return True
    if head=='Nobody has a majority':
        for x in await enabled(pg.locator('.ex-opts .ex-opt')): await x.click()
        for i in range(30):
            pl=pg.locator('.ex-step .btn').nth(1)
            if await pl.count() and await pl.is_enabled(): await pl.click()
            else: break
            t=await pg.locator('.ex-tl').inner_text()
            if await pg.locator('.ex-foot .btn.primary').is_enabled(): break
        if not await btn(pg,_re.compile('^Stake a claim')): await btn(pg,_re.compile('^Concede'))
        return True
    if head.startswith('JPP and allies:'):
        if pol!='bad':
            for x in await enabled(pg.locator('.ex-opts .ex-opt')): await x.click()
            for i in range(25):
                pl=pg.locator('.ex-step .btn').nth(1)
                if await pg.locator('.ex-foot .btn.primary').is_enabled(): break
                if await pl.count() and await pl.is_enabled(): await pl.click()
                else: break
        if not await btn(pg,_re.compile('^Claim a majority')): await btn(pg,'Concede to Shekhawat')
        return True
    if await btn(pg,'Back to the desk'): return True
    if head.startswith('Seat-sharing with'):
        o=await enabled(pg.locator('.ex-opts .ex-opt'))
        await o[0 if pol=='good' else (len(o)-1 if pol=='bad' else rnd.randrange(len(o)))].click(); return True
    if head=='Seat-sharing talks':
        tabs=pg.locator('.ex-tab'); n=await tabs.count()
        for k in range(n):
            await tabs.nth(k).click()
            o=await enabled(pg.locator('.ex-opts .ex-opt'))
            if o: await o[0 if pol=='good' else (len(o)-1 if pol=='bad' else rnd.randrange(len(o)))].click()
        await btn(pg,'Announce the alliance'); return True
    if head.startswith('Choose') and 'promises' in head:
        k=int(head.split()[1]); o=await enabled(pg.locator('.ex-opts .ex-opt')); vals=[await effv(x) for x in o]
        idx=sorted(range(len(o)),key=lambda i:vals[i],reverse=(pol!='bad'))[:k] if pol!='mix' else rnd.sample(range(len(o)),k)
        for i in idx: await pg.locator('.ex-opts .ex-opt').nth(i).click()
        await btn(pg,'Release the manifesto'); return True
    if head=='Who pays for the campaign?':
        o=pg.locator('.ex-opts .ex-opt'); pick={'good':[0,2],'bad':[4,5],'mix':rnd.sample(range(6),2)}.get(pol,[0,3])
        for i in pick: await o.nth(i).click()
        await btn(pg,'Close the books'); return True
    if await vis(pg,'.ex-meths'):
        if pol!='bad':
            for k in range(2):
                o=await enabled(pg.locator('.ex-meths .ex-opt'))
                if not o: break
                vals=[await effv(x) for x in o]; await o[max(range(len(o)),key=lambda i:vals[i]) if pol=='good' else rnd.randrange(len(o))].click()
        th=await enabled(pg.locator('.ex-themes .ex-opt'))
        if th:
            vals=[await effv(x) for x in th]
            i=max(range(len(th)),key=lambda i:vals[i]) if pol=='good' else (min(range(len(th)),key=lambda i:vals[i]) if pol=='bad' else rnd.randrange(len(th)))
            await th[i].click()
        await btn(pg,_re.compile('^Phase \\d+: polling day')); return True
    for n in [_re.compile('^On to phase'),'To the television debate','Polls close']:
        if await btn(pg,n): return True
    ch=await enabled(pg.locator('.ex-scene .choice'))
    if ch:
        await ch[0 if pol=='good' else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))].click(); return True
    for n in ['Polling day']:
        if await btn(pg,n): return True
    print('STUCK ex',head); await pg.screenshot(path=f'{out}/stuckex.png'); return None
REFORM_ORDER=['pr','recall','fed','rs','jud','pres','ovr','sec']
AVOID=('Draft the proclamation','Suspend the hearing','Extend the Emergency')
async def best(ch,txts):
    """good play: the choice whose hint chips are most favourable; never the authoritarian ones"""
    sc=[]
    for i,c in enumerate(ch):
        up=await c.locator('.hint.up').count(); dn=await c.locator('.hint.down').count()
        v=up-dn-(0.6 if 'political capital' in txts[i] else 0)-(9 if any(a in txts[i] for a in AVOID) else 0)
        sc.append((v,-i))
    return -max(sc)[1]
async def btn_ok(pg,name):
    b=pg.get_by_role('button',name=name)
    return await b.count() and await b.first.is_visible() and await b.first.is_enabled()
async def rf_sheet(pg,pol,rnd,out,step):
    S=pg.locator('.rfsheet').first
    for name in ['Back to the desk']:
        if await btn_ok(pg,name): await pg.get_by_role('button',name=name).first.click(); return True
    if await btn_ok(pg,'Back to the drafting table'):
        fails=await pg.evaluate("()=>__G.rf.act?__G.rf.act.fails||0:0")
        await pg.get_by_role('button',name='Let it die' if fails>=2 else 'Back to the drafting table').first.click(); return True
    prim=pg.locator('.rffoot .btn.primary')
    if await vis(pg,'.rfchairs'):
        cs=pg.locator('.rfchair'); n=await cs.count()
        await cs.nth(rnd.randrange(n) if pol=='mix' else 2 if pol=='reform' else 0).click(); await prim.click(); return True
    if await vis(pg,'.rfdraft'):
        cls=pg.locator('.rfclause'); n=await cls.count()
        for i in range(n):
            o=cls.nth(i).locator('.mchoice'); k=await o.count()
            j=rnd.randrange(k) if pol=='mix' else 0
            await o.nth(j).click()
        if SHOTS: await pg.screenshot(path=f'{out}/rf_draft{step}.png')
        await prim.click(); return True
    if await vis(pg,'.rfstates'):
        for _ in range(8):
            ok=await pg.evaluate("()=>document.querySelector('.rfcount .good')!==null")
            if ok: break
            bs=[b for b in await pg.locator('.rfst .btn').all() if await b.is_enabled()]
            tr=await pg.evaluate("()=>__G.m.treas")
            bs=[b for b in bs if tr>0.5 or 'Favour' in (await b.inner_text())]
            if not bs: break
            await bs[0].click(); await pg.wait_for_timeout(40)
        if SHOTS: await pg.screenshot(path=f'{out}/rf_states{step}.png')
        await prim.click(); return True
    if await vis(pg,'.rfsheet.vote'):
        if not await prim.is_enabled():
            await pg.get_by_role('button',name='Let it rest a session').click(); return True
        if await btn_ok(pg,'Three-line whip (1)') and await pg.evaluate("()=>__G.m.pc")>=2: await pg.get_by_role('button',name='Three-line whip (1)').click()
        for _ in range(10):
            txt=await pg.locator('.rfsheet .tally').all_inner_texts()
            if all('Carried' in t or 'Abolished' in t for t in txt): break
            pc=await pg.evaluate("()=>__G.m.pc"); tr=await pg.evaluate("()=>__G.m.treas")
            rows=pg.locator('.rfsheet tbody tr'); done=False
            for i in range(await rows.count()):
                r=rows.nth(i); t=await r.inner_text()
                if 'For' in t.split('\t')[3:4] or 'JPP' in t: continue
                bs=r.locator('.btn')
                if await bs.count()>1 and tr>1.0: await bs.nth(1).click(); done=True; break
                if await bs.count() and pc>=4 and await bs.first.is_enabled(): await bs.first.click(); done=True; break
            if not done: break
            await pg.wait_for_timeout(40)
        if SHOTS: await pg.screenshot(path=f'{out}/rf_vote{step}.png')
        if not await prim.is_enabled(): await pg.get_by_role('button',name='Let it rest a session').click(); return True
        await prim.click(); return True
    if await vis(pg,'.rfsheet .mchoices') and await btn_ok(pg,'Hold the referendum'):
        for mc in await pg.locator('.rfsheet .mchoice').all():
            if await mc.is_enabled(): await mc.click(); await pg.wait_for_timeout(30)
        await prim.click(); return True
    if await btn_ok(pg,'Announce it'):
        await pg.get_by_role('button',name='Announce it').click(); return True
    print('STUCK rfsheet', (await S.inner_text())[:200]); await pg.screenshot(path=f'{out}/stuckrf{step}.png'); return False

async def try_propose(pg,pol):
    st=await pg.evaluate("""()=>{const R=__G.rf;if(!R||R.act)return null;return {pc:__G.m.pc,t:__G.turn,passed:R.passed.map(p=>p.id)}}""")
    if not st or st['pc']<(4 if pol=='reform' else 6) or st['t']>13: return False
    await pg.locator('.nav button',has_text='Constitution').click(); await pg.wait_for_timeout(60)
    items=pg.locator('.rfitem')
    for i in range(await items.count()):
        it=items.nth(i); t=await it.inner_text()
        if 'AVAILABLE' in t.upper():
            await it.click(); await pg.wait_for_timeout(40)
            if await btn_ok(pg,'Propose'):
                await pg.get_by_role('button',name='Propose').click(); await pg.wait_for_timeout(40)
                await pg.get_by_role('button',name='Announce it').click(); await pg.wait_for_timeout(40)
                print('PROPOSED', t.split('\n')[0]); return True
    return False

async def parl_sheet(pg,pol,rnd,out,step):
    """new bill flow: lobbying meetings, the division, Rajya Sabha, states, court, result"""
    if await vis(pg,'.pv-meet'):
        if await btn(pg,'Continue'): return True
        if await btn(pg,'Leave the room'): return True
        ch=[c for c in await pg.locator('.pv-meet .choice').all() if await c.is_enabled()]
        txt=[await c.inner_text() for c in ch]
        pick=None
        if pol=='bad': pick=len(ch)-1 if rnd.random()<0.5 else [i for i,t in enumerate(txt) if 'Lean on' in t or 'Threaten' in t][:1] or None
        elif pol=='mix': pick=rnd.randrange(len(ch))
        else:
            for key in ['Accept the trade','Appeal to principle']:
                ix=[i for i,t in enumerate(txt) if key in t]
                if ix: pick=ix[0]; break
        if isinstance(pick,list): pick=pick[0]
        if pick is None: pick=0
        if SHOTS: await pg.screenshot(path=f'{out}/pv_meet{step}.png')
        await ch[pick].click(); return True
    if await vis(pg,'.pv-lobby'):
        pc=await pg.evaluate("()=>__G.m.pc")
        left=int((await pg.locator('.pv-meta b').first.inner_text()).strip())
        if pol!='bad' and left>1 and pc>=4:
            ms=[b for b in await pg.locator('.pv-row .btn',has_text='Meet').all() if await b.is_enabled()]
            und=[]
            for b in ms:
                row=b.locator('xpath=../..')
                t=await row.inner_text()
                if 'Undecided' in t or 'abstain' in t: und.append(b)
            pool=und or (ms if pol=='mix' else [])
            if pool: await pool[0 if pol!='mix' else rnd.randrange(len(pool))].click(); return True
        if pc>=3 and await btn_ok(pg,'Three-line whip (1)'): await pg.get_by_role('button',name='Three-line whip (1)').click(); return True
        if SHOTS: await pg.screenshot(path=f'{out}/pv_lobby{step}.png')
        if await btn(pg,'Call the division'): return True
        await btn(pg,'Withdraw'); return True
    if await vis(pg,'.pv-div'):
        if await btn(pg,'Skip'): return True
        if await btn(pg,'Continue'): return True
        await pg.wait_for_timeout(300); return True
    if await vis(pg,'.pv-jointask'):
        if pol!='bad' and await btn(pg,'Joint sitting (2 capital)'): return True
        await btn(pg,'Let it die'); return True
    if await vis(pg,'.pv-done'):
        if SHOTS: await pg.screenshot(path=f'{out}/pv_done{step}.png')
        if not await btn(pg,'Back to Parliament'): await btn(pg,'Back to the budget')
        return True
    if await vis(pg,'.pv-states') and await btn(pg,'Skip'): return True
    pb=pg.locator('.pv-card .btn.primary')
    if await pb.count() and await pb.first.is_enabled(): await pb.first.click(); return True
    await pg.wait_for_timeout(300); return True

NCSEEN=[]
async def nc_sheet(pg,pol,rnd,out,step):
    """no-confidence motion: notice, whip's count, meetings, debate, reply, division, verdict"""
    S='.sheet.nc'
    if SHOTS:
        st=await pg.evaluate("()=>__G.nc&&__G.nc.cur&&__G.nc.cur.stage")
        if st and st not in NCSEEN: NCSEEN.append(st); await pg.screenshot(path=f'{out}/nc_{st}.png')
    if await vis(pg,S+' .pv-meet'):
        if await btn(pg,'Skip'): return True
        c=pg.locator(S+' .choice.cont')
        if await c.count() and await c.first.is_visible(): await c.first.click(); return True
        ch=[x for x in await pg.locator(S+' .choice').all() if await x.is_enabled()]
        if not ch: return False
        txt=[await x.inner_text() for x in ch]
        if pol=='bad': i=len(ch)-1
        elif pol=='mix': i=rnd.randrange(len(ch))
        else:
            ix=[j for j,t in enumerate(txt) if 'Agreed' in t or 'Admit it' in t] or [j for j,t in enumerate(txt) if 'Likely to help' in t] or [0]
            i=ix[0]
        await ch[i].click(); return True
    if await vis(pg,S+' .nc-board'):
        pc=await pg.evaluate("()=>__G.m.pc"); left=await pg.evaluate("()=>__G.nc.cur.moves")
        if await vis(pg,S+' .nc-flash'): await pg.locator(S+' .nc-flash .btn').click(); return True
        if pol!='bad' and left>0:
            rows=await pg.locator(S+' .nc-row').all()
            for r in rows:
                t=await r.inner_text()
                if ('Wavering' in t or 'Leans against' in t or (pol=='mix' and rnd.random()<0.3)):
                    b=[x for x in await r.locator('.btn').all() if await x.is_enabled()]
                    if b and (pc>=2 or 'Grants' in await b[0].inner_text()): await b[0].click(); return True
            if pol=='mix' and rnd.random()<0.5:
                b=[x for x in await pg.locator(S+' .nc-acts .btn').all() if await x.is_enabled()]
                if b: await b[rnd.randrange(len(b))].click(); return True
        await btn(pg,'To the debate'); return True
    if await vis(pg,S+' .nc-reply'):
        ts=pg.locator(S+' .nc-reply .nc-col').nth(0).locator('.mchoice'); ps=pg.locator(S+' .nc-pts .mchoice')
        await ts.nth(rnd.randrange(await ts.count()) if pol=='mix' else 2 if pol=='good' else 0).click()
        n=await ps.count(); pick=rnd.sample(range(n),2+(rnd.random()<0.5)) if pol=='mix' else [2,5] if pol=='good' else [0,4]
        for j in pick: await ps.nth(j).click()
        await btn(pg,'Deliver the reply'); return True
    if await vis(pg,S+' .nc-swing'):
        if await btn(pg,'Continue'): return True
        await btn(pg,'Call the division'); return True
    if await vis(pg,S+' .pv-div'):
        if await btn(pg,'Skip'): return True
        if await btn(pg,'The verdict'): return True
        await pg.wait_for_timeout(300); return True
    if await vis(pg,S+' .nc-res'):
        ms=[x for x in await pg.locator(S+' .nc-dec .mchoice').all() if await x.is_enabled()]
        print('NC', await pg.evaluate("()=>JSON.stringify({t:__G.turn,cause:__G.nc.cur.cause,self:__G.nc.cur.self,tally:[__G.nc.cur.tally.g,__G.nc.cur.tally.o,__G.nc.cur.tally.a],out:__G.nc.cur.out.res})"))
        if ms: await ms[0 if pol!='bad' else len(ms)-1 if pol=='bad' and rnd.random()<0.3 else 0].click(); return True
        await pg.locator(S+' .nc-dec .btn').first.click(); return True
    if await vis(pg,S+' .nc-pres'):
        await pg.locator(S+' .nc-pres .btn').first.click(); return True
    b=pg.locator(S+' .btn.primary')
    if await b.count() and await b.first.is_enabled(): await b.first.click(); return True
    return False
TAXL=('Income tax','Corporate tax','GST','Fuel excise','Market borrowing')
BUDSEEN=set()
BUDFAST={}
async def bud(pg,pol,rnd,out,G):
    """the Union Budget session (budget_ui.jsx): survey, consultations, draft, cabinet, speech, markets, Finance Bill"""
    if not await vis(pg,'.bsx'): return False
    if await vis(pg,'.sheet.pv'): await parl_sheet(pg,pol,rnd,out,0); return True
    st=await pg.evaluate("()=>__G.econ.bs&&(__G.econ.bs.vote?'voted':__G.econ.bs.step)")
    key=f"{G['t'] if G else 0}:{st}"
    if SHOTS and key not in BUDSEEN: BUDSEEN.add(key); await pg.wait_for_timeout(250); await pg.screenshot(path=f"{out}/bud{G['t']:02d}_{st}.png")
    if await vis(pg,'.bsx .bs-talk'):  # a meeting, the cabinet, or the speech
        ch=[c for c in await pg.locator('.bsx .choice:not(.cont)').all() if await c.is_enabled()]
        if ch:
            txt=[await c.inner_text() for c in ch]
            if st=='cabinet': i=0 if GOOD else (len(ch)-2 if pol=='bad' else rnd.randrange(len(ch)-1))  # never loop back to the draft forever
            elif st=='consult': i=0 if GOOD else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))
            else: i=0 if GOOD else rnd.randrange(len(ch))
            await ch[i].click(); return True
        if st=='speech' and pol=='bad' and await btn(pg,'Skip the speech'): return True
        c=pg.locator('.bsx .choice.cont')
        if await c.count():
            if await vis(pg,'.bsx .log p.re'): REACT[1]+=1
            await c.first.click(); await pg.wait_for_timeout(30); return True
        await pg.wait_for_timeout(200); return True
    if st=='open':
        t0=G['t'] if G else 0
        if t0 not in BUDFAST: BUDFAST[t0]=pol=='bad' or (pol=='mix' and rnd.random()<0.3)  # decide once per budget, not once per poll
        if BUDFAST[t0]:
            await btn(pg,"Fast track: accept the Finance Ministry's draft"); return True
        await btn(pg,'Begin: the Economic Survey'); return True
    if st=='survey':
        if await btn(pg,'To the consultations'): return True
        if await vis(pg,'.bs-re'): await pg.locator('.bs-re').first.click(); await pg.wait_for_timeout(120); return True
        o=pg.locator('.bs-opt'); await o.nth(1 if GOOD else rnd.randrange(await o.count())).click(); return True
    if st=='consult':
        cards=[c for c in await pg.locator('.bs-card').all() if await c.is_enabled()]
        if cards:
            pref=['The Farmers','The State Finance Ministers','The Reserve Bank','The Trade Unions'] if GOOD else []
            for p0 in pref:
                for c in cards:
                    if p0 in await c.inner_text(): await c.click(); return True
            await cards[rnd.randrange(len(cards))].click(); return True
        if not await btn(pg,'To the drafting table'): await btn(pg,'Skip the consultations')
        return True
    if st=='draft':
        tab=[None]
        async def row(lbl):
            want='Taxes and borrowing' if lbl in TAXL else 'Spending'
            if tab[0]!=want: await pg.locator('.bsx .seg button',has_text=want).first.click(); tab[0]=want
            return pg.locator('.bsx .brow',has_text=lbl).first
        async def dclick(lbl,k):
            r=await row(lbl)
            if await r.count(): await r.locator('button').nth(k).click()
        dpct=lambda t: float(_re.search(r'Deficit\s*([\d.]+)%',t).group(1))
        cur=lambda: pg.locator('.bsx .bsum').first.inner_text()
        if GOOD:
            await pg.locator('.bsx .seg button',has_text='Schemes').first.click()
            for nm0 in ['freight corridor','medical colleges']:
                it=pg.locator('.bs-item',has_text=nm0)
                if await it.count() and await it.first.is_enabled() and 'on' not in (await it.first.get_attribute('class')): await it.first.click()
            d0=dpct(await cur())
            if d0<4.5:
                for lbl in ['Infrastructure','Health and Education']: await dclick(lbl,1)
            for lbl,k in [('Industrial incentives',0),('Corporate tax',1),('Income tax',1),('GST',1),('Police and Security',0),('Food and fertiliser',0),('Welfare and pensions',0),('Fuel excise',1),('Corporate tax',1),('Income tax',1),('Infrastructure',0),('Health and Education',0)]:
                if dpct(await cur())<=4.5: break
                await dclick(lbl,k)
            for _ in range(3):
                r=await row('Defence')
                if '\u2212' in await r.inner_text(): await r.locator('button').nth(1).click()
                else: break
            await btn(pg,'Borrow to cover')
        elif pol=='bad':
            for lbl,k in [('Welfare and pensions',1),('Food and fertiliser',1),('Income tax',0),('GST',0),('Market borrowing',1)]: await dclick(lbl,k)
        else:
            for _ in range(4):
                lbl=rnd.choice(['Defence','Welfare and pensions','Infrastructure','Agriculture','Income tax','GST','Corporate tax','Market borrowing'])
                await dclick(lbl,rnd.randrange(2))
            await pg.locator('.bsx .seg button',has_text='Schemes').first.click()
            its=[x for x in await pg.locator('.bs-item').all() if await x.is_enabled()]
            if its: await its[rnd.randrange(len(its))].click()
        print('BUDGET', G['t'], (await cur()).replace('\n',' ')[:160])
        await btn(pg,'Send it to the Cabinet'); return True
    if st=='market':
        await btn(pg,'Skip to the close'); await pg.wait_for_timeout(60)
        if not await btn(pg,'To the Finance Bill'): await btn(pg,'The markets open')
        return True
    if st=='vote':
        await btn(pg,'Move the Finance Bill'); return True
    if st in ('voted','done'):
        print('BUDGETDONE', G['t'], await pg.evaluate("()=>JSON.stringify({id:__G.econ.bs.id,def:__G.econ.bs.defPct,vote:__G.econ.bs.vote,met:__G.econ.bs.met,heads:__G.econ.bs.draft.heads,cab:__G.econ.bs.cab,heckle:__G.econ.bs.heckle})"))
        if not await btn(pg,'Back to the desk'): await btn(pg,'Close')
        return True
    await pg.wait_for_timeout(200); return True
ACC=[0]
async def acc_sheet(pg,pol,rnd,out,step):
    """the Himavat Accord: back channel, ceasefire, talks, framework, ratification, implementation"""
    key=await pg.evaluate("()=>{const s=document.querySelector('.acc');return s?[...s.classList].join(' '):''}")
    if SHOTS and ACC[0]<40:
        ACC[0]+=1; await pg.screenshot(path=f'{out}/acc{ACC[0]:02d}_{key.split()[-1]}.png')
    if await vis(pg,'.acc .pv-div'):
        if await btn(pg,'Skip'): return True
        if await btn(pg,'Continue'): return True
        await pg.wait_for_timeout(300); return True
    c=pg.locator('.acc .acc-cont')
    if await c.count() and await c.first.is_visible() and await c.first.is_enabled(): await c.first.click(); return True
    def pickix(n,bots):
        if pol=='bad': return bots.index('i') if 'i' in bots else n-1
        if pol=='mix': return rnd.randrange(n)
        return bots.index('p') if 'p' in bots else 0
    go=pg.locator('.acc .acc-go'); rest=pg.locator('.acc .acc-rest')
    if 'accsteps' in key:
        o=await enabled(pg.locator('.acc .accopts .accopt'))
        if o:
            bots=[await x.get_attribute('data-bot') or '' for x in o]
            await o[pickix(len(o),bots)].click(); return True
        if await btn(pg,'Next'): return True
    if 'acccease' in key:
        for g in await pg.locator('.acc .acc-grp').all():
            o=await enabled(g.locator('.accopt'))
            if not o: continue
            bots=[await x.get_attribute('data-bot') or '' for x in o]
            await o[pickix(len(o),bots) if pol!='bad' else 0].click()
        if await go.is_enabled(): await go.click(); return True
    if 'acctalks' in key:
        if pol!='bad' and await go.is_enabled(): await go.click(); return True
        o=pg.locator('.acc .accopt[class*=pos-]')
        en=await enabled(o)
        if en:
            if pol=='bad': want='hold'
            elif pol=='mix': want=rnd.choice(['concede','comp','hold'])
            else:
                od=await pg.locator('.acc .accopt.pos-comp .accodds').first.inner_text()
                m=_re.search(r'(\d+)%',od); want='comp' if m and int(m.group(1))>=45 else 'concede'
            x=pg.locator(f'.acc .accopt.pos-{want}')
            if await x.count() and await x.first.is_enabled(): await x.first.click(); return True
            await en[0].click(); return True
        # the selected issue is agreed: pick an open one
        iss=[x for x in await pg.locator('.acc .acciss:not(.agreed)').all() if await x.is_enabled()]
        if iss and not await vis(pg,'.acc .accopt[class*=pos-]:disabled'): await iss[0].click(); return True
        if await rest.count(): await rest.click(); return True
    if 'accframe' in key:
        if pol=='good':
            for w in await enabled(pg.locator('.acc .acc-win')): await w.click(); return True
        if await go.is_enabled() and pol!='bad': await go.click(); return True
        if pol=='bad' and await btn(pg,'Back to the table'): return True
        await rest.click(); return True
    if 'accparl' in key:
        if pol!='bad':
            w=pg.locator('.acc .acc-whip')
            if await w.count() and await w.first.is_enabled(): await w.first.click(); return True
            if pol=='good' and await pg.evaluate("()=>__G.m.pc")>=6:
                f=await enabled(pg.locator('.acc .acc-fav'))
                if f: await f[0].click(); return True
        if await go.count() and await go.is_enabled(): await go.click(); return True
        if await rest.count(): await rest.click(); return True
    if 'acchim' in key:
        r=pg.locator('.acc .routes .accopt')
        if await r.count():
            bots=[await x.get_attribute('data-bot') or '' for x in await r.all()]
            await r.nth(pickix(await r.count(),bots) if pol!='bad' else 0).click()
            if pol=='good':
                for b in await enabled(pg.locator('.acc .accside .accopt')): await b.click()
        if await go.is_enabled(): await go.click(); return True
    if 'accimpl' in key:
        for st in await pg.locator('.acc .accstep').all():
            o=st.locator('.accopt')
            want={'good':'phased','bad':'delay'}.get(pol) or rnd.choice(['full','phased','phased','delay'])
            await st.locator(f'.accopt[data-bot={want}]').first.click()
        if await go.is_enabled(): await go.click(); return True
    if await rest.count() and await rest.first.is_enabled(): await rest.first.click(); return True
    print('STUCK acc',key,(await pg.locator('.acc').first.inner_text())[:300]); await pg.screenshot(path=f'{out}/stuckacc{step}.png'); return False

async def main():
    os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':int(os.environ.get('W',844)),'height':int(os.environ.get('H',390))})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and 'status of 50' not in m.text and errs.append(m.text[:200]))
        aistat={'ev':0,'bad':0,'err':0,'art':0}
        if os.environ.get('AIMOCK','1')!='0':
            async def aihandle(route):
                body=json.loads(route.request.post_data or '{}'); c=body.get('ctx',{}); t=c.get('turn',0)
                if body.get('kind')=='article':
                    aistat['art']+=1
                    await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':{'byline':'By Meera Pillai, Indrapur','kicker':'Politics','paras':['INDRAPUR. Mock paragraph one about '+c.get('h','')+', long enough to count as a paragraph.','Mock paragraph two with a quote from Shekhawat, who was unimpressed by any of it.','Mock paragraph three on what happens next in Parliament.']}})); return
                aistat['ev']+=1
                await asyncio.sleep(rnd.uniform(0.2,2.0))
                if t%5==4: aistat['err']+=1; await route.fulfill(status=500,body='{}'); return
                if t%4==3: aistat['bad']+=1; await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':{'title':'Broken','lines':[{'sp':'neha','text':'only one line'}],'choices':'nope'}})); return
                ev={'title':f'Mock situation {t}','place':'Indrapur','bg':['office','street','court','press','night'][t%5],'lines':[{'sp':None,'text':f'Session {c.get("session")}, topic {c.get("topic")}.'},{'sp':'neha','text':'Sir, something has come up.'},{'sp':'xyz','text':'Unknown speaker line.'},{'sp':'fin','text':'The numbers are not good.'},{'sp':'dubey','text':'Be careful, Arvind-ji.'}],
                    'choices':[{'text':'Option A','fx':'farm+3 old-2 pc-1 +mock_a','h':f'Mock headline A {t}','l':'Lede A.','re':[{'sp':'neha','text':'Mock reaction from Neha.'},{'sp':None,'text':'Mock narration.'}]},{'text':'Option B','fx':'biz+2 treas-0.3 junk+4','h':f'Mock headline B {t}','l':'Lede B.'},{'text':'Option C','fx':'stab+1','h':'','l':''}]}
                await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':ev}))
            await pg.route('**/api/ai',aihandle)
        await pg.goto(os.environ.get('URL','http://localhost:8770/')); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button',name='New game').click(); await pg.wait_for_timeout(300)
        seen=[]; n=0; lastturn=0; same=0; deft=0; rows=[]; stuck=False
        for step in range(9000):
            G=await pg.evaluate("()=>window.__G&&{t:__G.turn,ph:__G.phase,pc:__G.m.pc,slots:__G.slots,over:__G.over,term:__G.term,media:window.__media}")
            if G and G['t']==lastturn:
                same+=1
                if same>300:
                    print('LOOP', await pg.evaluate("()=>JSON.stringify({ph:__G.phase,h:[...document.querySelectorAll('h2')].map(x=>x.innerText).slice(0,3),p:__E.pending(__G).map(s=>s.id)})")); await pg.screenshot(path=f'{out}/loop.png'); stuck=True; break
            else: same=0
            if G and G['t']!=lastturn:
                lastturn=G['t']
                st=await pg.evaluate("""()=>{const e=__G.econ,h=e&&e.hist[e.hist.length-1];return {term:__G.term,t:__G.turn,appr:__E.approval(__G),seats:__E.govSeats(__G),funds:__G.el&&__G.el.funds,treas:__G.m.treas,gdp:__G.m.gdp,inf:__G.m.inf,u:__G.m.unemp,pc:__G.m.pc,stab:Math.round(__G.m.stab),
                  debt:h&&h.debt,def:h&&h.def,rating:e&&e.rating,trust:__G.trust,fac:__G.fac,laws:__G.laws.length,am:__G.amends.length,
                  mil:__G.mil&&{hl:Math.round(__G.mil.thr.hl),mh:Math.round(__G.mil.thr.mh),ins:Math.round(__G.mil.ins),civ:Math.round(__G.mil.civ),coup:__G.mil.coup},
                  rf:__G.rf&&{act:__G.rf.act&&(__G.rf.act.id+':'+__G.rf.act.stage),passed:__G.rf.passed.map(p=>p.id)},natJ:window.__X&&Math.round(__X.natShares(__G).jpp*10)/10,proj:window.__X&&__X.allySeats(__G,__X.lsModel(__G,{nat:__X.OPP_PUSH}).tot),stB:Math.round(Object.values(__G.stBonus).reduce((a,b)=>a+b,0)),blocs:Object.values(__G.blocs).map(Math.round).join('/'),gov:Object.values(__G.gov).filter(p=>p==='jpp').length,fis:e&&e.last,lawsp:(e&&Math.round(Object.values(__G.econ.last||{}).length)),bud:JSON.stringify(__G.budget),tax:e&&JSON.stringify(e.tax),bw:e&&e.borrow}}""")
                rows.append(st); print('TURN',json.dumps(st))
                if SHOTS: await pg.screenshot(path=f'{out}/t{G["t"]:02d}.png')
            if os.environ.get('T1') and G and G.get('term')==2: print('T1 stop'); break
            if await vis(pg,'.epanel'):
                txt=await pg.locator('.epanel').inner_text(); print('ENDING\n'+txt[:1200]); await pg.screenshot(path=f'{out}/ending.png'); break
            if await vis(pg,'.reactpop'):  # reactions after a one-step choice (campaign events): click through
                await pg.locator('.reactpop .choice.cont').first.click(); await pg.wait_for_timeout(20); continue
            if await vis(pg,'.aiwait'):
                await pg.wait_for_timeout(400); continue
            if await vis(pg,'.accov'):
                if await acc_sheet(pg,pol,rnd,out,step): continue
                stuck=True; break
            r=await ex(pg,XP,rnd,out,G)
            if r is None: stuck=True; break
            if r: continue
            if await bud(pg,pol,rnd,out,G): continue
            if await vis(pg,'.resultsheet'):
                await pg.screenshot(path=f'{out}/results.png'); print('RESULT',(await pg.locator('.resultsheet h2').inner_text()), await pg.evaluate("()=>JSON.stringify(__G.final.tot)")); await pg.get_by_role('button',name='Epilogue').click(); continue
            if await vis(pg,'.cpanel'):
                k=0
                for c in await pg.locator('.cst').all():
                    if k>=4: break
                    if await c.is_enabled(): await c.click(); k+=1
                if pol=='emerg' and await pg.get_by_role('button',name='Extend the Emergency. Postpone the election.').count():
                    await pg.get_by_role('button',name='Extend the Emergency. Postpone the election.').click(); continue
                await pg.locator('.dchoices .mchoice').nth(0 if pol!='bad' else 2).click(); await pg.screenshot(path=f'{out}/campaign.png')
                await pg.get_by_role('button',name='Go to the polls').click(); continue
            if await vis(pg,'.newspaper'):
                if SHOTS and n<3: n+=1; await pg.screenshot(path=f'{out}/paper{G["t"]}.png')
                await pg.locator('.newspaper .btn').last.click(); continue
            if await vis(pg,'.dialogue'):
                t=await pg.locator('.phead b').first.inner_text()
                if await vis(pg,'.choice.cont'):
                    if await vis(pg,'.log p.re'): REACT[1]+=1
                    await pg.locator('.choice.cont').first.click(); await pg.wait_for_timeout(20); continue
                ch=[c for c in await pg.locator('.choice').all() if await c.is_enabled()]
                if not ch: print('STUCK dialogue',t); await pg.screenshot(path=f'{out}/stuckdlg.png'); stuck=True; break
                txts=[await c.inner_text() for c in ch]
                if pol=='emerg' and any('Draft the proclamation' in x for x in txts):
                    i=[j for j,x in enumerate(txts) if 'Draft the proclamation' in x][0]
                elif pol=='hawk' and any(any(k in x for k in HAWK) for x in txts): i=[j for j,x in enumerate(txts) if any(k in x for k in HAWK)][0]
                elif GOOD: i=await best(ch,txts)
                else: i=len(ch)-1 if pol=='bad' else rnd.randrange(len(ch))
                if t not in seen: seen.append(t)
                await ch[i].click(); continue
            if await vis(pg,'.memo .mreply'):  # a memo's reply note after the decision
                REACT[0]+=1; await pg.locator('.memo .mreply .btn').first.click(); continue
            if await vis(pg,'.memo'):
                ch=await enabled(pg.locator('.memo .mchoice')); await ch[(await best(ch,[await c.inner_text() for c in ch])) if GOOD else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))].click(); continue
            if await vis(pg,'.cabgrid'):
                for mn in await pg.locator('.ministry').all():
                    cs=mn.locator('.cand')
                    if await cs.count(): await cs.nth(0 if GOOD else rnd.randrange(await cs.count())).click()
                await pg.get_by_role('button',name='Swear in the cabinet').click(); continue
            if await vis(pg,'.wcouncil'):
                if await vis(pg,'.wres'):
                    if SHOTS and WARS['reports']<2: await pg.screenshot(path=f'{out}/war_report{step}.png')
                    WARS['reports']+=1; await pg.locator('.wnext').first.click(); await pg.wait_for_timeout(30); continue
                WARS['councils']+=1
                fr=pg.locator('.wfront')
                for i in range(await fr.count()):
                    bs=fr.nth(i).locator('.seg button')
                    j=1 if GOOD else 2 if pol in ('bad','hawk') else rnd.randrange(3)
                    await bs.nth(j).click()
                st=pg.locator('.wstrike button'); await st.nth(0 if GOOD else 2 if pol=='hawk' else 1 if pol=='bad' else rnd.randrange(3)).click()
                pr=pg.locator('.wpress button'); await pr.nth(1 if GOOD or pol!='hawk' else 2).click()
                dp=pg.locator('.wdip button'); nd=await dp.count()
                if await vis(pg,'.woffer'):
                    t=(await pg.locator('.woffer').inner_text())
                    k=0 if GOOD or (pol=='hawk' and 'terms' in t and 'falling back' in t) or (pol=='bad' and 'Concord' in t) else (1 if pol in ('bad','hawk') else rnd.randrange(nd))
                    await dp.nth(min(k,nd-1)).click()
                elif GOOD and nd>1: await dp.nth(1).click()
                if SHOTS and WARS['councils']<3: await pg.screenshot(path=f'{out}/war_council{step}.png')
                await pg.locator('.wgo').click(); continue
            if await vis(pg,'.rfsheet'):
                if await rf_sheet(pg,pol,rnd,out,step): continue
                stuck=True; break
            if await vis(pg,'.sheet.nc'):
                if await nc_sheet(pg,pol,rnd,out,step): continue
                print('STUCK nc'); await pg.screenshot(path=f'{out}/stucknc{step}.png'); stuck=True; break
            if await vis(pg,'.sheet.pv'):
                await parl_sheet(pg,pol,rnd,out,step); continue
            if await vis(pg,'.prdocsheet'):  # President's Rule: proclamation / judgment
                if SHOTS: await pg.screenshot(path=f'{out}/pr_doc{step}.png')
                await btn(pg,'Back to the desk'); continue
            if await vis(pg,'.prparl'):  # President's Rule: Parliament's resolution
                PRS[0]+=1
                if await vis(pg,'.pv-div'):
                    if await btn(pg,'Skip'): continue
                    if await btn(pg,'Continue'): continue
                    await pg.wait_for_timeout(300); continue
                if await btn(pg,'Back to the desk'): continue
                if PRS[0]>40: await btn(pg,'Move the resolution'); continue
                if SHOTS: await pg.screenshot(path=f'{out}/pr_parl{step}.png')
                fall=await pg.locator('.prmeter.no').count()
                if pol=='mix' and rnd.random()<0.3 and await btn(pg,'Wait for next session'): continue
                if GOOD and fall and await pg.evaluate("()=>__G.m.pc")>=4:
                    b2=[x for x in await pg.locator('.prparl .pbtns .btn').all() if await x.is_enabled()]
                    if b2: await b2[0].click(); continue
                await btn(pg,'Move the resolution'); continue
            if await vis(pg,'.sheet h2'):
                h=await pg.locator('.sheet h2').first.inner_text()
                for name in ['Back to the desk','To the campaign','Announce the alliance','Face the vote']:
                    if await pg.get_by_role('button',name=name).count() and await pg.get_by_role('button',name=name).first.is_enabled():
                        if name=='Face the vote':
                            for i in range(await pg.locator('.mchoice').count()):
                                try:
                                    mc=pg.locator('.mchoice').nth(i)
                                    if await mc.is_enabled(timeout=1000): await mc.click(timeout=1000)
                                except Exception: pass
                        await pg.get_by_role('button',name=name).first.click(); break
                else:
                    if 'goes to the polls' in h:
                        bs=pg.locator('.mchoice'); 
                        for i in range(3):
                            if await bs.nth(i).is_enabled(): await bs.nth(i).click(); break
                    elif 'Challenge' in h:
                        bs=pg.locator('.mchoice'); await (bs.nth(0) if await bs.nth(0).is_enabled() else bs.nth(1)).click()
                    elif 'Back to Parliament' in await pg.locator('.sheet').first.inner_text():
                        await pg.get_by_role('button',name='Back to Parliament').click()
                    elif await pg.get_by_role('button',name='Let it die').count():
                        await pg.get_by_role('button',name='Let it die').click()
                    elif await pg.get_by_role('button',name='No capital left to call a vote').count():
                        await pg.get_by_role('button',name='Withdraw').click()
                    elif await pg.get_by_role('button',name='Call the vote').count():
                        if await pg.get_by_role('button',name='Three-line whip (1)').count() and await pg.get_by_role('button',name='Three-line whip (1)').is_enabled(): await pg.get_by_role('button',name='Three-line whip (1)').click()
                        await pg.get_by_role('button',name='Call the vote').click()
                    elif await vis(pg,'.wd-sheet'):
                        await pg.locator('.wd-sheet .sfoot .btn').first.click()
                    elif await vis(pg,'.msheet'):
                        btns=[x for x in await pg.locator('.msheet .mopt .btn, .msheet .mfront .seg button').all() if await x.is_enabled()]
                        if btns: await btns[rnd.randrange(len(btns))].click()
                        else: await pg.locator('.msheet .sfoot .btn').first.click()
                    else: print('STUCK sheet',h); await pg.screenshot(path=f'{out}/stuck{step}.png'); stuck=True; break
                continue
            # desk
            if not await vis(pg,'.desk'): await pg.locator('.nav button',has_text='Desk').click()
            docs=pg.locator('.doc:not(.done)')
            if await docs.count(): await docs.first.click(); continue
            if pol in ('reform','mix') and G and G['ph']=='desk' and await try_propose(pg,pol): continue
            # Himavat: open a back channel when there is no process (good/mix), once per session
            if pol in ('good','mix') and G and G['ph']=='desk' and await pg.evaluate("()=>window.__accT!==__G.turn&&__G.accord&&['none','walked','collapsed'].includes(__G.accord.stage)&&__G.turn>=3"):
                await pg.evaluate("()=>{window.__accT=__G.turn}")
                await pg.locator('.nav button',has_text='Himavat').click(); await pg.wait_for_timeout(60)
                if SHOTS: await pg.screenshot(path=f'{out}/himtab_t{G["t"]:02d}.png')
                bb=pg.locator('.acc-begin')
                if await bb.count() and await bb.is_enabled() and (pol=='good' or rnd.random()<0.5): await bb.click(); await pg.wait_for_timeout(60)
                continue
            if pol=='mix' and G and G['ph']=='desk' and G['t'] in (7,19) and G['t'] not in PRS[1:] and await pg.locator('.nav button',has_text='Nation').count():
                PRS.append(G['t'])
                await pg.locator('.nav button',has_text='Nation').click(); await pg.wait_for_timeout(60)
                if await btn(pg,_re.compile('^Ask the Governor of')):
                    await pg.wait_for_timeout(40)
                    if await btn(pg,'Send the letter (2 capital)'): print('PRULE requested a report')
                await pg.locator('.nav button',has_text='Desk').click(); continue
            # defence: one visit per session
            if G and G['ph']=='desk' and deft!=G['t'] and pol!='bad' and await pg.locator('.nav button',has_text='Defence').count():
                deft=G['t']
                await pg.locator('.nav button',has_text='Defence').click(); await pg.wait_for_timeout(40)
                fw=os.environ.get('FORCEWAR','')
                if fw and G['t']>=int(fw.split(':')[0]) and not await pg.evaluate("()=>__G.war.at||__G.war.hist.length>0"):
                    foe=(fw.split(':')+['mh'])[1]; await pg.evaluate(f"()=>__act(g=>__E.applyFx(g,'war.start.{foe}+1'))"); print('FORCED WAR',foe,G['t']); continue
                if pol in ('hawk','good') and await pg.locator('.wopts').count():
                    rk=await pg.evaluate("()=>[__G.war.risk.hl,__G.war.risk.mh]")
                    for wi,r in enumerate(rk):
                        if (pol=='hawk' and r>=25) or (pol=='good' and r>=40):
                            ob=pg.locator('.wrisk').nth(wi).locator('.wopts')
                            if not await ob.count(): continue
                            await ob.click(); await pg.wait_for_timeout(40)
                            bs=[x for x in await pg.locator('.wdipsheet .mopt .btn').all() if await x.is_enabled()]
                            if bs:
                                tx=[await x.inner_text() for x in bs]
                                k=0 if pol=='good' else (tx.index('Go to war') if 'Go to war' in tx and rnd.random()<0.3 else len(bs)-1 if 'Go to war' not in tx else len(bs)-2)
                                await bs[k].click(); WARS['dip']+=1
                            else: await pg.locator('.wdipsheet .sfoot .btn').first.click()
                            await pg.wait_for_timeout(40)
                            while await vis(pg,'.reactpop'): await pg.locator('.reactpop .choice.cont').first.click(); await pg.wait_for_timeout(20)
                for k in range(2):
                    ords=[o for o in await pg.locator('.mord').all() if await o.is_enabled()]
                    if not ords: break
                    o=ords[0] if GOOD and G['t']%3!=2 else ords[rnd.randrange(len(ords))]
                    await o.click(); await pg.wait_for_timeout(40)
                    btns=[x for x in await pg.locator('.msheet .mopt .btn, .msheet .mfront .seg button').all() if await x.is_enabled()]
                    if btns: await btns[0 if GOOD else rnd.randrange(len(btns))].click()
                    elif await pg.locator('.msheet .sfoot .btn').count(): await pg.locator('.msheet .sfoot .btn').first.click()
                    await pg.wait_for_timeout(40)
                continue
            # world: one diplomatic visit per session
            if G and G['ph']=='desk' and WT[0]!=G['t'] and await pg.locator('.nav button',has_text='World').count():
                WT[0]=G['t']
                await pg.locator('.nav button',has_text='World').click(); await pg.wait_for_timeout(40)
                for k in range(2):
                    wrows=pg.locator('.wd-row')
                    if await wrows.count(): await wrows.nth(rnd.randrange(await wrows.count())).click(); await pg.wait_for_timeout(30)
                    acts=await enabled(pg.locator('.wd-act'))
                    if not acts: break
                    a=acts[0] if GOOD and G['t']%2 else (acts[-1] if pol=='bad' else acts[rnd.randrange(len(acts))])
                    await a.click(); await pg.wait_for_timeout(60)
                    if await vis(pg,'.dialogue'): WORLD[1]+=1; break
                    if await vis(pg,'.wd-sheet'):
                        ob=await enabled(pg.locator('.wd-sheet .wd-opt .btn'))
                        if ob: await ob[0 if GOOD else rnd.randrange(len(ob))].click(); WORLD[0]+=1
                        else: await pg.locator('.wd-sheet .sfoot .btn').first.click()
                        await pg.wait_for_timeout(40)
                    if await vis(pg,'.reactpop'): break
                    if await vis(pg,'.wd-back'): await pg.locator('.wd-back').click()
                continue
            # parliament: introduce bills when on desk with nothing left
            if G and G['slots']>1 and G['pc']>=3 and G['ph']=='desk':
                await pg.locator('.nav button',has_text='Parliament').click()
                if pol=='mix' and G['t']>=4 and rnd.random()<0.35 and await btn_ok(pg,'Seek a vote of confidence'):
                    await pg.get_by_role('button',name='Seek a vote of confidence').click(); print('NC seek',G['t']); continue
                if pol!='bad':
                    for ob in await pg.locator('.obl .btn').all():
                        if await ob.is_enabled() and await pg.evaluate("()=>__G.m.treas")>-2: await ob.click(); await pg.wait_for_timeout(40)
                bills=[x for x in await pg.locator('.bill .btn').all() if await x.is_enabled()]
                if bills:
                    await bills[rnd.randrange(min(len(bills),6))].click(); continue
            if pol!='bad' and G and G.get('media')!=G['t'] and await pg.locator('.nav button',has_text='Media').count():
                await pg.locator('.nav button',has_text='Media').click()
                ms=await enabled(pg.locator('.ex-story .mchoice'))
                if ms: await ms[0 if GOOD else rnd.randrange(len(ms))].click()
                o=await enabled(pg.locator('.ex-media .ex-opts .ex-opt'))
                if o and (GOOD or rnd.random()<0.5): await o[0].click()
                await pg.evaluate("()=>{window.__media=__G.turn}")
                for _ in range(6):  # the press office's action gets a reaction pop
                    if not await vis(pg,'.reactpop'): break
                    await pg.locator('.reactpop .choice.cont').first.click(); await pg.wait_for_timeout(30)
            await pg.locator('.nav button',has_text='Desk').click()
            eb=pg.locator('.deskfoot .btn')
            if await eb.count() and await eb.is_enabled(): await eb.click(); await pg.wait_for_timeout(80); continue
            print('STUCK desk', await pg.evaluate("()=>JSON.stringify({p:__E.pending(__G).map(s=>s.id),d:__G.done,f:Object.keys(__G.flags),docs:document.querySelectorAll('.doc').length,dialog:!!document.querySelector('.dialogue'),ov:[...document.querySelectorAll('.overlay')].map(o=>o.className)})")); await pg.screenshot(path=f'{out}/stuckdesk.png'); stuck=True; break
        print('STATES',await pg.evaluate("()=>__G&&__G.el&&__G.el.sres.map(r=>r.t+':'+r.st+'='+r.coal.join('+')+(r.gov==r.before?' held':' gained')+' ('+r.coal.reduce((a,p)=>a+(r.tot[p]||0),0)+'/'+r.N+')').join(', ')"))
        print('PRULE',await pg.evaluate("()=>__G&&__G.prmeta&&JSON.stringify({meta:{n:__G.prmeta.n,misuse:__G.prmeta.misuse,reports:__G.prmeta.reports},hist:__G.prmeta.hist.map(h=>h.st+':'+h.reason+':'+h.how+'@'+h.to),open:Object.values(__G.prule).map(c=>c.st+':'+c.stage)})"))
        print('TERMS',await pg.evaluate("()=>__G&&JSON.stringify(__G.terms)"))
        print('FINAL',await pg.evaluate("()=>__G&&JSON.stringify({over:__G.over,turn:__G.turn,term:__G.term,final:__G.final&&{out:__G.final.outcome,gov:__G.final.gov,jpp:__G.final.tot&&__G.final.tot.jpp}})"))
        print('REACTIONS memo notes',REACT[0],'dialogue steps with reactions',REACT[1])
        print('WORLD actions',WORLD[0],'summits',WORLD[1],await pg.evaluate("()=>__G&&__G.world&&JSON.stringify({seen:__G.world.seen,rel:__G.foreign,ten:__G.world.ten,align:__G.world.align,side:__G.world.side,jade:__G.world.jadeDone,last:__G.world.last,t:Object.fromEntries(Object.entries(__G.world.n).map(([k,v])=>[k,[v.t,v.fta,v.tr.join('+'),v.is.length,v.lean]]))})"))
        print('WAR',json.dumps(WARS),await pg.evaluate("()=>__G&&__G.war&&JSON.stringify({hist:__G.war.hist,at:__G.war.at&&{foe:__G.war.at.foe,s:__G.war.at.s,score:__G.war.at.score},risk:__G.war.risk,lad:__G.war.lad,delay:__G.delay||0})"))
        print('BUDGETS',await pg.evaluate("()=>{const t=__G.log.filter(l=>/^Union Budget .* presented/.test(l.s)).map(l=>l.t);const c={};for(const x of t)c[x]=(c[x]||0)+1;return JSON.stringify(c)}"))
        print('AI', json.dumps(aistat), await pg.evaluate("()=>__G&&__G.ai&&Object.entries(__G.ai.ev).map(([t,e])=>t+':'+e.src).join(' ')"))
        print('SCENES',len(seen)); print('LOG',await pg.evaluate("()=>__G&&__G.log.slice(-10).map(l=>l.t+':'+l.s).join(' | ')"))
        print('STUCK' if stuck else 'OK','ERRORS',len(errs),errs[:8]); await b.close()
asyncio.run(main())
