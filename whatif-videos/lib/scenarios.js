// =====================================================================
//  SCENARIOS: why these two end up fighting, and where.
//  Each scenario has its own arena (engine.html → ARENAS), premise, narration and ending.
//  Tokens: {A} {B} {W} {L} (short names), {homeA} {homeB} {titleA} {titleB}, {TitleB} (capitalized).
//  Arrival visuals are the same everywhere (A walks out of a rift, B lands or descends), so the
//  intro lines are written to match them.
// =====================================================================
module.exports = [
  {
    id: 'rift', title: 'THE RIFT', arena: 'rift', place: 'Where two worlds touch',
    hook: [`Two worlds. One fight. *No* *rematch.*`, `They were never supposed to *meet.*`, `One rift. Two legends. Only one *walks* *away.*`, `Tonight, two worlds *collide.*`],
    introA: [`Far away, in {homeA}, the sky splits open. {A} doesn't hesitate.`, `In {homeA}, the air starts to crack. {A}, {titleA}, steps through.`],
    introB: { land: [`Then the ground shakes. {B}, {titleB}, has arrived.`, `Across the rift, {B} hits the ground. {TitleB}.`], fly: [`Then the sky lights up. {B}, {titleB}, descends from {homeB}.`] },
    faceoff: [`Two worlds. One rift. Neither of them was supposed to be here.`, `The rift hums behind them. Somebody has to go back through it.`],
    epilogue: [`The rift seals behind {W}. {L}'s world will never know what happened here.`, `The rift closes. Only {W} walks back through.`],
  },
  {
    id: 'shard', title: 'THE SHARD', arena: 'dunes', place: 'The Shattered Dunes',
    hook: [`One shard can rewrite *any* *world.* Two legends want it.`, `Whoever holds the shard... *rewrites* *reality.*`],
    introA: [`It fell from the sky like a dying star. In {homeA}, {A} felt it calling.`, `A shard that can rewrite reality. {A}, {titleA}, came to claim it.`],
    introB: { land: [`But someone else heard the call. {B} lands between {A} and the prize.`, `Then the sand explodes. {B}, {titleB}, wants it too.`], fly: [`But the shard called twice. {B}, {titleB}, descends out of the sunset.`] },
    faceoff: [`The shard hums between them. Only one leaves with it.`, `Neither of them came this far to walk away empty-handed.`],
    epilogue: [`{W} lifts the shard. Somewhere, a world is about to change.`, `The shard goes quiet in {W}'s hand. It made its choice.`],
  },
  {
    id: 'trial', title: 'THE TRIAL', arena: 'cosmos', place: 'The arena at the end of time',
    hook: [`Something ancient is watching. And it wants a *fight.*`, `An eye opened at the end of time. It chose *two* *champions.*`],
    introA: [`No portal. No warning. One moment {A} is in {homeA}. The next, here.`, `Something ancient opened its eye, and pulled {A}, {titleA}, out of {homeA}.`],
    introB: { land: [`The eye chose a second champion. {B}, {titleB}.`, `Then a second champion falls out of the stars. {B}.`], fly: [`Then a second light descends from the stars. {B}, {titleB}.`] },
    faceoff: [`The eye speaks only once. One of you will not leave.`, `They don't know who brought them here. They only know the rule: one champion.`],
    epilogue: [`The eye closes. {W} is sent home... changed.`, `The watcher is satisfied. {W} has been judged worthy.`],
  },
  {
    id: 'lastgate', title: 'LAST WAY HOME', arena: 'inferno', place: 'A world that is ending',
    hook: [`This world is ending. One way out. *Room* *for* *one.*`, `One door home. Two legends. *No* *time.*`],
    introA: [`This world is burning, and {A} is trapped in it, far from {homeA}.`, `The ground is on fire. {A}, {titleA}, has one way home: that portal.`],
    introB: { land: [`Then another survivor crashes down. {B}, {titleB}. Same portal.`, `Then the ground shakes. {B} wants that portal too.`], fly: [`{B} streaks across the burning sky. Same portal. Same plan.`] },
    faceoff: [`The portal is shrinking. There's only time for one of them.`, `Ash falls like snow. The way home is closing.`],
    epilogue: [`{W} dives through just as it closes. {L} doesn't make it.`, `The portal snaps shut behind {W}. This world keeps the rest.`],
  },
  {
    id: 'hunt', title: 'THE HUNT', arena: 'rain', place: 'The city of rain',
    hook: [`{A} has hunted {B} across three worlds. *Tonight* *it* *ends.*`, `Every hunt ends the same way. Someone *stops* *running.*`],
    introA: [`For weeks, {A} has followed the trail across worlds. Tonight, it leads here.`, `{A}, {titleA}, left {homeA} with one target.`],
    introB: { land: [`But {B} was never running. {B} was leading {A} here.`, `{B} stops running, and drops right in front of {A}.`], fly: [`{B} drops out of the storm. Done running.`] },
    faceoff: [`Rain. Silence. Hunter and hunted, finally face to face.`, `Thunder rolls over the city. Nobody's running anymore.`],
    epilogue: [`The hunt is over. {W} walks off into the rain.`, `When the rain stops, only {W} is still standing.`],
  },
  {
    id: 'ambush', title: 'THE AMBUSH', arena: 'frost', place: 'The frozen peak',
    hook: [`A frozen peak. A quiet trail. And someone *waiting* *in* *the* *snow.*`, `Nobody climbs this mountain *by* *accident.*`],
    introA: [`{A} came to the frozen peak looking for answers. Not a fight.`, `The snow swallows every sound. {A}, {titleA}, walks in alone.`],
    introB: { land: [`Then the snow explodes. {B}, {titleB}, was waiting.`, `Then the mountain shakes. {B} drops in from the cliffs above.`], fly: [`Out of the blizzard: {B}, {titleB}. Waiting the whole time.`] },
    faceoff: [`No witnesses. No backup. Just the cold, and the two of them.`, `The wind stops. Even the mountain is holding its breath.`],
    epilogue: [`By morning the snow will cover everything. Only {W} walks down the mountain.`, `{W} walks down alone. The peak keeps its secrets.`],
  },
];
