"""The Earth for the living new game (previews/westerlund/alive-*.js), as maps that the page turns: colour by day, water, clouds, lamps by night. From the real coasts, lakes and cities (earth.py), the rest is made.

  python globe.py EARTH_DIR OUT      EARTH_DIR: see earth.py. OUT/day.webp, night.webp, cloud.webp
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

import earth

HERE = Path(__file__).resolve().parent
W, H = 4096, 2048


def shrink(a, k):
    return a.reshape(a.shape[0] // k, k, a.shape[1] // k, k).mean((1, 3))


def blur(a, s):
    """soft copy that closes round the world"""
    k = max(1, int(s / 2))
    h, w = a.shape[0] // k, a.shape[1] // k
    b = np.asarray(Image.fromarray(a.astype('f4')).resize((w, h), Image.BOX))
    r = int(np.ceil(s / k * 3))
    g = np.exp(-.5 * (np.arange(-r, r + 1) / (s / k)) ** 2)
    g /= g.sum()
    q = np.pad(b, ((r, r), (0, 0)), 'edge')
    b = sum(g[i] * q[i:i + h] for i in range(2 * r + 1))
    q = np.pad(b, ((0, 0), (r, r)), 'wrap')
    b = sum(g[i] * q[:, i:i + w] for i in range(2 * r + 1))
    q = np.pad(b, 2, 'wrap')
    big = np.asarray(Image.fromarray(q.astype('f4')).resize((q.shape[1] * k, q.shape[0] * k), Image.BICUBIC))
    return big[2 * k:2 * k + a.shape[0], 2 * k:2 * k + a.shape[1]]


def main(home, out):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    earth.chart(home)
    land8, lamps8 = earth.PL[0], earth.PM[0]
    land = shrink(land8, 2)
    land[:, :3], land[:, -3:] = np.minimum(land[:, :3], land[:, 3:4]), np.minimum(land[:, -3:], land[:, -4:-3])  # the coast file closes its shapes along this line
    lat = np.linspace(90, -90, H, endpoint=False)[:, None] - 90 / H
    lon = np.linspace(-180, 180, W, endpoint=False)[None] + 180 / W
    with tempfile.TemporaryDirectory() as d:  # noise on the ball and clouds that the wind carried: in C
        d = Path(d)
        subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-w', '-o', d / 'globe', HERE / 'globe.c', '-lm', '-lpthread'], check=True)
        land.astype('f4').tofile(d / 'land.f32')
        subprocess.run([d / 'globe', d, str(W), str(H)], check=True)
        n = {k: np.fromfile(d / f'{k}.f32', 'f4').reshape(H, W) for k in ('big', 'fine', 'ridge', 'cloud')}
    # ---- the ground: heat and rain by latitude, the great deserts and forests at their places
    def spot(x, y, sx, sy):
        dx = (lon - x + 180) % 360 - 180
        return np.exp(-(dx / sx) ** 2 - ((lat - y) / sy) ** 2)
    dry = sum(k * spot(*q) for k, q in ((1.5, (8, 23, 26, 8.5)), (1.2, (28, 24, 14, 8)), (1.4, (47, 24, 12, 9)), (1., (58, 33, 10, 7)), (1.1, (66, 41, 14, 6)), (1.3, (92, 41, 20, 5)), (.9, (72, 27, 5, 4)), (1.4, (132, -25, 14, 7)), (.9, (19, -24, 8, 7)), (.9, (-111, 33, 9, 8)), (1., (-69, -26, 4, 11)), (.7, (-69, -44, 4, 8)), (.6, (44, 6, 7, 6)), (.35, (-102, 38, 6, 9))))
    wet = sum(k * spot(*q) for k, q in ((1.3, (-62, -5, 14, 10)), (1.1, (22, 0, 11, 6)), (1.2, (112, 1, 22, 9)), (.8, (98, 18, 10, 8)), (.6, (-85, 12, 8, 7)), (.5, (-82, 34, 10, 7)), (.5, (8, 48, 22, 8)), (.4, (115, 27, 12, 6)), (.5, (-48, -22, 7, 9))))
    rough = n['big'] - .5
    high = sum(k * spot(*q) for k, q in ((1.3, (88, 32, 14, 4.5)), (.9, (-71, -18, 3, 22)), (.8, (-112, 43, 7, 11)), (.7, (74, 38, 8, 4)), (.5, (45, 40, 9, 3)), (.5, (10, 46.5, 5, 1.4)), (.5, (38, 9, 4, 5))))
    cold = np.clip((np.abs(lat) + rough * 14 + high * 13 - 55) / 14, 0, 1)
    ice = np.clip((np.abs(lat) + rough * 9 + high * 16 - 69) / 6, 0, 1) + (lat < -62) + 1.4 * spot(-42, 73, 13, 11)
    arid = np.clip(dry + rough * .9 - wet * .5 + .10, 0, 1)
    c = lambda *a: np.array(a, 'f4')
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
    g = mix(c(.075, .105, .040), c(.030, .062, .022), wet + rough * .6)  # fields to forest
    g = mix(g, c(.055, .070, .040), cold)
    g = mix(g, c(.150, .140, .115), np.clip(cold * 2 - 1.15, 0, 1))
    sand = mix(c(.33, .235, .135), c(.235, .135, .075), n['fine'] * 1.6 - .4)
    g = mix(g, c(.170, .145, .080), arid * 1.7)
    g = mix(g, sand, arid * 1.9 - .75)
    g = g * (.62 + .76 * n['fine'][..., None]) * (1 - .55 * np.clip(n['ridge'] * (.35 + high) - .28, 0, .8)[..., None])
    g = mix(g, c(.72, .76, .80), ice * 1.2 - .1 + high * np.clip(n['ridge'] - .45, 0, 1) * 1.6)
    shelf = np.clip(blur(land, 14) * 1.7, 0, 1) * (np.abs(lat) < 60)
    sea = mix(c(.0045, .0115, .030), c(.010, .038, .052), shelf * (.4 + .8 * n['big']))
    a = land[..., None]
    day = sea * (1 - a) + g * a
    day = np.where((ice > .5)[..., None] & (a < .5) & (np.abs(lat) > 71)[..., None], c(.55, .62, .68) * (.7 + .5 * n['fine'][..., None]), day)
    Image.fromarray((np.clip(day, 0, 1) ** (1 / 2.2) * 255 + .5).astype('u1')).save(out / 'day.webp', quality=82, method=6)
    # ---- the lamps: sharp towns, and the roads between them that hang together
    L = lamps8 / np.percentile(lamps8[lamps8 > 0], 97)
    L = np.clip(L, 0, 6)
    s = np.asarray(Image.fromarray(L.astype('f4')).resize((W, H), Image.BOX))
    web = np.clip(blur(s, 5) * 1.3, 0, 1) * np.clip(n['ridge'] * 1.7 - .55, 0, 1) * land
    q = np.asarray(Image.fromarray(web.astype('f4')).resize((W * 2, H * 2), Image.BICUBIC))
    night = 1 - np.exp(-(L * 1.3 + q * .55))
    Image.fromarray((np.clip(night, 0, 1) ** .5 * 255 + .5).astype('u1')).save(out / 'night.webp', quality=74, method=6)
    # ---- clouds alone, and the ground: land in red (water shines), its height for shade in green
    grey = lambda x: Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype('u1'))
    grey(n['cloud']).save(out / 'cloud.webp', quality=72, method=6)
    Image.merge('RGB', [grey(land), grey(n['ridge'] * (.3 + high) * land), grey(land * 0)]).resize((W // 2, H // 2), Image.BOX).save(out / 'ground.webp', quality=80, method=6)
    for f in ('day', 'night', 'cloud', 'ground'):
        print(f, (out / f'{f}.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
