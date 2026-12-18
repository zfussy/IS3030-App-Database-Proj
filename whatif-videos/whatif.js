#!/usr/bin/env node
// =====================================================================
//  WHAT IF? factory
//   node whatif.js naruto ironman          render one matchup
//   node whatif.js random 5                render 5 new random matchups (no repeats)
//   node whatif.js naruto ironman --no-render   just write the script/spec (+ preview)
//   node whatif.js naruto ironman --take=vo.mp3  use an ElevenLabs narration take instead of local TTS
//   node whatif.js list                    all fighters + ids
//   node whatif.js rank                    the full power ranking
//   node whatif.js check                   verify the scaling is consistent (no A>B>C>A loops)
// =====================================================================
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const CHARS = require('./data/characters.js');
const S = require('./lib/scaling.js');
const { buildSpec } = require('./lib/script.js');
const ROOT = __dirname, OUT = path.join(ROOT, 'out'), SPECS = path.join(ROOT, 'specs'), HIST = path.join(OUT, 'history.json');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SPECS, { recursive: true });

const byId = id => { const c = CHARS.find(c => c.id === id.toLowerCase().replace(/[^a-z]/g, '')); if (!c) { console.error(`Unknown fighter "${id}". Run: node whatif.js list`); process.exit(1); } return c; };
const history = () => fs.existsSync(HIST) ? JSON.parse(fs.readFileSync(HIST, 'utf8')) : [];
const saveHistory = h => fs.writeFileSync(HIST, JSON.stringify(h, null, 2));
const key = (a, b) => [a, b].sort().join('|');

function makeSpec(a, b, record = true) {
  const h = history(); const prev = h.find(x => x.key === key(a.id, b.id));
  const ep = prev ? prev.episode : (h.reduce((m, x) => Math.max(m, x.episode), 0) + 1);
  const spec = buildSpec(a, b, ep);
  fs.writeFileSync(path.join(SPECS, `${spec.id}.json`), JSON.stringify(spec, null, 2));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.js`), `window.SPEC=${JSON.stringify(spec)};`);
  fs.writeFileSync(path.join(SPECS, `latest.js`), `window.SPEC=${JSON.stringify(spec)};`);
  if (!prev && record) { h.push({ key: key(a.id, b.id), id: spec.id, episode: ep, winner: spec.verdictInfo.winner, odds: spec.verdict.odds }); saveHistory(h); }
  return spec;
}

async function render(spec, opts = {}) {
  const fps = opts.fps || 30;
  const { chromium } = require('playwright');
  const base = path.join(OUT, `${String(spec.episode).padStart(3, '0')}-${spec.id}`);
  const audio = base + '.wav', final = base + '.mp4', ndir = path.join(OUT, 'narration', spec.id);
  // 1) narration (Kokoro local TTS, or an ElevenLabs take via --take file) → time-warp so the video waits for the voice
  const take = opts.take ? ['--take', opts.take] : [];
  execFileSync('python3', [path.join(ROOT, 'lib/narrate.py'), path.join(SPECS, `${spec.id}.json`), ndir, ...take], { stdio: 'inherit' });
  spec.timing = JSON.parse(fs.readFileSync(path.join(ndir, 'timing.json'), 'utf8'));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.json`), JSON.stringify(spec, null, 2));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.js`), `window.SPEC=${JSON.stringify(spec)};`);
  // 2) music + SFX + voice mix
  execFileSync('python3', [path.join(ROOT, 'lib/sfx.py'), path.join(SPECS, `${spec.id}.json`), audio, ndir], { stdio: 'inherit' });
  // video frames → ffmpeg
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.addInitScript(`window.SPEC=${JSON.stringify(spec)};`);
  await page.goto('file://' + path.join(ROOT, 'engine.html') + '?render=1');
  await page.evaluate(() => window.ready);
  const dur = await page.evaluate(() => window.DURATION), N = Math.round(dur * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', audio, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const url = await page.evaluate(t => window.renderFrame(t), i / fps);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) process.stdout.write(`\r  ${spec.id}: frame ${i}/${N}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
  await browser.close();
  fs.rmSync(audio, { force: true });
  fs.writeFileSync(base + '.txt', spec.post + '\n');
  console.log(`\r  ✔ ${final}                         `);
  return final;
}

// Pick fresh, watchable random matchups: cross-franchise, not too lopsided most of the time
function randomPairs(n) {
  const done = new Set(history().map(h => h.key)), cands = [];
  for (let i = 0; i < CHARS.length; i++) for (let j = i + 1; j < CHARS.length; j++) {
    const a = CHARS[i], b = CHARS[j]; if (done.has(key(a.id, b.id))) continue;
    const gap = Math.abs(S.baseScore(a) - S.baseScore(b));
    let w = a.franchise === b.franchise ? .4 : 1;
    w *= gap < 6 ? 3 : gap < 15 ? 1.5 : .5;          // favor close fights, keep some stomps
    cands.push({ a, b, w });
  }
  const out = [];
  while (out.length < n && cands.length) {
    const tot = cands.reduce((s, c) => s + c.w, 0); let r = Math.random() * tot, idx = 0;
    while ((r -= cands[idx].w) > 0) idx++;
    const c = cands.splice(idx, 1)[0]; out.push(Math.random() < .5 ? [c.a, c.b] : [c.b, c.a]);
  }
  return out;
}

function check() {
  // With counters capped, verify there are no cycles (A beats B beats C beats A).
  const beats = (x, y) => S.decide(x, y).winner === x.id; let cycles = 0, total = 0;
  for (const a of CHARS) for (const b of CHARS) for (const c of CHARS) {
    if (a === b || b === c || a === c) continue; total++;
    if (beats(a, b) && beats(b, c) && beats(c, a)) { cycles++; if (cycles <= 10) console.log(`cycle: ${a.short} > ${b.short} > ${c.short} > ${a.short}`); }
  }
  // order symmetry
  let asym = 0; for (const a of CHARS) for (const b of CHARS) if (a !== b && S.decide(a, b).winner !== S.decide(b, a).winner) asym++;
  console.log(`${CHARS.length} fighters · ${total} triples checked · ${cycles} cycles · ${asym} order-dependent results`);
  return cycles === 0 && asym === 0;
}

(async () => {
  const args = process.argv.slice(2), noRender = args.includes('--no-render'), pos = args.filter(a => !a.startsWith('--'));
  if (!pos.length || pos[0] === 'help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 10).join('\n')); return; }
  if (pos[0] === 'list') { for (const c of CHARS) console.log(`${c.id.padEnd(14)} ${c.short.padEnd(16)} ${c.franchise.padEnd(18)} ${c.version.join(', ')}`); return; }
  if (pos[0] === 'rank') { CHARS.map(c => [S.baseScore(c), c]).sort((x, y) => y[0] - x[0]).forEach(([s, c], i) => console.log(`${String(i + 1).padStart(2)}. ${c.short.padEnd(16)} ${s.toFixed(1).padStart(5)}  AP ${S.apLabel(c.ap).padEnd(16)} SPD ${S.speedLabel(c.spd).padEnd(22)} (${c.version[0]})`)); return; }
  if (pos[0] === 'check') { process.exit(check() ? 0 : 1); }
  const pairs = pos[0] === 'random' ? randomPairs(parseInt(pos[1] || '1', 10)) : [[byId(pos[0]), byId(pos[1])]];
  for (const [a, b] of pairs) {
    const spec = makeSpec(a, b, !noRender), v = spec.verdictInfo;
    console.log(`#${spec.episode} ${a.short} vs ${b.short} → ${v.winner === a.id ? a.short : b.short} wins ${spec.verdict.odds}${v.cantScratch ? ' (can\'t scratch)' : ''}${v.close ? ' (close)' : ''}`);
    if (!noRender) await render(spec, { take: (args.find(a => a.startsWith('--take=')) || '').slice(7) || null });
  }
})().catch(e => { console.error(e); process.exit(1); });
