// =====================================================================
//  INTRO + INTERLUDE SCENES (loaded by engine.html after its main script; uses engine globals)
//   sceneSelect(t, gt)         character-select screen, t = 0 … SP.tl.select length (6.5 s)
//   sceneVS(t, gt)             VS splash, t = 0 … SP.tl.vs length (2.5 s)
//   scenePowerUp(pu, k, gt)    power-up interlude inside the fight; pu = { side, level, name, dur, line? }, k = 0 … 1
//  Every frame is a pure function of time (no Math.random, no state except deterministic caches).
// =====================================================================

// ---------- shared helpers (prefixed _si so nothing collides with the engine / fx files) ----------
const _SI = { tiles: {}, paths: null, pathsFor: null };
function _siMix(a, b, k) { const A = parseInt(a.slice(1, 7), 16), B = parseInt(b.slice(1, 7), 16); return '#' + [16, 8, 0].map(sh => Math.round(((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k).toString(16).padStart(2, '0')).join(''); }
const _siLite = (c, k = .45) => c && c[0] === '#' ? _siMix(c, '#ffffff', k) : '#ffffff';
const _siSafe = c => (c && c[0] === '#' && c.length >= 7) ? c.slice(0, 7) : '#ffffff';
// a vivid version of a fighter colour (near-white / near-black colours get pushed to something that glows)
function _siVivid(F) { const c = _siSafe(F.color); if (isDark(c)) return _siSafe((F.look && F.look.aura) || '#b0102a'); return c; }
function _siPara(g, x, y, w, h, sk) { // parallelogram centred at x,y; the top edge is shifted right by sk
  g.beginPath(); g.moveTo(x - w / 2 - sk / 2, y + h / 2); g.lineTo(x + w / 2 - sk / 2, y + h / 2); g.lineTo(x + w / 2 + sk / 2, y - h / 2); g.lineTo(x - w / 2 + sk / 2, y - h / 2); g.closePath();
}
function _siPoly(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
// layered anime title type: dark extrusion, ink stroke, colour stroke, white→colour gradient fill, optional chroma split
function _siTitle(s, x, y, size, col, o = {}) {
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.skew) ctx.transform(1, 0, o.skew, 1, 0, 0); if (o.scale !== undefined) ctx.scale(o.scale, o.scale);
  ctx.globalAlpha *= (o.alpha ?? 1); ctx.font = `${size}px ${o.font || 'Anton'}`; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const ex = o.extrude ?? Math.max(3, size * .05);
  ctx.fillStyle = shade(col, -.72); for (let i = Math.ceil(ex); i >= 1; i--) ctx.fillText(s, i * .7, i);
  ctx.strokeStyle = '#07060f'; ctx.lineWidth = size * .17; ctx.strokeText(s, ex * .7, ex);
  ctx.strokeStyle = '#07060f'; ctx.lineWidth = size * .16; ctx.strokeText(s, 0, 0);
  if (o.glow) { ctx.save(); ctx.shadowColor = o.glow; ctx.shadowBlur = o.glowBlur || size * .35; ctx.strokeStyle = col; ctx.lineWidth = size * .085; ctx.strokeText(s, 0, 0); ctx.restore(); }
  ctx.strokeStyle = col; ctx.lineWidth = size * .08; ctx.strokeText(s, 0, 0);
  const gr = ctx.createLinearGradient(0, -size * .45, 0, size * .45); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.48, o.mid || _siLite(col, .55)); gr.addColorStop(.52, o.low || col); gr.addColorStop(1, shade(col, -.15));
  ctx.fillStyle = o.fill || gr; ctx.fillText(s, 0, 0);
  if (o.chroma) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= .8; ctx.fillStyle = 'rgba(255,40,120,.9)'; ctx.fillText(s, -o.chroma, 0); ctx.fillStyle = 'rgba(40,230,255,.9)'; ctx.fillText(s, o.chroma, 0); }
  ctx.restore();
}
// horizontal anamorphic light streak (lens flare)
function _siStreak(x, y, len, th, col, a) {
  if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= clamp(a);
  const g = ctx.createLinearGradient(x - len / 2, 0, x + len / 2, 0); g.addColorStop(0, hexA(col, 0)); g.addColorStop(.5, hexA(col, .9)); g.addColorStop(1, hexA(col, 0));
  ctx.fillStyle = g; ctx.fillRect(x - len / 2, y - th, len, th * 2);
  const g2 = ctx.createLinearGradient(x - len * .3, 0, x + len * .3, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(.5, 'rgba(255,255,255,1)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g2; ctx.fillRect(x - len * .3, y - th * .25, len * .6, th * .5); ctx.restore();
}
// short jagged electric arc (own version of bolt(): amplitude scales with length, cheap glow)
function _siArc(x0, y0, x1, y1, col, w, seed, amp = .22) {
  const n = 9, nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1, pts = [];
  for (let i = 0; i <= n; i++) { const k = i / n, off = (i && i < n) ? (rnd(seed * 13.7 + i * 3.1) - .5) * l * amp * 2 : 0; pts.push([lerp(x0, x1, k) + nx / l * off, lerp(y0, y1, k) + ny / l * off]); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= n; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  ctx.strokeStyle = hexA(col, .35); ctx.lineWidth = w * 3.2; path(); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; path(); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * .4; path(); ctx.stroke();
  // a small fork
  const at = 3 + Math.floor(rnd(seed + 5) * 4), [bx, by] = pts[at], a = Math.atan2(y1 - y0, x1 - x0) + (rnd(seed + 6) - .5) * 2.2, fl = l * (.2 + .2 * rnd(seed + 7));
  ctx.strokeStyle = col; ctx.lineWidth = w * .55; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a) * fl * .5 + (rnd(seed + 8) - .5) * fl * .4, by + Math.sin(a) * fl * .5); ctx.lineTo(bx + Math.cos(a) * fl, by + Math.sin(a) * fl); ctx.stroke();
  ctx.restore();
}
// rising sparks / embers field
function _siSparks(t, n, col, x0, x1, y0, y1, speed = 120, seed = 0, size = 4, a = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const h = y1 - y0, ph = ((t * speed * (.6 + .8 * rnd(i + seed)) / h) + rnd(i + seed + 1)) % 1, x = x0 + rnd(i + seed + 2) * (x1 - x0) + Math.sin(t * 2 + i) * 14, y = y1 - ph * h;
    ctx.globalAlpha = a * Math.sin(ph * Math.PI) * (.4 + .6 * rnd(i + seed + 3)); ctx.fillStyle = i % 3 ? col : '#ffffff'; const s = size * (.5 + rnd(i + seed + 4)); ctx.fillRect(x - s / 2, y - s / 2, s, s * (1.5 + rnd(i))); }
  ctx.restore();
}
function _siRing(x, y, r, w, col, a, sy = 1) { if (a <= 0 || r <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(a); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, r, r * sy, 0, 0, 7); ctx.stroke(); ctx.restore(); }
// radial burst of light rays (anime "flash rays")
function _siRays(x, y, n, r0, r1, col, a, rot, seed = 0, wid = .05) {
  if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= clamp(a); ctx.fillStyle = col;
  for (let i = 0; i < n; i++) { const an = rot + i / n * 6.2832 + rnd(i + seed) * .3, w = wid * (.4 + rnd(i + seed + 1)), rr = r1 * (.55 + .45 * rnd(i + seed + 2));
    ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); ctx.lineTo(x + Math.cos(an - w) * rr, y + Math.sin(an - w) * rr); ctx.lineTo(x + Math.cos(an + w) * rr, y + Math.sin(an + w) * rr); ctx.fill(); }
  ctx.restore();
}
function _siCaptions(list, t) { // list: [text, t0, t1] in scene time
  OVERLAY.push(() => list.forEach(([s, a, b]) => s && caption(s, a, b, t, CAP_YMAX)));
}
// the tl window of a named segment relative to another (handles specs without the field)
function _siTl(name, base, d0, d1) { const tl = SP.tl || {}; return tl[name] ? [tl[name][0] + d0 - base, tl[name][1] + d1 - base] : null; }

// =====================================================================
//  1) CHARACTER SELECT
// =====================================================================
const SEL = { COLS: 6, TW: 128, TH: 156, GAP: 12, SK: 26, Y0: 878, CX: 480 };
SEL.ROWSHIFT = -(SEL.TH + SEL.GAP) / SEL.TH * SEL.SK;
// portrait tile (bust of the 3D model), rendered once per fighter into its own canvas at 2x
function _siTile(F) {
  const key = F.id || F.short; if (_SI.tiles[key]) return _SI.tiles[key];
  const S = 2, w = SEL.TW * S, h = SEL.TH * S, sk = SEL.SK * S, cw = Math.ceil(w + sk) + 8, ch = Math.ceil(h) + 8, cx = cw / 2, cy = ch / 2;
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  const col = _siVivid(F);
  g.save(); _siPara(g, cx, cy, w, h, sk); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, ch); bg.addColorStop(0, shade(col, -.35)); bg.addColorStop(.55, shade(col, -.68)); bg.addColorStop(1, '#07060f'); g.fillStyle = bg; g.fillRect(0, 0, cw, ch);
  const rg = g.createRadialGradient(cx + 10, cy - h * .12, 10, cx + 10, cy - h * .12, h * .55); rg.addColorStop(0, hexA(_siLite(col, .5), .85)); rg.addColorStop(1, hexA(col, 0));
  g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 6; for (let i = -10; i < 20; i++) { g.beginPath(); g.moveTo(i * 30, ch); g.lineTo(i * 30 + ch * .6, 0); g.stroke(); }
  // probe where the head / chest land, then frame a bust
  let pr = null; try { pr = RIG3D.draw(g, F, -99999, 0, 1, 1, POSE.idle, .7, { yaw: .5, stretch: 0 }); } catch (e) { pr = null; }
  if (pr) {
    const hy = pr.head[1], cyy = pr.chest[1], hx = pr.head[0] + 99999, d = Math.max(20, cyy - hy), s = clamp(h * .34 / d, .4, 5);
    const tx = cx + sk * .12, ty = cy - h * .2;
    RIG3D.draw(g, F, tx - hx * s, ty - hy * s, s, 1, POSE.idle, .7, { yaw: .5, stretch: 0 });
  }
  const sh = g.createLinearGradient(0, ch * .62, 0, ch); sh.addColorStop(0, 'rgba(7,6,15,0)'); sh.addColorStop(.6, 'rgba(7,6,15,.85)'); sh.addColorStop(1, 'rgba(7,6,15,.95)'); g.fillStyle = sh; g.fillRect(0, 0, cw, ch);
  g.fillStyle = col; g.fillRect(0, ch - 14, cw, 14);
  // name strip
  const nm = F.short; let fs = 40; g.font = `${fs}px Bebas Neue`; const mw = g.measureText(nm).width; if (mw > w - 40) { fs *= (w - 40) / mw; g.font = `${fs}px Bebas Neue`; }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#07060f'; g.fillText(nm, cx - w / 2 - sk / 2 + 26 + 2, ch - 30 + 2); g.fillStyle = '#ffffff'; g.fillText(nm, cx - w / 2 - sk / 2 + 26, ch - 30);
  g.restore();
  g.save(); _siPara(g, cx, cy, w - 4, h - 4, sk); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.stroke(); g.restore();
  return (_SI.tiles[key] = c);
}
function _siTilePos(i) {
  const r = Math.floor(i / SEL.COLS), c = i % SEL.COLS, rows = Math.ceil(SP.roster.length / SEL.COLS);
  return [SEL.CX - (SEL.COLS - 1) / 2 * (SEL.TW + SEL.GAP) + c * (SEL.TW + SEL.GAP) + (r - (rows - 1) / 2) * SEL.ROWSHIFT, SEL.Y0 + SEL.TH / 2 + r * (SEL.TH + SEL.GAP)];
}
// cursor routes: joystick-like neighbour steps that end on the pick (built backwards from the target)
const SEL_HOPS = [0, .04, .08, .12, .16, .21, .26, .32];   // a fast flick that lands on the pick as the narrator says the name, then hovers until the lock
function _siPaths() {
  if (_SI.pathsFor === SP) return _SI.paths; _SI.pathsFor = SP;
  const N = SP.roster.length, C = SEL.COLS, seed = hashS((A.id || '') + (B.id || ''));
  const walk = (target, avoid, sd) => { let cur = target, prev = -1; const back = [target];
    for (let i = 0; i < SEL_HOPS.length - 1; i++) { const r = Math.floor(cur / C), c = cur % C, nb = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dc, dr]) => { const cc = c + dc, rr = r + dr, j = rr * C + cc; if (cc >= 0 && cc < C && rr >= 0 && j < N && j !== prev) nb.push(j); });
      const ok = nb.filter(j => j !== avoid), pool = ok.length ? ok : nb.length ? nb : [cur], nx = pool[Math.floor(rnd(sd + i * 7.31) * pool.length)];
      prev = cur; cur = nx; back.push(cur); }
    return back.reverse(); };
  const sa = SP.select ? SP.select.a : 0, sb = SP.select ? SP.select.b : 1;
  return (_SI.paths = { a: walk(sa, -1, seed), b: walk(sb, sa, seed + 50) });
}
// where a cursor is at time t: { i (hop index), idx (tile), x, y, mv (0…1 travel), from }
function _siCursorAt(path, t0, t) {
  let i = 0; for (let j = 0; j < SEL_HOPS.length; j++) if (t >= t0 + SEL_HOPS[j]) i = j;
  const p1 = _siTilePos(path[i]), p0 = _siTilePos(path[Math.max(0, i - 1)]), mv = i ? eOut(seg(t, t0 + SEL_HOPS[i], t0 + SEL_HOPS[i] + .09)) : 1;
  return { i, idx: path[i], prev: path[Math.max(0, i - 1)], x: lerp(p0[0], p1[0], mv), y: lerp(p0[1], p1[1], mv), mv, since: t - (t0 + SEL_HOPS[i]) };
}
function _siCursor(cur, col, label, t, lockK, side) {
  const pulse = 1 + .035 * Math.sin(t * 14) + (lockK > 0 ? .12 * Math.max(0, 1 - lockK * 3) : 0), w = SEL.TW + 14, h = SEL.TH + 14;
  ctx.save();
  // travel ghosts
  if (cur.mv < 1) for (let g = 1; g <= 3; g++) { const k = clamp(cur.mv - g * .12), p0 = _siTilePos(cur.prev), p1 = _siTilePos(cur.idx); ctx.globalAlpha = .28 * (1 - g / 4); _siPara(ctx, lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k), w, h, SEL.SK); ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.translate(cur.x, cur.y); ctx.scale(pulse, pulse);
  ctx.shadowColor = col; ctx.shadowBlur = 30; _siPara(ctx, 0, 0, w, h, SEL.SK); ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.stroke(); ctx.shadowBlur = 0;
  _siPara(ctx, 0, 0, w - 9, h - 9, SEL.SK); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
  // corner brackets that breathe outward
  const o = 9 + 4 * Math.sin(t * 14); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'square';
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { const bx = sx * (w / 2 + o) + (sy < 0 ? SEL.SK / 2 : -SEL.SK / 2), by = sy * (h / 2 + o); ctx.beginPath(); ctx.moveTo(bx - sx * 22, by); ctx.lineTo(bx, by); ctx.lineTo(bx - sx * 4, by - sy * 22); ctx.stroke(); });
  // player chip
  const cx = side < 0 ? -w / 2 + 4 : w / 2 - 4, cy = -h / 2 - 22;
  ctx.save(); ctx.translate(cx + SEL.SK / 2, cy); ctx.transform(1, 0, -.25, 1, 0, 0); ctx.fillStyle = '#07060f'; ctx.fillRect(-34, -20, 68, 40); ctx.fillStyle = col; ctx.fillRect(-30, -16, 60, 32); ctx.restore();
  txt(label, cx + SEL.SK / 2, cy + 1, 34, '#07060f', {});
  ctx.restore();
}
// big preview of the hovered fighter, inside a panel
function _siPanelBg(poly, F, col, t, side, bright) {
  ctx.save(); _siPoly(poly); ctx.clip();
  const ys = poly.map(p => p[1]), xs = poly.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mx = (x0 + x1) / 2;
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(col, -.55 + .25 * bright)); g.addColorStop(.7, shade(col, -.78 + .2 * bright)); g.addColorStop(1, '#07060f'); ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // giant outlined name scrolling behind
  ctx.save(); ctx.globalAlpha = .16 + .1 * bright; ctx.font = '250px Anton'; ctx.textBaseline = 'middle'; ctx.strokeStyle = _siLite(col, .4); ctx.lineWidth = 3;
  const nm = (F ? F.short : '???') + '  ', nw = ctx.measureText(nm).width;
  for (let r = 0; r < 3; r++) { const yy = y0 + 110 + r * 220, off = ((t * 90 * (r % 2 ? -1 : 1) * side) % nw + nw) % nw; for (let x = x0 - nw * 2 + off; x < x1 + nw; x += nw) ctx.strokeText(nm, x, yy); }
  ctx.restore();
  // diagonal tech stripes
  ctx.save(); ctx.globalAlpha = .08; ctx.fillStyle = '#ffffff'; for (let i = -6; i < 16; i++) { const xx = x0 + i * 70 + ((t * 60) % 70); ctx.beginPath(); ctx.moveTo(xx, y1); ctx.lineTo(xx + 14, y1); ctx.lineTo(xx + 14 + (y1 - y0) * .35, y0); ctx.lineTo(xx + (y1 - y0) * .35, y0); ctx.fill(); } ctx.restore();
  // stage spotlight from above + floor glow
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const sg = ctx.createLinearGradient(0, y0, 0, y1); sg.addColorStop(0, hexA(col, .0)); sg.addColorStop(.25, hexA(col, .18 + .2 * bright)); sg.addColorStop(1, hexA(col, .03));
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(mx - 60, y0); ctx.lineTo(mx + 60, y0); ctx.lineTo(mx + 260, y1); ctx.lineTo(mx - 260, y1); ctx.fill(); ctx.restore();
  ctx.restore();
}
function _siPlinth(x, y, col, t, k) { // floor ring under the preview model
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 4, x, y, 220); g.addColorStop(0, hexA(col, .55 * k)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 220, 46, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = hexA(col, .9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 150 + 8 * Math.sin(t * 4), 30, 0, 0, 7); ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${.5 * k})`; ctx.lineWidth = 2; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t * 60; ctx.beginPath(); ctx.ellipse(x, y, 195, 40, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}
const SEL_POWER = ['raise', 'gauntletRaise', 'point', 'chestOut', 'cast', 'spread'];
function _siPowerPose(F) { return POSE[SEL_POWER[hashS(F.id || F.short) % SEL_POWER.length]] || POSE.raise; }
const _siSz = F => Math.pow((F.look && F.look.small) || 1, -.7);   // tiny fighters are shown closer to full size in previews
function _siIdlePose(F) { return F.flies ? POSE.hover : blend(POSE.idle, POSE.guard, .75); }
// one player's preview: hovered fighter (with slide/flash swap) or the locked pick (power pose + aura)
function _siPreview(cur, path, x, y, s, f, t, lockT, side, gt) {
  const R = SP.roster, F = R[path[path.length - 1]] /* always the pick: no stray fighter flashes */, sw = seg(cur.since, 0, .16), dir = cur.idx === cur.prev ? side : Math.sign((cur.idx % SEL.COLS) - (cur.prev % SEL.COLS)) || side;
  const lk = t - lockT;
  if (F && F.look && isDark(_siSafe(F.look.torso)) && isDark(_siSafe(F.look.leg || F.look.torso))) { const hh = 345 * s * _siSz(F) * ((F.look && F.look.small) || 1);   // dark suits (Vader, Maul, Venom, Sidious) get a pale backlight so the silhouette reads
    glow(x, y - hh * .5, hh * .66, 'rgba(255,255,255,.7)', '#ffffff', 1); }
  if (lk >= 0) { // locked: spin into a power pose, aura flares
    const pk = eOut(seg(lk, 0, .24)), spin = Math.PI * 2 * (1 - eOut(seg(lk, 0, .5))), sq = 1 + .1 * Math.sin(seg(lk, .02, .3) * Math.PI);
    const pose = blend(_siIdlePose(F), _siPowerPose(F), pk);
    return drawFighter(F, x, y, s * _siSz(F), f, pose, gt, { aura: clamp(lk / .3) * 1.05, palm: pk, yaw: 1.0, spin, squash: sq, stretch: 0 });
  }
  if (false && cur.i > 0 && sw < .45) { const Fp = R[cur.prev]; drawFighter(Fp, x - dir * 140 * eIn(sw / .45), y, s * _siSz(Fp), f, _siIdlePose(Fp), gt, { alpha: 1 - sw / .45, yaw: .9, stretch: 0, noShadow: true }); }
  const inK = cur.i > 0 ? eOut(sw) : 1, xo = cur.i > 0 ? dir * 120 * (1 - inK) : 0;
  if (cur.i > 0 && sw < .28) return drawFighter(F, x + xo, y, s * _siSz(F), f, _siIdlePose(F), gt, { silhouette: '#ffffff', yaw: .9, stretch: 0, noShadow: true });
  return drawFighter(F, x + xo, y, s * _siSz(F), f, _siIdlePose(F), gt + cur.idx, { yaw: .9, stretch: 0, palm: .3 });
}
function _siLockBurst(x, y, col, lk) { // tile burst on lock-in
  if (lk < 0 || lk > .7) return;
  const k = lk / .7;
  ctx.save();
  if (lk < .12) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - lk / .12; _siPara(ctx, x, y, SEL.TW * 1.2, SEL.TH * 1.2, SEL.SK); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  ctx.restore();
  _siRing(x, y, 40 + 320 * eOut(k), 14 * (1 - k) + 1, '#ffffff', 1 - k, .8);
  _siRing(x, y, 30 + 240 * eOut(k), 8 * (1 - k) + 1, col, 1 - k, .8);
  _siRays(x, y, 16, 60, 260 + 200 * eOut(k), '#ffffff', (1 - k) * .9, lk * 2, 7, .03);
  sparkShower(x, y, k * .9, col, 1.2, 40);
}
function _siName(F, col, x, y, maxW, lk, t, align = 'center') { // hovered name → slammed, coloured name on lock
  if (lk < 0) { txt(F.short, x, y, fit(F.short, 74, maxW), '#ffffff', { stroke: 12, skew: -.12, align }); return; }
  const k = seg(lk, 0, .16), sc = k < 1 ? lerp(2.6, 1, eIn(k)) : 1 + .06 * Math.exp(-(lk - .16) * 14) * Math.sin((lk - .16) * 40), size = fit(F.short, 104, maxW);
  _siTitle(F.short, x, y, size, col, { skew: -.14, scale: sc, alpha: clamp(k * 3), chroma: 10 * (1 - seg(lk, .1, .5)), glow: col, align });
  if (lk > .05) _siStreak(align === 'center' ? x : x + (align === 'left' ? 1 : -1) * maxW * .4, y, 900 * eOut(seg(lk, .05, .3)), 16, col, 1 - seg(lk, .3, .9));
}
function sceneSelect(t, gt) {
  t *= 6.5 / ((SP.tl && SP.tl.select) ? SP.tl.select[1] - SP.tl.select[0] : 6.5);   // designed at 6.5 s; v12 plays it in 5.0 s
  const R = SP.roster || [A, B], paths = _siPaths(), sa = SP.select ? SP.select.a : 0, sb = SP.select ? SP.select.b : 1;
  const T1 = .02, L1 = 2.4, T2 = 3.1, L2 = 5.0, ca = _siVivid(A), cb = _siVivid(B);
  R.forEach(_siTile);   // cache portraits (first frame only)
  const c1 = _siCursorAt(paths.a, T1, t), c2 = t >= T2 ? _siCursorAt(paths.b, T2, t) : null;
  const lk1 = t - L1, lk2 = t - L2, m = eInOut(seg(t, 2.75, 3.15));
  // camera: impact shake on each lock, whip-zoom out of the scene at the end
  const sh = (lk1 >= 0 ? 22 * Math.max(0, 1 - lk1 / .35) : 0) + (lk2 >= 0 ? 22 * Math.max(0, 1 - lk2 / .35) : 0);
  if (lk1 >= 0 && lk1 < .3) HITK = Math.max(HITK, 1 - lk1 / .3); if (lk2 >= 0 && lk2 < .3) HITK = Math.max(HITK, 1 - lk2 / .3);
  const wz = eIn(seg(t, 6.08, 6.5)), zoom = 1 + .9 * wz, zx = 540, zy = 560;
  const cam = () => { ctx.translate(shakeN(t, 1) * sh, shakeN(t, 7) * sh); ctx.translate(zx, zy); ctx.scale(zoom, zoom); ctx.translate(-zx, -zy); };
  ctx.save(); cam();
  // ---- backdrop ----
  const H1 = A, hc1 = ca, hc2 = c2 ? cb : '#3a3f5a';   // the big panels show the PICK while the cursor flicks across the grid (no stray fighter flashes)
  { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c0920'); g.addColorStop(.45, '#0a0718'); g.addColorStop(1, '#040309'); ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, H + 400); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createRadialGradient(0, 300, 10, 0, 300, 900); lg.addColorStop(0, hexA(hc1, .35)); lg.addColorStop(1, hexA(hc1, 0)); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
  if (m > 0) { const rg = ctx.createRadialGradient(W, 300, 10, W, 300, 900); rg.addColorStop(0, hexA(hc2, .35 * m)); rg.addColorStop(1, hexA(hc2, 0)); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
  // floor grid perspective under the roster
  ctx.save(); ctx.strokeStyle = 'rgba(120,140,255,.10)'; ctx.lineWidth = 2; for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(540 + i * 40, 860); ctx.lineTo(540 + i * 200, H); ctx.stroke(); }
  for (let j = 0; j < 10; j++) { const y = 860 + Math.pow((j + (t * 1.5) % 1) / 10, 2) * 1060; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } ctx.restore();
  // floor under the roster continues to the bottom: coloured light pools from the hovered fighters, horizon glow, reflections
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  { const fl = (x, c, a) => { const g = ctx.createRadialGradient(x, 1560, 20, x, 1560, 620); g.addColorStop(0, hexA(c, .42 * a)); g.addColorStop(.5, hexA(c, .16 * a)); g.addColorStop(1, hexA(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, 1560, 760, 380, 0, 0, 7); ctx.fill(); };
    fl(lerp(480, 300, m), hc1, 1); if (m > 0) fl(800, hc2, m);
    const hz = ctx.createLinearGradient(0, 1215, 0, 1420); hz.addColorStop(0, 'rgba(160,170,255,.18)'); hz.addColorStop(1, 'rgba(160,170,255,0)'); ctx.fillStyle = hz; ctx.fillRect(0, 1215, W, 205);
    ctx.strokeStyle = hexA(hc1, .35); ctx.lineWidth = 3; for (let i = 0; i < 5; i++) { const y = 1330 + i * 120 + ((t * 80) % 120); ctx.globalAlpha = .5 * (1 - i / 5); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(140,160,255,.16)'; ctx.lineWidth = 2; for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(540 + i * 40, 1220); ctx.lineTo(540 + i * 230, H); ctx.stroke(); } ctx.restore();
  _siSparks(t, 70, '#9fb4ff', 0, W, 200, H, 110, 3, 4, .75);
  // ---- preview panels ----
  const intro = eOut(seg(t, 0, .35)), PY0 = 268, PY1 = 858;
  const p1poly = [[-20, PY0], [lerp(W + 20, 578, m), PY0], [lerp(W + 20, 508, m), PY1], [-20, PY1]].map(([x, y]) => [x - (1 - intro) * 1100, y]);
  const off2 = (1 - m) * 640, p2poly = [[598 + off2, PY0], [W + 20 + off2, PY0], [W + 20 + off2, PY1], [528 + off2, PY1]];
  const bright1 = lk1 >= 0 ? .6 + .4 * Math.exp(-lk1 * 3) : 0, bright2 = lk2 >= 0 ? .6 + .4 * Math.exp(-lk2 * 3) : 0;
  _siPanelBg(p1poly, H1, hc1, t, 1, bright1);
  const P1x = lerp(500, 292, m) - (1 - intro) * 1100, P1s = lerp(1.42, 1.22, m), PFY = lerp(790, 815, m);
  const P2x = 800 + off2, P2s = 1.22;
  if (m > 0) _siPanelBg(p2poly, c2 ? B : null, hc2, t, -1, bright2);
  // lock-in light show behind the model
  const lockFX = (lk, x, y, col, poly) => { if (lk < 0) return; ctx.save(); _siPoly(poly); ctx.clip();
    const a = .55 + .45 * Math.exp(-lk * 4); ctx.save(); ctx.globalAlpha = .35 * a; sunburst(t * 2, x, y - 230, hexA(col, .9), 30); ctx.restore();
    _siRays(x, y - 240, 22, 20, 700, '#ffffff', .5 * Math.exp(-lk * 2.5), t * .6, 3, .025);
    if (lk < .6) speedLines(t, x, y - 240, .5 * (1 - lk / .6), '#ffffff');
    glow(x, y - 230, 330, hexA(col, .45), col, a);
    ctx.restore(); };
  lockFX(lk1, P1x, PFY, ca, p1poly); lockFX(lk2, P2x, PFY, cb, p2poly);
  // models
  ctx.save(); _siPoly(p1poly); ctx.clip();
  _siPlinth(P1x, PFY, hc1, t, intro); _siPreview(c1, paths.a, P1x, PFY, P1s, 1, t, L1, 1, gt);
  ctx.restore();
  if (m > 0) { ctx.save(); _siPoly(p2poly); ctx.clip();
    if (c2) { _siPlinth(P2x, PFY, hc2, t, 1); _siPreview(c2, paths.b, P2x, PFY, P2s, -1, t, L2, -1, gt); }
    else { txt('?', P2x, 560, 330, 'rgba(255,255,255,.12)', { stroke: 0 }); }
    ctx.restore(); }
  // panel frames: gold edges + the bright seam
  ctx.save(); ctx.lineJoin = 'round';
  [p1poly, m > 0 ? p2poly : null].forEach(pp => { if (!pp) return; _siPoly(pp); ctx.strokeStyle = '#07060f'; ctx.lineWidth = 10; ctx.stroke(); _siPoly(pp); ctx.strokeStyle = 'rgba(255,225,140,.85)'; ctx.lineWidth = 3; ctx.stroke(); });
  ctx.restore();
  // lock flashes at the panel (inside the camera so they shake)
  // ---- roster grid ----
  { ctx.save(); const gy0 = SEL.Y0 - 22, gy1 = SEL.Y0 + 2 * SEL.TH + SEL.GAP + 22; ctx.globalAlpha = intro;
    ctx.fillStyle = 'rgba(5,4,12,.78)'; ctx.beginPath(); ctx.moveTo(20, gy1); ctx.lineTo(930, gy1); ctx.lineTo(960, gy0); ctx.lineTo(50, gy0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,225,140,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(50, gy0); ctx.lineTo(960, gy0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(20, gy1); ctx.lineTo(930, gy1); ctx.stroke();
    ctx.restore(); }
  const dimAll = clamp((t - T1) / .2) * .38;
  R.forEach((F, i) => {
    const [x, y] = _siTilePos(i), r = Math.floor(i / SEL.COLS), c = i % SEL.COLS, d = (c + r) * .035, ap = eBack(seg(t, .05 + d, .32 + d));
    if (ap <= 0) return;
    const hov1 = c1 && c1.idx === i, hov2 = c2 && c2.idx === i, lockA = i === sa && lk1 >= 0, lockB = i === sb && lk2 >= 0;
    const pop = (lockA ? 1 + .25 * Math.exp(-lk1 * 7) * Math.cos(lk1 * 20) * 0 + .18 * Math.max(0, 1 - lk1 / .25) : 1) * (lockB ? 1 + .18 * Math.max(0, 1 - lk2 / .25) : 1);
    const sc = ap * ((hov1 || hov2 || lockA || lockB) ? 1.08 : 1) * pop, img = _SI.tiles[F.id || F.short];
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.drawImage(img, -img.width / 4, -img.height / 4, img.width / 2, img.height / 2);
    const dim = (hov1 || hov2 || lockA || lockB) ? 0 : dimAll * (t > 5.3 ? 1.6 : 1);
    if (dim > 0) { _siPara(ctx, 0, 0, SEL.TW, SEL.TH, SEL.SK); ctx.fillStyle = `rgba(5,4,12,${dim})`; ctx.fill(); }
    if (lockA || lockB) { const lc = lockA ? ca : cb; ctx.save(); ctx.globalCompositeOperation = 'lighter'; _siPara(ctx, 0, 0, SEL.TW, SEL.TH, SEL.SK); const g = ctx.createLinearGradient(0, -SEL.TH / 2, 0, SEL.TH / 2); g.addColorStop(0, hexA(lc, .0)); g.addColorStop(1, hexA(lc, .45)); ctx.fillStyle = g; ctx.fill(); ctx.restore();
      _siPara(ctx, 0, 0, SEL.TW + 6, SEL.TH + 6, SEL.SK); ctx.strokeStyle = lc; ctx.lineWidth = 6; ctx.stroke(); }
    ctx.restore();
  });
  // lock bursts + cursors
  _siLockBurst(..._siTilePos(sa), ca, lk1); if (c2) _siLockBurst(..._siTilePos(sb), cb, lk2);
  if (t >= T1 - .05) { ctx.save(); ctx.globalAlpha = clamp((t - T1 + .05) / .1); if (lk1 < .35) _siCursor(c1, ca, '1P', t, lk1 >= 0 ? lk1 : -1, -1); ctx.restore(); }
  if (c2 && lk2 < .35) _siCursor(c2, cb, '2P', t, lk2 >= 0 ? lk2 : -1, 1);
  // locked-tile badges
  const badge = (i, col, lab, lk) => { if (lk < .35) return; const [x, y] = _siTilePos(i); ctx.save(); ctx.globalAlpha = clamp((lk - .35) / .1); ctx.translate(x + (lab === '1P' ? -40 : 40) + SEL.SK / 2, y - SEL.TH / 2 - 8); ctx.transform(1, 0, -.25, 1, 0, 0);
    ctx.fillStyle = '#07060f'; ctx.fillRect(-34, -20, 68, 40); ctx.fillStyle = col; ctx.fillRect(-30, -16, 60, 32); ctx.restore(); txt(lab, x + (lab === '1P' ? -40 : 40) + SEL.SK / 2, y - SEL.TH / 2 - 7, 34, '#07060f', { alpha: clamp((lk - .35) / .1) }); };
  badge(sa, ca, '1P', lk1); if (c2) badge(sb, cb, '2P', lk2);
  // impact frames on each lock (2 frames, inverted)
  ctx.restore();
  if (lk1 >= 0 && lk1 < .034) impactFrameFX('inv', P1x, PFY - 260, ca, 1.4, Math.floor(lk1 * 60), 3);
  if (lk2 >= 0 && lk2 < .034) impactFrameFX('inv', P2x, PFY - 260, cb, 1.4, Math.floor(lk2 * 60), 9);
  if (lk1 >= .034 && lk1 < .12) flash(.55 * (1 - (lk1 - .034) / .086));
  if (lk2 >= .034 && lk2 < .12) flash(.55 * (1 - (lk2 - .034) / .086));
  // end: zoom-blur whip into the VS
  if (wz > 0) { snapCanvas(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 1; i <= 5; i++) { const s = 1 + i * .045 * wz; ctx.globalAlpha = .22 * wz * (1 - i / 6); ctx.drawImage(tmp, zx - zx * s, zy - zy * s, W * s, H * s); } ctx.restore(); }
  // ---- crisp text layer ----
  const s1 = A, s2 = c2 ? B : null;
  OVERLAY.push(() => {
    ctx.save(); cam();
    // title
    const ti = eOut(seg(t, .05, .4)), tOut = 1 - seg(t, 5.9, 6.1);
    ctx.save(); ctx.globalAlpha = ti * tOut; ctx.translate((1 - ti) * -500, 0);
    ctx.fillStyle = 'rgba(7,6,15,.85)'; ctx.beginPath(); ctx.moveTo(40, 176); ctx.lineTo(930, 176); ctx.lineTo(905, 248); ctx.lineTo(15, 248); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(40, 172, 890 * ti, 5); ctx.fillStyle = hc1; ctx.fillRect(15, 248, 445, 5); ctx.fillStyle = m > 0 ? hc2 : 'rgba(255,255,255,.2)'; ctx.fillRect(460, 248, 445, 5);
    txt('SELECT YOUR FIGHTER', 472, 214, 62, '#ffffff', { skew: -.12 });
    ctx.restore();
    // panel labels
    const lab = (x, y, s, col, sub, al) => { ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -.25, 1, 0, 0); ctx.fillStyle = col; ctx.fillRect(0, -22, 74, 44); ctx.restore(); txt(s, x + 34, y + 1, 38, '#07060f', {}); if (sub) txt(sub, x + 92, y + 2, 34, '#ffffff', { font: 'Bebas Neue', align: 'left', alpha: .85 }); };
    lab(30 - (1 - intro) * 600, 300, '1P', hc1, (lk1 >= 0 ? A : s1).franchise ? ((lk1 >= 0 ? A : s1).franchise).toUpperCase() : '', 1);
    if (m > 0) lab(560 + off2 + 50, 300, '2P', hc2, s2 ? (s2.franchise || '').toUpperCase() : 'CHOOSING…', 1);
    // names over the panels
    const n1x = lerp(480, 290, m) - (1 - intro) * 1100, n1w = lerp(820, 440, m);
    ctx.save(); ctx.globalAlpha = intro; ctx.fillStyle = 'rgba(7,6,15,.6)'; ctx.beginPath(); ctx.moveTo(n1x - n1w / 2 - 30, 838); ctx.lineTo(n1x + n1w / 2 + 40, 838); ctx.lineTo(n1x + n1w / 2 + 52, 768); ctx.lineTo(n1x - n1w / 2 - 18, 768); ctx.closePath(); ctx.fill(); ctx.restore();
    _siName(lk1 >= 0 ? A : s1, ca, n1x, 800, n1w, lk1, t);
    if (m > 0) { const n2x = 790 + off2 - 70 * m; ctx.save(); ctx.fillStyle = 'rgba(7,6,15,.6)'; ctx.beginPath(); ctx.moveTo(n2x - 230, 838); ctx.lineTo(n2x + 210, 838); ctx.lineTo(n2x + 222, 768); ctx.lineTo(n2x - 218, 768); ctx.closePath(); ctx.fill(); ctx.restore();
      if (s2) _siName(lk2 >= 0 ? B : s2, cb, n2x, 800, 400, lk2, t); else txt('PLAYER 2', n2x, 800, 60, 'rgba(255,255,255,.55)', { skew: -.12, stroke: 10, alpha: .5 + .5 * Math.sin(t * 9) }); }
    // READY
    const rk = seg(t, 5.55, 5.7);
    if (rk > 0) { const rs = rk < 1 ? lerp(3, 1, eIn(rk)) : 1 + .05 * Math.exp(-(t - 5.7) * 12) * Math.sin((t - 5.7) * 50);
      _siStreak(480, 1040, 1100 * eOut(rk), 26, '#ffe14a', 1 - seg(t, 5.8, 6.3));
      _siTitle('READY', 480, 1040, 170, '#ffe14a', { rot: -.08, skew: -.15, scale: rs, alpha: clamp(rk * 3), chroma: 10 * (1 - seg(t, 5.7, 6)), glow: '#ff8a00' }); }
    ctx.restore();
  });
  // narration subtitles (the fighters' intro lines) — drawn here so they stay clear of the roster
  const s0 = SP.tl && SP.tl.select ? SP.tl.select[0] : 3;
  const la = _siTl('versions', s0, .15, -.05), lb = _siTl('stats', s0, .2, -.05);
  if (SP.story && la && lb) _siCaptions([[SP.story.a.line, la[0], la[1]], [SP.story.b.line, lb[0], lb[1]]], t);
  if (t > 6.28) flash(.9 * seg(t, 6.28, 6.5));
}

// =====================================================================
//  2) VS SPLASH
// =====================================================================
const _vsX = y => 700 - 320 * y / H;   // the diagonal split
function sceneVS(t, gt) {
  const D = (SP.tl && SP.tl.vs) ? SP.tl.vs[1] - SP.tl.vs[0] : 2.5, ca = _siVivid(A), cb = _siVivid(B);
  const SL = .52, sl = t - SL, ex = eIn(seg(t, D - .42, D));               // VS slam time, exit progress
  const sh = sl >= 0 ? 26 * Math.exp(-sl * 7) : 0, push = 1 + .05 * seg(t, .5, D) + .25 * ex;
  if (sl >= 0 && sl < .35) HITK = Math.max(HITK, 1 - sl / .35);
  const cam = () => { ctx.translate(shakeN(t, 3) * sh, shakeN(t, 9) * sh); ctx.translate(540, 760); ctx.scale(push, push); ctx.translate(-540, -760); };
  ctx.fillStyle = '#05040b'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam();
  const inA = eOut(seg(t, 0, .2)), inB = eOut(seg(t, .05, .25)), part = 260 * ex;
  const half = (side) => { // one coloured half: gradient, rays, halftone, streaks
    const F = side < 0 ? A : B, col = side < 0 ? ca : cb, k = side < 0 ? inA : inB, ox = (1 - k) * side * 1200 + side * part;
    const cx = side < 0 ? 290 : 800, cy = side < 0 ? 560 : 640;
    ctx.save(); ctx.translate(ox, 0); ctx.beginPath();
    if (side < 0) { ctx.moveTo(-300, -300); ctx.lineTo(_vsX(-300), -300); ctx.lineTo(_vsX(H + 300), H + 300); ctx.lineTo(-300, H + 300); }
    else { ctx.moveTo(_vsX(-300), -300); ctx.lineTo(W + 300, -300); ctx.lineTo(W + 300, H + 300); ctx.lineTo(_vsX(H + 300), H + 300); }
    ctx.closePath(); ctx.clip();
    const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, 1300); g.addColorStop(0, col); g.addColorStop(.3, shade(col, -.25)); g.addColorStop(.7, shade(col, -.7)); g.addColorStop(1, '#07060f');
    ctx.fillStyle = g; ctx.fillRect(-300, -300, W + 600, H + 600);
    ctx.save(); ctx.globalAlpha = .13; sunburst(t * 3 * -side, cx, cy, '#ffffff', 36); ctx.restore();
    ctx.save(); ctx.globalAlpha = .5; halftone(.5, t * 80 * side); ctx.restore();
    // horizontal speed streaks rushing toward the split
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) { const y = rnd(i + (side < 0 ? 0 : 50)) * H, L = 160 + 420 * rnd(i + 7), sp = 2600 * (.6 + .6 * rnd(i + 3)), x = ((rnd(i + 11) * 2000 + t * sp) % 2000) - 500;
      ctx.globalAlpha = .18 + .25 * rnd(i + 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(side < 0 ? x : W - x - L, y, L, 2 + 5 * rnd(i + 9)); }
    ctx.restore();
    // giant ghost name
    ctx.save(); ctx.globalAlpha = .13; ctx.font = '300px Anton'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.translate(cx, cy + 120); ctx.rotate(-Math.PI / 2 * .0 - .1); ctx.strokeText(F.short, -side * 40 + t * 40 * side, 0); ctx.restore();
    ctx.restore();
  };
  half(-1); half(1);
  // fighters dash in, then flare into power poses on the slam
  const fA = eOut(seg(t, .08, .42)), fB = eOut(seg(t, .14, .48)), pk = eOut(seg(sl, 0, .28));
  const PA = blend(blend(POSE.run, POSE.guard, fA), _siPowerPose(A), sl >= 0 ? pk : 0), PB = blend(blend(POSE.run, POSE.guard, fB), _siPowerPose(B), sl >= 0 ? pk : 0);
  const ax = lerp(-420, 300, fA) - part * 1.2, bx = lerp(1500, 790, fB) + part * 1.2;
  [[A, ax, 1150, 1, PA, ca, fA], [B, bx, 1175, -1, PB, cb, fB]].forEach(([F, x, y, f, P, col, kk]) => {
    if (kk < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - kk) * .8; const gr = ctx.createLinearGradient(x - f * 600, 0, x, 0); gr.addColorStop(0, hexA(col, 0)); gr.addColorStop(1, hexA('#ffffff', .9)); ctx.fillStyle = gr; ctx.fillRect(Math.min(x, x - f * 600), y - 480, 600, 420); ctx.restore(); }
    glow(x, y - 270, 360, hexA(_siLite(col, .6), .55), col, .9); _siRays(x, y - 270, 14, 40, 520, _siLite(col, .5), .35, t * f, 5 + f, .05);
    drawFighter(F, x, y, 1.5 * _siSz(F), f, P, gt, { aura: sl >= 0 ? .4 + .7 * pk : .15, palm: pk, yaw: .95, stretch: 0, squash: 1 + .08 * Math.sin(seg(sl, 0, .3) * Math.PI) });
  });
  // the split seam: white-hot line, cracking into lightning on the slam
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 30; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8 + 10 * Math.exp(-Math.max(0, sl) * 5) * (sl >= 0 ? 1 : 0);
  ctx.globalAlpha = Math.min(inA, inB) * (1 - ex); ctx.beginPath(); ctx.moveTo(_vsX(-100), -100); ctx.lineTo(_vsX(H + 100), H + 100); ctx.stroke(); ctx.restore();
  if (sl >= 0) { const fl = Math.floor(t * 20); for (let i = 0; i < 2; i++) { if (sl > .4 && rnd(fl + i * 9) > .45) continue; const y0 = -50 + rnd(fl * 3 + i) * 300, y1 = 1500 + rnd(fl + i) * 400; bolt(_vsX(y0), y0, _vsX(y1), y1, i ? ca : cb, t, 7, fl + i * 4); } }
  // VS slam: shockwave, shards, rays
  const VX = 540, VY = 760;
  if (sl >= 0) {
    _siRays(VX, VY, 26, 80, 1500, '#ffffff', .55 * Math.exp(-sl * 3), t * .4, 11, .02);
    const k = seg(sl, 0, .6); _siRing(VX, VY, 60 + 1000 * eOut(k), 40 * (1 - k) + 2, '#ffffff', 1 - k); _siRing(VX, VY, 40 + 760 * eOut(seg(sl, .05, .6)), 14 * (1 - k) + 1, '#ffe14a', 1 - k);
    for (let i = 0; i < 18; i++) { const a = rnd(i + 70) * 6.2832, d = (120 + 900 * rnd(i + 71)) * eOut(seg(sl, 0, .9)), s = 10 + 26 * rnd(i + 72), kk = seg(sl, 0, .9); if (kk >= 1) continue;
      ctx.save(); ctx.globalAlpha = 1 - kk; ctx.translate(VX + Math.cos(a) * d, VY + Math.sin(a) * d + 300 * kk * kk); ctx.rotate(kk * 8 + i); ctx.fillStyle = i % 2 ? '#ffffff' : (i % 4 ? ca : cb); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .5, s * .6); ctx.lineTo(-s * .6, s * .3); ctx.fill(); ctx.restore(); }
    sparkShower(VX, VY, seg(sl, 0, 1), '#ffe14a', 2, 90);
    glow(VX, VY, 420 * (1 + .1 * Math.sin(t * 9)), 'rgba(255,240,200,.35)', '#ffb000', .8);
  }
  _siSparks(t, 40, '#ffffff', 0, W, 200, 1500, 220, 21, 4, .8);
  ctx.restore();
  if (sl >= 0 && sl < .034) impactFrameFX('inv', VX, VY, '#ffe14a', 2, Math.floor(sl * 60), 5);
  if (sl >= .034 && sl < .14) flash(.7 * (1 - (sl - .034) / .1));
  // exit: white light floods from the split
  if (ex > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(540 - 700 * ex, 0, 540 + 700 * ex, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${ex})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); speedLines(t, 540, 760, .6 * ex, '#ffffff'); }
  // crisp type
  OVERLAY.push(() => {
    ctx.save(); cam();
    if (sl >= -.02) { const k = seg(sl, -.02, .1), sc = k < 1 ? lerp(3.6, 1, eIn(k)) : 1 + .07 * Math.exp(-(sl - .1) * 10) * Math.sin((sl - .1) * 45), br = 1 + .03 * Math.sin(t * 8);
      ctx.save(); ctx.translate(VX, VY); ctx.rotate(-.12); ctx.scale(sc * br * (1 + 1.6 * ex), sc * br * (1 + 1.6 * ex)); ctx.globalAlpha = clamp(k * 4);
      _siTitle('V', -78, 0, 330, ca, { skew: -.12, chroma: 12 * (1 - seg(sl, .1, .5)), glow: ca, extrude: 18 });
      _siTitle('S', 82, 30, 330, cb, { skew: -.12, chroma: 12 * (1 - seg(sl, .1, .5)), glow: cb, extrude: 18 });
      ctx.restore(); }
    const nm = (F, col, x, y, t0, align, lab) => { const k = seg(t, t0, t0 + .16); if (k <= 0) return; const dx = (1 - eOut(k)) * (align === 'left' ? -700 : 700) + (align === 'left' ? -1 : 1) * part;
      ctx.save(); ctx.globalAlpha = 1 - ex; ctx.translate(dx, 0);
      const size = fit(F.short, 132, 760);
      ctx.fillStyle = 'rgba(7,6,15,.75)'; ctx.beginPath(); const bw = measure(F.short, size) * 1.05 + 60, bx0 = align === 'left' ? x - 30 : x - bw + 30; ctx.moveTo(bx0 + 30, y - size * .5); ctx.lineTo(bx0 + bw + 30, y - size * .5); ctx.lineTo(bx0 + bw, y + size * .55); ctx.lineTo(bx0, y + size * .55); ctx.closePath(); ctx.fill();
      _siTitle(F.short, x, y, size, col, { skew: -.14, align, chroma: 8 * (1 - seg(t, t0 + .1, t0 + .45)), glow: col });
      const sub = ((F.franchise || '') + '').toUpperCase(); txt(lab + (sub ? '  ·  ' + sub : ''), align === 'left' ? x + 6 : x - 6, y + size * .55 + 30, 40, '#ffffff', { font: 'Bebas Neue', align, stroke: 8 });
      ctx.restore(); };
    nm(A, ca, 70, 300, .6, 'left', '1P'); nm(B, cb, 900, 1050, .7, 'right', '2P');
    ctx.restore();
  });
  if (SP.faceoffLines) _siCaptions(SP.faceoffLines.map((l, i, arr) => [l.text, l.t0, i === arr.length - 1 ? D - .05 : arr[i + 1].t0]), t);
  if (ex > .6) flash((ex - .6) / .4 * .95);
}

// =====================================================================
//  3) POWER-UP INTERLUDE
// =====================================================================
function _puRock(x, y, s, rot, col, seed, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.rotate(rot); ctx.beginPath();
  for (let i = 0; i < 7; i++) { const an = i / 7 * 6.2832, r = s * (.65 + .45 * rnd(seed * 7 + i)); ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r * .8); }
  ctx.closePath(); ctx.fillStyle = '#231d33'; ctx.fill(); ctx.lineWidth = Math.max(2, s * .1); ctx.strokeStyle = '#07060f'; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.fillStyle = hexA(col, .55); ctx.beginPath(); ctx.ellipse(-s * .2, -s * .5, s * .9, s * .5, -rot, 0, 7); ctx.fill(); ctx.restore();
  ctx.restore();
}
function _puDust(x, y, r, col, a) { if (a <= 0 || r <= 0) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(col, a)); g.addColorStop(.6, hexA(col, a * .45)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
const PU_SQUAT = { aL: .35, eL: 1.55, aR: .3, eR: 1.6, lL: .75, kL: -.85, lR: -.75, kR: -.6, lean: .3, crouch: 50 };
const PU_STRAIN = { aL: -.45, eL: 1.25, aR: -.5, eR: 1.2, lL: .75, kL: -.7, lR: -.75, kR: -.5, lean: -.08, crouch: 36 };
const PU_SCREAM = { aL: -1.0, eL: .45, aR: -1.05, eR: .5, lL: .8, kL: -.6, lR: -.8, kR: -.45, lean: -.26, crouch: 30 };
const PU_BURST = { aL: 1.95, eL: .2, aR: 1.85, eR: .25, lL: .85, kL: -.55, lR: -.85, kR: -.4, lean: -.2, crouch: 26 };
// how each fighter powers up (canon): ki = glowing aura + light pillar; dark = black aura with a red rim (Sukuna, Itachi,
// Madara, Bankai); force = colourless (rocks, ripples, refraction; lightning only for lightning users); intense = no aura,
// shockwave / heat / dust in their colour; nopow = gear + dust + raw intensity (Batman, Cap, Levi, Zoro, Joker, Mando ...)
const PU_FORM_COL = { 'ULTRA INSTINCT': '#dce6ff', 'SUPER SAIYAN BLUE': '#2fc8ff', 'SUPER SAIYAN': '#ffd83a', 'ULTRA EGO': '#c63cff', 'GEAR FIFTH': '#fff1d8', 'BARYON MODE': '#ff6a3a', 'SUN BREATHING': '#ff6a1f', 'DEMON SLAYER MARK': '#e0302a', 'SAGE MODE': '#ff9a1f' };
const PU_DARK_IDS = ['sukuna', 'itachi', 'madara'], PU_NOPOW_IDS = ['zoro', 'saitama'];
function _puStyle(F, L2, name) {
  const cn = CANON_ON ? (F.canon || {}) : { aura: true }, id = F.id || '', nm = (name || '').toUpperCase();
  const zap = ['open', 'big', 'ult'].some(k => F.moves && F.moves[k] && !F.moves[k].clear && /lightning|storm/.test(F.moves[k].kind || ''));
  let kind;
  if (cn.powers === false || (CANON_ON && PU_NOPOW_IDS.includes(id))) kind = 'nopow';
  else if (CANON_ON && (PU_DARK_IDS.includes(id) || /BANKAI|GETSUGA/.test(nm))) kind = 'dark';
  else if (CANON_ON && F.franchise === 'Star Wars') kind = 'force';
  else if (cn.aura === true || (cn.aura === 'ult' && L2)) kind = 'ki';
  else kind = 'intense';
  const base = _siVivid(F), form = PU_FORM_COL[nm];
  const col = kind === 'force' ? '#e6ecf8' : kind === 'nopow' ? '#d6c7a6' : kind === 'dark' ? '#ff2438' : (form || base);
  const lum = h => { const n = parseInt(h.slice(1, 7), 16); return (.3 * (n >> 16) + .59 * ((n >> 8) & 255) + .11 * (n & 255)) / 255; };
  let colx = col; if (!form && (kind === 'ki' || kind === 'intense') && lum(col) > .62) colx = _siMix(col, '#4f7dff', .5);   // near-white fighters (Silver Surfer, Venom, Doomsday) get a cosmic-blue glow so the body stays readable
  const ui = kind === 'dark' ? '#ff2a40' : (form || base), sky = kind === 'force' || kind === 'nopow' ? _siMix(base, '#2c3040', .72) : kind === 'dark' ? '#3a0410' : col;
  return { kind, col: colx, ui, sky: sky === col ? colx : sky, zap: zap && kind !== 'nopow', steam: CANON_ON && id === 'luffy' && !L2, light: kind === 'ki' || kind === 'intense' };
}
// ---- acting: each power-up line is acted out (data/acts.js) ----
const PU_STILL = { aL: .22, eL: .45, aR: -.2, eR: .5, lL: .16, kL: -.1, lR: -.16, kR: -.06, lean: .02, crouch: 4 };
const PU_ACT_POSE = {
  still: (tau, t) => Object.assign({}, PU_STILL, { crouch: 4 + 2 * Math.sin(t * 2.2) }),
  point: tau => blend(PU_STILL, { aL: 1.55, eL: .08, aR: -.55, eR: 1.7, lL: .3, kL: -.15, lR: -.3, kR: -.1, lean: .06, crouch: 8 }, eBack(seg(tau, .65, .95))),   // finger at the camera, hand on hip
  neck: tau => blend(PU_STILL, { aL: .35, eL: .9, aR: -.3, eR: .9, lL: .35, kL: -.25, lR: -.35, kR: -.15, lean: .04, crouch: 14 }, eOut(seg(tau, .3, .8))),
  flex: tau => blend(PU_SQUAT, { aL: 2.2, eL: 2.2, aR: 2.15, eR: 2.25, lL: .55, kL: -.35, lR: -.55, kR: -.25, lean: -.05, crouch: 18 }, eBack(seg(tau, .5, 1.1))),
  armUp: tau => blend(PU_STILL, { aL: 2.95, eL: .12, aR: -.25, eR: .5, lL: .3, kL: -.15, lR: -.3, kR: -.1, lean: -.06, crouch: 6 }, eInOut(seg(tau, .45, 1.6))),
  handFace: (tau, t, bk) => { const up = { aL: 2.55, eL: 2.75, aR: -.25, eR: .5, lL: .2, kL: -.1, lR: -.2, kR: -.05, lean: .02, crouch: 4 }; const p = blend(PU_STILL, up, eInOut(seg(tau, .3, .95)));
    return bk >= 0 ? blend(p, { aL: .9, eL: 1.2, aR: -.25, eR: .5, lL: .3, kL: -.15, lR: -.3, kR: -.1, lean: .04, crouch: 8 }, eOut(seg(bk, 0, .2))) : p; },              // the hand pulls it down on the burst
  armUp2: tau => blend(PU_STILL, { aL: .22, eL: .45, aR: 2.55, eR: .2, lL: .3, kL: -.15, lR: -.3, kR: -.1, lean: -.06, crouch: 6 }, eInOut(seg(tau, .9, 1.7))),     // the free hand reaches up (Mjolnir)
  rise: tau => blend({ aL: .5, eL: 1.2, aR: -.1, eR: .9, lL: 1.2, kL: -2.0, lR: -.2, kR: -1.3, lean: .35, crouch: 70 }, PU_STILL, eInOut(seg(tau, .6, 1.6))),   // down on one knee, then up
  bladeUp: tau => blend(PU_STILL, POSE.kesaW || POSE.slash, eInOut(seg(tau, .4, 1.3))),
  biteArm: tau => blend(PU_SQUAT, { aL: 2.3, eL: 2.65, aR: -.4, eR: 1.1, lL: .6, kL: -.5, lR: -.6, kR: -.3, lean: .12, crouch: 30 }, eInOut(seg(tau, .4, .9))),
  cord: (tau, t, bk) => { const p = blend(PU_STILL, { aL: 1.1, eL: 2.4, aR: -.2, eR: .5, lL: .4, kL: -.3, lR: -.4, kR: -.2, lean: .1, crouch: 14 }, eInOut(seg(tau, .4, 1.0)));
    return bk >= 0 ? blend(p, { aL: -.6, eL: .3, aR: -.2, eR: .5, lL: .5, kL: -.4, lR: -.5, kR: -.3, lean: -.1, crouch: 20 }, eOut(seg(bk, 0, .08))) : p; },          // the cord is yanked on the burst
};
function _actFX(kind, col, n, tau, bk, out, ctxP) {
  const { FX, GY, S, t, F, f, pose, che, back } = ctxP, lit = bk >= 0 ? Math.exp(-bk * 2) : 0, on = bk >= 0 ? 1 : che, cyB = GY - S * 200;
  const BACK = ['armor', 'void', 'shadows', 'clones', 'sun'].includes(kind); if (BACK !== back) return;
  ctx.save();
  if (kind === 'armor') { const k = eOut(seg(tau, .5, 2.4)) * (bk >= 0 ? 1 : .85), H = 1150 * k;                          // Susanoo: a giant ribcage and skull of chakra around the body
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 40; ctx.lineCap = 'round';
    ctx.globalAlpha = .55 * k; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(FX, GY - 80); ctx.lineTo(FX, GY - H); ctx.stroke();
    for (let i = 0; i < 6; i++) { const y = GY - 260 - i * 120 * k, w = (300 + 40 * Math.sin(i)) * k; ctx.globalAlpha = .45 * k * (1 - i * .06); ctx.lineWidth = 18; [-1, 1].forEach(sx => { ctx.beginPath(); ctx.moveTo(FX, y); ctx.quadraticCurveTo(FX + sx * w * 1.1, y - 40, FX + sx * w * .8, y + 90); ctx.stroke(); }); }
    const hy = GY - H - 60 * k; ctx.globalAlpha = .5 * k; ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(FX, hy, 190 * k, 230 * k, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .9 * k; [-1, 1].forEach(sx => { ctx.beginPath(); ctx.ellipse(FX + sx * 70 * k, hy - 20 * k, 34 * k, 16 * k, sx * .3, 0, 7); ctx.fill(); });
    ctx.globalAlpha = .18 * k; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(FX, GY - H * .55, 420 * k, H * .62, 0, 0, 7); ctx.fill(); }
  else if (kind === 'void') { const k = bk >= 0 ? eOut(seg(bk, 0, .5)) : 0; if (k > 0) { const r = 1400 * k;             // Unlimited Void: the world turns into an infinite starfield
    ctx.fillStyle = 'rgba(2,2,10,.92)'; ctx.beginPath(); ctx.arc(FX, cyB, r, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 160; i++) { const a = rnd(i) * 6.2832, d = rnd(i + 1) * r; ctx.globalAlpha = (.3 + .7 * rnd(i + 2)) * k; ctx.fillRect(FX + Math.cos(a) * d, cyB + Math.sin(a) * d * .9, 3 + 3 * rnd(i + 3), 3 + 3 * rnd(i + 3)); }
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .6 * k; ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(FX, cyB, r * .98, 0, 7); ctx.stroke(); } }
  else if (kind === 'shadows') { const m = 10 * (n || 1);                                                                   // soldiers of shadow rise out of the ground
    for (let i = 0; i < m; i++) { const sx = FX + (rnd(i + 40) - .5) * 1100, rise = eOut(seg(tau, .4 + rnd(i + 41) * 1.2, 2.2 + rnd(i) * .3)), h = (260 + 260 * rnd(i + 42)) * rise, w = 70 + 50 * rnd(i + 43), gy = GY + 40 - 140 * rnd(i + 44);
      if (h <= 2) continue; ctx.globalAlpha = .92; ctx.fillStyle = '#07040f'; ctx.beginPath(); ctx.moveTo(sx - w, gy); ctx.quadraticCurveTo(sx - w * .7, gy - h * .7, sx - w * .25, gy - h); ctx.lineTo(sx + w * .25, gy - h); ctx.quadraticCurveTo(sx + w * .7, gy - h * .7, sx + w, gy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, gy - h - w * .35, w * .38, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; [-1, 1].forEach(e => ctx.fillRect(sx + e * w * .14 - 5, gy - h - w * .4, 10, 5)); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; } }
  else if (kind === 'clones') { const k = eOut(seg(tau, .7, 1.4));                                                        // illusions: the body splits into copies that fan out
    for (let i = 0; i < (n || 6); i++) { const sd = (i % 2 ? 1 : -1) * (1 + Math.floor(i / 2)), x = FX + sd * 170 * k, sc = S * (1 - .05 * Math.abs(sd)); if (k <= 0) break;
      drawFighter(F, x, GY - 20 * Math.abs(sd) * k, sc, f, pose, t + i, { silhouette: col, alpha: .5 * k * (1 - Math.abs(sd) * .07), yaw: 1.0 }); } }
  else if (kind === 'sun') { ctx.globalCompositeOperation = 'lighter'; const k = on;                                       // sunlight pours down into him
    for (let i = 0; i < 9; i++) { const x = FX + (i - 4) * 90 + Math.sin(t + i) * 20; ctx.globalAlpha = .18 * k; const g = ctx.createLinearGradient(0, -600, 0, GY); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - 30, -600, 60, GY + 600); } }
  else if (kind === 'breath') { const hd = out && out.head; if (hd && tau > .9) { const k = clamp((tau - .9) / .35), sz = S / 2.25;   // a stream of fire out of the mouth, rolling up and out like a ribbon
    const mx = hd[0] + f * 22 * sz, my = hd[1] + 22 * sz; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { const ph = (t * 1.25 + i / 70) % 1, sw = Math.sin(ph * 7 + t * 3) * 60 * ph, d = (10 + 560 * ph) * k * sz, x = mx + f * d, y = my - 40 * sz * ph + sw * sz - 200 * sz * ph * ph, r = (10 + 70 * ph) * sz * (.8 + .4 * rnd(i));
      const hot = 1 - ph, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,250,215,${.95 * hot})`); g.addColorStop(.35, `rgba(255,190,60,${.8 * hot})`); g.addColorStop(.7, hexA(col, .5 * hot)); g.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    glow(mx, my, 36 * sz, '#ffffff', '#ff9a2a', .9 * k); } }
  else if (kind === 'runes') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 20;   // magic circles turning around the caster
    for (let j = 0; j < (n || 1); j++) { const k = eOut(seg(tau, .4 + j * .3, 1.4 + j * .3)), r = (200 + 140 * j) * k, cx = FX + (j ? (j % 2 ? 1 : -1) * 300 : 0), cy = cyB - 40 + j * 60; if (k <= 0) continue;
      ctx.globalAlpha = .8 * k; ctx.save(); ctx.translate(cx, cy); ctx.scale(1, j ? .9 : .35); ctx.rotate(t * (j % 2 ? -.8 : .6)); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * .8, 0, 7); ctx.stroke();
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; ctx.save(); ctx.rotate(a); ctx.fillRect(r * .82, -5, r * .16, 10); ctx.restore(); }
      ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.2832 * 2; ctx.lineTo(Math.cos(a) * r * .78, Math.sin(a) * r * .78); } ctx.stroke(); ctx.restore(); } }
  else if (kind === 'mist') { const hs = [out && out.hand, out && out.hand2].filter(Boolean);                                // coloured mist curling off the hands
    for (const h of hs) for (let i = 0; i < 14; i++) { const ph = (t * .9 + rnd(i)) % 1, a = rnd(i + 3) * 6.2832 + t * 2, d = 20 + 160 * ph, x = h[0] + Math.cos(a) * d, y = h[1] + Math.sin(a) * d * .6 - 120 * ph, r = 40 + 90 * ph;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(col, .45 * (1 - ph) * on)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }
  else if (kind === 'nanites' || kind === 'goo' || kind === 'steel' || kind === 'plates') {                                 // something crawling over / rising around the body
    const m = (kind === 'steel' ? 18 : 60) * (n || 1);
    for (let i = 0; i < m; i++) { const ph = clamp(seg(tau, .3 + rnd(i) * 1.4, 2.3 + rnd(i) * .2)), ang = rnd(i + 5) * 6.2832;
      if (kind === 'steel') { const x = FX + Math.cos(ang) * (320 + 200 * rnd(i + 6)), y = GY + 60 - (200 + 700 * rnd(i + 7)) * eOut(ph), w = 40 + 60 * rnd(i + 8); if (ph <= 0) continue;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (rnd(i) - .5) + ang); ctx.fillStyle = col; ctx.fillRect(-w / 2, -w * .3, w, w * .6); ctx.strokeStyle = '#07060f'; ctx.lineWidth = 4; ctx.strokeRect(-w / 2, -w * .3, w, w * .6); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-w / 2, -w * .3, w, 5); ctx.restore(); continue; }
      const bx = FX + (rnd(i + 9) - .5) * 260, by = cyB + (rnd(i + 10) - .5) * 700, sx = bx + Math.cos(ang) * 700 * (1 - eOut(ph)), sy = by + Math.sin(ang) * 400 * (1 - eOut(ph)); if (ph <= 0) continue;
      if (kind === 'goo') { const r = 20 + 30 * rnd(i + 11); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(sx, sy, r, r * (.7 + .3 * Math.sin(t * 8 + i)), ang, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(sx - r * .3, sy - r * .4, r * .3, r * .15); }
      else { const sz = kind === 'plates' ? 34 : 9; ctx.fillStyle = i % 4 ? col : '#ffffff'; ctx.globalAlpha = .9; ctx.fillRect(sx - sz / 2, sy - sz / 2, sz, sz * (kind === 'plates' ? .55 : 1)); } } }
  else if (kind === 'stones') { const h = out && (out.hand2 || out.hand); if (h) { const cs = ['#ffd23f', '#ff3b3b', '#2f6bff', '#a855f7', '#2cff6a', '#ff8a1f'];   // the stones light up one by one
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const lit2 = i < (n || 6) ? clamp((tau - .5 - i * .25) / .2) : 0; if (lit2 <= 0) continue; const x = h[0] + (i % 3 - 1) * 26, y = h[1] - 20 + Math.floor(i / 3) * 26;
      glow(x, y, 40 + 30 * lit2, '#ffffff', cs[i], .9 * lit2); } } }
  else if (kind === 'beat') { const p = (t * 1.6) % 1, p2 = (t * 1.6 + .18) % 1; ctx.strokeStyle = col; ctx.lineWidth = 10;   // heartbeat drums: doom-doom rings from the chest
    [p, p2].forEach(q => { ctx.globalAlpha = (1 - q) * .8 * on; ctx.beginPath(); ctx.arc(FX, cyB, 120 + 900 * q, 0, 7); ctx.stroke(); }); }
  else if (kind === 'spikes') { const k = eOut(seg(tau, .8, 1.6)) * (n || 1); ctx.fillStyle = col; ctx.strokeStyle = '#07060f'; ctx.lineWidth = 4;   // bone spikes split through the skin
    for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (rnd(i) - .5) * 2.6, x = FX + Math.cos(a) * 150, y = cyB + Math.sin(a) * 330, L = (60 + 80 * rnd(i + 1)) * k;
      ctx.beginPath(); ctx.moveTo(x - 14 * Math.sin(a), y + 14 * Math.cos(a)); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.lineTo(x + 14 * Math.sin(a), y - 14 * Math.cos(a)); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  else if (kind === 'laugh') { const hd = out && out.head; if (hd) for (let i = 0; i < 5 * (n || 1); i++) { const ph = (t * .8 + i / (5 * (n || 1))) % 1;   // "HA HA HA" floating off
    txt(i % 3 === 2 ? 'HA!' : 'HA', hd[0] + (rnd(i) - .5) * 420 + Math.sin(t * 3 + i) * 20, hd[1] - 60 - ph * 420, 70 + 40 * rnd(i + 1), col, { font: 'Anton', stroke: 10, rot: (rnd(i + 2) - .5) * .6, alpha: Math.sin(ph * Math.PI) * on }); } }
  else if (kind === 'sense') { const hd = out && out.head; if (hd && typeof senseFX === 'function') senseFX(hd, Math.max(che, lit), t); }
  else if (kind === 'bolt') { const h = out && out.hand2; if (h && bk >= -.05 && bk < .9) { const q = Math.floor(t * 30);   // lightning answers the raised hammer
    for (let j = 0; j < 3; j++) bolt(h[0] + (rnd(q + j) - .5) * 300, -200, h[0], h[1] - 40, col, t, 9 - j * 2, q + j * 7); glow(h[0], h[1] - 40, 160, '#ffffff', col, .9 * Math.exp(-Math.max(0, bk) * 2)); } }
  else if (kind === 'gas') { for (let i = 0; i < 16; i++) { const ph = (t * 1.4 + rnd(i)) % 1, sd = i % 2 ? 1 : -1, x = FX + sd * (90 + 260 * ph), y = GY - 420 + 120 * rnd(i) - 80 * ph, r = 30 + 100 * ph;   // O.D.M. gas hissing out
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${.5 * (1 - ph)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }
  ctx.restore();
}
function scenePowerUp(pu, k, gt) {
  const F0 = pu.side === 'a' ? A : B, D = pu.dur || 3.5, tau = k * D, L2 = (pu.level || 1) >= 2, win = pu.side === SP.winner, X = L2 ? (win ? 1.55 : 1.25) : 1;
  const cn = F0.canon || {}, ST = _puStyle(F0, L2, pu.name), KD = ST.kind, noPow = KD === 'nopow', auraOK = KD === 'ki', darkA = KD === 'dark';
  const F = (CANON_ON && cn.aura === 'ult' && L2) ? Object.assign({}, F0, { _ult: true }) : F0;
  const col = ST.col, f = pu.side === 'a' ? 1 : -1, t = gt, small = (F0.look && F0.look.small) || 1;
  if (L2 && (tau >= 2.45 || (FORM2[SP[pu.side].id] || {})._lv === 1)) FORM_FORCE = pu.side;   // canon transformation from the burst on (engine FORM2)
  const BT = 2.45, bk = tau - BT, ch = seg(tau, .35, 2.35), che = eInOut(ch), FX = 480, GY = 1640, S = 2.25 / Math.pow(small, .8);   // tiny fighters (Grogu, Yoda) are framed closer but stay small
  // camera: low-angle close-up that creeps in during the charge and is blown back by the burst
  const zoom = bk < 0 ? lerp(1.22, 1.34, che) : lerp(1.34, .98, eOut(seg(bk, 0, .3))) - .03 * seg(bk, .3, 1.05);
  const shk = (bk < 0 ? 2 + 9 * che * X : 34 * X * Math.exp(-bk * 5) + 3 * X), PX = 480, PY = 1180;
  if (bk >= 0 && bk < .4) HITK = Math.max(HITK, (1 - bk / .4) * Math.min(1, X));
  // acting close-up: a line about the face (wink, mark, eyes, blindfold, neck, breath) pushes in on the head so it reads on a phone
  const ACT = (CANON_ON && typeof ACTS !== 'undefined' && (ACTS[F0.id] || [])[L2 ? 1 : 0]) || {}, APF = ACT.pose && PU_ACT_POSE[ACT.pose];
  const faceAct = !!(ACT.face || ACT.face0 || ACT.pose === 'neck' || ACT.pose === 'handFace' || (ACT.fx || []).some(x => x[0] === 'breath'));
  const cw = ACT.faceAt ? [ACT.faceAt[0] - .3, Math.min(2.3, ACT.faceAt[1] + .15)] : [.75, 2.3], CK = faceAct ? eInOut(seg(tau, cw[0] - .25, cw[0])) * (1 - eInOut(seg(tau, cw[1], cw[1] + .2))) : 0;
  const zc = lerp(zoom, 3.0, CK), HY = GY - 318 * S * small, fx0 = lerp(PX, FX, CK), fy0 = lerp(PY, HY, CK), tx0 = lerp(PX, 540, CK), ty0 = lerp(PY, 760, CK);
  const cam = () => { ctx.translate(shakeN(t, 2) * shk * (1 - .7 * CK), shakeN(t, 5) * shk * (1 - .7 * CK)); ctx.translate(tx0, ty0); ctx.scale(zc, zc); ctx.translate(-fx0, -fy0); };
  const lit = bk >= 0 ? Math.exp(-bk * 2.2) : 0;   // burst light
  ctx.fillStyle = '#040308'; ctx.fillRect(0, 0, W, H);
  ctx.save(); cam();
  // sky
  { const g = ctx.createLinearGradient(0, -400, 0, 1460); g.addColorStop(0, '#030208'); g.addColorStop(.55, shade(ST.sky, -.82 + .25 * che)); g.addColorStop(1, shade(ST.sky, (darkA ? -.6 : -.45) + .3 * lit)); ctx.fillStyle = g; ctx.fillRect(-600, -600, W + 1200, 2070); }
  // storm vortex above the fighter
  ctx.save(); const vx = FX, vy = 200;
  for (let i = 0; i < 34; i++) { const r = 180 + 900 * rnd(i + 3), an = rnd(i) * 6.2832 + t * (.25 + .5 * che) * (900 / r) * .4, x = vx + Math.cos(an) * r, y = vy + Math.sin(an) * r * .32;
    ctx.globalAlpha = (.35 + .4 * rnd(i + 4)) * (.4 + .6 * che); ctx.fillStyle = i % 3 ? '#0d0a18' : shade(ST.sky, -.6); ctx.beginPath(); ctx.ellipse(x, y, 140 + 160 * rnd(i + 5), 34 + 30 * rnd(i + 6), an + Math.PI / 2, 0, 7); ctx.fill(); }
  ctx.restore();
  if (ST.light || darkA) glow(vx, vy, 260 + 500 * lit * X, hexA(_siLite(col, .4), (.5 * che + .5 * lit) * (darkA ? .5 : 1)), col, .8);
  // sky lightning during the charge
  if (ch > .3 && (KD === 'ki' || darkA || ST.zap)) { const fl = Math.floor(t * 12); if (rnd(fl + 3) > .55) bolt(vx + (rnd(fl) - .5) * 800, -200, vx + (rnd(fl + 1) - .5) * 900, 900 + rnd(fl + 2) * 300, _siLite(col, .3), t, 5, fl); }
  // horizon + ground
  { const g = ctx.createLinearGradient(0, 1440, 0, 1960); g.addColorStop(0, shade(ST.sky, -.55 + .25 * lit)); g.addColorStop(.06, '#15111f'); g.addColorStop(1, '#06050a'); ctx.fillStyle = g; ctx.fillRect(-600, 1450, W + 1200, 900); }
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(FX, GY, 10, FX, GY, 700); hg.addColorStop(0, hexA(col, (.55 * (.3 + .7 * che) + .4 * lit) * (darkA ? .35 : 1))); hg.addColorStop(1, hexA(col, 0)); ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(FX, GY, 900, 220, 0, 0, 7); ctx.fill(); ctx.restore();
  // ground cracks: glowing fissures spreading from the feet
  const crk = clamp(seg(tau, .6, 2.4) * .7 + (bk >= 0 ? .3 + .3 * eOut(seg(bk, 0, .3)) : 0)) * (L2 ? 1.25 : 1);
  if (crk > 0) { ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let c = 0; c < 11; c++) { let x = FX, y = GY, an = (c / 11) * 6.2832 + rnd(c + 40) * .4; const pts = [[x, y]], segs = 9;
      for (let j = 0; j < segs; j++) { an += (rnd(c * 17 + j) - .5) * .9; const l = 70 + 60 * rnd(c * 5 + j); x += Math.cos(an) * l; y += Math.sin(an) * l * .28; pts.push([x, y]); }
      const n = Math.min(segs, crk * segs * (.7 + .5 * rnd(c + 3)));
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let j = 1; j <= Math.floor(n); j++) ctx.lineTo(pts[j][0], pts[j][1]); const fr = n % 1, j = Math.floor(n); if (j < segs) ctx.lineTo(lerp(pts[j][0], pts[j + 1][0], fr), lerp(pts[j][1], pts[j + 1][1], fr)); };
      ctx.strokeStyle = '#05040a'; ctx.lineWidth = 12; path(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA(col, .6); ctx.lineWidth = 9; path(); ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; path(); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); }
  // rocks: far ones behind the fighter, near ones in front
  const rocks = []; for (let i = 0; i < (L2 ? 30 : 22); i++) { const d = rnd(i + 200), side = rnd(i + 201) - .5, bx = FX + side * (500 + 600 * d) + (side > 0 ? 60 : -60), gy = 1470 + d * 430, s = 10 + 46 * d * d + 10 * rnd(i + 202);
    const lk = eOut(seg(tau, .45 + rnd(i + 203) * .9, 2.4)), lift = lk * (120 + 640 * rnd(i + 204)) * (.85 + .15 * Math.sin(t * 2 + i)), bob = Math.sin(t * 3 + i * 1.7) * 8 * lk;
    let x = bx, y = gy - lift + bob, rot = t * (rnd(i + 205) - .5) * 2.5 * lk;
    if (bk >= 0) { const v = (1 + rnd(i + 206)) * 1500; x += Math.sign(side || 1) * v * bk * (.6 + d); y -= v * .35 * bk - 900 * bk * bk; rot += bk * 9 * (rnd(i + 207) - .5); }
    rocks.push([x, y, s, rot, i, d]); }
  rocks.filter(r => r[5] < .55).forEach(r => _puRock(r[0], r[1], r[2], r[3], col, r[4]));
  // energy pillar (behind the body; the core blooms through the post pass)
  const pw = bk >= 0 ? (170 + 170 * X) * eOut(seg(bk, 0, .12)) * (1 - .6 * eInOut(seg(bk, .3, .9))) : 0, pa = bk >= 0 ? (1 - .85 * seg(bk, .35, 1.0)) * (L2 ? 1 : .8) : 0;
  const pillar = (a) => { if (pw <= 0) return;
    if (KD === 'force') return;                                    // the Force has no light show: ripples are drawn after the body
    if (noPow) { ctx.save(); for (let i = 0; i < 14; i++) { const y = GY - i * 120 - bk * 500 * (1 + rnd(i)), r = pw * (.5 + .08 * i) * (1 + bk); _puDust(FX + (rnd(i + 3) - .5) * pw * .6, y, r, '#b8a98c', .32 * pa * (1 - i / 16)); } ctx.restore(); return; }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * pa * (KD === 'intense' ? .55 : 1);
    const pc = noPow ? '#cbbfa8' : col, fl = Math.floor(t * 30);
    const band = (w, c) => { ctx.fillStyle = c; ctx.beginPath(); for (let y = GY + 20; y >= -900; y -= 60) ctx.lineTo(FX - w / 2 * (1 + .08 * Math.sin(y * .02 + t * 40) + .05 * (rnd(fl + y) - .5)), y); for (let y = -900; y <= GY + 20; y += 60) ctx.lineTo(FX + w / 2 * (1 + .08 * Math.sin(y * .021 - t * 38) + .05 * (rnd(fl * 3 + y) - .5)), y); ctx.closePath(); ctx.fill(); };
    if (darkA) { band(pw * 2.0, hexA(pc, .3)); ctx.globalCompositeOperation = 'source-over'; band(pw * 1.05, 'rgba(10,2,8,.94)'); ctx.globalCompositeOperation = 'lighter'; band(pw * .1, pc); }
    else if (KD === 'intense') { band(pw * 1.8, hexA(pc, .16)); band(pw * .9, hexA(pc, .4)); band(pw * .16, 'rgba(255,255,255,.8)'); }
    else { band(pw * 2.2, hexA(pc, .14)); band(pw * 1.3, hexA(pc, .4)); band(pw, hexA(pc, .75)); band(pw * .28, '#ffffff'); }
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; for (let i = 0; i < 6; i++) { const y = GY - (((t * 2600) + i * 420) % 2600); ctx.beginPath(); ctx.ellipse(FX, y, pw * .75, pw * .12, 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 30; i++) { const y = GY - ((t * 3000 * (.5 + rnd(i)) + rnd(i + 1) * 2600) % 2600), x = FX + (rnd(i + 2) - .5) * pw * 1.6; ctx.fillRect(x, y, 4, 60 + 80 * rnd(i + 3)); }
    ctx.restore(); };
  pillar(1);
  // aura behind the body
  const auraK = auraOK ? (bk < 0 ? .12 + .7 * che : 1) * (L2 ? 1.2 : 1) : 0, cyB = GY - S * 200;
  if (darkA) { const dk = (bk < 0 ? .15 + .75 * che : 1) * (L2 ? 1.2 : 1); ctx.save();
    for (let l = 0; l < 2; l++) { const rx = (200 + 60 * l) * (1 + .2 * lit), ry = (480 + 100 * l) * (1 + .15 * lit);
      ctx.beginPath(); for (let j = 0; j <= 48; j++) { const a = j / 48 * 6.2832, up = Math.max(0, -Math.sin(a)), fl2 = 1 + .12 * Math.sin(a * 7 + t * 16 + l) + up * up * .6 * (.5 + .5 * Math.sin(a * 11 - t * 22 + l * 2)); ctx.lineTo(FX + Math.cos(a) * rx * fl2, cyB + 60 + Math.sin(a) * ry * (a > Math.PI ? fl2 * 1.1 : .9)); }
      ctx.closePath(); ctx.globalAlpha = dk * (l ? .5 : .85); ctx.fillStyle = l ? 'rgba(40,4,14,.9)' : 'rgba(8,2,8,.92)'; ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = dk * (l ? .45 : .75); ctx.strokeStyle = col; ctx.lineWidth = 6 - 2 * l; ctx.shadowColor = col; ctx.shadowBlur = 40; ctx.stroke(); ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); }
  if (auraK > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let l = 0; l < 3; l++) { const rx = (190 + 50 * l) * (1 + .25 * lit) * (L2 ? 1.15 : 1), ry = (470 + 90 * l) * (1 + .2 * lit) * (L2 ? 1.1 : 1);
      ctx.beginPath(); for (let j = 0; j <= 48; j++) { const a = j / 48 * 6.2832, up = Math.max(0, -Math.sin(a)), fl2 = 1 + .12 * Math.sin(a * 7 + t * 16 + l) + up * up * .55 * (.5 + .5 * Math.sin(a * 11 - t * 22 + l * 2)); ctx.lineTo(FX + Math.cos(a) * rx * fl2, cyB + 60 + Math.sin(a) * ry * (a > Math.PI ? fl2 * 1.1 : .9)); }
      ctx.closePath(); const g = ctx.createRadialGradient(FX, cyB, 30, FX, cyB, ry); g.addColorStop(0, `rgba(255,255,255,${.22 * auraK})`); g.addColorStop(.45, hexA(col, .34 * auraK)); g.addColorStop(1, hexA(col, 0)); ctx.fillStyle = g; ctx.fill(); }
    ctx.restore(); }
  // inward streaks during the charge, outward blast after
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const ph = (t * (1.2 + rnd(i)) + rnd(i + 1)) % 1, a = rnd(i + 2) * 6.2832, out = bk >= 0, d = out ? 200 + 1400 * ph : 900 * (1 - ph) + 120, l = 60 + 140 * rnd(i + 3);
    ctx.globalAlpha = (out ? (1 - ph) * lit * 1.5 : ph * che) * .8; ctx.strokeStyle = i % 3 ? col : '#ffffff'; ctx.lineWidth = 3 + 4 * rnd(i + 4);
    ctx.beginPath(); ctx.moveTo(FX + Math.cos(a) * d, cyB + Math.sin(a) * d); ctx.lineTo(FX + Math.cos(a) * (d + l), cyB + Math.sin(a) * (d + l)); ctx.stroke(); }
  ctx.restore();
  // the fighter: crouch → strain/scream → burst
  let pose = ch < .55 ? blend(PU_SQUAT, PU_STRAIN, eInOut(ch / .55)) : blend(PU_STRAIN, PU_SCREAM, eInOut((ch - .55) / .45));
  if (tau > 2.2 && bk < 0) pose = blend(pose, PU_SQUAT, .5 * eOut(seg(tau, 2.2, BT)));
  if (bk >= 0) { pose = blend(pose, L2 ? PU_BURST : POSE.spread, eOut(seg(bk, 0, .1))); if (!L2) pose = blend(pose, blend(POSE.guard, PU_STRAIN, .35), eInOut(seg(bk, .55, 1.0))); }
  const APF2 = APF || (faceAct ? PU_ACT_POSE.still : null);   // a face act stands tall so the close-up finds the face
  if (APF2) { const ap = APF2(tau, t, bk); pose = bk >= 0 && !(ACT.keep && APF) ? blend(ap, pose, eOut(seg(bk, 0, .12))) : ap; }
  const sq = 1.04 + (bk >= 0 ? .1 * Math.sin(seg(bk, 0, .25) * Math.PI) : -.03 * seg(tau, 2.2, BT));
  const grow = ACT.grow ? 1 + (ACT.grow - 1) * (bk >= 0 ? eBack(seg(bk, 0, .25)) : .3 * che) : 1, SA = S * grow;
  const fa = ACT.faceAt, showFace = fa ? tau >= fa[0] && tau < fa[1] : bk >= 0, face = showFace && ACT.face ? ACT.face : (ACT.face0 && tau > .5 ? ACT.face0 : null);
  const faceX = face && face.mark ? Object.assign({}, face, { markK: Math.round(seg(tau, (fa ? fa[0] : BT) , (fa ? fa[0] : BT) + .8) * 5) / 5 }) : face;   // the mark spreads, in 5 steps (cached textures)
  const neckTilt = ACT.pose === 'neck' ? .42 * (eOut(seg(tau, .7, .82)) - eOut(seg(tau, 1.25, 1.37)) * 2 + eOut(seg(tau, 1.8, 1.95))) : 0;   // crack left, crack right, back to centre
  const actO = { prop: ACT.prop && tau >= (ACT.propAt || 0) ? ACT.prop : null, face: faceX, hairTint: ACT.hair ? [ACT.hair, bk >= 0 ? eOut(seg(bk, 0, .15)) : 0] : null, ignite: ACT.ignite ? (bk >= 0 ? eOut(seg(bk, 0, .14)) : 0) : 1, headTilt: neckTilt, puff: ACT.puff ? (bk >= 0 ? eBack(seg(bk, 0, .3)) : .15 * che) * ACT.puff : 0 };   // Gear Fourth: balloon torso and arms
  if (typeof GPU !== 'undefined' && GPU) { GRADE = { look: GPU.lookOf(F0), k: 1 };   // the fighter's own film look while they transform
    const cyP = HY + 260 * S * small;
    if (!noPow && bk < .1) GPU.particles('charge', FX, cyP, tau, { c1: col, c2: '#ffffff', scale: .9 * X, n: .25 + .55 * che, gain: .9 });   // energy spiralling into the body
    if (bk >= 0 && bk < 1.6) GPU.particles('burst', FX, cyP, bk, { c1: col, c2: _siLite(col, .4), scale: .9 * X, life: 1.2, n: noPow ? .3 : .9, dots: .25 });   // the release: 120k sparks
    if (L2 && bk >= 0) GPU.particles('embers', 0, 0, t, { c1: col, c2: '#ffe9b0', n: .05, gain: .8 }); }
  const fxP = { FX, GY, S: SA, t, F, f, pose, che }; (ACT.fx || []).forEach(([kd, c, n]) => _actFX(kd, c || col, n, tau, bk, null, Object.assign({ back: true }, fxP)));
  const out = drawFighter(F, FX, GY, SA, f, pose, t, Object.assign({ aura: auraK > 0 ? Math.min(1.1, auraK) : 0, palm: (bk >= 0 ? 1 : che) * (noPow ? 0 : 1), yaw: ACT.yaw ?? (ACT.pose === 'point' ? 1.25 : 1.0), spin: ACT.spin || 0, squash: sq, stretch: 0 }, actO));
  (ACT.fx || []).forEach(([kd, c, n]) => _actFX(kd, c || col, n, tau, bk, out, Object.assign({ back: false }, fxP)));
  if (ACT.pose === 'neck' && out && out.head) [.76, 1.31].forEach(tc => { const q = seg(tau, tc, tc + .22); if (q <= 0 || q >= 1) return;   // the crack: a pop at the neck
    ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.globalAlpha = 1 - q; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, r0 = 30 + 60 * q; ctx.beginPath(); ctx.moveTo(out.head[0] + Math.cos(a) * r0, out.head[1] + 70 + Math.sin(a) * r0); ctx.lineTo(out.head[0] + Math.cos(a) * (r0 + 40), out.head[1] + 70 + Math.sin(a) * (r0 + 40)); ctx.stroke(); }
    txt('CRACK', out.head[0] + (tc < 1 ? -105 : 105), out.head[1] + 75, 30, '#ffffff', { font: 'Anton', stroke: 10, rot: tc < 1 ? -.2 : .2, alpha: 1 - q, scale: lerp(1.4, 1, eOut(q)) }); ctx.restore(); });
  // steam instead of an aura (e.g. Luffy's Gear 4) / dust for unpowered fighters
  if (ST.steam) { ctx.save(); const sc = '#f4f2ff'; for (let i = 0; i < 30; i++) { const ph = (t * (.7 + .5 * rnd(i)) + rnd(i + 1)) % 1, sd = rnd(i + 2) - .5, x = FX + sd * 300 + sd * 160 * ph + Math.sin(t * 3 + i) * 18, y = cyB + 300 - (rnd(i + 3) * 300) - ph * 700;
      _puDust(x, y, 30 + 80 * ph, sc, Math.sin(ph * Math.PI) * (.1 + .16 * che + .12 * lit)); } ctx.restore(); }
  if (!auraOK && !darkA) { ctx.save(); const dc = KD === 'force' ? '#cfd6e6' : '#b9ab90'; for (let i = 0; i < 18; i++) { const ph = (t * (.8 + .6 * rnd(i + 50)) + rnd(i + 51)) % 1, sd = rnd(i + 52) - .5;
      _puDust(FX + sd * 500 * (.4 + ph), GY - 20 - ph * 160 * (1 + che), 50 + 90 * ph, dc, Math.sin(ph * Math.PI) * (.1 + .22 * che)); } ctx.restore(); }
  // lightning crawling over the body (energy users and lightning users only)
  if (KD === 'ki' || darkA || ST.zap) { const fl = Math.floor(t * 20), n = Math.round((bk < 0 ? 1 + 6 * che : 3 + 3 * lit) * X);
    for (let i = 0; i < n; i++) { const sd = fl * 7 + i * 13, cx = FX + (rnd(sd) - .5) * 320, cy = cyB + (rnd(sd + 1) - .5) * 700, a = rnd(sd + 2) * 6.2832, l = 90 + 160 * rnd(sd + 3);
      _siArc(cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l, darkA ? (i % 2 ? '#ff2438' : '#ff7a8a') : i % 2 ? '#ffffff' : (KD === 'force' ? '#a9d4ff' : _siLite(col, .3)), 3 + 2 * X, sd); } }
  rocks.filter(r => r[5] >= .55).forEach(r => _puRock(r[0], r[1], r[2], r[3], col, r[4]));
  if (KD === 'force') { snapCanvas(); const rk = bk >= 0 ? bk : -1;
    for (let i = 0; i < 3; i++) { const ph = (tau * .9 + i / 3) % 1; lensRing(FX, cyB, 120 + 600 * ph, 26, (1 - ph) * che * .9, 1.05); }
    if (rk >= 0) { const q = seg(rk, 0, .9); lensRing(FX, cyB, 100 + 1100 * eOut(q), 70 * (1 - q) + 10, 1 - q, 1.12); if (L2) lensRing(FX, cyB, 60 + 800 * eOut(seg(rk, .1, .9)), 40, 1 - q, 1.1); } }
  // burst: shockwave rings, dust wall, flash rays
  if (bk >= 0) {
    const k1 = seg(bk, 0, .7), k2 = seg(bk, .12, .9);
    _siRing(FX, GY, 80 + 1500 * eOut(k1), 36 * (1 - k1) + 2, '#ffffff', 1 - k1, .22); _siRing(FX, GY, 60 + 1100 * eOut(k1), 18 * (1 - k1) + 2, col, 1 - k1, .22);
    _siRing(FX, cyB, 100 + 1300 * eOut(k1), 50 * (1 - k1) + 2, '#ffffff', (1 - k1) * .9); if (L2) _siRing(FX, cyB, 60 + 1100 * eOut(k2), 30 * (1 - k2) + 2, col, 1 - k2);
    if (ST.light || darkA) _siRays(FX, cyB, 30, 120, 1700, darkA ? col : '#ffffff', .45 * lit * X * (KD === 'intense' ? .7 : 1), t * .3, 17, .02);
    { const dk = seg(bk, 0, 1.05), dc = noPow ? '#b9ad96' : _siMix(col, '#c9c2d6', .6); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.2832 + rnd(i) * .2, d = (150 + 1000 * eOut(dk)) * (.8 + .3 * rnd(i + 1)); _puDust(FX + Math.cos(a) * d, GY - 40 + Math.sin(a) * d * .22 - 60 * dk, 90 + 160 * dk, dc, .38 * (1 - dk)); } }
    if (L2) speedLines(t, FX, cyB, .55 * lit, '#ffffff');
  }
  _siSparks(t, noPow ? 20 : 50, noPow ? '#d8c9a8' : _siLite(col, .3), 0, W, 0, 1700, 260 + 400 * lit, 33, 5, (.4 + .6 * che) * (KD === 'force' ? .5 : 1));
  ctx.restore();
  // impact frames + flash at the burst; the level-2 winner gets the longest, whitest burst
  if (bk >= 0 && bk < .05) impactFrameFX(L2 ? 'neg' : 'inv', FX, cyB, col, 2.4, Math.floor(bk * 60), 13);
  if (bk >= .05 && bk < .25) flash((L2 ? 1 : .8) * (1 - (bk - .05) / .2) * (noPow ? .6 : 1), darkA ? '#2a0008' : L2 && win ? '#ffffff' : _siLite(col, .7));
  if (tau < .12) flash(.9 * (1 - tau / .12));
  // transformation name
  const words = (pu.name || 'POWER UP').split(' '); let lines = [words.join(' ')];
  if (words.length > 1 && lines[0].length > 11) { let best = 1, bd = 1e9; for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < bd) { bd = d; best = i; } } lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')]; }
  OVERLAY.push(() => {
    const nk = seg(bk, .04, .16); if (nk <= 0) return;
    ctx.save(); ctx.translate(shakeN(t, 2) * shk * .6, shakeN(t, 5) * shk * .6);
    const big = L2 ? 182 : 150, sc = nk < 1 ? lerp(1.22, 1, eIn(nk)) : 1 + .05 * Math.exp(-(bk - .16) * 10) * Math.sin((bk - .16) * 46), drift = 1 + .03 * seg(bk, .16, 1.05), PEAK = 1.26;
    const y0 = 430 - (lines.length - 1) * big * .5;
    _siStreak(480, y0 + (lines.length - 1) * big * .5, 1300 * eOut(nk), L2 ? 34 : 24, ST.ui, 1 - seg(bk, .4, 1.0));
    // tag: who is transforming
    if (nk < 1) _siRays(480, y0 + (lines.length - 1) * big * .5, 18, 40, 700, '#ffffff', .6 * (1 - nk), bk * 3, 4, .03);
    const tg = F0.short, tw = measure(tg, 44, 'Bebas Neue') + 50; ctx.save(); ctx.globalAlpha = clamp(nk * 3); ctx.translate(480, y0 - big * .98); ctx.transform(1, 0, -.25, 1, 0, 0); ctx.fillStyle = '#07060f'; ctx.fillRect(-tw / 2 - 6, -30, tw + 12, 60); ctx.fillStyle = ST.ui; ctx.fillRect(-tw / 2, -24, tw, 48); ctx.restore();
    txt(tg, 480, y0 - big * .98 + 2, 44, '#07060f', { font: 'Bebas Neue', alpha: clamp(nk * 3) });
    lines.forEach((ln, i) => { const size = Math.min(big, ((900 - 60) / PEAK - 28) / (measure(ln, big) / big + .2)); /* skew + rot + chroma + peak slam scale stay inside x 60–900 */ if (typeof kineticTitle === 'function') kineticTitle(ln, 480, y0 + i * big * 1.0, size, ST.ui, bk - .04 - i * .08, { skew: -.16, rot: -.04, scale: drift, chroma: 8 * (1 - seg(bk, .3, .6)), seed: i * 7 }); else _siTitle(ln, 480, y0 + i * big * 1.0, size, ST.ui, { skew: -.16, rot: -.04, scale: sc * drift, alpha: clamp(nk * 4), chroma: 12 * (1 - seg(bk, .12, .6)), glow: ST.ui, extrude: L2 ? 14 : 10 }); });
    if (L2) { const lk = seg(bk, .25, .4); if (lk > 0) txt(win ? 'LIMIT BREAK' : 'FULL POWER', 480, y0 + (lines.length - .35) * big + 40, 60, '#ffe14a', { font: 'Anton', stroke: 10, skew: -.16, alpha: lk, scale: lerp(1.6, 1, eOut(lk)), glow: ST.ui }); }
    ctx.restore();
  });
  if (pu.line) _siCaptions([[pu.line, .1, D - .1]], tau);
  if (tau > D - .1) flash(.7 * seg(tau, D - .1, D));
}
