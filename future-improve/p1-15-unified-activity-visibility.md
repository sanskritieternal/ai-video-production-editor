# P1-15 — unified Activity visibility for long jobs

Status: **Complete — 11 November 2026**

## Result

The header Activity drawer is now the shared status surface for real long-running work. Existing page-level progress remains in place; Activity adds a consistent cross-workspace record with project, workspace and origin context. The Filming and Storyboard batch actions that originally exposed the gap now create parent tasks with real completed/failed/remaining counts while their individual provider jobs remain visible as the actual sub-work.

## Lifecycle contract

- Stable producer keys deduplicate the same active job.
- Records carry kind, provider, project, workspace and human-readable origin metadata.
- Status is explicit: queued, running, succeeded, failed, cancelled or interrupted.
- Determinate jobs show measured progress. Unknown provider progress is visibly indeterminate and never presented as a fabricated percentage.
- Cancellation is terminal in Activity, so a late provider callback cannot silently change a stopped job to success. Batch cancellation truthfully states that an already-submitted provider request may finish.
- Failed/interrupted work can expose Retry; completed or recovered records can open their source workspace.
- Active records persist locally. A close/relaunch converts unfinished work to Interrupted with a safe return-to-source message instead of pretending the provider job completed.
- Finished history is bounded to 50 recent records and retained for ten minutes.

## Covered producers

The shared surface covers the existing FAL, Replicate, Higgsfield, MachGen, Runway, VEO, export, upscale, Midjourney/local-agent and Director tasks, plus the P1-15 additions:

- Project Hub Filming and Storyboard batch generation
- direct Gemini/Nano Banana/Imagen/reference image generation
- custom API and xAI video generation
- local ComfyUI generation and Ollama/Hugging Face model downloads
- ElevenLabs speech, Sonauto music and Sonilo music/SFX
- Auto Cut analysis and World Labs operation polling

No model, provider route, page progress control or saved-project field was removed.

## Verification

- Focused lifecycle tests: 4 passed, 0 failed.
- Producer inventory: 13 producer families and 26 assertions, 0 failures.
- Development UI: Light/Dark desktop, 1024×700 minimum and 683×467 compact; 4/4 layouts passed with no horizontal overflow.
- Exact packaged executable: Light minimum and Dark desktop; 2/2 layouts passed.
- Production build and Windows NSIS package passed.
- Full regression suite: 1,034 passed, 0 failed, 1 intentional native-host skip.
- Installer SHA-256: `6DB2CE2FACACE0E25D465089B726B3C655275A0C41B1BBCCDD960C11494FE1CA`.

Evidence:

- `docs/ui-audit/results/p1-15-activity/activity-ui.json`
- `docs/ui-audit/results/p1-15-activity/packaged/packaged-activity.json`
- `docs/ui-audit/screenshots/p1-15-activity/`
- `scripts/verify-p1-15-activity.mjs`
- `scripts/verify-p1-15-activity-ui.mjs`
- `scripts/verify-p1-15-packaged.mjs`

Paid provider submissions were not repeated for this UI/lifecycle change. Existing provider adapter tests and prior verified output evidence remain the source of truth for provider output; P1-15 verifies task visibility, lifecycle truth and source navigation without consuming credits.
