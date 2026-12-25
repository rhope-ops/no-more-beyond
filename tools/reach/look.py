"""Blender (Cycles) set-up of the Reach studies: picture size, meshes with paint, sun, camera, plain clay. Reads game models from the folder REACH_WORK."""
import bpy, numpy as np, os
from mathutils import Vector
def reset(w=640,h=360,spp=24,thr=2):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene
    s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.max_bounces=4; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.04
    s.render.threads_mode='FIXED'; s.render.threads=thr; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=92
    wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True; return s
def world(c,e): b=bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=e
def mesh(name,V,F,mat=None,smooth=True,A=None):
    V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); F=F[:,:3] if F.shape[1]==4 and (F[:,2]==F[:,3]).all() else F; me=bpy.data.meshes.new(name); n=F.shape[1]
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,n,dtype=np.int32))
    A is None or me.attributes.new('a','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.asarray(A,np.float32).ravel()); me.update(calc_edges=True); me.validate(); me.polygons.foreach_set('use_smooth',np.full(len(me.polygons),smooth)); 
    if name in('bone','thick','steel'): me.set_sharp_from_angle(angle=.55)
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if mat: me.materials.append(mat)
    return o
def clay(name,c,r=.75,em=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    return m
WORK=os.environ.get('REACH_WORK','.') # the folder with the game models that `reach.py models` wrote
def game(name): # a game model, y up -> z up
    B=np.fromfile(os.path.join(WORK,name+'.bin'),np.float32).reshape(-1,10); P=np.stack([B[:,0],-B[:,2],B[:,1]],1); return P,B[:,3:6],B[:,6:10]
def sun(d,e,col=(1,1,1),ang=.01):
    l=bpy.data.lights.new('s','SUN'); l.energy=e; l.color=col; l.angle=ang; o=bpy.data.objects.new('s',l); bpy.context.collection.objects.link(o); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); return o
def cam(p,t,lens=50,roll=0,shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=1e5; c.clip_start=.1; c.shift_x,c.shift_y=shift; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); q=(Vector(t)-Vector(p)).to_track_quat('-Z','Y'); o.location=p; o.rotation_euler=q.to_euler(); o.rotation_euler.rotate_axis('Z',roll); bpy.context.scene.camera=o; return o
