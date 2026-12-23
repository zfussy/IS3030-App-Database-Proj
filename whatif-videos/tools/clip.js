// node tools/clip.js <spec-id> <out.mp4> <realT0> <realT1> [lt]  → silent 60fps clip of a real-time range (or fight-local range with "lt")
const path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  let [id, out, t0, t1, mode] = process.argv.slice(2); t0 = +t0; t1 = +t1;
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/' + (process.env.ENGINE || 'engine.html') + '?render=1' + (process.env.QS || ''));   // QS='&mocap=0' etc. await p.evaluate(() => window.ready);
  if (mode === 'lt') [t0, t1] = await p.evaluate(([a, c]) => { const F = SP.tl.fight[0]; let r0 = null, r1 = null;
    for (let T = F; T < SP.tl.fight[1]; T += 1 / 120) { const fc = fightClock(T - F); if (fc.pu) continue; if (r0 === null && fc.lt >= a) r0 = T; if (fc.lt >= c) { r1 = T; break; } } return [r0, r1 || SP.tl.fight[1]]; }, [t0, t1]);
  console.log(`real ${t0.toFixed(2)}–${t1.toFixed(2)}s`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-i', '-', '-vf', 'scale=540:960', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]);
  for (let T = t0; T < t1; T += 1 / 60) { const u = await p.evaluate(t => renderFrame(t), T); ff.stdin.write(Buffer.from(u.split(',')[1], 'base64')); }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); await b.close(); console.log(out);
})();
