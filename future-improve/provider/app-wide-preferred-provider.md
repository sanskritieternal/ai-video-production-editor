# App-wide preferred provider

Status: completed as P1-18 on 12 November 2026. Scope: the whole live Studio. See the [final implementation and verification evidence](../p1-18-app-wide-preferred-provider.md).

## Goal

Let a user choose one **Preferred provider** in Settings. The Studio uses it by default for each workflow it supports and shows the fallback for every workflow it does not support. The setting is a preference, not a promise that one provider can perform every task.

## Current behavior

`src/services/aiProviderDefaults.ts` stores separate defaults for text, image, video, voice, and music. Their current initial values are Gemini, Gemini, Gemini, ElevenLabs, and Lyria 2 respectively. Image and video can use Auto routing. Saved-project and manual model choices take precedence over starting defaults. Settings exposes these category choices in `src/components/ApiKeyModal.tsx`.

## Implemented Settings flow

1. Add **Preferred provider** above the existing per-workflow controls, with **Custom per workflow** as the default for existing users.
2. After a provider is selected, show a preview table: workflow, selected provider/model, whether the preferred provider supports it, and the fallback that will be used. Include text/planning, images, image edits, video, voice, music, transcription, 3D/world, and any other workflow that becomes configurable.
3. Mark unsupported, unavailable, unconfigured, and provider-blocked states separately. Do not quietly substitute a provider without showing the resulting choice.
4. Keep each workflow override editable. An override takes precedence over the app-wide preference; an explicit project/model choice takes precedence over both.
5. Offer **Apply to new projects** by default. Changing the preference must not rewrite existing project model choices or replace a model during an active job.
6. Show which credentials are required and which are configured before saving. Never expose key values in the preview.

## Resolution order

For each new job, resolve the effective model in this order:

1. Explicit model selected for that job.
2. Saved project/workspace model choice.
3. User's per-workflow override.
4. App-wide preferred provider, if it has a verified model for that exact task and the user has configured access.
5. Visible per-workflow fallback, or Auto routing only if the user explicitly chose Auto for that workflow.

The effective provider/model and any fallback should appear before a paid generation starts and in the job record afterward. A provider failure or moderation rejection must not trigger an unannounced switch to another provider.

## Capability matrix

Maintain a task-level capability matrix, not a broad provider-level yes/no flag. A provider may support text-to-image but not masked edits, image-to-video but not audio-conditioned video, or speech synthesis but not transcription. This capability record should include model ID, required inputs, output type, availability, credentials, and last verification date. Reuse the [new-model integration gate](../new-model-integration-gate.md) before adding a model to the record.

## Compatibility and completion checks completed

- Preserve the current `ai_provider_defaults_v1` and `ai_model_defaults_v1` behavior for users who keep **Custom per workflow**. Define a versioned migration if a new preference key is needed.
- Keep existing project choices, provider keys, Auto routing, and manual model selection functional.
- Test a provider that supports several tasks, one that supports only one task, missing credentials, unavailable model, project override, active job, provider failure, and app restart.
- Verify the Settings preview and effective job provider match. Capture before/after screenshots under the [live Studio UI plan](../../docs/live-studio-ui-improvement-plan.md), using the shared Light/Dark design system and English labels.

## Product decision

The preference remains separate and is resolved at job time. It does not rewrite saved workflow defaults. This keeps explicit overrides visible and backward compatible.
