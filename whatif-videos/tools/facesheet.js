// node tools/facesheet.js <spec-id> out.jpg  → close-ups of both fighters' heads in every automatic expression
// (neutral, blink, pain > <, wince, battle cry, K.O.) so the living-face layer can be checked by eye
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id, out] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  const u = await p.evaluate(() => {
    const ex = [null, { closed: true }, { pain: true, brow: 'pain', mouth: 'grit' }, { brow: 'pain', mouth: 'grit' }, { brow: 'angry', mouth: 'shout' }, { closed: true, brow: 'pain' }];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#556'; ctx.fillRect(0, 0, W, H);
    [A, B].forEach((F, r) => ex.forEach((e, c) => { ctx.save(); ctx.beginPath(); ctx.rect(c * 180, r * 300 + 40, 178, 298); ctx.clip();
      drawFighter(F, c * 180 + 90, r * 300 + 40 + 1050, 3.2, 1, POSE.idle, 1, { face: e || { _none: 1 }, yaw: 1.45 }); ctx.restore(); }));
    return cv.toDataURL('image/jpeg', .85); });
  fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64'));
  await b.close(); if (errs.length) console.log('ERRORS:', errs.slice(0, 5)); console.log(out);
})();
