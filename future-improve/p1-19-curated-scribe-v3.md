# P1-19 — curated Scribe v3 release-gate record

Status: **deferred at the user's request; evaluation integration retained, not release-available**, 12 November 2026.

The implementation and completed verification evidence remain in place. Live admission is intentionally postponed until the user supplies Gemini and ElevenLabs testing keys. Deferral is not completion: Scribe stays fixture-verified and must not be advertised as release-available meanwhile.

## Decision and scope

The original inventory named Scribe v2. ElevenLabs now documents Scribe v3 as the current recorded-audio model and states that it uses the same `POST /v1/speech-to-text` endpoint with `model_id=scribe_v3`. P1-19 therefore evaluates Scribe v3, not the superseded research target. Gemini remains the default transcription route and all existing model IDs, project data and provider choices remain intact.

Product problem: give Edit → Titles → Subtitles an explicit speaker-aware, word-timed transcription alternative. Intended entry points are **Settings** and **Edit subtitles** only. Project Hub, Auto routing, Nodes and Assistant are deliberately unsupported for this first candidate because no dispatch was added there.

## Provider contract checked 12 November 2026

- Endpoint/model: `POST https://api.elevenlabs.io/v1/speech-to-text`, `scribe_v3`.
- Auth: existing local `elevenlabs_api_key`; never written to project data, screenshots or Activity.
- Input: supported ElevenLabs audio/video MIME types, conservatively limited to 3 GB and 10 hours in the Studio.
- Output: transcript, detected language, ordered word timestamps and optional speaker IDs. Spacing and audio-event tokens are intentionally excluded from subtitle text.
- Request: word timestamps, diarization enabled, audio-event tags disabled.
- Billing: duration based. The Edit UI shows a pre-submit estimate using the currently published base rate of approximately USD 0.22/hour and warns that the user's plan can differ.
- Retention: the standard request uses provider-default logging/retention. Zero-retention mode is not claimed because the API reference limits it to eligible enterprise use.
- Lifecycle: one synchronous batch request; Activity records provider/model, supports user cancellation, has a ten-minute timeout, and preserves credential/access, credits, upload, rate/concurrency, provider and processing errors. No retry or provider fallback occurs automatically.
- Primary sources: [model list](https://elevenlabs.io/docs/overview/models), [batch API reference](https://elevenlabs.io/docs/api-reference/speech-to-text/convert), [STT capability/limits](https://elevenlabs.io/docs/overview/capabilities/speech-to-text/), [API pricing](https://elevenlabs.io/pricing/api?price.section=speech_to_text).

## Entry-point matrix

| Entry point | State | Evidence |
| --- | --- | --- |
| Settings | Evaluation supported | Explicit Gemini/Scribe selection, correct credential readiness, verification warning, keyboard focus, Light/Dark and responsive captures. |
| Edit → Titles → Subtitles | Evaluation supported | Selected provider/cost shown before submission; generated clips keep provider, model, language, words and speaker IDs; failure never changes provider. |
| Activity | Evaluation supported | Provider/model identity, running/done/failed/cancelled states and ten-minute timeout. |
| Project save/reopen | Schema supported; live proof pending | Additive optional subtitle metadata preserves old projects. A real provider-generated group must still be saved and reopened. |
| Project Hub / Auto routing / Nodes / Assistant | Not supported | No selector, alias or dispatch advertised. |

## Verification completed

- Adapter and contract: multipart request shape, normalization, key preflight, MIME/duration limits, provider rejection, timeout, cancellation, usage and no-fallback behavior.
- UI: four Light/Dark desktop/minimum/150%-effective layouts; zero overflow/focus/scroll failures. Evidence is under `docs/ui-audit/results/p1-19-scribe` and `docs/ui-audit/screenshots/p1-19-scribe`.
- Packaged app: exact `release/win-unpacked` bundle contains the model and storage IDs; selection/readiness survive a full packaged restart in Dark desktop and Light minimum layouts.
- Regression: 1,057 tests, 1,056 passed, zero failed, one existing optional native-host skip. Production build and unsigned Windows NSIS package completed.
- Final exact-package verification: two clean packaged sessions and a full restart passed with zero findings after the final timeout and UI copy changes. Installer SHA-256: `22D85FF697CDFE6EEA0B6653E4C3877A5F37C4B293B85561F9CEE81B37572B72`.

## Gates that remain open

The candidate is **not admitted as release-available** until all of these are recorded:

1. Run the same short, safe, speaker-labelled fixture through existing Gemini transcription and Scribe v3.
2. Record transcript/timing/speaker quality, end-to-end latency, reliability, measured billed duration/cost and relevant usage/retention terms.
3. Run one real Scribe success plus invalid input, provider rejection and user cancellation against the current provider service. Simulations already cover the latter states but do not replace provider evidence.
4. Confirm the Scribe-generated subtitle group is imported into the correct QA project and survives a full packaged close/reopen with provider/model metadata intact.
5. Recheck official availability, pricing and terms immediately before release, then change the capability record from `fixture-verified` to `live-output-verified`, remove the evaluation label, update the changelog and mark P1-19 complete.

The live packaged profile currently reports **0 connected providers**, so no real Gemini/Scribe comparison or paid Scribe call was attempted and no credential was invented or exposed.

**Deferred follow-up:** resume this gate later when Gemini and ElevenLabs testing keys are available. Run all five open gates above before changing the capability record, removing the evaluation label, adding a release changelog entry, or marking P1-19 complete.

## Current VEO Studio boundary

The user authorized inspection of the running VEO Studio v1.6.0 API Engine on 12 November 2026. Its live documentation exposes image and video generation, uploads, jobs, cancellation, downloads and utility endpoints. It does **not** expose speech-to-text, text-to-speech, voice-cloning, music or general audio-generation REST endpoints. VEO Studio remains the current image/video provider where already integrated, but it cannot substitute for the Gemini/Scribe transcription comparison required by this release gate. See [VEO Studio API Engine capability audit](veo-studio-api-engine-capabilities.md).
