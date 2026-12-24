# WHAT IF? — power-scaled versus video factory

Generates vertical (1080×1920, 30 fps, ~55–65 s) "What if X fought Y?" videos:
original script → narrator voiceover → animated fight → word-by-word subtitles → synthesized SFX + music → MP4 + post caption.
Everything is drawn and synthesized in code: no AI video credits, no stock assets, no copyrighted art or audio.

## Commands
```bash
node whatif.js naruto ironman          # render one matchup  → out/001-naruto-vs-ironman.mp4 (+ .txt post caption)
node whatif.js random 5                # 5 new random crossover matchups (never repeats; favors close fights)
node whatif.js batch hot-2026.txt      # render a list of matchups; videos whose inputs didn't change are skipped (--force to redo)
node lib/results.js hot-2026.txt       # results table (winner, odds, fight style, reasons) for a batch
node whatif.js gojo sasuke --no-render # write the script only; preview live at engine.html?spec=gojo-vs-sasuke
node whatif.js list                    # every fighter id + version
node whatif.js rank                    # the full power ranking
node whatif.js check                   # proves the scale is consistent (no A>B>C>A loops, order never matters)
node whatif.js captions                # rewrite every caption .txt (never reveals the winner) without re-rendering
node lib/plan.js queue.txt 2026-12-19 > POSTING-PLAN.md   # 2–3 posts/day schedule from queue.txt
node whatif.js naruto ironman --take=vo.mp3   # use an ElevenLabs narration take instead of the local voice
```
Requirements: Node + Playwright/Chromium, ffmpeg, Python 3 with numpy, `pip install kokoro-onnx soundfile`,
and the Kokoro model files in `models/` (kokoro-v1.0.onnx + voices-v1.0.bin from the kokoro-onnx GitHub releases).
About 1.5 min per video on a 4-core CPU.

**On a Mac**, one line in Terminal installs everything into `~/WhatIfs` (`setup-mac.sh`; run it again to update):

```
bash -c "$(curl -fsSL https://raw.githubusercontent.com/zfussy/is3030-app-database-proj/claude/fervent-mccarthy-5ec7dt/whatif-videos/setup-mac.sh)"
```

## Speed
* Frames render in **4 parallel browser workers** (one per CPU core), 6 frames per round-trip; each worker encodes
  its own segment, and the segments are joined without re-encoding. Measured: ~62 s of rendering for a 60 s video,
  versus ~105 s before (≈1.7× faster).
* Music/SFX mixing runs at the same time as the frame rendering.
* In a batch, the next video's narration is voiced while the current one renders (each line is cached).
* Every render writes a content hash (spec + engine + audio code). Re-running a batch skips videos that would come out identical.

## Story structure (timeline in `lib/script.js → TL`)
| Seconds | Beat |
|---|---|
| 0–3.5 | Cold open (1.5s of the clash, "WHO WINS?") + hook: "What if X fought Y? They were never supposed to meet." |
| 3.5–7 | **Arrival A** (cinematic): letterbox, a rift tears open in X's home world (`lib/story.js`), X walks out; movie title card |
| 7–11.5 | **Arrival B**: Y crashes down in a superhero landing (shockwave, debris, shake) or descends from the sky if they fly; title card |
| 11.5–15 | **Face-off**: slow push-in, wind, an anime eye-lock, auras building, a tension line |
| 15–44.7 | **The fight**: 22 beats played at 1.35× so every move winds up before it lands |
| 44.7–53.7 | Verdict, reasons, "could it flip?", call to action |

Narration can stretch any beat further (see below).

## Fight choreography
The style comes from the scaling result, so the fight looks like the odds:
* **close** (6–7 out of 10): both fighters trade blows in the middle, the underdog lands a real hit, then a **beam clash**
  (both have energy attacks) or a **blade/fist clash**; the winner's health bar drops low before the finish.
* **standard** (8 out of 10): the winner takes the hits and answers.
* **stomp** (9–10 out of 10, or "can't scratch"): one-sided.

**Fighting-game HUD:** gold-framed health bars that flash red when low, with a pale chunk that lags behind
each hit to show the damage, character portraits, a countdown timer, and big FIGHT! and K.O. callouts. It plays as one continuous fight (no rounds).

**Detail:** cel-shaded limbs (dark side + highlight), shaded torsos with a rim light in the fighter's energy color,
face shading, eye catchlights, brows and mouths, hair highlights and sway, layered capes, contact shadows,
breathing idle motion and embers rising off auras. Arenas have god rays, drifting clouds, a ruined skyline with lit windows,
ground haze and each fighter's color reflected on the floor. Hit sparks throw debris and shock rings, explosions leave
smoke, and beams carry spiral rings and shedding sparks.

Every fight has a keyframed camera (push-ins on hits, pans toward whoever is acting, a dutch tilt on the finisher),
letterbox bars on the finisher, afterimage trails on dashes, and ground shockwaves on impacts.

## Scenarios (movie-style scripts)
* **Scenarios** (`lib/scenarios.js`): every video is a short story with a premise, rotating by episode number:
  The Rift (neon ruined city), The Shard (desert ruins, a reality-rewriting crystal), The Trial (cosmic arena watched by
  a giant eye), Last Way Home (a burning world, one closing portal), The Hunt (rain-soaked city, lightning) and The Ambush
  (frozen peak, snowstorm). Each has its own arena (`ARENAS` in `engine.html`: sky, landmark, skyline, floor, weather),
  hook, arrival narration, face-off setup and ending line, which is spoken over the verdict.
* **One voice:** the narrator tells the whole story. The fighters don't speak (their voices never matched), so the
  face-off, big moves, finisher and K.O. are narrated, and there is no episode number on screen.

## Impact and powers (anime sakuga style)
* **Hitstop:** every landed hit freezes both fighters for a beat (longer for heavier hits), then snaps through the
  follow-through, the fighting-game trick that makes contact feel heavy. Shake and a camera punch-in scale with power.
* **Impact frames, overdone on purpose:** each hit flickers through high-contrast frames (inverted, black-and-white
  ink, blood-red, color negative) with focus lines, a jagged starburst at the contact point and shattered-glass cracks
  on the biggest hits. Jabs get one frame; the K.O. gets about nine.
* **Impact bursts:** a white star flash, double shockwave rings, radial streaks and debris that falls with gravity.
* **Additive light:** glows, beams, lightning, sparks and charge-ups use additive blending, so overlapping energy
  burns toward white-hot like real light. Hits also throw a shower of hot sparks that streak, slow down and fall.
* **Bloom + grade:** every frame gets a bloom pass (bright pixels isolated with a v^8 curve, blurred at two radii and
  added back) and a light contrast/saturation grade.
* **Powers:** charge-ups pull particles into a growing white-hot energy ball with spinning rings and crackling arcs
  while rocks lift off the ground. Beams are layered (soft glow, flickering body, white core, beam head, muzzle flash,
  lightning crawling along them). Lightning branches. Dashes leave smear streaks.

## Narration
* `lib/script.js` writes one spoken line per beat (hook, the two arrival lines, the face-off, every fight subtitle, verdict, CTA),
  made speakable (e.g. "10/10" → "10 out of 10", "FTL" → "faster than light").
* **Pronunciation dictionary** (`PRON` in `lib/script.js`): names the TTS gets wrong are respelled for the voice only
  (Luffy → "Loofy", Itachi, Madara, Ichigo, Saitama, Kamehameha, Rasengan, Mjolnir, Bankai, …); subtitles keep the real
  spelling. Check a new name with Kokoro's phonemizer before adding it.
* `lib/narrate.py` voices each line with **Kokoro** (open-source neural TTS, runs locally, free, unlimited; a michael/fenrir
  blend), caching each line.
* **Delivery:** every line has a tag (`[excited]`, `[serious]`, `[whispers]`, `[sad]`, `[shouting]` or none) that sets its speed,
  volume and the pause after it (`DELIVERY` in `lib/narrate.py`). Lines of 3+ words that come out above 215 words a minute are
  voiced again, slower. Volume is applied after the voice compressor; music and hits dip under quiet lines.
* **Directing one line:** add `delivery` to a story in `data/stories.js`, e.g.
  `delivery: { epilogue: { tag: '[sad]', pause_after: .8 }, fight4: { gain_db: -4, speed: .9 } }`.
  Keys: `hook a b vs pu0-pu3 fight0… win epilogue cta`. An unknown key is an error.
* **Lost-words check** (`lib/voicecheck.py`, needs `pip install faster-whisper`): each render transcribes the final mix and
  compares it with the script. If words are lost, the video is still saved, but the run ends with an error and says where.
* **The voice drives the timeline**: if a line needs longer than its beat, that beat is time-stretched (slight slow-mo)
  instead of rushing the voice. Subtitles, animation and SFX all follow the same time-warp, so they stay in sync.
* Music + SFX duck about 11 dB under the voice.
* **ElevenLabs option:** generate ONE take of all narration lines in order with a pause between lines
  (the lines are in `specs/<id>.json → narration`), save it as an mp3, and pass `--take=file.mp3`. It's split at the pauses
  and placed the same way. (The connected ElevenLabs account currently has 0 credits.)

**Crossovers only:** fighters from the same universe (Marvel vs Marvel, Naruto vs Naruto, Star Wars vs Star Wars, …)
are never matched; asking for one is refused, and `random` never picks one. New matchups take the lowest free episode number.

## How winners are decided (lib/scaling.js)
* Every fighter is **one specific version** (e.g. "Iron Man, Mark 85, Endgame"), never a vague "Iron Man".
* Attack potency, durability and speed use **one shared tier scale** across all franchises
  (Street → Wall → Building → City Block → Town → City → Mountain → Island → Country → Continent → Planet → Star → Solar System → Universe → Multiverse).
* Score = 3·AP + 2·Durability + 2·Speed + small weights for abilities, skill, IQ, stamina.
  One AP tier is worth more than the best possible ability rating, so **tier gaps always win**.
  That's why Naruto never loses to Spider-Man, while Spider-Man still beats weaker fighters such as Batman.
* Matchup counters (magic vs Superman, telekinesis vs metal armor, Infinity vs no-bypass…) are capped at +2,
  so they only swing fights that were already close.
* If the loser's AP is more than 2 tiers below the winner's durability (and they have no durability-bypassing ability) → "can't even scratch" (10/10).
* Odds shown on screen ("7/10 fights") come from the score gap.
* Counters are matchup-specific, so on their own they could form rock-paper-scissors loops. To keep the scale strictly
  consistent, fighters are also ranked by how many head-to-heads they win across the whole roster; the higher-ranked
  fighter always wins. When that overrides a counter, the fight is shown as 6/10.

`node whatif.js check` currently reports: 57 fighters · 175,560 triples · 0 cycles · 0 order-dependent results.

## Adding a fighter (data/characters.js, or data/characters-2026.js for the 2026 additions)
Copy an entry and set:
* `version` / `source`: pin the exact version
* `ap`, `dur`, `spd` on the shared scale, plus `hax`, `skill`, `intel`, `stam` (0–10)
* `feats`: the on-screen justification for each stat (keep them short and true)
* `tags`: `bypass`, `regen`, `magic`, `untouchable`, `telekinesis`, `mindcontrol`, `mind-resist`, `armored`; `weak: ['magic']`
* `moves`: `open`, `big`, `ult`, two `def`, `melee`, using the move kinds listed at the top of the file
* `look`: colors + head/hair/mask/cape/emblem/weapon options (original stylized design)

Then run `node whatif.js check` to confirm the scale is still consistent.

## Files
* `engine.html`: generic animation engine (every frame is a function of time)
* `lib/script.js`: writes the hook, captions, verdict and sound cues from the data
* `lib/results.js`: results table for a batch file
* `hot-2026.txt` / `RESULTS-2026.md`: the 20 trending matchups and their results
* `lib/narrate.py`: voiceover + time-warp
* `lib/sfx.py`: procedural music bed + SFX + final mix with voice ducking
* `lib/snap.js`: dev helper; contact sheet of chosen timestamps
* `out/`: finished videos, `.txt` post captions, `history.json` (episode numbers, no repeats)

Fan-made power-scaling analysis; character names belong to their owners. Designs are original stylizations.
Monetizing videos of trademarked characters carries IP risk; check the platform's rules.

## 3D blocky style (v5, 12-21)

Fighters are now 3D blocky models (`rig3d.js`, three.js r149 in `vendor/`, rendered offscreen in WebGL and composited into the 2D scene).
Same skeleton and pose angles as the old rig, so all choreography still works; every `look` feature maps to blocks
(hair spikes, horns, hats, hoods, capes, coats, weapons, painted face/chest textures). Toon shading + ink outlines.
New 3D moves in the fight: backflip dodges, spin-outs on hits, twisting exchanges, power-up facing the camera,
tornado rushes, tumbling K.O. that lands flat, victory spin. Old flat style: open `engine.html?style=2d`.
Render cost: ~2.5 min per video (was ~1 min).

## High-detail models (v6, 12-21)
* Every block has a painted bevel: a bright chamfered edge, a crease line and darker toward the bottom, so the boxes read
  as sculpted blocks. Lighting is a 4-band toon ramp, sky/ground hemisphere fill, a warm key, and a rim light tinted with
  each fighter's aura. Fighters render at 1.5x and are downsampled (supersampling), and heads turn partly toward the
  camera so faces read.
* Faces are painted at 512px: anime eyes (sclera, iris, pupil, two highlights, lash line), angled brows, nose shading
  and a mouth. Special eyes: Sharingan (Sasuke, Itachi), Rinnegan ripples (Madara), Grogu's big eyes.
* Character details (new `look` fields): Luffy's open vest, X scar and eye scar (`openShirt`, `scarX`, `scarUnder`),
  Goku's kanji patch (`kanji`), Superman/Supergirl "S" (`emblem.letter`), Flash bolt emblem, the bat symbol, Batman's
  utility pouches (`pouches`), Doom's riveted iron mask and green tunic (`hoodMask`), Cap's "A" helmet
  (`helmetLetter`), Iron Man's faceplate, Venom's fanged maw (`fangs`, `eyeSize`), Thanos's gauntlet gems
  (`gauntlet`), Shanks's eye scars (`scarEye`), Ichigo's cleaver blade (`weapon.type: 'cleaver'`), Kaido's beard,
  Spider-Man's web lines on the chest, muscle definition on bare chests, glove cuffs and boot tops.
* Render cost: about 9–10 min per 60fps video (more with the 3D battlefield; see the log of the latest render).
## Real combat (v7, 12-21)
* Strikes have phases: wind-up, a fast snap, a short hold on contact, then recovery (`strikeP`, `comboP` in
  engine.html). The move set is jab, cross, hook, uppercut, kick and blocks. Fighters with weapons slash instead
  (`strikeSet`). The defender blocks, or snaps back from the hit (`reactP`).
* The opener is a sprint into a 3-hit combo. The close exchange is 7 alternating strikes with footwork. The counter
  is an uppercut or a 2-hit combo. In the K.O. the winner holds the final strike pose.
* Body mechanics (rig3d.js `draw`): hips and shoulders twist against each other, and the head counter-turns. There
  is a breathing bounce, weight shift and knee flex. Lean follows speed, and elbows and knees trail the pose a
  moment behind (overlap). The cape reacts to speed.
* Proportions are closer to a real body: a smaller head and longer legs and arms.

## 3D battlefield (v7, 12-21)
* The fight takes place in a real 3D world (`WORLD3D` in rig3d.js), built per arena: textured ground with rolling
  hills, a ring of distant mountains, skyline props (city towers with lit windows, pillars, floating spires, ice
  shards), scattered rocks and a landmark. Fighters are drawn at true perspective scale (1.85 m tall) with the
  correct yaw for the camera angle.
* The fight travels (`fightPath`): it turns direction twice, the counter launches both fighters about 11 m down
  the field, and the big move pushes them about 5 m. Fighters weave in depth. Fliers fly higher, and the winner of a
  flying fight rises for the ultimate.
* Camera director: keyframed orbit angle, height, distance and roll per story beat (wide establishing shots, close
  two-shots, crane shots for the ultimate). It auto-frames both fighters. A perspective check pulls back until both
  bodies fit. Scenery between the camera and the fighters fades out.
* Effects, shake and impact frames map through the same camera (`STM`), and full-screen flashes stay full-screen.
* `?world=0` turns off the world and uses the old 2D stage.

## Canon details (data/canon.js, 12-21)
Every fighter has a canon entry, applied at load and enforced by `node whatif.js check`, which fails on any missing or
broken entry. It records the small details that make a character read as themselves:
* **Aura policy.** Fighters with no powers (Batman, Cap, Joker, Harley, Deadpool, Levi, Mando) never glow, never
  charge up and never have glowing hands. Star Wars fighters don't glow either: only their sabers and Sith lightning
  do. Superman, Hulk, Saitama, Frieren (she hides her mana) and others have no aura. Luffy, Sasuke, Itachi, Madara and
  All Might glow only during their ultimate (Gear 5, Susanoo).
* **The Force has no colour.** Force push, crush and choke, air-pressure punches (Hulk's Thunderclap, Saitama's
  Serious Punch, All Might's Texas Smash) and Cap's shockwave are drawn as a colourless refraction ripple that bends
  the image behind it. In a beam clash, a Force push meets the beam as an invisible wall.
* **Where a power comes from.** Heat vision fires from Superman's and Supergirl's eyes, Darkseid's Omega Beams from
  his eyes, freeze breath from the mouth, the Unibeam from Iron Man's chest, repulsors from his palms, and Thor's
  lightning from Stormbreaker.
* **Luffy is rubber.** His arms really stretch across the gap when he punches, and he fights from range in his
  opener. Gum-Gum Gatling is a blur of stretched fists, and Bajrang Gun is a giant fist on one stretched arm, not an
  energy ball.
* **Thrown objects look like what they are:** bat-shaped batarangs, Cap's red-white-blue star shield, Stormbreaker
  (Thor throws Stormbreaker, not Mjolnir), spinning lightsabers (Maul's is double-bladed), boulders, the Senate pod,
  vibranium daggers and the Rasenshuriken.
* **Defences.** Sabers, Cap's shield, Wonder Woman's bracelets, Batman's cape and Zoro's swords parry with sparks
  instead of an energy bubble. Jedi Force barriers are colourless.
* **Small details.** Spider-Man gets spider-sense "tingle" lines when he dodges. Kakashi has the Sharingan in his
  left eye only. Only thruster fliers (Iron Man, Mando) show jet flames, and Superman flies with no visible thrust.
* To add a character: give them a canon entry, with `notes` describing what must be true on screen. `?canon=0` turns
  the layer off, for comparison.

## Moves match the source (data/canon.js → FIX)
Every fighter's attacks were checked against their series. Where a move was wrong for the character or version, it was replaced:
Rasengan is held and slammed in, not thrown; Kamui comes from Kakashi's eye (pre-war Kakashi can't phase); Raikiri crackles in his hand;
Amaterasu is black flame from the eye; Itachi breathes his Fireball; Big Bang Attack and Reversal: Red are single blasts; Infinity is invisible;
Red Roc is one flaming rubber punch; Saitama flips the ground (Serious Table Flip) and dodges with Serious Side Hops; Hulk doesn't glow;
Wolverine has no Fastball Special without Colossus; Ichigo's finisher is Mugetsu; Zoro's is 103 Mercies Dragon Damnation; Yhwach fires Heilig Pfeil
(Auswählen only works on Quincy); Kaido breathes fire and swings a spiked kanabo; Jin-Woo uses twin daggers. Black energy (Amaterasu, Mugetsu, Haki, shadows)
is painted dark with a coloured rim instead of glowing white. New move fields: `held`, `count`, `fire`, `rim`.

## Script ↔ picture sync (v9.3, 12-22)
Every narration line must be visible on screen.
- Fight beats follow the script: real props (`prop:pistols|grenade|batarang|popgun|glovegun` tokens in data/attacks.js), a dodge leaves an afterimage that takes the hit, combo counters, a face-to-face clash, a parry on the loser's last swing, and wounds that stay (blood, or scorch and sparks on armour/robots).
- Power-ups act out their line (`data/acts.js`, all 120 lines): wink, neck crack, flame mark spreading, fire breath, eye/hair colour (Super Saiyan Blue, Ultra Instinct, Sharingan…), Susanoo, clones, shadow soldiers, runes, goo, stones, saber ignite, growth. Face lines get a push-in close-up.
- Check tools: `node tools/storyboard.js <spec> out.jpg [from] [to]` (one row per narration line), `node tools/pusnap.js <spec> out.jpg [secs…]` (each power-up against its line), `node tools/actsweep.js out.jpg [tau]` (all 60 characters × 2 acts, reports errors).

## Studio tools from the reference videos (12-22)
| Tool | How it is used here |
|---|---|
| **FFmpeg** shot study | `node tools/shotstudy.js <video> <dir>`: finds every cut, writes a contact sheet, shots.json and pacing (shots per 10 s, median shot, fastest run). Your fight references: ~3.3–3.6 cuts/10 s; our 035 render: ~5.9 (impact frames count as cuts). |
| **regl** (GPU) | `fx-gpu.js`: up to 120k particles per call, positioned in the vertex shader from a seed and time (deterministic): motion-blurred spark streaks on heavy hits and power-up bursts, an energy charge spiralling in, rising embers, flow-field streams. |
| **Film styles in code** (the Lemo-Opuscar idea) | `fx-gpu.js → gpuGrade`: a GPU grade pass with one look per franchise: Marvel *blockbuster* (teal/orange), DC *comic* (inked contrast, Ben-Day dots), Star Wars *seventies* (warm stock, grain, halation), anime *shonen* (clean, saturated, halftone shadows), plus a drained *K.O.* look. Grain and vignette come from the shader. |
| **GSAP** | `fx-kinetic.js → kineticTitle`: power-up names fly in letter by letter, bounce and land. Timelines are paused and `seek()`ed to the frame time, so renders stay deterministic. |
| **Remotion** ideas | `spring()` uses the same damped-spring model as Remotion's, in seconds, for title landings. Motion-blurred sparks follow its motion-blur idea. Remotion itself (React) is not used: the engine is already a deterministic frame renderer, and its skills install from GitHub. |
| **Synthesized SFX** (the cinema-plugin idea) | Already in place: `lib/sfx.py` makes every sound in code. |
| Not used | **Blender MCP** needs a desktop Blender and doesn't fit the procedural three.js rig. **Stickman kit** and **Vox-style skill** are explainer formats, not fight animation. |

## Animation + audio study (v9.4)
Learned from the reference videos, measured with FFmpeg rather than guessed:
- **Faces carry the acting** (hand-drawn Naruto reference): every 3D face now blinks (3 frames, every ~3–4.5 s, the odd double blink),
  squeezes into an anime `> <` pain face when hit, winces on jabs, shouts on big blows and shuts its eyes on a K.O.
  Masked heads get only what fits (Batman/Gojo: mouth; Spider-Man: lenses). Power-up acting faces override. Check with
  `node tools/facesheet.js <spec> out.jpg`.
- **Audio** (`lib/sfx.py`), against the references' spectrum and loudness:
  narrator leads (stem RMS voice −16 / SFX −22 / music −27 dBFS) through a broadcast chain (high-pass, de-mud, 2–3.6 kHz presence,
  compression, de-ess); sub-bass the phone speakers cannot play is cut; every hit gets a transient "crack" layer that reads on a phone;
  hits pan left/right, short room reverb on SFX, hall on music; sidechain duck with 10 ms attack / 350 ms release;
  mastered by two-pass loudnorm to **−14 LUFS, −1 dBTP** (TikTok/Shorts level) instead of tanh saturation.
  Result on 036: spectrum within ~2 dB of the references in every band; speech-recognition word errors 14.0% → 11.4%.

## Fighter-aware arenas + claude-shorts ideas (v9.5)
- **Anchors for swingers** (`ANCHOR_GEAR` in engine.html): Levi (ODM gear), Spider-Man (webs) and Batman (grapnel) need something to hook.
  Any arena they fight in grows tall structures lining the fight path, styled to the arena (lit towers in the cities, ice spires on the
  frozen peak, rock pillars in the dunes, monoliths elsewhere). They get full aerial range, swing arcs on scene changes, and visible cables:
  twin ODM hooks with gas puffs, a web line with a splat, or a grapnel line, re-firing every 0.6 s to the nearest anchors ahead.
- From [claude-shorts](https://github.com/AgriciDaniel/claude-shorts): **word-synced captions** (faster-whisper word timestamps per
  narration line, aligned to the script; each word lights up as it is said) with its "Bounce" pop (70% → 120% → 100%);
  **export settings** (H.264 High 4.2, CRF 18, slow) and an **export check** after every render (1080x1920, fps, audio, 3–90 s, −14 LUFS).

## Anime look (v10)
- **Animation on twos** (`ANIME_TWOS` in engine.html), the technique Spider-Verse and Arcane use to make 3D read as hand-drawn:
  each fighter's drawing (pose, limbs, hair, breathing, face) is held for 5 frames = 12 drawings/s, and drops to 2-frame holds
  (30/s, "on ones") around hits and fast moves; camera, effects and screen travel stay smooth at 60 fps. Measured: 8 drawing
  changes per 40 frames in normal action.
- **Cel shading**: one hard shadow tone + lit tone (TV-anime two-colour "kage"), flat fills (no AO gradient), stronger crisp rim light.
- **Gear Fourth** acts out "inflates": torso and arms balloon (`puff` act option).

## Hand-written stories (v10.1)
Template narration read as a list of move names. Every video now gets a hand-written story in `data/stories.js`:
who each fighter is (what they want) → what's at stake → momentum swings → a turning point that costs something → payoff.
Lines name the moves that actually play, fit their beats (≈15 spoken chars/s), and `node whatif.js check` flags any that run long.
Written so far: Luffy vs Naruto, Kakashi vs Vader, Naruto vs Thor, Zoro vs Gojo.

## Real motion capture (v11)
Keyframed poses looked computer-made, so the fighters' bodies are now driven by real recorded human motion: the CMU Graphics Lab
Motion Capture Database (mocap.cs.cmu.edu, free for any use including commercial; the GLB conversion comes from
huggingface.co/datasets/codepawl/cmu-mocap-glb). 35 takes in `assets/mocap/` — boxing, punch and kick combos, jump/spin kicks,
swordplay, falls, stumbles, idles.
- `tools/mocap_build.py` → `assets/mocap/lib.js`: forward kinematics, rig space, heading drift removed, ~380 strike contact
  moments (fist / foot at full extension) found automatically.
- `mocap.js`: per-fighter timeline from the fight's impacts — real boxer stance between attacks; each hit is a real punch or
  kick whose contact frame lands on the impact; combos are real runs of punches retimed; hits add a recoil layer.
- `rig3d.js applyMocap`: each bone aimed along its captured 3D direction, elbows/knees as true hinges, feet planted on the floor.
- Still animated on twos, frozen in hit-stops; hands back to the knockback / victory beats at the K.O. `?mocap=0` = old keyframes.

## Lessons from Lemo-Opuscar (v11.1)
A reference video the user sent pointed to Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar), a library of film styles made in code
by a coding agent. Its 80s cel-anime STYLE.md and its DIRECTOR.md / TECHNIQUE.md mostly confirm what the engine already does: characters
on twos with camera and FX on ones, hitstop and impact frames, a hook in 3 s, every action with a sound, -14 LUFS, contact-sheet review.
Three rules were missing and are now in:
- **Coloured line art** (rig3d.js `inkOf`): each outline is a dark, slightly more saturated version of its own fill, "never pure black".
- **Halation** (engine.html postFX): the widest bloom radius is tinted red-orange, so energy glows warm at its edges.
- **One beat of true silence before the finisher** (lib/sfx.py): music, SFX and their reverb drop about 40 dB for 0.45 s, with the narrator
  left in, then the hit lands. The KO time now goes through `fight_base()`, which counts the power-up interludes. The old formula
  `fight[0] + 18*fs` landed mid-fight, so the music drop before the KO had been firing about 14 s early.

## Tools from the reference videos (v12)
The user's reference video lists 7 repos for motion graphics made in code. What each means for this engine:

| Tool | Used? | How |
|---|---|---|
| Lemo-Opuscar (film styles in code) | yes | Its cel-anime and directing rules: coloured line art, halation, a true silence before the finisher, the subject filling at least 1/3 of the frame at the K.O. (v11.1) |
| React Three Rapier (physics for three.js) | yes | We use its engine, Rapier, directly. `tools/physics/ragdoll.js` bakes six limp-body K.O. falls (11 bodies, hinged elbows and knees, ball joints elsewhere). `assets/ragdoll/lib.js` plays them back through `applyMocap`. Rendering is parallel and out of order, so the physics is baked, never run live. The bake re-tries a fall until it ends lying flat. |
| librosa (beat tracking) | as an idea | Our score is synthesized on a known grid, so no beat tracking is needed. The grid is phased so a bar's downbeat lands exactly on the finisher (`lib/sfx.py`). |
| ElevenLabs connector (voice, music, SFX) | blocked | The account's free 10,000 credits are used up until 2026-12-30. `lib/narrate.py --take` already accepts an ElevenLabs narration take. |
| Blender MCP | no | Needs a Blender instance with a GPU, which this headless container lacks. |
| Manim, pixelfx | no | Maths explainers and pixel art: not this genre. |

## The fight director (v14, 12-24)

Every fight is planned step by step before a frame is drawn: how they meet, every blow (who, which strike, blocked or clean), where
each part happens and what the camera does. Method: "direct, don't describe" (concept → beats → rules → avoid → review).

- `data/directions.js`: hand-written shot lists, one per matchup. `lib/director.js` compiles and checks them, and writes an automatic
  plan for a matchup without one (types, order and places drawn fresh, avoiding what the previous video used).
- **The meeting** (2.4 s after the VS card): walk, run, drop, float or blink in, then a stand-off.
- **Rounds** (`rounds.js`): 2-4 whole set pieces per fight, each with its own arena, blows, camera and spoken line: brawl, sky, chase,
  cross (dash-throughs), juggle, ambush (teleports), throw, siege. Slots: start, mid, late, peak.
- The planned strikes drive the motion capture too, so a planned kick is a real recorded kick.
- `node whatif.js plan <a> <b>` prints the shot list and saves it to `plans/`. `node tools/dailies.js <a>-vs-<b> out.jpg` renders one still
  per step with the plan under it, and flags anyone out of frame, too small, or striking from out of reach. Fix, then render.
- The team's director is `.claude/agents/fight-director.md` (repo root).
