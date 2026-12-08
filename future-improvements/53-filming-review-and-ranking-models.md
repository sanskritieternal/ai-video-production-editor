# Choose the model for filming review and reference ranking (APP-502)

Priority: Important (the Filming page only ever uses Gemini for these two steps, and the user wants any provider).
Size: Medium to large. Three phases, each its own branch, version and release.
Status: plan written 2026-12-07. Phase 1 merged (PR 372, 2026-12-07). Phases 2 and 3 built in PR 378 (open). Unit-tested only; no provider was called. Plan 49 (one model registry, APP-280) is on main and is reused here.
Related: tracker APP-502.

## What the user asked for
- Choose the model for the two Gemini steps on the Filming page, not only Gemini:
  - **Clip review**: the model that checks each finished clip against its references (drives Self-refine).
  - **Reference ranking**: the model that picks each shot's references.
- Offer any provider the user has a key for: Gemini, Claude, OpenAI, and Kimi, DeepSeek, GLM, Qwen.
- Choice stored in **two places**: a global default in Settings, and a per-project override on the Filming page.
- Decisions taken from the user's answers (2026-12-07):
  - **Review dropdown lists only image-capable models**, read from each provider's model list. Text-only models are hidden, because a review has to see the frames.
  - **Ranking is hybrid**: a text model is the primary ranker; Gemini embeddings are an optional way to pick candidates when the library is large; a fallback runs when embeddings or the chosen model are unavailable. Configurable weights and thresholds. Returns a relevance score, matching reasons and a confidence level per reference. No vendor lock-in.

## Correction 2026-12-07 (found when starting Phase 1d)
An earlier reading of the code said the review was embeddings only. That was wrong: the batch already has a vision judge:
- `reviewShotVisualContinuity` in `src/services/geminiService.ts` (around line 3077) sends images to Gemini Flash, or to Claude Code when the picture-check switch is on, and reads back a score, status and issues.
- `reviewShotFrameVisually` in `src/workspaces/ProjectHubWorkspace.tsx` (around line 7665) builds the prompt and calls it. The filming self-refine calls the continuity review in `rendered` mode (around line 9753).
- The embedding check (`reviewGeminiContinuityForRenderedShots`) runs only when the visual review fails.
- **Gap found:** in `rendered` mode the visual review judges `shot.imageUrl`, the still picture, not the filmed clip's frames. So a clip is not checked against its own frames. This matches APP-450 (filmed shots that do not match their storyboard frames).
- Stage 1a and 1b build clip-frame review with any provider, so they fill that gap. The open decision is how to combine them with the existing visual review (see APP-502).

## Decision 2026-12-07: hybrid vision review (replaces the Phase 1 design above)
- Vision-model review becomes the **primary** judgment. Any vision-capable model from OpenAI, Anthropic, Gemini or another compatible provider, through one adapter per provider.
- Input: representative frames extracted from each finished clip, sent with the shot's reference images and description.
- Criteria: character identity, face, clothing, environment, composition, art style, camera angle, scene continuity, overall reference adherence.
- Output: PASS, DRIFT or NEEDS_REVIEW, with criterion scores, confidence, affected frame timestamps, explanation and correction suggestion.
- Gemini embedding similarity stays as a secondary check and as the fallback when the vision model fails. Do not remove it.
- Settings per capability: provider, model, criteria, thresholds, review mode (global and per project).
- Needed: retry and provider-failure handling, cost controls (frame sampling, cached results), review history, unit tests for adapters, evaluation logic, fallback and an end-to-end clip review with a fake provider.
- Staging (proposed, not started): 1a adapters and evaluation logic with tests; 1b frame extraction and review history; 1c Filming page settings and dropdowns; 1d live checks per provider (each paid call asked for first). Keys for Claude and OpenAI are still needed for 1d.

## What exists today (read from the code)
- `src/services/filmingRefine.ts` holds the Gemini steps:
  - the Gemini ranking comment (embeddings) and review (a Gemini model), and the Self-refine limit `FILMING_SELF_REFINE_MAX_FILMS = 3`;
  - `localRankReferences` (line 41), the name-matching fallback used when Gemini is over its limit;
  - `markGeminiQuotaHit` / `geminiQuotaActive` (one-hour pause after a quota error) and `createGeminiStepAnnouncer` (the on-screen notice).
- The Filming page's "Continuity & context memory" block (labelled "Gemini Context Memory") and its two checkboxes, "Auto-rank filming refs" and "Self-refine filmed continuity".
- Plan 49 already plans a single registry (`src/services/modelCapabilityRegistry.ts`), a Models page with keys, and one picker. This plan should use that registry, not add a second list of providers.

## Design
1. **Use the plan 49 registry.** Each text model gets a `vision` capability flag (accepts images). The review dropdown filters on that flag. The flag comes from the provider's model list where the API gives one; otherwise it is set in code and marked `listed-unverified` until run once.
2. **Settings.**
   - Global: `reviewModel` and `rankingModel` (provider + model id), in the existing secure key storage for keys. Set in the Models page.
   - Per project: optional override of both, stored with the project. The project file holds only the choice, never a key.
   - Resolution order: project override, then global default, then Gemini (current behaviour) when a Gemini key exists.
3. **Ranking pipeline** (new module, e.g. `src/services/referenceRanking.ts`):
   - input: the shot text, characters, environment and the reference list (name, approval, priority, has image);
   - step 1 (optional): if the library is larger than a threshold, the candidate set is narrowed by Gemini embeddings or by name matching;
   - step 2: a text model scores the candidates, returning JSON with score, reasons and confidence per reference;
   - step 3: weights and thresholds from config combine the model score with approval and priority, and keep the top N;
   - fallback: if the model fails, times out or hits a quota, use `localRankReferences` and say so in the on-screen notice.
4. **Review step.** Same contract as today (a verdict of pass or drifted with reasons), sent to the chosen vision model. Provider calls go through one small adapter per provider (request shape, image input, JSON reply). Start with the four named providers; the others follow once their adapter is tested.
5. **Notices.** Reuse `createGeminiStepAnnouncer` in a generic form (step, provider, model), so a failing non-Gemini model is reported the same way.
6. **Cost.** The batch dialog (`filmingGeminiWarning`) names the chosen provider and model, and says that a review is a paid call.

## Phases
| Phase | Content | Done when |
|---|---|---|
| 1. Review model choice | Add `vision` flag to the text models in the registry; reviewer adapter per provider (Gemini first, then Claude and OpenAI, then the others); global and per-project setting; dropdown on the Filming page; batch dialog names the model. Gemini stays the default. | Unit tests for the adapter contract and the resolution order; one real clip reviewed by each provider with a key the owner supplies. |
| 2. Hybrid ranking | `referenceRanking.ts` with the text-model ranker, weights and thresholds, optional embedding candidate step, fallback to `localRankReferences`. Settings for the ranker model. | Unit tests for scoring, thresholds and fallback; a real shot ranked by one text model and one Gemini run, compared by hand. |
| 3. Remaining providers and checks | Kimi, DeepSeek, GLM, Qwen adapters where image input is supported; live check of the quota fallback; guide page update. | Each provider marked verified or `listed-unverified`. |

## Rules to follow (from CLAUDE.md)
- The per-project choice is a saved project field, so `src/scriptgen/fieldGuide.ts` must say what the Script Generator does with it (`skipped`, with the reason, is the likely answer) in the same change, or the build fails.
- A new or changed setting on the Filming page means the guide in `docs/pages/` for that page is updated in the same pull request.
- Every paid provider call is announced in the batch dialog before it runs (see step 6). Live checks spend the owner's credits, so each run is asked for first unless the owner has said to go ahead.
- Tracker: APP-502 moves to In progress when Phase 1 starts. Keys the owner must supply go in `tracker/OWNER_TODO.md`.

## Open items for the owner
- Keys for Claude, OpenAI and the other providers (Gemini is already set). Each is needed before its phase can be live-checked.
- Whether Phase 3 may wait until after the first release.

## Built 2026-12-08
- Phase 1 (stages 1a to 1d): PR 372, merged 2026-12-07. Unit-tested; full `npm test` passed; not checked live (no provider call, Claude and OpenAI keys not supplied).
- Phase 2 (hybrid reference ranking): branch `feat/app451-ranking-2`, PR 378 (open). `referenceRanking.ts` (text-model ranker, Gemini embedding narrowing for large libraries, approval and priority weights, name-matching fallback, score, reasons and confidence per reference), `referenceRankingProviders.ts` (Gemini, OpenAI, Anthropic), `rankingChoice.ts` and the Ranking model dropdown (per project and default for all projects), wired into the filming run and the batch dialog warning. Unit-tested only; not checked live.
- Phase 3 (partly built, same PR 378): DeepSeek, Kimi, GLM and Qwen are in the Ranking model list through their OpenAI-compatible hosts. Addresses and key slots come from `modelProviderRegistry.ts`, model ids from `hostedTextModels.ts`; no response_format is sent. Unit-tested only; none has been run with a real key, so each stays listed-unverified. **Not done:** vision review for these four (the repo has no verified image-capable model id for them, and the image request format needs a live check), the live checks per provider, and the live check of the quota fallback.
- Ranking weights and thresholds are in `DEFAULT_RANKING_CONFIG`; there is no screen to edit them yet.

