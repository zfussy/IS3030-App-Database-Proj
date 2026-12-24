// The fight director: plans every fight step by step (how they meet, every blow, the camera of every beat) before a frame is drawn.
// A hand-written plan in data/directions.js wins; a matchup without one gets an automatic plan that respects what each fighter can
// do and never repeats the previous video's styles. The engine and the SFX both play the result (spec.fight.choreo).
// The story anchors (opener 2.0, counter 6.0, clash end, ult 17.5, K.O. 18.0) are fixed: the narration sits on them.
const DIRECTIONS = require('../data/directions');
const FISTS = ['jab', 'cross', 'hook', 'upper', 'kick', 'airkick'], CUTS = ['kesa', 'yoko', 'kiriage', 'tsuki'];
const BLADES = ['saber', 'katana', 'sword', 'axe', 'cleaver', 'staff', 'tensa', 'chokuto', 'odm', 'saberstaff', 'kanabo', 'dagger'];   // = engine.html BLADES
const ENTER = ['stand', 'walk', 'run', 'drop', 'descend', 'blink'], MEET_SHOTS = ['faces', 'arrive', 'wide', 'low'];
const EX = ['ground', 'rush', 'air', 'blink'], CL = ['ground', 'orbit', 'sky'], LAST = ['parry', 'dodge', 'clash'];
// camera per beat, on top of the engine's keyframes: orbit offset, height ×, distance ×, dutch ×, extra orbit over the beat
const SHOTS = { close: { psi: 0, h: .8, d: .84, roll: 1.2, sweep: 0 }, wide: { psi: -.15, h: 1.25, d: 1.25, roll: .5, sweep: 0 }, low: { psi: .1, h: .35, d: .95, roll: 1.3, sweep: 0 },
  high: { psi: -.2, h: 2.1, d: 1.1, roll: .6, sweep: 0 }, over: { psi: .6, h: 1.1, d: .92, roll: 1, sweep: 0 }, sweep: { psi: -.45, h: 1, d: 1, roll: 1, sweep: .9 } };
const BEATS = { opener: [0, 4], exchange: [4, 6.45], crash: [6.45, 7.9], clash: [7.9, 12.35], build: [12.35, 17], finish: [17, 22.1] };
const EXW = [4.5, 5.48], CLW = [9.56, 10.98], GAP = .1;   // where the blows go; never closer than 0.1 beat-units

const bladed = F => !!(F.look.weapon && BLADES.includes(F.look.weapon.type));
const powered = F => (F.canon || {}).powers !== false, trav = F => (F.anim || {}).travel, sty = F => (F.anim || {}).style;
const flier = F => !!F.look.flies || ['fly', 'float', 'jets'].includes(trav(F));
const airborne = F => powered(F) && (flier(F) || ['leap', 'teleport', 'swing', 'dash'].includes(trav(F)));
const blinker = F => trav(F) === 'teleport' || ['ninja', 'speedster'].includes(sty(F));
const canEnter = (F, e) => e === 'descend' ? flier(F) : e === 'drop' ? airborne(F) : e === 'blink' ? blinker(F) : ENTER.includes(e);
const strikes = F => bladed(F) ? [...CUTS, 'kick'] : FISTS;
const plain = s => String(s).replace(/\*/g, '');

// 'a cross block' lines → times, sides, strikes, results. A 'pause' holds for an extra beat before the next blow.
function blows(list, [t0, t1], F, errs, where, min = 3) {
  const out = { t: [], by: [], mv: [], hit: [] }, at = []; let u = 0;
  for (const line of list) {
    if (line === 'pause') { u += .9; continue; }
    const [by, mv, res = 'block'] = line.split(/\s+/);
    if (!F[by]) { errs.push(`${where}: "${line}" must start with a or b`); continue; }
    if (![...FISTS, ...CUTS].includes(mv)) errs.push(`${where}: unknown strike "${mv}"`);
    else if (CUTS.includes(mv) && !bladed(F[by])) errs.push(`${where}: ${F[by].short} has no blade for "${mv}"`);
    if (!['hit', 'block'].includes(res)) errs.push(`${where}: "${line}" must end in hit or block`);
    at.push(u); u += 1; out.by.push(by); out.mv.push(mv); out.hit.push(res);
  }
  const span = at[at.length - 1] || 1; out.t = at.map(x => +(t0 + (t1 - t0) * x / span).toFixed(3));
  if (at.length < min) errs.push(`${where}: at least ${min} blows`);
  if (out.t.some((t, i) => i && t - out.t[i - 1] < GAP - 1e-6)) errs.push(`${where}: too many blows (closer than ${GAP})`);
  if (min > 2 && new Set(out.by).size < 2) errs.push(`${where}: only one side ever strikes`);
  if (out.mv.some((m, i) => i > 1 && m === out.mv[i - 1] && m === out.mv[i - 2])) errs.push(`${where}: the same strike three times in a row`);
  return out;
}

// ROUNDS: whole set pieces (staged in rounds.js). slot = where in the fight: start (right after they meet), mid (after the first
// transformations), late (before the big move), peak (just before the winner's last transformation)
const SLOTS = { start: { at: 0, before: true }, mid: { at: 3.9 }, late: { at: 7.9, before: true }, peak: { at: 12.9, before: true } }, ARENAS = ['rift', 'dunes', 'cosmos', 'inferno', 'rain', 'frost'], FSU = 1.42;
const shooter = F => ['caster', 'saiyan', 'cosmic', 'tech', 'gunner', 'ninja'].includes(sty(F));
const ROUNDS = { brawl: () => true, chase: () => true, cross: () => true, throw: () => true, sky: (F, G) => airborne(F) && airborne(G), juggle: F => airborne(F), ambush: F => blinker(F), siege: F => shooter(F) };
function rounds(list, F, errs) {
  return (list || []).map(R => { const w = `round ${R.type}`, o = R.by === 'a' ? 'b' : 'a', dur = R.dur || 3.4, D = +(dur / FSU).toFixed(3), bad = (ok, m) => { if (!ok) errs.push(`${w}: ${m}`); };
    if (!ROUNDS[R.type] || !F[R.by] || !SLOTS[R.slot]) { errs.push(`${w}: needs a known type, by a|b and slot ${Object.keys(SLOTS).join('|')}`); return null; }
    bad(ROUNDS[R.type](F[R.by], F[o]), `${F[R.by].short} can't do this`); bad(ARENAS.includes(R.arena), `unknown arena "${R.arena}"`); bad(plain(R.line || '').length <= dur * 15 - 3, `line too long for ${dur}s`); bad(!!R.line, 'needs a line');
    const win = { throw: [-D + .5, -D * .62], siege: [-D * .3, -.3], juggle: [-D + .45, -.75], cross: [-D + .4, -.35] }[R.type] || [-D + .5, -.35], B = blows(R.blows, win, F, errs, w, ['throw', 'siege', 'juggle'].includes(R.type) ? 2 : 3);
    if (R.type === 'cross' && B.t.some((t, i) => i && t - B.t[i - 1] < .24)) errs.push(`${w}: too many passes`);
    const X = R.type === 'throw' ? { grab: +(-D * .55).toFixed(3), rel: +(-D * .3).toFixed(3), land: +(-D * .13).toFixed(3) } : R.type === 'juggle' ? { land: -.45 } : R.type === 'siege' ? { shots: [.35, .6, .85, 1.1].map(x => +(-D + x).toFixed(3)) } : {};
    return { round: true, type: R.type, by: R.by, slot: R.slot, ...SLOTS[R.slot], form: SLOTS[R.slot].at - .01, dur, D, arena: R.arena, line: R.line, blows: B, cam: SHOTS[R.shot] || { psi: 0, h: 1, d: 1, roll: 1 }, ...X };
  }).filter(Boolean);
}

// spec (already holding a, b, winner, fight) + a plan → { choreo, errs }
function compile(spec, d) {
  const F = { a: spec.a, b: spec.b }, f = spec.fight, errs = [], bad = (ok, m) => { if (!ok) errs.push(m); };
  const M = d.meet || {}, both = airborne(F.a) && airborne(F.b);
  for (const s of ['a', 'b']) bad(canEnter(F[s], M[s] || 'stand'), `meet: ${F[s].short} can't enter with "${M[s]}"`);
  bad(MEET_SHOTS.includes(M.shot || 'wide'), `meet: unknown shot "${M.shot}"`); bad(plain(M.line || '').length <= 36, `meet: line is over 36 characters`);
  const X = d.exchange, C = d.clash, close = f.style === 'close', melee = close && f.clash && f.clash.type === 'melee';
  bad(EX.includes(X.style), `exchange: unknown style "${X.style}"`);
  bad(X.style !== 'air' || both, 'exchange: "air" needs two fighters who can get up there'); bad(X.style !== 'blink' || blinker(F.a) || blinker(F.b), 'exchange: "blink" needs a teleporter or speedster');
  const ex = { style: X.style, drive: X.drive || f.counter.by, ...blows(X.blows, EXW, F, errs, 'exchange') };
  bad(ex.hit.includes('hit'), 'exchange: somebody has to get through');
  if (melee) bad(!!C, 'clash: this fight has a melee clash, plan it');
  const cp = C || { style: 'ground', blows: ['a cross', 'b cross', 'a hook'].map(x => x) };
  bad(CL.includes(cp.style), `clash: unknown style "${cp.style}"`); bad(cp.style !== 'sky' || both, 'clash: "sky" needs two fighters who can get up there');
  const cl = { style: cp.style, ...blows(cp.blows, CLW, F, melee ? errs : [], 'clash') };
  bad(LAST.includes(d.last), `last: unknown "${d.last}"`);
  const cams = Object.entries(BEATS).map(([k, [t0, t1]]) => { const s = (d.shots || {})[k] || 'close'; bad(!!SHOTS[s], `shots: unknown shot "${s}" for ${k}`); return { beat: k, shot: s, t0, t1, ...(SHOTS[s] || SHOTS.close) }; });
  for (const k of Object.keys(d.shots || {})) bad(!!BEATS[k], `shots: unknown beat "${k}"`);
  bad(new Set(cams.map(c => c.shot)).size >= 3, 'shots: use at least 3 different shots');
  const n = d.opener === undefined ? 2 : d.opener; bad(n >= 1 && n <= 3, 'opener: 1 to 3 blows');
  const RL = rounds(d.rounds, F, errs); bad(RL.length >= 2, 'rounds: at least 2 set pieces'); bad(new Set(RL.map(x => x.type)).size === RL.length, 'rounds: the same type twice');
  const route = d.route || [1.15, .85];
  return { errs, choreo: { directed: d.auto ? 'auto' : 'hand', concept: d.concept, avoid: d.avoid || [], meet: { a: M.a || 'stand', b: M.b || 'stand', shot: M.shot || 'wide', line: M.line },
    op: [1.0, 1.32, 1.62].slice(0, n), ex, cl, last: { style: d.last, t: 16.12 }, cam: { psi: 0, h: 1, d: 1, roll: 1 }, cams, route, rounds: RL } };
}

// automatic plan: styles come from what the two can do; the previous video's styles (prev = its choreo) are off the table
function auto(spec, r, prev) {
  const F = { a: spec.a, b: spec.b }, both = airborne(F.a) && airborne(F.b), f = spec.fight, oth = s => s === 'a' ? 'b' : 'a';
  const pick = a => a[Math.floor(r() * a.length)], fresh = (a, used) => { const q = a.filter(x => x !== used); return pick(q.length ? q : a); };
  const P = prev || { ex: {}, cl: {}, last: {}, meet: {} };
  const exs = fresh(EX.filter(s => s === 'air' ? both : s === 'blink' ? blinker(F.a) || blinker(F.b) : true), P.ex.style), cls = fresh(CL.filter(s => s !== 'sky' || both), P.cl.style);
  const run = (n, results, lead) => { const L = [], lastMv = {}; let s = pick(['a', 'b']);
    for (let i = 0; i < n; i++) { if (i && r() > .25) s = oth(s); if (lead && r() < .5) s = lead; if (i === n - 1 && new Set(L.filter(x => x !== 'pause').map(x => x[0])).size < 2) s = oth(L.filter(x => x !== 'pause')[0][0]);
      if (i === Math.floor(n * .6)) L.push('pause'); const mv = pick(strikes(F[s]).filter(m => m !== lastMv.m)); lastMv.m = mv; L.push(`${s} ${mv}${results ? (r() < .35 || i === n - 2 ? ' hit' : ' block') : ''}`); } return L; };
  // 2-3 set pieces: types, order, slots and places all drawn fresh; types from the previous video only when nothing else fits
  const shuffle = a => a.map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]), NM = s => (F[s].say || F[s].short).toLowerCase().replace(/(^|[\s-])[a-z]/g, x => x.toUpperCase());
  const LINES = { brawl: (x, y) => [`Toe to toe. Nobody *steps* *back.*`, `${x} and ${y}. *Fists* *only.*`], sky: (x, y) => [`They take it to the *sky.*`, `Now it's a fight in the *air.*`], chase: (x, y) => [`${y} runs. ${x} is *faster.*`, `${x} hunts ${y} *down.*`], cross: () => [`One pass. Then *another.*`, `Blink and you *miss* *it.*`],
    juggle: (x, y) => [`${x} sends ${y} into the *sky.*`, `${y} never touches the *ground.*`], ambush: (x, y) => [`${x} is everywhere at *once.*`, `Left. Right. *Behind* *you.*`], throw: (x, y) => [`${x} grabs ${y} and *lets* *go.*`, `${y} goes *flying.*`], siege: (x, y) => [`${y} walks through *fire.*`, `${x} won't let ${y} *close.*`] };
  const autoRounds = () => { const used = ((prev && prev.rounds) || []).map(x => x.type), cand = shuffle(['a', 'b'].flatMap(by => Object.keys(ROUNDS).filter(t => ROUNDS[t](F[by], F[oth(by)])).map(type => ({ type, by })))).sort((x, y) => used.includes(x.type) - used.includes(y.type));
    const n = 2 + (r() < .5 ? 1 : 0), L = []; for (const c of cand) if (L.length < n && !L.some(x => x.type === c.type)) L.push(c);
    const slots = shuffle(Object.keys(SLOTS)), ar = shuffle(ARENAS);
    return L.map((c, i) => { const o = oth(c.by), mv = (s, no) => pick(strikes(F[s]).filter(m => m !== no)); let ls = null;
      const q = c.type === 'siege' ? [`${o} ${mv(o)} block`, `${o} ${mv(o)} hit`] : c.type === 'throw' ? [`${o} ${mv(o)} block`, `${c.by} ${mv(c.by)} hit`] : [0, 1, 2, 3, ...(['cross', 'juggle'].includes(c.type) ? [] : [4])].map(k => { const s = c.type === 'juggle' ? c.by : k === 2 || (k === 4 && r() < .5) ? o : c.by, m = mv(s, ls); ls = m; return `${s} ${m} ${c.type === 'juggle' || k > 2 ? 'hit' : 'block'}`; });
      if (c.type === 'juggle') q.splice(0, 1, `${c.by} ${bladed(F[c.by]) ? 'kiriage' : 'upper'} hit`);
      const lines = LINES[c.type](NM(c.by), NM(o)).filter(x => plain(x).length <= 48); return { type: c.type, by: c.by, slot: slots[i], arena: ar[i], line: pick(lines.length ? lines : ['Neither one *slows* *down.*']), blows: q, dur: 3.4 }; }); };
  const enter = s => pick(ENTER.filter(e => e !== 'stand' && canEnter(F[s], e))), first = pick(['a', 'b']);
  const m = { [first]: enter(first), [oth(first)]: pick(['stand', 'walk']) }, N = s => (F[s].say || F[s].short).toLowerCase().replace(/(^|[\s-])[a-z]/g, x => x.toUpperCase());
  const say = { drop: n => `${n} drops out of the *sky.*`, descend: n => `${n} floats *down.*`, blink: n => `${n} is already *there.*`, run: n => `${n} comes in *running.*`, walk: n => `${n} walks *in.*` };
  let line = say[m[first]](N(first)); if (plain(line).length > 36) line = 'No words. Just *fists.*';
  const S = Object.keys(SHOTS), shots = {}; let ls = null; for (const k of Object.keys(BEATS)) { shots[k] = fresh(S, ls); ls = shots[k]; }
  if (new Set(Object.values(shots)).size < 3) Object.assign(shots, { opener: 'low', clash: 'sweep', finish: 'wide' });
  return { auto: true, concept: 'Automatic plan (no hand-written direction yet).', meet: { ...m, shot: fresh(['faces', 'arrive', 'low'], P.meet && P.meet.shot), line },
    opener: 1 + Math.floor(r() * 3), exchange: { style: exs, blows: run(5 + Math.floor(r() * 3), true, exs === 'rush' ? f.counter.by : null) }, clash: { style: cls, blows: run(5 + Math.floor(r() * 4), false) },
    last: fresh(LAST, P.last.style), rounds: autoRounds(), shots, route: [(r() < .5 ? -1 : 1) * (.8 + r() * .6), (r() < .5 ? -1 : 1) * (.6 + r() * .5)].map(x => +x.toFixed(3)) };
}

function direct(spec, r, prev) {
  const hand = DIRECTIONS[spec.id], res = compile(spec, hand || auto(spec, r, prev));
  if (res.errs.length) throw new Error(`direction ${spec.id}: ${res.errs.join('; ')}`);
  return res.choreo;
}

// the plan as an ordered list: { x: fight beat-unit, T: video second (before the voice stretches it), beat, text, by? }
const RESULT = { hit: 'lands clean', block: 'is blocked' }, STRIKE = { upper: 'uppercut', airkick: 'flying kick', kesa: 'diagonal cut', yoko: 'flat cut', kiriage: 'rising cut', tsuki: 'thrust' };
const ENTERS = { stand: 'stands waiting', walk: 'walks in', run: 'runs in', drop: 'drops from the sky', descend: 'floats down', blink: 'appears in a blink' };
function steps(spec, FT9) {
  const f = spec.fight, c = f.choreo, N = s => spec[s].short, o = s => s === 'a' ? 'b' : 'a', L = [], add = (x, beat, text, by) => L.push({ x, T: +FT9(spec.tl, x).toFixed(2), beat, text, by });
  const mu = (spec.tl.meet[1] - spec.tl.meet[0]) / spec.tl.fs, close = f.style === 'close', bT = o(f.big.by), W = spec.winner;
  add(-mu * .75, 'MEET', `${N('a')} ${ENTERS[c.meet.a]}. ${N('b')} ${ENTERS[c.meet.b]}.`); add(-.1, 'MEET', 'Face to face. Nobody moves.');
  add(.75, 'OPENER', `${N(f.opener.by)} attacks: ${f.opener.move.name}`); add(2.1, 'OPENER', `${N(o(f.opener.by))} answers: ${f.opener.def.name}`);
  spec.tl.pu.forEach(p => { if (!p.round) { L.push({ x: p.at, T: +(p.t0 + p.dur * .65).toFixed(2), beat: 'POWER-UP', text: `${N(p.side)}: ${((p.line || '').match(/\*[^*]+\*/g) || [p.name]).join(' ').replace(/[*.]/g, '')}` }); return; }
    const T = x => +(p.t0 + (x + p.D) * spec.tl.fs).toFixed(2), beat = `ROUND ${p.type}`, a = N(p.by), b = N(o(p.by)), put = (x, text, by) => L.push({ x: p.at, T: T(x), beat, text, by, round: p });
    put(-p.D + .15, { brawl: 'Toe to toe, circling', sky: 'Both take off', chase: `${b} runs, ${a} hunts`, cross: 'They dash at each other', juggle: `${a} closes in for the launch`, ambush: `${a} vanishes`, throw: `${a} closes in`, siege: `${a} opens fire from range` }[p.type]);
    (p.shots || []).slice(1, 3).forEach(x => put(x + .12, `${b} weaves through a shot`));
    p.blows.t.forEach((x, i) => put(x, `${N(p.blows.by[i])} ${STRIKE[p.blows.mv[i]] || p.blows.mv[i]} ${RESULT[p.blows.hit[i]]}`, p.blows.by[i]));
    if (p.type === 'throw') { put((p.grab + p.rel) / 2, `${a} swings ${b} around`); put((p.rel + p.land) / 2, `${b} is thrown`); } if (p.land != null) put(p.land + .25, `${b} hits the ground`); });
  if (close) c.ex.t.forEach((t, i) => add(t, 'EXCHANGE', `${N(c.ex.by[i])} ${STRIKE[c.ex.mv[i]] || c.ex.mv[i]} ${RESULT[c.ex.hit[i]]}`, c.ex.by[i]));
  add(6.0, 'COUNTER', `${N(f.counter.by)} breaks through: ${f.counter.melee}`); add(7.0, 'CRASH', `${N(o(f.counter.by))} crashes down in a new place`);
  add(8.8, 'BIG MOVE', `${N(f.big.by)}: ${f.big.move.name}`);
  if (close && f.clash && f.clash.type === 'melee') { c.cl.t.forEach((t, i) => add(t, 'CLASH', `${N(c.cl.by[i])} ${STRIKE[c.cl.mv[i]] || c.cl.mv[i]}`, c.cl.by[i])); add(11.25, 'CLASH', `${N(bT)} throws ${N(f.big.by)} out of it`); }
  else if (close && f.clash) { add(10.3, 'CLASH', `${f.big.move.name} against ${(f.clash.move || f.big.def).name}`); add(11.6, 'CLASH', `${N(bT)} wins the push`); }
  else add(9.9, 'DEFENCE', `${N(bT)} answers: ${f.big.def.name}`);
  if (close) add(c.last.t, 'LAST SWING', `${N(o(W))} swings one last time. ${{ parry: `${N(W)} parries`, dodge: `${N(W)} slips it`, clash: 'Both swing, and it locks' }[c.last.style]}`, o(W));
  add(17.4, 'FINISHER', `${N(W)}: ${f.ult.move.name}`); add(18.6, 'K.O.', `${N(o(W))} goes down`); add(21, 'AFTER', `${N(W)} is the one left standing`);
  return L.sort((p, q) => p.T - q.T);
}
function planText(spec, FT9) {
  const c = spec.fight.choreo, shot = Object.fromEntries(c.cams.map(k => [k.beat, k.shot]));
  const camOf = x => x < 0 ? c.meet.shot : (c.cams.find(k => x >= k.t0 && x < k.t1) || {}).shot;
  return [`# ${spec.a.short} vs ${spec.b.short}: the director's plan (${c.directed === 'hand' ? 'hand-written' : 'automatic'})`, '', `**Concept:** ${c.concept}`, '',
    `**Styles:** exchange ${c.ex.style}, ${spec.fight.clash ? (spec.fight.clash.type === 'melee' ? `clash ${c.cl.style}` : 'beam clash') : 'no clash'}, last swing ${c.last.style}`, '', `**Rounds:** ${c.rounds.map(x => `${x.type} (${x.slot})`).join(', ')}`, '',
    '| Time | Beat | What happens | Camera |', '|---|---|---|---|', ...steps(spec, FT9).map(s => `| ${s.T.toFixed(1)}s | ${s.beat} | ${s.text} | ${s.round ? s.round.arena + ' arena' : s.beat === 'POWER-UP' ? 'power-up scene' : camOf(s.x)} |`), '',
    ...(c.avoid.length ? ['**Avoid:**', ...c.avoid.map(x => `- ${x}`), ''] : [])].join('\n');
}
module.exports = { direct, compile, steps, planText, DIRECTIONS };
