// node shotstudy.js <video> <out-dir> [threshold=0.32]
// FFmpeg shot study: take a reference video apart shot by shot to learn its pacing. Detects every cut (scene-change score),
// writes a contact sheet (first frame of each shot, numbered, with its length), shots.json, and a pacing summary:
// shots per 10 s, average / median shot length, the fastest run of cuts. Use it on a fight you want to match, then on our own render.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const [video, outDir, thS] = process.argv.slice(2), th = +(thS || .32);
if (!video || !outDir) { console.log('usage: node shotstudy.js <video> <out-dir> [threshold]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
const dur = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video]).toString().trim();
let txt = ''; try { execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'info', '-i', video, '-vf', `select='gt(scene,${th})',metadata=print:file=${path.join(outDir, 'scenes.txt')}`, '-an', '-f', 'null', '-'], { stdio: 'ignore' }); txt = fs.readFileSync(path.join(outDir, 'scenes.txt'), 'utf8'); } catch (e) { }
const cuts = [...txt.matchAll(/pts_time:([\d.]+)/g)].map(m => +m[1]).filter((t, i, a) => i === 0 || t - a[i - 1] > .08);
const starts = [0, ...cuts], shots = starts.map((t, i) => ({ i: i + 1, t0: +t.toFixed(3), t1: +((starts[i + 1] ?? dur)).toFixed(3) })).map(s => Object.assign(s, { len: +(s.t1 - s.t0).toFixed(3) }));
const lens = shots.map(s => s.len).sort((a, b) => a - b), med = lens[Math.floor(lens.length / 2)], avg = dur / shots.length;
let fastest = { n: 0, t0: 0 }; for (let i = 0; i < shots.length; i++) { let n = 0; while (i + n < shots.length && shots[i + n].t0 < shots[i].t0 + 3) n++; if (n > fastest.n) fastest = { n, t0: shots[i].t0 }; }
const summary = { video: path.basename(video), duration: +dur.toFixed(2), shots: shots.length, shotsPer10s: +(shots.length / dur * 10).toFixed(2), avgShot: +avg.toFixed(2), medianShot: +med.toFixed(2), fastestRun: `${fastest.n} shots in 3 s from ${fastest.t0.toFixed(1)} s`, threshold: th };
fs.writeFileSync(path.join(outDir, 'shots.json'), JSON.stringify({ summary, shots }, null, 1));
// contact sheet: a frame from just inside each shot
const frames = shots.slice(0, 60).map(s => { const f = path.join(outDir, `shot_${String(s.i).padStart(3, '0')}.jpg`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(s.t0 + Math.min(.15, s.len / 3), dur - .05)), '-i', video, '-frames:v', '1', '-vf', `scale=216:-2,drawtext=text='${s.i}  ${s.len.toFixed(2)}s':x=4:y=4:fontsize=18:fontcolor=white:box=1:boxcolor=black`, f]); return f; });
const cols = 8, rows = Math.ceil(frames.length / cols);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', path.join(outDir, 'shot_*.jpg'), '-vf', `tile=${cols}x${rows}:padding=4:color=black`, '-frames:v', '1', path.join(outDir, 'contact.jpg')]);
console.log(JSON.stringify(summary, null, 1)); console.log(path.join(outDir, 'contact.jpg'));
