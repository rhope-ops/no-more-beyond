"""ONLY ON THIS PICTURE BRANCH, never to merge: runs tests/westerlund_new_game_visual_e2e.py as it is, for a part of its sizes, before all other tests, and prints its pictures in the log. When a step fails, it takes a picture of that moment. It ends red on purpose, so that the other tests do not run."""
import base64
import io
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

SIZES = [(2560, 1440)]  # none: only the other makers and the page in a frame
HERE = Path(__file__).resolve().parent


def child(out):
    from playwright.sync_api import Locator, Page
    sys.path.insert(0, str(HERE))
    import westerlund_new_game_visual_e2e as test
    test.SIZES = SIZES

    def watch(kind, name):
        real = getattr(kind, name)

        def step(self, *a, **k):
            try:
                return real(self, *a, **k)
            except Exception:
                page = self if isinstance(self, Page) else self.page
                print("STOPPED AT", kind.__name__, name, a, flush=True)
                try:
                    print("PAGE", page.evaluate("() => JSON.stringify({ step: globalThis.newGame?.step, c: globalThis.newGame?.c, cls: document.querySelector('#new')?.className, at: document.activeElement?.outerHTML.slice(0, 200) })"), flush=True)
                    shot(page, path=str(Path(out) / "stopped.png"), timeout=60_000)
                except Exception as e:
                    print("no picture", str(e)[:200], flush=True)
                raise
        setattr(kind, name, step)
    shot, start = Page.screenshot, time.time()

    def slow(self, **k):  # a machine without a graphics card needs more than the 12 s of the test for one picture
        t = time.time()
        got = shot(self, **{"timeout": 120_000, **k})
        t = time.time() - t
        n = self.evaluate("() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; const d = performance.now() - t; d > 1500 ? r(Math.round(d / n)) : requestAnimationFrame(f); }; requestAnimationFrame(f); })")
        print("TIME", Path(k.get("path", "")).stem, f"picture {t:.1f} s, one frame {n} ms, all {time.time() - start:.0f} s", flush=True)
        return got
    Page.screenshot, limit = slow, Page.set_default_timeout
    Page.set_default_timeout = lambda self, ms: limit(self, ms * 20)
    for name in ("click", "fill", "press", "focus", "wait_for_function", "wait_for_selector", "inner_text", "reload", "goto", "is_enabled", "is_disabled", "screenshot", "get_attribute"):
        watch(Page, name)
    watch(Locator, "click")
    return test.main(["--out-dir", out])


def main():
    out = tempfile.mkdtemp()
    try:
        r = subprocess.run([sys.executable, __file__, "child", out], timeout=900, check=False).returncode
    except subprocess.TimeoutExpired:
        r = "out of time"
    print("NEW GAME RESULT", SIZES, r, flush=True)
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
    if sys.argv[1:2] == ["child"]:
        raise SystemExit(child(sys.argv[2]))
    if os.environ.get("GITHUB_ACTIONS"):
        raise SystemExit(main())
    print("[SKIP] pictures only")
