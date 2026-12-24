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
};
