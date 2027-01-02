# TikTok performance log (@thebestwhatifs, via Windsor)

Daily snapshot. "Hold @3s" = share of viewers still watching at second 3. "v4" = cold-open teaser + short verdict (from 2026-12-18).

## 2026-12-18 baseline (v2/v3 videos)

| Video | Posted | Length | Views | Likes | Comments | Avg watch | Full watch | Hold @3s | Hold @10s | Hold @30s |
|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man | 12-18 | 62.7s | 92 | 2 | 0 | 9.0s | 1.9% | 44% | 17% | 8% |
| Zoro vs Itachi | 12-18 | 57.5s | 91 | 1 | 1 | 8.5s | 3.2% | 43% | 16% | 8% |

Findings: 57% gone by second 3 (title cards, no action) → added a 1.5s fight teaser with "WHO WINS?" at 0s.
Fight section holds (8%→7% from 20–44s); viewers leave after the K.O. → verdict cut from 9s to 6.6s, ends on the comment prompt.
92–99% of views come from For You, so distribution is fine; retention is the lever.

## Changes log

- 2026-12-18 · v4: cold open (fight teaser, no winner shown), shorter verdict, spoiler-free captions.
- 2026-12-19 · captions: 5 rotating tease lines (no engine change, not enough data).
- 2026-12-21 · v6/v7 (user request): 3D blocky models, cinematic story intro, narrator only, impact frames; then real combat, a 3D battlefield and canon details (data/canon.js). The queue is re-rendered in this style.
- 2026-12-22 · v9–v10 (user requests): living faces, voice-first mix at -14 LUFS, word-synced captions, anime look (on twos, cel shading), hand-written stories (data/stories.js).
- 2026-12-23 · v11 (user request): real motion capture drives the fighters (CMU database). Data: Doom vs Madara hit 844 views / 95 likes, so the Doom series goes next, starting with Doom vs Jin-Woo.
- 2026-12-23 · v12–v12.1 (user requests): physics ragdoll K.O., team review (5s select, first blow ~10s, poll end card, no ticking clock), canon audit of all 60 fighters, gap-free audio mix. Data 12-24: Doom vs Ichigo, the first v12.1 video, has the best retention yet (87/60/49% at 1/3/5s, 15.0s avg watch).
- 2026-12-24 · v13 (user request): fluid motion: bodies on ones at 60 fps instead of 12 drawings/s, Catmull-Rom mocap, wider strike blends. No data-driven change today (one v12.1 video, 150 views).

## 2026-12-19 (daily run)

Account: 0 followers · 2 public videos · 3 total likes · 0 profile views (last 7 days). No new posts since 12-18, so no v4 data yet.

| Video | Posted | Length | Views | Δ vs 12-18 | Likes | Comments | Shares | Avg watch | Full watch |
|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man | 12-18 20:45 | 62.7s | 98 | +6 | 2 | 0 | 0 | 9.0s | 1.8% |
| Zoro vs Itachi | 12-18 22:03 | 57.5s | 95 | +4 | 1 | 1 | 0 | 9.2s | 2.9% |

Decision: data too thin (+10 views total, no new posts) → no engine change. Both videos have stalled near 100 views, the usual cap when TikTok's first test batch doesn't hold viewers.
Caption fix only: the tease line now rotates over 5 variants so videos sent on the same day don't repeat it.

## 2026-12-20 (daily run)

Account: 0 followers · 2 public videos · 3 total likes · 1 profile view (last 7 days). Still no new posts, so still no v4 data.

| Video | Views | Δ vs 12-19 | Likes | Comments | Avg watch | Full watch |
|---|---|---|---|---|---|---|
| Naruto vs Iron Man | 103 | +5 | 2 | 0 | 8.9s | 1.7% |
| Zoro vs Itachi | 96 | +1 | 1 | 1 | 9.1s | 2.9% |

Decision: no change (no new data). Backlog: 11 videos handed over and not yet posted.

## 2026-12-21 (daily run)

Account: 0 followers · 2 public videos · 3 total likes · 1 profile view (last 7 days). Still only the 2 original posts, so there's no data yet on v4 or later.

| Video | Views | Δ vs 12-20 | Likes | Comments | Shares | Avg watch | Full watch |
|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man | 103 | +0 | 2 | 0 | 0 | 8.9s | 1.7% |
| Zoro vs Itachi | 96 | +0 | 1 | 1 | 0 | 9.1s | 2.9% |

Decision: no data-driven change (both videos stalled, no new posts). The user asked for these instead (12-21, now v7):
real combat, a 3D battlefield with realistic scale and travel, and canon character details (see Changes log).
Backlog: 12 videos handed over and not yet posted.

## 2026-12-22 (daily run)

Account: 0 followers · 3 public videos · 7 total likes · 4 profile views. One new post since yesterday: Doom vs Madara (v4 cold open).

| Video | Views | Δ vs 12-21 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 103 | +0 | 2 | 0 | 0 | 8.9s | 1.7% | 67% | 46% | 32% | 17% | 11% | 8% | 4% |
| Zoro vs Itachi (v1) | 96 | +0 | 1 | 1 | 0 | 9.2s | 2.8% | 68% | 47% | 33% | 20% | 12% | 9% | 6% |
| Doom vs Madara (v4, cold open) | 98 | new | 4 | 0 | 0 | 9.9s | 2.7% | 76% | 52% | 23% | 14% | 10% | 6% | 5% |

v4 vs v1: the cold open holds more viewers in the first seconds (76% vs 67% at 1s, 52% vs 46% at 3s), and gets the best average watch (9.9s) and the most likes (4).
It then drops harder at 4–5s (23% vs 32%). In v4 that's where the cold open ended and the slow power-scaling intro began, which v9 has since removed (it now cuts straight to the character select and then the fight).
Decision: one video, about 100 views, isn't enough to change anything, so no engine change today. v9 already fixes the 5s drop. Check the next v9 videos for whether retention holds past 5s.
Delivered: 001-ironman-vs-naruto (v9 flagship), 034-goku-vs-luffy (v9), 023-doommcu-vs-luffy (v9). The user asked for one polished video at a time and 2–3 a day.

## 2026-12-23 (daily run)

Account: 0 followers reported (Windsor's follower series stops at 12-22) · 3 public videos.
**Doom vs Madara took off: 98 → 844 views and 95 likes (11% like rate) in a day.** The two v1 videos stayed flat.

| Video | Views | Δ vs 12-22 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 104 | +1 | 2 | 0 | 0 | 8.8s | 1.7% | 68% | 46% | 32% | 17% | 11% | 8% | 4% |
| Zoro vs Itachi (v1) | 96 | +0 | 1 | 1 | 0 | 9.2s | 2.8% | 68% | 47% | 33% | 20% | 12% | 9% | 6% |
| Doom vs Madara (v4, cold open) | 844 | +746 | 95 | 1 | 0 | 11.2s | 2.0% | 75% | 51% | 35% | 22% | 12% | 9% | 6% |

Read: with 8x the audience, Doom vs Madara's curve still beats both v1 videos at every point to 10s (75/51/35/22 vs 68/46/32/17–20)
and holds the best average watch (11.2s). The like rate (11%) is far above the others (1–2%). The difference that stands out is the
topic: Avengers: Doomsday's Doctor Doom, while the film is out and trending, against an anime top-tier.
Decision (one change): make the Doom series the next videos. Today's video is Doom vs Sung Jin-Woo (a close 6/10 fight, Solo Leveling
also trending), re-made on the current engine (real motion capture, hand-written story) rather than sending the older Doom renders.
Retention still halves by 3s on every video, so the first 3 seconds stay the main thing to improve once v9+ videos have data.
Delivered: 024-doommcu-vs-jinwoo (v11: real motion capture + hand-written story).

## 2026-12-24 (daily run)

Account: 0 followers reported (Windsor's follower series still reads 0) · 4 public videos.
**Doom vs Ichigo (v12.1, team-review cut) posted ~00:10 UTC: 150 views and 10 likes in about 12 hours, with the best retention of any video so far.**
Doom vs Madara slowed down (844 → 855).

| Video | Views | Δ vs 12-23 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 105 | +1 | 2 | 0 | 0 | 8.7s | 1.6% | 68% | 46% | 31% | 17% | 10% | 8% | 4% |
| Zoro vs Itachi (v1) | 97 | +1 | 1 | 1 | 0 | 9.1s | 2.8% | 69% | 46% | 32% | 19% | 12% | 8% | 6% |
| Doom vs Madara (v4, cold open) | 855 | +11 | 95 | 1 | 0 | 11.1s | 1.9% | 75% | 51% | 34% | 22% | 12% | 9% | 6% |
| Doom vs Ichigo (v12.1) | 150 | new | 10 | 1 | 0 | **15.0s** | **4.7%** | **87%** | **60%** | **49%** | **31%** | **20%** | **16%** | **11%** |

Read: Doom vs Ichigo beats Doom vs Madara at every point on the curve: 87/60/49/31% at 1/3/5/10s against 75/51/34/22%.
Average watch is up 35% (15.0s vs 11.1s) and the full-watch rate is 2.4x. This is the first video with the team-review changes:
a 5s character select, the first exchange at about 10s, a big poll end card and no ticking clock.
The like rate (6.7%) is below Madara's 11%, but Madara's came after it was pushed to 8x more people, so it isn't comparable yet.
Decision: the evidence points the same way as yesterday's changes, but it's one video at 150 views, so no new pacing change today.
Today's engine change was the user's request instead (fluid motion: bodies on ones at 60 fps, smooth mocap). Check whether
Doom vs Flash (the first v13 video) holds the Ichigo curve. The biggest remaining drop is still 0–3s (100 → 60%).
The Doom series is out of close matchups (the remaining Doom fights all score 9/10 or 10/10), so the next two videos are the
hand-written Kakashi vs Vader and Naruto vs Thor (both 7/10).
Delivered: 037-doommcu-vs-flash (v13, user request), plus 038-kakashi-vs-vader and 039-naruto-vs-thor (v13).

## 2026-12-25 (daily run)

Account: 0 followers reported (Windsor's follower series still reads 0) · 4 public videos · nothing new posted since Doom vs Ichigo.

| Video | Views | Δ vs 12-24 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 105 | +0 | 2 | 0 | 0 | 8.7s | 1.6% | 68% | 46% | 31% | 17% | 10% | 8% | 4% |
| Zoro vs Itachi (v1) | 97 | +0 | 1 | 1 | 0 | 9.1s | 2.8% | 69% | 46% | 32% | 19% | 12% | 8% | 6% |
| Doom vs Madara (v4, cold open) | 880 | +25 | 97 | 1 | 0 | 11.0s | 1.9% | 75% | 50% | 34% | 22% | 12% | 9% | 6% |
| Doom vs Ichigo (v12.1) | 214 | +64 | 16 | 1 | 0 | **14.2s** | **4.2%** | **86%** | **59%** | **48%** | **30%** | **20%** | **15%** | **10%** |

Read: Doom vs Ichigo kept its lead as it grew from 150 to 214 views (14.2s average watch against 11.0s for Doom vs Madara), so the
early result was not a fluke of the first viewers. Its like rate is 7.5% against 11.0%. The two v1 videos have stopped getting views.
Decision: no pacing or hook change. Nothing made after v12.1 has been posted, so v13 and v14 have no data yet.
Watch when v14 is posted: the meeting scene moves the first hit about 2 s later, so compare retention at 10-15 s with Doom vs Ichigo.
Matchups: Ichigo against a Marvel villain is the best holder so far, so today's lead video is Thanos vs Ichigo (6/10).
Canon fixes found on the stills: Gear 5 now has white hair and clothes, and Gojo's blindfold stays off after Six Eyes.
Made: 040-thanos-vs-ichigo, 041-luffy-vs-thor, 005-zoro-vs-gojo (v14, hand-written stories and directions).
Delivered: all three, 73.4-74.4 s. The voice check found hits covering words, so the sound was re-mixed (not re-rendered): hits drop up to
3.7 dB under the narrator, "He swings anyway" is 3 dB louder, and Kuina is now pronounced "koo-ee-nah" (it sounded like "Q&A"). The check no
longer flags phonetic spellings such as "Loofy". Its one remaining flag is "rains", heard as "reigns" (same sound).

## 2026-12-26 (daily run)

Account: 0 followers reported · 4 public videos · nothing new posted since Doom vs Ichigo (12-24).

| Video | Views | Δ vs 12-25 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 105 | +0 | 2 | 0 | 0 | 8.7s | 1.6% | 68% | 46% | 31% | 17% | 10% | 8% | 4% |
| Zoro vs Itachi (v1) | 97 | +0 | 1 | 1 | 0 | 9.1s | 2.8% | 69% | 46% | 32% | 19% | 12% | 8% | 6% |
| Doom vs Madara (v4, cold open) | 899 | +19 | 101 | 1 | 0 | 10.9s | 1.8% | 75% | 50% | 34% | 21% | 12% | 9% | 6% |
| Doom vs Ichigo (v12.1) | 241 | +27 | 20 | 1 | 0 | **14.3s** | **4.1%** | **86%** | **59%** | **48%** | **30%** | **20%** | **16%** | **10%** |

Read: cold-open videos (Madara, Ichigo) keep beating the two v1 videos at every second; Doom vs Ichigo is still the best holder.
Decision: no hook or pacing change. Six finished videos (037-041, 005) are not posted, so v13 and v14 still have no data.
Matchups: Ichigo again for the lead video (Flash vs Ichigo, 6/10), then Tanjiro vs Spider-Man and Gojo vs Magneto (both 6/10).
Bug fixed (every fighter): after a motion-captured move the rig kept the captured twist, so quiet poses (power-ups, close-ups, the winner)
could show the torso slid off the hips. Every pose now starts from rest. Videos up to 041 were rendered with the bug.
Canon fixes: Tanjiro (checkered haori, hanafuda earrings, swept hair, scar and Mark on his left, orange Sun Breathing), Magneto (pointed helmet
brow, a mouth, no red patches when he blinks, no lightning from his invisible magnetism).
End card: the winner's name is now white on black (a red name on a red card could not be read; 041 Luffy vs Thor still has the old card).
Delivered: 042-flash-vs-ichigo, 043-tanjiro-vs-spiderman, 044-gojo-vs-magneto.

## 2026-12-27 (daily run)

Account: follower series still reads 0 (latest day 12-26) · 0 profile views on 12-26 · 6 public videos, 2 new.

| Video | Views | Δ vs 12-26 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Naruto vs Iron Man (v1) | 105 | +0 | 2 | 0 | 0 | 8.7s | 1.6% | 68% | 46% | 31% | 17% | 10% | 8% | 4% | 90% / 0% |
| Zoro vs Itachi (v1) | 97 | +0 | 1 | 1 | 0 | 9.1s | 2.8% | 69% | 46% | 32% | 19% | 12% | 8% | 6% | 95% / 0% |
| Doom vs Madara (v4, cold open) | 918 | +19 | 106 | 1 | 0 | 10.9s | 2.0% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 92% / 7% |
| Doom vs Ichigo (v12.1) | 267 | +26 | 20 | 1 | 0 | 14.2s | 4.1% | 86% | 58% | 48% | 31% | 20% | 16% | 10% | 80% / 16% |
| Jin-Woo vs Ichigo (new, posted 12-27 02:37 UTC) | 242 | new | 16 | 0 | 0 | 13.6s | 8.4% | 82% | 55% | 39% | 30% | 19% | 14% | 11% | 99% / 0% |
| The Rock at the DMV (new, comedy, not made here, posted 12-27 04:39 UTC) | 182 | new | 15 | 0 | 0 | **20.2s** | **21.0%** | 75% | **61%** | **54%** | **41%** | **31%** | **24%** | 11% | 99% / 0% |

Read: the comedy video holds viewers best so far (20.2 s average, 21% finish, against 14.2 s and 8.4% for the best fights). It is one video
with 182 views after about 8 hours, so treat it as an early sign.
Decision: no engine change and no new fights made or delivered. The account has moved to the comedy show, which is made and posted from the
user's Mac, and nine finished fights (037-044, 005) are still unposted.

## 2026-12-28 (daily run)

Account: follower series still reads 0, but the Frank Ocean video alone reports 4 new followers · 9 public videos, 5 new since yesterday's
run. Naruto vs Iron Man and Zoro vs Itachi (both v1) no longer appear in the data (deleted, hidden, or dropped by the connector).

| Video | Views | Δ vs 12-27 | Likes | Comments | Shares | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Frank Ocean staircase (new, music true story, 12-28 03:53 UTC) | **3106** | new | 289 | 1 | 3 | 21.5s | 13.1% | 77% | 59% | 51% | 41% | 33% | 28% | 18% | 98% / 2% |
| NFL refs follow you home (new, comedy, 12-27 14:35) | 274 | new | 23 | 0 | 0 | **22.8s** | **26.5%** | 80% | **65%** | **57%** | **46%** | **38%** | **30%** | **19%** | 91% / 1% |
| Charlie Chaplin's body (new, true story, 12-28 01:00) | 256 | new | 22 | 0 | 0 | 14.8s | 13.5% | 76% | 51% | 42% | 23% | 17% | 14% | 9% | 98% / 0% |
| Bowser returns desk (new, comedy, 12-27 18:02) | 156 | new | 6 | 0 | 0 | 11.7s | 12.1% | 72% | 46% | 31% | 23% | 17% | 14% | 10% | 92% / 1% |
| Emu War (new, true story, 12-27 22:23) | 125 | new | 11 | 0 | 0 | 11.5s | 7.1% | 71% | 52% | 33% | 20% | 15% | 13% | 6% | 94% / 0% |
| The Rock at the DMV (comedy) | 185 | +3 | 15 | 0 | 0 | 19.2s | 19.9% | 75% | 58% | 52% | 39% | 30% | 23% | 11% | 93% / 0% |
| Doom vs Madara (v4, cold open) | 923 | +5 | 106 | 1 | 0 | 10.9s | 2.0% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 91% / 7% |
| Doom vs Ichigo (v12.1) | 283 | +16 | 22 | 1 | 0 | 14.9s | 4.4% | 86% | 59% | 49% | 32% | 21% | 16% | 10% | 76% / 19% |
| Jin-Woo vs Ichigo | 257 | +15 | 18 | 0 | 0 | 12.9s | 7.7% | 81% | 53% | 38% | 29% | 18% | 13% | 10% | 96% / 0% |

Read: Frank Ocean passed every other video in about 9 hours. It was tied to a song that had just dropped; the two older-history stories got
125 and 256 views, so the timely subject is the likely reason, not the true-story format alone. Among comedy, NFL refs and The Rock hold best.
Decision: no engine change, no new fights made or delivered (same reason as 12-27: the account has moved on, nine fights are unposted).

## 2026-12-29 (daily numbers)

Account: follower series still reads 0; per-video counts add up to 12 new followers (Frank Ocean 11, Doja Cat 1) · profile views 4 on 12-27,
0 so far for 12-28 · 13 public videos, 4 new, none missing since 12-28.

| Video | Views | Δ vs 12-28 | Likes | Comments | Shares | New followers | Length | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Frank Ocean staircase | **16478** | **+13372** | 1418 | 4 | 25 | 11 | 62.1s | **23.5s** | 15.4% | 77% | 59% | 51% | 40% | 32% | 28% | 18% | 97% / 2% |
| Joe Burrow fossils (new, NFL, 12-28 18:34 UTC) | 334 | new | 19 | 0 | 0 | 0 | 76.0s | 16.5s | 9.0% | 77% | 47% | 39% | 27% | 20% | 16% | 9% | 75% / 23% |
| Doja Cat 20 songs (new, music, 12-29 03:35) | 260 | new | 27 | 0 | 0 | 1 | 74.2s | 10.4s | 4.5% | 75% | 55% | 49% | 16% | 12% | 10% | 5% | 95% / 4% |
| Stevie Nicks (new, music, 12-29 11:35) | 133 | new | 16 | 0 | 0 | 0 | 76.7s | 18.7s | 9.2% | 76% | 52% | 41% | 26% | 22% | 22% | 15% | 97% / 2% |
| Superhero roommate (new, comedy, 12-28 14:35) | 105 | new | 5 | 0 | 0 | 0 | 76.2s | 10.9s | 3.6% | 78% | 63% | 47% | 28% | 14% | 10% | 5% | 92% / 0% |
| NFL refs follow you home | 278 | +4 | 23 | 0 | 0 | 0 | 59.7s | 22.4s | **26.0%** | 80% | 64% | 57% | 46% | 37% | 29% | 19% | 89% / 1% |
| Charlie Chaplin's body | 263 | +7 | 22 | 0 | 0 | 0 | 67.4s | 15.1s | 12.7% | 76% | 49% | 40% | 22% | 17% | 14% | 9% | 94% / 1% |
| The Rock at the DMV | 188 | +3 | 15 | 0 | 0 | 0 | 55.3s | 19.0s | 19.4% | 74% | 57% | 51% | 39% | 30% | 23% | 11% | 91% / 1% |
| Bowser returns desk | 167 | +11 | 7 | 0 | 0 | 0 | 48.5s | 12.4s | 12.6% | 72% | 48% | 33% | 24% | 18% | 14% | 11% | 90% / 1% |
| Emu War | 148 | +23 | 13 | 0 | 0 | 0 | 67.7s | 13.2s | 9.3% | 71% | 53% | 35% | 22% | 18% | 15% | 9% | 90% / 0% |
| Doom vs Madara | 931 | +8 | 106 | 1 | 0 | 0 | 58.1s | 10.9s | 2.0% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 91% / 8% |
| Doom vs Ichigo | 296 | +13 | 22 | 1 | 0 | 0 | 60.6s | 14.7s | 4.2% | 85% | 59% | 49% | 32% | 21% | 16% | 10% | 73% / 21% |
| Jin-Woo vs Ichigo | 263 | +6 | 18 | 0 | 0 | 0 | 54.6s | 12.8s | 7.8% | 80% | 53% | 38% | 29% | 18% | 13% | 10% | 94% / 1% |

Read: a timely music subject is not enough by itself. Doja Cat was just as timely but had 260 views after about 9 hours, against 3106 for
Frank Ocean at the same age. It matched Frank Ocean at 5 s (49% vs 51%) and then fell to 16% at 10 s (vs 40%), so seconds 5-10 lost the
viewers. This corrects the 12-28 read. The four new videos run 74-77 s; the three best holders run 55-62 s (small sample, so only a hint).
Joe Burrow gets 23% of its views from search. Stevie Nicks had been up only about 70 minutes, too early to judge.

## 2026-12-30 (daily numbers)

Account: follower series still reads 0; per-video counts add up to 13 new followers (Frank Ocean 11, Doja Cat 1, Stevie Nicks 1) · profile
views **144 on 12-28** (the Frank Ocean day; filled in late), 0 so far for 12-29 · 16 public videos, 3 new, none missing since 12-29.

| Video | Views | Δ vs 12-29 | Likes | Comments | Shares | New followers | Length | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Frank Ocean staircase | 16808 | +330 | 1433 | 4 | 25 | 11 | 62.1s | **23.3s** | 15.3% | 77% | 59% | 51% | 40% | 32% | 28% | 18% | 97% / 2% |
| Ohtani sleeps ten hours (new, MLB, 12-29 18:35 UTC) | 90 | new | 2 | 0 | 0 | 0 | 75.1s | 8.9s | 5.1% | 66% | 39% | 29% | 17% | 11% | 8% | 6% | 92% / 6% |
| Travis Scott, Hell of a Night (new, music, 12-30 11:34) | 74 | new | 4 | 0 | 0 | 0 | 69.5s | 14.1s | 4.9% | 70% | 44% | 30% | 16% | 14% | 13% | 8% | 100% / 0% |
| Fake Zombies / ZZ Top (new, music, 12-30 03:35) | 60 | new | 0 | 0 | 0 | 0 | 72.0s | 5.3s | 0.0% | 72% | 35% | 26% | 12% | 5% | 0% | 0% | 98% / 0% |
| Stevie Nicks | 266 | **+133** | 31 | 0 | 1 | 1 | 76.7s | 18.5s | 10.0% | 77% | 52% | 41% | 25% | 21% | 18% | 14% | 91% / 7% |
| Joe Burrow fossils | 357 | +23 | 20 | 0 | 0 | 0 | 76.0s | 16.1s | 8.7% | 77% | 47% | 39% | 27% | 20% | 16% | 8% | 75% / 23% |
| Doja Cat 20 songs | 271 | +11 | 28 | 0 | 0 | 1 | 74.2s | 10.3s | 4.6% | 74% | 54% | 48% | 16% | 12% | 10% | 5% | 93% / 5% |
| Superhero roommate | 105 | +0 | 5 | 0 | 0 | 0 | 76.2s | 10.9s | 3.6% | 78% | 63% | 47% | 28% | 14% | 10% | 5% | 92% / 0% |
| NFL refs follow you home | 280 | +2 | 23 | 0 | 0 | 0 | 59.7s | 22.6s | **26.4%** | 80% | 64% | 57% | 46% | 37% | 29% | 19% | 90% / 1% |
| Charlie Chaplin's body | 265 | +2 | 22 | 0 | 0 | 0 | 67.4s | 15.0s | 12.5% | 75% | 48% | 40% | 22% | 16% | 14% | 9% | 93% / 1% |
| The Rock at the DMV | 189 | +1 | 15 | 0 | 0 | 0 | 55.3s | 18.9s | 19.3% | 74% | 57% | 51% | 39% | 30% | 23% | 11% | 90% / 1% |
| Bowser returns desk | 167 | +0 | 7 | 0 | 0 | 0 | 48.5s | 12.4s | 12.6% | 72% | 48% | 33% | 24% | 18% | 14% | 11% | 90% / 1% |
| Emu War | 148 | +0 | 13 | 0 | 0 | 0 | 67.7s | 13.2s | 9.3% | 71% | 53% | 35% | 22% | 18% | 15% | 9% | 90% / 0% |
| Doom vs Madara | 939 | +8 | 106 | 1 | 0 | 0 | 58.1s | 10.9s | 2.0% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 91% / 8% |
| Doom vs Ichigo | 306 | +10 | 22 | 1 | 0 | 0 | 60.6s | 14.4s | 4.1% | 85% | 58% | 48% | 32% | 21% | 16% | 10% | 70% / 24% |
| Jin-Woo vs Ichigo | 263 | +0 | 18 | 0 | 0 | 0 | 54.6s | 12.8s | 7.8% | 80% | 53% | 38% | 29% | 18% | 13% | 10% | 94% / 1% |

Read: the Frank Ocean wave is over (+330 after +13372). The three new videos opened weakly: 35-44% left at 3 s and 26-30% at 5 s, against
57-64% and 51-57% for Frank Ocean, NFL refs and The Rock. ZZ Top had 60 views after about 9 hours (Frank Ocean 3106, Doja Cat 260 at that
age). Travis Scott was only about 75 minutes old. So the opening is today's problem, before pacing or length matter. All three are under
100 views, so the percentages are rough. All seven videos posted after Frank Ocean run 69-77 s.
Stevie Nicks is the best of those seven (18.5 s average watch, 12% like rate).

## 2026-12-31 (daily numbers)

Account: follower series still reads 0; per-video counts still add up to 13 new followers (Frank Ocean 11, Doja Cat 1, Stevie Nicks 1) ·
profile views 10 on 12-29, 0 so far for 12-30 · 16 public videos. The first Travis Scott post (12-30 11:34 UTC, 74 views yesterday) is gone
and the same caption was posted again on 12-31 03:36 UTC under a new id. That repost is the only new video since 12-30.

| Video | Views | Δ vs 12-30 | Likes | Comments | Shares | New followers | Length | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Travis Scott, Hell of a Night (repost, 12-31 03:36 UTC) | 198 | new | 18 | 0 | 0 | 0 | 69.4s | 14.1s | 6.1% | 70% | 50% | 42% | 31% | 19% | 14% | 8% | 99% / 1% |
| Frank Ocean staircase | 16906 | +98 | 1440 | 4 | 25 | 11 | 62.1s | **23.3s** | 15.2% | 77% | 59% | 51% | 40% | 32% | 28% | 18% | 97% / 2% |
| Stevie Nicks | 303 | +37 | 33 | 0 | 1 | 1 | 76.7s | 18.3s | 10.1% | 77% | 52% | 40% | 25% | 20% | 18% | 13% | 85% / 12% |
| Ohtani sleeps ten hours | 110 | +20 | 3 | 0 | 0 | 0 | 75.1s | 9.5s | 4.9% | 69% | 45% | 31% | 20% | 12% | 8% | 5% | 93% / 5% |
| Joe Burrow fossils | 373 | +16 | 20 | 0 | 0 | 0 | 76.0s | 15.7s | 8.4% | 76% | 47% | 38% | 26% | 20% | 15% | 8% | 73% / 25% |
| Fake Zombies / ZZ Top | 72 | +12 | 2 | 0 | 0 | 0 | 72.0s | 11.1s | 3.4% | 72% | 40% | 30% | 18% | 12% | 9% | 9% | 97% / 0% |
| Doja Cat 20 songs | 274 | +3 | 28 | 0 | 0 | 1 | 74.2s | 10.2s | 4.5% | 73% | 53% | 47% | 15% | 12% | 10% | 5% | 92% / 6% |
| Superhero roommate | 106 | +1 | 5 | 0 | 0 | 0 | 76.2s | 10.9s | 3.6% | 78% | 63% | 47% | 28% | 14% | 10% | 5% | 92% / 0% |
| NFL refs follow you home | 280 | +0 | 23 | 0 | 0 | 0 | 59.7s | 22.6s | **26.4%** | 80% | 64% | 57% | 46% | 37% | 29% | 19% | 90% / 1% |
| Charlie Chaplin's body | 265 | +0 | 22 | 0 | 0 | 0 | 67.4s | 15.0s | 12.5% | 75% | 48% | 40% | 22% | 16% | 14% | 9% | 93% / 1% |
| The Rock at the DMV | 189 | +0 | 15 | 0 | 0 | 0 | 55.3s | 18.9s | 19.3% | 74% | 57% | 51% | 39% | 30% | 23% | 11% | 90% / 1% |
| Bowser returns desk | 167 | +0 | 7 | 0 | 0 | 0 | 48.5s | 12.4s | 12.6% | 72% | 48% | 33% | 24% | 18% | 14% | 11% | 90% / 1% |
| Emu War | 148 | +0 | 13 | 0 | 0 | 0 | 67.7s | 13.2s | 9.3% | 71% | 53% | 35% | 22% | 18% | 15% | 9% | 90% / 0% |
| Doom vs Madara | 948 | +9 | 106 | 1 | 0 | 0 | 58.1s | 9.9s | 2.0% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 90% / 9% |
| Doom vs Ichigo | 313 | +7 | 23 | 1 | 0 | 0 | 60.6s | 14.4s | 4.0% | 85% | 59% | 48% | 32% | 21% | 16% | 10% | 70% / 24% |
| Jin-Woo vs Ichigo | 263 | +0 | 18 | 0 | 0 | 0 | 54.6s | 12.8s | 7.8% | 80% | 53% | 38% | 29% | 18% | 13% | 10% | 94% / 1% |

Posts per UTC day (still public, plus the removed Travis Scott post): 12-27 five, 12-28 four, 12-29 three, 12-30 two, 12-31 one so far.
Read: a quiet day because little was posted and Frank Ocean is finished (+98). The Travis Scott repost had 198 views in about 9 hours: under
Doja Cat (260) and far under Frank Ocean (3106) at that age, over ZZ Top (60). It holds 31% at 10 s, second to Frank Ocean among the music
stories (Stevie Nicks 25%, ZZ Top 18%, Doja Cat 15%). Videos that keep gaining after day one get views from search: Stevie Nicks 7% to 12%
search since yesterday, Joe Burrow 25%, Doom vs Ichigo 24%. ZZ Top's numbers rose as it passed 60 views, so yesterday's 0% was thin data.

## 2027-01-01 (daily numbers)

Account: follower series still reads 0; per-video counts still add up to 13 new followers · profile views 7 on 12-30, 0 so far for 12-31 ·
16 public videos, none new, none missing since 12-31. Last post: Travis Scott, 12-31 03:36 UTC, about 33 hours before this run.

| Video | Views | Δ vs 12-31 | Likes | Comments | Shares | New followers | Length | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Travis Scott, Hell of a Night | 266 | **+68** | 22 | 1 | 0 | 0 | 69.4s | 15.2s | 6.5% | 71% | 53% | 45% | 32% | 20% | 15% | 9% | 97% / 2% |
| Frank Ocean staircase | 16968 | +62 | 1444 | 4 | 25 | 11 | 62.1s | **23.2s** | 15.2% | 77% | 59% | 51% | 40% | 32% | 28% | 18% | 97% / 2% |
| Stevie Nicks | 327 | +24 | 34 | 0 | 1 | 1 | 76.7s | 17.9s | 9.5% | 77% | 51% | 40% | 25% | 20% | 18% | 13% | 81% / 16% |
| Joe Burrow fossils | 383 | +10 | 20 | 0 | 0 | 0 | 76.0s | 15.6s | 8.4% | 76% | 46% | 38% | 26% | 20% | 16% | 8% | 71% / 27% |
| Doja Cat 20 songs | 276 | +2 | 28 | 0 | 0 | 1 | 74.2s | 10.2s | 4.5% | 74% | 53% | 47% | 15% | 12% | 10% | 5% | 92% / 7% |
| Ohtani sleeps ten hours | 111 | +1 | 3 | 0 | 0 | 0 | 75.1s | 9.4s | 4.8% | 68% | 44% | 31% | 20% | 12% | 8% | 5% | 92% / 5% |
| Fake Zombies / ZZ Top | 73 | +1 | 2 | 0 | 0 | 0 | 72.0s | 10.9s | 3.3% | 71% | 40% | 29% | 17% | 12% | 9% | 9% | 95% / 0% |
| Superhero roommate | 106 | +0 | 5 | 0 | 0 | 0 | 76.2s | 10.9s | 3.6% | 78% | 63% | 47% | 28% | 14% | 10% | 5% | 92% / 0% |
| NFL refs follow you home | 283 | +3 | 23 | 0 | 0 | 0 | 59.7s | 22.4s | **26.2%** | 80% | 64% | 57% | 46% | 37% | 29% | 19% | 89% / 2% |
| Charlie Chaplin's body | 265 | +0 | 22 | 0 | 0 | 0 | 67.4s | 15.0s | 12.5% | 75% | 48% | 40% | 22% | 16% | 14% | 9% | 93% / 1% |
| The Rock at the DMV | 189 | +0 | 15 | 0 | 0 | 0 | 55.3s | 18.9s | 19.3% | 74% | 57% | 51% | 39% | 30% | 23% | 11% | 90% / 1% |
| Bowser returns desk | 167 | +0 | 7 | 0 | 0 | 0 | 48.5s | 12.4s | 12.6% | 72% | 48% | 33% | 24% | 18% | 14% | 11% | 90% / 1% |
| Emu War | 148 | +0 | 13 | 0 | 0 | 0 | 67.7s | 13.2s | 9.3% | 71% | 53% | 35% | 22% | 18% | 15% | 9% | 90% / 0% |
| Doom vs Madara | 952 | +4 | 106 | 1 | 0 | 0 | 58.1s | 9.8s | 1.9% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 89% / 9% |
| Doom vs Ichigo | 317 | +4 | 23 | 1 | 0 | 0 | 60.6s | 14.4s | 4.0% | 85% | 59% | 48% | 32% | 21% | 16% | 10% | 70% / 24% |
| Jin-Woo vs Ichigo | 263 | +0 | 18 | 0 | 0 | 0 | 54.6s | 12.8s | 7.8% | 80% | 53% | 38% | 29% | 18% | 13% | 10% | 94% / 1% |

Read: nothing new was posted, so the account gained only 179 views. Stevie Nicks' search share keeps rising (7%, 12%, 16% over three days)
and Joe Burrow is at 27%. Travis Scott's caption names the song and "the story behind", but search is only 2% after 33 hours.

## 2027-01-02 (daily numbers)

Account: follower series still reads 0; per-video counts still add up to 13 new followers · profile views 3 on 12-31, 0 so far for 01-01 ·
18 public videos, two new (MY EYES, 01-01 23:35 UTC; HUMBLE., 01-02 03:35 UTC), none missing since 01-01.

| Video | Views | Δ vs 01-01 | Likes | Comments | Shares | New followers | Length | Avg watch | Full watch | Ret 1s | Ret 3s | Ret 5s | Ret 10s | Ret 20s | Ret 30s | Ret 45s | For You / Search |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kendrick, HUMBLE. (new, 9 h) | 172 | new | 12 | 0 | 0 | 0 | 77.4s | 16.1s | 6.4% | 73% | 58% | 48% | 30% | 20% | 17% | 11% | 97% / 2% |
| Travis Scott, MY EYES (new, 13 h) | 260 | new | 27 | 0 | 0 | 0 | 78.5s | 8.2s | 2.1% | 68% | 47% | 36% | 17% | 8% | 6% | 3% | 98% / 1% |
| Stevie Nicks | 443 | **+116** | 58 | 0 | 1 | 1 | 76.7s | 16.2s | 7.8% | 75% | 49% | 37% | 22% | 18% | 15% | 12% | 84% / 14% |
| Frank Ocean staircase | 17039 | +71 | 1449 | 4 | 25 | 11 | 62.1s | **23.2s** | 15.2% | 77% | 59% | 51% | 40% | 32% | 27% | 17% | 96% / 2% |
| Travis Scott, Hell of a Night | 292 | +26 | 24 | 1 | 0 | 0 | 69.4s | 15.0s | 6.3% | 71% | 53% | 44% | 32% | 20% | 15% | 9% | 92% / 6% |
| Joe Burrow fossils | 387 | +4 | 20 | 0 | 0 | 0 | 76.0s | 15.6s | 8.3% | 76% | 46% | 38% | 26% | 20% | 16% | 7% | 71% / 27% |
| Doja Cat 20 songs | 277 | +1 | 28 | 0 | 0 | 1 | 74.2s | 10.2s | 4.5% | 73% | 53% | 47% | 15% | 12% | 10% | 5% | 92% / 7% |
| Ohtani sleeps ten hours | 112 | +1 | 3 | 0 | 0 | 0 | 75.1s | 9.4s | 4.8% | 69% | 44% | 31% | 19% | 12% | 7% | 5% | 91% / 5% |
| Fake Zombies / ZZ Top | 75 | +2 | 2 | 0 | 0 | 0 | 72.0s | 10.6s | 3.2% | 70% | 40% | 28% | 17% | 12% | 8% | 8% | 92% / 0% |
| Superhero roommate | 106 | +0 | 5 | 0 | 0 | 0 | 76.2s | 10.9s | 3.6% | 78% | 63% | 47% | 28% | 14% | 10% | 5% | 92% / 0% |
| NFL refs follow you home | 284 | +1 | 23 | 0 | 0 | 0 | 59.7s | 22.4s | **26.1%** | 80% | 64% | 57% | 46% | 37% | 29% | 19% | 88% / 2% |
| Charlie Chaplin's body | 266 | +1 | 22 | 0 | 0 | 0 | 67.4s | 14.9s | 12.5% | 75% | 48% | 40% | 22% | 16% | 14% | 9% | 93% / 2% |
| The Rock at the DMV | 191 | +2 | 15 | 0 | 0 | 0 | 55.3s | 18.8s | 19.1% | 74% | 58% | 51% | 39% | 29% | 23% | 11% | 89% / 1% |
| Bowser returns desk | 168 | +1 | 7 | 0 | 0 | 0 | 48.5s | 12.3s | 12.5% | 72% | 48% | 33% | 24% | 18% | 14% | 10% | 90% / 1% |
| Emu War | 148 | +0 | 13 | 0 | 0 | 0 | 67.7s | 13.2s | 9.3% | 71% | 53% | 35% | 22% | 18% | 15% | 9% | 90% / 0% |
| Doom vs Madara | 958 | +6 | 106 | 1 | 0 | 0 | 58.1s | 9.8s | 1.9% | 74% | 50% | 34% | 21% | 12% | 9% | 6% | 89% / 10% |
| Doom vs Ichigo | 320 | +3 | 23 | 1 | 0 | 0 | 60.6s | 12.8s | 3.9% | 85% | 59% | 48% | 32% | 21% | 16% | 10% | 68% / 26% |
| Jin-Woo vs Ichigo | 263 | +0 | 18 | 0 | 0 | 0 | 54.6s | 12.8s | 7.8% | 80% | 53% | 38% | 29% | 18% | 13% | 10% | 94% / 1% |

Read: posting resumed; 667 views added (432 on the two new posts, 235 on older ones). Stevie Nicks got a second For You push four days
after posting: about 106 of its 116 new views came from For You and about 10 from search, so its search share slipped from 16% to 14%.
HUMBLE. holds 30% at 10 s against 17% for MY EYES, but both have few views.

Corrections: (1) the 33-hour gap was not shown to be caused by the permission prompt. The auto-post task that stalls on it is the backup
poster, and when its prompt was approved on 01-01 (18:41 UTC) it reported an empty queue. (2) The earlier Travis Scott posts that vanished
on 12-31 were set to private on purpose, as part of a planned swap.
