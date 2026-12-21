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
  blend at 1.18× speed), caching each line.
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
* Render cost: about 9–10 min per 60fps video.
