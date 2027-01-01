"""The crews at work on the bridges: each is a person of their own (body, age, hair, clothes), and each hand holds a thing of the station (grips.py).
Pose as in crew_nmb.py; holdL and holdR: what the hand does, and the place of the thing (ahead, up, right), metres. All are invented people."""
from cast import face

D = dict
IRIS = (.045, .030, .018)
SKIN = D(pale=(.42, .28, .21), fair=(.36, .225, .155), olive=(.28, .165, .105), tan=(.23, .135, .085), brown=(.155, .085, .052), dark=(.095, .052, .034), light=(.40, .255, .17))
HAIR = D(black=(.010, .008, .007), brown=(.030, .020, .013), sand=(.085, .055, .030), red=(.070, .026, .012), ash=(.050, .043, .036))


def who(seed, sex, age, tall, skin, hair, style, *, muscle=.5, weight=.5, race=(.33, .33, .34), grey=0., stubble=0., tired=.4, deep=None, extra=None, **look):
    more = D(style=style, len=.012, side=.5, strand=.02, wild=1., n=42000) if style else {}
    if style == 'tied':
        more = D(style='tied', len=.014, side=.6, knot=.036, strand=.085, wild=1.2, clump=.7, soft=.02, ramp=.03, n=70000)
    if style == 'back':
        more = D(style='back', len=.026, side=.6, strand=.060, wild=1.1, n=60000)
    if style == 'curly':
        more = D(style='curly', len=.010, side=.6, strand=.013, wild=.9, n=56000)
    if style == 'part':
        more = D(style='part', len=.026, side=.8, strand=.060, wild=1.3, n=50000)
    return D(seed=seed, tall=tall, deep=deep if deep is not None else min(1., max(.2, (age - 20) / 40)),
             shape=D(sex=sex, age=age, muscle=muscle, weight=weight, race=race, **({'extra': extra} if extra else {})),
             look={**D(skin=SKIN[skin], hair=HAIR[hair], grey=grey, stubble=stubble, tired=tired, iris=IRIS, lip=0. if sex else .3), **more, **look})


SIT = D(shift=(0, -.44, 0), footL=(.44, -.13, -8, 0, 0), footR=(.40, .14, 10, 0, 0))
STAND = D(footL=(.08, -.13, -12, 0, 0), footR=(-.08, .13, 14, 0, 0))
CREW = {}


def add(name, body, pose, wear):
    CREW[name] = (body, pose, wear)


# ---- the Union: wool, canvas and leather in brown and olive; who works hot takes the jacket off
EXU = D(long=.05, collar=.045, slack=.014, sheen=.30, rib=430, trousers=(.045, .036, .024))
add('u-write', who(101, 0, 31, 1.70, 'olive', 'black', 'tied', race=(.2, .5, .3)),
    D(STAND, shift=(.02, -.01, -.03), hips=(3, 0, -3), back=(3, 4, 5), head=(-14, 8, 3), shoulderR=(15, 6), holdR=('chalk', (.47, 1.70, .16)), holdL=('bar', (.43, 1.00, -.24))),
    D(EXU, jacket=(.14, .115, .080), trousers=(.022, .018, .014), sleeve=1.22, long=.03, collar=.030, headset=1))
add('u-write2', who(102, 1, 45, 1.83, 'dark', 'black', 'curly', grey=.25, weight=.58, race=(.9, .05, .05)),
    D(STAND, shift=(.0, -.03, .02), hips=(5, 0, 3), back=(8, 6, -4), head=(4, 8, -8), shoulderR=(5, 8), shoulderL=(4, 6), holdR=('chalk', (.47, 1.56, .44)), holdL=('ear', None)),
    D(EXU, jacket=(.055, .050, .032), trousers=(.020, .016, .012), vest=(.15, .13, .09), long=.06, plain=True))
add('u-scope', who(103, 0, 26, 1.66, 'pale', 'red', 'tied', weight=.44, race=(0, .05, .95)),
    D(SIT, hips=(10, 0, 0), back=(24, -3, 2), head=(6, 0, 2), holdR=('knob', (.52, .822, .23)), holdL=('bar', (.52, .95, -.22))),
    D(EXU, jacket=(.125, .115, .065), collar=.060, scarf=(.16, .055, .025), headset=1))
add('u-helm', who(104, 1, 38, 1.80, 'fair', 'sand', 'crop', stubble=.6, muscle=.62, race=(0, .1, .9)),
    D(SIT, hips=(3, 0, 0), back=(9, 0, 0), head=(0, 0, 0), holdL=('stick', (.45, 1.07, -.31)), holdR=('stick', (.45, 1.07, .31))),
    D(EXU, jacket=(.055, .030, .016), yoke=(.030, .018, .011), collar=.075, slack=.020, headset=1, rough=.6, sheen=.1))
add('u-gun', who(105, 1, 52, 1.75, 'tan', 'black', 'crop', grey=.45, stubble=1.2, weight=.68, race=(.2, .3, .5)),
    D(SIT, hips=(5, 0, 0), back=(13, 4, 0), head=(8, 6, 0), holdL=('stick', (.45, .95, -.14)), holdR=('stick', (.52, 1.00, .12))),
    D(EXU, jacket=(.19, .16, .115), sleeve=1.15, long=.02, collar=.025))
add('u-phone', who(106, 0, 48, 1.69, 'brown', 'black', 'curly', grey=.3, weight=.60, race=(.7, .2, .1)),
    D(SIT, hips=(4, 0, 0), back=(12, -6, -3), head=(6, -10, 6), holdL=('knob', (.55, 1.03, -.19)), holdR=('knob', (.56, .98, .14))),
    D(EXU, jacket=(.085, .060, .034), long=.10, collar=.055, band=(.42, .33, .16), headset=1))
add('u-chart', who(107, 1, 63, 1.78, 'light', 'ash', 'back', grey=.85, stubble=.5, tired=.7, weight=.42, race=(0, .3, .7)),
    D(footL=(-.10, -.14, -10, 0, 0), footR=(-.02, .13, 12, 0, 0), shift=(-.10, -.05, 0), hips=(24, 0, 0), back=(26, 4, 2), head=(2, 4, 0), holdR=('pen', (.52, .945, .12)), holdL=('flat', (.46, .935, -.26))),
    D(EXU, jacket=(.050, .046, .030), vest=(.17, .145, .10), long=.02, collar=.035, plain=True))
add('u-break', who(108, 1, 29, 1.77, 'brown', 'black', 'crop', muscle=.7, weight=.46, race=(.6, .2, .2)),
    D(footL=(-.16, -.13, -10, 0, 0), footR=(.14, .13, 14, 0, 0), shift=(.02, -.03, .02), hips=(7, 4, 0), back=(10, 8, -2), head=(-10, 0, 0), shoulderR=(12, 8), holdR=('bar', (.50, 1.44, .15)), holdL=('bar', (.44, 1.10, -.17))),
    D(EXU, jacket=(.070, .072, .044), sleeve=1.30, long=.04, collar=.030, cap=(.050, .036, .024)))
add('u-boss', who(109, 0, 57, 1.76, 'fair', 'ash', 'tied', grey=.7, tired=.7, weight=.50, race=(.1, .1, .8), extra=face(rect=.3, lean=.3, hump=.2)),
    D(STAND, shift=(-.02, -.02, .05), hips=(1, 0, 4), back=(4, -6, -5), head=(2, -10, -2), holdR=('stick', (.40, 1.42, .24)), holdL=('stick', (.25, 1.35, -.10), D(fingers=(.45, .55, -.70), palm=(-.70, .1, -.55), elbow=(-.1, -1, .5)))),
    D(EXU, jacket=(.034, .030, .024), long=.42, collar=.070, slack=.018, yoke=(.060, .042, .024), rank=(3, (.45, .32, .13))))
# ---- the Navy: one dark cut, but no two alike: long coat, short jacket, vest, bare forearms, a cap, a high collar. Rank is a row of pale bars
JSN = D(long=.05, collar=.060, slack=.012, sheen=.2, rib=620, trousers=(.016, .018, .022), plain=True)
add('j-keys', who(121, 1, 58, 1.82, 'fair', 'ash', 'crop', grey=.95, weight=.52, race=(0, .1, .9)),
    D(SIT, hips=(1, 0, 0), back=(9, 0, 0), head=(12, 0, 0), holdL=('keys', (.47, .868, -.17)), holdR=('keys', (.47, .868, .16))),
    D(JSN, jacket=(.016, .019, .026), collar=.080, long=.16, rank=(2, (.42, .50, .60)), yoke=(.080, .094, .118)))
add('j-lever', who(122, 0, 34, 1.71, 'brown', 'black', 'tied', race=(.7, .1, .2)),
    D(SIT, hips=(4, 0, 0), back=(13, -5, -2), head=(8, -10, 0), holdL=('stick', (.47, .975, -.16)), holdR=('keys', (.47, .868, .17))),
    D(JSN, jacket=(.15, .17, .20), sleeve=1.20, collar=.035))
add('j-touch', who(123, 1, 41, 1.77, 'light', 'black', 'part', race=(0, .9, .1)),
    D(SIT, hips=(5, 0, 0), back=(14, 7, 0), head=(2, 10, 0), holdL=('knob', (.50, .892, -.17)), holdR=('keys', (.45, .868, .18))),
    D(JSN, jacket=(.024, .028, .036), vest=(.17, .19, .22)))
add('j-two', who(124, 0, 27, 1.68, 'pale', 'sand', 'tied', weight=.45, race=(0, 0, 1)),
    D(SIT, hips=(3, 0, 0), back=(8, 0, 0), head=(2, 4, 0), holdL=('bar', (.49, .955, -.15)), holdR=('bar', (.49, .955, .15))),
    D(JSN, jacket=(.030, .036, .050), yoke=(.16, .185, .22), band=(.45, .53, .62)))
add('j-lean', who(125, 1, 33, 1.80, 'dark', 'black', 'crop', muscle=.62, race=(1, 0, 0)),
    D(SIT, hips=(9, 0, 0), back=(24, -4, 0), head=(6, -8, 0), holdL=('keys', (.52, .868, -.14)), holdR=('stick', (.49, .975, .16))),
    D(JSN, jacket=(.040, .046, .056), collar=.045, slack=.020, cap=(.020, .024, .034)))
add('j-cmd', who(126, 0, 52, 1.78, 'olive', 'black', 'tied', grey=.35, weight=.48, race=(.2, .3, .5), extra=face(rect=.25, lean=.2)),
    D(STAND, shift=(-.04, -.03, .02), hips=(10, 0, 2), back=(16, 4, -2), head=(14, 4, 0), holdL=('bar', (.44, 1.00, -.24)), holdR=('pen', (.50, 1.04, .14))),
    D(JSN, jacket=(.014, .017, .024), long=.34, collar=.082, slack=.016, yoke=(.095, .110, .135), rank=(2, (.46, .56, .68))))
# ---- the Federation: dark blue and black with thin gold; the long coat is rank, the bare arm is the hand that steers
GFD = D(long=.10, collar=.070, slack=.013, sheen=.25, rib=560, trousers=(.020, .021, .030))
GOLD = (.52, .34, .11)
add('f-twin', who(141, 1, 61, 1.81, 'fair', 'ash', 'crop', grey=.8, stubble=1.1, tired=.8, weight=.5, race=(.05, .15, .8)),
    D(SIT, hips=(2, 0, 0), back=(8, 0, 0), head=(-12, 6, 0), holdL=('stick', (.47, 1.03, -.17)), holdR=('stick', (.49, 1.06, .17))),
    D(GFD, jacket=(.022, .027, .062), long=.30, rank=(3, GOLD), yoke=(.012, .014, .024), plain=True))
add('f-sel', who(142, 0, 39, 1.70, 'olive', 'black', 'tied', race=(.1, .5, .4)),
    D(SIT, hips=(-3, 0, 0), back=(4, -6, 0), head=(12, -8, 0), holdL=('keys', (.44, .892, -.14)), holdR=('stick', (.46, 1.03, .18))),
    D(GFD, jacket=(.085, .078, .070), vest=(.018, .020, .036), collar=.045))
add('f-hex', who(143, 1, 28, 1.76, 'dark', 'black', 'curly', race=(.95, 0, .05)),
    D(SIT, hips=(12, 0, 0), back=(27, 6, 0), head=(10, 8, 0), holdL=('stick', (.46, 1.02, -.17)), holdR=('keys', (.49, .905, .13))),
    D(GFD, jacket=(.070, .066, .062), sleeve=1.18, collar=.035, long=.04))
add('f-wide', who(144, 0, 50, 1.73, 'tan', 'black', 'part', grey=.35, weight=.62, race=(.2, .6, .2)),
    D(SIT, hips=(3, 0, 0), back=(10, 5, 0), head=(4, 12, 0), holdL=('bar', (.49, 1.00, -.15)), holdR=('knob', (.52, .97, .15))),
    D(GFD, jacket=(.030, .024, .022), coif=(.026, .029, .050), band=GOLD, long=.16))

# ---- No More Beyond: dark, close, each their own coat; pearl-grey trim so violet stays only where the metal is pulled
NMB = D(long=.12, collar=.055, slack=.014, sheen=.3, rib=520, trousers=(.022, .021, .026))
PEARL = (.14, .14, .15)
LOWARM = D(elbow=(-.45, -1, .25))  # the elbow hangs beside the body
add('n-draw', who(161, 1, 36, 1.77, 'olive', 'black', 'tied', race=(.1, .6, .3)),
    D(footL=(.68, -.12, -8, .02, -14), footR=(.62, .13, 10, .02, -14), shift=(-.02, -.44, 0), hips=(-8, 0, 0), back=(8, 0, 0), head=(12, 2, 0), holdL=('stick', (.47, .97, -.18)), holdR=('stick', (.46, 1.22, .46))),
    D(NMB, jacket=(.040, .038, .050), yoke=(.095, .090, .115), band=PEARL, sleeve=1.45))
add('n-tune', who(162, 0, 44, 1.72, 'dark', 'black', 'curly', grey=.2, race=(.95, 0, .05)),
    D(SIT, hips=(0, 0, 0), back=(5, -3, 0), head=(12, -4, 0), holdL=('stick', (.48, .95, -.25), LOWARM), holdR=('stick', (.50, .97, .18), LOWARM)),
    D(NMB, jacket=(.055, .048, .050), vest=(.082, .080, .092), collar=.070, sleeve=1.40, plain=True))
add('n-stand', who(163, 1, 59, 1.85, 'light', 'ash', 'back', grey=.8, stubble=1., race=(0, .3, .7)),
    D(STAND, shift=(-.02, -.02, .02), hips=(8, 0, 2), back=(16, 4, 0), head=(4, 6, 0), holdL=('stick', (.55, 1.42, -.33)), holdR=('stick', (.57, 1.42, .20))),
    D(NMB, jacket=(.062, .062, .070), long=.36, scarf=(.075, .075, .082), slack=.020))
# ---- the Guild: a family ship. Nothing matches, all of it is mended
SPC = D(long=.12, collar=.040, slack=.020, sheen=.35, rib=400, trousers=(.040, .036, .032))
HOLDTUBE = D(fingers=(.30, .30, -.90), palm=(-.10, .97, .10), elbow=(-.1, -1, .4), curl=[(20, 24, 16), (26, 34, 20), (28, 36, 22), (30, 38, 24), (34, 40, 26)])
UPARM = D(fingers=(.86, .42, -.20), palm=(-.20, .0, -1), elbow=(.35, -1, .35))
RAILSIDE = D(fingers=(.30, -.10, .92), palm=(.0, -.97, -.10), elbow=(-.7, -.6, .5))  # a hand on a rail beside the body
add('s-glass', who(181, 1, 48, 1.80, 'brown', 'black', 'crop', stubble=1., weight=.60, race=(.7, .1, .2)),
    D(footL=(-.22, -.13, -10, 0, 0), footR=(.10, .14, 12, 0, 0), shift=(-.12, -.05, .02), hips=(12, 0, 2), back=(16, 0, 0), head=(-20, 0, 0), holdL=('cup', ('eye', .36, -.045, .02), HOLDTUBE), holdR=('knob', ('eye', .10, -.035, .055), D(fingers=(.55, .62, -.55), palm=(.35, .10, -.90), elbow=(.0, -1, .8)))),
    D(SPC, jacket=(.16, .062, .026), long=.05, cap=(.050, .046, .040)))
add('s-helm', who(182, 0, 55, 1.73, 'tan', 'black', 'tied', grey=.4, weight=.60, race=(.2, .5, .3)),
    D(footL=(-.16, -.14, -10, 0, 0), footR=(.12, .13, 14, 0, 0), shift=(-.03, -.03, .02), hips=(6, 4, 2), back=(10, 5, -3), head=(-4, -8, 0), holdL=('stick', (.34, 1.20, -.16)), holdR=('stick', (.46, 1.27, .15))),
    D(SPC, jacket=(.060, .075, .040), vest=(.22, .19, .13), scarf=(.20, .14, .040), long=.16, plain=True))
add('s-sext', who(183, 1, 24, 1.76, 'pale', 'sand', 'curly', weight=.42, race=(0, 0, 1)),
    D(footL=(.20, -.12, -8, 0, 0), footR=(-.22, .14, 20, 0, 0), shift=(-.06, -.07, .0), hips=(-7, 0, 3), back=(4, 0, -4), head=(-12, 0, 0), shoulderL=(14, 6), holdL=('stick', (.36, 1.66, .0), UPARM), holdR=('stick', (.36, 1.16, .02))),
    D(SPC, jacket=(.20, .12, .040), sleeve=1.35, long=.10))
add('s-radio', who(184, 0, 33, 1.67, 'olive', 'brown', 'part', race=(.2, .3, .5)),
    D(STAND, shift=(.0, -.02, .03), hips=(2, 0, 3), back=(4, 2, -3), head=(4, 4, -4), holdL=('ear', None, D(elbow=(.35, -1, .10))), holdR=('bar', (.14, 1.045, .40), RAILSIDE)),
    D(SPC, jacket=(.050, .090, .100), long=.26, collar=.060, yoke=(.15, .055, .030)))
# ---- the UIC: undyed linen, felt and clay colours; a trade shows in the apron, the vest, the bare arm
UIC = D(long=.22, collar=.040, slack=.020, rub=.05, sheen=.3, rib=420, trousers=(.11, .105, .095))
add('c-lead', who(201, 0, 62, 1.73, 'fair', 'ash', 'tied', grey=.9, race=(.1, .1, .8), extra=face(rect=.3, lean=.3)),
    D(footL=(-.18, -.13, -14, 0, 0), footR=(.09, .13, 12, 0, 0), shift=(-.13, -.035, .03), hips=(16, 0, 3), back=(22, 4, -2), head=(-14, -6, 3), holdL=('flat', (.36, 1.030, -.32)), holdR=('flat', (.42, .995, .27))),
    D(UIC, jacket=(.17, .115, .075), long=.40, collar=.060, yoke=(.27, .25, .21)))
add('c-pen', who(202, 1, 39, 1.81, 'dark', 'black', 'crop', race=(.9, 0, .1)),
    D(shift=(-.06, -.02, .05), hips=(13, 3, 4), back=(27, 8, 3), head=(18, 6, 4), footL=(-.12, -.12, -6, 0, 0), footR=(.06, .17, 16, 0, 0), holdL=('flat', (.37, .985, -.27)), holdR=('pen', (.62, 1.035, .10))),
    D(UIC, jacket=(.27, .26, .23), sleeve=1.25, long=.16))
add('c-slate', who(203, 0, 27, 1.66, 'light', 'black', 'part', race=(0, .9, .1)), D(shift=(-.02, -.012, -.05), hips=(-2, 0, -4), back=(6, 6, 3), head=(22, 6, -4), gaze=(10, 4), lids=10,
      handL=((.235, 1.075, -.045), (.35, .10, .93), (.0, 1, .12), (-.4, -1, -.55)), handR=((.275, 1.185, .145), (.62, -.42, -.66), (-.25, -.85, .1), (-.35, -.8, 1)),
      curlL=[(10, 10, 10), (12, 20, 12), (12, 20, 12), (14, 22, 14), (16, 25, 16)], curlR=[(16, 24, 20), (38, 42, 20), (48, 50, 25), (60, 62, 34), (66, 68, 36)], footL=(.03, -.10, -10, 0, 0), footR=(-.05, .14, 20, 0, 0)), D(UIC, jacket=(.13, .135, .12), vest=(.27, .26, .23), long=.30, plain=True))
add('c-mark', who(204, 0, 47, 1.75, 'brown', 'black', 'curly', grey=.3, race=(.7, .1, .2)),
    D(STAND, shift=(-.04, -.02, .02), hips=(12, 0, 0), back=(22, 4, 0), head=(14, 6, 0), holdL=('flat', (.45, 1.246, -.27)), holdR=('pen', (.66, 1.235, .08))),
    D(UIC, jacket=(.26, .245, .20), long=.05, cap=(.15, .080, .045)))
add('c-watch', who(205, 1, 66, 1.79, 'pale', 'ash', 'back', grey=.9, stubble=1.2, weight=.62, race=(0, .1, .9)),
    D(footL=(-.14, -.14, -10, 0, 0), footR=(-.08, .13, 12, 0, 0), shift=(-.10, -.03, 0), hips=(12, 0, 0), back=(14, 0, 0), head=(4, 0, 0), holdL=('bar', (.46, 1.170, -.26)), holdR=('pen', (.56, 1.40, .13))),
    D(UIC, jacket=(.075, .070, .062), long=.42, collar=.075, scarf=(.24, .22, .18)))
add('c-phone', who(206, 1, 31, 1.74, 'tan', 'black', 'crop', stubble=.6, race=(.3, .4, .3)),
    D(STAND, shift=(.0, -.02, .02), hips=(2, 0, 2), back=(5, 8, -3), head=(6, 6, -4), holdR=('ear', None), holdL=('flat', (.52, 1.32, -.20), D(fingers=(.45, .85, -.15), palm=(.90, -.35, .0), elbow=(-.1, -1, .7)))),
    D(UIC, jacket=(.20, .17, .13), sleeve=1.4, long=.08))
HEADSET = [n for n, c in CREW.items() if c[2].get('headset')]
__all__ = ['CREW', 'HEADSET', 'who', 'SIT', 'STAND']
