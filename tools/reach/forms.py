"""The two bodies of the Reach studies. A, the hand: eight arms round a ring mouth, about 180 m. B, the belly: ribs that are a jaw, about 430 m at the scale 2.4."""
from geo import *
# ---------- parts that both bodies share
def bands(b,H,x0,x1,pitch,a0,a1,sweep,th=1.,seed=1,mat='bone',over=1.3,skip=None,rough=1.):
    # swept bands of bone: uneven widths, each one in two or three plates, flat faces and hard broken edges
    r=rs(seed)
    for s in (1,-1):
        x=x0
        while x<x1:
            p=pitch*r.choice([.62,.85,1.1,1.45]); cuts=[a0+r.uniform(-.03,.06)]+sorted(mix(a0,a1,c+r.uniform(-.07,.07)) for c in ([.5] if r.rand()<.6 else [.34,.68]))+[a1-r.uniform(-.03,.06)]
            for q in range(len(cuts)-1):
                if (skip and skip(x+p/2,s)) or r.rand()<.045: continue
                g=.022; nu,nv=11,22; u=np.linspace(0,1,nu)[:,None]; v=np.linspace(0,1,nv)[None]; A=s*mix(cuts[q]+g,cuts[q+1]-g,v)+s*.05*(u-.5); A=np.broadcast_to(A,(nu,nv)); jx=r.uniform(-.9,.9)*rough; lift=r.uniform(0,.55)*th
                jag=noise(np.stack([np.broadcast_to(v*(cuts[q+1]-cuts[q])*9,(nu,nv)),np.where(u>.5,5.,0.)*np.ones((nu,nv)),np.full((nu,nv),x*.7+q*3+s)],-1),1.,3)*np.abs(2*u-1)**3*1.1*rough
                X=x+jx+u*p*over-sweep*(np.abs(A)/np.pi)**.8+jag; bev=(1-np.abs(2*u-1)**9)*(1-np.abs(2*v-1)**9); d=.2+lift+th*(.45+.55*bev)+.75*th*u; P=H(X,A,d); N=skin_n(H,X,A); P=P+N*(.13*th*noise(P,.3,3))[...,None]; t=th*(.7+.6*bev); b.plate(mat,P if s>0 else P[:,::-1],N if s>0 else N[:,::-1],t if s>0 else t[:,::-1])
            x+=p
def under(b,H,x0,x1,a0=-np.pi,a1=np.pi,d=-.6,nx=120,na=110,amp=.35):
    x=np.linspace(x0,x1,nx)[:,None]; a=np.linspace(a0,a1,na,endpoint=a1-a0<6.2)[None]; P=H(x,a,d); q=noise(P*[.25,1,1],.55,3); P=P+skin_n(H,x,a)*(amp*(q+.6*np.abs(noise(P*[.12,1.,1.],1.1))))[...,None]; b.grid('flesh',P,cv=a1-a0>6.2)
def patchsteel(b,H,x,a,l,w,d=.9): u=np.linspace(-.5,.5,6)[:,None]; v=np.linspace(-.5,.5,6)[None]; X=np.broadcast_to(x+u*l+v*l*.15,(6,6)); A=np.broadcast_to(a+v*w,(6,6)); P=H(X,A,d+.5); b.plate('steel',P,skin_n(H,X,A),.8)
def ship_part(b,cut,f='mma-ship1',k=1.): # the stern of a present Reach ship: engines, fins, coolant, as in the game
    from look import game
    P,C,M=game(f); T=P.reshape(-1,3,3)*k; K=T[:,:,0].max(1)<cut; T=T[K]; col=np.where(M[:,2:3]>.5,-1.,C).reshape(-1,3,3)[K]; F=np.arange(len(T)*3).reshape(-1,3); b.add('stern',T.reshape(-1,3),np.concatenate([F,F[:,2:]],1),col.reshape(-1,3))
# ---------- one arm: flesh, bone scutes on the back, ringed suckers and hooks inside
def arm(b,C,D,w0,seed=0,closed=False,w1=.35,thick=.62,plates=17,suck=True,armor=1.,hook=.62):
    r=rs(100+seed); n=len(C); t=np.linspace(0,1,n); T,D,S=frame(C,D); L=np.linalg.norm(np.diff(C,axis=0),axis=1).sum()
    w=mix(w0,w1,t**.85)*(1+.06*np.sin(t*23+seed)); h=w*thick
    k=30; a=np.linspace(0,TAU,k,endpoint=False); ca,sa=np.cos(a),np.sin(a); up=np.where(ca>0,ca,ca*.62+.16*np.exp(-(sa/.28)**2)*(ca<0))
    P=C[:,None]+S[:,None]*(w[:,None]*sa)[...,None]+D[:,None]*(h[:,None]*up)[...,None]; O=S[:,None]*sa[None,:,None]+D[:,None]*ca[None,:,None]
    P=P+O*(w[:,None]*(.07*np.cos(7*a+2.5*np.sin(t*9+seed)[:,None])+.10*noise(P,.9/w0*2,2)))[...,None]; b.grid('flesh',P,cv=True)
    teeth(b,'tooth',C[-1:]-T[-1]*w1,T[-1],-D[-1],w0*.75,w1*1.15)
    at=lambda s:[np.array([np.interp(s,t,q[:,j]) for j in range(3)]) for q in (C,T,D,S)]
    for i in range(plates): # scutes: each one covers the start of the next
        t0=(i/plates)**1.08*.97; t1=min(.985,((i+1.45)/plates)**1.08*.97)
        if r.rand()<.07 and i>3: continue
        u=np.linspace(t0,t1,9); v=np.linspace(-1,1,17); ph=v*(1.02 if closed else 1.30)*(1-.1*r.rand()); c=[np.stack([np.interp(u,t,q[:,j]) for j in range(3)],1) for q in (C,D,S,T)]; W=np.interp(u,t,w)*1.09; Hh=np.interp(u,t,h)
        e=(u-t0)/(t1-t0); lift=.10+.16*e; edge=.35*(1-np.cos(v*np.pi/2))*(t1-t0)
        Q=c[0][:,None]+c[2][:,None]*(W[:,None]*np.sin(ph))[...,None]+c[1][:,None]*(Hh[:,None]*(np.cos(ph)*(1+.10*np.exp(-(v/.16)**2))+lift[:,None]*(1.5-.8*np.abs(v))))[...,None]
        Q=Q-c[3][:,None]*(edge*L*e[:,None])[...,None]; N=unit(c[2][:,None]*np.sin(ph)[None,:,None]+c[1][:,None]*np.cos(ph)[None,:,None]); Q=Q+N*(.05*W[:,None]*noise(Q,.6,3))[...,None]; b.plate('bone',Q,N,(W*.13*armor)[:,None]*(1-.6*np.abs(v)**4))
    if not suck: return
    ts=np.arange(.035,.44,.0105); ts=ts+r.normal(0,.002,len(ts))
    for e,z in ((-.62,.8),(-.34,1.),(-.1,.72),(.12,.75),(.36,1.),(.63,.8)):
        k=r.rand(len(ts))>.1; q=ts[k]; g=lambda A:np.stack([np.interp(q,t,A[:,j]) for j in range(3)],1); W=np.interp(q,t,w); teeth(b,'tooth',g(C)+g(S)*(W*e)[:,None]-g(D)*(W*thick*(.50-.25*abs(e)**2))[:,None],-g(D)-g(T)*.5,-g(T),W*.42*z*r.uniform(.6,1.15,len(q))*(1-.45*q/.44),W*.075*z)
    s=.36
    while s<.96:
        W=np.interp(s,t,w)
        for e in (1,-1):
            q=W*r.uniform(.24,.40); c2,tt,dd,ss=at(min(.98,s+(.45*W/L if e>0 else 0))); o=c2+ss*e*W*r.uniform(.38,.55)-dd*W*thick*.48
            if s>.5 and r.rand()<.6: teeth(b,'tooth',o,-dd-ss*e*.2,-tt,W*r.uniform(.8,1.25),W*.17); continue
            if r.rand()<.12: continue # torn off
            ax=unit(-dd+ss*e*.3+tt*r.uniform(-.2,.2)); lathe(b,'gum',o,ax,np.array([-.3,.1,.42,.55,.5,.25,.05])*q,np.array([.62,.6,.86,.9,.72,.55,.1])*q,18,.05,3)
            uu=unit(np.cross(ax,[.1,.2,1.])); vv=np.cross(ax,uu); g=np.linspace(0,TAU,11,endpoint=False); O=uu*np.cos(g)[:,None]+vv*np.sin(g)[:,None]; teeth(b,'tooth',o+ax*q*.44+O*q*.72,ax-O*.35,-O,q*.55,q*.09,k=5,n=4)
        s+=W*1.05/L
# ---------- the round mouth: holds, cuts, rasps, swallows
def ringmouth(b,o,ax,R,seed=3,back=16.):
    ax=unit(np.array(ax,float)); r=rs(seed); X=np.array([-back,-back*.7,-back*.4,-3.5,-1.,.6,1.2,.9,-.4,-2.2,-4.4,-7,-10,-14])*1.; Q=np.array([.95,.86,.90,.95,1.06,1.05,.96,.86,.78,.68,.56,.42,.30,.24])*R
    XX=np.linspace(0,1,70); i=np.linspace(0,1,len(X)); O,u,v=lathe(b,'gum',o,ax,np.interp(XX,i,X),np.interp(XX,i,Q),150,.035,38,.35,.45)
    f=lambda x: np.interp(-x,-X[6:],Q[6:])
    for j,(x,n,l,w,fl,inw,mt) in enumerate([(.95,30,.30,.052,1.,.75,'tooth'),(-.5,34,.20,.036,1.,.9,'tooth'),(-2.0,16,.25,.085,.28,.62,'cut'),(-3.6,30,.13,.028,1.,1.5,'tooth'),(-5.4,24,.12,.028,1.,1.8,'tooth'),(-7.6,18,.10,.026,1.,2.2,'tooth'),(-10,13,.08,.024,1.,2.4,'tooth')]):
        g=np.linspace(0,TAU,n,endpoint=False)+r.normal(0,.018,n)+j*.2; O=u*np.cos(g)[:,None]+v*np.sin(g)[:,None]; k=r.rand(n)>(.07 if mt=='tooth' else 0); z=r.uniform(.8,1.12,n); z=np.where((r.rand(n)<.1)&(mt=='tooth'),z*.5,z)
        teeth(b,mt,(np.asarray(o)+ax*(x-.3)+O*(f(x)*1.02))[k],(ax-O*inw)[k],(-O-ax*(.5 if j>2 else -.1))[k],R*l*z[k],R*w*(.8+.2*z[k]),flat=fl,k=8,n=8)
# ---------- body A: the hand. The bow is eight closed arms
ROOT=14.
WA=line((-64,9),(-50,13),(-20,17.5),(2,16.5),(20,12.5),(30,11)); YA=line((-64,7),(-50,10),(-20,13.5),(2,13),(20,10.8),(30,9.6)); DA=line((-64,6.5),(-50,8.5),(-20,11.5),(2,11.8),(20,10.2),(30,9.2)); HA=body(WA,YA,DA,1.28)
TH=[(i+.5)/8*TAU+d for i,d in enumerate((.03,-.05,.02,.06,-.03,.05,-.06,.0))]; LEN=[84,80,86,74,82,85,78,83]
def rootA(i): a=TH[i]; e=np.array([0,-np.sin(a),np.cos(a)]); return HA(ROOT,a,-3.6),e
def bodyA(b,arms=None,mouth=15.,R=11.5,skirt=None):
    ship_part(b,-41); under(b,HA,-50,20); bands(b,HA,-46,19,8.4,.16,3.02,13,1.05,3,skip=lambda x,s:s>0 and -31<x<-19)
    v=np.linspace(-.2,.2,7)[None]; u=np.linspace(-46,14,40)[:,None]; X=np.broadcast_to(u,(40,7)); V=np.broadcast_to(v,X.shape); b.plate('thick',HA(X,V,1.9*(1-(v/.24)**2)+.7*np.abs(np.sin(u*.42))),skin_n(HA,X,V),1.6) # keel of thick bone over the mind
    patchsteel(b,HA,-6,-1.55,6,.45,1.7); patchsteel(b,HA,-36,-.8,6,.4,1.5)
    for i in range(8):
        if arms is not None: C,D,w=arms[i]; arm(b,C,D,w,i,plates=19)
        else:
            p,e=rootA(i); s=np.linspace(0,1,90); L=LEN[i]; f=np.outer(1-s**1.18,p*[0,1,1])+np.outer(s**1.18,e*.75)+np.outer(ROOT+s*L,[1,0,0]); arm(b,f,e,5.35,i,True,.6,.62,suck=False,plates=11)
    if arms is not None:
        ringmouth(b,(ROOT+mouth,0,0),(1,0,0),R)
        for i in range(8): # the skirt: skin between two arms, so that arms and mouth are one funnel. It ends in a torn edge
            C,D,w=arms[i]; C2,D2,w2=arms[(i+1)%8]; m=70; r=rs(500+i); fr=(skirt[i] if skirt else .40)
            if not fr: continue
            v=np.linspace(0,1,26); lim=fr*(1-.42*np.sin(np.pi*v)+.05*noise(np.stack([v*7,v*0+i,v*0],1),1.,2)); t=np.linspace(0,1,len(C)); u=np.linspace(0,1,m)[:,None]*lim[None]
            g=lambda A:np.stack([np.interp(u,t,A[:,k]) for k in range(3)],-1); V=v[None,:,None]; Dm=mix(g(D),g(D2),V); P=mix(g(C),g(C2),V); sg=np.sin(np.pi*v)[None]; P=P+Dm*(sg*3.2*np.sin(np.pi*np.clip(u/fr,0,1)).clip(0)+.30*np.sin(v*19+4*noise(P,.1))*sg+.5*noise(P,.45,3)-1.)[...,None]; b.plate('web',P,Dm,.35)
def spread(i,psi=1.25,L=92,curl=-.9,tw=.5,seed=0): # an open arm: goes out, then its end curls
    p,e=rootA(i); r=rs(seed*10+i); s=np.linspace(0,1,130); an=psi*sm(-.05,.36,s)*(1+r.uniform(-.12,.12))+curl*sm(.45,1.05,s)*(1+r.uniform(-.3,.6)); lat=tw*r.uniform(-1,1)*np.sin(s*r.uniform(3.5,6)); f=np.array([0,-e[2],e[1]]); E=unit(e[None]*np.cos(lat)[:,None]+f[None]*np.sin(lat)[:,None]); d=np.cos(an)[:,None]*np.array([1.,0,0])+np.sin(an)[:,None]*E; C=p+np.cumsum(d,0)*L*LEN[i]/84/130; D=-np.sin(an)[:,None]*np.array([1.,0,0])+np.cos(an)[:,None]*E; return C,D,4.6
# ---------- body B: the whole belly is the mouth. The ribs that close it are the teeth
WB=line((-64,10),(-46,14),(-14,19),(22,24),(48,20),(72,11),(90,3.4),(97,.5)); YB=line((-64,7),(-46,10),(-14,13.5),(22,13),(48,10),(72,6.6),(90,2.4),(97,.5)); DB=line((-64,6.5),(-46,9),(-14,15),(22,18),(48,15),(72,8.5),(90,2.4),(97,.5)); HB=body(WB,YB,DB,1.36)
XR=np.linspace(-24,70,12); HINGE=1.62
def ribB(i,s,open_,g=None): # centre line of a rib and its outside direction. open_: 0 closed, 1 wide
    x=XR[i]; n=70; a=np.linspace(HINGE,np.pi+.05,n); X=x-7*np.sin((a-HINGE)/1.6*np.pi*.5); P=HB(X,s*a,.2); D=skin_n(HB,X,s*np.minimum(a,3.1)); hg=P[0].copy(); t=(P[-1]-P[-4]); l=(3.0+1.4*(i%2)); u=np.linspace(0,1,12)[1:,None]; ex=P[-1]+t/np.linalg.norm(t)*l*u+np.array([0,0,1.])*l*.7*u**2; P=np.concatenate([P,ex]); D=np.concatenate([D,np.repeat(D[-1:],11,0)])
    be=-s*open_*(.62+.95*sm(-24,60,x))*(1+.05*np.sin(i*2.3+s)) if g is None else -s*g; c,q=np.cos(be),np.sin(be); R=np.array([[1,0,0],[0,c,-q],[0,q,c]]); y=-.22*open_*(1 if i>6 else -.3); Z=np.array([[np.cos(y),0,np.sin(y)],[0,1,0],[-np.sin(y),0,np.cos(y)]]); R=np.dot(Z,R)
    P=np.dot(P-hg,R.T)+hg; D=np.dot(D,R.T); t=np.linspace(0,1,len(P)); l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); l/=l[-1]; e=np.linspace(0,1,90); return np.stack([np.interp(e,l,P[:,k]) for k in range(3)],1),np.stack([np.interp(e,l,D[:,k]) for k in range(3)],1)
def bladeB(b,C,D,w,i,s,teethn=13):
    n=len(C); t=np.linspace(0,1,n); T,D,S=frame(C,D); W=w*(.02+.98*(1-t**1.75)); Hh=1.9*(1-.4*t)*(1-sm(.8,1,t)*.85); k=20; a=np.linspace(0,TAU,k,endpoint=False); ca,sa=np.cos(a),np.sin(a); oy=np.where(ca>0,ca*.55,-np.abs(ca)**2.6*2.1); ox=np.sign(sa)*np.abs(sa)**.75
    P=C[:,None]+S[:,None]*(W[:,None]*ox)[...,None]+D[:,None]*(Hh[:,None]*oy)[...,None]; P=P+D[:,None]*(.22*noise(P*[1,.5,.5],.7,3)+.12*np.cos(ox*9))[...,None]; b.grid('bone',P,cv=True)
    r=rs(300+i*2+(s>0)); q=np.linspace(.26,.93,teethn)+r.normal(0,.008,teethn); q=q[r.rand(teethn)>.1]; at=lambda A:np.stack([np.interp(q,t,A[:,j]) for j in range(3)],1); teeth(b,'tooth',at(C)-at(D)*(np.interp(q,t,Hh)*1.5)[:,None],-at(D)-at(T)*.35,-at(T),(1.2+2.5*q)*r.uniform(.75,1.1,len(q)),.38+.28*q,flat=.6)
def bodyB(b,open_=0.,ribs=None,tongue=True,web=True):
    ship_part(b,-46,'mma-ship2',1/2.4); under(b,HB,-50,84,-HINGE-.05,HINGE+.05); under(b,HB,-50,-26); bands(b,HB,-46,82,8.8,.15,HINGE+.12,10,1.0,5,skip=lambda x,s:s>0 and 7<x<17); bands(b,HB,-46,-22,8.6,HINGE,3.05,6,1.,9)
    v=np.linspace(-.2,.2,7)[None]; u=np.linspace(-46,80,70)[:,None]; X=np.broadcast_to(u,(70,7)); V=np.broadcast_to(v,X.shape); b.plate('thick',HB(X,V,2.3*(1-(v/.24)**2)*sm(82,60,u)+.5+.7*np.abs(np.sin(u*.36))),skin_n(HB,X,V),1.7)
    x=np.linspace(73,97,26)[:,None]; a=np.linspace(0,TAU,40,endpoint=False)[None]; P=HB(x,a,1.2*sm(73,75.5,x)*(1-.5*sm(88,97,x))); b.grid('thick',P+skin_n(HB,x,a)*(.3*noise(P,.4,3))[...,None],cv=True) # the bow: one thick cap
    patchsteel(b,HB,14,-.95,10,.75); patchsteel(b,HB,-18,.75,8,.5,2.); patchsteel(b,HB,40,.8,6,.4,1.9)
    G={}
    for s in (1,-1):
        for i in range(12): G[s,i]=(ribs or ribB)(i,s,open_); bladeB(b,*G[s,i],4.3 if 0<i<11 else 3.8,i,s)
    if open_<=0: under(b,HB,-26,84,HINGE,TAU-HINGE,-1.4)
    if open_>0:
        x=np.linspace(-26,77,130)[:,None]; a=np.linspace(-HINGE-.05,HINGE+.05,90)[None]; e=np.abs(a)/HINGE; P=HB(np.broadcast_to(x,(130,90)),a,-2.4-1.0*np.cos(a)); P[...,2]=np.minimum(P[...,2],P[...,2]*.75)-1.; q=.55*np.sin(x*1.25+3*np.abs(a)+.8*noise(P,.12))*(.4+.6*(1-e))+.7*noise(P,.35,3); P[...,2]-=q*.9; b.grid('gum',P[:,::-1]) # the roof of the mouth, with ridges
        r=rs(41)
        for row in (-.95,-.62,-.3,.3,.62,.95): X=np.arange(-14,66,3.3); X=X+r.normal(0,.35,len(X)); X=X[r.rand(len(X))>.08]; p=HB(X,row,-3.4)*[1,1,.75]-[0,0,1.2]; teeth(b,'tooth',p,np.stack([-.55+0*X,0*X,-1+0*X],1),(-1,0,0),r.uniform(1.6,2.6,len(X)),.42)
        lathe(b,'gum',(-16,0,-1),(1,0,-.35),[4,3,1.5,-.5,-3,-7,-12],[9.5,8.6,7.6,6.2,4.6,3.6,3.],90,.07,17,.4,.4)
        if tongue:
            C=curve([(-17,0,-2),(-6,0,-7),(12,1,-12),(30,-2,-13),(44,-1,-20),(50,2,-28)],80); w=np.interp(np.linspace(0,1,80),[0,.2,.55,1],[3.0,2.7,1.35,.10]); tube(b,'flesh',C,w,24,wr=.2,f=.5);
            for j,(n,q) in enumerate(((34,(20,9,-1)),(42,(17,-10,-5)),(50,(13,8,-11)),(58,(8,-7,-13)))): o=C[n]; tube(b,'flesh',curve([C[n-5],o,o+np.array(q)*.45+[0,0,1.5],o+np.array(q)],40),np.linspace(w[n]*.8,.08,40),12,wr=.2,f=.8); teeth(b,'tooth',o+np.array(q)*.97,np.array(q,float),(0,0,-1.),2.4,.3) # it splits into thin tips, each with a hook
            T,D,S=frame(C,np.array([0,0,-1.])); ii=np.arange(14,79,2)
            for e in (-.62,-.3,0,.3,.62): teeth(b,'tooth',C[ii]+D[ii]*w[ii,None]*.85+S[ii]*w[ii,None]*e,D[ii]-T[ii]*.3,-T[ii],w[ii]*.5,w[ii]*.09,k=5,n=4)
        for s in (1,-1): # webs between the ribs, and the muscles that pull the ribs shut
            for i in range(12):
                C,D=G[s,i]
                if web and i<11: C2,D2=G[s,i+1]; m=int(90*(.74-.03*(i%3))); u=np.linspace(0,1,m)[:,None,None]; v=np.linspace(0,1,14)[None,:,None]; lim=1-.30*np.sin(np.pi*v); idx=(u*lim)[...,0]*(m-1); J=np.clip(idx.astype(int),0,88); f=(idx-J)[...,None]; A=C[J]*(1-f)+C[J+1]*f; B_=C2[J]*(1-f)+C2[J+1]*f; Dm=(D[J]+D2[J])/2; P=mix(A,B_,v)-Dm*(1.2+3.0*np.sin(np.pi*v)*np.sin(np.pi*np.clip(u*1.02,0,1)).clip(0)**.7); P=P+Dm*(.55*noise(P*[1,.45,.45],.6,3))[...,None]; b.grid('web',P)
                p=HB(XR[i],s*.85,-2.5)*[1,1,.8]; q=C[int(90*.24)]-D[int(90*.24)]*1.5
                for k in (-1.3,1.3): M=curve([p+[k,0,0],mix(p,q,.5)+[k*1.3,0,-1.],q+[k*.4,0,0]],26); tube(b,'flesh',M,.35+1.15*np.sin(np.linspace(.12,np.pi-.1,26)),10,wr=.15)
