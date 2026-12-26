// node tools/patchend.js <out-stem> → re-render only the end card of a finished video and splice it in (picture only, audio untouched).
// Needs specs/<id>.json with the timing of that render. Cuts on a keyframe, writes out/<stem>.patched.mp4; the original stays.
const path = require('path'), fs = require('fs'), { spawn, execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), stem = process.argv[2], id = stem.replace(/^\d+-/, ''), base = path.join(ROOT, 'out', stem), fps = 60;
(async () => {
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8')); if (!spec.timing) throw new Error('spec has no timing');
  const N = Math.round(spec.timing.total * fps), src = base + '.mp4';
  const b = await require('playwright').chromium.launch(); let c, p;
  const open = async () => { if (c) await c.close(); c = await b.newContext({ viewport: { width: 1080, height: 1920 } }); p = await c.newPage(); await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`); await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready); };
  await open();
  const card = await p.evaluate(([n, f]) => { const s = TL[TL.length - 1][0]; for (let i = 0; i < n; i++) if (tauOf(i / f) >= s) return i; }, [N, fps]);
  const keys = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-skip_frame', 'nokey', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', src]).toString().match(/[\d.]+/g).map(x => Math.round(x * fps));
  const K = Math.max(...keys.filter(k => k <= card)); console.log(stem, 'frames', N, 'card at', card, 'cut at', K);
  const seg = base + '.end.mp4', head = base + '.head.mp4', list = base + '.end.txt', out = base + '.patched.mp4';
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-threads', '1', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = K; i < N; i++) { if (i > K && (i - K) % 300 === 0) await open(); const u = await p.evaluate(t => window.renderFrame(t), i / fps); if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r, j) => ff.on('close', x => x ? j(new Error('ffmpeg ' + x)) : r())); await b.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-map', '0:v', '-c', 'copy', '-frames:v', String(K), head]);
  fs.writeFileSync(list, [head, seg].map(f => `file '${f}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', src, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', out]);
  [seg, head, list].forEach(f => fs.unlinkSync(f)); console.log('done', out);
})().catch(e => { console.error(e); process.exit(1); });
