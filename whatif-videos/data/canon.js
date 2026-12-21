// =====================================================================
//  CANON: the small details that make each fighter read as themselves.
//  Applied to every character at load (whatif.js) and enforced by `node whatif.js check`.
//
//  Character fields
//    aura    true  = visible energy aura (ki, chakra, reiatsu, ...)
//            'ult' = only while transforming / using the ultimate (e.g. Gear 5)
//            false = never glows (no powers, or powers that don't show as light)
//    powers  false = no superpowers at all: no aura, no charge-up glow, no glowing hands, only gadgets and skill
//    flight  'jets' = flies on thrusters (visible flame jets)  ·  'none' = flies with no visible thrust (Kryptonians)
//    stretch true = rubber body: arms really extend on punches, Gatling is a blur of stretched fists
//    sense   true = Spider-sense "tingle" lines around the head when dodging
//    oneEye  look detail: only the left eye has the special eye (Kakashi's Sharingan)
//  Move fields (by slot: open / big / ult / def[0] / def[1])
//    from    where it comes out: 'eyes' | 'mouth' | 'chest' | 'palm' | 'weapon' (default: hand)
//    clear   true = colourless (the Force, air pressure, shockwaves): drawn as a refraction ripple, no hue
//    style   'parry' (defences): blocked with a blade / shield / bracelets / cape, no energy bubble
// =====================================================================
const NOPOW = { aura: false, powers: false };
const JEDI = { aura: false };
const CANON = {
  // --- DC ---
  batman: { ...NOPOW, notes: 'No superpowers. Gadgets, armour and skill only.', moves: { def: [{}, { style: 'parry' }] } },
  joker: { ...NOPOW, notes: 'No powers. Toxin gas, trick weapons.' },
  harley: { ...NOPOW, notes: 'No powers. Mallet, bat, acrobatics.' },
  superman: { aura: false, flight: 'none', notes: 'Heat vision from the eyes, freeze breath from the mouth, no glowing aura, flies with no thrust.',
    moves: { open: { from: 'eyes' }, big: { from: 'mouth' } } },
  supergirl: { aura: false, flight: 'none', notes: 'Heat vision from the eyes; the clap is a colourless shockwave.',
    moves: { open: { from: 'eyes' }, big: { clear: true } } },
  darkseid: { aura: false, notes: 'Omega Beams fire from the eyes.', moves: { open: { from: 'eyes' }, big: { from: 'eyes' }, ult: { from: 'eyes' } } },
  wonderwoman: { aura: false, flight: 'none', notes: 'Bracelets deflect; lasso is golden.', moves: { def: [{ style: 'parry' }, { style: 'parry' }] } },
  flash: { aura: true, notes: 'Yellow Speed Force lightning trails him.' },
  greenlantern: { aura: true, notes: 'Hard-light constructs from the ring.', moves: { open: { from: 'palm' }, ult: { from: 'palm' } } },
  doomsday: { aura: false, notes: 'Pure brute force, bone spikes, adapts. No energy.', moves: { big: { clear: true } } },
  // --- Marvel ---
  cap: { ...NOPOW, notes: 'Super-soldier, not superpowered energy: the shield does everything.', moves: { ult: { clear: true }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  wolverine: { aura: false, notes: 'Adamantium claws and healing. No glow.' },
  deadpool: { ...NOPOW, notes: 'Healing factor only. Guns and katanas.' },
  spiderman: { aura: false, sense: true, notes: 'Webs shoot from the wrists; spider-sense tingles when he dodges.' },
  venom: { aura: false, notes: 'Black symbiote tendrils, no glow.' },
  hulk: { aura: false, notes: 'Strength only. Thunderclap is pure air pressure.', moves: { open: { clear: true } } },
  ironman: { aura: false, flight: 'jets', notes: 'Repulsors from the palms, Unibeam from the chest, boot thrusters.',
    moves: { big: { from: 'chest' }, ult: { from: 'palm' }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  thor: { aura: true, notes: 'Lightning comes from Stormbreaker.', moves: { big: { from: 'weapon' }, ult: { from: 'weapon' } } },
  blackpanther: { aura: false, notes: 'Vibranium suit glows purple only when it releases stored kinetic energy.' },
  magneto: { aura: false, notes: 'Magnetism is invisible; metal moves.', moves: { big: { clear: true } } },
  doom: { aura: true, notes: 'Mystic green energy; armour and tech.' },
  doommcu: { aura: true, notes: 'Mystic green energy from the gauntlets.', moves: { open: { from: 'palm' }, ult: { from: 'palm' } } },
  // --- Star Wars: the Force has no colour. Only sabers and Sith lightning glow. ---
  luke: { ...JEDI, notes: 'Green lightsaber (Return of the Jedi). The Force is invisible.', moves: { open: { clear: true }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  yoda: { ...JEDI, notes: 'Green saber, acrobatic. Force is invisible.', moves: { open: { clear: true }, def: [{ clear: true }, { clear: true }] } },
  obiwan: { ...JEDI, notes: 'Blue saber, Soresu defence. Force is invisible.', moves: { open: { clear: true }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  vader: { ...JEDI, notes: 'Red saber. Force crush/choke is invisible.', moves: { big: { clear: true }, def: [{ style: 'parry' }, { clear: true }] } },
  mace: { ...JEDI, notes: 'Purple saber. Force is invisible.', moves: { open: { clear: true }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  ahsoka: { ...JEDI, notes: 'Twin white sabers. Force is invisible.', moves: { def: [{ style: 'parry' }, {}] } },
  maul: { ...JEDI, notes: 'Red double-bladed saber. Force is invisible.', moves: { ult: { clear: true }, def: [{ style: 'parry' }, { style: 'parry' }] } },
  sidious: { ...JEDI, notes: 'Blue-white Force lightning from the fingertips; the barrier itself is invisible.', moves: { def: [{ clear: true }, { clear: true }] } },
  grogu: { ...JEDI, notes: 'Tiny raised hand; the Force is invisible.', moves: { open: { clear: true }, big: { clear: true }, def: [{ clear: true }, { clear: true }] } },
  mando: { ...NOPOW, flight: 'jets', notes: 'No powers. Beskar, jetpack, gadgets.' },
  // --- Anime ---
  luffy: { aura: 'ult', stretch: true, notes: 'Rubber body: punches stretch across the field; Gatling is a blur of rubber fists; Bajrang Gun is a giant fist, not an energy ball. Gear 5 glows white only in the finale.',
    moves: { open: { fists: true }, ult: { shape: 'fist' } } },
  goku: { aura: true, notes: 'Kamehameha from cupped hands.' },
  vegeta: { aura: true }, naruto: { aura: true, notes: 'Rasengan is a blue sphere in the palm.' },
  sasuke: { aura: 'ult', notes: 'Amaterasu is black flame; Susanoo is purple.' },
  itachi: { aura: 'ult', notes: 'Amaterasu is black flame; Susanoo is red.' },
  madara: { aura: 'ult' },
  kakashi: { aura: false, oneEye: true, notes: 'Sharingan in the left eye only; Raikiri crackles in one hand.' },
  saitama: { aura: false, notes: 'No aura, no charge-up. Serious Punch is pure wind pressure.', moves: { ult: { clear: true } } },
  allmight: { aura: 'ult', notes: 'Smashes are air pressure.', moves: { open: { clear: true } } },
  gojo: { aura: true }, sukuna: { aura: false, notes: 'Cleave and Dismantle are near-invisible slashes.' },
  tanjiro: { aura: false, notes: 'Breathing forms show as water / sun fire on the blade, not an aura.' },
  zoro: { aura: false, notes: 'Three swords, one held in the mouth.', moves: { def: [{}, { style: 'parry' }] } },
  levi: { ...NOPOW, notes: 'No powers. ODM gear and blades.' },
  denji: { aura: false, notes: 'Chainsaws from the head and arms.' },
  ichigo: { aura: true }, frieren: { aura: false, notes: 'She suppresses her mana: no visible aura.' },
  jinwoo: { aura: true }, yhwach: { aura: true }, garou: { aura: true }, kaido: { aura: true }, shanks: { aura: false, notes: 'Conqueror\'s Haki: black lightning, no aura.' },
  // --- Marvel cosmic / magic ---
  thanos: { aura: false }, strange: { aura: false, notes: 'Orange mandala spells from the hands.' }, wanda: { aura: true },
  silversurfer: { aura: true, flight: 'none' }, loki: { aura: false },
};

// what a thrown move actually looks like in flight (engine: drawThrown)
const THROWN = { naruto: ['big', 'rasenshuriken'], batman: ['open', 'batarang'], thor: ['open', 'axe'], hulk: ['big', 'rock'], cap: ['open', 'shield'],
  blackpanther: ['open', 'daggers'], vader: ['open', 'saber'], yoda: ['big', 'pod'], loki: ['open', 'daggers'], grogu: ['ult', 'rock'], ahsoka: ['open', 'saber'], maul: ['open', 'saber2'] };
const RENAME = { thor: { open: 'STORMBREAKER THROW' } };   // Thor carries Stormbreaker in this version, so he throws Stormbreaker
function apply(chars) {
  for (const c of chars) {
    const k = CANON[c.id] || {}; const { moves: mv, ...traits } = k;
    c.canon = { aura: true, powers: true, ...traits };
    for (const slot of ['open', 'big', 'ult']) if (c.moves[slot].fists || c.moves[slot].shape === 'fist') c.moves[slot].skin = c.look.skin;
    if (THROWN[c.id]) { const [slot, shape] = THROWN[c.id]; c.moves[slot].shape = shape; if (c.look.weapon) c.moves[slot].blade = c.look.weapon.color; }
    if (RENAME[c.id]) for (const slot in RENAME[c.id]) c.moves[slot].name = RENAME[c.id][slot];
    if (traits.oneEye) { c.look.eyes = 'sharingan'; c.look.oneEye = true; }
    if (mv) for (const slot of ['open', 'big', 'ult']) if (mv[slot]) Object.assign(c.moves[slot], mv[slot]);
    if (mv && mv.def) mv.def.forEach((d, i) => { if (c.moves.def[i]) Object.assign(c.moves.def[i], d); });
  }
  return chars;
}
// rules `check` enforces: no-power fighters can't throw energy, colourless moves have no glow kinds, ...
function problems(chars) {
  const out = [], ENERGY = ['beam', 'megabeam', 'lightning', 'storm', 'force', 'blasts'];
  for (const c of chars) {
    if (!CANON[c.id]) out.push(`${c.id}: no canon entry (add one in data/canon.js)`);
    const m = c.moves, all = [m.open, m.big, m.ult];
    if (c.canon.powers === false) all.forEach(x => { if (ENERGY.includes(x.kind) && !x.clear && !/GUN|PISTOL|SPRAY|CONFETTI/i.test(x.name)) out.push(`${c.id}: no-powers fighter has energy move ${x.name} (${x.kind})`); });
    if (c.franchise === 'Star Wars' && c.canon.aura) out.push(`${c.id}: Star Wars fighters don't glow`);
    all.forEach(x => { if (x.kind === 'throw' && !x.shape) out.push(`${c.id}: thrown move ${x.name} has no shape`); });
    all.concat(m.def).forEach(x => { if (x.kind === 'force' && c.franchise === 'Star Wars' && !x.clear) out.push(`${c.id}: Force move ${x.name} must be colourless`); });
  }
  return out;
}
module.exports = { CANON, apply, problems };
