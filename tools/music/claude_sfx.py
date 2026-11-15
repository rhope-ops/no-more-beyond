#!/usr/bin/env python3
"""Rendered sample layers for hybrid SFX (sample + live synth). Original synthesis only.

  python3 tools/music/claude_sfx.py [--out audio/sfx]

Each sample is the expensive, detailed part of a sound (room, debris, metallic ring) rendered once; the game adds
a cheap live layer (pitch/size variation) on top. Encoded as Ogg Opus 96 kbps; a manifest records bytes and SHA-256.
"""
import argparse, hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent))
import claude_synth as S

ROOT = Path(__file__).resolve().parents[2]
SR = S.SR


def trim(x, db=-60):
    m = np.abs(x).max(axis=0) if x.ndim == 2 else np.abs(x)
    idx = np.nonzero(m > 10 ** (db / 20) * m.max())[0]
    end = idx[-1] + int(0.01 * SR) if len(idx) else m.size
    x = x[..., :end]
    fade = min(int(0.008 * SR), x.shape[-1])
    x[..., -fade:] *= np.linspace(1, 0, fade)
    return x


def peak(x, p=0.89):
    return (x * p / (np.abs(x).max() + 1e-9)).astype(np.float32)


def bmr_shot():
    """Mechanical slug: chamber thump, metal crack, short spring ring and a small room."""
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(31)
    thump = S.sine_osc(55 + 160 * np.exp(-t / 0.018), 0) * S.expdec(n, 0.045)
    crack = S.bp(rng.standard_normal(n).astype(np.float32), 3200 * np.exp(-t / 0.02) + 900, 1.4) * S.expdec(n, 0.012)
    ring = np.zeros(n, np.float32)
    for f, a in [(1830, .5), (2470, .35), (3910, .2)]:
        ring += S.sine_osc(np.full(n, f), rng.random()) * a
    ring *= S.expdec(n, 0.03) * 0.25
    x = S.sat(thump * 1.1 + crack * 1.3 + ring, 1.8)
    x = S.reverb(x, 0.14, 0.35, 7000, seed=32)
    return peak(trim(x))


def nam_detonation():
    """Large implosion-explosion: pressure crack, layered rumble, debris crackle and a long dark tail."""
    n = int(3.2 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(41)
    crack = S.hp(rng.standard_normal(n).astype(np.float32), 2500) * S.expdec(n, 0.006) * 1.4
    body = S.lp(rng.standard_normal(n).astype(np.float32), 5000 * np.exp(-t / 0.12) + 140, 0.9) * S.expdec(n, 0.55)
    boom = S.sine_osc(26 + 80 * np.exp(-t / 0.09), 0) * S.expdec(n, 0.7)
    debris = np.zeros(n, np.float32)
    for k in range(70):  # crackle grains thinning out over 1.8 s
        at = int(SR * (0.05 + rng.exponential(0.45)))
        if at >= n - 2000:
            continue
        g = S.bp(rng.standard_normal(1500).astype(np.float32), rng.uniform(1500, 6000), 3) * S.expdec(1500, 0.004)
        debris[at:at + 1500] += g * rng.uniform(0.2, 0.7) * np.exp(-at / SR / 0.9)
    mono = S.sat(crack + body * 1.2 + boom * 1.3, 1.5)
    st = np.stack([mono + debris * 0.8, np.roll(mono, 37) + np.roll(debris, 211) * 0.8])
    st = S.reverb(st, 0.35, 2.8, 2500, seed=42)
    return peak(trim(st, -55))


def hover_tick():
    """Glassy metallic tick: two inharmonic partials and a 1 ms click."""
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    x = (S.sine_osc(np.full(n, 2793.0), 0) * 0.6 + S.sine_osc(np.full(n, 4410.0), 0.3) * 0.35
         + S.sine_osc(np.full(n, 6150.0), 0.1) * 0.15) * S.expdec(n, 0.018)
    click = np.zeros(n, np.float32)
    click[:44] = np.hanning(88)[44:] * 0.5
    x = S.hp(x + click, 900)
    x = S.reverb(x, 0.12, 0.25, 9000, seed=51)
    return peak(trim(x), 0.7)


def bmr_shot_v2():
    """Unpitched BMR: band-limited noise thump (no sine body, no ringing partials), crack and a tiny room.
    Many overlapping shots stay a texture instead of stacking into a pitched drone under the music."""
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(61)
    thump = S.bp(rng.standard_normal(n).astype(np.float32), 150 * np.exp(-t / 0.03) + 70, 0.9) * S.expdec(n, 0.03) * 2.2
    crack = S.bp(rng.standard_normal(n).astype(np.float32), 3600 * np.exp(-t / 0.015) + 1100, 1.2) * S.expdec(n, 0.01)
    grit = S.hp(rng.standard_normal(n).astype(np.float32), 5500) * S.expdec(n, 0.004) * 0.5
    x = S.sat(thump + crack * 1.2 + grit, 1.6)
    x = S.reverb(x, 0.1, 0.25, 6000, seed=62)
    return peak(trim(x))



# ---------------------------------------------------------------- full catalog (Nov 2): hybrid samples
R = np.random.default_rng


def _n(dur):
    return int(dur * SR)


def noise(dur, seed):
    return R(seed).standard_normal(_n(dur)).astype(np.float32)


def env_exp(dur, tau, attack=0.002):
    n = _n(dur)
    t = np.arange(n) / SR
    return (np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / tau)).astype(np.float32)


def sweep_sine(dur, f0, f1, curve=1.0):
    n = _n(dur)
    u = (np.arange(n) / n) ** curve
    return S.sine_osc(f0 * (f1 / f0) ** u, 0.0)


def thump(dur=0.3, f0=160, f1=45, tau=0.08, seed=1):
    return sweep_sine(dur, f0, f1, 0.35) * env_exp(dur, tau)


def hiss(dur, lo, hi, tau, seed, q=1.0):
    n = _n(dur)
    f = lo * (hi / lo) ** (np.arange(n) / n)
    return S.bp(noise(dur, seed), f, q) * env_exp(dur, tau)


def tone(dur, freqs, tau, attack=0.002):
    return sum(S.sine_osc(np.full(_n(dur), f), k * 0.17) * a for k, (f, a) in enumerate(freqs)) * env_exp(dur, tau, attack)


def room(x, mix=0.15, sec=0.6, damp=6000, seed=3):
    return S.reverb(x, mix, sec, damp, seed)


def fin(x, p=0.89, db=-60):
    return peak(trim(x, db), p)


def s_bmr_hit():
    return fin(S.hp(noise(0.05, 71), 2500) * env_exp(0.05, 0.006) + S.bp(noise(0.05, 72), 1400, 2) * env_exp(0.05, 0.012) * 0.6, 0.7)


def s_slc_aim():
    x = hiss(0.5, 400, 3000, 0.6, 81, 3) * np.linspace(0.2, 1, _n(0.5)) + sweep_sine(0.5, 420, 880) * env_exp(0.5, 1.0, 0.2) * 0.15
    return fin(room(x, 0.2, 0.8))


def s_slc_release():
    x = hiss(0.35, 7000, 600, 0.12, 82, 1.5) * 1.3 + S.sat(thump(0.35, 220, 70, 0.06), 1.5) * 0.5
    return fin(room(x, 0.2, 0.7))


def s_slc_blast():
    x = S.sat(thump(0.6, 140, 38, 0.14) * 1.2 + S.lp(noise(0.6, 83), 3000) * env_exp(0.6, 0.09), 1.8)
    return fin(room(x, 0.2, 0.9, 4000))


def s_swp_fire():
    x = np.zeros(_n(0.8), np.float32)
    for k in range(6):
        at = _n(0.05 * k)
        pop = S.sat(thump(0.15, 300, 90, 0.03) + hiss(0.15, 5000, 1500, 0.04, 90 + k), 1.4)
        tail = hiss(0.5, 2500, 900, 0.18, 100 + k, 2.0) * 0.4
        x[at:at + len(pop)] += pop * (0.7 + 0.06 * k)
        x[at:at + len(tail)] += tail[: len(x) - at]
    return fin(room(x, 0.18, 0.8))


def s_swp_intercept():
    return fin(room(S.bp(noise(0.15, 91), 3200, 3) * env_exp(0.15, 0.03) + tone(0.15, [(2100, .4), (3170, .2)], 0.02), 0.15, 0.4), 0.7)


def s_nam_throw():
    x = S.sat(thump(0.45, 180, 70, 0.05), 1.4) * 0.8 + sweep_sine(0.45, 300, 1100, 1.6) * env_exp(0.45, 0.5, 0.05) * 0.25
    return fin(room(x, 0.2, 0.8))


def s_nam_pull():
    x = hiss(0.9, 200, 2600, 0.9, 92, 1.2)[::-1].copy() * 1.2 + sweep_sine(0.9, 30, 70) * np.linspace(0, 1, _n(0.9)) * 0.7
    return fin(room(x, 0.3, 1.4, 3000))


def s_nam_siphon():
    return fin(room(tone(0.14, [(1760 * 1.0, .4), (2637, .25), (3951, .1)], 0.03) + S.hp(noise(0.14, 93), 6000) * env_exp(0.14, 0.01) * 0.3, 0.3, 0.8, 9000), 0.55)


def s_drn_deploy():
    n = _n(0.55)
    servo = S.lp(S.pulse_osc(np.full(n, 90.0) * (1 + 0.3 * np.sin(np.arange(n) / SR * 40)), 0.3, 0), 900) * env_exp(0.55, 0.3, 0.05) * 0.4
    return fin(room(servo + sweep_sine(0.55, 600, 1800, 2) * env_exp(0.55, 0.4, 0.1) * 0.25, 0.15, 0.6))


def s_drn_laser():
    n = _n(0.12)
    buzz = S.lp(S.saw_osc(np.full(n, 330.0), 0) * S.saw_osc(np.full(n, 1980.0), 0.3), 5000) * env_exp(0.12, 0.04)
    return fin(buzz * 0.8 + S.hp(noise(0.12, 94), 5000) * env_exp(0.12, 0.01) * 0.3, 0.6)


def s_drn_sniper():
    x = S.hp(noise(0.25, 95), 3000) * env_exp(0.25, 0.008) * 1.5 + tone(0.25, [(2900, .3)], 0.04) + thump(0.25, 260, 120, 0.03) * 0.4
    return fin(room(x, 0.25, 1.0, 8000), 0.75)


def s_clr_charge():
    n = _n(1.4)
    t = np.arange(n) / SR
    hum = S.lp(S.saw_osc(np.full(n, 55.0) * (1 + 0.6 * t / t[-1]), 0) + 0.5 * S.saw_osc(np.full(n, 110.5) * (1 + 0.6 * t / t[-1]), 0.3), 300 + 2500 * (t / t[-1]) ** 2)
    return fin(room(hum * np.linspace(0.1, 1, n) ** 1.5, 0.15, 0.8), 0.7)


def s_clr_release():
    x = S.sat(thump(1.0, 120, 30, 0.25) * 1.3 + hiss(1.0, 9000, 1200, 0.25, 96, 0.8) + S.lp(noise(1.0, 97), 1500) * env_exp(1.0, 0.3) * 0.6, 1.6)
    return fin(room(x, 0.25, 1.4, 5000))


def s_ovr_on():
    n = _n(0.8)
    u = np.arange(n) / n
    chord = sum(S.saw_osc(f * (1 - 0.45 * u ** 0.6), k * .3) for k, f in enumerate([220.0, 330.0, 440.0])) / 3
    x = S.lp(chord, 4000 * (1 - u) + 200) * env_exp(0.8, 0.4, 0.01) + hiss(0.8, 300, 6000, 0.8, 98, 2)[::-1].copy() * 0.3
    return fin(room(x, 0.3, 1.2))


def s_ovr_bubble():
    return fin(room(hiss(0.7, 300, 5000, 0.3, 99, 1.2) + sweep_sine(0.7, 80, 200) * env_exp(0.7, 0.25) * 0.5, 0.35, 1.5, 7000))


def s_ovr_collapse():
    x = hiss(0.5, 6000, 200, 0.5, 101, 1.5)[::-1].copy() * 0.6
    boom = S.sat(thump(1.0, 110, 28, 0.3) * 1.4 + S.lp(noise(1.0, 102), 900) * env_exp(1.0, 0.25), 1.6)
    return fin(room(np.concatenate([x, boom]), 0.3, 1.6, 3500))


def s_dsh():
    return fin(room(hiss(0.22, 2000, 6000, 0.08, 103, 1.2) + thump(0.22, 200, 90, 0.04) * 0.3, 0.12, 0.5), 0.75)


def s_spire_door():
    n = _n(1.0)
    clank = sum(S.bp(noise(0.3, 110 + k), f, 12) * env_exp(0.3, 0.1) for k, f in enumerate([410, 690, 1130])) * 1.5
    x = np.zeros(n, np.float32)
    x[: len(clank)] += clank
    x += hiss(1.0, 4000, 1500, 0.4, 113, 2) * 0.5 * np.minimum(1, np.arange(n) / SR / 0.15)
    x[: _n(0.4)] += S.sat(thump(0.4, 90, 40, 0.1), 1.5)
    return fin(room(x, 0.25, 1.2, 4000))


def s_spire_spawn():
    return fin(room(S.sat(thump(0.35, 120, 50, 0.07), 1.5) + S.lp(noise(0.35, 114), 1200) * env_exp(0.35, 0.05) * 0.5, 0.15, 0.6), 0.7)


def death(seed, pitch=1.0, bright=1.0, metal=0.3, dur=0.35):
    n = _n(dur)
    crunch = S.bp(noise(dur, seed), 1800 * bright, 0.8) * env_exp(dur, 0.04 * (2 - bright))
    body = thump(dur, 260 * pitch, 80 * pitch, 0.05) * 0.8
    ring = sum(S.sine_osc(np.full(n, f * pitch), 0) for f in (1310, 1873, 2411)) / 3 * env_exp(dur, 0.06) * metal
    return fin(room(S.sat(crunch + body + ring, 1.5), 0.12, 0.5), 0.7)


def s_death_giant():
    x = S.sat(thump(1.2, 90, 25, 0.35) * 1.3 + S.lp(noise(1.2, 120), 1500) * env_exp(1.2, 0.3) + S.bp(noise(1.2, 121), 600, 2) * env_exp(1.2, 0.5) * 0.5, 1.6)
    return fin(room(x, 0.25, 1.6, 3000))


def s_elite_spawn():
    n = _n(1.1)
    chord = sum(S.saw_osc(np.full(n, f), k * .2) for k, f in enumerate([73.4, 103.8, 146.8])) / 3
    x = S.lp(chord, 200 + 1500 * np.linspace(0, 1, n) ** 2) * env_exp(1.1, 0.6, 0.3) + S.bp(noise(1.1, 122), 3000, 6) * env_exp(1.1, 0.4, 0.4) * 0.3
    return fin(room(x, 0.3, 1.4, 4000))


def s_telegraph():
    """Threat alert for elite/boss telegraphs: two sharp descending pulses (minor second), very distinct from music."""
    a = tone(0.12, [(1480, .6), (2960, .2)], 0.05, 0.001)
    b = tone(0.2, [(1397, .6), (2794, .2)], 0.07, 0.001)
    x = np.concatenate([a, np.zeros(_n(0.04), np.float32), b])
    x = x + S.hp(noise(len(x) / SR, 123), 4000) * np.exp(-np.arange(len(x)) / SR / 0.004) * 0.3
    return fin(room(x, 0.1, 0.4, 9000), 0.8)


def s_artillery_warn():
    """Distinctly threatening: a rising low klaxon with a tritone pulse."""
    n = _n(1.1)
    t = np.arange(n) / SR
    f = 110 * (1 + 0.5 * t / t[-1])
    k1 = S.lp(S.saw_osc(f, 0), 1200) + 0.7 * S.lp(S.saw_osc(f * 1.414, 0.3), 1200)
    gate = (np.sin(2 * np.pi * 8 * t) > 0).astype(np.float32)
    gate = S.lp(gate, 60)
    return fin(room(S.sat(k1 * gate * np.linspace(0.3, 1, n), 1.8), 0.15, 0.7))


def s_artillery_impact():
    x = np.zeros(_n(1.4), np.float32)
    for k, at in enumerate([0.0, 0.06, 0.15]):
        b = S.sat(thump(1.2, 130 - 20 * k, 30, 0.2) * 1.2 + S.lp(noise(1.2, 124 + k), 2500) * env_exp(1.2, 0.12), 1.7)
        i = _n(at)
        x[i:i + len(b)] += b[: len(x) - i] * (1 - 0.2 * k)
    return fin(room(x, 0.25, 1.5, 3500))


def s_bulwark_hit():
    return fin(room(tone(0.18, [(1046, .4), (1568, .3), (2637, .2)], 0.04) + S.hp(noise(0.18, 125), 3000) * env_exp(0.18, 0.01) * 0.4, 0.2, 0.6, 9000), 0.6)


def s_bulwark_break():
    x = np.zeros(_n(0.9), np.float32)
    rng = R(126)
    for k in range(24):
        i = _n(rng.uniform(0, 0.35))
        g = S.bp(noise(0.12, 127 + k), rng.uniform(2000, 8000), 6) * env_exp(0.12, 0.02)
        x[i:i + len(g)] += g * rng.uniform(.3, .8)
    x[: _n(0.5)] += S.sat(thump(0.5, 300, 90, 0.08), 1.4) * 0.6
    return fin(room(x, 0.25, 1.0, 9000))


def s_conclave_link():
    n = _n(0.45)
    z = S.lp(S.saw_osc(np.full(n, 140.0) * (1 + np.linspace(0, 1.5, n)), 0) * (1 + 0.5 * np.sign(np.sin(np.arange(n) / SR * 2 * np.pi * 37))), 3500)
    return fin(room(z * env_exp(0.45, 0.25, 0.03) * 0.6, 0.2, 0.7), 0.7)


def s_indivisible_emerge():
    n = _n(4.5)
    t = np.arange(n) / SR
    groan = S.lp(S.saw_osc(28 + 6 * np.sin(2 * np.pi * t / 3.1), 0) + S.saw_osc(41.3 + 4 * np.sin(2 * np.pi * t / 2.3), .4), 250 + 300 * t / t[-1])
    stress = sum(S.bp(noise(4.5, 130 + k), f, 25) for k, f in enumerate([233, 377, 610, 987])) * 0.6
    x = (groan + stress) * np.minimum(1, t / 1.5) * np.minimum(1, (t[-1] - t) / 0.8)
    return fin(room(S.sat(x, 1.5), 0.35, 3.0, 2500))


def s_ui_tick():
    return fin(S.hp(noise(0.02, 140), 3000) * env_exp(0.02, 0.002) + tone(0.02, [(4186, .3)], 0.004), 0.45)


def s_ui_click():
    return fin(room(tone(0.1, [(1975, .5), (2960, .2)], 0.02) + S.hp(noise(0.1, 141), 2000) * env_exp(0.1, 0.003) * 0.5, 0.1, 0.3, 9000), 0.6)


def s_card_reveal():
    x = hiss(0.5, 1500, 9000, 0.25, 142, 2) * 0.6 + tone(0.5, [(1318, .25), (1975, .2), (2637, .15)], 0.2, 0.05)
    return fin(room(x, 0.3, 1.2, 9000), 0.7)


def s_purchase():
    x = tone(0.6, [(659, .35), (988, .3), (1318, .25)], 0.2) + S.hp(noise(0.6, 143), 3000) * env_exp(0.6, 0.004) * 0.6
    return fin(room(x, 0.25, 1.0, 9000), 0.75)


def s_keystone():
    x = np.zeros(_n(1.3), np.float32)
    for k, f in enumerate([330, 494, 659, 988]):
        b = tone(1.1, [(f, .4), (f * 2, .15)], 0.4)
        i = _n(0.06 * k)
        x[i:i + len(b)] += b[: len(x) - i]
    x[: _n(0.6)] += S.sat(thump(0.6, 160, 50, 0.12), 1.4) * 0.6
    return fin(room(x, 0.35, 1.8, 8000))


def s_level_up():
    x = np.zeros(_n(0.9), np.float32)
    for k, f in enumerate([523, 659, 784, 1046]):
        b = tone(0.5, [(f, .35), (f * 3, .05)], 0.18)
        i = _n(0.07 * k)
        x[i:i + len(b)] += b[: len(x) - i]
    return fin(room(x, 0.3, 1.2, 9000), 0.75)


def s_disabled():
    n = _n(0.16)
    b = S.lp(S.pulse_osc(np.full(n, 180.0), 0.3, 0), 1800) * env_exp(0.16, 0.08)
    return fin(room(np.concatenate([b, np.zeros(_n(0.05), np.float32), b * 0.8]), 0.1, 0.3), 0.7)


def s_alert():
    a = tone(0.18, [(880, .5), (1760, .1)], 0.08, 0.002)
    b = tone(0.3, [(1175, .5), (2350, .1)], 0.12, 0.002)
    return fin(room(np.concatenate([a, b]), 0.2, 0.8, 8000), 0.75)


def s_pickup():
    return fin(room(tone(0.35, [(1318, .35), (1760, .3)], 0.1) + sweep_sine(0.35, 900, 2600, 0.5) * env_exp(0.35, 0.08) * 0.15, 0.25, 0.8, 9000), 0.7)


def s_hurt():
    return fin(room(S.sat(thump(0.25, 220, 60, 0.05) + S.bp(noise(0.25, 150), 900, 1) * env_exp(0.25, 0.04), 1.8), 0.1, 0.3), 0.8)


def s_landing():
    return fin(room(S.sat(thump(1.6, 70, 26, 0.45) * 1.3 + S.lp(noise(1.6, 151), 1200) * env_exp(1.6, 0.4), 1.6), 0.25, 1.5, 3000))


DEATHS = {f'death-{k}': (lambda k=k, a=a: death(160 + k, *a)) for k, a in enumerate([
    (1.4, 1.3, .2, .25), (1.2, 1.1, .3, .3), (1.0, 1.2, .5, .3), (1.1, 0.8, .2, .35),
    (0.9, 1.0, .6, .35), (0.8, 0.9, .4, .45), (0.6, 0.7, .3, .55), (0.85, 1.4, .7, .4)])}


# ---------------------------------------------------------------- Nov 2 rework (the Administrator's notes)
def fm(dur, carrier, ratio, index, tau, idx_tau, f_drop=1.0):
    """Inharmonic FM burst: no stable pitch, so many overlapping copies never form a chord or drone."""
    n = _n(dur)
    t = np.arange(n) / SR
    fc = carrier * (f_drop + (1 - f_drop) * np.exp(-t / 0.04))
    mod = S.sine_osc(fc * ratio, 0.0) * (index * np.exp(-t / idx_tau))
    ph = np.cumsum(fc / SR) + np.cumsum(mod * fc * ratio / SR) / max(1.0, ratio)
    return (np.sin(2 * np.pi * ph) * np.exp(-t / tau)).astype(np.float32)


def s_bmr_v3():
    """Energy and light made solid: an inharmonic zap that drops in brightness, a dense mid body, sub punch, ion sizzle."""
    zap = fm(0.18, 1500, 1.414, 6.0, 0.045, 0.02, 0.45)
    body = S.bp(noise(0.18, 301), 650, 1.2) * env_exp(0.18, 0.025) * 0.9
    sub = thump(0.18, 120, 55, 0.035) * 0.8
    sizzle = S.hp(noise(0.18, 302), 7000) * env_exp(0.18, 0.05, 0.004) * 0.25
    x = S.sat(zap * 0.8 + body + sub + sizzle, 1.5)
    return fin(room(x, 0.08, 0.3, 9000), 0.85)


def s_bmr_hit_v2():
    """Solid-light impact: a short crystalline spark with real body (no thin click)."""
    spark = sum(S.sine_osc(np.full(_n(0.1), f), k * .3) * a for k, (f, a) in enumerate([(1130, .5), (1710, .35), (2630, .2)])) * env_exp(0.1, 0.018)
    thud = S.bp(noise(0.1, 303), 700, 1.0) * env_exp(0.1, 0.012) * 1.1 + thump(0.1, 200, 90, 0.015) * 0.6
    return fin(S.sat(spark * 0.6 + thud, 1.4), 0.7)


def s_slc_release_v2():
    x = hiss(0.6, 7000, 500, 0.15, 304, 1.3) * 1.1 + S.sat(thump(0.6, 140, 32, 0.18), 2.0) * 1.3 + S.lp(noise(0.6, 305), 700) * env_exp(0.6, 0.12) * 0.8
    return fin(room(x, 0.25, 1.1, 4000))


def jet(dur, seed, lo=700, hi=5200, roar=1.0):
    """Jet scream roaring up and away: low roar, a resonant scream sweeping up, then a fade with the top end closing."""
    n = _n(dur)
    u = np.arange(n) / n
    f = lo * (hi / lo) ** (np.minimum(1, u / 0.35) ** 0.7)
    scream = S.bp(noise(dur, seed), f, 6.0) * 2.2 + S.bp(noise(dur, seed + 1), f * 1.5, 8.0)
    rumble = S.lp(noise(dur, seed + 2), 300) * roar
    away = np.minimum(1, u / 0.04) * np.exp(-np.maximum(0, u - 0.3) * 5)
    x = (scream + rumble) * away
    return S.lp(x, 9000 - 6500 * u)


def s_swp_fire_v2():
    x = np.zeros(_n(1.6), np.float32)
    for k, at in enumerate([0.0, 0.07, 0.15]):
        j = jet(1.4, 310 + 3 * k)
        i = _n(at)
        x[i:i + len(j)] += j[: len(x) - i] * (1 - 0.15 * k)
    x[: _n(0.3)] += S.sat(thump(0.3, 180, 60, 0.06), 1.6) * 0.8
    return fin(room(S.sat(x, 1.4), 0.25, 1.4, 6000))


def s_swp_counter():
    return fin(room(jet(0.8, 320, 1400, 7000, 0.3), 0.2, 0.9, 7000), 0.55)


def s_nam_throw_v2():
    """'Fire in the hole': mortar tube thoomp, breech clank and a heavy projectile rushing off."""
    tube = S.sat(thump(0.7, 110, 45, 0.12) * 1.4 + S.lp(noise(0.7, 330), 600) * env_exp(0.7, 0.06) * 0.8, 2.0)
    clank = sum(S.bp(noise(0.25, 331 + k), f, 18) * env_exp(0.25, 0.05) for k, f in enumerate([1250, 1890, 2710])) * 0.8
    whoosh = hiss(0.7, 1200, 300, 0.35, 334, 1.2) * np.linspace(0.6, 1, _n(0.7)) * 0.5
    x = tube + whoosh
    x[: len(clank)] += clank
    return fin(room(x, 0.2, 1.0, 5000))


def s_nam_siphon_v2():
    """Drain: a soft rising inward pull, played at most every 0.35 s while NVN flows."""
    x = hiss(0.45, 300, 2400, 0.4, 335, 2.0)[::-1].copy() * 0.8 + tone(0.45, [(880, .15), (1320, .1)], 0.3, 0.2)
    return fin(room(x, 0.3, 1.0, 6000), 0.5)


def s_drn_deploy_v2():
    """Rotors spinning up and a howling wind as the drones swarm out."""
    n = _n(1.6)
    t = np.arange(n) / SR
    rate = 6 + 22 * (t / t[-1]) ** 0.8
    chop = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(rate) / SR))
    chop = S.lp(chop.astype(np.float32), 90)
    blades = S.lp(noise(1.6, 340), 1200) * chop * 1.2
    howl = S.bp(noise(1.6, 341), 400 + 900 * (t / t[-1]) + 120 * np.sin(2 * np.pi * t * 0.9), 7.0) * 1.8
    x = (blades + howl) * np.minimum(1, t / 0.25) * np.minimum(1, (t[-1] - t) / 0.4)
    return fin(room(np.stack([x, np.roll(x, 400)]), 0.3, 1.4, 5000))


def s_drn_laser_v2():
    n = _n(0.2)
    beam = S.lp(S.saw_osc(np.full(n, 110.0), 0) + S.saw_osc(np.full(n, 111.7), .3) + 0.6 * S.saw_osc(np.full(n, 220.4), .6), 2600) * env_exp(0.2, 0.08, 0.004)
    crackle = S.bp(noise(0.2, 342), 3500, 1.5) * (R(343).random(n) > 0.93) * 2.0
    return fin(S.sat(beam * 0.9 + crackle.astype(np.float32) * env_exp(0.2, 0.1), 1.8), 0.7)


def s_drn_sniper_v2():
    """Railgun: a 30 ms charge, a huge crack, bass punch and a metallic tail."""
    charge = sweep_sine(0.03, 900, 3200, 1.0) * 0.3
    crack = S.hp(noise(0.5, 344), 1500) * env_exp(0.5, 0.01) * 1.6 + thump(0.5, 160, 45, 0.08) * 1.2
    tail = sum(S.bp(noise(0.5, 345 + k), f, 25) for k, f in enumerate([2100, 3300, 4700])) * env_exp(0.5, 0.18) * 0.7
    x = np.concatenate([charge, S.sat(crack + tail, 1.6)])
    return fin(room(x, 0.25, 1.2, 7000), 0.85)


def s_chrono_in():
    """Time slows toward infinity: a shimmering chord tape-stops toward silence, a reversed whoosh is sucked inward,
    and two heartbeats stretch apart."""
    n = _n(1.8)
    t = np.arange(n) / SR
    slow = np.exp(-t / 0.45)  # playback speed falling toward zero
    chord = sum(S.saw_osc(f * (0.08 + 0.92 * slow), k * .2) for k, f in enumerate([392.0, 587.3, 784.0, 1174.7])) / 4
    chord = S.lp(chord, 300 + 7000 * slow) * np.minimum(1, t / 0.01) * (0.3 + 0.7 * slow)
    whoosh = hiss(1.8, 200, 6000, 1.8, 350, 2.0)[::-1].copy() * np.exp(-t / 0.3) * 0.8
    hb = np.zeros(n, np.float32)
    for at, g in [(0.05, 1.0), (0.55, 0.8), (1.35, 0.55)]:
        b = thump(0.4, 70, 38, 0.1) * g
        i = _n(at)
        hb[i:i + len(b)] += b[: n - i]
    x = chord * 0.8 + whoosh + hb * 0.9
    return fin(room(np.stack([x, np.roll(x, 300)]), 0.4, 3.0, 4000))


def s_chrono_hold():
    """Seamless 4 s loop while aiming: a near-still low drone with very slow beating and a stretched distant tick."""
    dur = 4.0
    n = _n(dur)
    t = np.arange(n) / SR
    drone = sum(S.sine_osc(np.full(n, f), k * .1) * a for k, (f, a) in enumerate([(55.0, .5), (55.25, .5), (82.5, .25), (110.5, .15)]))  # whole cycles in 4 s
    air = S.bp(noise(dur, 351), 1800, 3) * 0.06
    tick = np.zeros(n, np.float32)
    for at in (0.0, 2.0):
        k = S.bp(noise(0.6, 352), 2400, 12) * env_exp(0.6, 0.18) * 0.35
        i = _n(at)
        tick[i:i + len(k)] += k
    x = drone * 0.6 + air + tick
    fade = _n(0.05)
    x[:fade] *= np.linspace(0, 1, fade) ** 0.5 * 0 + 1  # content is periodic; ends already meet
    return peak(np.stack([x, np.roll(x, 600)]).astype(np.float32), 0.6)


def s_chrono_out():
    n = _n(0.45)
    t = np.arange(n) / SR
    u = t / t[-1]
    chord = sum(S.saw_osc(f * (0.1 + 0.9 * u ** 0.5), k * .2) for k, f in enumerate([392.0, 587.3, 784.0])) / 3
    x = S.lp(chord, 300 + 6000 * u) * np.exp(-np.maximum(0, t - 0.3) / 0.05) * 0.7 + hiss(0.45, 800, 7000, 0.3, 353, 2) * 0.4
    return fin(room(x, 0.2, 0.8, 7000), 0.7)


def s_ovr_on_v2():
    """Time bubble forming around the player: an inward whomp, a glass surface ringing into place, the world pitch-sagging."""
    n = _n(1.4)
    t = np.arange(n) / SR
    whomp = S.sat(thump(1.4, 90, 30, 0.3) * 1.2, 1.6)
    inward = hiss(0.6, 300, 7000, 0.6, 360, 1.5)[::-1].copy()
    ring = sum(S.sine_osc(np.full(n, f) * (1 - 0.25 * (1 - np.exp(-t / 0.5))), k * .3) * a for k, (f, a) in enumerate([(1046.5, .3), (1567.9, .25), (2637.0, .15)])) * env_exp(1.4, 0.6, 0.02)
    x = whomp + ring
    x[: len(inward)] += inward * 0.7
    return fin(room(np.stack([x, np.roll(x, 500)]), 0.45, 2.5, 6000))


def s_elite_spawn_v2():
    """A rumble from below: low earth rumble and a distant structural groan."""
    n = _n(1.6)
    t = np.arange(n) / SR
    rumble = S.lp(noise(1.6, 370), 90) * 3.0 + S.sine_osc(np.full(n, 31.0) + 3 * np.sin(2 * np.pi * t * 0.7), 0) * 0.6
    groan = S.bp(noise(1.6, 371), 160 + 40 * np.sin(2 * np.pi * t * 0.5), 10) * 1.2
    x = (rumble + groan) * np.minimum(1, t / 0.3) * np.minimum(1, (t[-1] - t) / 0.5)
    return fin(room(S.sat(x, 1.5), 0.25, 1.5, 2000), 0.85)


def shatter(dur, seed, grains, spread, low=0.6):
    """Glass breaking: a hard crack transient, then many short bright resonant shards scattering."""
    n = _n(dur)
    rng = R(seed)
    x = np.zeros(n, np.float32)
    crack = S.hp(noise(0.03, seed + 1), 2000) * env_exp(0.03, 0.004) * 2.0
    x[: len(crack)] += crack
    for k in range(grains):
        i = _n(rng.exponential(spread))
        if i >= n - 200:
            continue
        g = S.bp(noise(0.08, seed + 10 + k), rng.uniform(2500, 9500), rng.uniform(15, 40)) * env_exp(0.08, rng.uniform(0.008, 0.03))
        x[i:i + len(g)] += g[: n - i] * rng.uniform(0.4, 1.2)
    x[: _n(0.12)] += thump(0.12, 300, 120, 0.02) * low
    return x


def s_death():
    return fin(room(S.sat(shatter(0.32, 380, 18, 0.03), 1.3), 0.12, 0.5, 9000), 0.7)


def s_death_elite():
    x = shatter(0.9, 400, 45, 0.08, 1.2)
    x[: _n(0.6)] += S.sat(thump(0.6, 160, 40, 0.15), 1.6) * 0.9
    return fin(room(x, 0.25, 1.2, 7000), 0.85)


def s_death_boss():
    x = S.sat(thump(2.6, 80, 20, 0.7) * 1.4 + S.lp(noise(2.6, 410), 1500) * env_exp(2.6, 0.6) + S.bp(noise(2.6, 411), 500, 2) * env_exp(2.6, 0.9) * 0.6, 1.7)
    x[: _n(1.2)] += shatter(1.2, 412, 60, 0.15, 0) * 0.5
    return fin(room(np.stack([x, np.roll(x, 700)]), 0.35, 3.0, 2500))


def s_ready():
    """One distinct note: a clean high tone with a quick shimmer."""
    return fin(room(tone(0.35, [(1661.2, .5), (3322.4, .08), (4983.6, .03)], 0.09, 0.003), 0.2, 0.6, 9000), 0.55)


def s_card_hover():
    x = hiss(0.12, 1200, 4500, 0.05, 420, 2.5) * 0.6 + tone(0.12, [(784.0, .25), (1175.0, .15)], 0.04, 0.006)
    return fin(room(x, 0.2, 0.5, 8000), 0.5)


# Hover proposals ("gleam", less tinny): each keeps a warm partial under 1 kHz.
def s_hover_glass():
    """Picked Nov 3, revised to be heard hundreds of times: the old 2093/2100 Hz pair beat at 7 Hz (rough) and the 3.1 kHz
    partial with a 6 ms attack read tinny and sharp. Now pure harmonic ratios (no beating), a 14 ms rounded attack, a gentle
    low-pass at 3.2 kHz and a darker room tail."""
    x = tone(0.22, [(880.0, .5), (1760.0, .12), (2640.0, .035)], 0.065, 0.014)
    x = S.lp(x, 3200)
    return fin(room(x, 0.3, 0.7, 4500), 0.45)


def s_hover_sheen():
    x = hiss(0.14, 2200, 7000, 0.05, 421, 4.0) * 0.8 + tone(0.14, [(880.0, .2)], 0.03, 0.004)
    return fin(room(x, 0.2, 0.5, 9000), 0.5)


def s_hover_crystal():
    x = fm(0.3, 1318.5, 3.5, 1.4, 0.07, 0.03) * 0.6 + tone(0.3, [(659.3, .2)], 0.05, 0.004)
    return fin(room(x, 0.35, 1.0, 9000), 0.5)


def s_hover_glint():
    x = sweep_sine(0.09, 1200, 2600, 0.5) * env_exp(0.09, 0.03, 0.004) * 0.5 + tone(0.09, [(760.0, .2)], 0.025, 0.004) + S.hp(noise(0.09, 422), 7000) * env_exp(0.09, 0.01) * 0.15
    return fin(room(x, 0.25, 0.6, 9000), 0.5)


# ---------------------------------------------------------------- Nov 2 late (the Administrator's Desk notes)
def s_slc_blast_v2():
    """Displaced mass ejecting outward: a deep shove, then debris and air rushing away and widening."""
    n = _n(1.3)
    t = np.arange(n) / SR
    shove = S.sat(thump(1.3, 110, 28, 0.22) * 1.6, 2.2)
    whoosh = S.lp(noise(1.3, 501), 6000 * np.exp(-t / 0.35) + 300) * np.minimum(1, t / 0.01) * np.exp(-t / 0.4) * 1.3
    rng = R(502)
    grit = np.zeros(n, np.float32)
    for k in range(70):
        j = _n(rng.exponential(0.12))
        if j >= n - 2000:
            continue
        g = S.bp(noise(0.04, 510 + k), rng.uniform(800, 4000), 6) * env_exp(0.04, 0.008) * rng.uniform(.3, 1)
        grit[j:j + len(g)] += g
    L = shove + whoosh + grit * 0.8
    Rr = shove + np.roll(whoosh, 300) + np.roll(grit, 500) * 0.8
    return fin(room(np.stack([L, Rr]), 0.3, 1.6, 5000))


def s_drn_deploy_v3():
    """Inspired by rotors and wind, not literal: a rising synthetic whine that pulses and swirls outward."""
    n = _n(1.4)
    t = np.arange(n) / SR
    u = t / t[-1]
    f = 180 * 2 ** (2.2 * u ** 0.7)
    whine = (S.saw_osc(f, 0) + S.saw_osc(f * 1.5, 0.3) * 0.5)
    whine = S.bp(whine, 600 + 2400 * u, 3) * (0.6 + 0.4 * np.sin(2 * np.pi * np.cumsum(8 + 30 * u) / SR) ** 2)
    air = S.bp(noise(1.4, 520), 900 + 3000 * u, 2) * 0.5
    x = (whine + air) * np.minimum(1, t / 0.15) * np.minimum(1, (t[-1] - t) / 0.35)
    pan = 0.5 + 0.45 * np.sin(2 * np.pi * t * (1 + 2 * u))
    return fin(room(np.stack([x * np.sqrt(1 - pan), x * np.sqrt(pan)]), 0.3, 1.3, 6000), 0.8)


def s_swp_fire_v3():
    """Shorter and muffled, modelled on the counter-missile: two launches roaring off."""
    x = np.zeros(_n(0.95), np.float32)
    for k, at in enumerate([0.0, 0.06]):
        j = S.lp(jet(0.85, 530 + 3 * k, 900, 4200, 0.8), 2600)
        i = _n(at)
        x[i:i + len(j)] += j[: len(x) - i] * (1 - 0.2 * k)
    x[: _n(0.25)] += S.sat(thump(0.25, 160, 55, 0.05), 1.6) * 0.7
    return fin(room(x, 0.2, 0.9, 4500), 0.8)


def s_spire_spawn_v2():
    """The Needle wakes: a vast low horn tone with presence, sub weight and a long hall."""
    n = _n(3.0)
    t = np.arange(n) / SR
    f = 36.7 * (1 + 0.02 * np.exp(-t / 0.3))
    horn = S.lp(S.saw_osc(f, 0) + S.saw_osc(f * 1.5, 0.2) * 0.6 + S.saw_osc(f * 2.004, 0.5) * 0.4, 200 + 900 * np.minimum(1, t / 0.6) * np.exp(-t / 1.6))
    sub = S.sine_osc(f, 0) * 0.8
    x = S.sat((horn + sub) * np.minimum(1, t / 0.15) * np.exp(-t / 1.4), 1.6)
    return fin(room(np.stack([x, np.roll(x, 600)]), 0.45, 4.0, 2500))


def s_conclave_link_v2():
    """Gathering power: detuned tones converge onto one pitch as a charge swells, then lock with a click."""
    n = _n(0.9)
    t = np.arange(n) / SR
    u = t / t[-1]
    x = sum(S.saw_osc(np.full(n, 220.0) * 2 ** ((1 - u) ** 2 * d / 12), 0.2 * k) for k, d in enumerate([-3, -1.5, 1.5, 3])) / 4
    x = S.lp(x, 400 + 4000 * u ** 2, 1.5) * u ** 1.5
    lock = S.bp(noise(0.06, 540), 3000, 4) * env_exp(0.06, 0.01)
    x[-len(lock):] += lock
    return fin(room(x, 0.25, 1.0, 6000), 0.65)

SAMPLES = {'bmr': s_bmr_v3, 'bmr-hit': s_bmr_hit_v2, 'slc-release': s_slc_release_v2, 'slc-blast': s_slc_blast_v2, 'swp-fire': s_swp_fire_v3,
           'swp-counter': s_swp_counter, 'nam-throw': s_nam_throw_v2, 'nam-pull': s_nam_pull, 'nam-siphon': s_nam_siphon_v2,
           'nam-detonation': nam_detonation, 'drn-deploy': s_drn_deploy_v3, 'drn-laser': s_drn_laser_v2, 'drn-sniper': s_drn_sniper_v2,
           'clr-charge': s_clr_charge, 'clr-release': s_clr_release, 'chrono-in': s_chrono_in, 'chrono-hold': s_chrono_hold, 'chrono-out': s_chrono_out,
           'ovr-on': s_ovr_on_v2, 'ovr-collapse': s_ovr_collapse, 'dsh': s_dsh, 'spire-door': s_spire_door, 'spire-spawn': s_spire_spawn_v2,
           'telegraph': s_telegraph, 'artillery-warn': s_artillery_warn, 'artillery-impact': s_artillery_impact,
           'bulwark-hit': s_bulwark_hit, 'bulwark-break': s_bulwark_break, 'conclave-link': s_conclave_link_v2, 'indivisible-emerge': s_indivisible_emerge,
           'death': s_death, 'death-elite': s_death_elite, 'death-boss': s_death_boss,
           'hover-glass': s_hover_glass, 'hover-sheen': s_hover_sheen, 'hover-crystal': s_hover_crystal, 'hover-glint': s_hover_glint,
           'card-hover': s_card_hover, 'ui-tick': s_ui_tick, 'ui-click': s_ui_click, 'purchase': s_purchase, 'keystone': s_keystone,
           'disabled': s_disabled, 'alert': s_alert, 'pickup': s_pickup, 'ready': s_ready, 'hurt': s_hurt, 'landing': s_landing}


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--out', default=str(ROOT / 'audio/sfx'))
    a.add_argument('--only', default='')
    a = a.parse_args()
    import soundfile as sf
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    tmpdir = ROOT / '.venv/claude-sfx-masters'
    tmpdir.mkdir(parents=True, exist_ok=True)
    man_path = out / 'samples.json'
    manifest = json.loads(man_path.read_text()) if man_path.exists() and a.only else {}
    for name, fn in SAMPLES.items():
        if a.only and name not in a.only.split(','):
            continue
        x = fn()
        wav = tmpdir / f'{name}.wav'
        sf.write(wav, x.T if x.ndim == 2 else x, SR, subtype='PCM_24')
        tmp = out / f'{name}.tmp.opus'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-c:a', 'libopus', '-b:a', '96k', '-vbr', 'on',
                        '-application', 'audio', '-map_metadata', '-1', str(tmp)], check=True)
        data = tmp.read_bytes()
        h = hashlib.sha256(data).hexdigest()
        for old in out.glob(f'{name}-*.opus'):
            if old.stem[len(name) + 1:].isalnum() and len(old.stem) == len(name) + 11:  # exactly <name>-<10 hex>
                old.unlink()
        final = out / f'{name}-{h[:10]}.opus'
        tmp.replace(final)
        manifest[name] = dict(file=final.name, bytes=len(data), sha256=h, seconds=round(x.shape[-1] / SR, 3), channels=1 if x.ndim == 1 else 2)
        print(f'{name}: {manifest[name]["seconds"]} s, {len(data)} bytes')
    man_path.write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
