"""ONLY ON THIS PICTURE BRANCH, never to merge: runs tests/westerlund_new_game_visual_e2e.py as it is, one size, before all other tests, and prints its pictures in the log. It ends red on purpose, so that the other tests do not run."""
import base64
import functools
import http.server
import io
import os
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

SIZE = "rest"
ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "tests")]
STILL = "(ms) => { const l = document.getAnimations().filter((a) => a.effect.getComputedTiming().iterations !== Infinity); l.forEach((a) => { a.pause(); a.currentTime = ms; }); return l.length; }"
FRAMES = "() => { globalThis.fr = []; let t = performance.now(); const f = () => { const n = performance.now(); fr.push(Math.round(n - t)); t = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }"


def extra(out):
    """the line with the mouse low, and the change into the skills, held still in the middle"""
    import westerlund_new_game_visual_e2e as test
    from browser import launch
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(test.QuietHandler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    w, h, now = 1920, 1080, ".step:not(.off) "
    with sync_playwright() as pw:
        b = launch(pw.chromium)
        p = b.new_page(viewport={"width": w, "height": h})
        p.set_default_timeout(240_000)
        p.on("pageerror", lambda e: print("EXTRA Error page", str(e)[:400], flush=True))
        p.goto(f"http://127.0.0.1:{srv.server_port}/previews/westerlund/new-game.html")
        p.fill(now + "input", "Mara Voss")
        p.keyboard.press("Enter")
        p.wait_for_timeout(1500)
        p.click(now + '[data-id="curious"]', force=True)
        for i, (x, y) in enumerate(((.4, .7), (.5, .62), (.5, .8), (.62, .66))):
            p.mouse.move(w * x, h * y)
            p.wait_for_timeout(1500)
            p.screenshot(path=f"{out}/x-line-{i + 1}.png", timeout=120_000)
        p.click(now + '[data-id="kind"]', force=True)
        p.wait_for_function("() => newGame.step === 'job'")
        p.wait_for_timeout(2500)
        p.click(now + '[data-do="life|custom"]')
        p.wait_for_timeout(1500)
        p.click(now + '[data-id="intel"]', force=True)
        p.wait_for_timeout(600)
        p.click(now + '[data-id="assembly"]', force=True)
        p.wait_for_function("() => newGame.step === 'bad'")
        p.wait_for_function(test.CALM)
        p.evaluate(FRAMES)
        p.click(now + '[data-id="enemy"]', force=True)
        p.wait_for_function("() => newGame.step === 'skills'")
        for ms in (120, 350, 700):
            print("EXTRA still", ms, p.evaluate(STILL, ms), flush=True)
            p.screenshot(path=f"{out}/x-skills-{ms}ms.png", timeout=120_000)
        b.close()
        for w, h in ((1920, 1080), (2560, 1440)):  # the longest frame of each change, nothing held
            b = launch(pw.chromium)
            p = b.new_page(viewport={"width": w, "height": h})
            p.set_default_timeout(240_000)
            p.goto(f"http://127.0.0.1:{srv.server_port}/previews/westerlund/new-game.html")
            p.fill(now + "input", "Mara Voss")
            p.keyboard.press("Enter")
            for ids, step in ((("curious", "kind"), "job"), (("life|custom",), "good"), (("intel", "assembly"), "bad"), (("enemy",), "skills")):
                p.wait_for_timeout(1500)
                p.wait_for_function(test.CALM)
                for i in ids:
                    p.evaluate(FRAMES) if i == ids[-1] else None
                    p.click(now + (f'[data-do="{i}"]' if "|" in i else f'[data-id="{i}"]'), force=True)
                    p.wait_for_timeout(600)
                p.wait_for_function(f"() => newGame.step === '{step}'")
                p.wait_for_function(test.CALM)
                f = p.evaluate("() => fr")
                print("EXTRA frames", w, "to", step, "longest", max(f), "ms, number", len(f), flush=True)
            b.close()
    srv.shutdown()


def main():
    out, t = tempfile.mkdtemp(), time.time()
    try:
        r = subprocess.run([sys.executable, str(ROOT / "tests/westerlund_new_game_visual_e2e.py"), "--size", SIZE, "--out-dir", out], cwd=ROOT, timeout=960, check=False).returncode
    except subprocess.TimeoutExpired:
        r = "out of time"
    print("NEW GAME RESULT", SIZE, r, f"{time.time() - t:.0f} s", flush=True)
    if SIZE == "rest":
        try:
            extra(out)
        except Exception as e:
            print("EXTRA STOPPED", str(e)[:600], flush=True)
    from PIL import Image
    for f in sorted(Path(out).glob("*.png")):
        im, b = Image.open(f).convert("RGB"), io.BytesIO()
        im.thumbnail((1920, 1080))
        im.save(b, "JPEG", quality=82)
        text = base64.b64encode(b.getvalue()).decode()
        print(f"@@{f.stem}.jpg")
        print("\n".join(text[i:i + 4000] for i in range(0, len(text), 4000)))
        print("@@END", flush=True)
    return 1


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS"):
        raise SystemExit(main())
    print("[SKIP] pictures only")
