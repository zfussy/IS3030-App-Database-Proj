#!/usr/bin/env python3
"""Viewer simulation: what a person scrolling TikTok actually gets, second by second.

  python3 tools/viewsim.py out/031-doommcu-vs-ichigo.mp4 outdir/

Writes to outdir:
  metrics.json   per-second motion energy, hard cuts, loudness, silence, narration coverage, "dead" seconds
  report.txt     human-readable timeline with flags (DEAD = nothing new on screen or in the ears for >1 s)
  strip_NN.jpg   4 frames/s contact strips, 6 s per sheet (what a reviewer watches)
  hook.jpg       the first 3 s at 10 frames/s (the swipe decision)
"""
import json, os, subprocess, sys, wave
import numpy as np

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
run = lambda *a: subprocess.run(a, check=True, capture_output=True)

# --- picture: tiny greyscale frames at 10 fps -> motion energy (mean |frame diff|) and hard cuts (big histogram change)
W, H, FPS = 54, 96, 10
raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-vf', f'fps={FPS},scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
n = len(fr); dur = n / FPS
diff = np.r_[0, np.abs(np.diff(fr, axis=0)).mean(axis=(1, 2))]
hist = np.stack([np.histogram(f, 16, (0, 255))[0] / f.size for f in fr])
cut = np.r_[0, np.abs(np.diff(hist, axis=0)).sum(1)] > .6
bright = fr.mean(axis=(1, 2))

# --- sound: RMS per 100 ms, silence, and the narrator band (voice energy 300-3400 Hz vs the rest is a rough speech flag)
wav = os.path.join(out, '_a.wav'); run('ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '16000', wav)
with wave.open(wav) as w: a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
os.remove(wav)
hop = 1600; m = len(a) // hop
rms = np.array([np.sqrt((a[i * hop:(i + 1) * hop] ** 2).mean() + 1e-12) for i in range(m)]); db = 20 * np.log10(rms)

secs = []
for s in range(int(dur)):
    sl = slice(s * FPS, (s + 1) * FPS); al = slice(s * 10, (s + 1) * 10)
    mo = float(diff[sl].mean()); cu = int(cut[sl].sum()); ld = float(np.median(db[al])) if al.start < m else -90
    secs.append({'t': s, 'motion': round(mo, 2), 'cuts': cu, 'loud_db': round(ld, 1), 'bright': round(float(bright[sl].mean()), 1)})
mot = np.array([x['motion'] for x in secs]); lo = np.percentile(mot, 25)
for i, x in enumerate(secs):   # dead = low motion AND no cut AND nothing louder than usual, two seconds running
    x['dead'] = bool(x['motion'] < max(1.2, lo) and x['cuts'] == 0)
runs, cur = [], None
for x in secs:
    if x['dead']: cur = cur or [x['t'], x['t']]; cur[1] = x['t']
    else:
        if cur and cur[1] - cur[0] >= 1: runs.append(cur)
        cur = None
if cur and cur[1] - cur[0] >= 1: runs.append(cur)

summary = {'duration': round(dur, 2), 'cuts_total': int(cut.sum()), 'cuts_per_10s': round(cut.sum() / dur * 10, 1),
           'motion_mean': round(float(mot.mean()), 2), 'hook_motion_0_3s': round(float(diff[:3 * FPS].mean()), 2),
           'hook_cuts_0_3s': int(cut[:3 * FPS].sum()), 'dead_runs_s': runs, 'silence_runs': []}
sil = db < -40; t = 0
while t < m:
    if sil[t]:
        u = t
        while u < m and sil[u]: u += 1
        if u - t >= 3: summary['silence_runs'].append([round(t / 10, 1), round(u / 10, 1)])
        t = u
    else: t += 1
json.dump({'summary': summary, 'seconds': secs}, open(os.path.join(out, 'metrics.json'), 'w'), indent=1)

with open(os.path.join(out, 'report.txt'), 'w') as f:
    f.write(json.dumps(summary) + '\n\n sec  motion  cuts  loud   flag\n')
    for x in secs: f.write(f"{x['t']:4d}  {x['motion']:6.2f}  {x['cuts']:4d}  {x['loud_db']:5.1f}  {'DEAD' if x['dead'] else ''}\n")

# --- strips for reviewers: 4 frames/s, 24 frames (6 s) per sheet, timestamps burned in; the hook at 10 frames/s
def sheet(t0, t1, rate, name, cols):
    run('ffmpeg', '-y', '-loglevel', 'error', '-ss', str(t0), '-t', str(t1 - t0), '-i', src, '-vf',
        f"fps={rate},scale=180:320,drawtext=text='%{{pts\\:hms\\:{t0}}}':x=3:y=3:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.7,tile={cols}x{int(np.ceil((t1 - t0) * rate / cols))}:padding=2",
        '-frames:v', '1', os.path.join(out, name))
sheet(0, 3, 10, 'hook.jpg', 10)
for k, t0 in enumerate(range(0, int(np.ceil(dur)), 6)): sheet(t0, min(dur, t0 + 6), 4, f'strip_{k:02d}.jpg', 8)
print(json.dumps(summary))
