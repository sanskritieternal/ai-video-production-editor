# Plan 85: upstream Burst Frame profiles, storyboard scene fill and Gemini take review

Status: built 2026-12-10 on branch claude/upstream-burst-frame (three upstream commits ported by hand); not merged, not released, not checked live. Date: 2026-12-10.
Owner decisions are marked **Owner**.
Tracker: APP-709.

## Problem

The original project added three things on top of the Burst Frame we already have:

1. **Per-model profiles** (`5852b696`): a burst prompt is fitted to the model. MiniMax models get at most 2,000 characters, `#01` numbering, a `[Static shot]` camera command and the nearest valid clip length; Hailuo 2.3 says its real 6-second timing.
2. **Fill a scene with Burst Frame** (`4e613e7d`): in the Storyboard, one frame of a scene becomes 20 continuity-locked stills (cut from a burst video), and the user picks which ones fill the scene's shots. New MCP tools for it.
3. **Gemini video take review** (`f15665b6`): Gemini watches each filmed take with sound, scores it (image, animation, camera, background extras, consistency, lip sync, audio), and with several takes picks the best one. New MCP tool `project_review_videos` and a `/pick-takes` recipe.

## What was built

- The three commits were cherry-picked onto `origin/main` one by one. Each conflicted; conflicts were resolved by hand.
- **Prompt builder** (`src/services/burstFrame.ts`): our references-only mode and reference lock were kept and combined with upstream's formats (`full`, `compact`, `minimal`), lead-in, numbering and clip length. The checker takes an optional character limit. German messages in the upstream text were translated to English.
- **Panel and video page**: the Burst Frame panel passes the model, the clip length and the references together; the video page refuses a prompt longer than the model allows.
- **Models that were already here**: upstream's commit also registered MiniMax H3 and Hailuo 2.3 on the video page. This app already had both, so the second copy was removed (the type list, the picker rows, the aspect, model, and duration tables, and the generate case).
- **Storyboard scene fill**: upstream edited the Storyboard inside `ProjectHubWorkspace.tsx`; here that page is its own file. The "Fill scene N with Burst Frame" button and the scene panel were added to `project-hub/StoryboardPhase.tsx`, with new props handed down from the hub.
- **Take review**: the review function, handlers and the MCP binding were put into the hub (same place as the continuity review); the review panel became its own file `project-hub/ShotTakeReviewPanel.tsx`; `ShotTile.tsx` shows the score on filmed shots; `project-hub/FilmingPhase.tsx` has the "Review all takes" button and the panel under each shot.
- **Saved fields**: `ShotPrompt.videoReviews` and `ShotPrompt.videoTakeComparison` are results Gemini produced, not script content, so `src/scriptgen/fieldGuide.ts` marks both as `skipped` (runtime).

## Checks

| Check | Result |
|---|---|
| Typecheck (`tsc -p tsconfig.build.json`) | Passes |
| Burst, model, reference, video review and agent tool tests run alone | Pass |
| Full `npm test` | See the tracker row |
| In the app | Not checked: needs a Gemini key (review) and a video key (burst, MiniMax) |

## Owner decisions

- **Owner (open, O-206)**: try it with real keys: a MiniMax burst, "Fill scene with Burst Frame", and "Review all takes" on two filmed takes; then merge when you like.

## Not in this plan

- The upstream Images page changes and Library AI search (separate groups).
