# S01 story video: critique and next-video prompt

Source: the 73.2 s, 720x1280, 30 fps preview. Judged from stills every half second, close-ups and audio levels. Voice acting was not judged by ear.

## The roast
1. **The hook ends in a freeze.** The question is over by 1.8 s, then the pose holds until the 2.4 s cut. The same sword swing plays twice.
2. **The big twist is told, not shown.** "You can cut the shield, you just wouldn't, I was behind it" is the best idea here, and it is 4.6 s of two people kneeling (47.4-52.0). This is the least animated stretch of the video.
3. **The three team defeats are one gag three times** (32.8-38.0): hero on the left, one hit, starburst, "X falls."
4. **The finisher hides the finish.** Black screen, one green line, then the villain is standing with no wound. The broken gauntlet is flat yellow pentagons. At 59 s he walks toward camera looking healthy while the narrator says the war is over.
5. **Everyone poses, nobody acts.** The villain has big friendly eyes. The lead has the same blank face when joking, grieving and killing.
6. **Bodies:** necks too long, chests balloon in close-ups, the scar is a red hash mark, swords are plain white sticks, the armoured hero is a flat red suit.
7. **Swords pass through or stop short of bodies.** At 45.4 s the blade overlaps the villain's body. The contact flash is often away from the blade.
8. **The world is wrong for the story.** The "rooftop" is a grid floor with boulders. Towers are upside-down pills floating above ground. Giant flat triangles slice the moon into a wedge.
9. **Black bars take 16% of the screen** from 2.4 s to 70 s.
10. **Captions sit on chests, shields and hands.** The active word swells into its neighbour ("tookone", "won'tcut"), and last words get stranded alone ("York.", "mouth.", "me.").
11. **Dead air:** about 25 gaps of 0.4-0.8 s, most of them held poses before a cut.
12. **Weak framing:** in fights the characters fill under half the height, cling to the edges, and the middle is empty. Nearly every fight shot is the same side view.
13. **Sound is flat.** Loudness is right (-14 LUFS) but the range is only 3.4 LU, so a joke and a world-ending hit feel equally loud. The 0.35 s silence before the finisher is the best sound choice: do that more.
14. **The end card is generic** and its caption covers the cast.

**Keep:** the premise, the third-sword joke, the shield setup and payoff, the lost-direction callback ending, the colour change per location, and the silence before the last cut.

## Fixed now
- `engine.html`: black bars off by default, captions lower, smaller word bounce, no stranded last words (existing renders need re-rendering).
- `tools/tighten.py`: repairs a finished render. On S01 it removed the bars and 9.5 s of dead air: 73.2 -> 63.7 s.

## Still needs re-animating
Items 2-8, 12, 13 and 14, plus burned-in captions. The story-mode source is not in the pushed repo, so commit it first.

## THE PROMPT
Written for an original cast, so the design is yours to own and monetize. It keeps S01's structure lessons, not its characters.

> Make a 55-62 s vertical story video, 1080x1920, 60 fps, full frame, no black bars.
>
> **Cast (original designs, consistent in every shot).** RUSK, a wandering lamplighter who fights with a long hooked lantern-pole: short and wide, rust-orange coat, shaved head, broken nose, always squinting. MARROW, leader of the city guard: tall, grey braid, teal plate armour, carries a door-sized slab of black glass as a shield. Two guards with clearly different silhouettes: PIP (tiny, huge gloves) and OX (seven feet, stooped). THE TOLL, the villain: a hollow bronze giant whose chest is a cracked bell. No existing character's look, name, weapon, powers or catchphrases.
>
> **Story.** Rusk gets lost and walks into the wrong city. Marrow's guard takes them in. Every night Rusk strikes the glass shield and never marks it. The Toll arrives and beats the guard. Rusk's strike bounces off the bell too. Marrow, hurt: "You could always break it. You held back. I was behind it." Rusk looks at the bell: nobody is behind that. One strike. Rusk leaves, the wrong way.
>
> **Shots.**
> - 0-1.8 s: already mid-swing on frame 1. The pole hits the bell and STOPS dead, shockwave blows past camera. Title: "HE COULD NEVER BREAK IT". Cut on the hit, no hold.
> - 1.8-6 s: arrival. Rusk steps out of an alley reading an upside-down map. Joke lands by 6 s.
> - 6-12 s: the guard, one personality action each, no line-up.
> - 12-22 s: three training nights, each a different angle and a different failure. Plant the clue: Rusk's hands visibly loosen just before contact.
> - 22-32 s: The Toll. Three defeats, three ideas: Pip's gloves crumple from sound alone; Ox is folded under one finger; Marrow's shield holds but slides through a wall. Change angle, scale and rhythm each time.
> - 32-37 s: Rusk strikes the bell, same loosened hands, fails.
> - 37-43 s: the reveal over quick flashbacks: the loosening hands from each night, then Marrow's face behind the glass. Never two characters kneeling still.
> - 43-46 s: extreme close-ups: eyes open, fingers tighten one by one, lantern goes out, 0.4 s of silence.
> - 46-51 s: the strike, fully on screen: wind-up, contact, 4-frame freeze, crack races across the bell, it splits in two, halves fall with weight. Then a wide of the damage. The Toll stays down.
> - 51-58 s: quiet goodbye, Rusk walks off, Marrow points the other way, Rusk turns without a word. End on a frame that matches frame 1 so it loops. "Who gets lost here next?" sits small in empty sky for the last 1.5 s.
>
> **Animation.** Every hit: anticipation 6-10 frames, strike 2-3, hold 3-5, overshoot, settle. The weapon's tip must touch the target on the contact frame, and sparks start at that exact point. No limb or weapon passes through a body. Feet stay planted. Nobody holds still over 0.4 s: breathing, cloth, weight shifts, glances. Victims react in the direction of the force.
>
> **Acting.** Each spoken line gets its own expression, eye direction and hand gesture. Mouths move with speech. Villain: heavy brow, tiny lit eyes, slow movements. Hero's face changes at the reveal: that is the emotional peak.
>
> **Models.** Neck no longer than half a head. Shoulders at most 3 heads wide. Close-ups use a longer lens so chests do not balloon. Add seams, scratches, cloth folds, and metal with a hard highlight. Weapons need a grip, an edge and thickness.
>
> **World.** Each place is recognisable in one second: alley with awnings and laundry, guard hall with racks and candles, training roof with a parapet and skyline below eye level, broken bell square. Buildings touch the ground and have flat roofs, doors and ledges. Nothing cuts across the moon. No grid floors.
>
> **Camera.** Fighters fill 55-75% of the height. Never the same angle twice in a row: mix low hero shots, over-the-shoulder, top-down, inserts and wides. Average shot 1.2-1.8 s, with two deliberate longer holds (the reveal and the goodbye). Shake only on the 3 biggest hits.
>
> **Light and colour.** One palette per place. Bright rim light on the hero, background 30% darker and less saturated than the characters. Skin never the same tone as the sky.
>
> **Captions.** Centre around 72% of the way down, never on a face, hand, weapon or contact point. 3-5 words, 2 lines at most, no one-word leftovers. The active word changes colour, not size. No speaker tags when the speaker is on screen.
>
> **Sound.** -14 LUFS, true peak at or below -1 dB, range 6-9 LU. Distinct voices per character. Three hit sizes: light tick, body thud, full boom, with the boom saved for the bell. Each place has its own ambience. Music drops out before the final strike and returns on a new chord. Gaps between lines 0.1-0.25 s unless the pause is the point.
>
> **Reject the render if:** any pose is frozen over 0.4 s, any weapon misses or clips its target, a caption covers a face, the same angle repeats back to back, the villain stands up after the finish, or a stranger watching on mute cannot tell you the twist.
