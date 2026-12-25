p='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/crew.py';s=open(p).read()
def r(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
r("- .010 * sm(1.6, 1.95, s.arm) -","- (.024 + slack * .6) * sm(1.55, 1.92, s.arm) -")
r("kw.get('bend', 1.6)","kw.get('bend', .5)");r("    s.vertex_group_mass = 'pin'","    s.shrink_min = kw.get('more', -.045)  # more cloth than body: it has to fold\n    s.vertex_group_mass = 'pin'")
r("s.quality = kw.get('quality', 7)","s.quality = kw.get('quality', 6)");r("c.collision_quality = 3","c.collision_quality = 2")
r("cloth.relax(pos(o), F, 2, .35)","cloth.relax(pos(o), F, 1, .3)")
r("""        if st == 'curly':
            d = d * .25 + 1.3 * np.stack([noise3(p, 85, s) for s in (1, 2, 3)], 1)
""","")
r("""    # locks
""","""    if st == 'curly':  # short coils that stand up from the skin
        tt = np.linspace(0, 1, k)[None, :, None]
        M = near.N[i][:, None]
        lk = np.stack([noise3(r, 160, s) for s in (1, 2, 3)], 1) * 1.6 + .35 * wob
        a = hair.unit(np.cross(near.N[i], lk + 1e-6))[:, None]
        b = np.cross(near.N[i], a[:, 0])[:, None]
        ph = 6.283 * (noise3(r, 220, 9)[:, None, None] + .12 * rng.random((n, 1, 1)))
        turns = 2.1 * 6.283 * tt
        tall = (hair.coat(K, near, r) * (.55 + .6 * rng.random(n)))[:, None, None]
        path = r[:, None] - M * .001 + M * tall * tt ** .8 + (a * np.cos(turns + ph) + b * np.sin(turns + ph) - a * np.cos(ph) - b * np.sin(ph)) * .0021 * tt ** .3 + hair.unit(lk)[:, None] * tall * .5 * tt
    # locks
""")
r("pull = L.get('clump', .55)","pull = L.get('clump', .25 if st == 'curly' else .55)")
open(p,'w').write(s)
p='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/mat.py';s=open(p).read()
r("Subsurface_Radius=(1., .30, .16), Subsurface_Scale=.0032","Subsurface_Radius=(1., .36, .20), Subsurface_Scale=.0006 + .0040 * L['skin'][0]")
open(p,'w').write(s)
