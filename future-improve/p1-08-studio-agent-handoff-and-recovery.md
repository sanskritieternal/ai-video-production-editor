# P1-08 Studio Agent handoff and recovery

Status: **Complete — 11 November 2026**

## Delivered behavior

- Both the full AI Assistant workspace and the right quick popup show the same Studio Agent mode, approval policy, active task, current step, originating project/conversation and control state.
- Approval cards state why approval is required and whether it covers only the current action or the bundled remaining steps. **Every action** continues to require each approval and clears any earlier bundle.
- **Take control** yields safely, records an actionable reason and keeps completed work. **Resume Agent** explicitly returns control; **Stop run** cancels the active operation without deleting completed steps, and cancelled or failed work can be retried.
- Manual workspace navigation yields a running agent with a visible explanation. Background-safe work can remain recoverable without implying that permissions expanded.
- Pending approvals and their original inputs survive a full app close and relaunch. A task interrupted while actively running returns as a failed, retryable task instead of silently continuing.
- Agent tasks are isolated by project and conversation. First save moves the temporary handoff record; **Save As** copies it with remapped conversation IDs, matching the P1-07 conversation contract.
- Running, awaiting approval, yielded, resumed, failed, cancelled and completed states have distinct status and recovery presentation.

## Safety and compatibility decisions

| Situation | Result |
| --- | --- |
| Agent mode selected | No work starts until the user makes an explicit Assistant request. |
| Important decisions | The visible approval card states the current or bundled scope. |
| Every action selected | Existing bundled approval is cleared; each action remains approval-bound. |
| Manual navigation or takeover | Active capability is stopped or yielded safely, with a visible reason and resume action. |
| Stop run | Completed steps remain completed; the task becomes cancelled and retryable. |
| App closes during approval | The approval and input return after relaunch; nothing is auto-approved. |
| App closes during execution | The task returns as failed with recovery guidance; it does not silently resume. |
| Project or conversation changes | A task cannot resume outside its originating project/conversation. |
| Damaged handoff storage | The store fails closed to a clean state instead of granting or resuming work. |

## Verification evidence

- Focused handoff-store tests: **5 passed, 0 failed**, covering project/conversation isolation, safe cancellation, damaged storage, first-save/Save-As transfer and interrupted-run recovery.
- Live UI matrix: **4 passed, 0 failed** across desktop and minimum-window layouts in Light and Dark. It covered approval scope/origin, full reload restoration, reject/failure, yield/resume, stop/cancel, retry/completion, persisted mode settings, both Assistant entry points, real execution transitions and manual navigation yield. Results: [agent-handoff.json](../docs/ui-audit/results/p1-08-agent/agent-handoff.json).
- P1-06 and P1-07 live regression matrices: **4 passed, 0 failed** each.
- Full application suite: **1,000 tests, 999 passed, 0 failed, 1 intentional native OFX-host skip**.
- TypeScript, production renderer build and Electron main-process build passed.
- Windows NSIS package rebuilt. The packaged app passed **5 P1-08 checks, 0 failed**, including a real close/relaunch with a pending approval, plus **5 P1-07** and **4 P1-06** packaged regression checks with zero failures. Results: [packaged-agent-handoff.json](../docs/ui-audit/results/p1-08-agent/packaged/packaged-agent-handoff.json).
- Installer: `release/AI Video Production Editor Setup 3.2.0.exe`, 412,975,758 bytes, SHA-256 `102C111B9EC4A4FE3873AE4B5EFE0321EB93081B1B6667644D82BB6A69777346`.

## Scope boundary

P1-08 does not create unrestricted autonomous operation, broaden automatic approval, or remove Manual mode. Provider-specific failures are surfaced through the same failed/retryable task contract; the gate used safe fixtures and did not require a paid provider generation.
