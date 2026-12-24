// Real motion capture for the fight scene (CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu; library built by
// tools/mocap_build.py into assets/mocap/lib.js). Each fighter gets a motion timeline built from the fight's impacts:
//  · between attacks: a real boxer's stance (bouncing, shuffling, guard) from the quiet stretches of the boxing takes
//  · each attack: a real recorded punch or kick, placed so its contact frame (fist / foot at full extension) is the impact
//  · a combo: a run of real consecutive strikes from one take, retimed so its first and last contacts match the hits
//  · getting hit: the upper body snaps back around the hips by the blow's power and recovers (additive recoil layer)
// Timelines blend with short crossfades, so the body never pops. MC.at(side, t) returns joints for rig3d's applyMocap.
const MC = (() => {
  const M = window.MOCAP; if (!M) return null;
  const JN = M.joints, NJ = JN.length, FPS = M.fps, C = M.clips;
  const BOX = ['13_17-boxing', '13_18-boxing', '14_01-boxing', '14_02-boxing', '14_03-boxing', '15_13-boxing', '17_10-boxing', '80_10-boxing'].filter(k => C[k]);
  const PUNCH = ['13_17-boxing', '13_18-boxing', '14_01-boxing', '14_02-boxing', '14_03-boxing', '15_13-boxing', '80_10-boxing', '143_23-punching', '144_20-punch-sequence'].filter(k => C[k]);
  const KICK = ['135_04-front-kick', '143_24-kicking', '113_13-punch-and-kick', '141_14-punch-and-kick', '86_01-jumps-kicks-and-punches'].filter(k => C[k]);
  const h = s => { let x = 2166136261; for (const c of String(s)) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x >>> 0) / 4294967296; };
  const sm = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);

  function raw(id, time) {   // joints of a clip at a time (s): centripetal-free Catmull-Rom through the 30 fps frames, so at 60 fps the
    // velocity is continuous (linear interpolation kinks the speed at every capture frame, which reads as a faint shimmer/stutter)
    const c = C[id], x = Math.max(0, Math.min(c.n - 1.001, time * FPS)), i = Math.floor(x), k = x - i, o = new Float32Array(NJ * 3);
    const p0 = c.f[Math.max(0, i - 1)], p1 = c.f[i], p2 = c.f[i + 1], p3 = c.f[Math.min(c.n - 1, i + 2)], k2 = k * k, k3 = k2 * k;
    for (let j = 0; j < NJ * 3; j++) o[j] = .5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * k + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * k2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * k3);
    return o;
  }
  const mix = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const o = new Float32Array(a.length); for (let j = 0; j < a.length; j++) o[j] = a[j] + (b[j] - a[j]) * k; return o; };

  // quiet stance windows: stretches of the boxing takes with no strike for ≥ 1.3 s (trimmed 0.35 s each side)
  const QUIET = [];
  for (const id of BOX) { const ev = C[id].strikes.map(e => e.t), dur = C[id].n / FPS; let prev = 0;
    for (const t of [...ev, dur]) { if (t - prev >= 1.3) QUIET.push({ id, a: prev + .35, b: t - .35 }); prev = t; } }
  // strike pools: { id, t (contact), limb }
  const pool = (ids, limbs) => ids.flatMap(id => C[id].strikes.filter(e => limbs.includes(e.limb.slice(0, 4))).map(e => ({ id, ...e })));
  const FISTS = pool(PUNCH, ['fist']), FEET = pool(KICK, ['foot']);
  const RUNS = [];   // runs of consecutive fist strikes in one take, 0.15–0.6 s apart
  for (const id of PUNCH) { const ev = C[id].strikes.filter(e => e.limb.startsWith('fist')); let run = [ev[0]];
    for (let i = 1; i <= ev.length; i++) { const e = ev[i]; if (e && e.t - run[run.length - 1].t <= .6) run.push(e); else { if (run.length >= 3) RUNS.push({ id, ev: run }); run = e ? [e] : []; } } }

  let TL = null, TLFOR = null; const CACHE = new Map();
  function build() {   // per side: base stance segments + strike segments + recoil list, from the fight's impacts
    const imp = impactsOf(), out = {};
    for (const sd of ['a', 'b']) {
      const oth = sd === 'a' ? 'b' : 'a', seed = (SP.id || '') + sd;
      // base: chain quiet windows from -1 s to 26 s
      const base = []; let t = -1, k = 0;
      if (SP.tl && SP.tl.meet) t = -4;   // the meeting plays before beat 0
      while (t < 26) { const q = QUIET[Math.floor(h(seed + k) * QUIET.length)], len = Math.min(q.b - q.a, 2.2 + 1.6 * h(seed + 'L' + k)); base.push({ t0: t, t1: t + len, id: q.id, a: q.a }); t += len - .3; k++; }
      // attacks this side throws: impacts landing on the other side, clashes, and the opener's dodge ghost
      const plan = imp.filter(x => x.mv && x.by === sd);   // the director's blows: this side throws only its own, each with the planned limb
      const atk = imp.filter(x => !x.mv && !x.land).filter(x => x.at === oth || x.at === 'mid' || (x.at === 'ghost' && SP.fight.opener.by === sd)).map(x => x.t).sort((p, q) => p - q);
      const segs = []; let i = 0;
      while (i < atk.length) { let j = i; while (j + 1 < atk.length && atk[j + 1] - atk[j] < .5) j++;
        const hits = atk.slice(i, j + 1), r = h(seed + 'S' + i);
        if (hits.length >= 3 && RUNS.length) {   // combo: a real run of punches, retimed (first and last contacts on the hits)
          const cand = RUNS.filter(R => R.ev.length >= hits.length), R = (cand.length ? cand : RUNS)[Math.floor(r * (cand.length || RUNS.length))];
          const e0 = R.ev[0].t, e1 = R.ev[Math.min(R.ev.length, hits.length) - 1].t, rate = Math.max(.6, Math.min(2.6, (e1 - e0) / Math.max(.05, hits[hits.length - 1] - hits[0])));
          segs.push({ id: R.id, t0: hits[0] - .4 / rate, t1: hits[hits.length - 1] + .35, src: tt => e0 + (tt - hits[0]) * rate });
        } else hits.forEach((ti, n) => {   // single strikes: a heavy blow sometimes lands as a real kick
          const big = SP.fight && imp.find(x => Math.abs(x.t - ti) < 1e-6 && x.p >= 1.6), useKick = big && FEET.length && h(seed + 'K' + i + n) < .45;
          const P = useKick ? FEET : FISTS, e = P[Math.floor(h(seed + 'E' + i + n) * P.length)];
          segs.push({ id: e.id, t0: ti - .5, t1: ti + .42, src: tt => e.t + (tt - ti) });
        });
        i = j + 1; }
      plan.forEach((x, n) => { const P = /kick/.test(x.mv) && FEET.length ? FEET : FISTS, e = P[Math.floor(h(seed + x.mv + n) * P.length)], pv = plan[n - 1], nx = plan[n + 1];
        const t0 = Math.max(x.t - .5, pv ? pv.t + .3 * (x.t - pv.t) : -9), t1 = Math.min(x.t + .42, nx ? nx.t : 99);   // hand over to the next blow only after this one has landed
        segs.push({ id: e.id, t0, t1, src: tt => e.t + (tt - x.t), wi: Math.min(.2, .7 * (x.t - t0)), wo: Math.min(.24, .6 * (t1 - x.t)) }); });
      const hitsOn = imp.filter(x => x.at === sd || (x.at === 'mid' && !(x.mv && x.by === sd))).map(x => ({ t: x.t, p: x.at === 'mid' ? x.p * .5 : x.p }));
      out[sd] = { base, segs, hitsOn };
    }
    return out;
  }
  function baseAt(B, t) {
    let i = B.findIndex(s => t < s.t1); if (i < 0) i = B.length - 1; const s = B[i], cur = raw(s.id, s.a + (t - s.t0));
    const nx = B[i + 1]; if (nx && t > nx.t0) return mix(cur, raw(nx.id, nx.a + (t - nx.t0)), sm((t - nx.t0) / (s.t1 - nx.t0)));
    return cur;
  }
  function recoil(J, hits, t) {   // upper body snaps back around the hips, then recovers
    let ang = 0; for (const x of hits) { const d = t - x.t; if (d > -.02 && d < .7) ang += Math.min(1.9, x.p) * .32 * sm((d + .02) / .07) * Math.exp(-Math.max(0, d) * 6); }
    if (ang < 1e-3) return J;
    const o = Float32Array.from(J), ip = JN.indexOf('P'), px = J[ip * 3], py = J[ip * 3 + 1] + 40, c = Math.cos(ang), s = Math.sin(ang);
    JN.forEach((k, j) => { if (/^(NK|HD|HE|S|E|W|F)/.test(k)) { const x = J[j * 3] - px, y = J[j * 3 + 1] - py; o[j * 3] = px + c * x - s * y; o[j * 3 + 1] = py + s * x + c * y; } });
    return o;
  }
  function at(sd, t) {
    const key = typeof ROUND !== 'undefined' && ROUND || SP; if (TLFOR !== key) { TL = CACHE.get(key); if (!TL) CACHE.set(key, TL = build()); TLFOR = key; }
    const T = TL[sd]; let J = baseAt(T.base, t);
    for (const g of T.segs) { if (t <= g.t0 || t >= g.t1) continue;
      const w = sm((t - g.t0) / (g.wi || .2)) * sm((g.t1 - t) / (g.wo || .24)); J = mix(J, raw(g.id, g.src(t)), w); }   // wider ease in/out: the body flows into and out of each strike
    J = recoil(J, T.hitsOn, t);
    const o = {}; JN.forEach((k, j) => { o[k] = [J[j * 3], J[j * 3 + 1], J[j * 3 + 2]]; }); return o;
  }
  return { at, raw, QUIET, FISTS, FEET, RUNS };
})();
