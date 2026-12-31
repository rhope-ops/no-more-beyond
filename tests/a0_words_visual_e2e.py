"""ONLY ON THIS TEST BRANCH, never to merge. Part 1: the floating words of the new game when no frame of the page is drawn for a while (every frame of the page is held back while a step
comes). Part 2: the test of the new game as it is written, one size for each run. It ends red on purpose, so that the other tests do not run."""
import functools
import http.server
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
HOLD = """(() => { const real = requestAnimationFrame.bind(window), kept = []; globalThis.hold = false; globalThis.heldFrames = 0;
  window.requestAnimationFrame = (f) => real(function g(t) { if (globalThis.hold) { globalThis.heldFrames++; kept.push(f); } else f(t); });
  globalThis.letGo = () => { globalThis.hold = false; for (const f of kept.splice(0)) window.requestAnimationFrame(f); }; })()"""
PRESS = "(q) => document.querySelector(`.step:not(.off) [data-${q[0]}=\"${q[1]}\"]`).click()"
SIZE = ["2560", "2560", "1920", "2560", "1280", "rest"]


def held(test, pw, port):
    from browser import launch
    for page in ("new-game-before", "new-game"):
        if not (ROOT / f"previews/westerlund/{page}.html").exists():
            continue
        for w, h in ((1920, 1080), (2560, 1440)):
            b = launch(pw.chromium)
            p = b.new_page(viewport={"width": w, "height": h})
            p.set_default_timeout(120_000)
            p.add_init_script(HOLD)
            p.on("pageerror", lambda e: print("EXTRA Error page", str(e)[:300], flush=True))
            p.goto(f"http://127.0.0.1:{port}/previews/westerlund/{page}.html")
            p.fill(".step:not(.off) input", "Mara Voss")
            p.keyboard.press("Enter")
            p.wait_for_timeout(1500)
            for presses, step in (((("id", "curious"), ("id", "kind")), "job"), ((("do", "life|custom"),), "good"), ((("id", "intel"), ("id", "assembly")), "bad")):
                for q in presses[:-1]:
                    p.evaluate(PRESS, list(q))
                    p.wait_for_timeout(700)
                p.evaluate("() => { globalThis.hold = true; }")
                p.evaluate(PRESS, list(presses[-1]))
                p.wait_for_function(f"() => newGame.step === '{step}'", polling=200)
                p.wait_for_timeout(1500)
                late = p.evaluate(test.LOOK)
                p.evaluate("() => letGo()")
                p.wait_for_timeout(1500)
                then = p.evaluate(test.LOOK)
                if step != "job":
                    print(f"EXTRA held {w} {page} {step}: with no frame {len(late)} faults ({'; '.join(late[:6])}); after the frames came {len(then)} ({'; '.join(then[:3])}); held {p.evaluate('() => heldFrames')}", flush=True)
            b.close()


def main():
    import westerlund_new_game_visual_e2e as test
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(test.QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        held(test, pw, srv.server_port)
    srv.shutdown()
    if (ROOT / "previews/westerlund/new-game-before.html").exists():
        size, start, last = SIZE[int(os.environ.get("GITHUB_RUN_NUMBER", "0")) % len(SIZE)], time.monotonic(), 0
        while not last or time.monotonic() - start + last < 840:  # as often as the time of the job allows
            t = time.monotonic()
            r = test.main(["--size", size, "--out-dir", "/tmp/words"])
            last = time.monotonic() - t
            print(f"EXTRA test {size}: exit {r}, {last:.0f} s", flush=True)
    return 1


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS"):
        raise SystemExit(main())
    print("[SKIP] test branch only")
