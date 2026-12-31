"""ONLY ON THIS PICTURE BRANCH, never to merge: how long the longest frame of each step is, the page before and after its last change by turns, in the same browser. It ends red on purpose, so that the other tests do not run."""
import functools
import http.server
import os
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
FRAMES = "() => { const l = globalThis.fr = [], w = globalThis.work = []; let t = performance.now(); new PerformanceObserver((e) => w.push(...e.getEntries().map((x) => Math.round(x.duration)))).observe({ type: 'longtask' }); const f = () => { const n = performance.now(); l.push(Math.round(n - t)); t = n; if (l === globalThis.fr) requestAnimationFrame(f); }; requestAnimationFrame(f); }"


def main():
    import westerlund_new_game_visual_e2e as test
    from browser import launch
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(test.QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    now = ".step:not(.off) "
    with sync_playwright() as pw:
        for n, page in enumerate(("new-game-before", "new-game") * 4):
            b = launch(pw.chromium)
            p = b.new_page(viewport={"width": 1920, "height": 1080})
            p.set_default_timeout(240_000)
            p.on("pageerror", lambda e: print("EXTRA Error page", str(e)[:400], flush=True))
            p.goto(f"http://127.0.0.1:{srv.server_port}/previews/westerlund/{page}.html")
            p.fill(now + "input", "Mara Voss")
            p.keyboard.press("Enter")
            line = []
            for ids, step in ((("curious", "kind"), "job"), (("life|custom",), "good"), (("intel", "assembly"), "bad"), (("enemy",), "skills")):
                p.wait_for_timeout(1500)
                p.wait_for_function(test.CALM)
                for i in ids:
                    if i == ids[-1]:
                        p.evaluate(FRAMES)
                    p.click(now + (f'[data-do="{i}"]' if "|" in i else f'[data-id="{i}"]'), force=True)
                    p.wait_for_timeout(600)
                p.wait_for_function(f"() => newGame.step === '{step}'")
                p.wait_for_timeout(2500)
                f, w = p.evaluate("() => [fr, work]")
                line.append(f"{step} longest {max(f)} ms, {len(f)} frames, script {max(w or [0])} ms")
            print("EXTRA", n, page, "|", " | ".join(line), flush=True)
            b.close()
    srv.shutdown()
    return 1


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS"):
        raise SystemExit(main())
    print("[SKIP] measurement only")
