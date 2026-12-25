# python clay.py <panel> [w h spp]
import sys; sys.path.insert(0,'.'); from look import *; from forms import *; from hunt import *
GLOW=14.
OUT='/tmp/claude-0/s/709436638306/scratchpad/reach/'
CLAY=dict(bone=(.50,.48,.44),thick=(.55,.53,.49),flesh=(.17,.155,.15),web=(.19,.17,.165),gum=(.24,.21,.205),tooth=(.72,.70,.66),cut=(.62,.66,.70),stern=(.16,.165,.175),steel=(.26,.28,.31),hull=(.33,.35,.38),shell=(.33,.35,.38),deck=(.30,.30,.30),glow=(1,.74,.42),glow2=(.62,.8,1),man=(.8,.8,.8))
def setup(w,h,spp,key=(-.75,.35,-.45),e=5.): s=reset(w,h,spp); world((.45,.55,.7),.035); sun(key,e,(1,.97,.92),.006); return {k:clay(k,c,.55 if k in('gum','flesh','web') else .75,GLOW if k[:4]=='glow' else 0) for k,c in CLAY.items()}
def victim(b,T=None): P,C,M=game('src/exu-ship1'); P=P if T is None else T(P); F=np.arange(len(P)).reshape(-1,3); b.add('shell',P,np.concatenate([F,F[:,2:]],1))
def Rz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def Rx(a): c,s=np.cos(a),np.sin(a); return np.array([[1.,0,0],[0,c,-s],[0,s,c]])
def Ry(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1.,0],[-s,0,c]])
def huntA(b): # the hand lies along the flank, holds the plate from above and below, and eats the rim
    v=Victim(); c=np.array([30,-45,0.]); g=lambda P:np.linalg.norm((P-c)*[1,.95,.62],axis=-1)-15.5+1.5*noise(P,.22,3); c0=np.array([-6,-47,3.]); g0=lambda P:np.linalg.norm((P-c0)*[1,1,.7],axis=-1)-9.+1.2*noise(P,.3,3); G=lambda P:np.minimum(g(P),g0(P)) # an old bite beside the new one
    v.cut(b,G,30); v.rooms(b,G,(2,58,-46,-14),14.)
    u=unit(np.array([.84,.46,-.24])); R=rot(u); a=Bag(); O=c-u*46+np.array([0,-6,6.]); A=[]; W=lambda p:np.dot(np.array(p)-O,R)
    def on(x,y,up,l=2.4): z=v.z(x,y,up); return np.array([x,y,(z if z is not None else 0)+up*l])
    def path(i,L,up): # L: places on the hull; the arm goes from its root to them and lies on the skin
        p,e=rootA(i); q=[p,p+[9,0,0]+e*7]+[W(on(x,y,k,max(.5,2.3-.55*n))) if len(t)==0 else W([x,y,t[0]]) for n,(x,y,k,*t) in enumerate(L)]; C=curve(q,130); D=np.concatenate([np.repeat(e[None],2,0),np.stack([np.dot([0,0,float(k)] if len(t)==0 else np.array(t[1:4],float),R) for x,y,k,*t in L])]); s=np.linspace(0,1,130); k=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.array(q),axis=0),axis=1))]); k/=k[-1]; return C,unit(np.stack([np.interp(s,k,D[:,j]) for j in range(3)],1)),4.4
    A=[path(0,[(8,-26,1),(24,-19,1),(40,-17,1),(54,-24,1),(66,-32,1)],1),spread(1,1.3,30,.2,.3,3),spread(2,1.5,78,-1.5,.7,5),path(3,[(20,-60,-1,-16,0,-.5,-1),(48,-50,-1,-13,0,-.5,-1),(60,-30,-1),(76,-14,-1)],-1),path(4,[(10,-28,-1),(34,-12,-1),(56,-8,-1)],-1),path(5,[(-8,-24,-1),(4,2,-1),(6,26,-1)],-1),path(6,[(-14,-26,1),(-30,-6,1),(-38,16,1),(-30,30,1)],1),path(7,[(0,-24,1),(9,-8,1),(20,4,1),(34,8,1),(44,20,1)],1)]
    bodyA(a,A,skirt=[.22,.2,.2,.2,.22,.22,.22,.22]); a.move(R,O); b.join(a); M=O+u*(ROOT+13)
    for i,(z,q) in enumerate(((.4,[(36,-30),(37,-24),(46,-22.5)]),(6.6,[(24,-28),(23,-21)]),(-5.6,[(40,-32),(44,-27)]))): feeler(b,[M,M+u*7+[0,0,z*.3],mix(M+u*12,np.array([30,-40,z]),.6)]+[(x,y,z+1.) for x,y in q],1.15-.2*i,.16,i)
    debris(b,c+[2,-4,0],(16,-40,6),150,9,3); r=rs(12)
    for p in ((47,-60,5),(52,-66,-2),(39,-64,9),(58,-58,3),(44,-72,1),(36,-47,2.5)): man(b,np.array(p,float),rnd(r))
    return M
def huntB(b): # the belly closes over a whole ship. The ship breaks at its waist; the stern half hangs out of the jaw
    K=2.4; v=Victim(); xb=-31.; g=lambda P:P[...,0]-xb+2.6*noise(P*[0,1,1],.12,3)+1.2*noise(P,.5,2); v1=Bag(); v2=Bag(); h=lambda P:-g(P)-3.
    v.cut(v1,g,0,1.4,3.); v.rooms(v1,g,(xb-6,xb+20,-34,34),14.,.8); v.cut(v2,h,0,1.4,3.); v.rooms(v2,h,(xb-22,xb+4,-34,34),14.,.8,seed=9)
    a=Bag(); jaw=lambda i,s,o:ribB(i,s,o,.12+1.35*sm(4,11,i)**1.3+.05*np.sin(i*2.1+s)); bodyB(a,1.,jaw,tongue=False); a.move(np.eye(3)*K,0)
    for q in (v1,v2): q.move(np.eye(3),np.array([-xb,0,0]))
    v1.move(np.dot(Rz(np.pi+.05),np.dot(Ry(.10),Rx(.12))),np.array([96,0,-27.])); v2.move(np.dot(Rz(np.pi+.72),np.dot(Ry(-.12),Rx(.42))),np.array([128,-2,-50.])); a.join(v1); a.join(v2)
    for i,(y,z) in enumerate(((-12,2),(9,5),(1,-3))): feeler(a,[(-20,y*.6,-10),(40,y*1.5,-20+z),(92,y*1.7,-19+z*1.4),(122,y,-24+z*2),(133-3*i,y*.8,-46+z)],2.4-.4*i,.3,i)
    debris(a,(112,-4,-38),(10,-30,-30),260,15,5,(.3,4.5)); r=rs(3)
    for p in r.normal(size=(9,3))*[14,18,10]+[118,-34,-46]: man(a,p,rnd(r))
    b.join(a)
def go(name,b,mats,c,t,lens,roll=0): b.emit(mats,mesh); cam(c,t,lens,roll); shoot(OUT+'c-'+name+'.jpg')
if __name__=='__main__':
    k=sys.argv[1]; w,h,spp=(int(x) for x in (sys.argv[2:5] if len(sys.argv)>4 else (640,360,20))); b=Bag()
    if k in('a1','b1'):
        m=setup(w,h,spp); (bodyA if k=='a1' else bodyB)(b); k=='b1' and b.move(np.eye(3)*2.4,0); v=Bag(); victim(v); v.move(np.dot(Rz(-.5),Rx(.25)),np.array([-55,85,-66]) if k=='a1' else np.array([-90,120,-95])); b.join(v); go(k,b,m,*(((215,-215,60),(-14,18,-22),52) if k=='a1' else ((470,-470,90),(-5,20,-30),55)))
    if k=='a2': m=setup(w,h,spp,(-.80,.5,-.28),6.); bodyA(b,[spread(i,1.12,90,-1.05,.5,2) for i in range(8)]); go(k,b,m,(104,-46,-22),(18,2,2),36)
    if k=='b2': m=setup(w,h,spp,(-.6,.55,.35),6.); bodyB(b,1.); go(k,b,m,(128,-34,-62),(18,0,-8),40)
    if k=='a3': m=setup(w,h,spp,(-.62,.70,-.36),3.2); huntA(b); go(k,b,m,(114,-110,44),(10,-47,1),37)
    if k=='b3': m=setup(w,h,spp,(-.35,.80,.30),3.2); huntB(b); go(k,b,m,(300,-262,-165),(66,0,-14),40)
    print('tris',sum(len(f) for x in b.d.values() for _,f in x)*2)
