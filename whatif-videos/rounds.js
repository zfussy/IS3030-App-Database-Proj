// ROUNDS: whole set pieces the director drops into a fight (lib/director.js → spec.tl.pu items with round: true).
// The fight clock stops while a round plays; a round runs on its own clock, fight time -D … 0 (D = its length in beat units), where
// none of the main fight's effects are active, so each one is staged from scratch here: where both fighters are, every blow, the camera.
//   brawl   toe to toe on the ground, circling          sky     the same, high in the air
//   chase   one runs, the other hunts them down          cross   anime dash-throughs: they pass, strike, turn, again
//   juggle  launched into the air, hit on the way up, spiked back down
//   ambush  teleports around a defender who reads them   throw   grabbed, swung around, hurled across the field
//   siege   one fires from range, the other weaves in
// (ROUND, the round on screen, is declared in engine.html: its first frame draws before this file has loaded)
const RD = {
  sgn: R => R.by === 'a' ? 1 : -1,                 // the attacker's forward direction ('a' starts on the left)
  near: (R, t) => { let k = 0; for (const x of R.blows.t) k = Math.max(k, bump(t, x, .2, .04, .24)); return k; },
  mine: (R, sd, t) => { let k = 0; R.blows.t.forEach((x, i) => { k = Math.max(k, bump(t, x, .2, .05, .26) * (R.blows.by[i] === sd ? 1 : .9)); }); return k; },
  impacts(R, Fx) {
    const I = R.blows.t.map((t, k) => { const by = R.blows.by[k], last = k === R.blows.t.length - 1, hit = R.blows.hit[k] === 'hit';
      return { t, p: R.type === 'juggle' && (k === 0 || last) ? 1.5 : last ? 1.2 : hit ? .85 : .55, at: by === 'a' ? 'b' : 'a', col: Fx[by].color, cut: hit && hasBlade(Fx[by]), by, mv: R.blows.mv[k] }; });
    if (R.land != null) I.push({ t: R.land, p: 1.7, at: R.by === 'a' ? 'b' : 'a', col: '#fff1d0', land: true });
    return I.sort((x, y) => x.t - y.t);
  },
  // where a fighter is (metres): lat along the line between them, dep toward the camera side, alt above the ground
  pos(R, sd, t) {
    const D = R.D, q = t + D, s = RD.sgn(R), at = sd === R.by, me = at ? -s : s, nr = RD.near(R, t), T = R.blows.t, i = sd === 'a' ? 0 : 1, wob = .12 * Math.sin(q * 5 + i * 2);
    const open = 1 - eOut(seg(q, 0, .5));
    if (R.type === 'brawl') return [me * (.52 + .5 * (1 - nr) + 2.2 * open), wob, 0];
    if (R.type === 'sky') return [me * (.52 + 1.1 * (1 - nr)), wob, 11 * eOut(seg(q, 0, .5)) + .5 * Math.sin(q * 2.3) + (1 - nr) * .5 * Math.sin(q * 3 + i * 3)];
    if (R.type === 'chase') { const hop = .55 * Math.abs(Math.sin(q * 3.1 + i)) * (1 - nr); return at ? [me * (.5 + 1.5 * (1 - nr) + 1.6 * open), wob, hop] : [me * (.55 + 1.1 * (1 - nr)), -.5 * Math.sin(q * 2.2) * (1 - nr), hop]; }
    if (R.type === 'cross') { let k = 1; for (const x of T) k *= t < x - .04 ? 1 - .83 * eIn(seg(t, x - .2, x - .04)) : t < x + .04 ? .17 - .34 * seg(t, x - .04, x + .04) : -.17 - .83 * eOut(seg(t, x + .04, x + .22));   // in, contact held for a breath, out the other side
      return [me * 2.7 * k, (i ? -1 : 1) * .32, .7 * (1 - Math.abs(k))]; }
    if (R.type === 'juggle') { const n = T.length - 1, up = k => 2.3 * (k + 1), h = u => { if (u < T[0]) return 0; for (let k = 0; k < n; k++) if (u < T[k + 1]) return (k ? up(k - 1) : 0) + (up(k) - (k ? up(k - 1) : 0)) * eOut(seg(u, T[k], T[k + 1])); return up(n - 1) * (1 - eIn(seg(u, T[n], R.land))); };
      const lands = seg(t, R.land, R.land + .4); if (!at) return [me * (.5 + 1.6 * eOut(seg(t, T[n], R.land)) + .8 * eOut(lands)), 0, h(t)];
      let y = 0; for (let k = 1; k <= n; k++) y = lerp(y, h(T[k]) + (k === n ? .35 : 0), eInOut(seg(t, T[k] - .2, T[k] - .03))); return [me * (.55 + 2 * open), 0, y * (1 - eIn(seg(t, R.land - .02, R.land + .5)))]; }
    if (R.type === 'ambush') { if (!at) return [0, 0, 0]; const spots = [[-1, 0], [1, .15], [-.95, .9], [1, .5], [-1, 0], [1, 1.1]]; let k = T.findIndex(x => t < x + .1); if (k < 0) k = T.length - 1; const sp = spots[k % 6]; return [sp[0] * s, .05, sp[1]]; }
    if (R.type === 'throw') { const g = R.grab, rl = R.rel; if (t < g) return [me * (.52 + .5 * (1 - nr) + 2.4 * open), wob, 0]; if (at) return [me * .3, 0, 0];
      const an = 6.283 * 1.5 * eIn(seg(t, g, rl)); if (t < rl) return [me * .3 * -1 + s * 1.15 * Math.cos(an) - s * .6 * 0, 1.15 * Math.sin(an), .55 * seg(t, g, g + .15)];
      const k = seg(t, rl, R.land), sk = eOut(seg(t, R.land, R.land + .4)); return [s * (.85 + 7 * k + 1.6 * sk), 0, .55 * (1 - k) + 2.6 * Math.sin(k * Math.PI)]; }
    if (R.type === 'siege') { if (at) return [me * 3.6, 0, 0]; const k = eInOut(seg(t, R.shots[0] - .1, T[0] - .06)); return [lerp(s * 4.2, -s * 2.6, k) + (1 - nr) * .35 * s * seg(t, T[0], T[0] + .2), 1.5 * Math.sin(q * 6.5) * Math.sin(k * Math.PI), .9 * Math.abs(Math.sin(q * 5)) * Math.sin(k * Math.PI)]; }
    return [me, 0, 0];
  },
  path(t) {
    const R = ROUND, D = R.D, q = t + D, s = RD.sgn(R), S = [R.type === 'chase' ? s * 21 * (q / D) : ['brawl', 'sky'].includes(R.type) ? s * 1.6 * q : 0, 0];
    const lead = {}, depth = {}, fly = {};
    for (const sd of ['a', 'b']) { const p = RD.pos(R, sd, t); lead[sd] = p[0] - (sd === 'a' ? -2.16 : 2.16); depth[sd] = p[1]; fly[sd] = p[2]; }
    const turn = R.type === 'brawl' ? 1.5 : R.type === 'sky' ? 2.4 : 0, ph = turn * eInOut(q / D);   // circling: the whole pair turns, the world swings behind them
    return { S, phi: ph, lead, depth, fly };
  },
  // poses, spins and blinks for both fighters (written into the fight state)
  state(st, t, gt, F) {
    const R = ROUND, q = t + R.D, B = R.blows, sg = RD.sgn(R), tgt = R.by === 'a' ? 'b' : 'a';
    ['a', 'b'].forEach(sd => {
      const S = st[sd], at = sd === R.by, L = [], H = []; S.x = sd === 'a' ? 60 : 1020; S.y = 1300; S.alpha = 1; S.trail = null; S.spin = 0; S.roll = 0; S.squash = 1; S.yaw = undefined; S.aura = .7;
      B.t.forEach((x, k) => { if (B.by[k] === sd) L.push({ t: x, p: POSE[B.mv[k]], w: .1, big: k === B.t.length - 1 }); else H.push({ t: x, kind: B.hit[k], push: 0 }); });
      const p = RD.pos(R, sd, t), p0 = RD.pos(R, sd, t - .05), sp = Math.hypot(p[0] - p0[0], p[1] - p0[1]) / .05, run = blend(POSE.run, walkPose(gt * 17, 1), .45);
      let rest = p[2] > 1.4 && !F[sd].flies ? POSE.air : p[2] > 1.4 ? POSE.hover : POSE.guard;
      const moving = R.type === 'chase' ? 1 : clamp((sp - 2.5) / 3); if (p[2] < 1.4) rest = blend(rest, run, moving);
      if (R.type === 'siege' && at) { const n = R.shots.filter(x => t > x - .13).length, k = n ? bump(t, R.shots[n - 1], .12, .05, .16) : 0; rest = blend(POSE.guard, designPose(F[sd].moves.open, 'rel', POSE.fire), k); }
      S.pose = comboP(t, L, reactP(t, H, rest).p);
      if (R.type === 'juggle' && !at && t > B.t[0]) { const air = 1 - seg(t, R.land + .3, 0); S.pose = blend(S.pose, POSE.hurt, .75 * air); S.roll = -(sd === 'a' ? -1 : 1) * (.7 * Math.sin((t - B.t[0]) * 5) + (t > R.land ? 1.1 * air : 0)) * (sd === 'a' ? 1 : -1); if (t > R.land) S.pose = POSE.kneel; }
      if (R.type === 'ambush' && at) { const nx = B.t.find(x => t < x + .1); if (nx) S.alpha = Math.max(eOut(seg(t, nx - .17, nx - .12)), 0); }
      if (R.type === 'throw' && t >= R.grab) { if (at) S.pose = t < R.rel ? POSE.gripClose || POSE.thrust2 : blend(designThrow(), POSE.guard, seg(t, R.rel + .15, R.rel + .5)); else { S.pose = t < R.land ? POSE.hurt : POSE.kneel; S.roll = t < R.rel ? 0 : t < R.land ? 6.283 * seg(t, R.rel, R.land) : 0; } if (at && t < R.rel) S.spin = 6.283 * 1.5 * eIn(seg(t, R.grab, R.rel)); }
      if (R.type === 'chase' && !at) S.away = 1 - RD.near(R, t);   // the hunted one runs facing away and turns to meet each blow
    });
  },
  mocapW(sd, t) { const R = ROUND; return ['brawl', 'sky'].includes(R.type) ? (R.type === 'sky' ? .75 : 1) : (R.type === 'throw' && t > R.grab) || (R.type === 'juggle' && t > R.blows.t[0] && sd !== R.by) ? 0 : RD.mine(R, sd, t); },
  // fighters look at each other wherever they are; a runner looks where they run
  dir(sd, Pp, st) { const la = -2.16 + Pp.lead.a, lb = 2.16 + Pp.lead.b; let d = (sd === 'a' ? lb - la : la - lb) >= 0 ? 1 : -1; if (ROUND.type === 'cross') { d = 1; const near = RD.near(ROUND, FIGHT_T); if (near < .15) return (sd === 'a' ? lb - la : la - lb) >= 0 ? 1 : -1; const T = ROUND.blows.t.filter(x => x < FIGHT_T).length; d = (sd === 'a' ? 1 : -1) * (T % 2 ? -1 : 1); const nx = ROUND.blows.t.reduce((m, x) => Math.abs(x - FIGHT_T) < Math.abs(m - FIGHT_T) ? x : m); return FIGHT_T > nx ? -d : d; } if (st && st.away > .5) d = -d; return d; },
  keys(sgn) {   // camera: [time, orbit, height, distance, roll, focus, weight]
    const R = ROUND, D = R.D, s = RD.sgn(R), o = R.by === 'a' ? 'b' : 'a', T = R.blows.t, e = 1e-3, m = T[Math.floor(T.length / 2)] - .08;
    if (R.type === 'chase') return [[-D, 1.0 * s, .4, 1.0, .04], [m, .55 * s, .9, .85, 0], [m + e, -.9 * s, .3, .85, -.05], [0, -.3 * s, 1.2, .9, 0]];
    if (R.type === 'cross') return [[-D, .1, .25, 1.0, 0], [m, -.12, .5, .85, .05], [m + e, .75, 1.4, .95, -.06], [0, .3, .5, .85, 0]];
    if (R.type === 'juggle') return [[-D, .4 * s, .2, .85, 0], [T[0] + .12, .2 * s, -1.2, .95, .08], [T[T.length - 1], -.4 * s, -1.4, .85, -.08], [T[T.length - 1] + .06, .3 * s, 2.6, 1.1, 0], [0, .5 * s, .4, .95, 0]];
    if (R.type === 'ambush') return [[-D, -.5, 1.8, 1.15, 0], [m, .4, 1.0, .85, .06], [m + e, -.3, .2, .8, -.06], [0, .1, .4, .9, 0]];
    if (R.type === 'throw') return [[-D, .5 * s, .4, .9, 0], [R.grab, .2 * s, .5, .75, 0], [R.rel, -.3 * s, 1.0, .9, .08], [R.land, -.5 * s, .5, .9, 0, o, .5], [0, -.4 * s, .6, .8, 0, o, .8]];
    if (R.type === 'siege') return [[-D, 1.15 * s, .9, .9, 0], [R.shots[1], .9 * s, .7, .85, .04], [R.shots[1] + e, -1.05 * s, .4, .9, -.04], [T[0] - .15, -.5 * s, .4, .85, 0], [0, .1, .6, .85, .03]];
    return [[-D, -.6, .5, 1.1, 0], [m, .3, .9, .78, .05], [m + e, -.35, .1, .8, -.05], [0, .5, 1.5, .95, 0]];
  },
  fx(st, P, C, t, gt, fsF, F) {
    const R = ROUND, o = R.by === 'a' ? 'b' : 'a', f = SP.fight;
    if (R.type === 'ambush') R.blows.t.forEach((x, k) => { const u = seg(t, x + .08, x + .4); if (u > 0 && u < 1) smokePuff(st[R.by].x, st[R.by].y - 200, u, 1.1, k); });
    if (R.type === 'siege') { const col = mcol(F[R.by].moves.open); R.shots.forEach((x, k) => { const k0 = (t - x) / .2; if (k0 < 0 || k0 > 1.9) return; const p0 = P(R.by), c0 = C(o), ty = c0[1] + (k % 2 ? 130 : -150), dx = (c0[0] - p0[0]) * 1.12, u = Math.min(1, k0), x1 = p0[0] + dx * u, y1 = lerp(p0[1], ty, u);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; if (k0 <= 1) { ctx.lineCap = 'round'; for (let j = 5; j >= 0; j--) { const v = Math.max(0, u - j * .05); ctx.globalAlpha = .5 - j * .07; ctx.strokeStyle = j < 2 ? '#ffffff' : col; ctx.lineWidth = 34 - j * 5; ctx.beginPath(); ctx.moveTo(p0[0] + dx * v, lerp(p0[1], ty, v)); ctx.lineTo(x1, y1); ctx.stroke(); } ctx.globalAlpha = 1; glow(x1, y1, 70, '#ffffff', col, 1); } ctx.restore();
      if (k0 > 1) impactBurst(x1, y1, (k0 - 1) / .9, col, .6); }); }
    if (R.land != null && t >= R.land) smokePuff(st[o].x, st[o].y - 20, seg(t, R.land, R.land + .6), seg(t, 0, 1) + .45, 23);
  },
};
const designThrow = () => POSE.throwFollow || POSE.thrust2;
// a round on screen: k = 0 … 1 through it
function sceneRound(item, k, gt) { ROUND = item; try { sceneFight((k - 1) * item.D, gt); } finally { ROUND = null; } }
