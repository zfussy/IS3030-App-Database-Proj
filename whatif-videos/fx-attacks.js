// =====================================================================
//  ATTACK FX STUDIO: one renderer per attack form (data/attacks.js design records).
//  Loaded by engine.html after its main script; uses the engine's globals (ctx, glow, rnd, lerp, ...).
//
//  designFX(m, p0, p1, k, t, sc)   draws move m travelling from screen point p0 (attacker) to p1 (target)
//                                  at progress k (0 → 1 over the attack window); true if drawn, false → legacy kind FX.
//  designUlt(m, p0, p1, lt, gt, sc) the winner's ultimate, fight-local time lt: charge 13.5–17.3, release 17.3–18.1.
//  chargeOrb(x, y, k, col, t, s, rim)  charge-up at the hand (converging streaks, layered ball, shafts, crackle).
//  megaBeam(x0, y0, x1, y1, w, col, t, o)  the hero beam (Kamehameha / Final Flash / Unibeam / Mugetsu).
//
//  LOOK: sakuga effects are DRAWN SHAPES, not gradients: 3–4 flat cel tones (saturated edge → light mid → white-hot
//  core), hard boiling outlines that change on twos (12 drawings/s), sharp swept teeth, anticipation → release →
//  follow-through. Light comes from opaque tones; the engine's satsuei pass adds bloom, so only one soft glow per FX.
//  Every frame is a pure function of its inputs (rnd() hash noise, no Math.random, no state between frames).
// =====================================================================

// ---------- colour ----------
function hx6(c) {
  if (!c) return '#ffffff'; if (c[0] === '#') return c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c.slice(0, 7);
  const n = c.match(/[\d.]+/g); return n ? '#' + n.slice(0, 3).map(v => Math.round(+v).toString(16).padStart(2, '0')).join('') : '#ffffff';
}
const rgbOf = c => { const n = parseInt(hx6(c).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const A = rgbOf(a), B = rgbOf(b); return toHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); };
const rgba = (c, a) => { const [r, g, b] = rgbOf(c); return `rgba(${r},${g},${b},${a})`; };
function hslOf(c) { let [r, g, b] = rgbOf(c).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; }
function fromHsl(h, s, l) { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return toHex(f(0) * 255, f(8) * 255, f(4) * 255); }
const vivid = (c, l = .5, s = .95) => { const [h, S] = hslOf(c); return S < .08 ? mix('#9fc2ff', '#ffffff', l - .3) : fromHsl(h, Math.max(S, s), l); };
const lite = (c, k = .45) => mix(hx6(c), '#ffffff', k);
// shadow tone: darker, saturated, hue-shifted (cyan → blue, red → crimson, yellow → orange) like a cel painter would
function shadeOf(c, l = .32) { const [h, S] = hslOf(c); if (S < .08) return '#5a6fa8'; let tgt = h > .04 && h < .22 ? .02 : .72, dh = tgt - h; if (dh > .5) dh -= 1; if (dh < -.5) dh += 1; return fromHsl((h + Math.sign(dh) * Math.min(.06, Math.abs(dh)) + 1) % 1, Math.max(S, .95), l); }
// cel palette: edge (saturated), mid (the move's own colour, lifted), core (white-hot). Black energy: rim edge, black body.
function pal(col, rim) {
  col = hx6(col); const [cr, cg, cb] = rgbOf(col), lum = .3 * cr + .59 * cg + .11 * cb; if (!isDark(col) && lum < 85 && !rim) { rim = vivid(col, .62); col = mix(col, '#000000', .8); }
  const dark = isDark(col);
  if (dark) { const r = hx6(rim || '#ff2b4b'); return { dark, col, edge: vivid(r, .45), mid: '#0b0610', core: '#000000', line: mix(r, '#ffffff', .35), glow: vivid(r, .5), ink: '#000000' }; }
  return { dark, col, edge: vivid(col, .5), deep: shadeOf(col, .34), mid: lite(col, .2), core: '#ffffff', line: '#ffffff', glow: vivid(col, .55), ink: vivid(col, .18) };
}

// ---------- shape helpers ----------
const sm = x => x * x * (3 - 2 * x);
const vn = x => { const i = Math.floor(x), f = x - i; return (lerp(rnd(i), rnd(i + 1), sm(f)) * 2 - 1); };   // smooth value noise −1…1
const TW = t => Math.floor(t * 12);           // "on twos": hand-drawn shapes hold for 1/12 s
const TH = t => Math.floor(t * 8);            // "on threes"
function polyPath(P, close = true) { ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); if (close) ctx.closePath(); }
// boiling blob outline as a sub-path (union many of these in one fill for merged cel shapes). lick = direction the
// outline is dragged (flame tongues, swept energy), amp = how far.
function blobSub(x, y, r, seed, tq, lx = 0, ly = 0, lick = 0, n = 12, wob = .14, sharp = false) {
  const pts = [], tip = [];
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + seed, ca = Math.cos(a), sa = Math.sin(a); let rr = r * (1 + wob * vn(seed * 3.1 + i * .9 + tq * .83));
    const d = ca * lx + sa * ly; if (d > 0 && lick) { const ex = r * lick * d * d * d * (i % 2 ? 1 : .35) * (.55 + .9 * rnd(seed * 7 + i + tq * 3)); rr += ex; tip.push(sharp && i % 2 && ex > r * .25); } else tip.push(false); pts.push([x + ca * rr, y + sa * rr]); }
  const m0 = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2]; ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (tip[i]) { ctx.lineTo(p[0], p[1]); ctx.lineTo(mx, my); } else ctx.quadraticCurveTo(p[0], p[1], mx, my); }
  ctx.closePath();
}
function disc(x, y, r, fill) { if (r <= 0) return; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }
function softGlow(x, y, r, col, a = .6) { if (r <= 0 || a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a; const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(col, .9)); g.addColorStop(.3, rgba(col, .45)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); ctx.restore(); }
// jagged lightning path by midpoint displacement (deterministic per seed)
function jagPts(x0, y0, x1, y1, seed, rough = .2, depth = 5) {
  let P = [[x0, y0], [x1, y1]], amp = Math.hypot(x1 - x0, y1 - y0) * rough;
  for (let d = 0; d < depth; d++) { const N = [P[0]];
    for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, o = (rnd(seed * 31.7 + d * 97.1 + i * 13.3) - .5) * amp;
      N.push([(ax + bx) / 2 - dy / l * o, (ay + by) / 2 + dx / l * o], [bx, by]); }
    P = N; amp *= .52; }
  return P;
}
// a lightning bolt with forks: outer haze, saturated body, white-hot core (black bolts: rim body, black core)
function jagBolt(x0, y0, x1, y1, col, seed, w = 6, o = {}) {
  const P = o.pal || pal(col, o.rim), main = jagPts(x0, y0, x1, y1, seed, o.rough || .2, o.depth || 5), L = Math.hypot(x1 - x0, y1 - y0), forks = [];
  const nf = o.forks == null ? 3 : o.forks;
  for (let f = 0; f < nf; f++) { const at = 3 + Math.floor(rnd(seed * 5 + f) * (main.length - 6)); if (at <= 0 || at >= main.length - 1) continue; const [bx, by] = main[at], a = Math.atan2(y1 - y0, x1 - x0) + (rnd(seed + f * 3.3) - .5) * 1.9, fl = L * (.12 + .22 * rnd(seed + f * 7.7));
    forks.push(jagPts(bx, by, bx + Math.cos(a) * fl, by + Math.sin(a) * fl, seed * 3 + f, .3, 3)); }
  ctx.save(); ctx.lineJoin = 'bevel'; ctx.lineCap = 'round'; ctx.globalCompositeOperation = P.dark ? 'source-over' : 'lighter';
  const stroke = (pts, lw, c, a = 1) => { ctx.globalAlpha = a; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); polyPath(pts, false); ctx.stroke(); };
  if (!P.dark) { stroke(main, w * 3.4, P.glow, .22); forks.forEach(F => stroke(F, w * 1.8, P.glow, .18)); }
  stroke(main, w * 1.35, P.edge); forks.forEach(F => stroke(F, w * .7, P.edge));
  stroke(main, w * .5, P.dark ? '#000' : '#ffffff'); forks.forEach(F => stroke(F, w * .26, P.dark ? '#000' : '#ffffff'));
  ctx.restore(); return main;
}
// tumbling rock chip: dark body, lit facet, ink outline, coloured rim light
function rock(x, y, r, rot, seed, rimCol) {
  if (r < 1) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const n = 6 + Math.floor(rnd(seed) * 3), P = [];
  for (let j = 0; j < n; j++) { const a = j / n * 6.2832, rr = r * (.7 + .35 * rnd(seed * 7 + j)); P.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  ctx.fillStyle = '#2e2622'; ctx.beginPath(); polyPath(P); ctx.fill();
  ctx.fillStyle = '#5b4c42'; ctx.beginPath(); ctx.moveTo(0, 0); for (let j = Math.floor(n * .5); j <= n; j++) ctx.lineTo(P[j % n][0] * .92, P[j % n][1] * .92); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * .14); ctx.beginPath(); polyPath(P); ctx.stroke();
  if (rimCol) { ctx.strokeStyle = rimCol; ctx.lineWidth = Math.max(1.5, r * .16); ctx.beginPath(); for (let j = 0; j <= Math.floor(n / 3); j++) (j ? ctx.lineTo : ctx.moveTo).call(ctx, P[j][0], P[j][1]); ctx.stroke(); }
  ctx.restore();
}
// anime impact: hard white starburst → layered dome with boiling edge → flattened shock ring → debris + smoke
function blastFX(x, y, k, R, col, seed = 0, o = {}) {
  if (k <= 0 || k >= 1) return; const P = o.pal || pal(col, o.rim), tq = TW(k * 3 + seed), e = eOut(k);
  ctx.save();
  if (!P.dark) softGlow(x, y, R * 2.6 * (1 - k * .5), P.glow, .8 * (1 - k));
  // smoke billows (behind the dome), two tones; they break up by shrinking, not by fading
  if (k > .25) { const sk = (k - .25) / .75, sh = 1 - clamp((sk - .5) / .5); ctx.globalAlpha = .92;
    for (const [c, sc, dy] of [['#2a2230', 1, 0], ['#4a3f4e', .7, -.2]]) { ctx.fillStyle = c; ctx.beginPath();
      for (let i = 0; i < 9; i++) { const a = rnd(i + seed * 3) * 6.2832, d = R * (.55 + .5 * rnd(i + seed + 2)) * (.6 + .6 * sk), rr = R * (.32 + .2 * rnd(i + 9)) * (.7 + .7 * sk) * sc * sh * (.4 + .6 * rnd(i + seed + 11 + sk)); if (rr < 2) continue;
        blobSub(x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - R * .5 * sk + dy * R * sh, rr, i + seed, tq, 0, -1, .3, 10, .18); }
      ctx.fill(); } ctx.globalAlpha = 1; }
  // dome: edge → mid → core; a hole opens from the inside so the shell thins out and breaks (cel dissipation)
  const r = R * (.35 + .75 * e), hole = clamp((k - .16) / .5);
  const shell = (c, rr, hk, s2, lick) => { if (hk >= 1 || rr < 1) return; ctx.globalAlpha = 1 - clamp((hk - .7) / .3); ctx.fillStyle = c; ctx.beginPath(); blobSub(x, y, rr, seed + s2, tq, 0, -1, lick, 16, .1);
    if (hk > 0) blobSub(x + (rnd(seed + s2) - .5) * rr * .12, y - rr * .06, rr * Math.min(1.1, hk * 1.05), seed + s2 + 9, tq, 0, 1, .3, 12, .14); ctx.fill('evenodd'); ctx.globalAlpha = 1; };
  shell(P.edge, r, hole, 0, .25); shell(P.mid, r * .82, Math.min(1, hole * 1.3), 1, .2); if (!P.dark) shell('#ffffff', r * .62, Math.min(1, hole * 1.8 + .05), 2, 0);
  // first frames: spiky star (impact-frame shape)
  if (k < .14) { const s = eOut(k / .14), rr = R * 1.5 * s; ctx.fillStyle = P.dark ? '#000' : '#ffffff'; ctx.beginPath();
    for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832 + seed, q = i % 2 ? .28 : (.75 + .5 * rnd(i + seed)); ctx.lineTo(x + Math.cos(a) * rr * q, y + Math.sin(a) * rr * q * .8); } ctx.closePath(); ctx.fill();
    if (P.dark) { ctx.strokeStyle = P.edge; ctx.lineWidth = 4; ctx.stroke(); } }
  // shock rings flattened to the ground plane
  ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = .85 * (1 - k); ctx.lineWidth = R * .05 * (1 - k) + 1.5; ctx.beginPath(); ctx.ellipse(x, y + R * .25, R * (.6 + 2 * e), R * (.16 + .5 * e), 0, 0, 6.2832); ctx.stroke();
  ctx.strokeStyle = P.edge; ctx.lineWidth = R * .03 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(x, y + R * .25, R * (.4 + 1.4 * e), R * (.11 + .36 * e), 0, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
  // radial speed spikes
  ctx.globalCompositeOperation = P.dark ? 'source-over' : 'lighter'; ctx.fillStyle = P.dark ? P.edge : '#ffffff';
  if (k < .5) for (let i = 0; i < 18; i++) { const a = rnd(i * 3 + seed) * 6.2832, r0 = R * (.6 + 1.6 * e), r1 = r0 + R * (.5 + rnd(i + seed) * .9) * (1 - k * 2), wd = .03 + .03 * rnd(i + 5);
    ctx.globalAlpha = 1 - k * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a - wd) * r0, y + Math.sin(a - wd) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); ctx.lineTo(x + Math.cos(a + wd) * r0, y + Math.sin(a + wd) * r0); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // debris: rock chips on ballistic arcs
  for (let i = 0; i < (o.debris == null ? 12 : o.debris); i++) { const a = -Math.PI * (.08 + .84 * rnd(i + seed + 40)), v = R * (2.2 + 3 * rnd(i + seed + 41)), px = x + Math.cos(a) * v * e, py = y + Math.sin(a) * v * e + R * 4 * k * k;
    rock(px, py, R * (.06 + .08 * rnd(i + 43)) * (1 - k * .3), k * 9 * (rnd(i + 44) - .5) + i, i + seed, i % 3 ? null : P.edge); }
  if (typeof sparkShower === 'function') sparkShower(x, y, k, P.dark ? P.edge : P.glow, Math.min(2.5, R / 120), seed * 7);
  ctx.restore();
}
// small staggered hit pop (ki blast, missile): star → ring → puff
function popFX(x, y, k, r, P, seed) {
  if (k <= 0 || k >= 1) return; const e = eOut(k), tq = TW(k * 2 + seed); ctx.save();
  // smoke puff behind (opaque, two tones, shrinks away)
  if (k > .15) { const q = (k - .15) / .85, sh = Math.pow(1 - q, .7); for (const [c, sc2, dy] of [['#3a3242', 1, 0], ['#5a5064', .65, -.25]]) { ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 4; i++) blobSub(x + (rnd(i + seed) - .5) * r * 1.8 * e, y - r * 1.2 * q + (rnd(i + seed + 1) - .5) * r + dy * r, r * (.55 + .35 * rnd(i + seed + 2)) * (.7 + .6 * q) * sh * sc2, i + seed, tq, 0, -1, .3, 9); ctx.fill(); } }
  if (k < .45) { const s = 1 - k / .45, R = r * (1 + 1.2 * e);
    ctx.fillStyle = P.edge; ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + seed, q = i % 2 ? .4 : (.8 + .5 * rnd(i + seed)); ctx.lineTo(x + Math.cos(a) * R * 1.5 * q, y + Math.sin(a) * R * 1.5 * q); } ctx.closePath(); ctx.globalAlpha = Math.min(1, s * 1.6); ctx.fill();
    ctx.fillStyle = P.dark ? '#000' : '#ffffff'; ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + seed + .2, q = i % 2 ? .45 : .9; ctx.lineTo(x + Math.cos(a) * R * q, y + Math.sin(a) * R * q); } ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = .8 * (1 - k); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * .1 * (1 - k) + 1; ctx.beginPath(); ctx.arc(x, y, r * (1 + 2.4 * e), 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
  if (typeof sparkShower === 'function') sparkShower(x, y, k, P.glow, .5, seed * 13);
  ctx.restore();
}
// ---------- CHARGE: converging streaks, layered boiling ball, spinning rings, light shafts, crackle ----------
function chargeOrb(x, y, k, col, t, s = 1, rim) {
  if (k <= 0) return; const P = pal(col, rim), tq = TW(t), kk = Math.min(1, k), fl = tq % 2;
  ctx.save(); ctx.lineCap = 'round';
  const r = (16 + 92 * kk) * s * (1 + .07 * Math.sin(t * 38) + .05 * fl);
  // light shafts (rotating wedges) once it's really building
  if (kk > .35 && !P.dark) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(P.glow, .16 * (kk - .35) / .65);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 + t * .6 + rnd(i) * .4, wd = .05 + .06 * rnd(i + 3), L = r * (4 + 4 * rnd(i + tq * .1)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a - wd) * L, y + Math.sin(a - wd) * L); ctx.lineTo(x + Math.cos(a + wd) * L, y + Math.sin(a + wd) * L); ctx.fill(); } }
  // converging streaks: accelerate inward (eIn), long while fast, short as they arrive
  ctx.globalCompositeOperation = P.dark ? 'source-over' : 'lighter';
  for (let i = 0; i < 44; i++) { const ph = (t * (.7 + .5 * rnd(i)) + rnd(i + 1)) % 1, a = rnd(i + 2) * 6.2832, d0 = (560 * (1 - eIn(ph)) + r * .9) * s * (.6 + .4 * kk), l = (30 + 160 * (1 - ph) * ph * 3) * s;
    ctx.globalAlpha = Math.min(1, ph * 2.2) * kk; ctx.strokeStyle = i % 4 === 0 ? '#ffffff' : P.dark ? P.edge : P.edge; ctx.lineWidth = (2 + 4 * rnd(i + 4)) * s * (i % 4 ? 1 : .7);
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0); ctx.lineTo(x + Math.cos(a) * (d0 + l), y + Math.sin(a) * (d0 + l)); ctx.stroke(); }
  // pulled-in sparks (dots)
  for (let i = 0; i < 26; i++) { const ph = (t * (1.1 + .6 * rnd(i + 50)) + rnd(i + 51)) % 1, a = rnd(i + 52) * 6.2832 + ph * 1.5, d = (380 * (1 - ph) + r) * s * (.5 + .5 * kk), z = (3 + 4 * rnd(i + 53)) * s;
    ctx.globalAlpha = kk * ph; ctx.fillStyle = i % 2 ? '#ffffff' : P.glow; ctx.fillRect(x + Math.cos(a) * d - z / 2, y + Math.sin(a) * d - z / 2, z, z); }
  ctx.globalAlpha = 1;
  if (!P.dark) softGlow(x, y, r * 3.2, P.glow, .75 * kk);
  else { ctx.globalCompositeOperation = 'lighter'; softGlow(x, y, r * 2.6, P.edge, .5 * kk); }
  ctx.globalCompositeOperation = 'source-over';
  // the ball: boiling edge, mid tone, white-hot core (black energy: rim edge, black body, hot inner line)
  ctx.fillStyle = P.edge; ctx.beginPath(); blobSub(x, y, r, 1, tq, 0, 0, 0, 14, .12); ctx.fill();
  ctx.fillStyle = P.mid; ctx.beginPath(); blobSub(x, y, r * .8, 2, tq, 0, 0, 0, 12, .1); ctx.fill();
  if (P.dark) { ctx.strokeStyle = P.line; ctx.lineWidth = 3 * s; ctx.beginPath(); blobSub(x, y, r * .55, 3, tq, 0, 0, 0, 10, .15); ctx.stroke(); }
  else { disc(x, y, r * .56, '#ffffff'); }
  // swirl arcs inside the ball
  ctx.strokeStyle = P.dark ? P.line : '#ffffff'; ctx.lineWidth = Math.max(2, r * .07);
  for (let i = 0; i < 3; i++) { const a0 = t * (9 + i * 2) + i * 2.1; ctx.beginPath(); ctx.arc(x, y, r * (.62 + .1 * i), a0, a0 + 1.3); ctx.stroke(); }
  // two orbit rings (front halves bright)
  ctx.lineWidth = Math.max(2, 4 * s); for (let i = 0; i < 2; i++) { const rot = t * (i ? -2.6 : 3.4) + i * 1.3; ctx.globalAlpha = .9 * kk; ctx.strokeStyle = i ? P.edge : '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, y, r * (1.55 + .2 * i), r * .36, rot, 0, Math.PI); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // crackle: short bolts leaping off the surface, redrawn on twos
  if (kk > .3) for (let i = 0; i < 3; i++) { if (rnd(tq * 3 + i) < .3) continue; const a = rnd(tq * 7 + i) * 6.2832, d = r * (1.4 + rnd(tq + i * 3) * 1.1);
    jagBolt(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8, x + Math.cos(a + .4) * d, y + Math.sin(a + .4) * d, col, tq * 5 + i, 2.6 * s, { pal: P, forks: 1, depth: 3, rough: .35 }); }
  ctx.restore();
}

// ---------- MEGA BEAM ----------
// layered tube: aura glow, swept-teeth saturated sheath, light mid band, white-hot core, helix ribbons, travelling
// shock rings, inner speed streaks, crawling lightning, blown debris, muzzle flare and a boiling bulb head.
// o: { rim, head (bool), hit (0…1 contact splash), seed, debris (bool), lite (bool: thin beams) }
function megaBeam(x0, y0, x1, y1, w, col, t, o = {}) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 2 || w < 1) return;
  const P = o.pal || pal(col, o.rim), tq = TW(t), tt = tq / 12, seed = o.seed || 0, thin = w < 22;
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(dy, dx)); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const pulse = 1 + .05 * Math.sin(t * 52) + .035 * (tq % 2);
  const prof = x => w * (.55 + .45 * sm(clamp(x / (w * 2.6)))) * pulse;
  const N = Math.max(10, Math.min(80, Math.ceil(L / 18)));
  // aura: one soft perpendicular falloff
  ctx.globalCompositeOperation = 'lighter';
  softGlow(0, 0, w * 3, P.glow, P.dark ? .35 : .6); softGlow(L, 0, w * 3.4, P.glow, P.dark ? .35 : .7);
  ctx.globalCompositeOperation = 'source-over';
  // band polygon: swept teeth (tips trail back toward the muzzle and crawl forward), boiling on twos, bulb cap at the head
  const band = (sc, amp, per, spd, ph) => {
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) { const x = L * i / N, p = prof(x) * sc;
      const q1 = x / (w * per) - tt * spd + ph, q2 = x / (w * per) - tt * spd + ph + .5, s1 = 1 - (q1 - Math.floor(q1)), s2 = 1 - (q2 - Math.floor(q2));
      top.push([x, -p * (1 + amp * s1 * s1 * (.35 + 1.1 * rnd(Math.floor(q1) * 1.7 + ph)) + .07 * vn(x / (w * 1.1) + tq * .61 + ph))]); bot.push([x, p * (1 + amp * s2 * s2 * (.35 + 1.1 * rnd(Math.floor(q2) * 2.3 + ph + 5)) + .07 * vn(x / (w * 1.1) + tq * .61 + ph + 9))]); }
    ctx.beginPath(); ctx.moveTo(0, 0); top.forEach(p => ctx.lineTo(p[0], p[1]));
    const hr = prof(L) * sc * (1 + amp * .4); ctx.arc(L, 0, hr, -Math.PI / 2, Math.PI / 2); for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]); ctx.closePath();
  };
  if (!thin) { ctx.fillStyle = P.dark ? '#000' : P.deep; band(1.1, .42, 1.1, 8, seed); ctx.fill(); }
  ctx.fillStyle = P.edge; band(thin ? 1 : .9, thin ? .08 : .3, .85, 10, seed + 1.7); ctx.fill();
  if (!P.dark && !thin) { ctx.save(); band(.9, .3, .85, 10, seed + 1.7); ctx.clip(); ctx.fillStyle = P.deep; ctx.globalAlpha = .6; ctx.fillRect(0, prof(L) * .5, L + w * 2, w * 2); ctx.restore(); } // lower shadow tone
  ctx.fillStyle = P.dark ? P.mid : P.col; band(.62, thin ? .04 : .18, .7, 12, seed + 3.3); ctx.fill();
  ctx.fillStyle = P.dark ? '#000' : P.core; band(.34, thin ? .02 : .09, .55, 15, seed + 6.1); ctx.fill();
  if (P.dark) { ctx.strokeStyle = P.line; ctx.lineWidth = Math.max(2, w * .06); ctx.beginPath(); for (let i = 0; i <= N; i++) { const x = L * i / N; ctx.lineTo(x, vn(x / (w * .8) + tq * .7) * w * .12); } ctx.stroke(); }
  if (!thin) {
    // inner speed streaks
    ctx.globalCompositeOperation = P.dark ? 'source-over' : 'lighter'; ctx.fillStyle = P.dark ? rgba(P.line, .8) : 'rgba(255,255,255,.85)';
    for (let i = 0; i < 22; i++) { const sp = 2600 + 1400 * rnd(i + 3), len = w * (.8 + 1.6 * rnd(i + 4)), xx = ((rnd(i) * L + t * sp) % (L + len)) - len, yy = (rnd(i + 1) - .5) * prof(Math.max(0, xx)) * 1.3, th = 2 + 3 * rnd(i + 2);
      ctx.fillRect(xx, yy - th / 2, len, th); }
    ctx.globalCompositeOperation = 'source-over';
    // helix ribbons: front halves only, thicker toward the viewer
    const per = w * 4.2; for (let s = 0; s < 2; s++) { ctx.strokeStyle = P.dark ? P.edge : P.edge;
      for (let i = 0; i < N; i++) { const xa = L * i / N, xb = L * (i + 1) / N, pa = xa / per * 6.2832 - t * 20 + s * Math.PI, pb = xb / per * 6.2832 - t * 20 + s * Math.PI, c = Math.cos((pa + pb) / 2);
        if (c <= .05) continue; ctx.globalAlpha = Math.min(1, c * 1.6); ctx.lineWidth = w * .07 * c + 1; ctx.beginPath(); ctx.moveTo(xa, Math.sin(pa) * prof(xa) * 1.12); ctx.lineTo(xb, Math.sin(pb) * prof(xb) * 1.12); ctx.stroke(); } }
    ctx.globalAlpha = 1;
    // travelling shock rings
    for (let i = 0; i < 4; i++) { const f = (t * 1.7 + i / 4 + seed * .1) % 1, x = f * L, ry = prof(x) * (1.15 + .5 * f); if (x > L - ry * .3) continue; ctx.globalAlpha = (1 - f) * .95;
      ctx.strokeStyle = P.dark ? P.edge : P.deep; ctx.lineWidth = Math.max(3, w * .1 * (1 - f * .5)); ctx.beginPath(); ctx.ellipse(x, 0, ry * .2, ry, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, w * .035); ctx.beginPath(); ctx.ellipse(x + w * .05, 0, ry * .2, ry * .92, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // crawling lightning off the sheath
    for (let i = 0; i < 4; i++) { if (rnd(tq * 5 + i + seed) < .35) continue; const xs = L * (.08 + .84 * rnd(tq * 3 + i)), sd = rnd(tq + i * 7) > .5 ? 1 : -1, ys = sd * prof(xs) * .95;
      jagBolt(xs, ys, xs + w * (rnd(tq + i) * 2.4 - .6), ys + sd * w * (.9 + 1.6 * rnd(tq * 2 + i)), col, tq * 11 + i, Math.max(2.5, w * .06), { pal: P, forks: 2, depth: 3, rough: .45 }); }
    // energy flecks and rock debris blown along the beam
    ctx.globalCompositeOperation = P.dark ? 'source-over' : 'lighter';
    for (let i = 0; i < 26; i++) { const sp = 900 + 1500 * rnd(i + 20), xx = (rnd(i + 21) * L + t * sp) % L, sd = i % 2 ? 1 : -1, yy = sd * (prof(xx) * 1.15 + w * 1.4 * rnd(i + 22) * rnd(i + 23)), ln = 10 + 40 * rnd(i + 24);
      ctx.fillStyle = i % 3 ? P.glow : '#ffffff'; ctx.globalAlpha = .85; ctx.fillRect(xx, yy, ln, 2 + 3 * rnd(i + 25)); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (o.debris !== false) for (let i = 0; i < 12; i++) { const sp = 500 + 900 * rnd(i + 60), xx = (rnd(i + 61) * L + t * sp) % L, sd = i % 2 ? 1 : -1, yy = sd * (prof(xx) * (1.25 + 1.1 * rnd(i + 62))) - (t * 200 * rnd(i + 63)) % (w * .8);
      rock(xx, yy, w * (.07 + .1 * rnd(i + 64)), t * (4 + 6 * rnd(i + 65)) + i, i + 7, P.edge); }
  }
  // muzzle flare: boiling burst + radial spikes
  { const mr = prof(0) * (thin ? 1.3 : 1.55);
    if (!thin) { ctx.fillStyle = P.dark ? P.edge : '#ffffff'; ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + tq * .37, q = i % 2 ? .45 : 1 + .4 * rnd(i + tq); ctx.lineTo(Math.cos(a) * mr * 1.25 * q, Math.sin(a) * mr * 1.25 * q); } ctx.closePath(); ctx.globalAlpha = .9; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = P.dark ? P.edge : P.deep; ctx.beginPath(); blobSub(0, 0, mr, seed + 4, tq, 0, 0, 0, 12, .14); ctx.fill();
    ctx.fillStyle = P.edge; ctx.beginPath(); blobSub(0, 0, mr * .84, seed + 4.5, tq, 0, 0, 0, 12, .12); ctx.fill();
    if (P.dark) { ctx.fillStyle = '#05020a'; ctx.beginPath(); blobSub(0, 0, mr * .78, seed + 5, tq, 0, 0, 0, 12, .14); ctx.fill(); }
    else { ctx.fillStyle = P.col; ctx.beginPath(); blobSub(0, 0, mr * .64, seed + 5, tq, 0, 0, 0, 12, .1); ctx.fill(); disc(0, 0, mr * .4, '#ffffff'); } }
  // head bulb (pushing front) or contact splash
  if (o.head !== false) { const hr = prof(L) * (thin ? 1.15 : 1.22) * (1 + .25 * (o.hit || 0));
    if (!thin) { ctx.fillStyle = P.dark ? '#000' : P.deep; ctx.beginPath(); blobSub(L, 0, hr * 1.08, seed + 6, tq, 1, 0, .5, 16, .14); ctx.fill(); }
    ctx.fillStyle = P.edge; ctx.beginPath(); blobSub(L, 0, hr * .95, seed + 7, tq, 1, 0, .35, 16, .12); ctx.fill();
    if (P.dark) { ctx.fillStyle = '#05020a'; ctx.beginPath(); blobSub(L - hr * .04, 0, hr * .86, seed + 8, tq, 1, 0, .3, 14, .12); ctx.fill(); ctx.strokeStyle = P.line; ctx.lineWidth = Math.max(2, w * .04); ctx.beginPath(); ctx.arc(L, 0, hr * .7, -1.1, 1.1); ctx.stroke(); }
    else { ctx.fillStyle = P.col; ctx.beginPath(); blobSub(L - hr * .06, 0, hr * .7, seed + 8, tq, 1, 0, .2, 14, .1); ctx.fill(); disc(L - hr * .1, 0, hr * .42, '#ffffff'); }
    if (o.hit) { // splash: energy sprays back around the contact point
      ctx.fillStyle = P.dark ? P.edge : '#ffffff';
      for (let i = 0; i < 22; i++) { const a = Math.PI + (i % 2 ? 1 : -1) * (.5 + 1.1 * rnd(i + tq * 3)), r0 = hr * .85, r1 = hr * (1.2 + 1.5 * rnd(i + tq)) * (.6 + .4 * o.hit), wd = .025 + .035 * rnd(i + 2);
        ctx.beginPath(); ctx.moveTo(L + Math.cos(a - wd) * r0, Math.sin(a - wd) * r0); ctx.lineTo(L + Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(L + Math.cos(a + wd) * r0, Math.sin(a + wd) * r0); ctx.fill(); } } }
  ctx.restore();
}

// ---------- energy ball (Rasengan, Red, Big Bang, Tailed Beast Bomb, fireballs) ----------
function energyBall(x, y, r, P, t, seed, o = {}) {
  const tq = TW(t); ctx.save();
  if (!P.dark) softGlow(x, y, r * 2.8, P.glow, .7); else softGlow(x, y, r * 2.2, P.edge, .45);
  ctx.fillStyle = P.edge; ctx.beginPath(); blobSub(x, y, r, seed, tq, o.lx || 0, o.ly || 0, o.lick || 0, 16, .09); ctx.fill();
  ctx.fillStyle = P.mid; ctx.beginPath(); blobSub(x, y, r * .8, seed + 1, tq, o.lx || 0, o.ly || 0, (o.lick || 0) * .6, 14, .08); ctx.fill();
  if (o.swirl) { ctx.strokeStyle = P.dark ? P.line : '#ffffff'; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a0 = t * 16 + i * 1.257; ctx.lineWidth = r * (.05 + .03 * (i % 2)); ctx.beginPath(); for (let j = 0; j <= 12; j++) { const q = j / 12, a = a0 + q * 2.4, rr = r * (.9 - .55 * q); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.stroke(); } }
  if (P.dark) { ctx.strokeStyle = P.line; ctx.lineWidth = Math.max(2, r * .05); ctx.beginPath(); blobSub(x, y, r * .5, seed + 2, tq, 0, 0, 0, 10, .15); ctx.stroke(); }
  else disc(x - r * .08, y - r * .08, r * (o.swirl ? .42 : .52), '#ffffff');
  if (o.rings) { ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { const rot = i * 1.05 + t * (i % 2 ? -3 : 4) * .3, sp = t * (14 + 4 * i);
      ctx.strokeStyle = i === 1 ? P.edge : '#ffffff'; ctx.lineWidth = Math.max(2, r * .06); ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, r * (1.35 + .12 * i), r * .34, 0, sp % 6.2832, sp % 6.2832 + 3.6); ctx.stroke(); ctx.restore(); } }
  ctx.restore();
}
// fire mass: many puffs unioned per cel layer → one merged flame silhouette with hard tone breaks.
// puffs: [{x, y, r, s (seed), u (0 hot … 1 cool)}]; lx, ly = lick direction (flames drag opposite motion + upward)
function fireMass(puffs, t, lx, ly, pal4, o = {}) {
  const tq = TW(t + (o.seed || 0)), ln = Math.hypot(lx, ly) || 1; lx /= ln; ly /= ln;
  const layers = (o.dark ? [[1.12, pal4[0], 1], [.94, pal4[1], 1]] : [[1.1, pal4[4] || pal4[0], 1], [.9, pal4[0], .92], [.7, pal4[1], .62], [.46, pal4[2], .34], [.26, pal4[3], .16]]).slice(0, (o.layers || 4) + 1);
  ctx.save();
  if (o.smoke) { ctx.globalAlpha = o.smoke; for (const [c, sc] of [['#2b2228', 1.05], ['#4c3e44', .78]]) { ctx.fillStyle = c; ctx.beginPath(); for (const p of puffs) if (p.u > .55) blobSub(p.x + lx * p.r * .4, p.y - p.r * .55, p.r * sc * (.7 + .6 * p.u), p.s + 50, tq, lx, ly, .5, 10, .18); ctx.fill(); } ctx.globalAlpha = 1; }
  for (const [sc, c, umax] of layers) { ctx.fillStyle = c; ctx.beginPath(); let any = false;
    for (const p of puffs) { if (p.u > umax && sc < 1) continue; const rr = p.r * sc * (sc < 1 ? (1 - p.u / umax * .5) : 1); if (rr < 1) continue; any = true; blobSub(p.x - lx * p.r * (1 - sc) * .5, p.y - ly * p.r * (1 - sc) * .5, rr, p.s, tq, lx, ly, 1.5, 11, .16, true); }
    if (any) ctx.fill(); }
  ctx.restore();
}
const FIRE = col => { const c = hx6(col); return [vivid(c, .47), mix(vivid(c, .58), '#ffa030', .45), '#ffd84a', '#fffbe8', shadeOf(c, .36)]; };
// a single flame tongue path (pointed, swaying tip), added to the current path
function tongueSub(x, y, w, h, sway) {
  ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 1.15, y - h * .45, x - w * .2 + sway * .5, y - h * .72); ctx.quadraticCurveTo(x + sway * .9, y - h * .9, x + sway, y - h);
  ctx.quadraticCurveTo(x + w * .7 + sway * .3, y - h * .55, x + w, y); ctx.quadraticCurveTo(x, y + w * .7, x - w, y); ctx.closePath();
}
// crescent sliver in local space: convex front at +x, thick middle, needle tips; inner edge carries trailing teeth
function crescentPath(R, span, thick, tq, teeth = .1, seed = 0) {
  const n = 28, out = [], inn = [];
  for (let i = 0; i <= n; i++) { const q = i / n, a = -span + 2 * span * q, c = Math.cos(a), s = Math.sin(a), taper = Math.pow(Math.sin(q * Math.PI), .85);
    out.push([R * c, R * s]); const tooth = teeth * R * Math.pow(1 - ((q * 7 + tq * .37 + seed) % 1), 2) * taper; inn.push([R * c - R * thick * taper - tooth, R * s * (1 - .1 * taper)]); }
  ctx.beginPath(); polyPath(out, false); for (let i = n; i >= 0; i--) ctx.lineTo(inn[i][0], inn[i][1]); ctx.closePath();
}
// ice shard cluster: faceted, two tones + white facet line + ink
function iceShard(x, y, len, wid, ang) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = '#4f9fe6'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .35, -wid); ctx.lineTo(len, 0); ctx.lineTo(len * .35, wid); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b4e4ff'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .35, -wid); ctx.lineTo(len, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(len * .1, 0); ctx.lineTo(len * .9, 0); ctx.stroke();
  ctx.strokeStyle = '#163f7a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .35, -wid); ctx.lineTo(len, 0); ctx.lineTo(len * .35, wid); ctx.closePath(); ctx.stroke();
  ctx.restore();
}
// one cut: tapered sliver along an arc through (cx, cy); grows (smear) → holds → thins to a hairline; returns nothing
function cutArc(cx, cy, R, a, span, th, grow, thin, P, alpha = 1) {
  if (grow <= 0 || alpha <= 0) return; const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2), ox = cx - nx * R, oy = cy - ny * R, a0 = a + Math.PI / 2 - span / 2;
  const sw = span * grow, n = 22, draw = (thk, col, off = 0) => { const out = [], inn = [];
    for (let i = 0; i <= n; i++) { const q = i / n, ang = a0 + sw * q, tp = Math.pow(Math.sin(Math.min(1, q * (1 + (1 - grow) * 2)) * Math.PI), .7), c = Math.cos(ang), s = Math.sin(ang);
      out.push([ox + c * (R + thk * tp + off), oy + s * (R + thk * tp + off)]); inn.push([ox + c * (R - thk * .25 * tp + off), oy + s * (R - thk * .25 * tp + off)]); }
    ctx.fillStyle = col; ctx.beginPath(); polyPath(out, false); for (let i = n; i >= 0; i--) ctx.lineTo(inn[i][0], inn[i][1]); ctx.closePath(); ctx.fill(); };
  ctx.save(); ctx.globalAlpha = alpha;
  if (grow < 1 && !P.dark) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * .35; draw(th * 3.2, P.glow, -th); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha; } // smear
  const k2 = 1 - thin * .85; if (!P.dark) draw(th * 1.75 * k2, P.deep); draw(th * 1.35 * k2, P.edge); draw(th * .6 * k2, P.dark ? P.line : '#ffffff');
  ctx.restore();
}

// =====================================================================
//  designFX: per-form renderers
// =====================================================================
function designFX(m, p0, p1, k, t, sc) {
  const d = m.design, col = hx6(m.color || '#ffffff'), P = pal(col, m.rim), [x0, y0] = p0, [x1, y1] = p1, dx = x1 - x0, dy = y1 - y0, L0 = Math.hypot(dx, dy) || 1, ux = dx / L0, uy = dy / L0, ang = Math.atan2(dy, dx), S = Math.min(2.2, (d.size || 1) * sc), tq = TW(t);
  const name = (m.name || '').toUpperCase(), gy = y1 + 215;
  switch (d.form) {
    // ----- BEAMS: Kamehameha, Final Flash, Unibeam, heat vision, Indra's Arrow, Mugetsu -----
    case 'beam': {
      const n = Math.max(1, d.count || 1), w = (n > 1 ? (m.from === 'eyes' ? 17 : 22) : 44) * S, eyes = m.from === 'eyes';
      if (d.path === 'sky') { const sx = x1 + 80, sy = y1 - 1500, g = eOut(clamp(k / .22)); megaBeam(sx, sy, lerp(sx, x1, g), lerp(sy, y1, g), w * 1.1, col, t, { pal: P, hit: g >= 1 ? 1 : 0 }); if (g >= 1) blastFX(x1, y1 + 40, clamp((k - .22) / .5), 200 * S, col, 3, { pal: P }); return true; }
      const pre = clamp(k / .08), g = eOut(clamp((k - .06) / .26)), ext = o => o;
      if (k < .1 && !eyes) chargeOrb(x0, y0, pre * .6, col, t, .5 * S, m.rim);
      if (g >= 1) { const kk = clamp((k - .32) / .4); if (kk < 1) blastFX(x1, y1, kk, (n > 1 ? 70 : 130) * S, col, 5, { pal: P, debris: n > 1 ? 4 : 12 }); }
      for (let i = 0; i < n; i++) { const off = n > 1 ? (i - (n - 1) / 2) * (eyes ? 14 : 26) * sc : 0, ex = lerp(x0, x1, g), ey = lerp(y0, y1, g);
        if (g > 0) megaBeam(x0 - uy * off, y0 + ux * off, ex - uy * off * .3, ey + ux * off * .3, w / Math.sqrt(n), col, t + i * .37, { pal: P, seed: i * 3, hit: g >= 1 ? 1 : 0, debris: n === 1 }); }
      return true; }
    // ----- LIGHTNING: Force lightning, Chidori spear, Raikiri, Thor, Sith storm -----
    case 'bolt': {
      if (d.path === 'sky') { const g = clamp(k / .1), strobe = rnd(tq * 1.7) > .22 || k < .3; const topY = y1 - 1700;
        if (g > 0 && strobe) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const cg = ctx.createLinearGradient(x1 - 160 * S, 0, x1 + 160 * S, 0); cg.addColorStop(0, rgba(P.glow, 0)); cg.addColorStop(.5, rgba(P.glow, .35)); cg.addColorStop(1, rgba(P.glow, 0)); ctx.fillStyle = cg; ctx.fillRect(x1 - 160 * S, topY, 320 * S, (y1 - topY) * g + 60); ctx.restore();
          for (let i = 0; i < 3; i++) { const sx = x1 + (rnd(i + tq * 3) - .5) * 260 * (i ? 1 : .3), ex = x1 + (i ? (rnd(i + 4 + tq) - .5) * 200 : 0); jagBolt(sx, topY, ex, lerp(topY, y1 + (i ? 60 : 0), g), col, tq * 13 + i, (i ? 5 : 11) * S, { pal: P, forks: i ? 2 : 5, rough: .14 }); } }
        if (g >= 1) { blastFX(x1, y1 + 60, clamp((k - .1) / .55), 190 * S, col, 9, { pal: P }); for (let i = 0; i < 5; i++) if (rnd(tq * 9 + i) > .4) { const a = rnd(tq + i * 3) * 6.2832, r = (90 + 160 * rnd(i + tq)) * S; jagBolt(x1, y1, x1 + Math.cos(a) * r, y1 + Math.sin(a) * r * .7, col, tq * 7 + i, 3 * S, { pal: P, forks: 1, depth: 4 }); } }
        return true; }
      if (d.path === 'ground') { const g = eOut(clamp(k * 1.8)), ex = lerp(x0, x1, g); ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(ex, gy - 30, 110 * S, P.glow, .7); ctx.restore();
        for (let i = 0; i < 3; i++) jagBolt(x0, gy - 8, ex, gy - 10 - 50 * rnd(i + tq), col, tq * 5 + i, (6 - i * 1.5) * S, { pal: P, rough: .12, forks: 2 });
        rock(ex + 20, gy - 40 - 40 * rnd(tq), 14 * S, t * 8, tq, P.edge); if (g >= 1) blastFX(x1, gy - 80, clamp((k - .55) / .45), 120 * S, col, 4, { pal: P }); return true; }
      // straight: a fan of bolts from the hand (or one straight lance for pierce), the target wrapped in arcs
      const pierce = d.impact === 'pierce', g = pierce ? eOut(clamp(k / .16)) : clamp(k / .12), ex = lerp(x0, x1, g), ey = lerp(y0, y1, g);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(x0, y0, 120 * S, P.glow, .9); ctx.restore();
      disc(x0, y0, 26 * S, P.edge); disc(x0, y0, 16 * S, '#ffffff');
      if (pierce) { for (let i = 0; i < 3; i++) jagBolt(x0, y0, ex + (i ? (rnd(i + tq) - .5) * 40 : 0), ey + (i ? (rnd(i + tq + 2) - .5) * 40 : 0), col, tq * 7 + i, (i ? 4 : 10) * S, { pal: P, rough: i ? .12 : .05, forks: i ? 1 : 2 });
        if (k < .5) for (let i = 0; i < 6; i++) { const a = rnd(tq * 4 + i) * 6.2832, r = (60 + 80 * rnd(i + tq)) * S; jagBolt(x0, y0, x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, col, tq * 3 + i, 2.5 * S, { pal: P, forks: 1, depth: 3, rough: .4 }); } }
      else { const nb = d.size > 1.5 ? 6 : 4; for (let i = 0; i < nb; i++) { if (rnd(tq * 3 + i * 5) < .18) continue; const tx = ex + (rnd(i + tq * 2) - .5) * 120 * S * g, ty = ey + (rnd(i * 3 + tq) - .5) * 260 * S * g;
          jagBolt(x0, y0, tx, ty, col, tq * 17 + i, (5 + 2.5 * d.size) * sc * (i ? .7 : 1.15), { pal: P, rough: .22, forks: 3 }); } }
      if (g >= 1) { const kk = clamp((k - .15) / .85); for (let i = 0; i < 6; i++) { if (rnd(tq * 11 + i) < .35) continue; const a0 = rnd(tq * 5 + i) * 6.2832, a1 = a0 + 1 + rnd(i + tq), rx = 70 * sc, ry = 150 * sc;
          jagBolt(x1 + Math.cos(a0) * rx, y1 + Math.sin(a0) * ry, x1 + Math.cos(a1) * rx, y1 + Math.sin(a1) * ry, col, tq * 19 + i, 3.2 * S, { pal: P, forks: 1, depth: 4, rough: .35 }); }
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(x1, y1, 170 * S, P.glow, .8 * (1 - kk * .5)); ctx.restore(); if (kk < .4) popFX(x1, y1, kk / .4, 60 * S, P, 3); }
      return true; }
    // ----- KI VOLLEY: hard-edged orbs with comet tails, staggered hit pops -----
    case 'volley': {
      const n = d.count || 10, pierce = d.impact === 'pierce';
      for (let i = 0; i < n; i++) { const st = i / n * .55, u = (k - st) / .32; if (u <= 0) continue;
        const tx = x1 + (rnd(i + 7) - .5) * 160 * sc, ty = y1 + (rnd(i + 8) - .5) * 260 * sc, sx = x0 + (rnd(i + 9) - .5) * 30, sy = y0 + (rnd(i + 10) - .5) * 30;
        if (u >= 1) { popFX(tx, ty, (u - 1) / .9, 34 * S, P, i); continue; }
        const e = u, bend = (rnd(i) - .5) * 260 * sc * Math.sin(e * Math.PI), px = lerp(sx, tx, e) - uy * bend, py = lerp(sy, ty, e) + ux * bend;
        const vx = (tx - sx) + (-uy) * (rnd(i) - .5) * 260 * sc * Math.PI * Math.cos(e * Math.PI), vy = (ty - sy) + ux * (rnd(i) - .5) * 260 * sc * Math.PI * Math.cos(e * Math.PI), vl = Math.hypot(vx, vy) || 1, bx = -vx / vl, by = -vy / vl;
        if (pierce) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = P.edge; ctx.lineWidth = 9 * sc; ctx.beginPath(); ctx.moveTo(px + bx * 110 * sc, py + by * 110 * sc); ctx.lineTo(px, py); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5 * sc; ctx.stroke(); ctx.restore(); continue; }
        const r = 20 * S, tl = r * 5.5; ctx.save(); ctx.fillStyle = P.edge; ctx.beginPath(); ctx.moveTo(px - by * r, py + bx * r); ctx.lineTo(px + bx * tl, py + by * tl); ctx.lineTo(px + by * r, py - bx * r); ctx.closePath(); ctx.fill();
        ctx.fillStyle = P.mid; ctx.beginPath(); ctx.moveTo(px - by * r * .55, py + bx * r * .55); ctx.lineTo(px + bx * tl * .6, py + by * tl * .6); ctx.lineTo(px + by * r * .55, py - bx * r * .55); ctx.closePath(); ctx.fill(); ctx.restore();
        energyBall(px, py, r, P, t + i, i); }
      return true; }
    // ----- SPHERES: Rasengan, Reversal Red, Big Bang, Tailed Beast Bomb, Hollow Purple, Fire Style: Fireball -----
    case 'sphere': {
      const fire = d.impact === 'burn' || /FIRE/.test(name), purple = /PURPLE/.test(name), form = clamp(k / .18), u = eIn(clamp((k - .16) / .42)), R = (fire ? 60 : 44) * S * (.35 + .65 * eOut(form));
      if (purple && k < .2) { const q = eInOut(clamp(k / .2)), sp = 120 * S * (1 - q); energyBall(x0 - uy * sp, y0 + ux * sp, 30 * S, pal('#ff2b3b'), t, 1, { rings: true }); energyBall(x0 + uy * sp, y0 - ux * sp, 30 * S, pal('#2b6bff'), t, 2, { rings: true });
        if (q > .3) for (let i = 0; i < 3; i++) jagBolt(x0 - uy * sp, y0 + ux * sp, x0 + uy * sp, y0 - ux * sp, '#c070ff', tq * 3 + i, 3 * S, { forks: 1, depth: 4, rough: .3 }); return true; }
      if (u >= 1) { const kk = clamp((k - .58) / .42); if (fire) { blastFX(x1, y1, kk, 170 * S, col, 6, { pal: P }); fireBurst(x1, y1, kk, 150 * S, col, t); } else blastFX(x1, y1, kk, 160 * S, col, 6, { pal: P }); return true; }
      const x = lerp(x0, x1, u), y = lerp(y0, y1, u);
      if (purple && u > 0) { ctx.save(); ctx.lineCap = 'butt'; ctx.strokeStyle = '#120818'; ctx.lineWidth = R * 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); ctx.strokeStyle = P.edge; ctx.lineWidth = R * .2; ctx.globalAlpha = .9;
        ctx.beginPath(); ctx.moveTo(x0 - uy * R * .75, y0 + ux * R * .75); ctx.lineTo(x - uy * R * .75, y + ux * R * .75); ctx.moveTo(x0 + uy * R * .75, y0 - ux * R * .75); ctx.lineTo(x + uy * R * .75, y - ux * R * .75); ctx.stroke(); ctx.restore(); }
      if (fire) { const puffs = []; for (let i = 0; i < 14; i++) { const back = rnd(i) * 2.6 * u, rr = R * (1 - back / 3.2) * (.55 + .45 * rnd(i + 3)); puffs.push({ x: x - ux * back * R + (rnd(i + 1) - .5) * R * .5, y: y - uy * back * R + (rnd(i + 2) - .5) * R * .5, r: rr, s: i, u: back / 2.6 }); }
        puffs.push({ x, y, r: R, s: 99, u: 0 }); ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(x, y, R * 3, '#ff8a2a', .6); ctx.restore(); fireMass(puffs, t, -ux, -uy - .6, FIRE(col), { smoke: .7 }); return true; }
      // afterimage trail
      for (let j = 4; j >= 1; j--) { const uu = Math.max(0, u - j * .05); if (uu <= 0) continue; ctx.save(); ctx.globalAlpha = .18 * (5 - j) / 4; disc(lerp(x0, x1, uu), lerp(y0, y1, uu), R * (1 - j * .12), P.edge); ctx.restore(); }
      energyBall(x, y, R, P, t, 3, { swirl: true, rings: d.impact === 'drill' || /RASEN/.test(name) || !P.dark, lx: -ux, ly: -uy, lick: .25 });
      return true; }
    // ----- RASENSHURIKEN: blue core + four curved wind blades, smeared spin, screaming ring; impact = dome of wind needles -----
    case 'shuriken': {
      const u = eIn(clamp((k - .12) / .46)), R = 36 * S * (.4 + .6 * eOut(clamp(k / .14)));
      if (u >= 1) { const kk = clamp((k - .58) / .42), e = eOut(kk), Rd = 170 * S * (.45 + .7 * e), hole = clamp((kk - .35) / .6); ctx.save();
        softGlow(x1, y1, Rd * 1.8, P.glow, .9 * (1 - kk));
        const sh = (c, rr, hk) => { if (hk >= 1) return; ctx.fillStyle = c; ctx.beginPath(); blobSub(x1, y1, rr, 4, tq, 0, 0, 0, 22, .04); if (hk > 0) blobSub(x1, y1, rr * hk, 6, tq, 0, 0, 0, 16, .08); ctx.fill('evenodd'); };
        sh(P.edge, Rd, hole); sh(P.col, Rd * .9, Math.min(1, hole * 1.2)); sh('#ffffff', Rd * .8, Math.min(1, hole * 1.5));
        ctx.lineCap = 'round'; for (let i = 0; i < 90; i++) { const a = rnd(i + tq * 2) * 6.2832, r0 = Rd * (.15 + .95 * rnd(i * 3 + tq)), l = Rd * (.12 + .3 * rnd(i + 5)); if (r0 < Rd * hole) continue; ctx.strokeStyle = i % 3 ? P.deep : P.edge; ctx.lineWidth = 1.5 + 2.5 * rnd(i + 7);
          ctx.beginPath(); ctx.moveTo(x1 + Math.cos(a) * r0, y1 + Math.sin(a) * r0); ctx.lineTo(x1 + Math.cos(a + .05) * (r0 + l), y1 + Math.sin(a + .05) * (r0 + l)); ctx.stroke(); }
        ctx.restore(); if (kk < .5) blastFX(x1, y1, kk * 1.4, 110 * S, col, 2, { pal: P, debris: 14 }); return true; }
      const x = lerp(x0, x1, u), y = lerp(y0, y1, u), rot = t * 30;
      ctx.save(); ctx.translate(x, y);
      const blade = (a, alpha, fill) => { ctx.save(); ctx.rotate(a); ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(R * .5, -R * .32); ctx.quadraticCurveTo(R * 2.4, -R * 1.1, R * 3.5, R * .1); ctx.quadraticCurveTo(R * 2.2, -R * .1, R * .55, R * .32); ctx.closePath(); ctx.fill(); ctx.restore(); };
      ctx.globalCompositeOperation = 'lighter'; for (let s = 3; s >= 1; s--) for (let i = 0; i < 4; i++) blade(rot - s * .22 + i * Math.PI / 2, .16, P.glow); ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 4; i++) blade(rot + i * Math.PI / 2, 1, P.edge);
      ctx.save(); ctx.scale(.86, .7); for (let i = 0; i < 4; i++) blade(rot + i * Math.PI / 2 + .05, 1, '#ffffff'); ctx.restore();
      ctx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a0 = rot + i * Math.PI / 2 + .15; ctx.strokeStyle = i % 2 ? rgba(P.edge, .8) : 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5 * S; ctx.beginPath(); ctx.arc(0, 0, R * (3.3 + .12 * (i % 2)), a0 - 1.1, a0); ctx.stroke(); }
      ctx.restore(); energyBall(x, y, R, P, t, 5, { swirl: true, rings: true });
      return true; }
    // ----- BREATH: fire (merged cel flame tongues + smoke) / freeze (frost jet + ice crystals) -----
    case 'cone': {
      const reach = eOut(clamp(k / .22)), freeze = d.impact === 'freeze', N = 46, puffs = [];
      for (let i = 0; i < N; i++) { const ph = (t * 1.6 + rnd(i)) % 1, u = ph * reach; if (u <= .01) continue; const spread = (rnd(i + 9) - .5) * .5 * Math.sqrt(u), a = ang + spread;
        let dist = u * L0 * 1.08, px = x0 + Math.cos(a) * dist, py = y0 + Math.sin(a) * dist; const over = dist - L0 * .95; if (over > 0) { const sd = rnd(i + 4) > .5 ? 1 : -1; px = x0 + ux * L0 * .95 - uy * sd * over * 2.4; py = y0 + uy * L0 * .95 + ux * sd * over * 2.4 - over; }
        puffs.push({ x: px, y: py, r: (8 + (freeze ? 40 : 58) * u) * S * (.6 + .5 * rnd(i + 3)) * (ph > .85 ? (1 - ph) / .15 : 1), s: i, u: ph }); }
      if (!freeze) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(lerp(x0, x1, .5 * reach), lerp(y0, y1, .5 * reach), L0 * .5 * reach + 60, '#ff7a2a', .55); ctx.restore();
        fireMass(puffs, t, ux, uy - .9, FIRE(col), { smoke: .75, layers: 3 });
        // white-hot jet out of the mouth: one tapered ribbon with boiling, licking edges (yellow, then white)
        const jl = L0 * .62 * reach, jet = (wsc, fill) => { const top = [], bot = []; for (let i = 0; i <= 16; i++) { const q = i / 16, xx = q * jl, hw = (5 + 34 * q * (1 - q * .55)) * S * wsc * (1 + .3 * vn(q * 6 - t * 9 + wsc * 3)), sw = (1 - ((q * 5 - TW(t) * .4) % 1)) * .35 * hw;
            top.push([x0 + ux * xx + uy * (hw + sw), y0 + uy * xx - ux * (hw + sw)]); bot.push([x0 + ux * xx - uy * hw, y0 + uy * xx + ux * hw]); } ctx.fillStyle = fill; ctx.beginPath(); polyPath(top, false); for (let i = 16; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]); ctx.closePath(); ctx.fill(); };
        jet(1, '#ffd84a'); jet(.5, '#fffbe8');
        if (reach > .95) fireBurst(x1, y1, (t * 1.5) % 1, 90 * S, col, t); return true; }
      // freeze: thin translucent frost jet, the read is the WIND: long streaks, spiral swirls, glittering snow
      ctx.save(); const tones = [['#3f8cff', .2, 1.25], ['#9fdcff', .32, .85], ['#ffffff', .5, .45]];
      for (const [c, a, s] of tones) { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); for (const p of puffs) if (p.u < .95 && (s > .5 || p.u < .55)) blobSub(p.x, p.y, p.r * s, p.s, tq, ux, uy, .9, 10, .14, true); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.lineCap = 'round';
      for (let i = 0; i < 34; i++) { const ph = (t * 2.6 + rnd(i + 30)) % 1, u = ph * reach, sp = (rnd(i + 31) - .5) * .5 * Math.sqrt(u), a = ang + sp, d0 = u * L0, ln = (80 + 200 * rnd(i + 32)) * (.4 + u); ctx.globalAlpha = Math.sin(ph * Math.PI); ctx.strokeStyle = i % 3 ? '#ffffff' : '#9fdcff'; ctx.lineWidth = (1.5 + 3.5 * rnd(i + 33)) * (1 - u * .5);
        const sx = x0 + Math.cos(a) * d0, sy = y0 + Math.sin(a) * d0, cv = (rnd(i + 34) - .5) * 60 * u; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + Math.cos(a) * ln * .5 - Math.sin(a) * cv, sy + Math.sin(a) * ln * .5 + Math.cos(a) * cv, sx + Math.cos(a) * ln, sy + Math.sin(a) * ln); ctx.stroke(); }
      for (let i = 0; i < 3; i++) { const ph = (t * 1.4 + i / 3) % 1, cx = lerp(x0, x1, ph * reach), cy = lerp(y0, y1, ph * reach), rr = (20 + 70 * ph) * S; ctx.globalAlpha = .8 * Math.sin(ph * Math.PI); ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(cx, cy, rr * .35, rr, ang, t * 9 + i, t * 9 + i + 4); ctx.stroke(); }
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) { const ph = (t * 2.2 + rnd(i + 60)) % 1, u = ph * reach, a = ang + (rnd(i + 61) - .5) * .7 * u, d0 = u * L0 * 1.05, s = (3 + 7 * rnd(i + 62)) * (1 - ph * .6) * (TW(t + i * .07) % 2 ? 1 : .5); const px = x0 + Math.cos(a) * d0, py = y0 + Math.sin(a) * d0;
        ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.moveTo(px, py - s * 2); ctx.lineTo(px + s * .4, py); ctx.lineTo(px, py + s * 2); ctx.lineTo(px - s * .4, py); ctx.closePath(); ctx.moveTo(px - s * 2, py); ctx.lineTo(px, py + s * .4); ctx.lineTo(px + s * 2, py); ctx.lineTo(px, py - s * .4); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      // frost sheet spreading over the ground under the target
      const fr = clamp((k - .15) / .5); if (fr > 0) { ctx.save(); ctx.translate(x1, gy); ctx.scale(1, .2); ctx.fillStyle = '#3f8fd8'; ctx.beginPath(); blobSub(0, 0, 230 * sc * eOut(fr), 3, 0, 0, 0, 0, 16, .25); ctx.fill();
        ctx.fillStyle = '#9fd4ff'; ctx.beginPath(); blobSub(-20 * sc, -20, 160 * sc * eOut(fr), 4, 0, 0, 0, 0, 14, .25); ctx.fill(); ctx.restore(); }
      // crystals grow up the target from the feet, big ones at the base
      const ice = clamp((k - .2) / .6); if (ice > 0) for (let i = 0; i < 22; i++) { const h = rnd(i + 76), gr = eBack(clamp(ice * 1.8 - h * .9)); if (gr <= 0) continue; const bx = x1 + (rnd(i + 71) - .5) * (170 - 60 * h) * sc, by = gy - h * 330 * sc, a = -Math.PI / 2 + (rnd(i + 73) - .5) * (1.2 + h);
        iceShard(bx, by, (60 + 110 * rnd(i + 74)) * (1.2 - h * .6) * sc * gr, (14 + 14 * rnd(i + 75)) * (1.2 - h * .5) * sc * gr, a); }
      return true; }
    // ----- CRESCENT: Getsuga Tenshō, Bankai Getsuga, 103 Mercies, Totsuka -----
    case 'crescent': {
      const R = 165 * Math.min(S, 1.9), form = eOut(clamp(k / .12)), u = clamp((k - .08) / .38), e = u * u * (3 - 2 * u) * .4 + u * .6, rc = P.edge;
      const at = q => [lerp(x0, x1, q * 1.12), lerp(y0, y1, q * 1.12)], [px, py] = at(e), done = e * 1.12 >= 1, fade = 1 - clamp((k - .5) / .14);
      // ground cut beneath the path (bigger ones scrape the floor)
      if (S > 1.4 && u > 0) { const gx = lerp(x0, x1, Math.min(1, e * 1.12)); ctx.save(); ctx.fillStyle = '#120a08'; ctx.beginPath(); ctx.moveTo(x0, gy); for (let i = 0; i <= 10; i++) { const q = i / 10; ctx.lineTo(lerp(x0, gx, q), gy - 3 - 9 * S * q * (1 + .4 * vn(i + 3))); } for (let i = 10; i >= 0; i--) { const q = i / 10; ctx.lineTo(lerp(x0, gx, q), gy + 3 + 6 * S * q); } ctx.closePath(); ctx.fill();
        ctx.strokeStyle = P.dark ? rc : P.edge; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(gx, gy - 2); ctx.stroke(); ctx.restore();
        for (let i = 0; i < 10; i++) { const q = rnd(i + 80), age = clamp((e * 1.12 - q) * 3); if (age <= 0 || age >= 1) continue; rock(lerp(x0, x1, q), gy - 140 * S * Math.sin(age * Math.PI) * (.5 + rnd(i + 81)), 12 * S * (1 - age * .4), age * 8 + i, i + 3, null); } }
      if (fade > 0) { const draw = (cx, cy, alpha, sc2, full) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang + (d.rel === 'slashDown' ? .18 : 0)); ctx.scale(lerp(.25, 1, form) * sc2, lerp(.15, 1, form) * sc2); ctx.globalAlpha = alpha;
          if (P.dark) { ctx.fillStyle = rc; crescentPath(R * 1.05, 1.25, .36, tq, .16, 1); ctx.fill(); ctx.fillStyle = '#07040a'; crescentPath(R * .99, 1.18, .31, tq, .13, 2); ctx.fill();
            if (full) { ctx.fillStyle = P.line; crescentPath(R * .97, 1.0, .055, tq, 0, 3); ctx.fill(); } }
          else { if (full) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(P.glow, .35); crescentPath(R * 1.18, 1.35, .55, tq, .1, 4); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
            ctx.fillStyle = P.edge; crescentPath(R * 1.03, 1.25, .36, tq, .16, 1); ctx.fill(); if (full) { ctx.fillStyle = P.mid; crescentPath(R, 1.12, .22, tq, .08, 2); ctx.fill(); ctx.fillStyle = '#ffffff'; crescentPath(R * .985, .98, .09, tq, 0, 3); ctx.fill(); } }
          ctx.restore(); };
        for (let j = 3; j >= 1; j--) { const [ax, ay] = at(Math.max(0, e - j * .07)); draw(ax, ay, fade * (.3 - j * .07), 1 - j * .05, false); }
        // trailing energy licks torn off the back edge (solid cel tongues, curling back)
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.fillStyle = P.dark ? rc : P.edge; ctx.globalAlpha = fade; ctx.beginPath();
        for (let i = 0; i < 11; i++) { const q = (i + .5) / 11, a = -1.15 + 2.3 * q, taper = Math.sin(q * Math.PI), bx = R * Math.cos(a) * form - R * .3 * taper * form, by = R * Math.sin(a) * form, ln = R * (.18 + .4 * rnd(i + tq * 3)) * taper, wd = R * .06 * taper, cv = (rnd(i + tq) - .5) * ln * .8;
          ctx.moveTo(bx, by - wd); ctx.quadraticCurveTo(bx - ln * .5, by - wd + cv, bx - ln, by + cv * 1.4); ctx.quadraticCurveTo(bx - ln * .5, by + wd + cv * .6, bx, by + wd); ctx.closePath(); }
        ctx.fill(); ctx.restore();
        ctx.restore(); draw(px, py, fade, 1, true); }
      if (done) { const kk = clamp((k - .46) / .54); // the target is cleaved: long diagonal cut line, then the blast
        if (kk < .4) { const c = 1 - kk / .4, Lc = 260 * S * (.7 + .3 * eOut(kk / .4 * 3 > 1 ? 1 : kk / .4 * 3)); ctx.save(); ctx.translate(x1, y1); ctx.rotate(ang + Math.PI / 2 + .35);
          const sliver = (th, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(-Lc, 0); ctx.quadraticCurveTo(0, -th * 2, Lc, 0); ctx.quadraticCurveTo(0, th * .6, -Lc, 0); ctx.fill(); };
          sliver(16 * S * c, P.dark ? rc : P.edge); sliver(6 * S * c, P.dark ? '#000' : '#ffffff'); ctx.restore(); }
        blastFX(x1, y1, kk, 130 * Math.min(S, 1.8), col, 8, { pal: P }); }
      return true; }
    // ----- SWORD / CLAW CUTS: razor arcs that smear on, hold, thin to hairlines, then split with sparks -----
    case 'xslash': {
      const n = d.count || 1, R = 300 * S, claws = d.wind === 'beast';
      for (let i = 0; i < n; i++) { const k0 = n > 1 ? i / n * (n > 4 ? .7 : .45) : .05, kk = (k - k0) / (n > 1 ? .42 : .55); if (kk <= 0 || kk >= 1) continue;
        const a = (rnd(i + 3) - .5) * 2.2 + (i % 2 ? .7 : -.7), grow = eOut(clamp(kk / .12)), thin = clamp((kk - .25) / .5), alpha = 1 - clamp((kk - .75) / .25);
        const cx = x1 + (rnd(i) - .5) * 70 * sc, cy = y1 + (rnd(i + 1) - .5) * 120 * sc, th = 22 * S;
        if (claws) { for (let c = -1; c <= 1; c++) { const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2); cutArc(cx + nx * c * 34 * S, cy + ny * c * 34 * S, R * .8, a, .95, th * .8, grow, thin, P, alpha); } }
        else cutArc(cx, cy, R, a, 1.05, th, grow, thin, P, alpha);
        if (kk > .06 && kk < .5) { const sk = (kk - .06) / .44; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = P.dark ? P.edge : '#ffffff'; ctx.lineCap = 'round';
          for (let s = 0; s < 16; s++) { const sa = a + (rnd(s + i * 20) > .5 ? 0 : Math.PI) + (rnd(s + i * 9) - .5) * .9, v = (120 + 260 * rnd(s + i * 7)) * S * eOut(sk), ln = 45 * S * (1 - sk); ctx.globalAlpha = 1 - sk; ctx.lineWidth = 4.5 * S * (1 - sk) + 1; ctx.strokeStyle = s % 3 ? '#ffffff' : P.edge;
            const bx = cx + Math.cos(sa) * v, by = cy + Math.sin(sa) * v + 160 * sk * sk; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(sa) * ln, by - Math.sin(sa) * ln); ctx.stroke(); } ctx.restore(); }
        if (kk > .28 && kk < .6) { const sk = (kk - .28) / .32; ctx.save(); ctx.globalAlpha = 1 - sk; ctx.fillStyle = P.dark ? P.edge : '#ffffff'; ctx.beginPath(); for (let j = 0; j < 12; j++) { const aa = j / 12 * 6.2832, q = j % 2 ? .25 : 1; ctx.lineTo(cx + Math.cos(aa) * 70 * S * q * (.5 + sk), cy + Math.sin(aa) * 70 * S * q * (.5 + sk)); } ctx.closePath(); ctx.fill(); ctx.restore(); } }
      return true; }
    // ----- METEORS: rocks with flame trails; one giant meteor (Madara) blots out the sky -----
    case 'rain': {
      const n = d.count || 8, big = n === 1;
      for (let i = 0; i < n; i++) { const st = big ? 0 : i / n * .5, u = (k - st) / (big ? .7 : .35); if (u <= 0) continue;
        const tx = x1 + (big ? 0 : (rnd(i) - .5) * 460 * sc), ty = y1 + (big ? 60 : (rnd(i + 1) - .5) * 180 * sc), sx = tx + 420, sy = ty - 1600;
        if (u >= 1) { blastFX(tx, ty, (u - 1) / (big ? .45 : 1.2), (big ? 380 : 95) * S / (big ? 2.2 : 1), '#ff8a3c', i + 30); continue; }
        const e = eIn(u), px = lerp(sx, tx, e), py = lerp(sy, ty, e), r = (big ? 300 : 30) * S / (big ? 2.2 : 1), dx2 = (sx - tx), dy2 = (sy - ty), dl = Math.hypot(dx2, dy2), bx = dx2 / dl, by = dy2 / dl;
        const puffs = []; for (let j = 0; j < (big ? 16 : 7); j++) { const b = rnd(j + i * 9) * (big ? 3 : 5), rr = r * (1.15 - b / (big ? 4 : 6.5)); puffs.push({ x: px + bx * b * r * 1.1 + (rnd(j + 1) - .5) * r * .4, y: py + by * b * r * 1.1, r: rr * (.6 + .4 * rnd(j + 2)), s: j + i * 7, u: b / (big ? 3 : 5) }); }
        fireMass(puffs, t + i * .1, bx, by, FIRE('#ff6a1a'), { smoke: big ? .7 : 0 });
        rock(px, py, r * .85, t * (big ? .6 : 3) + i, i + 11, '#ffb060');
        if (big) { ctx.save(); ctx.globalAlpha = .35 * e; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(tx, ty + 200, r * 1.4 * e, r * .3 * e, 0, 0, 6.2832); ctx.fill(); ctx.restore(); } }
      return true; }
    // ----- VORTEX: Blue (attraction), Kamui, gravity well: tapered spiral arms, pulled debris, refracted core -----
    case 'vortex': {
      const e = eOut(clamp(k / .25)), fade = 1 - clamp((k - .82) / .18), R = 230 * S * (1.1 - .3 * e), dk = P.dark;
      // space itself bends: a refraction ring around the singularity (colourless techniques show only this)
      snapCanvas(); lensRing(x1, y1, R * .42, 64 * S, fade * e, 1.35);
      if (m.clear) return true;
      ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
      // tapered arms (shadow tone), spinning
      for (let arm = 0; arm < 3; arm++) { const a0 = arm / 3 * 6.2832 - t * 9; ctx.fillStyle = dk ? P.edge : P.deep; ctx.beginPath(); const out = [], inn = [];
        for (let j = 0; j <= 26; j++) { const q = j / 26, a = a0 + q * 4.6, rr = R * 1.05 * (1 - q) * e, wd = Math.sin(q * Math.PI) * 18 * S * e; out.push([x1 + Math.cos(a) * (rr + wd), y1 + Math.sin(a) * (rr + wd) * .82]); inn.push([x1 + Math.cos(a) * rr, y1 + Math.sin(a) * rr * .82]); }
        polyPath(out, false); for (let j = inn.length - 1; j >= 0; j--) ctx.lineTo(inn[j][0], inn[j][1]); ctx.closePath(); ctx.fill(); }
      // streaks spiralling in, accelerating toward the centre
      ctx.globalCompositeOperation = dk ? 'source-over' : 'lighter';
      for (let i = 0; i < 26; i++) { const ph = (t * 1.25 + rnd(i)) % 1, r0 = R * 1.6 * (1 - eIn(ph)) + 12 * S, a = rnd(i + 3) * 6.2832 + ph * 5 - t * 2, len = .5 + .9 * ph; ctx.globalAlpha = fade * Math.sin(ph * Math.PI); ctx.strokeStyle = i % 3 ? (dk ? P.edge : P.edge) : '#ffffff'; ctx.lineWidth = (2 + 4 * rnd(i + 4)) * S * (.5 + ph * .6);
        ctx.beginPath(); for (let j = 0; j <= 8; j++) { const q = j / 8, rr = r0 * (1 + q * .35 * len), aa = a - q * .6 * len; ctx.lineTo(x1 + Math.cos(aa) * rr, y1 + Math.sin(aa) * rr * .82); } ctx.stroke(); }
      ctx.restore();
      // debris and rock torn loose and dragged in
      for (let i = 0; i < 16; i++) { const ph = (t * .7 + rnd(i + 20)) % 1, a = rnd(i + 21) * 6.2832 + ph * 6, rr = R * 1.9 * (1 - eIn(ph)); rock(x1 + Math.cos(a) * rr, y1 + Math.sin(a) * rr * .82, (8 + 10 * rnd(i + 22)) * S * (1 - ph * .7) * e, t * 8 + i, i, P.edge); }
      // the singularity: dark ring, then the hot core
      if (!dk) { ctx.save(); ctx.globalAlpha = fade; disc(x1, y1, 40 * S * e, P.deep); energyBall(x1, y1, 30 * S * e, P, t, 2, { swirl: true }); ctx.restore(); }
      else { disc(x1, y1, 34 * S * e, '#000'); ctx.save(); ctx.strokeStyle = P.edge; ctx.lineWidth = 4; ctx.globalAlpha = fade; ctx.beginPath(); ctx.arc(x1, y1, 34 * S * e, 0, 6.2832); ctx.stroke(); ctx.restore(); }
      return true; }
    // ----- GROUND WAVE: fissure racing out, glowing from inside, rock slabs heaving up, eruption at the target -----
    case 'groundWave': {
      const u = eOut(clamp(k / .42)), xe = x1 + ux * 140, ex = lerp(x0, xe, u), segs = 18;
      ctx.save(); const crack = [], crack2 = []; for (let j = 0; j <= segs; j++) { const q = j / segs; if (q > u + .001) break; const xx = lerp(x0, xe, q), w = (14 - 9 * q) * S * (q > u - .05 ? .4 : 1); crack.push([xx, gy - w * .4 + (rnd(j) - .5) * 14]); crack2.push([xx, gy + w * .6 + (rnd(j) - .5) * 14]); }
      if (crack.length > 1) { ctx.fillStyle = '#0d0806'; ctx.beginPath(); polyPath(crack, false); for (let j = crack2.length - 1; j >= 0; j--) ctx.lineTo(crack2[j][0], crack2[j][1]); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = P.edge; ctx.lineWidth = 5 * S; ctx.beginPath(); crack.forEach((p, j) => ctx.lineTo(p[0], (p[1] + crack2[j][1]) / 2)); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * S; ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
      if (rnd(tq) > .4 && crack.length > 3) { const j = 1 + Math.floor(rnd(tq + 1) * (crack.length - 2)); jagBolt(crack[j][0], gy, crack[j][0] + (rnd(tq + 2) - .5) * 120, gy - 60 - 100 * rnd(tq + 3), col, tq, 3 * S, { pal: P, forks: 1, depth: 4 }); }
      const Sg = Math.min(S, 1.7);
      for (let i = 0; i < 12; i++) { const q = .12 + (i + .5) / 12 * .88; if (q > u) break; const bx = lerp(x0, xe, q) + (rnd(i + 5) - .5) * 40, age = clamp((u - q) / .2), rise = eBack(clamp(age)) * (1 - .55 * clamp((age - .6) / .4)) * (1 - clamp((k - .75) / .25)), h = (40 + 75 * rnd(i)) * Sg * (.6 + .6 * q) * rise, wd = (16 + 14 * rnd(i + 2)) * Sg, tilt = (rnd(i + 3) - .5) * .8 + ux * .3;
        if (h < 2) continue;
        ctx.save(); ctx.translate(bx, gy + 4); ctx.rotate(tilt); ctx.fillStyle = '#2b221c'; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.lineTo(wd * .9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#54443a'; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.lineTo(wd * .9, 0); ctx.stroke(); ctx.strokeStyle = P.edge; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.stroke(); ctx.restore();
        if (age < 1) { ctx.save(); ctx.globalAlpha = .8 * (1 - age); ctx.fillStyle = '#b8a48c'; ctx.beginPath(); for (let j = 0; j < 3; j++) blobSub(bx + (j - 1) * 24 * Sg, gy - 16 * Sg * age, (16 + 22 * age) * Sg * (1 - age * .5), i * 3 + j, tq, 0, -1, .3, 9); ctx.fill(); ctx.restore(); } }
      if (u >= .99) { const kk = clamp((k - .42) / .5); blastFX(x1, gy - 60, kk, 120 * Sg, col, 12, { pal: P });
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (rnd(i + 90) - .5) * 1.6, h = 170 * Sg * eBack(clamp(kk * 3)) * (1 - clamp((kk - .6) / .4)) * (.5 + .6 * rnd(i + 91)); if (h <= 2) continue; ctx.save(); ctx.translate(x1 + (rnd(i + 92) - .5) * 160 * Sg, gy); ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = '#2b221c'; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(16 * Sg, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#54443a'; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(16 * Sg, 0); ctx.stroke(); ctx.restore(); } }
      return true; }
    // ----- IGNITE: Amaterasu (black flames clinging to the target) / plain ignition (layered fire) -----
    case 'ignite': {
      const e = eOut(clamp(k / .3)), dark = P.dark, fl = TW(t);
      // flames cling to the body outline (an upright ellipse from the feet to the head) and spread out from where the eye looked
      const spots = 22, base = (i) => { const th = i / spots * 6.2832 + rnd(i + 2) * .5, ins = i % 4 === 0 ? .45 : 1; return [x1 + Math.cos(th) * 78 * sc * e * ins, y1 + 30 * sc + Math.sin(th) * 175 * sc * e * ins]; };
      if (!dark) { const puffs = []; for (let i = 0; i < 18; i++) { const [bx, by] = base(i), ph = (t * 1.6 + rnd(i)) % 1; puffs.push({ x: bx, y: by - ph * 120 * sc, r: (26 + 30 * rnd(i + 5)) * sc * e * (1 - ph * .6), s: i, u: ph }); } fireMass(puffs, t, 0, -1, FIRE(col), { smoke: .6 }); return true; }
      ctx.save();
      const tongues = (sc2, fill) => { ctx.fillStyle = fill; ctx.beginPath(); for (let i = 0; i < spots; i++) { const [bx, by] = base(i), h = (40 + 110 * rnd(i + 7) * rnd(i + 17)) * sc * e * sc2 * (.75 + .5 * (vn(fl * .7 + i) * .5 + .5)), w = (16 + 14 * rnd(i + 8)) * sc * e * sc2; tongueSub(bx, by, w, h, vn(fl * .9 + i * 2) * w * 1.6);
          blobSub(bx, by + 4 * sc, w * 1.15, i, fl, 0, -1, .6, 9, .2, true); } ctx.fill(); };
      tongues(1.14, P.edge); tongues(1, '#06030a');
      ctx.strokeStyle = rgba(P.line, .7); ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < spots; i += 2) { const [bx, by] = base(i), h = (60 + 60 * rnd(i + 9)) * sc * e; ctx.moveTo(bx, by - 8); ctx.quadraticCurveTo(bx + vn(fl + i) * 14, by - h * .5, bx + vn(fl * 1.3 + i) * 10, by - h * .8); } ctx.stroke();
      for (let i = 0; i < 12; i++) { const ph = (t * 1.2 + rnd(i + 40)) % 1, ex = x1 + (rnd(i + 41) - .5) * 200 * sc + vn(t * 2 + i) * 20, ey = y1 + 100 * sc - ph * 420 * sc, s = (4 + 6 * rnd(i + 42)) * (1 - ph) * sc; ctx.globalAlpha = 1 - ph; disc(ex, ey, s * 1.4, P.edge); disc(ex, ey, s, '#000'); }
      ctx.restore(); return true; }
    // ----- SUMMON: shadow soldiers rise out of black pools, then charge -----
    case 'summon': {
      const n = d.count || 6, rimc = P.dark ? P.edge : vivid(m.rim || '#8b5cff', .6);
      for (let i = 0; i < n; i++) { const st = i / n * .45, u = clamp((k - st) / .55); if (u <= 0) continue; const rise = eOut(clamp(u * 2.6)), run = eIn(clamp((u - .45) / .55));
        const gx = lerp(x0, x1, .2 + .55 * rnd(i)) + (rnd(i + 3) - .5) * 120, sx = lerp(gx, x1 + (rnd(i + 7) - .5) * 90, run), sy = gy + (rnd(i + 4) - .5) * 30, h = (150 + 50 * rnd(i + 5)) * sc * (n > 8 ? .8 : 1), H = h * rise, lean = run * .35 * Math.sign(dx);
        ctx.save(); ctx.globalAlpha = 1 - run * .2; ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.ellipse(gx, sy + 4, 70 * sc * (1 - run * .6), 15 * sc * (1 - run * .6), 0, 0, 6.2832); ctx.fill(); ctx.strokeStyle = rimc; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.translate(sx, sy); ctx.rotate(lean); const w = h * .22;
        ctx.beginPath(); ctx.moveTo(-w * .9, 0); ctx.lineTo(-w * 1.05, -H * .55); ctx.lineTo(-w * 1.5, -H * .72); ctx.lineTo(-w * .55, -H * .8); ctx.lineTo(-w * .45, -H * .9); ctx.lineTo(-w * .7, -H * 1.04); ctx.lineTo(-w * .2, -H * .96);
        ctx.lineTo(0, -H * 1.02); ctx.lineTo(w * .2, -H * .96); ctx.lineTo(w * .7, -H * 1.04); ctx.lineTo(w * .45, -H * .9); ctx.lineTo(w * .55, -H * .8); ctx.lineTo(w * 1.5, -H * .72); ctx.lineTo(w * 1.05, -H * .55); ctx.lineTo(w * .9, 0);
        for (let j = 6; j >= 0; j--) ctx.lineTo(w * .9 - j * w * .3, (j % 2 ? -10 : 6) * sc * rise); ctx.closePath(); ctx.fillStyle = '#07040f'; ctx.fill(); ctx.strokeStyle = rimc; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * .32, -H * .88, w * .22, 4 * sc); ctx.fillRect(w * .1, -H * .88, w * .22, 4 * sc); ctx.restore();
        softGlow(sx, sy - H * .87, 26 * sc, rimc, .8 * rise);
        ctx.save(); ctx.fillStyle = rgba(rimc, .5); ctx.beginPath(); for (let j = 0; j < 3; j++) { const ph = (t * 1.5 + rnd(i * 5 + j)) % 1; blobSub(sx + (rnd(j + i) - .5) * w * 2, sy - H * ph, 10 * sc * (1 - ph), j + i, tq, 0, -1, .5, 8); } ctx.fill(); ctx.restore(); }
      return true; }
    // ----- DOMAIN: Malevolent Shrine: blood-red dome, then a storm of cuts -----
    case 'domain': {
      const e = eOut(clamp(k / .4)), R = 1000 * e, cy0 = y0 + 230;
      ctx.save(); ctx.globalAlpha = .6 * (1 - clamp((k - .88) / .12)); ctx.fillStyle = '#2a0006'; ctx.beginPath(); ctx.ellipse(x0, cy0, R, R * .8, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ff2b3b'; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (e > .5) designFX({ color: '#ff3b4b', rim: m.rim, design: { form: 'xslash', count: 12, size: d.size || 1 } }, p0, p1, (k - .3) / .7, t, sc);
      return true; }
    // ----- PUSH: invisible Force / air pressure: refraction rings only, dust, no colour -----
    case 'push': {
      if (!(m.clear || d.impact === 'shock' || d.impact === 'crush' || d.impact === 'crater')) return false;
      snapCanvas(); for (let i = 0; i < 3; i++) { const u = clamp(k * 1.5 - i * .14); if (u <= 0 || u >= 1) continue; lensRing(lerp(x0, x1, u), lerp(y0, y1, u), (50 + 130 * u) * S, 30 * S, 1 - u * .6, 1.18); }
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineCap = 'round'; for (let i = 0; i < 10; i++) { const ph = (k * 2 + rnd(i)) % 1, off = (rnd(i + 1) - .5) * 260 * S, px = lerp(x0, x1, ph) - uy * off, py = lerp(y0, y1, ph) + ux * off; ctx.globalAlpha = .5 * Math.sin(ph * Math.PI); ctx.lineWidth = 2 + 2 * rnd(i + 2);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ux * 140 * S, py - uy * 140 * S); ctx.stroke(); } ctx.restore();
      if (k > .6) { const kk = (k - .6) / .4; ctx.save(); ctx.globalAlpha = .6 * (1 - kk); ctx.fillStyle = '#cfc6b8'; ctx.beginPath(); for (let i = 0; i < 6; i++) blobSub(x1 + (rnd(i + 30) - .5) * 220 * S * eOut(kk), gy - 30 - 60 * kk * rnd(i + 31), (30 + 40 * kk) * S, i, tq, ux, uy, .4, 9); ctx.fill(); ctx.restore(); }
      return true; }
    case 'thrown': return false;
    case 'swarm': if (d.count) { const mm = { ...m, design: undefined }; attackFX(mm, p0, p1, k, t, sc); return true; } return false;
    default: return false;
  }
}
// burst of fire on contact (fireballs, breath)
function fireBurst(x, y, k, R, col, t) {
  if (k <= 0 || k >= 1) return; const e = eOut(k), puffs = [];
  for (let i = 0; i < 12; i++) { const a = rnd(i + 3) * 6.2832, d0 = R * (.2 + .9 * rnd(i + 4)) * e, life = .55 + .45 * rnd(i + 6), q = k / life; if (q >= 1) continue; puffs.push({ x: x + Math.cos(a) * d0, y: y + Math.sin(a) * d0 * .7 - R * .9 * q, r: R * (.3 + .25 * rnd(i + 5)) * Math.pow(1 - q, .6), s: i, u: q }); }
  fireMass(puffs, t, 0, -1, FIRE(col), { smoke: .6 * k, layers: 3 });
}

// =====================================================================
//  designUlt: the winner's ultimate, drawn from its design (engine hook, fight-local time lt).
//  charge 13.5 → 17.3 at the emitter, release 17.3 → 18.1. Returns false for forms the engine draws itself.
// =====================================================================
function ultByDesign(m) { const d = m && m.design; return !!(d && !m.clear && !m.fists && !['giantFist', 'stretch', 'barrage', 'thrown', 'swarm', 'tendril', 'push'].includes(d.form)); }
function designUlt(m, p0, p1, lt, gt, sc = 1.6) {
  const d = m.design; if (!ultByDesign(m)) return false;
  const ch = seg(lt, 13.5, 17.3), k = seg(lt, 17.3, 18.1), col = m.color, P = pal(col, m.rim), [x0, y0] = p0, [x1, y1] = p1, side = Math.sign(x1 - x0) || 1;
  if (d.form === 'beam') {
    if (lt < 17.3) { chargeOrb(x0, y0, ch, col, gt, m.from === 'eyes' ? .55 : 1.25 + .3 * ch, m.rim); return true; }
    const w = (m.from === 'eyes' ? 40 : 80) * (d.size || 2) / 2 * sc / 1.6, g = eOut(clamp(k / .28)), ex = x1 + side * 380, ey = y1, n = Math.max(1, d.count || 1);
    if (g > .65) { const kk = clamp((k - .2) / .8); blastFX(x1, y1, kk * .9, 280 * (d.size || 2) / 2.4, col, 21, { pal: P, debris: 18 }); }
    if (k < .12) chargeOrb(x0, y0, 1 - k / .12, col, gt, 1.5, m.rim);
    for (let i = 0; i < n; i++) { const off = n > 1 ? (i - (n - 1) / 2) * 20 : 0; megaBeam(x0, y0 + off, lerp(x0, ex, g), lerp(y0, ey, g) + off * .3, w / Math.sqrt(n), col, gt + i * .3, { pal: P, hit: g > .7 ? 1 : 0, seed: i }); }
    return true; }
  if (d.form === 'sphere') {
    const purple = /PURPLE/i.test(m.name || ''), above = [x0 + side * 40, y0 - 260], grow = eOut(ch), launch = eIn(k / .6 > 1 ? 1 : k / .6);
    if (lt < 17.3 || launch < 1) { const R = (40 + 150 * grow) * (d.size || 2) / 2.6 * (1 - .25 * launch), bx = lerp(above[0], x1, launch), by = lerp(above[1], y1, launch);
      if (purple && ch < .55) { const q = eInOut(clamp(ch / .55)), sp = 260 * (1 - q); energyBall(above[0] - sp, above[1], 50 + 30 * q, pal('#ff2b3b'), gt, 1, { rings: true, swirl: true }); energyBall(above[0] + sp, above[1], 50 + 30 * q, pal('#2b6bff'), gt, 2, { rings: true, swirl: true });
        if (q > .4) for (let i = 0; i < 4; i++) jagBolt(above[0] - sp, above[1], above[0] + sp, above[1], '#c070ff', TW(gt) * 3 + i, 4, { forks: 2, depth: 4, rough: .3 }); return true; }
      if (lt < 17.3) chargeOrb(above[0], above[1], ch * .6, col, gt, 1.4, m.rim);
      if (launch > 0) for (let j = 5; j >= 1; j--) { const uu = Math.max(0, launch - j * .06); ctx.save(); ctx.globalAlpha = .16 * (6 - j) / 5; disc(lerp(above[0], x1, uu), lerp(above[1], y1, uu), R * (1 - j * .08), P.edge); ctx.restore(); }
      energyBall(bx, by, R, P, gt, 4, { swirl: true, rings: true });
      if (P.dark || purple) { ctx.save(); ctx.strokeStyle = P.line; ctx.lineWidth = 4; for (let i = 0; i < 3; i++) if (rnd(TW(gt) + i) > .3) { const a = rnd(TW(gt) * 3 + i) * 6.2832; jagBolt(bx + Math.cos(a) * R * .9, by + Math.sin(a) * R * .9, bx + Math.cos(a + .5) * R * 1.7, by + Math.sin(a + .5) * R * 1.7, purple ? '#d9a0ff' : m.rim || '#b48cff', TW(gt) * 7 + i, 3, { forks: 1, depth: 3 }); } ctx.restore(); }
      return true; }
    blastFX(x1, y1, clamp((k - .6) / .4) * .9, 300 * (d.size || 2) / 2.4, col, 23, { pal: P, debris: 18 }); return true; }
  if (lt < 17.3) { if (['crescent', 'xslash', 'domain'].includes(d.form)) { const g = .6 + .4 * Math.sin(gt * 20); softGlow(x0, y0, (80 + 160 * ch) * g, P.dark ? P.edge : P.glow, .8 * ch); } else if (d.form !== 'summon') chargeOrb(x0, y0, ch * .8, col, gt, 1, m.rim); return true; }
  designFX(m, p0, p1, k, gt, sc); return true;
}

// =====================================================================
//  ENGINE UPGRADES (attack-FX domain): route the engine's generic beam / bolt / charge / held-technique primitives
//  through the studio renderers so clashes, megabeam ultimates, storms and the cold open get the same look.
//  Set window.FX_LEGACY = true (or ?canon=0) to fall back to the engine originals.
// =====================================================================
(function upgradeEnginePrimitives() {
  if (typeof beam !== 'function' || window.__fxUpgraded) return; window.__fxUpgraded = true;
  const _beam = beam, _bolt = bolt, _charge = chargeFX, _held = heldFX;
  window.legacyFX = { beam: _beam, bolt: _bolt, chargeFX: _charge, heldFX: _held };
  const on = () => CANON_ON && !window.FX_LEGACY;
  beam = function (x0, y0, x1, y1, w, col, jitter, t) { if (!on()) return _beam(x0, y0, x1, y1, w, col, jitter, t); megaBeam(x0, y0, x1, y1, w * .56, col, t, { head: true, seed: Math.round(w) % 7 }); };
  bolt = function (x0, y0, x1, y1, col, t, w = 6, seed = 0) { if (!on()) return _bolt(x0, y0, x1, y1, col, t, w, seed); jagBolt(x0, y0, x1, y1, col, TW(t) * 13 + seed, w * .8, { forks: 3, rough: .2 }); };
  chargeFX = function (x, y, k, col, t, s = 1) { if (!on()) return _charge(x, y, k, col, t, s); chargeOrb(x, y, k, col, t, s); };
  heldFX = function (kind, hand, col, t, s = 1) { if (!on()) return _held(kind, hand, col, t, s); const [x, y] = hand, P = pal(col);
    if (kind === 'sphere') energyBall(x, y, 40 * s, P, t, 1, { swirl: true, rings: true });
    else if (kind === 'lightning') { ctx.save(); softGlow(x, y, 110 * s, P.glow, .9); ctx.restore(); disc(x, y, 22 * s, P.edge); disc(x, y, 14 * s, '#ffffff'); const tq = TW(t);
      for (let i = 0; i < 7; i++) { if (rnd(tq * 3 + i) < .25) continue; const a = rnd(tq * 7 + i * 3) * 6.2832, r = (45 + 85 * rnd(tq + i)) * s; jagBolt(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * .8, col, tq * 9 + i, 3.2 * s, { pal: P, forks: 1, depth: 4, rough: .38 }); } }
    else _held(kind, hand, col, t, s); };
})();
