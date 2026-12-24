"""One whole person as fine meshes: skin, eyes, hair, draped clothes, boots"""
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,mathutils,numpy as np
import source as mh,body,view,cloth,head,hair,low
from cloth import sm,pos,put,garment,drape,relax,normals
from body import B
SOLE=.024
def join(L,name):
    bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in L];bpy.context.view_layer.objects.active=L[0];bpy.ops.object.join();L[0].name=name;return L[0]
def objnormals(o):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('normal',a);return view.fromb(a.reshape(-1,3))
def weave(P,s=0):return 1+.05*head.fbm(P,30,3,s)+.05*head.noise3(P,700,s)+.03*head.noise3(P*[1,.25,1],1300,s+1)
def edge(d,w):return np.exp(-(d/w)**2)
def box(u,v,cu,cv,w,h):
    """distance to the edge of a box, positive inside"""
    return np.minimum(w/2-np.abs(u-cu),h/2-np.abs(v-cv))
def tailor(o,R,c,H,parts,wear,seed):
    """pockets, seams, zip and wear on the fine cloth. R: where each point was before the draping"""
    P=pos(o);N=objnormals(o);d=np.zeros(len(P));C=np.tile(np.array(c,float),(len(P),1))*weave(R,seed)[:,None];dark=np.zeros(len(P));g=lambda n:cloth_group(o,n);fw=objn(R,o);front=fw[:,0]>.15;back=fw[:,0]<-.15;side=np.abs(R[:,2])
    chest=H[B['uarmL']][1];hip=H[B['thighL']][1];knee=H[B['shinL']][1];hz=abs(H[B['thighL']][2]);arm,leg=o['arm'],o['leg'];leg=np.array(leg);arm=np.array(arm)
    def pocket(b,on,t=.003,flap=0):
        nonlocal d,dark
        d+=np.where(on,t*sm(0,.003,b),0);dark+=np.where(on,.55*edge(b,.0016)+.25*edge(b-.007,.0012),0)
    if 'chestpocket' in parts:
        on=front&(arm<0);b=box(side,R[:,1],.085,chest-.115,.105,.12);pocket(b,on);f=box(side,R[:,1],.085,chest-.068,.115,.042);pocket(f,on,.0035)
    if 'zip' in parts:
        on=front&(arm<0)&(leg<.05);d+=np.where(on,.0028*sm(.021,.018,side),0);dark+=np.where(on,.8*edge(side,.0032)+.3*edge(side-.019,.0014),0)
    if 'belt' in parts:
        y=H[B['spineA']][1]+.0;b=.019-np.abs(R[:,1]-y);on=arm<0;d+=np.where(on,.003*sm(0,.004,b),0);dark+=np.where(on,.6*edge(b,.002),0)
    if 'hippocket' in parts:
        on=front&(leg>-.6);x=(side-hz)*.8+(R[:,1]-hip-.03)*.55;dark+=np.where(on&(R[:,1]>hip-.10)&(R[:,1]<hip+.09)&(side>hz-.02),.7*edge(x-.035,.0022),0);on=back;b=box(side,R[:,1],hz-.01,hip-.05,.12,.13);pocket(b,on)
        dark+=np.where((side<.014)&front&(R[:,1]>hip-.04)&(leg>-1)&(R[:,1]<hip+.12),.5*edge(side-.0,.0016),0)
    if 'thighpocket' in parts:
        x=R[:,0]-(H[B['thighL']][0]);on=(side>hz+.03)&(leg>.2);b=box(x,R[:,1],.0,(hip+knee)/2+.0,.14,.17);pocket(b,on,.005);b=box(x,R[:,1],.0,(hip+knee)/2+.07,.15,.05);pocket(b,on,.005)
    if 'knee' in parts:
        on=front&(leg>.6)&(leg<1.4);b=box(side,R[:,1],hz,knee-.005,.15,.22);pocket(b,on,.002)
    # seams at the side of the body and the shoulder
    s=np.abs(fw[:,0]);dark+=.35*edge(s,.05)*(np.abs(fw[:,1])<.7)
    lap=relax_scalar(o,P,N);C*=(1+np.clip(lap,-1,1)*.10)[:,None];dirt=wear*(.5+.5*head.fbm(R,14,4,seed+3));dirt=dirt*(sm(knee+.12,knee-.1,R[:,1])*.7+.35*np.exp(-((leg-1)/.18)**2)+.2*sm(.0,1.4,arm)+.12);C*=(1-.45*np.clip(dirt,0,1))[:,None]*np.array([1,.985,.95])
    C*=(1-.62*np.clip(dark,0,1))[:,None];put(o,P+N*d[:,None]);head.color(o,np.clip(C,.004,.9))
def tied(S,H,belt,c,rng,seed):
    """a coverall that is worn half: its upper part is rolled round the hips and the sleeves are tied in front"""
    n,k=96,14;ring=S.P[(S.arm<-.5)&(np.abs(S.P[:,1]-belt+.02)<.05)];mid=ring.mean(0);P=[];F=[];TH=np.arctan2(ring[:,2]-mid[2],ring[:,0]-mid[0]);RR=np.hypot(ring[:,2]-mid[2],ring[:,0]-mid[0]);o1=np.argsort(TH)
    for i in range(n):
        t=2*np.pi*i/n-np.pi;R=np.interp(t,TH[o1],RR[o1],period=2*np.pi)+.022;w=.038+.010*np.sin(3*t+1)+.006*np.sin(7*t)
        for j in range(k):
            a=2*np.pi*j/k;b=.021+.004*np.sin(9*t+4*a)+.003*np.sin(17*t+a*2);P.append([mid[0]+(R+np.cos(a)*b)*np.cos(t),belt-.030+.012*np.cos(t)+np.sin(a)*w,(R+np.cos(a)*b)*np.sin(t)])
    q=lambda i,j,o,n,k:o+(i%n)*k+j%k
    F+=[[q(i,j,0,n,k),q(i+1,j,0,n,k),q(i+1,j+1,0,n,k),q(i,j+1,0,n,k)] for i in range(n) for j in range(k)];x0=mid[0]+np.interp(0,TH[o1],RR[o1],period=2*np.pi)+.040
    for s,L in((-1,.30),(1,.26)):
        o=len(P);m=26
        for i in range(m+1):
            u=i/m;ce=np.array([x0+.012*np.sin(u*3)-.016*u,belt-.02-L*u+.03*np.sin(np.pi*min(1,u*5))*(u<.2),s*(.012+.060*u**.8)]);w=(.020+.026*sm(0,.3,u))*(1+.08*np.sin(u*19+s));th=.011+.004*np.sin(u*23)
            for j in range(k):a=2*np.pi*j/k;P.append(ce+[np.cos(a)*th*(1+.35*np.sin(3*a+u*14)),0,np.sin(a)*w])
        F+=[[q(i,j,o,m+2,k),q(i+1,j,o,m+2,k),q(i+1,j+1,o,m+2,k),q(i,j+1,o,m+2,k)] for i in range(m) for j in range(k)];F+=[[o+m*k+j for j in range(k)][::-1]]
    P=np.array(P);
    for f in F: # outward
        pass
    ob,_=view.mesh('knot',P,F);ob.data.materials.clear();cloth.sel(ob);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    e=ob.data;U=e.uv_layers.new(name='UVMap').data;nl=0
    for p in e.polygons:
        v=list(p.vertices);first=v[0]<n*k
        for l in p.loop_indices:
            i=e.loops[l].vertex_index
            if first:a,b=divmod(i,k);am=min(divmod(x,k)[0] for x in v);a=a+n if a<am+0 or (max(divmod(x,k)[0] for x in v)==n-1 and am==0 and a==0) else a;bm=[divmod(x,k)[1] for x in v];b=b+k if b==0 and max(bm)==k-1 else b;uvq=(a/n,.42*b/k)
            else:
                r=i-n*k;h=(r//k);b=r%k;bm=[(x-n*k)%k for x in v];b=b+k if b==0 and max(bm)==k-1 and len(v)==4 else b;side=0 if h<27 else 1;h-=27*side;uvq=(.02+.45*h/26+.5*side,.46+.5*b/k)
            U[l].uv=uvq
    low.place(ob,'more');cloth.sel(ob);md=ob.modifiers.new('s','SUBSURF');md.levels=1;bpy.ops.object.modifier_apply(modifier='s');P=pos(ob);t=mathutils.kdtree.KDTree(len(S.P));[t.insert(x,i) for i,x in enumerate(S.P)];t.balance();W=np.array([S.W[t.find(x)[1]] for x in P]);W[:,B['hips']]+=.8
    for b,bn in enumerate(body.BONES):
        if W[:,b].max()>1e-3:
            g=ob.vertex_groups.new(name=bn)
            for v in np.nonzero(W[:,b]>1e-3)[0]:g.add([int(v)],float(W[v,b]/W[v].sum()),'REPLACE')
    head.color(ob,np.clip(np.array(c)*weave(P,seed)[:,None]*(1+.10*np.clip(relax_scalar(ob,P,objnormals(ob)),-1,1))[:,None],.01,.9));return ob
def objn(R,o):
    F=np.array([tuple(p.vertices) if len(p.vertices)==4 else tuple(p.vertices)+(p.vertices[-1],) if len(p.vertices)==3 else tuple(p.vertices)[:4] for p in o.data.polygons]);n=np.cross(R[F[:,2]]-R[F[:,0]],R[F[:,3]]-R[F[:,1]]);N=np.zeros_like(R)
    for k in range(4):np.add.at(N,F[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def relax_scalar(o,P,N):
    F=[tuple(p.vertices) for p in o.data.polygons];S=relax(P,F,10,.5);h=((P-S)*N).sum(1);return h/.0025
def cloth_group(o,n):return head.group(o,n)
def coat(K,skin,near):
    """the shape that carries the picture of the hair"""
    Q=K.Q;ln=K.line(Q);A=K.A;hd=(A['head']>.5)&(A['ear']<.3);keep=(A['head']>.5)&(A['ear']<.97)&(ln>-.032);F=[(f,t) for f,t in zip(mh.G['body'],mh.GT['body']) if all(keep[i] for i in f)];ids=np.unique([i for f,_ in F for i in f]);m={int(i):k for k,i in enumerate(ids)};P0=Q[ids];q=near(P0);N=near.N[q]
    t=hair.coat(K,near,P0)+.0035;t=relax(np.repeat(t[:,None],3,1),[[m[i] for i in f] for f,_ in F],2)[:,0];P=P0+N*t[:,None];me=bpy.data.meshes.new('coat');fs=[[m[i] for i in f] for f,_ in F];me.from_pydata(view.tob(P).tolist(),[],fs);o=bpy.data.objects.new('coat',me);bpy.context.collection.objects.link(o)
    o['line']=ln[ids].tolist();o['deep']=(t*.72-.0008).tolist();c=P0.mean(0);low.unwrap(o,[int(P0[f,2].mean()>0) if P0[f,0].mean()<K.c[0]-.0 else 2+0*int(P0[f,2].mean()>0) for f in fs]);g=o.vertex_groups.new(name='head');g.add(list(range(len(P0))),1.,'REPLACE');return o
def under(K,coat):
    """a dark layer under the strands, away from the hairline, so that no skin is seen between them"""
    P=pos(coat)-objnormals(coat)*np.array(coat['deep'])[:,None];ln=np.array(coat['line']);F=[list(p.vertices) for p in coat.data.polygons if min(ln[i] for i in p.vertices)>.012];o,_=view.mesh('under',P,F);head.color(o,np.tile(np.array(K.look['hair'])*.55*(1-K.look.get('grey',0))+np.array([.20,.19,.175])*K.look.get('grey',0),(len(o.data.vertices),1)));return o
def person(spec,quick=False):
    view.scene();t0=time.time();log=lambda *a:print(f'{time.time()-t0:6.1f}',*a,flush=True);rng=np.random.default_rng(spec.get('seed',1))
    # nobody has exactly the mean: each length differs by up to 3 %. Tall people have a smaller head for their height, women narrower shoulders
    dif=np.random.default_rng(spec.get('seed',1)+500);own={k:1+.03*dif.uniform(-1,1) for k in body.GOAL};own['forearm']=own['upperarm']*.5+own['forearm']*.5;own['shin']=own['thigh']*.5+own['shin']*.5;own['head']=1-.18*(spec['tall']-1.72)+.008*dif.uniform(-1,1);own['shoulderwidth']=1+(.028 if spec['shape']['sex'] else -.030)+.010*dif.uniform(-1,1);own.update(spec.get('own',{}))
    Q,H,tip=body.rest(mh.human(**spec['shape']),{**body.GOAL,**{k:body.GOAL[k]*v for k,v in own.items()}});f=(spec['tall']-SOLE)/Q[head.BODY][:,1].max();Q,H,tip=Q*f,H*f,{k:v*f for k,v in tip.items()};meas=body.measure(Q,H,tip)
    S=cloth.Suit(Q,H);wall,_=view.mesh('wall',Q,mh.G['helper-tights'],(.1,.1,.1));wall.hide_render=True;K=head.Head(Q,H,spec['look']);W=spec['wear'];fine={};FR=12 if quick else 36
    def make(name,keep,ease,cuts,pin,walls,rect,c,parts,**kw):
        o=garment(name,S,keep,ease,cuts=cuts,rect=rect);R=pos(o);Wt=np.zeros((len(R),len(body.BONES)))
        for v in o.data.vertices:
            for g in v.groups:Wt[v.index,B[o.vertex_groups[g.group].name]]=g.weight
        arm,leg=cloth.coords(R,Wt,H);o['arm'],o['leg']=arm.tolist(),leg.tolist();drape(o,walls,pin(R,arm,leg),frames=FR,**kw)
        P=pos(o);far=np.min([np.linalg.norm(R-(H[B['uarm'+s]]+np.array([0,-.075,-.012 if s=='R' else .012])),axis=1) for s in 'LR'],0);k=sm(.105,.045,far) # the cloth crumples in the armpit: there it lies smooth
        if k.max()>0:F=[tuple(p.vertices) for p in o.data.polygons];put(o,P*(1-k[:,None])+relax(P,F,40,.5)*k[:,None])
        P=pos(o);hz=H[B['thighL']][1];k=sm(.115,.05,np.abs(R[:,2]))*sm(hz-.17,hz-.10,R[:,1])*sm(hz+.16,hz+.08,R[:,1])*sm(H[B['thighL']][0]+.02,H[B['thighL']][0]-.03,R[:,0])*(arm<0) # work cloth hangs over the seat and does not follow the body
        if name in('legs','suit') and k.max()>0:F=[tuple(p.vertices) for p in o.data.polygons];Z=relax(P,F,160,.5);Z[:,0]=np.minimum(Z[:,0],P[:,0])-.006;put(o,P*(1-k[:,None])+Z*k[:,None])
        tailor(o,R,c,H,parts,W.get('dirt',.5),spec.get('seed',1));log(name,len(R));return o
    top,hip,waist=S.top,S.hip,S.waist;sl=W.get('sleeve',.6);roll=W.get('roll',0);belt=H[B['spineA']][1]
    tshirt=dict(keep=lambda s:(s.arm<sl+.5)&(s.leg<.45)&(s.P[:,1]<top+.07),ease=lambda s:.007+.013*sm(top-.06,top-.32,s.P[:,1])*(1-.8*sm(belt+.09,belt+.0,s.P[:,1])*W.get('tuck',1))+.010*sm(.2,.6,s.arm)+W.get('loose',0)*sm(top-.05,top-.3,s.P[:,1]))
    if W['kind'] in('tee','over','tied'):
        tuck=W.get('tuck',1);hem=belt-.07 if tuck else hip+.0
        fine['tee']=make('tee',tshirt['keep'],tshirt['ease'],[lambda P,a,l:a-sl,lambda P,a,l:np.where(a<0,hem-P[:,1],-1),lambda P,a,l:P[:,1]-(top+.012)+.42*np.maximum(P[:,0]-H[B['neck']][0]-.01,0)],lambda R,a,l:np.maximum(sm(top-.035,top-.008,R[:,1]+.42*np.maximum(R[:,0]-H[B['neck']][0]-.01,0)),np.maximum(sm(belt+.03,belt+.0,R[:,1])*(a<0)*tuck,.05+.45*np.maximum(sm(-.02,.12,a)*(a>=0),sm(top-.15,top-.08,R[:,1])))),[wall],'top' if W['kind']!='over' else 'more',W['shirt'],(),soft=6)
    if W['kind'] in('tee','over','tied'):
        fine['legs']=make('legs',lambda s:(s.leg>-.5)&(s.leg<1.95)|(s.arm<-.5)&(s.P[:,1]<waist+.08),lambda s:.010+.016*sm(0,.5,s.leg)+.012*sm(.9,1.6,s.leg)+W.get('looselegs',0)*sm(0,.4,s.leg),[lambda P,a,l:l-1.80,lambda P,a,l:np.where(l<.2,P[:,1]-(belt+.022),-1)],lambda R,a,l:np.maximum(sm(belt-.03,belt-.005,R[:,1]),sm(1.70,1.76,l)),[wall],'legs',(.42,.42,.42),('hippocket','knee','belt')+(('thighpocket',) if W.get('cargo') else ()))
    if W['kind']=='over':
        s2=W.get('over',1.25);hem2=hip+.02
        fine['over']=make('over',lambda s:(s.arm<s2+.5)&(s.leg<.5),lambda s:.020+.018*sm(top-.05,top-.3,s.P[:,1])*(s.arm<0)+.012*sm(.0,.5,s.arm)+W.get('loose',0),[lambda P,a,l:a-s2,lambda P,a,l:np.where(a<0,hem2-P[:,1],-1),lambda P,a,l:P[:,1]-(top+.022)+.5*np.maximum(P[:,0]-H[B['neck']][0],0),lambda P,a,l:np.where((a<0)&(P[:,0]>H[B['chest']][0]+.02),.032+.05*sm(top-.12,top-.45,P[:,1])-np.abs(P[:,2]),-1)],lambda R,a,l:np.maximum.reduce([sm(top-.03,top,R[:,1]+.5*np.maximum(R[:,0]-H[B['neck']][0],0)),.06+.4*np.maximum(sm(-.02,.12,a)*(a>=0),sm(top-.15,top-.08,R[:,1])),sm(s2-.09,s2-.05,a)*.6]),[wall,fine['tee'],fine['legs']],'top',W.get('cloth',(.42,.42,.42)),('chestpocket',),soft=4)
    if W['kind']=='tied':fine['knot']=tied(S,H,belt,(.42,.42,.42),rng,spec.get('seed',1))
    if W['kind']=='suit':
        fine['suit']=make('suit',lambda s:(s.leg<1.95)&(s.arm<sl+.5),lambda s:.012+.016*sm(top-.05,top-.3,s.P[:,1])*(s.leg<0)+.008*sm(.1,.6,s.arm)+.014*sm(0,.5,s.leg)+.012*sm(.9,1.6,s.leg)+W.get('loose',0),[lambda P,a,l:l-1.80,lambda P,a,l:a-sl,lambda P,a,l:P[:,1]-(top+.026)+.55*np.maximum(P[:,0]-H[B['neck']][0]-.0,0)],lambda R,a,l:np.maximum.reduce([sm(top-.03,top-.0,R[:,1]+.55*np.maximum(R[:,0]-H[B['neck']][0],0)),sm(1.70,1.76,l),sm(sl-.09,sl-.05,a)*(1 if roll else 0),.9*np.exp(-((R[:,1]-belt)/.02)**2)*(a<0),np.full(len(a),.03)]),[wall],'suit',(.42,.42,.42),('chestpocket','zip','belt','hippocket','knee')+(('thighpocket',) if W.get('cargo') else ()))
    boot=garment('boot',S,lambda s:s.leg>1.35,lambda s:.007+.003*sm(.05,.02,s.P[:,1]),smooth=.35,cuts=[lambda P,a,l:1.52-l],rect='boot');P=pos(boot);N=objnormals(boot);flat=sm(.016,.004,P[:,1]);hz=N*[1,0,1];P=P+hz*(.005*sm(.012,.006,P[:,1]))[:,None];ground=P[:,1]<.010;P[:,1]=np.where(ground,-SOLE+np.maximum(0,P[:,1]-.006)*6,P[:,1]);put(boot,P);c=np.array(W.get('boot',(.045,.038,.032)));C=np.tile(c,(len(P),1))*(1+.35*head.fbm(P,45,4,4))[:,None];mid=(np.abs(P[:,2])-np.abs(H[B['footL']][2]))
    C*=np.where(P[:,1]<.006,.42,1)[:,None]*(1-.55*edge(P[:,1]-.007,.002))[:,None];lace=(np.abs(mid-.0)<.020)&(P[:,1]>.055)&(N[:,0]>.25);C=np.where((lace&(np.mod(P[:,1]*62,1)<.30))[:,None],np.array([.10,.095,.085]),C);head.color(boot,np.clip(C,.004,.5));fine['boot']=boot
    # the skin that is in view
    arm,leg=cloth.coords(Q,body.WT,H);ne=H[B['neck']];keep=(leg<-.5)&((arm>sl-.42)|(arm<0)&(Q[:,1]>top-spec.get('open',.075 if W['kind']!='suit' else .09))&(np.abs(Q[:,2])<.105));keep[[i for g in('helper-genital',) for f in mh.G[g] for i in f]]=False
    bag=np.zeros(len(Q),bool)
    for f,t in zip(mh.G['body'],mh.GT['body']):
        u=mh.VT[t].mean(0)
        if u[0]>.75 and u[1]<.14:bag[f]=1
    bag&=body.WT[:,[B['head'],B['jaw']]].sum(1)>.5;K.bag=bag*1.;K.bag[K.lips>.35]=0
    skin=K.mesh(keep,1 if quick else 2);log('skin',len(K.P));near=hair.Near(K.P,K.N);fine['eye']=join(hair.eyes(K),'eyes');fine['brow']=join(hair.brows(K,near,rng),'brow') if K.look.get('brow',1) else None;fine['skin']=skin
    if K.look.get('style'):fine['coat']=coat(K,skin,near);fine['hair']=join(hair.make(K,near,rng)+[under(K,fine['coat'])],'hair');log('hair')
    return dict(spec=spec,Q=Q,H=H,tip=tip,meas=meas,K=K,fine=fine,near=near,log=log,arm=arm,wall=wall)
