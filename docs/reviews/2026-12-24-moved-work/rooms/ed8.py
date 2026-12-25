exec(open('/tmp/claude-0/s/709436638306/scratchpad/dark/ed7.py').read().split("go('mat.py'")[0])
s=open(R+'nmb.py').read();a=s.index("    'figure': dict(");b=s.index("    'face': dict(")
s=s[:a]+"""    'figure': dict(cam=((-4.42, -1.62, 1.34), (-3.17, .06, 1.06), 55, 2.2, (-3.28, -.06, 1.3)),
                   people=[('hand', -3.20, EDGE, 0), ('slate', -2.35, 2.05, 60)], key=1., star=1.4, loom=1.2, sy=.062, expo=.45,
                   ships=[(-3.33, -.27, .125, .44, -24, 'escort')], wet=-3.95),
"""+s[b:]
open(R+'nmb.py','w').write(s)
go('nmb.py',[("def table(M):","def table(M, x0=-2.6):"),("np.arange(-2.6, 4.35, .0052)","np.arange(x0, 4.35, .0052)"),("sm(-2.6, -1.9, gx) ** .5","sm(x0, x0 + .5, gx) ** .5"),("(2 * (gx + 2.6) / 6.95 - 1)","(2 * (gx - x0) / (4.35 - x0) - 1)"),("    lo = .13\n","    lo = np.minimum(.13, wv * .28)\n"),
 ("    table(M)\n","    FLEET.extend(shot.get('ships', []))\n    table(M, shot.get('wet', -2.6))\n")])
