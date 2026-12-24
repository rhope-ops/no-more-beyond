"""Makes one person whole, then the small meshes and the two pictures, into out/NAME.npz"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np,bpy,hair,build,cast,low,view,cloth,body,source as mh
from cloth import pos,sel
MAT=dict(skin=0,hand=0,tee=2,legs=1,suit=1,over=1,knot=1,boot=3,coat=4,eye=5,fit=6)
def cage(K,keep,rect,lab):
    """the skin of the base mesh, unfolded, as the start of the small mesh"""
    F=[f for f in mh.G['body'] if all(keep[i] for i in f)];o,ids=view.mesh('low-'+rect,K.Q,F);W=body.WT[ids]
    for i,b in enumerate(body.BONES):
        if W[:,i].max()>1e-3:
            g=o.vertex_groups.new(name=b)
            for v in np.nonzero(W[:,i]>1e-3)[0]:g.add([int(v)],float(W[v,i]),'REPLACE')
    low.unwrap(o,[lab(f) for f in F]);low.place(o,rect);return o,ids
def run(n,size=(9000,3500,620),quick=False):
    p=build.person(cast.CAST[n],quick);K,fine,log,H=p['K'],p['fine'],p['log'],p['H'];Q=K.Q;arm=p['arm'];b=low.Baker();L=[];B=body.B
    bag=np.zeros(len(Q),bool)
    for f,t in zip(mh.G['body'],mh.GT['body']):
        u=mh.VT[t].mean(0)
        if u[0]>.75 and u[1]<.14:bag[f]=1
    top=p['K'].H[B['neck']][1];hk=(arm<0)&(Q[:,1]>top-cast.CAST[n].get('open',.075 if cast.CAST[n]['wear']['kind']!='suit' else .09))&(np.abs(Q[:,2])<.105);sl=cast.CAST[n]['wear'].get('sleeve',.6);ak=arm>sl-.42;ak&=arm>=0
    ear=K.A['ear']>.45;c0=K.c[0]-.02
    def lab(f):
        if all(bag[i] for i in f):return 9
        if all(ear[i] for i in f):return 5+int(Q[f,2].mean()>0)
        x=Q[f].mean(0);return int(x[2]>0) if x[0]<c0 else 2
    # the head is laid flat by hand: round the axis of the head, with more room for the face; ears and the bag of the mouth lie beside it
    def hole(f): # the inner side of the lids and the hole behind the eye: the eye covers it
        m=Q[f].mean(0);n=np.cross(Q[f[2]]-Q[f[0]],Q[f[3]]-Q[f[1]]);return any(np.linalg.norm(m-H[B['eye'+s]])<.024 and np.dot(n,m-H[B['eye'+s]])<0 for s in 'LR')
    F=[f for f in mh.G['body'] if all(hk[i] for i in f) and not hole(f)];labs=[lab(f) for f in F];Qs=Q-cloth.normals(Q,mh.G['body'])*((.008*cloth.sm(top-.004,top-.035,Q[:,1]))+.006*cloth.sm(.006,.022,K.line(Q))*(K.A['head']>.5)*(K.A['ear']<.3)*(1 if fine.get('coat') else 0))[:,None];o,ids=view.mesh('low-head',Qs,F);W=body.WT[ids]
    for i,bn in enumerate(body.BONES):
        if W[:,i].max()>1e-3:
            g=o.vertex_groups.new(name=bn)
            for v in np.nonzero(W[:,i]>1e-3)[0]:g.add([int(v)],float(W[v,i]),'REPLACE')
    uv=o.data.uv_layers.new(name='UVMap').data;c=np.array([K.c[0]-.012,0,0]);d=Q-c;th=np.degrees(np.arctan2(d[:,2],d[:,0]));r=np.minimum(np.hypot(d[:,0],d[:,2]),.105);rad=d/np.maximum(np.linalg.norm(d*[1,0,1],axis=1,keepdims=True),1e-6)*[1,0,1];ey=K.eye[1];s1=cloth.sm(ey-.03,ey+.05,Q[:,1])*2-1;vv=Q[:,1]+.55*s1*(.10-r);lo,hi=vv[hk].min(),vv[hk].max();lo=max(lo,Q[hk][:,1].min()-.03);vv=np.interp(vv,[lo,K.mouth[1]-.055,ey+.075,hi],[0,.17,.80,1]);lo,hi=0,1;nl=0
    fold=[]
    for f,l in zip(F,labs): # a face that looks inwards (inner side of a lid, a nostril, a lip) gets a place of its own, else it would lie over the outer skin
        u2=np.stack([.5+.5*np.sign(th[f])*(np.abs(th[f])/180)**.68,(vv[f]-lo)/(hi-lo)],1);p1,p2=u2[2]-u2[0],u2[3]-u2[1];fold.append(p1[0]*p2[1]-p1[1]*p2[0])
    sgn=np.sign(np.median(fold))
    for f,l,ar in zip(F,labs,fold):
        inner=l<5 and np.abs(th[f]).max()<150 and ar*sgn<=2e-7
        for i in f:
            if l==9:q=[.90+.09*np.clip((Q[i,0]-K.mouth[0])/.06+.8,0,1),.02+.10*np.clip((Q[i,1]-K.mouth[1])/.05+.5,0,1)]
            elif l>4:e=K.ear;q=[(.02 if l==5 else .14)+.10*np.clip((Q[i,0]-e[0])/.055+.5,0,1),.02+.12*np.clip((Q[i,1]-e[1])/.085+.5,0,1)]
            else:
                a=th[i];cz=Q[f][:,2].mean();a=abs(a)*np.sign(cz) if abs(a)>150 else a;q=[.5+.5*np.sign(a)*(abs(a)/180)**.68,.16+.84*np.clip((vv[i]-lo)/(hi-lo),0,1)]
                if inner:q=[.28+.58*np.clip(q[0]-.25,0,1),.005+.14*np.clip((q[1]-.4)/.5,0,1)]
            uv[nl].uv=q;nl+=1
    low.place(o,'head')
    g=o.vertex_groups.new(name='_care')
    for k,i in enumerate(ids):
        d=min(np.linalg.norm(Q[i]-K.H[B['eye'+s]]) for s in 'LR');w=0 if bag[i] else .35+.65*float(max(np.exp(-(d/.028)**2),np.exp(-(np.linalg.norm(Q[i]-K.mouth)/.035)**2))) if Q[i][0]>K.c[0] else .3
        g.add([k],float(min(1,w)),'REPLACE')
    head=low.fewer(o,3000,'_care',.3);S=[('skin',head,[x for x in(fine['skin'],fine['brow']) if x])]
    def inner(f): # the side of an arm that looks to the body and ahead. The way along the arm does not count
        q=Q[f].mean(0);sd='R' if q[2]>0 else 'L';h=K.H;arm3=q[1]>h[B['farm'+sd]][1];x,y=(h[B['uarm'+sd]],h[B['farm'+sd]]) if arm3 else (h[B['farm'+sd]],h[B['hand'+sd]]);v=(y-x)/np.linalg.norm(y-x);r=q-x;r=r-v*np.dot(r,v);return int(np.dot(r,[.45,0,-.9*np.sign(q[2])])>0)
    if ak.any():
        o,ids=cage(K,ak,'hand',lambda f:(2 if Q[f,2].mean()>0 else 0)+inner(f));S.append(('hand',low.fewer(o,1500),[fine['skin']]))
    for k,num in(('suit',2700),('tee',900 if fine.get('over') else 1300),('legs',1400),('over',1500),('knot',500),('boot',600)):
        if fine.get(k):
            c=low.copy(fine[k],'low-'+k)
            if k=='tee' and fine.get('over'): # only what the open overshirt shows; the rest would come through at the arms
                import bmesh;bm=bmesh.new();bm.from_mesh(c.data);nb=K.H[B['chest']][0]
                gone=[f for f in bm.faces if not((lambda q:(-q.y>nb-.02 and abs(q.x)<(.115 if q.z<top-.14 else .07)) or (q.z>top-.02 and -q.y>K.H[B['neck']][0]+.02 and abs(q.x)<.07))(f.calc_center_median()))];bmesh.ops.delete(bm,geom=gone,context='FACES');bm.to_mesh(c.data);bm.free()
            S.append((k,low.fewer(c,num),[fine[k]]))
    o=low.copy(fine['eye'],'low-eye');
    log('pieces')
    if fine.get('coat'):low.place(fine['coat'],'hair');S.append(('coat',low.fewer(fine['coat'],900),[fine['hair']]))
    # eyes: a small ball, its picture is seen from the front
    ey=[]
    for s in 'lr':
        e,ii=view.mesh('le',Q,mh.G[f'helper-{s}-eye']);c=Q[ii].mean(0);c=(Q[ii].max(0)+Q[ii].min(0))/2;uv=e.data.uv_layers.new(name='UVMap').data;P=pos(e);
        for lp in e.data.loops:
            q=P[lp.vertex_index]-c;r=np.arccos(np.clip(q[0]/np.linalg.norm(q),-1,1))/np.pi;a=np.arctan2(q[1],q[2]);uv[lp.index].uv=(.5+.48*min(1,r*1.35)*np.cos(a),.5+.48*min(1,r*1.35)*np.sin(a))
        g=e.vertex_groups.new(name='eye'+s.upper());g.add(list(range(len(P))),1.,'REPLACE');ey.append(e)
    e=build.join(ey,'low-eye');bpy.data.objects.remove(o);u=low.uvs(e);r0=low.RECT['eye'];w0=r0[2]-r0[0];e.data.uv_layers.active.data.foreach_set('uv',(u*w0+[r0[0],r0[1]]).astype(np.float32).ravel());S.append(('eye',low.fewer(e,170),[]))
    for k,lo,hi in S:
        lo.hide_render=True
    fine['coat'] and setattr(fine['coat'],'hide_render',True) if fine.get('coat') else None
    for k,lo,hi in S:
        for x in fine.values():
            if x and x.name!='coat':x.hide_render=False
        lo.hide_render=False
        if k=='coat':b.bake(lo,hi,.010,('col','nrm','ao','cov'),.048)
        elif k=='eye':pass # its picture is painted below
        else:b.bake(lo,hi,.010 if k=='skin' else .006 if k=='hand' else .014,('col','nrm','ao'),.020 if k=='skin' else .014 if k=='hand' else .032)
        lo.hide_render=True;log('baked',k,len(lo.data.polygons))
    out={};base=min(num0:=size[0],sum(len(l.data.polygons) for _,l,_ in S));out['meas']=np.array(sorted((k,float(v)) for k,v in p['meas'].items()),dtype=object)
    for lv,num in enumerate(size):
        parts=[]
        for k,lo,_ in S:
            q=low.copy(lo,'x');r=min(1,num/base);kk=max({'eye':(170,60,16),'skin':(9999,900,150),'hand':(9999,360,60),'coat':(9999,300,70)}.get(k,(9999,0,0))[lv] if lv else 0,int(len(lo.data.polygons)*r));q=low.fewer(q,kk,'_care' if k=='skin' else None,.3);a=low.arrays(q,B);parts.append((*a,np.full(len(a[0]),MAT[k])));bpy.data.objects.remove(q)
        o0=0;T=[]
        for a in parts:T.append(a[4]+o0);o0+=len(a[0])
        for j,nm in enumerate(('P','UV','bone','share')):out[f'{nm}{lv}']=np.concatenate([a[j] for a in parts])
        out[f'mat{lv}']=np.concatenate([a[5] for a in parts]);out[f'T{lv}']=np.concatenate(T);log('level',lv,len(out[f'T{lv}']),len(out[f'P{lv}']))
    for k in('col','nrm','ao','cov'):out[k]=b.get(k).astype(np.float16)
    r0=low.RECT['eye'];sz=low.SIZE//2;n0=round((r0[2]-r0[0])*sz);x0,y0=round(r0[0]*sz),round(r0[1]*sz);g=(np.arange(n0)+.5)/n0;X,Y=np.meshgrid((g-.5)/.48,(g-.5)/.48);r=np.hypot(X,Y);a=np.clip(r/1.35,0,1)*np.pi;an=np.arctan2(Y,X);C=hair.iris(K.look,np.degrees(a).ravel(),an.ravel()).reshape(n0,n0,3);N=np.stack([np.cos(a),np.sin(a)*np.sin(an),np.sin(a)*np.cos(an)],-1);Nb=np.stack([-N[...,2],-N[...,0],N[...,1]],-1)*.5+.5
    out['col'][y0:y0+n0,x0:x0+n0,:3]=C;out['nrm'][y0:y0+n0,x0:x0+n0,:3]=Nb
    for k in('col','nrm','ao'):out[k][y0:y0+n0,x0:x0+n0,3]=1
    out['ao'][y0:y0+n0,x0:x0+n0,:3]=1
    out['H']=p['H'];out['tipL']=p['tip']['L'];out['tipR']=p['tip']['R'];os.makedirs('out',exist_ok=True);np.savez('out/'+n+'.npz',**out);log('done')
