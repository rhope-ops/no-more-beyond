"""Hair, brows and beard as strands, and the coat under them. Each strand is a thin flat ribbon that lies along the head."""
import bpy,numpy as np,mathutils,source as mh,body,view,cloth,head
from body import B
from cloth import sm
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def ribbons(name,path,width,C,nrm):
    """path (n,k,3), width (n,k), C (n,3) or (n,k,3), nrm (n,k,3): the outward side"""
    n,k,_=path.shape;t=unit(np.gradient(path,axis=1));s=unit(np.cross(t,nrm))*width[...,None]*.5;P=np.stack([path-s,path+s],2).reshape(-1,3);i=np.arange(n*k).reshape(n,k)*2;a=i[:,:-1].ravel();b=i[:,1:].ravel();F=np.stack([a,a+1,b+1,b],1)
    me=bpy.data.meshes.new(name);me.vertices.add(len(P));put=view.tob(P).astype(np.float32).ravel();me.vertices.foreach_set('co',put);me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32));me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(len(F),dtype=np.int32)*4);me.update(calc_edges=True);me.shade_smooth();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    if C.ndim==2:C=np.repeat(C[:,None],k,1)
    head.color(o,np.repeat(C.reshape(-1,3),2,0));return o
class Near:
    def __init__(s,P,N):
        s.P,s.N=P,N;s.k=mathutils.kdtree.KDTree(len(P));[s.k.insert(p,i) for i,p in enumerate(P)];s.k.balance()
    def __call__(s,X):return np.array([s.k.find(x)[1] for x in X])
def brows(K,near,rng):
    L=K.look;O=[]
    for z in(-1,1):
        n=int(330*L.get('brow',1));u=rng.random(n)**.9;e=K.eye;zz=.0125+.044*u;yy=e[1]+.0165+L.get('browup',0)*.003+.0075*np.sin(np.clip(u*1.25,0,1)*np.pi*.62)-.010*np.clip(u-.62,0,1)**1.3/.38**1.3*.8;w=.0058*(1-.72*u**1.7)*L.get('browwide',1);yy=yy+(rng.random(n)-.5)*w
        X=np.stack([np.full(n,e[0]+.03),yy,z*zz],1);r=near.P[near(X)];
        for _ in range(3): # the nearest skin at the same height and side
            r=near.P[near(np.stack([r[:,0]*0+r[:,0],yy,z*zz],1))]
        d=unit(np.stack([np.full(n,-.12),(.75-1.05*u**.55)+.3*(rng.random(n)-.5),z*(.62+.7*u)],1));ln=(.0062+.0035*rng.random(n))*(1-.35*u);k=4;path=np.stack([r+d*(ln*j/(k-1))[:,None] for j in range(k)],1).reshape(-1,3);i=near(path);path=near.P[i]*.0+path;nn=near.N[i];h=((path-near.P[i])*nn).sum(1);path=path-nn*(h-.0005)[:,None];nn=nn.reshape(n,k,3)
        c=np.array(L['hair'])*L.get('browdark',.8)+np.array(L['skin'])*.10;O.append(ribbons('brow',path.reshape(n,k,3),np.linspace(1,.35,k)[None]*(.00030+.00016*rng.random(n))[:,None],c*(.7+.7*rng.random((n,1))),nn))
    return O
def flow(K,P,style):
    """the way the hair is combed at P"""
    c=K.c;q=P-c;z=np.abs(q[:,2:3]);sgn=np.sign(q[:,2:3]);up=q[:,1:2]
    if style=='back':d=np.array([-1,.0,0])+np.array([0,-.9,0])*sm(.05,-.03,up)
    elif style=='crop':d=np.array([.8,-.15,.25])*sm(.03,.075,up)+np.array([-.35,-1,0])*sm(.075,.02,up)
    elif style=='part':
        pz=.028;a=np.where(P[:,2:3]<pz,-1.,1.);d=np.array([-.35,0,1.])*np.array([1,1,1])*np.concatenate([np.ones_like(a),np.ones_like(a),a],1)*sm(.0,.05,up)+np.array([-.45,-1,0])*sm(.06,.0,up)
    elif style=='tied':
        kn=c+np.array([-.088,.022,0]);d=unit(kn-P)
    else:d=np.array([-.3,-.6,0])+0*P
    return d*np.ones_like(P)
def coat(K,near,P):
    """thickness of the hair at points of the skin"""
    L=K.look;h=K.line(P);q=P-K.c;up=q[:,1];t=L.get('len',.02);st=L['style'];top=sm(.0,.07,up)
    T=t*(L.get('side',.45)+(1-L.get('side',.45))*top)*sm(-.004,L.get('ramp',.03),h)
    if st=='part':T*=1-.45*np.exp(-((P[:,2]-.028)/.006)**2)*sm(.03,.06,up)*sm(-.05,.0,q[:,0])
    if st=='curly':T*=.82+.3*head.fbm(P,42,2,7)
    return np.maximum(T,0)
def make(K,near,rng):
    """gives (strands as objects, points of the coat as an object of its own)"""
    L=K.look;st=L['style'];keep=(K.line(near.P)>.0)&(K.A_head>.5)&(K.A_ear<.6);ids=np.nonzero(keep)[0];n=L.get('n',9000);pr=.05+.95*sm(0,L.get('soft',.013),K.line(near.P[ids]));i=rng.choice(ids,n,p=pr/pr.sum());r=near.P[i];k=7;path=[r];ln=L.get('strand',.05)*(.55+.6*rng.random(n));hh=.25+.75*rng.random(n)**.6;p=r;wob=unit(rng.normal(size=(n,3)));cl=near.N[i]
    base=coat(K,near,r)
    for j in range(1,k):
        q=near(p);N=near.N[q];d=flow(K,p,st)
        if st=='curly':d=d*.3+1.3*np.stack([head.noise3(p,75,s) for s in(1,2,3)],1)
        d=d-N*(d*N).sum(1,keepdims=True);d=unit(d)+.16*wob*(L.get('wild',1));p=p+unit(d)*(ln/(k-1))[:,None];q=near(p);s0=near.P[q];N=near.N[q];H=coat(K,near,s0)*hh*sm(0,.5,j/(k-1))+.0008+(0 if st!='curly' else .003*np.sin(j*1.9+hh*20));p=p+N*((H-((p-s0)*N).sum(1)))[:,None];path.append(p)
    path=np.stack(path,1);q=near(path.reshape(-1,3));N=near.N[q].reshape(n,k,3);w=np.interp(np.arange(k),[0,1,k-2,k-1],[.6,1,1,.25])[None]*(L.get('thick',.0011)*(.6+.8*rng.random(n)))[:,None]
    g=L.get('grey',0);c=np.array(L['hair'])*(.62+.85*rng.random((n,1)))*(1+.25*head.noise3(r,60,8)[:,None]);wh=rng.random((n,1))<g*(1+.8*sm(.02,-.03,(r-K.c)[:,1:2]));c=np.where(wh,np.array([.42,.40,.37])*(.7+.5*rng.random((n,1))),c);C=c[:,None]*np.linspace(.55,1.1,k)[None,:,None]
    O=[ribbons('hair',path,w,C,N)]
    if st=='tied':O+=knot(K,rng,L)
    return O
def knot(K,rng,L):
    c=K.c+np.array([-.105,.026,0]);R=L.get('knot',.03);n=2600;k=8;a=rng.random(n)*6.283;b=rng.normal(size=n)*.5;path=[]
    for j in range(k):
        t=a+1.9*j/(k-1);rr=R*(1+.05*np.sin(b*9+t*2));path.append(c+np.stack([-.35*R+np.sin(b)*R*.72,np.sin(t)*np.cos(b*.9)*rr,np.cos(t)*np.cos(b*.9)*rr],1))
    path=np.stack(path,1);N=unit(path-c);cc=np.array(L['hair'])*(.6+.8*rng.random((n,1)));return [ribbons('knot',path,np.full((n,k),.0014),cc,N)]
def iris(L,a,an):
    """colour of the eye at the angle a (degrees) from its middle and an round it"""
    c=np.array(L.get('iris',(.10,.055,.025)));f=head.noise3(np.stack([np.cos(an)*3,np.sin(an)*3,a*.05],1),2.3,1);C=np.array([.42,.365,.335])*(1-.10*sm(30,60,a))[:,None];R=L.get('irisr',31);ir=c*(1.05+.55*f)[:,None]*(.75+.8*sm(9,24,a))[:,None];C=C+(ir-C)*sm(R+1.5,R-1.5,a)[:,None];C=C*(1-.72*np.exp(-((a-R+1.3)/2.2)**2))[:,None];C=C*sm(9.6,12.,a)[:,None]+.003
    return C*(1-.62*sm(16,36,a*np.clip(np.sin(an),0,1)))[:,None] # the shade of the upper lid
def eyes(K):
    O=[]
    for s in 'lr':
        o,_=view.mesh('eye',K.Q,mh.G[f'helper-{s}-eye']);cloth.sel(o);md=o.modifiers.new('s','SUBSURF');md.levels=4;bpy.ops.object.modifier_apply(modifier='s');P=cloth.pos(o);c=(P.max(0)+P.min(0))/2;R=np.linalg.norm(P-c,axis=1);a=np.degrees(np.arccos(np.clip(((P-c)/R[:,None])[:,0],-1,1)));head.color(o,iris(K.look,a,np.arctan2(P[:,1]-c[1],P[:,2]-c[2])));O.append(o)
    return O
