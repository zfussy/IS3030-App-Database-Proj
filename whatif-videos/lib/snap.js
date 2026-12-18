// Dev helper: node lib/snap.js <spec-id> t1 t2 ...  → contact sheet PNG of those timestamps
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
(async () => {
  const [id, ...ts] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + path.join(__dirname, '..', process.env.ENGINE || 'engine.html') + '?render=1'); await p.evaluate(() => window.ready);
  const dir = process.env.SNAPDIR || '/tmp'; const files = [];
  for (const t of ts) { const u = await p.evaluate(t => window.renderFrame(+t), t); const f = path.join(dir, `snap_${t}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f); }
  await b.close();
  if (errs.length) console.log('ERRORS:', errs);
  const out = path.join(dir, `sheet_${id}.jpg`);
  if (files.length === 1) { fs.copyFileSync(files[0], out); console.log(out); return; }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=360:640[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:layout=` + files.map((_, i) => `${(i % 6) * 360}_${Math.floor(i / 6) * 640}`).join('|'), out]);
  console.log(out);
})();
