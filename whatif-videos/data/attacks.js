// =====================================================================
//  ATTACK DESIGN DATABASE: how every fighter moves and how each signature attack actually looks.
//  The engine animates attacks from these records (wind-up pose → release pose, shape, path, size, impact),
//  so a Kamehameha is charged at the hip with cupped hands and pushed out with both palms, a Getsuga is a
//  flying crescent off a downward swing, Amaterasu ignites on the target, Bajrang Gun is a giant fist, etc.
//
//  FIGHTERS  id → { style, travel, stance }
//    style   ninja · saiyan · brawler · swordsman · jedi · caster · gunner · tech · speedster · rubber · beast · cosmic
//    travel  how they cross the battlefield: dash · teleport · fly · jets · swing · leap · float · run
//    stance  idle stance pose (see POSE in engine.html)
//
//  MOVES  id → [open, big, ult], each a design string:
//    "<wind>><release> <form> [path] [wN size] [nN count] [hold:x] [impact] [+lunge] [+leap] [+spin]"
//    wind / release  body poses (engine POSE keys): kame, thrust2, thrust1, sphere, overhead, raise, throwBack, throwFollow,
//                    iai, bladeUp, slashDown, slashAcross, slash2, breath, breathOut, eyes, chestOut, windup, cross, jab,
//                    hook, upper, kick, clap, twoHandOverhead, smashDown, point, hold, gauntletRaise, conduct, claws, bow,
//                    bowRelease, spread, purple, handSign, beast, flowing, gripClose, crouch, guard, glare, bracelets
//    form   beam · sphere · shuriken · volley · bolt · cone · crescent · xslash · barrage · stretch · giantFist · thrown ·
//           swarm · rain · tendril · push · vortex · groundWave · ignite · summon · domain
//    path   straight (default) · arc · spiral · homing · sky (falls from above) · ground (runs along the floor)
//    impact blast · cut · burn · freeze · shock · crush · crater · pierce · bind · drain · erase · seal
//    prop   prop:pistols · prop:grenade · prop:batarang · prop:popgun: the hand-held item the move is done with (the rig
//           swaps the fighter's sword for it while the move plays, so a gun attack is fired from a gun)
//    body   +lunge (closes the distance on release) · +leap (jumps into it) · +spin (spins through it)
// =====================================================================
const FIGHTERS = {
  naruto: ['ninja', 'dash', 'guard'], sasuke: ['ninja', 'teleport', 'guard'], kakashi: ['ninja', 'dash', 'guard'], goku: ['saiyan', 'teleport', 'guard'],
  vegeta: ['saiyan', 'fly', 'guard'], saitama: ['brawler', 'leap', 'idle'], luffy: ['rubber', 'leap', 'guard'], gojo: ['caster', 'teleport', 'idle'],
  tanjiro: ['swordsman', 'dash', 'guard'], allmight: ['brawler', 'leap', 'guard'], superman: ['cosmic', 'fly', 'guard'], batman: ['brawler', 'run', 'guard'],
  wonderwoman: ['swordsman', 'fly', 'guard'], flash: ['speedster', 'run', 'guard'], darkseid: ['cosmic', 'float', 'idle'], greenlantern: ['caster', 'fly', 'guard'],
  joker: ['gunner', 'run', 'idle'], ironman: ['tech', 'jets', 'guard'], spiderman: ['brawler', 'swing', 'guard'], thor: ['cosmic', 'fly', 'guard'],
  hulk: ['brawler', 'leap', 'guard'], thanos: ['cosmic', 'float', 'idle'], strange: ['caster', 'float', 'guard'], wanda: ['caster', 'float', 'guard'],
  cap: ['brawler', 'run', 'guard'], wolverine: ['beast', 'run', 'beast'], deadpool: ['gunner', 'run', 'guard'], blackpanther: ['beast', 'run', 'beast'],
  silversurfer: ['cosmic', 'fly', 'guard'], vader: ['jedi', 'run', 'guard'], yoda: ['jedi', 'leap', 'guard'], sidious: ['jedi', 'float', 'guard'],
  obiwan: ['jedi', 'run', 'guard'], luke: ['jedi', 'leap', 'guard'], mando: ['gunner', 'jets', 'guard'], jinwoo: ['swordsman', 'teleport', 'guard'],
  levi: ['swordsman', 'swing', 'guard'], sukuna: ['caster', 'dash', 'idle'], frieren: ['caster', 'float', 'idle'], itachi: ['ninja', 'teleport', 'idle'],
  madara: ['ninja', 'float', 'guard'], zoro: ['swordsman', 'dash', 'guard'], denji: ['beast', 'run', 'beast'], ichigo: ['swordsman', 'teleport', 'guard'],
  yhwach: ['caster', 'float', 'idle'], garou: ['brawler', 'dash', 'guard'], doom: ['caster', 'float', 'guard'], loki: ['caster', 'teleport', 'idle'],
  venom: ['beast', 'swing', 'beast'], magneto: ['caster', 'float', 'idle'], supergirl: ['cosmic', 'fly', 'guard'], harley: ['brawler', 'run', 'guard'],
  doomsday: ['beast', 'leap', 'beast'], grogu: ['jedi', 'float', 'idle'], mace: ['jedi', 'run', 'guard'], ahsoka: ['jedi', 'leap', 'guard'],
  maul: ['jedi', 'leap', 'guard'], doommcu: ['caster', 'float', 'guard'], shanks: ['swordsman', 'dash', 'idle'], kaido: ['beast', 'fly', 'guard'],
};

const MOVES = {
  naruto: ['sphere>thrust1 sphere w1 hold:sphere drill +lunge', 'raise>throwFollow shuriken w1.5 shock', 'overhead>thrust2 sphere w2.6 blast'],
  sasuke: ['eyes>eyes ignite burn', 'hold>thrust1 bolt w1.3 hold:lightning pierce', 'bow>bowRelease beam w2.2 blast'],
  kakashi: ['hold>thrust1 bolt ground hold:lightning shock', 'eyes>eyes vortex erase', 'hold>thrust1 bolt hold:lightning pierce +lunge'],
  goku: ['thrust2>thrust2 volley n10 blast', 'kame>thrust2 beam w1.3 blast', 'kame>thrust2 beam w2.4 blast'],
  vegeta: ['point>point sphere w1.6 blast', 'kame>thrust2 beam w1.3 blast', 'spread>thrust2 beam w2.6 blast'],
  saitama: ['guard>cross barrage +lunge', 'crouch>upper groundWave w1.6 crater', 'windup>cross beam w3 shock'],
  luffy: ['guard>cross stretch n9 shock', 'throwBack>cross stretch w1.2 burn', 'throwBack>cross giantFist w2.4 crater'],
  gojo: ['point>point vortex drain', 'point>point sphere w1.4 blast', 'purple>point sphere w2.6 erase'],
  tanjiro: ['bladeUp>slashDown crescent w1.2 cut +leap +spin', 'iai>slashAcross crescent w1.1 cut +lunge', 'bladeUp>slashAcross crescent w1.8 burn +lunge +spin'],
  allmight: ['windup>cross push w1.6 shock', 'windup>upper push w2 shock +lunge', 'windup>cross push w2.8 crater +leap'],
  superman: ['eyes>eyes beam n2 w.6 burn', 'breath>breathOut cone w1.3 freeze', 'windup>cross barrage w1.4 crater +lunge'],
  batman: ['throwBack>throwFollow thrown arc n3 cut prop:batarang', 'throwBack>throwFollow swarm arc n6 blast', 'point>point rain sky n12 blast'],
  wonderwoman: ['throwBack>throwFollow tendril arc bind', 'bladeUp>slashDown crescent w1.2 cut +lunge', 'bracelets>thrust2 push w2.6 shock'],
  flash: ['throwBack>throwFollow bolt w1.2 shock', 'guard>jab barrage n12 +lunge', 'windup>cross barrage w2 crater +lunge'],
  darkseid: ['eyes>eyes beam homing n2 w.6 burn', 'eyes>eyes beam homing w1 burn', 'eyes>eyes beam w2.2 erase'],
  greenlantern: ['point>point volley n12 blast', 'windup>cross giantFist w1.6 crater', 'point>point beam w2.2 blast'],
  joker: ['point>point cone w.8 burn', 'throwBack>throwFollow thrown arc n3 blast', 'point>point stretch w1.4 shock prop:glovegun'],
  ironman: ['chestOut>thrust2 swarm homing n14 blast', 'chestOut>chestOut beam w1.4 blast', 'thrust2>thrust2 beam w2.2 blast'],
  spiderman: ['point>point tendril arc n3 bind', 'guard>hook barrage +lunge +spin', 'point>kick barrage w1.4 crater +lunge +leap'],
  thor: ['throwBack>throwFollow thrown spiral crush', 'raise>slashDown bolt sky w1.4 shock', 'raise>slashDown beam sky w2.4 blast'],
  hulk: ['clap>thrust2 push w2 shock', 'overhead>throwFollow thrown arc w1.8 crush', 'twoHandOverhead>smashDown groundWave w2.4 crater +leap'],
  thanos: ['point>point beam w1.2 blast', 'gauntletRaise>point vortex erase', 'gauntletRaise>raise rain sky n10 crater'],
  strange: ['conduct>slashAcross tendril n3 bind', 'conduct>thrust2 vortex crush', 'conduct>thrust2 tendril n6 w1.3 bind'],
  wanda: ['conduct>thrust2 volley n8 blast', 'conduct>thrust2 push w1.8 shock', 'overhead>thrust2 beam w2.2 erase'],
  cap: ['throwBack>throwFollow thrown arc crush', 'guard>jab barrage +lunge', 'overhead>smashDown groundWave w1.6 shock +leap'],
  wolverine: ['beast>slashAcross xslash n3 cut +lunge +leap', 'beast>slash2 xslash n5 cut +lunge', 'beast>slashAcross xslash n8 w1.4 cut +lunge +spin'],
  deadpool: ['thrust2>thrust2 volley n12 pierce prop:pistols', 'throwBack>throwFollow swarm arc n6 blast prop:grenade', 'bladeUp>slashAcross xslash n4 cut +lunge +spin'],
  blackpanther: ['throwBack>throwFollow thrown n3 cut', 'crouch>thrust2 push w2 shock', 'beast>slashAcross xslash n3 w1.4 cut +lunge +leap'],
  silversurfer: ['point>point beam w1 blast', 'conduct>thrust2 vortex erase', 'overhead>thrust2 sphere w2.4 blast'],
  vader: ['throwBack>throwFollow thrown spiral cut', 'point>gripClose push crush', 'bladeUp>slashDown xslash w1.2 cut +lunge'],
  yoda: ['point>thrust1 push w1.4 shock', 'conduct>throwFollow thrown arc w1.8 crush', 'bladeUp>slashAcross xslash n6 cut +lunge +spin +leap'],
  sidious: ['claws>claws bolt w1 shock', 'claws>claws bolt w1.8 shock', 'overhead>claws bolt sky w2 shock'],
  obiwan: ['point>thrust1 push w1.4 shock', 'bladeUp>slash2 xslash n2 cut +lunge', 'bladeUp>slashDown xslash w1.4 cut +leap +lunge'],
  luke: ['point>thrust1 push w1.4 shock', 'iai>slashAcross xslash n3 cut +lunge', 'bladeUp>slashAcross xslash n6 cut +lunge +spin'],
  mando: ['gauntletRaise>point swarm homing n12 blast', 'point>point cone w1 burn', 'bladeUp>slashDown xslash w1.2 cut +lunge'],
  jinwoo: ['raise>raise summon n6 crush', 'point>gripClose push crush', 'raise>point summon n12 crush'],
  levi: ['iai>slashAcross xslash n4 cut +lunge +spin +leap', 'throwBack>throwFollow thrown blast', 'iai>slashAcross xslash n8 cut +lunge +spin +leap'],
  sukuna: ['point>point xslash n4 cut', 'handSign>handSign domain cut', 'handSign>slashAcross crescent w2.6 cut'],
  frieren: ['point>point beam w.8 blast', 'point>point volley n12 blast', 'raise>point beam w2.2 erase'],
  itachi: ['handSign>breathOut sphere w1.6 burn', 'eyes>eyes ignite burn', 'raise>slashDown crescent w2 seal'],
  madara: ['conduct>thrust2 volley n9 erase', 'guard>cross barrage +lunge', 'raise>raise rain sky n1 w3 crater'],
  zoro: ['iai>slashAcross xslash n3 cut +lunge', 'iai>slashAcross xslash n3 w1.4 cut +lunge', 'iai>slashAcross crescent w2.2 cut +lunge +spin'],
  denji: ['beast>slashDown xslash n2 cut +lunge +leap', 'throwBack>slashAcross tendril bind', 'beast>slash2 xslash n6 cut +lunge'],
  ichigo: ['bladeUp>slashDown crescent w1.3 cut', 'bladeUp>slashDown crescent w1.7 cut', 'raise>slashDown beam w2.6 erase'],
  yhwach: ['bow>bowRelease volley n10 pierce', 'bow>bowRelease beam w1 pierce', 'raise>point rain sky n8 blast'],
  garou: ['flowing>cross barrage +lunge', 'chestOut>thrust2 beam w1.6 blast', 'windup>cross sphere w2.4 blast +lunge'],
  doom: ['point>point swarm homing n10 blast', 'conduct>thrust2 bolt w1.2 shock', 'conduct>thrust2 beam w2.2 blast'],
  loki: ['throwBack>throwFollow thrown n3 cut', 'point>point beam w1 blast', 'point>point push w1.2 drain'],
  venom: ['beast>thrust2 tendril n6 bind', 'beast>spread volley n12 pierce', 'beast>slashAcross barrage w1.4 crush +lunge +leap'],
  magneto: ['conduct>thrust2 swarm spiral n12 crush', 'conduct>gripClose vortex crush', 'overhead>thrust2 push w2.8 shock'],
  supergirl: ['eyes>eyes beam n2 w.6 burn', 'clap>thrust2 push w2 shock', 'windup>cross barrage w1.4 crater +lunge'],
  harley: ['point>point volley n10 blast prop:popgun', 'twoHandOverhead>smashDown groundWave w1.3 crush +leap', 'bladeUp>slashAcross barrage crush +lunge +spin'],
  doomsday: ['windup>cross barrage +lunge', 'twoHandOverhead>smashDown groundWave w2 crater', 'windup>cross barrage w2 crater +lunge +leap'],
  grogu: ['point>raise push w.8 bind', 'point>gripClose push w.8 crush', 'point>raise thrown arc w2 crush'],
  mace: ['point>thrust1 push w1.4 shock', 'bladeUp>slash2 xslash n5 cut +lunge', 'iai>slashAcross xslash w1.6 cut +lunge'],
  ahsoka: ['throwBack>throwFollow thrown spiral cut', 'iai>slashAcross xslash n4 cut +lunge +spin', 'iai>slashAcross xslash n8 cut +lunge +spin +leap'],
  maul: ['throwBack>throwFollow thrown spiral cut', 'bladeUp>slash2 xslash n6 cut +lunge +spin', 'point>raise push crush'],
  doommcu: ['conduct>thrust2 bolt w1 shock', 'conduct>thrust2 vortex drain', 'conduct>thrust2 beam w2.4 blast'],
  shanks: ['bladeUp>slashDown crescent w1.6 cut +lunge', 'glare>glare push w3 shock', 'bladeUp>slashAcross crescent w2 cut +lunge'],
  kaido: ['twoHandOverhead>smashDown groundWave w2 crater +lunge +leap', 'breath>breathOut cone w1.8 burn', 'breath>breathOut beam w2.2 blast'],
};

// POWER-UPS: the escalation stages the story builds through: [first power-up, full power]
const POWERUPS = {
  naruto: ['SAGE MODE', 'SIX PATHS SAGE MODE'], sasuke: ['SHARINGAN', 'RINNEGAN SUSANO\'O'], kakashi: ['SHARINGAN', 'MANGEKYŌ SHARINGAN'], goku: ['SUPER SAIYAN BLUE', 'ULTRA INSTINCT'],
  vegeta: ['SUPER SAIYAN BLUE', 'ULTRA EGO'], saitama: ['A LITTLE SERIOUS', 'SERIOUS MODE'], luffy: ['GEAR FOURTH', 'GEAR FIFTH'], gojo: ['SIX EYES', 'UNLIMITED VOID'],
  tanjiro: ['DEMON SLAYER MARK', 'SUN BREATHING'], allmight: ['ONE FOR ALL: 50%', 'ONE FOR ALL: 100%'], superman: ['FULL POWER', 'NO MORE HOLDING BACK'], batman: ['DETECTIVE MODE', 'NO MORE RULES'],
  wonderwoman: ['BRACELETS OFF', 'WARRIOR OF THEMYSCIRA'], flash: ['SPEED FORCE', 'INFINITE MASS'], darkseid: ['OMEGA FORCE', 'TRUE FORM'], greenlantern: ['FULL CHARGE', 'WILLPOWER UNLEASHED'],
  joker: ['NO RULES', 'ONE BAD DAY'], ironman: ['MARK 85', 'NANO OVERDRIVE'], spiderman: ['SPIDER-SENSE', 'NO MORE PULLING PUNCHES'], thor: ['GOD OF THUNDER', 'BIFROST POWER'],
  hulk: ['ANGRIER', 'STRONGEST THERE IS'], thanos: ['FOUR STONES', 'ALL SIX STONES'], strange: ['EYE OF AGAMOTTO', 'SORCERER SUPREME'], wanda: ['CHAOS MAGIC', 'THE SCARLET WITCH'],
  cap: ['SUPER-SOLDIER', 'WORTHY'], wolverine: ['ADAMANTIUM', 'BERSERKER RAGE'], deadpool: ['FOURTH WALL', 'MAXIMUM EFFORT'], blackpanther: ['KINETIC CHARGE', 'HEART-SHAPED HERB'],
  silversurfer: ['POWER COSMIC', 'FULL POWER COSMIC'], vader: ['THE DARK SIDE', 'PURE RAGE'], yoda: ['THE FORCE', 'GRAND MASTER'], sidious: ['THE DARK SIDE', 'UNLIMITED POWER'],
  obiwan: ['SORESU STANCE', 'THE HIGH GROUND'], luke: ['THE FORCE', 'JEDI MASTER'], mando: ['BESKAR ARMOR', 'THE DARKSABER'], jinwoo: ['SHADOW EXTRACTION', 'SHADOW MONARCH'],
  levi: ['ODM GEAR', 'ACKERMAN AWAKENING'], sukuna: ['FIFTEEN FINGERS', 'TRUE FORM'], frieren: ['MANA UNSUPPRESSED', 'FULL MANA'], itachi: ['MANGEKYŌ SHARINGAN', 'SUSANO\'O'],
  madara: ['PERFECT SUSANO\'O', 'TEN-TAILS JINCHŪRIKI'], zoro: ['THREE-SWORD STYLE', 'KING OF HELL'], denji: ['CHAINSAW MAN', 'TRUE CHAINSAW MAN'], ichigo: ['BANKAI', 'FINAL GETSUGA'],
  yhwach: ['THE ALMIGHTY', 'SOUL KING POWER'], garou: ['MONSTER MODE', 'COSMIC FEAR'], doom: ['SORCERY', 'SCIENCE + SORCERY'], loki: ['ILLUSIONS', 'MASTER OF ILLUSION'],
  venom: ['SYMBIOTE SURGE', 'WE ARE VENOM'], magneto: ['MAGNETIC FIELD', 'OMEGA LEVEL'], supergirl: ['SOLAR CHARGE', 'NO MORE HOLDING BACK'], harley: ['UNHINGED', 'COMPLETELY UNHINGED'],
  doomsday: ['ADAPTATION', 'ULTIMATE DOOMSDAY'], grogu: ['THE FORCE', 'THE FORCE (ANGRY)'], mace: ['VAAPAD', 'SHATTERPOINT'], ahsoka: ['THE FORCE', 'WHITE BLADES'],
  maul: ['THE DARK SIDE', 'PURE HATRED'], doommcu: ['SORCERY + SCIENCE', 'GOD EMPEROR'], shanks: ['OBSERVATION HAKI', 'CONQUEROR\'S HAKI'], kaido: ['HYBRID FORM', 'DRAGON FORM'],
};

const FORMS = ['beam', 'sphere', 'shuriken', 'volley', 'bolt', 'cone', 'crescent', 'xslash', 'barrage', 'stretch', 'giantFist', 'thrown', 'swarm', 'rain', 'tendril', 'push', 'vortex', 'groundWave', 'ignite', 'summon', 'domain'];
const PATHS = ['straight', 'arc', 'spiral', 'homing', 'sky', 'ground'];
const IMPACTS = ['blast', 'cut', 'burn', 'freeze', 'shock', 'crush', 'crater', 'pierce', 'bind', 'drain', 'erase', 'seal', 'drill'];
const POSES = ['kame', 'thrust2', 'thrust1', 'sphere', 'overhead', 'raise', 'throwBack', 'throwFollow', 'iai', 'bladeUp', 'slashDown', 'slashAcross', 'slash2', 'breath', 'breathOut', 'eyes', 'chestOut',
  'windup', 'cross', 'jab', 'hook', 'upper', 'kick', 'clap', 'twoHandOverhead', 'smashDown', 'point', 'hold', 'gauntletRaise', 'conduct', 'claws', 'bow', 'bowRelease', 'spread', 'purple', 'handSign',
  'beast', 'flowing', 'gripClose', 'crouch', 'guard', 'glare', 'bracelets', 'idle'];

function parse(str) {
  const tok = str.trim().split(/\s+/), [wind, rel] = tok[0].split('>'), d = { wind, rel, form: tok[1], path: 'straight', size: 1, count: 0, impact: null, lunge: false, leap: false, spin: false, hold: null, prop: null };
  for (const t of tok.slice(2)) {
    if (PATHS.includes(t)) d.path = t; else if (/^w[\d.]+$/.test(t)) d.size = +t.slice(1); else if (/^n\d+$/.test(t)) d.count = +t.slice(1);
    else if (t.startsWith('hold:')) d.hold = t.slice(5); else if (t.startsWith('prop:')) d.prop = t.slice(5); else if (t === '+lunge') d.lunge = true; else if (t === '+leap') d.leap = true; else if (t === '+spin') d.spin = true;
    else if (IMPACTS.includes(t)) d.impact = t; else d.bad = (d.bad || []).concat(t);
  }
  return d;
}
const SLOTS = ['open', 'big', 'ult'];
// attach: every fighter gets F.style/travel/stance and every signature move gets move.design
function attach(chars) {
  for (const c of chars) {
    const f = FIGHTERS[c.id], m = MOVES[c.id];
    if (f) c.anim = { style: f[0], travel: f[1], stance: f[2], powerups: POWERUPS[c.id] || ['POWERING UP', 'FULL POWER'] };
    if (m) SLOTS.forEach((s, i) => { if (c.moves[s] && m[i]) c.moves[s].design = parse(m[i]); });
  }
  return chars;
}
// check: every fighter and move is covered and every attribute is a known value
function problems(chars) {
  const out = [];
  for (const c of chars) {
    if (!FIGHTERS[c.id]) out.push(`${c.id}: no fighter attributes`);
    if (!POWERUPS[c.id]) out.push(`${c.id}: no power-up stages`);
    if (!MOVES[c.id]) { out.push(`${c.id}: no attack designs`); continue; }
    MOVES[c.id].forEach((str, i) => { const d = parse(str), at = `${c.id}.${SLOTS[i]}`;
      if (!POSES.includes(d.wind) || !POSES.includes(d.rel)) out.push(`${at}: unknown pose ${d.wind}>${d.rel}`);
      if (!FORMS.includes(d.form)) out.push(`${at}: unknown form ${d.form}`);
      if (d.bad) out.push(`${at}: unknown attribute(s) ${d.bad.join(', ')}`); });
  }
  for (const id of Object.keys(MOVES)) if (!chars.some(c => c.id === id)) out.push(`${id}: designs for a fighter that does not exist`);
  return out;
}
module.exports = { FIGHTERS, MOVES, POWERUPS, FORMS, PATHS, IMPACTS, POSES, parse, attach, problems };
