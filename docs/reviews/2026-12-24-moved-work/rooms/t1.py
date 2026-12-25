import bpy
print('oidn',bpy.app.build_options.openimagedenoise)
s=bpy.context.scene;s.render.engine='CYCLES';s.view_settings.view_transform='AgX';print(s.view_settings.view_transform)
for l in ['AgX - High Contrast','AgX - Medium High Contrast','AgX - Very High Contrast','AgX - Punchy']:
    try:s.view_settings.look=l;print('ok',s.view_settings.look)
    except Exception as e:print('no',str(e)[:300])
s.cycles.denoiser='OPENIMAGEDENOISE';print(s.cycles.denoiser)
import glob
for f in ['procedural_hair_node_assets','shading_nodes_essentials','geometry_nodes_essentials']:
    p=glob.glob(bpy.utils.resource_path('LOCAL')+'/datafiles/assets/nodes/'+f+'.blend')
    p=p or glob.glob('/tmp/claude-0/s/709436638306/scratchpad/dark/venv/lib/python3.13/site-packages/bpy/5.3/datafiles/assets/nodes/'+f+'.blend')
    with bpy.data.libraries.load(p[0]) as (a,b):print(f,a.node_groups)
