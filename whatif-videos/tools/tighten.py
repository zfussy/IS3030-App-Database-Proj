#!/usr/bin/env python3
"""Tighten a finished video without re-rendering it.
  python3 tools/tighten.py in.mp4 out.mp4 edit.json
edit.json (seconds in the source; pixel values as fractions of the frame):
  {"cut": [[5.6, 6.0], ...],                     spans to remove
   "bars": {"from": 2.4, "to": 70, "top": .08, "bottom": .08},   letterbox to crop away while it is on screen
   "pan": [[2.4, 5.5, -.05], ...]}               shift the crop sideways for some spans (fraction of width)
Audio joins are 30 ms crossfades that keep picture and sound in step."""
import array, json, subprocess, sys
src, out, ed = sys.argv[1], sys.argv[2], json.load(open(sys.argv[3]))
pr = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', src]))
W, H = pr['streams'][0]['width'], pr['streams'][0]['height']; n, d = map(int, pr['streams'][0]['r_frame_rate'].split('/')); fps = n / d
dur = float(pr['format']['duration']); q = lambda t: round(t * fps)
keep, at = [], 0
for a, b in sorted(ed.get('cut', [])):
    if q(a) > at: keep.append((at, q(a)))
    at = max(at, q(b))
if at < q(dur): keep.append((at, q(dur)))
# ---- audio: overlap-add around each join
SR = 48000; f = int(.015 * SR)
pcm = array.array('h', subprocess.check_output(['ffmpeg', '-v', 'error', '-i', src, '-vn', '-ac', '2', '-ar', str(SR), '-f', 's16le', '-']))
N = len(pcm) // 2; smp = lambda fr: round(fr / fps * SR); total = sum(smp(b) - smp(a) for a, b in keep); mix = [0.0] * (2 * (total + f)); pos = 0
for i, (a, b) in enumerate(keep):
    a, b = smp(a), smp(b); lead = f if i else 0; tail = f if i < len(keep) - 1 else 0
    for k in range(-lead, b - a + tail):
        if not 0 <= a + k < N: continue
        g = 1.0
        if lead and k < f: g = (k + f) / (2 * f)
        if tail and k >= b - a - f: g = min(g, (b - a + f - k) / (2 * f))
        for c in (0, 1): mix[2 * (pos + k) + c] += pcm[2 * (a + k) + c] * g
    pos += b - a
raw = array.array('h', (max(-32768, min(32767, int(x))) for x in mix[:2 * total])).tobytes()
# ---- picture
fc = 'null'; B = ed.get('bars')
if B:
    h = 2 * int(H * (1 - B['top'] - B['bottom']) / 2); w = 2 * int(h * W / H / 2); x = f'{(W - w) / 2:.0f}'
    for a, b, s in ed.get('pan', []): x = f'if(between(t,{a},{b}),{max(0, min(W - w, (W - w) / 2 + s * W)):.0f},{x})'
    fc = f"split[a][b];[b]crop={w}:{h}:'{x}':{round(H * B['top'])},scale={W}:{H}:flags=lanczos,setsar=1[c];[a][c]overlay=enable='between(t,{B['from']},{B['to']})'"
sel = '+'.join(f'between(n,{a},{b - 1})' for a, b in keep)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-filter_complex', f"[0:v]{fc},select='{sel}',setpts=N/({n}/{d})/TB[v]",
    '-map', '[v]', '-map', '1:a', '-r', f'{n}/{d}', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], input=raw, check=True)
print(f'{dur:.1f}s -> {total / SR:.1f}s, {len(keep) - 1} joins')
