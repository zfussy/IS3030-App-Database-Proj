// node fsnap.js <spec-id> out.jpg t1 t2 ...  (fight-local times 0–22) → contact sheet of the fight scene
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id, out, ...ts] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/' + (process.env.ENGINE || 'engine.html') + '?render=1'); await p.evaluate(() => window.ready);
  const dir = path.dirname(out), files = [];
  for (const t of ts) {
    const u = await p.evaluate(lt => { const gt = SP.tl.fight[0] + lt * SP.tl.fs; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ARENA_FX = null; ARENA_CUR = null; LB = 0; OVERLAY = []; sceneFight(lt, gt); weatherFront(gt); postFX(); for (const fn of OVERLAY) fn(); OVERLAY = []; return cv.toDataURL('image/jpeg', .85); }, +t);
    const f = path.join(dir, `f_${t}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); files.push(f);
  }
  await b.close(); if (errs.length) console.log('ERRORS:', errs.slice(0, 5));
  const cols = Math.min(6, files.length);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=360:640,drawtext=text='${ts[i]}':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:layout=` + files.map((_, i) => `${(i % cols) * 360}_${Math.floor(i / cols) * 640}`).join('|'), out]);
  console.log(out);
})();
