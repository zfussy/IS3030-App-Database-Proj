// =====================================================================
//  SCRIPT WRITER: turns two database entries + the scaling verdict
//  into a full video spec: hook, versions, stat rows, fight captions,
//  verdict, sound cues, and a social post caption.
//  Fixed timeline (seconds):  0 hook | 4 versions | 9 stats | 21 fight | 43 verdict | 52 end
// =====================================================================
const S = require('./scaling');

function rng(seedStr) { // deterministic per matchup
  let h = 2166136261; for (const ch of seedStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const star = s => s.split(' ').map(w => `*${w}*`).join(' '); // highlight every word of a name

function buildSpec(a, b, episode = 1) {
  const v = S.decide(a, b);
  const W = v.winner === a.id ? a : b, L = v.winner === a.id ? b : a;
  const r = rng(a.id + '|' + b.id);
  const wSide = W === a ? 'a' : 'b';

  // ---------- stats ----------
  const row = (label, key, lab) => ({
    label, a: a[key], b: b[key], max: key === 'hax' || key === 'skill' || key === 'stam' ? 10 : 11,
    la: lab ? lab(a[key]) : `${a[key]}/10`, lb: lab ? lab(b[key]) : `${b[key]}/10`,
    fa: a.feats[key], fb: b.feats[key],
  });
  const stats = [
    row('ATTACK POTENCY', 'ap', S.apLabel), row('SPEED', 'spd', S.speedLabel), row('DURABILITY', 'dur', S.apLabel),
    row('ABILITIES', 'hax'), row('FIGHT IQ', 'skill'), row('STAMINA', 'stam'),
  ];
  const winsW = stats.filter(s => (W === a ? s.a > s.b : s.b > s.a)).length;

  // ---------- hook ----------
  const hooks = [
    `Everyone argues about this one. Let's *settle* it.`,
    `Not a popularity contest. *Pure* *power* *scaling.*`,
    `One of them doesn't survive the *first* *minute.*`,
    `The comments have been *fighting* about this. Here's the *real* answer.`,
    `Hype doesn't win fights. *Feats* *do.*`,
  ];
  const closeHooks = [`This one is *closer* than you think.`, `Honestly? This one is a *nail-biter.*`];
  const hook = v.close ? pick(r, closeHooks) : pick(r, hooks);

  // ---------- fight captions (fight-local seconds 0–22) ----------
  const o = L.moves.open, wd1 = W.moves.def[0], wd2 = W.moves.def[1] || W.moves.def[0];
  const big = L.moves.big, ult = W.moves.ult;
  const opener = [
    `${L.short} opens with ${star(o.name)}.`,
    `${L.short} strikes first: ${star(o.name)}!`,
    `No warm-up. ${L.short} fires ${star(o.name)}.`,
  ];
  const defLine = {
    clones: [`...but that was a ${star(wd1.name.replace(/S$/, ''))}. There are hundreds more.`, `Poof. A clone. The real ${W.short} is watching.`],
    shield: [`${W.short}'s ${star(wd1.name)} eats every hit.`, `${star(wd1.name)}. Not even a scratch.`],
    dodge: [`${star(wd1.name)}. ${W.short} was never there.`, `Missed. ${W.short} is ${star(S.speedLabel(W.spd).toUpperCase())}.`],
    tank: [`${W.short} just... takes it. ${star(wd1.name)}.`, `Direct hit. ${W.short} doesn't even blink.`],
    phase: [`${star(wd1.name)}: it passes straight through.`],
    regen: [`It lands, and ${W.short} heals it in a second. ${star(wd1.name)}.`],
  };
  const speedGap = W.spd - L.spd;
  const counter = v.close
    ? [`${L.short} lands a clean ${star(L.moves.melee)}! ${W.short} actually felt that.`, `${star(L.moves.melee)} connects! This is a real fight.`]
    : speedGap >= 1
      ? [`${W.short} closes the gap: ${star(S.speedLabel(W.spd).toUpperCase())} vs ${S.speedLabel(L.spd).toLowerCase()}.`, `Too slow. ${W.short}'s ${star(W.moves.melee)} lands before ${L.short} can react.`]
      : [`${W.short} answers with ${star(W.moves.melee)}. ${L.short} goes flying.`, `${star(W.moves.melee)}! ${W.short} hits harder. Way harder.`];
  const bigLine = [`${L.short} goes all in: ${star(big.name)}.`, `Desperation move: ${star(big.name)}!`, `Everything ${L.short} has: ${star(big.name)}.`];
  const bigDef = {
    clones: [`More clones. ${W.short} isn't even in range.`],
    shield: [`${star(wd2.name)} holds. Zero damage.`, `${W.short} blocks it with ${star(wd2.name)}.`],
    dodge: [`${star(wd2.name)}. Too slow to land.`, `${W.short} sidesteps. ${star(wd2.name)}.`],
    tank: [`${W.short} walks through it. ${star(wd2.name)}.`, `It hits. Nothing happens. ${star(wd2.name)}.`],
    phase: [`${star(wd2.name)}: nothing to hit.`],
    regen: [`It lands, and ${star(wd2.name)} undoes it.`],
  };
  const ultLine = [`Now ${W.short} ends it: ${star(ult.name)}.`, `${W.short} stops playing: ${star(ult.name)}.`, `Finisher: ${star(ult.name)}.`];
  const tierW = S.apLabel(W.ap), tierLd = S.apLabel(L.dur);
  const koLine = v.cantScratch
    ? [`${star(tierW.toUpperCase())} power vs ${tierLd.toLowerCase()} durability. ${star(L.short + ' IS DOWN.')}`]
    : v.close
      ? [`${L.short} almost had it, but ${star(L.short + ' IS DOWN.')}`, `Closer than expected... ${star(L.short + ' IS DOWN.')}`]
      : [`${L.short} can't tank ${star(tierW.toUpperCase())} output. ${star(L.short + ' IS DOWN.')}`, `Not even close. ${star(L.short + ' IS DOWN.')}`];

  const fight = {
    opener: { by: L === a ? 'a' : 'b', move: o, def: wd1 },
    counter: { by: v.close ? (L === a ? 'a' : 'b') : wSide, melee: v.close ? L.moves.melee : W.moves.melee },
    big: { by: L === a ? 'a' : 'b', move: big, def: wd2 },
    ult: { by: wSide, move: ult },
    captions: [
      { t0: 0, t1: 2.2, text: pick(r, opener), round: 'ROUND 1' },
      { t0: 2.2, t1: 4.0, text: pick(r, defLine[wd1.kind]) },
      { t0: 4.0, t1: 5.7, text: v.close ? `${W.short} goes for the kill...` : `${W.short} doesn't wait.` , round: 'ROUND 2' },
      { t0: 5.7, t1: 8.0, text: pick(r, counter) },
      { t0: 8.0, t1: 10.0, text: pick(r, bigLine), round: 'ROUND 3' },
      { t0: 10.0, t1: 13.0, text: pick(r, bigDef[wd2.kind]) },
      { t0: 13.0, t1: 15.6, text: pick(r, ultLine), round: 'FINAL ROUND' },
      { t0: 15.6, t1: 18.0, text: pick(r, v.close
        ? [`${L.short} throws everything at it with ${star(L.moves.open.name)}...`, `${L.short} fires back! Can it stop this?`]
        : [`${L.short} panics: ${star(L.moves.open.name)}. Does nothing.`, `${L.short} fires everything. ${star("Doesn't")} ${star('matter.')}`]) },
      { t0: 18.3, t1: 22.0, text: pick(r, koLine) },
    ],
  };

  // ---------- verdict reasons from the biggest real gaps ----------
  const reasons = [];
  if (v.cantScratch) reasons.push(`${L.short} can't even scratch ${W.short}`);
  if (W.ap - L.ap >= 0.5) reasons.push(`Power: ${S.apLabel(W.ap)} vs ${S.apLabel(L.ap)}`);
  if (W.spd - L.spd >= 0.5) reasons.push(`Speed: ${S.speedLabel(W.spd)} vs ${S.speedLabel(L.spd)}`);
  if (W.dur - L.dur >= 0.5) reasons.push(`Durability: ${S.apLabel(W.dur)} vs ${S.apLabel(L.dur)}`);
  v.counters.filter(n => !/not enough/.test(n)).forEach(n => reasons.push(n.charAt(0).toUpperCase() + n.slice(1)));
  if (W.hax - L.hax >= 2) reasons.push(`Abilities: ${W.feats.hax}`);
  if (W.skill - L.skill >= 2) reasons.push(`Fight IQ: ${W.feats.skill}`);
  if (reasons.length < 3 && L.intel > W.intel) reasons.push(`${L.short} is smarter, but it isn't enough`);
  if (reasons.length < 3) reasons.push(`${W.short} wins ${winsW} of 6 categories`);
  const shortReasons = reasons.slice(0, 3);

  const flip = v.close
    ? [`COULD IT FLIP?`, `YES: ${L.short} TAKES ${10 - v.tenths} IN 10. RUN IT BACK?`]
    : v.cantScratch
      ? [`COULD IT FLIP?`, `NO. DIFFERENT TIERS ENTIRELY.`]
      : [`COULD IT FLIP?`, `ONLY WITH A STRONGER VERSION OF ${L.short}`];
  const ctas = ['WHO SHOULD FIGHT NEXT?', 'COMMENT THE NEXT MATCHUP', 'AGREE? COMMENT BELOW', 'DROP YOUR NEXT MATCHUP'];

  const spec = {
    id: `${a.id}-vs-${b.id}`, episode,
    series: `WHAT IF? #${episode}`,
    hook, tagline: 'POWER-SCALED · VERSIONS STATED · NO BIAS',
    rules: 'Random encounter · No prep · Fight to KO',
    disclaimer: 'Fan-made power-scaling analysis. Not affiliated with any rights holder.',
    a: pub(a), b: pub(b), winner: wSide, verdictInfo: v,
    stats, winsW, fight,
    verdict: { odds: v.odds, reasons: shortReasons, flip, cta: pick(r, ctas) },
  };
  spec.cues = cues(spec);
  spec.post = post(spec, W, L, v);
  spec.narration = narration(spec, a, b, W, L, v);
  return spec;
}

// ---------- narration: one spoken line per beat, timed to the subtitles ----------
// Each line: { t: start (s), end: latest it should finish, text: spoken text, tag: v4 delivery tag }
function say(s) { // make on-screen text speakable
  return s.replace(/\*/g, '')
    .replace(/\(100% OUTPUT\)/gi, 'at a hundred percent output')
    .replace(/(\d+)\/10/g, '$1 out of 10')
    .replace(/\bMassively FTL\+/gi, 'massively faster than light, plus').replace(/\bFTL\b/gi, 'faster than light')
    .replace(/\+/g, ' plus').replace(/\bKO\b/g, 'K.O.').replace(/\bDR\./g, 'Doctor').replace(/·/g, ',')
    .replace(/\(seriously\)/gi, 'seriously').replace(/\(ew\)/gi, '').replace(/ \/ /g, ' or ')
    .replace(/\b[A-Z][A-Z'.-]+\b/g, w => ['KO', 'IQ', 'K.O.'].includes(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())
    .replace(/\bvs\b\.?/gi, 'versus').replace(/\s+/g, ' ').trim();
}
function narration(spec, a, b, W, L, v) {
  const N = [], add = (t, end, text, tag = '') => N.push({ t, end, text: say(text), tag });
  add(0.1, 4.35, `What if ${a.short} fought ${b.short}? ${spec.hook}`, '[excited]');
  add(4.45, 8.95, `${a.short}: ${a.version[0]}. ${b.short}: ${b.version[0]}. Random encounter, no prep.`);
  const st = spec.stats;
  add(9.35, 12.85, `Attack potency: ${st[0].la} versus ${st[0].lb}.`);
  add(12.95, 15.6, `Speed: ${st[1].la} versus ${st[1].lb}.`);
  add(15.7, 18.3, `Durability: ${st[2].la} versus ${st[2].lb}.`);
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
  add(18.4, 21.0, `${W.short} takes ${words[spec.winsW]} of six.`);
  spec.fight.captions.forEach((c, i, arr) => add(21 + c.t0 + .05, 21 + (arr[i + 1] ? arr[i + 1].t0 : 22.8), c.text, i === 8 ? '[shouting]' : i >= 6 ? '[intense]' : ''));
  add(43.3, 45.5, `The winner... ${W.short}! ${v.odds} fights.`, '[shouting]');
  const rs = spec.verdict.reasons, two = rs.slice(0, 2).join('. ');
  add(45.6, 48.8, (say(two).split(' ').length <= 12 ? two : rs[0]).replace(/[.]?$/, '.'));
  const flipSay = v.close ? `${L.short} wins ${10 - v.tenths} in 10.` : v.cantScratch ? `Could it flip? No. Different tiers entirely.` : `Only a stronger ${L.short} flips this.`;
  add(49.0, 51.8, `${flipSay} ${spec.verdict.cta.replace(/\?$/, '?').replace(/([^?])$/, '$1.')}`);
  return N;
}

function pub(c) { // what the renderer needs
  const { id, name, short, color, color2, version, source, look, moves, franchise } = c;
  return { id, name, short, color, color2, version, source, look, moves, franchise, flies: !!look.flies };
}

// Sound cues on the fixed timeline (absolute seconds)
function cues(spec) {
  const F = 21, c = [];
  const add = (t, type, extra = {}) => c.push({ t: +t.toFixed(3), type, ...extra });
  // hook
  add(0, 'riser', { dur: .4 }); add(.2, 'slam'); add(.75, 'whoosh'); add(1.35, 'boom'); add(1.65, 'whoosh'); add(2.45, 'tick');
  // versions
  add(4, 'slam'); add(4.3, 'whoosh'); add(4.9, 'whoosh'); add(5.85, 'stamp');
  // stats
  add(9, 'slam'); const dur = (11.2 - .6) / 6;
  for (let i = 0; i < 6; i++) { add(9 + .5 + i * dur, 'swish'); add(9 + 1.0 + i * dur, 'tick'); }
  add(20.3, 'stamp'); add(20.4, 'riser', { dur: .6 });
  // fight: generic per-kind sounds
  const kindSnd = { missiles: 'launch', blasts: 'pew', beam: 'beam', lightning: 'zap', slash: 'slash', force: 'pulse', web: 'thwip', throw: 'spin', rush: 'punches', flames: 'fire', bomb: 'charge', megabeam: 'beam', storm: 'zap' };
  const f = spec.fight;
  add(F + .3, kindSnd[f.opener.move.kind] || 'whoosh', { dur: 1.6 });
  add(F + 2.0, 'explosion'); add(F + 2.5, f.opener.def.kind === 'clones' ? 'poof' : 'hit');
  add(F + 4.3, 'scan', { dur: 1.3 }); add(F + 5.7, 'whoosh'); add(F + 6.0, 'impact'); add(F + 6.05, 'hit');
  add(F + 8.3, 'charge', { dur: 1.2 }); add(F + 9.5, kindSnd[f.big.move.kind] || 'beam', { dur: 2.1 }); add(F + 9.6, 'hit'); add(F + 11.6, 'whoosh');
  add(F + 13, 'boom'); add(F + 13.2, 'charge', { dur: 4.0 }); add(F + 17.3, kindSnd[f.ult.move.kind] || 'whoosh', { dur: .7 });
  add(F + 18, 'impact'); add(F + 18.05, 'explosion', { big: true }); add(F + 19.6, 'debris', { dur: 2 });
  // verdict
  add(43, 'riser', { dur: .3 }); add(43.3, 'slam'); add(43.8, 'boom'); add(44.8, 'stamp');
  for (let i = 0; i < 3; i++) add(45.6 + i * .9, 'swish');
  add(49, 'tick'); add(50.2, 'slam');
  return c.sort((x, y) => x.t - y.t);
}

function post(spec, W, L, v) {
  const tags = ['#whatif', '#powerscaling', '#versus', '#' + spec.a.short.replace(/[^a-z0-9]/gi, '').toLowerCase(), '#' + spec.b.short.replace(/[^a-z0-9]/gi, '').toLowerCase(),
    '#' + spec.a.franchise.replace(/[^a-z0-9]/gi, '').toLowerCase(), '#' + spec.b.franchise.replace(/[^a-z0-9]/gi, '').toLowerCase(), '#anime', '#marvel', '#dc', '#starwars'];
  return [
    `What if ${spec.a.short} fought ${spec.b.short}? ${W.short} wins ${v.odds} fights.`,
    `Versions: ${spec.a.short} (${spec.a.version.join(', ')}) vs ${spec.b.short} (${spec.b.version.join(', ')}).`,
    `Who should fight next? 👇`,
    [...new Set(tags)].join(' '),
  ].join('\n');
}

module.exports = { buildSpec };
