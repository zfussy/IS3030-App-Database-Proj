# WHAT IF? — power-scaled versus video factory

Generates vertical (1080×1920, 30 fps, ~55–65 s) "What if X fought Y?" videos:
original script → narrator voiceover → animated fight → word-by-word subtitles → synthesized SFX + music → MP4 + post caption.
Everything is drawn and synthesized in code: no AI video credits, no stock assets, no copyrighted art or audio.

## Commands
```bash
node whatif.js naruto ironman          # render one matchup  → out/001-naruto-vs-ironman.mp4 (+ .txt post caption)
node whatif.js random 5                # 5 new random matchups (never repeats; favors close cross-franchise fights)
node whatif.js gojo sasuke --no-render # write the script only; preview live at engine.html?spec=gojo-vs-sasuke
node whatif.js list                    # every fighter id + version
node whatif.js rank                    # the full power ranking
node whatif.js check                   # proves the scale is consistent (no A>B>C>A loops, order never matters)
node whatif.js naruto ironman --take=vo.mp3   # use an ElevenLabs narration take instead of the local voice
```
Requirements: Node + Playwright/Chromium, ffmpeg, Python 3 with numpy, `pip install kokoro-onnx soundfile`,
and the Kokoro model files in `models/` (kokoro-v1.0.onnx + voices-v1.0.bin from the kokoro-onnx GitHub releases).
~2–2.5 min render per video on CPU.

## Narration
* `lib/script.js` writes one spoken line per beat (hook, versions, 3 stat callouts, tally, every fight subtitle, verdict, CTA),
  made speakable (e.g. "10/10" → "10 out of 10", "FTL" → "faster than light").
* `lib/narrate.py` voices each line with **Kokoro** (open-source neural TTS, runs locally, free, unlimited; a michael/fenrir
  blend at 1.18× speed), caching each line.
* **The voice drives the timeline**: if a line needs longer than its beat, that beat is time-stretched (slight slow-mo)
  instead of rushing the voice. Subtitles, animation and SFX all follow the same time-warp, so they stay in sync.
* Music + SFX duck about 11 dB under the voice.
* **ElevenLabs option:** generate ONE take of all narration lines in order with a pause between lines
  (the lines are in `specs/<id>.json → narration`), save it as an mp3, and pass `--take=file.mp3`. It's split at the pauses
  and placed the same way. (The connected ElevenLabs account currently has 0 credits.)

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

`node whatif.js check` currently reports: 35 fighters · 39,270 triples · 0 cycles · 0 order-dependent results.

## Adding a fighter (data/characters.js)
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
* `lib/narrate.py`: voiceover + time-warp
* `lib/sfx.py`: procedural music bed + SFX + final mix with voice ducking
* `lib/snap.js`: dev helper; contact sheet of chosen timestamps
* `out/`: finished videos, `.txt` post captions, `history.json` (episode numbers, no repeats)

Fan-made power-scaling analysis; character names belong to their owners. Designs are original stylizations.
Monetizing videos of trademarked characters carries IP risk; check the platform's rules.
