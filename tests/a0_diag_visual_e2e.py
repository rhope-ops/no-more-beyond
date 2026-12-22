"""TEMPORARY diagnostic (removed before the pull request). Real S2 start flow in fresh worlds until the time ends; dumps the state each time Q does not open the menu. argv: secs [throttle]"""
import sys, json, functools, threading, http.server, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import m25_s2_live_ui_visual_e2e as T
from playwright.sync_api import sync_playwright
secs=420.0; rate=1
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(T.QuietHandler,directory=str(T.ROOT)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
end=time.time()+secs
INS="""()=>{window.__log=[];const L=(k,v)=>__log.push([Math.round(performance.now()),k,v]);
 const r=__nmb.renderer,o=r.screenToWorld;r.screenToWorld=function(...a){const h=o.apply(this,a);L('s2w',[...a.map(Math.round),h&&h.hit]);return h};
 addEventListener('keydown',e=>L('key',[e.key,e.target.tagName,e.target.id,__nmb.getEngine().phase]),true);
 addEventListener('pointermove',e=>L('move',[Math.round(e.clientX),Math.round(e.clientY),e.target.tagName,e.target.id]),true);
 new MutationObserver(()=>L('radial',document.getElementById('radial').className)).observe(document.getElementById('radial'),{attributes:true,attributeFilter:['class']});
 for(const i of ['modalMenu','modalGuide','modalIntrospection','modalWorld','modalDirective','modalEnd','modalCollapse','modalMiracle']){const m=document.getElementById(i);if(m)new MutationObserver(()=>L('modal',[i,m.hidden,__nmb.getEngine().phase])).observe(m,{attributes:true,attributeFilter:['hidden']});}}"""
with sync_playwright() as pw:
    n=bad=0
    while time.time()<end and bad<4:
        b=T.launch(pw.chromium,headless=True); t0=time.time()
        c=b.new_context(viewport={"width":1280,"height":720}); page=c.new_page(); errs=[]
        page.on("pageerror",lambda e:errs.append(str(e)))
        page.goto(f"http://127.0.0.1:{srv.server_port}/v2.html",wait_until="domcontentloaded")
        page.wait_for_function("() => Boolean(window.__nmb && window.__nmb.renderer)")
        if rate>1: c.new_cdp_session(page).send("Emulation.setCPUThrottlingRate",{"rate":rate})
        page.evaluate(INS)
        page.mouse.move(640,360); page.keyboard.press("Space")
        page.wait_for_selector("#directiveGrid button",state="visible"); page.click("#directiveGrid button >> nth=0")
        page.evaluate("""()=>{const e=__nmb.getEngine();if(e.phase==='introspection'){e.confirmIntrospectionPools();const m=document.getElementById('modalIntrospection');if(m)m.hidden=true;}}""")
        page.wait_for_function("()=>__nmb.getEngine().phase==='accumulation'"); T.engine_state(page); T.grant(page)
        page.evaluate("()=>{const e=__nmb.getEngine(),c=e.bivouacs[0];for(let i=0;i<200;i++)e.spawnProbe(c.x+0.004,c.y+0.002,0,1,0)}")
        pos=T.core_screen(page); page.mouse.move(pos["x"],pos["y"]); page.keyboard.press("q"); n+=1
        time.sleep(.3); took=round(time.time()-t0,2)
        if not page.evaluate("()=>document.getElementById('radial').classList.contains('open')"):
            bad+=1; print('BAD',took,pos,errs,json.dumps(page.evaluate("()=>{const e=__nmb.getEngine();return {seed:e.seed,phase:e.phase,t:e.totalTime,z:__nmb.renderer.zoom,log:__log}}")),flush=True)
        elif n<4: print('OK',took,json.dumps(page.evaluate("()=>__log")),flush=True)
        b.close()
    print('tries',n,'bad',bad)

sys.exit(1)
