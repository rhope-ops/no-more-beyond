#!/usr/bin/env python3
"""Headless frame-time check for the proposal book: console errors and per-stage draw cost.

Usage:
  python3 previews/proposal-book/measure.py                 # every stage, 2.5 s each
  python3 previews/proposal-book/measure.py --only consume  # stage ids containing 'consume'
  python3 previews/proposal-book/measure.py --secs 4 --json out.json

Method: open index.html from a local HTTP server on a free port, scroll each stage into view alone
(IntersectionObserver keeps every other stage idle), wait --secs, read PB.stats() (EMA and max draw ms).
Numbers are the stage's own draw() time on headless SwiftShader canvas (tools/browser.py flags). They compare
proposals with each other; they are NOT player-device FPS. Exit code 1 if any console error appears.
"""
import argparse, functools, http.server, json, os, socket, sys, threading
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'tools'))
from browser import launch  # noqa: E402


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--secs', type=float, default=2.5)
    ap.add_argument('--only', default='')
    ap.add_argument('--json', default='')
    ap.add_argument('--width', type=int, default=1280)
    a = ap.parse_args()
    port = free_port()
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=HERE)
    h.log_message = lambda *x: None
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    from playwright.sync_api import sync_playwright
    errors, res = [], {}
    with sync_playwright() as pw:
        b = launch(pw.chromium)
        pg = b.new_page(viewport={'width': a.width, 'height': 720})
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html')
        pg.wait_for_timeout(800)
        ids = pg.evaluate("[...document.querySelectorAll('[data-stage]')].map(e=>e.dataset.stage)")
        ids = [i for i in ids if a.only in i]
        for i in ids:
            pg.evaluate("""id=>{const el=document.querySelector(`[data-stage="${id}"]`);const p=el.closest('.pb-pane');
              if(p&&!p.classList.contains('on')){const b=document.querySelector(`.pb-tab[data-tab="${p.dataset.pane}"]`);b&&b.click()}
              for(let d=el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details'))d.open=true;
              el.scrollIntoView({block:'center',behavior:'instant'})}""", i)
            pg.wait_for_timeout(int(a.secs * 1000))
            st = pg.evaluate('PB.stats()').get(i)
            if not st or not st.get('frames'):  # first stage after load can miss the observer callback: retry once
                pg.evaluate("id=>{window.scrollTo(0,0);document.querySelector(`[data-stage=\"${id}\"]`).scrollIntoView({block:'center',behavior:'instant'})}", i)
                pg.wait_for_timeout(int(a.secs * 1000))
                st = pg.evaluate('PB.stats()').get(i)
            res[i] = st
            print(f'{i:40s} {st["ms"] if st else "-":>8} ms  max {st["max"] if st else "-":>8}  frames {st["frames"] if st else 0}')
        b.close()
    srv.shutdown()
    print(f'CONSOLE ERRORS {len(errors)}')
    for e in errors[:20]: print('  ', e[:300])
    if a.json:
        json.dump({'stages': res, 'errors': errors}, open(a.json, 'w'), indent=1)
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
