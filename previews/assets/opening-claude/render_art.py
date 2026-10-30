#!/usr/bin/env python3
"""Renders the new opening-cutscene art for previews/opening-claude.html.

Run from the repo root:  python3 previews/assets/opening-claude/render_art.py
Needs numpy, scipy and Pillow. Output goes next to this file (webp, with alpha).
The existing game art (art/*.webp) is reused as is and is NOT touched here.
Style target: the game's own sprites: graphite and bone armour plates, rust and copper
trim, teal and red light strips, painterly grain, a lit top-left edge.
"""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, shift as nd_shift, zoom as nd_zoom

OUT = os.path.dirname(os.path.abspath(__file__))
RNG = np.random.default_rng(2810)

def hexc(h):
    h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], float)

BONE, BONE_D = hexc('#c9bfae'), hexc('#8a8073')
GRAPH, GRAPH_D = hexc('#4a4b50'), hexc('#26272b')
RUST, RUST_D = hexc('#a2663a'), hexc('#5d3a22')
TEAL, RED = hexc('#35e8dc'), hexc('#ff3b2f')

def fbm(h, w, octs=5, base=4, seed=None):
    r = np.random.default_rng(seed) if seed is not None else RNG
    out = np.zeros((h, w)); amp = 1.0; tot = 0
    for o in range(octs):
        n = base * 2 ** o
        g = r.random((max(2, int(n * h / w) + 1), n + 1))
        out += amp * nd_zoom(g, (h / g.shape[0], w / g.shape[1]), order=3)[:h, :w]
        tot += amp; amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-9)

class Canvas:
    """Float RGBA canvas with shaded-polygon helpers. Works at 2x then downsamples."""
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.rgb = np.zeros((h, w, 3)); self.a = np.zeros((h, w))
        self.grain = fbm(h, w, 6, 24, seed=7)

    def mask(self, draw_fn, blur=0.7):
        im = Image.new('L', (self.w, self.h), 0)
        draw_fn(ImageDraw.Draw(im))
        m = np.asarray(im, float) / 255
        return gaussian_filter(m, blur) if blur else m

    def part(self, m, base, dark=None, light=1.0, bevel=3, gloss=0.0, grain=0.28, vgrad=(1.12, 0.78), tint=None):
        """Composite a shaded part. m = coverage mask 0..1."""
        h, w = m.shape
        dark = base * 0.55 if dark is None else dark
        ys, xs = np.nonzero(m > 0.5)
        if len(ys) == 0: return
        y0, y1 = ys.min(), ys.max() + 1
        gy = np.linspace(vgrad[0], vgrad[1], y1 - y0)[:, None]
        shade = np.ones((h, w)); shade[y0:y1] = gy
        col = base[None, None, :] * shade[..., None]
        lit = np.clip(m - nd_shift(m, (bevel, bevel), order=1), 0, 1)       # lit top-left rim
        sh = np.clip(m - nd_shift(m, (-bevel, -bevel), order=1), 0, 1)       # shaded lower-right rim
        col = col + (255 - col) * (lit[..., None] * 0.55 * light)
        col = col * (1 - sh[..., None] * 0.45) + dark * sh[..., None] * 0.45
        g = (self.grain - 0.5) * grain * 2
        col = col * (1 + g[..., None])
        if tint is not None: col = col * (1 - tint[1]) + tint[0] * tint[1]
        if gloss:
            hl = np.clip(1 - np.abs(np.linspace(-1, 1, h)[:, None] + 0.45) * 6, 0, 1) * m * gloss
            col = col + 255 * hl[..., None] * 0.4
        self._blend(col, m)

    def _blend(self, col, m):
        m3 = m[..., None]
        self.rgb = self.rgb * (1 - m3) + np.clip(col, 0, 255) * m3
        self.a = np.clip(self.a + m * (1 - self.a), 0, 1)

    def glow(self, m, color, strength=1.0, radius=6, core=0.9):
        halo = gaussian_filter(m, radius) * strength
        halo = np.clip(halo, 0, 1)[..., None]
        self.rgb = self.rgb + color[None, None, :] * halo * 0.8
        self.a = np.clip(np.maximum(self.a, halo[..., 0] * 0.55), 0, 1)
        c = np.clip(m * core, 0, 1)[..., None]
        self.rgb = self.rgb * (1 - c) + (color * 0.45 + 255 * 0.55)[None, None, :] * c
        self.a = np.clip(self.a + m * (1 - self.a), 0, 1)

    def lines(self, draw_fn, color, alpha=0.5, blur=0.6):
        m = self.mask(draw_fn, blur) * alpha * (self.a > 0.4)
        self.rgb = self.rgb * (1 - m[..., None]) + color[None, None, :] * m[..., None]

    def weather(self, amount=0.35):
        """Vertical streaks and darker crevices, only on painted pixels."""
        s = fbm(self.h, self.w, 4, 8, seed=11)
        streak = gaussian_filter(RNG.random((self.h, self.w)), (14, 0.7))
        streak = (streak - streak.mean()) / (streak.std() + 1e-9)
        dirt = np.clip((s - 0.45) * 2, 0, 1) * 0.25 + np.clip(-streak * 0.07, 0, 0.22)
        self.rgb = self.rgb * (1 - dirt[..., None] * amount * self.a[..., None])

    def save(self, name, scale=0.5, q=88):
        rgba = np.dstack([np.clip(self.rgb, 0, 255), self.a * 255]).astype(np.uint8)
        im = Image.fromarray(rgba, 'RGBA')
        if scale != 1:
            im = im.resize((int(self.w * scale), int(self.h * scale)), Image.LANCZOS)
        im.save(os.path.join(OUT, name), 'WEBP', quality=q, method=6)
        print('wrote', name, im.size, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

# --------------------------------------------------------------------------- starship
def make_ship():
    W, H = 4096, 640           # 2x of the final 2048x320
    c = Canvas(W, H); cy = 300
    r = np.random.default_rng(5)
    # truss under the spine
    def truss(d):
        for x in range(520, 3100, 120):
            d.line([(x, cy + 40), (x + 60, cy + 150), (x + 120, cy + 40)], fill=255, width=7)
        d.line([(520, cy + 150), (3100, cy + 150)], fill=255, width=9)
    c.part(c.mask(truss, 1.0), GRAPH * 0.9, bevel=2)
    # lower modules
    x = 620
    while x < 3000:
        w = int(r.integers(50, 150)); h = int(r.integers(30, 110))
        if r.random() < 0.55:
            col = GRAPH if r.random() < 0.6 else BONE_D
            c.part(c.mask(lambda d, x=x, w=w, h=h: d.rectangle([x, cy + 40, x + w, cy + 40 + h], fill=255), 0.8), col)
        x += w + int(r.integers(6, 40))
    # main spine
    spine = c.mask(lambda d: d.rectangle([300, cy - 46, 3880, cy + 46], fill=255), 0.8)
    c.part(spine, GRAPH, bevel=5, gloss=0.2)
    c.part(c.mask(lambda d: d.rectangle([300, cy - 10, 3880, cy + 8], fill=255), 0.6), BONE_D, bevel=2)
    c.glow(c.mask(lambda d: d.rectangle([300, cy - 3, 3880, cy + 1], fill=255), 0.5), TEAL, 0.35, 5, 0.55)
    # upper modules (bone and graphite plates, rust trim)
    x = 330
    while x < 3560:
        w = int(r.integers(60, 190)); h = int(r.integers(40, 200))
        pal = [(BONE, 0.38), (GRAPH, 0.4), (BONE_D, 0.22)]
        col = pal[int(np.searchsorted(np.cumsum([p[1] for p in pal]), r.random() * 1.0))][0]
        m = c.mask(lambda d, x=x, w=w, h=h: d.rectangle([x, cy - 46 - h, x + w, cy - 44], fill=255), 0.8)
        c.part(m, col, bevel=4, gloss=0.12)
        c.part(c.mask(lambda d, x=x, w=w, h=h: d.rectangle([x + w * 0.1, cy - 46 - h, x + w * 0.9, cy - 46 - h + 14], fill=255), 0.7), RUST, bevel=2)
        # window strip
        wm = c.mask(lambda d, x=x, w=w, h=h: [d.rectangle([x + 10 + i * 24, cy - 46 - h * 0.55, x + 24 + i * 24, cy - 46 - h * 0.55 + 7], fill=255) for i in range(int((w - 20) // 24))], 0.5)
        c.glow(wm, TEAL if r.random() < 0.7 else hexc('#ffc27a'), 0.6, 4, 0.8)
        x += w + int(r.integers(8, 60))
    # radiator fins (long, thin, to the stern)
    c.part(c.mask(lambda d: [d.rectangle([2400 + i * 50, cy - 46 - 190, 2400 + i * 50 + 9, cy - 46], fill=255) for i in range(14)], 0.6), BONE_D, bevel=2)
    c.part(c.mask(lambda d: d.rectangle([2400, cy - 46 - 196, 3100, cy - 46 - 184], fill=255), 0.6), GRAPH, bevel=2)
    # habitat ring
    ring = c.mask(lambda d: d.ellipse([2000, cy - 175, 2160 + 80, cy + 175], outline=255, width=30), 1.0)
    c.part(ring, BONE_D, bevel=5, gloss=0.25)
    c.part(c.mask(lambda d: [d.line([(2120, cy - 170), (2120, cy + 170)], fill=255, width=10), d.line([(2000, cy), (2240, cy)], fill=255, width=10)], 0.8), GRAPH, bevel=2)
    c.glow(c.mask(lambda d: d.ellipse([2018, cy - 157, 2222, cy + 157], outline=255, width=3), 0.6), TEAL, 0.5, 6, 0.6)
    # bow: wedge bridge
    bow = c.mask(lambda d: d.polygon([(110, cy + 10), (300, cy - 120), (480, cy - 100), (480, cy + 60), (260, cy + 62)], fill=255), 0.9)
    c.part(bow, BONE, bevel=5, gloss=0.3)
    c.part(c.mask(lambda d: d.polygon([(180, cy + 4), (300, cy - 84), (470, cy - 70), (470, cy - 24), (230, cy - 6)], fill=255), 0.8), GRAPH_D, bevel=3)
    c.glow(c.mask(lambda d: d.polygon([(205, cy - 6), (300, cy - 72), (460, cy - 60), (460, cy - 44), (310, cy - 52), (240, cy - 6)], fill=255), 0.6), TEAL, 0.7, 7, 0.75)
    c.part(c.mask(lambda d: d.line([(110, cy + 10), (30, cy - 160)], fill=255, width=7), 0.6), GRAPH, bevel=2)
    # stern engine block
    c.part(c.mask(lambda d: d.rectangle([3700, cy - 130, 3960, cy + 130], fill=255), 0.8), GRAPH_D, bevel=6, gloss=0.18)
    c.part(c.mask(lambda d: d.rectangle([3700, cy - 130, 3960, cy - 100], fill=255), 0.8), RUST, bevel=3)
    for i in (-1, 0, 1):
        yy = cy + i * 78
        c.part(c.mask(lambda d, yy=yy: d.polygon([(3950, yy - 32), (4070, yy - 56), (4070, yy + 56), (3950, yy + 32)], fill=255), 0.8), GRAPH_D, bevel=4)
        c.glow(c.mask(lambda d, yy=yy: d.ellipse([4040, yy - 40, 4090, yy + 40], fill=255), 1.0), TEAL, 0.9, 16, 0.85)
    # capsule bay: dark recess on the underside near x=44%
    bx = int(W * 0.44)
    c.part(c.mask(lambda d: d.rectangle([bx - 80, cy + 40, bx + 80, cy + 150], fill=255), 0.8), GRAPH_D * 0.5, bevel=3)
    c.part(c.mask(lambda d: [d.rectangle([bx - 92, cy + 36, bx - 78, cy + 150], fill=255), d.rectangle([bx + 78, cy + 36, bx + 92, cy + 150], fill=255)], 0.6), RUST, bevel=2)
    c.glow(c.mask(lambda d: d.rectangle([bx - 74, cy + 144, bx + 74, cy + 150], fill=255), 0.6), RED, 0.5, 5, 0.6)
    # panel seams
    def seams(d):
        for x in range(320, 3880, 96):
            d.line([(x, cy - 46), (x, cy + 46)], fill=255, width=2)
    c.lines(seams, GRAPH_D, 0.55)
    c.weather(0.5)
    c.save('ship.webp', 0.5)
    return bx / W

# --------------------------------------------------------------------------- capsule sheet
CELL_W, CELL_H = 256, 512
HATCH = (92, 150, 72, 190)         # x, y, w, h inside a cell (final px)
def make_capsule():
    S = 2; w, h = CELL_W * S, CELL_H * S
    sheet = np.zeros((h, w * 3, 4), np.uint8)
    cx = w // 2
    def body_poly(d):
        d.polygon([(cx - 160, 60), (cx + 160, 60), (cx + 170, 520), (cx + 150, 700), (cx + 96, 860), (cx + 40, 936), (cx, 962),
                   (cx - 40, 936), (cx - 96, 860), (cx - 150, 700), (cx - 170, 520)], fill=255)
    # cell 0: sealed hull with an empty hatch bay
    c = Canvas(w, h)
    m = c.mask(body_poly, 1.0)
    c.part(m, BONE, bevel=6, gloss=0.35, vgrad=(1.1, 0.72), grain=0.12)
    # nose cone in graphite with rust band
    c.part(c.mask(lambda d: d.polygon([(cx - 140, 740), (cx + 140, 740), (cx + 96, 860), (cx + 40, 936), (cx, 962), (cx - 40, 936), (cx - 96, 860)], fill=255), 0.9), GRAPH, bevel=5, gloss=0.25, grain=0.12)
    c.part(c.mask(lambda d: d.rectangle([cx - 170, 725, cx + 170, 755], fill=255), 0.8) * m, RUST, bevel=3, grain=0.12)
    # engine bell at the tail (top)
    c.part(c.mask(lambda d: d.polygon([(cx - 110, 60), (cx + 110, 60), (cx + 140, 18), (cx - 140, 18)], fill=255), 0.8), GRAPH_D, bevel=4)
    c.glow(c.mask(lambda d: d.rectangle([cx - 100, 20, cx + 100, 28], fill=255), 0.5), TEAL, 0.5, 6, 0.6)
    # counter-thruster pods
    for sx in (-1, 1):
        c.part(c.mask(lambda d, sx=sx: d.rectangle([cx + sx * 172 - 22, 300, cx + sx * 172 + 22, 390], fill=255), 0.8), GRAPH_D, bevel=3)
    # bands and rivets
    def bands(d):
        for y in (190, 470, 640):
            d.line([(cx - 170, y), (cx + 170, y)], fill=255, width=3)
        for x in range(cx - 130, cx + 131, 40):
            d.ellipse([x - 3, 120, x + 3, 126], fill=255)
    c.lines(bands, GRAPH_D, 0.6)
    c.glow(c.mask(lambda d: d.rectangle([cx - 164, 98, cx + 164, 108], fill=255), 0.6), TEAL, 0.4, 5, 0.5)
    # hatch bay recess
    hx, hy, hw, hh = [v * S for v in HATCH]
    bay = c.mask(lambda d: d.rectangle([hx, hy, hx + hw, hy + hh], fill=255), 0.8)
    c.part(bay, GRAPH_D * 0.5, bevel=4, vgrad=(0.8, 0.5))
    c.part(c.mask(lambda d: d.rectangle([hx - 8, hy - 8, hx + hw + 8, hy + hh + 8], outline=255, width=8), 0.8), RUST, bevel=3)
    c.weather(0.2)
    body = c
    def cell(canvas):
        rgba = np.dstack([np.clip(canvas.rgb, 0, 255), canvas.a * 255]).astype(np.uint8)
        return Image.fromarray(rgba, 'RGBA').resize((CELL_W, CELL_H), Image.LANCZOS)
    cells = [cell(body)]
    # cell 1: hatch door plate (same coordinates)
    d_ = Canvas(w, h)
    plate = d_.mask(lambda d: d.rectangle([hx + 4, hy + 4, hx + hw - 4, hy + hh - 4], fill=255), 0.8)
    d_.part(plate, BONE_D, bevel=5, gloss=0.3)
    d_.part(d_.mask(lambda d: d.rectangle([hx + 18, hy + 18, hx + hw - 18, hy + hh - 18], outline=255, width=5), 0.7), GRAPH, bevel=2)
    d_.glow(d_.mask(lambda d: d.rectangle([hx + 30, hy + hh * 0.5 - 3, hx + hw - 30, hy + hh * 0.5 + 3], fill=255), 0.6), TEAL, 0.5, 5, 0.6)
    cells.append(cell(d_))
    # cell 2: gel with the sleeping humanoid silhouette
    g = Canvas(w, h)
    gel = g.mask(lambda d: d.rectangle([hx + 6, hy + 6, hx + hw - 6, hy + hh - 6], fill=255), 1.5)
    fig = g.mask(lambda d: [d.ellipse([cx - 22, hy + 40, cx + 22, hy + 84], fill=255), d.rounded_rectangle([cx - 38, hy + 88, cx + 38, hy + 200], 14, fill=255),
                            d.rectangle([cx - 34, hy + 200, cx - 8, hy + 320], fill=255), d.rectangle([cx + 8, hy + 200, cx + 34, hy + 320], fill=255)], 1.2)
    g.rgb[:] = 0; g.a[:] = 0
    base = hexc('#3de6d8')
    col = np.dstack([np.full((h, w), base[i]) for i in range(3)])
    noise = fbm(h, w, 5, 10, seed=3)
    col = col * (0.7 + noise[..., None] * 0.6)
    g._blend(col, gel * 0.40)
    g._blend(np.dstack([np.full((h, w), v) for v in (28, 40, 46)]), fig * 0.8 * (gel > 0.5))
    rim = np.clip(gel - nd_shift(gel, (6, 6), order=1), 0, 1)
    g._blend(np.full((h, w, 3), 235.0), rim * 0.65)
    bub = g.mask(lambda d: [d.ellipse([x - r_, y - r_, x + r_, y + r_], outline=255, width=3) for x, y, r_ in
                             [(hx + 40, hy + 280, 12), (hx + 120, hy + 230, 8), (hx + 90, hy + 300, 6), (hx + 250, hy + 120, 10), (hx + 280, hy + 260, 7)]], 0.7) * (gel > 0.5)
    g._blend(np.full((h, w, 3), 230.0), bub * 0.8)
    cells.append(cell(g))
    out = Image.new('RGBA', (CELL_W * 3, CELL_H), (0, 0, 0, 0))
    for i, im in enumerate(cells): out.paste(im, (i * CELL_W, 0))
    out.save(os.path.join(OUT, 'capsule.webp'), 'WEBP', quality=88, method=6)
    print('wrote capsule.webp', out.size, os.path.getsize(os.path.join(OUT, 'capsule.webp')) // 1024, 'KB')

# --------------------------------------------------------------------------- galactic core
def make_core():
    W, H = 2048, 1024
    r = np.random.default_rng(99)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    ang = -0.36
    u = (xx - W * 0.55) * math.cos(ang) + (yy - H * 0.5) * math.sin(ang)
    v = -(xx - W * 0.55) * math.sin(ang) + (yy - H * 0.5) * math.cos(ang)
    warp = (fbm(H, W, 5, 3, seed=21) - 0.5) * 160
    band = np.exp(-(((v + warp) / (90 + 70 * np.exp(-(u / 520) ** 2))) ** 2)) * np.exp(-((u / 900) ** 2))
    bulge = np.exp(-((u / 210) ** 2 + (v / 90) ** 2))
    dust = fbm(H, W, 6, 6, seed=33)
    lanes = np.clip((dust - 0.44) * 4.5, 0, 1) * np.exp(-((v / 150) ** 2))
    glow = np.clip(band * 0.5 + bulge * 1.0, 0, 1.4) * (1 - lanes * 0.78)
    warm = np.array([255, 224, 178.]); cool = np.array([150, 185, 255.])
    mix = np.clip(bulge * 1.4, 0, 1)[..., None]
    rgb = (cool * (1 - mix) + warm * mix) * glow[..., None] * 0.62
    # dense star dust along the band
    st = r.random((H, W)) < (band * 0.075 + 0.0004)
    st = gaussian_filter(st.astype(float), 0.7) * 5.0
    rgb += np.array([235, 240, 255.]) * st[..., None] * (1 - lanes[..., None] * 0.7)
    # a handful of bright stars with soft halos
    for _ in range(46):
        x, y = r.integers(0, W), r.integers(0, H); b = r.random() * 0.8 + 0.3
        pt = np.zeros((H, W)); pt[y, x] = 1
        rgb += np.array([220, 235, 255.]) * (gaussian_filter(pt, 1.6) * 40 * b + gaussian_filter(pt, 8) * 120 * b)[..., None] * 0.55
    # fade the borders so it adds cleanly (drawn with 'lighter')
    edge = np.clip(np.minimum.reduce([xx, W - xx, yy, H - yy]) / 160, 0, 1)
    rgb *= edge[..., None]
    img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB')
    img = img.resize((1536, 768), Image.LANCZOS)
    img.save(os.path.join(OUT, 'core.webp'), 'WEBP', quality=84, method=6)
    print('wrote core.webp', img.size, os.path.getsize(os.path.join(OUT, 'core.webp')) // 1024, 'KB')

# --------------------------------------------------------------------------- crater (soil + exposed machine)
def make_crater():
    N = 1024
    sheet = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    dx, dy = xx - N / 2, yy - N / 2
    rad = np.hypot(dx, dy) / (N / 2)             # 1.0 at the image edge
    th = np.arctan2(dy, dx)
    lump = (fbm(N, N, 5, 6, seed=61) - 0.5) * 0.10
    rr_ = rad + lump
    bowl_r = 0.62
    # --- soil crater (cell 0)
    c = Canvas(N, N)
    rimband = np.clip(1 - np.abs(rr_ - 0.70) / 0.22, 0, 1) ** 1.2
    outer = np.clip((1.0 - rr_) / 0.05, 0, 1)
    gt = Image.open(os.path.join(OUT, '..', '..', '..', 'art', 'ground-v28.webp')).convert('RGB').resize((N, N), Image.LANCZOS)
    soil = np.asarray(gt, float) * 0.86
    g = fbm(N, N, 4, 5, seed=62)[..., None]
    soil = soil * (0.85 + g * 0.3)
    # lit top-left of the rim, shaded inside the bowl (bowl is lit from the far side)
    light = (-dx * 0.55 - dy * 0.83) / (N / 2)
    soil = soil * (1 + light[..., None] * 0.18 * rimband[..., None])
    inside = np.clip((bowl_r - rr_) / 0.05, 0, 1)
    soil = soil * (1 - inside[..., None] * 0.55) + hexc('#5d5b55') * inside[..., None] * 0.55
    # chunks and debris on the rim
    r2 = np.random.default_rng(8)
    for _ in range(90):
        a = r2.random() * math.tau; rd = 0.62 + r2.random() * 0.3
        cx_, cy_ = N / 2 + math.cos(a) * rd * N / 2, N / 2 + math.sin(a) * rd * N / 2
        s = r2.random() * 14 + 4
        mk = c.mask(lambda d: d.polygon([(cx_ + math.cos(t) * s * (0.7 + r2.random() * 0.5), cy_ + math.sin(t) * s * (0.7 + r2.random() * 0.5)) for t in np.linspace(0, math.tau, 7)[:-1]], fill=255), 0.8)
        c.part(mk, hexc('#7c786f'), bevel=2, grain=0.2)
    base_m = np.clip(outer, 0, 1) * np.clip(0.55 + rimband * 0.8 + (rr_ < bowl_r) * 0.6, 0, 1)
    c.rgb = soil * 1.0
    c.a = base_m * np.clip((1.02 - rr_) / 0.08, 0, 1)
    # re-composite the debris on top
    c2 = Canvas(N, N)
    r2 = np.random.default_rng(8)
    for _ in range(90):
        a = r2.random() * math.tau; rd = 0.62 + r2.random() * 0.3
        cx_, cy_ = N / 2 + math.cos(a) * rd * N / 2, N / 2 + math.sin(a) * rd * N / 2
        s = r2.random() * 14 + 4
        pts = [(cx_ + math.cos(t) * s * (0.7 + r2.random() * 0.5), cy_ + math.sin(t) * s * (0.7 + r2.random() * 0.5)) for t in np.linspace(0, math.tau, 7)[:-1]]
        c2.part(c2.mask(lambda d, pts=pts: d.polygon(pts, fill=255), 0.8), hexc('#8a857a'), bevel=2, grain=0.2)
    m2 = c2.a[..., None]
    c.rgb = c.rgb * (1 - m2) + c2.rgb * m2
    c.a = np.maximum(c.a, c2.a)
    rgba = np.dstack([np.clip(c.rgb, 0, 255), c.a * 255]).astype(np.uint8)
    soil_img = Image.fromarray(rgba, 'RGBA')
    # --- machine bowl (cell 1): concentric plated rings, teal seams, dark pits
    m_ = Canvas(N, N)
    bowl = (rad < bowl_r * 0.98).astype(float)
    bowl = gaussian_filter(bowl, 1.2)
    col = np.zeros((N, N, 3))
    ringid = np.floor(rad / bowl_r * 6.0)
    sector = np.floor((th + math.pi) / math.tau * 12 + ringid * 0.5)
    tone = (0.55 + 0.25 * ((ringid + sector) % 2) + 0.2 * np.sin(ringid * 1.7))
    plate_c = hexc('#4a4c52')[None, None, :] * tone[..., None]
    plate_c = plate_c * (0.8 + fbm(N, N, 6, 10, seed=71)[..., None] * 0.4)
    col = plate_c
    # seams between plates
    ring_edge = np.abs((rad / bowl_r * 6.0) - np.round(rad / bowl_r * 6.0))
    sec_edge = np.abs(((th + math.pi) / math.tau * 12 + ringid * 0.5) - np.round((th + math.pi) / math.tau * 12 + ringid * 0.5))
    seam = np.clip(1 - np.minimum(ring_edge * 6.0, sec_edge * (2.4 + rad * 4)) * 5, 0, 1) * (rad < bowl_r)
    col = col * (1 - seam[..., None] * 0.7)
    teal_seam = np.clip(1 - ring_edge * 26, 0, 1) * (rad < bowl_r) * (ringid % 2 == 0)
    col = col + TEAL[None, None, :] * gaussian_filter(teal_seam, 2.0)[..., None] * 1.1
    col = col + TEAL[None, None, :] * gaussian_filter(teal_seam, 7.0)[..., None] * 0.5
    # central dark well with red heart
    well = np.clip((0.14 - rad) / 0.03, 0, 1)
    col = col * (1 - well[..., None]) + hexc('#08090b') * well[..., None]
    heart = np.exp(-((rad / 0.07) ** 2))
    col = col + RED[None, None, :] * heart[..., None] * 0.9
    # bowl depth: dark toward the lit rim edge, lit lower edge
    edge_d = np.clip((bowl_r - rad) / 0.08, 0, 1)
    col = col * (0.55 + 0.45 * edge_d[..., None])
    m_.rgb = col; m_.a = bowl
    rgba = np.dstack([np.clip(m_.rgb, 0, 255), m_.a * 255]).astype(np.uint8)
    machine_img = Image.fromarray(rgba, 'RGBA')
    out = Image.new('RGBA', (N, N * 2), (0, 0, 0, 0))
    out.paste(soil_img, (0, 0)); out.paste(machine_img, (0, N))
    # downsample: each cell 768 square
    out = out.resize((768, 1536), Image.LANCZOS)
    out.save(os.path.join(OUT, 'crater.webp'), 'WEBP', quality=86, method=6)
    print('wrote crater.webp', out.size, os.path.getsize(os.path.join(OUT, 'crater.webp')) // 1024, 'KB')

# --------------------------------------------------------------------------- red warning perimeter (flat, drawn under the iso transform)
def make_perimeter():
    N = 1024; S = 2
    c = Canvas(N * S, N * S); cx = N * S // 2
    R = N * S // 2 - 8
    def poly_pts(r0, r1, n, rot=0):
        pts = []
        for i in range(n * 2):
            rr = r0 if i % 2 == 0 else r1; t = i / (n * 2) * math.tau + rot
            pts.append((cx + math.cos(t) * rr, cx + math.sin(t) * rr))
        return pts
    layers = []
    layers.append(c.mask(lambda d: d.ellipse([cx - R, cx - R, cx + R, cx + R], outline=255, width=8), 0.8))
    layers.append(c.mask(lambda d: d.ellipse([cx - R * 0.93, cx - R * 0.93, cx + R * 0.93, cx + R * 0.93], outline=255, width=3), 0.8))
    layers.append(c.mask(lambda d: d.polygon(poly_pts(R * 0.84, R * 0.74, 12), outline=255, width=7), 0.8))
    layers.append(c.mask(lambda d: d.polygon(poly_pts(R * 0.60, R * 0.60, 4, math.pi / 4), outline=255, width=6), 0.8))
    layers.append(c.mask(lambda d: d.polygon(poly_pts(R * 0.42, R * 0.42, 3, -math.pi / 2), outline=255, width=5), 0.8))
    def ticks(d):
        for i in range(48):
            t = i / 48 * math.tau; a, b = (0.95, 1.0 if i % 4 else 1.0) if i % 4 else (0.9, 1.0)
            d.line([(cx + math.cos(t) * R * a, cx + math.sin(t) * R * a), (cx + math.cos(t) * R * b, cx + math.sin(t) * R * b)], fill=255, width=4)
        for i in range(12):
            t = i / 12 * math.tau
            d.line([(cx + math.cos(t) * R * 0.74, cx + math.sin(t) * R * 0.74), (cx + math.cos(t) * R * 0.93, cx + math.sin(t) * R * 0.93)], fill=255, width=5)
    layers.append(c.mask(ticks, 0.7))
    def glyphs(d):
        for i in range(8):
            t = i / 8 * math.tau + 0.2
            x, y = cx + math.cos(t) * R * 0.66, cx + math.sin(t) * R * 0.66
            d.rectangle([x - 14, y - 4, x + 14, y + 4], fill=255); d.rectangle([x - 4, y - 14, x + 4, y + 14], fill=255) if i % 2 else None
    layers.append(c.mask(glyphs, 0.8))
    allm = np.clip(sum(layers), 0, 1)
    c.rgb[:] = 0; c.a[:] = 0
    allm = np.clip(gaussian_filter(allm, 2.0) * 2.4, 0, 1)             # thicker strokes
    under = np.clip(gaussian_filter(allm, 5) * 2.0, 0, 1)
    halo = np.clip(gaussian_filter(allm, 12) * 3.0, 0, 1)
    rgb = np.ones((N * S, N * S, 3)) * RED[None, None, :] * halo[..., None]
    rgb = rgb * (1 - under[..., None] * 0.5) + np.array([70, 0, 8.]) * under[..., None] * 0.5
    c.a = np.clip(np.maximum(halo * 0.75, under * 0.7), 0, 1)
    core = np.clip(allm * 1.1, 0, 1)
    rgb = rgb * (1 - core[..., None]) + (RED * 0.92 + 255 * 0.08) * core[..., None]
    c.rgb = rgb
    c.a = np.maximum(c.a, core)
    c.save('perimeter.webp', 0.5)

if __name__ == '__main__':
    import sys
    todo = sys.argv[1:] or ['ship', 'capsule', 'core', 'crater', 'perimeter']
    for n in todo: globals()['make_' + n]()
