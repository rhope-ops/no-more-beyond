#!/usr/bin/env python3
"""Measure the in-game mix: music bus vs SFX bus loudness (RMS dBFS), idle and while BMR fires.

  python3 tools/music/mixlive.py
  python3 tools/music/mixlive.py --seconds 12 --fire-x 200

Taps the two buses where they reach the audio destination (the SFX limiter is a DynamicsCompressor; everything else
is music) with AnalyserNodes, starts a real run, and averages RMS over the window. Uses the saved/default volume
settings (music 0.8, effects 0.55) and GAME.sfx.trim. Nov 3 baseline after the -9 dB trim: music -23.5, BMR fire -25.6.
Target set by the Administrator: music slightly (~2 dB) over effects.
"""
import argparse, asyncio, json, math, socket, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from equiv_scenarios import BROWSER_ARGS

ROOT = Path(__file__).resolve().parents[2]
TAP = """(()=>{const orig=AudioNode.prototype.connect;window.__taps={};
AudioNode.prototype.connect=function(dst,...a){if(dst instanceof AudioDestinationNode){const tag=this instanceof DynamicsCompressorNode?'sfx':'music';
let t=window.__taps[tag];if(!t){t=this.context.createAnalyser();t.fftSize=8192;window.__taps[tag]=t}orig.call(this,t)}return orig.call(this,dst,...a)}})();"""
SAMPLE = """()=>{const r={};for(const[k,t]of Object.entries(window.__taps||{})){const b=new Float32Array(t.fftSize);t.getFloatTimeDomainData(b);let s=0;for(const v of b)s+=v*v;r[k]=s/b.length}return r}"""


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


async def run(o):
    port = free_port()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '-d', str(ROOT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(.8)
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch(args=BROWSER_ARGS + ['--autoplay-policy=no-user-gesture-required'])
            pg = await b.new_page(viewport={'width': 1280, 'height': 720})
            await pg.add_init_script(TAP)
            await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(5000)
            await pg.mouse.click(640, 360); await pg.wait_for_timeout(500)
            await pg.evaluate('()=>start()'); await pg.wait_for_timeout(12000)  # music + samples decode
            res = {}
            for phase, down in (('music only', 'false'), ('BMR firing', 'true')):
                await pg.evaluate(f'()=>{{p.inv=1e9;mouse.down={down};mouse.x=W/2+{o.fire_x};mouse.y=H/2}}')
                await pg.wait_for_timeout(1500)
                acc = {}
                for _ in range(int(o.seconds / .15)):
                    for k, v in (await pg.evaluate(SAMPLE)).items():
                        acc.setdefault(k, []).append(v)
                    await pg.evaluate('()=>{p.inv=1e9;p.hp=p.max}')
                    await pg.wait_for_timeout(150)
                res[phase] = {k: round(10 * math.log10(max(1e-12, sum(v) / len(v))), 1) for k, v in acc.items()}
            res['settings'] = await pg.evaluate('()=>({music:meta.settings.musicVolume,effects:meta.settings.effectsVolume,trim:GAME.sfx.trim??1,menuTrack:!!musicRun})')
            await b.close()
            return res
    finally:
        srv.terminate()


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--seconds', type=float, default=9)
    a.add_argument('--fire-x', type=int, default=200, help='aim offset from screen centre while firing')
    r = asyncio.run(run(a.parse_args()))
    print(json.dumps(r, indent=1))
    f = r.get('BMR firing', {})
    if 'music' in f and 'sfx' in f:
        print(f"music minus effects while firing: {f['music'] - f['sfx']:+.1f} dB (target about +2)")


if __name__ == '__main__':
    main()
