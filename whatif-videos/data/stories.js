// Hand-written stories, one per matchup (they replace the generic template lines in lib/script.js).
// Every video needs a story, not a list of moves:
//   who each fighter is (what they want) → what's at stake → momentum swings → a turning point that costs something → payoff.
// The fight lines must name the moves that actually play on screen (see the spec's moves), in this beat order:
//   fight[0] L's opener · [1] W's defence · [2] W answers · [3] L lands a hit · [4] L's big attack · [5] W blocks it / turns it
//   [6] the gap opens · [7] L's last try · [8] W's finisher (keep it the bare attack name) · [9] KO · [10] the winner's last beat
// pu: the 4 transformations in order L1, W1, L2, W2. Length budget ≈ 15 spoken characters per second of the beat
// (node whatif.js check flags lines that run long). *word* = highlighted caption word.
// a / b play while the select cursor is still scrolling past other fighters: name the fighter in the line.
module.exports = {
  // Two people who never quit. Luffy pushes Naruto to the edge; Naruto wins, and it costs Kurama.
  'luffy-vs-naruto': {
    a: 'Luffy wants one thing. *Freedom.*',
    b: 'Naruto. Nobody wanted him. Now *Hokage.*',
    vs: 'Neither one knows how to quit.',
    pu: ['No warm-up. Luffy inflates. *Gear* *Fourth.*', 'Naruto goes still. Orange eyes. *Sage* *Mode.*',
      'Then Luffy starts laughing. *Gear* *Fifth.*', 'Kurama gives his life for him. *Baryon* *Mode.*'],
    fight: ['*Gum-gum* *Gatling!* A hundred fists.', 'Every one hits a *clone.*', 'He sees every punch *coming.*',
      'Except one. *Gum-gum* *Pistol!* First blood.', 'He\'s playing now. *Gum-gum* *Red* *Roc!*', 'Naruto catches it. Barely. He\'s *losing.*',
      'Every second burns Kurama\'s *life* away.', 'Luffy still won\'t *quit.*', null,
      'The laughing stops. *Luffy* *is* *down.*', 'Naruto grins. For *Kurama.*'],
    win: 'Naruto takes it.',
    epilogue: 'But it cost him a friend.',
  },
  // Two men who lost everyone they loved. One carried on, one chose rage.
  'kakashi-vs-vader': {
    a: 'Kakashi carries a dead friend\'s *eye.*',
    b: 'Vader lost everyone. He chose *rage.*',
    vs: 'Same pain. Different choices.',
    pu: ['Red blade. Pure hatred. *The* *dark* *side.*', 'Kakashi lifts his headband. Obito\'s eye. *Sharingan.*',
      'Behind the mask, Anakin is *screaming.* *Pure* *rage.*', 'Obito lends him both eyes. *Perfect* *Susanoo.*'],
    fight: ['Vader doesn\'t talk. *Saber* *Throw!*', 'Kakashi\'s already *gone.*', 'Now he copies *everything.*',
      '*Force* *Choke!* He can\'t breathe.', 'All of his hate. *Force* *Crush!*', 'Kakashi tears a hole in space. *Kamui!*',
      'For once, Kakashi isn\'t fighting *alone.*', 'Vader won\'t *stop.*', null,
      'The breathing stops. *Vader* *is* *down.*', 'Kakashi stands alone. Like *always.*'],
    win: 'Kakashi wins.',
    epilogue: 'He didn\'t choose rage.',
  },
  // Worthiness: the boy nobody believed in against the god who lost everything and is still worthy.
  'naruto-vs-thor': {
    a: 'Nobody believed in him. Now *Hokage.*',
    b: 'Thor lost everything. Still *worthy.*',
    vs: 'Both have something to prove.',
    pu: ['The sky goes black. *God* *of* *Thunder.*', 'Naruto stops. Nature flows in. *Sage* *Mode.*',
      'Lightning fills his eyes. *Bifrost* *power.*', 'Kurama burns his own life. *Baryon* *Mode.*'],
    fight: ['Thor doesn\'t wait. *Stormbreaker* *Throw!*', 'It splits a *clone* in half.', 'Now they trade *blows.*',
      '*Stormbreaker* *Chop!* Naruto bleeds.', 'The sky falls. *God* *of* *Thunder* *Bolt!*', 'Naruto takes it head-on. His arms are *burning.*',
      'Every hit now burns Thor\'s life *away.*', 'Thor won\'t *kneel.*', null,
      'The thunder goes quiet. *Thor* *is* *down.*', 'Naruto grins. *Worthy* *opponent.*'],
    win: 'Naruto takes it.',
    epilogue: 'Thor will want a rematch.',
  },
  // A gift against a promise: the strongest alive, bored, meets a man who swore to a dead friend he'd be the best.
  'zoro-vs-gojo': {
    a: 'Zoro made a promise. *Number* *one.*',
    b: 'Gojo. The strongest. He *knows* it.',
    vs: 'A gift versus a promise.',
    pu: ['The blindfold comes off. *Six* *Eyes.*', 'One blade in his teeth. *Three-Sword* *Style.*',
      'Gojo stops smiling. *Unlimited* *Void.*', 'A promise he made as a kid. *King* *of* *Hell.*'],
    fight: ['He\'s smiling. *Cursed* *Technique:* *Blue!*', 'Zoro doesn\'t even *move.*', 'Now Gojo\'s *interested.*',
      '*Blue-pulled* *Strike!* Zoro bleeds.', 'No more games. *Reversal:* *Red!*', 'Zoro cuts it in half. Gojo\'s *bleeding.*',
      'For the first time, Gojo isn\'t the *strongest.*', 'Gojo can\'t *believe* it.', null,
      'The smile\'s gone. *Gojo* *is* *down.*', 'Zoro doesn\'t even look *back.*'],
    win: 'Zoro wins.',
    epilogue: 'Kuina would be proud.',
    delivery: { epilogue: { tag: '[sad]' } },
  },
  // Two kings who made themselves. Jin-Woo rose with an army of the dead; Doom stands alone, and that's the point.
  'doommcu-vs-jinwoo': {
    a: 'Doom. A king who bows to *no* *one.*',
    b: 'Jin-Woo. Once the weakest. Now *king.*',
    vs: 'Two kings. Only one has an army.',
    pu: ['The fallen stand back up. *Shadow* *Extraction.*', 'Armor hums. Runes burn. *Sorcery* *and* *science.*',
      'Every shadow kneels. *The* *Shadow* *Monarch.*', 'Doom steals a god\'s power. *God* *Emperor.*'],
    fight: ['His army charges. *Arise:* *Shadow* *Soldiers!*', 'They hit a *wall* of magic.', 'Doom walks into the *army.*',
      '*Kamish\'s* *Wrath!* The armor *cracks.*', 'An invisible hand. *Ruler\'s* *Authority!*', 'Doom pushes back with sorcery. The sky *splits.*',
      'The army fades. Jin-Woo is alone *now.*', 'One last *dagger.*', null,
      'The shadows go quiet. *Jin-Woo* *is* *down.*', 'Doom stands alone. As he *prefers.*'],
    win: 'Doom wins.',
    epilogue: 'Doom never needed an army.',
  },
  // A guardian who burns everything he has against a king who takes power from gods. Canon: Bankai is Tensa Zangetsu (black
  // blade); the Final Getsuga Tensho costs Ichigo his powers, so his power "burning out" is the real price of that form.
  'doommcu-vs-ichigo': {
    a: 'Doom. A king who answers to *no* *god.*',
    b: 'Ichigo. He fights to *protect* *everyone.*',
    vs: 'A king. A guardian. One walks away.',
    pu: ['His blade turns black. *Bankai.* *Tensa* *Zangetsu.*', 'Armor hums. Runes burn. *Sorcery* *and* *science.*',
      'He gives up everything. *Final* *Getsuga* *Tensho.*', 'Doom steals a god\'s power. *God* *Emperor.*'],
    fight: ['Ichigo strikes first. *Getsuga* *Tensho!*', 'Doom doesn\'t even *flinch.*', 'Blade against *gauntlet.*',
      '*Zangetsu* finds the gap. *First* *blood.*', 'One swing. Everything he has. *Mugetsu.*', 'Doom survives it. *Barely.*',
      'Ichigo\'s power is *burning* *out.*', 'One last *swing.*', null,
      'The black fades. *Ichigo* *is* *down.*', 'Doom is the last one *standing.*'],
    win: 'Doom wins.',
    epilogue: 'It wasn\'t enough.',
  },
  // Barry runs to save everyone; Doom never has to chase. Flash out-speeds him all fight, and it still isn't enough.
  'doommcu-vs-flash': {
    a: 'Doom. He wants a world that *kneels.*',
    b: 'Barry Allen. The fastest man *alive.*',
    vs: 'Speed. Sorcery. One falls.',
    pu: ['Barry taps the *Speed* *Force.*', 'Runes burn. *Sorcery* *and* *science.*',
      'He runs near light speed. *Infinite* *Mass.*', 'Doom takes a god\'s power. *God* *Emperor.*'],
    fight: ['Flash strikes first. *Lightning* *throw!*', 'A green shield. *Not* *a* *scratch.*', 'Doom steps in. *Gauntlet* *crush.*',
      'Too slow. *Light-speed* *jab.*', 'A million punches in *one* *second.*', 'Doom\'s armor *holds.*',
      'The Speed Force is *running* *dry.*', 'One more *lap.*', null,
      'The lightning dies. *Flash* *is* *down.*', 'Doom never had to *chase* *him.*'],
    win: 'Doom wins.',
    epilogue: 'Nobody outruns Doom.',
  },
  // Certainty against love: Thanos already knows how it ends; Ichigo pays everything he has to prove him wrong.
  'thanos-vs-ichigo': {
    a: 'Thanos. He thinks he\'s *saving* you.',
    b: 'Ichigo. He protects *everyone.*',
    vs: 'One would kill half to save half.',
    pu: ['Ichigo\'s done talking. *Bankai.*', 'Thanos lifts the gauntlet. *Four* *stones.*',
      'He trades his powers for one shot. *Final* *Getsuga.*', 'The gauntlet is full. *All* *six* *stones.*'],
    fight: ['No warning. *Getsuga* *Tensho!*', 'Thanos opens a *portal.* Gone.', 'So Ichigo gets *close.*',
      '*Zangetsu* cuts him. *One* *drop* of blood.', 'Everything in one swing. *Getsuga!*', 'Thanos turns back *time.* It never *happened.*',
      'Ichigo gave up everything. It\'s *fading.*', 'He swings *anyway.*', null,
      'The sky stops falling. *Ichigo* *is* *down.*', 'Thanos doesn\'t *smile.*'],
    win: 'Thanos wins.',
    epilogue: 'He called it mercy.',
    delivery: { epilogue: { tag: '[sad]' }, fight8: { gain_db: 3 } },
  },
  // Two gods, and only one of them knows it. Lightning can't hurt a rubber man; the axe can.
  'luffy-vs-thor': {
    a: 'Luffy. Just a boy in a *straw* *hat.*',
    b: 'Thor. An actual *god.*',
    vs: 'A god against a kid from the sea.',
    pu: ['The sky goes black. *God* *of* *Thunder.*', 'Luffy bites his arm and blows. *Gear* *Fourth.*',
      'Thor stops holding back. *Bifrost* *power.*', 'His heart beats like drums. The sun god. *Gear* *Fifth.*'],
    fight: ['Thor doesn\'t wait. *Stormbreaker* *Throw!*', 'It bends him. He\'s *rubber.*', 'Now Luffy\'s having *fun.*',
      'But rubber can be *cut.* *Stormbreaker* *Chop!*', 'Thor calls down the *whole* *storm.*', 'Rubber doesn\'t feel *lightning.* *Red* *Roc!*',
      'Thor looks up. That\'s not a boy. That\'s a *god.*', 'Thor swings *laughing.*', null,
      'The storm clears. *Thor* *is* *down.*', 'Luffy just wants *lunch.*'],
    win: 'Luffy wins.',
    epilogue: 'Two gods. One hat.',
  },
};
