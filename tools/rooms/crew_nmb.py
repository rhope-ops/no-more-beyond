"""The people on the bridge of No More Beyond: who, in which pose, in which clothes. Invented people.
Pose (pose.py): x ahead, y up, z to the right, metres. The edge of the table is at x = EDGE, its top at y = TOP."""
from cast import face

EDGE, TOP = .27, .95
FLAT = (0, -1, 0)
D = dict
X = 'expression/units/caucasian/'
COAT = D(jacket=(.030, .030, .034), trousers=(.020, .020, .023), long=.22, collar=.050, slack=.012, sheen=.30, rib=430)
CREW = {
    # the lead: both hands on the table, the weight on them, she looks along the fleet
    'lead': (D(seed=22, tall=1.72, deep=.9,
               shape=D(sex=0, age=55, muscle=.52, weight=.46, race=(.15, .15, .70), extra={**face(rect=.35, lean=.35, hump=.25, bag=.25, nosethin=.2), 'cheek/cheek-bones-incr': .3}),
               look=D(skin=(.42, .285, .215), hair=(.045, .036, .030), grey=.55, lip=.35, tired=.6, style='tied', back=.10, len=.011, side=.55, knot=.031, strand=.085, ramp=.05, wild=1.1, clump=.75, soft=.026, n=60000, browdark=.7, iris=(.06, .085, .09))),
             D(shift=(-.13, -.035, .03), hips=(16, 0, 3), back=(24, 4, -2), head=(-20, -10, 3), gaze=(9, -10), lids=7,
               shoulderL=(9, 4), shoulderR=(13, 4),
               handL=((EDGE + .075, TOP + .050, -.31), (.88, -.10, -.42), (0.05, -1, 0), (-.5, .15, -1)),
               handR=((EDGE + .10, TOP + .050, .25), (.95, -.10, .30), (0.05, -1, 0), (-.6, .15, 1)),
               curlL=[(8, 14, 10), (2, 9, 5), (1, 8, 5), (2, 9, 6), (4, 12, 8)], curlR=[(6, 12, 8), (4, 10, 6), (1, 7, 5), (2, 9, 5), (3, 11, 7)], spreadL=6, spreadR=5,
               footL=(-.18, -.13, -14, 0, 0), footR=(.09, .13, 12, 0, 0)), D(COAT)),
    # the hand in the liquid: his right hand draws a ship up with a thin tool, the left holds on to the edge
    'hand': (D(seed=12, tall=1.80, deep=.55,
               shape=D(sex=1, age=38, muscle=.55, weight=.42, race=(.85, 0, .15), extra=face(oval=.2, lean=.25, lipfull=.1)),
               look=D(skin=(.130, .068, .042), hair=(.010, .008, .007), stubble=.35, style='curly', len=.007, side=.45, strand=.012, wild=.8, n=52000, iris=(.035, .018, .009))),
             D(shift=(-.06, -.02, .05), hips=(11, 3, 4), back=(27, 10, 3), head=(24, 8, 6), gaze=(16, 2), lids=12,
               shoulderL=(5, 0), shoulderR=(4, 12),
               handL=((EDGE + .02, TOP + .058, -.27), (.93, -.22, -.25), (.12, -1, .10), (-.7, .0, -1)),
               handR=((EDGE + .30, TOP + .235, .11), (.72, -.56, -.30), (-.25, -.55, -.80), (-.35, -.75, 1)),
               curlL=[(6, 10, 8), (6, 16, 10), (5, 15, 10), (6, 17, 10), (8, 20, 12)],
               curlR=[(14, 22, 22), (42, 40, 18), (50, 46, 22), (62, 62, 34), (70, 70, 38)], spreadL=5, spreadR=1,
               footL=(-.12, -.12, -6, 0, 0), footR=(.06, .17, 16, 0, 0)), D(COAT, jacket=(.050, .044, .036))),
    # the slate: a woman who writes while she looks up at the table
    'slate': (D(seed=27, tall=1.67, deep=.5,
                shape=D(sex=0, age=33, muscle=.5, weight=.48, race=(.1, .8, .1), extra=face(oval=.3)),
                look=D(skin=(.42, .265, .175), hair=(.026, .019, .015), lip=.5, style='tied', len=.013, side=.6, soft=.008, ramp=.018, knot=.033, strand=.085, wild=1.1, clump=.6, n=90000, iris=(.035, .02, .012))),
              D(shift=(-.02, -.012, -.05), hips=(-2, 0, -4), back=(6, 6, 3), head=(22, 6, -4), gaze=(10, 4), lids=10,
                handL=((.235, 1.075, -.045), (.35, .10, .93), (.0, 1, .12), (-.4, -1, -.55)),
                handR=((.275, 1.185, .145), (.62, -.42, -.66), (-.25, -.85, .1), (-.35, -.8, 1)),
                curlL=[(10, 10, 10), (12, 20, 12), (12, 20, 12), (14, 22, 14), (16, 25, 16)],
                curlR=[(16, 24, 20), (38, 42, 20), (48, 50, 25), (60, 62, 34), (66, 68, 36)],
                footL=(.03, -.10, -10, 0, 0), footR=(-.05, .14, 20, 0, 0)), D(COAT, long=.26, jacket=(.040, .043, .040))),
    # he waits for the numbers: arms folded low, one hip out
    'wait': (D(seed=15, tall=1.86, deep=.9,
               shape=D(sex=1, age=60, muscle=.55, weight=.58, race=(0, 0, 1), extra=face(square=.3, lean=.1, bag=.3, nosebig=.2)),
               look=D(skin=(.42, .265, .19), hair=(.06, .05, .045), grey=.8, stubble=.9, back=.20, tired=.6, style='back', len=.020, side=.6, strand=.060, wild=.8, n=56000, iris=(.07, .09, .10))),
             D(shift=(-.02, -.02, .07), hips=(-3, 0, 6), back=(5, -14, -5), head=(12, -24, -3), gaze=(8, -8), lids=9,
               handL=((.245, 1.175, .085), (.10, .22, .97), (-.85, .1, .1), (-.2, -.9, -.9)),
               handR=((.300, 1.115, -.075), (.12, .16, -.98), (-.85, .1, -.1), (-.2, -.9, .9)),
               footL=(.10, -.17, -22, 0, 0), footR=(-.05, .13, 14, 0, 0)), D(COAT, slack=.018)),
    # far away, on the way out of the light
    'walk': (D(seed=17, tall=1.76, shape=D(sex=1, age=41, muscle=.5, weight=.5, race=(.3, .3, .4)),
               look=D(skin=(.27, .155, .095), hair=(.02, .016, .014), stubble=.3, style='crop', len=.010, strand=.02, n=24000)),
             D(shift=(.0, -.025, 0), hips=(3, 6, 2), back=(5, -10, 0), head=(6, 4, 0),
               handL=((.23, .93, -.27), (.35, -.9, .1), (-.1, 0, 1), (-1, -.1, -.3)), handR=((-.17, .90, .28), (-.2, -.95, -.1), (.1, 0, -1), (-1, .2, .3)),
               footL=(-.36, -.08, -6, .09, 38), footR=(.30, .08, 6, .015, -16)), D(COAT, long=.30)),
}
# the lead again, for the portrait: she has straightened up and looks at the star
CREW['face'] = (dict(CREW['lead'][0]), D(shift=(-.05, -.01, .02), hips=(3, -6, 2), back=(8, -14, -2), head=(3, -22, -4), gaze=(1, -7), lids=8, shoulderL=(2, 2), shoulderR=(6, 0),
                handL=((EDGE + .03, TOP + .055, -.29), (.93, -.14, -.3), (.05, -1, 0), (-.6, 0, -1)), handR=((EDGE + .02, TOP + .055, .26), (.95, -.14, .2), (.05, -1, 0), (-.6, 0, 1)),
                footL=(-.10, -.12, -10, 0, 0), footR=(.03, .13, 12, 0, 0)), CREW['lead'][2])
CREW['face'][0]['look'] = {**CREW['lead'][0]['look'], 'back': -.35, 'len': .012, 'side': .5, 'n': 90000, 'wild': 1.2, 'soft': .030, 'strand': .075}
CREW['face'][0]['deep'] = .75
DIV = {'face': 3}
# a long robe without straps, for halls and rituals: the pose of the man who waits
CREW['court'] = (CREW['wait'][0], CREW['wait'][1], D(COAT, long=.80, collar=.075, slack=.030, plain=True))
# stances in robes: nobody near the camera shares a pose
ROBE = D(COAT, long=.80, collar=.075, slack=.030, plain=True)
DOWN = lambda y, x=.03: D(handL=((x, y, -.28), (.06, -1, .02), (0, 0, 1), (-1, 0, -.25)), handR=((x + .02, y + .01, .28), (.08, -1, -.02), (0, 0, -1), (-1, 0, .25)))
FEET = D(footL=(.02, -.10, -9, 0, 0), footR=(-.03, .11, 11, 0, 0))
SLEEVE = D(handL=((.24, 1.10, -.035), (.12, .05, 1), (-.9, 0, .1), (-.2, -.9, -.9)), handR=((.27, 1.075, .055), (.12, .05, -1), (-.9, 0, -.1), (-.2, -.9, .9)))
as_ = lambda name, tall: {**CREW[name][0], 'tall': tall}
CREW['oath'] = (as_('wait', 1.84), D(DOWN(.90), hips=(0, 0, 0), back=(-3, 0, 0), head=(-9, 0, 0), handR=((.165, 1.375, .015), (.10, .32, -.95), (-1, 0, 0), (-.3, -.8, 1)), curlR=[(4, 6, 5)] * 5, **FEET), D(ROBE))
CREW['r-down'] = (as_('hand', 1.79), D(DOWN(.87), shift=(0, -.01, .02), hips=(0, 0, 2), back=(2, 3, -2), head=(4, 6, 0), **FEET), D(ROBE))
CREW['r-sleeve'] = (as_('slate', 1.66), D(SLEEVE, hips=(1, 0, 0), back=(3, 0, 0), head=(9, 0, 0), **FEET), D(ROBE, long=.74))
CREW['r-bow'] = (as_('walk', 1.74), D(DOWN(.84, .07), hips=(3, 0, 0), back=(13, 0, 0), head=(34, 0, 0), **FEET), D(ROBE))
CREW['r-turn'] = (as_('lead', 1.72), D(DOWN(.85), shift=(0, -.012, -.04), hips=(0, 6, -3), back=(4, 20, 3), head=(6, 38, 5), **FEET), D(ROBE, long=.78))
CREW['r-lean'] = (as_('court', 1.88), D(shift=(-.13, -.03, 0), hips=(13, 0, 0), back=(20, -4, 0), head=(-12, -8, 0), handL=((.33, 1.02, -.30), (.9, -.1, -.35), (.05, -1, 0), (-.5, .1, -1)), handR=((.34, 1.02, .30), (.9, -.1, .35), (.05, -1, 0), (-.5, .1, 1)), footL=(-.14, -.13, -12, 0, 0), footR=(-.06, .13, 12, 0, 0)), D(ROBE))
# ---- the bar of the Guild (fac_spc_bar.py): other people than at the family table. The counter is BAR high, its edge at EDGE_B
BAR, EDGE_B = 1.05, .13
IRIS = (.045, .030, .018)
# an elbow on the counter and a cup under the hand; the back is long, one hip carries the weight
CREW['b-gun'] = (D(seed=41, tall=1.70, deep=.6, shape=D(sex=0, age=36, muscle=.62, weight=.44, race=(.55, .10, .35), extra=face(rect=.25, hump=.2, square=.2)),
                   look=D(skin=(.235, .135, .085), hair=(.012, .010, .009), lip=.35, tired=.5, style='crop', len=.014, side=.5, strand=.018, wild=.8, n=52000, iris=IRIS)),
                 D(shift=(-.10, -.030, .06), hips=(12, 0, 5), back=(16, -8, -6), head=(-2, -22, -4), gaze=(3, -8), lids=9, shoulderL=(12, 2), shoulderR=(8, 0),
                   handL=((EDGE_B + .27, BAR + .045, .02), (.35, -.05, .94), (0, -1, .05), (-.35, -1, -.55)), handR=((EDGE_B + .24, BAR + .060, .20), (.86, .02, -.50), (-.45, 0, -.88), (-.35, -1, .60)),
                   curlL=[(8, 14, 10), (8, 16, 9), (7, 15, 9), (9, 17, 10), (11, 20, 12)], curlR=[(16, 26, 20), (30, 40, 24), (32, 42, 26), (34, 44, 28), (36, 46, 30)],
                   footL=(-.16, -.10, -8, 0, 0), footR=(.05, .15, 16, 0, 0)), D(COAT, long=.16, slack=.014))
# a cup at the belt, the weight on the other hand, which lies on the counter beside him: somebody who has told this story before
CREW['b-raein'] = (D(seed=43, tall=1.78, deep=.8, shape=D(sex=1, age=47, muscle=.5, weight=.5, race=(.10, .55, .35), extra=face(oval=.2, bag=.25, nosebig=.1)),
                     look=D(skin=(.34, .21, .135), hair=(.022, .018, .015), grey=.35, stubble=.6, tired=.5, back=.12, style='back', len=.022, side=.6, strand=.050, wild=.9, n=56000, iris=IRIS)),
                   D(shift=(-.02, -.030, -.095), hips=(-2, 4, -6), back=(5, 2, -5), head=(5, -20, -4), gaze=(2, -6), lids=7, shoulderR=(4, 3), shoulderL=(10, 0),
                     handR=((.30, 1.16, .10), (.72, .04, -.69), (-.68, 0, -.72), (-.45, -1, .55)), handL=((.06, BAR + .045, -.46), (.60, -.05, -.80), (0, -1, 0), (-.6, -.6, -.3)),
                     curlR=[(16, 26, 20), (30, 40, 24), (32, 42, 26), (34, 44, 28), (36, 46, 30)], footL=(.09, -.13, -20, 0, 0), footR=(-.05, .11, 10, 0, 0)), D(COAT, long=.24, slack=.016))
CREW['b-dam'] = (D(seed=47, tall=1.68, deep=.7, shape=D(sex=0, age=51, muscle=.55, weight=.56, race=(.05, .10, .85), extra=face(square=.25, bag=.2, lean=.1)),
                   look=D(skin=(.43, .28, .21), hair=(.10, .070, .045), grey=.4, lip=.3, tired=.5, style='tied', len=.012, side=.55, knot=.028, strand=.085, wild=1.1, clump=.7, soft=.02, n=60000, iris=(.06, .08, .07))),
                 D(CREW['wait'][1], shift=(-.02, -.02, -.06), hips=(-3, 0, -5), back=(4, 8, 4), head=(6, 10, 3), footL=(-.05, -.13, -14, 0, 0), footR=(.10, .16, 20, 0, 0)), D(COAT, slack=.016))
# the keeper dries a cup and looks at that, not at us
CREW['b-keep'] = (D(seed=53, tall=1.74, deep=1., shape=D(sex=1, age=66, muscle=.42, weight=.62, race=(.75, .05, .20), extra=face(oval=.15, bag=.35)),
                    look=D(skin=(.115, .062, .040), hair=(.05, .05, .05), grey=.9, stubble=.8, tired=.6, style='crop', len=.006, strand=.014, n=30000, iris=(.03, .018, .010))),
                  D(shift=(-.02, -.010, .03), hips=(2, 0, 2), back=(9, 3, 0), head=(24, 4, -3), gaze=(14, 0), lids=16,
                    handL=((.29, 1.13, -.085), (.62, .10, .78), (.72, 0, .62), (-.4, -1, -.6)), handR=((.33, 1.17, .085), (.45, -.25, -.86), (-.75, -.2, -.40), (-.4, -1, .6)),
                    curlL=[(16, 26, 20), (30, 40, 24), (32, 42, 26), (34, 44, 28), (36, 46, 30)], curlR=[(18, 22, 16), (34, 38, 20), (40, 42, 22), (44, 46, 24), (48, 48, 26)], **FEET), D(COAT, long=.55, slack=.020))
# the stranger: the back against the wall, the arms close, the collar high, the face to the door
CREW['b-koa'] = (D(seed=59, tall=1.73, deep=.4, shape=D(sex=1, age=27, muscle=.45, weight=.36, race=(.30, .45, .25), extra=face(lean=.35, oval=.2)),
                   look=D(skin=(.27, .16, .105), hair=(.014, .011, .010), stubble=.15, tired=.7, style='back', len=.026, side=.6, strand=.045, wild=1.2, n=60000, iris=IRIS)),
                 D(shift=(-.07, -.030, .03), hips=(-7, 0, 3), back=(9, 0, -3), head=(17, 22, 4), gaze=(-4, 12), lids=6, shoulderL=(12, 6), shoulderR=(12, 6),
                   handL=((.235, 1.12, .075), (.10, .22, .97), (-.85, .1, .1), (-.2, -1, -.6)), handR=((.285, 1.06, -.065), (.12, .16, -.98), (-.85, .1, -.1), (-.2, -1, .6)),
                   footL=(.12, -.10, -10, 0, 0), footR=(.22, .09, 8, 0, 0)), D(COAT, long=.34, collar=.085, slack=.022))
HOLD = {'hand': 'probe', 'slate': 'slate', 'b-gun': 'cup', 'b-raein': 'cup', 'b-keep': 'cup'}
