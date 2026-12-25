#!/usr/bin/env python3
"""Draws First Nerve, the listening device of Perdition's Reach, grown over a whole moon 3,100 km wide.

  python moon_growth.py whole|near OUT.png [--size 1920x1080] [--spp 4] [--map 4600] [--threads 3]

The ground is a map of heights on a globe: craters and cracks first, then a nerve that grows from the ear to where there
is ice (space colonization, as roots grow), then the ear. Each point of the picture is a ray against that map, with one
star, true shadows and a little light from the giant. --map is the width of the map in points: 2400 is enough for a trial
(half a minute), 4600 is the finished picture (about 2 minutes on 4 cores). The seed is fixed, so the moon stays the same.
Needs numpy, scipy, numba and Pillow. The pictures in use: previews/westerlund/stills/pending/kilo-mmaD-*.jpg.
"""
import argparse
import numba
import numpy as np
from PIL import Image
from numba import njit, prange
from scipy.spatial import cKDTree
R0=1550. # km
rng=np.random.default_rng(11)
# ---------- noise on the globe
@njit(fastmath=True)
def _h(i,j,k,s):
    n=(i*374761393+j*668265263+k*1274126177+s*974634777)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffffff)/16777216.
@njit(fastmath=True)
def vn(x,y,z,s):
    i,j,k=int(np.floor(x)),int(np.floor(y)),int(np.floor(z)); a,b,c=x-i,y-j,z-k; a=a*a*(3-2*a); b=b*b*(3-2*b); c=c*c*(3-2*c); r=0.
    for q in range(8):
        u,v,w=q&1,(q>>1)&1,q>>2; r+=_h(i+u,j+v,k+w,s)*(a if u else 1-a)*(b if v else 1-b)*(c if w else 1-c)
    return r-.5
@njit(fastmath=True)
def fbm(x,y,z,f,n,s,g=.5):
    r=0.;a=1.
    for q in range(n): r+=a*vn(x*f+q*7.1,y*f-q*3.3,z*f+q*1.7,s+q); f*=2.03; a*=g
    return r
@njit(fastmath=True)
def worley(x,y,z,s):
    i,j,k=int(np.floor(x)),int(np.floor(y)),int(np.floor(z)); a=b=9.;I=0.
    for u in range(-1,2):
        for v in range(-1,2):
            for w in range(-1,2):
                p,q,r=i+u,j+v,k+w; d=(p+_h(p,q,r,s)-x)**2+(q+_h(p,q,r,s+1)-y)**2+(r+_h(p,q,r,s+2)-z)**2
                if d<a: b=a;a=d;I=_h(p,q,r,s+3)
                elif d<b: b=d
    return np.sqrt(a),np.sqrt(b),I
@njit(fastmath=True)
def ss(a,b,x): t=min(1.,max(0.,(x-a)/(b-a))); return t*t*(3-2*t)
def to3(uv): r2=(uv**2).sum(-1); f=np.sqrt(np.maximum(1-r2/4,0)); return np.stack([uv[...,0]*f,uv[...,1]*f,1-r2/2],-1) # equal-area map, the ear in its middle
def unit(v): return v/np.linalg.norm(v,axis=-1,keepdims=True)
# ---------- the nerve: it starts at the ear and grows to where there is ice (points), as roots do
EAR=.115 # half length of the ear, in radii
def ear_line(t): return np.stack([t*EAR*1.0,.030*np.cos(t*1.5)-.012,0*t],-1)
def grow(seed=5):
    r=np.random.default_rng(seed); z=1-r.random(26000)*1.72; a=r.random(26000)*2*np.pi; q=np.sqrt(1-z*z); A=np.stack([q*np.cos(a),q*np.sin(a),z],-1)
    lim=np.array([1.30+2.3*fbm(*p,1.5,4,40)+.40*np.cos(np.arctan2(p[1],p[0])-4.4) for p in A]); th=np.arccos(A[:,2]); dens=np.array([fbm(*p,3.1,3,50) for p in A]); A=A[(th<lim)&(th>.10)&(dens>-.06-.20*(r.random(len(A))))]
    n0=22; t=np.linspace(-1,1,n0); P=[]; 
    for s in (-1,1): e=ear_line(t); e[:,1]+=s*.030*np.sqrt(np.maximum(0,1-t**2))+s*.006; e[:,2]=1; P.append(unit(e))
    P=np.concatenate(P); par=[-1]*len(P); cls=[0]*len(P); P=list(P)
    for step,infl,kill,A_ in ((.016,.20,.030,A[r.permutation(len(A))[:3600]]),(.0075,.055,.0105,A)):
        L=A_.copy()
        for it in range(260):
            if len(L)==0: break
            T=cKDTree(np.array(P)); d,i=T.query(L,distance_upper_bound=infl); ok=np.isfinite(d); 
            if not ok.any(): break
            D={} ; V=unit(L[ok]-np.array(P)[i[ok]]); S=np.zeros((len(P),3)); np.add.at(S,i[ok],V); J=np.unique(i[ok]); n=unit(S[J]+r.normal(0,.42,(len(J),3))); N=unit(np.array(P)[J]+n*step); dd,_=T.query(N); g=dd>step*.45
            if not g.any(): break
            P.extend(N[g]); par.extend(J[g].tolist()); T2=cKDTree(N[g]); dk,_=T2.query(L); L=L[dk>kill]
    P=np.array(P); par=np.array(par); w=np.full(len(P),0.); e=2.35; kids=np.bincount(par[par>=0],minlength=len(P)); r0=.00062; w[kids==0]=r0**e
    for i in range(len(P)-1,-1,-1):
        if w[i]==0: w[i]=r0**e
        if par[i]>=0: w[par[i]]+=w[i]
    return P,par,w**(1/e)
@njit(fastmath=True)
def splat(H,Tn,Rm,ex,A,B,ra,rb):
    n=H.shape[0]; k=n/(2*ex)
    for s in range(len(A)):
        x0,y0,x1,y1=A[s,0],A[s,1],B[s,0],B[s,1]; rm=max(ra[s],rb[s])*3.2; i0=int((min(x0,x1)-rm+ex)*k);i1=int((max(x0,x1)+rm+ex)*k)+1;j0=int((min(y0,y1)-rm+ex)*k);j1=int((max(y0,y1)+rm+ex)*k)+1
        if i1<0 or j1<0 or i0>=n or j0>=n: continue
        dx,dy=x1-x0,y1-y0; l2=dx*dx+dy*dy+1e-12
        for j in range(max(0,j0),min(n,j1)):
            for i in range(max(0,i0),min(n,i1)):
                x=(i+.5)/k-ex;y=(j+.5)/k-ex; t=((x-x0)*dx+(y-y0)*dy)/l2; t=min(1.,max(0.,t)); d=np.sqrt((x-x0-t*dx)**2+(y-y0-t*dy)**2); r=ra[s]+(rb[s]-ra[s])*t; q=d/r
                h=r*(1.25*np.sqrt(1-q*q)+.35 if q<1 else .35*np.exp(-(q-1)**2*1.1) if q<3.2 else 0.)
                if h>H[j,i]: H[j,i]=h; Tn[j,i]=q; Rm[j,i]=r
@njit(parallel=True,fastmath=True)
def stamp(n,ex,cr):
    CH=np.zeros((n,n),np.float32); CG=np.zeros((n,n),np.float32); k=n/(2*ex); B=32
    for b in prange(B): # rows in bands, so that no two workers write the same point
        lo,hi=n*b//B,n*(b+1)//B
        for c in range(len(cr)):
            cx,cy,cz,a,dp,ray=cr[c]
            if cz<-.93: continue
            f=np.sqrt(2/(1+cz)); w=a*(2.6 if ray<1 else 6.)*(1.25 if cz>-.2 else 3.2); u0,v0=cx*f,cy*f; j0,j1=max(lo,int((v0-w+ex)*k)),min(hi,int((v0+w+ex)*k)+1)
            for j in range(j0,j1):
                for i in range(max(0,int((u0-w+ex)*k)),min(n,int((u0+w+ex)*k)+1)):
                    u=(i+.5)/k-ex; v=(j+.5)/k-ex; r2=u*u+v*v
                    if r2>3.9: continue
                    f2=np.sqrt(1-r2/4); x,y,z=u*f2,v*f2,1-r2/2; dd=x*cx+y*cy+z*cz; q=np.sqrt(max(0.,2-2*dd))/a
                    if q>6: continue
                    if a>.008: q*=1+.20*fbm(x,y,z,.9/a,3,c+90)
                    if q<2.6: CH[j,i]+=dp*(max(-.80,q*q*1.5-1.2) if q<.93 else .16*np.exp(-(q-.93)*3.4)); CG[j,i]+=.012*np.exp(-(q-1)**2*9)*min(1.,dp)
                    if a>.03 and q<.2: CH[j,i]+=dp*.55*(1-q/.2)
                    if ray>1: CG[j,i]+=.075*np.exp(-q*.55)*max(0.,.35+1.6*vn(x*30+c,y*30,z*30,c+7))
    return CH,CG
@njit(parallel=True,fastmath=True)
def world(n,ex,H,Tn,Rm,Dist,CH,CG,fine):
    out=np.zeros((n,n,6),np.float32) # height km, albedo rgb, gloss, glow
    for j in prange(n):
        for i in range(n):
            u=(i+.5)/n*2*ex-ex; v=(j+.5)/n*2*ex-ex; r2=u*u+v*v
            if r2>3.9: continue
            f=np.sqrt(1-r2/4); x,y,z=u*f,v*f,1-r2/2
            # the moon: old ground, long cracks where the ice comes up, craters
            m=fbm(x,y,z,2.2,8+fine,1,.52); h=m*9.; ck=1-abs(fbm(x+.2*m,y,z,2.7,3,9))*26.; ck=max(0.,ck); h-=1.6*ck; g=.060+.075*fbm(x,y,z,3.3,6+fine,20,.6); tone=.5+fbm(x,y,z,1.4,4,22)
            h+=CH[j,i]; g+=CG[j,i]
            R=max(.02,g*(.86+.28*tone)); G=R*.95; B=R*.90
            # the growth
            hh=H[j,i]*1.; q=Tn[j,i]; rr=Rm[j,i]; D=Dist[j,i]; gl=.0; ew=0.
            w1,w2,wi=worley(x*95+2.5*fbm(x,y,z,30.,2,60),y*95+2.5*fbm(x,y,z,30.,2,61),z*95,33); web=ss(.30,.02,w2-w1)
            edge=.017*(1+2.2*fbm(x,y,z,7.,4,70))*(.55+1.1*ss(1.5,.3,np.arccos(min(1.,z)))); near=ss(edge,edge*.30,D) # the skin between the nerves
            dead=ss(.055,.012,D+.03*fbm(x,y,z,12.,4,79)); k0=1-.86*dead; R*=k0;G*=k0;B*=k0*.98; h-=1.3*dead # ground that is eaten: the ice is gone, it is dark and lower
            if near>0:
                keep=max(near*ss(.02,.30,near+.55*web-.42*(1-near)),0.); hm=(1.2+3.6*web+2.2*fbm(x,y,z,160.,4,71))*keep; h+=hm; t=.5+fbm(x,y,z,14.,4,72); a0=.020+.050*web*t; R=R*(1-keep)+keep*(a0*1.45); G=G*(1-keep)+keep*a0*.30; B=B*(1-keep)+keep*a0*.27; gl=max(gl,.55*keep)
            if hh>0:
                km=hh*1550.; fib=fbm(x,y,z,240.,4+fine,73); c=ss(3.1,1.05,q); h+=km*(1+.22*fbm(x,y,z,60.,3,74))+ (1.2+.10*km)*fib*c; old=ss(.0030,.0085,rr); top=ss(1.05,.35,q+.35*fbm(x,y,z,70.,4,75)); bone=old*top*ss(-.30,.10,fbm(x,y,z,34.,4,76)+.12)
                a0=.040+.045*fib+.035*(1-q if q<1 else 0.); fr,fg,fb_=a0*1.70,a0*.36,a0*.30; lay=.5+.5*np.sin(km*1.1+9*fbm(x,y,z,50.,3,77)); br,bg,bb=(.20+.12*lay),(.155+.095*lay),(.108+.068*lay); cr1=ss(.05,.0,abs(fbm(x,y,z,90.,3,78))); br*=1-.6*cr1;bg*=1-.72*cr1;bb*=1-.75*cr1
                R=R*(1-c)+c*(fr*(1-bone)+br*bone); G=G*(1-c)+c*(fg*(1-bone)+bg*bone); B=B*(1-c)+c*(fb_*(1-bone)+bb*bone); gl=gl*(1-c)+c*(.75*(1-bone)+.12*bone)
            # the ear: two lips of bone, and between them a cleft with hair cells, tall as mountains
            if z>.93:
                t=x/EAR_
                if abs(t)<1.25:
                    mid=.030*np.cos(t*1.5)-.012; wd=.030*np.sqrt(max(0.,1-t*t)); e=y-mid; s=abs(e)-wd; lipw=.017*(1.1-.55*min(1.,abs(t))**2)
                    if s<lipw*2.4:
                        q2=(s-lipw*.55)/lipw; prof=np.exp(-q2*q2*(1.1 if q2>0 else 3.2)); L=52*(1-.55*t*t)*prof if abs(t)<1.2 else 0.; L*=ss(1.25,.95,abs(t)); band=np.floor(t*11+.6*q2+3*fbm(x,y,z,22.,2,80)); fr2=t*11+.6*q2+3*fbm(x,y,z,22.,2,80)-band; L*=.90+.16*fr2
                        bo=ss(.05,.35,prof); lay=fbm(x,y,z,120.,5+fine,81); h=h*(1-bo)+max(h,L*(1+.06*lay)+.8*lay)*bo; b0=.23+.14*lay-.12*ss(.10,.0,fr2); red=ss(-.35,-1.1,q2); R=R*(1-bo)+bo*(b0*(1-red)+red*.20); G=G*(1-bo)+bo*(b0*.80*(1-red)+red*.045); B=B*(1-bo)+bo*(b0*.57*(1-red)+red*.036); gl=gl*(1-bo)+bo*(.10+.6*red)
                    if s<0 and abs(t)<1:
                        dp=ss(0.,-.012,s); h=h*(1-dp)+(-16+5*fbm(x,y,z,60.,4,82))*dp; R,G,B=R*(1-dp)+dp*.105,G*(1-dp)+dp*.018,B*(1-dp)+dp*.016; gl=.8; ew=.030*dp*(1-t*t)*(.5+1.2*max(0.,.5+fbm(x,y,z,70.,3,83)))
                        ux,uy=x*300,y*300; a1=9.;hx=0.
                        i1,j1=int(np.floor(ux)),int(np.floor(uy))
                        for a in range(-1,2):
                            for b in range(-1,2):
                                p1=i1+a+.15+.7*_h(i1+a,j1+b,1,5); p2=j1+b+.15+.7*_h(i1+a,j1+b,2,5); d=np.sqrt((ux-p1)**2+(uy-p2)**2)
                                if d<a1: a1=d; hx=_h(i1+a,j1+b,3,5)
                        ht=(20+40*hx)*ss(0.,-.010,s)*(1-.5*t*t); rd=.30; 
                        if a1<rd: hp=ht*(1-(a1/rd)**.72); h+=hp; cc=ss(.0,.4,hp/(ht+.01)); ew*=max(0.,1-2.2*cc); R,G,B=.20+.30*cc,.050+.17*cc,.040+.11*cc
            out[j,i,0]=h; out[j,i,1]=R; out[j,i,2]=G; out[j,i,3]=B; out[j,i,4]=gl; out[j,i,5]=ew
    return out
EAR_=EAR
@njit(fastmath=True)
def samp(M,n,ex,x,y,z,c):
    f=np.sqrt(2/max(1+z,1e-4)); u=(x*f+ex)/(2*ex)*n-.5; v=(y*f+ex)/(2*ex)*n-.5
    if u<0 or v<0 or u>=n-1 or v>=n-1: return -1e9
    i,j=int(u),int(v); a,b=u-i,v-j; return (M[j,i,c]*(1-a)+M[j,i+1,c]*a)*(1-b)+(M[j+1,i,c]*(1-a)+M[j+1,i+1,c]*a)*b
@njit(fastmath=True)
def look(M,ex,N,nx,x,y,z,c):
    if nx>0 and z>.9:
        q=samp(N,N.shape[0],nx,x,y,z,c)
        if q>-1e8: return q
    q=samp(M,M.shape[0],ex,x,y,z,c); return 0. if q<-1e8 else q
@njit(fastmath=True)
def march(M,ex,N,nx,ox,oy,oz,dx,dy,dz,t,tmax,top,eps,shadow):
    # the ray against the ground; positions in km. For a shadow it gives how near the ray passes the ground (soft edge)
    soft=1.; hp=0.; tp=t
    for s in range(420):
        x,y,z=ox+dx*t,oy+dy*t,oz+dz*t; r=np.sqrt(x*x+y*y+z*z)
        if r>R0_+top and x*dx+y*dy+z*dz>0: return (-1. if not shadow else soft)
        h=r-R0_-look(M,ex,N,nx,x/r,y/r,z/r,0)
        if h<eps*t*.5+.001:
            if shadow: return 0.
            a,b=tp,t
            for q in range(7):
                m=(a+b)*.5; x,y,z=ox+dx*m,oy+dy*m,oz+dz*m; r=np.sqrt(x*x+y*y+z*z)
                if r-R0_-look(M,ex,N,nx,x/r,y/r,z/r,0)<0: b=m
                else: a=m
            return b
        if shadow: soft=min(soft,h/(t*.011+.02))
        tp=t; t+=max(h*.42,eps*t*.9+.01)
        if t>tmax: return (-1. if not shadow else soft)
    return (t if not shadow else soft)
R0_=R0
@njit(parallel=True,fastmath=True)
def render(W,H,spp,cam,F,Rt,U,tf,sun,M,ex,N,nx,top,giant,gR,seed):
    img=np.zeros((H,W,3),np.float32); fs=np.array([1.,.95,.88])
    for py in prange(H):
        for px in range(W):
            for s in range(spp):
                jx=_h(px,py,s,seed); jy=_h(px,py,s,seed+1); u=((px+jx)/W*2-1)*tf*W/H; v=(1-(py+jy)/H*2)*tf; dx=F[0]+Rt[0]*u+U[0]*v; dy=F[1]+Rt[1]*u+U[1]*v; dz=F[2]+Rt[2]*u+U[2]*v; l=1/np.sqrt(dx*dx+dy*dy+dz*dz); dx*=l;dy*=l;dz*=l; eps=2*tf/H
                b=cam[0]*dx+cam[1]*dy+cam[2]*dz; c=cam[0]**2+cam[1]**2+cam[2]**2-(R0_+top)**2; q=b*b-c; t=-1.
                if q>0:
                    t0=max(0.,-b-np.sqrt(q)); t1=-b+np.sqrt(q)
                    if t1>0: t=march(M,ex,N,nx,cam[0],cam[1],cam[2],dx,dy,dz,t0+.01,t1+1,top,eps,False)
                if t<0: # the giant that this moon goes round: a thin lit edge, far behind
                    ox,oy,oz=-giant[0],-giant[1],-giant[2]; b=ox*dx+oy*dy+oz*dz; q=b*b-(ox*ox+oy*oy+oz*oz-gR*gR)
                    if q>0 and -b>0:
                        t=-b-np.sqrt(q); n0,n1,n2=(ox+dx*t)/gR,(oy+dy*t)/gR,(oz+dz*t)/gR; k=max(0.,n0*sun[0]+n1*sun[1]+n2*sun[2]+.03); y=n2*.94+n1*.3; st=.5+.5*np.sin(y*21+5*fbm(n0,n1*1.,y*4,2.2,4,300)+2*fbm(n0*3,n1*3,y*9,3.,4,301)); fr=1-abs(n0*dx+n1*dy+n2*dz)
                        img[py,px,0]+=k*(.36+.16*st)*.30; img[py,px,1]+=k*(.235+.125*st)*.30; img[py,px,2]+=k*(.145+.095*st)*.30
                    continue
                x,y,z=cam[0]+dx*t,cam[1]+dy*t,cam[2]+dz*t; r=np.sqrt(x*x+y*y+z*z); a0,a1,a2=x/r,y/r,z/r
                # the slope of the ground, measured over about one pixel
                e=max(t*eps*.8,.12)/R0_; w0,w1,w2=(0.,0.,1.) if abs(a2)<.9 else (1.,0.,0.); p0,p1,p2=w1*a2-w2*a1,w2*a0-w0*a2,w0*a1-w1*a0; l=1/np.sqrt(p0*p0+p1*p1+p2*p2); p0*=l;p1*=l;p2*=l; q0,q1,q2=a1*p2-a2*p1,a2*p0-a0*p2,a0*p1-a1*p0
                hp=look(M,ex,N,nx,a0+p0*e,a1+p1*e,a2+p2*e,0)-look(M,ex,N,nx,a0-p0*e,a1-p1*e,a2-p2*e,0); hq=look(M,ex,N,nx,a0+q0*e,a1+q1*e,a2+q2*e,0)-look(M,ex,N,nx,a0-q0*e,a1-q1*e,a2-q2*e,0); gp,gq=hp/(2*e*R0_),hq/(2*e*R0_)
                n0,n1,n2=a0-gp*p0-gq*q0,a1-gp*p1-gq*q1,a2-gp*p2-gq*q2; l=1/np.sqrt(n0*n0+n1*n1+n2*n2); n0*=l;n1*=l;n2*=l
                h0=look(M,ex,N,nx,a0,a1,a2,0); occ=0. # how deep the place lies between its neighbours
                for rad in (6.,16.,40.):
                    E=rad/R0_; m=0.
                    for kk in range(6):
                        ca,sa=np.cos(kk*1.0472+rad),np.sin(kk*1.0472+rad); m+=max(0.,min(1.,(look(M,ex,N,nx,a0+(p0*ca+q0*sa)*E,a1+(p1*ca+q1*sa)*E,a2+(p2*ca+q2*sa)*E,0)-h0)/rad))
                    occ+=m/6
                ao=max(.05,1-1.1*occ/3*1.8)
                al=(look(M,ex,N,nx,a0,a1,a2,1),look(M,ex,N,nx,a0,a1,a2,2),look(M,ex,N,nx,a0,a1,a2,3)); gl=look(M,ex,N,nx,a0,a1,a2,4)
                ndl=n0*sun[0]+n1*sun[1]+n2*sun[2]; sh=0.
                if ndl>0:
                    lift=max(.05,t*eps*1.5); jj=.006*(_h(px,py,s,seed+7)-.5); s0,s1,s2=sun[0]+jj,sun[1]-jj,sun[2]+jj*.5; sh=march(M,ex,N,nx,x+n0*lift,y+n1*lift,z+n2*lift,s0,s1,s2,.05,1100.,top,.0008,True)
                nv=max(.02,-(n0*dx+n1*dy+n2*dz)); hx,hy,hz=sun[0]-dx,sun[1]-dy,sun[2]-dz; l=1/np.sqrt(hx*hx+hy*hy+hz*hz); nh=max(0.,(n0*hx+n1*hy+n2*hz)*l); a=.34; D=a**2/(3.1416*((nh*nh*(a**2-1)+1)**2)); fr=.035+.965*(1-max(0.,(hx*-dx+hy*-dy+hz*-dz)*l))**5
                ew=look(M,ex,N,nx,a0,a1,a2,5)
                gl_=np.sqrt(giant[0]**2+giant[1]**2+giant[2]**2); fg=max(0.,(n0*giant[0]+n1*giant[1]+n2*giant[2])/gl_)
                for c in range(3):
                    dif=al[c]*max(0.,ndl)*sh*fs[c]*4.6; spc=gl*D*fr*.25*max(0.,ndl)*sh*4.6/max(nv,.15)*.6; back=al[c]*ao*fg*(.060,.042,.030)[c]*1.0+al[c]*ao*.004*(.7,.85,1.)[c]
                    thin=gl*(.050,.006,.004)[c]*max(0.,ss(-.45,.25,ndl)-max(0.,ndl))*ss(-.05,.12,a0*sun[0]+a1*sun[1]+a2*sun[2])*ao # light that goes through living skin at its edge
                    img[py,px,c]+=dif+min(spc,1.2)+back+thin+ew*(1.7,.24,.06)[c]
    return img/spp
def tone(img,ex_=1.,seed=3,mask=None):
    from scipy.ndimage import gaussian_filter
    H,W=img.shape[:2]; c=img*ex_; r=np.random.default_rng(seed); hot=np.clip(c-1.,0,6); c=c+.05*np.stack([gaussian_filter(hot[...,q],W/500) for q in range(3)],-1)
    S=np.zeros((H,W)); k=int(W*H/3000); X=r.integers(1,W-1,k);Y=r.integers(1,H-1,k); np.add.at(S,(Y,X),.012/(r.random(k)**.75+.014)); dark=(img.sum(-1)==0); c+=(S*dark)[...,None]*np.array([1,.94,.88])*.8
    x=c; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return np.clip(x,0,1)**(1/2.2)
def craters(n,seed=2):
    r=np.random.default_rng(seed); z=1-2*r.random(n); a=r.random(n)*2*np.pi; q=np.sqrt(1-z*z); s=.0026*(r.random(n)**(-1/1.75)); s=np.minimum(s,.15); return np.stack([q*np.cos(a),q*np.sin(a),z,s,np.minimum(7.5,s*230)*r.uniform(.45,1,n),np.where((r.random(n)<.10)&(s>.012),3.,0.)],-1)
def maps(ex,n,net,fine):
    from scipy.ndimage import distance_transform_edt, map_coordinates
    P,par,rad=net; f=lambda p: p[:,:2]*np.sqrt(2/np.maximum(1+p[:,2],1e-3))[:,None]; Q=f(P); i=np.where(par>=0)[0]; H=np.zeros((n,n),np.float32); T=np.full((n,n),9.,np.float32); Rm=np.zeros((n,n),np.float32); o=np.argsort(rad[i]); i=i[o]; splat(H,T,Rm,ex,Q[i],Q[par[i]],rad[i],np.minimum(rad[par[i]],rad[i]*1.35))
    # each line bends a little, as living things do
    g=(np.arange(n)+.5)/n*2*ex-ex; U,V=np.meshgrid(g,g); d=to3(np.stack([U,V],-1)); wx,wy=warp(d,ex); k=n/(2*ex); co=np.stack([np.arange(n)[:,None]+wy*k,np.arange(n)[None,:]+wx*k]); H,T,Rm=[map_coordinates(a,co,order=1,mode='nearest') for a in (H,T,Rm)]
    D=distance_transform_edt(T>1.)*2*ex/n; return H,T,Rm,D.astype(np.float32)
@njit(parallel=True)
def warp(d,ex):
    n=d.shape[0]; a=np.zeros((n,n),np.float32); b=np.zeros((n,n),np.float32)
    for j in prange(n):
        for i in range(n): x,y,z=d[j,i]; a[j,i]=.030*fbm(x,y,z,8.,2,100)+.012*fbm(x,y,z,34.,3,102); b[j,i]=.030*fbm(x,y,z,8.,2,110)+.012*fbm(x,y,z,34.,3,112)
    return a,b
def view(eye,aim,fov,up=(0,0,1)):
    eye,aim=np.array(eye,float),np.array(aim,float); F=unit(aim-eye); Rt=unit(np.cross(F,up)); return eye,F,Rt,np.cross(Rt,F),np.tan(np.radians(fov)/2)

def trail(img,cam,pts,I,col,w=1.,head=0.): # the path of a ship: a thread of frozen gas, thin at the ship and wide behind it. pts: km, the ship first
    eye,F,Rt,U,tf=cam; H,W=img.shape[:2]; P=np.asarray(pts,float); t=np.linspace(0,1,9000); i=np.minimum((t*(len(P)-1)).astype(int),len(P)-2); f=(t*(len(P)-1)-i)[:,None]; q=P[i]*(1-f)+P[i+1]*f; d=q-eye; z=d@F; ok=z>1; X=(d@Rt/np.maximum(z,1)/tf*H/2+W/2); Y=H/2-(d@U/np.maximum(z,1)/tf*H/2)
    l=np.linalg.norm(d,axis=1); n=d/l[:,None]; b=n@eye; c=eye@eye-(R0+2)**2; disc=b*b-c; hit=(disc>0)&(-b-np.sqrt(np.maximum(disc,0))>0)&(-b-np.sqrt(np.maximum(disc,0))<l-3); ok&=~hit; L=np.hypot(np.gradient(X),np.gradient(Y)); s=w*(.45+1.6*t); a=I*np.exp(-t*2.2)*(1-np.exp(-t*60))*L/s
    for x,y,s_,a_ in zip(X[ok],Y[ok],s[ok],a[ok]):
        r=int(3*s_)+1; x0,y0=int(x),int(y)
        if x0-r<0 or y0-r<0 or x0+r>=W or y0+r>=H: continue
        g=np.arange(-r,r+1); k=np.exp(-((g[:,None]+y0-y)**2+(g[None,:]+x0-x)**2)/(2*s_*s_)); img[y0-r:y0+r+1,x0-r:x0+r+1]+=(k*a_)[...,None]*np.array(col)
    if head and ok[0]:
        x,y=X[0],Y[0]; r=int(6*w)+2; x0,y0=int(x),int(y)
        if r<x0<W-r and r<y0<H-r: g=np.arange(-r,r+1); k=np.exp(-((g[:,None]+y0-y)**2+(g[None,:]+x0-x)**2)/(1.1*w*w)); img[y0-r:y0+r+1,x0-r:x0+r+1]+=(k*head)[...,None]*np.array([1.,.62,.34])

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("view", choices=["whole", "near"])
    p.add_argument("out")
    p.add_argument("--size", default="1920x1080")
    p.add_argument("--spp", type=int, default=4, help="rays for each point of the picture")
    p.add_argument("--map", type=int, default=4600, help="width of the map of heights in points")
    p.add_argument("--threads", type=int, default=3)
    o = p.parse_args()
    numba.set_num_threads(o.threads)
    W, H = map(int, o.size.split("x"))
    n, which = o.map, o.view
    net, cr, ex = grow(), craters(16000), 1.96
    M = world(n, ex, *maps(ex, n, net, 0), *stamp(n, ex, cr), 0)
    sun, N, nx = unit(np.array([.84, -.20, .36])), np.zeros((2, 2, 6), np.float32), 0.
    if which == "whole":
        giant, gR = np.array([-3.0e4, 1.9e5, -6.5e4]), 6.2e4
        cam = view((-700, -3300, 3300), (-90, 130, 40), 40)
    else:  # a second, finer map round the ear
        giant, gR, nx = np.array([1.62e5, -.92e5, 1.2e4]), 6.0e4, .30
        N = world(n, nx, *maps(nx, n, net, 2), *stamp(n, nx, cr), 2)
        a = unit(np.array([-.175, -.034, 1.]))
        cam = view(a * (R0 + 150), unit(np.array([.030, .010, 1.])) * (R0 - 4), 52, a)
    top = float(max(M[..., 0].max(), N[..., 0].max())) + 1
    spp = o.spp
    im=render(W,H,spp,*cam,sun,M,ex,N,nx,top,giant,gR,5); k=W/1920; rr=np.random.default_rng(4)
    if which=='whole':
        for i in range(9): # ships that bring people. They come in a loose line from the side of the star
            a=.10+.13*i+rr.normal(0,.02); base=np.array([.05,.0,1.])*(R0+60); far=np.array([4200,-1500+rr.normal(0,160),2700+rr.normal(0,160)]); mid=np.array([1500,-300+rr.normal(0,60),2750.]); f=lambda u:(1-u)**2*base+2*u*(1-u)*mid+u*u*far; trail(im,cam,[f(min(1.4,a+q*.030)) for q in range(9)],.055*k*2,(.80,.88,1.),.62*k,3.)
    else:
        for i in range(6):
            p=np.array([130+rr.normal(0,25)-i*46,-10+rr.normal(0,16),R0+66+rr.normal(0,7)+i*5]); dv=unit(np.array([-.9,.10+rr.normal(0,.05),-.10])); trail(im,cam,[p-dv*q*9 for q in range(8)],.07*k*2,(.80,.88,1.),.8*k,5.)
    Image.fromarray((tone(im) * 255).astype("u1")).save(o.out)
    print(f"{o.out}: {len(net[0])} points of nerve, thickest {net[2].max() * R0:.0f} km, highest place {top - 1:.0f} km")


if __name__ == "__main__":
    main()
