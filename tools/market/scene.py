# Step 2 of market_depth.py: Market Depth, The span. The rock as maps of depth (1 m, and 0.25 m for the street), and all that people made as triangles. Each form has its line in the history (H1 to H10)
import numpy as np, sys, json, os
from scipy.interpolate import RectBivariateSpline
from scipy.ndimage import gaussian_filter, zoom
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
ONX,ONY,OX,OY=4400,2420,-1900,-1760 # the first map: its random numbers stay, so the rock is the rock of the study
def nz(x,y,s,sy=None,seed=0):
    r=np.random.default_rng(seed); sy=sy or s; a,b=int(ONY/sy)+4,int(ONX/s)+4; g=r.standard_normal((a,b)).astype(np.float32); g=np.hstack([g,np.random.default_rng(seed+5000).standard_normal((a,int(2200/s)+4)).astype(np.float32)])
    return RectBivariateSpline(np.arange(a),np.arange(g.shape[1]),g)((y-OY)/sy+1,(x-OX)/s+1).astype(np.float32)
def sm(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
DIP=.42; ca,sa=np.cos(np.arctan(DIP)),np.sin(np.arctan(DIP)); seamy=lambda X: -1390+DIP*(X+1500)
def natural(x,y,fine=False):
    N=lambda *a: nz(x,y,*a)
    X=x[None,:]; Y=y[:,None]; warp=N(700,500,1)*26+N(210,170,2)*9; u=X*ca+Y*sa; v=(-(X+1500)*sa+(Y+1390)*ca)+warp
    good=sm(-.35,.25,N(420,330,5)+.35-1.6*np.exp(-((X-430-.35*(Y+800))/95)**2)-1.2*np.exp(-((X+1150+.2*(Y+800))/60)**2))
    def blocks(su,sv,seed,amp,gap,tilt):
        r=np.random.default_rng(seed); vv=v/sv+N(sv*4,sv*4,seed+1)*.25+500; row=np.floor(vv).astype(int); off=r.random(4000)*9; w=.6+.8*r.random(4000)
        uu=u/su*w[row%4000]+off[row%4000]+N(su*3,su*3,seed+2)*.22+500; col=np.floor(uu).astype(int); T=r.random((997,991)).astype(np.float32); T2=r.random((997,991)).astype(np.float32)-.5; T3=r.random((997,991)).astype(np.float32)-.5
        a,b=row%997,(col+row*37)%991; fu,fv=uu-col,vv-row; e=np.minimum(np.minimum(fu,1-fu)*su,np.minimum(fv,1-fv)*sv)
        return (amp*(T[a,b]-.5)+tilt*(T2[a,b]*(fu-.5)+T3[a,b]*(fv-.5))-gap*np.exp(-(e/(gap*.5+.6 if su>12 else gap*.5+.12))**2)).astype(np.float32)
    lean=np.interp(y,[-1760,-1700,-1610,-1480,-1300,-1080,-880,-640,-420,-200,-40,10],[60,20,-30,-95,-60,40,130,205,190,120,40,-10]).astype(np.float32)[:,None]
    bend=np.where(X>1850,((X-1850)/560)**2*430,0)+np.where(X<-1300,((-1300-X)/600)**2*330,0)
    h=lean+bend+N(620,1500,11)*62+N(260,420,12)*24
    rough=blocks(230,150,21,74,3,46)+blocks(74,52,31,26,2.2,18)+blocks(23,17,41,8,1.2,6)
    soft=N(60,46,51)*11+N(24,20,52)*5+N(9,8,53)*2
    if fine: rough+=blocks(7.5,5.2,61,2.3,.45,1.9)+blocks(2.4,1.7,71,.62,.16,.5); soft+=N(3.1,2.6,57)*.8+N(1.2,1.1,58)*.3
    h+=good*rough+(1-good)*(soft-34)+N(7,6,54)*.7+N(3,3,55)*.28
    A=.34+.05*N(300,60,61)-.05*(1-good)+.03*N(18,14,62); ore=np.exp(-(v/30)**4)*(.3+.7*good); A+=ore*.24-.04
    tal=(-1600-Y)*1.35+N(180,90,71)*18+N(26,22,72)*5+N(8,7,73)*1.6; h=np.maximum(h,tal); fl=Y<-1690+N(400,300,74)*7; h=np.where(fl,np.maximum(h,(-1690-Y)*26+60),h); A=np.where(fl,.4,A); ore=np.where(fl,-.0001,ore)
    rim=-6+N(300,300,81)*9; h=np.where(Y>rim,np.minimum(h,h-(Y-rim)*14),h)
    return h.astype(np.float32),A.astype(np.float32),ore.astype(np.float32),good.astype(np.float32)
class Grid:
    def __init__(g,x0,x1,y0,y1,s,fine=False):
        g.s=s; g.x=np.arange(x0,x1,s,dtype=np.float64); g.y=np.arange(y0,y1,s,dtype=np.float64); g.x0,g.y0=x0,y0; g.h,g.A,g.O,g.good=natural(g.x,g.y,fine); g.N=g.h.copy()
    def sl(g,xa,xb,ya,yb): f=lambda v,o,n: int(np.clip(round((v-o)/g.s),0,n)); return slice(f(ya,g.y0,len(g.y)),f(yb,g.y0,len(g.y))),slice(f(xa,g.x0,len(g.x)),f(xb,g.x0,len(g.x)))
    def cut(g,xa,xb,ya,yb,z,alb=None,marks=0):
        s=g.sl(xa,xb,ya,yb); 
        if g.h[s].size==0: return
        m=g.h[s]>z; g.h[s]=np.where(m,z,g.h[s])
        if alb is not None: g.A[s]=np.where(m,alb*(1 if g.O[s] is None else 1)+.5*np.maximum(0,g.O[s])*.24,g.A[s])
    def slope(g,xa,ya,xb,yb,head,z,w=0): # a way that goes up: cut a band of the height head over the line
        s=g.sl(min(xa,xb),max(xa,xb),min(ya,yb)-1,max(ya,yb)+head+1); X=g.x[s[1]][None,:]; Y=g.y[s[0]][:,None]; L=ya+(yb-ya)*(X-xa)/(xb-xa); m=(Y>=L)&(Y<L+head); g.h[s]=np.where(m,np.minimum(g.h[s],z),g.h[s])
    def save(g,k): np.concatenate([np.array([g.x0,g.y0,g.s,len(g.x),len(g.y)],np.float32),g.h.ravel(),np.clip(g.A,.04,.75).ravel(),g.O.ravel()]).astype(np.float32).tofile(f'{OUT}/g{k}.f32')
CACHE='nat.npz'
b=Grid.__new__(Grid); t=Grid.__new__(Grid)
if os.path.exists(CACHE):
    import pickle; b,t=pickle.load(open(CACHE,'rb')); b.A[b.y<-1600]=np.minimum(b.A[b.y<-1600],.42)
else:
    import pickle; b=Grid(-1900,4000,-1760,660,1); t=Grid(-960,-120,-1200,-790,.25,True); pickle.dump((b,t),open(CACHE,'wb'),protocol=4)
GS=(b,t); rng=np.random.default_rng(7); SMO=gaussian_filter(b.N,9); SM2=gaussian_filter(b.N,30)
def look(a,X,Y): return float(a[int(np.clip(round(Y+1760),0,len(b.y)-1)),int(np.clip(round(X+1900),0,len(b.x)-1))])
at=lambda X,Y: look(b.N,X,Y); zs=lambda X,Y: look(SMO,X,Y); now=lambda X,Y: look(b.h,X,Y); good=lambda X,Y: look(b.good,X,Y)
def cut(*a,**k):
    for g in GS: g.cut(*a,**k)
def slope(*a):
    for g in GS: g.slope(*a)
# ---------- triangles
TR=[]; LP=[]
def tri(P,c,e=(0,0,0),k=0,N=None): # P: n x 3 x 3
    P=np.asarray(P,float).reshape(-1,3,3); n=len(P)
    if N is None: q=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); q/=np.linalg.norm(q,axis=1,keepdims=True)+1e-20; N=np.repeat(q[:,None],3,1)
    A=np.zeros((n,25),np.float32); A[:,0:9]=P.reshape(n,9); A[:,9:18]=np.asarray(N,float).reshape(n,9); A[:,18:21]=c; A[:,21:24]=e; A[:,24]=k; TR.append(A)
def quad(a,b_,c_,d,c,e=(0,0,0),k=0): tri([[a,b_,c_],[a,c_,d]],c,e,k)
BX=np.array([[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],float)-.5; BF=np.array([[4,5,6],[4,6,7],[1,0,3],[1,3,2],[5,1,2],[5,2,6],[0,4,7],[0,7,3],[7,6,2],[7,2,3],[0,1,5],[0,5,4]])
def box(x0,x1,y0,y1,z0,z1,c,e=(0,0,0),k=0): P=(BX+.5)*[x1-x0,y1-y0,z1-z0]+[x0,y0,z0]; tri(P[BF],c,e,k)
def beam(a,d,w,c,h=None,k=2,e=(0,0,0)): # a bar from a to d
    a,d=np.asarray(a,float),np.asarray(d,float); f=d-a; L=np.linalg.norm(f); 
    if L<1e-6: return
    f/=L; r=np.cross(f,[0,1,0] if abs(f[1])<.95 else [1,0,0]); r/=np.linalg.norm(r); u=np.cross(r,f); h=h or w; P=BX[:,0:1]*w*r+BX[:,1:2]*h*u+(BX[:,2:3]+.5)*L*f+a; tri(P[BF],c,e,k)
def tube(pts,R,c,n=8,k=2,e=(0,0,0),caps=True): # a round pipe through points; R one number or one for each point
    P=np.asarray(pts,float); R=np.broadcast_to(np.asarray(R,float),(len(P),)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-20; r=np.cross(T,[0.03,1,0.02]); bad=np.linalg.norm(r,axis=1)<.12; r[bad]=np.cross(T[bad],[1,0,0]); 
    for i in range(1,len(r)):
        r[i]=r[i-1]-T[i]*np.dot(r[i-1],T[i])
    r/=np.linalg.norm(r,axis=1,keepdims=True)+1e-20; u=np.cross(T,r); a=np.arange(n)/n*2*np.pi; N=np.cos(a)[None,:,None]*r[:,None]+np.sin(a)[None,:,None]*u[:,None]; Q=P[:,None]+N*R[:,None,None]; j=(np.arange(n)+1)%n; A,B_,C,D=Q[:-1],Q[1:],Q[1:,j],Q[:-1,j]; a_,b_,c_,d_=N[:-1],N[1:],N[1:,j],N[:-1,j]
    tri(np.concatenate([np.stack([A,B_,C],2).reshape(-1,3,3),np.stack([A,C,D],2).reshape(-1,3,3)]),c,e,k,np.concatenate([np.stack([a_,b_,c_],2).reshape(-1,3,3),np.stack([a_,c_,d_],2).reshape(-1,3,3)]))
    if caps:
        for q,p in ((Q[0],P[0]),(Q[-1],P[-1])): tri(np.stack([np.broadcast_to(p,(n,3)),q,q[j]],1),c,e,k)
def rev(p,ax,prof,c,n=20,k=2,e=(0,0,0)): # a round body: prof = [(along, radius)]
    ax=np.asarray(ax,float); ax/=np.linalg.norm(ax); tube([np.asarray(p)+ax*a for a,_ in prof],[max(1e-3,r) for _,r in prof],c,n,k,e)
def lamp(x,y,z,I,c=(1,.70,.40),r=.4,d=None,cone=.5): LP.append([x,y,z,*(np.array(c)*I*3/sum(c)),r,*(d if d is not None else (0,0,0)),cone if d is not None else -2,0])
WARM=(1,.68,.38); WORK=(1,.90,.74); COLD=(.70,.86,1); STEEL=(.16,.165,.175); DARK=(.045,.047,.052); PALE=(.46,.45,.42); RUST=(.20,.125,.085); OCHRE=(.42,.27,.10); BONE=(.52,.50,.45)
def cable(a,d,sag,w=.12,c=DARK,n=14): a,d=np.array(a,float),np.array(d,float); u=np.linspace(0,1,n)[:,None]; P=a+(d-a)*u; P[:,1]-=sag*4*(u*(1-u))[:,0]; tube(P,w,c,5,0)
def rail(a,d,h=1.1): # a hand rail between two points
    a,d=np.array(a,float),np.array(d,float); L=np.linalg.norm(d-a); n=max(1,int(L/2.4)); 
    for q in (h,h*.55): beam(a+[0,q,0],d+[0,q,0],.07,STEEL)
    for i in range(n+1): p=a+(d-a)*i/n; beam(p,p+[0,h,0],.08,STEEL)
def man(x,y,z,a=0,c=(.62,.60,.55)): # a person in a suit, 1.9 m
    f=np.array([np.sin(a),0,np.cos(a)]); r=np.array([f[2],0,-f[0]]); p=np.array([x,y,z],float); E=lambda q,R,s,col: rev(p+q-np.array([0,s,0]),(0,1,0),[(s*(1-np.cos(t)),R*np.sin(t)) for t in np.linspace(0.05,np.pi-.05,7)],col,8,0)
    for s in (-1,1): tube([p+r*s*.13+[0,.05,0]+f*.12*s,p+r*s*.13+[0,.5,0]+f*.1,p+r*s*.12+[0,.95,0]],[.10,.11,.13],c,7,0); tube([p+r*s*.27+[0,1.45,0],p+r*s*.34+[0,1.1,0]+f*.06,p+r*s*.24+[0,.98,0]+f*.3],[.09,.08,.07],c,6,0)
    E(np.array([0,1.2,0]),.25,.36,c); E(np.array([0,1.72,0])+f*.02,.17,.17,(.70,.68,.62)); q=p-f*.27; box(q[0]-.2,q[0]+.2,y+.95,y+1.6,q[2]-.14,q[2]+.14,(.35,.34,.32))
# ---------- a closed front: a thick frame, and windows that are small and deep (H6, H7)
def panel(x0,x1,y0,y1,z,holes,c,k=0,deep=1.1,back=None):
    xs=sorted({x0,x1,*[h[0] for h in holes],*[h[1] for h in holes]}); ys=sorted({y0,y1,*[h[2] for h in holes],*[h[3] for h in holes]})
    for i in range(len(xs)-1):
        for j in range(len(ys)-1):
            mx,my=(xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2
            if any(h[0]<mx<h[1] and h[2]<my<h[3] for h in holes): continue
            quad((xs[i],ys[j],z),(xs[i+1],ys[j],z),(xs[i+1],ys[j+1],z),(xs[i],ys[j+1],z),c,k=k)
    for a,b_,p,q,*r in holes:
        d=r[1] if len(r)>1 else deep; zb=z-d; D=tuple(np.array(c)*.8)
        quad((a,p,zb),(a,p,z),(a,q,z),(a,q,zb),D,k=k); quad((b_,p,z),(b_,p,zb),(b_,q,zb),(b_,q,z),D,k=k); quad((a,p,zb),(b_,p,zb),(b_,p,z),(a,p,z),D,k=k); quad((a,q,z),(b_,q,z),(b_,q,zb),(a,q,zb),D,k=k)
        I=r[0] if r else None
        if I is None: quad((a,p,zb),(b_,p,zb),(b_,q,zb),(a,q,zb),(.012,.013,.016),k=4)
        else: # a room behind the glass: brighter at the top, a dark thing in front of it
            m=p+(q-p)*rng.uniform(.3,.5); quad((a,p,zb),(b_,p,zb),(b_,m,zb),(a,m,zb),(.02,.02,.02),tuple(np.array(I)*.35),4); quad((a,m,zb),(b_,m,zb),(b_,q,zb),(a,q,zb),(.02,.02,.02),I,4)
            if rng.random()<.4: w=(b_-a)*rng.uniform(.2,.45); o=rng.uniform(a,b_-w); quad((o,p,zb+.05),(o+w,p,zb+.05),(o+w,p+(q-p)*rng.uniform(.4,.8),zb+.05),(o,p+(q-p)*.5,zb+.05),(.01,.01,.01))
        w=.16; 
        for g in ((a-w,b_+w,q,q+w),(a-w,b_+w,p-w,p),(a-w,a,p,q),(b_,b_+w,p,q)): box(*g,z,z+.14,tuple(np.array(c)*.62),k=2)
def glow(p=.5):
    if rng.random()>p: return None
    q=rng.random(); I=rng.uniform(1,5.5); c=np.array(WARM if q<.74 else WORK if q<.92 else COLD); return tuple(c*I)
def door(x,y,z,w=1.7,h=2.3,c=OCHRE,lit=True): box(x-w/2-.35,x+w/2+.35,y,y+h+.4,z-.05,z+.45,STEEL,k=2); box(x-w/2,x+w/2,y+.12,y+h,z+.45,z+.55,c,k=2); box(x-.35,x+.35,y+h*.62,y+h*.78,z+.55,z+.58,(.02,.02,.02),tuple(np.array(WARM)*1.6) if lit else (0,0,0),4)
def front(xa,xb,Y,H,z,kind,lit=.5):
    w=xb-xa; c=[(.30,.295,.28),(.36,.34,.31),(.235,.24,.25),(.40,.385,.35),(.27,.24,.21)][rng.integers(5)]; f=rng.uniform(.5,1.1); fr=tuple(np.array(c)*rng.uniform(.5,.75))
    if kind=='dark': # an empty gallery: only a gate and a pipe that comes out
        for i in range(int(w/1.1)): beam((xa+i*1.1+.4,Y,z-1),(xa+i*1.1+.4,Y+min(H,3.4),z-1),.1,RUST)
        tube([(xa+w*.7,Y+.7,z-9),(xa+w*.7,Y+.7,z+3),(xa+w*.7,Y-3,z+3.6)],.42,RUST); return
    # the frame that holds the pressure
    for g in ((xa,xb,Y+H-f,Y+H),(xa,xa+f,Y,Y+H),(xb-f,xb,Y,Y+H),(xa,xb,Y,Y+.5)): box(*g,z-1.5,z+.75,fr,k=2)
    A,B_,C,D=xa+f,xb-f,Y+.5,Y+H-f; Q=[]; dx=None
    def win(cx,cy,ww,hh,p=lit,dp=None):
        if cx-ww/2<A+.3 or cx+ww/2>B_-.3 or cy-hh/2<C+.2 or cy+hh/2>D-.2: return
        if any(cx+ww/2+.4>h[0] and cx-ww/2-.4<h[1] and cy+hh/2+.4>h[2] and cy-hh/2-.4<h[3] for h in Q): return
        Q.append((cx-ww/2,cx+ww/2,cy-hh/2,cy+hh/2,glow(p),dp or rng.uniform(.8,1.5)))
    if kind=='home':
        fl=max(1,int((D-C)/3.1)); dx=rng.uniform(A+2,B_-2) if B_-A>5 else (A+B_)/2; sl=np.sort(rng.uniform(A+1,B_-1,max(1,int(w/3.4)))); 
        for j in range(fl):
            for x in sl:
                if rng.random()<.62 and not (j==0 and abs(x-dx)<2.2): win(x+rng.uniform(-.25,.25),C+j*3.1+1.75,rng.choice([.7,.9,1.1,1.9],p=[.3,.35,.25,.1]),rng.choice([.7,1.0,1.25]))
    elif kind=='shop': # a wide door for machines, and one long low window over it
        dw=min(7.5,w*.45); x=A+dw/2+rng.uniform(.5,max(.6,B_-A-dw-1)); dh=min(6,D-C-.5); Q.append((x-dw/2,x+dw/2,C,C+dh,(None if rng.random()<.5 else tuple(np.array(WORK)*rng.uniform(.8,2.0))),3.2)); 
        for i in range(3): win(rng.uniform(A,B_),rng.uniform(C+1.2,D-.8),rng.uniform(1.2,3),.6)
        for i in range(5): box(x-dw/2,x+dw/2,C+dh-.5-i*.42,C+dh-.12-i*.42,z-1.1,z-.8,OCHRE,k=2)
    elif kind=='works': # fans and pipes: air, water, heat
        for i in range(max(1,int(w/5))):
            cx=A+(i+.5)*(B_-A)/max(1,int(w/5)); r=min(1.7,(D-C)*.3); cy=C+(D-C)*rng.uniform(.45,.62); rev((cx,cy,z),(0,0,1),[(0,r),(1.1,r),(1.1,r*.86),(.2,r*.82)],STEEL,18)
            for a in range(5): q=a*1.257+i; beam((cx,cy,z+.5),(cx+np.cos(q)*r*.8,cy+np.sin(q)*r*.8,z+.5),.5,DARK,.08)
        win(A+1.5,C+1.6,.9,.9)
    elif kind=='blank': dx=(A+B_)/2; win(rng.uniform(A+1,B_-1),D-1,.7,.7)
    elif kind=='tall': # one narrow stair tower of small windows that go up in steps
        n=int((D-C)/2.2); 
        for j in range(n): win(A+1.2+(j%4 if (j//4)%2==0 else 3-j%4)*(B_-A-2.4)/3,C+1.2+j*2.2,.7,1.0,.75)
        dx=(A+B_)/2
    panel(A,B_,C,D,z,Q,c,0)
    for h in Q:
        if h[4] is not None and h[1]-h[0]>1.5: lamp((h[0]+h[1])/2,(h[2]+h[3])/2,z+.9,float(np.mean(h[4]))*(h[1]-h[0])*(h[3]-h[2])*.35,h[4],.5)
    if dx is not None and kind!='shop': door(dx,Y+.35,z,c=[OCHRE,STEEL,RUST,BONE][rng.integers(4)],lit=rng.random()<.6)
    # what people put on it later: ribs, a pipe, a box, a stain
    for i in range(rng.integers(0,3)): x=rng.uniform(A,B_); tube([(x,Y+H+rng.uniform(0,4),z+.5),(x,Y+rng.uniform(.5,H*.5),z+.5),(x+rng.uniform(-2,2),Y+.4,z+.7)],rng.uniform(.10,.26),[RUST,STEEL,BONE][rng.integers(3)],7)
    if rng.random()<.6: x=rng.uniform(A,B_-1.4); y=rng.uniform(C,D-1); box(x,x+rng.uniform(.8,1.8),y,y+rng.uniform(.6,1.2),z,z+rng.uniform(.4,.9),STEEL,k=2)
# ---------- things on a terrace
def tank(x,y,z,L=9,R=1.7,c=BONE,up=False):
    pr=[(0,.1),(.12*R,.5*R),(.4*R,.86*R),(.8*R,R),(L-.8*R,R),(L-.4*R,.86*R),(L-.12*R,.5*R),(L,.1)]
    if up: rev((x,y+.6,z),(0,1,0),pr,c); [beam((x+dx*R*.75,y,z+dz*R*.75),(x+dx*R*.75,y+1.5,z+dz*R*.75),.25,STEEL) for dx in (-1,1) for dz in (-1,1)]; tube([(x+R+.2,y+L*.9,z),(x+R+.2,y+.4,z),(x+R+2,y+.4,z)],.16,STEEL)
    else: rev((x-L/2,y+R+.5,z),(1,0,0),pr,c); [box(x+q*L*.3-.3,x+q*L*.3+.3,y,y+R*.9,z-R*.8,z+R*.8,STEEL,k=2) for q in (-1,1)]; [rev((x+q*L*.3-.15,y+R+.5,z),(1,0,0),[(0,R*1.03),(.3,R*1.03)],STEEL) for q in (-1,1)]
def drum(x,y,z,R=1.5,w=1.7,a=0): ax=np.array([np.cos(a),0,np.sin(a)]); p=np.array([x,y+R,z]); rev(p-ax*w/2,ax,[(0,.1),(0,R),(.12,R),(.12,R*.72),(w-.12,R*.76),(w-.12,R),(w,R),(w,.1)],OCHRE,22); rev(p-ax*(w/2-.13),ax,[(0,R*.74),(w-.26,R*.8)],DARK,22)
def pump(x,y,z): box(x-1.6,x+1.6,y,y+.4,z-.9,z+.9,DARK,k=2); rev((x-1.3,y+1.1,z),(1,0,0),[(0,.1),(0,.65),(1.5,.65),(1.5,.3),(1.9,.3),(1.9,.85),(2.5,.85),(2.5,.1)],(.10,.16,.17),14); tube([(x+.9,y+1.1,z),(x+.9,y+2.6,z),(x+.9,y+2.9,z-2.5)],.26,RUST)
def crates(x,y,z,n):
    for i in range(n): a=rng.uniform(.8,2.2); p=x+rng.uniform(-3,3); q=z+rng.uniform(-1.4,1.4); box(p,p+a,y,y+a*rng.uniform(.5,.9),q,q+a*.8,[OCHRE,STEEL,BONE,(.14,.17,.15)][rng.integers(4)],k=2)
def post(x,y,z,I=26,h=4.2,c=WORK,on=True): beam((x,y,z),(x,y+h,z),.13,STEEL); beam((x,y+h,z),(x,y+h,z-1.1),.10,STEEL); box(x-.3,x+.3,y+h-.12,y+h+.04,z-1.5,z-.9,DARK); box(x-.24,x+.24,y+h-.16,y+h-.12,z-1.45,z-.95,(.5,.5,.5),tuple(np.array(c)*(9 if on else 0)),0); on and lamp(x,y+h-.5,z-1.2,I,c,.3)
def lattice(a,d,w,c=OCHRE,t=.16,n=None): # a mast or an arm of bars
    a,d=np.array(a,float),np.array(d,float); f=d-a; L=np.linalg.norm(f); f/=L; r=np.cross(f,[0,1,0] if abs(f[1])<.9 else [0,0,1]); r/=np.linalg.norm(r); u=np.cross(r,f); K=[(r*i+u*j)*w/2 for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]; n=n or max(2,int(L/w))
    for q in K: beam(a+q,d+q,t,c)
    for i in range(n):
        for j in range(4): p,q=K[j],K[(j+1)%4]; A_=a+f*L*i/n; B__=a+f*L*(i+1)/n; beam(A_+p,B__+q,t*.6,c) if (i+j)%2 else beam(A_+q,B__+p,t*.6,c); beam(B__+p,B__+q,t*.6,c)
def crane(x,y,z,h,L,a,I=60,s=1.,hook=.6): # a slewing crane: mast, arm, counterweight, cab, hook
    d=np.array([np.cos(a),0,np.sin(a)]); p=np.array([x,y,z],float); lattice(p,p+[0,h,0],1.5*s,t=.17*s); q=p+[0,h,0]; lattice(q-d*L*.28,q+d*L,1.2*s,t=.14*s); beam(q,q+[0,4*s,0],.35*s,OCHRE); 
    for e in (-.27,.55,.95): cable(q+[0,4*s,0],q+d*L*e+[0,.6*s,0],0,.06*s,n=2)
    w=q-d*L*.26; box(w[0]-1.3*s,w[0]+1.3*s,w[1]-1.8*s,w[1]-.2*s,w[2]-1.1*s,w[2]+1.1*s,PALE); e=q+d*2.0*s; box(e[0]-1*s,e[0]+1*s,e[1]-2.4*s,e[1]-.7*s,e[2]-1*s,e[2]+1*s,(.10,.10,.11),(.8,.55,.3),0); g=q+d*L*.82; dr=h*hook; cable(g,g-[0,dr,0],0,.07*s,n=2); beam(g-[0,dr,0],g-[0,dr+1.3*s,0],.6*s,OCHRE)
    if I: l=q+d*L*.62-[0,.9*s,0]; box(l[0]-.4*s,l[0]+.4*s,l[1]-.1*s,l[1],l[2]-.4*s,l[2]+.4*s,(.5,.5,.5),tuple(np.array(WORK)*11)); lamp(*(l-[0,.5*s,0]),I,WORK,.5*s,(0,-1,0),.25)
    return g-[0,dr+1.3*s,0]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'build.py')).read())
A=np.concatenate(TR); A=A[np.linalg.norm(np.cross(A[:,3:6]-A[:,0:3],A[:,6:9]-A[:,0:3]),axis=1)>1e-9]; A.astype(np.float32).tofile(f'{OUT}/tris.f32'); np.array(LP,np.float32).tofile(f'{OUT}/lamps.f32'); [g.save(k) for k,g in enumerate(GS)]; print(len(A),'triangles',len(LP),'lamps')
