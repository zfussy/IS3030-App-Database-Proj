// node tools/gsnap.js <spec-id> out.jpg T1 T2 ...  → contact sheet of the finished video at real times T (seconds, full frame incl. post FX)
// (run `node whatif.js <a> <b> --no-render` first to write specs/<a>-vs-<b>.json)
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id, out, ...ts] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8')); delete spec.timing;
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  const dir = path.dirname(path.resolve(out)), files = [];
  for (const t of ts) { const u = await p.evaluate(T => window.renderFrame(T), +t); const f = path.join(dir, `g_${process.pid}_${t}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); }
  await b.close(); if (errs.length) console.log('ERRORS:', [...new Set(errs)].slice(0, 5));
  const cols = Math.min(6, files.length);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=360:640,drawtext=text='${ts[i]}':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:layout=` + files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|'), out]);
  files.forEach(f => fs.unlinkSync(f)); console.log(out);
})();
