"""The victim of the Reach studies: a real game hull with a bite, torn edges, decks, walls and lamps behind it, people in suits, and feelers."""
from geo import *; from look import *
from mathutils.bvhtree import BVHTree
def split(T,near,h,I=None): # cuts triangles near the bite into small ones
    done=[]; ids=[]; I=np.arange(len(T)) if I is None else I
    for _ in range(9):
        e=np.linalg.norm(T-np.roll(T,-1,1),axis=2); k=(e.max(1)>h)&near(T); done.append(T[~k]); ids.append(I[~k]); T=T[k]; e=e[k]; I=I[k]
        if not len(T): break
        a=e.argmax(1); r=np.arange(len(T)); A,B,C=T[r,a],T[r,(a+1)%3],T[r,(a+2)%3]; M=(A+B)/2; T=np.concatenate([np.stack([A,M,C],1),np.stack([M,B,C],1)]); I=np.concatenate([I,I])
    return np.concatenate(done+[T]),np.concatenate(ids+[I])
class Victim:
    def __init__(s):
        P,C,M=game('exu-ship1'); s.T=P.reshape(-1,3,3).astype(float); s.C=C.reshape(-1,3,3)[:,0]; s.M=M.reshape(-1,3,4)[:,0]; s.bvh=BVHTree.FromPolygons(P.tolist(),np.arange(len(P)).reshape(-1,3).tolist())
    def z(s,x,y,up=1): # height of the skin, None beside the ship
        h=s.bvh.ray_cast(Vector((x,y,60*up)),Vector((0,0,-up)),120); return h[0].z if h[0] is not None else None
    def heights(s,X,Y): return np.array([[[(s.z(x,y,1) or 0),(s.z(x,y,-1) or 0)] for y in Y] for x in X])
    def cut(s,b,g,reach,h=.9,peel=2.6,seed=1,hollow=16.): # g(P): distance to the edge of the bite, below 0 is gone
        near=lambda T:(np.abs(g(T.mean(1)))<np.linalg.norm(T-np.roll(T,-1,1),axis=2).max(1)+peel+1)
        T,I=split(s.T,near,h); K=g(T.mean(1))>0; T=T[K]; I=I[K]; q=T.mean(1); K=np.ones(len(T),bool); n=np.nonzero(g(q)<hollow)[0]
        for j in n: t,u=s.z(q[j,0],q[j,1],1),s.z(q[j,0],q[j,1],-1); K[j]=t is None or u is None or q[j,2]>t-1.6 or q[j,2]<u+1.6 # solids of the game model inside the skin would fill the rooms
        T=T[K]; I=I[K]; col=np.where(s.M[I][:,2:3]>.5,-1.,s.C[I]); col=np.repeat(col[:,None],3,1).reshape(-1,3); P=T.reshape(-1,3); d=np.clip(peel-g(P),0,peel); out=np.where(P[:,2]>0,1.,-1.); P=P.copy(); P[:,2]+=out*d**2*.13*(1+.8*noise(P*[1,1,0],.35)); F=np.arange(len(P)).reshape(-1,3); b.add('shell',P,np.concatenate([F,F[:,2:]],1),col)
    def rooms(s,b,g,box,deep=13.,c=.6,hd=3.2,seed=4,lit=.72): # decks, walls and lamps, only near the bite and inside the skin
        r=rs(seed); x0,x1,y0,y1=box; X=np.arange(x0,x1,c); Y=np.arange(y0,y1,c); Z=s.heights(X+c/2,Y+c/2); top,bot=Z[...,0]-1.1,Z[...,1]+1.1; ok=(top-bot)>2.2
        def cells(m,O,U,V,keep): # O: corners [n,3]
            O=O[keep]; 
            if len(O): q=np.stack([O,O+U,O+U+V,O+V],1); b.add(m,q,np.arange(len(q)*4).reshape(-1,4))
        XX,YY=np.meshgrid(X,Y,indexing='ij'); ix=np.arange(x0+2,x1,1.)
        def inside(P): i=np.clip(((P[:,0]-x0)/c).astype(int),0,len(X)-1); j=np.clip(((P[:,1]-y0)/c).astype(int),0,len(Y)-1); return ok[i,j]&(P[:,2]<top[i,j])&(P[:,2]>bot[i,j])
        lamps=[]
        for z in np.arange(-4*hd,4*hd+.1,hd):
            for dz,m in ((0,'deck'),(-.35,'deck')): O=np.stack([XX.ravel(),YY.ravel(),np.full(XX.size,z+dz)],1); q=g(O+[c/2,c/2,0]); cells(m,O,np.array([c,0,0]),np.array([0,c,0]),(q>.2+(1.3+.9*np.sin(z*2.1))*(1+noise(O,.16)))&(q<deep)&inside(O+[c/2,c/2,0]))
            K=np.arange(0,hd-.35,c); wx=x0+np.cumsum(r.uniform(4,10,40)); wy=y0+np.cumsum(r.choice([2.6,6.5,8.5],30))
            for w in wx[wx<x1]: O=np.array([[w,y,z+k] for y in Y for k in K]); q=g(O); door=(np.abs((O[:,1]-y0)%9-4)<.7)&(O[:,2]-z<2.2); cells('deck',O,np.array([0,c,0]),np.array([0,0,min(c,hd)]),(q>1.2+1.2*noise(O,.16))&(q<deep)&inside(O)&~door)
            for w in wy[wy<y1]: O=np.array([[x,w,z+k] for x in X for k in K]); q=g(O); door=(np.abs((O[:,0]-x0)%7.5-3)<.7)&(O[:,2]-z<2.2); cells('deck',O,np.array([c,0,0]),np.array([0,0,c]),(q>1.2+1.2*noise(O,.16))&(q<deep)&inside(O)&~door)
            for w in np.arange(x0+2,x1,3.1):
                for y in np.arange(y0+1.5,y1,4.2):
                    if r.rand()>lit: continue
                    p=np.array([[w,y,z+hd-.55]]); q=g(p)[0]
                    if .8<q<deep and inside(p)[0]: lamps.append(p[0])
        for p in lamps: b.add('glow' if r.rand()<.8 else 'glow2',p+np.array([[0,0,0],[.22,0,0],[.22,1.7,0],[0,1.7,0]]),[[0,1,2,3]])
        # things in the rooms
        for _ in range(420):
            p=np.array([r.uniform(x0,x1),r.uniform(y0,y1),hd*r.randint(-3,4)]); q=g(p[None])[0]
            if .8<q<deep and inside(p[None]+[0,0,1])[0]: box_(b,'steel',p+[0,0,.5],r.uniform(.4,1.6,3)*[1,1,.7])
        return lamps
def box_(b,m,c,s,R=None):
    q=np.array([[x,y,z] for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)])*s; q=q if R is None else np.dot(q,R.T); b.add(m,q+c,[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])
def rnd(r): a=unit(r.normal(size=3)); u=unit(np.cross(a,[.1,.3,1])); return np.stack([a,u,np.cross(a,u)])
def man(b,p,R,pose=0,m='man'): # a person in a suit, 1.9 m, simple limbs
    r=rs(int(abs(p[0]*31+p[1]*17))%9999); t=lambda A,q:tube(b,m,np.dot(np.array(A,float),R)+p,q,8,D=(.3,.2,1))
    t([[0,0,-.25],[0,0,0],[.03,0,.3],[0,0,.42]],[.15,.17,.21,.12]); t([[0,0,.42],[0,0,.5],[0,0,.68],[0,0,.78]],[.06,.15,.17,.05]); t([[-.24,0,-.1],[-.27,0,.1],[-.24,0,.38]],[.1,.17,.13])
    for s in(1,-1):
        k=r.uniform(-.5,.6,4); t([[0,.18*s,.34],[k[0]*.3,.36*s,.12],[.2+k[1]*.3,.42*s,-.1+k[1]*.3]],[.08,.075,.06]); t([[0,.09*s,-.22],[.1+k[2]*.3,.13*s,-.6],[-.05+k[2]*.2+k[3]*.3,.14*s,-1.0]],[.11,.09,.08])
def debris(b,o,d,n,spread_,seed,size=(.2,2.2)):
    r=rs(seed)
    for _ in range(n): t=r.rand()**1.5; p=np.array(o)+np.array(d)*t*r.uniform(.4,1.2)+r.normal(size=3)*spread_*(.25+t); s=size[0]+(size[1]-size[0])*r.rand()**4; box_(b,'hull' if r.rand()<.6 else 'steel',p,s*np.array([1,r.uniform(.3,1),r.uniform(.05,.3)]),rnd(r))
def rot(u,up=(0,0,1)): u=unit(np.array(u,float)); y=unit(np.cross(up,u)); return np.stack([u,y,np.cross(u,y)],1) # local x -> u
def feeler(b,C,r0,r1=.12,seed=0,m='flesh'): C=curve(C,120); t=np.linspace(0,1,120); tube(b,m,C,(r0+(r1-r0)*t**.7)*(1+.12*np.sin(t*70)),12,wr=.18,f=1.2)
