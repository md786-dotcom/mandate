import asyncio, os, sys, json, random
from playwright.async_api import async_playwright
# abot.py outdir seed policy(good|bad|mix|emerg) [shots]
out=sys.argv[1]; seed=int(sys.argv[2]); pol=sys.argv[3]; SHOTS=len(sys.argv)>4
rnd=random.Random(seed)
async def vis(pg,sel):
    l=pg.locator(sel); return await l.count()>0 and await l.first.is_visible()
async def main():
    os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':844,'height':390})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
        await pg.goto(os.environ.get('URL','http://localhost:8770/')); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button',name='New game').click(); await pg.wait_for_timeout(300)
        seen=[]; n=0; lastturn=0; eshots=set()
        for step in range(900):
            G=await pg.evaluate("()=>window.__G&&{t:__G.turn,ph:__G.phase,pc:__G.m.pc,slots:__G.slots,over:__G.over}")
            if G and G['t']!=lastturn:
                lastturn=G['t']
                st=await pg.evaluate("()=>({t:__G.turn,appr:__E.approval(__G),seats:__E.govSeats(__G),treas:__G.m.treas,gdp:__G.m.gdp,inf:__G.m.inf,pc:__G.m.pc,trust:__G.trust,fac:__G.fac,laws:__G.laws.length,am:__G.amends.length,flags:Object.keys(__G.flags).length})")
                print('TURN',json.dumps(st))
                ec=await pg.evaluate("()=>{const e=__G.econ;if(!e)return null;const h=e.hist[e.hist.length-1];return {gdp:e.gdp,g:__G.m.gdp,inf:__G.m.inf,u:__G.m.unemp,repo:e.repo,debt:h.debt,def:h.def,rating:['BB','BB+','BBB-','BBB','A','AA','AAA'][e.rating],outlook:e.outlook,rupee:e.rupee,res:e.res,pov:e.pov,treas:__G.m.treas,plan:e.plan[__G.turn]}}")
                if ec: print('ECON',json.dumps(ec))

                if SHOTS: await pg.screenshot(path=f'{out}/t{G["t"]:02d}.png')
            if await vis(pg,'.epanel'):
                txt=await pg.locator('.epanel').inner_text(); print('ENDING\n'+txt[:1500]); await pg.screenshot(path=f'{out}/ending.png'); break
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
                if SHOTS: await pg.screenshot(path=f'{out}/budget{G["t"]:02d}.png')
                if pol=='good':
                    for lbl in ['Infrastructure','Health and Education']:
                        await pg.locator('.brow',has_text=lbl).locator('button').nth(1).click()
                    await pg.locator('.brow',has_text='Income tax').locator('button').nth(1).click()
                elif pol=='bad':
                    for lbl,k in [('Welfare and pensions',1),('Food and fertiliser',1),('Income tax',0),('GST',0),('Market borrowing',1)]:
                        if await pg.locator('.brow',has_text=lbl).count(): await pg.locator('.brow',has_text=lbl).locator('button').nth(k).click()
                else:
                    bs=pg.locator('.brow button'); nb=await bs.count()
                    for _ in range(4):
                        if nb: await bs.nth(rnd.randrange(nb)).click()
                if await pg.locator('.eledger').count(): print('BUDGET', (await pg.locator('.bsum').inner_text()).replace('\n',' '))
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
            if SHOTS and G and G['t'] in (2,8,15,16,30) and G['t'] not in eshots and await vis(pg,'.nav'):
                eshots.add(G['t']); await pg.locator('.nav button',has_text='Economy').click(); await pg.wait_for_timeout(150); await pg.screenshot(path=f'{out}/econ{G["t"]:02d}.png')
            if not await vis(pg,'.desk'): await pg.locator('.nav button',has_text='Desk').click()
            docs=pg.locator('.doc:not(.done)')
            if await docs.count(): await docs.first.click(); continue
            # parliament: introduce bills when on desk with nothing left
            if G and G['slots']>1 and G['pc']>=3 and G['ph']=='desk':
                await pg.locator('.nav button',has_text='Parliament').click()
                bills=[x for x in await pg.locator('.bill .btn').all() if await x.is_enabled()]
                if bills:
                    await bills[rnd.randrange(min(len(bills),6))].click(); continue
            await pg.locator('.nav button',has_text='Desk').click()
            eb=pg.locator('.deskfoot .btn')
            if await eb.count() and await eb.is_enabled(): await eb.click(); await pg.wait_for_timeout(100); continue
            print('STUCK desk', await pg.evaluate("()=>JSON.stringify({p:__E.pending(__G).map(s=>s.id),d:__G.done,f:Object.keys(__G.flags),docs:document.querySelectorAll('.doc').length,dialog:!!document.querySelector('.dialogue'),ov:[...document.querySelectorAll('.overlay')].map(o=>o.className)})")); await pg.screenshot(path=f'{out}/stuckdesk.png'); break
        print('SCENES',len(seen)); print('LOG',await pg.evaluate("()=>__G&&__G.log.slice(-12).map(l=>l.t+':'+l.s).join(' | ')"))
        print('ERRORS',errs[:8]); await b.close()
asyncio.run(main())
