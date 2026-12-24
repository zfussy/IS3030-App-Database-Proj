// node tools/dailies.js <spec-id> out.jpg   → the director's review: one still per planned step with the plan printed under it,
// plus measured checks: a fighter out of frame, too small to read, or a blow thrown from out of reach.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), { steps } = require('../lib/director'), { FT9 } = require('../lib/script');
(async () => {
  const [id, out] = process.argv.slice(2), spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8')); delete spec.timing;
  const L = steps(spec, FT9), { chromium } = require('playwright'), b = await chromium.launch(), errs = [], res = [];
  const dir = fs.mkdtempSync(path.join(path.dirname(path.resolve(out)), 'dl_')); let next = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {   // 4 pages share the list
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`); await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
    while (next < L.length) { const i = next++, s = L[i], T = s.T - (s.by ? .035 : 0);   // blows: just before contact, or the impact frame hides the pose
      const r = await p.evaluate(T => { window.__PROBE = null; const u = window.renderFrame(T); return { u, pr: window.__PROBE }; }, T);
      const f = path.join(dir, `s${i}.jpg`); fs.writeFileSync(f, Buffer.from(r.u.split(',')[1], 'base64')); res[i] = { f, pr: r.pr }; }
  }));
  await b.close(); let bad = 0; const flag = [];
  L.forEach((s, i) => { const P = res[i].pr, w = []; if (P && s.beat !== 'POWER-UP') {
      const H = q => q && Math.hypot(q.head[0] - q.chest[0], q.head[1] - q.chest[1]);   // head-to-chest length on screen = the size unit
      const solo = ['CRASH', 'BIG MOVE', 'K.O.', 'AFTER', 'OPENER', 'FINISHER', 'LAST SWING', 'COUNTER'].includes(s.beat) || s.round && !s.by || (s.beat === 'MEET' && s.text !== 'Face to face. Nobody moves.');
      const inn = q => q && q.chest[0] > 0 && q.chest[0] < 1080 && q.chest[1] > 200 && q.chest[1] < 1800, n = [P.a, P.b].filter(inn).length;
      if (n < (solo ? 1 : 2)) w.push(`only ${n} fighter(s) in frame`);
      if (P.a && P.b) { const h = Math.max(H(P.a), H(P.b)); if (h < 24) w.push(`too small (${h.toFixed(0)}px)`);
        if (s.by) { const d = Math.hypot(P.a.chest[0] - P.b.chest[0], P.a.chest[1] - P.b.chest[1]) / h; if (d > 4.5) w.push(`out of reach (${d.toFixed(1)})`); } } }
    if (w.length) bad++; flag[i] = w; console.log(`${s.T.toFixed(2).padStart(6)}  ${s.beat.padEnd(10)} ${s.text}${w.length ? '   ✘ ' + w.join(', ') : ''}`); });
  const cols = 9, cw = 270, ch = 560, wrap = t => t.replace(/(.{1,25})(\s|$)/g, '$1\n').trim();
  L.forEach((s, i) => fs.writeFileSync(path.join(dir, `s${i}.txt`), `${s.T.toFixed(1)}s ${s.beat}${flag[i].length ? ' !!' : ''}\n${wrap(s.text)}`));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...res.flatMap(r => ['-i', r.f]), '-filter_complex', L.map((s, i) => `[${i}]scale=${cw}:480,pad=${cw}:${ch}:0:0:black,drawtext=textfile='${path.join(dir, `s${i}.txt`)}':x=6:y=484:fontsize=17:fontcolor=${flag[i].length ? 'red' : 'yellow'}[s${i}]`).join(';') + ';' +
    L.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${L.length}:fill=black:layout=` + L.map((_, i) => `${(i % cols) * cw}_${Math.floor(i / cols) * ch}`).join('|'), '-q:v', '3', out]);
  fs.rmSync(dir, { recursive: true }); if (errs.length) console.log('ERRORS:', [...new Set(errs)].slice(0, 5));
  console.log(`${L.length} steps · ${bad} flagged → ${out}`); process.exit(errs.length ? 1 : 0);
})();
