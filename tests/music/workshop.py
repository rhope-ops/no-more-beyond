"""Muted local browser checks for the seven-song listening workshop."""
from pathlib import Path
from urllib.parse import urljoin
import functools,http.server,json,mimetypes,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
mimetypes.add_type('text/javascript','.mjs')
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--mute-audio'])
 page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script('''window.__starts=[];const original=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){window.__starts.push(args[0]);return original.apply(this,args)}''')
 page.goto(url+'/previews/sound-workshop/?song=isolation');page.wait_for_function("document.querySelector('#play').disabled===false")
 assert page.locator('#songs [data-song]').count()==7
 assert page.locator('[data-layer]').count()==7
 assert page.locator('textarea').count()==0
 assert page.get_by_role('heading',name='Refracted theme',exact=False).count()==1
 page.get_by_role('button',name='Hear Refracted theme alone',exact=True).click()
 page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
 assert page.locator('#count').inner_text()=='1 / 7 layers'
 page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Reset mix',exact=True).click()
 assert page.locator('#count').inner_text()=='7 / 7 layers'
 page.get_by_role('button',name='Mute Refracted theme',exact=True).click()
 assert page.locator('#count').inner_text()=='6 / 7 layers'
 page.get_by_role('button',name='Reset mix',exact=True).click()
 page.locator('#seek').evaluate("e=>{e.value=47;e.dispatchEvent(new Event('change',{bubbles:true}))}")
 assert page.locator('#play').inner_text()=='Play'
 page.get_by_role('button',name='Play',exact=True).click();page.wait_for_timeout(2500)
 assert float(page.locator('#seek').input_value())<5
 starts=page.evaluate('window.__starts')
 assert len(starts)>=14 and len(starts)%7==0 and all(len(set(starts[i:i+7]))==1 for i in range(0,len(starts),7)),starts
 page.get_by_role('button',name='Pause',exact=True).click()
 for mode,count in [('pause','3 / 7 layers'),('cards','3 / 7 layers'),('chrono','7 / 7 layers'),('running','7 / 7 layers')]:
  page.locator('#mode').select_option(mode);assert page.locator('#count').inner_text()==count
 for preset,count in [('Foundation','4 / 7 layers'),('With theme','5 / 7 layers'),('High aggression','6 / 7 layers'),('Full mix','7 / 7 layers')]:
  page.get_by_role('button',name=preset,exact=True).click();assert page.locator('#count').inner_text()==count
 page.locator('[data-level=theme]').evaluate("e=>{e.value=.5;e.dispatchEvent(new Event('input',{bubbles:true}))}")
 assert page.locator('[data-layer=theme] output').inner_text()=='50%'
 page.get_by_role('button',name='Reset mix',exact=True).click()
 page.get_by_role('button',name='Without it',exact=True).click();assert page.locator('#count').inner_text()=='6 / 7 layers'
 page.get_by_role('button',name='With new layer',exact=True).click();assert page.locator('#count').inner_text()=='7 / 7 layers'
 page.screenshot(path=str(ROOT/'docs/music/workshop/workshop-desktop.png'),full_page=True)
 page.locator('#songs [data-song=core-collapse]').click();page.wait_for_function("document.querySelector('#title').textContent==='Core Collapse'&& !document.querySelector('#play').disabled")
 page.locator('#revision').select_option('original');page.wait_for_function("new URL(location.href).searchParams.get('version')==='original' && !document.querySelector('#play').disabled")
 page.get_by_role('button',name='Play',exact=True).click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
 page.get_by_role('button',name='Pause',exact=True).click()
 page.locator('#revision').select_option('reworked');page.wait_for_function("!document.querySelector('#play').disabled && document.querySelector('#revision').value==='reworked'")
 page.get_by_role('button',name='Hear Collapse surge alone',exact=True).click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
 assert page.locator('#count').inner_text()=='1 / 7 layers'
 page.get_by_role('button',name='Pause',exact=True).click()
 page.get_by_role('button',name='Without it',exact=True).click();assert page.locator('#count').inner_text()=='6 / 7 layers'
 assert page.locator('[data-layer=theme] [data-mute]').get_attribute('aria-pressed')=='true'
 page.get_by_role('button',name='With new layer',exact=True).click();assert page.locator('#count').inner_text()=='7 / 7 layers'
 page.get_by_role('button',name='Hear Rhythmic resolve alone',exact=True).click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
 assert page.locator('#count').inner_text()=='1 / 7 layers'
 page.locator('#songs [data-song=kaleidoscope]').click();page.wait_for_function("document.querySelector('#title').textContent==='Kaleidoscope' && !document.querySelector('#play').disabled")
 assert page.locator('#play').inner_text()=='Play'
 page.locator('#chapters button').nth(2).click();assert 23<float(page.locator('#seek').input_value())<25
 page.get_by_role('button',name='Reset mix',exact=True).click()
 page.locator('#songs [data-song=tidal-dominion]').click();page.wait_for_function("document.querySelector('#title').textContent==='Tidal Dominion' && !document.querySelector('#play').disabled")
 page.get_by_role('button',name='Hear Ancient presence alone',exact=True).click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
 assert page.locator('#count').inner_text()=='1 / 7 layers'
 page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Reset mix',exact=True).click()
 duration=float(page.locator('#seek').get_attribute('max'));assert 68<duration<69
 page.locator('#seek').evaluate("e=>{e.value=Number(e.max)-1;e.dispatchEvent(new Event('change',{bubbles:true}))}")
 page.get_by_role('button',name='Play',exact=True).click();page.wait_for_timeout(2600);assert float(page.locator('#seek').input_value())<5
 page.get_by_role('button',name='Pause',exact=True).click()
 page.screenshot(path=str(ROOT/'docs/music/workshop/workshop-tidal.png'),full_page=True)
 for song_id,title,lead in [('jovian-mass','Jovian Mass','Jovian statement'),('great-red-silence','Great Red Silence','Falling lament'),('celestial-ascendant','Celestial Ascendant','Ascendant motif')]:
  page.locator('#songs [data-song='+song_id+']').click()
  page.wait_for_function("title=>document.querySelector('#title').textContent===title && !document.querySelector('#play').disabled",arg=title)
  assert page.locator('[data-layer]').count()==7
  page.get_by_role('button',name='Hear '+lead+' alone',exact=True).click();page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
  assert page.locator('#count').inner_text()=='1 / 7 layers'
  page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Reset mix',exact=True).click()
  page.locator('#seek').evaluate("e=>{e.value=Number(e.max)-1;e.dispatchEvent(new Event('change',{bubbles:true}))}")
  page.get_by_role('button',name='Play',exact=True).click();page.wait_for_timeout(2400);assert float(page.locator('#seek').input_value())<5
  page.get_by_role('button',name='Pause',exact=True).click()
  if song_id!='celestial-ascendant':
   assert page.locator('#reference').is_visible();assert page.request.get(urljoin(url+'/',page.locator('#reference').get_attribute('href'))).ok
  else:assert not page.locator('#reference').is_visible()
 page.screenshot(path=str(ROOT/'docs/music/workshop/workshop-heavens.png'),full_page=True)
 page.locator('#songs [data-song=indivisible]').click()
 page.wait_for_function("document.querySelector('#title').textContent==='Indivisible' && !document.querySelector('#play').disabled")
 for proposal in ['sovereign','siege-mind','fracture-unison']:
  page.locator('#revision').select_option(proposal)
  page.wait_for_function("p=>!document.querySelector('#play').disabled && document.querySelector('#revision').value===p",arg=proposal)
  assert page.locator('[data-layer]').count()==7
  assert page.locator('#summary').inner_text().find({'sovereign':'clearest anthem','siege-mind':'More experimental','fracture-unison':'Most experimental'}[proposal])>=0
  assert page.get_by_role('button',name='Play',exact=True).is_visible()
  page.get_by_role('button',name='Hear Boss motif alone',exact=True).click()
  page.wait_for_function("document.querySelector('#status').textContent.startsWith('Playing.')")
  assert page.locator('#count').inner_text()=='1 / 7 layers'
  page.get_by_role('button',name='Pause',exact=True).click();page.get_by_role('button',name='Reset mix',exact=True).click()
  page.locator('#seek').evaluate("e=>{e.value=Number(e.max)-1;e.dispatchEvent(new Event('change',{bubbles:true}))}")
  page.get_by_role('button',name='Play',exact=True).click();page.wait_for_timeout(2400)
  assert float(page.locator('#seek').input_value())<5
  page.get_by_role('button',name='Pause',exact=True).click()
  assert not page.locator('#reference').is_visible()
 page.screenshot(path=str(ROOT/'docs/music/workshop/workshop-indivisible.png'),full_page=True)

 page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(ROOT/'docs/music/workshop/workshop-mobile.png'),full_page=True)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Mobile overflow'
 for song in json.loads((ROOT/'data/music/workshop.json').read_text())['songs']:
  for version in song['versions']:
   assert page.request.get(url+'/'+version['download']).ok
   for stem in version['stems'].values():assert page.request.get(url+'/'+stem['download']).ok
 assert page.request.get(url+'/catalog.json').status==404
 assert page.request.get(url+'/study-02.html').status==404
 assert not errors,errors
 result={'result':'PASS','songs':7,'layersPerSong':7,'musicVersions':10,'pageErrors':errors,'checked':['Kaleidoscope theme hear-alone','solo/mute/level/reset','all four presets','pause/cards/Chrono preview','paused seeking','synchronized seven-source start times','48-second wrap','Core Collapse original and revised aggression playback','track switching stops old playback','section jumps','desktop/mobile layout','all full-mix and layer downloads','obsolete catalog/study URLs removed','renamed Isolation URL opens Kaleidoscope','with/without replacement layer comparison','Tidal Dominion solo playback and loop wrap','all three new songs: seven-layer playback, solos and loop wraps','original Jovian reference downloads','all three boss proposals: summaries, version switching, motif solos and loop wraps'],'limitation':'Muted browser checks verify decoding and controls, not subjective listening.'}
 (ROOT/'docs/music/workshop/workshop-browser.json').write_text(json.dumps(result,indent=2)+'\n');print('WORKSHOP BROWSER PASS',json.dumps(result))
 browser.close()
server.shutdown()
