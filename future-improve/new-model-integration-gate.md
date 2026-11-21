# New AI model integration gate

Status: future implementation checklist, 8 November 2026. Applies to **all Studio model additions**, across text, image, video, voice, music, transcription, 3D, and local workflows. Use with the [model inventory and candidate report](ai-model-inventory-and-candidates.md). This document does not add or enable models.

Implementation note, 11 November 2026: P1-09 added the shared runtime record in `src/services/modelCapabilityRegistry.ts`. New integrations must declare stable identity, compatibility aliases, media/task support, required inputs, verification state, setup requirement and intended entry points there (or through its catalog declaration helper). A route remains **Output not yet verified** until its provider-output release evidence passes this gate.

## Rule

A model is **available in the Studio** only after its intended workflow passes every applicable gate below. Being named in a dropdown, README, or provider catalog means **listed**, not integrated. Track each provider/model/version separately; do not assume variants share inputs, outputs, cost, rights, or status handling.

## 1. Product fit

- Name the workflow and the user problem the model solves.
- Compare it with at least one existing model using the same safe fixture and record output quality, speed, reliability, cost, and relevant license terms.
- Specify exact supported tasks: text-to-image, edit, image-to-video, speech-to-text, music, etc. Do not offer controls that the model cannot use.
- Decide which workspaces need it. A model can launch in one workspace first if other workspaces are explicitly marked unsupported.

**Evidence:** comparison note, fixture description, workspace support list, decision owner.

## 2. Provider and model contract

- Verify the exact current model ID and endpoint in the provider's official documentation or model API response.
- Record credentials, access tier, regions, rate limits, billing unit, payload limits, output formats, retention behavior, and usage terms.
- Map inputs precisely: prompt, references, masks, start/end frames, audio, duration, resolution, aspect ratio, seed, and model-specific settings as applicable.
- Define the provider's queued/running/success/failure/cancel/rejection states. Preserve the original provider error for diagnostics while showing a clear English message to users.
- Recheck the contract before implementation and release; provider APIs and model availability can change.

**Evidence:** dated primary-source links, example request/response with secrets removed, capability matrix.

## 3. Safe integration and project persistence

- Add credentials through the existing settings/security mechanism; never put keys in renderer logs, project files, or screenshots.
- Implement the adapter, polling/webhook or streaming lifecycle, timeouts, cancellation where supported, and bounded retries.
- Download or import outputs into the project with correct file type, metadata, attribution, and generated-by/model identification. Do not leave only an expiring provider URL.
- Record usage/cost information where the provider exposes it. Show cost before submission when it can be estimated.
- Keep current model IDs, saved defaults, project schemas, and older projects working. If a schema change is unavoidable, document and test the migration.
- Distinguish provider moderation or access rejection from network, credit, and processing failures. Do not silently change prompts or switch providers.

**Evidence:** adapter review, project reopen with generated asset, failure-state capture, migration note if needed.

## 4. Every intended UI entry point

Inventory and wire only the entry points the model actually supports:

- Settings provider and default-model choices
- Direct generation workspace and its relevant edit/reference tabs
- Project Hub / Storyboard selection and batch actions
- Auto routing and model-specific prompt adaptation
- Node Space and Assistant/Studio Agent tools
- Export, captions, timeline, or sound workflows when output types require them

For each entry point, verify selection, defaults, required fields, disabled states, progress, result import, errors, and keyboard/focus behavior. Use the shared Light/Dark design system and English copy. A model must not appear in Auto routing until its dispatch and fallback behavior are verified.

**Evidence:** entry-point matrix with “supported,” “not supported,” or “planned,” plus before/after screenshots for affected live pages.

## 5. Verification before release

- Run one successful job with a safe, representative input.
- Exercise at least one invalid input, provider rejection, timeout/failure, and cancellation where available.
- Confirm output appears in the correct project and survives app restart/reopen.
- Check aspect ratio, resolution, duration, audio, reference order, and other model-specific constraints against actual output.
- Check English labels and readable text, icons, borders, and status colours in both Light and Dark modes.
- Run relevant automated checks for the adapter and routing. Record any provider state that could only be simulated.
- Validate current provider terms and model availability again just before release.

**Release record:** model ID/version, provider, supported workspaces, tests, live evidence, known limits, costs/rights link, owner, and verification date.

## Candidate queue from the inventory report

These are research candidates, not approved implementations. Order is based on workflow opportunity, not a claim about model superiority.

| Candidate | Initial target | Distinct gate to resolve |
| --- | --- | --- |
| ElevenLabs Scribe v3 | Director import and captions | Evaluation integration implemented; real Scribe output, same-fixture Gemini comparison, persistence/reopen and final terms check remain release blockers. See [P1-19 gate record](p1-19-curated-scribe-v3.md). |
| OpenAI GPT-Transcribe | Recorded dialogue transcription | Add OpenAI credentials and transcript adapter; compare with Scribe v2 before exposing both. |
| GPT Image 2.6 Flare / Sunburst | Images and image edits | Decide direct OpenAI vs a verified hosted route; map references, masks, generated files, and usage. |
| Stable Audio 3.0 | Music and audio-to-audio | Add Stability credentials and asset handling; compare with Lyria/Sonauto. |
| Claude Sonnet / Haiku API | Script and planning | Separate API model access from existing Claude agent sessions; verify tool-call and streaming behavior. |
| Stable Image Ultra | Image generation | Establish a measured advantage over the broad existing image catalog. |
| Deepgram Nova-3 | Transcription | Compare timing, speaker support, accuracy, and cost with the first transcription integration. |

Start with **one** candidate and complete its gate. More options in the menu are useful only when they remain reliable and understandable across the live Studio.
