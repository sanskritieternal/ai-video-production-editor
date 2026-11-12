# P1-07 project-specific Assistant conversations

Status: **Complete — 11 November 2026**

## Delivered behavior

- Assistant history is stored by project and conversation instead of in one app-wide chat.
- Each project can create, rename, search, select, archive and export multiple conversations.
- Messages, draft, selected provider/mode, image attachment, scroll position and local-agent session references belong to the conversation that created them.
- An unsaved project receives a persistent temporary identity. Its conversations move to the first saved project; **Save As** copies them to the new project while retaining the source project's conversations.
- The earlier shared `assistant_messages_v2` history and `assistant_draft_v1` draft are never silently copied or deleted. The Assistant labels them as legacy data, previews them and imports them only after explicit confirmation.
- Local Claude Code and Codex sessions are keyed by project and conversation. MCP tool calls carry the originating context, and renderer tools reject a call when its originating project is no longer the open project.
- Global Assistant behavior memory remains global by design; project creative context and conversation state remain project-specific.
- The full workspace and quick popup use the same active project conversation and remain mutually exclusive presentations of the same Assistant.

## Compatibility decisions

| Situation | Result |
| --- | --- |
| New unsaved project | Gets a distinct temporary Assistant project identity. |
| First save | Moves the temporary conversations to the saved project identity. |
| Save As | Copies conversations to the new project identity with fresh thread IDs and cleared live agent-session IDs. |
| Open another saved project | Loads only that project's conversations. |
| Legacy shared history/draft | Remains recoverable under its original keys until the user explicitly imports it. |
| Project switch during a local-agent run | Output stays associated with its originating conversation; tools cannot mutate the newly opened project. |

## Verification evidence

- Focused conversation-store tests: **5 passed, 0 failed**, covering legacy preservation/import, project and thread isolation, drafts/provider/mode/attachments/scroll, first-save move, Save As copy, archive, export, storage round-trip and stable saved-path identity.
- Focused agent-session tests: **2 passed, 0 failed**, covering project/thread session keys, context-specific control and backward-compatible agent-wide stop/cancel behavior.
- Live UI matrix: **4 passed, 0 failed** at desktop and minimum window sizes in Light and Dark. It exercised two existing threads, search, new/rename/archive, per-thread drafts, explicit legacy import, workspace/popup continuity, reload persistence and overflow checks. Results: [assistant-conversations.json](../docs/ui-audit/results/p1-07-assistant/assistant-conversations.json).
- P1-06 regression matrix: **4 passed, 0 failed**; the existing full-workspace/quick-popup contract remains intact.
- Full application suite: **995 tests, 994 passed, 0 failed, 1 intentional native OFX-host skip** after adding the two P1-07 agent-session tests.
- TypeScript, production renderer build and Electron main-process build passed.
- Windows NSIS package rebuilt. The packaged app passed **5 P1-07 checks, 0 failed** plus **4 P1-06 regression checks, 0 failed**. Results: [packaged-assistant-conversations.json](../docs/ui-audit/results/p1-07-assistant/packaged/packaged-assistant-conversations.json).
- Installer: `release/AI Video Production Editor Setup 3.2.0.exe`, 412,971,298 bytes, SHA-256 `6C8035BB19CF9B8CCAC83CC2D2DBA619085C818C4114CE179F1BAF180F422D34`.

## Scope boundary

P1-07 does not broaden Agent mode permissions. The richer approval, handoff, resume and failure-recovery presentation remains P1-08. No provider generation or paid operation was needed for this storage/UI gate.
