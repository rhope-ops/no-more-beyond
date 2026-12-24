"""out/NAME.npz -> human-body-N.js: three levels as whole numbers, two pictures as WebP, packed"""
import json,zlib,base64,io,numpy as np,cast
from PIL import Image,ImageDraw
def fill(a,hit):
    """empty places take the colour of their neighbours, so that small versions of the picture have no dark edges"""
    if a.shape[0]<=2:return np.where(hit[...,None],a,a[hit].mean(0) if hit.any() else .5)
    h=a.shape[0]//2;w=hit.astype(float)[...,None];g=lambda x:x.reshape(h,2,h,2,-1).sum((1,3));s=g(a*w);n=g(w);m=fill(s/np.maximum(n,1e-9),n[...,0]>0);return np.where(hit[...,None],a,m.repeat(2,0).repeat(2,1))
def facing(d):
    """the outward direction at each point of the mesh, the same for all points at one place"""
    P,T=d['P0'],d['T0'];_,at=np.unique(np.round(P*20000).astype(int),axis=0,return_inverse=True);at=at.ravel();n=np.zeros((at.max()+1,3));f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for j in range(3):np.add.at(n,at[T[:,j]],f)
    return (n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12))[at]
def places(d,mat,x0,y0,size,V=None):
    """the place on the body of each point of a part of the picture, and where there is one"""
    P,U,T=d['P0'] if V is None else V,d['UV0']*1024-[x0,y0]-.5,d['T0'];T=T[np.isin(d['mat0'][T[:,0]],mat)];out=np.zeros((size,size,3),np.float32);hit=np.zeros((size,size),bool)
    for t in T:
        a,b,c=U[t];lo=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)).astype(int),0);hi=np.minimum(np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+1,size)
        if (hi<=lo).any():continue
        x,y=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1]));q=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(q)<1e-9:continue
        v=((x-a[0])*(c[1]-a[1])-(c[0]-a[0])*(y-a[1]))/q;w=((b[0]-a[0])*(y-a[1])-(x-a[0])*(b[1]-a[1]))/q;i=(v>-.05)&(w>-.05)&(v+w<1.05);out[y[i],x[i]]=P[t[0]]+v[i][:,None]*(P[t[1]]-P[t[0]])+w[i][:,None]*(P[t[2]]-P[t[0]]);hit[y[i],x[i]]=1
    return out,hit
ARMS=(14,40) # the bones uarmL and uarmR (body.py)
def rim(P,T,m,H):
    """the points of the edge of the lids"""
    k=[tuple(p) for p in np.round(P*20000).astype(int)];E={}
    for t in T[m[T[:,0]]==0]:
        for a,b in((0,1),(1,2),(2,0)):e=tuple(sorted((k[t[a]],k[t[b]])));E[e]=E.get(e,0)+1
    R=[]
    for (a,b),n in E.items():
        a,b=np.array(a)/20000,np.array(b)/20000
        if n==1 and min(np.linalg.norm((a+b)/2-H[i]) for i in(7,8))<.022:R+=[a+(b-a)*j/5 for j in range(5)]
    return np.array(R)
def close(P,uv,T,m):
    """closes holes of three sides in the skin: the inner corners of the eyes"""
    k=[tuple(p) for p in np.round(P*20000).astype(int)];E={}
    for t in T[m[T[:,0]]==0]:
        for a,b in((0,1),(1,2),(2,0)):E.setdefault(tuple(sorted((k[t[a]],k[t[b]]))),[]).append((t[a],t[b]))
    E={e:v[0] for e,v in E.items() if len(v)==1 and e[0]!=e[1]};N={}
    for a,b in E:N.setdefault(a,set()).add(b);N.setdefault(b,set()).add(a)
    new=[];done=set()
    for (a,b),(i,j) in E.items():
        for c in N[a]&N[b]:
            s=frozenset((a,b,c))
            if s in done or max(np.linalg.norm(np.subtract(x,y)) for x,y in((a,b),(b,c),(c,a)))>.02*20000:continue
            done.add(s);h=[x for e in(tuple(sorted((a,c))),tuple(sorted((b,c)))) for x in E[e] if k[x]==c];h=min(h,key=lambda x:np.linalg.norm(uv[x]-uv[i]));new.append((j,i,h))
    return (np.concatenate([T,np.array(new,dtype=T.dtype)]) if new else T)
def min_eye(P,H):
    return np.minimum(*[np.linalg.norm(P-H[i]-[.008,0,0],axis=-1) for i in(7,8)]) # the bones eyeL and eyeR (body.py)
def under(d,c,cov):
    """the skin takes the colour of the hair in a soft band at the hairline, so that the edge of the hair is no cut line"""
    hp,ho=places(d,[4],512,256,256);ho&=cov[256:512,512:768]>.5;sp,so=places(d,[0],0,0,512)
    if not ho.any():return c
    A=hp[ho];hc=c[256:512,512:768][ho];S=sp[so];near=np.full(len(S),9.);col=np.median(hc,0)*.95;pick=np.random.default_rng(1).permutation(len(A))[:6000];A=A[pick]
    for i in range(0,len(S),4000):
        near[i:i+4000]=np.sqrt(((S[i:i+4000,None]-A[None])**2).sum(2).min(1))
    g=np.random.default_rng(2).random(len(S));w=np.exp(-(np.maximum(near-.004,0)/(.0045+.004*g))**1.6)[:,None]*.94;f=c[:512,:512];f[so]=f[so]*(1-w)+col*w;return c
def pack(n,px=1024,q=(84,84)):
    d=np.load(f'out/{n}.npz',allow_pickle=True);bl=[];lv=[]
    for l in range(3):
        P,uv,b,w,T,m=(d[f'{k}{l}'] for k in('P','UV','bone','share','T','mat'));T=close(P,uv,T,m);q16=np.clip(np.round((P+[1.2,.2,1.2])/2.4*65535),0,65535).astype(np.uint32);u16=np.clip(np.round(uv*65535),0,65535).astype(np.uint32)
        w=w[:,:3]/w[:,:3].sum(1,keepdims=True);w8=np.round(w*255).astype(np.uint32);b=b[:,:3].astype(np.uint32)
        V=np.stack([q16[:,0]|q16[:,1]<<16,q16[:,2]|w8[:,1]<<16|m.astype(np.uint32)<<24,u16[:,0]|u16[:,1]<<16,b[:,0]|b[:,1]<<8|b[:,2]<<16|w8[:,0]<<24],1).astype('<u4')
        # neighbours first: smaller file and pieces that lie together
        T=T.astype('<u2');lv.append([len(V),len(T)]);bl+=[V.T.tobytes(),T.tobytes()]
    H=np.asarray(d['H'],dtype='<f4').tobytes();z=zlib.compress(b''.join(bl)+H,9)
    ao=np.clip(d['ao'][...,:1].astype(float),0,1);c=np.clip(d['col'][...,:3].astype(float),0,1);bad=c.max(-1)<.012;bad[512:]=bad[:,512:]=0 # corners of the eyes that the bake did not reach
    part=np.full(c.shape[:2]+(1,),.40);part[:512,:512]=.2;raw=c.max(-1);H=d['H'];cp,co=places(d,[1,2],0,0,1024);pit=co&(np.minimum(*[np.linalg.norm((cp-H[i]-[0,-.09,0])*[1,.8,1],axis=-1) for i in ARMS])<.16);ao=np.where(pit[...,None],np.maximum(ao,.6),ao);c=c*(1-part+part*ao)
    if cast.CAST[n]['wear']['kind']=='over':ts,to=places(d,[2],0,0,1024);c[to&pit]*=.4 # what shows of the shirt under an open jacket at the armpit is in the shade
    sp,so=places(d,[0],0,0,512);H=d['H'];eye=min_eye(sp,H);c[:512,:512]*=1+(.45*np.exp(-(eye/.021)**2)*so)[...,None] # round the eyes: less shade, or they look like holes
    usual=np.median(raw[co]);bad|=pit&((raw<usual*.6)|(raw>usual*1.5)) # the armpits: there the bake sees the inner side of the cloth
    R=rim(d['P0'],d['T0'],d['mat0'],H);i=np.nonzero(so&(eye<.026));D=np.sqrt(((sp[i][:,None]-R[None])**2).sum(2).min(1));high=np.minimum(sp[i][:,1]-min(H[7][1],H[8][1])+.004,.006).clip(0)/.006;c[i]*=(1-(.35+.45*high)*np.exp(-(D/.0021)**2))[:,None] # the lashes: without this line an eye is lost at a distance
    c[:77,143:441]*=.4;c[:68,455:512]*=.4 # the inner side of the lips, of the nose and of the mouth
    c=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
    y0,y1,x0,x1=256,512,512,768;cov=np.ones(c.shape[:2]);cov[y0:y1,x0:x1]=np.clip(d['cov'][y0:y1,x0:x1,0]*(d['cov'][y0:y1,x0:x1,3]>0),0,1)
    N=d['nrm'][...,:3].astype(float)*2-1;N=np.stack([-N[...,1],N[...,2],-N[...,0]],-1)*.5+.5 # Blender -> page
    gn,go=places(d,[1,2],0,0,1024,facing(d));tn=N*2-1;wrong=go&((tn*gn).sum(-1)<.15);N[wrong]=gn[wrong]*.5+.5 # a fold of the fine cloth: the bake saw its inner side, and light would come from within
    h=N[y0:y1,x0:x1]*2-1;ok=(d['nrm'][y0:y1,x0:x1,3]>.1)[...,None]*1. # the hair follows the round of the head more than each single strand
    def blur(a,r):
        for ax in(0,1):c0=np.cumsum(np.concatenate([np.zeros_like(a.take([0],ax)),a],ax),ax);n0=a.shape[ax];lo=np.clip(np.arange(n0)-r,0,n0);hi=np.clip(np.arange(n0)+r+1,0,n0);a=c0.take(hi,ax)-c0.take(lo,ax)
        return a
    m=blur(h*ok,9)/np.maximum(blur(ok,9),1);m/=np.maximum(np.linalg.norm(m,axis=-1,keepdims=True),1e-6);h=h*.6+m*.75;N[y0:y1,x0:x1]=h/np.maximum(np.linalg.norm(h,axis=-1,keepdims=True),1e-6)*.5+.5
    hc=c[y0:y1,x0:x1];cm=blur(hc*ok,12)/np.maximum(blur(ok,12),1);c[y0:y1,x0:x1]=cm*.3+hc*.7
    hit=(d['col'][...,3]>.1)&~bad;hit[y0:y1,x0:x1]=cov[y0:y1,x0:x1]>.6;c,N=fill(c,hit),fill(N,hit)
    def web(a,q,size):
        im=Image.fromarray((np.clip(a[::-1],0,1)*255+.5).astype(np.uint8));im=im.resize((size,size),Image.LANCZOS) if size!=1024 else im;f=io.BytesIO();im.save(f,'WEBP',quality=q,method=6);return f.getvalue()
    k5=np.exp(-.5*(np.arange(-11,12)/3.6)**2);k5/=k5.sum();soft=lambda h:np.apply_along_axis(lambda v:np.convolve(v,k5,'same'),1,np.apply_along_axis(lambda v:np.convolve(v,k5,'same'),0,h));im=Image.new('L',(1024,1024));dr=ImageDraw.Draw(im);[dr.polygon([tuple(p) for p in d['UV0'][t]*1024-.5],fill=1) for t in d['T0'] if d['mat0'][t[0]]==4];on=np.asarray(im)[y0:y1,x0:x1]*1.;cov[y0:y1,x0:x1]=np.clip(soft(cov[y0:y1,x0:x1]*on)/np.maximum(soft(on),1e-3),0,1) # a seam of the unfolding is no edge of the hair
    c=under(d,c,cov)
    hair=Image.fromarray((np.clip(cov[y0:y1,x0:x1][::-1],0,1)*255).astype(np.uint8));f=io.BytesIO();hair.save(f,'WEBP',quality=80)
    r=dict(lv=lv,bin=base64.b64encode(z).decode(),col=base64.b64encode(web(c,q[0],px)).decode(),nrm=base64.b64encode(web(N,q[1],px//2 if px>512 else px)).decode(),hair=base64.b64encode(f.getvalue()).decode(),m={k:round(float(v),5) for k,v in d['meas']})
    print(n,lv,{k:len(v)//1024 for k,v in r.items() if isinstance(v,str)});return r
def write(out,names):
    files=[];cur={};size=0
    for n in names:
        r=pack(n);s=sum(len(v) for v in r.values() if isinstance(v,str))
        if size+s>1.75e6:files.append(cur);cur={};size=0
        cur[n]=r;size+=s
    files.append(cur);assert len(files)==3,f'{len(files)} files: human.js reads three (FILES)'
    for i,c in enumerate(files):open(f'{out}/human-body-{i+1}.js','w').write('// Made by tools/people/people.py from CC0 parts (SOURCES.md). Do not edit: change the tool and make it again\nexport default '+json.dumps(c,separators=(',',':'))+';\n')
    print(len(files),'files')
