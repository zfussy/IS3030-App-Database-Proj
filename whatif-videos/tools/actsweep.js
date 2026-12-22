// node actsweep.js out.jpg [tau=1.6] [ids...]  → renders every character's two power-up acts (data/acts.js); reports errors, writes a contact sheet
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [out, tauS, ...only] = process.argv.slice(2), tau = +(tauS || 1.6);
  const roster = {}; for (const f of fs.readdirSync(path.join(ROOT, 'specs'))) if (f.endsWith('.json')) { const s = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', f), 'utf8')); [s.a, s.b].forEach(F => { if (F && F.id && !roster[F.id]) roster[F.id] = { F, spec: f }; }); }
  const { ACTS } = require(path.join(ROOT, 'data/acts.js')), ids = (only.length ? only : Object.keys(ACTS)).filter(i => roster[i]), missing = Object.keys(ACTS).filter(i => !roster[i]);
  if (missing.length) console.log('no spec yet for:', missing.join(' '));
  const { chromium } = require('playwright'); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const spec0 = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', roster[ids[0]].spec), 'utf8'));
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec0)};`); await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  const dir = path.join(path.dirname(out), 'sweep'); fs.mkdirSync(dir, { recursive: true }); const files = [], errs = [];
  for (const id of ids) for (const lv of [1, 2]) {
    const r = await p.evaluate(([F, lv, tau]) => { try { A = F; const pu = { side: 'a', level: lv, name: 'TEST', dur: 3.5, at: 0 }; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); OVERLAY = [];
      scenePowerUp(pu, tau / 3.5, 50 + tau); postFX(); OVERLAY = []; return { u: cv.toDataURL('image/jpeg', .7) }; } catch (e) { return { e: e.message + ' ' + (e.stack || '').split('\n')[1] }; } }, [roster[id].F, lv, lv === 2 && tau < 2.45 ? tau : tau]);
    if (r.e) { errs.push(`${id} L${lv}: ${r.e}`); continue; }
    const f = path.join(dir, `${id}_${lv}.jpg`); fs.writeFileSync(f, Buffer.from(r.u.split(',')[1], 'base64')); files.push([f, `${id} L${lv}`]);
  }
  await b.close(); console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors', `(${files.length} frames)`);
  const cols = 10, inputs = files.flatMap(([f]) => ['-i', f]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', files.map(([, l], i) => `[${i}]scale=180:320,drawtext=text='${l}':x=4:y=4:fontsize=18:fontcolor=white:box=1:boxcolor=black[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:fill=black:layout=` + files.map((_, i) => `${(i % cols) * 180}_${Math.floor(i / cols) * 320}`).join('|'), out]);
  console.log(out);
})();
