"""Can every word be heard? Transcribes the narration inside the FINAL mix, line by line, and compares it with the script.
usage: python3 voicecheck.py narration_dir mix.wav|video.mp4      exit 0 = clear, 1 = lost words, 2 = could not run
A word missing from the mix is transcribed again from the dry voice: heard there = buried by music or a hit, missing there too =
the voice says it unclearly. Names and made-up words are reported but never fail (speech recognition misspells them)."""
import difflib, json, os, re, subprocess, sys
import numpy as np
SR = 16000
NUM = dict(zip('0 1 2 3 4 5 6 7 8 9 10 100'.split(), 'zero one two three four five six seven eight nine ten hundred'.split()))

SAME = {'too': 'to', 'two': 'to', 'reigns': 'rains'}   # sound the same


def words(s): return [SAME.get(w, w) for w in (NUM.get(w, w) for w in re.sub(r"[^a-z0-9 ]", '', re.sub(r'[-–—/]', ' ', s.lower().replace('’', "'"))).split())]


def respelled():
    """names the narrator reads from a phonetic spelling (PRON in script.js): {phonetic word: real words}"""
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'script.js')).read(); src = src[src.index('const PRON'):]; src = src[:src.index(']];') + 3]
    return {w: words(real) for real, ph in re.findall(r"\['([^']+)', '([^']+)'\]", src) for w in words(ph)}


RESPELLED = respelled()
def is_respelled(w): return w in RESPELLED or (w.endswith('s') and w[:-1] in RESPELLED)


def names(s):
    """capitalised words that do not start a sentence"""
    return {w for m in re.finditer(r"(?<![.!?:])\s([A-Z][\w'-]*)", s) for w in words(m.group(1))} - {'i', 'im', 'ill', 'ive', 'id'}


def lost(script, heard):
    """script words with no match; near-matches and words split or joined by the recogniser count as heard"""
    joined = ''.join(heard); miss = []
    for tag, a0, a1, b0, b1 in difflib.SequenceMatcher(a=script, b=heard, autojunk=False).get_opcodes():
        if tag in ('equal', 'insert'): continue
        near = heard[max(0, b0 - 1):b1 + 1]
        for w in script[a0:a1]:
            real = RESPELLED.get(w) or RESPELLED.get(w[:-1], [])   # "Loofy" is heard as "Luffy"
            if any(difflib.SequenceMatcher(a=r, b=h).ratio() >= .75 for r in real for h in near): continue
            if not any(difflib.SequenceMatcher(a=w, b=h).ratio() >= .75 for h in near) and not (len(w) > 2 and w in joined): miss.append(w)
    return miss


def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def main():
    ndir, mix = sys.argv[1], sys.argv[2]
    try:
        os.environ.setdefault('HF_HUB_DISABLE_XET', '1')
        from faster_whisper import WhisperModel
        m = WhisperModel('base.en', compute_type='int8')
    except Exception as e:
        print('  voice check: NOT RUN,', e); return 2
    lines = json.load(open(os.path.join(ndir, 'timing.json')))['lines']; full = load(mix); dry = load(os.path.join(ndir, 'narration.wav'))

    second = []   # a stronger model has the last word: the small one mishears clear speech ("yanks him in" as "Yangsomens")
    def strong():
        if not second:
            try: second.append(WhisperModel('small.en', compute_type='int8'))
            except Exception as e: print('  voice check: no second opinion,', e); second.append(m)
        return second[0]

    def hear(x, l, m=m):
        a, b = int(max(0, l['T'] - .1) * SR), int((l['T'] + l['dur'] + .15) * SR); pad = np.zeros(int(.3 * SR), np.float32)
        segs, _ = m.transcribe(np.concatenate([pad, x[a:b], pad]), language='en', beam_size=5, condition_on_previous_text=False)
        return words(' '.join(s.text for s in segs))
    bad = 0
    for l in lines:
        script, nm = words(l['text']), names(l['text']); miss = lost(script, hear(full, l))
        if miss: again = lost(script, hear(full, l, strong())); miss = [w for w in miss if w in again]
        if miss:
            clear = lost(script, hear(dry, l, strong()))
            for w in dict.fromkeys(miss):
                fail = w not in nm and not is_respelled(w); bad += fail
                print(f"  {'✘' if fail else '·'} {l['T']:.1f}s \"{w}\" {'unclear in the voice itself' if w in clear else 'buried in the mix'}{'' if fail else ' (a name, not counted)'}: {l['text']}")
    g = [l.get('gain_db', 0) for l in lines]
    print(f"  voice check: {len(lines)} lines, {bad} lost words, fastest {max([l.get('wpm', 0) for l in lines if len(l['text'].split()) > 2] or [0])} words/min, volume range {max(g) - min(g):.0f} dB {'✘' if bad else '✔'}")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
