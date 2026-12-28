"""Building blocks of the storm sounds (westerlund_storm.py): shocks, bursts, panels, jets, thunder and rooms, made from what moves and what breaks.

All sounds are arrays (samples,) or (2, samples) at SR. r is a random generator, so a render repeats exactly. Nothing here is a recording, and nothing
comes from the older Westerlund sounds. No compressor and no tanh on a sum: loud and quiet stay apart, because weight is contrast.

  blast      Friedlander wave: a jump, then a fall through zero. Its length sets the weight: 2 ms is a gun, 25 ms is a ship
  nwave      the crack of a round that flies faster than sound
  steepen    a loud wave runs faster at its crest: noise tears into shocks. The crackle of a rocket
  Panel      a steel plate with its bending modes; each place that is struck gives another colour of the same voice
  thunder    some thousand shock sources on a crooked path, each heard when its sound arrives
  roll       a far echo that breaks up and loses its top; it swells, so it is not a hall
  deep       overtones 2 to 6 of a deep stem, so that a laptop speaker tells of the bass
"""
import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, fftconvolve, istft, sosfilt, stft

SR, C = 48000, 343.0


def N(s): return max(1, int(round(s * SR)))
def T(n): return np.arange(n) / SR
def db(x): return 10 ** (x / 20)
def st(x): return x if x.ndim == 2 else np.stack([x, x])


def lo(x, f, order=2): return sosfilt(butter(order, min(f, SR * .49), 'low', fs=SR, output='sos'), x, axis=-1)
def hi(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=-1)
def bp(x, a, b, order=2): return lo(hi(x, a, order), b, order)


def curve(n, *pts, log=False):
    """((second, value), ...) as one value for each sample."""
    t, v = [p[0] for p in pts], [p[1] for p in pts]
    return np.exp(np.interp(T(n), t, np.log(v))) if log else np.interp(T(n), t, v)


def slow(r, n, f, depth=1.0):
    """A random line that wanders at about f Hz, mean 0, spread `depth`."""
    m = max(4, int(n / SR * f * 4) + 4)
    x = np.convolve(r.standard_normal(m + 8), np.hanning(7), 'same')[4:4 + m]
    y = np.interp(np.linspace(0, m - 1, n), np.arange(m), x)
    return depth * (y - y.mean()) / (y.std() + 1e-9)


def noise(r, n, wide=0.0):
    """wide: 0 one source in the middle, 1 two sides that know nothing of each other."""
    m = r.standard_normal(n)
    return m if not wide else np.stack([m * np.sqrt(1 - wide ** 2 / 2) + s * wide / 2 ** .5 * r.standard_normal(n) for s in (1, -1)])


def tint(x, gain, size=1024):
    """Shape a sound by gain(Hz array, second array) that may move in time."""
    n = x.shape[-1]
    if n < size: x = np.pad(x, [(0, 0)] * (x.ndim - 1) + [(0, size - n)])
    f, t, z = stft(x, SR, nperseg=size, noverlap=size * 3 // 4)
    g = gain(np.maximum(f, 1)[:, None], t[None, :])
    return istft(z * g, SR, nperseg=size, noverlap=size * 3 // 4)[1][..., :n]


def bump(q, f, w): return np.exp(-.5 * (np.log2(q / f) / w) ** 2)  # w in octaves
def haystack(q, f, up=1.0, down=1.0): return 1 / np.sqrt((f / q) ** (2 * up) + (q / f) ** (2 * down))  # the broad hill of a jet


# ---------------------------------------------------------------- shocks
def blast(ms, dur=None, sharp=1.2, rise=0.0):
    """ms: how long the pressure stays over zero."""
    tp = ms / 1000; n = N(dur or tp * 8); t = T(n); y = (1 - t / tp) * np.exp(-sharp * t / tp)
    if rise: y *= np.minimum(1, t / rise)
    return y


def nwave(ms, rise=.00004):
    n = N(ms / 1000) + 8; t = T(n); T0 = ms / 1000
    y = np.where(t < T0, 1 - 2 * t / T0, 0.0); k = max(1, N(rise)); return np.convolve(np.pad(y, (4, 8)), np.ones(k) / k, 'same')


def steepen(x, amount, steps=6):
    """amount: samples that a crest of 1 sigma gains on its zero line. Where it would pass itself, a shock stands."""
    def one(v):
        s = v.std() + 1e-9; i = np.arange(len(v), dtype=float)
        for _ in range(steps):
            a = np.maximum.accumulate(i - amount / steps * v / s); v = np.interp(i, a + i * 1e-9, v)
        return v
    return one(x) if x.ndim == 1 else np.stack([one(v) for v in x])


def skew(x, k):
    """Lopsided pressure: rare high peaks over a shallow floor, as in the noise of a hot jet."""
    y = np.exp(k * x / (x.std() + 1e-9)) - 1; return y - y.mean(axis=-1, keepdims=True)


def deep(x, top=110, amount=.5):
    """The overtones of the part under `top`, made from that part alone; they follow its level."""
    b = lo(x, top, 4); p = maximum_filter1d(np.abs(b).max(axis=0) if b.ndim == 2 else np.abs(b), N(.03)); e = uniform_filter1d(p, N(.03)) + 1e-6
    u = b / e; h = u * np.abs(u) * .9 + np.abs(u) * .8 + np.clip(u * 2.2, -1, 1) * .6
    h = bp(h, 125, 520, 2) * e; return x + amount * h


# ---------------------------------------------------------------- steel
class Panel:
    """A plate lx by ly metres, h metres thick. Bending modes f = .4534 c h ((m/lx)^2 + (n/ly)^2). t60: ring in seconds at 300 Hz; high modes die sooner."""
    def __init__(self, r, lx=1.2, ly=.8, h=.002, t60=.14, modes=320, top=11000, tilt=0.0, low=60):
        self.r = r; m, n = np.meshgrid(np.arange(1, 90), np.arange(1, 90)); f = .4534 * 5200 * h * ((m / lx) ** 2 + (n / ly) ** 2)
        k = np.flatnonzero((f.ravel() > low) & (f.ravel() < top)); w = f.ravel()[k] ** -.45; k = r.choice(k, min(modes, len(k)), replace=False, p=w / w.sum())
        self.m, self.n = m.ravel()[k], n.ravel()[k]; self.f = f.ravel()[k] * (1 + .006 * r.standard_normal(len(k)))
        self.t = t60 * (self.f / 300) ** -.42 * np.exp(.25 * r.standard_normal(len(k))); crit = 12 / h
        self.a = np.sqrt(1 / (1 + (crit / self.f) ** 1.0)) * (self.f / 1000) ** tilt; self.long = min(4.0, t60 * 1.6)

    def struck(self, at=None):
        """The answer to one short blow at a random place."""
        x, y = at or self.r.uniform(.07, .93, 2); a = self.a * np.sin(np.pi * self.m * x) * np.sin(np.pi * self.n * y); n = N(self.long); t = T(n).astype(np.float32); out = np.zeros(n, np.float32)
        for f, g, d in zip(self.f, a, self.t):
            j = min(n, N(d * 1.2)); out[:j] += g * np.exp(-6.9 * t[:j] / d) * np.sin(2 * np.pi * f * t[:j])
        return out / (np.sqrt((out ** 2).sum()) + 1e-9)


def contact(ms, hard=1.0):
    """The push of a blow: half a sine; hard ones are narrower at the foot."""
    n = max(3, N(ms / 1000)); return np.sin(np.pi * (np.arange(n) + .5) / n) ** (1 + hard)


def place(buf, x, i, g=1.0, pan=0.0):
    """Add mono or stereo x at sample i. pan: -1 left, 1 right."""
    m = min(x.shape[-1], buf.shape[1] - i)
    if m <= 0 or i < 0: return
    a = (pan + 1) * np.pi / 4; w = np.array([[np.cos(a)], [np.sin(a)]]) * 1.414
    buf[:, i:i + m] += g * w * st(x)[:, :m]


def hits(r, dur, rate, panels=10, places=4, size=(0, .7), ms=(.25, 2.2), make=None, width=.9, biggest=9.0):
    """Many blows on many panels. rate(t): blows a second. size: mean and spread (natural log) of the force. A strong blow is shorter, so it is brighter.
    Returns the sound and the list [(sample, force, pan)], so that other layers can follow the same blows."""
    n = N(dur); t = T(n); lam = np.maximum(0, np.array([rate(v) for v in t[::480]]).repeat(480)[:n]); k = np.flatnonzero(r.random(n) < lam / SR)
    make = make or (lambda: Panel(r, r.uniform(.7, 1.8), r.uniform(.5, 1.1), r.uniform(.0014, .003), r.uniform(.07, .15)))
    bank = [(make(), r.uniform(-width, width)) for _ in range(panels)]; bank = [[(p.struck(), pan) for _ in range(places)] for p, pan in bank]
    force = np.minimum(biggest, np.exp(r.normal(*size, len(k)))); who = r.integers(0, panels, len(k)); where = r.integers(0, places, len(k)); grid = {}
    for i, g, a, b in zip(k, force, who, where):
        soft = int(np.clip(3 - np.log2(g + .3) * 1.1 + r.normal(0, .6), 0, 4)); grid.setdefault((a, b, soft), []).append((i, g))
    out = np.zeros((2, n + N(1.0)))
    for (a, b, soft), v in grid.items():
        ir, pan = bank[a][b]; x = np.zeros(n)
        for i, g in v: x[i] += g
        c = contact(np.interp(soft, (0, 4), ms)); place(out, fftconvolve(x, np.convolve(ir, c / c.sum())), 0, 1, pan)
    return out[:, :n], [(int(i), float(g), bank[a][0][1]) for i, g, a in zip(k, force, who)]


def groan(r, dur, pts, rough=.05, ring=None, bite=1.0):
    """Steel that slides under load: it sticks and slips, 20 to 90 times a second, and a big plate answers."""
    n = N(dur); f = curve(n, *pts, log=True) * np.exp(rough * slow(r, n, 7) + rough * .7 * slow(r, n, 31)); ph = np.cumsum(f) / SR; k = np.flatnonzero(np.diff(np.floor(ph)) > 0)
    x = np.zeros(n); x[k] = np.exp(.5 * r.standard_normal(len(k))); s = contact(1.6 / bite); x = np.convolve(x, s)[:n]
    p = ring or Panel(r, 5.5, 3.1, .02, .5, 260, 4200, -.25, 28); y = np.stack([fftconvolve(x, p.struck())[:n] for _ in range(2)]); return y


# ---------------------------------------------------------------- jets
def flutter(r, x, bands, rate=(18, 160), depth=.5):
    """Cut x into bands; each one flutters at its own speed. Turbulence, not a hair dryer. bands: ((low, high, level dB), ...)"""
    x = st(x); out = np.zeros_like(x); n = x.shape[1]
    for i, (a, b, g) in enumerate(bands):
        f = np.exp(r.uniform(np.log(rate[0]), np.log(rate[1]))); e = np.exp(depth * slow(r, n, f) + depth * .6 * slow(r, n, f / 9)); y = bp(x, a, b, 3); out += db(g) * y / (y.std() + 1e-9) * e
    return out


def spit(r, dur, rate, ms=(.6, 5), band=(2000, 11000), spread=.9, wide=.5, group=12):
    """Bursts of molten metal or water: short torn bits of noise, in clusters."""
    n = N(dur); out = np.zeros((2, n + N(.05))); lam = np.maximum(0, np.array([rate(v) for v in T(n)[::480]]).repeat(480)[:n]) * np.exp(.8 * slow(r, n, group) - .3); k = np.flatnonzero(r.random(n) < lam / SR)
    src = bp(noise(r, N(4)), *band, 2)
    for i in k:
        m = N(np.exp(r.uniform(*np.log(ms))) / 1000); j = r.integers(0, len(src) - m); place(out, src[j:j + m] * np.exp(-3.5 * np.arange(m) / m) * np.minimum(1, np.arange(m) / 6), i, min(3.5, np.exp(spread * r.standard_normal())), r.uniform(-wide, wide))
    return out[:, :n]


def rocket(r, dur, g=30, near=6.0, side=0.0, peak=170, tear=26, burn=None):
    """A motor lights beside you and leaves at g times the pull of the Earth. Pitch, level and air come from its way.
    Heard time = time of emission + way / speed of sound. peak: Hz of the hill of its noise, tear: how far the wave steepens."""
    n = N(dur); m = n + N(.4); x = noise(r, m, .5); x = tint(x, lambda q, s: haystack(q, peak, 1.3, .62), 2048)
    x = x * np.exp(.34 * slow(r, m, 11) + .25 * slow(r, m, 47)); x = steepen(skew(x, .42), tear); x = x / x.std()
    te = T(m); way = np.sqrt(near ** 2 + (.5 * g * 9.81 * te ** 2) ** 2) - near; at = te + way / C; src = np.interp(T(n), at, np.arange(m)); i = src.astype(int).clip(0, m - 2); w = src - i
    y = x[:, i] * (1 - w) + x[:, i + 1] * w; d = np.interp(T(n), at, way) + near; y = y * near / d
    y = tint(y, lambda q, s: np.exp(-(q / (16000 * (near * 4 / (np.interp(s, T(n), d) + near * 3)) ** .9)) ** 1.1), 1024); up = np.minimum(1, T(n) / .012); y = y * up * np.minimum(1, (dur - T(n)) / .8)
    if burn: y = y * np.where(T(n) < burn, 1, np.exp(-(T(n) - burn) / .15))
    a = np.interp(T(n), at, side * te / (te + .5)); return np.stack([y[0] * np.sqrt(np.clip(1 - a, 0, 2)), y[1] * np.sqrt(np.clip(1 + a, 0, 2))])


# ---------------------------------------------------------------- places
def bounce(r, x, times, top=5200, level=-5, spread=.35):
    """Early reflections: each is darker and wider than the one before."""
    x = st(x); out = np.pad(x, ((0, 0), (0, N(max(times) * 1.1) + 10))).copy()
    for i, s in enumerate(times):
        y = lo(x, top * .8 ** i, 1); place(out, y, N(s * r.uniform(.96, 1.04)), db(level - 2.2 * i), r.uniform(-spread, spread) * (1 + i * .3))
    return out


def roll(r, x, t60=2.6, wait=.05, top=2400, end=260, low=70, lumps=5, swell=.5, up=.03):
    """The far answer: a tail that starts late, breaks up in lumps, swells and loses its top. Returns only the answer."""
    n = N(t60 * 1.15); t = T(n); out = []
    for _ in range(2):
        e = 10 ** (-3 * t / t60) * np.minimum(1, t / up) * np.exp(swell * slow(r, n, 3.2) + swell * .5 * slow(r, n, 8))
        for _ in range(lumps):
            c = r.uniform(.05, .75) * t60 / 2; e += r.uniform(.5, 1.6) * 10 ** (-3 * c / t60) * np.exp(-((t - c) / r.uniform(.02, .10)) ** 2)
        out.append(r.standard_normal(n) * e)
    ir = tint(np.stack(out), lambda q, s: 1 / np.sqrt(1 + (q / (end + (top - end) * np.exp(-s / (t60 * .22)))) ** 3.2) / np.sqrt(1 + (low / q) ** 4), 1024); ir = ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))
    y = np.stack([fftconvolve(v, k) for v, k in zip(st(x), ir)]); return np.pad(y, ((0, 0), (N(wait), 0)))


def far(x, km, r=None):
    """The same sound from far away: the air takes the top."""
    return lo(st(x), 16000 / (1 + 9 * km), 1) * 1 / (1 + 1.6 * km)


def thunder(r, dur, close=350.0, high=2600.0, sources=3000, tall=1.0, body=(3, 26), crook=.55, wander=1.0):
    """The path of a stroke: crooked at every scale. close: metres to its nearest part, high: its length. body: ms, the pulse lengths.
    A part that stands across the ear is heard as a clap, a part that runs away as rumble. That comes from the geometry; the swells are slow."""
    k = int(np.ceil(np.log2(sources))); p = np.array([[close, 0, 0], [close + r.uniform(-.3, 1.0) * high * wander, r.uniform(-.8, .8) * high, high * tall]], float); s = high * crook * .32
    for _ in range(k):
        mid = (p[1:] + p[:-1]) / 2 + r.standard_normal((len(p) - 1, 3)) * s; q = np.empty((len(p) + len(mid), 3)); q[::2], q[1::2] = p, mid; p, s = q, s * .56
    seg, mid = np.diff(p, axis=0), (p[1:] + p[:-1]) / 2; d = np.sqrt((mid ** 2).sum(1)); L = np.sqrt((seg ** 2).sum(1)) + 1e-9; across = np.abs((seg * mid).sum(1)) / (L * d)
    t = (d - d.min()) / C; g = L / L.mean() * (d.min() / d) ** 1.1 * (.18 + np.exp(-(across / .38) ** 2)) * np.exp(.5 * r.standard_normal(len(L))); ms = np.exp(r.uniform(*np.log(body), len(L))) * (1 + t * .25)
    n = N(dur); out = np.zeros((2, n)); az = np.clip(mid[:, 1] / d * 1.4, -.9, .9); edge = np.exp(np.linspace(*np.log((body[0], body[1] * 3)), 9))
    for a, b in zip(edge[:-1], edge[1:]):
        w = np.flatnonzero((ms >= a) & (ms < b) & (t < dur - .05)); x = np.zeros((2, n))
        for i in w: j = int(t[i] * SR); an = (az[i] + 1) * np.pi / 4; x[0, j] += g[i] * np.cos(an); x[1, j] += g[i] * np.sin(an)
        f = nwave((a * b) ** .5, .0002); out += np.stack([fftconvolve(v, f)[:n] for v in x])
    out = tint(out, lambda q, s: np.exp(-(q / (7000 / (1 + 1.6 * s * (.6 + close / 700)))) ** .9), 1024); return hi(out, 22, 2)


def disperse(x, ms, f0=1000.0, keep=.0, size=None):
    """A crack that runs through ice or a thin wall: the high part arrives first, the low part `ms` later at f0."""
    n = x.shape[-1] + N(ms / 1000 * 6); f = np.fft.rfftfreq(n, 1 / SR); tau = ms / 1000 * np.minimum(5, np.sqrt(f0 / np.maximum(f, 30))); ph = -2 * np.pi * np.cumsum(tau) * f[1]
    y = np.fft.irfft(np.fft.rfft(x, n, axis=-1) * np.exp(1j * ph), n, axis=-1); return y + keep * np.pad(x, [(0, 0)] * (x.ndim - 1) + [(0, n - x.shape[-1])])
