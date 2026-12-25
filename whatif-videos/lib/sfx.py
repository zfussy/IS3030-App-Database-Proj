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
def crack(n, tone=900, k=1.0):
    """the transient that makes a hit READ on a phone speaker: a 3 ms click + a short pitched 'tok' + bright noise snap"""
    out = np.zeros(n); m = min(n, int(.09 * SR)); t = np.arange(m) / SR
    out[:m] += .9 * band(noise(m), 1500, 7000) * np.exp(-t * 90)
    out[:m] += .6 * np.sin(2 * np.pi * tone * t * (1 - t * 2)) * np.exp(-t * 55)
    out[:int(.003 * SR)] += .8
    return out * k

def with_crack(f, tone, k):
    def g(c):
        x = f(c); return norm(x + crack(len(x), tone, k))
    return g

for _k, _tone, _amt in (('hit', 1100, .9), ('impact', 700, .8), ('slam', 800, .7), ('punches', 1200, .5), ('slash', 2400, .45), ('stamp', 800, .6)):
    LIB[_k] = with_crack(LIB[_k], _tone, _amt)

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
        if p < 0:   # the grid can start before 0 (phased so a downbeat lands on the finisher)
            if -p >= len(sig): return
            sig, p = sig[-p:], 0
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
    # phase the beat grid so a bar's DOWNBEAT lands exactly on the finisher (the hit after the silence): the score and the
    # blow arrive together, the way an edited trailer cuts the music to the picture
    t0 = 0.0
    if 'pu' in tl and 'fight' in tl:
        pk = warp(fight_base(tl, 18)); barlen = beat * 4; t0 = (pk % barlen) - barlen
    t = t0
    step = 0
    while t < total - .1:
        I = inten(max(t, 0))
        bar = int((t - t0) / (beat * 4)) % 4
        if step % 4 == 0 or (I >= 1 and step % 4 == 2 and r.random() < .3): place(kick, t, .9 * I)
        if step % 8 == 4: place(snare, t, .8 * I)
        if I >= .6: place(hat, t + beat / 2, I)
        # bass: 8th notes, saw-ish additive
        f = mtof(roots[bar])
        L = int(beat / 2 * SR * .9)
        tt = np.arange(L) / SR
        bass = sum(np.sin(2 * np.pi * f * k * tt) / k for k in range(1, 6)) * env(L, .005, curve=3) * .11 * I
        place(bass, t)
        if step % 16 == 0 and t >= warp(tl['stats'][0]):  # pad stab
            L2 = int(beat * 4 * SR)
            tt2 = np.arange(L2) / SR
            chord = sum(np.sin(2 * np.pi * mtof(roots[bar] + 24 + iv) * tt2) for iv in (0, 3, 7, 12)) * env(L2, .05, curve=1.5) * .085 * I
            place(chord, t)
        if step % 8 == 0 and t >= warp(tl['versions'][0]):   # sustained pad, one per bar with overlapping tails: a
            # continuous mid-range bed (300 Hz-2 kHz, the band phone speakers actually play) so the gaps between kicks never go empty
            L3 = int(beat * 4 * 1.35 * SR); tt3 = np.arange(L3) / SR
            vib = 1 + .004 * np.sin(2 * np.pi * 5.2 * tt3)
            pad = sum(np.sin(2 * np.pi * mtof(roots[bar] + 12 + iv) * vib * tt3 + k) / (1 + .4 * k) for k, iv in enumerate((0, 7, 12, 15, 19)))
            a3 = np.minimum(1, tt3 / .25) * np.minimum(1, (tt3[-1] - tt3) / .6)
            place(pad * a3 * .045 * max(I, .5), t)
        t += beat / 2 * 1  # 8th grid
        step += 1
    # drop out briefly before the KO for impact
    def duck(a, b, g):
        out[int(a * SR):int(b * SR)] *= g
    ko = fight_base(tl, 18)
    duck(warp(ko - .45 * tl['fs']), warp(ko), .15)   # music drops out right before the KO
    return out * .55



def fight_base(tl, local):
    """fight-local beat time -> base timeline seconds, counting the power-up interludes inserted before it
    (each pu interlude pauses the fight for pu['dur'] seconds; 'fight[0] + 18*fs' alone lands mid-fight)"""
    return tl['fight'][0] + local * tl['fs'] + sum(p.get('dur', 0) for p in tl.get('pu', []) if p['at'] <= local)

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
    music_m = at_rms(tone_shape(music(total, sum(map(ord, spec['id'])), warp, spec.get('tl'))[:n], MUSIC_EQ), MUSIC_DB)
    fxL = np.zeros(n); fxR = np.zeros(n)
    for ci, c in enumerate(spec['cues']):
        f = LIB.get(c['type'])
        if not f: continue
        x = f(c) * LEVEL.get(c['type'], 1.0)
        p = int(warp(c['t']) * SR)
        L = min(len(x), n - p)
        if L <= 0: continue
        pan = 0.0 if c['type'] in ('boom', 'explosion', 'tick', 'riser', 'stamp', 'charge') else (.35 if ci % 2 else -.35)   # hits alternate sides, big ones stay centred
        fxL[p:p + L] += x[:L] * np.sqrt((1 - pan) / 2) * 1.414; fxR[p:p + L] += x[:L] * np.sqrt((1 + pan) / 2) * 1.414
    fxL = tone_shape(fxL, FX_EQ); fxR = tone_shape(fxR, FX_EQ); gfx = 10 ** (FX_DB / 20) / (np.sqrt(((fxL ** 2 + fxR ** 2) / 2).mean()) or 1); fxL *= gfx; fxR *= gfx
    # space: a short synthetic room on the SFX and a longer hall on the music, decorrelated L/R for width
    fxL += .14 * reverb(fxL, .9, 11); fxR += .14 * reverb(fxR, .9, 12)
    musL = music_m + .2 * reverb(music_m, 1.6, 21); musR = music_m + .2 * reverb(music_m, 1.6, 22)
    envfx = np.convolve(np.abs(fxL + fxR) / 2, np.ones(2048) / 2048, mode='same')
    duckm = 1 - np.clip(envfx * 1.2, 0, .55)
    mL, mR = musL * duckm, musR * duckm   # music kept as its own stem so the gap-fill below can lift it alone
    # one beat of REAL silence before the finisher (Lemo-Opuscar DIRECTOR/cel-anime: "one beat of true silence before a peak"):
    # music, SFX and their reverb tails all cut; only the narrator calls the move into the quiet, then the hit slams in
    tl_ = spec.get('tl') or {}
    if 'fight' in tl_:
        ko = fight_base(tl_, 18)
        big = sorted(c['t'] for c in spec['cues'] if c['type'] in ('boom', 'explosion') and ko - 1.5 <= c['t'] <= ko + .3)
        pk = warp(big[0] if big else ko); a0, a1, r = int((pk - .5) * SR), int((pk - .025) * SR), int(.015 * SR)
        if a0 > r and a1 + r < n:
            # a HUSH, not a dropout: on phone speakers a true -30 dB hole with no voice in it reads as the audio cutting out
            a0 = max(a0, a1 - int(.32 * SR)); gl = .22
            gate = np.ones(n); gate[a0:a1] = gl; gate[a0 - r:a0] = np.linspace(1, gl, r); gate[a1:a1 + r] = np.linspace(gl, 1, r)
            mL *= gate; mR *= gate; fxL = fxL * gate; fxR = fxR * gate
    if ndir:
        v = np.zeros(n); vc = voice_chain(ndir + '/narration.wav'); vc = at_rms(vc, VOICE_DB, active=True); Lv = min(n, len(vc)); v[:Lv] = vc[:Lv]
        ride = line_gain(tm['lines'], n)   # loud and quiet lines; goes on after the compressor, which would flatten it
        # sidechain duck: fast attack (10 ms), slow release (350 ms), ~-9 dB under the voice
        lvl = np.abs(v); a, r = np.exp(-1 / (.01 * SR)), np.exp(-1 / (.35 * SR))
        envv = follow(lvl, a, r); envv = np.clip(envv / (np.percentile(envv[envv > 1e-4], 90) if (envv > 1e-4).any() else 1), 0, 1)
        g = (1 - .65 * envv) * np.minimum(ride, 1)   # under a quiet line the music drops too, so the words stay on top
        mL = mL * g; mR = mR * g; v = v * ride
        hush = np.minimum(ride, 1) ** 2 * (1 - .35 * envv); fxL = fxL * hush; fxR = fxR * hush   # hits step back under any spoken word (up to -3.7 dB), and twice as far under a whisper
    else:
        v = np.zeros(n)
    # gap fill: wherever narrator + hits + ducked music leave the mix more than ~14 dB under its running level (a line
    # ends, the duck is still releasing, the next hit hasn't landed), lift the MUSIC so the bed never seems to drop out
    mono = (mL + mR) / 2 + (fxL + fxR) / 2 + v
    wl = int(.12 * SR); lv = np.sqrt(np.convolve(mono ** 2, np.ones(wl) / wl, mode='same')) + 1e-6
    ref = np.median(lv[int(3 * SR):max(int(3 * SR) + 1, n - int(1.5 * SR))])
    need = np.clip((ref * 10 ** (-13 / 20)) / lv, 1, 8.0)            # up to +18 dB on the music only
    need = follow(need, np.exp(-1 / (.03 * SR)), np.exp(-1 / (.25 * SR)))
    L_ = mL * need + fxL + v; R_ = mR * need + fxR + v
    fade = int(.8 * SR); L_[-fade:] *= np.linspace(1, 0, fade); R_[-fade:] *= np.linspace(1, 0, fade)
    master(np.stack([L_, R_], 1), outp)


# ---------------- mix tools ----------------
# stem levels (RMS dBFS before mastering): the narrator leads, hits punch through, the music sits underneath
VOICE_DB, FX_DB, MUSIC_DB = -16.0, -22.0, -27.0

def at_rms(x, db, active=False):
    sel = x[np.abs(x) > 1e-3] if active else x   # voice: measure only while speaking
    r = np.sqrt((sel ** 2).mean()) if len(sel) else 1
    return x * (10 ** (db / 20) / (r or 1))

MUSIC_EQ = [(0, 35, -18), (35, 60, -7), (60, 160, -5), (160, 400, -2.5), (2000, 6000, 1.5)]   # phones cannot play sub-bass; it only muddies the voice
FX_EQ = [(0, 30, -18), (30, 70, -3), (70, 160, -2), (900, 3200, 2.5), (4500, 9000, -1)]                        # keep the thump, push the crack

def tone_shape(x, bands):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); gdb = np.zeros_like(f)
    for lo, hi, db in bands:   # smooth (raised-cosine) band edges, no ringing
        w = np.clip((f - lo) / max(lo * .3, 8), 0, 1) * np.clip((hi - f) / max(hi * .3, 8), 0, 1) if lo > 0 else np.clip((hi - f) / max(hi * .3, 8), 0, 1)
        gdb += db * (.5 - .5 * np.cos(np.pi * w))
    return np.fft.irfft(X * 10 ** (gdb / 20), len(x))

def reverb(x, rt, seed):
    r = np.random.default_rng(seed); m = int(rt * SR); t = np.arange(m) / SR
    ir = r.standard_normal(m) * np.exp(-6.9 * t / rt); ir[:int(.012 * SR)] = 0   # 12 ms pre-delay, -60 dB at rt
    ir = band(ir, 200, 7000); ir /= np.sqrt((ir ** 2).sum())
    N = 1 << int(np.ceil(np.log2(len(x) + m)))
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[:len(x)]

def follow(x, a, r):   # attack/release envelope follower, block-processed for speed
    blk = 64; y = np.abs(x[:len(x) // blk * blk]).reshape(-1, blk).max(1); e = np.zeros_like(y); s = 0.0
    ab, rb = a ** blk, r ** blk
    for i, v in enumerate(y):
        s = ab * s + (1 - ab) * v if v > s else rb * s + (1 - rb) * v; e[i] = s
    out = np.repeat(e, blk); return np.pad(out, (0, len(x) - len(out)), mode='edge')

def line_gain(lines, n):
    """per-line gain_db from timing.json as a smooth curve (40 ms ramps placed in the gaps around each line)"""
    g = np.ones(n); r = int(.04 * SR)
    for l in lines:
        k = 10 ** (l.get('gain_db', 0.0) / 20)
        if k == 1: continue
        a, b = int(l['T'] * SR), int((l['T'] + l['dur']) * SR); a0, b0 = max(0, a - r), min(n, b + r)
        x = np.interp(np.arange(a0, b0), [a - r, a, b, b + r], [0, 1, 1, 0]); g[a0:b0] *= 1 + (k - 1) * x
    return g

def voice_chain(path):
    """broadcast narration chain: rumble cut, de-mud, presence, compression, de-ess"""
    import subprocess
    af = 'highpass=f=85,equalizer=f=280:t=q:w=1.1:g=-2.5,equalizer=f=2100:t=q:w=1.2:g=2.5,equalizer=f=3600:t=q:w=1.3:g=1.5,equalizer=f=9000:t=q:w=1:g=1.5,acompressor=threshold=-21dB:ratio=3.2:attack=6:release=90:makeup=3dB,deesser=i=0.35'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    v = np.frombuffer(raw, np.float32).astype(np.float64); return v / (np.max(np.abs(v)) or 1) * .5

def master(st, outp):
    """-14 LUFS integrated (TikTok / Shorts playback level), true peak <= -1 dBTP, via ffmpeg loudnorm two-pass"""
    import subprocess, tempfile, os
    st = st / (np.max(np.abs(st)) or 1) * .7
    tmp = tempfile.mktemp(suffix='.wav')
    with wave.open(tmp, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype(np.int16).tobytes())
    pre = 'acompressor=threshold=-14dB:ratio=2:attack=15:release=200:makeup=1dB'
    m = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', pre + ',loudnorm=I=-14:TP=-1:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    js = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    ln = f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', pre + ',' + ln + ',alimiter=limit=0.89:attack=2:release=60:level=disabled', '-ar', str(SR), '-c:a', 'pcm_s16le', outp], check=True)
    os.remove(tmp)


if __name__ == '__main__':
    main()
