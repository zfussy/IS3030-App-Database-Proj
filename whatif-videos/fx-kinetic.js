// =====================================================================
//  MOTION: kinetic typography (GSAP) + spring physics (the model Remotion's spring() uses).
//  Deterministic: GSAP timelines are created PAUSED and seek()ed to the scene time each frame, never ticked.
// =====================================================================
if (typeof gsap !== 'undefined') { gsap.ticker.lagSmoothing(0); gsap.ticker.sleep(); }

// spring(t, {mass, stiffness, damping, from, to}) — exact solution of a damped harmonic oscillator released at rest,
// the same physical model as Remotion's spring() (mass 1, stiffness 100, damping 10 by default), in seconds not frames.
function spring(t, o = {}) {
  const m = o.mass ?? 1, k = o.stiffness ?? 100, c = o.damping ?? 10, from = o.from ?? 0, to = o.to ?? 1;
  if (t <= 0) return from;
  const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m)); let x;
  if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); x = Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
  else if (z === 1) x = Math.exp(-w0 * t) * (1 + w0 * t);
  else { const r1 = -w0 * (z - Math.sqrt(z * z - 1)), r2 = -w0 * (z + Math.sqrt(z * z - 1)); x = (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1); }
  return from + (to - from) * (1 - x);
}

// kineticTitle: each letter flies in on its own path (scattered from above/below, spinning), slams down with a bounce,
// and lands with a spring squash. `lt` = seconds since the title started. Draws with _siTitle's extruded comic style.
const _KT = new Map();
function _ktBuild(key, n, seed) {
  const L = Array.from({ length: n }, (_, i) => ({ x: 0, y: 0, r: 0, s: 1, a: 0 }));
  if (typeof gsap === 'undefined') { L.forEach(l => (l.a = 1)); return { L, seek() {} }; }
  const tl = gsap.timeline({ paused: true });
  L.forEach((l, i) => {
    const rr = j => { const x = Math.sin((i + 1) * 127.1 + j * 311.7 + seed) * 43758.5453; return x - Math.floor(x); };
    Object.assign(l, { x: (rr(1) - .5) * 520, y: (rr(2) < .5 ? -1 : 1) * (220 + 300 * rr(3)), r: (rr(4) - .5) * 3.4, s: 2.6 + 1.6 * rr(5), a: 0 });
    const at = .03 * Math.abs(i - (n - 1) / 2) + .02 * rr(6);                           // stagger from the centre out
    tl.to(l, { a: 1, duration: .08, ease: 'none' }, at)
      .to(l, { x: 0, r: 0, duration: .34, ease: 'power3.out' }, at)
      .to(l, { y: 0, duration: .42, ease: 'bounce.out' }, at)
      .to(l, { s: 1, duration: .38, ease: 'back.out(3)' }, at);
  });
  return { L, seek: t => tl.seek(Math.max(0, t), false) };
}
function kineticTitle(text, x, y, size, col, lt, o = {}) {
  const key = text + '|' + (o.seed || 0); let K = _KT.get(key);
  if (!K) { K = _ktBuild(key, text.length, o.seed || 0); _KT.set(key, K); if (_KT.size > 300) _KT.delete(_KT.keys().next().value); }
  K.seek(lt);
  ctx.save(); ctx.font = `${size}px ${o.font || 'Anton'}`; const ws = [...text].map(ch => ctx.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0) + (text.length - 1) * size * .02; ctx.restore();
  const land = spring(lt - .45, { stiffness: 260, damping: 12 });                                       // the whole word squashes on landing, then settles
  const sq = 1 + .08 * Math.sin(Math.min(1, Math.max(0, lt - .42) * 3) * Math.PI) * (1 - land) + (o.scale ? o.scale - 1 : 0);
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.skew) ctx.transform(1, 0, o.skew, 1, 0, 0); ctx.scale(sq, 1 / Math.sqrt(sq));
  let cx = -tw / 2;
  [...text].forEach((ch, i) => { const l = K.L[i], w = ws[i]; if (ch !== ' ' && l.a > 0) _siTitle(ch, cx + w / 2 + l.x, l.y, size, col, { rot: l.r, scale: l.s, alpha: l.a * (o.alpha ?? 1), chroma: o.chroma, font: o.font }); cx += w + size * .02; });
  ctx.restore();
}
