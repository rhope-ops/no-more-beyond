"""quick look at a person: look.py NAME out.jpg [yaw] [at z] [dist] [lens] [samples]"""
import bpy,sys,math,mathutils
n,out=sys.argv[1:3];yaw,z,dist,lens,sm=[float(x) for x in (sys.argv[3:]+[None]*5)[:5] if x] + [35,1.0,4.2,50,24][len(sys.argv[3:]):]
bpy.ops.wm.open_mainfile(filepath=f'/tmp/claude-0/s/709436638306/scratchpad/dark/cast/{n}.blend')
s=bpy.context.scene;c=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',c);s.collection.objects.link(o);s.camera=o;y=math.radians(yaw)
at=mathutils.Vector((0,-.1,z));o.location=at+mathutils.Vector((math.sin(y)*dist,-math.cos(y)*dist,.25));o.rotation_euler=(at-o.location).to_track_quat('-Z','Y').to_euler();c.lens=lens
for loc,e,sz,col in(((-2.5,-1.5,2.4),90,.7,(1,.95,.9)),((2.5,2,2.2),45,.5,(.7,.75,1)),((0,-3,1),6,2,(1,1,1))):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;l.color=col;q=bpy.data.objects.new('l',l);q.location=loc;q.rotation_euler=(at-q.location).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(q)
bpy.ops.mesh.primitive_plane_add(size=20)
s.render.engine='CYCLES';s.cycles.samples=int(sm);s.cycles.use_denoising=True;s.render.resolution_x=600;s.render.resolution_y=800;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.render.image_settings.file_format='JPEG';s.render.filepath=out
s.cycles.time_limit=100
bpy.ops.render.render(write_still=True)
