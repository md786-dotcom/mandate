import asyncio, os, sys
from playwright.async_api import async_playwright
# usage: av.py outdir WxH step...   steps: click:TEXT css:SEL shot:name js:CODE wait:ms key:K
async def main():
    out=sys.argv[1]; W,H=map(int,sys.argv[2].split('x')); os.makedirs(out,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={'width':W,'height':H},device_scale_factor=1,has_touch=W<1000,is_mobile=W<1000)
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)[:300])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
        await pg.goto(os.environ.get('URL','http://localhost:8770/')); await pg.wait_for_timeout(1800)
        n=0
        for st in sys.argv[3:]:
            k,_,v=st.partition(':')
            try:
                if k=='click': await pg.get_by_text(v,exact=False).first.click(timeout=3000)
                elif k=='nav': await pg.locator('.nav button',has_text=v).first.click(timeout=3000)
                elif k=='btn': await pg.get_by_role('button',name=v).first.click(timeout=3000)
                elif k=='css': await pg.locator(v).first.click(timeout=3000)
                elif k=='shot': n+=1; await pg.wait_for_timeout(250); await pg.screenshot(path=f'{out}/{n:02d}_{v}.png')
                elif k=='js': print('js:',str(await pg.evaluate(v))[:600])
                elif k=='wait': await pg.wait_for_timeout(int(v))
                await pg.wait_for_timeout(150)
            except Exception as e: print('STEPFAIL',st,str(e)[:120])
        print('errors',errs[:6]); await b.close()
asyncio.run(main())
