// =====================================================================
//  ATTACK FX STUDIO: one renderer per attack form (data/attacks.js design records).
//  Loaded by engine.html after its main script; uses the engine's globals (ctx, glow, beam, bolt, ...).
//  designFX(m, p0, p1, k, t, sc) draws move m travelling from screen point p0 (attacker) to p1 (target)
//  at progress k (0 → 1 over the attack window); return true if drawn, false to fall back to the legacy kind FX.
// =====================================================================
// ---------- ATTACK DESIGN FX: one renderer per attack form (data/attacks.js) ----------
const lite = (c, k = .45) => c && c[0] === '#' ? mixHex(c, '#ffffff', k) : '#ffffff';
function orbAt(x, y, r, col, rim, t, a = 1) { if (isDark(col)) darkGlow(x, y, r * 1.5, col, rim || '#ff2b4b', a); else { glow(x, y, r * 2.4, hexA(col, .35), col, .6 * a); glow(x, y, r * 1.3, '#ffffff', col, a); } }
function designFX(m, p0, p1, k, t, sc) {
  const d = m.design, col = m.color || '#ffffff', rim = m.rim, [x0, y0] = p0, [x1, y1] = p1, dx = x1 - x0, dy = y1 - y0, L0 = Math.hypot(dx, dy) || 1, ux = dx / L0, uy = dy / L0, ang = Math.atan2(dy, dx), S = d.size * sc;
  const ADD = () => { ctx.globalCompositeOperation = isDark(col) ? 'source-over' : 'lighter'; };
  switch (d.form) {
    case 'beam': { if (d.path === 'sky') { const u = eOut(clamp(k * 3)), sx = x1 + 60, sy = y1 - 1300; beam(sx, sy, lerp(sx, x1, u), lerp(sy, y1, u), 46 * S, col, 24, t); if (u >= 1) glow(x1, y1, 220 * S, '#ffffff', col); return true; }
      const n = d.count || 1, u = eOut(clamp(k * 3)); for (let i = 0; i < n; i++) { const o = n > 1 ? (i - (n - 1) / 2) * 16 : 0; beam(x0 - uy * o, y0 + ux * o, lerp(x0, x1, u) - uy * o * .4, lerp(y0, y1, u) + ux * o * .4, 46 * S / Math.sqrt(n), col, 24, t); }
      if (u >= 1) glow(x1, y1, 110 * S, '#ffffff', col, .9); return true; }
    case 'bolt': { const u = clamp(k * 3);
      if (d.path === 'sky') { for (let i = 0; i < 3; i++) bolt(x1 + (rnd(i) - .5) * 80, y1 - 1400, x1 + (rnd(i + 5) - .5) * 40, lerp(y1 - 1400, y1, u), col, t, 9 * S - i * 2, i * 7); if (u >= 1) glow(x1, y1, 200 * S, '#ffffff', col); return true; }
      if (d.path === 'ground') { const gy = y1 + 190, ex = lerp(x0, x1, u); for (let i = 0; i < 2; i++) bolt(x0, gy - 10, ex, gy - 20 - 30 * rnd(i), col, t, 6 * S, i * 3); glow(ex, gy - 40, 70 * S, '#ffffff', col, .9); return true; }
      return false; }
    case 'volley': { const n = d.count || 10;
      for (let i = 0; i < n; i++) { const u = clamp(k * 1.5 - i * .05); if (u <= 0 || u >= 1) continue; let px = lerp(x0, x1, u), py = lerp(y0, y1, u);
        const off = (rnd(i) - .5) * 150 * Math.sin(u * Math.PI); px -= uy * off; py += ux * off;
        if (d.path === 'spiral') { const a = u * 12 + i; px += Math.cos(a) * 60 * Math.sin(u * Math.PI); py += Math.sin(a) * 60 * Math.sin(u * Math.PI); }
        if (d.impact === 'pierce') { ctx.save(); ADD(); ctx.strokeStyle = lite(col, .5); ctx.shadowColor = col; ctx.shadowBlur = 24; ctx.lineWidth = 6 * sc; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px - ux * 70 * sc, py - uy * 70 * sc); ctx.lineTo(px, py); ctx.stroke(); ctx.restore(); }
        else orbAt(px, py, 18 * S, col, rim, t); }
      return true; }
    case 'sphere': case 'shuriken': { const u = eIn(clamp(k * 1.4)); if (u >= 1) { glow(x1, y1, 260 * S * (1 - clamp((k * 1.4 - 1) * 3)), '#ffffff', col); return true; }
      const x = lerp(x0, x1, u), y = lerp(y0, y1, u), r = 34 * S * (.5 + .5 * clamp(k * 5));
      for (let j = 5; j >= 1; j--) orbAt(lerp(x0, x1, Math.max(0, u - j * .035)), lerp(y0, y1, Math.max(0, u - j * .035)), r * (1 - j * .14), col, rim, t, .28);
      orbAt(x, y, r, col, rim, t);
      ctx.save(); ADD(); ctx.translate(x, y); ctx.strokeStyle = lite(col, .6); ctx.lineWidth = 4 * sc; ctx.globalAlpha = .8;
      for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate(t * (7 + i * 3) + i * 2.1); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * .45, 0, 0, 7); ctx.stroke(); ctx.restore(); }
      if (d.form === 'shuriken') { ctx.rotate(t * 26); ctx.fillStyle = hexA('#ffffff', .55); ctx.shadowColor = col; ctx.shadowBlur = 30; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(r * .6, -r * .18); ctx.quadraticCurveTo(r * 2.6, -r * .7, r * 3.2, 0); ctx.quadraticCurveTo(r * 2.2, r * .1, r * .6, r * .18); ctx.fill(); } }
      ctx.restore(); return true; }
    case 'cone': { const reach = eOut(clamp(k * 2.5)), freeze = d.impact === 'freeze', burn = !freeze;
      ctx.save(); ADD();
      for (let i = 0; i < 70; i++) { const ph = (t * 2.4 + rnd(i)) % 1, u = ph * reach; if (u <= 0) continue; const spread = (rnd(i + 9) - .5) * .7 * u, a = ang + spread, dist = u * L0 * 1.05;
        const px = x0 + Math.cos(a) * dist, py = y0 + Math.sin(a) * dist, r = (14 + 70 * u) * S * (.6 + .5 * rnd(i + 3));
        const c = freeze ? (u < .3 ? '#ffffff' : i % 3 ? '#bfe9ff' : '#7fc8ff') : u < .2 ? '#fffbe6' : u < .5 ? lite(col, .35) : col;
        ctx.globalAlpha = (1 - ph) * .55; const g = ctx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, hexA(freeze ? '#7fc8ff' : col.length === 7 ? col : '#ff6a1a', 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill(); }
      ctx.restore();
      if (reach > .9 && freeze) for (let i = 0; i < 9; i++) { ctx.save(); ctx.translate(x1 + (rnd(i) - .5) * 160, y1 + (rnd(i + 2) - .5) * 220); ctx.rotate(rnd(i + 4) * 3); ctx.fillStyle = hexA('#dff4ff', .85); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -38 * sc); ctx.lineTo(12 * sc, 0); ctx.lineTo(0, 30 * sc); ctx.lineTo(-12 * sc, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      if (reach > .9 && burn) glow(x1, y1, 160 * S, '#fff3c0', col, .7);
      return true; }
    case 'crescent': { const u = eOut(clamp(k * 1.25)), R = 170 * S, dark = isDark(col), rc = rim || '#ff2b4b';
      for (let j = 4; j >= 0; j--) { const uu = Math.max(0, u - j * .05), px = lerp(x0, x1, uu * 1.15), py = lerp(y0, y1, uu * 1.15);
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.globalAlpha = j ? .22 : 1; if (!dark) ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = dark ? rc : col; ctx.shadowBlur = 50; ctx.fillStyle = dark ? '#060308' : col; ctx.beginPath(); ctx.arc(0, 0, R, -1.25, 1.25); ctx.arc(-R * .42, 0, R * .92, 1.1, -1.1, true); ctx.fill();
        if (!j) { ctx.fillStyle = dark ? rc : '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, R, -1.05, 1.05); ctx.arc(-R * .16, 0, R * .9, .98, -.98, true); ctx.fill(); }
        ctx.restore(); }
      if (u > .85) hitSpark(x1, y1, (u - .85) / .15, dark ? rc : col, 1.4 * S);
      return true; }
    case 'xslash': { const n = d.count || 1, R = 230 * S;
      for (let i = 0; i < n; i++) { const k0 = i / n * .8, kk = clamp((k - k0) / .22); if (kk <= 0 || kk >= 1) continue; const a = (rnd(i + 3) - .5) * 2.6 + (i % 2 ? .6 : -.6), e = eOut(clamp(kk * 2.2)), fade = 1 - clamp((kk - .5) * 2);
        ctx.save(); ctx.translate(x1 + (rnd(i) - .5) * 50, y1 + (rnd(i + 1) - .5) * 80); ctx.rotate(a); ctx.globalAlpha = fade; ctx.globalCompositeOperation = isDark(col) ? 'source-over' : 'lighter'; ctx.lineCap = 'round';
        ctx.shadowColor = isDark(col) ? (rim || '#ff2b4b') : col; ctx.shadowBlur = 40; ctx.strokeStyle = isDark(col) ? '#060308' : col; ctx.lineWidth = 26 * sc * (1 - kk * .6); ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(-R + 2 * R * e, 0); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7 * sc; ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(-R + 2 * R * e, 0); ctx.stroke(); ctx.restore();
        if (kk < .3) hitSpark(x1, y1, kk / .3, col, .8 * S); }
      return true; }
    case 'rain': { const n = d.count || 8, big = n === 1;
      for (let i = 0; i < n; i++) { const u = clamp(k * 1.6 - i * .06); if (u <= 0) continue; const tx = x1 + (big ? 0 : (rnd(i) - .5) * 420), ty = y1 + (big ? 0 : (rnd(i + 1) - .5) * 160), sx = tx + 260, sy = ty - 1500, e = eIn(Math.min(1, u));
        if (u >= 1) { if (u < 1.35) explosion(tx, ty, (u - 1) / .35, big ? 2.6 : .7, i + 30); continue; }
        const px = lerp(sx, tx, e), py = lerp(sy, ty, e), r = (big ? 260 : 34) * S / (big ? 3 : 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hexA('#ffb060', .6); ctx.lineWidth = r * .9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px + 260 * .25, py - 1500 * .25 * (big ? 1 : .4)); ctx.lineTo(px, py); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.fillStyle = big ? '#4a3a32' : '#5a4d45'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.translate(px, py); ctx.rotate(t * 2 + i); ctx.beginPath(); for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28, rr = r * (.75 + .25 * rnd(i * 7 + j)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
        glow(px, py, r * 1.4, 'rgba(255,240,200,.6)', col === '#ffffff' ? '#ff8a3c' : col, .6); }
      return true; }
    case 'vortex': { const e = eOut(clamp(k * 2)), fade = 1 - clamp((k - .8) * 5), R = 200 * S * (1.2 - .5 * e);
      if (m.clear || isDark(col)) { snapCanvas(); lensRing(x1, y1, R * .7, 60 * S, fade, 1.25); }
      ctx.save(); ctx.translate(x1, y1); ctx.globalAlpha = fade; ctx.globalCompositeOperation = isDark(col) ? 'source-over' : 'lighter'; ctx.strokeStyle = isDark(col) ? (rim || '#8b5cff') : col; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 30; ctx.lineWidth = 7 * sc;
      for (let arm = 0; arm < 4; arm++) { ctx.beginPath(); for (let j = 0; j <= 30; j++) { const q = j / 30, a = arm * Math.PI / 2 + q * 5 - t * 9, rr = R * (1 - q); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * .8); } ctx.stroke(); }
      ctx.restore(); if (!isDark(col)) glow(x1, y1, 60 * S * e, '#ffffff', col, fade); return true; }
    case 'groundWave': { const gy = y1 + 200, u = eOut(clamp(k * 1.6)), ex = lerp(x0, x1 + ux * 120, u);
      ctx.save(); ctx.strokeStyle = '#1a120c'; ctx.lineWidth = 9 * sc; ctx.beginPath(); ctx.moveTo(x0, gy); for (let j = 1; j <= 14; j++) { const q = j / 14; if (q > u) break; ctx.lineTo(lerp(x0, x1 + ux * 120, q), gy + (rnd(j) - .5) * 26); } ctx.stroke();
      ctx.strokeStyle = hexA(lite(col, .3), .9); ctx.lineWidth = 3 * sc; ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.stroke(); ctx.restore();
      for (let i = 0; i < 16; i++) { const q = i / 16; if (q > u) break; const bx = lerp(x0, x1 + ux * 120, q), age = clamp((u - q) * 3), h = Math.sin(age * Math.PI) * (90 + 120 * rnd(i)) * S;
        ctx.save(); ctx.translate(bx + (rnd(i + 5) - .5) * 40, gy - h); ctx.rotate(rnd(i) * 3 + age * 2); ctx.fillStyle = i % 2 ? '#5a4d45' : '#3d332d'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillRect(-18 * S, -14 * S, 36 * S, 28 * S); ctx.strokeRect(-18 * S, -14 * S, 36 * S, 28 * S); ctx.restore(); }
      smokePuff(ex, gy - 40, (t * 3) % 1, 1.2 * S, 9); if (u > .9) glow(x1, gy - 80, 180 * S, '#fff1d0', col, .6); return true; }
    case 'ignite': { const e = clamp(k * 2.5), dark = isDark(col), rc = rim || '#8a1f2a';
      for (let i = 0; i < 26; i++) { const ph = (t * 1.8 + rnd(i)) % 1, fx = x1 + (rnd(i + 2) - .5) * 170 * e, fy = y1 + 140 - ph * 330 * e, r = (50 - 30 * ph) * sc * e;
        if (r <= 1) continue; if (dark) darkGlow(fx, fy, r * 1.3, '#050308', rc, (1 - ph) * .95); else glow(fx, fy, r, lite(col, .35), col, (1 - ph) * .8); }
      return true; }
    case 'summon': { const n = d.count || 6;
      for (let i = 0; i < n; i++) { const st0 = i / n * .45, u = clamp((k - st0) / .55); if (u <= 0) continue; const rise = eOut(clamp(u * 3)), run = eIn(clamp((u - .35) / .65));
        const gx = lerp(x0, x1, .25 + .5 * rnd(i)) - uy * (rnd(i + 3) - .5) * 300, gy = y1 + 200, sx = lerp(gx, x1 + (rnd(i + 7) - .5) * 80, run), sy = lerp(gy, y1 + 60, run) - 220 * rise + 220;
        ctx.save(); ctx.globalAlpha = .75 + .25 * rise; ctx.fillStyle = 'rgba(30,20,60,.55)'; ctx.beginPath(); ctx.ellipse(gx, gy, 70 * sc, 16 * sc, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#07040f'; ctx.strokeStyle = rim || '#8b5cff'; ctx.lineWidth = 3; ctx.shadowColor = rim || '#8b5cff'; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.moveTo(sx - 32 * sc, sy + 40 * sc); ctx.lineTo(sx - 22 * sc, sy - 120 * sc * rise); ctx.lineTo(sx + 22 * sc, sy - 120 * sc * rise); ctx.lineTo(sx + 32 * sc, sy + 40 * sc); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(sx, sy - 150 * sc * rise, 22 * sc, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#c9a8ff'; ctx.fillRect(sx - 10 * sc, sy - 154 * sc * rise, 7 * sc, 4 * sc); ctx.fillRect(sx + 3 * sc, sy - 154 * sc * rise, 7 * sc, 4 * sc); ctx.restore(); }
      return true; }
    case 'domain': { const e = eOut(clamp(k * 1.6)), R = 900 * e;
      ctx.save(); ctx.globalAlpha = .55 * (1 - clamp((k - .85) * 6)); const g = ctx.createRadialGradient(x0, y0 + 200, 0, x0, y0 + 200, R + 1); g.addColorStop(0, 'rgba(40,0,10,.2)'); g.addColorStop(.85, 'rgba(90,0,20,.75)'); g.addColorStop(1, 'rgba(255,40,60,.9)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x0, y0 + 200, R, R * .8, 0, Math.PI, 0); ctx.fill(); ctx.restore();
      if (e > .6) designFX({ color: col, rim, design: { form: 'xslash', count: 10, size: d.size } }, p0, p1, (k - .3) / .7, t, sc);
      return true; }
    case 'thrown': if (d.path === 'spiral' || d.path === 'arc' || d.count) return false; return false;
    case 'swarm': if (d.count) { const mm = { ...m, design: undefined }; attackFX(mm, p0, p1, k, t, sc); return true; } return false;
    default: return false;
  }
}
