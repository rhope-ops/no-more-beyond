"""The six pictures of the Reach studies: a1 a2 a3 the hand, b1 b2 b3 the belly (rest, open, hunt), and the two bodies alone for the weight test."""
from look import *; from forms import *; from hunt import *; from mats import *
# OUT: folder of the pictures. CROP: part of the picture (left, right, bottom, top, 0 to 1) or None. PLAIN: grey clay, no planet. GOAL: the most triangles for the weight test, or 0. DONE: the count of triangles
OUT='.'; CROP=None; PLAIN=False; GOAL=0; ALONE=False; DONE={} # ALONE: the body without a victim
CLAY=dict(bone=(.50,.48,.44),thick=(.55,.53,.49),flesh=(.17,.155,.15),web=(.19,.17,.165),gum=(.24,.21,.205),tooth=(.72,.70,.66),cut=(.62,.66,.70),stern=(.16,.165,.175),steel=(.26,.28,.31),hull=(.33,.35,.38),shell=(.33,.35,.38),deck=(.30,.30,.30),glow=(1,.74,.42),glow2=(.62,.8,1),man=(.8,.8,.8),blood=(.10,.07,.07),organ=(.42,.36,.35),sac=(.5,.44,.4),cord=(.40,.34,.33))
def victim(b,T=None):
    if ALONE: return
    P,C,M=game('exu-ship1'); P=P if T is None else T(P); F=np.arange(len(P)).reshape(-1,3); b.add('shell',P,np.concatenate([F,F[:,2:]],1),np.where(M[:,2:3]>.5,-1.,C))
def Rz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def Rx(a): c,s=np.cos(a),np.sin(a); return np.array([[1.,0,0],[0,c,-s],[0,s,c]])
def Ry(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1.,0],[-s,0,c]])
def huntA(b): # the hand lies along the flank, holds the plate from above and below, and eats the rim
    v=Victim(); c=np.array([30,-45,0.]); g=lambda P:np.linalg.norm((P-c)*[1,.95,.62],axis=-1)-15.5+1.5*noise(P,.22,3); c0=np.array([-6,-47,3.]); g0=lambda P:np.linalg.norm((P-c0)*[1,1,.7],axis=-1)-9.+1.2*noise(P,.3,3); G=lambda P:np.minimum(g(P),g0(P)) # an old bite beside the new one
    v.cut(b,G,30); lamps=v.rooms(b,G,(2,58,-46,-14),14.)
    u=unit(np.array([.84,.46,-.24])); R=rot(u); a=Bag(); O=c-u*46+np.array([0,-6,6.]); A=[]; W=lambda p:np.dot(np.array(p)-O,R)
    def on(x,y,up,l=2.4): z=v.z(x,y,up); return np.array([x,y,(z if z is not None else 0)+up*l])
    def path(i,L,up): # L: places on the hull; the arm goes from its root to them and lies on the skin
        p,e=rootA(i); q=[p,p+[9,0,0]+e*7]+[W(on(x,y,k,max(.5,2.3-.55*n))) if len(t)==0 else W([x,y,t[0]]) for n,(x,y,k,*t) in enumerate(L)]; C=curve(q,130); D=np.concatenate([np.repeat(e[None],2,0),np.stack([np.dot([0,0,float(k)] if len(t)==0 else np.array(t[1:4],float),R) for x,y,k,*t in L])]); s=np.linspace(0,1,130); k=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.array(q),axis=0),axis=1))]); k/=k[-1]; return C,unit(np.stack([np.interp(s,k,D[:,j]) for j in range(3)],1)),4.4
    A=[path(0,[(8,-26,1),(24,-19,1),(40,-17,1),(54,-24,1),(66,-32,1)],1),spread(1,1.3,30,.2,.3,3),spread(2,1.5,78,-1.5,.7,5),path(3,[(20,-60,-1,-16,0,-.5,-1),(48,-50,-1,-13,0,-.5,-1),(60,-30,-1),(76,-14,-1)],-1),path(4,[(10,-28,-1),(34,-12,-1),(56,-8,-1)],-1),path(5,[(-8,-24,-1),(4,2,-1),(6,26,-1)],-1),path(6,[(-14,-26,1),(-30,-6,1),(-38,16,1),(-30,30,1)],1),path(7,[(0,-24,1),(9,-8,1),(20,4,1),(34,8,1),(44,20,1)],1)]
    bodyA(a,A,skirt=[.22,.2,.2,.2,.22,.22,.22,.22]); a.move(R,O); b.join(a); M=O+u*(ROOT+13)
    for i,(z,q) in enumerate(((.4,[(36,-30),(37,-24),(46,-22.5)]),(6.6,[(24,-28),(23,-21)]),(-5.6,[(40,-32),(44,-27)]))): feeler(b,[M,M+u*7+[0,0,z*.3],mix(M+u*12,np.array([30,-40,z]),.6)]+[(x,y,z+1.) for x,y in q],1.15-.2*i,.16,i)
    debris(b,c+[2,-4,0],(16,-40,6),40,9,3,(.2,1.)); r=rs(12)
    for p in ((47,-60,5),(52,-66,-2),(39,-64,9),(58,-58,3),(44,-72,1),(36,-47,2.5)): man(b,np.array(p,float),rnd(r))
    return M,lamps
SAND=dict(land=((.095,.048,.024),(.030,.015,.009)),cloud=(.24,.17,.12),air=(1.,.60,.30),far=(.95,.22,.06)); COLD=dict(land=((.060,.085,.095),(.018,.028,.036)),cloud=(.25,.30,.33),air=(.40,.70,1.),far=(.95,.36,.14))
def thin(obs,m): # the weight of a game model: Blender takes corners away from all that is not a tooth or a machine
    count=lambda o:sum(len(p.vertices)-2 for p in o.data.polygons); soft=[o for o in obs if o.name not in('tooth','cut','stern')]; hard=sum(count(o) for o in obs if o not in soft)
    for o in soft: d=o.modifiers.new('d','DECIMATE'); d.ratio=max(.002,min(1,(GOAL-hard)/sum(count(q) for q in soft))); d.use_collapse_triangulate=True
    dg=bpy.context.evaluated_depsgraph_get(); DONE['triangles']=hard+sum(sum(len(p.vertices)-2 for p in o.evaluated_get(dg).data.polygons) for o in soft)
def finish(name,b,mk,c,t,lens,roll=0): # mk(): makes the materials
    m={k:clay(k,v,.55 if k in('gum','flesh','web') else .75,6. if k[:4]=='glow' else 0) for k,v in CLAY.items()} if PLAIN else mk(); obs=b.emit(m,mesh); DONE['triangles']=sum(len(p.vertices)-2 for o in obs for p in o.data.polygons)
    if GOAL: thin(obs,m)
    q=cam(c,t,lens,roll); q.data.clip_end=2e7; q.data.clip_start=1.; s=bpy.context.scene; f=os.path.join(OUT,('clay-' if PLAIN else '')+name)
    if CROP: s.render.use_border=s.render.use_crop_to_border=True; s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=CROP
    s.render.filepath=f+'.png'; bpy.ops.render.render(write_still=True); develop(f+'.png',f+'.jpg')
def far(c,t,key,col,phi,delta,look): # the sky and the near world
    if PLAIN: world((.45,.55,.7),.035)
    else: sky(col,.22); world_at(c,t,key,phi,delta,alt=.10,**look)
def wound(b,H,x,a,s,k=1.): p=H(x,a,-.5*k); n=skin_n(H,x,a); guts(b,p,n,s,int(s*10),34); spray(b,p+n*k,n+[-.7,0,0],5*s,160,int(s*7),.25,.05*s); cords(b,p+rs(3).normal(size=(5,3))*s*.4,p+n*s*.8+rs(4).normal(size=(5,3))*s*.6,.03*s,5,'cord',.3)
def a1(w,h,spp):
    b=Bag(); begin(w,h,spp); c,t,L=(158,-146,-40),(14,2,-5),39; key=camkey(c,t,(-.60,-.50,.62)); sun(key,9.,(1,.92,.80),.006); bodyA(b)
    v=Bag(); victim(v); v.move(np.dot(Rz(-.9),Rx(.25)),at(c,t,L,-.42,-.50,1150)); b.join(v); wound(b,HA,-24,1.15,4.2); wound(b,HA,-23,1.75,3.)
    far(c,t,key,(.055,.075,.10),-64,9,SAND); finish('a1',b,lambda:all_mats(1.,.42),c,t,L,-.12)
def b1(w,h,spp):
    b=Bag(); begin(w,h,spp); c,t,L=(350,-430,-125),(24,10,-30),42; key=camkey(c,t,(.80,-.48,-.10)); sun(key,9.,(1,.94,.86),.006); bodyB(b); wound(b,HB,13,1.05,3.6); wound(b,HB,12,1.45,2.6)
    b.move(np.eye(3)*2.4,0); v=Bag(); victim(v); v.move(np.dot(Rz(-.25),Rx(.15)),np.array([150,-60,-108])); b.join(v)
    far(c,t,key,(.030,.060,.085),-105,4,COLD); finish('b1',b,lambda:all_mats(2.2,.42),c,t,L,.10)
def feast(b): # what hangs in the open mouth of the hand: wet strings, blood, torn plates, and three people for the scale
    r=rs(21); M=np.array([ROOT+15,0,0]); g=np.linspace(0,TAU,26,endpoint=False)+r.normal(0,.12,26); e=np.stack([0*g,np.sin(g),np.cos(g)],1); A=M+e*10.6+[1.5,0,0]; B=M+e[(np.arange(26)+r.randint(2,6,26))%26]*r.uniform(7,9.5,26)[:,None]+np.stack([r.uniform(-7,1,26),0*g,0*g],1); cords(b,A,B,.17,2,'cord',.06); [man(b,np.array(p,float),rnd(rs(j+3))) for j,p in enumerate(((ROOT+27,-4,3.5),(ROOT+34,-9,-3),(ROOT+24,3,-5)))]
    spray(b,M+[-3,0,-4],(1,-.25,-.35),50,350,3,.30,.40)
    r=rs(8)
    for i in range(16): p=M+np.array([r.uniform(-9,1),0,0])+e[i*7%26]*r.uniform(5.5,9.); box_(b,'hull' if i%3 else 'steel',p,np.array([r.uniform(1,4.5),r.uniform(1,3),.18]),rnd(r))
def a2(w,h,spp):
    b=Bag(); begin(w,h,spp); c,t,L=(104,-50,-26),(20,1,2),32; key=camkey(c,t,(-.66,-.34,.60)); sun(key,9.,(1,.92,.80),.006); arms=[spread(i,1.02+.22*rs(i).rand(),92,-1.2-.5*rs(i+9).rand(),.8,2) for i in range(8)]; bodyA(b,arms)
    if not ALONE: feast(b)
    far(c,t,key,(.055,.075,.10),200,14,SAND); finish('a2',b,lambda:all_mats(.8,.42,.62),c,t,L)
def b2(w,h,spp):
    b=Bag(); begin(w,h,spp); bodyB(b,1.); b.move(np.eye(3)*2.4,0); c,t,L=(345,-125,-205),(66,-10,-34),31; key=camkey(c,t,(.52,.52,.62)); sun(key,9.,(1,.94,.86),.006)
    v=Bag(); victim(v); v.move(np.dot(Rz(np.pi*.96),np.dot(Ry(-.35),Rx(-.3))),at(c,t,L,.30,-.60,285)); b.join(v)
    far(c,t,key,(.030,.060,.085),-35,13,COLD); finish('b2',b,lambda:all_mats(2.0,.42,.62),c,t,L)
def lights(P,n,e,seed=0,c=(1,.70,.42)): # real light in some of the open rooms
    P=np.asarray(P); r=rs(seed)
    for p in P[r.permutation(len(P))[:n]]: point(p-[0,0,.8],e*r.uniform(.5,1.4),c,.25)
def a3(w,h,spp):
    b=Bag(); begin(w,h,spp); c,t,L=(92,-122,38),(18,-46,0),36; key=camkey(c,t,(-.74,-.36,.56)); sun(key,9.,(1,.92,.80),.006); M,lamps=huntA(b); shards(b,(32,-49,0),(16,-40,6),260,9,3,(.2,3.2)); spray(b,(28,-46,0),(.3,-.8,.2),30,260,9,.3,.4); lights(lamps,18,420)
    far(c,t,key,(.055,.075,.10),-110,17,SAND); finish('a3',b,lambda:all_mats(.9,.5,.7,[((30,-45,0),26.),((-6,-47,3),16.)]),c,t,L)
def facing(d,up): d=unit(np.array(d,float)); y=unit(np.cross(up,d)); return np.stack([d,y,np.cross(d,y)],1) # turns the local x axis to d
def huntB(b):
    from scipy.spatial import cKDTree
    K=2.4; v=Victim(); xb=-31.; o=np.array([-xb,0,0]); jaw=lambda i,s,o_:ribB(i,s,o_,.10+1.30*sm(5,11,i)**1.3+.07*np.sin(i*2.1+s)); a=Bag(); bodyB(a,1.,jaw,tongue=False); a.move(np.eye(3)*K,0)
    R1,t1=np.dot(Rz(np.pi+.05),np.dot(Ry(.10),Rx(.12))),np.array([92,0,-30.]); R2,t2=facing((.34,-.86,-.10),(-.42,.10,.9)),np.array([148,-4,-76.]); C=[]; W=[]
    for s in (1,-1):
        for i in range(12): q=jaw(i,s,1.)[0]*K; u=np.linspace(0,1,len(q)); C.append(q); W.append((4.3*(.02+.98*(1-u**1.75)))*K*.80+1.2)
    T=cKDTree(np.concatenate(C)); W=np.concatenate(W)
    def holes(R,t): return lambda P:(lambda dj:(dj[0]-W[dj[1]]).reshape(P.shape[:-1])+1.5*noise(P,.28,3))(T.query((np.dot(P.reshape(-1,3)+o,R.T)+t)))
    g=lambda P:P[...,0]-xb+3.4*noise(P*[0,1,1],.10,3)+1.5*noise(P,.45,2); h1,h2=holes(R1,t1),holes(R2,t2); G1=lambda P:np.minimum(g(P),h1(P)); G2=lambda P:np.minimum(-g(P)-3.,h2(P)); LL=[]
    for G,R,t,box,sd in ((G1,R1,t1,(xb-6,xb+20,-40,40),4),(G2,R2,t2,(xb-26,xb+4,-40,40),9)):
        q=Bag(); v.cut(q,G,0,1.2,3.4); l=v.rooms(q,G,box,15.,.65,seed=sd,lit=.42); q.move(np.eye(3),o); q.move(R,t); a.join(q); LL.append(np.dot(np.array(l)+o,R.T)+t)
    for i,(y,z) in enumerate(((-14,4),(10,6),(1,-4))): feeler(a,[(-20,y*.6,-10),(40,y*1.5,-20+z),(96,y*1.7,-30+z*1.4),(116,y,-46+z*2),(136-3*i,y-8,-62+z),(147,y*1.4-4,-74+z),(150,y*1.5+8,-77+z)],2.6-.4*i,.3,i)
    r=rs(6); A=LL[0][r.permutation(len(LL[0]))[:7]]; B=LL[1][r.permutation(len(LL[1]))[:7]]; cords(a,A,B,.75,7,'cord',.05); shards(a,(122,-14,-52),(20,-50,-50),200,24,5,(.3,6.)); spray(a,(100,-18,-34),(.6,-.5,-.7),70,420,4,.35,.8); r=rs(3)
    for p in r.normal(size=(12,3))*[15,18,10]+[134,-20,-60]: man(a,p,rnd(r))
    b.join(a); return LL
def b3(w,h,spp):
    b=Bag(); begin(w,h,spp); LL=huntB(b); c,t,L=(275,-170,-125),(92,4,-40),34; key=camkey(c,t,(-.55,-.12,.80)); sun(key,9.,(1,.94,.86),.006)
    for l in LL: lights(l,20,2300,1)
    far(c,t,key,(.030,.060,.085),-130,21,COLD); finish('b3',b,lambda:all_mats(2.0,.5,.7,[((92,0,-30),46.),((148,-4,-76),30.)]),c,t,L)
PANELS=dict(a1=a1,a2=a2,a3=a3,b1=b1,b2=b2,b3=b3)
