"""Procedural soundtrack + SFX + narration mix for a What If? spec (all synthesized, royalty-free).
usage: python3 sfx.py spec.json out.wav [narration_dir]
narration_dir holds narration.wav + timing.json from narrate.py (cues follow its time-warp).
"""
import json, sys, wave
import numpy as np

SR = 44100
rng = np.random.default_rng(7)


def env(n, a=0.005, d=None, curve=4.0):
    t = np.linspace(0, 1, n)
    e = np.exp(-curve * t)
    na = max(1, int(a * SR))
    e[:na] *= np.linspace(0, 1, na)
    return e


def band(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, len(x))


def noise(n):
    return rng.standard_normal(n)


def sweep(f0, f1, dur, kind='sine'):
    n = int(dur * SR)
    f = np.geomspace(max(f0, 1), max(f1, 1), n)
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == 'saw':
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    if kind == 'square':
        return np.sign(np.sin(ph))
    return np.sin(ph)


def norm(x, peak=1.0):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


# ---------------- sound library ----------------
def s_boom(dur=1.2):
    n = int(dur * SR)
    return norm(sweep(120, 35, dur) * env(n, .002, curve=3.5) + .3 * band(noise(n), 20, 300) * env(n, .001, curve=6))

def s_slam():
    n = int(.6 * SR)
    return norm(.8 * s_boom(.6)[:n] + .7 * band(noise(n), 800, 9000) * env(n, .001, curve=14))

def s_impact():
    n = int(1.4 * SR)
    return norm(sweep(90, 28, 1.4) * env(n, .001, curve=2.5) + .9 * band(noise(n), 100, 8000) * env(n, .001, curve=9))

def s_hit():
    n = int(.25 * SR)
    return norm(sweep(220, 60, .25) * env(n, .001, curve=10) + .8 * band(noise(n), 400, 6000) * env(n, .001, curve=18))

def s_whoosh(dur=.5):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    x = noise(n)
    out = np.zeros(n)
    for i, (lo, hi) in enumerate([(300, 900), (700, 2000), (1500, 4000), (3000, 8000)]):
        seg = band(x, lo, hi)
        w = np.exp(-((t - (0.25 + i * .15)) ** 2) / 0.02)
        out += seg * w
    return norm(out) * 0.8

def s_swish():
    return s_whoosh(.25) * .7

def s_riser(dur=1.0):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    return norm(band(noise(n), 1000, 9000) * t ** 2 + .5 * sweep(200, 1400, dur, 'saw') * t ** 2) * .7

def s_tick():
    n = int(.08 * SR)
    return np.sin(2 * np.pi * 1800 * np.arange(n) / SR) * env(n, .001, curve=20) * .6

def s_explosion(big=False):
    dur = 3.0 if big else 1.6
    n = int(dur * SR)
    x = band(noise(n), 30, 3000) * env(n, .002, curve=2.2 if big else 3.5)
    crack = band(noise(n), 2000, 10000) * env(n, .001, curve=25)
    sub = sweep(70, 25, dur) * env(n, .001, curve=2)
    return norm(x + .6 * crack + (1.2 if big else .6) * sub)

def s_poof():
    n = int(.5 * SR)
    return norm(band(noise(n), 200, 2500) * env(n, .02, curve=7)) * .7

def s_beam(dur=2.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    buzz = sweep(110, 90, dur, 'saw') * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t))
    hiss = band(noise(n), 2000, 9000) * .4
    e = np.minimum(1, t / .05) * np.minimum(1, (dur - t) / .2)
    return norm((buzz + hiss) * e) * .8

def s_charge(dur=1.2):
    n = int(dur * SR)
    t = np.linspace(0, 1, n)
    return norm(sweep(80, 900, dur, 'saw') * t * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t * dur)) + band(noise(n), 3000, 9000) * t * .5) * .7

def s_zap(dur=1.5):
    n = int(dur * SR)
    x = np.zeros(n)
    for _ in range(int(dur * 40)):
        p = rng.integers(0, n - 2000)
        L = rng.integers(200, 2000)
        x[p:p + L] += noise(L) * np.exp(-np.linspace(0, 8, L))
    return norm(band(x, 500, 10000) + .3 * sweep(60, 60, dur, 'square') * env(n, .01, curve=1)) * .75

def s_pew(dur=1.5):
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(int(dur * 7)):
        p = int(i / 7 * SR)
        s = sweep(1600, 300, .18, 'square') * env(int(.18 * SR), .001, curve=8)
        out[p:p + len(s)] += s[:max(0, min(len(s), n - p))]
    return norm(band(out, 100, 8000)) * .5

def s_launch(dur=1.6):
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(10):
        p = int(i * .08 * SR)
        s = band(noise(int(.5 * SR)), 300, 5000) * env(int(.5 * SR), .005, curve=5)
        out[p:p + len(s)] += s[:max(0, min(len(s), n - p))]
    return norm(out) * .6

def s_slash():
    n = int(.4 * SR)
    t = np.linspace(0, 1, n)
    return norm(band(noise(n), 2500, 12000) * np.exp(-((t - .3) ** 2) / .01) + .4 * sweep(3000, 800, .4) * env(n, .001, curve=6)) * .8

def s_pulse(dur=1.5):
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(4):
        p = int(i * .3 * SR)
        s = sweep(200, 50, .4) * env(int(.4 * SR), .002, curve=6)
        out[p:p + len(s)] += s[:max(0, min(len(s), n - p))]
    return norm(out) * .8

def s_thwip():
    n = int(.2 * SR)
    return norm(band(noise(n), 1500, 7000) * env(n, .001, curve=12) + .5 * sweep(2500, 900, .2) * env(n, .001, curve=10)) * .6

def s_spin(dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return norm(band(noise(n), 400, 3000) * (0.5 + 0.5 * np.sin(2 * np.pi * 14 * t)) * np.sin(np.pi * t / dur)) * .6

def s_punches(dur=1.5):
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(int(dur * 12)):
        p = int((i / 12 + rng.random() * .02) * SR)
        s = s_hit()
        out[p:p + len(s)] += s[:max(0, min(len(s), n - p))] * (.5 + .5 * rng.random())
    return norm(out) * .8

def s_fire(dur=1.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = band(noise(n), 100, 2500) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t))
    return norm(x * np.minimum(1, t / .1) * np.minimum(1, (dur - t) / .3)) * .7

def s_scan(dur=1.3):
    n = int(dur * SR)
    out = np.zeros(n)
    for i in range(int(dur * 6)):
        p = int(i / 6 * SR)
        s = s_tick() * .8
        out[p:p + len(s)] += s[:max(0, min(len(s), n - p))]
    return out

def s_debris(dur=2.0):
    n = int(dur * SR)
    out = np.zeros(n)
    for _ in range(40):
        p = rng.integers(0, n - 3000)
        L = rng.integers(500, 3000)
        out[p:p + L] += band(noise(L), 1000, 6000) * np.exp(-np.linspace(0, 10, L)) * rng.random()
    return norm(out) * .35


LIB = {
    'boom': lambda c: s_boom(), 'slam': lambda c: s_slam(), 'impact': lambda c: s_impact(), 'hit': lambda c: s_hit(),
    'whoosh': lambda c: s_whoosh(), 'swish': lambda c: s_swish(), 'riser': lambda c: s_riser(c.get('dur', 1)),
    'tick': lambda c: s_tick(), 'stamp': lambda c: s_slam() * .8, 'explosion': lambda c: s_explosion(c.get('big', False)),
    'poof': lambda c: s_poof(), 'beam': lambda c: s_beam(c.get('dur', 2)), 'charge': lambda c: s_charge(c.get('dur', 1.2)),
    'zap': lambda c: s_zap(c.get('dur', 1.5)), 'pew': lambda c: s_pew(c.get('dur', 1.5)), 'launch': lambda c: s_launch(c.get('dur', 1.6)),
    'slash': lambda c: s_slash(), 'pulse': lambda c: s_pulse(c.get('dur', 1.5)), 'thwip': lambda c: s_thwip(),
    'spin': lambda c: s_spin(c.get('dur', 1.6)), 'punches': lambda c: s_punches(c.get('dur', 1.5)), 'fire': lambda c: s_fire(c.get('dur', 1.5)),
    'scan': lambda c: s_scan(c.get('dur', 1.3)), 'debris': lambda c: s_debris(c.get('dur', 2)),
}
LEVEL = {'tick': .5, 'swish': .5, 'scan': .5, 'debris': .6, 'riser': .6, 'whoosh': .7}


# ---------------- music bed (original, procedural) ----------------
def music(total, seed, warp=lambda x: x, tl=None):
    tl = tl or {'versions': [4, 9], 'stats': [9, 21], 'fight': [21, 43], 'faceoff': [21, 21], 'fs': 1.0}
    n = int(total * SR)
    out = np.zeros(n)
    r = np.random.default_rng(seed)
    bpm = 140
    beat = 60 / bpm
    roots = [[45, 41, 48, 43], [40, 43, 36, 38], [38, 41, 45, 43]][seed % 3]  # midi notes per bar
    mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
    kick = sweep(150, 40, .35) * env(int(.35 * SR), .001, curve=7)
    snare = band(noise(int(.25 * SR)), 300, 6000) * env(int(.25 * SR), .001, curve=12) * .6
    hat = band(noise(int(.06 * SR)), 6000, 14000) * env(int(.06 * SR), .001, curve=20) * .25

    def place(sig, t, g=1.0):
        p = int(t * SR)
        if p >= n: return
        L = min(len(sig), n - p)
        out[p:p + L] += sig[:L] * g

    # section intensities
    def inten(t):
        if t < warp(tl['versions'][0]): return .7
        if t < warp(tl['stats'][0]): return .5
        if t < warp(tl['faceoff'][0]): return .6
        if t < warp(tl['fight'][0]): return .35   # face-off: hold back, let the tension build
        if t < warp(tl['fight'][1]): return 1.0
        return .8
    t = 0.0
    step = 0
    while t < total - .1:
        I = inten(t)
        bar = int(t / (beat * 4)) % 4
        if step % 4 == 0 or (I >= 1 and step % 4 == 2 and r.random() < .3): place(kick, t, .9 * I)
        if step % 8 == 4: place(snare, t, .8 * I)
        if I >= .6: place(hat, t + beat / 2, I)
        # bass: 8th notes, saw-ish additive
        f = mtof(roots[bar])
        L = int(beat / 2 * SR * .9)
        tt = np.arange(L) / SR
        bass = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 6)) * env(L, .005, curve=3) * .25 * I
        place(bass, t)
        if step % 16 == 0 and t >= warp(tl['stats'][0]):  # pad stab
            L2 = int(beat * 4 * SR)
            tt2 = np.arange(L2) / SR
            chord = sum(np.sin(2 * np.pi * mtof(roots[bar] + 24 + iv) * tt2) for iv in (0, 3, 7)) * env(L2, .05, curve=1.5) * .05 * I
            place(chord, t)
        t += beat / 2 * 1  # 8th grid
        step += 1
    # drop out briefly before the KO for impact
    def duck(a, b, g):
        out[int(a * SR):int(b * SR)] *= g
    ko = tl['fight'][0] + 18 * tl['fs']
    duck(warp(ko - .45 * tl['fs']), warp(ko), .15)   # music drops out right before the KO
    return out * .55


def main():
    spec = json.load(open(sys.argv[1]))
    outp = sys.argv[2]
    ndir = sys.argv[3] if len(sys.argv) > 3 else None
    warp = lambda x: x
    total = spec.get('tl', {}).get('end', 52.0)
    voice = None
    if ndir:
        tm = json.load(open(ndir + '/timing.json'))
        k = np.array(tm['knots'])
        warp = lambda x: float(np.interp(x, k[:, 0], k[:, 1]))
        total = tm['total']
        with wave.open(ndir + '/narration.wav') as w:
            voice = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    n = int(total * SR)
    mix = music(total, sum(map(ord, spec['id'])), warp, spec.get('tl'))[:n]
    fx = np.zeros(n)
    for c in spec['cues']:
        f = LIB.get(c['type'])
        if not f: continue
        s = f(c) * LEVEL.get(c['type'], 1.0)
        p = int(warp(c['t']) * SR)
        L = min(len(s), n - p)
        if L > 0: fx[p:p + L] += s[:L]
    envfx = np.convolve(np.abs(fx), np.ones(2048) / 2048, mode='same')
    mix = mix * (1 - np.clip(envfx * 1.2, 0, .6)) + fx * .8
    if voice is not None:
        v = np.zeros(n); L = min(n, len(voice)); v[:L] = voice[:L]
        # duck music+sfx under the voice (smooth envelope, ~-9 dB)
        venv = np.convolve(np.abs(v), np.ones(4410) / 4410, mode='same')
        venv = np.clip(venv / (venv.max() or 1) * 6, 0, 1)
        mix = mix * (1 - .74 * venv) + v * 1.1
    mix[-int(.8 * SR):] *= np.linspace(1, 0, int(.8 * SR))
    mix = np.tanh(mix * 1.4) * .9
    pcm = (mix * 32767).astype(np.int16)
    stereo = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(outp, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(stereo.tobytes())


if __name__ == '__main__':
    main()
