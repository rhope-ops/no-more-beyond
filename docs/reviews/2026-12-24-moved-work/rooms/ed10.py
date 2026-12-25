exec(open('/tmp/claude-0/s/709436638306/scratchpad/dark/ed7.py').read().split("go('mat.py'")[0])
go('nmb.py',[("g('haze', .0062)","g('haze', .0036)"),("330 * g('star')","620 * g('star')"),("('wait', 2.35, -1.95, 195), ('walk', 6.4, 1.0, 104)],\n                 key=1., star=1., loom=1.)","('wait', 2.35, -2.22, 192), ('walk', 7.9, -1.30, 84)],\n                 key=1., star=1., loom=1., expo=.35)")])
s=open(R+'nmb.py').read();a=s.index("    'figure': dict(");b=s.index("    'face': dict(")
s=s[:a]+"""    'figure': dict(cam=((-5.55, -1.80, 1.30), (-4.88, .20, 1.10), 54, 2.0, (-4.86, .02, 1.3)),
                   people=[('slate', -4.90, .28, 26), ('hand', -2.3, 2.6, 60)], key=1., star=1., loom=1., expo=.35),
"""+s[b:]
open(R+'nmb.py','w').write(s)
