"""The click test of the kill chain (previews/westerlund/click.html) in a real browser. TEMPORARY, not a check: only a manual run. A simulated hand plays the whole test at two sizes, and the page must give its limits back. It stops the job on purpose, so that its log is read."""
import functools
import http.server
import os
import re
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
sys.path.insert(0, str(ROOT / "tests"))
from aa_ears_visual_e2e import tone  # noqa: E402
from aa_lock_visual_e2e import Quiet, show  # noqa: E402
from browser import launch  # noqa: E402

# the hand: it sees a window, plans its click, and scatters. The page keeps its real clock
HAND = """async ([hand, seed]) => { const R = await import('./click-rules.js'), S = window.clicks, r = R.rng(seed), box = document.getElementById('c'); let row = null, n = -1, go = 0; window.__docs = {}; window.__seen = new Set();
  const press = () => box.dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true, bubbles: true, cancelable: true, clientX: 300, clientY: 400 }));
  setInterval(() => { const t = performance.now(); if (S.state === 'ready' && t - S.since > 900 && !window.__hold) press(); else if (S.state === 'play') { const c = S.row.c; if (row !== S.row || n !== S.row.log.length) { row = S.row; n = row.log.length; go = S.last + 1000 * (row.spec.taps ? hand.tempo * (1 + .05 * R.gauss(r)) : c.at - c.clock + R.plan(hand, c.lead, c.even) + hand.sd * R.gauss(r)); } if (t >= go) press(); } else if (S.state === 'ask' && t - S.since > 1500 && !window.__hold) document.querySelectorAll('#go button')[1].click(); }, 2); }"""
STORE = "window.claude = { use: async (n) => (n === 'db' ? { doc: (p) => ({ set: async (d) => { (window.__docs ??= {})[p] = JSON.parse(JSON.stringify(d)); } }) } : null) };"
FITS = """() => { const l = []; for (const e of document.querySelectorAll('#top h1,#top p,#go button,#foot span,#foot button,#end dt,#end dd,#end .acts>*')) { if (!e.textContent || !e.checkVisibility()) continue; const q = e.getBoundingClientRect(); if (q.left < 0 || q.right > innerWidth + 1 || q.top < 0 || (!e.closest('#end') && q.bottom > innerHeight + 1)) l.push(e.textContent.slice(0, 40)); } const ring = [innerWidth / 2, innerHeight * .53, 150 * innerHeight / 810]; for (const e of document.querySelectorAll('#says,#far,#go button')) { const q = e.getBoundingClientRect(); if (e.textContent && e.checkVisibility() && window.clicks.state !== 'start' && q.bottom > ring[1] - ring[2] && q.top < ring[1] + ring[2]) l.push('on the ring: ' + e.textContent.slice(0, 40)); } return l; }"""


def play(b, port, size, hand, seed, store, wrong):
    tag, seen = f"{size[0]}", set()
    p = b.new_page(viewport={"width": size[0], "height": size[1]})
    p.set_default_timeout(120_000)
    p.on("pageerror", lambda e: wrong.append(f"{tag} page error {str(e)[:500]}"))
    p.route(re.compile(r"/sounds/[^/]*\.mp3$"), lambda r, _q: r.fulfill(body=tone(.4), content_type="audio/mpeg"))
    p.route(re.compile(r"/sounds/sounds\.json$"), lambda r, _q: r.fulfill(body="{}", content_type="application/json"))
    if store:
        p.add_init_script(STORE)
    p.goto(f"http://127.0.0.1:{port}/previews/westerlund/click.html")
    p.wait_for_selector("#knob button")
    p.wait_for_timeout(800)

    def look(name):
        if name in seen:
            return
        seen.add(name)
        show(p, f"click-{tag}-{name}")
        bad = p.evaluate(FITS)
        if bad:
            wrong.append(f"{tag} {name} {bad}")

    look("start")
    p.evaluate(HAND, [hand, seed])
    p.click("#start")
    for _ in range(4000):
        s = p.evaluate("() => { const S = window.clicks, q = S.test.spec; return [S.state, q?.id || '', S.row?.c.hits || 0, S.test.i]; }")
        if s[0] == "end":
            break
        if s[0] == "ready" and s[1] in ("warm", "near", "tempo") or s[0] == "ready" and s[3] == 5:
            look(f"ready-{s[1] if s[3] != 5 else 'chain'}")
        if s[0] == "play" and s[2] >= 4:
            look(f"play-{s[1]}")
        if s[0] == "ask":
            p.wait_for_timeout(500)
            look("ask")
        p.wait_for_timeout(60)
    else:
        wrong.append(f"{tag} the test did not end")
    p.wait_for_timeout(600)
    look("end")
    q = p.evaluate("() => { const S = window.clicks, T = S.test, d = Object.values(window.__docs || {}); return { hand: T.hand, limits: T.data().limits, thought: T.thought, hits: T.rows.map((x) => x.spec.id + ' ' + x.c.hits).join(', '), fps: T.rows.length && d[0]?.fps, docs: d.length, done: d[0]?.done, note: document.getElementById('kept')?.textContent, words: T.words(), sound: S.ears.c?.state, files: S.ears.bufs.size }; }")
    print("click", tag, q, flush=True)
    H = q["hand"] or {}
    for k, far in (("react", .07), ("tempo", .04)):
        if abs(H.get(k, 9) - hand[k]) > far:
            wrong.append(f"{tag} {k} {H.get(k)} for {hand[k]}")
    if store and (q["docs"] != 1 or not q["done"]):
        wrong.append(f"{tag} not stored")
    p.close()


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] the click test of the kill chain: only a manual run")
        return 0
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    wrong = []
    with sync_playwright() as pw:
        b = launch(pw.chromium, headless=True)
        for size, hand, seed, store in (((1366, 768), {"sd": .025, "react": .25, "late": .01, "tempo": .16}, 3, True), ((2560, 1440), {"sd": .05, "react": .38, "late": .02, "tempo": .22}, 9, False)):
            try:
                play(b, srv.server_address[1], size, hand, seed, store, wrong)
            except Exception as e:  # the other size still counts
                wrong.append(f"{size[0]} {str(e)[:600]}")
        b.close()
    srv.shutdown()
    print("click FAULTS", wrong or "none", flush=True)
    print("the job stops here on purpose")
    return 1


if __name__ == "__main__":
    sys.exit(main())
