# Plan 54: resolution and output size for videos (and the image gaps)

Status: built (all six stages and the follow-ups merged and released in 3.2.225); checks with real providers still open (see the end). Date: 2026-12-08, status updated 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-506 to APP-514. Owner and later rows: O-49, O-50 (closed 2026-12-09), O-51, L-26.

## Problem

Create Images has an Image Size picker (1K / 2K / 4K, `IMAGE_SIZES` in `ImageGenerationWorkspace.tsx`). Create Videos has no general resolution picker. Only LTX, LTX Audio, P-Video and Seedance 2.5 have one (state at `VideoGenerationWorkspace.tsx` lines 666-676). About 30 of 43 engines have none, and many send a literal such as `resolution: '720p'` or `'1080p'` (lines about 1343-1660). The owner's screenshot shows Veo 3.1 Lite with Format and Duration but no resolution.

## Owner decisions (2026-12-08)

- **Owner**: list the full ladder 480p, 720p, 1080p, 1440p (QHD), 2160p (4K).
- **Owner**: when an engine cannot do the chosen size, auto-fit to the nearest size it supports and say so on screen (and in the job note). Do not silently send something else.
- **Owner**: 8K (4320p) is not an engine option. It is an "Upscale to 8K" step after generation, using the Upscale page, with its cost shown.
- **Owner**: save a project default and let each shot override it.
- **Owner**: show the cost change when a higher size costs more, as Create Images does.
- **Owner**: Create Videos first, then the rest in later releases.

## What the audit found (read-only, 2026-12-08)

- Veo 3.1 / Fast go through Replicate (`replicateService.generateVideoWithVeoReplicate`) with `resolution: '720p'` and `duration: 8` hard-coded. Project Hub passes `'16:9'` only.
- Veo 3.1 Lite and Omni 10 (VEO Studio hosted, `services/veoStudioOnline.ts`) send prompt, model, aspect_ratio, duration. No resolution field.
- Local VEO Studio engine (`services/veoStudioVideo.ts`) sends `quality` 720 or 1080, from one global setting in `components/MainVideoConnection.tsx`.
- `services/falVideoCatalog.ts` already lists `resolutions[]` and a default for its models (Kling 3 4K and MiniMax H3: 768P/2K/4K; Hailuo 2.3: 540p-1080p; PixVerse 6: 720p/1080p; Wan 3.0: 480p-1080p). `falAiService.generateVideoWithFalCatalog` and `higgsfieldService` accept `opts.resolution`; no workspace passes one.
- Hard-coded 720p: Grok, Seedance 2.0, PixVerse C1, Grok Imagine I2V, Aurora. Hard-coded 1080p: Wan 2.7 and 3.0, Flux 3, Happy Horse, LTX.
- No resolution input at all: Gemini Omni, Kling models, Seedance 1.5, Wan 2.2, MachGen, local models.
- `src/types.ts` has no resolution field (only `aspectRatio` and model names). Size lives in component `useState`.
- Image gaps: Node Workspace hard-codes 1K/2K; Project Hub Nano Banana Pro path hard-codes 1K; Imagen takes aspect ratio only.
- No shared capability table. `modelCapabilityRegistry` carries no resolutions.

The audit was a read-through by an agent. Stage 0 re-checks the claims that decide the design.

## Stage 0: confirm the facts (no code)

1. Re-read the call sites above and list, per engine id, the resolutions it really accepts (from the code, and from the provider docs where the code is silent).
2. Check whether xAI, Kling, Seedance 2.0 and MachGen accept a resolution field the app does not send.
3. Gate: a table engine id -> accepted resolutions -> source (code line or doc) is written into this file under "Capability table".

## Stage 1: Create Videos picker (APP-506) - done 2026-12-08

1. One shared table `src/config/videoResolutions.ts`: engine id -> allowed resolutions, default, price effect. Built from stage 0. Existing per-engine lists (LTX, Seedance, P-Video, FAL catalog) are read from their current sources, not copied.
2. A function `fitResolution(engineId, wanted)` that returns the chosen size, whether it was changed, and why. The nearest supported size wins; ties go to the lower size (cheaper) unless the owner says otherwise.
3. A Resolution picker in the Quick Setup card of Create Videos next to Format and Duration. It shows the full ladder; sizes the engine cannot do are marked "will use 1080p". Engines with a fixed size show "fixed by service".
4. Replace the hard-coded literals (lines about 1343-1660) with the fitted value. The old per-model boxes (LTX, Seedance, P-Video) are folded into the one picker; saved settings keep working.
5. Show the cost change using the existing cost-rate code (`src/data/defaultCostRates.ts`).
6. MCP: add one `videoResolution` setting to `mcp/modules/videoGenTools.ts` next to the existing `ltx*`, `pVideo*` and `seedance*` ones; keep the old names working.
7. Docs: update `docs/pages/PAGE_<ID>.md` for Create Videos in the same change. A changelog entry and a patch version (RELEASE_PROCESS.md).
8. Tests: `fitResolution` cases (exact, nearest, tie, fixed engine, unknown engine), the table has a default for every engine id in the Create Videos list, and no literal `resolution: '` remains in `VideoGenerationWorkspace.tsx`.
9. Gate: typecheck, `npm test`, and a live look in the dev server (dark and light, 1600 and 1024 wide, `node scripts/audit-ui-pages.mjs`). Say plainly what was seen on screen and what was only unit-tested. A paid clip is not needed to prove the picker; one real clip per changed engine family is the live check, and it needs the owner's keys.

## Stage 2: Veo (APP-507, APP-508) - done 2026-12-08

Finding: the VEO Studio API already takes `quality` (720p or 1080p), so the planned credit-spending test was not needed. The account's model list shows Veo 3.1 Lite 720p/1080p and Omni 10 720p only. Replicate's Veo 3.1 and Veo 3.1 Fast schemas take 720p or 1080p.

1. Veo 3.1 Lite (VEO Studio online endpoint): per-clip quality from the Create Videos picker; the quality saved on the endpoint is the default. Omni 10 is fixed at 720p.
2. VEO Studio API Engine (desktop, "custom-video" with the veo-studio protocol): per-clip 720/1080; the Video quality in Settings is the default.
3. Veo 3.1 / Fast on Replicate: 720p or 1080p; default stays 720p. There is no 4K path.
4. Left for stage 4: Project Hub still forces 16:9 for Veo and has no picker.
5. Checked: unit tests for the table, the request body and the per-clip override; on screen with the network stubbed, Veo 3.1 at 1080p sent resolution 1080p to Replicate. Not run: a real clip, so output size was not read from a file (owner row O-50).

## Stage 3: Project default and shot override (APP-509, part 1) - done 2026-12-08

1. Two saved fields in `src/types.ts`: `StoryBible.videoResolution` (project default) and `ShotPrompt.videoResolution` (this shot). Both hold a rung of the ladder; empty means follow the project, then the engine's default. `resolveWantedResolution` in `src/config/videoResolutions.ts` applies that order and ignores a value that is not on the ladder.
2. Field guide (`src/scriptgen/fieldGuide.ts`): both are `skipped` as `set-in-app`. The size of a clip is a model setting chosen on the editor's screens, like the voice source at project level. The field-guide test also forbids `planned` entries now, so the choice was written or skipped. Note for the owner: the script generator does not write the size, so a generated package carries none; the editor keeps it in the project file.
3. Old projects open unchanged (field absent).
4. Gate met: typecheck, field-guide tests and the resolution tests pass.

## Stage 4: Project Hub shots and FAL catalog (APP-509, part 2) - done 2026-12-08

1. Same picker in Project Hub shot video, fed by the same table, passing `opts.resolution` to `generateCatalogVideo`.
2. Gate: live look and one clip per catalog family (keys needed).

## Stage 5: image gaps (APP-510) - done 2026-12-08

1. Node page: a Model node for Gemini 3 Pro, Gemini 3 Pro (Replicate), Nano Banana 2 (fast), Nano Banana Pro and Seedream has a Picture size (1K, 2K, 4K); the model default is what the node always sent (`src/config/nodeImageSizes.ts`). Seedream takes 2K or 4K, so 1K becomes 2K. Other models have no size.
2. Project Hub: the Nano Banana Pro poster path follows the page's size (default 1K, as before).
3. Create Images: Imagen says it sets its own size; only the aspect ratio can be chosen.
4. Checked: typecheck and unit tests. The Node and Hub pickers were not seen on screen.

## Stage 6: 8K by upscale (APP-511) - done 2026-12-08

1. Finding: the Upscale page's picture models reach 8192 px on the long edge, but its video models stop at 3840 px. So **Upscale to 8K** is offered under a finished picture, and **Upscale to 4K** under a finished clip; the page would cut an 8K clip to 4K anyway. A test (`upscaleHandoff.test.ts`) keeps the offer in step with the model limits.
2. The button opens the Upscale page with the file added as an input and the output size preset set; the run, its cost estimate and the save stay on that page.
3. Checked: typecheck and unit tests. The buttons and the hand-off were not seen on screen (they need a finished picture or clip); no upscale was run.

## Out of scope

- Resolutions an engine cannot produce are never faked by stretching. Only the Upscale page makes a larger file.
- Avatar, Reel and Compositing keep their own 480p/720p choices; the engines allow nothing higher.

## Risks

- A provider may change its allowed sizes. The table is the single place to fix, and a test checks every engine has an entry.
- Higher sizes cost more and take longer. The picker shows the cost and the default stays where it is today for every engine, so nothing gets dearer without a click.
- Other sessions edit this folder. Use a worktree for the code stages, recheck the version number against `origin/main`, and take ids for new tracker rows from `origin/main` (APP-504 and O-47 were the highest on 2026-12-08).

## Follow-ups done 2026-12-08 (after the merge of PR 388)

- **Generator (APP-512):** the owner chose to have the Script Generator write the sizes. `videoResolution` is now an optional line per shot in 5_Shots.md and in the project basics of 3_Production_Bible.md, in the AI shot prompt, the checker, the importer and the field guide (both `written`). This reverses the stage 3 choice of "skipped".
- **Hub Veo aspect (APP-513):** Veo is filmed 9:16 for a tall project or shot, 16:9 otherwise.
- **8K clips (APP-514):** Bria Video (Replicate `bria/video-increase-resolution`, scale 2 or 4, up to 8K, $0.05 per second of output) was added to the Upscale page; the hand-off under a clip picks it with the 8K size. Chosen from a web search on 2026-12-08 (Topaz on Replicate lists 720p, 1080p and 4k only); the owner may swap the provider. Not run with a real key.

## What was not checked with a real provider (2026-12-09)

Everything below is built and unit-tested. These were not seen working against a real service:

- Bria Video on a real clip (needs a Replicate key; about $0.05 per second of output). The owner may pick another 8K video provider.
- One real clip per changed engine family (the Stage 1 and Stage 4 gates). Only Veo 3.1 Lite through the hosted VEO Studio plan tool was run: a 1080p, 4-second clip measured 1920 x 1080 from the MP4 header on 2026-12-09, and an 8-second 1080p clip was made (size not read).
- The editor itself generating a hosted VEO Studio clip and reading the saved size.
- Filming one Project Hub shot with a project size set.

O-50 was closed as Done on the owner's word on 2026-12-09 with this list written into its row.
