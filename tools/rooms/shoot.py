"""Makes the scene of a shot, puts the people in, renders, grades. See rooms.py"""
import glob
import os
import time

import bpy
import mathutils
import numpy as np

import film
import mat
import nmb


def fetch(work, name, at=None, turn=0.):
    """a person from DIR/cast. at: where the soles stand"""
    path = work / 'cast' / f'{name}.blend'
    with bpy.data.libraries.load(str(path)) as (a, b):
        b.objects = [n for n in a.objects if n.startswith(name)]
    root = bpy.data.objects.new(f'{name}-root', None)
    bpy.context.collection.objects.link(root)
    for o in b.objects:
        bpy.context.collection.objects.link(o)
        o.parent = root
    root.location = at or (0, 0, 0)
    root.rotation_euler = (0, 0, np.radians(turn))
    return root


def clay():
    t = mat.Tree('clay')
    t.put(t.out.inputs[0], t.bsdf(Base_Color=(.16, .16, .16), Roughness=.55))
    g = mat.Tree('clay-gloss')
    g.put(g.out.inputs[0], g.bsdf(Base_Color=(.05, .05, .05), Roughness=.16))
    keep = ('star', 'haze', 'nevenite', 'screen', 'wet')
    for o in bpy.data.objects:
        for s in getattr(o, 'material_slots', []):
            if s.material and not s.material.name.startswith(keep):
                s.material = g.m if s.material.name.startswith(('table', 'liquid', 'floor')) else t.m


def camera(c):
    at, to, lens, stop, sharp = c
    d = bpy.data.cameras.new('cam')
    o = bpy.data.objects.new('cam', d)
    bpy.context.collection.objects.link(o)
    o.location = at
    r = (mathutils.Vector(to) - mathutils.Vector(at)).normalized()
    o.rotation_euler = r.to_track_quat('-Z', 'Y').to_euler()
    d.lens, d.sensor_width, d.clip_start = lens, 36, .03
    d.dof.use_dof = True
    d.dof.aperture_fstop = stop
    d.dof.aperture_blades = 9
    d.dof.focus_distance = (mathutils.Vector(sharp) - mathutils.Vector(at)).dot(r)
    bpy.context.scene.camera = o
    return o


def render(raw, a, expo=0.):
    s = bpy.context.scene
    w, h = map(int, a.size.split('x'))
    r, c = s.render, s.cycles
    r.engine = 'CYCLES'
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    if a.crop:
        x0, y0, x1, y1 = map(float, a.crop.split(','))
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    c.device, c.samples, c.time_limit = 'CPU', a.samples, a.minutes * 60
    c.use_adaptive_sampling, c.adaptive_threshold, c.adaptive_min_samples = True, .012, 16
    c.use_denoising, c.denoiser, c.denoising_input_passes, c.denoising_prefilter = True, 'OPENIMAGEDENOISE', 'RGB_ALBEDO_NORMAL', 'ACCURATE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.volume_bounces, c.transparent_max_bounces = 6, 2, 3, 5, 0, 12
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect, c.sample_clamp_direct, c.blur_glossy = 3., 0., .6
    c.use_light_tree = True
    c.volume_max_steps = 64
    r.hair_type = 'STRIP'
    if a.threads:
        r.threads_mode, r.threads = 'FIXED', a.threads
    if not s.world:
        s.world = bpy.data.worlds.new('w')
    s.world.color = (0, 0, 0)
    s.world.use_nodes = True
    for n in s.world.node_tree.nodes:
        if n.type == 'BACKGROUND':
            n.inputs[0].default_value, n.inputs[1].default_value = (0, 0, 0, 1), 0
    v = s.view_settings
    v.view_transform, v.look = 'AgX', 'AgX - Medium High Contrast'
    v.exposure = float(dict(x.split('=') for x in a.set).get('exposure', expo))
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGB', '16'
    r.filepath = str(raw)
    dg = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for i in dg.object_instances:
        o = i.object
        if o.type in ('MESH', 'CURVE') and not o.hide_render:
            m = o.to_mesh()
            tris += sum(1 for _ in m.loop_triangles) if m else 0
            o.to_mesh_clear()
    print('look', v.view_transform, v.look, 'denoiser', c.denoiser, 'triangles', tris, flush=True)
    t = time.time()
    c0 = os.times()
    bpy.ops.render.render(write_still=True)
    c1 = os.times()
    print(f'RENDER {raw} {w}x{h} up to {a.samples} samples: {time.time() - t:.0f} s on the clock, {c1.user - c0.user:.0f} s of processor', flush=True)


def run(name, work, a):
    shot = nmb.SHOTS[name]
    opt = dict(x.split('=') for x in a.set)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.time()
    nmb.build(shot, opt)
    for p, x, y, turn in shot['people']:
        fetch(work, p, (x, y, 0), turn)
    if a.clay:
        clay()
    camera(shot['cam'])
    print(f'scene {time.time() - t:.0f} s', flush=True)
    out = a.out or str(work / f'{name}.jpg')
    raw = os.path.splitext(out)[0] + '-raw.png'
    render(raw, a, shot.get('expo', 0.))
    film.grade(raw, out, a.grain)


__all__ = ['run', 'glob']
