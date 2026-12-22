"""TEMPORARY diagnostic (removed before the pull request). Real S2 start flow in fresh worlds until the time ends; dumps the state each time Q does not open the menu. argv: secs [throttle]"""
import sys, json, functools, threading, http.server, time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import m25_s2_live_ui_visual_e2e as T
from playwright.sync_api import sync_playwright
secs=240.0; rate=1
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(T.QuietHandler,directory=str(T.ROOT)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
end=time.time()+secs
GLW="""(()=>{window.__laf=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>300)__laf.push({s:Math.round(e.startTime),d:Math.round(e.duration),render:Math.round(e.renderStart),style:Math.round(e.styleAndLayoutStart),block:Math.round(e.blockingDuration),js:e.scripts.map(x=>[x.invoker,Math.round(x.duration)])})}).observe({type:'long-animation-frame',buffered:true});
 window.__hb=[];let hb=performance.now();setInterval(()=>{const n=performance.now();if(n-hb>300)__hb.push([Math.round(hb),Math.round(n-hb)]);hb=n},20);window.__gl=[];window.__fr=[];let fn=0,cur='';
 const P=WebGL2RenderingContext.prototype;for(const k of Object.getOwnPropertyNames(P)){const d=Object.getOwnPropertyDescriptor(P,k);if(!d||typeof d.value!=='function')continue;const f=d.value;
  P[k]=function(...a){const t=performance.now();const r=f.apply(this,a);const e=performance.now()-t;if(e>80)__gl.push([Math.round(t),Math.round(e),k,fn,(new Error().stack.split('\\n').slice(2,5).map(x=>x.trim().replace(/http.*\\/src\\//,'')).join(' < '))]);return r}}
 const C=CanvasRenderingContext2D.prototype;for(const k of ['drawImage','fillText','getImageData','fillRect','clearRect','stroke','fill','measureText']){const f=C[k];C[k]=function(...a){const t=performance.now();const r=f.apply(this,a);const e=performance.now()-t;if(e>80)__gl.push([Math.round(t),Math.round(e),'2d.'+k,fn]);return r}}
 const o=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>o(t=>{const s=performance.now();fn++;f(t);const e=performance.now()-s;if(e>80)__fr.push([Math.round(s),Math.round(e),fn])});})()"""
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
        page.add_init_script(GLW)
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
            bad+=1; print('BAD',took,pos,errs,json.dumps(page.evaluate("()=>{const e=__nmb.getEngine();return {seed:e.seed,phase:e.phase,t:e.totalTime,z:__nmb.renderer.zoom,log:__log,laf:__laf,hb:__hb,gl:__gl,fr:__fr}}")),flush=True)
        elif n<6 or took>3: print('OK',took,json.dumps(page.evaluate("()=>({laf:__laf,hb:__hb,gl:__gl,fr:__fr,total:Math.round(performance.now()),log:__log.map(l=>[l[0],l[1],String(l[2]).slice(0,40)])})")),flush=True)
        b.close()
    print('tries',n,'bad',bad)

sys.exit(1)
