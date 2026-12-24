#!/usr/bin/env python3
"""Makes the people of the Westerlund ship hub (previews/westerlund/human-body-*.js and human-moves.js).

  python people.py bodies NAME...|all --makehuman DIR [--work DIR] [--jobs 2]
      Shape from the MakeHuman base mesh, clothes draped by the cloth simulation of Blender, hair as strands, small
      meshes in three levels with two baked pictures. About 1 to 3 minutes for each body; draped cloth is kept in
      DIR/cache. Needs the packages bpy (5.3.1 from PyPI, Python 3.13) and numpy. Who the people are: cast.py.
  python people.py pack [NAME...] --work DIR
      Writes human-body-*.js, each under 1.9 MB, from all bodies in DIR/out. Needs Pillow.
  python people.py moves --makehuman DIR --cmu DIR --work DIR
      Writes human-moves.js from BVH files of the CMU recordings (DIR/07_01.bvh ...; the list: CLIPS in moves.py).
      It measures on the body m1: make that one first.
  python people.py table --work DIR
      The proportions of each body beside the published lengths. The numbers are measured on the mesh and the joints
      of the rest pose, without shoes. They do not say how a person looks: look at human-shots.mjs for that.

DIR of --makehuman is the folder makehuman/data of the MakeHuman repository. Sources, versions and licences:
previews/westerlund/SOURCES.md. The originals and the work folder stay outside this repo.
"""
import argparse, os, sys, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = HERE.parent.parent / "previews" / "westerlund"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("do", choices=["bodies", "pack", "moves", "table"])
    p.add_argument("names", nargs="*")
    p.add_argument("--makehuman", default=os.environ.get("PEOPLE_MAKEHUMAN"))
    p.add_argument("--cmu", default=os.environ.get("PEOPLE_CMU"))
    p.add_argument("--work", required=True, help="folder for the cache and the bodies, outside the repo")
    p.add_argument("--out", default=str(PAGE))
    p.add_argument("--jobs", type=int, default=2)
    a = p.parse_args()
    for key, value in (("PEOPLE_MAKEHUMAN", a.makehuman), ("PEOPLE_CMU", a.cmu)):
        if value:
            os.environ[key] = str(Path(value).resolve())
    out = str(Path(a.out).resolve())
    Path(a.work).mkdir(parents=True, exist_ok=True)
    os.chdir(a.work)
    sys.path.insert(0, str(HERE))
    import cast
    if a.do == "bodies":
        names = list(cast.CAST) if a.names in ([], ["all"]) else a.names
        if len(names) == 1:
            import bake
            return bake.run(names[0])
        run = lambda n: subprocess.run([sys.executable, __file__, "bodies", n, "--work", "."], check=False).returncode
        with ThreadPoolExecutor(a.jobs) as pool:
            bad = [n for n, code in zip(names, pool.map(run, names)) if code]
        if bad:
            sys.exit(f"not made: {' '.join(bad)}")
        return None
    names = a.names or [n for n in cast.CAST if Path(f"out/{n}.npz").exists()]
    if a.do == "pack":
        import pack
        return pack.write(out, names)
    import numpy as np
    if a.do == "moves":
        import moves
        return moves.write(f"{out}/human-moves.js", np.load("out/m1.npz", allow_pickle=True)["H"])
    goal = dict(head=.130, upperarm=.186, forearm=.146, hand=.108, thigh=.245, shin=.246, foot=.152, shoulderwidth=.283)
    print("body  height " + " ".join(f"{k:>13}" for k in goal))
    print("published    " + " ".join(f"{v:13.3f}" for v in goal.values()))
    for n in names:
        m = {k: float(v) for k, v in np.load(f"out/{n}.npz", allow_pickle=True)["meas"]}
        print(f"{n:5} {m['height']:6.2f} " + " ".join(f"{m[k]:6.3f} {100 * (m[k] / v - 1):+5.1f}%" for k, v in goal.items()))
    return None


if __name__ == "__main__":
    main()
