#!/usr/bin/env node
// =====================================================================
//  WHAT IF? factory
//   node whatif.js naruto ironman          render one matchup
//   node whatif.js random 5                render 5 new evenly matched matchups (odds 6-7/10, no repeats)
//   node whatif.js naruto ironman --no-render   just write the script/spec (+ preview)
//   node whatif.js naruto ironman --take=vo.mp3  use an ElevenLabs narration take instead of local TTS
//   node whatif.js list                    all fighters + ids
//   node whatif.js rank                    the full power ranking
//   node whatif.js batch pairs.txt          render a list of matchups (one "a b" per line); unchanged videos are skipped
//   node whatif.js check                   verify the scaling is consistent (no A>B>C>A loops)
//   node whatif.js captions                rewrite all caption .txt files (spoiler-free) without re-rendering
// =====================================================================
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const CANON = require('./data/canon.js');
const ATTACKS = require('./data/attacks.js');
const CHARS = ATTACKS.attach(CANON.apply([...require('./data/characters.js'), ...require('./data/characters-2026.js')]));
const S = require('./lib/scaling.js');
S.setRoster(CHARS);
const { buildSpec, FT9 } = require('./lib/script.js'), DIRECTOR = require('./lib/director.js');
const ROOT = __dirname, OUT = path.join(ROOT, 'out'), SPECS = path.join(ROOT, 'specs'), HIST = path.join(OUT, 'history.json');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(SPECS, { recursive: true });

const byId = id => { const c = CHARS.find(c => c.id === id.toLowerCase().replace(/[^a-z]/g, '')); if (!c) { console.error(`Unknown fighter "${id}". Run: node whatif.js list`); process.exit(1); } return c; };
const history = () => fs.existsSync(HIST) ? JSON.parse(fs.readFileSync(HIST, 'utf8')) : [];
const saveHistory = h => fs.writeFileSync(HIST, JSON.stringify(h, null, 2));
const key = (a, b) => [a, b].sort().join('|');
const sameUniverse = (a, b) => a.franchise === b.franchise;   // crossovers only: no Marvel vs Marvel, Naruto vs Naruto, ...

function makeSpec(a, b, record = true) {
  const h = history(); const prev = h.find(x => x.key === key(a.id, b.id));
  let ep = prev ? prev.episode : 1;                 // new matchups take the lowest free episode number
  if (!prev) { const used = new Set(h.map(x => x.episode)); while (used.has(ep)) ep++; }
  // the director avoids the styles of the video before this one
  const pv = h.find(x => x.episode === ep - 1), pf = pv && path.join(SPECS, `${pv.id}.json`), prevChoreo = pf && fs.existsSync(pf) ? JSON.parse(fs.readFileSync(pf, 'utf8')).fight.choreo : null;
  const spec = buildSpec(a, b, ep, prevChoreo);
  fs.writeFileSync(path.join(SPECS, `${spec.id}.json`), JSON.stringify(spec, null, 2));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.js`), `window.SPEC=${JSON.stringify(spec)};`);
  fs.writeFileSync(path.join(SPECS, `latest.js`), `window.SPEC=${JSON.stringify(spec)};`);
  if (!prev && record) { h.push({ key: key(a.id, b.id), id: spec.id, episode: ep, winner: spec.verdictInfo.winner, odds: spec.verdict.odds }); saveHistory(h); }
  return spec;
}

// export check (as claude-shorts validates every clip): playable H.264 1080x1920 at the render fps, audio present and not
// silent, loudness at the -14 LUFS platform level, duration within Shorts/TikTok limits. Throws so a bad file is never sent.
function validateExport(file, fps) {
  const pr = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,profile:format=duration', '-of', 'json', file]).toString());
  const v = pr.streams.find(x => x.codec_type === 'video'), a = pr.streams.find(x => x.codec_type === 'audio'), dur = +pr.format.duration, bad = [];
  if (!v || v.codec_name !== 'h264') bad.push('video is not H.264');
  if (v && (v.width !== 1080 || v.height !== 1920)) bad.push(`size ${v && v.width}x${v && v.height}`);
  if (v && eval(v.r_frame_rate) !== fps) bad.push(`fps ${v.r_frame_rate}`);
  if (!a) bad.push('no audio');
  if (!(dur >= 3 && dur <= 90)) bad.push(`duration ${dur}s`);
  const lo = require('child_process').spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-vn', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const I = +((lo.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop() || 'I: -99 LUFS').match(/-?[\d.]+/)[0];
  if (!(I > -15.5 && I < -12.5)) bad.push(`loudness ${I} LUFS (want -14)`);
  console.log(`  export check: ${v && v.width}x${v && v.height} ${v && v.r_frame_rate}fps ${v && v.profile} · ${dur.toFixed(1)}s · ${I} LUFS ${bad.length ? '✘ ' + bad.join('; ') : '✔'}`);
  if (bad.length) throw new Error('export check failed: ' + bad.join('; '));
}

async function render(spec, opts = {}) {
  const fps = opts.fps || 60;   // 60fps: smoother motion on phones (TikTok plays 60fps uploads)
  const { chromium } = require('playwright');
  const base = path.join(OUT, `${String(spec.episode).padStart(3, '0')}-${spec.id}`);
  const audio = base + '.wav', final = base + '.mp4', ndir = path.join(OUT, 'narration', spec.id);
  // 1) narration (Kokoro local TTS, or an ElevenLabs take via --take file) → time-warp so the video waits for the voice
  const take = opts.take ? ['--take', opts.take] : [];
  execFileSync('python3', [path.join(ROOT, 'lib/narrate.py'), path.join(SPECS, `${spec.id}.json`), ndir, ...take], { stdio: 'inherit' });
  spec.timing = JSON.parse(fs.readFileSync(path.join(ndir, 'timing.json'), 'utf8'));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.json`), JSON.stringify(spec, null, 2));
  fs.writeFileSync(path.join(SPECS, `${spec.id}.js`), `window.SPEC=${JSON.stringify(spec)};`);
  // 2) music + SFX + voice mix runs in the background while the frames render
  const sfx = spawn('python3', [path.join(ROOT, 'lib/sfx.py'), path.join(SPECS, `${spec.id}.json`), audio, ndir], { stdio: 'inherit' });
  const sfxDone = new Promise((r, j) => sfx.on('close', c => c ? j(new Error('sfx ' + c)) : r()));
  // 3) frames: split the timeline across parallel browser workers, each encoding its own segment
  const workers = opts.workers || Math.max(1, Math.min(4, require('os').cpus().length));
  const N = Math.round(spec.timing.total * fps), per = Math.ceil(N / workers), BATCH = 6;
  const browser = await chromium.launch();
  const t0 = Date.now(); let doneFrames = 0; const RECYCLE = 300;
  const segFiles = [];
  const worker = async w => {
    const from = w * per, to = Math.min(N, from + per); if (from >= to) return;
    const seg = `${base}.part${w}.mp4`; segFiles[w] = seg;
    // a fresh page every RECYCLE frames: long-lived WebGL pages build up GPU memory and can crash the renderer
    let ctxB = null, page = null, used = 0;
    const open = async () => { if (ctxB) await ctxB.close(); ctxB = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }); page = await ctxB.newPage();
      await page.addInitScript(`window.SPEC=${JSON.stringify(spec)};`); await page.goto('file://' + path.join(ROOT, 'engine.html') + '?render=1'); await page.evaluate(() => window.ready); used = 0;
      const miss = await page.evaluate(() => ['RIG3D', 'GPU', 'gsap', 'ACTS'].filter(n => !window[n] && !(n === 'GPU' && typeof GPU !== 'undefined' && GPU) && !(n === 'ACTS' && typeof ACTS !== 'undefined')));
      if (miss.length) throw new Error('engine incomplete, missing: ' + miss.join(', ') + ' (run node whatif.js check)'); };
    await open();
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p',   // TikTok/Shorts upload quality (claude-shorts export table)
      '-threads', '1', seg], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = from; i < to; i += BATCH) {
      const ts = []; for (let k = i; k < Math.min(to, i + BATCH); k++) ts.push(k / fps);
      if (used >= RECYCLE) await open();
      let urls; try { urls = await page.evaluate(ts => ts.map(t => window.renderFrame(t)), ts); } catch (e) { await open(); urls = await page.evaluate(ts => ts.map(t => window.renderFrame(t)), ts); }   // one retry on a fresh page after a crash
      used += urls.length;
      for (const url of urls) { const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
      doneFrames += urls.length;
      if (w === 0) process.stdout.write(`\r  ${spec.id}: ${doneFrames}/${N} frames (${((Date.now() - t0) / 1000).toFixed(0)}s)   `);
    }
    ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
    await ctxB.close();
  };
  await Promise.all(Array.from({ length: workers }, (_, w) => worker(w)));
  await browser.close();
  await sfxDone;
  // every spoken word must survive the mix; the video is still written, but the run ends with an error so it gets a listen first
  const vc = require('child_process').spawnSync('python3', [path.join(ROOT, 'lib/voicecheck.py'), ndir, audio], { stdio: 'inherit' }).status;
  if (vc !== 0) { process.exitCode = 1; console.log(`  ⚠ ${spec.id}: ${vc === 1 ? 'some words are lost, listen before posting' : 'the voice check did not run, listen before posting'}`); }
  // 4) join segments (no re-encode) and add the audio
  const list = base + '.parts.txt';
  fs.writeFileSync(list, segFiles.filter(Boolean).map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final]);
  for (const f of [...segFiles.filter(Boolean), list, audio]) fs.rmSync(f, { force: true });
  validateExport(final, fps);
  fs.writeFileSync(base + '.txt', spec.post + '\n');
  fs.writeFileSync(base + '.hash', opts.hash || '');
  console.log(`\r  ✔ ${final}  (${((Date.now() - t0) / 1000).toFixed(0)}s video)                `);
  return final;
}

// Content hash: spec (without timing) + engine + audio code. Unchanged → skip the render.
function renderHash(spec, take) {
  const h = require('crypto').createHash('sha1');
  const { timing, post, ...rest } = spec; h.update(JSON.stringify(rest));   // caption text doesn't change the video
  for (const f of ['engine.html', 'rig3d.js', 'mocap.js', 'rounds.js', 'fx-attacks.js', 'scenes-intro.js', 'data/attacks.js', 'lib/sfx.py', 'lib/narrate.py']) h.update(fs.readFileSync(path.join(ROOT, f)));
  if (take) h.update(fs.readFileSync(take));
  return h.digest('hex');
}
const outBase = spec => path.join(OUT, `${String(spec.episode).padStart(3, '0')}-${spec.id}`);
const writeCaption = spec => fs.writeFileSync(outBase(spec) + '.txt', spec.post + '\n');
function upToDate(spec, hash) {
  const base = path.join(OUT, `${String(spec.episode).padStart(3, '0')}-${spec.id}`);
  return fs.existsSync(base + '.mp4') && fs.existsSync(base + '.hash') && fs.readFileSync(base + '.hash', 'utf8') === hash;
}

// Pick fresh matchups: cross-franchise and evenly matched only (the user wants similar-strength fighters):
// odds 6/10 or 7/10 on the power scale, where the loser can actually hurt the winner; 6/10 fights are picked 3x as often
function randomPairs(n) {
  const done = new Set(history().map(h => h.key)), cands = [];
  for (let i = 0; i < CHARS.length; i++) for (let j = i + 1; j < CHARS.length; j++) {
    const a = CHARS[i], b = CHARS[j]; if (done.has(key(a.id, b.id)) || sameUniverse(a, b)) continue;
    const v = S.decide(a, b); if (v.cantScratch || v.tenths > 7) continue;
    cands.push({ a, b, w: v.tenths === 6 ? 3 : 1 });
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
  const canon = CANON.problems(CHARS); canon.forEach(p => console.log('canon: ' + p)); console.log(`canon: ${canon.length} problems`);
  const atk = ATTACKS.problems(CHARS); atk.forEach(p => console.log('attacks: ' + p)); console.log(`attacks: ${Object.keys(ATTACKS.MOVES).length} fighters · ${Object.keys(ATTACKS.MOVES).length * 3} attack designs · ${atk.length} problems`);
  // hand-written stories: both fighters exist, 4 transformations, 11 fight beats, and every spoken line fits its beat (≈15 chars/s)
  const STORIES = require('./data/stories'); let sp = 0;
  for (const id of Object.keys(STORIES)) {
    const [ia, ib] = id.split('-vs-'), A = CHARS.find(c => c.id === ia), B = CHARS.find(c => c.id === ib), st = STORIES[id];
    if (!A || !B) { console.log(`story ${id}: unknown fighter`); sp++; continue; }
    if (st.pu && st.pu.length !== 4) { console.log(`story ${id}: needs 4 transformation lines`); sp++; }
    if (st.fight && st.fight.length !== 11) { console.log(`story ${id}: needs 11 fight beats`); sp++; }
    const spec = buildSpec(A, B, 1);
    spec.narration.forEach(l => { const need = l.text.length / 15, win = l.end - l.t; if (need > win + .15) { console.log(`story ${id}: "${l.text}" needs ${need.toFixed(1)}s, beat is ${win.toFixed(1)}s`); sp++; } });
  }
  console.log(`stories: ${Object.keys(STORIES).length} hand-written · ${sp} problems`);
  // the director's plans: compile() throws on a move a fighter can't do, a line that doesn't fit, a one-sided or repetitive exchange
  let dp = 0; for (const id of Object.keys(DIRECTOR.DIRECTIONS)) { const [x, y] = id.split('-vs-').map(i => CHARS.find(c => c.id === i)); if (!x || !y) { console.log(`direction ${id}: unknown fighter`); dp++; } else try { buildSpec(x, y, 1); } catch (e) { console.log(e.message); dp++; } }
  let au = 0; CHARS.forEach((x, i) => { const y = CHARS[(i * 7 + 11) % CHARS.length]; if (x === y || sameUniverse(x, y)) return; au++; try { buildSpec(x, y, i); } catch (e) { console.log(e.message); dp++; } });
  console.log(`directions: ${Object.keys(DIRECTOR.DIRECTIONS).length} hand-written, ${au} automatic plans tried · ${dp} problems`); sp += dp;
  return cycles === 0 && asym === 0 && canon.length === 0 && atk.length === 0 && sp === 0;
}

(async () => {
  const args = process.argv.slice(2), noRender = args.includes('--no-render'), pos = args.filter(a => !a.startsWith('--'));
  if (!pos.length || pos[0] === 'help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 12).join('\n')); return; }
  if (pos[0] === 'list') { for (const c of CHARS) console.log(`${c.id.padEnd(14)} ${c.short.padEnd(16)} ${c.franchise.padEnd(18)} ${c.version.join(', ')}`); return; }
  if (pos[0] === 'rank') { CHARS.map(c => [S.baseScore(c), c]).sort((x, y) => y[0] - x[0]).forEach(([s, c], i) => console.log(`${String(i + 1).padStart(2)}. ${c.short.padEnd(16)} ${s.toFixed(1).padStart(5)}  AP ${S.apLabel(c.ap).padEnd(16)} SPD ${S.speedLabel(c.spd).padEnd(22)} (${c.version[0]})`)); return; }
  if (pos[0] === 'check') {   // also syntax-check every browser script: one bad edit silently drops the 3D rig to the 2D fallback
    let ok = true; for (const f of ['rig3d.js', 'mocap.js', 'rounds.js', 'fx-gpu.js', 'fx-kinetic.js', 'fx-attacks.js', 'scenes-intro.js', 'data/acts.js']) { try { execFileSync(process.execPath, ['--check', path.join(__dirname, f)], { stdio: 'pipe' }); } catch (e) { ok = false; console.log('SYNTAX ERROR in ' + f + ':\n' + e.stderr.toString().split('\n').slice(0, 5).join('\n')); } }
    const html = fs.readFileSync(path.join(__dirname, 'engine.html'), 'utf8'), inl = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;\n');
    try { new Function(inl); } catch (e) { ok = false; console.log('SYNTAX ERROR in engine.html inline script: ' + e.message); }
    console.log(ok ? 'scripts: syntax ok' : 'scripts: FAILED'); process.exit(check() && ok ? 0 : 1); }
  if (pos[0] === 'captions') {   // rewrite every caption .txt (and re-stamp hashes after a caption-only change) without re-rendering
    for (const h of history()) {
      const [x, y] = h.id.split('-vs-'); const spec = makeSpec(byId(x), byId(y), false);
      if (!fs.existsSync(outBase(spec) + '.mp4')) continue;
      writeCaption(spec); fs.writeFileSync(outBase(spec) + '.hash', renderHash(spec, null));
      console.log(`  ✎ ${path.basename(outBase(spec))}.txt`);
    }
    return;
  }
  if (pos[0] === 'plan') {   // the director's shot list, printed and saved to plans/
    const spec = makeSpec(byId(pos[1]), byId(pos[2]), false), md = DIRECTOR.planText(spec, FT9), dir = path.join(ROOT, 'plans');
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${spec.id}.md`), md); console.log(md); return; }
  const pairs = pos[0] === 'random' ? randomPairs(parseInt(pos[1] || '1', 10))
    : pos[0] === 'batch' ? fs.readFileSync(pos[1], 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(Boolean).map(l => l.split(/\s+/).map(byId))
    : [[byId(pos[0]), byId(pos[1])]];
  const bad = pairs.filter(([a, b]) => sameUniverse(a, b));
  if (bad.length) { console.error(`Same-universe fights are off (crossovers only): ${bad.map(([a, b]) => `${a.short} vs ${b.short} (${a.franchise})`).join(', ')}`); process.exit(1); }
  const take = (args.find(a => a.startsWith('--take=')) || '').slice(7) || null, force = args.includes('--force');
  const specs = pairs.map(([a, b]) => {
    const spec = makeSpec(a, b, !noRender), v = spec.verdictInfo;
    console.log(`#${spec.episode} ${a.short} vs ${b.short} → ${v.winner === a.id ? a.short : b.short} wins ${spec.verdict.odds}${v.cantScratch ? ' (can\'t scratch)' : ''}${v.close ? ' (close)' : ''} [${spec.fight.style}${spec.fight.clash ? ', ' + spec.fight.clash.type + ' clash' : ''}]`);
    return spec;
  });
  if (noRender) return;
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i], hash = renderHash(spec, take);
    if (!force && upToDate(spec, hash)) { writeCaption(spec); console.log(`  = ${spec.id} unchanged, skipped (use --force to re-render)`); continue; }
    // warm the narration cache for the next video while this one renders
    const nx = specs[i + 1]; if (nx && !take) spawn('python3', [path.join(ROOT, 'lib/narrate.py'), path.join(SPECS, `${nx.id}.json`), path.join(OUT, 'narration', nx.id)], { stdio: 'ignore' });
    await render(spec, { take, hash });
  }
})().catch(e => { console.error(e); process.exit(1); });
