"""Parts that the rooms of all factions share: a hard star, a round shaft, haze, a crowd of far people. Blender space, metres, z up."""
import bpy
import mathutils
import numpy as np

import kit
import mat


def aim(o, d):
    o.rotation_euler = mathutils.Vector(d).to_track_quat('-Z', 'Y').to_euler()


def lamp(kind, name, power, c):
    l = bpy.data.lights.new(name, kind)
    l.energy, l.color = power, c
    o = bpy.data.objects.new(name, l)
    bpy.context.collection.objects.link(o)
    return o, l


def sun(d, power, c, angle=.7):
    o, l = lamp('SUN', 'sun', power, c)
    l.angle = np.radians(angle)
    aim(o, d)
    return o


def shaft(at, to, power, c, wide, soft=.06, r=.05):
    """a cone of light. wide: the whole angle in degrees"""
    o, l = lamp('SPOT', 'shaft', power, c)
    l.spot_size, l.spot_blend, l.shadow_soft_size = np.radians(wide), soft, r
    o.location = at
    aim(o, np.asarray(to, float) - at)
    return o


def haze(lo, hi, density, **k):
    b = kit.Bag()
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    b.box((lo + hi) / 2, hi - lo)
    return b.make('haze', mat.haze(density, **k))


def crowd(root, places, keep=.12):
    """light copies of one person that share one mesh. places: x, y, z, turn in degrees. keep: share of the triangles"""
    if not places:
        return
    dg = bpy.context.evaluated_depsgraph_get()
    kids = []
    for o in root.children:
        if o.type != 'MESH' or 'eyes' in o.name:
            continue
        m = o.modifiers.new('few', 'DECIMATE')
        m.ratio = keep
        dg.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
        o.modifiers.remove(m)
        kids.append(me)
    for x, y, z, t in places:
        e = bpy.data.objects.new('copy', None)
        bpy.context.collection.objects.link(e)
        e.location, e.rotation_euler = (x, y, z), (0, 0, np.radians(t))
        e.scale = [1 + .035 * np.sin(x * 37 + y * 53)] * 3  # nobody is exactly as tall as the next
        for me in kids:
            c = bpy.data.objects.new('copy', me)
            bpy.context.collection.objects.link(c)
            c.parent = e
