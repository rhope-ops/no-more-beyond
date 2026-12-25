R='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/'
p=R+'shoot.py';s=open(p).read()
def r(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
r("def clay():","""def held(work, name, root, M):
    \"\"\"the thing in the hands: a thin probe between thumb and finger, a slate on the arm\"\"\"
    kind = crew_nmb.HOLD.get(name)
    if not kind:
        return
    d = np.load(work / 'cast' / f'{name}.npz')
    ix = {b: i for i, b in enumerate(d['bones'])}
    N = view.tob(d['N'])
    tip = lambda b, a: N[ix[b]] + (N[ix[b]] - N[ix[a]]) * .75
    new = []
    grip = (tip('f13R', 'f12R') + tip('f23R', 'f22R')) / 2
    back = N[ix['f21R']] + (N[ix['f21R']] - N[ix['handR']]) * .02 + np.array([0, 0, .012])
    ax = (grip - back) / np.linalg.norm(grip - back)
    b = kit.Bag()
    prof = [(-.105, .0022), (-.103, .0040), (-.02, .0046), (.004, .0042), (.006, .0048), (.012, .0048), (.014, .0032), (.050, .0016), (.074, .0003)]
    b.lathe(grip, ax, prof, 20)
    new.append(b.make(f'{name}-probe', M['steel'], smooth=True))
    if kind == 'slate':
        T, f, palm, _ = crew_nmb.CREW[name][1]['handL']
        f, palm = (view.tob(np.array([v], float))[0] for v in (f, palm))
        f, n = f / np.linalg.norm(f), palm / np.linalg.norm(palm)
        n = n - f * (n @ f)
        n /= np.linalg.norm(n)
        c = N[ix['handL']] + f * .085 + n * .032
        m = mathutils.Matrix(np.stack([f, np.cross(n, f), n], 1).tolist())
        new += nmb.slate(M, c, m.to_euler(), 9)
    for o in new:
        o.parent = root


def clay():""")
r("import film\nimport mat\nimport nmb\n","import crew_nmb\nimport film\nimport kit\nimport mat\nimport nmb\nimport view\n")
r("    nmb.build(shot, opt)","    M = nmb.build(shot, opt)");r("        fetch(work, p, (x, y, 0), turn)","        held(work, p, fetch(work, p, (x, y, 0), turn), M)")
r("import mathutils\nimport numpy","import mathutils\nimport numpy")
open(p,'w').write(s)
p=R+'crew_nmb.py';s=open(p).read();s+="HOLD = {'hand': 'probe', 'slate': 'slate'}\n";open(p,'w').write(s)
