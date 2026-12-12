#!/usr/bin/env python3
"""Build the probe benchmark page: the v2 game bundle plus a fixed Window 10 scene and tools/bench_page/bench.js.

The page loads the RG-10 scene (Hostile, seed 20261211, Eco bot, M2.5 on), holds set counts of regular and
swarm probes, and measures sim, draw, GPU and frame times at the screen refresh rate. The game never writes a
save on this page. Output is 4 files (index.html, game.js, scene.js, bench.js), small enough to publish one per call.

Usage:
  python3 tools/build_bench_page.py [--out /tmp/nmb_bench_page]
Then open <out>/index.html (add #allowsoft to run on a software renderer, #quick for short cases).
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SAVE_KEY = "nmb-von-neumann-v1"
LOAD_CALL = "NMBEngine.loadFromStorage(typeof localStorage !== 'undefined' ? localStorage : null, {"
SEARCH = ("A benchmark page for the No More Beyond browser game. It loads a fixed late-game scene, holds set counts of "
          "regular and swarm probes, and measures simulation, drawing and frame times at the screen refresh rate. "
          "A dark results panel over the live 3D game shows a table and a Copy results button.")
BOT_HELPERS = "chooseDirectiveForBot, applyDoctrineForBot, resolvePromptsForBot, activePlayTick, handleIntrospectionForBot"


def gate_copy(tmp: Path) -> Path:
    """Copy tests/m2_parity_gate.mjs with absolute imports and its private bot helpers exported."""
    src = (ROOT / "tests" / "m2_parity_gate.mjs").read_text(encoding="utf-8")
    for mod in ("sim.js", "catalog.js"):
        target = f"'../src/{mod}'"
        if target not in src:
            raise SystemExit(f"tests/m2_parity_gate.mjs no longer imports {target}")
        src = src.replace(target, json.dumps((ROOT / "src" / mod).as_uri()))
    out = tmp / "gate_copy.mjs"
    out.write_text(src + f"\nexport {{ {BOT_HELPERS} }};\n", encoding="utf-8")
    return out


def build(out_dir: Path) -> None:
    """Write index.html, game.js, scene.js and bench.js to out_dir."""
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        subprocess.run([sys.executable, str(ROOT / "tools" / "build_v2_bundle.py"), "--out", str(tmp / "base.html")], check=True)
        subprocess.run(["node", str(ROOT / "tools" / "bench_page" / "make_scene.mjs"), str(ROOT), str(gate_copy(tmp)),
                        str(tmp / "scene.json")], check=True)
        base = (tmp / "base.html").read_text(encoding="utf-8")
        scene = (tmp / "scene.json").read_text(encoding="utf-8")
    if base.count(LOAD_CALL) != 1 or base.count("<script>") != 1:
        raise SystemExit("bundle layout changed: expected one inline script and one loadFromStorage call in src/main.js")
    base = base.replace(LOAD_CALL, LOAD_CALL.replace("typeof localStorage", "window.__NMB_BENCH_STORAGE || (typeof localStorage", 1)
                        .replace("localStorage : null,", "localStorage : null),", 1))
    i = base.index("<script>")
    j = base.index("</script>", i)
    game = base[i + len("<script>"):j]
    shim = ("// Benchmark: the game loads the fixed Window 10 scene and never writes a save.\n"
            f"window.__NMB_BENCH_SCENE = {json.dumps(scene)};\n"
            # savedAt = load time: the game's load-time offline catch-up (src/main.js) must not run past Window 10.
            f"window.__NMB_BENCH_STORAGE = {{ getItem: function (k) {{ if (k !== '{SAVE_KEY}') return null;"
            " var o = JSON.parse(window.__NMB_BENCH_SCENE); o.savedAt = Date.now(); return JSON.stringify(o); },"
            " setItem: function () {}, removeItem: function () {}, key: function () { return null; }, length: 0 };\n")
    html = base[:i] + '<script src="scene.js"></script>\n<script src="game.js"></script>\n' + base[j + len("</script>"):]
    k = html.rindex("</body>")
    html = html[:k] + '<script src="bench.js"></script>\n' + html[k:]
    html = re.sub(r"<title>[^<]*</title>", f'<title>NMB probe benchmark</title>\n<meta name="claude:search" content="{SEARCH}">', html, count=1)
    out_dir.mkdir(parents=True, exist_ok=True)
    bench = (ROOT / "tools" / "bench_page" / "bench.js").read_text(encoding="utf-8")
    for name, text in (("index.html", html), ("game.js", game), ("scene.js", shim), ("bench.js", bench)):
        (out_dir / name).write_text(text, encoding="utf-8")
        print(f"{out_dir / name}: {len(text.encode('utf-8')):,} bytes")


def main() -> int:
    """Parse arguments and build the page."""
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=Path(tempfile.gettempdir()) / "nmb_bench_page")
    build(ap.parse_args().out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
