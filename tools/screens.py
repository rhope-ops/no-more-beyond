#!/usr/bin/env python3
"""Screenshot the menus: the game's start screen and every sub-screen, or a preview page's screens.

  python3 tools/screens.py                          # game: start, skills, history, settings, pause, results
  python3 tools/screens.py --view 2560x1263@1.5     # the Administrator's window size
  python3 tools/screens.py --preview menu-claude    # previews/menu-claude.html (screens switched with its go(id))
  python3 tools/screens.py --out /tmp/shots         # default: <scratch>/screens next to the system temp dir

Prints page errors. Look at the PNGs with an image viewer (or Claude's Read tool) after any menu/CSS change.
"""
import argparse, asyncio, socket, subprocess, sys, tempfile, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from equiv_scenarios import BROWSER_ARGS

ROOT = Path(__file__).resolve().parents[1]
GAME_SUBSCREENS = [('open-skills', 'skills-back', 'skills'), ('open-history', 'history-back', 'history'), ('open-settings', 'settings-back', 'settings')]
PREVIEW_SCREENS = ['menu', 'skills', 'records', 'settings', 'pause', 'results']


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


async def shoot(o):
    w, rest = o.view.split('x')
    h, dpr = (rest.split('@') + ['1'])[:2]
    out = Path(o.out)
    out.mkdir(parents=True, exist_ok=True)
    tag = f'{w}x{h}'
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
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
            if o.preview:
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


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--view', default='1600x900@1')
    a.add_argument('--preview', help='name of a previews/*.html page instead of the game')
    a.add_argument('--out', default=str(Path(tempfile.gettempdir()) / 'nmb-screens'))
    asyncio.run(shoot(a.parse_args()))


if __name__ == '__main__':
    main()
