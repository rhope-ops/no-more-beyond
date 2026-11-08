#!/usr/bin/env python3
"""Build the NMB Omniversal Tuner page and its publish folder.

  python3 tools/build_tuner.py                 # writes previews/omniversal-tuner.html and .venv/omni/
  python3 tools/build_tuner.py --out DIR       # publish folder elsewhere
  python3 tools/build_tuner.py --check         # exit 1 if previews/omniversal-tuner.html is stale
  python3 tools/build_tuner.py --test [--shots DIR]   # build, serve the publish set on a free port, load it headless

The page is assembled from previews/tuner/ (a-shell.html + the JS parts: b, c, w-*, d, e, f, h, each in name order). The build embeds, as data:
  - GAME as catalog.js leaves it (node evaluates catalog.js): the defaults of every "Game values" item;
  - SFX_DEF from system-sfx.js: the defaults of every "Sound effects" item;
  - every CSS custom property declared on :root in the game's stylesheets and index.html: the "Theme" item;
  - system-sfx.js itself, wrapped in a closure, so the SFX tab plays sounds with the game's own engine.
The publish folder holds index.html (the page) and game/ (a copy of the game with previews/tuner/omni-hook.js inserted
after catalog.js, and a music index with empty rotations: music is tuned on the Music Desk, not here). Each game file is
listed in OUT/files.json as {published path: repo path}; publish the page with that map as the Artifact `files`.
The numbers printed (files, MiB) are the publish size against the artifact limits (511 files / 256 MiB per version).
--test serves exactly the published file set, opens the Tuner, walks one item of each kind (canvas scene, game values,
every screen, theme, SFX), edits a value, and prints console errors and failed requests. TEST PASS means 0 of each and
that edits reached the live game; it says nothing about the shared save (claude.ai only) or real FPS.
"""
import argparse, functools, http.server, json, mimetypes, re, shutil, subprocess, sys, tempfile, threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'previews/tuner'
PAGE = ROOT / 'previews/omniversal-tuner.html'
NODE_EVAL = r"""
const fs=require('fs'),vm=require('vm');const [cat,sfx]=process.argv.slice(1);
const ctx={window:{},console};vm.createContext(ctx);vm.runInContext(fs.readFileSync(cat,'utf8')+';this.__G=GAME',ctx);
const m=fs.readFileSync(sfx,'utf8').match(/const SFX_DEF=(\{[\s\S]*?\n\});/);
process.stdout.write(JSON.stringify({game:ctx.__G,sfxdef:m?vm.runInNewContext('('+m[1]+')'):null}));
"""


def game_files():
    """Files the game loads: index.html references plus resources named in quotes in those files (art, fonts, assets,
    SFX samples, music modules, node field). Music audio and published music manifests are left out."""
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    refs = {r.split('?')[0] for r in re.findall(r'(?:src|href)="([^"#]+)"', html) if not r.startswith(('http', 'data:'))}
    texts = [html] + [(ROOT / r).read_text(encoding='utf-8', errors='ignore') for r in refs if (ROOT / r).suffix in ('.js', '.mjs', '.css', '.html') and (ROOT / r).exists()]
    for t in texts:
        refs |= set(re.findall(r"""['"(`]((?:art|fonts|assets|music)/[\w./-]+\.\w+)""", t))
    refs |= {'node-field.html', 'audio/sfx/samples.json', 'data/music/index.json'}
    for x in json.loads((ROOT / 'audio/sfx/samples.json').read_text()).values():
        refs.add('audio/sfx/' + x['file'])
    refs |= {str(p.relative_to(ROOT)) for p in (ROOT / 'music').glob('*.mjs')}
    refs |= {str(p.relative_to(ROOT)) for d in ('art', 'assets') for p in (ROOT / d).iterdir()}  # named at run time (e.g. siege-art.js builds names)
    return sorted(r for r in refs if (ROOT / r).is_file() and not r.startswith('audio/music/'))


def theme_vars(files):
    """Every --custom-property declared in a :root rule, per file (index.html = its inline <style> blocks)."""
    out = []
    for f in ['index.html'] + [f for f in files if f.endswith('.css')]:
        src = (ROOT / f).read_text(encoding='utf-8')
        if f == 'index.html':
            src = '\n'.join(re.findall(r'<style>(.*?)</style>', src, re.S))
        for block in re.findall(r'(?<![\w-]):root\s*\{([^}]*)\}', src):
            for name, val in re.findall(r'(--[\w-]+)\s*:\s*([^;]+)', block):
                out.append({'file': f, 'name': name, 'value': val.strip()})
    return out


def build(out):
    files = game_files()
    data = json.loads(subprocess.run(['node', '-e', NODE_EVAL, str(ROOT / 'catalog.js'), str(ROOT / 'system-sfx.js')], capture_output=True, text=True, check=True).stdout)
    data['theme'] = theme_vars(files)
    sfx_src = (ROOT / 'system-sfx.js').read_text(encoding='utf-8')
    # The game's SFX engine in its own scope; the shim stands in for the game globals it reads.
    engine = ("const SFXE=(()=>{var audioCtx=null,sound=true,state='menu',meta={settings:{effectsVolume:.8}};"
              "var NMBLoad={track:(id,label,p)=>p,after:f=>Promise.resolve().then(f)};"
              "var GAME={sfx:JSON.parse(JSON.stringify(OMNI_DATA.game.sfx))};GAME.sfx.base='game/audio/sfx/';GAME.sfx.ui=false;\n"
              + sfx_src +
              "\nreturn{GAME,SFX_DEF,sfx,sfxStop,sfxInit,sfxEffectsVolume,sfxBuffers,sfxVoices,get loading(){return sfxLoading},setCtx(c){audioCtx=c}};})();\n")
    order = 'bcwdefgh'  # core, terrain, modules, weapon pick modules (w-*), items, scenes, app, omni runtime
    parts = sorted((p for p in SRC.glob('*.js') if p.name[0] in order and p.name != 'omni-hook.js'), key=lambda p: (order.index(p.name[0]), p.name))
    shell = (SRC / 'a-shell.html').read_text(encoding='utf-8')
    page = (shell + '<script>\nconst OMNI_DATA=' + json.dumps(data, separators=(',', ':')) + ';\n' + engine
            + ''.join(p.read_text(encoding='utf-8') for p in parts) + '</script>\n')
    if out is None:
        return page, files
    out.mkdir(parents=True, exist_ok=True)
    (out / 'index.html').write_text(page, encoding='utf-8')
    g = out / 'game'
    (g / 'data/music').mkdir(parents=True, exist_ok=True)
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    tag = re.search(r'<script src="catalog\.js[^"]*"></script>', html).group(0)
    (g / 'index.html').write_text(html.replace(tag, tag + '<script src="omni-hook.js"></script>', 1), encoding='utf-8')
    (g / 'omni-hook.js').write_text((SRC / 'omni-hook.js').read_text(encoding='utf-8'), encoding='utf-8')
    idx = json.loads((ROOT / 'data/music/index.json').read_text())
    idx.update(inRunRotation=[], bossRotation=[], bossScore=None, menuTrack=None, note='Omniversal Tuner copy: no music (tuned on the Music Desk).')
    (g / 'data/music/index.json').write_text(json.dumps(idx, indent=1))
    rel = lambda p: str(p.relative_to(ROOT))
    fmap = {'game/' + f: f for f in files if f not in ('index.html', 'data/music/index.json')}
    fmap.update({'game/index.html': rel(g / 'index.html'), 'game/omni-hook.js': rel(g / 'omni-hook.js'), 'game/data/music/index.json': rel(g / 'data/music/index.json')})
    # the artifact service needs an explicit type for .opus (the game artifact serves them as audio/ogg)
    fmap = {k: ({'from': v, 'contentType': 'audio/ogg'} if v.endswith('.opus') else v) for k, v in fmap.items()}
    (out / 'files.json').write_text(json.dumps(fmap, indent=1))
    size = sum((ROOT / (s['from'] if isinstance(s, dict) else s)).stat().st_size for s in fmap.values()) + len(page.encode())
    print(f'page {len(page.encode()) / 1024:.0f} KB; {len(fmap) + 1} files, {size / 1048576:.1f} MiB (limits 511 files / 256 MiB); '
          f'GAME leaves embedded, {len(data["sfxdef"] or {})} SFX, {len(data["theme"])} theme vars')
    return page, files


def test(out, shots):
    """Serve OUT's publish set (page + files.json map) and drive the Tuner headless."""
    sys.path.insert(0, str(ROOT / 'tools'))
    from browser import launch
    from playwright.sync_api import sync_playwright
    site = Path(tempfile.mkdtemp(prefix='omni-site-'))
    # claude.ai wraps the page in this skeleton (charset, viewport, [hidden] rule); serve it the same way
    skel = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
            '<style>:root{color-scheme:light;box-sizing:border-box}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif}'
            'img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n')
    (site / 'index.html').write_text(skel + (out / 'index.html').read_text(encoding='utf-8') + '\n</body></html>', encoding='utf-8')
    for pub, src in json.loads((out / 'files.json').read_text()).items():
        (site / pub).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(ROOT / (src['from'] if isinstance(src, dict) else src), site / pub)
    mimetypes.add_type('text/javascript', '.mjs')
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(site)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors, failed, notes = [], [], []
    shot = lambda pg, name: shots and pg.screenshot(path=str(Path(shots) / f'omni-{name}.png'))
    if shots:
        Path(shots).mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as pw:
            b = launch(pw.chromium)
            pg = b.new_page(viewport={'width': 1600, 'height': 1000})
            pg.set_default_timeout(120000)
            pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            pg.on('pageerror', lambda e: errors.append(str(e)))
            pg.on('requestfailed', lambda r: failed.append(r.url))
            pg.on('response', lambda r: failed.append(f'{r.status} {r.url}') if r.status >= 400 else None)
            try:
                steps(pg, srv.server_port, shot, notes, errors)
            except Exception as e:
                errors.append(f'step failed: {str(e).splitlines()[0]}')
            b.close()
    finally:
        srv.shutdown()
        shutil.rmtree(site, ignore_errors=True)
    for n in notes:
        print(' ', n)
    for e in errors[:20]:
        print('ERROR', e)
    for f in failed[:20]:
        print('FAILED', f)
    print('TEST PASS' if not errors and not failed else f'TEST FAIL: {len(errors)} errors, {len(failed)} failed requests')
    return not errors and not failed


def wait_loaded(pg, seconds=90):
    for _ in range(seconds * 4):
        if pg.evaluate('()=>OMNI.loaded'):
            return
        pg.wait_for_timeout(250)
    raise TimeoutError('the live game did not load in %d s' % seconds)


def steps(pg, port, shot, notes, errors):
        note = lambda n: (notes.append(n), print('  ..', n, flush=True))
        pg.goto(f'http://127.0.0.1:{port}/index.html')
        pg.wait_for_timeout(1500)
        pg.evaluate("()=>{OMNI.size='1280x720';select('enemy-shiver')}"); pg.wait_for_timeout(600); shot(pg, '1-visual')
        pg.evaluate("()=>select('game-camera')")
        wait_loaded(pg); pg.wait_for_timeout(2500); shot(pg, '2-game-values')
        k = pg.evaluate("()=>{const it=BYKEY['game-camera'],p=it.params.find(q=>q.type==='num');state.vals[it.key][p.k]=p.def+1;changed(it);return [p.k,p.def+1]}")
        got = pg.evaluate(f"()=>OMNI.win.eval({json.dumps(k[0])})")
        note(f'game value {k[0]} -> {got} (want {k[1]})')
        if got != k[1]:
            errors.append(f'edit did not reach the live game: {k[0]}={got}')
        for sid in ['menu', 'skills', 'history', 'settings', 'hud', 'pause', 'end', 'draft']:
            pg.evaluate(f"()=>select('ui-{sid}')"); pg.wait_for_timeout(500)
            wait_loaded(pg); pg.wait_for_timeout(2200)
            st = pg.evaluate('()=>OMNI.win.eval(`state`)')
            note(f'{sid}: state={st}')
            want = {'pause': 'pause', 'draft': 'upgrade', 'hud': 'play', 'menu': 'menu'}.get(sid)
            if want and st != want:
                errors.append(f'screen {sid} did not open (state {st})')
            shot(pg, f'3-screen-{sid}')
        pg.evaluate("()=>select('ui-theme')"); pg.wait_for_timeout(500); wait_loaded(pg); pg.wait_for_timeout(1500)
        css = pg.evaluate("""()=>{const it=BYKEY['ui-theme'],p=it.params.find(q=>q.k&&q.k.includes('--mn-sys'));if(!p)return 'no --mn-sys';state.vals[it.key][p.k]='#ff00ff';changed(it);
            return OMNI.win.getComputedStyle(OMNI.win.document.documentElement).getPropertyValue('--mn-sys').trim()}""")
        note(f'theme --mn-sys -> {css}')
        if css not in ('#ff00ff', '#f0f'):
            errors.append('theme edit did not reach the live game: ' + css)
        shot(pg, '4-theme')
        pg.evaluate("()=>{const it=BYKEY['ui-theme'];state.vals[it.key]={};changed(it)}")
        pg.evaluate("()=>{select('ui-menu');setInspect(true)}"); pg.wait_for_timeout(500); wait_loaded(pg); pg.wait_for_timeout(1500)
        el = pg.evaluate("()=>{const e=OMNI.win.document.querySelector('#start');pickElement(e);return document.getElementById('el-body').querySelectorAll('.row').length}")
        note(f'inspector rows for #start: {el}')
        shot(pg, '5-inspect')
        pg.evaluate("()=>setInspect(false)")
        pg.evaluate("()=>select('sfx-weapons')"); pg.wait_for_timeout(800)
        pg.evaluate("()=>playSfx('bmr')"); pg.wait_for_timeout(1500)
        note(f"sfx samples loaded: {pg.evaluate('()=>SFXE.sfxBuffers.size')}")
        shot(pg, '6-sfx')
        pg.evaluate("()=>{showAB('A')}"); pg.wait_for_timeout(300); pg.evaluate("()=>{showAB('working');document.getElementById('diff').open=true;renderDiff()}")
        note('diff: ' + pg.evaluate("()=>document.getElementById('diff-n').textContent"))


def main():
    a = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    a.add_argument('--out', default=str(ROOT / '.venv/omni'), help='publish folder (default .venv/omni)')
    a.add_argument('--check', action='store_true', help='fail if previews/omniversal-tuner.html is stale')
    a.add_argument('--test', action='store_true', help='after building, load the publish set headless and drive it')
    a.add_argument('--shots', help='with --test: save screenshots here')
    o = a.parse_args()
    if o.check:
        page, _ = build(None)
        if not PAGE.exists() or PAGE.read_text(encoding='utf-8') != page:
            sys.exit('omniversal-tuner.html is stale: run python3 tools/build_tuner.py')
        print('omniversal-tuner.html is current')
        return
    page, _ = build(Path(o.out))
    PAGE.write_text(page, encoding='utf-8')
    if o.test and not test(Path(o.out), o.shots):
        sys.exit(1)


if __name__ == '__main__':
    main()
