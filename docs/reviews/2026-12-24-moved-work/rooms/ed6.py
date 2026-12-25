R='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/'
p=R+'mat.py';s=open(p).read()
def r(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
r("""    return t.end(t.bsdf(Base_Color=(.045, .044, .050), Metallic=.85,""","""    pull = t.attr('pull')  # nevenite under the liquid: it shows where the loom pulls and the film is thin
    vein = t.math('ADD', .35, t.math('MULTIPLY', t.step(.35, .70, t.noise(w, 60, 4)), .9))
    c = (.045, .044, .050) if rough < .1 else (.17, .165, .17)
    return t.end(t.bsdf(Base_Color=c, Emission_Color=(.34, .13, 1.), Emission_Strength=t.math('MULTIPLY', t.math('MULTIPLY', pull, vein), 1.6), Metallic=.85,""")
open(p,'w').write(s)
p=R+'nmb.py';s=open(p).read()
r("    kit.grid('liquid', gx, Y, Z, M['liquid'])","""    o = kit.grid('liquid', gx, Y, Z, M['liquid'])
    a = o.data.attributes.new('pull', 'FLOAT', 'POINT')
    a.data.foreach_set('value', (sm(.12, .55, f) * sm(1., .72, f) * np.exp(-spike / .004) * rim).astype(np.float32).ravel())""")
r("    v = kit.area('ore',","""    for i, (a, b, h, l, t, kind) in enumerate(FLEET):  # the same glow as light on the ships
        c, n = np.cos(np.radians(t)), np.sin(np.radians(t))
        for q in ((-.3, 0, .3) if kind == 'flag' else (0,)):
            v = kit.area('under', (a + q * l * c, b + q * l * n, TOP + .034), (a + q * l * c, b + q * l * n, 3), (l * (.28 if kind == 'flag' else .8), l * .22), 3.2 * l * l * g('under') * (.33 if kind == 'flag' else 1), (.40, .16, 1.), None, roll=0)
            v.rotation_euler = (np.pi, 0, -np.radians(t))
    v = kit.area('ore',""")
r("(1., .955, .90), 95","(1., .90, .78), 95");r("(1., .93, .85)","(1., .85, .69)");r("m.light('star', (1., .97, .93), 40.)","m.light('star', (1., .93, .83), 40.)")
open(p,'w').write(s)
