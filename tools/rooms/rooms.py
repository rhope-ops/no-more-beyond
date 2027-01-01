#!/usr/bin/env python3
"""Path-traced pictures of the rooms and people of Westerlund (Blender Cycles, offline). Plan: docs/tasks/westerlund-rooms-dark.md

  python rooms.py person NAME... --work DIR --makehuman DIR [--quick]
      One person in one pose: shape from the MakeHuman base mesh (CC0), heavy clothes draped while the body moves into the
      pose, hair as strands, skin with light under the surface. Writes DIR/cast/NAME.blend. The list: crew_nmb.py.
  python rooms.py shot NAME --work DIR [--size 960x540] [--samples 64] [--clay] [--minutes 90] [--out FILE] [--set k=v ...]
      One picture. The list of shots: SHOTS in nmb.py. Writes the raw picture (PNG, 16 bit, scene light as AgX) and the
      graded one (JPG). It prints the seconds of the render, the triangles, and how dark the picture is (share of points
      under 2 % and over 95 % of full light). These numbers describe light only; they do not say that a picture is good.
  python rooms.py grade RAW.png OUT.jpg [--grain 1]
      The film step alone: glow of bright parts, darker corners, grain, true black.
  python rooms.py patch RAW.png PART.png OUT.jpg --crop x0,y0,x1,y1
      A part that was rendered alone (the same --crop) goes into the whole raw picture, then the film step for all of it.

Needs bpy 5.3.1 (PyPI, Python 3.13), numpy and Pillow. DIR stays outside the repo (about 60 MB for each person). DIR of
--makehuman is the folder makehuman/data. Sources and licences: previews/westerlund/SOURCES.md
"""
import argparse
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('do', choices=['person', 'shot', 'grade', 'patch'])
    p.add_argument('names', nargs='+')
    p.add_argument('--work', default='.', help='folder for people, pictures and caches, outside the repo')
    p.add_argument('--makehuman', default=os.environ.get('PEOPLE_MAKEHUMAN'))
    p.add_argument('--quick', action='store_true', help='coarse cloth and few hairs, for a look at the pose')
    p.add_argument('--fast-cloth', action='store_true', help='full skin, hair and stubble with faster cloth draping')
    p.add_argument('--clay', action='store_true', help='all surfaces grey: staging, form and light only')
    p.add_argument('--size', default='960x540')
    p.add_argument('--samples', type=int, default=64)
    p.add_argument('--minutes', type=float, default=90, help='a render stops here with what it has')
    p.add_argument('--threads', type=int, default=0)
    p.add_argument('--grain', type=float, default=1.)
    p.add_argument('--crop', help='x0,y0,x1,y1 as shares of the picture: renders that part only')
    p.add_argument('--loop', type=int, default=0, help='so many pictures of breath and hands, into the folder --out')
    p.add_argument('--out')
    p.add_argument('--set', nargs='*', default=[], help='changes for a shot, as key=number')
    a = p.parse_args()
    if a.do == 'grade':
        import film
        return film.grade(a.names[0], a.names[1], a.grain)
    if a.do == 'patch':
        import film
        film.patch(a.names[0], a.names[1], [float(v) for v in a.crop.split(',')], 'patch.npy')
        return film.grade('patch.npy', a.names[2], a.grain)
    if a.makehuman:
        os.environ['PEOPLE_MAKEHUMAN'] = str(Path(a.makehuman).resolve())
    work = Path(a.work).resolve()
    (work / 'cast').mkdir(parents=True, exist_ok=True)
    sys.path[:0] = [str(HERE), str(HERE.parent / 'people')]
    os.chdir(work)
    if a.do == 'person':
        import crew
        import crew_nmb
        for n in a.names:
            spec, pose, wear = crew_nmb.CREW[n]
            crew.make(n, spec, pose, str(work / 'cast' / f'{n}.blend'), wear, div=crew_nmb.DIV.get(n, 2) if not a.quick else 1, quick=a.quick, fast_cloth=a.fast_cloth)
        return None
    import shoot
    for n in a.names:
        shoot.run(n, work, a)
    return None


if __name__ == '__main__':
    main()
