"""Shared headless Chromium launch for every tool.

  from browser import BROWSER_ARGS, launch
  browser = launch(pw.chromium)                  # sync API
  browser = await launch(pw.chromium, "--x")     # async API (returns the coroutine)

BROWSER_ARGS force ANGLE + SwiftShader so canvas uses a software GPU path. Without them Chromium falls
back to CPU raster and draw costs read about 10x too high (2026-11-03 incident). Headless numbers are
for comparing code changes only; real FPS comes from the Administrator's Shift+B / Shift+P.
`tools/check.py` fails if a tool calls chromium.launch without these flags.
"""
BROWSER_ARGS = ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]


def launch(chromium, *extra, **kwargs):
    """chromium.launch with BROWSER_ARGS plus any extra flags (sync or async Playwright)."""
    return chromium.launch(args=[*BROWSER_ARGS, *extra], **kwargs)
