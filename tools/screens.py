#!/usr/bin/env python3
"""Screenshot the menus: the game's start screen and every sub-screen, or a preview page's screens.

  python3 tools/screens.py                          # game: start, skills, history, settings, pause, results
  python3 tools/screens.py --view 2560x1263@1.5     # Tyler's window size
  python3 tools/screens.py --preview menu-claude    # previews/menu-claude.html (screens switched with its go(id))
  python3 tools/screens.py --atlas-zooms 2.35 1.75 1.25 0.42 --tag after --out /tmp/atlas
  python3 tools/screens.py --root /tmp/reference --atlas-zooms 2.35 1.75 1.25 0.42 --tag before --out /tmp/atlas
  python3 tools/screens.py --out /tmp/shots         # default: <scratch>/screens next to the system temp dir

Prints page errors. Look at the PNGs with an image viewer (or Claude's Read tool) after any menu/CSS change.
"""
import argparse, asyncio, json, socket, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from equiv_scenarios import BROWSER_ARGS
from equiv import INIT

ROOT = Path(__file__).resolve().parents[1]
GAME_SUBSCREENS = [('open-skills', 'skills-back', 'skills'), ('open-history', 'history-back', 'history'), ('open-settings', 'settings-back', 'settings')]
PREVIEW_SCREENS = ['menu', 'skills', 'records', 'settings', 'pause', 'results']


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


async def atlas_shots(pg, o, snap):
    # Freeze simulation/RAF and seed artwork; sprites use the live GPU/fallback renderer.
    await pg.add_init_script(INIT)
    await pg.goto(o.url + '/index.html', timeout=120000)
    await pg.wait_for_function("typeof start==='function' && projectedAtlas.length===GAME.probes.length", timeout=120000)
    await pg.evaluate("document.fonts.ready")
    await pg.evaluate("""() => {
      start(); drop=0; time=0; sound=false;
      for (const id of ['native-hud','hud','foot','pause','notice','ability-dock','nmb-load']) document.getElementById(id)?.style.setProperty('display','none','important');
      const label=document.createElement('div'); label.id='atlas-label';
      label.style.cssText='position:fixed;top:12px;left:12px;color:#eee;font:16px monospace;z-index:9999;white-space:pre';document.body.append(label);
    }""")
    if o.renderer == 'canvas':
        await pg.evaluate("gpuSwarm=null;swarmCanvas.style.visibility='hidden'")
    samples=[]
    for zoom in o.atlas_zooms:
        info=await pg.evaluate("""zoom => {
          cameraZoom=cameraTarget=pressureCamera=zoom; viewShakeX=viewShakeY=0;
          enemies.length=0;
          for(let row=0;row<4;row++) for(const def of GAME.probes) {
            makeEnemy();const e=enemies.at(-1),sx=W*(def.id+.5)/GAME.probes.length,sy=H*(.24+row*.21);
            const a=(sx-W/2)/(.866*zoom),b=(sy-H/2)/(.5*zoom);
            Object.assign(e,{type:def.id,x:p.x+(a+b)/2,y:p.y+(b-a)/2,hp:1e9,emerge:0,captured:false,bossKind:-1,hit:0,elite:!!(row%2),giant:row>=2,bodyScale:row>=2?3:1});
          }
          floorCtx.setTransform(1,0,0,1,0,0);floorCtx.fillStyle='#142027';floorCtx.fillRect(0,0,floorCanvas.width,floorCanvas.height);
          ctx.clearRect(0,0,canvas.width,canvas.height);perf.drawn=perf.culled=0;drawSwarm();
          document.getElementById('atlas-label').textContent=`${gpuSwarm?'WEBGL2':'CANVAS'}  ZOOM ${zoom}  /  NORMAL, ELITE, GIANT, GIANT ELITE (ROWS)\n`+GAME.probes.map(d=>d.nick).join(' / ');
          const gl=gpuSwarm;
          return {zoom,renderer:gl?'WebGL2':'Canvas',drawn:perf.drawn,atlas:[GAME.art.atlasWidth,GAME.art.atlasHeight],mipLevel:gl?gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL):null};
        }""",zoom)
        if info['renderer'] != ('WebGL2' if o.renderer == 'gpu' else 'Canvas'):
            raise RuntimeError('Requested atlas renderer unavailable: ' + str(info))
        samples.append(info)
        await snap(f'{o.tag}-{o.renderer}-zoom-{zoom}')
    (Path(o.out)/f'{o.tag}-{o.renderer}.json').write_text(json.dumps(samples,indent=2)+'\n')


async def shoot(o):
    w, rest = o.view.split('x')
    h, dpr = (rest.split('@') + ['1'])[:2]
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    tag = f'{w}x{h}'
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(Path(o.root).resolve())], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(.8)
    files = []
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(args=BROWSER_ARGS)
            pg = await b.new_page(viewport={'width': int(w), 'height': int(h)}, device_scale_factor=float(dpr))
            errors = []
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            async def snap(name):
                f = out / f'{o.preview or "game"}-{name}-{tag}.png'
                await pg.screenshot(path=str(f)); files.append(f)
            if o.atlas_zooms:
                o.url=f'http://127.0.0.1:{port}'
                await atlas_shots(pg,o,snap)
            elif o.preview:
                await pg.goto(f'http://127.0.0.1:{port}/previews/{o.preview}.html'); await pg.wait_for_timeout(1500)
                for s in PREVIEW_SCREENS:
                    ok = await pg.evaluate(f"()=>typeof go==='function'&&!!document.getElementById('{s}')&&(go('{s}'),true)")
                    if ok:
                        await pg.wait_for_timeout(700); await snap(s)
            else:
                await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(6000)
                await snap('1-start')
                for i, (open_id, back_id, name) in enumerate(GAME_SUBSCREENS, 2):
                    await pg.evaluate(f"()=>document.getElementById('{open_id}').click()"); await pg.wait_for_timeout(1200)
                    await snap(f'{i}-{name}')
                    await pg.evaluate(f"()=>document.getElementById('{back_id}')?.click()"); await pg.wait_for_timeout(500)
                await pg.evaluate('()=>start()'); await pg.wait_for_timeout(2500)
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(800); await snap('5-pause')
                await pg.evaluate("()=>document.getElementById('retire').click()"); await pg.wait_for_timeout(1500); await snap('6-results')
            await b.close()
    finally:
        srv.terminate()
    for f in files:
        print(f)
    if errors:
        print('page errors:', errors[:5])
        raise RuntimeError('Screenshot page errors')


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--view', default='1600x900@1')
    a.add_argument('--root', default=str(ROOT), help='Checkout to serve (before/after comparisons)')
    a.add_argument('--atlas-zooms', nargs='+', type=float, help='Live probe atlas contact sheets at these zooms; frozen simulation, neutral background')
    a.add_argument('--renderer', choices=['gpu','canvas'], default='gpu', help='Atlas mode only')
    a.add_argument('--tag', default='atlas', help='Atlas screenshot filename prefix')
    a.add_argument('--preview', help='name of a previews/*.html page instead of the game')
    a.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'nmb-screens'))
    asyncio.run(shoot(a.parse_args()))


if __name__ == '__main__':
    main()
