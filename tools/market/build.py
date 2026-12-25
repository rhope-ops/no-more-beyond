# What people made in Market Depth, in the order of its history (H2 to H10). scene.py runs this text with its own names; it does not run alone
SH=-392 # the lift
XA,XB,YA,YB,ZB=-150,2230,-1210,-300,-1000 # the cut of the company
GOLD=(.17,.125,.062)
SHIP=(1120,-825,-480)
# ===== H2, H3: the first rooms, by hand, near the ice; the landing
def rough_room(X,Y,w,hh,lit):
    z=at(X,Y)-rng.uniform(5,11); ph=rng.uniform(0,6); 
    for g in GS[:1]:
        s=g.sl(X-w,X+w,Y-hh,Y+hh); xx=g.x[s[1]][None,:]-X; yy=g.y[s[0]][:,None]-Y; r=np.abs(xx/(w*.62))**2.6+np.abs(yy/(hh*.62))**2.6+.14*np.sin(xx*.9+ph)+.12*np.cos(yy*1.1+ph); g.h[s]=np.where(r<1,np.minimum(g.h[s],z),g.h[s])
    box(X-w*.5,X+w*.5,Y-hh*.55,Y+hh*.5,z-1,z+.4,(.24,.21,.18),k=2); lit and box(X-.8,X+.8,Y-.6,Y+.7,z+.4,z+.5,(.02,.02,.02),tuple(np.array(WARM)*lit),4); lit and rng.random()<.5 and lamp(X,Y+1,z+4,30,WARM,.5)
def ledge(pts,width,head,mesh=False):
    for (xa,ya),(xb,yb) in zip(pts,pts[1:]):
        n=max(2,int(abs(xb-xa)/6)+1)
        for i in range(n-1): t0,t1=i/(n-1),(i+1)/(n-1); xs,xe=xa+(xb-xa)*t0,xa+(xb-xa)*t1; ys,ye=ya+(yb-ya)*t0,ya+(yb-ya)*t1; slope(min(xs,xe),ys if xs<xe else ye,max(xs,xe)+.01,ye if xs<xe else ys,head,zs((xs+xe)/2,(ys+ye)/2+2)-width)
path=[(-1080,-1545),(-1010,-1541),(-1000,-1522),(-900,-1517),(-890,-1494),(-1015,-1488),(-1005,-1462),(-860,-1455),(-845,-1432),(-700,-1428),(-690,-1404),(-820,-1398)]
ledge(path,3.2,4.5)
for (xa,ya),(xb,yb) in zip(path,path[1:]):
    if abs(xb-xa)<40: continue
    X=min(xa,xb)+6
    while X<max(xa,xb)-6:
        t_=(X-xa)/(xb-xa); Y=ya+(yb-ya)*t_
        if good(X,Y)>.4 and rng.random()<.74: rough_room(X,Y+rng.uniform(2.5,4),rng.uniform(4,8),rng.uniform(3.4,6),rng.uniform(1.5,4)*(rng.random()<.55))
        X+=rng.uniform(9,24)
LZ=at(-1220,-1540)-46; cut(-1330,-1105,-1560,-1507,LZ,.36); [lamp(x,-1512,LZ+18,900,WORK,1,(0,-1,0),.2) for x in (-1290,-1180)]
for x in (-1262,-1228,-1140): tank(x,-1559,LZ+12,14,3.4,BONE,up=x<-1200)
crane(-1165,-1560,LZ+14,26,30,.4,500,2.2)
for k,(x,y,r) in enumerate([(-1035,-1652,19),(-985,-1660,15),(-1092,-1648,16),(-930,-1668,20),(-868,-1655,13)]): # the tanks stand in the holes that the ice left
    z=now(x,y); [g.__setattr__('h',g.h) for g in GS[:1]]; s=b.sl(x-r-6,x+r+6,y-r-6,y+r+6); xx=b.x[s[1]][None,:]-x; yy=b.y[s[0]][:,None]-y; q=np.hypot(xx,yy)<r+4; b.h[s]=np.where(q,np.minimum(b.h[s],z-r*.7),b.h[s]); rev((x,y-r,z-r*.1),(0,1,0),[(r-r*np.cos(a),r*np.sin(a)) for a in np.linspace(.03,3.11,14)],BONE if k%2 else PALE,26); tube([(x,y+r,z),(x,y+r+16,z-8),(x+30,y+r+40,zs(x+30,y+r+44)+2)],.9,STEEL); k in (0,3) and lamp(x+r,y+r+4,z+r+4,1500,WORK,1)
# ===== H4: the galleries go along the ore, pillars stay between them, and they stop at the fault
GA=[]
def gallery(xa,xb,off,H,seed,depth):
    r=np.random.default_rng(seed); X=xa
    while X<xb:
        w=r.uniform(13,34); p=r.uniform(8,19)
        if r.random()<.1: X+=r.uniform(20,70)
        Y=round((seamy(X+w/2)+off)/4)*4
        if good(X+w/2,Y+8)>.55: GA.append((X,X+w,Y,Y+H*r.uniform(.8,1.15),r.random(),depth*r.uniform(.6,1.2)))
        X+=w+p
gallery(-1010,1960,-12,21,3,64); gallery(-760,320,-44,17,4,48); gallery(-300,330,22,16,6,40)
for (xa,xb,ya,yb,r,d) in GA: ledge([(xa-9,ya),(xb+9,ya)],11,yb-ya+2.5)
# ===== H5: the open cut on the plain: benches, sawn straight, a road down for the machines, and the waste
z0=at(1880,-90)
for k in range(11):
    yt=8-k*21; xa=1330+k*17+rng.uniform(-34,34)-(k==4)*120; xb=2330-k*30+rng.uniform(-45,45); z=z0-155+k*15.5; cut(xa,xb,yt-21,yt+(60 if k==0 else 0),z,.44)
    for j in range(int((xb-xa)/26)): X=xa+j*26+rng.uniform(-2,2); s=b.sl(X,X+1.3,yt-21,yt); b.h[s]-=1.6
for i in range(520):
    X=1400+i*1.35; Y=-196+i*.36; s=b.sl(X-1,X+1,Y,Y+13); b.h[s]=np.minimum(b.h[s],now(X-4,Y+6)-15 if False else b.h[s].max()-15)
for X,Y in [(1500,-118),(1905,-62),(2100,-140)]: lamp(X,Y+14,z0-60,2600,WORK,1.5)
for i in range(9): # machines on the road, each with its lights
    u=rng.uniform(.05,.95); X=1400+u*700; Y=-196+u*187; z=now(X,Y-3)-4; box(X-6,X+6,Y+.6,Y+5,z-8,z,OCHRE,k=2); lamp(X-9,Y+3,z+1,120,WORK,.6)
# ===== H8: the lift: one straight cut from the ice to the plain
for g in GS:
    s=g.sl(SH-13,SH+13,-1500,30); yk=g.y[s[0]][:,None]; g.h[s]=np.minimum(g.h[s],np.minimum(-60,g.N[s].min(1,keepdims=True)-26)-1.1*((yk%7)<.8)-1.3*np.abs(nz(g.x[s[1]],g.y[s[0]],5,3,95))); g.A[s]=.21
LB=lambda Y: float(min(-60,b.N[int(Y+1760),1495:1521].min()-26)) # the back of the shaft
ys=np.arange(-1490,20,10)
for Y in ys:
    z=LB(Y)+1; Y1=Y+10; z1=LB(Y1)+1
    for x in (-9,-1.2,1.2,9): beam((SH+x,Y,z+1),(SH+x,Y1,z1+1),.9,STEEL)
    if Y%20==0: beam((SH-12.5,Y,z+.7),(SH+12.5,Y,z+.7),.8,RUST)
    beam((SH+(11 if Y%20 else -11),Y,z+.7),(SH+(-11 if Y%20 else 11),Y1,z1+.7),.35,RUST) if (Y//10)%3 else None
    if Y%80==0: box(SH-12.6,SH-11.8,Y,Y+1.2,z+4,z+5,(.4,.4,.4),tuple(np.array(WARM)*7)); rng.random()<.6 and lamp(SH-11,Y+.5,z+6,50,WARM,.5)
def car(x,Y,l=1.): z=LB(Y)+3.4; box(x-3.6,x+3.6,Y,Y+8.6,z,z+6.4,(.42,.34,.22),k=2); panel(x-3.5,x+3.5,Y+.1,Y+8.5,z+6.5,[(x-2.7,x-.3,Y+4,Y+6.6,tuple(np.array(WARM)*4*l),.5),(x+.3,x+2.7,Y+4,Y+6.6,tuple(np.array(WARM)*4*l),.5)],(.34,.28,.19),2); beam((x,Y+8.6,z+3),(x,Y+13,z+3),1.6,STEEL); [cable((x+q,Y+12,z+3),(x+q,min(20,Y+420),LB(min(20,Y+420))+6),0,.12,n=6) for q in (-.6,.6)]; lamp(x,Y-1.5,z+4,160*l,WORK,.8); lamp(x,Y+5,z+9,60*l,WARM,.6)
car(SH-5,-962); car(SH+5,-1246); car(SH-5,-420)
# ===== H5: waste lies in heaps under the mouths. H7: fins in the shadow
def heap(X,Y,R,z=-30):
    s=b.sl(X-R,X+R,-1760,Y); yy=b.y[s[0]][:,None]; xx=b.x[s[1]][None,:]; q=((Y-yy)/.72)**2-(xx-X)**2; zz=np.where(q>0,np.sqrt(np.maximum(q,0)),-9e3)+at(X,Y)+z+nz(b.x[s[1]],b.y[s[0]],14,12,91)*1.6+nz(b.x[s[1]],b.y[s[0]],40,120,92)*2.2; m=zz>b.h[s]; b.h[s]=np.where(m,zz,b.h[s]); b.A[s]=np.where(m,.40,b.A[s]); b.O[s]=np.where(m,0,b.O[s])
heap(-640,-1420,420); heap(-130,-1400,460); heap(-1000,-1600,220); heap(420,-1505,330)
for X,Y,n in [(-610,-1196,9),(-540,-1232,7),(-700,-1250,6),(120,-1300,17),(330,-1330,13),(-20,-1330,11)]: # each fin is a thin plate, 46 m high, on arms
    for i in range(n):
        a=X+i*7.2; 
        if good(a,Y+20)<.2: continue
        z=max(zs(a,Y+q) for q in (4,22,42)); box(a,a+.7,Y,Y+46,z+3,z+18,(.10,.105,.12),k=2); [beam((a+.3,Y+q,z-14),(a+.3,Y+q,z+4),.5,STEEL) for q in (5,41)]
    z=zs(X+n*3.6,Y+48)+9; tube([(X-6,Y+47,z),(X+n*7.2+4,Y+47,z),(X+n*7.2+8,Y+70,z-14)],1.1,RUST)
# ===== H6, H7: the town. Terraces are cut in the wall; in each one stand closed fronts
KD=['home']*6+['shop']*2+['works','blank','tall']
def terrace(xa,xb,Y,H,dl,seed,busy):
    global rng; rng=np.random.default_rng(seed); z=min(zs(x,Y+4) for x in np.linspace(xa,xb,5))-dl; edge=np.array([zs(x,Y+1) for x in np.linspace(xa,xb,9)]).max()+.6; D=edge-z; FR=[]; X=xa+rng.uniform(.3,2)
    while X<xb-5: # each front is its own cut in the rock. Between them the rock stays raw
        w=min(rng.choice([6.5,9,12,16,21],p=[.2,.3,.27,.16,.07])*rng.uniform(.85,1.15),xb-X-.3)
        if w<5: break
        kd=KD[rng.integers(len(KD))]; kd='home' if kd=='tall' and w>10 else kd
        hh={'home':rng.choice([4.2,7.3,10.4,13.5,16.6],p=[.14,.30,.30,.18,.08]),'shop':rng.uniform(7,10),'works':rng.uniform(5.5,8),'blank':5.2,'tall':rng.uniform(13,21)}[kd]*(.8+H/40)+rng.uniform(-.3,.5); zf=z+rng.uniform(0,min(4.5,D*.4)); FR.append((X,X+w,hh,zf,kd)); X+=w+(rng.uniform(.5,1.4) if rng.random()<.5 else rng.uniform(2,8))
    cut(xa,xb,Y,Y+3.4,max(z,edge-4.6),.30) # the way along the street
    for x0,x1,hh,zf,kd in FR: cut(x0,x1,Y,Y+hh,zf-1.2,.30)
    for g in GS: s=g.sl(xa-1,xb+1,Y-1.2,Y); g.h[s]=np.maximum(g.h[s],edge-.4)
    box(xa,xb,Y-.9,Y+.02,z-3,edge+.3,(.27,.265,.25),k=1)
    for x0,x1,hh,zf,kd in FR: front(x0,x1,Y,hh,zf,kd,lit=.74*busy)
    # what stands on it. It is not spread evenly: groups, and empty places
    rail((xa,Y,edge),(xa+(xb-xa)*rng.uniform(.5,1),Y,edge)); o=rng.uniform(xa+3,xb-3); zc=(edge+z)/2+1.2
    if D>6:
        for q in range(rng.integers(1,4)):
            x=np.clip(o+rng.normal(0,9),xa+6,xb-6) if xb-xa>12 else o; u=rng.random()
            if u<.28: tank(x,Y,zc,rng.uniform(6,10),rng.uniform(1.1,1.9),[BONE,PALE,OCHRE,(.30,.33,.33)][rng.integers(4)],up=rng.random()<.35)
            elif u<.5: pump(x,Y,zc)
            elif u<.75: [drum(x+i*3.4,Y,zc+rng.uniform(-1,1),rng.uniform(1,1.7),1.6,rng.uniform(0,3)) for i in range(rng.integers(1,4))]
            else: crates(x,Y,zc,6)
    tube([(xa+1,Y-1.4,edge+.2),(xb-1,Y-1.4,edge+.2)],.28,RUST); rng.random()<.6 and tube([(xa+1,Y-2.1,edge+.1),(xb-4,Y-2.1,edge+.1),(xb-4,Y-14,zs(xb-4,Y-14)+.4)],.2,STEEL)
    for i in range(max(1,int((xb-xa)/19*busy))): x=rng.uniform(xa+2,xb-2); post(x,Y,edge-.8,rng.uniform(40,110),4.2,WARM if rng.random()<.7 else WORK,rng.random()<.72)
    for i in range(rng.integers(0,1+int((xb-xa)/14))): man(rng.uniform(xa+2,xb-2),Y,rng.uniform(zc,edge-1),rng.uniform(0,6.3),[(.62,.60,.55),(.55,.30,.10),(.35,.38,.42)][rng.integers(3)])
    return z,edge
TE=[]
for Y,xa,xb,H,sd,p,bz in [(-1181,-945,-835,8,1,.7,.35),(-1149,-915,-760,9,2,.75,.5),(-1116,-880,-662,10,3,.8,.6),(-1083,-835,-560,9,4,.8,.75),(-1051,-782,-470,13,5,.85,.9),(-1025,-706,-425,9,6,.9,1),(-1041,-372,-303,10,21,1,.9),(-1041,-243,-178,9,22,1,.8),(-1009,-330,-215,8,23,.8,.7),(-997,-650,-262,14,7,.93,1),(-967,-575,-186,11,8,.93,1),(-941,-520,-168,15,9,.9,.95),(-907,-470,-175,9,10,.8,.8),(-880,-420,-215,12,11,.9,.9),(-846,-345,-190,8,12,.6,.5)]:
    r=np.random.default_rng(sd); X=xa
    while X<xb-14:
        w=r.uniform(20,62); e=min(X+w,xb); 
        if X<SH+15<e or X<SH-15<e:
            if X<SH-34: e=SH-15
            else: X=SH+15; e=min(X+w,xb)
        if e-X>12 and good((X+e)/2,Y+4)>.5 and r.random()<p: dY=r.choice([0,0,1.2,-1.6,2.6]); TE.append((X,e,Y+dY,H,*terrace(X,e,Y+dY,H*r.uniform(.72,1.08),r.uniform(8,15),sd*100+int(X)%97,bz)))
        X=e+(r.uniform(2,7) if r.random()<.55 else r.uniform(10,34))
rng=np.random.default_rng(77)
# stairs go from street to street in the raw rock. Bridges cross the shaft
def stair(xa,ya,xb,yb):
    n=int(abs(yb-ya)/.32); z=[zs(xa+(xb-xa)*i/n,ya+(yb-ya)*i/n)-2 for i in range(n+1)]; z=np.convolve(np.pad(z,10,'edge'),np.ones(21)/21,'valid')
    for i in range(0,n,6): x0,x1=xa+(xb-xa)*i/n,xa+(xb-xa)*min(n,i+6)/n; y0,y1=ya+(yb-ya)*i/n,ya+(yb-ya)*min(n,i+6)/n; slope(min(x0,x1),y0 if x0<x1 else y1,max(x0,x1)+.01,y1 if x0<x1 else y0,3.2,z[i]-1.2)
    for i in range(n): x=xa+(xb-xa)*i/n; y=ya+(yb-ya)*i/n; w=abs(xb-xa)/n; box(x-w*.55,x+w*.55,y-.6,y+.05,z[i]-2,z[i]+1.2,(.34,.33,.31))
    for i in range(0,n-10,10): rail((xa+(xb-xa)*i/n,ya+(yb-ya)*i/n,z[i]+1.1),(xa+(xb-xa)*(i+10)/n,ya+(yb-ya)*(i+10)/n,z[i+10]+1.1))
for a in [(-640,-1051,-596,-1025),(-560,-1025,-520,-997),(-455,-1025,-480,-997),(-505,-997,-458,-967),(-352,-997,-318,-967),(-300,-967,-338,-941),(-232,-967,-206,-941),(-440,-967,-482,-941),(-280,-941,-246,-907),(-318,-1041,-345,-997),(-230,-1041,-206,-1009),(-330,-907,-300,-880),(-690,-1083,-735,-1051),(-770,-1116,-722,-1083)]: stair(*a)
for Y in (-997,-967,-941,-907,-1051,-880): z=max(zs(SH-15,Y),zs(SH+15,Y))-3; lattice((SH-17,Y-1.3,z),(SH+17,Y-1.3,z),2.2,STEEL,.2); box(SH-17,SH+17,Y-.25,Y,z-1.6,z+1.6,STEEL,k=2); rail((SH-17,Y,z+1.5),(SH+17,Y,z+1.5)); lamp(SH+rng.uniform(-9,9),Y+4,z,45,WARM,.4)
# cables from street to street, cranes that lift loads between them
for i in range(26):
    A_,B__=TE[rng.integers(len(TE))],TE[rng.integers(len(TE))]
    if abs(A_[0]-B__[0])<130 and 12<B__[2]-A_[2]<75: cable((rng.uniform(A_[0],A_[1]),A_[2]+rng.uniform(4,9),A_[5]-1),(rng.uniform(B__[0],B__[1]),B__[2]+rng.uniform(3,8),B__[5]-1),rng.uniform(1.5,7),rng.uniform(.06,.14))
for x,Y,h,L,a,I in [(-505,-997,15,20,.9,260),(-240,-967,17,24,.6,300),(-690,-1051,14,18,2.2,200),(-330,-907,12,15,.4,0)]:
    q=[k for k in TE if k[0]<=x<=k[1] and abs(k[2]-Y)<4]; crane(x,q[0][2] if q else Y,(q[0][5]-2.5) if q else zs(x,Y),h,L,a,I)
# the one green hall, behind its glass
gx0,gx1,gy,gh=-300,-247,-1041,21; gz=min(zs(x,gy+9) for x in (gx0,-272,gx1))-4; cut(gx0-2,gx1+2,gy-1,gy+gh+2,gz-26,.3); box(gx0-3,gx1+3,gy-1.6,gy,gz-28,gz+3,(.3,.29,.27),k=1)
for i in range(12): x=gx0+(gx1-gx0)*i/11; beam((x,gy,gz),(x,gy+gh,gz),.55 if i%3 else 1.1,PALE,1.2)
for q in (0,.34,.67,1): beam((gx0,gy+gh*q,gz),(gx1,gy+gh*q,gz),.6 if q not in (0,1) else 1.6,PALE,1.3)
quad((gx0,gy,gz-.2),(gx1,gy,gz-.2),(gx1,gy+gh,gz-.2),(gx0,gy+gh,gz-.2),(.02,.03,.03),k=7); r=np.random.default_rng(5)
for i in range(95): # plants: many small leaves, in beds and up the back wall
    x=r.uniform(gx0+2,gx1-2); d=r.uniform(3,24); hh=r.uniform(1.5,4)+d/24*r.uniform(3,15); n=int(260*hh/5); c=np.array([x,gy,gz-d]); P=c+np.stack([r.normal(0,1.5+hh*.1,n),r.beta(2,1.4,n)*hh,r.normal(0,1.4,n)],1); u=r.normal(0,1,(n,3)); w=r.normal(0,1,(n,3)); s=r.uniform(.25,.7,(n,1)); u=u/np.linalg.norm(u,axis=1,keepdims=True)*s; w=w/np.linalg.norm(w,axis=1,keepdims=True)*s*.6; g=r.uniform(.6,1.4); tri(np.stack([P-u,P+w,P+u],1),(.07*g,.19*g,.045*g),k=5); tube([c,c+[r.normal(0,.4),hh*.8,0]],.12,(.12,.08,.05),5,0)
for x in (-289,-271,-256): box(x-4,x+4,gy+gh-1.4,gy+gh-1.1,gz-14,gz-11,(.5,.5,.5),(1.3,1.2,1.05)); lamp(x,gy+gh-2,gz-12,300,(1,.93,.80),1.6)
for (xa,xb,ya,yb,r_,d) in GA: # galleries: those near the lift are closed and used, the others are dark
    X=(xa+xb)/2; z=at(X,(ya+yb)/2)
    if xa>XA-12 and xb<XB: continue
    if any(k[0]-4<X<k[1]+4 and k[2]-6<(ya+yb)/2<k[2]+k[3]+4 for k in TE): continue
    cut(xa,xb,ya,yb,z-d,.30); near=np.exp(-((X-SH)/420)**2); zf=z-rng.uniform(13,20)
    if r_<.2+.6*near: box(xa,xb,ya,yb,z-d,zf-2,(.2,.2,.2)); front(xa,xb,ya,yb-ya,zf,'home' if rng.random()<.6 else 'shop',.5*near)
    else: front(xa,xb,ya,yb-ya,zf,'dark')
# ===== H9: the cut of the company. Exact, 2480 m long, 910 m high, 1150 m deep
ore=b.O.copy(); s=b.sl(XA,XB,YA,YB); b.h[s]=ZB; bx_=b.x[s[1]][None,:]; by_=b.y[s[0]][:,None]; b.A[s]=.21+.30*np.clip(ore[s],0,1)+.03*nz(b.x[s[1]],b.y[s[0]],160,90,33)+.02*np.where((by_//30)%2==0,1,-1)*.5; b.A[s]*=np.where((by_%30<1.1),.7,1); 
for (xa,xb,ya,yb,r_,d) in GA: # the old galleries, open in the new wall like a section
    if xa>XA+10 and xb<XB-300 and ya>YA+10 and yb<YB-10: q=b.sl(xa,xb,ya,yb); b.h[q]=ZB-55
FC=(.185,.182,.18); zo=lambda x,y: at(np.clip(x,-1890,3990),y)+6
xx=np.arange(XA,XB+1,20.)
for x0,x1 in zip(xx,xx[1:]): # roof and floor. They end where the raw rock ends
    for y,sg in ((YB-.6,1),(YA+.6,-1)): a_,b__=zs(x0,y+sg*8)-4,zs(x1,y+sg*8)-4; quad((x0,y,ZB),(x1,y,ZB),(x1,y,b__),(x0,y,a_),FC,k=1)
yy=np.arange(YA,YB+1,20.)
for y0,y1 in zip(yy,yy[1:]): y1=min(y1,YB); quad((XA+.6,y0,ZB),(XA+.6,y1,ZB),(XA+.6,y1,zs(XA-8,y1)-4),(XA+.6,y0,zs(XA-8,y0)-4),FC,k=1)
VI=(.485,.332,.888) # the exact violet edge of the company: only at the lip of its own cut
mxz=lambda x0,x1,y0,y1: float(b.h[b.sl(x0,x1,y0,y1)].max())
def lip(P): P=np.array(P); P[1:-1,2]=np.maximum(P[1:-1,2],(P[:-2,2]+P[2:,2])/2); [beam(a,c,.55,(.05,.04,.08),e=tuple(np.array(VI)*1.3)) for a,c in zip(P,P[1:])]
lip([(x,YB-.8,mxz(x-3,x+3,YB+1,YB+6)+.6) for x in np.arange(XA,1880,4.)])
# ===== the ship: the true model of the page, 2020 m. Its bow looks at the town
def ship(k,pos,yaw,kind,lit=1.):
    P=np.fromfile(f'ships/ship{k}.f32','f4').reshape(-1,3).astype(float); T=np.fromfile(f'ships/attr{k}.f32','f4').reshape(-1,3,17); c_,s_=np.cos(yaw),np.sin(yaw); R_=np.array([[c_,0,s_],[0,1,0],[-s_,0,c_]]); P=P@R_.T+pos; N=T[:,:,:3].reshape(-1,3)@R_.T; col=T[:,0,3:6].copy(); m=T[:,0,6:10]; n=len(T); em=np.where(m[:,2:3]>0,col*m[:,2:3]*2.0*lit,0); vio=(np.abs(col-[.485,.332,.888]).max(1)<.02); em[vio]=np.array(VI)*.42*lit; amb=(np.abs(col-[.745,.254,.006]).max(1)<.02); em[amb]*=.55
    A=np.zeros((n,25),np.float32); A[:,0:9]=P.reshape(n,9); A[:,9:18]=N.reshape(n,9); A[:,18:21]=col*np.where(col.max(1,keepdims=True)>.4,.92,1); A[:,21:24]=em; A[:,24]=kind; TR.append(A)
ship(2,np.array(SHIP),np.pi,3); np.array(SHIP,np.float32).tofile(f'{OUT}/ship.f32')
ship(1,np.array([95.,YA+16.,-160.]),2.6,8,1.4); ship(1,np.array([25.,-968.,-395.]),-.5,8,1.6); lamp(-20,-930,-330,1500,WORK,2); ship(1,np.array([-420.,-700.,330.]),-.35,8,1.4)
# cradles under the hull, arms from the back wall, a dock bridge to the side of the bow
r=np.random.default_rng(3)
for i,x in enumerate([330,560,800,1050,1290,1520]):
    for zz in (-600,-360): lattice((x-26,YA,zz),(x,YA+70+(i>2)*0,zz+(60 if zz<-480 else -60)),13,STEEL,1.6); lattice((x+26,YA,zz),(x,YA+70,zz+(60 if zz<-480 else -60)),13,STEEL,1.6)
    box(x-34,x+34,YA,YA+5,-690,-270,(.14,.14,.145),k=2)
for x,y in [(420,-760),(760,-820),(1130,-700)]: lattice((x,y,ZB),(x,y,-790),16,PALE,1.8); box(x-12,x+12,y-12,y+12,-800,-786,STEEL,k=2)
lattice((160,-812,-1000),(160,-812,-560),12,PALE,1.5); box(153,167,-817,-815,-1000,-545,STEEL,k=2); [box(152.5,153.2,-812,-810.5,-1000+q*22,-996+q*22,(.4,.4,.4),tuple(np.array(WARM)*5)) for q in range(20) if r.random()<.5]
# portal cranes on rails: they are 210 and 300 m high, and still lower than the ship. Lamps hang on them and at the work places. Some are dark
for z in (-95,-190,-760,-850): box(XA+30,1900,YA+.6,YA+2.2,z-1.2,z+1.2,STEEL,k=2)
def portal(x,h,z0_,z1_,wk): 
    for z in (z0_,z1_): [lattice((x+q,YA+2,z),(x+q*.4,YA+h,z),8,GOLD,.7) for q in (-26,26)]; box(x-34,x+34,YA+2,YA+9,z-6,z+6,DARK,k=2)
    lattice((x,YA+h,z0_-40),(x,YA+h,z1_+60),15,GOLD,.85); box(x-4,x+4,YA+h-13,YA+h-8,z0_*.4+z1_*.6,z0_*.4+z1_*.6+7,(.1,.1,.1),(.9,.6,.32),2)
    for q,I in wk: zz=z0_+(z1_-z0_)*q; box(x-3,x+3,YA+h-11.5,YA+h-10.6,zz-3,zz+3,(.5,.5,.5),tuple(np.array(WORK)*12)); lamp(x,YA+h-13,zz,I,WORK,4,(0,-1,0),.30)
portal(250,340,-190,-95,[(.3,11000)]); portal(700,300,-190,-95,[(.6,6000)]); portal(1480,340,-190,-95,[(.2,5000)])
# work at the hull: scaffold towers with light near the bow and under the belly
def scaf(x,z,h,I,w=16):
    lattice((x,YA,z),(x,YA+h,z),w,STEEL,.6); 
    for q in range(20,int(h),34): box(x-w*.62,x+w*.62,YA+q,YA+q+.35,z-w*.62,z+w*.62,STEEL,k=2)
    I and lamp(x-14,YA+h+8,z+20,I,WORK,3)
    I and box(x-4,x+4,YA+h+6,YA+h+10,z+10,z+12,(.5,.5,.5),tuple(np.array(WORK)*10))
scaf(120,-330,330,12000); scaf(300,-215,250,0); scaf(560,-150,300,7000); scaf(930,-140,150,1500); scaf(60,-690,240,3500)
for x,y,z,I in [(-60,YB-24,-380,3500),(420,YB-20,-300,5000),(1010,YB-20,-620,6000)]: lattice((x,YB,z),(x,y,z),9,STEEL,1.2); box(x-3.5,x+3.5,y-2,y,z-3.5,z+3.5,(.4,.4,.4),tuple(np.array(COLD)*9)); lamp(x,y-7,z,I,COLD,5,(0,-1,0),.1)
# the floor: containers, tanks, drums, lorries, people. Known sizes
for i in range(230):
    x=r.choice([-60,40,180,330,610,900])+r.normal(0,26); z=r.uniform(-90,60) if r.random()<.55 else r.uniform(-300,-215); z=min(z,zs(x,YA-6)-25); h=r.integers(1,4); L=12 if r.random()<.6 else 6; box(x,x+L,YA+.6,YA+.6+2.7*h,z,z+2.5,[OCHRE,STEEL,BONE,(.10,.13,.15),RUST][r.integers(5)],k=2)
for i in range(6): x=90+i*23+(i>3)*30; tank(x,YA+.6,-760-(i%2)*24,24+(i%3)*9,7,[(.24,.24,.225),(.17,.18,.18)][i%2],up=True)
for i in range(16): drum(r.uniform(-120,300),YA+.6,min(-40,zs(0,YA)-30)+r.uniform(-40,30),r.uniform(2,4.5),4,r.uniform(0,3))
for i in range(22): x=r.uniform(-120,1300); z=r.uniform(-215,20); z=min(z,zs(x,YA-6)-20); box(x,x+9,YA+1.4,YA+4.6,z,z+3,[BONE,OCHRE][i%2],k=2); lamp(x-3,YA+3,z+1.5,130,WORK,.8); box(x-.2,x,YA+2,YA+2.8,z+.3,z+2.7,(.5,.5,.5),tuple(np.array(WORK)*8))
for i in range(60): x=r.uniform(-140,240); man(x,YA+.6,min(r.uniform(-240,40),zs(x,YA-6)-16),r.uniform(0,6),[(.62,.60,.55),(.55,.30,.10)][i%2])
for x,z in [(-70,10),(-128,-210),(-128,-400),(40,20),(210,30)]: z=min(z,zs(x,YA-6)-14); beam((x,YA,z),(x,YA+24,z),.9,STEEL); box(x-1.6,x+1.6,YA+24,YA+25,z-1.6,z+1.6,(.5,.5,.5),tuple(np.array(WARM)*14)); lamp(x,YA+22,z,700,WARM,1)
rail((XA+2,YA+.6,zs(-140,YA-6)-9),(300,YA+.6,zs(290,YA-6)-9))
# people of the company live in the back wall, in one part of it: rows of small deep windows
for j in range(7):
    for i in range(44):
        if r.random()<.55 and not (i>27 and j<3): x=205+i*8.5+(j%2)*3; y=-985+j*9; box(x-1.9,x+1.9,y-.4,y+2.9,ZB-1,ZB+1.1,STEEL,k=2); box(x-1.4,x+1.4,y,y+2.4,ZB+1.1,ZB+1.2,(.02,.02,.02),tuple(np.array(WARM)*r.uniform(1,4.5)*(r.random()<.6)),4)
# ===== H10: the end that is not ready. Blocks stand in steps, the saws work, and the dust falls straight down
q=b.sl(2230,XB+80,YA-2,YB+2); b.h[q]=b.N[q]; b.A[q]=.36
r=np.random.default_rng(11); BE=[]; y=YA; k=0
while y<YB-1:
    H=min(r.choice([62,88,96,118]),YB-y); H=YB-y if YB-y-H<30 else H; x0=1965+k*27+r.uniform(-8,8); z=ZB-2.; f=zs(x0+30,min(y+H/2,YB+10))-5
    while z<f-1:
        d=min(r.uniform(90,420),f-z); d=f-z if f-z-d<50 else d; xs=x0+r.choice([0,0,14,30,58]); g=r.uniform(.33,.42); box(xs,2262,y,y+H,z,z+d,(g,g*.985,g*.95),k=1); BE.append((xs,y,H,z,d))
        if r.random()<.45: h2=H*r.uniform(.3,.6); w=d*r.uniform(.25,.6); o=z+r.uniform(0,d-w); box(xs-r.uniform(16,34),xs+1,y,y+h2,o,o+w,(g*1.05,g*1.03,g),k=1) # a block that is free on three sides and waits for the crane
        z+=d
    y+=H; k+=1
for xs,y,H,z,d in BE[1::3]: zz=z+d*.6; box(xs+4,xs+11,y+H,y+H+4,zz,zz+4,(.30,.20,.08),k=2); lamp(xs+1,y+H+5,zz+2,900,WORK,1); box(xs+3.4,xs+4,y+H+2.4,y+H+3.6,zz+.4,zz+3.6,(.5,.5,.5),tuple(np.array(WORK)*9))
for x,y,z,I in [(1935,-985,-255,8000),(1960,-760,-560,6000)]: # a saw: a wheel 60 m across on an arm, with its lamp
    rev((x+18,y,z),(0,0,1),[(-1.2,1),(-1.2,30),(1.2,30),(1.2,1)],STEEL,40); lattice((x+18,y,z+8),(x-70,YA+30,z+8),9,GOLD,.8); box(x-90,x-50,YA+3,YA+32,z-14,z+26,GOLD,k=2); box(x-6,x-2,y+34,y+36,z+18,z+22,(.5,.5,.5),tuple(np.array(WORK)*12)); lamp(x-10,y+34,z+30,I,WORK,3)
    for q in range(5): xx_=x+30+q*5; quad((xx_-9,YA+4,z-5+q*3),(xx_+3,YA+4,z-5+q*3),(xx_+1,y-6,z-5+q*3),(xx_-6,y-6,z-5+q*3),(.6,.6,.6),k=6)
heapx=[(1960,-1110,60),(2010,-1090,80),(1900,-1150,44)]
for x,y,rr in heapx: rev((x,YA,-330),(0,1,0),[(0,rr*1.4),(y-YA,1)],(.38,.37,.36),40,0)

# a balcony of the west wall, where people look at the ship
box(XA,-96,-1156.1,-1155.5,-96,-70,STEEL,k=2); [beam((XA,-1166,z),(-98,-1156.1,z),.6,STEEL) for z in (-94,-72)]; rail((-96,-1155.5,-96),(-96,-1155.5,-70),1.15); rail((XA+1,-1155.5,-96),(-96,-1155.5,-96),1.15)
for x,z,a,c in [(-98.2,-86,1.5,(.30,.29,.27)),(-98.6,-84.6,1.2,(.30,.17,.07)),(-104,-76,.4,(.25,.26,.28))]: man(x,-1155.5,z,a,c)
lamp(-140,-1150,-84,7,WARM,.4)
