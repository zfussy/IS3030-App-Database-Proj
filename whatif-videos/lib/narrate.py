"""Narration: voice every line, then build the time-warp so the video waits for the voice.

usage:
  python3 narrate.py spec.json outdir                   # Kokoro (local neural TTS, free, unlimited)
  python3 narrate.py spec.json outdir --take take.mp3   # an ElevenLabs take with every line in order, split at pauses

writes  outdir/narration.wav   (mono, placed on the warped timeline)
        outdir/timing.json     {"knots": [[tau, T], ...], "total": T_end, "lines": [...]}
tau = the choreography time (spec.tl, ~54 s) the engine is written in; T = real video time.
"""
import hashlib, json, os, subprocess, sys, wave
import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'models', 'tts-cache')
VOICE_MIX = [('am_michael', .6), ('am_fenrir', .4)]   # hype-narrator blend
SPEED = 1.18
BASE_LEN = 52.0
PAD = 0.18   # breathing room after each line


def to_sr(a, sr):
    if sr == SR: return a.astype(np.float32)
    n = int(len(a) * SR / sr)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


def trim(a, thr=0.01):
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0: return a
    return a[max(0, idx[0] - int(.02 * SR)): min(len(a), idx[-1] + int(.06 * SR))]


def kokoro_lines(lines):
    """lines: spec narration entries. Narrator lines use VOICE_MIX; character dialogue carries its own voice + speed."""
    from kokoro_onnx import Kokoro
    os.makedirs(CACHE, exist_ok=True)
    k = None
    out = []
    for l in lines:
        t = l['text']
        mix = l.get('voice') or VOICE_MIX
        if isinstance(mix, str): mix = [(mix, 1.0)]
        mix = [tuple(m) for m in mix]
        speed = l.get('speed') or SPEED
        if 'voice' in l: speed = speed * 1.06   # dialogue: a touch quicker so exchanges stay snappy
        key = hashlib.sha1(f'{VOICE_MIX if mix == VOICE_MIX else mix}{speed}{t}'.encode()).hexdigest()[:16]
        f = os.path.join(CACHE, key + '.npy')
        if os.path.exists(f):
            out.append(np.load(f)); continue
        if k is None:
            k = Kokoro(os.path.join(ROOT, 'models/kokoro-v1.0.onnx'), os.path.join(ROOT, 'models/voices-v1.0.bin'))
        style = sum(k.get_voice_style(v) * w for v, w in mix)
        a, sr = k.create(t, voice=style, speed=speed, lang='en-us')
        a = trim(to_sr(a, sr))
        np.save(f, a); out.append(a)
    return out


def take_lines(path, n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    hop = int(.01 * SR); fr = len(x) // hop
    db = 20 * np.log10(np.array([np.sqrt(np.mean(x[i * hop:(i + 1) * hop] ** 2)) for i in range(fr)]) + 1e-9)
    silent = db < max(np.percentile(db, 95) - 32, -60)
    runs, i = [], 0
    while i < fr:
        if silent[i]:
            j = i
            while j < fr and silent[j]: j += 1
            runs.append((i, j)); i = j
        else: i += 1
    v = np.where(~silent)[0]; first, last = v[0], v[-1] + 1
    inner = sorted([r for r in runs if r[0] > first and r[1] < last], key=lambda r: r[1] - r[0], reverse=True)
    if len(inner) < n - 1: raise SystemExit(f'take has only {len(inner) + 1} phrases for {n} lines')
    cuts = sorted(inner[:n - 1]); segs, s = [], first
    for a, b in cuts: segs.append((s, a)); s = b
    segs.append((s, last))
    return [trim(x[a * hop:b * hop]) for a, b in segs]


def main():
    spec = json.load(open(sys.argv[1])); outdir = sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    lines = spec['narration']
    clips = take_lines(sys.argv[sys.argv.index('--take') + 1], len(lines)) if '--take' in sys.argv else kokoro_lines(lines)

    # --- time-warp: each line owns [t_i, t_{i+1}) of choreography time; stretch it if the voice needs longer ---
    starts = [l['t'] for l in lines]
    base_len = spec.get('tl', {}).get('end', BASE_LEN)
    bounds = starts[1:] + [base_len]
    knots = [(0.0, 0.0)]
    T = 0.0; tau = 0.0
    placed = []
    for l, b, c in zip(lines, bounds, clips):
        # gap before the line (unstretched)
        T += l['t'] - tau; tau = l['t']; knots.append((tau, T))
        win = b - l['t']
        need = len(c) / SR + PAD
        stretch = max(1.0, need / win)
        placed.append((T, c, stretch))
        T += win * stretch; tau = b; knots.append((tau, T))
    T += base_len - tau; knots.append((base_len, T))  # tail after the last line
    total = T + 0.0
    # --- place clips ---
    out = np.zeros(int((total + .5) * SR), np.float32)
    for T0, c, _ in placed:
        p = int(T0 * SR); out[p:p + len(c)] += c[:len(out) - p]
    out = out / (np.max(np.abs(out)) or 1) * .95
    with wave.open(os.path.join(outdir, 'narration.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    timing = {'knots': [[round(a, 4), round(b, 4)] for a, b in knots], 'total': round(total, 3),
              'lines': [{'T': round(T0, 3), 'dur': round(len(c) / SR, 3), 'stretch': round(s, 3), 'text': l['text']} for (T0, c, s), l in zip(placed, lines)]}
    word_times(timing['lines'], [c for _, c, _ in placed])
    json.dump(timing, open(os.path.join(outdir, 'timing.json'), 'w'), indent=1)
    slow = [x for x in timing['lines'] if x['stretch'] > 1.01]
    print(f'narration: {len(lines)} lines, video {base_len:.0f}s -> {total:.1f}s, {len(slow)} beats stretched (max x{max([1] + [x["stretch"] for x in slow]):.2f})')


def word_times(tlines, clips):
    """word-level caption sync (the claude-shorts approach): faster-whisper word timestamps for each voiced line, aligned to
    the script's words so every caption word lights up exactly when the narrator says it. Unmatched words are interpolated."""
    try:
        import difflib, re
        os.environ.setdefault('HF_HUB_DISABLE_XET', '1')
        from faster_whisper import WhisperModel
        m = WhisperModel('base.en', compute_type='int8')
    except Exception as e:
        print('word sync skipped:', e); return
    norm = lambda w: re.sub(r'[^a-z0-9]', '', w.lower())
    for L, c in zip(tlines, clips):
        script = [w for w in L['text'].split() if norm(w)]
        a = c.astype(np.float32); a16 = np.interp(np.arange(0, len(a), SR / 16000), np.arange(len(a)), a).astype(np.float32)
        segs, _ = m.transcribe(a16, language='en', word_timestamps=True, beam_size=1, condition_on_previous_text=False)
        hw = [(norm(w.word), w.start) for sg in segs for w in (sg.words or []) if norm(w.word)]
        st = [None] * len(script)
        sm = difflib.SequenceMatcher(a=[norm(w) for w in script], b=[h for h, _ in hw], autojunk=False)
        for blk in sm.get_matching_blocks():
            for k in range(blk.size): st[blk.a + k] = hw[blk.b + k][1]
        if hw and len(hw) == len(script): st = [x if x is not None else hw[i][1] for i, x in enumerate(st)]
        known = [(i, x) for i, x in enumerate(st) if x is not None]
        if not known: continue
        dur = len(c) / SR
        if known[0][0] != 0: known = [(0, 0.0)] + known
        if known[-1][0] != len(script) - 1: known = known + [(len(script) - 1 + .7, max(known[-1][1] + .2, dur - .25))]   # unmatched tail: spread to the end of the speech
        xs, ys = zip(*known)
        st = [round(float(np.interp(i, xs, ys)), 3) for i in range(len(script))]
        for i in range(1, len(st)): st[i] = max(st[i], st[i - 1] + .04)   # monotonic
        L['words'] = st


if __name__ == '__main__':
    main()
