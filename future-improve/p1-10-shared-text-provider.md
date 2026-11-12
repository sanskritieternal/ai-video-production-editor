# P1-10 — shared text provider for the production pipeline

Completed: 11 November 2026  
Status: production-ready for the defined P1-10 scope

## Outcome

The production pipeline now has one explicit, capability-aware text route. Users can select Gemini API, a local/OpenAI-compatible server, or the officially signed-in Codex CLI globally and can override that choice per project without storing credentials in the project. Image, video, voice and tool-bearing requests remain on their existing providers.

Every eligible route exposes its provider, model source and connection type. An unavailable selection stops with a recoverable setup, timeout, quota, disconnect, cancellation or malformed-output message. It never silently changes providers or billing modes.

## Delivered behavior

- Shared plain-text and structured-output adapter used by script writing/analysis, Director planning, concept/prompt writing and eligible Review analysis.
- Explicit API-key, local-server and subscription-agent connection identities plus global and project-level selection.
- Legacy Gemini/local and Codex preferences migrate without losing the selected route.
- Structured JSON is parsed and schema-checked before it can reach project state.
- Codex requests have bounded timeouts, unique request IDs and precise cancellation through the Electron bridge.
- Director-generated and manually imported shot plans use the same validator and confirmation preview.
- Duplicate scene/shot slots, invalid numbering and incomplete shots are rejected without changing the current plan.
- Applying a valid revision preserves stable shot identity, duration budgets, user overrides, generated frames/videos, voice/motion data and media links.
- An existing video can be copied into a saved project and attached only to its matching shot; this does not generate, approve or complete unrelated shots.

## Verification

| Gate | Result |
| --- | --- |
| Provider routing, migration, schema, no-fallback, cancellation and failure tests | Pass |
| Director validation and stable media-preservation tests | Pass |
| Complete automated suite | 1,019 total; 1,018 passed; 0 failed; 1 intentional native OFX skip |
| Live renderer | 4/4 desktop/compact Light/Dark checks passed |
| Packaged Windows app | 2/2 desktop Light and compact Dark checks passed |
| Real signed-in subscription agent | Codex generated a structured Director shot plan through the packaged production UI; validation preview was shown before application |
| Production build and Windows installer | Pass |

Machine-readable evidence is stored under `docs/ui-audit/results/p1-10-text-pipeline`; matching screenshots are under `docs/ui-audit/screenshots/p1-10-text-pipeline`. The repeatable checks are `verify:p1-10:text`, `verify:p1-10:packaged`, and `verify:p1-10:codex`.

## Compatibility and boundaries

Gemini and existing local-server behavior remain available. Project files save only provider/model choices, never API keys or subscription credentials. The Codex route uses the official installed CLI and account login; it is not an unofficial token proxy. Media generation and tool calls do not pass through the text-provider adapter.

P1-10 does not claim that every proposed third-party API or subscription client is integrated. New connections must pass the existing model/provider release gate before being advertised.
