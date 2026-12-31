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
RING = [(16, 26, 20), (30, 40, 24), (32, 42, 26), (34, 44, 28), (36, 46, 30)]  # a hand round a cup
OPEN = [(6, 10, 8), (10, 18, 10), (12, 20, 12), (14, 22, 14), (18, 26, 16)]
SMILE = lambda k: {X + 'mouth-corner-puller': k, X + 'mouth-part-later': k * .5, X + 'eye-left-slit': k * .4, X + 'eye-right-slit': k * .4}
# Tamune: her left arm lies on the counter, she leans in to the one opposite and hears him out
CREW['b-gun'] = (D(seed=41, tall=1.70, deep=.8, shape=D(sex=0, age=36, muscle=.62, weight=.44, race=(.55, .10, .35), extra={**face(rect=.25, hump=.2, square=.2), **SMILE(.35)}),
                   look=D(skin=(.205, .112, .068), hair=(.008, .007, .006), lip=.3, tired=.5, style='curly', len=.020, side=.7, strand=.014, wild=1., n=60000, iris=IRIS)),
                 D(shift=(.05, -.055, -.11), hips=(6, 8, -9), back=(20, 6, -12), head=(-8, 4, -8), gaze=(2, 0), lids=9, shoulderL=(14, 4), shoulderR=(2, 0),
                   handL=((.36, BAR + .050, -.20), (.60, -.02, .80), (0, -1, .05), (-.3, -.35, -1)), handR=((.36, 1.12, -.02), (.62, .12, -.78), (-.55, 0, -.62), (-.4, -1, .7)),
                   curlL=OPEN, curlR=RING, footL=(-.14, -.10, -8, 0, 0), footR=(.12, .12, 16, 0, 0)), D(COAT, long=.14, slack=.014, scarf=(.090, .040, .022)))
# the one she talks with: broad, his back to us, both arms on the counter
CREW['b-mate'] = (D(seed=61, tall=1.86, deep=.8, shape=D(sex=1, age=44, muscle=.66, weight=.66, race=(.05, .25, .70), extra=face(square=.4, nosebig=.2)),
                    look=D(skin=(.36, .22, .15), hair=(.030, .020, .013), stubble=1., tired=.4, style='crop', len=.012, side=.4, strand=.018, wild=1., n=50000, iris=IRIS)),
                  D(shift=(.02, -.075, .10), hips=(9, -10, 8), back=(24, -8, 12), head=(-6, -6, 8), gaze=(0, 0), lids=6, shoulderR=(12, 6), shoulderL=(3, 0),
                    handR=((.34, BAR + .060, .24), (.72, .04, -.70), (-.62, 0, -.72), (-.3, -.35, 1)), handL=((.33, BAR + .050, .06), (.70, -.02, .72), (0, -1, 0), (-.4, -1, -.7)),
                    curlR=RING, curlL=OPEN, footL=(.10, -.14, -14, 0, 0), footR=(-.14, .12, 10, 0, 0)), D(COAT, long=.10, slack=.020, collar=.050, cap=(.060, .050, .042)))
# Raein in the middle of a story: an elbow on the counter, a cup in the hand, and he likes the next part himself
CREW['b-raein'] = (D(seed=43, tall=1.78, deep=1., shape=D(sex=1, age=47, muscle=.5, weight=.46, race=(.10, .55, .35), extra={**face(oval=.2, bag=.35, nosebig=.1, lean=.15), **SMILE(.75)}),
                     look=D(skin=(.27, .155, .095), hair=(.010, .008, .007), grey=.10, stubble=1., tired=.6, back=.12, style='back', len=.030, side=.75, strand=.070, wild=1.5, n=70000, iris=IRIS)),
                   D(shift=(-.03, -.045, -.12), hips=(-1, 6, -9), back=(9, 4, -9), head=(1, -20, -7), gaze=(2, -6), lids=8, jaw=5, shoulderR=(3, 3), shoulderL=(14, 0),
                     handR=((.31, 1.13, .10), (.72, .04, -.69), (-.68, 0, -.72), (-.45, -1, .55)), handL=((.17, BAR + .048, -.40), (.80, -.03, .55), (0, -1, 0), (-1, -.2, -.6)),
                     curlR=RING, curlL=OPEN, footL=(.10, -.13, -20, 0, 0), footR=(-.06, .12, 10, 0, 0)), D(COAT, long=.20, slack=.018, collar=.030, scarf=(.040, .052, .050)))
# Brenwyn on a stool, her back to us, both elbows on the counter, the head turned to the story
CREW['b-dam'] = (D(seed=47, tall=1.68, deep=.8, shape=D(sex=0, age=51, muscle=.5, weight=.58, race=(.05, .10, .85), extra={**face(square=.25, bag=.2, lean=.1), **SMILE(.4)}),
                   look=D(skin=(.36, .22, .155), hair=(.060, .032, .016), grey=.15, lip=.3, tired=.5, style='tied', len=.014, side=.6, knot=.036, strand=.090, wild=1.8, clump=.7, soft=.02, n=80000, iris=(.06, .08, .07))),
                 D(shift=(-.06, -.115, 0), hips=(8, 0, 0), back=(30, 6, -3), head=(-14, 40, 6), gaze=(0, 8), lids=7, shoulderL=(9, 8), shoulderR=(9, 8),
                   handL=((.40, BAR + .070, -.10), (.45, .05, .90), (.2, -.4, .1), (-.3, -.3, -1)), handR=((.42, BAR + .062, .06), (.70, .05, -.70), (-.6, 0, -.7), (-.3, -.3, 1)),
                   curlL=RING, curlR=RING, footL=(.20, -.13, -14, .27, 6), footR=(.16, .15, 18, .27, 6)), D(COAT, long=.16, slack=.020, collar=.050))
# the keeper dries a cup and looks at that, not at us
CREW['b-keep'] = (D(seed=53, tall=1.72, deep=1., shape=D(sex=1, age=68, muscle=.40, weight=.72, race=(.75, .05, .20), extra=face(oval=.15, bag=.35)),
                    look=D(skin=(.095, .050, .032), hair=(.05, .05, .05), grey=.9, stubble=1.4, tired=.6, bald=1., style='crop', len=.005, strand=.012, n=16000, iris=(.03, .018, .010))),
                  D(shift=(-.02, -.020, .04), hips=(3, 0, 4), back=(13, 3, -3), head=(28, 4, -3), gaze=(14, 0), lids=16,
                    handL=((.29, 1.13, -.085), (.62, .10, .78), (.72, 0, .62), (-.4, -1, -.6)), handR=((.33, 1.17, .085), (.45, -.25, -.86), (-.75, -.2, -.40), (-.4, -1, .6)),
                    curlL=RING, curlR=[(18, 22, 16), (34, 38, 20), (40, 42, 22), (44, 46, 24), (48, 48, 26)], **FEET), D(COAT, long=.55, slack=.024, plain=True))
# the stranger sits at a cable drum in the corner, bent over the cup, the cap low
SIT = D(footL=(.40, -.15, -12, 0, 0), footR=(.30, .17, 16, 0, 0))
CREW['b-koa'] = (D(seed=59, tall=1.73, deep=.4, shape=D(sex=1, age=27, muscle=.45, weight=.36, race=(.30, .45, .25), extra=face(lean=.35, oval=.2)),
                   look=D(skin=(.23, .135, .085), hair=(.010, .008, .007), stubble=.4, tired=.7, style='back', len=.026, side=.6, strand=.045, wild=1.6, n=60000, iris=IRIS)),
                 D(SIT, shift=(0, -.40, 0), hips=(12, 0, 2), back=(27, 0, -3), head=(8, 10, 5), gaze=(-6, 8), lids=8, shoulderL=(8, 8), shoulderR=(8, 8),
                   handL=((.42, .845, -.05), (.60, .08, .80), (.70, 0, -.60), (-.2, -.5, -1)), handR=((.44, .830, .06), (.55, .06, -.84), (-.70, 0, -.60), (-.2, -.5, 1)),
                   curlL=RING, curlR=RING), D(COAT, long=.08, collar=.075, slack=.024, cap=(.022, .024, .028)))
# the corner behind him: people we only see as shapes before the cold light
CREW['b-laugh'] = (D(seed=67, tall=1.74, shape=D(sex=0, age=34, muscle=.5, weight=.50, race=(.6, .2, .2), extra=SMILE(1.)),
                     look=D(skin=(.16, .085, .05), hair=(.010, .008, .007), style='tied', len=.018, side=.7, knot=.045, strand=.08, wild=1.6, n=40000, iris=IRIS)),
                   D(shift=(-.02, -.02, .06), hips=(-6, 0, 5), back=(-9, 6, -5), head=(-26, 12, 8), gaze=(0, 0), lids=16, jaw=17, shoulderL=(6, 0), shoulderR=(4, 0),
                     handL=((.17, 1.20, -.02), (-.1, .45, .88), (-1, 0, 0), (-.3, -.7, -1)), handR=((.30, 1.02, .28), (.80, .05, -.55), (-.5, 0, -.8), (-.5, -1, .5)),
                     curlL=OPEN, curlR=RING, footL=(.10, -.12, -12, 0, 0), footR=(-.10, .13, 14, 0, 0)), D(COAT, long=.18, slack=.018, scarf=(.10, .06, .03)))
CREW['b-lean'] = (D(seed=71, tall=1.80, shape=D(sex=1, age=52, muscle=.55, weight=.74, race=(.2, .1, .7)),
                    look=D(skin=(.38, .24, .17), hair=(.05, .04, .03), grey=.5, stubble=1.6, back=.4, style='crop', len=.010, side=.5, strand=.016, n=30000, iris=IRIS)),
                  D(shift=(-.10, -.04, .02), hips=(20, 0, 2), back=(22, 6, 4), head=(-20, 14, 4), gaze=(0, 6), lids=8, shoulderL=(8, 0), shoulderR=(8, 0),
                    handL=((.33, .80, -.24), (.9, -.05, .3), (0, -1, 0), (-.4, .1, -1)), handR=((.36, .80, .22), (.9, -.05, -.3), (0, -1, 0), (-.4, .1, 1)),
                    curlL=OPEN, curlR=OPEN, footL=(-.12, -.13, -10, 0, 0), footR=(.02, .15, 14, 0, 0)), D(COAT, long=.14, slack=.020, cap=(.045, .030, .022)))
CREW['b-low'] = (D(seed=73, tall=1.66, shape=D(sex=0, age=24, muscle=.45, weight=.45, race=(.1, .7, .2)),
                   look=D(skin=(.33, .21, .14), hair=(.010, .008, .007), style='part', len=.030, side=.9, strand=.075, wild=1.6, n=50000, iris=IRIS)),
                 D(SIT, shift=(0, -.40, 0), hips=(6, 0, -3), back=(16, -8, 6), head=(-10, -16, -10), gaze=(-4, 0), lids=6, shoulderR=(10, 0),
                   handL=((.40, .81, -.14), (.7, -.02, .7), (0, -1, 0), (-.3, -.5, -1)), handR=((.17, 1.15, .13), (-.1, .92, -.35), (-.6, .1, -.7), (.1, -.8, 1)),
                   curlL=OPEN, curlR=[(20, 30, 20), (50, 60, 40), (55, 65, 40), (60, 70, 45), (60, 70, 45)]), D(COAT, long=.08, slack=.018))
HOLD = {'hand': 'probe', 'slate': 'slate', **dict.fromkeys(('b-gun', 'b-mate', 'b-raein', 'b-dam', 'b-keep', 'b-koa', 'b-laugh'), 'cup')}
# ---- the bridges (bridge_*.py): people who sit or lie strapped at their work. A seat is about .47 m high; the root stands where the feet of a
# standing person would be, so the seat is under x = 0
UNI = D(COAT, long=.05, collar=.050, slack=.014)
SEAT = D(footL=(.44, -.13, -8, 0, 0), footR=(.40, .14, 10, 0, 0))
OUT = D(footL=(.72, -.12, -8, .02, -18), footR=(.68, .13, 10, .02, -18))
GRIP = [(20, 26, 16), (52, 58, 30), (56, 60, 32), (58, 62, 34), (60, 64, 36)]
REST = [(8, 12, 8), (10, 18, 12), (12, 20, 13), (14, 22, 14), (16, 25, 16)]
# hands low and ahead, sunk to the wrist in something
CREW['q-bowl'] = (as_('lead', 1.74), D(OUT, shift=(-.04, -.44, 0), hips=(-20, 0, 0), back=(6, 0, 0), head=(18, 2, 0), gaze=(2, 0),
                  handL=((.44, .74, -.17), (.85, -.45, .10), (.0, -1, -.3), (-.3, -.6, -1)), handR=((.45, .73, .16), (.85, -.45, -.08), (.0, -1, .3), (-.3, -.6, 1)), curlL=REST, curlR=REST), D(UNI))
# upright, both hands on a wheel or two levers
CREW['q-lever'] = (as_('hand', 1.79), D(SEAT, shift=(0, -.44, 0), hips=(4, 0, 0), back=(14, 3, 0), head=(4, -6, 0), shoulderL=(3, 6), shoulderR=(3, 6),
                   handL=((.46, 1.00, -.19), (.60, .30, .55), (.50, -.60, -.1), (-.2, -.8, -1)), handR=((.47, 1.04, .17), (.60, .30, -.55), (.50, -.60, .1), (-.2, -.8, 1)), curlL=GRIP, curlR=GRIP), D(UNI))
# bent to an eyepiece, one hand on a knob, the other writes
CREW['q-bent'] = (as_('slate', 1.68), D(SEAT, shift=(0, -.44, 0), hips=(10, 0, 0), back=(26, -4, 3), head=(6, 0, 4), shoulderR=(6, 8),
                  handL=((.44, .86, -.22), (.80, -.10, .45), (0, -1, 0), (-.3, -.4, -1)), handR=((.46, 1.05, .16), (.70, .30, -.45), (.2, -.8, -.3), (-.2, -.8, 1)), curlL=REST, curlR=GRIP), D(UNI))
# still: the back against the seat, the hands flat on slabs beside the thighs
CREW['q-slab'] = (as_('wait', 1.82), D(SEAT, shift=(0, -.44, 0), hips=(-5, 0, 0), back=(2, 0, 0), head=(2, 0, 0),
                  handL=((.26, .72, -.33), (1, -.02, .06), (0, -1, 0), (-.6, -.2, -1)), handR=((.26, .72, .33), (1, -.02, -.06), (0, -1, 0), (-.6, -.2, 1)), curlL=[(4, 6, 4)] * 5, curlR=[(4, 6, 4)] * 5), D(UNI, plain=True))
# an officer who gives an order: one arm out to the work, the other on the rest
CREW['q-order'] = (as_('wait', 1.80), D(SEAT, shift=(0, -.44, 0), hips=(2, 6, 0), back=(10, 10, 2), head=(4, 4, 0), shoulderR=(6, 10),
                   handL=((.24, .74, -.32), (.95, -.1, .15), (0, -1, 0), (-.6, -.3, -1)), handR=((.47, 1.08, .15), (.95, .08, -.10), (0, -.85, -.5), (-.1, -.9, 1)), curlL=REST, curlR=[(14, 20, 14), (6, 8, 6), (30, 36, 20), (40, 44, 24), (46, 48, 26)]), D(UNI, long=.10, collar=.070))
# the same officer with the arm stretched out to the work: hand and forearm in one line, the first finger points
CREW['q-send'] = (as_('wait', 1.80), D(SEAT, shift=(0, -.44, 0), hips=(2, 6, 0), back=(10, 10, 2), head=(4, 4, 0), shoulderR=(6, 10),
                  handL=((.24, .74, -.32), (.95, -.1, .15), (0, -1, 0), (-.6, -.3, -1)), handR=((.535, 1.03, .17), (.93, .26, -.06), (0, -.9, -.4), (-.1, -.9, .6)), curlL=REST, curlR=[(14, 20, 14), (4, 6, 4), (34, 44, 26), (42, 50, 28), (46, 52, 28)]), D(UNI, long=.10, collar=.070))
# lying on a couch: made as if she sat far back; the room tilts her (fetch, tilt)
CREW['q-lie'] = (as_('slate', 1.70), D(footL=(.70, -.10, -10, .02, -10), footR=(.62, .12, 12, .10, -4), shift=(0, -.44, 0), hips=(-16, 0, 0), back=(0, 0, 0), head=(-2, 0, 0),
                 handL=((.20, .70, -.30), (.98, -.05, .1), (0, -1, 0), (-.6, -.3, -1)), handR=((.24, .74, .12), (.75, -.1, -.6), (0, -1, 0), (-.5, -.6, 1)), curlL=REST, curlR=REST), D(UNI, long=.12))
CREW['q-lie2'] = (as_('walk', 1.79), D(footL=(.66, -.11, -8, .06, -6), footR=(.72, .12, 10, .02, -12), shift=(0, -.44, 0), hips=(-16, 0, 0), back=(0, 3, 0), head=(-4, 10, 0),
                  handL=((.10, .96, -.36), (.5, .3, .1), (0, -1, .2), (-.8, -.3, -1)), handR=((.22, .70, .31), (.98, -.05, -.1), (0, -1, 0), (-.6, -.3, 1)), curlL=REST, curlR=REST), D(UNI, long=.12))
# on the feet, one hand on the bar in the roof, the weight on one leg
CREW['q-bar'] = (as_('wait', 1.84), D(shift=(-.02, -.02, .06), hips=(2, 0, 5), back=(8, -6, -5), head=(4, -8, -2), shoulderR=(18, 0),
                 handR=((.24, 1.78, .24), (.35, .75, -.35), (.60, -.45, -.1), (-.1, -.7, 1)), handL=((.05, .98, -.27), (.55, -.25, .65), (-.25, -.3, .9), (-1, .1, -.5)), curlR=GRIP, curlL=REST, footL=(.12, -.15, -16, 0, 0), footR=(-.06, .12, 12, 0, 0)), D(COAT, long=.12, slack=.016))
# writes high on a wall of glass
CREW['q-write'] = (as_('slate', 1.70), D(shift=(.03, -.01, -.03), hips=(3, 0, -3), back=(4, 4, 4), head=(-14, 6, 2), shoulderR=(14, 6),
                   handR=((.42, 1.66, .10), (.55, .75, -.20), (.45, -.40, -.7), (-.1, -.8, 1)), handL=((.30, 1.04, -.16), (.75, .1, .45), (0, .9, .3), (-.4, -1, -.5)), curlR=[(16, 24, 20), (38, 42, 20), (48, 50, 25), (60, 62, 34), (66, 68, 36)], curlL=REST, footL=(.10, -.10, -8, 0, 0), footR=(-.12, .13, 14, 0, 0)), D(UNI, long=.10))
CREW['q-write2'] = (as_('hand', 1.80), D(shift=(.02, -.05, .03), hips=(10, 0, 3), back=(14, -4, -3), head=(6, -6, 0), shoulderR=(4, 8),
                    handR=((.44, 1.22, .20), (.75, .35, -.25), (.35, -.55, -.7), (-.1, -.9, 1)), handL=((.40, 1.42, -.24), (.40, .80, .10), (.85, -.2, .2), (-.3, -.7, -1)), curlR=[(16, 24, 20), (38, 42, 20), (48, 50, 25), (60, 62, 34), (66, 68, 36)], curlL=REST, footL=(.12, -.13, -10, 0, 0), footR=(-.14, .13, 14, 0, 0)), D(UNI, long=.06))
# an instrument held to the eye with both hands
CREW['q-sight'] = (as_('walk', 1.77), D(shift=(-.02, -.02, .03), hips=(-2, 0, 3), back=(2, 0, -3), head=(-4, 0, 0), shoulderL=(8, 6), shoulderR=(8, 6),
                   handL=((.34, 1.56, -.05), (.45, .55, .55), (.1, .3, .95), (-.1, -1, -.6)), handR=((.22, 1.56, .07), (.45, .60, -.50), (.1, .2, -.95), (-.1, -1, .7)), curlL=GRIP, curlR=GRIP, footL=(.14, -.14, -12, 0, 0), footR=(-.12, .13, 16, 0, 0)), D(UNI, long=.16, slack=.020, scarf=(.09, .04, .022)))
# both forearms on a rail, he looks out
CREW['q-rail'] = (as_('hand', 1.81), D(shift=(-.14, -.05, .03), hips=(20, 0, 3), back=(20, -6, -2), head=(-26, -8, 0), shoulderL=(8, 4), shoulderR=(8, 4),
                  handL=((.40, 1.06, .06), (.45, -.1, .88), (0, -1, 0), (-.2, -.5, -1)), handR=((.44, 1.07, -.02), (.45, -.1, -.88), (0, -1, 0), (-.2, -.5, 1)), curlL=REST, curlR=REST, footL=(-.18, -.12, -10, 0, 0), footR=(.06, .14, 14, 0, 0)), D(UNI, long=.10, slack=.018, cap=(.050, .046, .040)))
# at a tall lever on the feet: the weight goes into the arms
CREW['q-helm'] = (as_('hand', 1.79), D(shift=(-.06, -.03, .04), hips=(10, 4, 3), back=(12, 6, -4), head=(-8, -10, 0), shoulderL=(4, 8), shoulderR=(4, 8),
                  handL=((.40, 1.12, -.10), (.55, .35, .60), (.45, -.55, -.1), (-.3, -.8, -1)), handR=((.38, 1.24, .12), (.55, .35, -.60), (.45, -.55, .1), (-.3, -.8, 1)), curlL=GRIP, curlR=GRIP, footL=(-.20, -.13, -10, 0, 0), footR=(.14, .13, 14, 0, 0)),
                  D(UNI, long=.14, slack=.020, collar=.030))
# leans out over the rail and points
CREW['q-point'] = (as_('slate', 1.66), D(shift=(-.05, -.02, -.04), hips=(9, 0, -4), back=(12, 10, 4), head=(-10, 12, 0), shoulderR=(10, 10),
                   handR=((.60, 1.42, .16), (.97, .12, -.05), (0, -.7, -.6), (-.1, -.9, 1)), handL=((.30, 1.05, -.24), (.8, -.1, .3), (0, -1, 0), (-.4, .1, -1)), curlR=[(14, 20, 14), (4, 6, 4), (34, 40, 24), (42, 46, 26), (48, 50, 28)], curlL=GRIP, footL=(-.10, -.11, -8, 0, 0), footR=(.06, .13, 14, 0, 0)),
                   D(UNI, long=.18, slack=.018, scarf=(.040, .052, .050)))
# the line of the Navy: nobody sits like the one before
CREW['q-slab2'] = (as_('hand', 1.76), D(CREW['q-slab'][1], hips=(4, 0, -4), back=(16, -8, -8), head=(20, -14, -4),
                   handL=((.36, .72, -.33), (.95, -.02, .25), (0, -1, 0), (-.5, .3, -1)), handR=((.22, .72, .33), (.98, -.02, -.16), (0, -1, 0), (-.6, -.1, 1))), D(UNI, plain=True))
CREW['q-slab3'] = (as_('slate', 1.68), D(CREW['q-slab'][1], hips=(0, 0, 3), back=(8, 10, 6), head=(6, 26, 3),
                   handL=((.20, .72, -.33), (.9, -.02, .3), (0, -1, 0), (-.6, .1, -1)), handR=((.40, .72, .33), (.98, -.02, -.1), (0, -1, 0), (-.5, .4, 1))), D(UNI, plain=True))
import crew_bridge  # noqa: E402  the crews of the bridges, each with the hands on a real thing
CREW.update(crew_bridge.CREW)
HOLD.update({'n-slate': 'slate', 'c-slate': 'slate'})
