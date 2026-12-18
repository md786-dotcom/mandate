import asyncio, os, sys, json, random
from playwright.async_api import async_playwright
# abot.py outdir seed policy(good|bad|mix|emerg) [shots]
out=sys.argv[1]; seed=int(sys.argv[2]); pol=sys.argv[3]; SHOTS=len(sys.argv)>4
rnd=random.Random(seed)
async def vis(pg,sel):
    l=pg.locator(sel); return await l.count()>0 and await l.first.is_visible()

import re as _re
async def btn(pg,name,exact=False):
    b=pg.get_by_role('button',name=name,exact=exact)
    if await b.count():
        for i in range(await b.count()):
            x=b.nth(i)
            if await x.is_visible() and await x.is_enabled(): await x.click(); return True
    return False
async def enabled(loc):
    return [x for x in await loc.all() if await x.is_enabled()]
async def effv(x):
    t=await x.inner_text(); m=_re.findall(r'([+\u2212\u00b1])([\d.]+) pts',t)
    if not m: return 0
    s,v=m[-1]; return (-1 if s=='\u2212' else 1)*float(v)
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
    for n in ['Open the campaign file','Open the war room','Begin counting','Counting day','Back to the campaign','The verdict']:
        if await btn(pg,n): return True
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
    for n in [_re.compile('^On to phase'),'To the television debate','Polls close','All states','All regions']:
        if await btn(pg,n): return True
    ch=await enabled(pg.locator('.ex-scene .choice'))
    if ch:
        await ch[0 if pol=='good' else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))].click(); return True
    for n in ['Next state','Next region','Polling day']:
        if await btn(pg,n): return True
    print('STUCK ex',head); await pg.screenshot(path=f'{out}/stuckex.png'); return None
async def main():
    os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':844,'height':390})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
        await pg.goto(os.environ.get('URL','http://localhost:8770/')); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button',name='New game').click(); await pg.wait_for_timeout(300)
        seen=[]; n=0; lastturn=0; same=0
        for step in range(4000):
            G=await pg.evaluate("()=>window.__G&&{t:__G.turn,ph:__G.phase,pc:__G.m.pc,slots:__G.slots,over:__G.over,media:window.__media}")
            if G and G['t']==lastturn:
                same+=1
                if same>250:
                    print('LOOP', await pg.evaluate("()=>JSON.stringify({ph:__G.phase,h:[...document.querySelectorAll('h2')].map(x=>x.innerText).slice(0,3),p:__E.pending(__G).map(s=>s.id)})")); await pg.screenshot(path=f'{out}/loop.png'); break
            else: same=0
            if G and G['t']!=lastturn:
                lastturn=G['t']
                st=await pg.evaluate("()=>({term:__G.term,funds:__G.el.funds,t:__G.turn,appr:__E.approval(__G),seats:__E.govSeats(__G),treas:__G.m.treas,gdp:__G.m.gdp,inf:__G.m.inf,pc:__G.m.pc,trust:__G.trust,fac:__G.fac,laws:__G.laws.length,am:__G.amends.length,flags:Object.keys(__G.flags).length})")
                print('TURN',json.dumps(st))
                if SHOTS: await pg.screenshot(path=f'{out}/t{G["t"]:02d}.png')
            if await vis(pg,'.epanel'):
                txt=await pg.locator('.epanel').inner_text(); print('ENDING\n'+txt[:1500]); await pg.screenshot(path=f'{out}/ending.png'); break
            r=await ex(pg,pol,rnd,out,G)
            if r is None: break
            if r: continue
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
                await pg.locator('.newspaper .btn').click(); continue
            if await vis(pg,'.dialogue'):
                t=await pg.locator('.phead b').inner_text()
                if await vis(pg,'.choice.cont'):
                    await pg.locator('.choice.cont').click(); await pg.wait_for_timeout(30); continue
                ch=[c for c in await pg.locator('.choice').all() if await c.is_enabled()]
                txts=[await c.inner_text() for c in ch]
                if pol=='emerg' and any('Draft the proclamation' in x for x in txts):
                    i=[j for j,x in enumerate(txts) if 'Draft the proclamation' in x][0]
                else: i=0 if pol=='good' else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))
                if t not in seen: seen.append(t)
                await ch[i].click(); continue
            if await vis(pg,'.memo'):
                ch=pg.locator('.memo .mchoice'); c=await ch.count(); await ch.nth(0 if pol=='good' else rnd.randrange(c)).click(); continue
            if await vis(pg,'.cabgrid'):
                for mn in await pg.locator('.ministry').all():
                    cs=mn.locator('.cand')
                    if await cs.count(): await cs.nth(0 if pol=='good' else rnd.randrange(await cs.count())).click()
                await pg.get_by_role('button',name='Swear in the cabinet').click(); continue
            if await vis(pg,'.budget'):
                if pol=='good':
                    for lbl in ['Infrastructure','Health and Education']:
                        await pg.locator('.brow',has_text=lbl).locator('button').nth(1).click()
                    await pg.locator('.brow',has_text='Income tax').locator('button').nth(1).click()
                await pg.get_by_role('button',name='Present the budget').click(); continue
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
                    elif await pg.get_by_role('button',name='Call the vote').count():
                        if await pg.get_by_role('button',name='Three-line whip (1)').count() and await pg.get_by_role('button',name='Three-line whip (1)').is_enabled(): await pg.get_by_role('button',name='Three-line whip (1)').click()
                        await pg.get_by_role('button',name='Call the vote').click()
                    else: print('STUCK sheet',h); await pg.screenshot(path=f'{out}/stuck{step}.png'); break
                continue
            # desk
            if not await vis(pg,'.desk'): await pg.locator('.nav button',has_text='Desk').click()
            docs=pg.locator('.doc:not(.done)')
            if await docs.count(): await docs.first.click(); continue
            # parliament: introduce bills when on desk with nothing left
            if G and G['slots']>1 and G['pc']>=3 and G['ph']=='desk':
                await pg.locator('.nav button',has_text='Parliament').click()
                bills=[x for x in await pg.locator('.bill .btn').all() if await x.is_enabled()]
                if bills:
                    await bills[rnd.randrange(min(len(bills),6))].click(); continue
            if pol!='bad' and G and G.get('media')!=G['t']:
                await pg.locator('.nav button',has_text='Media').click()
                ms=await enabled(pg.locator('.ex-story .mchoice'))
                if ms: await ms[0 if pol=='good' else rnd.randrange(len(ms))].click()
                o=await enabled(pg.locator('.ex-media .ex-opts .ex-opt'))
                if o and (pol=='good' or rnd.random()<0.5): await o[0].click()
                await pg.evaluate("()=>{window.__media=__G.turn}")
            await pg.locator('.nav button',has_text='Desk').click()
            eb=pg.locator('.deskfoot .btn')
            if await eb.count() and await eb.is_enabled(): await eb.click(); await pg.wait_for_timeout(100); continue
            print('STUCK desk', await pg.evaluate("()=>JSON.stringify({p:__E.pending(__G).map(s=>s.id),d:__G.done,f:Object.keys(__G.flags),docs:document.querySelectorAll('.doc').length,dialog:!!document.querySelector('.dialogue'),ov:[...document.querySelectorAll('.overlay')].map(o=>o.className)})")); await pg.screenshot(path=f'{out}/stuckdesk.png'); break
        print('STATES',await pg.evaluate("()=>__G&&__G.el.sres.map(r=>r.t+':'+r.st+'='+r.coal.join('+')+(r.gov==r.before?' held':' gained')+' ('+r.coal.reduce((a,p)=>a+(r.tot[p]||0),0)+'/'+r.N+')').join(', ')"))
        print('TERMS',await pg.evaluate("()=>__G&&JSON.stringify(__G.terms)"))
        print('SCENES',len(seen)); print('LOG',await pg.evaluate("()=>__G&&__G.log.slice(-12).map(l=>l.t+':'+l.s).join(' | ')"))
        print('ERRORS',errs[:8]); await b.close()
asyncio.run(main())
