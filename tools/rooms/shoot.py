"""Makes the scene of a shot, puts the people in, renders, grades. See rooms.py"""
import importlib
import os
import time
from pathlib import Path

import bpy
import mathutils
import numpy as np

import bridge_kit
import crew_nmb
import film
import hall
import kit
import mat
import nmb
import view

ROOMS = ('nmb', 'fac_gfd', 'fac_mma', 'fac_cng', 'fac_spc', 'fac_exu', 'fac_jsn', 'fac_uic', 'fac_asi', 'fac_spc_bar', 'bridge_nmb', 'bridge_exu', 'bridge_spc', 'bridge_jsn', 'bridge_gfd', 'bridge_uic', 'bridge_cng', 'bridge_mma', 'bridge_asi')  # files with SHOTS and build(shot, opt)


def heights(work, name):
    d = np.load(work / 'cast' / f'{name}.npz')
    ix = {b: i for i, b in enumerate(d['bones'])}
    return {k: float(d['H'][ix[b]][1]) for k, b in (('top', 'neck'), ('hip', 'thighL'), ('knee', 'shinL'), ('belt', 'spineA'))}


def parts(me):
    """the loose parts of a mesh, as sets of corner numbers in order"""
    up = list(range(len(me.vertices)))

    def root(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i
    for e in me.edges:
        i, j = map(root, e.vertices)
        up[max(i, j)] = min(i, j)
    out = {}
    for i in range(len(up)):
        out.setdefault(root(i), []).append(i)
    return [out[k] for k in sorted(out)]


def fetch(work, name, at=None, turn=0., far=False, wear=None):
    """a person from DIR/cast. at: where the soles stand"""
    path = work / 'cast' / f'{name}.blend'
    with bpy.data.libraries.load(str(path)) as (a, b):
        b.objects = [n for n in a.objects if n.startswith(name)]
    root = bpy.data.objects.new(f'{name}-root', None)
    bpy.context.collection.objects.link(root)
    for o in b.objects:
        bpy.context.collection.objects.link(o)
        o.parent = root
    look = crew_nmb.CREW[name][0]['look']
    cloth = {**crew_nmb.CREW[name][2], **(wear or {})}
    for o in b.objects:  # skin and leather as mat.py makes them now
        for s in getattr(o, 'material_slots', []):
            if s.material and s.material.name.startswith('skin'):
                s.material = mat.skin(look, crew_nmb.CREW[name][2].get('glove'))
            elif s.material and s.material.name.split('.')[0] in ('jacket', 'trousers'):
                kind = s.material.name.split('.')[0]
                s.material = mat.cloth(kind, cloth, heights(work, name))
            elif s.material and s.material.name.startswith('leather'):
                s.material = mat.leather((.016, .013, .012))
        if far and 'fine' in o.modifiers:  # a person who is small in the picture needs a quarter of the cloth
            o.modifiers.remove(o.modifiers['fine'])
    if (wear or {}).get('snug'):  # the rolled edge of the cap lies close to the head. The edge is the last part of the mesh, in rings of 12
        o = next(o for o in b.objects if o.name.split('.')[0].endswith('-cap'))
        v = np.array([p.co for p in o.data.vertices])
        e = max(len(q) for q in parts(o.data)[1:]) if len(parts(o.data)) > 1 else 0
        q = v[-e:].reshape(-1, 12, 3)
        c = q.mean(1, keepdims=True)
        mid = c.mean(0, keepdims=True)
        v[:-e, :2] = (v[:-e, :2] - mid[0, 0, :2]) * .955 + mid[0, 0, :2]
        v[-e:] = ((c - mid) * [.90, .90, 1] + mid + (q - c) * .5).reshape(-1, 3)
        o.data.vertices.foreach_set('co', v.ravel().astype('f'))
    if (wear or {}).get('ghost'):
        g = mat.ghost(wear['ghost'])
        for o in b.objects:
            for s in getattr(o, 'material_slots', []):
                s.material = g
    root.location = at or (0, 0, 0)
    root.rotation_euler = (0, 0, np.radians(turn))
    return root


def held(work, name, root, M):
    """the thing in the hands: a thin probe between thumb and finger, a slate on the arm"""
    kind = crew_nmb.HOLD.get(name)
    if not kind:
        return
    d = np.load(work / 'cast' / f'{name}.npz')
    ix = {b: i for i, b in enumerate(d['bones'])}
    N = view.tob(d['N'])
    if kind == 'cup':  # it stands straight in the ring of thumb and fingers, on the side where the left or the right hand closes
        s = 'L' if name == 'b-keep' else 'R'
        mid = sum(N[ix[f'f{a}{q}{s}']] for a in (2, 3, 4) for q in (2, 3)) / 6
        c = (mid + N[ix[f'f13{s}']]) / 2
        b = kit.Bag()
        b.lathe(c - [0, 0, .045], (0, 0, 1), [(0, .030), (.004, .033), (.085, .038), (.086, .036), (.008, .030), (.008, .001)], 36)
        b.make(f'{name}-cup', M.get('cup', M['steel']), smooth=True).parent = root
        return
    tip = lambda b, a: N[ix[b]] + (N[ix[b]] - N[ix[a]]) * .75
    new = []
    grip = (tip('f13R', 'f12R') + tip('f23R', 'f22R')) / 2
    back = N[ix['f21R']] + (N[ix['f21R']] - N[ix['handR']]) * .02 + np.array([0, 0, .012])
    ax = (grip - back) / np.linalg.norm(grip - back)
    b = kit.Bag()
    prof = [(-.105, .0022), (-.103, .0040), (-.02, .0046), (.004, .0042), (.006, .0048), (.012, .0048), (.014, .0032), (.050, .0016), (.074, .0003)]
    if kind == 'slate':  # the tip ends on the glass, not under it
        prof = [(h * .3 if h > 0 else h, r) for h, r in prof]
    b.lathe(grip, ax, prof, 20)
    new.append(b.make(f'{name}-probe', M['steel'], smooth=True))
    if kind == 'slate':
        T, f, palm, _ = crew_nmb.CREW[name][1]['handL']
        f, palm = (view.tob(np.array([v], float))[0] for v in (f, palm))
        f, n = f / np.linalg.norm(f), palm / np.linalg.norm(palm)
        n = n - f * (n @ f)
        n /= np.linalg.norm(n)
        c = N[ix['handL']] + f * .085 + n * .032
        m = mathutils.Matrix(np.stack([f, np.cross(n, f), n], 1).tolist())
        new += nmb.slate(M, c, m.to_euler(), 9)
        new.append(kit.area(f'{name}-shine', c + n * .012, c + n, (.22, .15), M.get('shine', .9), (.75, .87, 1.), 130))  # what the glass throws on the face
    for o in new:
        o.parent = root


def clay():
    t = mat.Tree('clay')
    t.put(t.out.inputs[0], t.bsdf(Base_Color=(.16, .16, .16), Roughness=.55))
    g = mat.Tree('clay-gloss')
    g.put(g.out.inputs[0], g.bsdf(Base_Color=(.05, .05, .05), Roughness=.16))
    keep = ('planet', 'below', 'haze', 'nevenite', 'screen', 'wet')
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
    room = next(m for m in map(importlib.import_module, (r for r in ROOMS if (Path(__file__).parent / f'{r}.py').exists())) if name in m.SHOTS)
    shot = room.SHOTS[name]
    opt = dict(x.split('=') for x in a.set)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.time()
    M = room.build(shot, opt)
    for p, x, y, turn, *more in shot['people']:  # more: height of the floor, colours of the cloth, places of copies
        z, wear, copies = (more + [0, None, ()][len(more):])
        root = fetch(work, p, (x, y, z), turn, p != shot.get('near'), wear)
        if not (wear or {}).get('ghost'):
            held(work, p, root, M)
        if (wear or {}).get('cuff'):
            bridge_kit.cuff(root, p)
        if p in shot.get('headset', ()):
            bridge_kit.over(M, root, p, shot.get('worn', 'set'))
        hall.crowd(root, copies)
        if (wear or {}).get('ghost'):  # only its light copies stay
            for o in list(root.children):
                bpy.data.objects.remove(o)
    if a.clay:
        clay()
    camera(shot['cam'])
    print(f'scene {time.time() - t:.0f} s', flush=True)
    if a.loop:
        import breath
        who = [breath.Alive(p[0], .5 if p[0] == 'walk' else 1.) for p in shot['people'][:shot.get('alive', 1)]]
        folder = Path(a.out or work / 'loop')
        folder.mkdir(exist_ok=True)
        bpy.context.scene.render.use_persistent_data = True
        for k in range(a.loop):
            for w in who:
                w.move(k / a.loop)
            raw = str(folder / f'{name}-{k}-raw.png')
            render(raw, a, shot.get('expo', 0.))
            film.grade(raw, str(folder / f'{name}-{k}.jpg'), a.grain, seed=k + 3)
        return
    out = a.out or str(work / f'{name}.jpg')
    raw = os.path.splitext(out)[0] + '-raw.png'
    render(raw, a, shot.get('expo', 0.))
    film.grade(raw, out, a.grain)


__all__ = ['run']
