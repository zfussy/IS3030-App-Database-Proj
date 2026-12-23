// node tools/rostersheet.js outdir [id ...]  → one review card per fighter: front, three-quarter and side views of the 3D model
// in idle and guard poses, plus a head close-up, with the name and franchise. Used to audit model likeness against canon.
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
const CANON = require('../data/canon'), ATTACKS = require('../data/attacks');
(async () => {
  const [outdir, ...only] = process.argv.slice(2); fs.mkdirSync(outdir, { recursive: true });
  const CHARS = ATTACKS.attach(CANON.apply([...require('../data/characters.js'), ...require('../data/characters-2026.js')]));
  const pub = c => { const { id, name, short, color, color2, version, source, look, moves, franchise } = c;
    return { id, name, short, color, color2, version, source, look, moves, franchise, flies: !!look.flies, canon: c.canon || {}, anim: c.anim || {} }; };
  const list = CHARS.filter(c => !only.length || only.includes(c.id)).map(pub);
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const spec = fs.readFileSync(path.join(ROOT, 'specs', 'doommcu-vs-ichigo.json'), 'utf8');
  await p.addInitScript(`window.SPEC=${spec};`);
  await p.goto('file://' + ROOT + '/engine.html?render=1'); await p.evaluate(() => window.ready);
  for (const F of list) {
    const u = await p.evaluate(F => {
      const c = document.createElement('canvas'); c.width = 1500; c.height = 560; const g = c.getContext('2d');
      const bg = g.createLinearGradient(0, 0, 0, 560); bg.addColorStop(0, '#5a5670'); bg.addColorStop(1, '#2c2a38'); g.fillStyle = bg; g.fillRect(0, 0, 1500, 560);
      const views = [[0, 'idle', 'profile'], [.62, 'idle', '3/4'], [1.45, 'idle', 'front'], [.62, 'guard', 'guard']];
      views.forEach(([yaw, pz, lab], i) => { g.save(); RIG3D.draw(g, F, 150 + i * 270, 520, 1.25, 1, POSE[pz], 1.0, { yaw }); g.restore();
        g.fillStyle = '#ddd'; g.font = '18px sans-serif'; g.fillText(lab, 110 + i * 270, 545); });
      // head close-up
      g.save(); g.beginPath(); g.rect(1110, 40, 380, 500); g.clip(); g.fillStyle = '#46435a'; g.fillRect(1110, 40, 380, 500);
      { const sm = (F.look.small || 1); RIG3D.draw(g, F, 1300, 1460 - (1 - sm) * 1150, 3.4, 1, POSE.idle, 1.0, { yaw: .35 }); } g.restore();
      g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(F.name + '  (' + F.id + ')', 14, 34);
      g.font = '20px sans-serif'; g.fillStyle = '#ffd86a'; g.fillText(F.franchise + ' · ' + (F.version || []).join(' / '), 14, 62);
      return c.toDataURL('image/jpeg', .88);
    }, F);
    fs.writeFileSync(path.join(outdir, F.id + '.jpg'), Buffer.from(u.split(',')[1], 'base64'));
  }
  await b.close(); if (errs.length) console.log('ERRORS', errs.slice(0, 3));
  console.log(list.length + ' cards → ' + outdir);
})();
