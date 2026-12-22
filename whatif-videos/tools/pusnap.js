// node pusnap.js <spec-id> out.jpg [seconds into each interlude ...]  → contact sheet: one row per power-up, its line underneath
// Checks that each power-up ACTS OUT its narration line (data/acts.js): wink, neck crack, flame mark, fire breath ...
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id, out, ...ts0] = process.argv.slice(2), ts = ts0.length ? ts0.map(Number) : [.5, 1.2, 1.9, 2.6, 3.2];
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  const dir = path.dirname(out), rows = [], pus = spec.tl.pu || [];
  for (let r = 0; r < pus.length; r++) {
    const files = [];
    for (const s of ts) {
      const u = await p.evaluate(([r, s]) => { const pu = SP.tl.pu[r], gt = SP.tl.fight[0] + 30 + r * 4 + s; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); OVERLAY = [];
        scenePowerUp(pu, s / (pu.dur || 3.5), gt); postFX(); for (const fn of OVERLAY) fn(); OVERLAY = []; return cv.toDataURL('image/jpeg', .8); }, [r, s]);
      const f = path.join(dir, `pu_${r}_${s}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f);
    }
    const line = (pus[r].line || '').replace(/\*/g, '').replace(/[':\\]/g, ''), rf = path.join(dir, `pu_row${r}.jpg`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex',
      files.map((_, i) => `[${i}]scale=270:480,drawtext=text='${ts[i]}s':x=6:y=6:fontsize=22:fontcolor=white:box=1:boxcolor=black[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `hstack=inputs=${files.length},pad=iw:ih+44:0:0:black,drawtext=text='${line}':x=10:y=h-36:fontsize=26:fontcolor=yellow`, rf]);
    rows.push(rf);
  }
  await b.close(); if (errs.length) console.log('ERRORS:', errs.slice(0, 5));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...rows.flatMap(f => ['-i', f]), '-filter_complex', rows.map((_, i) => `[${i}]`).join('') + `vstack=inputs=${rows.length}`, out]);
  console.log(out);
})();
