# One registry for every AI model and provider, with one picker everywhere (APP-277)

Priority: Important (the user wants to add many providers and switch models easily).
Size: Large. Four phases, each its own branch, version and release.
Status: plan written 2026-12-03 from `origin/main` (3.2.196). Nothing built. Phase 1 starts next.
Related: tracker APP-277.

## What the user asked for
- One place where **every** model and provider is registered: text/LLM, image, video, voice/audio.
- The same list visible **everywhere** a model can be chosen, so switching is easy.
- A **Models page** (list, enable, disable, set defaults) **and a shared picker** in every feature.
- New providers and models added **both** ways: a built-in list in code, plus entries the user adds in the app (including custom endpoints, several of them, each with its own key).
- Existing features keep working unchanged while we migrate; the picker replaces the separate dropdowns one page at a time.

## What exists today (read from `origin/main`)
Models and providers are spread over several lists:
- `src/services/modelCapabilityRegistry.ts` (429 lines). **This is already a registry**: `ModelCapabilityRecord`, `ModelMediaKind` (text, image, video, voice, music, sound, transcription, world, 3d), tasks, entry points, integration and verification status, availability kinds (`built-in-routing`, `provider-configuration`, `local-setup`, `custom-configuration`), and `defineModelCatalog(...)` which other lists use to register themselves. It has `IMAGE_DEFAULT_MODELS` and `VIDEO_DEFAULT_MODELS`.
- Lists that feed or sit beside it: `falVideoCatalog.ts`, `elevenLabsModels.ts`, `voiceModels.ts`, `machgenModels.ts`, `worldModelProviderRegistry.ts`, `googleModelProvider.ts`, `geminiModelFallback.ts`, `localModelService.ts`, `soundProviderPrefs.ts`, `pictureCheckProvider.ts`.
- Provider choice and defaults: `aiProviderDefaults.ts` (text is only `gemini` or `local`), `appWidePreferredProvider.ts`.
- Main process: `electron/agent-models.js`, `electron/local-models.js`; local catalog in `src/data/localModelCatalog.ts`.

So the work is **extend `modelCapabilityRegistry.ts` into the one source of truth**, not add a second registry.

## Design
1. **Two layers.**
   - **Provider**: id, name, kind (`direct`, `aggregator`, `local`, `custom`), base URL, API-key slot, status.
   - **Model**: id, label, media kind, tasks, capabilities, and one or more **routes** (provider plus that provider's model id). Many names the user listed (Flux, Kling, Wan, Seedream, Ideogram, Recraft, LTX, Luma, Pixverse, Bria, Skyreels, Seedance) are model families usually served through fal, Replicate or OpenRouter. One model with several routes lets the user pick direct or aggregator.
2. **Built-in plus user-added.** Built-in entries stay in code. User-added providers and models live in a settings store (keys in the existing secure key storage, never in the project file), merged into the registry at start.
3. **One picker component**, filtered by media kind and task, showing availability (ready / needs key / needs local setup) from the existing `resolveModelAvailability`. It replaces the separate dropdowns one page at a time.
4. **Models page** in Settings: all providers and models, enable/disable, default per media kind, add custom endpoint, test connection.
5. **Honest status.** Every entry carries the existing integration and verification status. A provider we only listed and never ran stays `listed-unverified` and says so in the picker.

## Phases
| Phase | Content | Done when |
|---|---|---|
| 1. Audit and registry core | Read-only audit of every model list and where each is chosen in the UI (written to this file). Add provider layer and routes to `modelCapabilityRegistry.ts`; make the existing lists register through it with **no behavior change**. Unit tests, including a test that fails if a list shows a model the registry does not know. | `npm test` and typecheck green; app behaves the same; audit table filled in. |
| 2. Models page and shared picker | Settings page; one picker component; replace dropdowns one page at a time, starting with the least risky. | Each replaced page checked live in the packaged app. |
| 3. Custom endpoints | Add provider in the app: base URL, key, model ids, OpenAI-compatible first; several endpoints, each with its own key; test button. | A real custom endpoint answers in the app. |
| 4. Provider batches | (a) Text: Claude, OpenAI, Gemini, DeepSeek, GLM, Kimi, Qwen, Mistral, Grok, Llama (direct or via OpenRouter). (b) Image and video through fal, Replicate, Runway and direct APIs. (c) Voice: ElevenLabs, Deepgram. (d) Local: Ollama, ComfyUI. | Per batch: each model run once live, or marked unverified. |

## Requested names, to check in phase 1 (do not guess; mark unconfirmed ones in the tracker)
- Text/LLM: Claude, OpenAI, Gemini, GLM, DeepSeek, Kimi, Llama, Qwen, Grok, Mistral, Minimax, Amazon, Tencent, Xiaomi, Sakana, Ling, ByteDance, Alibaba.
- Image: Flux and Black Forest Labs, Seedream, Ideogram, Recraft, Krea, Bria AI, Topaz Labs.
- Video: Kling, Wan, Seedance, LTX, Skyreels, Luma, Pixverse, Veed, HeyGen, Decart, Prunaai, Magi, Happyhorse.
- Voice/audio: ElevenLabs, Deepgram, Mirelo AI.
- Unclear what these are or whether a public API exists: Experimentallabs, Robbyant, Happyhorse, Magi. Ask the user before building any of them.
- Infrastructure: OpenRouter, Replicate, fal, Runway, Ollama, ComfyUI, custom endpoints.

## Risks
- A provider list that is longer than what is really integrated will mislead the user. Mitigation: status shown in the picker, and unverified entries are not selectable as a default until run once.
- Replacing dropdowns can change which model a saved project uses. Mitigation: ids in saved projects stay valid; the registry keeps aliases (`getModelAlias`) for old ids; test with an old project.
- Keys for many providers. Mitigation: reuse the existing key storage and the existing paid-call guard; no key in logs or project files.
- Paid checks need the user's say-so per provider (credits).

## Decisions already taken (2026-12-03)
1. Scope: text, image, video, voice/audio.
2. One Models page plus a picker everywhere.
3. New entries: both in code and in the app.
4. Existing features unchanged while migrating; picker replaces dropdowns one page at a time.
5. First providers: the list above, in the phase order shown.

## Audit result (phase 1, 2026-12-03, read-only, from `origin/main` 3.2.196)
The registry (`MODEL_CAPABILITY_RECORDS`) is filled at module load: the 10 image and 9 video defaults, the settings-service records, and eight catalogs that call `defineModelCatalog` (Image, Video, Project Hub reference/filming/3D, Node, Avatar, World workspaces). `App.tsx` imports those workspaces eagerly, so in the running app the registry is complete for those catalogs; in unit tests it is only complete for what the test imports.

**Separate lists the registry does not know (to bring in, phase 2 and 4):**
- Text/LLM: `assistantBackends.ts` (Gemini assistant models, agent fallbacks), `pipelineTextService.ts`, `localLlmService.ts` (Ollama/LM Studio), `AnalysisWorkspace.tsx` (analysis models), `aiProviderDefaults.ts` (text is only `gemini` or `local`).
- Image/video: `falVideoCatalog.ts`, `falAiService.ts` `FAL_MODEL_IDS`, `machgenModels.ts`, `higgsfieldService.ts`, `xaiService.ts`, `runwayService.ts`, `ltxService.ts`, `burstFrame.ts`, `ProjectHubWorkspace.tsx` Outfit and Angle lists, `avatarModes.ts`, `localModelCatalog.ts` (local ComfyUI packs).
- Voice/audio: `voiceModels.ts` (open-weights directory), `elevenLabsModels.ts` (live from the API), `voiceStudio.ts` engines, `narratorVoice.ts`, `soundProviderPrefs.ts`, `transcriptionService.ts` and Whisper sizes (three copies).
- Main process (`electron/`): Whisper, Kokoro, OCR in `local-voice-core.js`; agent ids in `local-agents.js`, `agent-connect.js`, `main.js`; host allow-list in `secure-network-proxy.js` (a provider needs a host there before the app can call it).

**Duplicates to merge:** Marble (`worldLabsService.ts` vs `worldModelProviderRegistry.ts`), music provider type (`SoundBrowser.tsx` vs `aiProviderDefaults.ts`), agent ids (electron vs `assistantBackends.ts`), narration vs voice provider types, Whisper keys. `MicrodramaWorkspace.tsx` has an engine literal `'seadance'` that looks like a typo for Seedance.

**Pickers (about 30 places)** persist their choice in more than 20 separate localStorage keys (for example `ai_provider_defaults_v1`, `ai_model_defaults_v1`, `image_workspace_ui_prefs_v1`, `video_workspace_ui_prefs_v1`, `pipeline_text_provider_v2`, `assistant_last_backend_v1`, `voice_studio_settings_v1`, `sound_provider_prefs_v1`) and in node `data.selected` (a label string, not an id). Those keys stay as they are; the shared picker writes through to them.

**Decision from the audit:** do not move the big catalogs out of the workspace files. The registry already collects them at load. Instead: (1) add the provider layer and routes (phase 1); (2) add a Models page that reads the registry (phase 2); (3) bring the separate lists in by declaring them through `defineModelCatalog` from small data modules, one list at a time.
