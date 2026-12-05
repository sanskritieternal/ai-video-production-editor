# Domain D: Models, Automation and Scale

Audit date 2026-12-04. Repo `/home/user/ai-video-production-editor`, version 3.2.208, branch `claude/gifted-edison-347a1m`. Upstream reference (read-only): `/home/user/ludwigkienle/ai-video-production-editor` v3.4.0. Read-only audit. Nothing was run against a paid provider; no key values were read.

Evidence levels: E1 doc, E2 source read, E3 traced across layers, E4 test exists (say if run), E5 runtime. I did not reach E5 anywhere (no Electron launch). What I executed: nine test files (78 tests, all pass) and one pure function (`pickVideoModel`) under plain Node. See "Evidence actually gathered".

Companion data: `data/findings_D.json` (42 findings D-001..D-042), `data/provider_inventory.json` (23 provider groups), `data/model_capability_matrix.json` (144 rows, regex-parsed from source, every row `verified:false`), `data/workflow_inventory.json` (Node Space).

All provider capabilities, prices and ids below are **repo-stated, not verified against provider docs**.

## 1. Executive summary

| # | Finding | Status | Pri |
|---|---|---|---|
| 1 | There is a typed registry (`modelCapabilityRegistry.ts`) and a provider layer (`modelProviderRegistry.ts`, 49 records, 19 `planned`), but the per-model facts (durations, ratios, resolutions, prices) still live in workspace option arrays and 3 typed catalogs. Not one list. (D-001, D-002) | PARTIAL | P2 |
| 2 | **Video workspace "Auto" cannot match most of its ranking table**: rankings use Project Hub ids, the Video page passes its own ids. Executed result: dialogue -> `gemini-omni`, action -> `kling-v3-pro-i2v-fal`, not Seedance 2.5/Veo as documented. No test covers it. (D-004) | BROKEN | P1 |
| 3 | **No spend cap or budget anywhere** (grep: 0). Estimate needs a user-typed price. MCP paid gate is a self-attested `confirm:true`. (D-013, D-014, D-023) | MISSING | P1 |
| 4 | fal job ids are not persisted and a poll timeout is classed as "retryable", so Filming (retries 5) can resubmit a paid job; bulk rows "running" at restart are re-queued. (D-012, D-028, D-029) | PARTIAL | P1 |
| 5 | A real generate -> review -> refine -> keep-best loop exists (max 3 passes, default ON), plus pixel film-look drift, vision "Check frames", voice drift. The cross-shot checker is embedding similarity, not defect detection. (D-035..D-039) | PARTIAL | P2 |
| 6 | Node Space: 19 node kinds, ports are names not types, UI connect is unvalidated, execution is a sequential loop, no parallel/conditional/loop/subgraph/plugin, no resume, Sampler is a pass-through. (D-017..D-021) | PARTIAL | P2-P3 |
| 7 | Scale: one `project.json` + asset files, whole-project serialisation, a 22,815-line Project Hub component, no virtualisation library, no benchmark. Evidence ends at 75-90 shots. (D-031, D-032) | LIMITED | P2 |
| 8 | API keys sit in renderer `localStorage`; no `safeStorage`. (D-016) | LIMITED | P1 |

## 2. Model and provider registry

### 2.1 What exists (E3)

- `src/services/modelCapabilityRegistry.ts` (460 lines): `ModelCapabilityRecord` with media kind (text, image, video, voice, music, sound, transcription, world, 3d), tasks, `ModelInputCapabilities` (prompt, image, references, mask, endFrame, audio, video), integration status, verification status, availability kind, entry points, per-entry-point aliases, optional `routes` (lines 18-70). `defineModelCatalog()` (line 188) lets workspace arrays register themselves. `MODEL_CAPABILITY_RECORDS` is seeded with 10 image + 9 video defaults (lines 99-170).
- `src/services/modelProviderRegistry.ts` (158 lines): 49 provider records, 30 `integrated`, 19 `planned` (`grep -c "status: 'planned'"` = 19). Key slot, base URL, openai-compatible protocol flag.
- UI: `ModelsPanel.tsx`, `ModelPicker.tsx`, `modelPrefs.ts` (show/hide), `modelReplacements.ts` ("Newer version"), `customEndpoints.ts` + `ProviderConnections.tsx`, `userFalVideoModels.ts`. All of these are absent from upstream (`git cat-file` on upstream HEAD): CUSTOM_ADDED.
- Plan/status doc: `future-improvements/49-unified-model-registry.md`. It says phases 1-4 are built and lists what was checked live (Models list 223 routes, switching a model off, saving a key, Fetch models, adding a custom endpoint with a stand-in provider) versus unit-tested only (host approval dialog logic, Deepgram, Anthropic compat, hosted ids "written from memory"). The packaged app and any real provider call were not checked.

### 2.2 Answer: is there one registry?

No. One **vocabulary** and one **provider layer**, populated from many lists (D-001):

| Source | Count (parsed) | Location |
|---|---|---|
| Video workspace options (+Auto) | 42 (+1) | `VideoGenerationWorkspace.tsx:164-197` |
| Image workspace options (+Auto) | 52 (+1) | `ImageGenerationWorkspace.tsx:196` |
| Project Hub reference images | 47 | `ProjectHubWorkspace.tsx:976` |
| Project Hub filming video (own ids) | 30, then FAL catalog spread | `ProjectHubWorkspace.tsx:1117,1148` |
| FAL video catalog | 8 | `falVideoCatalog.ts:45` |
| MachGen video / image | 5 / 2 | `machgenModels.ts:21` |
| Node (image / video / music / sfx / text) | 22 / 6 / 1 / 1 / 3 | `NodeWorkspace.tsx:1094-1175` |
| Local ComfyUI catalog | 8 (5 image, 3 video) | `localModelCatalog.generated.json` |
| Hosted text ids | 29 | `hostedTextModels.ts` |
| Bulk queue routes | 13 | `bulkQueueRoutes.ts` |
| Voice, ElevenLabs, Whisper, world, agent ids | separate lists | per plan doc audit section |

The capability-table JSON holds 144 rows: 58 video, 57 image, 29 text. Rows are per entry surface, so one underlying model appears under several ids (D-006). Docs that state "41 video / 52 image models" (`docs/mcp-coverage.md`, dated 27 Oct) are slightly stale against 42 / 52 in code.

Origin note: upstream has none of the registry files. Upstream `falVideoCatalog.ts` exists (117 lines vs ours 125), so it is SHARED_MODIFICATION.

### 2.3 Capability data depth

The registry knows tasks and coarse inputs only (D-002). The rich data is elsewhere:

- Video durations: `VIDEO_DURATION_OPTIONS` (`VideoGenerationWorkspace.tsx:407`), 43 entries. Examples (repo-stated): Wan 3.0 2-30 s, Seedance 2.5 4-30 s, Kling v3 Pro 3-15 s, Veo 3.1 fixed 5 (not selectable), Kling 2.6 5/10, P-Video 1-10.
- Aspect ratios: `MODEL_ASPECT_RATIOS` (line 289) has 14 explicit entries; everything else falls back to a 9-ratio default list gated by `MODELS_WITH_ASPECT_RATIO_CONTROL`.
- Resolution: a label function (`getFixedVideoOutputLabel`, ~line 340), not data.
- FAL catalog: typed fields (resolutions, durations, end-frame field, audio field, negative prompt, `costPerSecond`, `estimatedMs`) for 8 models. MachGen: heights, ratios, durations, fps, audio, endFrame, `usdPerSecond` for 5.
- Image models: no resolution/megapixel/max-reference field; the max-reference count exists only in free text (`goodFor`, e.g. "up to 10 refs"). Matrix extracts `max_references_repo_stated` where the text says so.
- Local catalog: VRAM, licence, gating, file lists with byte sizes (said to be checked against Hugging Face trees; not re-checked).

Start/end frame, audio in/out, reference support are in `supportsImage/requiresImage/supportsEndFrame/supportsAudio` on the video options and in `endField`/`audioField` on catalog entries.

### 2.4 Provider inventory (summary; full in `data/provider_inventory.json`)

| Provider group | Modalities | Auth | Local/cloud | Selection |
|---|---|---|---|---|
| Gemini/Imagen/Veo | text, image, video, voice, embeddings | BYOK key (localStorage), or hosted proxy | cloud | default text provider; `withModelFallback` on 404 |
| fal | image, video, 3d | BYOK `Authorization: Key` or proxy | cloud aggregator | model id; catalog entries |
| Replicate | image, video, voice, music | BYOK | cloud aggregator | slug per entry |
| xAI, Runway, LTX | video (xAI also image/text) | BYOK | cloud | picker entries |
| Higgsfield | image, video | KEY_ID:KEY_SECRET | cloud | Settings "Video host" Auto/fal/Higgsfield (`videoCatalogRouter.ts`); Auto prefers fal if a fal key exists |
| MachGen | video, image | `MGA_<id>:<secret>`, direct (not via proxy) | cloud | `machgen-*` entries |
| ElevenLabs, Sonauto, Sonilo, Deepgram, World Labs | voice/music/sound/transcription/world | BYOK | cloud | Sound/Node/World pages |
| Hosted text (OpenAI, Anthropic, OpenRouter, DeepSeek, Kimi, GLM, Qwen, Mistral, Grok, MiniMax) | text | BYOK, openai-compatible | cloud | Models page "Use for text and planning" |
| Custom endpoints | text | per-endpoint key; native host-approval dialog | either | Models page |
| Custom self-hosted video / VEO Studio | video, image | optional key; loopback origin | local | provider `custom` |
| ComfyUI, Draw Things, Ollama/LM Studio | image, video, text | none (HF token for gated downloads) | local | Local AI pane |
| Claude Code, Codex, Gemini CLI | text, vision checks | user's own CLI login | local CLI | Assistant picker; picture-check provider |
| Midjourney via browser agent | image | user's own account | cloud via browser | Hub reference model |
| Hosted BYOK proxy | fal/gemini/replicate | credit balance (cents) | hosted | `shouldUseByokProxy` |
| BytePlus ModelArk | image, video | Bearer | cloud | **not in our repo**, upstream only |

Auth finding: keys are `localStorage` values named `<service>_api_key` (`keyStorageService.ts:1-13`); no `safeStorage` anywhere in `src` or `electron` (D-016). Upstream shares this file (inherited).

### 2.5 Routing (D-004, D-005)

Two routers, both upstream-derived:

1. `src/utils/modelAutoSelect.ts` (223 lines vs upstream 208): regex classifies a shot (dialogue, performance, human, action, creature, product, ...) then picks the first available id from a ranked list. Only reference count >= 2, no start frame, and duration > 15 s alter the list. Used by Project Hub (Hub ids) and the Video page.
2. `src/utils/smartModelRouter.ts` (266 lines, identical size to upstream): hand-entered quality/speed/cost scores, intent weights, provider availability by key presence. Used only in `ImageGenerationWorkspace.tsx:1164`.

**Bug (D-004).** `VIDEO_RANKINGS` (`modelAutoSelect.ts:166-182`) uses Hub ids (`seedance-2.5-i2v-fal`, `wan-2.7-i2v-fal`, `veo-3.1-generate-preview`, `pixverse-c1-reference-fal`). The Video workspace calls it with its own ids (`VideoGenerationWorkspace.tsx:1258-1264`: `seedance-25-i2v-fal`, `wan-v27-i2v-fal`, `veo`, `pixverse-c1-ref-fal`). I ran `pickVideoModel` under Node with the Video workspace id list:

| Shot | Picked | Ranked list returned |
|---|---|---|
| dialogue, start frame | `gemini-omni` | gemini-omni, kling-v3-pro-i2v-fal |
| action, start frame | `kling-v3-pro-i2v-fal` | only Kling v3 |
| environment, start frame | `gemini-omni` | gemini-omni |
| 3 references | `kling-o3-pro-fal` | kling-o3, gemini-omni, kling-v3 |
| environment, no start frame | `gemini-omni` | gemini-omni, kling-v3-pro-t2v-fal |

The documented policy (Seedance 2.5 for action/long takes, Veo for dialogue) is therefore not what the Video page does. `modelAutoSelect.test.ts` has 0 references to the Video-page ids. Executed as a pure function, not in the app.

**Capability-aware routing: no.** Missing: hard filters by model limits (duration, aspect, refs, end frame, audio), real cost, latency, provider health/quota, verification state, remaining budget, dialogue/lip-sync need beyond a keyword. No routing for voice/music.

### 2.6 Failure modes, retries, rate limits (D-010, D-011, D-012)

| Provider code | 429/Retry-After handling | Own retry/backoff | Abort | Poll limit |
|---|---|---|---|---|
| `geminiRetry.ts` | yes: transient vs exhausted, parses retryDelay, 90 s wait cap | yes | `geminiService` has 1 AbortController | n/a |
| `falAiService.ts` | none (0 hits for 429/retry) | none | none; `cancel_url` returned to caller (line 343) | `maxChecks`, throws "FAL Queue timed out" (408) |
| `replicateService.ts` | 2 mentions of 429 | 2 mentions of retry | none | 6 timeout mentions |
| `higgsfieldService.ts` | none (docs say concurrency limits are HTTP 400 without Retry-After) | none | none | 1 |
| `machgenService.ts`, `xaiService.ts`, `runwayService.ts` | none | none | none | polled |
| `customVideoAdapter.ts` / VEO | n/a | polling every 15 s, no auto-resubmit by design (docs/model-providers.md) | none | "Resume an existing VEO job" by id |

Generic retry lives one layer up in `batchRun.ts:110-116` (`isTransientFailure` regex: timeout, ECONN*, 429, 5xx, busy) with linear 5 s x attempt delay (line 140). That regex matches "FAL Queue timed out before completion", i.e. a job that may still finish and be billed. Filming uses `retries: 5, pauseAfterFailures: 1` (`ProjectHubWorkspace.tsx:14757-14760`). No request id is persisted per shot (grep for `resume`/`request_id` outside VEO/custom: none). Worst case per shot from constants: 6 attempts x 3 self-refine passes = 18 renders (arithmetic, not observed). No circuit breaker, no per-provider concurrency governor.

### 2.7 Cost tracking and spend limits (D-013, D-014, D-015)

- `recordUsage` (`utils/usageTracker.ts`) is an event emitter; call sites: replicate 52, fal 34, gemini 7, others 1-4. Ledger `usageLedger`/`costSettings` persisted in the project (`projectService.ts:1486-1487`).
- `CostSettings` (`types.ts:2110`) has currency, margin, rates; **no limit field**. `grep -rniE "spendLimit|budget|costCap|maxSpend"` finds nothing relevant.
- Hosted mode only: `api/usage/record.js:226-305` debits `credit_balance_cents` (2% margin, `docs/model-pricing-reference.md:3-4`). BYOK has no ceiling.
- Batch estimate (`batchEstimate.ts`) returns `cost: null` unless the user typed a price per item (lines 72-85) although the repo has `costPerSecond` (fal catalog) and `usdPerSecond` (MachGen). Time default is 216 s per video item, 210 s per image (lines 17-19); tracker APP-058 records the estimate as optimistic (1 h 18 min vs 2 h 20 min actual).
- Prices exist in five places (doc, `server/byok/pricing.js`, `generationPricing.ts`, catalogs, `VIDEO_MODEL_PRICING` keys). No drift test found.

## 3. Node Space (D-017..D-021)

Files: `src/workspaces/NodeWorkspace.tsx` (4,451 lines; upstream 4,014), `src/data/nodeSpaceBlueprints.ts`, `src/data/nodeCapabilityAudit.ts` (custom), `src/services/nodeJobQueue.ts` and `nodeRunPolicy.ts` (custom), MCP `nodesTools.ts` (identical to upstream, 60 lines, live-page actions).

| Aspect | Finding |
|---|---|
| Node kinds | 19 (`NodeKind` closed union, `nodeSpaceBlueprints.ts:1-20`) |
| Local (canvas) | filter, chroma, sketch, blend (`NodeWorkspace.tsx:2899-2914`) |
| Provider-backed | model, video, upscale, openpose, depth, faceRestore, bgRemove, rife, llm, music, sfx (`NODE_PROVIDER_KINDS`) |
| Placeholder-like | `sampler`: "Passes the model image through unchanged" (`nodeSpaceBlueprints.ts:89`) |
| Ports | `NODE_PORTS` names only (line 285). UI `onConnect` = `addEdge` (line 1521), no validation. MCP `connect` checks handle names (line 3760). |
| Validation | `useMemo` at line 1905 lists missing connections; cycle error only when resolving at run (line 3021) |
| Execution | `for` loop over sink pipelines (line 3394), per-run `Map` cache (3386), no parallel branches |
| Retry | job-level (`retryOf`), re-runs the graph; no per-node backoff |
| Cancel | cooperative flag between pipelines (3390); in-flight step settles (3488) |
| Resume | none: `recoverInterruptedNodeJobs` marks `interrupted`, never resubmits (deliberate double-bill guard) |
| History | 50 jobs (`NODE_JOB_HISTORY_LIMIT`) |
| Safety | `draft|review|locked` and `local|hybrid|cloud` (`nodeRunPolicy.ts`), review requires a second approval |
| Conditional/loop/subgraph/plugin | none |
| Import/export | graph stored in project (`NodeGraphState`, `types.ts:1843`); no graph file import/export found |
| Shared project data | props `references`, `shotPrompts`, `mediaItems`; outputs added to Media; no node writes shot cards |
| Model storage | label strings (APP-281 history), only 6 video names offered |
| Tests | `nodeJobQueue.test.ts` (run, pass), `nodeRunPolicy.test.ts`, `nodeSpaceBlueprints.test.ts`, `nodeCapabilityAudit.test.ts`, `nodesTools.test.ts` exist; `NodeWorkspace.tsx` itself has none |

Assessment: an image/finishing graph tool with a good safety gate, not a production automation graph.

## 4. Studio Agent, Assistant, MCP, REST (D-022..D-026)

- Server: `electron/studio-mcp-server.js` (ours 392 lines, upstream 570, not diffed). MCP (Streamable HTTP) `/mcp` and REST `/api` on `127.0.0.1:47820`, bearer token with `timingSafeEqual` (225-229), browser `Origin` refused and host checked (283-287), 15-minute call timeout. Discovery file in the user's home folder. Calls are forwarded to the renderer so changes appear in the open editor.
- Tool counts. E1: CHANGELOG.md:341 says "675 tools" in a package check. E2: explicit `name: 'x'` in `src/mcp/modules/*Tools.ts` = 332 (undercount: live-page modules generate `ns_*` names); of those `writes:true` 195, `cost:'paid'` 49, `destructive` 24. `projectAgentTools.ts` adds about 55 `project_*` tools. `src/mcp/modules` holds 73 files (upstream 67; upstream has `playbackTools.ts`, `previsTools.ts` that we lack).
- Read/write separation: `StudioTool.writes/cost/destructive` flags (`toolModules.ts:57-69`), descriptions prefixed "[COSTS CREDITS]" / "[DELETES]".
- Approval gate: `paidGuard.ts` requires `confirm:true`, supplied by the agent itself. Server instructions tell the agent to "say what you are about to generate" (line 164). Not a human approval (D-023). Studio Agent tasks (UI) do have per-capability `safe_auto | approval_required` policies (`studioAutomationService.ts`).
- Cost controls: none beyond the flag (D-013).
- Undo: script writes keep revisions (`projectAgentTools.ts:1457`); delete tools say "undo is available in the editor"; no pre-edit snapshot (D-026).
- Cancellation: `project_cancel_job` stops after the current shot (line 1173).
- Grounding: agents read live state each call (`project_get_overview`, `project_list_shots`, `project_list_references` with locks and change history, `project_check_film_look_drift`, `project_review_continuity`). In-app Assistant keeps the last 200 messages (`assistantConversations.ts:96`). I found no persisted production-memory/decision-log layer. `docs/collaboration-agent-architecture.md` (199 lines) is a plan (Yjs, Hocuspocus, Supabase Realtime), not an implementation.
- Plan -> generate -> review -> assemble: `buildStudioAgentProjectRunTask` emits script, concepts, director pass, apply treatment, storyboard images, optional videos (`studioAgentTaskService.ts:52-123`). Review, edit plan, rough cut and export exist as separate capabilities (`studioAutomationService.ts:144-356`) and as MCP tools, so an external agent can chain them, but nothing in the task builder enforces it (D-025). Task state is in `localStorage` (`studioAgentHandoffStore.ts`).
- This audit session's own `ai-video-studio` MCP connection failed ("editor is not running"), so no live tool listing was possible.

## 5. Bulk, batch, long-form engine (D-027..D-033)

### 5.1 What exists

| Component | File | Notes |
|---|---|---|
| Batch engine | `services/batchRun.ts` (390), `hooks/useBatchRun.ts` | modes remaining/all/from/selected/failed, lanes, pause/stop, auto-pause after N failures (default 3), transient retry, checkpoint, `StartGate` to block double start. Confirm at >= 20 items or redo (`useBatchRun.ts:231`). |
| Keep-awake | `batchGuard.ts`, `electron/batch-guard.js` | `powerSaveBlocker.start('prevent-app-suspension')`, ref-counted; free-disk check via `statfs` |
| Estimate | `batchEstimate.ts` | time from running average, default 216 s video; bytes defaults (video 12 MB); cost only from user price; disk verdict |
| Bulk queue | `bulkQueue.ts`, `bulkQueueRunner.ts`, `bulkQueueRoutes.ts`, `BulkQueueWorkspace.tsx`, `mcp/modules/bulkQueueTools.ts` | CSV/JSON import, 13 routes, 1-6 concurrency, `MAX_ROWS=1000`, one app-wide queue in `localStorage` key `bulk_queue_v1` |
| Autonomous | `autonomousQueue.ts`, `autonomousProject.ts`, `autonomousLock.ts`, `hooks/useAutonomousRun.ts` | projects one after another, parks `needs-you`, fatal error pauses all, locks Generate buttons, writes a run report |
| Failures | `batchFailures.ts` | store of failures for retry-failed mode |

All of these are CUSTOM_ADDED (not in upstream). Tests ran: `batchRun.test.ts`, `batchRetryAndLimits.test.ts`, `bulkQueue.test.ts`, `autonomousQueue.test.ts` (with `nodeJobQueue`, `modelAutoSelect`, `smartModelRouter`, `filmLookDrift`, `modelCapabilityRegistry` tests: 9 files, 78 tests, 0 fail). Live evidence: APP-082 (75 frames ran clean in 3.2.110); keep-awake "unit-tested only" (APP-064).

### 5.2 Gaps

- Checkpoints are in `localStorage` keyed by page+project (`batchRun.ts:197`), not in the project folder; in-flight items are re-queued with no provider job id (D-028).
- Bulk queue: no keep-awake (`beginBatchGuard` is called only by `useBatchRun.ts:193` and `projectAgentTools.ts:2318`), no estimate, no retry loop, no dedupe, rows "running" at restart become "queued" (`bulkQueue.ts:270`), not per project (D-029).
- Filming lanes = 1 (`ProjectHubWorkspace.tsx:14758`).
- No selective regeneration by quality criteria other than "failed" and the self-refine loop; modes cover selected/from/failed/all.
- No spend cap in any runner (D-013).
- UI virtualisation: `package.json` contains no windowing library; `ProjectHubWorkspace.tsx` is one 22,815-line component (upstream 21,143). I did not trace its shot grid rendering line by line; treat "no virtualisation" as E2-confirmed for dependencies, medium confidence for the grids.

### 5.3 Workload tiers (no throughput numbers invented)

Only constants from the repo are quoted; "needs measuring" lists what a benchmark must capture.

| Tier | What the code allows today | Structural bottleneck (from code) | Needs measuring |
|---|---|---|---|
| 10 scenes | Everything works; evidenced live up to 75-90 shots | none expected | none |
| 100 scenes | Batch engine, checkpoint, estimate; Filming sequential (`parallel:1`); repo default 216 s/video item implies 21,600 s if strictly sequential and the default were right (arithmetic, not measured) | Whole `project.json` rewrite on each autosave (min interval 15-900 s, `App.tsx:769-771`); `setShotPrompts(prev=>prev.map)` per update is O(n) per completion; self-refine up to 3x renders | autosave duration, React render time per update, memory after N versions, real per-provider latency |
| 1,000 scenes | Bulk queue hits `MAX_ROWS = 1000`; node job history capped at 50; no cap on shots | `localStorage` quota (~5 MB typical for browsers; Electron renderer same family) for `bulk_queue_v1`, checkpoints, usage ledger and handoff store; `project.json` growth (17 MB already blocked the main thread, `electron/json-worker.js:1-4`; 34.5 MB seen in APP-083); un-virtualised lists; 60 h sequential filming at the default | localStorage bytes at 1,000 rows, JSON parse/stringify time off-thread, per-shot object size with versions, UI frame time |
| 10,000 scenes | Not supported by design: bulk cap 1,000, single JSON project, in-memory arrays, base64 risk | `project.json` as the unit of persistence; `findInlinePictureData` walks the whole tree every save (`projectInlineData.ts`); id-keyed `find` inside loops (O(n^2) candidates, e.g. `bulkQueueRunner.ts:78` finds each row by scanning); embedding review sequential per shot | needs a synthetic generator; decide storage backend (per-shot files or SQLite) from numbers |
| 100k assets | Media list lives in React state and project JSON; ledger skips unchanged assets (`projectService.ts:315-345`) but each save still builds the asset list | Media Bin enumeration, thumbnail generation, `Map`-less lookups; no asset index (`localAssetLibrary.ts` exists upstream only) | media list render time, ledger memory, thumbnail cache size |

Data-URL risk: `serializeQueue` drops `data:` results (`bulkQueue.ts:249-253`), and `projectInlineData.ts` warns about >=100 kB inline strings; both show base64 bloat has been hit before (APP-083, APP-096).

## 6. Consistency and continuity

### 6.1 Lock-type fields (E3)

- `characterLocks.ts` (108): state per lock (`locked|flexible|scene|na`), recognition signature, `lockPromptLines`.
- `characterHistory.ts` (128): capped change log, auto-entries on lock changes and primary picture change.
- `characterWardrobe.ts` (67): outfits, age variants, per-shot outfit selection text forms (APP-271).
- `characterVoice.ts` (240): voice profile lock; `voiceDrift.ts` (163): offline speaker-embedding drift.
- `characterPromptNotes.ts`: rules/gestures reach prompts only when a per-character switch is on (APP-205).
- Where locks reach generation: `composeReferencePrompt` (`ProjectHubWorkspace.tsx:1706-1730`) for the reference sheet, and the Gemini review candidate text (`geminiEmbeddingService.ts:239`). Shot prompts rely on attached reference images plus names. No cross-shot enforcement of a lock text (D-034).
- Film look: `filmLook*`, `shotFilmLook`, `styleLock.ts` (312 lines: non-photographic media style guard).
- Burst frames: `burstReferences.ts` tags concept references occurring in the scene (identical to upstream), cap 8 in the panel.

### 6.2 Is there an automated cross-shot continuity checker?

Yes, in three forms; none is a defect-level inspector.

| Checker | Method | Cost | Output | Limit |
|---|---|---|---|---|
| Gemini Continuity Review (`geminiEmbeddingService.ts:1126`) | multimodal embeddings of the shot vs previous shot, start frame, references, moodboard, research; cosine similarity; fixed thresholds 62/64/60 (line 701+) | Gemini calls per shot, sequential | score, status, priority, issues list | similarity, not "which prop is wrong"; essentially upstream code (1,275 vs 1,274 lines) |
| Check frames (`QaPanel.tsx:49`, `shotChecks.ts`) | one vision question per frame (Gemini or Claude Code) | one request per frame | `shot.qa.flags` for unexpected text and wrong age | two question types; manual fix |
| Film-look drift (`filmLookDrift.ts`) | pixel stats vs project median | free | outlier hints | global colour only |

### 6.3 Is there an AI generate-inspect-compare-regenerate loop?

Yes. `ProjectHubWorkspace.tsx:14077-14180` (filming) and ~12742 (storyboard): render, review, if not `aligned` call `refineFilmingPromptForContinuity`, render again, up to `FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 3` (line 1175), keep the best-scoring take, keep all takes as versions, write a note. Defaults ON (`ProjectHubWorkspace.tsx:5040-5041`). Dialog warning text in `filmingRefine.ts`. It changes the prompt only (no reference, seed or model escalation), has no budget and no non-improvement stop. Quota handling: a Gemini 429 pauses Gemini steps for 1 h (`geminiQuotaActive`).

### 6.4 Minimal viable continuity + QA loop with spend caps (proposal, D-041)

1. **Spend guard first** (D-013): project-level cap in USD from pricing tables; every submission passes `reserve(estimate)`; hard stop with reason; ledger per shot.
2. **Persist job ids** (D-012) so retries poll rather than resubmit.
3. **Free filters** per shot: film-look drift (existing), sound check (existing), file/format sanity.
4. **Cheap review**: existing embedding review as pre-filter (skip shots with score >= threshold).
5. **Targeted vision checks** built from the shot's active locks, wardrobe, props and location (extend `QaPanel` question set; answers parsed to pass/fail per lock).
6. **Regenerate only flagged shots** via `planBatchQueue('selected')`, max N passes (default 2), pass 2 escalates a reference or model, stop if score does not improve, keep best.
7. **Report**: per-shot QA ledger (checks run, cost, passes) saved in the project and exported with the autonomous run report.
Acceptance: a fixture with a seeded wrong prop is detected, regenerated within the cap, and cost is reported; cap stops the loop on a fake provider.

## 7. Origin summary

| Area | Origin |
|---|---|
| Registry, provider layer, Models page, custom endpoints, hosted text, model prefs/replacements | CUSTOM_ADDED |
| falVideoCatalog (+user models), localModelService, VideoGeneration/ImageGeneration/ProjectHub workspaces | SHARED_MODIFICATION / CUSTOM_ENHANCED (larger than upstream by 170-1,700 lines each) |
| smartModelRouter, generationPricing, comfyUi, burstReferences, geminiEmbedding, studioAgentTaskService | UPSTREAM_INHERITED (same or +1-15 lines) |
| modelAutoSelect | SHARED_MODIFICATION (223 vs 208) |
| batchRun, bulkQueue*, autonomous*, batchGuard, batchEstimate, filmingRefine, pictureCheckProvider, QaPanel, shotChecks, characterLocks/History/Wardrobe, filmLookDrift, voiceDrift | CUSTOM_ADDED |
| nodeJobQueue, nodeRunPolicy, nodeCapabilityAudit | CUSTOM_ADDED |
| NodeWorkspace | CUSTOM_ENHANCED (+437 lines) |
| MCP modules/toolModules/projectAgentTools | CUSTOM_ENHANCED (projectAgentTools 2,381 vs 1,520) |
| studio-mcp-server | SHARED_MODIFICATION (392 vs 570, direction of change unknown) |
| byteplusService, falAudioService, previs/playback MCP tools, imageGen picker | UPSTREAM_NEW, not ported |

The merge-base history is not available in this clone (`git log a368af4..HEAD` fails: bad revision; every file's "first added" date shows 2026-12-03), so origin comes from upstream path presence and line-count comparison only. Diff sizes are approximate.

## 8. Preserve list (valuable custom work)

| Item | Origin | Path |
|---|---|---|
| Typed capability registry with aliases, routes, verification enum | CUSTOM_ADDED | `src/services/modelCapabilityRegistry.ts`, `modelProviderRegistry.ts` |
| Models page, shared picker, show/hide, "Newer version", custom endpoints with native host approval | CUSTOM_ADDED | `components/ModelsPanel.tsx`, `ModelPicker.tsx`, `services/modelPrefs.ts`, `modelReplacements.ts`, `customEndpoints.ts`, `electron/secure-network-proxy.js` |
| Declarative FAL video catalog with user-added entries | SHARED_MODIFICATION | `services/falVideoCatalog.ts`, `userFalVideoModels.ts` |
| Custom self-hosted video adapter with VEO profile, no-resubmit rule, host-pinned download | CUSTOM_ADDED | `services/customVideoAdapter.ts`, `veoStudioVideo.ts`, docs/model-providers.md |
| Gemini quota classifier and model fallback | CUSTOM_ADDED | `services/geminiRetry.ts`, `geminiModelFallback.ts` |
| Batch engine, checkpoint, keep-awake, disk check | CUSTOM_ADDED | `services/batchRun.ts`, `batchGuard.ts`, `electron/batch-guard.js` |
| Autonomous multi-project queue and lock | CUSTOM_ADDED | `services/autonomousQueue.ts`, `autonomousLock.ts` |
| Bulk queue with CSV import and MCP tools | CUSTOM_ADDED | `services/bulkQueue*.ts`, `mcp/modules/bulkQueueTools.ts` |
| Node safety modes and interrupted-job recovery (no auto-resubmit) | CUSTOM_ADDED | `services/nodeRunPolicy.ts`, `nodeJobQueue.ts` |
| Self-refine continuity loop with versions kept | CUSTOM_ENHANCED | `ProjectHubWorkspace.tsx:14077`, `services/filmingRefine.ts` |
| Picture-check provider switch (Gemini / Claude Code, no silent fallback) | CUSTOM_ADDED | `services/pictureCheckProvider.ts` |
| Film-look drift and voice drift detectors | CUSTOM_ADDED | `services/filmLookDrift.ts`, `voiceDrift.ts` |
| Character lock states, history, wardrobe, voice lock | CUSTOM_ADDED | `services/characterLocks.ts`, `characterHistory.ts`, `characterWardrobe.ts`, `characterVoice.ts` |
| Project agent tools (live state, locks, cancel, revisions) | CUSTOM_ENHANCED | `services/projectAgentTools.ts` |
| MCP/REST server hardening (loopback, token, origin) | SHARED_MODIFICATION | `electron/studio-mcp-server.js` |
| Inline-data warning and embedded-asset ledger | CUSTOM_ADDED | `services/projectInlineData.ts`, `embeddedAssetLedger.ts` |

## 9. Recommendations, ordered

| Order | Action | Findings | Priority | Effort |
|---|---|---|---|---|
| 1 | Fix Auto-routing id namespace and add a test | D-004 | P1 | S |
| 2 | Spend guard (project cap, per-run estimate from pricing tables) enforced in the provider wrapper, bulk, node and MCP paid tools; human approval for paid MCP calls | D-013, D-014, D-023 | P1 | M |
| 3 | Persist provider job ids; poll before resubmit; treat poll timeouts as "unknown", not "failed" | D-012, D-028, D-029 | P1 | M |
| 4 | Provider call wrapper: error classes, Retry-After, concurrency caps, AbortSignal | D-010, D-011 | P1/P2 | M |
| 5 | Keys to main-process secure storage | D-016 | P1 | M |
| 6 | Bulk queue reuses `batchRun` (retry, checkpoint, guard, estimate), per project | D-029 | P1 | M |
| 7 | Extend registry limits; derive pickers; routing by constraints | D-001, D-002, D-005, D-006 | P2-P3 | L |
| 8 | Synthetic scale benchmark before any storage redesign | D-032, D-031 | P2/P4 | M |
| 9 | Vision checks from locks; QA loop with caps | D-034..D-037, D-041 | P2 | L |
| 10 | Node typed ports and pre-run validation; shot nodes; graph import/export | D-018, D-021 | P2-P3 | M-L |
| 11 | Selectively port BytePlus ModelArk and fal audio after key/allow-list review | D-009 | P3 | M |

## 10. Evidence actually gathered

- Read: `docs/model-providers.md`, `docs/CAPABILITY_MAP.md`, `docs/model-pricing-reference.md` (head), `docs/mcp-coverage.md` (head), `docs/collaboration-agent-architecture.md` (head), `future-improvements/49-unified-model-registry.md`, `tracker/APP.md` (grep for relevant rows), CHANGELOG grep, `src/mcp/README.md`.
- Source traced: registry, catalogs, workspaces option arrays, routers, `falAiService` queue, `batchRun`, `useBatchRun`, bulk queue, autonomous queue, Node run loop, MCP server, paid guard, project agent tools, continuity review, self-refine loop, QA panel, drift detectors, project save.
- Ran (E4 run): `node --test` on `batchRun`, `bulkQueue`, `nodeJobQueue`, `batchRetryAndLimits`, `autonomousQueue`, `modelAutoSelect`, `smartModelRouter`, `filmLookDrift`, `modelCapabilityRegistry` tests: 78 tests, 78 pass, 0 fail. Repo holds 497 test files in total; I did not run the full suite.
- Executed `pickVideoModel` as a pure function under Node (scratch script outside the repo).
- E5: none.

## 11. Unknowns / not inspected

- The full test suite, typecheck and build were not run.
- Electron runtime: no launch; no live MCP tool listing (the `ai-video-studio` MCP reported the editor not running). Tool total 675 rests on CHANGELOG (E1).
- Real provider behaviour for any model, including fal field names, durations, resolutions, prices: not verified against provider docs.
- Upstream `studio-mcp-server.js` is 178 lines longer than ours; what we dropped or never had was not diffed. Upstream `playbackTools.ts`, `previsTools.ts`, `PrevisWorkspace` not evaluated.
- `ProjectHubWorkspace.tsx` shot-list rendering (virtualisation, memoisation) not traced line by line.
- `electron/secure-network-proxy.js`, `api/`, `server/byok` internals only skimmed (billing debit logic read at `api/usage/record.js:226-305`).
- Script Generator interaction (`fieldGuide.ts`) not inspected.
- Elevenlabs/voice/music provider internals and the Sound workspace not inspected (other domains).
- Merge-base history unavailable, so SHARED vs CUSTOM_ENHANCED labels use line-count proxies.
- Whether `localStorage` quota is hit in practice at 1,000 bulk rows was not measured.
