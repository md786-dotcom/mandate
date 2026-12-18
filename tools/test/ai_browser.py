import asyncio, os, sys, json
from playwright.async_api import async_playwright
# ai_browser.py OUTDIR WxH mode(mock|fail|none)
out=sys.argv[1]; W,H=map(int,sys.argv[2].split('x')); mode=sys.argv[3]
EVENT={"title":"The Auditor Waits","place":"Prime Minister's Office, Indrapur","bg":"office","lines":[
 {"sp":None,"text":"Rain against the tall windows. A man in a grey safari suit has been waiting in the anteroom since seven."},
 {"sp":"neha","text":"The Comptroller, sir. He found four hundred crore missing from the Himavat relief accounts, and he wants you to hear it before the press does."},
 {"sp":"dubey","text":"Auditors are like the monsoon, Arvind-ji. Loud, wet, and gone by October. Do not build an ark for him."},
 {"sp":"fin","text":"The numbers are real, Prime Minister. I had them checked twice. Someone in our own party signed the transfers."},
 {"sp":"ghostwriter","text":"An unknown speaker is shown as narration."},
 {"sp":"nandini","text":"You promised me once you would never become the kind of man who reads his own audits last."}],
 "choices":[
 {"text":"\"Publish it. Every page, every name.\"","fx":"mid+5 ref+4 old-20 @dubey-30 pc-1 +audit","h":"PM publishes Himavat relief audit in full","l":"Three officials, one of them a JPP general secretary, are named in the Comptroller's report."},
 {"text":"\"Give me a week. We clean our own house first.\"","fx":"old+3 free-2 @dubey+5 him+3","h":"Himavat audit delayed at PM's request","l":"The Comptroller agreed to a short delay, officials said."},
 {"text":"\"The Comptroller answers to Parliament. Send it there.\"","fx":"free+3 stab-2 tr.dsk+2 bogus+9","h":"Audit report sent to Parliament","l":"The opposition promised a stormy session."}]}
ART={"byline":"By Meera Pillai, Indrapur","kicker":"Politics","paras":[
 "INDRAPUR. The government's week began with a newspaper and ended with an argument. By Tuesday evening, three ministers had been asked to explain themselves, and one had stopped answering his telephone.",
 "Rudra Pratap Shekhawat, the Leader of the Opposition, called the episode 'a confession dressed as a press release'. Inside the Jan Pragati Party, senior figures were careful to say nothing in public and a great deal in private.",
 "The ruling coalition commands 277 seats in the Lok Sabha. Party managers say the numbers are safe. Party managers always say the numbers are safe.",
 "Parliament reconvenes on Monday. The Prime Minister's Office has promised a statement; it has not said what will be in it."]}
async def main():
    os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':W,'height':H},has_touch=W<1000,is_mobile=W<1000)
        pg=await ctx.new_page(); errs=[]; reqs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and 'status of 50' not in m.text and errs.append(m.text[:200]))
        async def handle(route):
            body=json.loads(route.request.post_data or '{}'); reqs.append(body)
            if mode=='fail': await route.fulfill(status=500,body='{"ok":false}',content_type='application/json'); return
            await asyncio.sleep(2.5)
            data=EVENT if body.get('kind')=='event' else ART
            await route.fulfill(status=200,body=json.dumps({"ok":True,"data":data}),content_type='application/json')
        if mode!='none': await pg.route('**/api/ai',handle)
        await pg.goto(os.environ.get('URL','http://localhost:8775/')); await pg.wait_for_timeout(1500)
        await pg.get_by_role('button',name='New game').click(); await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'{out}/01_paper.png')
        await pg.locator('.newspaper .btn').click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{out}/02_desk_early.png')
        doc=pg.locator('.doc',has_text='Situation')
        print('situation docs',await doc.count())
        await doc.first.click(); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{out}/03_open.png')
        print('waiting view', await pg.locator('.aiwait').count())
        for i in range(40):
            if not await pg.locator('.aiwait').count(): break
            await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{out}/04_scene.png')
        for i in range(12):
            if await pg.locator('.choice.cont').count() and 'continue' in (await pg.locator('.choice.cont').inner_text()).lower(): await pg.locator('.choice.cont').click(); await pg.wait_for_timeout(80)
        await pg.screenshot(path=f'{out}/05_choices.png')
        txt=await pg.locator('.log').inner_text(); print('LOG TEXT', txt[:400].replace('\n',' / '))
        await pg.locator('.choice').first.click(); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{out}/06_after.png')
        await pg.locator('.choice.cont').click(); await pg.wait_for_timeout(200)
        st=await pg.evaluate("()=>({src:__G.ai.ev[1].src,title:__G.ai.ev[1].title,fx:__G.ai.ev[1].choices.map(c=>c.fx),done:__G.done,news:__G.news.map(n=>n.h),flags:Object.keys(__G.flags),rel:__G.rel.dubey,log:__G.log.slice(-1)[0]})")
        print('STATE',json.dumps(st))
        # later turn, second term: context carries term and date
        await pg.evaluate("()=>__act(g=>{g.turn=17;g.term=2;g.ag=null;g.done=[];g.polls=[{h:'RDP ahead in Madhyadesh by 3'}];g.media=['Nation First: WEAK'];})")
        await pg.wait_for_timeout(300)
        await pg.locator('.nav button',has_text='Parliament').click(); await pg.locator('.nav button',has_text='Desk').click(); await pg.wait_for_timeout(200)
        d2=pg.locator('.doc',has_text='Situation'); print('t17 situation docs',await d2.count(), await d2.first.inner_text())
        await d2.first.click(); await pg.wait_for_timeout(300)
        for i in range(40):
            if not await pg.locator('.aiwait').count(): break
            await pg.wait_for_timeout(500)
        print('t17 head', await pg.locator('.phead').inner_text())
        await pg.screenshot(path=f'{out}/07_t17.png')
        # play to end of scene
        for i in range(30):
            if await pg.locator('.dialogue').count()==0: break
            c=pg.locator('.choice.cont')
            if await c.count(): await c.click()
            else: await pg.locator('.choice:not(:disabled)').first.click()
            await pg.wait_for_timeout(60)
        # Herald: open the newspaper from the archive and read the full story
        await pg.locator('.nav button',has_text='Herald').click(); await pg.wait_for_timeout(200)
        await pg.locator('.pthumb').first.click(); await pg.wait_for_timeout(300)
        print('rfs links', await pg.locator('.rfs').count())
        await pg.screenshot(path=f'{out}/08_paper_links.png')
        await pg.locator('.rfs').nth(1).click(); await pg.wait_for_timeout(500)
        await pg.screenshot(path=f'{out}/09_article_loading.png')
        await pg.wait_for_timeout(3000)
        await pg.screenshot(path=f'{out}/10_article.png')
        print('article', (await pg.locator('.hart').inner_text())[:300].replace('\n',' / '))
        await pg.locator('.hart .btn').click(); await pg.wait_for_timeout(200)
        await pg.locator('.rfs').nth(1).click(); await pg.wait_for_timeout(200)
        print('cached immediately', await pg.locator('.hbody p').count())
        await pg.locator('.hart .btn').click()
        print('article store', await pg.evaluate("()=>Object.values(__G.ai.art).map(a=>a.src+':'+a.byline)"))
        print('REQS', len(reqs), json.dumps([{k:(v if k in ('kind',) else {kk:vv for kk,vv in v.items() if kk in ('term','turn','date','session','topic','polls','media','h')}) for k,v in r.items()} for r in reqs])[:1400])
        print('ERRORS',errs[:8]); await b.close()
asyncio.run(main())
