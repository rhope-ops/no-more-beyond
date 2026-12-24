"""From the fine pieces to the small meshes of the page with one picture for colour and one for the direction of the surface (rest pose, space of the page)."""
import bpy,bmesh,numpy as np,view,cloth
from cloth import sel,pos
SIZE=2048 # baked double and made smaller at the end, so that thin hairs are soft
RECT=dict(head=(0,0,.5,.5),hand=(.5,0,.75,.25),hair=(.5,.25,.75,.5),eye=(.75,0,.8125,.0625),more=(.8125,0,1,.1875),boot=(.75,.25,1,.5),top=(0,.5,.5,1),legs=(.5,.5,1,1),suit=(0,.5,1,1),fit=(.75,.1875,1,.25))
def unwrap(o,label,turn=True):
    """label: a number for each polygon; an edge between two numbers is a seam"""
    me=o.data;e2={}
    for p in me.polygons:
        for k in p.edge_keys:e2.setdefault(k,[]).append(label[p.index])
    for e in me.edges:l=e2.get(e.key,[0]);e.use_seam=len(set(l))>1
    if not me.uv_layers:me.uv_layers.new(name='UVMap')
    sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.004);bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.008,rotate=turn);bpy.ops.object.mode_set(mode='OBJECT')
def uvs(o):
    a=np.empty(len(o.data.loops)*2,np.float32);o.data.uv_layers.active.data.foreach_get('uv',a);return a.reshape(-1,2)
def place(o,rect):
    x0,y0,x1,y1=RECT[rect];u=uvs(o);lo=u.min(0);hi=u.max(0);u=(u-lo)/max(hi-lo);m=5/SIZE;k=np.array([x1-x0-2*m,y1-y0-2*m]);
    if rect in('head','top','legs','boot','hand','hair','suit'):u=u/np.maximum(u.max(0),1e-6)
    u=u*k+[x0+m,y0+m];o.data.uv_layers.active.data.foreach_set('uv',u.astype(np.float32).ravel())
def copy(o,name):
    c=o.copy();c.data=o.data.copy();c.name=name;bpy.context.collection.objects.link(c);return c
def fewer(o,n,care=None,keep=1.):
    """collapse to n triangles. care: a point group where the detail stays"""
    sel(o);m=o.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t');k=len(o.data.polygons)
    if k<=n:return o
    m=o.modifiers.new('d','DECIMATE');m.ratio=n/k
    if care:m.vertex_group=care;m.vertex_group_factor=keep;m.invert_vertex_group=True
    bpy.ops.object.modifier_apply(modifier='d');return o
def emit(o,white=False):
    for m in o.data.materials:
        t=m.node_tree
        if t.nodes.get('EM'):
            e=t.nodes['EM'];[t.links.remove(l) for l in list(e.inputs[0].links)]
            if white:e.inputs[0].default_value=(1,1,1,1)
            else:t.links.new([n for n in t.nodes if n.type=='VERTEX_COLOR'][0].outputs[0],e.inputs[0])
            continue
        e=t.nodes.new('ShaderNodeEmission');e.name='EM';c=[n for n in t.nodes if n.type=='VERTEX_COLOR'][0];t.links.new(c.outputs[0],e.inputs[0]) if not white else setattr(e.inputs[0],'default_value',(1,1,1,1));t.links.new(e.outputs[0],[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0].inputs[0])
class Baker:
    def __init__(s):
        s.img={}
        for k in('col','nrm','ao','cov'):
            i=bpy.data.images.new(k,SIZE,SIZE,alpha=True,float_buffer=True);i.colorspace_settings.name='Non-Color';i.generated_color=(0,0,0,0);s.img[k]=i
        s.mat=bpy.data.materials.new('low');s.mat.use_nodes=True;s.node=s.mat.node_tree.nodes.new('ShaderNodeTexImage');s.mat.node_tree.nodes.active=s.node
        c=bpy.context.scene;c.render.engine='CYCLES';c.cycles.device='CPU';c.cycles.use_denoising=False
        if not c.world:c.world=bpy.data.worlds.new('w')
        c.world.light_settings.distance=.05
    def bake(s,low,high,out=.012,what=('col','nrm','ao'),far=.03):
        c=bpy.context.scene;low.data.materials.clear();low.data.materials.append(s.mat)
        for k in what:
            for h in high:
                if k in('col','cov'):emit(h,k=='cov')
            bpy.ops.object.select_all(action='DESELECT');[h.select_set(True) for h in high];low.select_set(True);bpy.context.view_layer.objects.active=low;s.node.image=s.img[k];c.cycles.samples={'col':4,'nrm':4,'ao':10,'cov':4}[k]
            kw=dict(use_selected_to_active=True,cage_extrusion=out,max_ray_distance=far,margin=0 if k=='cov' else 10,margin_type='EXTEND',use_clear=False)
            if k=='nrm':bpy.ops.object.bake(type='NORMAL',normal_space='OBJECT',**kw)
            elif k=='ao':bpy.ops.object.bake(type='AO',**kw)
            else:bpy.ops.object.bake(type='EMIT',**kw)
    def get(s,k):
        a=np.empty(SIZE*SIZE*4,np.float32);s.img[k].pixels.foreach_get(a);h=SIZE//2;a=a.reshape(h,2,h,2,4);w=(a[...,3:]>.5)*1.;n=w.sum((1,3));c=(a[...,:3]*w).sum((1,3))/np.maximum(n,1);return np.concatenate([c,n/4],-1)
def arrays(o,bones):
    """points of a joined low mesh: P, UV, bones (4), weights (4), triangles. A point is one for each UV"""
    sel(o);m=o.modifiers.new('t','TRIANGULATE');bpy.ops.object.modifier_apply(modifier='t');me=o.data;P=pos(o);uv=uvs(o);L=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',L);name=[g.name for g in o.vertex_groups];W=np.zeros((len(P),len(bones)))
    for v in me.vertices:
        for g in v.groups:
            if name[g.group] in bones:W[v.index,bones[name[g.group]]]+=g.weight
    key=np.round(np.c_[L[:,None],uv*4096]).astype(np.int64);_,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);v=L[first];w=W[v];b=np.argsort(-w,1)[:,:4];w=np.take_along_axis(w,b,1);w/=np.maximum(w.sum(1,keepdims=True),1e-9);return P[v],uv[first],b,w,inv.reshape(-1,3)
