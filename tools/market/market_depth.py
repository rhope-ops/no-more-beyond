#!/usr/bin/env python3
"""Renders the three finished pictures of Market Depth (previews/westerlund/stills/nmb/market-*.jpg) with a path tracer.

  python market_depth.py whole|street|ship --work DIR --three DIR [--size 2400x1350] [--spp N]

Steps: the ships of the page as triangles (shipdump.mjs), the rock and all that people made in it (scene.py, build.py), light (pt2.c, compiled here with gcc), and the
picture (dev.py). A step whose result is in DIR is not done again; after a change of build.py use --fresh.
Needs numpy, scipy, numba, Pillow, gcc, node with Playwright, and the npm package three 0.187.0 (--three: its folder).
Time on 4 cores: 1 minute for the scene, 5 to 15 minutes for a picture of 2400 x 1350. The work folder needs 1 GB and
stays outside this repo. The output is DIR/market-<picture>.png; it does not change the stills.
"""
import argparse, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
# samples, eye, aim, vertical angle of view
VIEWS = {
    "whole": (14, "-700 -600 1450 250 -850 -60 73.8"),
    "street": (20, "-600 -1010 330 -400 -978 20 62.8"),
    "ship": (14, "-118 -1150 -40 400 -815 -470 76"),
}


def run(*a, cwd):
    print("+", *[str(x) for x in a][:6], flush=True)
    subprocess.run([str(x) for x in a], cwd=cwd, check=True)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("view", choices=VIEWS)
    p.add_argument("--work", type=Path, required=True, help="folder for all that is made, outside the repo")
    p.add_argument("--three", type=Path, required=True, help="folder of the npm package three")
    p.add_argument("--size", default="2400x1350")
    p.add_argument("--spp", type=int, help="light paths for each point of the picture")
    p.add_argument("--fresh", action="store_true", help="build the scene again")
    o = p.parse_args()
    w = o.work.resolve()
    w.mkdir(parents=True, exist_ok=True)
    if ROOT in w.parents:
        sys.exit("--work must be outside the repo")
    if not (w / "ships" / "ship2.f32").exists():
        run("node", HERE / "shipdump.mjs", ROOT, w / "ships", o.three.resolve(), cwd=w)
    if o.fresh or not (w / "sc" / "tris.f32").exists():
        run(sys.executable, HERE / "scene.py", "sc", cwd=w)
    run("gcc", "-O3", "-march=native", "-ffast-math", "-o", "pt2", HERE / "pt2.c", "-lm", "-lpthread", cwd=w)
    (wide, high), (spp, eye) = o.size.split("x"), VIEWS[o.view]
    raw = f"{o.view}.raw"
    run("./pt2", "sc", wide, high, o.spp or spp, *eye.split(), "0", raw, cwd=w)
    run(sys.executable, HERE / "dev.py", raw, wide, high, f"market-{o.view}.png", "1.2", cwd=w)


if __name__ == "__main__":
    main()
