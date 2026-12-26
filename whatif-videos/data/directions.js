// The fight director's shot lists, one per matchup (written by hand, like data/stories.js; how-to: ../.claude/agents/fight-director.md).
// Direct, don't describe: say who does what, with which strike, in what order, and what the camera does.
//   concept   the idea of the fight in one line; every choice below must serve it
//   meet      how they come face to face: { a, b: stand | walk | run | drop | descend | blink, shot: faces | arrive | wide | low, line (≤ 36 characters) }
//   opener    how many blocked blows come before the first heavy hit (melee openers only)
//   exchange  { style: ground | rush | air | blink, drive: side that pushes forward (rush), blows: ['a cross block', 'pause', 'b kick hit', ...] }
//   clash     { style: ground | orbit | sky, blows: ['b kesa', ...] }   (melee clashes; a beam clash is played by the two moves)
//   rounds    2-4 whole set pieces that make this fight unlike any other: { type, by, slot, arena, line, blows, dur (3.4 s), shot }
//             type  brawl | sky | chase (by hunts) | cross (dash-throughs) | juggle (by launches) | ambush (by teleports) | throw (by grabs) | siege (by shoots, the other weaves in)
//             slot  start | mid | late | peak    arena  rift | dunes | cosmos | inferno | rain | frost
//   last      parry | dodge | clash
//   shots     camera per beat: close | wide | low | high | over | sweep, for opener, exchange, crash, clash, build, finish
//   avoid     what would break this fight (read by whoever reviews the stills)
// Strikes: jab cross hook upper kick airkick; with a blade also kesa (diagonal cut) yoko (flat cut) kiriage (rising cut) tsuki (thrust).
module.exports = {
  'doommcu-vs-flash': {
    concept: 'Speed that has to come to him. Doom plants himself and walks forward; Barry does all the running and burns out.',
    meet: { a: 'descend', b: 'run', shot: 'arrive', line: 'Doom floats down. Flash won\'t *wait.*' },
    opener: 2,
    exchange: { style: 'rush', drive: 'a', blows: ['a cross block', 'a hook hit', 'pause', 'b jab block', 'a cross block', 'a upper block'] },
    clash: { style: 'orbit', blows: ['b jab', 'b cross', 'b jab', 'b hook', 'b kick', 'b cross', 'pause', 'a cross'] },
    rounds: [
      { type: 'siege', by: 'a', slot: 'mid', arena: 'rain', shot: 'low', line: 'Doom fires. Flash runs *between* *the* *bolts.*', blows: ['b cross hit', 'b kick block'] },
      { type: 'cross', by: 'b', slot: 'late', arena: 'rift', line: 'Four passes in *one* *heartbeat.*', blows: ['b jab block', 'b hook block', 'a cross hit', 'b kick block'] },
      { type: 'throw', by: 'a', slot: 'peak', arena: 'inferno', line: 'Then Doom *catches* *him.*', blows: ['b jab block', 'a hook hit'] },
    ],
    last: 'dodge',
    shots: { opener: 'low', exchange: 'close', crash: 'low', clash: 'sweep', build: 'low', finish: 'wide' },
    avoid: ['Doom running or leaping: he never hurries', 'Doom trading fast flurries with Barry', 'both fighters teleporting'],
  },
  'kakashi-vs-vader': {
    concept: 'A mirror. Whatever Vader throws, the Sharingan throws back a beat later, until Vader stops using his hands.',
    meet: { a: 'stand', b: 'walk', shot: 'faces', line: 'Vader walks in. Kakashi just *waits.*' },
    exchange: { style: 'ground', blows: ['b yoko block', 'a hook block', 'b kiriage block', 'a upper hit', 'pause', 'b kick block', 'a kick hit'] },
    rounds: [
      { type: 'brawl', by: 'b', slot: 'start', arena: 'rift', line: 'Blade against bare hands. He doesn\'t *flinch.*', blows: ['b kesa block', 'b yoko block', 'a kick hit', 'b kiriage block', 'a cross block'] },
      { type: 'ambush', by: 'a', slot: 'late', arena: 'rain', line: 'Left. Right. Behind him. Vader *feels* *it.*', blows: ['a hook block', 'a kick block', 'a jab hit', 'a cross block', 'b yoko hit'] },
    ],
    last: 'parry',
    shots: { opener: 'wide', exchange: 'low', crash: 'high', clash: 'close', build: 'over', finish: 'wide' },
    avoid: ['Vader jumping or flipping: he only walks', 'Kakashi striking first in the exchange', 'colour on the Force'],
  },
  'naruto-vs-thor': {
    concept: 'Two brawlers who start to enjoy it. Every blow gets answered by a bigger one.',
    meet: { a: 'stand', b: 'drop', shot: 'arrive', line: 'Thor hits the ground like *thunder.*' },
    exchange: { style: 'air', blows: ['a jab block', 'a cross hit', 'b kesa block', 'pause', 'a airkick block', 'b yoko hit'] },
    clash: { style: 'ground', blows: ['b kesa', 'b yoko', 'a upper', 'pause', 'b kiriage', 'a cross', 'a hook'] },
    rounds: [
      { type: 'chase', by: 'b', slot: 'mid', arena: 'dunes', line: 'Thor hunts him across the *desert.*', blows: ['b kesa block', 'a kick block', 'b yoko block', 'a hook hit'] },
      { type: 'juggle', by: 'a', slot: 'late', arena: 'frost', line: 'Naruto sends a god into the *sky.*', blows: ['a upper hit', 'a jab hit', 'a hook hit', 'a airkick hit'] },
      { type: 'sky', by: 'b', slot: 'peak', arena: 'cosmos', line: 'Above the clouds, it\'s Thor\'s *home.*', blows: ['b kesa block', 'a cross block', 'b yoko hit', 'a upper block', 'b kiriage hit'] },
    ],
    last: 'clash',
    shots: { opener: 'wide', exchange: 'sweep', crash: 'high', clash: 'close', build: 'low', finish: 'wide' },
    avoid: ['Naruto backing away', 'Thor blocking with bare hands while he holds Stormbreaker', 'teleports on the ground'],
  },
  'thanos-vs-ichigo': {
    concept: 'A mountain and a blade. Ichigo is everywhere; Thanos only ever needs to close his hand once.',
    meet: { a: 'walk', b: 'drop', shot: 'low', line: 'Ichigo lands right in his *way.*' },
    opener: 1,
    exchange: { style: 'blink', blows: ['b kesa block', 'b yoko block', 'a hook block', 'pause', 'b kiriage hit', 'a cross block'] },
    clash: { style: 'ground', blows: ['b kesa', 'a cross', 'b yoko', 'pause', 'b tsuki', 'a upper', 'a hook'] },
    rounds: [
      { type: 'ambush', by: 'b', slot: 'mid', arena: 'rift', line: 'Flash Step. Thanos can\'t *see* *him.*', blows: ['b kesa block', 'b yoko hit', 'b kick block', 'a hook block', 'b kiriage hit'], shot: 'wide' },
      { type: 'throw', by: 'a', slot: 'late', arena: 'dunes', line: 'One mistake. Thanos *grabs* *him.*', blows: ['b kesa block', 'a upper hit'] },
      { type: 'brawl', by: 'a', slot: 'peak', arena: 'cosmos', line: 'He walks *through* the blade.', blows: ['b yoko block', 'a cross hit', 'b kesa block', 'a hook block', 'a upper hit'], shot: 'low' },
    ],
    last: 'parry',
    shots: { opener: 'wide', exchange: 'close', crash: 'high', clash: 'low', build: 'sweep', finish: 'low' },
    avoid: ['Thanos running, leaping or teleporting', 'Ichigo standing still in range', 'an aura on Thanos'],
  },
  'luffy-vs-thor': {
    concept: 'Lightning is useless on rubber, so the god has to fight a laughing kid by hand.',
    meet: { a: 'run', b: 'descend', shot: 'wide', line: 'A god comes down. Luffy runs *at* him.' },
    opener: 3,
    exchange: { style: 'rush', drive: 'a', blows: ['a jab block', 'a cross block', 'a hook hit', 'b kiriage block', 'pause', 'a kick block', 'b kesa hit'] },
    rounds: [
      { type: 'brawl', by: 'a', slot: 'start', arena: 'dunes', line: 'Bare fists against an *axe.*', blows: ['a jab block', 'b yoko block', 'a upper hit', 'b kesa block', 'a kick block'], shot: 'low' },
      { type: 'siege', by: 'b', slot: 'mid', arena: 'rain', line: 'Thor rains thunder. Luffy\'s *laughing.*', blows: ['a cross hit', 'a airkick block'], shot: 'wide' },
      { type: 'juggle', by: 'b', slot: 'late', arena: 'frost', line: 'Thor launches him. He *bounces.*', blows: ['b kiriage hit', 'b yoko hit', 'b kick hit', 'b kesa hit'] },
    ],
    last: 'dodge',
    shots: { opener: 'low', exchange: 'sweep', crash: 'wide', clash: 'wide', build: 'close', finish: 'high' },
    avoid: ['Luffy hurt by lightning itself', 'Luffy looking serious or scared', 'Gear Fifth white before the last transformation'],
  },
  'zoro-vs-gojo': {
    concept: 'One man never moves his feet, the other never lets anyone touch him. Each pass gets an inch closer.',
    meet: { a: 'stand', b: 'blink', shot: 'faces', line: 'Gojo is just suddenly *there.*' },
    opener: 2,
    exchange: { style: 'ground', blows: ['a kesa block', 'a yoko block', 'pause', 'b jab hit', 'a kiriage block', 'b kick block'] },
    clash: { style: 'orbit', blows: ['a kesa', 'b hook', 'a yoko', 'a kiriage', 'pause', 'b cross', 'a tsuki'] },
    rounds: [
      { type: 'siege', by: 'b', slot: 'mid', arena: 'cosmos', line: 'Gojo won\'t let him get *close.*', blows: ['a kesa block', 'a yoko block'], shot: 'low' },
      { type: 'ambush', by: 'b', slot: 'late', arena: 'frost', line: 'He\'s everywhere. So Zoro *listens.*', blows: ['b jab hit', 'b kick block', 'b hook block', 'b cross block', 'a yoko hit'] },
      { type: 'cross', by: 'a', slot: 'peak', arena: 'inferno', line: 'Three passes. Infinity *cracks.*', blows: ['a yoko block', 'b kick block', 'a kiriage hit'], shot: 'wide' },
    ],
    last: 'clash',
    shots: { opener: 'wide', exchange: 'low', crash: 'close', clash: 'sweep', build: 'high', finish: 'low' },
    avoid: ['Zoro teleporting or flying', 'Zoro glowing before King of Hell', 'Gojo looking worried before the peak round'],
  },
  'flash-vs-ichigo': {
    concept: 'The only two people who can keep up with each other. It starts as a race and ends with both of them standing their ground.',
    meet: { a: 'run', b: 'stand', shot: 'faces', line: 'Ichigo blinks. Flash is *there.*' },
    opener: 1,
    exchange: { style: 'rush', drive: 'a', blows: ['a jab block', 'a cross block', 'b yoko block', 'a hook hit', 'pause', 'b kesa block', 'b kiriage hit'] },
    clash: { style: 'orbit', blows: ['b kesa', 'a cross', 'b yoko', 'a jab', 'pause', 'b kiriage', 'a hook'] },
    rounds: [
      { type: 'chase', by: 'b', slot: 'mid', arena: 'rain', line: 'Ichigo hunts a bolt of *lightning.*', blows: ['b kesa block', 'a kick block', 'b yoko hit', 'a cross block'], shot: 'low' },
      { type: 'cross', by: 'a', slot: 'late', arena: 'cosmos', line: 'Too fast to see. Just *sparks.*', blows: ['a jab block', 'b yoko block', 'a hook hit', 'b kiriage hit'], shot: 'wide' },
      { type: 'ambush', by: 'a', slot: 'peak', arena: 'dunes', line: 'Left. Right. *Already* *gone.*', blows: ['a jab hit', 'a cross block', 'b yoko block', 'a kick hit', 'a hook hit'] },
    ],
    last: 'clash',
    shots: { opener: 'wide', exchange: 'sweep', crash: 'low', clash: 'over', build: 'close', finish: 'high' },
    avoid: ['Flash holding a weapon', 'Ichigo in the black Mugetsu form before Final Getsuga', 'either one standing around before the end'],
  },
  'tanjiro-vs-spiderman': {
    concept: 'A blade that smells openings against a body that feels every one coming. Up on the rooftops Peter is home; on the ground Tanjiro is.',
    meet: { a: 'walk', b: 'drop', shot: 'low', line: 'Peter drops in. He likes the *sword.*' },
    opener: 3,
    exchange: { style: 'ground', blows: ['a kesa block', 'b kick block', 'a yoko block', 'pause', 'b jab hit', 'a kiriage block', 'a tsuki hit'] },
    clash: { style: 'sky', blows: ['a yoko', 'b airkick', 'a kesa', 'pause', 'b hook', 'a kiriage', 'b kick'] },
    rounds: [
      { type: 'sky', by: 'b', slot: 'mid', arena: 'rain', line: 'Above the city, Peter is *home.*', blows: ['b airkick block', 'a yoko block', 'b hook hit', 'a kesa block', 'b kick hit'], shot: 'wide' },
      { type: 'brawl', by: 'a', slot: 'late', arena: 'frost', line: 'On the ground, it\'s the blade\'s *turn.*', blows: ['a kesa block', 'a yoko hit', 'b cross block', 'a kiriage block', 'a kick hit'], shot: 'low' },
      { type: 'throw', by: 'b', slot: 'peak', arena: 'inferno', line: 'One web. One long way *down.*', blows: ['a tsuki block', 'b upper hit'] },
    ],
    last: 'dodge',
    shots: { opener: 'low', exchange: 'close', crash: 'high', clash: 'wide', build: 'over', finish: 'sweep' },
    avoid: ['an aura on either of them', 'Spider-Man flying: he swings and leaps', 'cruelty; neither one enjoys this'],
  },
  'gojo-vs-magneto': {
    concept: 'Infinity against a man who never needs to come close. Gojo wins every exchange and loses to his own blood.',
    meet: { a: 'stand', b: 'descend', shot: 'arrive', line: 'Magneto floats down. No *hurry.*' },
    opener: 2,
    exchange: { style: 'air', blows: ['a cross block', 'a kick hit', 'b hook block', 'pause', 'a jab block', 'a airkick hit'] },
    rounds: [
      { type: 'siege', by: 'b', slot: 'mid', arena: 'rift', line: 'A whole junkyard. *Nothing* lands.', blows: ['a cross block', 'a kick hit'], shot: 'wide' },
      { type: 'ambush', by: 'a', slot: 'late', arena: 'dunes', line: 'Gojo skips the *distance.*', blows: ['a jab block', 'a hook hit', 'b cross block', 'a kick block', 'a upper hit'], shot: 'close' },
      { type: 'throw', by: 'b', slot: 'peak', arena: 'cosmos', line: 'Magneto lifts a hand. *Gojo* *moves.*', blows: ['a cross block', 'b upper hit'], shot: 'low' },
    ],
    last: 'parry',
    shots: { opener: 'wide', exchange: 'low', crash: 'close', clash: 'sweep', build: 'low', finish: 'wide' },
    avoid: ['a coloured glow on Magneto\'s magnetism', 'Gojo worried before the last swing', 'the blindfold back on after Six Eyes'],
  },
};
