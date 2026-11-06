"""Exercise the real canonical bench setup for each minus-one ownership scenario."""
import json,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv_scenarios import Server,BROWSER_ARGS,INIT
from playwright.sync_api import sync_playwright
text=(ROOT/'bench.js').read_text();scenarios='const SCENARIOS ='+text.split('  const SCENARIOS =',1)[1].split('  const WARMUP =',1)[0]
rng=text[text.index('  let seed ='):text.index('  const SCENARIOS =')]
helpers='const hash="#bench";\n  const params ='+text.split('  const params =',1)[1].split('  const regular =',1)[0]
setup='function setup(s) {'+text.split('  function setup(s) {',1)[1].split('  function hold(s) {',1)[0]
script='''() => {
 RNG
 SCENARIOS
 HELPERS
 SETUP
 const results=[];
 for(const code of ['BLK','SLC','SWP','NAM','DRN','CLR']){
  const id='arsenal-no-'+code.toLowerCase(),s=SCENARIOS.find(s=>s.id===id);if(!s)throw Error('missing '+id);
  setup(s);const owned=RING_WEAPONS.filter(k=>hasWeapon(k));
  if(owned.length!==5||owned.includes(code))throw Error('incorrect ownership '+JSON.stringify({id,owned}));
  if(mouse.down!==(code!=='BLK'))throw Error('incorrect BMR held state');
  for(let i=0;i<12;i++){__equivAdvance(1000/60);update(1/60);}draw();
  if(code==='BLK'&&weaponTotals[0]!==0)throw Error('excluded BMR emitted damage');
  results.push({id,owned,bmrHeld:mouse.down});
 }
 return results;
}'''.replace('RNG\n',rng+'\n',1).replace('HELPERS\n',helpers+'\n',1).replace('SCENARIOS\n',scenarios+'\n',1).replace('SETUP\n',setup+'\n',1)
with Server(ROOT) as url,sync_playwright() as pw:
 browser=pw.chromium.launch(args=BROWSER_ARGS);page=browser.new_page(viewport={'width':640,'height':360});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(INIT);page.goto(url+'/index.html',timeout=120000);page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady",timeout=120000)
 results=page.evaluate(script);browser.close();assert not errors,errors
 (ROOT/'docs/audit/frame-spikes-arsenal.json').write_text(json.dumps({'results':results,'errors':errors},indent=2)+'\n');print('ARSENAL PASS: six exact ownership exclusions, absent BMR cannot fire, drawing error-free')
