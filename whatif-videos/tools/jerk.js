// node tools/jerk.js <spec-id> → per-frame motion analysis of the fight: finds snaps (sudden velocity jumps) in body pose and position
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..');
(async () => {
  const [id] = process.argv.slice(2);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'specs', id + '.json'), 'utf8'));
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await p.goto('file://' + ROOT + '/' + (process.env.ENGINE || 'engine.html') + '?render=1'); await p.evaluate(() => window.ready);
  const r = await p.evaluate(() => {
    const fs = SP.tl.fs, dt = 1 / (60 * fs), rows = [];
    for (let tr = 0; tr < 22; tr += dt) {
      const t = hitstop(rampT(tr)), gt = SP.tl.fight[0] + tr * fs - (tr - t) * fs;
      const st = smoothFight(t, gt, fightState(t, gt).st);
      const row = { tr };
      for (const sd of ['a', 'b']) { row[sd] = { x: st[sd].x, y: st[sd].y, spin: st[sd].spin || 0, pose: { ...st[sd].pose } }; }
      rows.push(row);
    }
    return rows;
  });
  await b.close();
  // velocity per frame, then acceleration (change of velocity) = what the eye reads as a snap
  const out = [];
  for (let i = 2; i < r.length; i++) for (const sd of ['a', 'b']) {
    const A = r[i - 2][sd], B = r[i - 1][sd], C = r[i][sd];
    let poseAcc = 0, worst = '';
    for (const k in C.pose) { if (k === 'crouch') continue; const acc = Math.abs((C.pose[k] - B.pose[k]) - (B.pose[k] - A.pose[k])); if (acc > poseAcc) { poseAcc = acc; worst = k; } }
    const posAcc = Math.hypot((C.x - B.x) - (B.x - A.x), (C.y - B.y) - (B.y - A.y));
    const posVel = Math.hypot(C.x - B.x, C.y - B.y);
    out.push({ t: +r[i].tr.toFixed(3), sd, poseAcc: +poseAcc.toFixed(3), worst, posAcc: +posAcc.toFixed(1), posVel: +posVel.toFixed(1) });
  }
  const P = (arr, q) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length * q)];
  const pa = out.map(o => o.poseAcc), xa = out.map(o => o.posAcc), xv = out.map(o => o.posVel);
  console.log(`frames ${r.length} | pose accel rad/frame² p50 ${P(pa, .5)} p95 ${P(pa, .95)} p99 ${P(pa, .99)} max ${Math.max(...pa)}`);
  console.log(`position accel px/frame² p50 ${P(xa, .5)} p95 ${P(xa, .95)} p99 ${P(xa, .99)} max ${Math.max(...xa)} | velocity p99 ${P(xv, .99)} max ${Math.max(...xv)}`);
  const wk = {}; out.filter(o => o.poseAcc > .12).forEach(o => wk[o.worst] = (wk[o.worst] || 0) + 1); console.log('worst joints:', JSON.stringify(wk));
  const snaps = out.filter(o => o.poseAcc > .12 || o.posAcc > 25);
  console.log(`snaps (pose>.12 or pos>25): ${snaps.length}`);
  const sec = {}; snaps.forEach(s => { const k = Math.floor(s.t * 2) / 2; sec[k] = (sec[k] || 0) + 1; });
  console.log('by half-second (fight-local):', JSON.stringify(sec));
  snaps.sort((a, b) => (b.poseAcc / .12 + b.posAcc / 25) - (a.poseAcc / .12 + a.posAcc / 25)).slice(0, 25).forEach(s => console.log(JSON.stringify(s)));
})();
