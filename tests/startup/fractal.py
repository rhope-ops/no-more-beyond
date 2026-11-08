"""Fresh-context menu media timing, with a deliberately delayed gameplay script."""
import json,mimetypes,sys,threading,http.server,functools,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.venv/testdeps'))
from playwright.sync_api import sync_playwright
mimetypes.add_type('text/javascript','.mjs')
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
class TestServer(http.server.ThreadingHTTPServer):
 request_queue_size=64
srv=TestServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']);page=b.new_page(reduced_motion="no-preference");errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script('''window.startupEvents=[];for(const name of ['DOMContentLoaded','loadeddata','playing','error'])document.addEventListener(name,e=>{if(name==='DOMContentLoaded'||e.target.matches?.('.fractal-video'))startupEvents.push({name,at:performance.now()});},true);new MutationObserver(()=>startupEvents.push({name:'motion',value:document.documentElement?.dataset.signalMotion,at:performance.now()})).observe(document,{subtree:true,attributes:true,attributeFilter:['data-signal-motion']});new PerformanceObserver(list=>{for(const e of list.getEntries())startupEvents.push({name:'longtask',at:e.startTime,duration:e.duration});}).observe({type:'longtask',buffered:true});''')
  page.route('**/catalog.js*',lambda route:(time.sleep(1.5),route.continue_()))
  page.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html',timeout=120000)
  try:page.wait_for_function("document.querySelector('.start-fractal .fractal-video')?.currentTime>0",timeout=30000)
  except Exception:
   print(page.evaluate("JSON.stringify({events:startupEvents,root:document.documentElement.dataset,host:document.querySelector('.start-fractal')?.dataset,video:[...document.querySelectorAll('.fractal-video')].map(v=>({src:v.currentSrc,paused:v.paused,ready:v.readyState,network:v.networkState,error:v.error?.message})),hidden:document.hidden})"),flush=True);print(errors,flush=True);raise
  r=page.evaluate("({events:startupEvents,video:performance.getEntriesByType('resource').filter(e=>e.name.includes('menu-fractal.mp4')).map(e=>({start:e.startTime,end:e.responseEnd,size:e.transferSize})),time:document.querySelector('.fractal-video').currentTime})");r['errors']=errors
  if '--assert-early' in sys.argv:
   page.evaluate('NMBStartFractal.setPaused(true)');page.wait_for_function("document.querySelector('.fractal-video').paused")
   page.evaluate('NMBStartFractal.setPaused(false)');page.wait_for_function("!document.querySelector('.fractal-video').paused")
   page.emulate_media(reduced_motion='reduce');page.wait_for_function("document.querySelector('.fractal-video').paused")
   page.emulate_media(reduced_motion='no-preference');page.wait_for_function("!document.querySelector('.fractal-video').paused")
   page.evaluate("document.getElementById('menu').classList.add('hidden')");page.wait_for_function("document.querySelector('.fractal-video').paused")
   r['lifecycle']='pause, resume, reduced motion and hidden menu PASS'
  print(json.dumps(r,indent=2));Path(sys.argv[1]).write_text(json.dumps(r,indent=2)+'\n',encoding='utf-8');b.close()
  if '--assert-early' in sys.argv:
   first=min(e['at'] for e in r['events'] if e['name']=='playing');dom=min(e['at'] for e in r['events'] if e['name']=='DOMContentLoaded');assert first<dom and not errors,(first,dom,errors);print('EARLY FRACTAL PASS')
finally:srv.shutdown()
