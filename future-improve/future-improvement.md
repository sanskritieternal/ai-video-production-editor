# Future improvement: shared text providers for the production pipeline

Recorded: 2026-11-06
Status: **complete — implemented and production-verified 11 November 2026.**

## Goal

Let users choose their text provider independently of their image and video providers. Reuse existing API and local integrations, and add supported subscription-agent connections so the same choice can power script writing, Analyze Script, Director shot planning, concept descriptions, prompt writing, and text-based review.

Example: use Codex through an eligible ChatGPT subscription for screenplay analysis and structured shot planning, then use the existing VEO Studio API for 1080p video generation. Ollama should remain an optional alternative.

## Providers and connection types

| Connection | Intended coverage | Notes |
| --- | --- | --- |
| Official agent/subscription login | Codex, Claude Code, Gemini CLI | Use each provider's supported client and authentication flow. Subscription access is provider-specific, subject to eligibility and limits, and is not a general API entitlement. |
| API key | OpenAI, Claude, Kimi, Gemini, Qwen, DeepSeek, GLM, MiniMax, Grok, Groq, and compatible services | Audit existing implementations first. Add explicit adapters where request formats, streaming, capabilities, or structured output differ. |
| Local server | Ollama, LM Studio, and compatible servers | Discover installed models and capabilities. Support suitable Qwen, Llama, DeepSeek, GLM, and other available local models. A model family name alone does not guarantee local availability or hardware compatibility. |

Codex is an agent/client connection, not a model family. Groq is an inference service; Grok is a separate model family. Show actual available model IDs supplied by each connection instead of assuming every named model is available everywhere.

## Current implementation and gap

- The desktop app already has Claude Code and Codex agent connections in `electron/local-agents.js`, `src/services/localAgentsService.ts`, and the AI Assistant.
- Settings → Local agents exposes CLI detection, login hints, Refresh, and Sign in in Terminal. Users select the connected agent at the top of the Assistant panel.
- The existing agent connection offers editor tools through MCP. Its presence does not mean every production pipeline button uses that agent.
- Analyze Script and Director currently use the Gemini/local-text path. They need an explicit shared provider abstraction before subscription agents can reliably power those buttons.
- Gemini CLI subscription login is not currently integrated into that agent selector.
- VEO Studio's documented local API generates images and videos; it does not expose a general text-generation endpoint.

## Implemented

1. Audit current providers and preserve working API/local behavior. Document supported authentication, models, structured output, context limits, cancellation, and error handling for each adapter.
2. Introduce a shared text-provider interface for plain text, structured results, streaming where supported, cancellation, timeouts, and capability discovery. Keep agent orchestration distinct from direct inference internally.
3. Add a provider/model selector with project overrides and clearly labeled connection types: subscription agent, API, or local. Keep image/video selections independent.
4. Route script analysis, Director, concept/prompt writing, and eligible review operations through that interface. Do not silently send work to another provider or change billing modes.
5. Validate structured characters, locations, scenes, and shots before applying them. Preserve scene numbering, stable shot IDs, duration budgets, user edits, and existing media links. Show a preview before replacing existing plans.
6. Support manual shot-plan import as an independent fallback, including validation and a preview. This lets an existing plan enter Storyboard without a text-model generation call.
7. Link imported/generated shots to Storyboard, Filming, and Review. Allow attaching an existing generated clip to its matching shot without generating it again.
8. Surface connection failures, quota limits, unsupported capabilities, malformed output, and partial completion with recoverable actions.

The live app now implements all eight items. Gemini API, a local/OpenAI-compatible server, and the officially signed-in Codex CLI are explicit text-only choices. Global selection and credential-free project overrides are independent of image/video providers. Structured plans are validated and previewed before applying; manual JSON import and existing-clip attachment use the same preservation rules. The final evidence is recorded in [P1-10 completion evidence](p1-10-shared-text-provider.md).

## Authentication boundaries

Use official sign-in flows; do not copy browser cookies, extract OAuth tokens, or turn subscription credentials into an unofficial API proxy. Keep credentials out of project files, logs, exports, and source control.

Recheck provider rules before implementing or distributing a subscription integration. In particular, Anthropic distinguishes ordinary use of the unmodified Claude Code client from third-party products routing requests through Claude subscription credentials; the existing adapter needs review against those rules before broader pipeline use is promised.

## Acceptance criteria

- Existing API/local providers continue working, and users can tell which connection and model a step uses.
- A supported subscription-agent provider completes one scene's script analysis and shot plan through the actual pipeline UI.
- Structured output is validated; malformed or incomplete output cannot overwrite a valid production plan.
- Existing 12-scene Maharana Pratap screenplay and 190-shot plan can be represented in the pipeline without duplicate scene headings or media loss.
- The saved VEO sample can be attached to its matching shot and inspected in Filming/Review; remaining shots are not marked generated or approved.
- Save/reopen retains provider preferences, scene/shot relationships, and media references without saving credentials.
- Subscription limits, cancellation, and disconnects produce clear recoverable states. No unrequested paid fallback occurs.

## Current Codex login location

In the desktop editor: **Settings → Local agents → Codex → Sign in in Terminal**. Complete the official ChatGPT sign-in yourself, return to Settings, and press **Refresh**. Then open **AI Tools / Assistant** and choose **Codex** at the top.

This connection can now be selected globally or per project for eligible production text tasks. It never silently changes the image/video provider or falls back to another paid text route.

## References

- Existing implementation notes: `docs/local-agents.md`.
- Codex authentication: https://learn.chatgpt.com/docs/auth
- Claude authentication and integration restrictions: https://code.claude.com/docs/en/legal-and-compliance
- Gemini CLI authentication: https://geminicli.com/docs/get-started/authentication/
