"""Reader of the MakeHuman base mesh, targets, joints and weights (assets, CC0). Our own code: nothing of the MakeHuman program is used."""
import json,os,numpy as np,functools
D=os.environ['PEOPLE_MAKEHUMAN'].rstrip('/')+'/' # the folder makehuman/data of the MakeHuman repository; set by people.py
V=[];VT=[];G={};GT={};g=None
for l in open(D+'3dobjs/base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('vt '):VT.append([float(x) for x in l.split()[1:3]])
    elif l.startswith('g '):g=l.split()[1];G.setdefault(g,[]);GT.setdefault(g,[])
    elif l.startswith('f '):
        a=[x.split('/') for x in l.split()[1:]];G[g].append([int(x[0])-1 for x in a]);GT[g].append([int(x[1])-1 for x in a])
V=np.array(V);VT=np.array(VT)
SK=json.load(open(D+'rigs/default.mhskel'));W=json.load(open(D+'rigs/default_weights.mhw'))['weights']
@functools.lru_cache(None)
def T(p):
    d=np.zeros_like(V)
    for l in open(D+'targets/'+p+'.target'):
        if l[0]!='#' and l.strip():
            a=l.split();d[int(a[0])]=[float(x) for x in a[1:]]
    return d
def joints(P): return {k:P[v].mean(0) for k,v in SK['joints'].items()}
def human(sex=0.,age=25,muscle=.5,weight=.5,race=(1,0,0),prop=.6,height=.5,extra={}):
    """sex 0 woman 1 man. age years. muscle, weight, prop, height: 0..1. race: african, asian, caucasian shares"""
    P=V.copy();o=min(1,max(0,(age-25)/65));A={'young':1-o,'old':o};X={'female':1-sex,'male':sex}
    def tri(v,lo,mid,hi):
        return {lo:max(0,1-2*v),mid:1-abs(2*v-1),hi:max(0,2*v-1)}
    M=tri(muscle,'minmuscle','averagemuscle','maxmuscle');Wt=tri(weight,'minweight','averageweight','maxweight')
    for x,wx in X.items():
        for a,wa in A.items():
            if wx*wa==0:continue
            for r,wr in zip(('african','asian','caucasian'),race):
                if wr:P+=wx*wa*wr*T(f'macrodetails/{r}-{x}-{a}')
            for m,wm in M.items():
                for w,ww in Wt.items():
                    k=wx*wa*wm*ww
                    if not k:continue
                    P+=k*T(f'macrodetails/universal-{x}-{a}-{m}-{w}')
                    for f,t,v in (('height','minheight' if height<.5 else 'maxheight',abs(2*height-1)),('proportions','uncommonproportions' if prop<.5 else 'idealproportions',abs(2*prop-1))):
                        n=f'macrodetails/{f}/{x}-{a}-{m}-{w}-{t}'
                        if v and os.path.exists(D+'targets/'+n+'.target'):P+=k*v*T(n)
    for k,v in extra.items():
        if k.startswith('l-') :raise ValueError(k)
        n=k
        d,b=k.rsplit('/',1)
        for s in (('l-','r-') if os.path.exists(f'{D}targets/{d}/l-{b}.target') else ('',)):P+=v*T(f'{d}/{s}{b}')
    return P
