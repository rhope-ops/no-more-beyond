"""Clothes: the close suit of the base mesh, cut, made wider and draped on the body by the cloth simulation of Blender. Space of the page (body.py)."""
import bpy,bmesh,numpy as np,source as mh,body,view
from body import B,WT
TI=np.unique([i for f in mh.G['helper-tights'] for i in f]);TF=mh.G['helper-tights'];TV=mh.GT['helper-tights']
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def adjacency(n,F):
    e=np.array([(f[i],f[(i+1)%len(f)]) for f in F for i in range(len(f))]);e=np.unique(np.sort(e,1),axis=0);return e
def relax(P,F,it,k=.5,hold=None):
    e=adjacency(len(P),F);n=np.zeros(len(P));np.add.at(n,e[:,0],1);np.add.at(n,e[:,1],1);n=np.maximum(n,1)[:,None];P=P.copy();h=np.ones((len(P),1)) if hold is None else 1-hold[:,None]
    for _ in range(it):
        a=np.zeros_like(P);np.add.at(a,e[:,0],P[e[:,1]]);np.add.at(a,e[:,1],P[e[:,0]]);P+=h*k*(a/n-P)
    return P
def normals(P,F):
    N=np.zeros_like(P)
    for f in F:
        f=list(f);n=np.cross(P[f[2]]-P[f[0]],P[f[-1]]-P[f[1]]);N[f]+=n
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def coords(P,W,H):
    """where a point is on the body: arm 0 at the shoulder, 1 at the elbow, 2 at the wrist (-1: not on an arm); leg 0 hip, 1 knee, 2 ankle"""
    arm=np.full(len(P),-1.);leg=np.full(len(P),-1.)
    for s in 'LR':
        wa=W[:,[B[b+s] for b in ['uarm','uarmT','farm','farmT','hand']+[f'f{x}{y}' for x in range(1,6) for y in(1,2,3)]]].sum(1);a,b,c=(H[B[x+s]] for x in('uarm','farm','hand'))
        t1=((P-a)@(b-a))/((b-a)@(b-a));t2=((P-b)@(c-b))/((c-b)@(c-b));t=np.where(t1<1,t1,1+np.maximum(t2,0));on=wa>.35;arm[on]=t[on]
        wl=W[:,[B[b+s] for b in('thigh','thighT','shin','foot','toe')]].sum(1);a,b,c=(H[B[x+s]] for x in('thigh','shin','foot'))
        t1=((P-a)@(b-a))/((b-a)@(b-a));t2=((P-b)@(c-b))/((c-b)@(c-b));t=np.where(t1<1,t1,1+np.maximum(t2,0));on=wl>.4;leg[on]=t[on]
    return arm,leg
class Suit:
    """the close suit of one person as arrays, and what is needed to cut from it"""
    def __init__(s,Q,H):
        s.m={int(i):k for k,i in enumerate(TI)};s.P=Q[TI];s.F=[[s.m[i] for i in f] for f in TF];s.UV=TV;s.W=WT[TI];s.H=H
        s.N=normals(s.P,s.F);s.arm,s.leg=coords(s.P,s.W,H);s.top=H[B['neck']][1];s.hip=H[B['thighL']][1];s.soft=relax(s.P,s.F,14,.5)
        s.waist=H[B['spineB']][1]
def garment(name,suit,keep,ease,smooth=.8,cuts=(),div=2,rect='top'):
    """a Blender mesh with the attributes bone0.. as vertex groups. keep(P,arm,leg): which points; cuts: numbers for each point of the fine mesh, from (P, arm, leg); what is over 0 goes away. The cloth lies flat in one front and one back piece"""
    k=keep(suit);F=[(f,t) for f,t in zip(suit.F,suit.UV) if all(k[i] for i in f)];P=suit.P*(1-smooth)+suit.soft*smooth;P=P+normals(P,suit.F)*ease(suit)[:,None]
    ids=np.unique([i for f,_ in F for i in f]);m={int(i):j for j,i in enumerate(ids)};me=bpy.data.meshes.new(name);me.from_pydata(view.tob(P[ids]).tolist(),[],[[m[i] for i in f] for f,_ in F]);uv=me.uv_layers.new(name='UVMap').data;c=0
    for f,t in F:
        for j in t:uv[c].uv=mh.VT[j];c+=1
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    for b in range(len(body.BONES)):
        w=suit.W[ids,b]
        if w.max()>1e-4:
            g=o.vertex_groups.new(name=body.BONES[b])
            for v in np.nonzero(w>1e-4)[0]:g.add([int(v)],float(w[v]),'REPLACE')
    import low
    ax=np.einsum('vb,bj->vj',suit.W[ids],suit.H);fr=(P[ids]-ax)[:,0]
    for b,off in(('hips',-.02),('spineA',.01),('spineB',.02),('chest',.035),('neck',.0),('clavL',.0),('clavR',.0)):fr-=suit.W[ids,B[b]]*off
    fr=relax(np.repeat(fr[:,None],3,1),[[m[i] for i in f] for f,_ in F],6)[:,0]
    low.unwrap(o,[int(np.mean([fr[m[i]] for i in f])>0) for f,_ in F],False);low.place(o,rect)
    sel(o);md=o.modifiers.new('s','SUBSURF');md.levels=div;bpy.ops.object.modifier_apply(modifier='s')
    for c in cuts:
        P=pos(o);W=np.zeros((len(P),len(body.BONES)))
        for v in o.data.vertices:
            for g in v.groups:W[v.index,B[o.vertex_groups[g.group].name]]=g.weight
        cut(o,c(P,*coords(P,W,suit.H)))
    o.data.shade_smooth();return o
def cut(o,f):
    """cuts the mesh along f = 0; the part with f over 0 goes away"""
    bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();val={v:float(f[v.index]) or -1e-9 for v in bm.verts};val={v:(x if abs(x)>1e-5 else -1e-5) for v,x in val.items()};new=set()
    for e in list(bm.edges):
        a,b=e.verts;x,y=val[a],val[b]
        if x*y<0:
            _,v=bmesh.utils.edge_split(e,a,x/(x-y));val[v]=0;new.add(v)
    for fc in list(bm.faces):
        q=[v for v in fc.verts if v in new]
        if len(q)==2 and not any(q[1] in e.verts for e in q[0].link_edges if e in fc.edges):bmesh.utils.face_split(fc,q[0],q[1])
    bmesh.ops.delete(bm,geom=[fc for fc in bm.faces if max(val[v] for v in fc.verts)>1e-6],context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(o.data);bm.free();o.data.update()
def sel(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def pos(o):
    a=np.empty(len(o.data.vertices)*3,np.float32);o.data.vertices.foreach_get('co',a);return view.fromb(a.reshape(-1,3).astype(float))
def put(o,P):o.data.vertices.foreach_set('co',view.tob(P).astype(np.float32).ravel());o.data.update()
def drape(o,walls,pin,frames=36,shrink=-.03,mass=.35,bend=3.,stiff=15,thick=.004,soft=2):
    """wall: the body as an obstacle. pin: 0..1 for each point"""
    import hashlib,os
    key=hashlib.md5(b''.join([pos(o).astype(np.float32).tobytes(),np.asarray(pin,np.float32).tobytes(),repr((frames,shrink,mass,bend,stiff,thick,soft)).encode()]+[pos(w).astype(np.float32).tobytes() for w in walls])).hexdigest();os.makedirs('cache',exist_ok=True);kept=f'cache/{key}.npy'
    if os.path.exists(kept):put(o,np.load(kept));return
    g=o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin>1e-3)[0]:g.add([int(i)],float(pin[i]),'REPLACE')
    for wall in walls:
        if not wall.collision:sel(wall);bpy.ops.object.modifier_add(type='COLLISION')
        wall.collision.thickness_outer=thick;wall.collision.cloth_friction=8
    m=o.modifiers.new('cloth','CLOTH');s=m.settings;s.quality=5;s.mass=mass;s.tension_stiffness=s.compression_stiffness=stiff;s.shear_stiffness=6;s.bending_stiffness=bend;s.air_damping=2;s.tension_damping=s.compression_damping=8;s.vertex_group_mass='pin';s.pin_stiffness=1;s.shrink_min=shrink
    m.collision_settings.distance_min=thick;m.collision_settings.collision_quality=3;m.collision_settings.use_self_collision=False;m.point_cache.frame_start=1;m.point_cache.frame_end=frames
    sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames
    for f in range(1,frames+1):sc.frame_set(f)
    sel(o);bpy.ops.object.modifier_apply(modifier='cloth');o.vertex_groups.remove(o.vertex_groups['pin']);sc.frame_set(1)
    F=[tuple(p.vertices) for p in o.data.polygons]
    if soft:put(o,relax(pos(o),F,soft,.5))
    np.save(kept,pos(o))
