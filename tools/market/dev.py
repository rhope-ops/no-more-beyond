# Step 4 of market_depth.py: from the numbers of the path tracer to a picture (noise out, stars, lens, tone)
import numpy as np, sys
from PIL import Image
from numba import njit, prange
@njit(parallel=True,fastmath=True)
def atrous(c,al,n,d,step,sl):
    H,W,_=c.shape; o=np.empty_like(c); K=(1/16,1/4,3/8,1/4,1/16)
    for y in prange(H):
        for x in range(W):
            s0=s1=s2=w=0.; L0=c[y,x,0]+c[y,x,1]+c[y,x,2]
            for j in range(-2,3):
                Y=y+j*step
                if Y<0 or Y>=H: continue
                for i in range(-2,3):
                    X=x+i*step
                    if X<0 or X>=W: continue
                    k=K[i+2]*K[j+2]; q=n[y,x,0]*n[Y,X,0]+n[y,x,1]*n[Y,X,1]+n[y,x,2]*n[Y,X,2]; k*=max(q,0.)**24; k*=np.exp(-abs(d[y,x]-d[Y,X])/(d[y,x]*.012*step+.05)); L=c[Y,X,0]+c[Y,X,1]+c[Y,X,2]; k*=np.exp(-abs(L-L0)/(sl*(L+L0)*.5+.012)); s0+=c[Y,X,0]*k; s1+=c[Y,X,1]*k; s2+=c[Y,X,2]*k; w+=k
            if w>1e-8: o[y,x,0]=s0/w; o[y,x,1]=s1/w; o[y,x,2]=s2/w
            else: o[y,x]=c[y,x]
    return o
def load(f,W,H): return np.fromfile(f,np.float32).reshape(H,W,14)
def dev(a,ex=1.,den=3,sl=.9,stars=True,seed=5):
    H,W=a.shape[:2]; c,al,n,d,e,hit=a[...,:3],a[...,3:6],a[...,6:9],a[...,9]/np.maximum(a[...,13],1e-3),a[...,10:13],a[...,13]
    al=np.maximum(al,.02); ir=np.maximum(c-e,0)/al
    m=np.median(np.stack([np.roll(ir,(j,i),(0,1)) for j in (-1,0,1) for i in (-1,0,1)]),0); ir=np.minimum(ir,m*3+.02); nn=(n/np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-4)).astype(np.float32); ir=ir.astype(np.float32); d=np.where(hit>.02,d,1e5).astype(np.float32)
    for k in range(den): ir=atrous(ir,al,nn,d,1<<k,sl/(1+k*.5))
    c=ir*al+e
    if stars: # the sky: few, small, and only where nothing stands in front
        r=np.random.default_rng(seed); S=np.zeros((H,W)); k=int(W*H/2600); X=r.integers(1,W-1,k); Y=r.integers(1,H-1,k); I=.012/(r.random(k)**.75+.012); np.add.at(S,(Y,X),I); T=r.random((H,W))[...,None]; col=(1-T)*np.array([1,.90,.80])+T*np.array([.82,.90,1.08]); c=c+S[...,None]*col*np.clip(1-hit*1.6,0,1)[...,None]*.9
    from scipy.ndimage import gaussian_filter
    hot=np.minimum(np.maximum(c-1.2,0),6); 
    for s,k in ((W/1500,.10),(W/420,.035)): c=c+k*np.stack([gaussian_filter(hot[...,q],s) for q in range(3)],2) # the lens only: near a lamp, no haze on the rock
    x=c*ex; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return np.clip(x,0,1)**(1/2.2)
if __name__=='__main__':
    f,W,H,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; ex=float(sys.argv[5]) if len(sys.argv)>5 else 1.2; p=dev(load(f,W,H),ex); Image.fromarray((p*255+np.random.default_rng(1).random(p.shape)).clip(0,255).astype('u1')).save(o,quality=93); g=(p@[.2126,.7152,.0722]); print(o,'under 10%% grey: %.0f %%  under 20%%: %.0f %%  over 70%%: %.1f %%  mean %.3f'%((g<.1).mean()*100,(g<.2).mean()*100,(g>.7).mean()*100,g.mean()))
