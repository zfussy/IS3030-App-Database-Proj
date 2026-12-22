// =====================================================================
//  INTRO + INTERLUDE SCENES (loaded by engine.html after its main script; uses engine globals)
//   sceneSelect(t, gt)         character-select screen, t = 0 … SP.tl.select length
//   sceneVS(t, gt)             VS splash, t = 0 … SP.tl.vs length
//   scenePowerUp(pu, k, gt)    power-up interlude inside the fight; pu = { side, level, name, dur }, k = 0 … 1
// =====================================================================
function sceneSelect(t, gt) { bgSplit(t); txt('SELECT YOUR FIGHTER', W / 2, 300, 90, '#ffe14a', { stroke: 14 }); }
function sceneVS(t, gt) { bgSplit(t); txt('VS', W / 2, 900, 300, '#fff', { stroke: 24 }); }
function scenePowerUp(pu, k, gt) { const F = pu.side === 'a' ? A : B; bgSplit(gt); drawFighter(F, W / 2, 1500, 1.8, 1, POSE.raise, gt, { aura: 1, palm: 1 }); }
