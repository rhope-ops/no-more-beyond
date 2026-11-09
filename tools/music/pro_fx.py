"""Mix effects for the pro renders: zita_rev1 hall reverb (Faust, through DawDreamer) and pedalboard EQ, compression and
distortion. pip install --break-system-packages dawdreamer pedalboard."""
import numpy as np, dawdreamer as daw, pedalboard as pb
SR = 44100
def zita(x, mix=0.25, t60=2.4, damp_hz=6000, predelay_ms=20, hp=250):
    """Stereo hall (zita_rev1). x: (2,n) or (n,). Returns same channels as given (mono input -> stereo out)."""
    st = x if x.ndim == 2 else np.stack([x, x])
    e = daw.RenderEngine(SR, 512)
    f = e.make_faust_processor('zr')
    f.set_dsp_string(f"""import("stdfaust.lib");
process = re.zita_rev1_stereo({predelay_ms}, 200, {damp_hz}, {t60}, {t60*0.8}, {SR});""")
    wet_in = pb.Pedalboard([pb.HighpassFilter(hp)])(st.astype(np.float32), SR)
    pl = e.make_playback_processor('pl', wet_in.astype(np.float32))
    e.load_graph([(pl, []), (f, ['pl'])])
    e.render(st.shape[1] / SR)
    wet = e.get_audio()[:, :st.shape[1]]
    return (st * (1 - mix) + wet * mix).astype(np.float32)
def bus(x, hp=None, lp=None, comp=None, sat=None, shelf=None):
    st = x if x.ndim == 2 else x[None]
    chain = []
    if hp: chain.append(pb.HighpassFilter(hp))
    if lp: chain.append(pb.LowpassFilter(lp))
    if shelf: chain.append(pb.HighShelfFilter(shelf[0], shelf[1]))
    if comp: chain.append(pb.Compressor(threshold_db=comp[0], ratio=comp[1], attack_ms=comp[2], release_ms=comp[3]))
    if sat: chain.append(pb.Distortion(sat))
    y = pb.Pedalboard(chain)(st.astype(np.float32), SR)
    return y if x.ndim == 2 else y[0]
