// node tools/storyboard.js <spec-id> out.jpg [from=12] [to=56]
// Script-vs-picture check: one row per narration line, 4 frames spread across the line, with the line printed under it.
// Use it to confirm every line SHOWS what it SAYS (who attacks, which move, hit/miss/clash).
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id, out, from = 12, to = 56] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const lines = spec.narration.filter(l => l.t >= +from - .01 && l.t < +to);
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  const dir = fs.mkdtempSync(path.join(path.dirname(path.resolve(out)), 'sb_')), rows = [];
  for (const [li, l] of lines.entries()) {
    const fr = [];
    for (let k = 0; k < 4; k++) {
      const T = l.t + (l.end - l.t) * (.12 + .76 * k / 3);
      const u = await p.evaluate(async T => { await renderFrame(T); return cv.toDataURL('image/jpeg', .8); }, T);
      const f = path.join(dir, `l${li}_${k}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); fr.push([f, T]);
    }
    const txt = path.join(dir, `l${li}.txt`); fs.writeFileSync(txt, `${l.t.toFixed(1)}s  ${l.text}`);
    const row = path.join(dir, `row${li}.jpg`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...fr.flatMap(([f]) => ['-i', f]), '-filter_complex',
      fr.map(([, T], i) => `[${i}]scale=270:480,drawtext=text='${T.toFixed(2)}':x=6:y=6:fontsize=22:fontcolor=white:box=1:boxcolor=black[s${i}]`).join(';') +
      ';' + fr.map((_, i) => `[s${i}]`).join('') + `hstack=4,pad=1080:530:0:0:black,drawtext=textfile='${txt}':x=10:y=492:fontsize=26:fontcolor=yellow`, row]);
    rows.push(row);
  }
  await b.close(); if (errs.length) console.log('ERRORS:', errs.slice(0, 5));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...rows.flatMap(r => ['-i', r]), '-filter_complex', rows.map((_, i) => `[${i}]`).join('') + `vstack=${rows.length}`, out]);
  fs.rmSync(dir, { recursive: true }); console.log(out);
})();
