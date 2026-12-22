// =====================================================================
//  GPU LAYER (regl / WebGL): what Canvas 2D can't do at 60fps.
//   1) gpuParticles(): up to 120,000 particles per call, positioned entirely in the vertex shader from a fixed random
//      seed + time, so every frame is still a pure function of time (deterministic, renders in parallel workers).
//      Modes: burst (radial explosion with drag + gravity), charge (spiral flow field pulled into a point: energy
//      gathering), embers (rising sparks across the frame), flow (curl-like flow-field streams, algorithmic-art style).
//   2) gpuGrade(): a film-grade pass over the finished frame, one look per franchise (Lemo-Opuscar-style "film styles
//      in code"): split-tone, filmic curve, halation, chromatic aberration, halftone, grain, vignette.
//  Both composite back onto the main 2D canvas. If WebGL is missing everything silently no-ops.
// =====================================================================
const GPU = (() => {
  if (typeof createREGL !== 'function') return null;
  const cvs = document.createElement('canvas'); cvs.width = W; cvs.height = H;
  let regl; try { regl = createREGL({ canvas: cvs, attributes: { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false } }); } catch (e) { return null; }
  const N = 120000, seed = new Float32Array(N * 4); let s = 1234567;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N * 4; i++) seed[i] = r();
  const seedBuf = regl.buffer(seed), NS = 60000, seed2 = new Float32Array(NS * 8), tail = new Float32Array(NS * 2);
  for (let i = 0; i < NS; i++) { for (let j = 0; j < 4; j++) { seed2[i * 8 + j] = seed[i * 4 + j]; seed2[i * 8 + 4 + j] = seed[i * 4 + j]; } tail[i * 2 + 1] = 1; }
  const seed2Buf = regl.buffer(seed2), tailBuf = regl.buffer(tail);
  const MODES = { burst: 0, charge: 1, embers: 2, flow: 3 };
  const particles = regl({
    vert: `precision highp float;
      attribute vec4 seed; uniform float t, mode, scale, life, spread, n; uniform vec2 c, res; uniform vec2 dir;
      varying float a; varying float k;
      #define TAU 6.2831853
      void main() {
        k = seed.z; vec2 p; float al = 1.0;
        if (seed.w > n) { gl_Position = vec4(2.0); gl_PointSize = 0.0; a = 0.0; return; }
        if (mode < .5) {                                   // burst: drag-damped radial throw + gravity, cone along dir if spread < 1
          float an = atan(dir.y, dir.x) + (seed.x - .5) * TAU * spread, sp = mix(300.0, 3000.0, seed.y * seed.y) * scale, kd = 3.0 + 3.0 * seed.z;
          float d = sp * (1.0 - exp(-kd * t)) / kd; p = c + vec2(cos(an), sin(an)) * d + vec2(0.0, 380.0 * scale * t * t * seed.z);
          float lf = life * (.35 + .65 * seed.w / max(n, .001)); al = clamp(1.0 - t / lf, 0.0, 1.0); al *= al;
        } else if (mode < 1.5) {                           // charge: spiral inflow, each particle on its own loop
          float ph = fract(t * (.35 + .5 * seed.z) + seed.y), r0 = (180.0 + 900.0 * seed.x) * scale, rr = r0 * (1.0 - ph) * (1.0 - ph);
          float an = seed.x * TAU * 7.0 + ph * (5.0 + 6.0 * seed.z) + sin(ph * 9.0 + seed.y * 20.0) * .25; p = c + vec2(cos(an), sin(an) * .62) * rr;
          al = smoothstep(0.0, .15, ph) * (1.0 - smoothstep(.85, 1.0, ph));
        } else if (mode < 2.5) {                           // embers: rising sparks across the frame with a lazy sway
          float y = res.y * 1.15 - fract(seed.y + t * (.04 + .12 * seed.z)) * res.y * 1.3;
          p = vec2(seed.x * res.x * 1.2 - res.x * .1 + sin(t * (1.0 + 2.0 * seed.z) + seed.w * 40.0) * 40.0, y);
          al = .35 + .65 * fract(seed.w * 91.0); al *= .5 + .5 * sin(t * 6.0 + seed.x * 50.0);
        } else {                                            // flow: streams following a curl-like field (sum of rotated sines)
          float ph = fract(t * (.12 + .2 * seed.z) + seed.y); vec2 q = c + (vec2(seed.x, seed.w / max(n, .001)) - .5) * res * vec2(1.3, .9) * spread;
          for (int i = 0; i < 6; i++) { float fi = float(i); vec2 v = vec2(sin(q.y * .004 + fi * 1.7 + t * .5), cos(q.x * .004 - fi * 1.3 - t * .4)); q += v * 60.0 * scale * ph; }
          p = q; al = sin(ph * 3.14159);
        }
        a = al; vec2 cl = p / res * 2.0 - 1.0; gl_Position = vec4(cl.x, -cl.y, 0.0, 1.0);
        gl_PointSize = (2.2 + 5.0 * seed.z * seed.z) * (mode < .5 ? 1.0 + 1.2 * (1.0 - al) : 1.0) * clamp(scale, .6, 2.0);
      }`,
    frag: `precision mediump float; uniform vec3 c1, c2; uniform float gain; varying float a; varying float k;
      void main() { vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; float f = (1.0 - r); f *= f;
        vec3 col = mix(c1, c2, k * k) * 1.25 + vec3(1.0) * pow(f, 4.0) * .9; gl_FragColor = vec4(col * f * a * gain, f * a * gain); }`,
    attributes: { seed: seedBuf }, count: N, primitive: 'points',
    uniforms: { t: regl.prop('t'), mode: regl.prop('mode'), scale: regl.prop('scale'), life: regl.prop('life'), spread: regl.prop('spread'), n: regl.prop('n'), c: regl.prop('c'), dir: regl.prop('dir'), res: [W, H], c1: regl.prop('c1'), c2: regl.prop('c2'), gain: regl.prop('gain') },
    blend: { enable: true, func: { src: 'one', dst: 'one' } }, depth: { enable: false },
  });
  // motion-blurred sparks: the same drag+gravity burst, drawn as a line from the spark's position now to where it was
  // a few milliseconds ago, so fast sparks are long streaks and slow ones shrink to dots (shutter-angle motion blur)
  const streaks = regl({
    vert: `precision highp float; attribute vec4 seed; attribute float tl; uniform float t, scale, life, spread, n, shutter; uniform vec2 c, res, dir; varying float a; varying float k; varying float h;
      #define TAU 6.2831853
      void main() { k = seed.z; h = 1.0 - tl; if (seed.w > n) { gl_Position = vec4(2.0); a = 0.0; return; }
        float tt = max(t - tl * shutter, 0.0), an = atan(dir.y, dir.x) + (seed.x - .5) * TAU * spread, sp = mix(400.0, 3400.0, seed.y * seed.y) * scale, kd = 3.0 + 3.0 * seed.z;
        vec2 p = c + vec2(cos(an), sin(an)) * sp * (1.0 - exp(-kd * tt)) / kd + vec2(0.0, 420.0 * scale * tt * tt * seed.z);
        float lf = life * (.35 + .65 * seed.w / max(n, .001)); a = clamp(1.0 - t / lf, 0.0, 1.0);
        vec2 cl = p / res * 2.0 - 1.0; gl_Position = vec4(cl.x, -cl.y, 0.0, 1.0); }`,
    frag: `precision mediump float; uniform vec3 c1, c2; uniform float gain; varying float a; varying float k; varying float h;
      void main() { vec3 col = mix(vec3(1.0), mix(c1, c2, k), .25 + .75 * (1.0 - a)); float al = a * (.25 + .75 * h); gl_FragColor = vec4(col * al * gain, al * gain); }`,
    attributes: { seed: seed2Buf, tl: tailBuf }, count: NS * 2, primitive: 'lines', lineWidth: 1,
    uniforms: { t: regl.prop('t'), scale: regl.prop('scale'), life: regl.prop('life'), spread: regl.prop('spread'), n: regl.prop('n'), shutter: .035, c: regl.prop('c'), dir: regl.prop('dir'), res: [W, H], c1: regl.prop('c1'), c2: regl.prop('c2'), gain: regl.prop('gain') },
    blend: { enable: true, func: { src: 'one', dst: 'one' } }, depth: { enable: false },
  });
  const rgb = h => { const x = parseInt((h || '#ffffff').replace('#', '').slice(0, 6), 16); return [(x >> 16 & 255) / 255, (x >> 8 & 255) / 255, (x & 255) / 255]; };
  // ---- film looks (one per franchise family) ----
  const LOOKS = {
    //            shadows tint        highlight tint     sat   contrast  halftone  ca     grain  vign  halation lift
    blockbuster: { sh: [-.02, .03, .06], hi: [.06, .02, -.05], sat: 1.05, con: 1.10, ht: 0, ca: .0018, gr: .035, vg: .42, hal: .18, lift: .0 },   // Marvel / DC: teal shadows, warm skin highlights
    anime:       { sh: [.00, .00, .05], hi: [.04, .03, .00], sat: 1.18, con: 1.06, ht: .22, ca: .0022, gr: .018, vg: .30, hal: .12, lift: .0 },   // shonen: clean, saturated, halftone dots in the shadows
    seventies:   { sh: [.04, .02, -.02], hi: [.07, .04, -.03], sat: .94, con: 1.02, ht: 0, ca: .0012, gr: .065, vg: .50, hal: .28, lift: .035 }, // Star Wars '77: warm film stock, lifted blacks, heavy grain, halation
    comic:       { sh: [.02, -.01, .05], hi: [.05, .02, -.02], sat: 1.12, con: 1.16, ht: .38, ca: .0026, gr: .02, vg: .38, hal: .10, lift: .0 },   // DC / Marvel comics: inked contrast, Ben-Day dots
    ko:          { sh: [.00, .00, .00], hi: [.00, .00, .00], sat: .35, con: 1.30, ht: .15, ca: .0035, gr: .05, vg: .60, hal: .0, lift: .0 },     // knockout beat: drained colour
  };
  const LOOK_OF = { Marvel: 'blockbuster', DC: 'comic', 'Star Wars': 'seventies' };
  const tex = regl.texture({ width: W, height: H, flipY: true, min: 'linear', mag: 'linear' });
  const grade = regl({
    vert: `precision mediump float; attribute vec2 p; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0.0, 1.0); }`,
    frag: `precision highp float; varying vec2 uv; uniform sampler2D src; uniform vec2 res; uniform float seed, k;
      uniform vec3 sh, hi; uniform float sat, con, ht, ca, gr, vg, hal, lift;
      float h(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 d = uv - .5; float r2 = dot(d, d);
        vec3 c = vec3(texture2D(src, uv - d * ca * 1.6).r, texture2D(src, uv).g, texture2D(src, uv + d * ca * 1.6).b);   // radial chromatic aberration
        vec3 o = texture2D(src, uv).rgb;
        // halation: a red-orange glow bleeding around bright edges (film emulsion)
        vec3 b = vec3(0.0); for (int i = 0; i < 8; i++) { float a = float(i) * .785; b += texture2D(src, uv + vec2(cos(a), sin(a)) * vec2(.006, .0034)).rgb; } b /= 8.0;
        c += max(b - .72, 0.0) * vec3(1.0, .42, .18) * hal * 2.2;
        float l = dot(c, vec3(.2126, .7152, .0722));
        c += sh * (1.0 - smoothstep(.0, .55, l)) + hi * smoothstep(.45, 1.0, l);                   // split tone
        c = mix(vec3(l), c, sat);                                                                   // saturation
        c = (c - .5) * con + .5; c = c * (1.0 - lift) + lift;                                       // contrast + black lift
        if (ht > 0.0) { vec2 g = uv * res / 9.0; vec2 cc = fract(mat2(.7071, -.7071, .7071, .7071) * g) - .5; float dot0 = length(cc);
          float shade = 1.0 - smoothstep(.0, .5, l); c *= 1.0 - ht * shade * (1.0 - smoothstep(.18 + .3 * (1.0 - shade), .26 + .3 * (1.0 - shade), dot0)); }   // Ben-Day dots in the shadows
        c *= 1.0 - vg * smoothstep(.12, .62, r2 * 1.6);                                            // vignette
        c += (h(uv * res + seed) - .5) * gr;                                                        // grain (seeded by frame time)
        gl_FragColor = vec4(mix(o, clamp(c, 0.0, 1.0), k), 1.0);
      }`,
    attributes: { p: [[-1, -1], [1, -1], [-1, 1], [1, 1]] }, count: 4, primitive: 'triangle strip',
    uniforms: Object.assign({ src: tex, res: [W, H], seed: regl.prop('seed'), k: regl.prop('k') }, ...['sh', 'hi', 'sat', 'con', 'ht', 'ca', 'gr', 'vg', 'hal', 'lift'].map(n => ({ [n]: regl.prop(n) }))),
    depth: { enable: false },
  });
  return {
    particles(mode, x, y, t, o = {}) {   // x, y in the CURRENT ctx space; drawn additively in screen space
      if (t < 0) return; const m = ctx.getTransform(), sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f, zs = Math.hypot(m.a, m.b);
      regl.poll(); regl.clear({ color: [0, 0, 0, 0] });
      const P = { t, mode: MODES[mode] ?? 0, scale: (o.scale || 1) * zs, life: o.life || 1.2, spread: o.spread ?? 1, n: o.n ?? 1, c: [sx, sy], dir: o.dir || [1, 0], c1: rgb(o.c1), c2: rgb(o.c2 || o.c1), gain: o.gain ?? 1 };
      if (mode === 'burst') { streaks(P); if (o.dots) particles(Object.assign({}, P, { n: P.n * o.dots, gain: P.gain * .6 })); } else particles(P);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.drawImage(cvs, 0, 0); ctx.restore();
    },
    grade(look, k, seedT) {
      const L = LOOKS[look] || LOOKS.blockbuster; if (k <= 0) return;
      regl.poll(); tex.subimage(cv); grade(Object.assign({ seed: (seedT * 60 % 997) * 1.37, k }, L));
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'copy'; ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.drawImage(cvs, 0, 0); ctx.restore();
    },
    lookOf: F => (F && F.franchise && LOOK_OF[F.franchise]) || 'anime',
  };
})();
// the scene sets the look each frame; drawFrame applies it after postFX (before UI overlays, so text stays crisp)
let GRADE = null;
