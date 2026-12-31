"""ONLY ON THIS PICTURE BRANCH, never to merge: runs tests/westerlund_new_game_visual_e2e.py as it is, for a part of its sizes, before all other tests, and prints its pictures in the log. When a step fails, it takes a picture of that moment. It ends red on purpose, so that the other tests do not run."""
import base64
import io
import os
import subprocess
import sys
import tempfile
from pathlib import Path

SIZES = [(1920, 1080)]  # none: only the other makers and the page in a frame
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
                    shot(page, path=str(Path(out) / "stopped.png"))
                except Exception as e:
                    print("no picture", str(e)[:200], flush=True)
                raise
        setattr(kind, name, step)
    shot = Page.screenshot
    for name in ("click", "fill", "press", "focus", "wait_for_function", "wait_for_selector", "inner_text", "reload", "goto", "is_enabled", "is_disabled", "screenshot", "get_attribute"):
        watch(Page, name)
    watch(Locator, "click")
    return test.main(["--out-dir", out])


def main():
    out = tempfile.mkdtemp()
    try:
        r = subprocess.run([sys.executable, __file__, "child", out], timeout=840, check=False).returncode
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
