# S01 narration: findings and prompt

Measured from the 73.2 s preview with speech recognition, pitch tracking and level meters. Nobody listened by ear. Pitch was read from the full mix, so treat it as approximate.

## Findings
- **Too fast where it matters.** Hook about 265 words a minute, "But home is a world away, so he stays" about 300, the villain's threat about 320, "Not one scratch" three words in 0.4 s. Cap's reveal is about 200 and is the best-paced line.
- **One volume for everything.** Every line peaks within about 4 dB. Joke, threat, grief and finisher all sound equally important.
- **Voices are too close.** Narrator and Cap both sit near 122 Hz, and Zoro is only slightly lower (97-116 Hz). Speaker tags are doing the work the voices should do.
- **Words get lost.** Speech recognition misheard "Then Thanos" ("Vintano's") and "Three swords" ("Resorts"), and dropped "One breath" completely. That is the villain's entrance and the line before the finisher.
- **It says what we can see.** "Iron Man falls. Hulk falls. Thor falls." and "Zoro swings at Cap's shield" describe the picture instead of adding to it.
- **Pauses are accidental.** Lines are spaced by shot length, so the joke, the reveal and a scene change get similar gaps.
- **Emotion is written but never used (repo code).** `lib/script.js` tags lines [excited], [serious], [whispers], but the local voice in `lib/narrate.py` ignores tags. Narrator speed is fixed at 1.18x and dialogue gets a further 6%.

## THE PROMPT
> Rebuild the narration for a 55-62 s story video. Record voices first, then time the animation to them. Original cast only: RUSK, MARROW, THE TOLL and a NARRATOR. Do not imitate any existing character's or actor's voice.
>
> **Voices** (someone listening with eyes closed must know who is speaking)
> - NARRATOR: warm, close to the mic, dry humour, 110-125 Hz. Tells it like a secret, never like a trailer.
> - RUSK: low gravel, 80-95 Hz, sparse, slightly late to answer.
> - MARROW: clear, higher, 165-200 Hz, precise. Breath and cracks appear only in the reveal.
> - THE TOLL: slowest and deepest, 60-75 Hz, with a faint metal ring after each phrase.
>
> **Pace.** Hook 190-210 words a minute, story 165-185, jokes 160 with a pause before the punchline, reveal 120-140, villain 100-120. Never above 215. Total 85-100 words. If a line does not fit, cut words, never speed it up.
>
> **Script and direction**
> | Speaker | Line | Delivery | Pause after |
> |---|---|---|---|
> | Narrator | "Rusk could break anything. Except one shield." | Confident, then drop on "one shield" | 0.3 s |
> | Narrator | "He was looking for the harbour. He found an army." | Deadpan | 0.4 s |
> | Marrow | "Are you lost?" | Suspicious | 0.5 s |
> | Rusk | "No." | Too quick, clearly lying | 0.5 s |
> | Narrator | "They fed him. So he stayed." | Soft, warm | 0.3 s |
> | Narrator | "Every night, he swung at her shield. Every night, not a mark." | Playful, second half tired | 0.4 s |
> | Narrator | "Then the bell rang." | Quiet, almost a whisper | 0.8 s, music out |
> | The Toll | "Who is left?" | Bored, not shouting | 0.6 s |
> | Rusk | "Me." | Flat | Hit lands |
> | Narrator | "Not a mark." | Echo the earlier line, now afraid | 0.6 s |
> | Marrow | "You could always break it, Rusk." | In pain, breathing between phrases | 0.5 s |
> | Marrow | "You held back. I was behind it." | Slower, voice cracks on "behind" | 1.0 s, no music |
> | Rusk | "Nobody's behind that one." | Lowest and quietest line in the video | 0.4 s silence, then the strike |
> | Narrator | nothing | Let the hit and the falling metal speak | 1.5 s |
> | Marrow | "Stay." | Small, hopeful | 0.5 s |
> | Rusk | "Harbour's waiting." | Gentle | 0.4 s |
> | Marrow | "It's the other way." | Holding back a laugh | 0.7 s |
> | Rusk | "I know." | Same lie as the first "No." | End |
>
> **Acting rules.** Generate 3 takes per line and choose by ear. Give the voice model a performance note per line. If it ignores emotion tags, set speed, pitch and volume per line instead. Stress one word per sentence. Keep natural breaths. Never narrate an action the viewer can see.
>
> **Mix.** Voice clearly on top: music at least 12 dB below it, hits never on top of a word (move the hit or the line by 0.15 s). Let quiet lines be 5-7 dB quieter than loud ones and compress lightly. Same room tone for all characters in a scene, narrator dry. Full mix -14 LUFS, peak at or below -1 dB.
>
> **Captions.** Word-timed from the final recording, matching the spoken words exactly.
>
> **Reject and redo if:** speech recognition misses a word, any line goes over 215 words a minute, two characters are within 20 Hz of each other, every line has the same volume, a hit covers a word, or the reveal does not work with the picture turned off.

## Code changes to make
1. `lib/narrate.py`: read per-line `speed`, `gain_db` and `pause_after`; stop applying 1.18x and the extra 6% to every line.
2. `lib/narrate.py`: act on the emotion tags, by mapping them to speed and gain, or by using a voice engine that supports them.
3. `lib/sfx.py`: apply the per-line gain after `voice_chain`, or its compression will flatten it again.
4. Add a check that transcribes the final mix, compares it with the script and fails on missing words.
