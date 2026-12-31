"""The place from which a ship of Perdition's Reach is run: the picture of 2026-12-25 (fac_mma.py) with small changes, as the Maintainer asked. The pilot is
the ship, so nobody is here. New: plates of bone stand half open round the knot of the nerves, the armour of the most sensitive part; the ribs lie under
thin wet tissue; one nerve more is awake. No brain, eye or face."""
import bpy
import numpy as np

import fac_mma
import kit
import mat
from head import fbm, noise3


def tissue():
    """bone under a thin wet skin: fibres that run along it, vessels, blood that shows through, a film of water"""
    t = mat.Tree('rib-tissue')
    w = t.n('NewGeometry', 0)
    big, mid = t.noise(w, 1.3, 6, .6), t.noise(w, 9, 6, .65)
    fib = t.noise(t.scale(w, (3.2, 9, 1.1)), 9, 5, .6)
    bend = t.n('VectorMath', 0, {'operation': 'ADD'}, i0=w, i1=t.scale(t.noise(w, 2.1, 4, out=1), .7))
    v = t.math('MAXIMUM', t.step(.030, .0, t.cells(bend, 2.6, 'DISTANCE_TO_EDGE')), t.math('MULTIPLY', t.step(.03, .0, t.cells(bend, 7.5, 'DISTANCE_TO_EDGE')), .55))
    v = t.math('MULTIPLY', v, t.step(.42, .60, t.noise(w, 1.9, 3)))
    col = t.mix(t.step(.36, .70, big), (.30, .13, .095), (.50, .37, .27))
    col = t.mix(t.math('MULTIPLY', t.step(.45, .70, fib), .45), col, (.58, .47, .36))
    col = t.mix(t.math('MULTIPLY', v, .8), col, (.10, .010, .016))
    h = t.math('ADD', t.math('MULTIPLY', fib, .8), t.math('ADD', t.math('MULTIPLY', v, .9), t.math('MULTIPLY', mid, .5)))
    n = t.bump(h, .014, .9)
    return t.end(t.bsdf(Base_Color=col, Roughness=t.math('ADD', .26, t.math('MULTIPLY', mid, .28)), Subsurface_Weight=.75, Subsurface_Radius=(1., .28, .14), Subsurface_Scale=.045, Normal=n, Coat_Weight=1., Coat_Roughness=.06, Coat_Normal=t.bump(t.noise(w, 26, 4), .004, .6)))


def plate(name, k0, a, tilt, r, wide, long, open_, m, seed):
    """a curved plate of bone: thick in the middle, thin and uneven at its rim, with growth lines"""
    u, v = np.meshgrid(np.linspace(-1, 1, 90), np.linspace(-1, 1, 120), indexing='ij')
    e = np.sqrt(np.clip(1 - np.abs(v) ** 2.6, 0, 1))
    rim = np.clip(1 - np.maximum(np.abs(u), np.abs(v)) ** 5, 0, 1)
    ph = u * wide * e + .10 * noise3(np.stack([u, v, 0 * u + seed], -1).reshape(-1, 3), 2.1, seed).reshape(u.shape)
    th = v * long
    rr = r + open_ * (v * .5 + .5) ** 1.6 + .05 * np.sin(v * 17 + seed + 2 * u) * rim
    q = np.stack([np.cos(th) * np.cos(ph), np.cos(th) * np.sin(ph), np.sin(th)], -1) * rr[..., None]
    c, s = np.cos(tilt), np.sin(tilt)
    q = np.stack([q[..., 0] * c - q[..., 2] * s, q[..., 1], q[..., 0] * s + q[..., 2] * c], -1)
    # round the axis of the throat (y)
    x, y, z = q[..., 1], q[..., 2] * .95, q[..., 0]
    X, Z = x * np.cos(a) - z * np.sin(a), x * np.sin(a) + z * np.cos(a)
    P = np.stack([X, y, Z], -1)
    P = P + .05 * fbm(P.reshape(-1, 3), 1.6, 4, seed).reshape(u.shape)[..., None] * P / np.linalg.norm(P, axis=-1, keepdims=True)
    P = P + k0
    o = kit.grid(name, P[..., 0], P[..., 1], P[..., 2], m)
    t = o.modifiers.new('thick', 'SOLIDIFY')
    t.thickness, t.offset = .13, 0
    s_ = o.modifiers.new('fine', 'SUBSURF')
    s_.levels = s_.render_levels = 1
    return o


def build(shot, opt):
    M = fac_mma.build(dict(fac_mma.SHOTS['mma'], **{k: v for k, v in shot.items() if k not in ('cam', 'people')}), opt)
    skin = tissue()
    for o in bpy.data.objects:
        if o.name.startswith('rib'):
            o.data.materials.clear()
            o.data.materials.append(skin)
    bone = fac_mma.flesh('plate', (.23, .120, .075), .34, wet=.45, deep=.016, size=2.6, veins=.22)
    k0 = fac_mma.axis(19.) + [0, 0, .25]
    for i, (a, tilt, r, w, l, op) in enumerate(shot['plates']):
        plate(f'plate{i}', k0, np.radians(a), np.radians(tilt), r, w, l, op, bone, i + 2)
    return M


SHOTS = {'b-mma': dict(cam=fac_mma.SHOTS['mma']['cam'], people=[], expo=.5, key=.40,
                       plates=[(20, 0, 1.55, .50, .95, .5), (95, 0, 1.60, .46, .95, .6), (165, 0, 1.55, .52, .90, .5), (238, 0, 1.62, .48, .95, .6), (306, 0, 1.55, .46, .9, .5)])}
