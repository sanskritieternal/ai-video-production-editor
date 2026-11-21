# AI model inventory and expansion candidates

Checked: 8 November 2026. Scope: the **whole live Studio project**, not the proposed Adult Content workspace. This is a source and documentation audit; it does not prove every provider credential, endpoint, or generation works today. Provider catalogs change, so recheck the linked primary documentation immediately before implementation.

Implementation update, 11 November 2026: P1-09 now records existing routes through the shared capability registry, preserves entry-point aliases and exposes verification/setup state in the live Studio. The lists below remain the dated inventory baseline; **listed** still does not mean provider-output verified. See the [P1-09 final evidence](p1-09-shared-model-capability-record.md).

## How to read this inventory

- **Listed** means the current source offers a selectable model or names a configured model. It is not an end-to-end success claim.
- **Default shortlist** is much smaller than a workspace catalog. Settings exposes 10 image and 9 video default choices; the Images workspace lists 52 entries and the Video workspace 43 entries, including `Auto` and generic/custom entries.
- A provider label, model name, local workflow, and endpoint are different things. `Auto`, `ComfyUI`, `Draw Things`, and `Custom self-hosted video` are routing/integration choices, not single models.
- Current source files are the canonical lists: [Images](../src/workspaces/ImageGenerationWorkspace.tsx), [Video](../src/workspaces/VideoGenerationWorkspace.tsx), [default choices](../src/services/aiProviderDefaults.ts), [local catalog](../src/data/localModelCatalog.generated.json), and [world models](../src/services/worldModelProviderRegistry.ts).

## Models currently listed in the project

### Image generation and editing (52 workspace choices)

| Route | Listed choices |
| --- | --- |
| Studio / Google / xAI | Auto; Nano Banana 2 (Gemini API); Gemini 3 Pro; Imagen 4; Grok Image |
| Replicate | Runway Gen-4 Turbo; Flux 1.1 Pro; Flux 2 Klein; Flux 2 Turbo; Seedream 4.5; WAN 2.7 Image Pro; FireRed Edit; Qwen Image 2512; GPT Image 1.5; Z-Image; Z-Image Turbo; Z-Image Turbo Img2Img |
| fal.ai | Seedream v5 Lite, Seedream 5 Pro and Edit; Krea 2 Large and Turbo, Krea 3 and Edit; Ideogram 4; FLUX.3 and Edit, FLUX.3 Klein and Edit; WAN 2.7 Pro and Edit; Nano Banana 2 and Edit; Qwen Image Max and Edit, Qwen Image 2.1 and Edit; GPT Image 2 and Edit, GPT Image 2.5 Flare and Edit, GPT Image 2.5 Sunburst and Edit |
| MachGen | FLUX.2 dev; HiDream O1 |
| Local | Generic ComfyUI; FLUX.3 Klein; Qwen Image 2.1 and Turbo; Z-Image Turbo; FLUX.2 Klein 4B; Draw Things (Mac, whatever model it has loaded) |

The source has separate model-specific aspect ratios, edit inputs, prompt adaptation, and dispatch logic. Adding a name to this menu alone would not make a model runnable. Some image variants are present only in this workspace, not Settings defaults or Storyboard.

### Video generation (43 workspace choices)

| Route | Listed choices |
| --- | --- |
| Studio / Google / xAI / custom | Auto; Gemini Omni Flash; Grok Imagine Video; Custom self-hosted video |
| Replicate | Veo 3.1 Fast and standard; Seedance 1.5 Pro; Wan 2.2 I2V Fast; Kling 2.6, Kling 2.5 Turbo, Kling 2.6 Motion Control; LTX 2 Fast, LTX 2.3 Fast and Pro, LTX Audio-to-Video; P-Video |
| fal.ai | Seedance 2.0 I2V and Omni, Seedance 2.5 T2V/I2V/Omni; WAN 2.7 T2V/I2V, Wan 3.0 T2V/I2V; FLUX.3 Video T2V/I2V; Happy Horse 1.0 T2V/I2V; Kling O3 Pro and Kling v3 Pro T2V/I2V; PixVerse C1 Reference; Grok Imagine I2V; Creatify Aurora Avatar |
| MachGen | MiniMax H3 and H3 Turbo; LTX-2.3 Pro; Vidu Q3 Turbo; Wan 2.2 A14B |
| Local | Wan 2.2 5B; LTX-2.3 with audio; LTX-2.5 with audio |

The UI tracks image, end-frame, audio, aspect-ratio, duration, and provider requirements per model. The Storyboard and other workspaces have overlapping but different subsets; they need their own inventory before a model is declared “available everywhere.”

### Other model families

| Workflow | Current source evidence |
| --- | --- |
| Text and planning | Gemini 3.1 Flash Preview and Pro Preview are hard-coded in `geminiService.ts`; Settings allows Gemini or a local text provider. Local text access is described as Ollama / LM Studio. Some Assistant code can connect to Claude/Codex agent sessions; that is distinct from a general Claude/OpenAI text-generation adapter for every project workflow. |
| Voice | ElevenLabs default `eleven_multilingual_v2`, with an editable ElevenLabs model ID in Settings; MiniMax is the alternate voice provider. |
| Music and sound | Settings defaults offer Lyria 2 (Replicate) or Sonauto v3. Sonilo has a key and is used in Node Space. The project also has sound generation, mixdown, and mastering paths; this report does not claim a single unified audio model list. |
| Explorable worlds | World Labs Marble 1.1 Plus, 1.1, 1.0, and 1.0 Draft. |
| Local downloadable catalog | Eight explicit model entries: FLUX.3 Klein, Qwen Image 2.1, Qwen Image 2.1 Turbo, Z-Image Turbo, FLUX.2 Klein 4B, Wan 2.2 5B, LTX-2.3, and LTX-2.5. The catalog is narrower than “anything ComfyUI can run.” |

## Practical models/services to consider adding

These are **candidates, not installed features**. The rationale and effort are inferences from the current app architecture and official provider documentation. No candidate was run with an API key during this audit.

| Priority | Candidate | Useful workflow | Likely work and why |
| --- | --- | --- | --- |
| 1 | [OpenAI GPT Image 2.6 Flare / Sunburst](https://developers.openai.com/api/docs/models) | Images, image edits, Storyboard key art | Current source lists GPT Image 2 and 2.5 through fal.ai. Add a direct OpenAI adapter or verified fal route, map image/reference/edit inputs, output persistence, usage, and provider selection. The [official image guide](https://developers.openai.com/api/docs/guides/image-generation) documents supported image endpoints. |
| 1 | [ElevenLabs Scribe v3](https://elevenlabs.io/docs/overview/models) | Director audio import, captions, transcript-based editing | **Evaluation integration in progress (12 November 2026).** Scribe v3 superseded the original v2 research target. The adapter, explicit transcription choice, supported-format validation, timestamp/speaker mapping, subtitle provenance and simulated lifecycle gates are implemented. It is not release-available until a real Scribe job, same-fixture Gemini comparison and reopen test pass; see the [P1-19 gate record](p1-19-curated-scribe-v3.md). |
| 1 | [OpenAI GPT-Transcribe](https://developers.openai.com/api/docs/guides/transcription) | Recorded dialogue transcription and captions | New OpenAI credentials and adapter; normalize transcript output. The current official guide recommends `gpt-transcribe` for file transcription; older `gpt-4o-transcribe` variants are deprecated, so do not start a new integration with those IDs. |
| 2 | [Stable Audio 3.0](https://platform.stability.ai/docs/release-notes) | Music, ambience, audio-to-audio variations | Add Stability credentials, job handling, audio asset import, duration controls, and license/cost display. Its API is documented by Stability; compare quality and workflow fit with existing Lyria/Sonauto before committing. |
| 2 | [Claude Sonnet / Haiku API](https://platform.claude.com/docs/en/models/overview) | Script assistance, research synthesis, planning and agent reasoning | Add an Anthropic API adapter, model selection, tool-call mapping, streaming and cost handling. Existing Claude agent-session support does not automatically make these models selectable throughout the Studio. Query the [Models API](https://platform.claude.com/docs/en/api/models) for current IDs rather than baking in an assumed version. |
| 2 | [Stable Image Ultra](https://platform.stability.ai/docs/release-notes) | Alternative still-image generation | New Stability image adapter and settings. Evaluate against the many existing image options; only add if it fills a measured quality/cost gap. |
| 3 | [Deepgram Nova-3](https://developers.deepgram.com/docs/models-languages-overview) | Fast transcription with speaker/timing features | New provider integration and transcript mapping; compare against Scribe and GPT-Transcribe first to avoid three overlapping transcription choices with no product distinction. |

Replicate supports model discovery and predictions through its [official HTTP API](https://replicate.com/docs/reference/http/), so more hosted models are technically possible. That is a discovery mechanism, **not** a promise that arbitrary models share one input schema or satisfy app requirements. Prefer a curated, tested catalog over exposing every public model ID.

## Recommended integration gate for any new model

1. Define the specific task it improves and compare it with current choices using the same safe fixture, quality target, latency, cost, and licensing requirements.
2. Verify current provider availability, exact model ID, input/output schema, supported media sizes, commercial terms, and regional/account access from the provider.
3. Add credential handling, adapter and job lifecycle, cancellation/retry/error states, output download/import, usage reporting, and model-specific UI controls.
4. Wire every intended entry point: Settings defaults, direct generation page, Storyboard/Project Hub, Auto routing, Node Space, or Assistant tools **only where actually supported**. State clearly where it is unavailable.
5. Test one successful job, one provider rejection, one timeout/cancel, and persistence into a project. Preserve current model IDs and saved projects.
6. Update English labels and the shared Light/Dark design-system UI; document provider limits without claiming the app can bypass them.

## Suggested first decision

Choose **one workflow gap**, then one candidate. Transcription is the clearest gap to evaluate first because the app already imports director audio and the current provider list does not expose a clear transcription-model choice. For image/video generation, the existing catalogs are broad; prioritize reliability and consistent availability across workspaces before adding more menu entries.
