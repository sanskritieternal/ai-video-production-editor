# One registry for every AI model and provider, with one picker everywhere (APP-280)

Priority: Important (the user wants to add many providers and switch models easily).
Size: Large. Four phases, each its own branch, version and release.
Status: plan written 2026-12-03 from `origin/main` (3.2.196). **Phases 1 to 4 are built** on branch `docs/model-registry-plan`, not released, not merged. See "What was built" at the end for what was and was not checked.
Related: tracker APP-280.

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

## What was built (2026-12-03) and what was checked
**Phase 1.** `src/services/modelProviderRegistry.ts` (providers: kind, key slot, API root, status, aliases; `getModelRoutes`; saved-key detection), `ModelCapabilityRecord.routes`. The audit is above.
**Phase 2.** `src/services/modelPrefs.ts` (show/hide a model, pure listing), `src/components/ModelPicker.tsx` (shared dropdown), `src/components/ModelsPanel.tsx` (the Models page, inside Settings, replacing the read-only capability list; it keeps the old row markup and data attributes). The switch applies in the Settings default pickers and the Image, Video, Avatar and World workspace pickers. Node and Project Hub pickers still show every model.
**Phase 3.** `src/services/customEndpoints.ts` and `src/components/ProviderConnections.tsx`: add endpoints in the app (name, API address, key, models, "Fetch models"), several at once, each with its own key; hosted providers take a key in the same place. Text routing: `localLlmService.ts` calls the chosen provider (`remoteProviderId`) with its key; "Use for text and planning" on a model row makes it the app's text model. Desktop: `electron/secure-network-proxy.js` allows the built-in provider hosts and any host the user approves in a **native dialog** (`networkProxy:approveHost`, saved in `approved-api-hosts.json`); the page cannot approve a host by itself.
**Phase 4.** Built-in hosted text models (`hostedTextModels.ts`): OpenAI, Anthropic (through its OpenAI-compatible endpoint), OpenRouter (which carries Llama, Gemini, Claude, GPT, DeepSeek, Qwen, Kimi, GLM, Mistral, Grok), DeepSeek, Kimi, GLM, Qwen, Mistral, Grok, MiniMax. Deepgram Nova-3 as a subtitle transcription provider. Local Whisper and Kokoro listed in the registry.

| Requested | State |
|---|---|
| Claude, OpenAI, Gemini, GLM, DeepSeek, Kimi, Qwen, Grok, Mistral, MiniMax, Llama | Text: built (Gemini already was; Llama through OpenRouter or Ollama). Never run with a real key. |
| Deepgram | Built as a transcription provider; request and answer fixture-tested; never run with a real key. |
| ElevenLabs, Kling, Wan, Flux, Seedream, Ideogram, Krea, LTX, Seedance, PixVerse, P-Video (Pruna), Happy Horse | Already in the catalogs before this work. |
| Recraft, Luma, SkyReels, Decart, Topaz Labs, Bria AI, VEED, HeyGen, Mirelo AI, MAGI | Listed as **planned** providers with a note. Not wired: each needs its endpoint and input fields checked first. |
| Amazon, Tencent, ByteDance (Ark), Sakana, Xiaomi, Ling | Listed as planned. Add them as custom endpoints if they offer an OpenAI-compatible API, or reach them through OpenRouter. Amazon Bedrock needs request signing, not built. |
| Robbyant, Experimental Labs | Planned. Not confirmed what they are. **Needs you.** |
| Ollama, ComfyUI | Already there (Local AI). |

**Checked live (browser pane, dev server, stand-in provider, no real key, no credits):** the Models list (223 routes), switching a model off (gone from the Settings default picker and the Image workspace menu), saving a key, "Fetch models" with the Bearer key, "Add selected", "Use for text and planning" and a text call to `https://api.deepseek.com/v1/chat/completions` with the key, and adding a custom endpoint (rejected `http://` for an internet host, saved an `https://` one, listed as ready).
**Only unit-tested:** the desktop host approval and allow-list (`electron/secure-network-proxy.test.js`), Deepgram, Anthropic through its compatibility endpoint, hosted model ids (written from memory of each provider's names; "Fetch models" lists the real ones), the Video, Avatar and World picker filters.
**Not checked:** the packaged app, the native "allow this host" dialog, any real provider call.

## Left for later
- Node and Project Hub pickers do not yet hide switched-off models, and Node stores a label, not an id (APP-281).
- Image and video: the "planned" makers above, one at a time, each with a live check and the user's say-so for credits.
- Map the maker-label entries (Bytedance, Qwen, Seedream, Nano Banana, OpenAI in Project Hub) to their real service (APP-281).
- A route list per model (a model served by fal and Replicate) is in the type and the Models page but no model uses it yet.

## Update 2026-12-04: add or update a model, Project Hub pickers, maker labels
- **Add or update a model** (Models > "Add or update a model"). A text model on any hosted provider or custom endpoint works at once. A fal video model is a copy of an older catalog entry with new endpoint paths (`userFalVideoModels.ts`, validated, saved on this computer, merged into `FAL_VIDEO_CATALOG` at start, so it needs a restart); it runs through the same generator and appears in Project Hub filming, the Bulk queue and the Models page, not in the Video workspace dropdown (that list is written per model). A new version that needs different inputs, and any new image, voice or music model, needs a built-in request builder and cannot be added here.
- **"Newer version…"** on any model row, or "Replaces" in the add form (`modelReplacements.ts`): the older model is never deleted; it is marked replaced, hidden from the pickers, and the saved choices in this editor's settings (default models, the text model, Image and Video workspace choices, sound and voice settings) move to the newer one. Project files are not rewritten, so a project that saved the older model keeps working. "Undo" reverses it.
- **Project Hub pickers** (reference image, filming video, 3D, outfit and angle) now hide switched-off models and keep the current choice.
- **APP-281, Project Hub part:** every maker-labelled entry was traced to its call and now needs the real service (Seedream, Qwen, Seedance 1.5, Wan 2.2, Kling 2.5/2.6 and GPT Image 1.5: Replicate; Nano Banana: Gemini).
- **Still open:** the 26 Node entries (chosen by name; Node still shows every model), image/video makers that are only listed, Robbyant and Experimental Labs, real-key and packaged-app checks.

## Update 2026-12-04 (later): Node, makers, Robbyant
- **Node workspace:** the 26 Node model names were traced to the generator each calls and now sit under Gemini, Replicate or fal in the registry (`nodeServiceFor` in `NodeWorkspace.tsx`); the Node model and video pickers hide switched-off models and keep the current choice. APP-281 is complete.
- **Robbyant** (Ant Group's robotics unit): LingBot-World, LingBot-Video, LingBot-Depth, LingBot-VLA, LingBot-Map. Open weights and a demo, no hosted API found, so nothing can be called from here. Waiting for the user (APP-282). **Experimental Labs** could not be identified.
- **Planned makers** (APP-283): fal lists Luma Ray 2 and Ray 2 Flash, SkyReels i2v, VEED Fabric 1.0, Recraft v3 and Bria 3.2. The input fields could not be read (fal's schema URLs returned 404), so none was wired. Blocked on a fal key and permission to spend credits for one test run each.
- **Real-key and packaged-app checks:** need the user's keys; not run.

- **2026-12-04:** the six label-only provider entries (five "maker label" ones and "Node graph") were removed once nothing used them (APP-284).
