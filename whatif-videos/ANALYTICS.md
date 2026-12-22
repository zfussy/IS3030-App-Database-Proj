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
