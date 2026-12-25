R='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/'
def go(p,L):
    s=open(R+p).read()
    for a,b in L:
        assert a in s,a
        s=s.replace(a,b,1)
    open(R+p,'w').write(s)
go('mat.py',[("Subsurface_Radius=(1., .36, .20), Subsurface_Scale=.0006 + .0040 * L['skin'][0]","Subsurface_Radius=(1., .46, .29), Subsurface_Scale=.0005 + .0021 * L['skin'][0]"),
 ("t.cells(p, 420, 'DISTANCE_TO_EDGE'))\n    n = t.noise(p, 45, 5)","t.cells(p, 1500, 'DISTANCE_TO_EDGE'))\n    n = t.noise(p, 45, 5)"),
 ("t.math('MULTIPLY', n, 2.)), .0005, .6)","t.math('MULTIPLY', n, 2.)), .00016, .6)")])
go('crew.py',[("    keys = 9\n","""    key = hashlib.md5(b''.join(np.round(np.asarray(a, np.float64), 5).tobytes() for a in (R, wallR, G, N, pin)) + repr((move, rest, sorted(kw.items()), 1)).encode()).hexdigest()
    os.makedirs('cache', exist_ok=True)
    kept = f'cache/{key}.npy'
    if os.path.exists(kept):
        return cloth.put(o, np.load(kept))
    keys = 9
"""),("    wall.shape_key_clear()\n    sc.frame_set(1)","    wall.shape_key_clear()\n    sc.frame_set(1)\n    np.save(kept, pos(o))\n    return None"),("import os\n","import hashlib\nimport os\n"),
 ("        ear = K","        ear = K") if 0 else ("def lines(K","def lines(K")])
go('crew_nmb.py',[("DIV = {'face': 3}","""CREW['face'][0]['look'] = {**CREW['lead'][0]['look'], 'back': -.35, 'len': .019, 'side': .6, 'n': 78000, 'wild': .9, 'soft': .020, 'strand': .075}
CREW['face'][0]['deep'] = 1.25
DIV = {'face': 3}"""),("CREW['face'] = (CREW['lead'][0],","CREW['face'] = (dict(CREW['lead'][0]),")])
go('shoot.py',[("    root.location = at","""    look = crew_nmb.CREW[name][0]['look']
    for o in b.objects:  # skin and leather as mat.py makes them now
        for s in getattr(o, 'material_slots', []):
            if s.material and s.material.name.startswith('skin'):
                s.material = mat.skin(look, crew_nmb.CREW[name][2].get('glove'))
            elif s.material and s.material.name.startswith('leather'):
                s.material = mat.leather((.016, .013, .012))
    root.location = at""")])
go('nmb.py',[("150, 4., (.44, .04, 1.62)","150, 7., (.44, .04, 1.62)"),("key=1., star=1.3, loom=1.4, sy=.088, expo=.35)","key=.30, star=1.3, loom=1.6, sy=.088, expo=.25)")])
