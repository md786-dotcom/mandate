import asyncio, os, sys, json, random
from playwright.async_api import async_playwright
# abot.py outdir seed policy(good|bad|mix|emerg|reform) [shots]
out=sys.argv[1]; seed=int(sys.argv[2]); pol=sys.argv[3]; SHOTS=len(sys.argv)>4
rnd=random.Random(seed)
async def vis(pg,sel):
    l=pg.locator(sel); return await l.count()>0 and await l.first.is_visible()

REFORM_ORDER=['pr','recall','fed','rs','jud','pres','ovr','sec']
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
    if not st or st['pc']<6 or st['t']>13: return False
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
async def main():
    os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':844,'height':390})
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and 'status of 50' not in m.text and errs.append(m.text[:200]))
        aistat={'ev':0,'bad':0,'err':0,'art':0}
        if os.environ.get('AIMOCK'):
            async def aihandle(route):
                body=json.loads(route.request.post_data or '{}'); c=body.get('ctx',{}); t=c.get('turn',0)
                if body.get('kind')=='article':
                    aistat['art']+=1
                    await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':{'byline':'By Meera Pillai, Indrapur','kicker':'Politics','paras':['INDRAPUR. Mock paragraph one about '+c.get('h','')+', long enough to count as a paragraph.','Mock paragraph two with a quote from Shekhawat, who was unimpressed by any of it.','Mock paragraph three on what happens next in Parliament.']}})); return
                aistat['ev']+=1
                await asyncio.sleep(rnd.uniform(0.2,3.0))
                if t%5==4: aistat['err']+=1; await route.fulfill(status=500,body='{}'); return
                if t%4==3: aistat['bad']+=1; await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':{'title':'Broken','lines':[{'sp':'neha','text':'only one line'}],'choices':'nope'}})); return
                ev={'title':f'Mock situation {t}','place':'Indrapur','bg':['office','street','court','press','night'][t%5],'lines':[{'sp':None,'text':f'Session {c.get("session")}, topic {c.get("topic")}.'},{'sp':'neha','text':'Sir, something has come up.'},{'sp':'xyz','text':'Unknown speaker line.'},{'sp':'fin','text':'The numbers are not good.'},{'sp':'dubey','text':'Be careful, Arvind-ji.'}],
                    'choices':[{'text':'Option A','fx':'farm+20 old-3 pc-9 +mock_a','h':f'Mock headline A {t}','l':'Lede A.'},{'text':'Option B','fx':'biz+2 treas-5 junk+4','h':f'Mock headline B {t}','l':'Lede B.'},{'text':'Option C','fx':'stab+1','h':'','l':''}]}
                await route.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'data':ev}))
            await pg.route('**/api/ai',aihandle)
        await pg.goto(os.environ.get('URL','http://localhost:8770/')); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button',name='New game').click(); await pg.wait_for_timeout(300)
        seen=[]; n=0; lastturn=0; deft=0
        seen=[]; n=0; lastturn=0; eshots=set()
        for step in range(900):
            G=await pg.evaluate("()=>window.__G&&{t:__G.turn,ph:__G.phase,pc:__G.m.pc,slots:__G.slots,over:__G.over}")
            if G and G['t']!=lastturn:
                lastturn=G['t']
                st=await pg.evaluate("()=>({t:__G.turn,appr:__E.approval(__G),seats:__E.govSeats(__G),treas:__G.m.treas,gdp:__G.m.gdp,inf:__G.m.inf,pc:__G.m.pc,trust:__G.trust,fac:__G.fac,laws:__G.laws.length,am:__G.amends.length,flags:Object.keys(__G.flags).length,mil:__G.mil&&{thr:[Math.round(__G.mil.thr.hl),Math.round(__G.mil.thr.mh)],ins:Math.round(__G.mil.ins),civ:Math.round(__G.mil.civ),coup:__G.mil.coup,sv:Object.values(__G.mil.sv).map(s=>Math.round(s.r)+'/'+Math.round(s.m)+'/'+Math.round(s.mo)),q:__G.mil.q,proj:__G.mil.proj.map(p=>p.k+p.left),got:__G.mil.got,kia:__G.mil.kia}})")
                st=await pg.evaluate("()=>({t:__G.turn,appr:__E.approval(__G),seats:__E.govSeats(__G),treas:__G.m.treas,gdp:__G.m.gdp,inf:__G.m.inf,pc:__G.m.pc,trust:__G.trust,fac:__G.fac,laws:__G.laws.length,am:__G.amends.length,flags:Object.keys(__G.flags).length})")
                st['rf']=await pg.evaluate("()=>__G.rf&&{act:__G.rf.act&&(__G.rf.act.id+':'+__G.rf.act.stage+' sup'+Math.round(__G.rf.act.sup)+' heat'+Math.round(__G.rf.act.heat)),passed:__G.rf.passed.map(p=>p.id),failed:__G.rf.failed.map(p=>p.id+':'+p.why)}")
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
                if pol in ('emerg','coup') and await pg.get_by_role('button',name='Extend the Emergency. Postpone the election.').count():
                    await pg.get_by_role('button',name='Extend the Emergency. Postpone the election.').click(); continue
                await pg.locator('.dchoices .mchoice').nth(0 if pol!='bad' else 2).click(); await pg.screenshot(path=f'{out}/campaign.png')
                await pg.get_by_role('button',name='Go to the polls').click(); continue
            if await vis(pg,'.newspaper'):
                if SHOTS and n<3: n+=1; await pg.screenshot(path=f'{out}/paper{G["t"]}.png')
                await pg.locator('.newspaper .btn').click(); continue
            if await vis(pg,'.aiwait'):
                await pg.wait_for_timeout(400); continue
            if await vis(pg,'.dialogue'):
                t=await pg.locator('.phead b').inner_text()
                if await vis(pg,'.choice.cont'):
                    await pg.locator('.choice.cont').click(); await pg.wait_for_timeout(30); continue
                ch=[c for c in await pg.locator('.choice').all() if await c.is_enabled()]
                txts=[await c.inner_text() for c in ch]
                if pol in ('emerg','coup') and any('Draft the proclamation' in x for x in txts):
                    i=[j for j,x in enumerate(txts) if 'Draft the proclamation' in x][0]
                else: i=0 if pol in ('good','reform') else (len(ch)-1 if pol=='bad' else rnd.randrange(len(ch)))
                if t not in seen: seen.append(t)
                await ch[i].click(); continue
            if await vis(pg,'.memo'):
                ch=pg.locator('.memo .mchoice'); c=await ch.count(); await ch.nth(0 if pol in ('good','reform') else rnd.randrange(c)).click(); continue
            if await vis(pg,'.cabgrid'):
                for mn in await pg.locator('.ministry').all():
                    cs=mn.locator('.cand')
                    if await cs.count(): await cs.nth(0 if pol in ('good','reform') else rnd.randrange(await cs.count())).click()
                await pg.get_by_role('button',name='Swear in the cabinet').click(); continue
            if await vis(pg,'.budget'):
                if SHOTS: await pg.screenshot(path=f'{out}/budget{G["t"]:02d}.png')
                if pol=='good':
                if pol in ('good','reform'):
                    for lbl in ['Infrastructure','Health and Education']:
                        await pg.locator('.brow',has_text=lbl).locator('button').nth(1).click()
                    await pg.locator('.brow',has_text='Income tax').locator('button').nth(1).click()
                if pol=='coup':
                    for _ in range(2): await pg.locator('.brow',has_text='Defence').locator('button').nth(0).click()
                elif pol=='bad':
                    for lbl,k in [('Welfare and pensions',1),('Food and fertiliser',1),('Income tax',0),('GST',0),('Market borrowing',1)]:
                        if await pg.locator('.brow',has_text=lbl).count(): await pg.locator('.brow',has_text=lbl).locator('button').nth(k).click()
                else:
                    bs=pg.locator('.brow button'); nb=await bs.count()
                    for _ in range(4):
                        if nb: await bs.nth(rnd.randrange(nb)).click()
                if await pg.locator('.eledger').count(): print('BUDGET', (await pg.locator('.bsum').inner_text()).replace('\n',' '))
                await pg.get_by_role('button',name='Present the budget').click(); continue
            if await vis(pg,'.rfsheet'):
                if await rf_sheet(pg,pol,rnd,out,step): continue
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
            # defence: one visit per session
            if G and G['ph']=='desk' and deft!=G['t'] and pol!='coup' and await pg.locator('.nav button',has_text='Defence').count():
                deft=G['t']
                await pg.locator('.nav button',has_text='Defence').click(); await pg.wait_for_timeout(50)
                for k in range(2):
                    ords=[o for o in await pg.locator('.mord').all() if await o.is_enabled()]
                    if not ords or (pol=='bad' and k>0): break
                    o=ords[0] if pol=='good' and G['t']%3!=2 else ords[rnd.randrange(len(ords))]
                    await o.click(); await pg.wait_for_timeout(50)
                    if SHOTS and n<6: n+=1; await pg.screenshot(path=f'{out}/def{G["t"]}_{k}.png')
                    btns=[b for b in await pg.locator('.msheet .mopt .btn, .msheet .mfront .seg button').all() if await b.is_enabled()]
                    if btns: await btns[rnd.randrange(len(btns))].click()
                    else: await pg.locator('.msheet .sfoot .btn').click()
                    await pg.wait_for_timeout(50)
                if SHOTS and n<7: n+=1; await pg.screenshot(path=f'{out}/deftab{G["t"]}.png')
                continue
            if pol in ('reform','mix') and G and G['ph']=='desk' and await try_propose(pg,pol): continue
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
        print('AI', json.dumps(aistat), await pg.evaluate("()=>__G&&__G.ai&&Object.entries(__G.ai.ev).map(([t,e])=>t+':'+e.src+':'+e.topic).join(' ')"))
        print('ERRORS',errs[:8]); await b.close()
asyncio.run(main())
