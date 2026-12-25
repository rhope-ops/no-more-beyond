R='/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms/'
p=R+'nmb.py';s=open(p).read()
def r(a,b):
    global s
    assert a in s,a
    s=s.replace(a,b,1)
i=s.index('FLEET = [');j=s.index('\n\n',i)
s=s[:i]+"""FLEET = [(.70, -.62, .205, 1.40, -30, 'flag'), (-.62, -.50, .125, .50, -27, 'escort'), (-.02, -.95, .115, .46, -31, 'escort'), (1.52, -.34, .14, .50, -29, 'escort'), (-1.12, -.30, .10, .36, -26, 'escort'), (1.86, -.80, .12, .40, -33, 'escort'),
         (3.30, -.36, .12, .44, 152, 'foe'), (2.86, -.70, .10, .36, 160, 'foe'), (3.92, -.50, .10, .34, 147, 'foe')]"""+s[j:]
r("r.voxel_size, r.use_smooth_shade = 'VOXEL'","r.voxel_size, r.use_smooth_shade = 'VOXEL'") if 0 else None
r("o = kit.mesh(f'ship{i}', P * l, F, M['liquid'])","o = kit.mesh(f'ship{i}', P * l, F, M['cast'])")
r("ore=m.nevenite(5.)","cast=m.liquid(.20), ore=m.nevenite(9.)")
r("420 * g('star')","190 * g('star')")
r("7 * g('loom'), (.36, .16, 1.), 150","34 * g('loom'), (.40, .17, 1.), 150")
r("g('haze', .009)","g('haze', .0062)")
open(p,'w').write(s)
p=R+'mat.py';s=open(p).read()
r('''def liquid():
    """the black liquid metal of the table"""''','''def liquid(rough=.055):
    """the black liquid metal of the table; rougher where it has set to the form of a ship"""''')
r("t.math('ADD', .055,","t.math('ADD', rough,")
r("Coat_Weight=.6, Coat_Roughness=.02","Coat_Weight=.6 if rough < .1 else .15, Coat_Roughness=.02 if rough < .1 else .08")
r("smear = t.noise(t.scale(w, (1, 3.2, 1)), 2.2, 6, .62)","smear = t.math('ADD', t.math('MULTIPLY', t.noise(t.scale(w, (.8, 7, 1)), 3.1, 7, .68), .6), t.math('MULTIPLY', t.noise(w, 19, 6, .7), .4))")
r("dust = t.math('MULTIPLY', t.step(.45, .75, t.noise(w, 5, 7, .68)), .35)","dust = t.math('MULTIPLY', t.step(.42, .85, t.noise(w, 13, 8, .74)), .30)")
open(p,'w').write(s)
