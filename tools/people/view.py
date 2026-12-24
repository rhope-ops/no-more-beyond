"""render helpers for a look at one or more meshes in Blender"""
import bpy,math,numpy as np
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def tob(P):P=np.asarray(P);return np.stack([-P[:,2],-P[:,0],P[:,1]],1) # page -> Blender: the person looks to -y, up is z
def fromb(P):P=np.asarray(P);return np.stack([-P[:,1],P[:,2],-P[:,0]],1)
def mesh(name,P,fs,col=(.5,.5,.5),off=(0,0,0),rough=.7):
    ids=np.unique([i for f in fs for i in f]);m={int(i):k for k,i in enumerate(ids)};me=bpy.data.meshes.new(name);me.from_pydata((tob(P[ids])+off).tolist(),[],[[m[i] for i in f] for f in fs]);me.shade_smooth();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    ma=bpy.data.materials.new(name);ma.use_nodes=True;b=ma.node_tree.nodes['Principled BSDF'];b.inputs[0].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;me.materials.append(ma);return o,ids
def shoot(path,at=(0,0,.9),yaw=0,dist=5,lens=60,res=(900,900),samples=24):
    s=bpy.context.scene
    if not s.camera:
        c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);s.collection.objects.link(co);s.camera=co
        for loc,e,z in(((-2,-3,3.4),160,2),((3,-1,2.5),40,2),((1,3,3),90,1.5)):
            l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=z;lo=bpy.data.objects.new('l',l);lo.location=loc;s.collection.objects.link(lo);c2=lo.constraints.new('TRACK_TO');t=bpy.data.objects.get('T') or bpy.data.objects.new('T',None)
            if t.name not in s.collection.objects:s.collection.objects.link(t)
            t.location=(0,0,1.2);c2.target=t
        w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=.35;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.6,1)
    c=s.camera;y=math.radians(yaw);c.location=(at[0]+math.sin(y)*dist,at[1]-math.cos(y)*dist,at[2]+.1*dist*.3);d=[at[i]-c.location[i] for i in range(3)];import mathutils;c.rotation_euler=mathutils.Vector(d).to_track_quat('-Z','Y').to_euler();c.data.lens=lens
    s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=False;s.render.resolution_x,s.render.resolution_y=res;s.render.filepath=path;s.view_settings.view_transform='AgX';bpy.ops.render.render(write_still=True)
