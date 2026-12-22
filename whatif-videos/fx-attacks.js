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
//  SWARMS & THROWN OBJECTS: missiles, Whistling Birds, Doombots, gel, grenades, scrap storms, chattering teeth;
//  batarangs, Cap's shield, Stormbreaker, Mjolnir, sabers, daggers, boulders, the senate pod
// =====================================================================
function swarmType(m) { const n = (m.name || '').toUpperCase();
  if (/DOOMBOT|DRONE|SENTR/.test(n)) return 'bot'; if (/SCRAP|METAL|SHRAPNEL/.test(n)) return 'scrap'; if (/GEL/.test(n)) return 'gel';
  if (/GRENADE|BOMB/.test(n)) return 'grenade'; if (/TEETH/.test(n)) return 'teeth'; if (/BIRD/.test(n)) return 'bird'; if (/SPEAR/.test(n)) return 'spear'; return 'missile'; }
// where projectile i of n is at flight progress u (0 launch → 1 impact)
function swarmPos(path, i, n, u, x0, y0, tx, ty, side, S) {
  const r1 = rnd(i * 3 + 101), r2 = rnd(i * 3 + 102);
  if (path === 'spiral') { const e = eInOut(u), R = (130 + 90 * r1) * S * Math.sin(Math.PI * Math.min(1, u * 1.08)), a = u * 8.5 + i / n * 6.2832;
    return [lerp(x0, tx, e) + Math.cos(a) * R, lerp(y0, ty, e) + Math.sin(a) * R * .6 - Math.sin(u * Math.PI) * 110 * S]; }
  if (path === 'sky') { const sx = tx - side * (260 + 260 * r1), sy = ty - 1500 - 300 * r2, e = eIn(u); return [lerp(sx, tx, e), lerp(sy, ty, e)]; }
  if (path === 'arc') { const cx = lerp(x0, tx, .5) + (r2 - .5) * 220 * S, cy = Math.min(y0, ty) - (380 + 300 * r1) * S, e = u;
    return [(1 - e) * (1 - e) * x0 + 2 * (1 - e) * e * cx + e * e * tx, (1 - e) * (1 - e) * y0 + 2 * (1 - e) * e * cy + e * e * ty]; }
  if (path === 'straight') { const e = u; return [lerp(x0, tx, e), lerp(y0, ty, e) - Math.sin(e * Math.PI) * (40 + 80 * r1) * S]; }
  // homing: bursts out of the launcher in a fan, loops over, then dives onto the target (cubic Bézier)
  const fa = -Math.PI / 2 + side * ((n > 1 ? i / (n - 1) : .5) * 2.3 - 1.4) + (r2 - .5) * .3, L1 = (170 + 150 * r1) * S;
  const c1x = x0 + Math.cos(fa) * L1, c1y = y0 + Math.sin(fa) * L1, c2x = tx - side * (160 + 260 * r2) * S, c2y = ty - (160 + 220 * r1) * S, e = u * (.55 + .45 * u), v = 1 - e;
  return [v * v * v * x0 + 3 * v * v * e * c1x + 3 * v * e * e * c2x + e * e * e * tx, v * v * v * y0 + 3 * v * v * e * c1y + 3 * v * e * e * c2y + e * e * e * ty];
}
// cel rocket exhaust: flickering three-tone flame cone + hot glow (local coords, nozzle at origin pointing -x)
function exhaust(len, w, t, seed) {
  const f = .75 + .5 * rnd(TW(t * 2) + seed), L = len * f;
  softGlow(-L * .2, 0, w * 3.2, '#ff9a3a', .55);
  [[1, '#ff5a1a'], [.72, '#ffc23a'], [.42, '#ffffff']].forEach(([s, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(2, -w * s); ctx.quadraticCurveTo(-L * s * .45, -w * s * 1.1, -L * s, 0); ctx.quadraticCurveTo(-L * s * .45, w * s * 1.1, 2, w * s); ctx.closePath(); ctx.fill(); });
}
function swarmBody(type, s, t, i, P) {
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, 2.4 * s);
  if (type === 'missile' || type === 'bird' || type === 'spear') {
    const L = (type === 'spear' ? 30 : 20) * s, R = (type === 'spear' ? 3 : 4.4) * s;
    exhaust((type === 'spear' ? 22 : 26) * s, R * 1.3, t, i); ctx.translate(-L * .1, 0);
    if (type === 'bird') { ctx.fillStyle = '#7d8696'; ctx.beginPath(); ctx.moveTo(L * .2, 0); ctx.lineTo(-L * .7, -L * .85); ctx.lineTo(-L * .35, 0); ctx.lineTo(-L * .7, L * .85); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = '#7d8696'; for (const sy of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-L * .55, sy * R); ctx.lineTo(-L * 1.05, sy * R * 2.6); ctx.lineTo(-L * .95, sy * R); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    ctx.fillStyle = '#eef1f7'; ctx.beginPath(); ctx.roundRect(-L, -R, L * 1.6, R * 2, R); ctx.fill();
    ctx.fillStyle = '#9aa3b5'; ctx.fillRect(-L, R * .1, L * 1.55, R * .9);
    ctx.beginPath(); ctx.roundRect(-L, -R, L * 1.6, R * 2, R); ctx.stroke();
    ctx.fillStyle = type === 'spear' ? '#d9dde6' : '#d0202e'; ctx.beginPath(); ctx.moveTo(L * .6, -R); ctx.lineTo(L * (type === 'spear' ? 1.25 : .95), 0); ctx.lineTo(L * .6, R); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (type === 'bot') {   // a Doombot in flight: green hood and cape streaming back, steel mask, red eye slits, boot jets
    exhaust(30 * s, 5 * s, t, i); ctx.translate(14 * s, 0);
    ctx.fillStyle = '#1d6b3a'; ctx.beginPath(); ctx.moveTo(-4 * s, -9 * s); ctx.quadraticCurveTo(-26 * s, -14 * s + 6 * s * Math.sin(t * 30 + i), -40 * s, -4 * s); ctx.lineTo(-30 * s, 6 * s); ctx.lineTo(-6 * s, 4 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8c95a6'; ctx.beginPath(); ctx.roundRect(-14 * s, -6 * s, 24 * s, 12 * s, 4 * s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5d6577'; ctx.fillRect(-14 * s, 1 * s, 24 * s, 4 * s);
    ctx.fillStyle = '#b8c0cf'; ctx.beginPath(); ctx.arc(14 * s, -1 * s, 7 * s, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1d6b3a'; ctx.beginPath(); ctx.arc(13 * s, -2 * s, 8 * s, Math.PI * .85, Math.PI * 1.95); ctx.fill();
    ctx.fillStyle = '#ff2b2b'; ctx.fillRect(16 * s, -3 * s, 4 * s, 1.8 * s); softGlow(18 * s, -2 * s, 8 * s, '#ff2b2b', .5);
  } else if (type === 'grenade') { ctx.rotate(t * 14 + i);
    ctx.fillStyle = '#3c5a2a'; ctx.beginPath(); ctx.ellipse(0, 0, 8 * s, 10 * s, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#26391b'; ctx.beginPath(); ctx.ellipse(2 * s, 2 * s, 5 * s, 7 * s, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 8 * s, 10 * s, 0, 0, 6.2832); ctx.stroke(); ctx.fillStyle = '#9aa3b5'; ctx.fillRect(-3 * s, -14 * s, 6 * s, 5 * s); ctx.strokeRect(-3 * s, -14 * s, 6 * s, 5 * s);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-4 * s, -4 * s, 2 * s, 5 * s);
  } else if (type === 'gel') { const tq = TW(t + i * .3);
    ctx.fillStyle = P.deep || P.edge; ctx.beginPath(); blobSub(0, 0, 11 * s, i, tq, -1, 0, .5, 9, .2); ctx.fill(); ctx.fillStyle = P.edge; ctx.beginPath(); blobSub(1 * s, -1 * s, 8 * s, i + 3, tq, -1, 0, .4, 9, .2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(3 * s, -4 * s, 3 * s, 1.6 * s, -.5, 0, 6.2832); ctx.fill();
  } else if (type === 'teeth') { const o = Math.abs(Math.sin(t * 38 + i)) * 7 * s;
    for (const [sy, yy] of [[-1, -o], [1, o]]) { ctx.fillStyle = '#c8102e'; ctx.beginPath(); ctx.roundRect(-16 * s, yy + (sy < 0 ? -9 : 1) * s, 32 * s, 8 * s, 4 * s); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; for (let j = 0; j < 5; j++) { ctx.beginPath(); ctx.roundRect((-14 + j * 5.8) * s, yy + (sy < 0 ? -2 : -3) * s, 5 * s, 5 * s, 1.5 * s); ctx.fill(); ctx.stroke(); } }
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(-3 * s, 14 * s, 4 * s, 2.2 * s, 0, 0, 6.2832); ctx.ellipse(4 * s, 14 * s, 4 * s, 2.2 * s, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
  } else if (type === 'scrap') { ctx.rotate(t * (6 + 8 * rnd(i + 50)) + i); const n = 5 + Math.floor(rnd(i + 51) * 3), Q = [];
    for (let j = 0; j < n; j++) { const a = j / n * 6.2832, r = (8 + 14 * rnd(i * 9 + j)) * s; Q.push([Math.cos(a) * r * 1.4, Math.sin(a) * r * .7]); }
    ctx.fillStyle = '#4a5160'; ctx.beginPath(); polyPath(Q); ctx.fill(); ctx.fillStyle = '#9aa3b5'; ctx.beginPath(); ctx.moveTo(0, 0); for (let j = 0; j <= n / 2; j++) ctx.lineTo(Q[j][0], Q[j][1]); ctx.closePath(); ctx.fill();
    ctx.beginPath(); polyPath(Q); ctx.stroke(); ctx.strokeStyle = '#e6ecff'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(Q[0][0], Q[0][1]); ctx.lineTo(Q[1][0], Q[1][1]); ctx.stroke();
  }
}
// small cel explosion: white star frame → layered fireball that rises and shrinks → two-tone smoke pop
function miniBoom(x, y, k, R, P, seed, t, big) {
  if (k <= 0 || k >= 1) return;
  blastFX(x, y, k, R, '#ff7a1a', seed, { pal: BOOM, debris: !!big });
}
const HIT = { col: '#ffe38a', edge: '#ffc23a', deep: '#e0701a', mid: '#fff2b8', core: '#ffffff', line: '#ffffff', glow: '#ffd84a', ink: '#2a1a06' };
const DUST = { col: '#a8957f', edge: '#8a7a6c', deep: '#4a3e35', mid: '#cdbca4', core: '#f3ead8', line: '#ffffff', glow: '#bfae96', ink: '#1a120c' };
const BOOM = { col: '#ff7a1a', edge: '#ff4a14', deep: '#b3121c', mid: '#ffc23a', core: '#fff6d8', line: '#ffffff', glow: '#ff8a3c', ink: '#2a0a06' };
function swarmFX(m, d, P, p0, p1, k, t, sc, pathOverride) {
  const type = swarmType(m), n = Math.max(1, d.count || 8), path = pathOverride || d.path || 'homing', [x0, y0] = p0, [x1, y1] = p1, side = x1 >= x0 ? 1 : -1;
  const S = clamp((d.size || 1) * sc * 1.25, 1.15, 2.4), F = path === 'sky' ? .3 : path === 'spiral' ? .5 : .42, spread = path === 'sky' ? .45 : .3;
  const gs = type === 'gel' ? 1.8 : 1, smoky = type === 'missile' || type === 'bird' || type === 'spear' || type === 'bot' || type === 'grenade', bs = gs * (type === 'bot' ? 1.15 : type === 'scrap' ? 1.3 : 1) * S * (path === 'sky' ? 1.4 : 1);
  const items = [];
  for (let i = 0; i < n; i++) { const st = (i / n) * spread + rnd(i + 77) * .04, u = (k - st) / F; if (u <= 0) continue;
    const Sp = Math.min(S, 1.3), tx = x1 + (rnd(i + 7) - .5) * 170 * Sp, ty = y1 + (rnd(i + 8) - .5) * 200 * Sp;
    const boomAt = type === 'gel' ? Math.max(st + F, .66 + i / n * .22) : st + F;
    items.push({ i, st, u, tx, ty, boomAt, pos: q => swarmPos(path, i, n, clamp(q), x0, y0, tx, ty, side, S) }); }
  // 1) smoke trails, two cel tones, one merged fill each; puffs swell, curl and drift up, then shrink away
  if (smoky) {   // ribbon of smoke per projectile: width swells with age then pinches out; two cel tones + boiling bumps
    const tr = items.map(it => { const J = type === 'grenade' ? 12 : 30, du = type === 'grenade' ? .03 : .018, pts = [];
      for (let j = 0; j <= J; j++) { const uj = Math.min(it.u, 1) - j * du; if (uj <= .01) break; const age = (it.u - uj) * F / .36; if (age >= 1) break;
        const [px, py] = it.pos(uj), w = (3 + 16 * Math.min(1, age * 2)) * S * (type === 'grenade' ? .5 : 1) * (1 - Math.pow(age, 1.5)), cu = vn(uj * 9 + it.i * 3.7, it.i) * 12 * S * age;
        pts.push([px + cu, py - 22 * S * age + cu * .5, w, j]); } return pts; });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [c, ws, dy] of [['#141118', 1, .22], ['#2c2833', .78, 0], ['#454050', .38, -.3]]) { ctx.strokeStyle = c; ctx.fillStyle = c;
      for (const pts of tr) { for (let j = 1; j < pts.length; j++) { const [ax, ay, aw] = pts[j - 1], [bx, by, bw] = pts[j], w = (aw + bw) / 2 * ws; if (w < .8) continue;
          ctx.lineWidth = w * 2; ctx.beginPath(); ctx.moveTo(ax, ay + aw * dy); ctx.lineTo(bx, by + bw * dy); ctx.stroke(); }
        ctx.beginPath(); for (let j = 2; j < pts.length; j += 3) { const [x, y, w, jj] = pts[j], r = w * ws * (.95 + .5 * rnd(jj + 13)); if (r < 1) continue; const ox = (rnd(jj + 5) - .5) * w * .8; ctx.moveTo(x + ox + r, y + w * dy - w * .25); ctx.arc(x + ox, y + w * dy - w * .25, r, 0, 6.2832); } ctx.fill(); } }
    ctx.restore(); }
  else { ctx.save(); ctx.lineCap = 'round';   // non-smoking projectiles get cel speed streaks
    for (const it of items) { if (it.u >= 1) continue; const [ax, ay] = it.pos(it.u), [bx, by] = it.pos(it.u - .1);
      ctx.strokeStyle = type === 'scrap' ? 'rgba(230,236,255,.6)' : hexA(P.edge, .55); ctx.lineWidth = 4 * S; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
    ctx.restore();
    if (type === 'scrap') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(190,120,255,.35)'; ctx.lineWidth = 2;   // magnetic field lines binding the storm
      for (let j = 0; j < 4; j++) { const a0 = t * 3 + j * 1.6; ctx.beginPath(); ctx.ellipse(lerp(x0, x1, clamp(k * 1.4)), lerp(y0, y1, clamp(k * 1.4)) - 40, (180 + 30 * j) * S, (70 + 14 * j) * S, a0 * .1, a0, a0 + 2.4); ctx.stroke(); } ctx.restore(); } }
  // 2) bodies, oriented along their flight
  for (const it of items) { if (it.u >= 1) { if (type === 'gel' && k < it.boomAt) { const w = .8 + .2 * Math.sin(t * 20 + it.i); ctx.save(); ctx.translate(it.tx, it.ty); ctx.scale(1.4 * w, .8 / w); swarmBody('gel', S * 1.8, t, it.i, P); ctx.restore(); softGlow(it.tx, it.ty, 30 * S, P.glow, .35 + .3 * Math.sin(t * 30)); } continue; }
    const [ax, ay] = it.pos(it.u), [bx, by] = it.pos(it.u - .015); ctx.save(); ctx.translate(ax, ay);
    if (type !== 'teeth' && type !== 'grenade') ctx.rotate(Math.atan2(ay - by, ax - bx)); else if (side < 0) ctx.scale(-1, 1);
    swarmBody(type, bs, t, it.i, P); ctx.restore();
    if (path !== 'sky' && it.u < .1 && it.i % 3 === 0 && (type === 'missile' || type === 'bird' || type === 'bot')) popFX(x0, y0, it.u / .1, 12 * S, BOOM, it.i); }   // launch puff
  // 3) staggered chain of explosions
  for (const it of items) { const kk = (k - it.boomAt) / .34; if (kk <= 0 || kk >= 1) continue;
    if (type === 'scrap') { popFX(it.tx, it.ty, kk, 34 * S, P, it.i); for (let j = 0; j < 3; j++) { const a = -Math.PI / 2 + (rnd(it.i * 5 + j) - .5) * 2.4, v = (80 + 120 * rnd(it.i + j)) * S * kk; rock(it.tx + Math.cos(a) * v, it.ty + Math.sin(a) * v + 300 * kk * kk, 8 * S * (1 - kk * .4), t * 6 + j, it.i + j, '#cfd6e6'); } }
    else miniBoom(it.tx, it.ty, kk, (type === 'gel' ? 70 : type === 'bot' ? 66 : 50) * S, P, it.i, t, it.i === n - 1); }
  return true;
}

function thrownShape(m) { if (m.shape) return m.shape; const n = (m.name || '').toUpperCase();
  if (/SHIELD/.test(n)) return 'shield'; if (/BATARANG/.test(n)) return 'batarang'; if (/STORMBREAKER|AXE/.test(n)) return 'axe'; if (/HAMMER|MJOLNIR/.test(n)) return 'hammer';
  if (/SABER|LIGHTSABER/.test(n)) return 'saber'; if (/DAGGER|KNIFE|KUNAI/.test(n)) return 'daggers'; if (/POD/.test(n)) return 'pod'; if (/BOULDER|ROCK|TABLE|MUDHORN/.test(n)) return 'rock'; return 'disc'; }
// the object itself, at spin angle a, local coords (the hand-painted prop the audience recognises)
function propBody(sh, s, a, t, col, P, m, i) {
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
  if (sh === 'shield') { const sq = .32 + .68 * Math.abs(Math.cos(t * 6.5)); ctx.rotate(a * .15); ctx.scale(1, sq); ctx.rotate(a);
    [[46, '#b80d26'], [36, '#eef1f8'], [26, '#b80d26'], [17, '#1d3f9e']].forEach(([r, c]) => disc(0, 0, r * s, c));
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const aa = j / 10 * 6.2832 - 1.5708, r = (j % 2 ? 6.5 : 16) * s; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 46 * s, -.3, 2.6); ctx.arc(-8 * s, -8 * s, 44 * s, 2.6, -.3, true); ctx.fill(); ctx.restore();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 46 * s, 0, 6.2832); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(0, 0, 42 * s, 3.6, 4.7); ctx.stroke(); }
  else if (sh === 'batarang') { ctx.rotate(a); const B = [[0, -6], [10, -14], [16, -8], [36, -15], [27, 0], [36, 11], [14, 4], [0, 12], [-14, 4], [-36, 11], [-27, 0], [-36, -15], [-16, -8], [-10, -14]];
    ctx.fillStyle = '#17171e'; ctx.beginPath(); B.forEach(([x, y], j) => (j ? ctx.lineTo : ctx.moveTo).call(ctx, x * s, y * s)); ctx.closePath(); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = '#8e97aa'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(10 * s, -14 * s); ctx.lineTo(16 * s, -8 * s); ctx.lineTo(36 * s, -15 * s); ctx.moveTo(-10 * s, -14 * s); ctx.lineTo(-16 * s, -8 * s); ctx.lineTo(-36 * s, -15 * s); ctx.stroke(); }
  else if (sh === 'axe' || sh === 'hammer') { ctx.rotate(a); ctx.lineWidth = 3;
    ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.roundRect(-4.5 * s, -10 * s, 9 * s, 78 * s, 3 * s); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#3e2a16'; ctx.lineWidth = 2; for (let j = 0; j < 5; j++) { ctx.beginPath(); ctx.moveTo(-4 * s, (6 + j * 12) * s); ctx.lineTo(4 * s, (12 + j * 12) * s); ctx.stroke(); } ctx.strokeStyle = INK; ctx.lineWidth = 3;
    if (sh === 'axe') { ctx.fillStyle = '#6b7384'; ctx.beginPath(); ctx.moveTo(4 * s, -6 * s); ctx.quadraticCurveTo(30 * s, -30 * s, 48 * s, -44 * s); ctx.quadraticCurveTo(40 * s, -10 * s, 50 * s, 26 * s); ctx.quadraticCurveTo(28 * s, 10 * s, 4 * s, 10 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a9b1c0'; ctx.beginPath(); ctx.moveTo(4 * s, -6 * s); ctx.quadraticCurveTo(30 * s, -30 * s, 48 * s, -44 * s); ctx.quadraticCurveTo(42 * s, -14 * s, 46 * s, 8 * s); ctx.quadraticCurveTo(26 * s, -2 * s, 4 * s, 2 * s); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.moveTo(48 * s, -44 * s); ctx.quadraticCurveTo(40 * s, -10 * s, 50 * s, 26 * s); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.fillStyle = '#5d6577'; ctx.beginPath(); ctx.roundRect(-20 * s, -10 * s, 16 * s, 20 * s, 3 * s); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = '#5d6577'; ctx.beginPath(); ctx.roundRect(-28 * s, -32 * s, 56 * s, 30 * s, 4 * s); ctx.fill(); ctx.fillStyle = '#aab2c2'; ctx.fillRect(-28 * s, -32 * s, 56 * s, 13 * s); ctx.beginPath(); ctx.roundRect(-28 * s, -32 * s, 56 * s, 30 * s, 4 * s); ctx.stroke();
      ctx.strokeStyle = '#3e2a16'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 76 * s, 7 * s, 10 * s, 0, 0, 6.2832); ctx.stroke(); } }
  else if (sh === 'saber' || sh === 'saber2') { ctx.rotate(a); const bc = hx6(m.blade || col), BP = pal(bc), L = 92 * s;
    for (const dd of sh === 'saber2' ? [1, -1] : [1]) { ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(BP.glow || bc, .45); ctx.lineWidth = 20 * s; ctx.beginPath(); ctx.moveTo(dd * 16 * s, 0); ctx.lineTo(dd * L, 0); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = BP.edge; ctx.lineWidth = 10 * s; ctx.beginPath(); ctx.moveTo(dd * 16 * s, 0); ctx.lineTo(dd * L, 0); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5 * s; ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = '#aab2c2'; ctx.beginPath(); ctx.roundRect(-16 * s, -4.5 * s, 32 * s, 9 * s, 2 * s); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke(); ctx.fillStyle = '#2b2f3a'; ctx.fillRect(-6 * s, -4.5 * s, 4 * s, 9 * s); ctx.fillRect(2 * s, -4.5 * s, 3 * s, 9 * s); }
  else if (sh === 'daggers') { ctx.fillStyle = '#d9dde6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(34 * s, 0); ctx.lineTo(0, -6 * s); ctx.lineTo(0, 6 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.edge; ctx.beginPath(); ctx.moveTo(34 * s, 0); ctx.lineTo(0, 0); ctx.lineTo(0, 6 * s); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#2a2a33'; ctx.fillRect(-14 * s, -3 * s, 14 * s, 6 * s); ctx.fillRect(-2 * s, -9 * s, 4 * s, 18 * s); }
  else if (sh === 'rock' || sh === 'pod') { ctx.rotate(a);
    if (sh === 'pod') { ctx.lineWidth = 4; ctx.fillStyle = '#545a68'; ctx.beginPath(); ctx.moveTo(-62 * s, -8 * s); ctx.quadraticCurveTo(-50 * s, 46 * s, 0, 50 * s); ctx.quadraticCurveTo(50 * s, 46 * s, 62 * s, -8 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#727886'; ctx.beginPath(); ctx.moveTo(-62 * s, -8 * s); ctx.quadraticCurveTo(-46 * s, 30 * s, 0, 34 * s); ctx.quadraticCurveTo(-30 * s, 20 * s, -36 * s, -8 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9ea4b2'; ctx.beginPath(); ctx.ellipse(0, -8 * s, 62 * s, 14 * s, 0, 0, 6.2832); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#4a4f5c'; ctx.beginPath(); ctx.ellipse(0, -9 * s, 50 * s, 9 * s, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#d8b64a'; ctx.fillRect(-40 * s, 14 * s, 80 * s, 4 * s); }
    else { const Q = []; for (let j = 0; j < 11; j++) { const aa = j / 11 * 6.2832, r = (52 + 16 * rnd(j + 40 + i)) * s; Q.push([Math.cos(aa) * r * 1.1, Math.sin(aa) * r * .9]); }
      ctx.fillStyle = '#3e3229'; ctx.beginPath(); polyPath(Q); ctx.fill(); ctx.fillStyle = '#6e5c4d'; ctx.beginPath(); ctx.moveTo(Q[5][0] * .2, Q[5][1] * .2); for (let j = 6; j <= 11; j++) ctx.lineTo(Q[j % 11][0] * .94, Q[j % 11][1] * .94); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 4; ctx.beginPath(); polyPath(Q); ctx.stroke(); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-10 * s, -20 * s); ctx.lineTo(4 * s, 0); ctx.lineTo(-4 * s, 18 * s); ctx.moveTo(4 * s, 0); ctx.lineTo(24 * s, 6 * s); ctx.stroke(); } }
  else { ctx.rotate(a); ctx.lineWidth = 2.5; ctx.fillStyle = P.edge; ctx.beginPath(); for (let j = 0; j < 4; j++) { const aa = j * 1.5708; ctx.lineTo(Math.cos(aa) * 34 * s, Math.sin(aa) * 34 * s); ctx.lineTo(Math.cos(aa + .5) * 9 * s, Math.sin(aa + .5) * 9 * s); } ctx.closePath(); ctx.fill(); ctx.stroke(); disc(0, 0, 7 * s, '#ffffff'); }
}
function thrownFX(m, d, P, p0, p1, k, t, sc) {
  const sh = thrownShape(m), [x0, y0] = p0, [x1, y1] = p1, side = x1 >= x0 ? 1 : -1, col = hx6(m.color || '#c7ccd6');
  if (/SPEAR/.test((m.name || '').toUpperCase())) return swarmFX(m, { ...d, count: d.count || 2, path: 'straight' }, P, p0, p1, k, t, sc);
  if (/TEETH/.test((m.name || '').toUpperCase())) return swarmFX(m, { ...d, count: d.count || 3, path: d.path === 'straight' ? 'arc' : d.path }, P, p0, p1, k, t, sc);
  const S = (sh === 'rock' || sh === 'pod') ? clamp((d.size || 1) * sc * .7, .9, 1.6) : clamp((d.size || 1) * sc * 1.2, 1, 2.4), heavy = sh === 'rock' || sh === 'pod', back = sh === 'shield' || sh === 'axe' || sh === 'hammer' || sh === 'saber' || sh === 'saber2';
  const n = sh === 'batarang' || sh === 'daggers' ? Math.max(2, d.count || 3) : 1, F = heavy ? .46 : .36, spin = { shield: 24, batarang: 34, axe: 22, hammer: 18, saber: 30, saber2: 30, rock: 3.5, pod: 2, disc: 32 }[sh] || 0;
  const path = d.path || 'straight', L0 = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L0, ny = (x1 - x0) / L0;
  for (let i = 0; i < n; i++) { const st = i * .06, ko = k - st; if (ko <= 0) continue; const off = n > 1 ? (i - (n - 1) / 2) * 34 * S : 0;
    const tx = x1 + (n > 1 ? (rnd(i + 3) - .5) * 60 : 0), ty = y1 + off * .8;
    const out = q => { const e = heavy ? q * (.4 + .6 * q) : eOut(q) * .3 + q * .7; let px = lerp(x0, tx, e), py = lerp(y0, ty, e) + off * Math.sin(e * Math.PI) * .6;
      if (path === 'arc' || heavy) py -= Math.sin(e * Math.PI) * (heavy ? 220 : 150) * Math.min(S, 1.5);
      if (path === 'spiral') { const a = e * 6.2832 * 2.2, R = 60 * S * Math.sin(e * Math.PI); px += nx * Math.cos(a) * R; py += ny * Math.cos(a) * R - Math.sin(a) * R * .35; }
      return [px, py]; };
    // shield ricochets off the target, off the ground, and back to the hand; blades boomerang back
    const ret = q => { if (sh === 'shield') { const bx = tx - side * 260 * S, by = ty + 230, e = eInOut(q), v = 1 - e, c1x = lerp(tx, bx, .5), c1y = by + 40;
        return q < .4 ? [lerp(tx, bx, eOut(q / .4)), lerp(ty, by, eIn(q / .4))] : (() => { const r = (q - .4) / .6, w = 1 - r, cx = lerp(bx, x0, .5), cy = Math.min(by, y0) - 260 * S; return [w * w * bx + 2 * w * r * cx + r * r * x0, w * w * by + 2 * w * r * cy + r * r * y0]; })(); }
      const e = eInOut(q), cx = lerp(tx, x0, .5), cy = Math.min(ty, y0) - 220 * S, w = 1 - e; return [w * w * tx + 2 * w * e * cx + e * e * x0, w * w * ty + 2 * w * e * cy + e * e * y0]; };
    const u = ko / F, R2 = .55 - st, at = q => q < 1 ? out(q) : ret(clamp((q - 1) * F / R2));
    const alive = u < 1 || (back && (u - 1) * F < R2), hitK = ko - F;
    if (alive) { const [px, py] = at(u), [qx, qy] = at(u - .03), [rx, ry] = at(u - .09), dir = Math.atan2(py - qy, px - qx), a = t * spin * (side) + i;
      // speed lines + trailing smear ghosts along the path
      ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.45)'; for (let j = 0; j < 3; j++) { const o = (j - 1) * 7 * S, [sx, sy] = at(u - .03 - j * .01); ctx.lineWidth = (j === 1 ? 2.5 : 1.5) * S; ctx.beginPath(); ctx.moveTo(sx + nx * o, sy + ny * o); ctx.lineTo(rx + nx * o, ry + ny * o); ctx.stroke(); } ctx.restore();
      if (heavy) { ctx.save(); ctx.fillStyle = 'rgba(190,175,160,.5)'; ctx.beginPath(); for (let j = 1; j < 6; j++) { const [sx, sy] = at(u - j * .05), r = (10 + 6 * j) * S * (1 - j / 7); ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, 6.2832); } ctx.fill(); ctx.restore(); }
      if (spin > 8) {   // spin smear: a cel motion-blur disc behind the leading edge
        const R = { shield: 48, batarang: 36, axe: 60, hammer: 52, saber: 92, saber2: 92, disc: 34 }[sh] * S, sweep = 2.6;
        ctx.save(); ctx.translate(px, py); if (sh === 'shield') ctx.scale(1, .4 + .6 * Math.abs(Math.cos(t * 6.5)));
        const sc2 = sh.startsWith('saber') ? pal(hx6(m.blade || col)) : P, base = sh === 'shield' ? '#d8dde8' : sh === 'batarang' ? '#3a3d4a' : sh === 'axe' || sh === 'hammer' ? '#aab2c2' : sc2.edge;
        ctx.globalCompositeOperation = sh.startsWith('saber') ? 'lighter' : 'source-over';
        ctx.globalAlpha = sh.startsWith('saber') ? .5 : .32; ctx.strokeStyle = base; ctx.lineWidth = R * .5; ctx.beginPath(); ctx.arc(0, 0, R * .72, a - side * sweep, a, side < 0); ctx.stroke();
        ctx.globalAlpha = sh.startsWith('saber') ? .9 : .55; ctx.lineWidth = R * .14; ctx.strokeStyle = sh.startsWith('saber') ? '#ffffff' : base; ctx.beginPath(); ctx.arc(0, 0, R * .95, a - side * sweep * .55, a, side < 0); ctx.stroke();
        if (sh.startsWith('saber')) { ctx.globalAlpha = .28; ctx.strokeStyle = sc2.edge; ctx.lineWidth = 7 * S; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.stroke(); if (sh === 'saber2') { ctx.beginPath(); ctx.arc(0, 0, R * .72, a + Math.PI - side * sweep, a + Math.PI, side < 0); ctx.lineWidth = R * .5; ctx.globalAlpha = .45; ctx.stroke(); } }
        ctx.restore(); }
      ctx.save(); ctx.translate(px, py); const pz = path === 'spiral' ? 1 + .22 * Math.sin(u * 6.2832 * 2.2) : 1;
      if (sh === 'daggers') { ctx.rotate(dir); propBody(sh, S, 0, t, col, P, m, i); } else { ctx.scale(pz, pz); propBody(sh, S, sh === 'shield' ? a : a, t, col, P, m, i); }
      ctx.restore();
      if (sh === 'axe' || sh === 'hammer') for (let j = 0; j < 2; j++) { const tq = TW(t) + j * 7; if (rnd(tq) < .35) continue; const aa = rnd(tq + 1) * 6.2832; jagBolt(px, py, px + Math.cos(aa) * 90 * S, py + Math.sin(aa) * 90 * S, '#8fe3ff', tq, 2.5 * S, { forks: 1, depth: 4 }); }
      if (sh === 'pod') { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 3; for (let j = 0; j < 2; j++) { const r = (90 + 30 * ((t * 2 + j * .5) % 1)) * S; ctx.beginPath(); ctx.ellipse(px, py + 10 * S, r, r * .6, 0, 0, 6.2832); ctx.stroke(); } ctx.restore(); } }
    // impact
    const kk = hitK / .38; if (kk > 0 && kk < 1) { const ix = tx, iy = ty;
      if (heavy) { blastFX(ix, iy + 20, kk, 110 * S, '#8a7a6c', 17 + i, { pal: DUST, debris: true });
        for (let j = 0; j < 7; j++) { const aa = -Math.PI / 2 + (rnd(j + 60) - .5) * 2.6, v = (180 + 260 * rnd(j + 61)) * S * eOut(kk); rock(ix + Math.cos(aa) * v, iy + Math.sin(aa) * v + 520 * kk * kk, (12 + 14 * rnd(j + 62)) * S * (1 - kk * .3), t * 5 + j, j + 70, sh === 'pod' ? '#e6ecff' : '#b8a48c'); } }
      else if (d.impact === 'blast' && sh !== 'shield') miniBoom(ix, iy, kk, 70 * S, P, i + 9, t);
      else { popFX(ix, iy, kk, 40 * S, sh === 'axe' || sh === 'hammer' ? pal('#8fe3ff') : sh.startsWith('saber') ? pal(hx6(m.blade || col)) : HIT, i + 3);
        if (d.impact === 'cut' || sh === 'batarang' || sh.startsWith('saber')) cutArc(ix, iy, 260 * S, Math.atan2(y1 - y0, x1 - x0) + .5 + i * .4, .9, 9 * S, clamp(kk * 4), clamp((kk - .3) / .7), sh.startsWith('saber') ? pal(hx6(m.blade || col)) : P);
        if (typeof sparkShower === 'function') sparkShower(ix, iy, kk, '#ffe9a8', .7, i * 11 + 5); } }
  }
  return true;
}

// =====================================================================
//  SIGNATURES (round 3): tendrils (Lasso of Truth, web grenades, eldritch whips, Crimson Bands, symbiote, chain),
//  fist barrages, the Lantern construct fist, coloured pushes (Hex, kinetic, Haki, mind control, pole shift),
//  curving Omega beams, invisible Dismantle cuts, the World-Cutting Slash, Zoltraak magic circles, Quincy arrows,
//  truth-seeking balls, chaos wisps, shadow soldiers, black rain
// =====================================================================
// closed outline around a polyline, half-width wf(q) (q = 0 base → 1 tip)
function taperPath(pts, wf) {
  const n = pts.length; if (n < 2) return; const A = [], B = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = wf(i / (n - 1));
    A.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); B.push([pts[i][0] - nx * w, pts[i][1] - ny * w]); }
  ctx.moveTo(A[0][0], A[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(A[i][0], A[i][1]); for (let i = n - 1; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]); ctx.closePath();
}
function strokePts(pts, w, col, a = 1) { if (pts.length < 2 || w <= 0) return; ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); polyPath(pts, false); ctx.stroke(); ctx.globalAlpha = 1; }
// a reaching tendril from (x0,y0) toward (x1,y1), grown to fraction u; travelling wave, bow sideways, lift upward
function reachPts(x0, y0, x1, y1, u, o = {}) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = o.N || 26, pts = [];
  for (let j = 0; j <= N; j++) { const q = j / N * u, env = Math.pow(Math.sin(q * Math.PI), .6) * (q < 1 ? 1 : 0);
    const off = (o.bow || 0) * L * Math.sin(q * Math.PI) + (o.amp || 0) * Math.sin(q * (o.freq || 8) - (o.t || 0) * (o.spd || 12) + (o.seed || 0) * 2.7) * (u < 1 ? Math.sin(Math.min(1, q / Math.max(u, .01)) * Math.PI * .5 + q * 1.4) : env);
    pts.push([x0 + dx * q + nx * off, y0 + dy * q + ny * off - (o.lift || 0) * L * Math.sin(q * Math.PI)]); }
  return pts;
}
// evenly spaced samples along a polyline: [x, y, angle]
function resample(pts, step) {
  const out = []; let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
    let s = carry; while (s <= l) { out.push([ax + (bx - ax) * s / l, ay + (by - ay) * s / l, a]); s += step; } carry = s - l; }
  return out;
}
function star4(x, y, r, col, rot = 0) { if (r <= .5) return; ctx.fillStyle = col; ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = rot + j / 8 * 6.2832, q = j % 2 ? .18 : 1; ctx.lineTo(x + Math.cos(a) * r * q, y + Math.sin(a) * r * q); } ctx.closePath(); ctx.fill(); }
// flat rune circle (Zoltraak, Strange's mandalas, sorcery): seen at an angle facing along `ang`; o.face = facing camera
function magicCircle(x, y, r, ang, col, t, a = 1, o = {}) {
  if (r < 3 || a <= 0) return; const P = pal(col), sq = o.face ? 1 : (o.sq || .42), spin = t * (o.spin || 1.6);
  ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'lighter'; softGlow(x, y, r * 1.3, P.glow, .45); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sq, 1); ctx.lineCap = 'round';
  const ring = (rr, lw, c) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, rr, 0, 6.2832); ctx.stroke(); };
  ring(r, r * .075 + 2, P.edge); ring(r, r * .025 + 1, '#ffffff'); ring(r * .8, r * .04 + 1.5, P.edge); ring(r * .8, r * .012 + 1, '#ffffff');
  ctx.save(); ctx.rotate(spin); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * .022 + 1; ctx.beginPath();
  for (let j = 0; j < 24; j++) { const aa = j / 24 * 6.2832, r0 = r * .83, r1 = r * (j % 3 ? .9 : .96); ctx.moveTo(Math.cos(aa) * r0, Math.sin(aa) * r0); ctx.lineTo(Math.cos(aa) * r1, Math.sin(aa) * r1);
    if (j % 4 === 1) { const am = aa + .07; ctx.moveTo(Math.cos(am) * r * .86, Math.sin(am) * r * .86); ctx.arc(Math.cos(am) * r * .9, Math.sin(am) * r * .9, r * .03, am + Math.PI, am + Math.PI * 3); } }
  ctx.stroke(); ctx.restore();
  ctx.save(); ctx.rotate(-spin * 1.4); for (const [c, lw] of [[P.edge, r * .05 + 1.5], ['#ffffff', r * .016 + 1]]) { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath();
    for (let tri = 0; tri < 2; tri++) for (let j = 0; j <= 3; j++) { const aa = tri * Math.PI / 3 + j / 3 * 6.2832 - Math.PI / 2; (j ? ctx.lineTo : ctx.moveTo).call(ctx, Math.cos(aa) * r * .78, Math.sin(aa) * r * .78); } ctx.stroke(); }
  ctx.restore(); ring(r * .36, r * .035 + 1, P.edge); ring(r * .36, r * .012 + 1, '#ffffff'); disc(0, 0, r * .12, '#ffffff');
  ctx.restore();
}
const CASTER = /ZOLTRAAK|MANA RELEASE|ELDRITCH|CRIMSON BANDS|MIRROR DIMENSION|SORCERY|MYSTIC BOLT/;
// a scarlet chaos-magic wisp along a polyline: deep → scarlet → pink-white core, curling licks
function chaosWisp(pts, w, t, seed, a = 1) {
  if (pts.length < 3 || a <= 0) return; ctx.save(); ctx.globalAlpha = a;
  const wf = s => q => w * s * Math.pow(Math.sin(Math.min(1, q) * Math.PI), .7) * (1 + .25 * vn(q * 7 - t * 9 + seed));
  ctx.globalCompositeOperation = 'lighter'; strokePts(pts, w * 3.2, '#ff1f4b', .22 * a); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
  ctx.fillStyle = '#7a0018'; ctx.beginPath(); taperPath(pts, wf(1.35)); ctx.fill(); ctx.fillStyle = '#ff1f4b'; ctx.beginPath(); taperPath(pts, wf(1)); ctx.fill(); ctx.fillStyle = '#ffc6d3'; ctx.beginPath(); taperPath(pts, wf(.32)); ctx.fill();
  ctx.strokeStyle = '#ff5a7a'; ctx.lineWidth = Math.max(1.5, w * .22); ctx.lineCap = 'round'; const tq = TW(t);
  for (let i = 1; i < 4; i++) { const p = pts[Math.floor(pts.length * (i / 4 + .05 * rnd(seed + i + tq)))]; if (!p) continue; const r = w * (1.6 + 1.6 * rnd(seed * 3 + i)), a0 = rnd(seed + i * 7 + tq) * 6.2832; ctx.beginPath(); for (let j = 0; j <= 10; j++) { const q = j / 10, aa = a0 + q * 4.2, rr = r * (1 - q * .7); ctx.lineTo(p[0] + Math.cos(aa) * rr, p[1] + Math.sin(aa) * rr); } ctx.stroke(); }
  ctx.restore();
}
// chaos wisps twisting around a beam (Reality Unravel)
function beamWisps(x0, y0, x1, y1, w, t) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let i = 0; i < 5; i++) { const pts = []; for (let j = 0; j <= 34; j++) { const q = j / 34, ph = q * L / (w * 3.2) - t * 9 + i * 1.257, r = w * (1.15 + .25 * Math.sin(q * 9 + i)) * Math.sin(Math.min(1, q * 6) * Math.PI / 2); pts.push([x0 + ux * L * q - uy * Math.sin(ph) * r, y0 + uy * L * q + ux * Math.sin(ph) * r]); }
    chaosWisp(pts, w * .16, t, i * 11, .95); }
}
// colourless pressure hit: a wall of dust shoved outward along the blow, grit and chips, no glow
function dustBurst(x, y, k, R, ux, seed) {
  if (k <= 0 || k >= 1) return; const e = eOut(k), tq = TW(k * 3 + seed), sh = 1 - clamp((k - .55) / .45); ctx.save();
  for (const [c, s2, dy] of [['#5e5248', 1, 0], ['#8a7a6c', .75, -.25], ['#b8a690', .45, -.4]]) { ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = (rnd(i + seed) - .5) * 2.6 + (ux >= 0 ? 0 : Math.PI), d = R * (.3 + 1.6 * rnd(i + seed + 1)) * e, rr = R * (.35 + .3 * rnd(i + 4)) * (.6 + .8 * e) * s2 * sh; if (rr < 2) continue; blobSub(x + Math.cos(a) * d, y + Math.sin(a) * d * .35 - R * .5 * e + dy * R, rr, i + seed, tq, ux, -.4, .4, 10, .18); }
    ctx.fill(); }
  for (let i = 0; i < 10; i++) { const a = -Math.PI * (.1 + .8 * rnd(i + seed + 20)), v = R * (2 + 2.5 * rnd(i + 21)); rock(x + Math.cos(a) * v * e + ux * R * 2 * e, y + Math.sin(a) * v * e + R * 3 * k * k, R * (.05 + .06 * rnd(i + 22)), k * 8 + i, i + seed, null); }
  ctx.restore();
}
function hakiBolt(x0, y0, x1, y1, seed, w) { const pts = jagPts(x0, y0, x1, y1, seed, .24, 5); ctx.save(); ctx.lineJoin = 'bevel'; ctx.lineCap = 'round'; strokePts(pts, w * 2, '#ff2b3b'); strokePts(pts, w * 1.55, '#050003');
  for (let f = 0; f < 2; f++) { const at = 3 + Math.floor(rnd(seed * 5 + f) * (pts.length - 6)), [bx, by] = pts[at] || pts[0], a = Math.atan2(y1 - y0, x1 - x0) + (rnd(seed + f * 3.3) - .5) * 1.8, fl = Math.hypot(x1 - x0, y1 - y0) * (.15 + .2 * rnd(seed + f)); const F = jagPts(bx, by, bx + Math.cos(a) * fl, by + Math.sin(a) * fl, seed * 3 + f, .3, 3); strokePts(F, w * 1.1, '#ff2b3b'); strokePts(F, w * .6, '#050003'); }
  ctx.restore(); }
// ---------- TENDRILS ----------
function tendrilFX(m, d, P, p0, p1, k, t, sc) {
  const name = (m.name || '').toUpperCase(), S = clamp((d.size || 1) * sc, .8, 2.4);
  if (/LASSO/.test(name)) return lassoFX(m, d, p0, p1, k, t, S);
  if (/WEB/.test(name)) return webFX(m, d, p0, p1, k, t, S);
  if (/CRIMSON|BANDS/.test(name)) return bandsFX(m, d, P, p0, p1, k, t, S);
  if (/CHAIN/.test(name)) return chainFX(m, d, P, p0, p1, k, t, S);
  if (/ELDRITCH|WHIP|MAGIC/.test(name)) return eldritchFX(m, d, P, p0, p1, k, t, S);
  return symbioteFX(m, d, P, p0, p1, k, t, S);
}
// Lasso of Truth: a braided gold rope flies out with an open loop, drops over the target and cinches in coils
function lassoFX(m, d, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, G = { glow: '#ffc21a', deep: '#9a5200', edge: '#f0a500', mid: '#ffd84a', core: '#fff8cc' }, tx = x1, ty = y1 - 20 * S, L = Math.hypot(tx - x0, ty - y0);
  const fly = eOut(clamp(k / .3)), bind = clamp((k - .28) / .22), cinch = eOut(bind); let pts;
  if (bind <= 0) pts = reachPts(x0, y0, tx, ty - 150 * S * (1 - fly), fly, { lift: .22, amp: 28 * S, freq: 7, spd: 15, t, seed: 1, N: 30 });
  else { pts = []; for (let j = 0; j <= 30; j++) { const q = j / 30; pts.push([lerp(x0, tx, q), lerp(y0, ty, q) - L * .2 * (1 - cinch) * Math.sin(q * Math.PI) + Math.sin(q * Math.PI * 4 - t * 42) * 7 * S * (1 - cinch) * Math.sin(q * Math.PI)]); } }
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter'; strokePts(pts, 30 * S, G.glow, .22); ctx.globalCompositeOperation = 'source-over';
  strokePts(pts, 11 * S, G.deep); strokePts(pts, 7.5 * S, G.edge); strokePts(pts, 3 * S, G.core);
  ctx.strokeStyle = G.deep; ctx.lineWidth = 2 * S; ctx.beginPath(); for (const [x, y, a] of resample(pts, 13 * S)) { const c = Math.cos(a + .9) * 5 * S, s = Math.sin(a + .9) * 5 * S; ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); } ctx.stroke();
  const end = pts[pts.length - 1];
  const coil = (cx, cy, rx, ry, lw) => { ctx.lineWidth = lw * 1.45; ctx.strokeStyle = G.deep; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); ctx.stroke(); ctx.lineWidth = lw; ctx.strokeStyle = G.edge; ctx.stroke(); ctx.lineWidth = lw * .4; ctx.strokeStyle = G.core; ctx.stroke(); };
  if (bind <= 0) { const lr = (40 + 30 * fly) * S, ry = lr * (.45 + .2 * Math.sin(t * 9)); ctx.save(); ctx.translate(end[0] + lr * .8, end[1]); ctx.rotate(Math.sin(t * 7) * .3);
    ctx.lineWidth = 6 * S; ctx.strokeStyle = G.deep; ctx.beginPath(); ctx.ellipse(0, 0, lr, ry, 0, Math.PI, 2 * Math.PI); ctx.stroke(); coil(0, 0, lr, ry, 7 * S); ctx.restore(); }
  else { const R = lerp(170, 74, cinch) * S;
    for (let c = 0; c < 3; c++) { const cy = ty - 70 * S + c * 52 * S * lerp(1.4, 1, cinch), rx = R * (1 - c * .06), ry = rx * .24; ctx.lineWidth = 5 * S; ctx.strokeStyle = G.deep; ctx.globalAlpha = .8; ctx.beginPath(); ctx.ellipse(tx, cy, rx, ry, 0, Math.PI, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1; coil(tx, cy, rx, ry, 8 * S); }
    softGlow(tx, ty, 230 * S, G.glow, .55 * (1 - bind * .4));
    if (bind < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = G.mid; ctx.lineCap = 'round'; for (let i = 0; i < 14; i++) { const a = rnd(i + 30) * 6.2832, r0 = (110 + 40 * rnd(i)) * S, r1 = r0 + 160 * S * eOut(bind); ctx.globalAlpha = 1 - bind; ctx.lineWidth = 4 * S * (1 - bind) + 1; ctx.beginPath(); ctx.moveTo(tx + Math.cos(a) * r0, ty + Math.sin(a) * r0); ctx.lineTo(tx + Math.cos(a) * r1, ty + Math.sin(a) * r1); ctx.stroke(); } ctx.restore(); } }
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const q = (rnd(i) + t * .9) % 1, p = pts[Math.floor(q * (pts.length - 1))]; star4(p[0], p[1] + (rnd(i + 5) - .5) * 14 * S, (7 + 9 * rnd(i + 3)) * S * (TW(t + i * .13) % 2 ? 1 : .55), '#fffbe0', t * 3 + i); }
  ctx.restore(); return true;
}
// web grenades: white web balls arc in and burst into sticky radial webs pinning the target
function webSplat(x, y, R, seed, a) {
  if (R < 3) return; const n = 11, sp = []; for (let j = 0; j < n; j++) { const aa = j / n * 6.2832 + (rnd(seed + j) - .5) * .35; sp.push([aa, R * (.72 + .4 * rnd(seed * 3 + j))]); }
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const web = (ox, oy, lw, c) => { ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath();
    for (const [aa, r] of sp) { ctx.moveTo(x + ox, y + oy); ctx.lineTo(x + ox + Math.cos(aa) * r, y + oy + Math.sin(aa) * r); }
    for (const f of [.26, .46, .68, .9]) for (let j = 0; j < n; j++) { const [a0, r0] = sp[j], [a1, r1] = sp[(j + 1) % n], p = [x + ox + Math.cos(a0) * r0 * f, y + oy + Math.sin(a0) * r0 * f], q = [x + ox + Math.cos(a1) * r1 * f, y + oy + Math.sin(a1) * r1 * f], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      ctx.moveTo(p[0], p[1]); ctx.quadraticCurveTo(lerp(x + ox, mx, .8), lerp(y + oy, my, .8), q[0], q[1]); } ctx.stroke(); };
  web(2, 3, 4.5, '#5d6780'); web(0, 0, 2.6, '#ffffff');
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); blobSub(x, y, R * .16, seed, 0, 0, 0, 0, 9, .25); ctx.fill(); ctx.strokeStyle = '#5d6780'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}
function webFX(m, d, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(1, d.count || 3);
  for (let i = 0; i < n; i++) { const st = i / n * .26, uu = (k - st) / .28; if (uu <= 0) continue; const tx = x1 + (rnd(i + 3) - .5) * 70 * S, ty = y1 + (i - (n - 1) / 2) * 105 * S;
    if (uu < 1) { const e = uu, px = lerp(x0, tx, e), py = lerp(y0, ty, e) - Math.sin(e * Math.PI) * 130 * S, vx = tx - x0, vy = ty - y0 - Math.cos(e * Math.PI) * 130 * S * Math.PI, vl = Math.hypot(vx, vy) || 1;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(lerp(x0, px, .5), lerp(y0, py, .5) - 40 * S * (1 - e), px, py); ctx.globalAlpha = .55 * (1 - e); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; for (let s = -1; s <= 1; s++) { ctx.beginPath(); ctx.moveTo(px - vx / vl * 22 * S - vy / vl * s * 8 * S, py - vy / vl * 22 * S + vx / vl * s * 8 * S); ctx.lineTo(px - vx / vl * (60 + 20 * Math.abs(s)) * S - vy / vl * s * 8 * S, py - vy / vl * (60 + 20 * Math.abs(s)) * S + vx / vl * s * 8 * S); ctx.stroke(); }
      disc(px, py, 15 * S, '#5d6780'); disc(px - 1, py - 1, 13 * S, '#ffffff'); ctx.strokeStyle = '#9aa3b8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 9 * S, t * 9, t * 9 + 3); ctx.stroke(); ctx.restore(); continue; }
    const age = (uu - 1) / .5, pop = eBack(clamp(age * 3.5)); if (age < .25) popFX(tx, ty, age / .25, 40 * S, HIT, i);
    webSplat(tx, ty, 92 * S * pop, i * 7 + 2, 1); }
  return true;
}
// Eldritch Whips: Strange's mandala, then lashing whips of sparking orange energy that snare the target
function eldritchFX(m, d, P, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(1, d.count || 3), ang = Math.atan2(y1 - y0, x1 - x0), tq = TW(t), O = { edge: '#ff8a00', mid: '#ffc94a', core: '#fff3c4', glow: '#ff9a1a' };
  magicCircle(x0 + Math.cos(ang) * 30, y0 + Math.sin(ang) * 30, 64 * S * eOut(clamp(k / .12)), ang, '#ff9b2a', t, 1 - clamp((k - .8) / .2));
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const st = i * .07, u = eOut(clamp((k - st) / .3)); if (u <= 0) continue; const tx = x1 + (rnd(i + 1) - .5) * 60 * S, ty = y1 + (i - (n - 1) / 2) * 80 * S;
    const pts = reachPts(x0, y0, tx, ty, u, { amp: 70 * S * (1 - .6 * u), freq: 6 + i * 1.3, spd: 17, t, seed: i * 1.9, bow: (i - (n - 1) / 2) * .16, lift: .1, N: 34 });
    ctx.globalCompositeOperation = 'lighter'; strokePts(pts, 26 * S, O.glow, .25); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = O.edge; ctx.beginPath(); taperPath(pts, q => (2 + 8 * Math.pow(1 - q, .7)) * S * (1 + .3 * vn(q * 9 + tq * .7 + i))); ctx.fill();
    ctx.fillStyle = O.mid; ctx.beginPath(); taperPath(pts, q => (1 + 3.5 * Math.pow(1 - q, .7)) * S); ctx.fill(); strokePts(pts, 1.4 * S, O.core);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffd27a';
    for (let s = 0; s < 16; s++) { const j = Math.floor(rnd(s + i * 20 + tq * 3) * pts.length), p = pts[j], a = rnd(s + tq) * 6.2832, r = (6 + 30 * rnd(s + i + tq * 2)) * S; if (!p) continue; ctx.fillRect(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 3 * S, 3 * S); }
    ctx.globalCompositeOperation = 'source-over';
    if (u >= 1) { const kk = clamp((k - st - .3) / .5); if (kk < .35) popFX(tx, ty, kk / .35, 36 * S, pal('#ff9b2a'), i + 3); } }
  const snare = clamp((k - .4) / .2); if (snare > 0) for (let c = 0; c < 2; c++) { const cy = y1 - 40 * S + c * 90 * S, rx = (120 - 40 * eOut(snare)) * S; ctx.strokeStyle = O.edge; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.ellipse(x1, cy, rx, rx * .22, 0, 0, Math.PI); ctx.stroke(); ctx.strokeStyle = O.core; ctx.lineWidth = 2 * S; ctx.stroke(); }
  ctx.restore(); return true;
}
// Crimson Bands of Cyttorak: flat red bands spiral out of the mandala and wrap the target from shoulders to knees
function bandsFX(m, d, P, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(3, Math.min(6, d.count || 5)), ang = Math.atan2(y1 - y0, x1 - x0), R = { deep: '#7a0010', edge: '#e0141e', mid: '#ff5a4a', core: '#ffe0d6', glow: '#ff2b2b' };
  magicCircle(x0 + Math.cos(ang) * 40, y0 + Math.sin(ang) * 40, 90 * S * eOut(clamp(k / .12)), ang, '#ff3b3b', t, 1 - clamp((k - .7) / .3));
  const fly = clamp(k / .3), wrap = eOut(clamp((k - .26) / .3)); ctx.save(); ctx.lineCap = 'butt';
  if (wrap < 1) for (let i = 0; i < n; i++) { const u = eOut(clamp(fly * 1.2 - i * .05)); if (u <= 0) continue; const ty = y1 - 150 * S + i * 300 * S / (n - 1);
    const pts = reachPts(x0, y0, x1, ty, u, { amp: 50 * S, freq: 5, spd: 10, t, seed: i * 2.3, bow: (i / (n - 1) - .5) * .5, N: 30 }); ctx.globalAlpha = 1 - wrap;
    ctx.fillStyle = R.deep; ctx.beginPath(); taperPath(pts, q => 11 * S * (q > .9 ? (1 - q) * 10 : 1)); ctx.fill(); ctx.fillStyle = R.edge; ctx.beginPath(); taperPath(pts, q => 7.5 * S * (q > .9 ? (1 - q) * 10 : 1)); ctx.fill(); strokePts(pts, 1.6 * S, R.core, 1 - wrap);
    ctx.fillStyle = R.deep; for (const [x, y, a] of resample(pts, 22 * S)) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-2 * S, -6 * S, 4 * S, 12 * S); ctx.restore(); } }
  ctx.globalAlpha = 1;
  if (wrap > 0) { const rx = lerp(200, 82, wrap) * S, th = 15 * S;
    softGlow(x1, y1, 260 * S, R.glow, .5 * wrap);
    for (let i = 0; i < n; i++) { const cy = y1 - 150 * S + i * 300 * S / (n - 1) + Math.sin(t * 30 + i) * 2 * (1 - wrap), w = rx * (1 - Math.abs(i / (n - 1) - .45) * .35), ry = w * .26;
      ctx.globalAlpha = .75 * wrap; ctx.strokeStyle = R.deep; ctx.lineWidth = th * .7; ctx.beginPath(); ctx.ellipse(x1, cy, w, ry, 0, Math.PI, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = wrap;
      const band = (c, s0, s1) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x1, cy + s0, w, ry, 0, 0, Math.PI); ctx.ellipse(x1, cy + s1, w, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); };
      band(R.deep, -th * .6, th * .6); band(R.edge, -th * .45, th * .3); band(R.mid, -th * .45, -th * .2);
      ctx.fillStyle = R.core; for (let g = 0; g < 7; g++) { const a = .3 + g / 6 * (Math.PI - .6), gx = x1 + Math.cos(a) * w, gy2 = cy + Math.sin(a) * ry; ctx.fillRect(gx - 2 * S, gy2 - th * .25, 4 * S, th * .4); } }
    ctx.globalAlpha = 1; if (wrap < .6) popFX(x1, y1, wrap / .6, 70 * S, pal('#ff3b3b'), 4); }
  ctx.restore(); return true;
}
// Venom's symbiote: thick glossy black tendrils with a blue sheen and hooked tips that latch on
function symbioteFX(m, d, P, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(2, d.count || 6), body = '#06060b', rim = '#3c4a78', sheen = '#b9c8ee', tq = TW(t);
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const st = i * .035, u = eOut(clamp((k - st) / .26)); if (u <= 0) continue; const tx = x1 + (rnd(i) - .5) * 150 * S, ty = y1 + (rnd(i + 1) - .5) * 270 * S;
    const pts = reachPts(x0, y0, tx, ty, u, { amp: 46 * S, freq: 4.5 + 3 * rnd(i + 2), spd: 9, t, seed: i * 1.7, bow: (rnd(i + 3) - .5) * .55, N: 30 });
    const wf = s => q => (3 + 27 * Math.pow(1 - q, .8)) * S * s * (1 + .18 * Math.sin(q * 22 - t * 6 + i));
    ctx.fillStyle = rim; ctx.beginPath(); taperPath(pts, wf(1.18)); ctx.fill(); ctx.fillStyle = body; ctx.beginPath(); taperPath(pts, wf(1)); ctx.fill();
    const sh = []; for (let j = 3; j < pts.length - 3; j++) { const a = pts[j - 1], b = pts[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = wf(.45)(j / (pts.length - 1)); sh.push([pts[j][0] - dy / l * w, pts[j][1] + dx / l * w]); }
    ctx.lineCap = 'round'; strokePts(sh, 2.6 * S, sheen, .9);
    const e = pts[pts.length - 1], b = pts[pts.length - 3], a = Math.atan2(e[1] - b[1], e[0] - b[0]); ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(a); ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(16 * S, 0); ctx.lineTo(-4 * S, -7 * S); ctx.lineTo(-4 * S, 7 * S); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rim; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    if (u >= 1 && rnd(i + tq) > .5) { ctx.fillStyle = body; ctx.beginPath(); blobSub(e[0], e[1], 12 * S, i + tq, tq, 0, 1, .8, 9); ctx.fill(); } }
  ctx.restore(); return true;
}
// Chain Whip: real chain links (face / edge alternating) cracking out, a hooked blade at the end
function chainFX(m, d, P, p0, p1, k, t, S) {
  const [x0, y0] = p0, [x1, y1] = p1, u = eOut(clamp(k / .3)), pts = reachPts(x0, y0, x1, y1, u, { amp: 80 * S * (1 - u * .7), freq: 5, spd: 20, t, lift: .14, seed: 2, N: 40 }), L = resample(pts, 19 * S);
  ctx.save(); ctx.lineCap = 'round';
  L.forEach(([x, y, a], j) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (j % 2 === 0) { ctx.lineWidth = 7.5 * S; ctx.strokeStyle = INK; ctx.beginPath(); ctx.ellipse(0, 0, 13 * S, 7.5 * S, 0, 0, 6.2832); ctx.stroke(); ctx.lineWidth = 4.4 * S; ctx.strokeStyle = '#9aa3b5'; ctx.stroke(); ctx.lineWidth = 1.8 * S; ctx.strokeStyle = '#f1f4fa'; ctx.beginPath(); ctx.ellipse(0, 0, 13 * S, 7.5 * S, 0, 3.6, 5.2); ctx.stroke(); }
    else { ctx.lineWidth = 8 * S; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(-13 * S, 0); ctx.lineTo(13 * S, 0); ctx.stroke(); ctx.lineWidth = 4 * S; ctx.strokeStyle = '#7d8698'; ctx.stroke(); }
    ctx.restore(); });
  const e = pts[pts.length - 1], b = pts[Math.max(0, pts.length - 3)], a = Math.atan2(e[1] - b[1], e[0] - b[0]);
  ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(a); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = '#c7ccd6'; ctx.beginPath(); ctx.moveTo(-6 * S, -8 * S); ctx.lineTo(30 * S, -4 * S); ctx.quadraticCurveTo(18 * S, 6 * S, 34 * S, 16 * S); ctx.lineTo(-6 * S, 8 * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -5 * S); ctx.lineTo(28 * S, -3 * S); ctx.stroke(); ctx.restore();
  if (u >= 1) { const kk = clamp((k - .3) / .4); if (kk < 1) { popFX(x1, y1, kk, 46 * S, HIT, 5); if (typeof sparkShower === 'function') sparkShower(x1, y1, kk, '#ffd27a', 1, 11); } }
  ctx.restore(); return true;
}
// ---------- FIST BARRAGES ----------
// a clenched fist in profile, punching toward +x: knuckle scallops on the leading edge, thumb wrapped over, wrist behind
function fistPath(s) {
  ctx.moveTo(-s * .55, -s * .5); ctx.quadraticCurveTo(-s * .1, -s * .7, s * .3, -s * .62);
  for (let i = 0; i < 4; i++) { const y0 = -s * .62 + i * s * .31, y1 = y0 + s * .31; ctx.quadraticCurveTo(s * .74, (y0 + y1) / 2 - s * .02, s * .3 + (i === 3 ? -s * .05 : 0), y1); }
  ctx.quadraticCurveTo(-s * .1, s * .66, -s * .55, s * .46); ctx.closePath();
}
function fistShape(x, y, s, a, skin, shade, alpha = 1, glove, sleeve) {
  if (alpha <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * .4; ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(-s * .5, -s * .42); ctx.lineTo(-s * 3.2, -s * .3); ctx.lineTo(-s * 3.2, s * .3); ctx.lineTo(-s * .5, s * .42); ctx.closePath(); ctx.fill(); ctx.globalAlpha = alpha;
  ctx.fillStyle = sleeve || skin; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(-s * .45, -s * .36); ctx.lineTo(-s * 1.5, -s * .32); ctx.lineTo(-s * 1.5, s * .32); ctx.lineTo(-s * .45, s * .36); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); fistPath(s); ctx.fill();
  ctx.save(); ctx.beginPath(); fistPath(s); ctx.clip(); ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(-s * .05, s * .62, s * .9, s * .42, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(s * .38, -s * .36, s * .14, s * .08, -.5, 0, 6.2832); ctx.fill(); ctx.restore();
  ctx.beginPath(); fistPath(s); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, s * .065); ctx.beginPath(); for (let i = 1; i < 4; i++) { const yy = -s * .62 + i * s * .31; ctx.moveTo(s * .3, yy); ctx.lineTo(s * .06, yy + s * .02); } ctx.stroke();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.moveTo(-s * .3, -s * .18); ctx.quadraticCurveTo(s * .1, -s * .34, s * .34, -s * .2); ctx.quadraticCurveTo(s * .4, -s * .06, s * .2, -s * .04); ctx.quadraticCurveTo(-s * .05, -s * .02, -s * .3, s * .02); ctx.closePath(); ctx.fill(); ctx.lineWidth = Math.max(1.5, s * .08); ctx.stroke();
  if (glove === 'spike') { ctx.fillStyle = '#efe9dc'; ctx.lineWidth = 2.5; for (const yy of [-.5, -.15, .2]) { ctx.beginPath(); ctx.moveTo(s * .6, yy * s); ctx.lineTo(s * 1.15, (yy + .1) * s); ctx.lineTo(s * .55, (yy + .22) * s); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  if (glove === 'claw') { ctx.fillStyle = '#eef0f6'; for (const yy of [-.5, -.18, .14]) { ctx.beginPath(); ctx.moveTo(s * .62, yy * s); ctx.quadraticCurveTo(s * 1.1, (yy + .02) * s, s * 1.35, (yy + .14) * s); ctx.lineTo(s * .6, (yy + .18) * s); ctx.closePath(); ctx.fill(); } }
  ctx.restore();
}
function barrageFX(m, d, P, p0, p1, k, t, sc, loop) {
  const name = (m.name || '').toUpperCase(), [x0, y0] = p0, [x1, y1] = p1, S = clamp((d.size || 1) * sc, .9, 2.4), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, ang = Math.atan2(dy, dx), tq = TW(t);
  if (!loop && k <= .05) return true; const fade = loop ? 1 : 1 - clamp((k - .9) / .1); if (fade <= 0) return true;
  if (/FLOWING|WATER/.test(name)) return waterFistFX(x1, y1, ang, t, S, fade);
  let skin = '#f2c39b', shade = '#c98a66', glove = null, Hp = P.dark ? pal(m.color, '#9fb6ff') : (isDark(m.color) ? HIT : P);
  if (/CONSECUTIVE|NORMAL PUNCH|SERIOUS/.test(name)) { skin = '#d8232c'; shade = '#8f0f17'; Hp = HIT; }
  else if (/SPIKED|DEATH-BLOW|DOOMSDAY/.test(name)) { skin = '#b8b1a4'; shade = '#6f685c'; glove = 'spike'; }
  else if (/VENOM/.test(name) || (P.dark && !/MADARA/.test(name))) { skin = '#17171f'; shade = '#050508'; glove = 'claw'; }
  else if (/INSTA|SPIDER|WEB-SLING/.test(name)) { skin = '#d0202c'; shade = '#7c0f18'; }
  else if (/JAB|MASS PUNCH/.test(name)) { skin = '#c8161e'; shade = '#7a0c10'; glove = 'bolt'; }
  else if (/SHIELD/.test(name)) glove = 'shield';
  else if (/BAT TO|MALLET/.test(name)) glove = 'bat';
  const hz = /JAB|MILLION|CONSECUTIVE|FLURRY|INSTA/.test(name) ? 12 : 7, nF = hz > 10 ? 13 : 9, sleeve = /CONSECUTIVE|NORMAL PUNCH|SERIOUS/.test(name) ? '#f3d23a' : null;
  ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff'; for (let i = 0; i < 12; i++) { const a = ang + Math.PI + (rnd(i + tq * 3) - .5) * 1.3, r0 = (150 + 90 * rnd(i + tq)) * S, r1 = r0 + (120 + 220 * rnd(i + 5)) * S; ctx.lineWidth = (2 + 3 * rnd(i + 9)) * S; ctx.globalAlpha = .55 * fade;
    ctx.beginPath(); ctx.moveTo(x1 + Math.cos(a) * r0, y1 + Math.sin(a) * r0 * .8); ctx.lineTo(x1 + Math.cos(a) * r1, y1 + Math.sin(a) * r1 * .8); ctx.stroke(); }
  ctx.globalAlpha = fade;
  if (glove === 'bolt') for (let i = 0; i < 3; i++) if (rnd(tq * 3 + i) > .3) jagBolt(x1 - ux * 260 * S + (rnd(i + tq) - .5) * 60, y1 + (rnd(i + tq * 2) - .5) * 220 * S, x1 + (rnd(i + 9 + tq) - .5) * 120 * S, y1 + (rnd(i + 4 + tq) - .5) * 220 * S, '#ffd23f', tq * 5 + i, 3.5 * S, { forks: 2, depth: 4 });
  for (let i = 0; i < nF; i++) { const ph = (t * hz * .5 + rnd(i * 3)) % 1, ox = (rnd(i + 1) - .5) * 110 * S, oy = (rnd(i + 2) - .5) * 240 * S, hx = x1 - ux * 30 * S + ox, hy = y1 + oy, a = ang + (rnd(i + 5) - .5) * .45;
    const go = eOut(Math.min(1, ph / .45)), px = hx - Math.cos(a) * (1 - go) * 190 * S, py = hy - Math.sin(a) * (1 - go) * 190 * S, al = ph < .45 ? .3 + .7 * ph / .45 : 1 - (ph - .45) / .55, s = 42 * S * (.8 + .4 * rnd(i + 4));
    if (glove === 'shield' && i % 3 === 0) { ctx.save(); ctx.globalAlpha = al * fade; ctx.translate(px, py); propBody('shield', S * .9, t * 2 + i, t + i, '#c7ccd6', P, m, i); ctx.restore(); }
    else if (glove === 'bat' && i % 4 === 0) { ctx.save(); ctx.globalAlpha = al * fade; ctx.translate(px, py); ctx.rotate(a - 1.2 + go * 1.4); ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-50 * S, -4 * S); ctx.lineTo(40 * S, -11 * S); ctx.quadraticCurveTo(52 * S, 0, 40 * S, 11 * S); ctx.lineTo(-50 * S, 4 * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    else fistShape(px, py, s, a, skin, shade, al * fade, glove, sleeve);
    if (ph > .42 && ph < .62) { const q = (ph - .42) / .2; ctx.save(); ctx.globalAlpha = (1 - q) * fade; star4(hx + Math.cos(a) * s * .7, hy + Math.sin(a) * s * .7, 46 * S * (.5 + q), Hp.edge, a + .4); star4(hx + Math.cos(a) * s * .7, hy + Math.sin(a) * s * .7, 28 * S * (.5 + q), '#ffffff', a + .4); ctx.restore(); } }
  const pk = (t * hz * .25) % 1; popFX(x1 - ux * 20 * S, y1 + (rnd(Math.floor(t * hz * .25)) - .5) * 120 * S, pk, 44 * S, Hp, Math.floor(t * hz * .25));
  ctx.restore(); return true;
}
// Flowing Water Rock Smashing Fist: the hands never stop moving, every blow redirected along circular streams
function waterFistFX(x, y, ang, t, S, fade) {
  const tq = TW(t); ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const r = (70 + 110 * rnd(i)) * S, dir = i % 2 ? 1 : -1, a0 = t * (6 + 4 * rnd(i + 1)) * dir + rnd(i + 2) * 6.2832, span = 1.4 + 1.2 * rnd(i + 3), sq = .55 + .4 * rnd(i + 4), rot = (rnd(i + 5) - .5) * 1.2, pts = [];
    for (let j = 0; j <= 22; j++) { const q = j / 22, a = a0 + dir * span * q; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r * sq]); }
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.translate(-x, -y);
    ctx.globalCompositeOperation = 'lighter'; strokePts(pts, 18 * S, '#7fb2ff', .18 * fade); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade;
    ctx.fillStyle = '#5e8fe8'; ctx.beginPath(); taperPath(pts, q => 7 * S * Math.pow(q, .8)); ctx.fill(); ctx.fillStyle = '#e8f1ff'; ctx.beginPath(); taperPath(pts, q => 3.2 * S * Math.pow(q, .8)); ctx.fill();
    const e = pts[pts.length - 1]; disc(e[0], e[1], 6 * S, '#ffffff'); ctx.restore(); }
  for (let i = 0; i < 3; i++) { const ph = (t * 4 + i / 3) % 1; popFX(x + (rnd(i + Math.floor(t * 4)) - .5) * 160 * S, y + (rnd(i + 7 + Math.floor(t * 4)) - .5) * 200 * S, ph, 30 * S, pal('#bfe0ff'), i + tq); }
  ctx.restore(); return true;
}
// Green Lantern: a translucent construct fist on an energy arm from the ring, slamming into the target
function constructFistFX(m, d, P, p0, p1, k, t, sc) {
  const [x0, y0] = p0, [x1, y1] = p1, S = clamp((d.size || 1) * sc, 1, 2.6), dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, ang = Math.atan2(dy, dx);
  const form = eOut(clamp(k / .16)), u = eIn(clamp((k - .14) / .3)), hit = clamp((k - .44) / .56), squash = hit > 0 ? 1 - .25 * Math.sin(Math.min(1, hit * 4) * Math.PI) : 1, fade = 1 - clamp((hit - .35) / .3);
  const R = 72 * S * (.35 + .65 * form), fx = lerp(x0 + ux * 120 * S, x1 - ux * R * .6, u), fy = lerp(y0 + uy * 120 * S - 60 * S, y1, u);
  if (fade > 0) { ctx.save(); ctx.globalAlpha = fade; ctx.lineJoin = 'round';
    const nx = -uy, ny = ux, wa = 10 * S, wb = R * .55; ctx.fillStyle = rgba(P.edge, .22); ctx.beginPath(); ctx.moveTo(x0 + nx * wa, y0 + ny * wa); ctx.lineTo(fx - ux * R * .5 + nx * wb, fy - uy * R * .5 + ny * wb); ctx.lineTo(fx - ux * R * .5 - nx * wb, fy - uy * R * .5 - ny * wb); ctx.lineTo(x0 - nx * wa, y0 - ny * wa); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.edge; ctx.lineWidth = 4 * S; ctx.stroke(); ctx.strokeStyle = '#eafff0'; ctx.lineWidth = 1.5 * S; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; softGlow(fx, fy, R * 2.2, P.glow, .55); ctx.globalCompositeOperation = 'source-over';
    ctx.translate(fx, fy); ctx.rotate(ang); ctx.scale(squash, 1 / squash); const s = R;
    const outline = () => { ctx.beginPath(); fistPath(s); for (let i = 1; i < 4; i++) { const yy = -s * .62 + i * s * .31; ctx.moveTo(s * .3, yy); ctx.lineTo(s * .02, yy + s * .02); } ctx.moveTo(-s * .3, -s * .18); ctx.quadraticCurveTo(s * .1, -s * .34, s * .34, -s * .2); ctx.quadraticCurveTo(s * .4, -s * .06, s * .2, -s * .04); ctx.quadraticCurveTo(-s * .05, -s * .02, -s * .3, s * .02); ctx.moveTo(-s * .55, -s * .4); ctx.lineTo(-s * 1.5, -s * .3); ctx.moveTo(-s * .55, s * .4); ctx.lineTo(-s * 1.5, s * .3); };
    ctx.fillStyle = rgba(P.col, .3); ctx.beginPath(); fistPath(s); ctx.fill(); ctx.save(); ctx.beginPath(); fistPath(s); ctx.clip(); ctx.fillStyle = rgba(P.deep || P.edge, .35); ctx.fillRect(-s, s * .15, s * 2, s); ctx.restore();
    ctx.strokeStyle = P.edge; ctx.lineWidth = 8 * S; outline(); ctx.stroke(); ctx.strokeStyle = '#f2fff5'; ctx.lineWidth = 2.6 * S; outline(); ctx.stroke(); ctx.restore();
    if (u > 0 && u < 1) { ctx.save(); ctx.strokeStyle = rgba(P.glow, .8); ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const o = (rnd(i) - .5) * R * 1.4, ln = (100 + 160 * rnd(i + 3)) * S; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.moveTo(fx - ux * R + -uy * o, fy - uy * R + ux * o); ctx.lineTo(fx - ux * (R + ln) - uy * o, fy - uy * (R + ln) + ux * o); ctx.stroke(); } ctx.restore(); } }
  if (hit > 0) blastFX(x1, y1, hit * .95, 170 * S, m.color, 7, { pal: P, debris: 16 });
  return true;
}
// ---------- COLOURED PUSHES ----------
function hexWaveFX(m, P, p0, p1, k, t, S) { // Wanda: a widening torrent of scarlet chaos wisps
  const [x0, y0] = p0, [x1, y1] = p1, n = 9, u = eOut(clamp(k / .4)), hit = clamp((k - .36) / .6);
  for (let i = 0; i < n; i++) { const off = (i / (n - 1) - .5), pts = reachPts(x0, y0, x1 + 40 * S, y1 + off * 320 * S, clamp(u * (1.1 - .1 * Math.abs(off))), { amp: 34 * S, freq: 8 + 2 * rnd(i), spd: 22, t, seed: i, bow: off * .16, N: 30 });
    chaosWisp(pts, (5 + 4 * rnd(i + 3)) * S, t, i * 5, 1 - clamp((k - .85) / .15)); }
  if (hit > 0) { blastFX(x1, y1, hit * .9, 150 * S, '#ff1f4b', 9, { pal: P, debris: 6 }); for (let i = 0; i < 5; i++) { const a0 = t * 7 + i * 1.26, pts = []; for (let j = 0; j <= 14; j++) { const q = j / 14, a = a0 + q * 2.4; pts.push([x1 + Math.cos(a) * (90 + 30 * q) * S, y1 + Math.sin(a) * (150 + 40 * q) * S]); } chaosWisp(pts, 5 * S, t, i + 40, 1 - hit); } }
  return true;
}
function kineticFX(m, P, p0, p1, k, t, S) { // Black Panther: stored kinetic energy released as purple shock fronts
  const [x0, y0] = p0, [x1, y1] = p1, ang = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const u = clamp(k * 1.5 - i * .13); if (u <= 0 || u >= 1) continue; const cx = x0 + Math.cos(ang) * L * u * .95, cy = y0 + Math.sin(ang) * L * u * .95, r = (70 + 150 * u) * S;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalAlpha = 1 - u * .6; ctx.scale(.42, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(P.glow, .35); ctx.lineWidth = 46 * S; ctx.beginPath(); ctx.arc(0, 0, r, -1.1, 1.1); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = P.deep; ctx.lineWidth = 26 * S; ctx.stroke(); ctx.strokeStyle = P.edge; ctx.lineWidth = 17 * S; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6 * S; ctx.stroke(); ctx.restore(); }
  ctx.restore(); if (k > .55) blastFX(x1, y1, clamp((k - .55) / .45), 140 * S, m.color, 13, { pal: P, debris: 10 });
  return true;
}
function hakiFX(m, p0, p1, k, t, S) { // Conqueror's Haki: black lightning with red rims tearing outward, the air goes dark
  const [x0, y0] = p0, [x1, y1] = p1, HP = pal('#14080c', '#ff2b3b'), tq = TW(t), e = eOut(clamp(k / .35)), fade = 1 - clamp((k - .8) / .2);
  ctx.save(); ctx.globalAlpha = .28 * fade * Math.min(1, k * 6); ctx.fillStyle = '#05000a'; ctx.fillRect(-W, -H, W * 3, H * 3); ctx.restore();
  ctx.save(); ctx.globalAlpha = fade;
  for (let r = 0; r < 2; r++) { const rr = (120 + 700 * e) * S * (1 - r * .3); ctx.strokeStyle = '#000'; ctx.lineWidth = 22 * S * (1 - e * .6); ctx.beginPath(); ctx.ellipse(x0, y0 + 40, rr, rr * .75, 0, 0, 6.2832); ctx.stroke(); ctx.strokeStyle = '#ff2b3b'; ctx.lineWidth = 4 * S; ctx.stroke(); }
  for (let i = 0; i < 9; i++) { if (rnd(tq * 3 + i) < .25) continue; const toT = i < 3, a = toT ? Math.atan2(y1 - y0, x1 - x0) + (rnd(i + tq) - .5) * .5 : rnd(i + tq * 7) * 6.2832, r = toT ? Math.hypot(x1 - x0, y1 - y0) * e : (200 + 400 * rnd(i + 3)) * S * e;
    hakiBolt(x0, y0, x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * .8, tq * 13 + i, (toT ? 9 : 6) * S); }
  if (k > .3) { const kk = clamp((k - .3) / .5); for (let i = 0; i < 6; i++) { const a = rnd(i + tq * 5) * 6.2832, r = (80 + 140 * rnd(i + tq)) * S; hakiBolt(x1, y1, x1 + Math.cos(a) * r, y1 + Math.sin(a) * r, tq * 9 + i, 5 * S); } if (kk < .5) popFX(x1, y1, kk * 2, 70 * S, HP, 5); }
  ctx.restore(); return true;
}
function mindFX(m, P, p0, p1, k, t, S) { // Loki's scepter: mind-control wisps coil into the target's head; the eyes glow
  const [x0, y0] = p0, [x1, y1] = p1, hx = x1, hy = y1 - 150 * S * .7, u = eOut(clamp(k / .35)), hold = clamp((k - .3) / .3), fade = 1 - clamp((k - .9) / .1);
  ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const pts = []; for (let j = 0; j <= 30; j++) { const q = j / 30 * u, a = q * 14 - t * 12 + i * 2.1, r = 22 * S * Math.sin(q * Math.PI) + 4; pts.push([lerp(x0, hx, q) + Math.cos(a) * r * .3, lerp(y0, hy, q) + Math.sin(a) * r]); }
    ctx.globalCompositeOperation = 'lighter'; strokePts(pts, 16 * S, P.glow, .25 * fade); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade; strokePts(pts, 5 * S, P.edge, fade); strokePts(pts, 1.8 * S, '#e9fff2', fade); }
  if (hold > 0) { for (let r = 0; r < 3; r++) { const ph = (t * 1.6 + r / 3) % 1; ctx.globalAlpha = (1 - ph) * fade; ctx.strokeStyle = P.edge; ctx.lineWidth = 4 * S; ctx.beginPath(); ctx.ellipse(hx, hy, (40 + 90 * ph) * S, (16 + 36 * ph) * S, 0, 0, 6.2832); ctx.stroke(); }
    ctx.globalAlpha = fade; softGlow(hx, hy, 90 * S, '#38f2ff', .7 * hold); star4(hx - 12 * S, hy, 14 * S * hold, '#bff9ff', t * 2); star4(hx + 12 * S, hy, 14 * S * hold, '#bff9ff', t * 2);
    ctx.fillStyle = P.edge; for (let i = 0; i < 10; i++) { const ph = (t * 1.3 + rnd(i)) % 1; ctx.globalAlpha = Math.sin(ph * Math.PI) * fade; disc(lerp(hx, x0, ph) + (rnd(i + 3) - .5) * 60 * S, lerp(hy, y0, ph) - Math.sin(ph * Math.PI) * 80 * S, 4 * S, P.edge); } }
  ctx.restore(); return true;
}
function poleFX(m, P, p0, p1, k, t, S) { // Magneto's pole shift: dipole field lines bloom between the hands and the target; metal shrieks along them
  const [x0, y0] = p0, [x1, y1] = p1, e = eOut(clamp(k / .3)), fade = 1 - clamp((k - .88) / .12), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0);
  ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round';
  for (let i = 1; i <= 5; i++) for (const sd of [-1, 1]) { const h = i * 70 * S * e * (1 + .08 * Math.sin(t * 20 + i)), pts = []; for (let j = 0; j <= 30; j++) { const q = j / 30; pts.push([lerp(x0, x1, q), lerp(y0, y1, q) + sd * h * Math.sin(q * Math.PI)]); }
    ctx.globalCompositeOperation = 'lighter'; strokePts(pts, 14 * S, P.glow, .2 * fade); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade; strokePts(pts, 4 * S, P.edge, fade); strokePts(pts, 1.4 * S, '#ffffff', fade);
    const ph = (t * .9 + i * .17 + (sd > 0 ? .5 : 0)) % 1, px = lerp(x0, x1, ph), py = lerp(y0, y1, ph) + sd * h * Math.sin(ph * Math.PI); ctx.save(); ctx.translate(px, py); ctx.rotate(t * 9 + i); ctx.fillStyle = '#8d96a8'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10 * S, -6 * S); ctx.lineTo(12 * S, -3 * S); ctx.lineTo(6 * S, 8 * S); ctx.lineTo(-8 * S, 5 * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  for (let r = 0; r < 3; r++) { const ph = (t * 2 + r / 3) % 1; ctx.globalAlpha = (1 - ph) * fade * e; ctx.strokeStyle = P.edge; ctx.lineWidth = 6 * S * (1 - ph); ctx.beginPath(); ctx.ellipse(x1, y1, (60 + 220 * ph) * S, (90 + 300 * ph) * S, 0, 0, 6.2832); ctx.stroke(); }
  ctx.restore(); if (k > .5) blastFX(x1, y1, clamp((k - .5) / .5), 150 * S, m.color, 17, { pal: P });
  return true;
}
// ---------- BEAM SIGNATURES ----------
// Omega Beams: thin red beams that snake around and curve in on the target from the side
function omegaFX(m, d, P, p0, p1, k, t, sc) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(1, d.count || 1), S = Math.min(2.2, (d.size || 1) * sc), w = (n > 1 ? 8 : 13) * S, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  const g = eInOut(clamp((k - .04) / .36)), tq = TW(t);
  for (let i = 0; i < n; i++) { const sd = n > 1 ? (i % 2 ? -.55 : 1) : .85, ex = x0 + (i - (n - 1) / 2) * 10, ey = y0;
    const c1 = [ex + ux * L * .25 + nx * sd * L * .5, ey + uy * L * .25 + ny * sd * L * .5 - 80 * S], c2 = [x1 - ux * L * .45 - nx * sd * L * .3, y1 - uy * L * .45 - ny * sd * L * .3], tx = x1 + (i - (n - 1) / 2) * 30, ty = y1 - 20;
    const B = (s) => { const a = 1 - s; return [a * a * a * ex + 3 * a * a * s * c1[0] + 3 * a * s * s * c2[0] + s * s * s * tx, a * a * a * ey + 3 * a * a * s * c1[1] + 3 * a * s * s * c2[1] + s * s * s * ty]; };
    const pts = []; for (let j = 0; j <= 50; j++) pts.push(B(j / 50 * g)); if (g <= 0) continue;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'lighter'; strokePts(pts, w * 3.4, P.glow, .28); ctx.globalCompositeOperation = 'source-over';
    strokePts(pts, w * 1.6, P.deep); strokePts(pts, w * 1.1, P.edge); strokePts(pts, w * .42, '#ffffff');
    const hd = pts[pts.length - 1]; disc(hd[0], hd[1], w * 1.5, P.edge); disc(hd[0], hd[1], w * .8, '#ffffff'); ctx.restore();
    disc(ex, ey, w * 1.2, P.edge); disc(ex, ey, w * .6, '#ffffff');
    if (g >= 1) blastFX(tx, ty, clamp((k - .4) / .55), (n > 1 ? 80 : 125) * S, m.color, 5 + i, { pal: P, debris: 6 }); }
  return true;
}
// Quincy bow + arrowheads (Heilig Pfeil, Sankt Bogen; Indra's Arrow gets the head too)
function quincyBow(x, y, ang, r, P, a) { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(ang); ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(P.glow, .4); ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(-r * .55, 0, r, -1.05, 1.05); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = P.edge; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-r * .55 + Math.cos(-1.05) * r, Math.sin(-1.05) * r); ctx.lineTo(-r * .2, 0); ctx.lineTo(-r * .55 + Math.cos(1.05) * r, Math.sin(1.05) * r); ctx.stroke(); ctx.restore(); }
function arrowHead(x, y, ang, len, wid, P) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = P.edge; ctx.beginPath(); ctx.moveTo(len, 0); ctx.lineTo(-len * .2, -wid); ctx.lineTo(0, 0); ctx.lineTo(-len * .2, wid); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(len * .8, 0); ctx.lineTo(0, -wid * .45); ctx.lineTo(len * .1, 0); ctx.lineTo(0, wid * .45); ctx.closePath(); ctx.fill(); ctx.restore(); }
// ---------- CUT SIGNATURES ----------
// Dismantle / Cleave: no visible blade. The air flickers, then clean razor lines simply appear across everything
function dismantleFX(m, d, P, p0, p1, k, t, sc, wide) {
  const [x0, y0] = p0, [x1, y1] = p1, S = clamp((d.size || 1) * sc, .9, 2.2), n = wide ? 30 : Math.max(10, (d.count || 4) * 3), span = wide ? .8 : .55, gy = y1 + 215, R = { edge: '#ff2b4b', core: '#ffffff', gap: '#0a0204' };
  if (!wide && k < .35) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = clamp(k / .3 - i * .08); if (u <= 0 || u >= 1) continue; const px = lerp(x0, x1, u), py = lerp(y0, y1, u) + (rnd(i) - .5) * 160 * S, a = (rnd(i + 3) - .5) * 2; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * 40 * S, py - Math.sin(a) * 40 * S); ctx.lineTo(px + Math.cos(a) * 40 * S, py + Math.sin(a) * 40 * S); ctx.stroke(); } ctx.restore(); }
  ctx.save(); ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) { const st = (wide ? .08 : .15) + i / n * span, age = (k - st) / .3; if (age <= 0 || age >= 1) continue;
    const ground = wide && i % 4 === 3, cx = x1 + (rnd(i) - .5) * (wide ? 820 : 190) * S, cy = ground ? gy + (rnd(i + 1) - .5) * 30 : y1 + (rnd(i + 1) - .5) * (wide ? 520 : 320) * S, a = ground ? (rnd(i + 2) - .5) * .3 : rnd(i + 2) * Math.PI, len = (wide ? 260 + 420 * rnd(i + 3) : 170 + 230 * rnd(i + 3)) * S;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    const sliver = (th, l, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-l / 2, 0); ctx.quadraticCurveTo(0, -th, l / 2, 0); ctx.quadraticCurveTo(0, th, -l / 2, 0); ctx.fill(); };
    if (age < .16) { const g = eOut(age / .16); ctx.globalCompositeOperation = 'lighter'; sliver(26 * S, len * g * 1.05, rgba(R.edge, .55)); ctx.globalCompositeOperation = 'source-over'; sliver(8 * S, len * g, R.edge); sliver(3.4 * S, len * g, R.core); if (age < .08) star4(0, 0, 40 * S, '#ffffff', a); }
    else { const q = (age - .16) / .84, gap = 5 * S * (1 - q * .5); ctx.globalAlpha = 1 - q * q; sliver(gap * 1.8, len, R.edge); sliver(gap, len * .96, R.gap);
      ctx.fillStyle = i % 2 ? R.edge : '#2a0006'; for (let j = 0; j < 4; j++) { const along = (rnd(i * 5 + j) - .5) * len * .8, dir = rnd(i + j * 3) > .5 ? 1 : -1, dist = (10 + 60 * rnd(j + i)) * S * eOut(q); ctx.fillRect(along, dir * dist, 5 * S * (1 - q), 3 * S * (1 - q)); } }
    ctx.restore(); }
  ctx.restore(); return true;
}
// World-Cutting Slash: a single line splits the frame itself; everything above it slides off along the cut
function worldCutFX(m, d, P, p0, p1, k, t, sc) {
  const [x0, y0] = p0, [x1, y1] = p1, a = -.38 * (x1 >= x0 ? 1 : -1), ca = Math.cos(a), sa = Math.sin(a), draw = clamp(k / .1), split = eOut(clamp((k - .12) / .4)) * (1 - clamp((k - .78) / .22));
  if (k < .1 + .001) { const hl = 2600 * eOut(draw); ctx.save(); ctx.strokeStyle = '#ff2b4b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x1 - ca * hl, y1 - sa * hl); ctx.lineTo(x1 + ca * hl, y1 + sa * hl); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore(); return true; }
  const M = ctx.getTransform(), A = M.transformPoint({ x: x1 - ca * 3000, y: y1 - sa * 3000 }), B = M.transformPoint({ x: x1 + ca * 3000, y: y1 + sa * 3000 }), lx = B.x - A.x, ly = B.y - A.y, ll = Math.hypot(lx, ly) || 1, dxs = lx / ll, dys = ly / ll;
  let nxs = -dys, nys = dxs; if (nys > 0) { nxs = -nxs; nys = -nys; }
  const sh = 46 * split * (W / 1080);
  if (sh > .5 && typeof snapCanvas === 'function') { snapCanvas(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineTo(B.x + nxs * 5000, B.y + nys * 5000); ctx.lineTo(A.x + nxs * 5000, A.y + nys * 5000); ctx.closePath(); ctx.clip();
    ctx.drawImage(tmp, dxs * sh * 1.4 + nxs * sh * .5, dys * sh * 1.4 + nys * sh * .5); ctx.restore();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineCap = 'butt'; ctx.strokeStyle = '#000'; ctx.lineWidth = sh * .9 + 2; ctx.beginPath(); ctx.moveTo(A.x + nxs * sh * .25, A.y + nys * sh * .25); ctx.lineTo(B.x + nxs * sh * .25, B.y + nys * sh * .25); ctx.stroke();
    ctx.strokeStyle = '#ff2b4b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.moveTo(A.x + nxs * sh * .6, A.y + nys * sh * .6); ctx.lineTo(B.x + nxs * sh * .6, B.y + nys * sh * .6); ctx.stroke(); ctx.restore(); }
  if (k < .22) { const f = 1 - (k - .1) / .12; ctx.save(); ctx.globalAlpha = f; ctx.translate(x1, y1); ctx.rotate(a); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-2600, 0); ctx.quadraticCurveTo(0, -40 * f, 2600, 0); ctx.quadraticCurveTo(0, 14 * f, -2600, 0); ctx.fill(); ctx.restore(); }
  ctx.save(); ctx.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) { const ph = (t * 1.5 + rnd(i)) % 1, along = (rnd(i + 3) - .5) * 1600, off = (rnd(i + 4) - .5) * 160 * (1 - ph); ctx.globalAlpha = split * (1 - ph); ctx.fillRect(x1 + ca * along - sa * off, y1 + sa * along + ca * off, 6, 2); } ctx.restore();
  if (k > .14) blastFX(x1, y1, clamp((k - .14) / .7), 150, '#ff2b4b', 31, { pal: pal('#ff3b5c'), debris: 14 });
  return true;
}
// ---------- PROJECTILE SIGNATURES ----------
function truthBallsFX(m, d, p0, p1, k, t, sc) { // Madara: nine black orbs float in a ring behind his back, then fire one by one
  const [x0, y0] = p0, [x1, y1] = p1, n = d.count || 9, S = clamp((d.size || 1) * sc, .9, 2), side = Math.sign(x1 - x0) || 1, BP = pal('#0a0612', '#e9e4ff'), cx = x0 - side * 40 * S, cy = y0 - 40 * S;
  for (let i = 0; i < n; i++) { const ha = -Math.PI / 2 + (i / n) * 6.2832 + t * .4, hx = cx + Math.cos(ha) * 120 * S * .75, hy = cy + Math.sin(ha) * 120 * S + Math.sin(t * 3 + i) * 5, st = .14 + i / n * .46, u = clamp((k - st) / .14), tx = x1 + (rnd(i) - .5) * 150 * S, ty = y1 + (rnd(i + 1) - .5) * 260 * S;
    const r = 23 * S * eOut(clamp(k / .1 - i * .05));
    if (u >= 1) { const kk = (k - st - .14) / .4; if (kk < 1) popFX(tx, ty, kk, 40 * S, BP, i); continue; }
    const px = lerp(hx, tx, eIn(u)), py = lerp(hy, ty, eIn(u));
    if (u > 0) { ctx.save(); ctx.fillStyle = '#000'; ctx.beginPath(); const vx = tx - hx, vy = ty - hy, vl = Math.hypot(vx, vy) || 1, bx = -vx / vl, by = -vy / vl, tl = r * 7 * u; ctx.moveTo(px - by * r, py + bx * r); ctx.lineTo(px + bx * tl, py + by * tl); ctx.lineTo(px + by * r, py - bx * r); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e9e4ff'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }
    disc(px, py, r + 3, '#e9e4ff'); disc(px, py, r, '#050308'); ctx.save(); ctx.strokeStyle = 'rgba(233,228,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, r * .7, 3.6, 4.6); ctx.stroke(); ctx.restore(); }
  return true;
}
function chaosBoltsFX(m, d, P, p0, p1, k, t, sc) { // Wanda: hurled bolts of scarlet chaos, wisp tails twisting behind
  const [x0, y0] = p0, [x1, y1] = p1, n = d.count || 8, S = clamp((d.size || 1) * sc, .9, 2.2);
  for (let i = 0; i < n; i++) { const st = i / n * .5, u = (k - st) / .3; if (u <= 0) continue; const tx = x1 + (rnd(i + 7) - .5) * 160 * sc, ty = y1 + (rnd(i + 8) - .5) * 260 * sc;
    if (u >= 1) { popFX(tx, ty, (u - 1) / .9, 40 * S, P, i); continue; }
    const bend = (rnd(i) - .5) * 240 * sc, pos = q => { const e = clamp(q); return [lerp(x0, tx, e) + (-(ty - y0)) / 600 * bend * Math.sin(e * Math.PI), lerp(y0, ty, e) + (tx - x0) / 600 * bend * Math.sin(e * Math.PI)]; };
    const pts = []; for (let j = 0; j <= 14; j++) { const q = u - (14 - j) / 14 * .32, [px, py] = pos(q); pts.push([px + Math.sin(j * 1.3 - t * 30 + i) * 8 * S * (1 - j / 14), py + Math.cos(j * 1.1 - t * 26 + i) * 8 * S * (1 - j / 14)]); }
    chaosWisp(pts, 11 * S, t, i * 3); const [hx, hy] = pos(u); ctx.save(); ctx.globalCompositeOperation = 'lighter'; softGlow(hx, hy, 50 * S, '#ff1f4b', .7); ctx.restore(); disc(hx, hy, 13 * S, '#ff1f4b'); disc(hx, hy, 7 * S, '#ffe6ec'); }
  return true;
}
function zoltraakVolleyFX(m, d, P, p0, p1, k, t, sc) { // Frieren: a fan of magic circles hangs in the air; each one fires a white lance
  const [x0, y0] = p0, [x1, y1] = p1, n = d.count || 12, S = clamp((d.size || 1) * sc, .9, 2), side = Math.sign(x1 - x0) || 1;
  for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) : .5, row = i % 2, ox = x0 - side * (10 + 60 * Math.sin(q * Math.PI) + row * 70) * S, oy = y0 - 120 * S + (q - .5) * 520 * S, st = .1 + rnd(i + 3) * .45, tx = x1 + (rnd(i + 7) - .5) * 140 * S, ty = y1 + (rnd(i + 8) - .5) * 260 * S, ang = Math.atan2(ty - oy, tx - ox);
    const appear = eOut(clamp((k - i * .012) / .1)), gone = clamp((k - st - .1) / .15); magicCircle(ox, oy, 42 * S * appear, ang, m.color, t + i, 1 - gone, { sq: .55 });
    const u = clamp((k - st) / .12); if (u <= 0) continue;
    if (u >= 1) { const kk = (k - st - .12) / .4; if (kk < 1) popFX(tx, ty, kk, 32 * S, P, i); continue; }
    const hx = lerp(ox, tx, u), hy = lerp(oy, ty, u), bx = Math.cos(ang), by = Math.sin(ang), ln = Math.min(200 * S, Math.hypot(hx - ox, hy - oy));
    ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(P.glow, .4); ctx.lineWidth = 18 * S; ctx.beginPath(); ctx.moveTo(hx - bx * ln, hy - by * ln); ctx.lineTo(hx, hy); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = P.edge; ctx.lineWidth = 8 * S; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * S; ctx.stroke(); ctx.restore(); }
  return true;
}
// rain of black, blue-rimmed spears (Yhwach's Almighty): no fire, the sky just drops blades
function blackRainFX(m, d, p0, p1, k, t, sc) {
  const [x0, y0] = p0, [x1, y1] = p1, n = Math.max(10, (d.count || 8) + 6), BP = pal('#111116', m.rim || '#8fd0ff'), gy = y1 + 215;
  for (let i = 0; i < n; i++) { const st = i / n * .5, u = (k - st) / .18; if (u <= 0) continue; const tx = x1 + (rnd(i) - .5) * 520 * sc, ty = gy - 10 - rnd(i + 1) * 260 * sc, ang = Math.PI / 2 + (rnd(i + 2) - .5) * .5 + .25, len = (170 + 110 * rnd(i + 3)) * sc, sx = tx - Math.cos(ang) * 1700, sy = ty - Math.sin(ang) * 1700;
    const e = Math.min(1, u), px = lerp(sx, tx, e), py = lerp(sy, ty, e), stuck = u >= 1;
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    if (!stuck) { ctx.strokeStyle = rgba(BP.edge, .55); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-len * 3, 0); ctx.lineTo(-len, 0); ctx.stroke(); }
    ctx.fillStyle = BP.edge; ctx.beginPath(); ctx.moveTo(len * .25, 0); ctx.lineTo(-len, -14 * sc); ctx.lineTo(-len * .85, 0); ctx.lineTo(-len, 14 * sc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#04040a'; ctx.beginPath(); ctx.moveTo(len * .18, 0); ctx.lineTo(-len * .95, -9 * sc); ctx.lineTo(-len * .8, 0); ctx.lineTo(-len * .95, 9 * sc); ctx.closePath(); ctx.fill(); ctx.restore();
    if (stuck) { const kk = (u - 1) / 2.2; if (kk < 1) popFX(tx, ty, kk, 46 * sc, BP, i); } }
  return true;
}
// shadow soldiers (Solo Leveling): horned helms, blades, purple eye-slits, smoke peeling off them
function shadowSoldier(x, y, H, lean, rimc, t, i, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(lean); const w = H * .22, body = '#07040f';
  ctx.fillStyle = body; ctx.strokeStyle = rimc; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-w * .8, 0); ctx.lineTo(-w * .6, -H * .45); ctx.lineTo(-w * 1.35, -H * .66); ctx.lineTo(-w * 1.1, -H * .78); ctx.lineTo(-w * .5, -H * .74); ctx.lineTo(-w * .42, -H * .84);
  ctx.lineTo(-w * .95, -H * 1.12); ctx.lineTo(-w * .2, -H * .96); ctx.lineTo(0, -H * 1.0); ctx.lineTo(w * .2, -H * .96); ctx.lineTo(w * .95, -H * 1.12); ctx.lineTo(w * .42, -H * .84);
  ctx.lineTo(w * .5, -H * .74); ctx.lineTo(w * 1.1, -H * .78); ctx.lineTo(w * 1.35, -H * .66); ctx.lineTo(w * .6, -H * .45); ctx.lineTo(w * .8, 0);
  for (let j = 5; j >= 0; j--) ctx.lineTo(w * .8 - (5 - j) * w * .32, (j % 2 ? -12 : 4)); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.translate(w * 1.2, -H * .62); ctx.rotate(-.9 + .2 * Math.sin(t * 4 + i)); ctx.fillStyle = '#120a22'; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(H * .55, -6); ctx.lineTo(H * .62, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-w * .38, -H * .89, w * .28, 4); ctx.fillRect(w * .1, -H * .89, w * .28, 4); ctx.restore();
  softGlow(x, y - H * .88, 30, rimc, .9 * alpha);
  ctx.save(); ctx.fillStyle = '#12082a'; ctx.globalAlpha = .85 * alpha; ctx.beginPath(); for (let j = 0; j < 5; j++) { const ph = (t * 1.2 + rnd(i * 7 + j)) % 1; blobSub(x + (rnd(j + i) - .5) * w * 2.4, y - H * (.2 + .9 * ph), 16 * (1 - ph) + 3, j + i, TW(t), 0, -1, .5, 8); } ctx.fill(); ctx.strokeStyle = rimc; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
}

// =====================================================================
//  designFX: per-form renderers
// =====================================================================
function designFX(m, p0, p1, k, t, sc) {
  const d = m.design, col = hx6(m.color || '#ffffff'), P = pal(col, m.rim), [x0, y0] = p0, [x1, y1] = p1, dx = x1 - x0, dy = y1 - y0, L0 = Math.hypot(dx, dy) || 1, ux = dx / L0, uy = dy / L0, ang = Math.atan2(dy, dx), S = Math.min(2.2, (d.size || 1) * sc), tq = TW(t);
  const name = (m.name || '').toUpperCase(), gy = y1 + 215;
  if (CASTER.test(name) && !['beam', 'tendril', 'volley'].includes(d.form)) magicCircle(x0 + ux * 34, y0 + uy * 34, 58 * Math.min(S, 1.6) * eOut(clamp(k / .12)), ang, col, t, 1 - clamp((k - .75) / .25));
  if (/ STONE/.test(name) && k < .7) { const gl = 1 - clamp((k - .5) / .2); ctx.save(); ctx.globalAlpha = gl; softGlow(x0, y0, 70 * S, P.glow, .9); ctx.translate(x0, y0); ctx.fillStyle = P.edge; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); for (let j = 0; j < 6; j++) ctx.lineTo(Math.cos(j * 1.047) * 13 * S, Math.sin(j * 1.047) * 13 * S); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-6 * S, -6 * S); ctx.lineTo(2 * S, -8 * S); ctx.lineTo(-2 * S, 0); ctx.closePath(); ctx.fill(); star4(0, 0, 34 * S * (TW(t) % 2 ? 1 : .7), '#ffffff', t * 2); ctx.restore(); }
  switch (d.form) {
    // ----- BEAMS: Kamehameha, Final Flash, Unibeam, heat vision, Indra's Arrow, Mugetsu -----
    case 'beam': {
      if (d.path === 'homing') return omegaFX(m, d, P, p0, p1, k, t, sc);
      const n = Math.max(1, d.count || 1), w = (n > 1 ? (m.from === 'eyes' ? 17 : 22) : 44) * S, eyes = m.from === 'eyes';
      if (d.path === 'sky') { const sx = x1 + 80, sy = y1 - 1500, g = eOut(clamp(k / .22)); megaBeam(sx, sy, lerp(sx, x1, g), lerp(sy, y1, g), w * 1.1, col, t, { pal: P, hit: g >= 1 ? 1 : 0 }); if (g >= 1) blastFX(x1, y1 + 40, clamp((k - .22) / .5), 200 * S, col, 3, { pal: P }); return true; }
      const pre = clamp(k / .08), g = eOut(clamp((k - .06) / .26)), magic = /ZOLTRAAK|MANA/.test(name), arrow = /ARROW|BOGEN/.test(name), chaos = /CHAOS|UNRAVEL|HEX/.test(name);
      if (magic) magicCircle(x0 + ux * 50, y0 + uy * 50, 95 * S * eOut(clamp(k / .1)), ang, col, t, 1 - clamp((k - .8) / .2), { sq: .5 });
      if (arrow) quincyBow(x0, y0, ang, 80 * S, P, 1 - clamp((k - .6) / .2));
      if (k < .1 && !eyes && !magic) chargeOrb(x0, y0, pre * .6, col, t, .5 * S, m.rim);
      if (g >= 1) { const kk = clamp((k - .32) / .4); if (kk < 1) blastFX(x1, y1, kk, (n > 1 ? 70 : 130) * S, col, 5, { pal: P, debris: n > 1 ? 4 : 12 }); }
      for (let i = 0; i < n; i++) { const off = n > 1 ? (i - (n - 1) / 2) * (eyes ? 14 : 26) * sc : 0, ex = lerp(x0, x1, g), ey = lerp(y0, y1, g);
        if (g > 0) megaBeam(x0 - uy * off, y0 + ux * off, ex - uy * off * .3, ey + ux * off * .3, w / Math.sqrt(n), col, t + i * .37, { pal: P, seed: i * 3, hit: g >= 1 ? 1 : 0, debris: n === 1 }); }
      if (arrow && g > 0 && g < 1) arrowHead(lerp(x0, x1, g), lerp(y0, y1, g), ang, w * 2.6, w * 1.6, P);
      if (chaos && g > 0) beamWisps(x0, y0, lerp(x0, x1, g), lerp(y0, y1, g), w, t);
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
      if (/TRUTH/.test(name)) return truthBallsFX(m, d, p0, p1, k, t, sc);
      if (/CHAOS/.test(name)) return chaosBoltsFX(m, d, P, p0, p1, k, t, sc);
      if (/ZOLTRAAK/.test(name)) return zoltraakVolleyFX(m, d, P, p0, p1, k, t, sc);
      const n = d.count || 10, pierce = d.impact === 'pierce', quincy = /PFEIL|ARROW/.test(name);
      if (quincy) quincyBow(x0, y0, ang, 70 * S, P, 1 - clamp((k - .6) / .2));
      for (let i = 0; i < n; i++) { const st = i / n * .55, u = (k - st) / .32; if (u <= 0) continue;
        const tx = x1 + (rnd(i + 7) - .5) * 160 * sc, ty = y1 + (rnd(i + 8) - .5) * 260 * sc, sx = x0 + (rnd(i + 9) - .5) * 30, sy = y0 + (rnd(i + 10) - .5) * 30;
        if (u >= 1) { popFX(tx, ty, (u - 1) / .9, 34 * S, P, i); continue; }
        const e = u, bend = (rnd(i) - .5) * 260 * sc * Math.sin(e * Math.PI), px = lerp(sx, tx, e) - uy * bend, py = lerp(sy, ty, e) + ux * bend;
        const vx = (tx - sx) + (-uy) * (rnd(i) - .5) * 260 * sc * Math.PI * Math.cos(e * Math.PI), vy = (ty - sy) + ux * (rnd(i) - .5) * 260 * sc * Math.PI * Math.cos(e * Math.PI), vl = Math.hypot(vx, vy) || 1, bx = -vx / vl, by = -vy / vl;
        if (pierce) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = P.edge; ctx.lineWidth = 9 * sc; ctx.beginPath(); ctx.moveTo(px + bx * 110 * sc, py + by * 110 * sc); ctx.lineTo(px, py); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5 * sc; ctx.stroke(); ctx.restore(); if (quincy) arrowHead(px, py, Math.atan2(-by, -bx), 26 * sc, 10 * sc, P); continue; }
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
      if (/WORLD/.test(name)) return worldCutFX(m, d, P, p0, p1, k, t, sc);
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
      if (/DISMANTLE|CLEAVE/.test(name)) return dismantleFX(m, d, P, p0, p1, k, t, sc, false);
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
      if (m.kind === 'missiles') return swarmFX(m, { ...d, count: d.count || 12 }, P, p0, p1, k, t, sc, 'sky');
      if (P.dark || /ALMIGHTY|FUTURE/.test(name)) return blackRainFX(m, d, p0, p1, k, t, sc);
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
        ctx.save(); ctx.translate(bx, gy + 4); ctx.rotate(tilt); ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.lineTo(wd * .9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#33281f'; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#4d3e33'; ctx.beginPath(); ctx.moveTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.lineTo(wd * .1, -h * .78); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-wd, 0); ctx.lineTo(-wd * .8, -h); ctx.lineTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.lineTo(wd * .9, 0); ctx.stroke(); ctx.strokeStyle = P.edge; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(wd * .1, -h - wd * .5); ctx.lineTo(wd, -h * .85); ctx.stroke(); ctx.restore();
        if (age < 1) { ctx.save(); ctx.globalAlpha = .85 * (1 - age); ctx.fillStyle = '#5e5248'; ctx.beginPath(); for (let j = 0; j < 3; j++) blobSub(bx + (j - 1) * 24 * Sg, gy - 16 * Sg * age, (16 + 22 * age) * Sg * (1 - age * .5), i * 3 + j, tq, 0, -1, .3, 9); ctx.fill(); ctx.restore(); } }
      if (u >= .99) { const kk = clamp((k - .42) / .5); blastFX(x1, gy - 60, kk, 120 * Sg, col, 12, { pal: P });
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (rnd(i + 90) - .5) * 1.6, h = 170 * Sg * eBack(clamp(kk * 3)) * (1 - clamp((kk - .6) / .4)) * (.5 + .6 * rnd(i + 91)); if (h <= 2) continue; ctx.save(); ctx.translate(x1 + (rnd(i + 92) - .5) * 160 * Sg, gy); ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = '#16110d'; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(16 * Sg, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#3a2e25'; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-16 * Sg, 0); ctx.lineTo(0, -h); ctx.lineTo(16 * Sg, 0); ctx.stroke(); ctx.restore(); } }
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
      const n = d.count || 6, rimc = /SHADOW|ARISE/.test(name) ? '#8b5cff' : (P.dark ? P.edge : vivid(m.rim || '#8b5cff', .6));
      for (let i = 0; i < n; i++) { const st = i / n * .45, u = clamp((k - st) / .55); if (u <= 0) continue; const rise = eOut(clamp(u * 2.6)), run = eIn(clamp((u - .45) / .55));
        const gx = lerp(x0, x1, .2 + .55 * rnd(i)) + (rnd(i + 3) - .5) * 120, sx = lerp(gx, x1 + (rnd(i + 7) - .5) * 110, run), sy = gy + (rnd(i + 4) - .5) * 30, h = (205 + 70 * rnd(i + 5)) * sc * (n > 8 ? .82 : 1) * (i === 0 && n > 8 ? 1.35 : 1), lean = run * .35 * Math.sign(dx);
        ctx.save(); ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.ellipse(gx, sy + 4, 80 * sc * (1 - run * .6), 16 * sc * (1 - run * .6), 0, 0, 6.2832); ctx.fill(); ctx.strokeStyle = rimc; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.beginPath(); ctx.rect(sx - h, sy - h * 1.4, h * 2, h * 1.4 + 8); ctx.clip(); shadowSoldier(sx, sy + h * (1 - rise) * .9, h, lean, rimc, t, i, 1 - run * .15); ctx.restore();
        if (run > .92) popFX(sx, sy - h * .5, (run - .92) / .08, 40 * sc, pal('#1a0f33', rimc), i); }
      return true; }
    // ----- DOMAIN: Malevolent Shrine: blood-red dome, then a storm of cuts -----
    case 'domain': {
      const e = eOut(clamp(k / .4)), R = 1000 * e, cy0 = y0 + 230;
      ctx.save(); ctx.globalAlpha = .6 * (1 - clamp((k - .88) / .12)); ctx.fillStyle = '#2a0006'; ctx.beginPath(); ctx.ellipse(x0, cy0, R, R * .8, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#ff2b3b'; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
      if (e > .5) { if (/SHRINE|MALEVOLENT/.test(name)) dismantleFX(m, d, P, p0, p1, (k - .3) / .7, t, sc, true); else designFX({ color: '#ff3b4b', rim: m.rim, design: { form: 'xslash', count: 12, size: d.size || 1 } }, p0, p1, (k - .3) / .7, t, sc); }
      return true; }
    // ----- PUSH: invisible Force / air pressure: refraction rings only, dust, no colour -----
    case 'push': {
      if (!m.clear) { if (/HEX|CHAOS/.test(name)) return hexWaveFX(m, P, p0, p1, k, t, S); if (/HAKI|CONQUEROR/.test(name) || P.dark) return hakiFX(m, p0, p1, k, t, S); if (/MIND|CONTROL/.test(name)) return mindFX(m, P, p0, p1, k, t, S);
        if (/POLE|MAGNETIC PULSE/.test(name)) return poleFX(m, P, p0, p1, k, t, S); if (/KINETIC/.test(name)) return kineticFX(m, P, p0, p1, k, t, S); }
      if (!(m.clear || d.impact === 'shock' || d.impact === 'crush' || d.impact === 'crater')) return false;
      snapCanvas(); for (let i = 0; i < 3; i++) { const u = clamp(k * 1.5 - i * .14); if (u <= 0 || u >= 1) continue; lensRing(lerp(x0, x1, u), lerp(y0, y1, u), (50 + 130 * u) * S, 30 * S, 1 - u * .6, 1.18); }
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineCap = 'round'; for (let i = 0; i < 10; i++) { const ph = (k * 2 + rnd(i)) % 1, off = (rnd(i + 1) - .5) * 260 * S, px = lerp(x0, x1, ph) - uy * off, py = lerp(y0, y1, ph) + ux * off; ctx.globalAlpha = .5 * Math.sin(ph * Math.PI); ctx.lineWidth = 2 + 2 * rnd(i + 2);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ux * 140 * S, py - uy * 140 * S); ctx.stroke(); } ctx.restore();
      if (k > .6) { const kk = (k - .6) / .4; ctx.save(); ctx.globalAlpha = .6 * (1 - kk); ctx.fillStyle = '#cfc6b8'; ctx.beginPath(); for (let i = 0; i < 6; i++) blobSub(x1 + (rnd(i + 30) - .5) * 220 * S * eOut(kk), gy - 30 - 60 * kk * rnd(i + 31), (30 + 40 * kk) * S, i, tq, ux, uy, .4, 9); ctx.fill(); ctx.restore(); }
      return true; }
    case 'thrown': return thrownFX(m, d, P, p0, p1, k, t, sc);
    case 'swarm': return swarmFX(m, d, P, p0, p1, k, t, sc);
    case 'tendril': return tendrilFX(m, d, P, p0, p1, k, t, sc);
    case 'barrage': return barrageFX(m, d, P, p0, p1, k, t, sc);
    case 'giantFist': return /FIST|CONSTRUCT/.test(name) && !m.fists ? constructFistFX(m, d, P, p0, p1, k, t, sc) : false;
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
function ultByDesign(m) { const d = m && m.design; if (!d || m.fists) return false;
  if (d.form === 'tendril') return true;                                           // Crimson Bands (the engine would draw a sky storm)
  if (d.form === 'push') return m.kind === 'force' || m.kind === 'storm';          // choke-slam, mind control, pole shift: no engine branch fits
  if (d.form === 'thrown') return m.kind === 'throw';                              // Mudhorn lift: the engine has no thrown ultimate
  return !m.clear && !['giantFist', 'stretch', 'barrage', 'swarm'].includes(d.form); }
function designUlt(m, p0, p1, lt, gt, sc = 1.6) {
  const d = m.design; if (!ultByDesign(m)) return false;
  const ch = seg(lt, 13.5, 17.3), k = seg(lt, 17.3, 18.1), col = m.color, P = pal(col, m.rim), [x0, y0] = p0, [x1, y1] = p1, side = Math.sign(x1 - x0) || 1;
  if (d.form === 'beam') {
    const nm = (m.name || '').toUpperCase(), a0 = Math.atan2(y1 - y0, x1 - x0), magic = /ZOLTRAAK|MANA/.test(nm);
    if (magic) magicCircle(x0 + Math.cos(a0) * 50, y0 + Math.sin(a0) * 50, 60 + 110 * eOut(ch), a0, col, gt, Math.min(1, ch * 3) * (1 - clamp((k - .7) / .3)));
    if (/ARROW|BOGEN/.test(nm)) quincyBow(x0, y0, a0, 70 + 70 * eOut(ch), P, Math.min(1, ch * 3) * (1 - clamp(k / .4)));
    if (lt < 17.3) { if (/CHAOS|UNRAVEL/.test(nm)) for (let i = 0; i < 6; i++) { const pts = []; for (let j = 0; j <= 16; j++) { const q = j / 16, a = i * 1.047 + gt * 3 + q * 2.6, r = (260 - 200 * q) * (1 - ch * .4); pts.push([x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * .8]); } chaosWisp(pts, 6 * (.5 + ch), gt, i * 9, Math.min(1, ch * 2)); }
      chargeOrb(x0, y0, ch * (magic ? .5 : 1), col, gt, m.from === 'eyes' ? .55 : 1.25 + .3 * ch, m.rim); return true; }
    const w = (m.from === 'eyes' ? 40 : 80) * (d.size || 2) / 2 * sc / 1.6, g = eOut(clamp(k / .28)), ex = x1 + side * 380, ey = y1, n = Math.max(1, d.count || 1);
    if (g > .65) { const kk = clamp((k - .2) / .8); blastFX(x1, y1, kk * .9, 280 * (d.size || 2) / 2.4, col, 21, { pal: P, debris: 18 }); }
    if (k < .12) chargeOrb(x0, y0, 1 - k / .12, col, gt, 1.5, m.rim);
    for (let i = 0; i < n; i++) { const off = n > 1 ? (i - (n - 1) / 2) * 20 : 0; megaBeam(x0, y0 + off, lerp(x0, ex, g), lerp(y0, ey, g) + off * .3, w / Math.sqrt(n), col, gt + i * .3, { pal: P, hit: g > .7 ? 1 : 0, seed: i }); }
    if (/CHAOS|UNRAVEL/.test(nm) && g > 0) beamWisps(x0, y0, lerp(x0, ex, g), lerp(y0, ey, g), w, gt);
    if (/ARROW|BOGEN/.test(nm) && g > 0 && g < .7) arrowHead(lerp(x0, ex, g), lerp(y0, ey, g), a0, w * 2.4, w * 1.5, P);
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
  if (d.form === 'thrown') { const sh = thrownShape(m), lift = eOut(seg(lt, 13.8, 16.4)), hx = x0 + side * 30, hy = y0 - 300 * lift, S = clamp((d.size || 1) * sc * .7, .9, 1.6);
    if (lt < 17.3) { snapCanvas(); lensRing(hx, hy, 120 * S + 10 * Math.sin(gt * 8), 30, .8 * lift, 1.12); for (let i = 0; i < 8; i++) { const ph = (gt * .8 + rnd(i)) % 1; rock(hx + (rnd(i + 2) - .5) * 260 * S, y0 + 200 - ph * 520 * lift, (5 + 7 * rnd(i + 3)) * S, gt * 3 + i, i, null); }
      ctx.save(); ctx.translate(hx, hy + Math.sin(gt * 2.4) * 10); propBody(sh, S, Math.sin(gt * 1.3) * .2, gt, col, P, m, 0); ctx.restore(); return true; }
    return thrownFX(m, { ...d, path: 'straight' }, P, [hx, hy], p1, k, gt, sc); }
  if (d.form === 'push' && m.clear) { if (lt < 17.3) { snapCanvas(); lensRing(x1, y1 - 120, 50 + 30 * ch + 6 * Math.sin(gt * 14), 18 + 10 * ch, ch, 1.1 + .1 * ch); } else designFX(m, p0, p1, k, gt, sc); return true; }
  if (lt < 17.3) { if (CASTER.test((m.name || '').toUpperCase())) { const a = Math.atan2(y1 - y0, x1 - x0); magicCircle(x0 + Math.cos(a) * 40, y0 + Math.sin(a) * 40, (40 + 90 * eOut(ch)), a, col, gt, Math.min(1, ch * 3)); return true; }
    if (['crescent', 'xslash', 'domain'].includes(d.form)) { const g = .6 + .4 * Math.sin(gt * 20); softGlow(x0, y0, (80 + 160 * ch) * g, P.dark ? P.edge : P.glow, .8 * ch); } else if (d.form !== 'summon') chargeOrb(x0, y0, ch * .8, col, gt, 1, m.rim || (d.form === 'rain' && P.dark ? '#8fd0ff' : undefined)); return true; }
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
  if (typeof attackFX === 'function') { const _atk = attackFX; window.legacyFX.attackFX = _atk;
    // melee ultimates call attackFX({kind:'rush', color}) with no design: draw a real fist barrage instead of loose sparks
    attackFX = function (m, p0, p1, k, t, scale = 1) { if (on() && m && !m.design && !m.fists && !m.clear && m.kind === 'rush') return barrageFX(m, { size: 1.1 }, pal(m.color || '#ffffff'), p0, p1, .5, t, scale, true); return _atk(m, p0, p1, k, t, scale); }; }
  if (typeof clearFX === 'function') { const _clr = clearFX; window.legacyFX.clearFX = _clr;
    // colourless blows (Serious Punch, Thunderclap, Force push): add the pressure corridor, sky streaks and a dust wall
    clearFX = function (m, p0, p1, k, t, scale = 1) { if (on() && m && m.design && m.design.form === 'groundWave') { snapCanvas(); if (k < .5) lensRing(p0[0], p0[1] + 60, (60 + 220 * k) * scale, 26 * scale, 1 - k * 2, 1.12); return designFX({ ...m, clear: false, color: '#ffcf8a' }, p0, p1, k, t, Math.max(scale, 1.3)); }
      if (on() && m && m.design && m.design.form === 'vortex') return designFX(m, p0, p1, k, t, scale);   // Kamui / magnetic crush: space bends, no wind
      _clr(m, p0, p1, k, t, scale); if (!on() || k <= 0 || k >= 1) return; const [x0, y0] = p0, [x1, y1] = p1, big = ['megabeam', 'bomb', 'storm'].includes(m.kind), L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, S = scale * (big ? 1.6 : 1);
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round'; for (let i = 0; i < (big ? 26 : 12); i++) { const ph = (k * 2.2 + rnd(i)) % 1, off = (rnd(i + 1) - .5) * 300 * S, px = lerp(x0, x1 + ux * 400, ph) - uy * off, py = lerp(y0, y1, ph) + ux * off, ln = (120 + 220 * rnd(i + 2)) * S; ctx.globalAlpha = .6 * Math.sin(ph * Math.PI); ctx.lineWidth = (2 + 3 * rnd(i + 3)) * S * .7; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - ux * ln, py - uy * ln); ctx.stroke(); }
      if (big) for (let i = 0; i < 14; i++) { const ph = clamp(k * 1.6 - rnd(i + 9) * .5), a = -Math.PI / 2 + (rnd(i + 10) - .5) * 1.1 + ux * .5, r0 = 200 + 300 * ph, ln = 300 * ph; ctx.globalAlpha = .55 * (1 - ph); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x1 + Math.cos(a) * r0, y1 + Math.sin(a) * r0); ctx.lineTo(x1 + Math.cos(a) * (r0 + ln), y1 + Math.sin(a) * (r0 + ln)); ctx.stroke(); }
      ctx.restore(); if (k > .55) { if (big) blastFX(x1 + ux * 30, y1 + 120, clamp((k - .55) / .45), 230 * scale, '#cdbca4', 41, { pal: DUST, debris: 18 }); else dustBurst(x1 + ux * 30, y1 + 150, clamp((k - .55) / .45), 110 * scale, ux, 41); } }; }
  beam = function (x0, y0, x1, y1, w, col, jitter, t) { if (!on()) return _beam(x0, y0, x1, y1, w, col, jitter, t); megaBeam(x0, y0, x1, y1, w * .56, col, t, { head: true, seed: Math.round(w) % 7 }); };
  bolt = function (x0, y0, x1, y1, col, t, w = 6, seed = 0) { if (!on()) return _bolt(x0, y0, x1, y1, col, t, w, seed); jagBolt(x0, y0, x1, y1, col, TW(t) * 13 + seed, w * .8, { forks: 3, rough: .2 }); };
  chargeFX = function (x, y, k, col, t, s = 1) { if (!on()) return _charge(x, y, k, col, t, s); chargeOrb(x, y, k, col, t, s); };
  heldFX = function (kind, hand, col, t, s = 1) { if (!on()) return _held(kind, hand, col, t, s); const [x, y] = hand, P = pal(col);
    if (kind === 'sphere') energyBall(x, y, 40 * s, P, t, 1, { swirl: true, rings: true });
    else if (kind === 'lightning') { ctx.save(); softGlow(x, y, 110 * s, P.glow, .9); ctx.restore(); disc(x, y, 22 * s, P.edge); disc(x, y, 14 * s, '#ffffff'); const tq = TW(t);
      for (let i = 0; i < 7; i++) { if (rnd(tq * 3 + i) < .25) continue; const a = rnd(tq * 7 + i * 3) * 6.2832, r = (45 + 85 * rnd(tq + i)) * s; jagBolt(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r * .8, col, tq * 9 + i, 3.2 * s, { pal: P, forks: 1, depth: 4, rough: .38 }); } }
    else _held(kind, hand, col, t, s); };
})();
