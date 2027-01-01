"""The Earth at night from its real coasts, lakes and cities (Natural Earth, public domain), for the pictures of start.py. numpy and Pillow only.

  chart(DIR)     DIR holds ne_50m_land, ne_50m_lakes and ne_10m_populated_places_simple (.geojson, from github.com/nvkelso/natural-earth-vector/tree/master/geojson)
  globe(...)     colour and cover of the Earth along the rays of a picture
"""
import json
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from kit import f3

W, H = 8192, 4096
PL = PM = None


def chart(home):
    """land and the light of the cities, 8192 x 4096. It is kept in DIR/earth.npz"""
    global PL, PM
    home = Path(home)
    if not (home / 'earth.npz').exists():
        _chart(home)
    E = np.load(home / 'earth.npz')
    PL, PM = (pyr(E['land']), pyr(E['lamps']))


def _chart(home):
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    draw(home / 'ne_50m_land.geojson', 255, d)
    for g in json.loads((home / 'ne_50m_lakes.geojson').read_text())['features']:
        G = g['geometry']
        for p in G['coordinates'] if G['type'] == 'MultiPolygon' else [G['coordinates']]:
            d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in p[0]], fill=0)
    land = np.asarray(im).astype('f4') / 255
    r = np.random.default_rng(7)
    L = np.zeros((H, W), 'f4')
    C = [(f['geometry']['coordinates'], f['properties']['pop_max'] or 1000) for f in json.loads((home / 'ne_10m_populated_places_simple.geojson').read_text())['features']]
    xy = np.array([c for c, _ in C])
    pop = np.array([max(p, 3000) for _, p in C], float)

    def put(lon, lat, k):
        x = (lon + 180) / 360 * W % W
        y = np.clip((90 - lat) / 180 * H, 0, H - 2)
        i = x.astype(int)
        j = y.astype(int)
        a = x - i
        b = y - j
        for di, wa in ((0, 1 - a), (1, a)):
            for dj, wb in ((0, 1 - b), (1, b)):
                np.add.at(L, (j + dj, (i + di) % W), k * wa * wb)
    for (lon, lat), p in zip(xy, pop):
        c = np.cos(np.radians(lat)) + 0.05
        n = int(20 + (p / 1000) ** 0.62 * 4)
        s = 0.03 + 0.1 * (p / 1000000.0) ** 0.36
        q = r.normal(0, 1, (n, 2)) * np.abs(r.normal(0, 1, (n, 1)))
        put(lon + q[:, 0] * s / c, lat + q[:, 1] * s, np.full(n, 0.5) * r.uniform(0.3, 1.5, n))
    L *= np.maximum(land, 0.15)
    np.savez(home / 'earth.npz', land=land, lamps=L)


def draw(f, fill, d):
    for g in json.loads(Path(f).read_text())['features']:
        G = g['geometry']
        P = G['coordinates'] if G['type'] == 'MultiPolygon' else [G['coordinates']]
        for p in P:
            for i, r in enumerate(p):
                d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y, *_ in r], fill=fill if i == 0 else 255 - fill)


def pyr(a):
    o = [a]
    while o[-1].shape[0] > 256:
        b = o[-1]
        o.append((b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4)
    return o


def samp(P, lon, lat, lod):
    out = 0
    lod = np.clip(lod, 0, len(P) - 1.001)
    l0 = lod.astype(int)
    f = lod - l0
    for k in range(len(P)):
        for dl, w in ((0, 1 - f), (1, f)):
            m = l0 + dl == k
            if not m.any():
                continue
            a = P[k]
            h, wd = a.shape
            x = (lon[m] / 360 + 0.5) % 1 * wd - 0.5
            y = np.clip((0.5 - lat[m] / 180) * h - 0.5, 0, h - 1.001)
            i = np.floor(x).astype(int)
            j = y.astype(int)
            u = x - i
            v = y - j
            q = (a[j, i % wd] * (1 - u) + a[j, (i + 1) % wd] * u) * (1 - v) + (a[j + 1, i % wd] * (1 - u) + a[j + 1, (i + 1) % wd] * u) * v
            if np.isscalar(out):
                out = np.zeros(lon.shape, 'f4')
            out[m] += q * w[m]
    return out


def _globe(D, H, cam, lonlat, alt, head, sun_deg, sun_up, fov=None, lamp=1.0, day=1.0, cloud=1.0, ss=1, air=1.0):
    """cam: as in kit (eye at 0). The eye floats alt radii over (lon,lat) and the view direction x of the scene points to the compass way `head`. sun_deg: angle of the sun from the view way, to the right; sun_up: its height over the horizontal plane of the eye, degrees"""
    lon0, lat0 = np.radians(lonlat)
    up = np.array([np.cos(lat0) * np.cos(lon0), np.cos(lat0) * np.sin(lon0), np.sin(lat0)])
    no = np.array([-np.sin(lat0) * np.cos(lon0), -np.sin(lat0) * np.sin(lon0), np.cos(lat0)])
    ea = np.cross(no, up)
    h = np.radians(head)
    fw = no * np.cos(h) + ea * np.sin(h)
    ri = np.cross(fw, up)
    G = np.stack([fw, up, ri], 0)
    d = D @ G
    o = up * (1 + alt)
    a, b = (np.radians(sun_deg), np.radians(sun_up))
    sun = (fw * np.cos(a) + ri * np.sin(a)) * np.cos(b) + up * np.sin(b)
    B = d @ o
    q = B * B - (o @ o - 1)
    t = -B - np.sqrt(np.maximum(q, 0))
    hit = (q > 0) & (B < 0)
    near = np.sqrt(np.maximum(o @ o - B * B, 0))
    px = np.radians(cam[9]) / (H * ss)
    tl = np.maximum(-B, 0.001)
    cover = np.clip((1 - near) / (px * tl) + 0.5, 0, 1) * (B < 0)
    n = o + d * t[..., None]
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    lat = np.degrees(np.arcsin(np.clip(n[..., 2], -1, 1)))
    lon = np.degrees(np.arctan2(n[..., 1], n[..., 0]))
    mu = n @ sun
    nv = np.clip(-(n * d).sum(-1), 0.02, 1)
    foot = t * px / np.sqrt(nv) / np.pi * 4096
    lod = np.log2(np.maximum(foot, 1))
    land = samp(PL, lon, lat, lod)
    lam = samp(PM, lon, lat, lod)
    p = n * 1.0
    w1 = f3(p * 7, 5, 2)
    w2 = f3(p * 26 + w1[..., None] * 2, 6, 8)
    dry = np.clip(1.25 - np.abs(np.abs(lat) - 24) / 13, 0, 1) * (w1 * 0.7 + 0.5)
    cold = np.clip((np.abs(lat + 0) - 58) / 12, 0, 1)
    g = np.array([0.03, 0.058, 0.022]) * (0.6 + 0.9 * w2[..., None])
    c = g * (1 - dry[..., None].clip(0, 1)) + np.array([0.27, 0.19, 0.105]) * (0.6 + 0.7 * w2[..., None]) * dry[..., None].clip(0, 1)
    c = c * (1 - cold[..., None]) + np.array([0.5, 0.52, 0.55]) * cold[..., None]
    sea = np.array([0.006, 0.022, 0.05])
    hv = sun - d
    hv /= np.linalg.norm(hv, axis=-1, keepdims=True)
    gl = np.clip((n * hv).sum(-1), 0, 1) ** 220 * np.clip(mu * 6 + 0.3, 0, 1)
    base = c * land[..., None] + (sea + gl[..., None] * np.array([1.4, 1.0, 0.65])) * (1 - land[..., None])
    cs = p * np.array([4, 4, 7.0])
    cw = f3(cs, 4, 31)
    cl = f3(cs * 2.1 + cw[..., None] * 3.2, 8, 40)
    cl = np.clip((cl - 0.505) * 6.5, 0, 1) * np.clip((f3(p * 3.1, 4, 77) - 0.4) * 5, 0, 1) * cloud
    lit = np.clip(mu, 0, 1)[..., None] ** 0.8 * day
    red = np.clip(1 - mu * 6, 0, 1)[..., None] * np.clip(mu * 20 + 1, 0, 1)[..., None]
    sc = np.array([1, 0.96, 0.9]) * (1 - red) + np.array([1, 0.46, 0.2]) * red
    lk = np.clip(1 - mu * 9, 0, 1) * (1 - 0.85 * cl)
    L = 1 - np.exp(-lam * 1.1 * lamp)
    L = L + np.clip(lam - 1.5, 0, 12) * 0.1 * lamp
    out = (base * (1 - cl[..., None]) + np.array([0.72, 0.75, 0.8]) * cl[..., None]) * lit * sc + (L * lk)[..., None] * np.array([1.0, 0.56, 0.22]) * 1.1 + (np.array([0.0035, 0.0055, 0.0095]) * (land[..., None] * 0.6 + 0.4) + cl[..., None] * np.array([0.007, 0.0095, 0.014]))
    rim = (1 - nv)[..., None]
    blue = np.array([0.18, 0.42, 1.0])
    warm = np.array([1.0, 0.42, 0.14])

    def glow(m):
        z = np.clip(m * 4.5 + 0.55, 0, 1)[..., None]
        return (blue * np.clip(m * 5 + 1, 0, 1)[..., None] + warm * np.exp(-((m + 0.03) / 0.055) ** 2)[..., None] * 0.9) * z ** 2
    out = out * (1 - 0.75 * rim ** 5) + glow(mu) * (rim ** 5 * 1.1 + 0.03 * rim) * air
    x = near - 1
    pm = o + d * (-B)[..., None]
    pm /= np.linalg.norm(pm, axis=-1, keepdims=True)
    m2 = pm @ sun
    sh = np.exp(-np.maximum(x, 0) / 0.0062) * (x > 0) * (B < 0)
    sh2 = np.exp(-np.maximum(x, 0) / 0.0018) * (x > 0) * (B < 0)
    green = np.exp(-((x - 0.0145) / 0.0014) ** 2) * (B < 0)
    halo = glow(m2) * (sh * 0.85 + sh2 * 1.6)[..., None] * air + np.array([0.1, 0.3, 0.16]) * (green * 0.035)[..., None] + np.array([0.05, 0.09, 0.16]) * (sh * 0.1)[..., None]
    o1 = out * cover[..., None] + halo * (1 - cover[..., None])
    al = np.maximum(cover, np.clip(sh * 0.9, 0, 1))
    return (o1.astype('f4'), al.astype('f4'))


def globe(D, cam, rows, lonlat, alt, head, sun_deg, sun_up):
    """D: rays, two for each point of the picture in both ways. cam, rows: the view of the page and its height. gives colour and cover"""
    B = -D[..., 1] * (1 + alt)
    near = np.sqrt(np.maximum((1 + alt) ** 2 - B * B, 0))
    m = (near < 1.045) & (B > 0)
    q = D[m]
    o, al = (np.zeros((*m.shape, 3), 'f4'), np.zeros(m.shape, 'f4'))
    with ProcessPoolExecutor(4, mp_context=get_context('fork')) as p:
        r = list(p.map(_part, [(x, rows, cam, lonlat, alt, head, sun_deg, sun_up) for x in np.array_split(q, max(1, len(q) // 60000))]))
    o[m], al[m] = (np.concatenate([x[0] for x in r]), np.concatenate([x[1] for x in r]))
    H, W = m.shape
    return (o.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)), al.reshape(H // 2, 2, W // 2, 2).mean((1, 3)))


def _part(a):
    return _globe(*a, ss=2)
