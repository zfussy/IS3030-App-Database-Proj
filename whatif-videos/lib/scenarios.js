// =====================================================================
//  SCENARIOS: where the fight happens and why it can only end one way (rotates by episode).
//  Each scenario has its own arena (engine.html → ARENAS).
//    vs        the narrator's one tension line over the VS splash (<= 6 words, ~2.3 s spoken)
//    epilogue  the story's last beat, spoken over the verdict (<= 6 words, ~2 s spoken)
//  Tokens: {A} {B} {W} {L} (short names). No power-scaling talk anywhere: story only.
// =====================================================================
module.exports = [
  {
    id: 'rift', title: 'THE RIFT', arena: 'rift', place: 'Where two worlds touch',
    vs: [`Two worlds. One rift. *No* *rematch.*`, `One rift. Only one goes *home.*`],
    epilogue: [`The rift seals behind {W}.`, `Only {W} walks back through.`, `The rift seals shut.`],
  },
  {
    id: 'shard', title: 'THE SHARD', arena: 'dunes', place: 'The Shattered Dunes',
    vs: [`One shard. It *rewrites* *reality.*`, `A shard that rewrites *any* *world.*`],
    epilogue: [`{W} lifts the shard.`, `The shard chose {W}.`, `The shard goes quiet.`],
  },
  {
    id: 'trial', title: 'THE TRIAL', arena: 'cosmos', place: 'The arena at the end of time',
    vs: [`Something ancient is *watching.*`, `An ancient eye. *One* *champion.*`],
    epilogue: [`The eye closes. {W} goes home.`, `The watcher is satisfied.`],
  },
  {
    id: 'lastgate', title: 'LAST WAY HOME', arena: 'inferno', place: 'A world that is ending',
    vs: [`One portal home. *Room* *for* *one.*`, `The last portal home is *closing.*`],
    epilogue: [`{W} dives through. It snaps shut.`, `The portal closes behind {W}.`, `The portal snaps shut.`],
  },
  {
    id: 'hunt', title: 'THE HUNT', arena: 'rain', place: 'The city of rain',
    vs: [`Rain. Thunder. *Nobody* *runs.*`, `Tonight, the hunt *ends.*`],
    epilogue: [`{W} walks off into the rain.`, `The rain stops. {W} doesn't.`, `The rain keeps falling.`],
  },
  {
    id: 'ambush', title: 'THE AMBUSH', arena: 'frost', place: 'The frozen peak',
    vs: [`No witnesses. No backup. *Just* *snow.*`, `Even the mountain holds its *breath.*`],
    epilogue: [`Only {W} walks down the mountain.`, `The snow covers everything else.`],
  },
];
