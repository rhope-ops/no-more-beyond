R='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/'
p=R+'crew_nmb.py';s=open(p).read()
s=s.replace("DIV = {'face': 3}","""# the lead again, for the portrait: she has straightened up and looks at the star
CREW['face'] = (CREW['lead'][0], D(shift=(-.05, -.01, .02), hips=(3, -6, 2), back=(8, -14, -2), head=(3, -22, -4), gaze=(1, -7), lids=8, shoulderL=(2, 2), shoulderR=(6, 0),
                handL=((EDGE + .03, TOP + .055, -.29), (.93, -.14, -.3), (.05, -1, 0), (-.6, 0, -1)), handR=((EDGE + .02, TOP + .055, .26), (.95, -.14, .2), (.05, -1, 0), (-.6, 0, 1)),
                footL=(-.10, -.12, -10, 0, 0), footR=(.03, .13, 12, 0, 0)), CREW['lead'][2])
DIV = {'face': 3}""")
open(p,'w').write(s)
p=R+'nmb.py';s=open(p).read()
s=s.replace("""    # from the other side of the edge""","""    # one man at work, along the blade
    'figure': dict(cam=((-1.72, -.40, 1.50), (.42, .16, 1.08), 50, 2.0, (.33, .02, 1.3)),
                   people=[('hand', .36, EDGE, 0), ('slate', 2.35, EDGE + .05, 14), ('walk', 6.4, 1.0, 104)], key=1., star=1., loom=1.),
    'face': dict(cam=((-.22, -1.62, 1.60), (.40, .20, 1.545), 95, 2.8, (.43, .10, 1.56)), people=[('face', .40, EDGE + .02, 0), ('slate', 2.6, 1.3, 40)], key=1., star=1., loom=1.),
    # from the other side of the edge""",1)
open(p,'w').write(s)
