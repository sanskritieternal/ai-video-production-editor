# P1-06 AI Assistant workspace and quick popup

Status: **complete** as of 10 November 2026.

## Objective

Provide the existing AI Assistant through two clear entry points without removing or duplicating capabilities:

- a full AI Assistant workspace in the left navigation immediately before Review; and
- the existing right-side quick popup opened from AI Tools.

Both presentations use the same conversation history, draft, agent/provider selection, behavior memory, project context, tools, permissions and generated responses. Only one presentation is mounted at a time so switching views cannot create competing agent listeners or divergent state.

Project-specific threads, chat naming, archive/search and project isolation remain P1-07. Studio Agent approvals and resumable handoff remain P1-08.

## Preservation and completion gate

P1-06 is complete only when:

1. every UI mode exposes the full workspace and the director navigation places it immediately before Review;
2. the right popup, Gemini/local-agent choices, modes, guide, memory, quick actions, image attachment, permission actions, stop, feedback, sources and composer remain available;
3. conversation and draft state survive switching between full and quick views without two Assistant instances being active;
4. popup dialog naming, initial focus, focus containment, Escape close and focus return work;
5. long messages, links, header controls and the composer remain readable/reachable in Light and Dark at desktop and minimum-at-150% viewports;
6. responsive and feature-parity checks show no regression in other workspaces; and
7. focused tests, the full automated suite, TypeScript/production build, Windows package and packaged startup pass before the priority index and changelog mark completion.

## Evidence locations

- Live surface audit: `docs/ui-audit/results/p1-06-assistant/assistant-surfaces.json`.
- Captures: `docs/ui-audit/screenshots/p1-06-assistant/`.
- Repeatable verification: `npm run verify:p1-06:assistant`.
- Responsive regression: `docs/ui-audit/results/p1-06-assistant/responsive-artist/responsive-audit.json` and `responsive-director/responsive-audit.json`.
- Feature parity: `docs/ui-audit/results/p1-06-assistant/feature-parity/feature-parity.json`.
- Packaged-app verification: `docs/ui-audit/results/p1-06-assistant/packaged/packaged-assistant.json`.

## Verified result

- AI Assistant is available in Simple, Standard and Pro modes. For directors it appears immediately before Review; artists retain the Assistant before their remaining review/request workflow.
- The full workspace and quick popup reuse the same Assistant component and capabilities. Conversation history, unsent draft, agent selection, modes, guide, memory, quick actions, attachments, permission controls, stop actions, feedback, sources and composer were preserved. Only one presentation is mounted at a time.
- The full view identifies the active project and provides **Quick popup**. The popup identifies the same project and provides **Full view**, **Clear chat** and **Close** without header collisions.
- Popup dialog semantics, initial focus, focus containment, Escape handling and focus return are implemented. Long messages and links wrap inside their message; the composer remains reachable and the AI Tools launcher no longer obstructs Send in the full workspace.
- The live surface audit passed **4 of 4** desktop/compact Light/Dark cases. Shared seeded history and draft survived workspace → popup → workspace switching, and both surfaces had zero owned-viewport overflow.
- The full regression audit passed **232 of 232 responsive checks** across the expanded 29-workspace set, with zero clipped controls or clipping containers. Light/Dark feature parity compared **29 workspaces** with zero differences.
- The English source audit reported zero confirmed findings. The automated suite passed **988 tests: 987 passed, zero failed and one intentional native OFX-host skip**. TypeScript and production builds passed.
- Windows installer 3.2.0 rebuilt successfully (412,967,879 bytes; SHA-256 `53EE813BB57D908543F097EE2BC5D5E8C3E8A33CFBA8498A1A4808B9FF1FED41`). The packaged app passed **4 of 4** clean-profile Assistant checks and shut down cleanly. The installer remains unsigned because no Windows signing certificate is configured.
