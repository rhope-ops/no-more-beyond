"""One person: shape, rest pose, own skeleton. Space of the page: x ahead, y up, z to the right of the person, metres, soles at y = 0."""
import source as mh,numpy as np
SIDE=['clav','uarm','uarmT','farm','farmT','hand']+[f'f{a}{b}' for a in range(1,6) for b in range(1,4)]+['thigh','thighT','shin','foot','toe']
BONES=['hips','spineA','spineB','chest','neck','head','jaw','eyeL','eyeR','lidUL','lidUR','lidDL','lidDR']+[b+s for s in 'LR' for b in SIDE]
B={b:i for i,b in enumerate(BONES)}
PAR={'hips':None,'spineA':'hips','spineB':'spineA','chest':'spineB','neck':'chest','head':'neck','jaw':'head'}
for s in 'LR':
    for b in('eye','lidU','lidD'):PAR[b+s]='head'
    PAR.update({'clav'+s:'chest','uarm'+s:'clav'+s,'uarmT'+s:'uarm'+s,'farm'+s:'uarm'+s,'farmT'+s:'farm'+s,'hand'+s:'farm'+s,'thigh'+s:'hips','thighT'+s:'thigh'+s,'shin'+s:'thigh'+s,'foot'+s:'shin'+s,'toe'+s:'foot'+s})
    for a in range(1,6):
        for c in(1,2,3):PAR[f'f{a}{c}{s}']='hand'+s if c==1 else f'f{a}{c-1}{s}'
def dest(n):
    s=n[-1] if n[-2:] in('.L','.R') else '';k=n[:-2] if s else n
    if k in('root','pelvis'):return 'hips'
    if k in('spine05','spine04'):return 'spineA'
    if k=='spine03':return 'spineB'
    if k in('spine02','spine01','breast'):return 'chest'
    if k in('neck01','neck02'):return 'neck'
    if k=='jaw' or k.startswith('tongue') or k in('special04','oris01','oris02','oris06','oris07'):return 'jaw'
    if k=='eye':return 'eye'+s
    if k=='orbicularis03':return 'lidU'+s
    if k=='orbicularis04':return 'lidD'+s
    if k in('clavicle','shoulder01'):return 'clav'+s
    m={'upperarm01':'uarm','upperarm02':'uarmT','lowerarm01':'farm','lowerarm02':'farmT','wrist':'hand','upperleg01':'thigh','upperleg02':'thighT','lowerleg01':'shin','lowerleg02':'shin','foot':'foot'}
    if k in m:return m[k]+s
    if k.startswith('metacarpal'):return 'hand'+s
    if k.startswith('finger'):return 'f'+k[6]+k[8]+s
    if k.startswith('toe'):return 'toe'+s
    return 'head'
WT=np.zeros((len(mh.V),len(BONES)))
for n,l in mh.W.items():
    a=np.array(l) if l else np.zeros((0,2));WT[a[:,0].astype(int),B[dest(n)]]+=a[:,1]
WT/=np.maximum(WT.sum(1,keepdims=True),1e-9)
def rot(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def turn(ax,a):
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def heads(P):
    J=mh.joints(P);g=lambda n,e='head':J[n+'____'+e];r={'hips':(g('pelvis.L')+g('pelvis.R')+g('upperleg01.L')+g('upperleg01.R'))/4,'spineA':g('spine04'),'spineB':g('spine03'),'chest':g('spine02'),'neck':g('neck01'),'head':g('head'),'jaw':g('jaw')}
    for s in 'LR':
        for b,n in(('eye','eye'),('lidU','eye'),('lidD','eye'),('clav','clavicle'),('uarm','upperarm01'),('uarmT','upperarm02'),('farm','lowerarm01'),('farmT','lowerarm02'),('hand','wrist'),('thigh','upperleg01'),('thighT','upperleg02'),('shin','lowerleg01'),('foot','foot')):r[b+s]=g(f'{n}.{s}')
        r['toe'+s]=np.mean([g(f'toe{i}-1.{s}') for i in range(1,6)],0)
        for a in range(1,6):
            for c in(1,2,3):r[f'f{a}{c}{s}']=g(f'finger{a}-{c}.{s}')
    tip={s:g(f'finger3-3.{s}','tail') for s in 'LR'}
    return np.array([r[b] for b in BONES]),tip
swap=lambda P:np.stack([P[...,2],P[...,1],-P[...,0]],-1)
def skin(P,W,H,R,H2):
    """linear bending: H rest heads, R turns (n,3,3), H2 new heads"""
    A=np.einsum('vb,bij->vij',W,R);t=H2-np.einsum('bij,bj->bi',R,H);return np.einsum('vij,vj->vi',A,P)+W@t
ARM=np.radians(33)
GOAL=dict(head=.130,upperarm=.186,forearm=.146,hand=.108,thigh=.245,shin=.246,foot=.152,shoulderwidth=.283) # published, in body height
def rest(P,goal=GOAL):
    """the segments get the published length, times what is own to this person"""
    k={a:1. for a in goal}
    for _ in range(9):
        r=rest1(P,k);m=measure(*r);k={a:k[a]*(goal[a]/m[a])**(1.6 if a=='shoulderwidth' else 1) for a in k}
    return r
def rest1(P,K):
    """to metres and the rest pose of the page: arms 33 degrees out, so that the cloth under the arm lies free, elbows a little bent, legs nearly straight down. The feet stay flat"""
    P=swap(P)*.1;H,tip=heads(P/1.);body=np.unique([i for f in mh.G['body'] for i in f]);R=np.tile(np.eye(3),(len(BONES),1,1))
    for s,k in(('L',-1),('R',1)):
        ua=H[B['farm'+s]]-H[B['uarm'+s]];fa=H[B['hand'+s]]-H[B['farm'+s]];ru=rot(ua,np.array([.02,-np.cos(ARM),np.sin(ARM)*k]))
        rf=rot(ru@fa,np.array([.24,-.84,.48*k]))@ru
        for b in('uarm','uarmT'):R[B[b+s]]=ru
        for b in('farm','farmT'):R[B[b+s]]=rf
        for b in ['hand']+[f'f{a}{c}' for a in range(1,6) for c in(1,2,3)]:R[B[b+s]]=rf
        R[B['clav'+s]]=turn([1,0,0],k*np.radians(-3))@np.diag([1,1,K['shoulderwidth']]) # the collar bones come down with the arms
        th=H[B['shin'+s]]-H[B['thigh'+s]];sh=H[B['foot'+s]]-H[B['shin'+s]];rt=rot(th,np.array([.0,-1,.035*k]));rs=rot(sh,np.array([-.035,-1,.05*k]))
        for b in('thigh','thighT'):R[B[b+s]]=rt
        R[B['shin'+s]]=rs
        def long(b,a,f):
            d=(R[B[b]]@a);d=d/np.linalg.norm(d);R[B[b]]=(np.eye(3)+(f-1)*np.outer(d,d))@R[B[b]]
        for b in('uarm','uarmT'):long(b+s,ua,K['upperarm'])
        for b in('farm','farmT'):long(b+s,fa,K['forearm'])
        for b in('thigh','thighT'):long(b+s,th,K['thigh'])
        long('shin'+s,sh,K['shin'])
        for b in ['hand']+[f'f{a}{c}' for a in range(1,6) for c in(1,2,3)]:R[B[b+s]]=R[B[b+s]]*K['hand']
        for b in('foot','toe'):R[B[b+s]]=np.diag([K['foot'],1,1+(K['foot']-1)*.5])
    for b in('head','jaw','eyeL','eyeR','lidUL','lidUR','lidDL','lidDR'):R[B[b]]=np.eye(3)*K['head']
    H2=H.copy()
    for i,b in enumerate(BONES):
        p=PAR[b]
        if p:j=B[p];H2[i]=H2[j]+R[j]@(H[i]-H[j])
    Q=skin(P,WT,H,R,H2);tip={s:R[B['hand'+s]]@(tip[s]-H[B['hand'+s]])+H2[B['hand'+s]] for s in tip};y=Q[body][:,1].min()
    o=np.array([(H2[B['footL']]+H2[B['footR']])[0]/2+.03,y,0]);Q=Q-o;H2=H2-o
    return Q,H2,{s:tip[s]-o for s in tip}
def measure(Q,H,tip):
    body=np.unique([i for f in mh.G['body'] for i in f]);b=Q[body];h=b[:,1].max();d=lambda a,c:np.linalg.norm(H[B[a]]-H[B[c]])/h
    hw=WT[body];head=b[hw[:,B['head']]>.9];jaw=b[(hw[:,B['jaw']]>.8)&(np.abs(b[:,2])<.01)];foot=b[(hw[:,B['footL']]+hw[:,B['toeL']])>.5];foot=foot[foot[:,1]<.05]
    ch=b[(hw[:,B['clavL']]+hw[:,B['uarmL']]+hw[:,B['clavR']]+hw[:,B['uarmR']])>.5]
    chin=jaw[jaw[:,0]>jaw[:,0].max()-.03][:,1].min()
    return dict(height=h,head=(h-chin)/h,headwidth=np.ptp(head[head[:,1]>chin+.13][:,2])/h,shoulders=np.linalg.norm(H[B['uarmL']]-H[B['uarmR']])/h,shoulderwidth=np.ptp(ch[ch[:,1]>H[B['uarmL']][1]-.12][:,2])/h,upperarm=d('uarmL','farmL'),forearm=d('farmL','handL'),hand=np.linalg.norm(tip['L']-H[B['handL']])/h,thigh=d('thighL','shinL'),shin=d('shinL','footL'),ankle=H[B['footL']][1]/h,foot=np.ptp(foot[:,0])/h,shoulderheight=H[B['uarmL']][1]/h,hipheight=H[B['thighL']][1]/h)
