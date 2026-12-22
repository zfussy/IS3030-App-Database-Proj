// node tools/rigtest.js out.jpg spec1 [spec2 ...] → close-up grid: both fighters of each spec in guard / windup / slash / raise / idle / run poses
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [out, ...ids] = process.argv.slice(2);
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const POSES = (process.env.POSES || 'guard,windup,punch,upper,raise,idle').split(',');
  const rows = [];
  for (const id of ids) {
    const spec = fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8');
    await p.addInitScript(`window.SPEC=${spec};`);
    await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
    for (const sd of ['a', 'b']) {
      const u = await p.evaluate(([sd, POSES]) => {
        const c = document.createElement('canvas'); c.width = 300 * POSES.length; c.height = 420; const g = c.getContext('2d');
        g.fillStyle = '#3a3550'; g.fillRect(0, 0, c.width, c.height);
        const F = sd === 'a' ? A : B;
        POSES.forEach((nm, i) => { const pose = POSE[nm] || POSE.guard; g.save(); RIG3D.draw(g, F, 150 + i * 300, 390, 1.15, 1, pose, 1.0, { yaw: .62 }); g.restore();
          g.fillStyle = '#fff'; g.font = '22px sans-serif'; g.fillText(F.short + ' ' + nm, 10 + i * 300, 26); });
        return c.toDataURL('image/jpeg', .9);
      }, [sd, POSES]);
      const f = path.join(path.dirname(out), `rt_${rows.length}.jpg`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); rows.push(f);
    }
  }
  await b.close(); if (errs.length) console.log('ERRORS', errs.slice(0, 3));
  require('child_process').execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...rows.flatMap(f => ['-i', f]), '-filter_complex', rows.map((_, i) => `[${i}]`).join('') + `vstack=inputs=${rows.length}`, out]);
  console.log(out);
})();
