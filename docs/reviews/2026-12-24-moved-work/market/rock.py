# the wall of the crack as a map of depth, 1 m for each point: natural rock first, then each cut in the order of the history
import numpy as np, sys
from scipy.ndimage import zoom, gaussian_filter
V=sys.argv[1]; rng=np.random.default_rng(7)
X0,X1,Y0,Y1=-1900,2500,-1760,660; NX,NY=X1-X0,Y1-Y0
x=np.arange(X0,X1,dtype=np.float32)[None,:]; y=np.arange(Y0,Y1,dtype=np.float32)[:,None]
def noise(s,sy=None,seed=0):
    r=np.random.default_rng(seed); sy=sy or s; g=r.standard_normal((int(NY/sy)+4,int(NX/s)+4)).astype(np.float32)
    z=zoom(g,(sy,s),order=3) if False else None
    yy=(np.arange(NY)/sy+1); xx=(np.arange(NX)/s+1)
    from scipy.ndimage import spline_filter
    from scipy.interpolate import RectBivariateSpline
    return RectBivariateSpline(np.arange(g.shape[0]),np.arange(g.shape[1]),g)(yy,xx).astype(np.float32)
def sm(a,b,v): t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
DIP=.42; ca,sa=np.cos(np.arctan(DIP)),np.sin(np.arctan(DIP))
# the bed of the rock: u along it, v across it. The ore lies at v = 0
warp=noise(700,500,1)*26+noise(210,170,2)*9
seamy=lambda X: -1390+DIP*(X+1500)
u=x*ca+(y)*sa; v=(-(x+1500)*sa+(y+1390)*ca)+warp
good=sm(-.35,.25,noise(420,330,5)+.35-1.6*np.exp(-((x-430-.35*(y+800))/95)**2)-1.2*np.exp(-((x+1150+.2*(y+800))/60)**2)) # 1 = good rock. Two old faults go through the wall
def blocks(su,sv,seed,amp,gap,tilt):
    r=np.random.default_rng(seed); vv=v/sv+noise(sv*4,sv*4,seed+1)*.25+500; row=np.floor(vv).astype(int); off=r.random(4000)*9; w=.6+.8*r.random(4000)
    uu=u/su*w[row]+off[row]+noise(su*3,su*3,seed+2)*.22+500; col=np.floor(uu).astype(int); T=r.random((997,991)).astype(np.float32); T2=r.random((997,991)).astype(np.float32)-.5; T3=r.random((997,991)).astype(np.float32)-.5
    a,b=row%997,(col+row*37)%991; fu,fv=uu-col,vv-row; e=np.minimum(np.minimum(fu,1-fu)*su,np.minimum(fv,1-fv)*sv)
    return amp*(T[a,b]-.5)+tilt*(T2[a,b]*(fu-.5)+T3[a,b]*(fv-.5))-gap*np.exp(-(e/ (gap*.5+.6))**2)
lean=np.interp(y[:,0],[-1760,-1700,-1610,-1480,-1300,-1080,-880,-640,-420,-200,-40,10],[60,20,-30,-95,-60,40,130,205,190,120,40,-10]).astype(np.float32)[:,None]
bend=np.where(x>1850,((x-1850)/560)**2*430,0)+np.where(x<-1300,((-1300-x)/600)**2*330,0)
h=lean+bend+noise(620,1500,11)*62+noise(260,420,12)*24
rough=blocks(230,150,21,74,3,46)+blocks(74,52,31,26,2.2,18)+blocks(23,17,41,8,1.2,6)
soft=noise(60,46,51)*11+noise(24,20,52)*5+noise(9,8,53)*2.0
h+=good*rough+(1-good)*(soft-34)+noise(7,6,54)*.7+noise(3,3,55)*.28
ALB=.34+.05*noise(300,60,61)+.05*(1-good)*-1+.03*noise(18,14,62)
ore=np.exp(-((v)/30)**4)*good; ALB+=ore*.24-.04
# the floor: stones that fell, then old ice. The plain above
talus=(-1600-y)*1.35+noise(180,90,71)*18+noise(26,22,72)*5+noise(8,7,73)*1.6; h=np.maximum(h,talus); fl=y<-1690+noise(400,300,74)*7
h=np.where(fl,np.maximum(h,(-1690-y)*26+60),h); ALB=np.where(fl,.55,ALB)
E=np.zeros((NY,NX),np.float32); L=[]; NAT=h.copy(); rim=-6+noise(300,300,81)*9; h=np.where(y>rim,np.minimum(h,h-(y-rim)*14),h)
ix=lambda X:int(round(X-X0)); iy=lambda Y:int(round(Y-Y0))
def box(xa,xb,ya,yb): return slice(max(0,iy(ya)),min(NY,iy(yb))),slice(max(0,ix(xa)),min(NX,ix(xb)))
def cut(xa,xb,ya,yb,z,alb=None):
    s=box(xa,xb,ya,yb); m=h[s]>z; h[s]=np.minimum(h[s],z)
    if alb is not None: ALB[s]=np.where(m,alb,ALB[s])
def at(X,Y): return float(NAT[min(NY-1,max(0,iy(Y))),min(NX-1,max(0,ix(X)))])
def front(xa,xb,ya,yb,z,lit=0.,n=None,deep=2.2): # a closed front in a cut: a thick frame, and small deep windows
    cut(xa,xb,ya,yb,z,.30); s=box(xa,xb,ya,yb); h[s]=z; ALB[s]=rng.uniform(.38,.56)
    w=xb-xa; n=n or max(1,int(w/6)); 
    for i in range(n):
        c=xa+(i+.5)*w/n+rng.uniform(-.8,.8); hh=(yb-ya); a,b=c-1.3,c+1.5; d=ya+min(hh*.38,3.2); e=min(yb-1,d+2.6); q=box(a,b,d,e); h[q]=z-deep; E[q]=lit*(rng.random()<.72)*rng.uniform(.5,1.4)
def lamp(X,Y,Z,I): L.append((X,Y,Z,I))
# ---- 1-2: the first rooms, by hand, under the overhang near the ice. Rough and small
P=[(-985,-1490)]
def rough_room(X,Y,w,hh,lit):
    s=box(X-w,X+w,Y-hh,Y+hh); yy,xx=np.mgrid[s[0],s[1]]; yy=yy+Y0-Y; xx=xx+X0-X; r=(np.abs(xx/(w*.62))**2.6+np.abs(yy/(hh*.62))**2.6)+rng.uniform(-.1,.1)+.14*np.sin(xx*.9+X)+.12*np.cos(yy*1.1+Y); z=at(X,Y)-rng.uniform(5,11); m=r<1; h[s]=np.where(m,np.minimum(h[s],z),h[s]); m2=(np.abs(xx)<1.4)&(np.abs(yy+.4)<1.3); E[s]=np.where(m2&m,lit,E[s]); h[s]=np.where(m2&m,z-1.5,h[s])
path=[(-1080,-1545),(-1010,-1541),(-1000,-1522),(-900,-1517),(-890,-1494),(-1015,-1488),(-1005,-1462),(-860,-1455),(-845,-1432),(-700,-1428)]
def ledge(pts,width,head,back):
    for (xa,ya),(xb,yb) in zip(pts,pts[1:]):
        n=max(2,int(abs(xb-xa))+1); 
        for i in range(n):
            t=i/(n-1); X=xa+(xb-xa)*t; Y=ya+(yb-ya)*t; j=ix(X); c=slice(iy(Y),iy(Y+head)); 
            if 0<=j<NX: z=at(X,Y+head*.5)-width-back; h[c,j]=np.minimum(h[c,j],z)
ledge(path,3.2,4.5,0)
for (xa,ya),(xb,yb) in zip(path,path[1:]):
    if abs(xb-xa)<40: continue
    X=min(xa,xb)+6
    while X<max(xa,xb)-6:
        t=(X-xa)/(xb-xa); Y=ya+(yb-ya)*t
        if good[iy(Y),ix(X)]>.4 and rng.random()<.74: rough_room(X,Y+rng.uniform(2.5,4),rng.uniform(4,8),rng.uniform(3.4,6),rng.uniform(5,12)*(rng.random()<.6))
        X+=rng.uniform(9,24)
for q in path[1::2]: lamp(q[0],q[1]+6,at(*q)+12,900)
# the first landing: a flat place cut in the good rock, by the ice
cut(-1330,-1105,-1560,-1507,at(-1220,-1540)-46,.36); lamp(-1210,-1514,at(-1220,-1540)-8,3200)
# ---- 4: the galleries go along the ore. Pillars stay between them. They stop at the fault
G=[]
def gallery(xa,xb,off,H,seed,depth):
    r=np.random.default_rng(seed); X=xa
    while X<xb:
        w=r.uniform(13,34); p=r.uniform(8,19)
        if r.random()<.1: X+=r.uniform(20,70)
        Y=round((seamy(X+w/2)+off)/4)*4; g=good[iy(Y+8),ix(min(X1-2,X+w/2))]
        if g>.55: G.append((X,X+w,Y,Y+H*r.uniform(.8,1.15),r.random(),depth*r.uniform(.6,1.2)))
        X+=w+p
gallery(-1010,1960,-12,21,3,64); gallery(-760,320,-44,17,4,48); gallery(-300,330,22,16,6,40)
for (xa,xb,ya,yb,r,d) in G: ledge([(xa-9,ya),(xb+9,ya)],11,yb-ya+2.5,0)
# ---- 5: the open cut where the ore comes to the plain: benches, sawn straight, and a road down
if True:
    for k in range(11):
        yt=8-k*21; xa=1430+k*13+rng.uniform(-34,34)-(k==4)*120; xb=2330-k*30+rng.uniform(-45,45); z=at(1880,-90)-155+ k*15.5; cut(xa,xb,yt-21,yt+(60 if k==0 else 0),z,.44)
        for j in range(int((xb-xa)/26)): # marks of the saw
            X=xa+j*26+rng.uniform(-2,2); s=box(X,X+1.3,yt-21,yt); h[s]-=1.6
    for i in range(520): # the road for the machines
        X=1500+i*1.35; Y=-196+i*.36; j=ix(X); c=slice(iy(Y),iy(Y+13)); h[c,j]=np.minimum(h[c,j],np.max(h[iy(Y),max(0,j-3):j+3])-17)
    for X,Y in [(1640,-118),(1905,-62),(2100,-140)]: lamp(X,Y+8,at(1880,-90)-60,5200)
# ---- 6: empty galleries become homes: a closed front in each
SH=-392
for (xa,xb,ya,yb,r,d) in G:
    zf=at((xa+xb)/2,(ya+yb)/2); near=np.exp(-((((xa+xb)/2-SH)/520)**2)); cut(xa,xb,ya,yb,zf-d,.30)
    if r<.25+.70*near: front(xa,xb,ya,yb,zf-11-rng.uniform(4,10),lit=rng.uniform(4,11)*(rng.random()<.35+.55*near),n=max(1,int((xb-xa)/7.5)))
    elif rng.random()<.10: lamp((xa+xb)/2,yb-5,zf-22,1500)
# ---- 7: the town: rooms on level streets, where the rock is good, close to the lift
def street(xa,xb,Y,floors,seed,p):
    r=np.random.default_rng(seed); X=xa; base=None
    while X<xb:
        w=r.uniform(8,21); g=good[iy(Y+4),ix(min(X1-2,X+w/2))]; bad=abs((X+w/2)-SH)<26
        if g<.55 or bad or r.random()>p: X+=w+r.uniform(3,20); base=None; continue
        if base is None or r.random()<.25: base=at(X+w/2,Y+4)-r.uniform(5,10)
        f=max(1,int(round(floors*r.uniform(.35,1.2)))); ledge([(X-1.5,Y),(X+w+1.5,Y)],4.5,3.6,0)
        for k in range(f):
            ya=Y+k*7; front(X,X+w-1.2,ya,ya+5.6,base-(f-k)*0-k*1.7*(r.random()<.8),lit=r.uniform(3,9)*(r.random()<.55),n=max(1,int(w/5.5)))
        X+=w
for Y,xa,xb,f,s,p in [(-1010,-720,-130,3,1,.86),(-1052,-660,-20,2,2,.80),(-964,-560,60,4,3,.90),(-1094,-840,-230,2,4,.70),(-924,-480,-40,3,5,.84),(-892,-440,-160,2,6,.70),(-1140,-780,-310,2,7,.55),(-1190,-600,-280,1,8,.5),(-862,-250,140,2,9,.55),(-826,-330,-180,2,10,.7)]: street(xa,xb,Y,f,s,p); [lamp(X,Y+rng.uniform(6,16),at(X,Y+8)+rng.uniform(24,48),rng.uniform(500,2300)) for X in np.linspace(xa+40,xb-40,max(2,int((xb-xa)/120)))]
# ---- 8: the lift of the mine: a straight cut from the landing to the plain
cut(SH-13,SH+13,-1500,30,-60,.33); zz=np.minimum(NAT[:,ix(SH)]-34,NAT[:,ix(SH)]-34); 
for Y in range(-1500,30):
    s=box(SH-13,SH+13,Y,Y+1); h[s]=min(gaussian_filter(NAT[:,ix(SH)],40)[iy(Y)] if Y%60==0 else h[s][0,0],h[s][0,0]) if False else -60
for X in (-8,8): s=box(SH+X-1,SH+X+1,-1500,30); h[s]=-52
for Y in range(-1480,20,20): s=box(SH-8,SH+8,Y,Y+1.4); h[s]=-54
for Y in (-1452,-1130,-1010,-900,-520,-90): lamp(SH,Y,-38,1700); E[box(SH-6,SH+6,Y-1,Y+1)]=7
# where the waste of the first galleries fell
def heap(X,Y,R):
    s=box(X-R,X+R,-1760,Y); yy,xx=np.mgrid[s[0],s[1]]; yy=yy+Y0; xx=xx+X0; q=((Y-yy)/.72)**2-(xx-X)**2; z=np.where(q>0,np.sqrt(np.maximum(q,0)),-9e3)+at(X,Y)-30+noise(14,12,91)[s]*1.6; m=z>h[s]; h[s]=np.where(m,z,h[s]); ALB[s]=np.where(m,.42,ALB[s]); E[s]=np.where(m,0,E[s])
heap(-640,-1420,420); heap(-130,-1400,460); heap(-1000,-1600,220)
# ---- heat goes out from fins in the shadow
for k,(X,Y) in enumerate([(150,-1230),(330,-1180),(-20,-1262)]):
    for i in range(17):
        a=X+i*8.5
        if good[iy(Y+25),ix(a)]<.2: continue
        s=box(a,a+1.6,Y,Y+58); h[s]=at(X+68,Y+29)+17
# ---- 9-10: the cut of the company
if V=='a': # one level cut, 2.4 km long, 270 m high, with no pillar. The largest ship lies in it
    XA,XB,YA,YB,Z=-150,2230,-770,-385,-640; s=box(XA,XB,YA,YB); h[s]=Z; ALB[s]=.17; E[s]=0
    # exact edges: a frame that goes 7 m into the raw rock
    for q in (box(XA-7,XB,YB,YB+7),box(XA-7,XB,YA-7,YA),box(XA-7,XA,YA-7,YB+7)): h[q]=np.minimum(h[q],np.maximum(NAT[q]-10,-600)); ALB[q]=.12; E[q]=0
    for Y,t,I in [(-735,4,.9),(-505,14,3.2)]: q=box(XA+60 if t<9 else XA+60,1700 if t<9 else 760,Y,Y+t); h[q]=Z-3; E[q]=I
    # the east end is not ready: benches, slots of the saw, machines
    for k in range(12):
        for i in range(6): xa=1780+i*66+k*9; zz=Z+100*i+30*((k*7+i*3)%4)+20; q=box(xa,XB,YA+k*32,YA+k*32+32); h[q]=np.maximum(h[q],min(zz,at(2100,-560)-12)); ALB[q]=.42
    for i in range(13): q=box(1880+i*27,1882+i*27,YA,YB); h[q]-=26
    for X,Y in [(1800,-730),(1890,-660),(2000,-560),(2060,-700)]: lamp(X,Y,-250,9000)
    # the ship: 2020 m, only its side that looks at us
    sx=np.arange(XA+70,XA+70+2020); 
    for X in sx:
        t=(X-XA-70)/2020; r=205*(np.sin(np.pi*min(1,.06+t*.94)**.55)**.62)*(1 if t<.9 else 1); c=-600; a=int(c-r*.62); b=int(c+r*.55); yy=np.arange(a,b); 
        if len(yy)<2: continue
        k=np.abs((yy-c)/(r*.62)); hh=-560+r*.85*(1-k**1.3)+np.where((yy-c)%26<1.5,-3,0)+(8 if int(t*31)%3==0 else 0)
        j=ix(X); h[iy(a):iy(a)+len(yy),j]=np.maximum(h[iy(a):iy(a)+len(yy),j],hh); ALB[iy(a):iy(a)+len(yy),j]=.20; E[iy(a):iy(a)+len(yy),j]=np.where((np.abs(yy-c-9)<1.2)&(int(X)%7<4)&(int(X/90)%3>0),5,0)
    for X in range(XA+120,1800,240): lamp(X,YB-8,-250,20000)
    lamp(XA+20,-560,-300,12000)
if V=='b': # one level cut from the plain to the ice, 150 m wide. The largest ship stands in it
    XA,XB=-60,370
    for Y in range(-1640,40):
        j=iy(Y); D=-560
        for side,x0,sg in (('l',XA,1),('r',XB,-1)):
            pass
        h[j,ix(XA):ix(XB)]=D; ALB[j,ix(XA):ix(XB)]=.16; E[j,ix(XA):ix(XB)]=0
        for i in range(34): # the two faces lean a little, so that each floor sees the ship
            z=D+i*19; a=ix(XA)+33-i; b=ix(XB)-33+i
            for c in (a,b): h[j,c]=max(h[j,c],min(z,NAT[j,min(NX-1,c)]-12) if z<NAT[j,min(NX-1,c)]-12 else h[j,c]); 
        if h[j,ix(XA)]<0: pass
    for X in (XA-8,XB): q=box(X,X+8,-1640,30); h[q]=np.minimum(h[q],NAT[q]-9); ALB[q]=.12; E[q]=0
    for Y in range(-1560,-40,30):
        if not (-1130<Y<-890 or -640<Y<-520 or -250<Y<-160): continue
        for a,b in ((ix(XA)+4,ix(XA)+33),(ix(XB)-33,ix(XB)-4)): E[iy(Y):iy(Y)+4,a:b]=4.2
    # not ready below: benches and the saw
    for k in range(8): q=box(XA,XB-(k%3)*34,-1640+k*26,-1614+k*26); h[q]=np.maximum(h[q],-60-k*62); ALB[q]=.44; E[q]=0
    for X,Y,Z in [(0,-1580,20),(200,-1500,-150),(310,-1440,-300)]: lamp(X,Y,Z,9000)
    # the ship: it stands on its engines, and its bow is over the plain
    c0=(XA+XB)/2
    for Y in range(-1400,618):
        t=(Y+1400)/2020; r=158*np.sin(np.pi*min(1,.05+t*.95)**.6)**.6; xx=np.arange(int(c0-r),int(c0+r)); k=np.abs((xx-c0)/r); hh=-420+r*1.5*(1-k**1.3)-(5 if abs(Y%310)<4 else 0)-(3 if Y%31<2 else 0); j=iy(Y); h[j,ix(xx[0]):ix(xx[0])+len(xx)]=np.maximum(h[j,ix(xx[0]):ix(xx[0])+len(xx)],hh); ALB[j,ix(xx[0]):ix(xx[0])+len(xx)]=.20; E[j,ix(xx[0]):ix(xx[0])+len(xx)]=np.where((np.abs(xx-c0-7)<1.2)&(Y%7<4)&(Y//80%3>0),5,0)
    for Y in range(-1340,20,190): lamp(XA+22,Y,-300,8000); lamp(XB-22,Y+90,-240,8000)
h=h+noise(2,2,99)*.05
h.astype(np.float32).tofile(f'h_{V}.f32'); np.clip(ALB,.05,.7).astype(np.float32).tofile(f'a_{V}.f32'); E.astype(np.float32).tofile(f'e_{V}.f32')
open(f'l_{V}.txt','w').write('\n'.join(' '.join(map(str,q)) for q in L)); print(V,NX,NY,len(L),'lamps',len(G),'galleries',float(h.min()),float(h.max()))
