"""Capture a fixed-clock v52 scene: before <reference-tree>, then after [working-tree]."""
import asyncio,hashlib,json,sys,subprocess
from pathlib import Path
OUTPUT=Path(__file__).resolve().parents[2]/'docs/audit'
ROOT=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tools'))
from equiv import INIT
from equiv_scenarios import Server,BROWSER_ARGS
from playwright.async_api import async_playwright
label=sys.argv[1]
PROOF_INIT='const __proofNativeRAF=window.requestAnimationFrame.bind(window);\n'+INIT+'''\nwindow.__proofRafActive=true;window.requestAnimationFrame=fn=>fn===globalThis.frame||!window.__proofRafActive?0:__proofNativeRAF(()=>fn(90000));'''
SCENE="""() => {
 __equivReset();meta.settings.sound=false;meta.settings.musicVolume=0;start();sound=false;
 drop=0;impact=0;time=runClock=90;__equivAdvance(90000);cameraZoom=.8;floorDirty=true;
 p.inv=1e9;mouse.down=false;
 const positions=[[-180,-50],[-140,110],[-20,-180],[200,160],[-220,140],[40,170],[230,-60],[100,40]];
 for(let i=0;i<8;i++){const e=makeEnemy();if(!e)throw Error('missing visual fixture enemy');configureProbe(e,i,false,false);Object.assign(e,{x:positions[i][0],y:positions[i][1],emerge:0,hp:1e8,maxHp:1e8,speed:0,baseSpeed:0});markGridDirty(e);}
 rebuildEnemyGrid();acquireWeapon('NAM');p.nvn=1e6;mouse.x=W/2+150;mouse.y=H/2-50;
 p.nabCd=0;nabAim=true;throwNab();const vortex=namCores.at(-1);if(!vortex)throw Error('missing vortex');
 Object.assign(vortex,{x:80,y:-70,stage:'vortex',t:.5,siphoned:12});
 p.nabCd=0;nabAim=true;throwNab();const burst=namCores.at(-1);if(burst===vortex)throw Error('missing burst core');
 Object.assign(burst,{x:-110,y:40,stage:'vortex',t:.6,siphoned:8});nab=burst;detonateNab();rebuildRingCores();
 draw();
 return {version:GAME.version,types:enemies.map(e=>e.type),cores:namCores.length,bursts:namBursts.length,
  lensFrames:typeof relicLensFrames==='undefined'?0:relicLensFrames.length,
  holeFrames:typeof siegeHoleFrames==='undefined'?0:siegeHoleFrames.length};
}"""
async def main():
 errors=[]
 with Server(ROOT) as url:
  async with async_playwright() as pw:
   browser=await pw.chromium.launch(args=BROWSER_ARGS)
   try:
    page=await browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1)
    page.on('pageerror',lambda e:errors.append(str(e)))
    await page.add_init_script(PROOF_INIT)
    await page.goto(url+'/index.html',timeout=120000)
    await page.wait_for_function("typeof start==='function'&&relicReady&&siegeArtReady&&document.getElementById('nmb-load').classList.contains('done')&&getComputedStyle(document.getElementById('nmb-load')).opacity==='0'",timeout=120000)
    await page.evaluate('document.fonts.ready')
    scene=await page.evaluate(SCENE)
    await page.evaluate('() => {sfxInit();return sfxLoading;}')
    await page.wait_for_timeout(250)
    await page.wait_for_function("document.getElementById('nmb-load').classList.contains('done')&&getComputedStyle(document.getElementById('nmb-load')).opacity==='0'",timeout=120000)
    png=OUTPUT/f'block-0-3a-{label}.png'
    await page.evaluate('window.__proofRafActive=false')
    await page.wait_for_timeout(100)
    await page.screenshot(path=str(png),animations='disabled',timeout=120000)
    assert not errors,errors
    result={'scene':scene,'errors':errors,'pngSha256':hashlib.sha256(png.read_bytes()).hexdigest(),
     'runtimeSourceFingerprint':hashlib.sha256(b''.join(p.name.encode()+p.read_bytes() for p in sorted(list(ROOT.glob('*.js'))+list(ROOT.glob('*.mjs'))+[ROOT/'index.html']))).hexdigest(),
     'head':subprocess.run(['git','rev-parse','HEAD'],cwd=ROOT,text=True,capture_output=True).stdout.strip() or (sys.argv[3] if len(sys.argv)>3 else 'archived tree; see source fingerprint')}
    (OUTPUT/f'block-0-3a-{label}.json').write_text(json.dumps(result,indent=2)+'\n')
    print(label,json.dumps(result),flush=True)
   finally:await browser.close()
asyncio.run(main())
