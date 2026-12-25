"""Mesh tools of the Reach studies: noise, bags of quads for each material, tubes, teeth, turned forms, the skin of a hull. Metres, x = bow, z = up. No side effects."""
import numpy as np
from collections import defaultdict
TAU=2*np.pi; rs=np.random.RandomState
_p=rs(7).permutation(256); _p=np.concatenate([_p,_p,_p]); _g=rs(8).normal(size=(256,3)); _g/=np.linalg.norm(_g,axis=1,keepdims=True)
def noise(P,f=1.,o=1): # smooth noise, about -1..1
    P=np.asarray(P,float); S=P.shape[:-1]; Q=P.reshape(-1,3); r=np.zeros(len(Q)); a=1.
    for k in range(o):
        q=Q*f*2**k+k*17.3; i=np.floor(q).astype(int); d=q-i; u=d*d*d*(d*(d*6-15)+10); i&=255; v=0
        for c in range(8):
            e=np.array([c&1,c>>1&1,c>>2&1]); j=(i+e)&255; h=_p[_p[_p[j[:,0]]+j[:,1]]+j[:,2]]; v=v+(_g[h]*(d-e)).sum(1)*np.prod(np.where(e,u,1-u),1)
        r+=v*a*1.6; a*=.5
    return r.reshape(S)
unit=lambda v: v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
mix=lambda a,b,t: a+(b-a)*t
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def line(*P): P=np.array(P,float); return lambda x: np.interp(x,P[:,0],P[:,1])
class Bag: # collects quads for each material
    def __init__(s): s.d=defaultdict(list); s.n=defaultdict(int)
    def add(s,m,V,F,A=None):
        V=np.asarray(V,float).reshape(-1,3); s.d[m].append((V,np.asarray(F,int).reshape(-1,4)+s.n[m],np.zeros((len(V),3)) if A is None else np.asarray(A,float).reshape(-1,3))); s.n[m]+=len(V)
    def grid(s,m,P,cu=False,cv=False,keep=None):
        nu,nv=P.shape[:2]; I=np.arange(nu*nv).reshape(nu,nv)
        if cu: I=np.concatenate([I,I[:1]],0)
        if cv: I=np.concatenate([I,I[:,:1]],1)
        F=np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:],I[:-1,1:]],-1)
        if keep is not None: F=F[keep]
        s.add(m,P,F.reshape(-1,4))
    def plate(s,m,P,N,th): # a solid sheet: outer face P, thickness th against the normal N
        th=np.broadcast_to(np.asarray(th,float),P.shape[:2])[...,None]; Q=P-N*th; s.grid(m,P); s.grid(m,Q[::-1])
        for a,b in ((P[0],Q[0]),(Q[-1],P[-1]),(Q[:,0],P[:,0]),(P[:,-1],Q[:,-1])): s.grid(m,np.stack([a,b],0))
    def move(s,M,t): # turns and moves everything
        for m in s.d: s.d[m]=[(np.dot(V,np.asarray(M).T)+t,F,A) for V,F,A in s.d[m]]
        return s
    def all(s,m): return tuple(np.concatenate([q[k] for q in s.d[m]]) for k in range(3))
    def join(s,o):
        for m in o.d: s.add(m,*o.all(m))
        return s
    def emit(s,mats,mesh,sub=''): return [mesh(sub+m,*s.all(m)[:2],mats[m],m not in('stern','steel','deck','hull','shell'),s.all(m)[2]) for m in s.d]
def curve(C,n): # smooth curve through the points C, n even steps
    C=np.asarray(C,float); K=np.concatenate([[2*C[0]-C[1]],C,[2*C[-1]-C[-2]]]); o=[]
    for i in range(1,len(K)-2):
        t=np.linspace(0,1,24,endpoint=False)[:,None]; a,b,c,d=K[i-1:i+3]; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return even(np.concatenate(o+[C[-1:]]),n)
def even(P,n): l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); t=np.linspace(0,l[-1],n); return np.stack([np.interp(t,l,P[:,k]) for k in range(3)],1)
def frame(C,D): T=unit(np.gradient(C,axis=0)); D=np.broadcast_to(D,C.shape); D=unit(D-(D*T).sum(1,keepdims=True)*T); return T,D,np.cross(T,D)
def tube(b,m,C,R,k=14,D=(0,.13,1),wr=0,f=1.): # wr: wrinkles
    C=np.asarray(C,float); n=len(C); T,D,S=frame(C,np.array(D,float)); R=np.broadcast_to(np.asarray(R,float),(n,)); a=np.linspace(0,TAU,k,endpoint=False); O=S[:,None]*np.sin(a)[None,:,None]+D[:,None]*np.cos(a)[None,:,None]; P=C[:,None]+O*R[:,None,None]
    if wr: P=P+O*(R[:,None]*wr*noise(P,f,2))[...,None]
    b.grid(m,P,cv=True)
def teeth(b,m,p,d,bend,l,r,flat=1.,k=7,n=6): # curved cones: base p, direction d, the tip bends to `bend`; flat<1: a blade
    p=np.atleast_2d(p).astype(float); N=len(p); d=unit(np.broadcast_to(np.asarray(d,float),p.shape)); bend=np.broadcast_to(np.asarray(bend,float),p.shape); bend=unit(bend-(bend*d).sum(1,keepdims=True)*d); s=np.cross(d,bend); l=np.broadcast_to(l,(N,)).astype(float); r=np.broadcast_to(r,(N,)).astype(float)
    t=np.linspace(0,1,n); a=np.linspace(0,TAU,k,endpoint=False); q=(1-t**1.7)*.97+.03
    C=p[:,None]+d[:,None]*(l[:,None]*t*(1-.18*t))[...,None]+bend[:,None]*(l[:,None]*.42*t**2)[...,None]; R=r[:,None]*q
    P=C[:,:,None]+(s[:,None,None]*np.sin(a)[None,None,:,None]/flat**.5+bend[:,None,None]*np.cos(a)[None,None,:,None]*flat**.5)*R[...,None,None]
    I=np.arange(n*k).reshape(n,k); I=np.concatenate([I,I[:,:1]],1); F=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4); F=(F[None]+np.arange(N)[:,None,None]*n*k).reshape(-1,4); A=np.zeros(P.shape); A[...,0]=t[None,:,None]; A[...,1]=rs(N).rand(N)[:,None,None]; b.add(m,P,F,A)
def lathe(b,m,o,ax,X,R,k=64,fold=0,nf=0,ns=0,f=.5): # profile (X along ax, R radius) round o
    ax=unit(np.array(ax,float)); u=unit(np.cross(ax,[.13,.2,1.])); v=np.cross(ax,u); a=np.linspace(0,TAU,k,endpoint=False); X=np.asarray(X,float); R=np.asarray(R,float); O=u*np.cos(a)[:,None]+v*np.sin(a)[:,None]
    r=R[:,None]*(1+fold*np.cos(nf*a+1.3*np.sin(3*a))[None]); P=np.asarray(o)+ax*X[:,None,None]+O[None]*r[...,None]
    if ns: P=P+O[None]*(ns*noise(P,f,3))[...,None]
    b.grid(m,P,cv=True); return O,u,v
def body(W,Y,D,p=1.45): # skin of a hull: (x, a, d): a=0 top, + to starboard (-y)
    def H(x,a,d=0.):
        x,a,d=np.broadcast_arrays(np.asarray(x,float),a,d); c,s=np.cos(a),np.sin(a); h=np.where(c>0,Y(x),D(x)); r=1/((np.abs(c)/h)**p+(np.abs(s)/W(x))**p)**(1/p)+d; return np.stack([x,-s*r,c*r],-1)
    return H
def skin_n(H,x,a): x,a=np.broadcast_arrays(np.asarray(x,float),a); e=.02; n=unit(np.cross(H(x+.5,a)-H(x-.5,a),H(x,a+e)-H(x,a-e))); q=H(x,a)*[0,1,1]; return n*np.sign((n*q).sum(-1,keepdims=True))
