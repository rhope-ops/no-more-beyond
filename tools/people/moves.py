"""Recordings of real people -> small clips for the skeleton of the page (turns of each bone against its parent, from the rest pose)."""
import os,json,numpy as np,bvh,body
from body import B,BONES,PAR
USE=['hips','spineA','spineB','chest','neck','head']+[b+s for s in 'LR' for b in('clav','uarm','farm','hand','thigh','shin','foot','toe')]
SRC={'hips':'Hips','spineA':'LowerBack','spineB':'Spine','chest':'Spine1','neck':'Neck1','head':'Head'}
for s,n in(('L','Left'),('R','Right')):SRC.update({'clav'+s:n+'Shoulder','uarm'+s:n+'Arm','farm'+s:n+'ForeArm','hand'+s:n+'Hand','thigh'+s:n+'UpLeg','shin'+s:n+'Leg','foot'+s:n+'Foot','toe'+s:n+'ToeBase'})
NEXT={'uarm':('Arm','ForeArm'),'farm':('ForeArm','Hand'),'thigh':('UpLeg','Leg'),'shin':('Leg','Foot')}
def quat(R):
    """(...,3,3) -> (...,4) x y z w"""
    m=R.reshape(-1,3,3);q=np.zeros((len(m),4));t=m[:,0,0]+m[:,1,1]+m[:,2,2];K=np.empty((len(m),4,4));a,b,c,d,e,f,g,h,i=[m[:,j,k] for j in range(3) for k in range(3)]
    K[:,0]=np.stack([a-e-i,b+d,c+g,h-f],1);K[:,1]=np.stack([b+d,e-a-i,f+h,c-g],1);K[:,2]=np.stack([c+g,f+h,i-a-e,d-b],1);K[:,3]=np.stack([h-f,c-g,d-b,a+e+i],1);w,v=np.linalg.eigh(K);return v[:,:,3].reshape(*R.shape[:-2],4)
def mat(q):
    x,y,z,w=np.moveaxis(q/np.linalg.norm(q,axis=-1,keepdims=True),-1,0);return np.stack([np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],-1),np.stack([2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],-1),np.stack([2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1)],-2)
def axes(x,y):
    x=np.asarray(x,float);x=x/np.linalg.norm(x);z=np.cross(x,y);z/=np.linalg.norm(z);return np.stack([x,np.cross(z,x),z],1)
def smooth(a,s):
    if s<=0:return a
    k=np.exp(-.5*(np.arange(-3*int(s+1),3*int(s+1)+1)/s)**2);k/=k.sum();p=len(k)//2;b=np.concatenate([a[:1].repeat(p,0),a,a[-1:].repeat(p,0)]);return np.apply_along_axis(lambda x:np.convolve(x,k,'valid'),0,b)
def retarget(c,H,soft=1.):
    """c: Clip. H: rest places of the bones of the standard person. Gives (turns of the bones in space n,b,3,3; place of the hips n,3 in leg lengths, with the ground at 0)"""
    n=len(c.P);G=np.tile(np.eye(3),(n,len(USE),1,1));T0=c.T0;P0=c.P0;i=c.i
    for k,b in enumerate(USE):
        j=i[SRC[b]];D=c.R[:,j]@T0[j].T;A=np.eye(3)
        if b[:-1] in NEXT or b[:-1] in('hand',):
            m='Left' if b[-1]=='L' else 'Right';u,v=NEXT[b[:-1] if b[:-1]!='hand' else 'farm'];d=P0[i[m+v]]-P0[i[m+u]];kid={'uarm':'farm','farm':'hand','thigh':'shin','shin':'foot','hand':'hand'}[b[:-1]];own='farm' if b[:-1]=='hand' else b[:-1];r=H[B[kid+b[-1]]]-H[B[own+b[-1]]];A=body.rot(r,d)
            if b[:-1] in('uarm','farm','hand'):
                # the arm of the T-pose: the elbow bends forward, the palm looks down
                s=b[-1];u0=H[B['farm'+s]]-H[B['uarm'+s]];f0=H[B['hand'+s]]-H[B['farm'+s]]
                if b[:-1]=='hand':
                    r=H[B['f31'+s]]-H[B['hand'+s]];pa=np.cross(H[B['f21'+s]]-H[B['f51'+s]],r);pa=pa*np.sign(np.dot(pa,[-.3,0,1. if s=='L' else -1.]));A=axes(d,[0,-1.,0]) @ axes(r,pa).T
                else:A=axes(d,[1.,0,0]) @ axes(r,f0 if b[:-1]=='uarm' else -u0).T
        if b=='head':A=body.turn([0,0,1],-.10)
        G[:,k]=D @ A
    # the recordings do not say how far the hand is turned. While an arm hangs, the palm looks to the leg and a little back: this gives one constant turn round the forearm for each hand
    for s in 'LR':
        k=USE.index('hand'+s);r=H[B['f31'+s]]-H[B['hand'+s]];r=r/np.linalg.norm(r);pa=np.cross(H[B['f21'+s]]-H[B['f51'+s]],r);pa=pa*np.sign(np.dot(pa,[-.3,0,1. if s=='L' else -1.]));pa/=np.linalg.norm(pa);m='Left' if s=='L' else 'Right';low=(c[m+'Hand'][:,1]<c['Hips'][:,1]+.04)&(c[m+'Hand'][:,1]<c[m+'ForeArm'][:,1]-.15)
        if low.sum()<8:continue
        X=G[low][:,k] @ r;Y=G[low][:,k] @ pa;hp=G[low][:,0];want=np.einsum('nij,j->ni',hp,np.array([-.35,0,1. if s=='L' else -1.]));want-=X*(want*X).sum(1,keepdims=True);Z=np.cross(X,Y);an=np.arctan2((want*Z).sum(1),(want*Y).sum(1));an=np.arctan2(np.sin(an).mean(),np.cos(an).mean());G[:,k]=G[:,k] @ body.turn(r,an)
    for s in 'LR': # the markers at the hand are few: the hand follows the forearm, with a small part of its own bend
        a,b=USE.index('farm'+s),USE.index('hand'+s);r=quat(np.swapaxes(G[:,a],-1,-2) @ G[:,b]);r*=np.where(r[:,3:]<0,-1,1);ax=H[B['hand'+s]]-H[B['farm'+s]];ax=ax/np.linalg.norm(ax);d=(r[:,:3]*ax).sum(1,keepdims=True);tw=np.concatenate([d*ax,r[:,3:]],1);tw/=np.maximum(np.linalg.norm(tw,axis=1,keepdims=True),1e-9);T=mat(tw)
        m='Left' if s=='L' else 'Right';low=(c[m+'Hand'][:,1]<c['Hips'][:,1]+.04)&(c[m+'Hand'][:,1]<c[m+'ForeArm'][:,1]-.15);sw=quat(mat(r) @ np.swapaxes(T,-1,-2));sw*=np.where(sw[:,3:]<0,-1,1);sw[:,:3]*=.12
        if low.sum()>=8: # how far the forearm turns is not in the markers either: mostly as while the arm hangs, so the thumb is up when somebody lifts the hand
            tm=tw[low].mean(0);tw=tw*.2+tm/np.linalg.norm(tm)*.8;T=mat(tw)
        G[:,b]=G[:,a] @ mat(sw) @ T
        a,b=USE.index('foot'+s),USE.index('toe'+s);r=quat(np.swapaxes(G[:,a],-1,-2) @ G[:,b]);r*=np.where(r[:,3:]<0,-1,1);r[:,:3]*=.4;G[:,b]=G[:,a] @ mat(r) # the boot bends less than a bare foot
    leg=np.linalg.norm(P0[i['LeftUpLeg']]-P0[i['LeftLeg']])+np.linalg.norm(P0[i['LeftFoot']]-P0[i['LeftLeg']]);hip=(c['LeftUpLeg']+c['RightUpLeg'])/2;q=quat(G)
    for t in range(1,n):q[t]*=np.sign((q[t]*q[t-1]).sum(-1,keepdims=True))+.0
    q=smooth(q.reshape(n,-1),soft).reshape(n,-1,4);return mat(q),smooth(hip,soft)/leg,leg
def local(G):
    L=np.empty_like(G)
    for k,b in enumerate(USE):p=PAR[b];L[:,k]=G[:,k] if p is None else np.swapaxes(G[:,USE.index(p)],-1,-2)@G[:,k]
    return L
def fk(G,hip,H,legs):
    """places of the ankles and balls of the feet and of the wrists for the standard person; hip in leg lengths"""
    mid=(H[B['thighL']]+H[B['thighR']])/2;P={};n=len(G);root=hip*legs
    g=lambda b:G[:,USE.index(b)]
    P['hips']=root+np.einsum('nij,j->ni',g('hips'),H[B['hips']]-mid)
    for b in USE[1:]:p=PAR[b];P[b]=P[p]+np.einsum('nij,j->ni',g(p),H[B[b]]-H[B[p]])
    return P
# name: recording, from, to (seconds), kind, pictures a second, softness. loop: ends fade into each other; walk: one cycle;
CLIPS={
'walkA':('35_01',.3,3.0,'walk',30,1.2),'walkB':('16_15',.3,3.8,'walk',30,1.2),'walkC':('07_04',.2,3.7,'walk',30,1.2),

'standA':('77_02',.3,7.5,'loop',12,2),'standB':('82_08',.2,7.2,'loop',12,2),'standE':('40_11',6.6,11.2,'loop',12,2),'standD':('137_28',19.6,23.4,'loop',12,2),
'talkA':('19_08',1.4,9.0,'loop',15,1.5),'talkB':('19_08',9.6,17.2,'loop',15,1.5),
'bench':('79_09',1.4,5.4,'loop',15,1.5),'screw':('62_04',4.0,9.4,'loop',15,1.5),'wipe':('79_44',2.3,6.0,'loop',15,1.5),'reach':('15_06',9.8,20.5,'loop',15,1.5),'sort':('62_18',1.3,3.6,'loop',15,1.5),'fit':('62_12',2.4,6.9,'loop',15,1.5),
'sitA':('114_05',0.2,2.0,'loop',12,2),
}
def runs(m,least):
    o=[];s=None
    for i,x in enumerate(list(m)+[False]):
        if x and s is None:s=i
        if not x and s is not None:
            if i-s>=least:o.append((s,i))
            s=None
    return o
def clip(name,H):
    f,t0,t1,kind,rate,soft=CLIPS[name];c=bvh.Clip(f"{os.environ['PEOPLE_CMU']}/{f}.bvh");G,hip,_=retarget(c,H,soft);L=np.linalg.norm(H[B['thighL']]-H[B['shinL']])+np.linalg.norm(H[B['shinL']]-H[B['footL']]);P=fk(G,hip,H,L);g=lambda b:G[:,USE.index(b)]
    ball={s:P['toe'+s] for s in 'LR'};heel={s:P['foot'+s]+np.einsum('nij,j->ni',g('foot'+s),np.array([-.045,-H[B['foot'+s]][1],0])) for s in 'LR'};rb=H[B['toeL']][1]
    # the ground: the usual lowest height of the balls of the feet
    low=np.percentile(np.minimum(ball['L'][:,1],ball['R'][:,1]),25);dy=rb-low;root=P['hips'].copy();root[:,1]+=dy;con={}
    for s in 'LR':
        b=ball[s]=ball[s]+[0,dy,0];v=np.linalg.norm(np.gradient(smooth(b,1.5),axis=0)[:,[0,2]],axis=1)*30;m=(v<(.32 if kind=='walk' else .18))&(b[:,1]<rb+.035);fix=np.zeros_like(b);wt=np.zeros(len(b));R=runs(m,4)
        cor=np.full_like(b,np.nan)
        for x,y in R:mid=np.median(b[x:y],0);cor[x:y]=[mid[0],rb,mid[2]]-b[x:y]
        idx=np.arange(len(b));ok=~np.isnan(cor[:,0])
        if ok.any():
            for a in range(3):cor[:,a]=np.interp(idx,idx[ok],cor[ok,a])
        else:cor[:]=0
        ball[s]=b+cor;con[s]=ok.astype(float)
    i0,i1=int(t0*30),min(len(G)-1,int(t1*30));way=0;dur=0
    if kind=='walk': # one cycle: from one landing of the left foot to the next
        z=np.nonzero(np.diff(con['L'][i0:i1])>0)[0]+i0+1;a,b_=z[0],z[1];d=root[b_]-root[a];ang=np.arctan2(d[2],d[0]);way=float(np.hypot(d[0],d[2]));n=b_-a;sl=slice(a,b_+1)
    else:
        a,b_=i0,i1;fw=g('hips')[a:b_,:,0].mean(0);ang=np.arctan2(fw[2],fw[0]);sl=slice(a,b_+1)
    Ry=body.turn([0,1,0],ang);rt=lambda p:p[sl]@Ry.T;Gs=Ry@G[sl];ro=rt(root);bl={s:rt(ball[s]) for s in 'LR'};cn={s:con[s][sl] for s in 'LR'};n=len(ro)
    o=(ro[0] if kind=='walk' else np.mean([bl['L'].mean(0),bl['R'].mean(0)],0)).copy();o[1]=0
    if kind=='walk':lin=np.linspace(0,1,n)[:,None]*(ro[-1]-ro[0])*[1,0,1]
    else:lin=np.zeros((n,3))
    if kind=='loop':o[0]-=.075
    ro=ro-o-lin;bl={s:bl[s]-o-lin for s in 'LR'}
    if name[:5]=='stand': # nobody stands bent for long: most of the lean of the hips goes out, the feet stay flat
        up=Gs[:,0][:,:,1];lean=np.arctan2(up[:,0],up[:,1])-np.radians(2);R=np.stack([body.turn([0,0,1],x*.85) for x in lean]);keep=[i for i,b in enumerate(USE) if b[:4] not in('foot','toeL','toeR')];Gs=Gs.copy();Gs[:,keep]=R[:,None]@Gs[:,keep]
    if name[:5]=='stand' and name in('standA','standB') or kind=='walk': # clothes are thicker than the suit of the recordings: the arms hang a little further out
        for s,k in(('L',1),('R',-1)):
            for b in('uarm','farm','hand'):Gs[:,USE.index(b+s)]=Gs[:,0] @ body.turn([0,0,1],np.radians(-3 if kind=='loop' else 0)) @ body.turn([1,0,0],k*np.radians(6.5 if kind=='loop' else 3)) @ np.swapaxes(Gs[:,0],-1,-2) @ Gs[:,USE.index(b+s)]
            d=np.einsum('nij,j->ni',Gs[:,USE.index('farm'+s)],H[B['hand'+s]]-H[B['farm'+s]]);d/=np.linalg.norm(d,axis=1,keepdims=True) # the thumb looks ahead, not to the other hand
            for b,x in(('farm',.4),('hand',1.)):Gs[:,USE.index(b+s)]=np.stack([body.turn(v,-k*x*np.radians(42 if kind=='loop' else 14)) for v in d]) @ Gs[:,USE.index(b+s)]
    q=quat(local(Gs))
    if name[:5]=='stand' or name[:4]=='talk': # the people of the recordings stand with their feet far apart; people at work do not
        near=[.6,1,.5];mid=(bl['L'].mean(0)+bl['R'].mean(0))/2*[1,0,1];ro=mid+(ro-mid)*near;bl={s:mid+(bl[s]-mid)*near for s in 'LR'}
    for t in range(1,n):q[t]*=np.where((q[t]*q[t-1]).sum(-1,keepdims=True)<0,-1,1)
    if name[:3]!='sit':
        # the body stands over its feet, and the legs are as straight as they are in life: the pose in which the recordings begin is only a guess
        if kind=='loop':
            m=ro[:,0].mean();ro=ro+[np.clip(-.015-m,-.09,.09) if name[:5] in('stand','talkA','talkB','fit','bench','wipe','sort') or name[:4]=='talk' else 0,0,0]
        ft={s:Gs[:,USE.index('foot'+s)] for s in 'LR'};far=[]
        for s in 'LR':
            an=bl[s]-np.einsum('nij,j->ni',ft[s],H[B['toe'+s]]-H[B['foot'+s]]);hj=ro+np.einsum('nij,j->ni',Gs[:,0],H[B['thigh'+s]]-H[B['hips']]);far.append((hj-an,cn[s]))
        for _ in range(3): # up or down until the straighter leg is nearly straight
            e=[np.linalg.norm(v,axis=1)/L for v,_ in far];x=np.percentile(np.maximum(e[0]*(far[0][1]>.5),e[1]*(far[1][1]>.5)),88);up=np.clip((.992-x)*L,-.05,.08);ro=ro+[0,up,0];far=[(v+[0,up,0],k) for v,k in far]
    A=np.concatenate([ro/L,bl['L']/L,bl['R']/L,cn['L'][:,None],cn['R'][:,None],q.reshape(n,-1)],1)
    if kind=='walk': # the end of the cycle becomes its start
        d=A[-1]-A[0];d[11:]*=1;u=np.linspace(-.5,.5,n)[:,None];A=A-u*d;A=A[:-1];mo=ro.mean(0)*[1,0,1];A[:,[0,3,6]]-=A[:,[0]].mean();A[:,[2,5,8]]-=A[:,[2]].mean();A[:,9:11]=np.round(np.clip(A[:,9:11],0,1))
    if kind=='loop':
        k=min(24,n//3);u=cl=(np.arange(k)/k)[:,None];u=u*u*(3-2*u);tail=A[n-k:].copy();sg=np.sign((tail[:,11:].reshape(k,-1,4)*A[:k,11:].reshape(k,-1,4)).sum(-1,keepdims=True));tail[:,11:]=(tail[:,11:].reshape(k,-1,4)*sg).reshape(k,-1);A[:k]=tail*(1-u)+A[:k]*u;A=A[:n-k]
    dur=len(A)/30
    if rate!=30:
        m=max(4,round(dur*rate));x=np.arange(m)/m*len(A);i=np.floor(x).astype(int);f=(x-i)[:,None];B2=np.concatenate([A,A[:1]]);A=B2[i]*(1-f)+B2[i+1]*f;A[:,9:11]=np.floor(A[:,9:11]+.01)
    return dict(kind=kind,A=A,dur=dur,way=way/L)
def write(path,H):
    import base64,zlib
    D={};bl=[];at=0
    for name in CLIPS:
        r=clip(name,H)
        A=r['A'];n=len(A);q=A[:,11:].reshape(n,-1,4);q/=np.linalg.norm(q,axis=-1,keepdims=True);q=q*np.where(q[...,3:]<0,-1,1);X=np.concatenate([A[:,:9]*8000,A[:,9:11]*100,q[...,:3].reshape(n,-1)*32000],1);X=np.clip(np.round(X),-32767,32767).astype('<i2');X=np.concatenate([X[:1],np.diff(X.astype(np.int32),axis=0).astype('<i2')]);D[name]=[at,n,round(r['dur'],4),round(r['way'],4),1];at+=n;bl.append(X)
        print(name,n,f"{r['dur']:.2f} s way {r['way']:.3f} legs, {r['way']/r['dur']:.2f} legs/s")
    X=np.concatenate(bl);z=zlib.compress(X.T.tobytes(),9);open(path,'w').write('// Made by tools/people/people.py from recordings of real people (SOURCES.md). Do not edit: change the tool and make it again\n// use: the bones of a picture in this order. at: name -> [first picture, pictures, seconds, way in leg lengths, 1 = a loop]. A picture: hips, ball of the left foot, of the right foot (3 numbers each, leg lengths / 8000), 2 contacts, then x y z of the turn of each bone (/ 32000), as the difference to the picture before\nexport default '+json.dumps(dict(use=USE,at=D,wide=X.shape[1],bin=base64.b64encode(z).decode()),separators=(',',':'))+';\n');print('bytes',len(z)*4//3)
