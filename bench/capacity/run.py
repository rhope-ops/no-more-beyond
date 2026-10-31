"""Native GPU capacity sweep. Explicit --software is a diagnostic fallback, not device FPS."""
import argparse,json,mimetypes,sys,functools,http.server,threading
from pathlib import Path
from urllib.parse import urlencode
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.venv/testdeps'))
from playwright.sync_api import sync_playwright
mimetypes.add_type('text/javascript','.mjs')
p=argparse.ArgumentParser();p.add_argument('--all',action='store_true');p.add_argument('--edge',action='store_true');p.add_argument('--software',action='store_true');p.add_argument('--headed',action='store_true');p.add_argument('--counts',default='0,250,500,1000,2000,4000,8000,16000,32000');p.add_argument('--multipliers',default='1,2');p.add_argument('--seconds',default='8');p.add_argument('--warm',default='3');p.add_argument('--width',type=int,default=1920);p.add_argument('--dpr',type=float,default=1);p.add_argument('--height',type=int,default=1080);p.add_argument('--output',default='bench/results/capacity.json');a=p.parse_args()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  args=['--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion']
  if a.software:args+=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  browser=pw.chromium.launch(headless=not a.headed,args=args,channel="msedge" if a.edge else None)
  page=browser.new_page(viewport={'width':a.width,'height':a.height},device_scale_factor=a.dpr)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  partial=[]
  def message(msg):
   if msg.type=='log':
    print(msg.text,flush=True)
    try:
     row=json.loads(msg.text)
     if isinstance(row,dict) and 'multiplier' in row:
      partial.append(row);Path(a.output+'.partial.json').write_text(json.dumps({'gpu':gpu,'rows':partial},indent=2)+'\n')
    except (ValueError,NameError):pass
  page.on('console',message)
  gpu=browser.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  print('GPU',json.dumps(gpu['devices']),flush=True)
  page.goto(f'http://127.0.0.1:{server.server_address[1]}/bench/capacity.html?'+urlencode({'counts':a.counts,'multipliers':a.multipliers,'seconds':a.seconds,'warm':a.warm,'all':'1' if a.all else '0'}))
  page.evaluate("window.addEventListener('message',e=>{if(e.data.partial){window.CAPACITY_PARTIAL=e.data.partial;console.log(JSON.stringify(e.data.partial.rows.at(-1)));}})")
  page.wait_for_function('window.CAPACITY_RESULTS',timeout=900000)
  result=page.evaluate('window.CAPACITY_RESULTS');result['gpu']=gpu;result['pageErrors']=errors;result['mode']='software diagnostic' if a.software else 'native graphics requested';result['headless']=not a.headed
  Path(a.output).write_text(json.dumps(result,indent=2)+'\n');page.screenshot(path=str(ROOT/'bench/results/capacity.png'));browser.close()
  print('SAVED',a.output,flush=True)
  if result.get('error') or errors:sys.exit(1)
finally:server.shutdown()

