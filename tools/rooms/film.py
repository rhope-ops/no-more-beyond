"""The film step after the render: glow of bright parts, darker corners, a black that is black, grain that lies on top."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom


def grade(raw, out, grain=1., seed=3, toe=.040, curve=.45, vig=.28, glow=.10):
    im = np.asarray(Image.open(raw).convert('RGB')).astype(np.float32) / 255 if not str(raw).endswith('.npy') else np.load(raw)
    h, w, _ = im.shape
    lin = np.clip(im, 0, 1) ** 2.2
    hot = lin * np.clip((lin.max(2, keepdims=True) - .55) / .45, 0, 1)
    g = sum(gaussian_filter(hot, (s * w / 1920, s * w / 1920, 0)) * k for s, k in ((6, .5), (28, .3), (110, .35)))
    lin = 1 - (1 - np.clip(lin, 0, 1)) * (1 - np.clip(g * glow * 8 * [.92, .95, 1.1], 0, 1))
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    lin = lin * (1 - vig * np.clip((x * x * .8 + y * y * .6), 0, 1.4)[..., None] ** 1.2)
    c = np.clip(lin, 0, 1) ** (1 / 2.2)
    c = np.clip((c - toe) / (1 - toe), 0, 1)
    c = c * (1 - curve) + curve * (c * c * (3 - 2 * c))  # the shoulder and foot of a print
    lum = c.mean(2, keepdims=True)
    c = c + (np.array([-.006, .0, .010]) * (1 - lum) ** 4 + np.array([.010, .002, -.012]) * lum) * np.clip(lum * 12, 0, 1)
    r = np.random.default_rng(seed)
    n = gaussian_filter(r.normal(size=(h, w)), .62) * 1.9 + zoom(gaussian_filter(r.normal(size=(h // 2 + 1, w // 2 + 1)), .7), 2, order=1)[:h, :w] * .5
    n3 = n[..., None] * .8 + gaussian_filter(r.normal(size=(h, w, 3)), (.6, .6, 0)) * .5
    c = c + n3 * grain * .0125 * (np.clip(lum * 9, .18, 1) * (1.15 - lum))
    c = np.clip(c, 0, 1)
    Image.fromarray((c * 255 + .5).astype(np.uint8)).save(out, quality=93, subsampling=0)
    lum = c.mean(2)
    print(f'{out}: {(lum < .02).mean() * 100:.0f} % under 2 %, {(lum > .95).mean() * 100:.1f} % over 95 %, middle {np.median(lum):.3f}')
