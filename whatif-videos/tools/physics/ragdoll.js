// Physics K.O. falls, baked with Rapier (the engine under React Three Rapier).
// A limp 11-body ragdoll in rig units (front = +x, up = +y, side = z; mocap joint names) is launched backwards by the finisher,
// tumbles, hits the ground, bounces and settles. Frames are recorded at 60 fps as the same 20 joints mocap.js produces, so
// rig3d.applyMocap plays them back. Rendering is parallel and out of order, so physics is never run live: it is baked here.
//   node tools/physics/ragdoll.js            -> writes assets/ragdoll/lib.js (window.RAGDOLL)
const R = require('@dimforge/rapier3d-compat');
const fs = require('fs'), path = require('path');

const JN = ['P', 'H0', 'H1', 'K0', 'K1', 'A0', 'A1', 'T0', 'T1', 'NK', 'HD', 'HE', 'S0', 'S1', 'E0', 'E1', 'W0', 'W1', 'F0', 'F1'];
const FPS = 60, SUB = 4, DUR = 4.2, G = 2900, TRAVEL = .8;   // TRAVEL: keeps the body in shot (the camera frames ~1000 px)   // ~1.6x real gravity in rig units (345 u = 1.85 m): anime bodies fall heavy

function bake(v) {
  const world = new R.World({ x: 0, y: -G, z: 0 });
  world.timestep = 1 / (FPS * SUB);
  world.integrationParameters.numSolverIterations = 8;
  if ('lengthUnit' in world.integrationParameters) world.integrationParameters.lengthUnit = 100;   // bodies are ~100 units across, not 1 m
  const ground = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -20, 0));
  world.createCollider(R.ColliderDesc.cuboid(4000, 20, 4000).setFriction(.95).setRestitution(.08), ground);
  const parts = {}, pts = [];   // pts: [joint name, part, local offset]
  const body = (name, c, col, dens = 1, damp = 1.2) => {
    const rb = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...c).setAngularDamping(damp).setLinearDamping(.05).setCcdEnabled(true));
    for (const cd of [].concat(col)) world.createCollider(cd.setDensity(dens).setFriction(.9).setRestitution(.06), rb);
    parts[name] = { rb, c }; return rb;
  };
  const pt = (j, part, wp) => pts.push([j, part, wp.map((x, i) => x - parts[part].c[i])]);   // joint given in world rest coords
  const sph = (a, b, wp) => { const A = parts[a], B = parts[b];
    const j = world.createImpulseJoint(R.JointData.spherical(rel(A, wp), rel(B, wp)), A.rb, B.rb, true); j.setContactsEnabled(false); return j; };
  const hinge = (a, b, wp, lo, hi) => { const A = parts[a], B = parts[b];
    const j = world.createImpulseJoint(R.JointData.revolute(rel(A, wp), rel(B, wp), { x: 0, y: 0, z: 1 }), A.rb, B.rb, true); j.setContactsEnabled(false); j.setLimits(lo, hi); return j; };
  const rel = (P, wp) => ({ x: wp[0] - P.c[0], y: wp[1] - P.c[1], z: wp[2] - P.c[2] });

  // rest pose (standing, arms down); joint world positions match the rig's proportions (hip 165, neck 270, shoulder 262)
  body('pelvis', [0, 172, 0], R.ColliderDesc.cuboid(14, 16, 26), 1.4, 2.5);
  body('torso', [0, 226, 0], R.ColliderDesc.capsule(30, 27), 1.1, 2.5);
  body('head', [0, 300, 0], R.ColliderDesc.ball(26), .9, 3.5);
  [1, -1].forEach((sz, i) => {
    body('ua' + i, [0, 233, 45 * sz], R.ColliderDesc.capsule(19, 10), .8, 1.5);
    body('fa' + i, [0, 170, 45 * sz], R.ColliderDesc.capsule(22, 9), .7, 1.5);
    body('th' + i, [0, 124, 17 * sz], R.ColliderDesc.capsule(29, 12), 1.2, 2);
    body('sh' + i, [0, 45, 17 * sz], [R.ColliderDesc.capsule(26, 11), R.ColliderDesc.cuboid(16, 6, 9).setTranslation(10, -34, 0)], 1, 2);
    pt('S' + i, 'ua' + i, [0, 262, 45 * sz]); pt('E' + i, 'fa' + i, [0, 204, 45 * sz]); pt('W' + i, 'fa' + i, [0, 144, 45 * sz]); pt('F' + i, 'fa' + i, [0, 124, 45 * sz]);
    pt('H' + i, 'th' + i, [0, 165, 17 * sz]); pt('K' + i, 'sh' + i, [0, 83, 17 * sz]); pt('A' + i, 'sh' + i, [0, 10, 17 * sz]); pt('T' + i, 'sh' + i, [30, 10, 17 * sz]);
    sph('torso', 'ua' + i, [0, 262, 45 * sz]);
    hinge('ua' + i, 'fa' + i, [0, 204, 45 * sz], 0, 2.4);      // elbows only fold forward
    sph('pelvis', 'th' + i, [0, 165, 17 * sz]);
    hinge('th' + i, 'sh' + i, [0, 83, 17 * sz], -2.5, 0);      // knees only fold backward
  });
  sph('pelvis', 'torso', [0, 186, 0]); sph('torso', 'head', [0, 274, 0]);
  pt('P', 'pelvis', [0, 172, 0]); pt('NK', 'torso', [0, 270, 0]); pt('HD', 'head', [0, 300, 0]); pt('HE', 'head', [0, 330, 0]);

  // launch: the whole body flies back and up, the struck part (chest or head) harder, tipping it into a backward tumble
  // one rigid motion for the whole body: v_i = v + w x (c_i - com), so the joints carry it instead of fighting it
  const com = [0, 175, 0], w = [v.twist * .3, v.twist, v.flip];
  for (const k in parts) { const rb = parts[k].rb, c = parts[k].c, r = [c[0] - com[0], c[1] - com[1], c[2] - com[2]], up = (c[1] - 100) / 200;
    const wr = [w[1] * r[2] - w[2] * r[1], w[2] * r[0] - w[0] * r[2], w[0] * r[1] - w[1] * r[0]];
    rb.setLinvel({ x: -v.back * (1 + v.lean * up) + wr[0], y: v.up + wr[1], z: v.side * up + wr[2] }, true);
    rb.setAngvel({ x: w[0], y: w[1], z: w[2] }, true); }
  const hit = parts[v.at === 'head' ? 'head' : 'torso'].rb, hv = hit.linvel(); hit.setLinvel({ x: hv.x - v.punch, y: hv.y + v.punch * .25, z: hv.z }, true);

  const frames = [], q = new R.Quaternion(0, 0, 0, 1);
  const rot = (r, o) => { const x = o[0], y = o[1], z = o[2], ix = r.w * x + r.y * z - r.z * y, iy = r.w * y + r.z * x - r.x * z, iz = r.w * z + r.x * y - r.y * x, iw = -r.x * x - r.y * y - r.z * z;
    return [ix * r.w + iw * -r.x + iy * -r.z - iz * -r.y, iy * r.w + iw * -r.y + iz * -r.x - ix * -r.z, iz * r.w + iw * -r.z + ix * -r.y - iy * -r.x]; };
  let rest = 0, settle = DUR;
  for (let f = 0; f < DUR * FPS; f++) {
    const J = {}; for (const [j, p, o] of pts) { const rb = parts[p].rb, t = rb.translation(), r = rb.rotation(), w = rot(r, o); J[j] = [t.x + w[0], t.y + w[1], t.z + w[2]]; }
    frames.push(JN.flatMap(j => J[j].map(x => Math.round(x))));
    let ke = 0; for (const k in parts) { const lv = parts[k].rb.linvel(); ke += lv.x * lv.x + lv.y * lv.y + lv.z * lv.z; }
    if (f > 30 && ke < 400 * 11) { if (++rest === 12 && settle === DUR) settle = f / FPS; } else rest = 0;
    for (let s = 0; s < SUB; s++) world.step();
  }
  // where the body first touches down (lowest joint under 40 u after the apex) -> the engine syncs the ground-slam FX to it
  let land = 0; for (let f = 10; f < frames.length; f++) { const ys = frames[f].filter((_, i) => i % 3 === 1); if (Math.min(...ys) < 40 && frames[f][1] < 150) { land = f / FPS; break; } }
  world.free();
  return { f: frames, land: +land.toFixed(3), settle: +settle.toFixed(3) };
}

// a few distinct falls; the engine picks one per matchup (by finisher type and a hash of the id)
const VARIANTS = {
  'blast-flip':   { back: 380, up: 1150, lean: .35, side: 40, twist: .4, flip: 6.5, punch: 260, at: 'chest' },   // beam / blast: launched, backflips, slams
  'blast-spin':   { back: 420, up: 1000, lean: .25, side: -90, twist: 3.2, flip: 4.5, punch: 220, at: 'chest' },  // corkscrews through the air
  'uppercut':     { back: 180, up: 1450, lean: .1, side: 20, twist: .8, flip: 7.5, punch: 300, at: 'head' },      // launched straight up, head first
  'straight':     { back: 480, up: 700, lean: .5, side: -30, twist: .3, flip: 3.2, punch: 340, at: 'chest' },     // a straight blow: low and long, skids
  'slash':        { back: 340, up: 900, lean: .3, side: 120, twist: -2.2, flip: 3.8, punch: 200, at: 'chest' },   // cut down: spins off to the side
  'crumple':      { back: 140, up: 260, lean: .2, side: 15, twist: .3, flip: 1.4, punch: 80, at: 'head' },       // stoic finish: a short stagger, then folds
};

(async () => {
  await R.init();
  // a K.O. must end lying down: if a fall comes to rest with the spine raised (sitting heap), nudge its tumble and re-bake
  const upness = c => { const f = c.f[c.f.length - 1], P = f.slice(0, 3), N = f.slice(27, 30), d = [N[0] - P[0], N[1] - P[1], N[2] - P[2]]; return d[1] / Math.hypot(...d); };
  const out = {}; for (const [k, v0] of Object.entries(VARIANTS)) {
    let best = null; for (const m of [1, .9, 1.1, .8, 1.2, .7, 1.3]) { const c = bake({ ...v0, flip: v0.flip * m, back: v0.back * TRAVEL }); c.up = upness(c); c.m = m;
      if (!best || c.up < best.up) best = c; if (c.up < .2) break; }
    out[k] = best; console.log(k.padEnd(11), 'flip x' + best.m, ' land', best.land, 's  settle', best.settle, 's  spine', best.up.toFixed(2), ' travel', best.f.at(-1)[0]); delete best.up; delete best.m; }
  const dst = path.join(__dirname, '../../assets/ragdoll/lib.js'); fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, 'window.RAGDOLL=' + JSON.stringify({ fps: FPS, joints: JN, clips: out }) + ';');
  console.log('wrote', dst, (fs.statSync(dst).size / 1024).toFixed(0), 'KB');
})();
