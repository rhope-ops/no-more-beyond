import bpy,time
bpy.ops.wm.read_factory_settings(use_empty=False)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=32;s.render.resolution_x=960;s.render.resolution_y=540;s.cycles.use_denoising=True;s.render.filepath='/tmp/claude-0/s/709436638306/scratchpad/dark/t0.png'
print(bpy.app.version, [x.identifier for x in s.view_settings.bl_rna.properties['view_transform'].enum_items], [x.identifier for x in s.cycles.bl_rna.properties['denoiser'].enum_items])
s.view_settings.view_transform='AgX'
print([x for x in dir(s.view_settings)if 'look' in x]);t=time.time();bpy.ops.render.render(write_still=True);print(time.time()-t)
