# Application layout audit ? review proposal

Updated scope: **report and standalone HTML comparison only**. Do not apply the layout proposal to the working application until the user reviews the preview, requests any revisions, and explicitly approves integration.

## Review files

- Open `layout-review-preview.html` directly in a browser. It is self-contained and requires no server, keys or internet assets.
- Choose a workspace, current-pattern reconstruction/proposed/side-by-side view, width (1200, 920, 680 or 430 px), and height (520, 690 or 850 px).
- Click workspace tabs, production stages, Settings and inspector controls. Actions labelled as simulations do not call providers or change projects.
- `layout-proposal-not-applied.patch` preserves the earlier implementation experiment for reference. **Do not apply it automatically.** It is not the final approved implementation and differs from the refined HTML proposal.
- `layout-preview-source.js` and `layout-preview-frame.css` are editable preview sources. Run `node future-improve/build-layout-preview.mjs` to rebuild the HTML after a revision.

## Goal revision

The user changed the task from implementing app-wide fixes to preparing a review-only audit and HTML preview. This document is the revised scope and acceptance record.

The goal service reports the earlier goal as **paused**. Its available tools cannot edit an unfinished goal's objective or resume it; attempting to create the revised goal returned `cannot create a new goal because this thread has an unfinished goal`. The old goal has not been falsely marked complete. Work on these review artifacts proceeds under the user's explicit instruction.

## What was audited

Evidence comes from the supplied Local AI screenshot, live Electron Filming view, isolated local browser preview, and source inspection of the shared shell, Local AI/Plugins, Settings, Project navigation, Nodes, Import and Export layouts. This is not a claim that every feature, subtab and provider output was tested.

| Finding | Evidence strength | Effect | Proposed treatment |
|---|---|---|---|
| Toolbar offscreen with blank space below the working region | Observed in supplied Local AI screenshot and live Filming view | Working area appears detached from the window; navigation can disappear | Explicit viewport boundary and deliberate pane scroll owners. Exact runtime cause still needs confirmation during approved integration. |
| Local AI/Plugins keep a desktop sidebar in constrained space | Source plus browser preview | Less room for fields; awkward scrolling at increased scale | Section strip above content when narrow; content scrolls independently. |
| Settings mobile flex direction is overwritten | Source: mobile rule precedes base navigation declarations | Intended narrow navigation does not reliably win the cascade | Order responsive rules after base styles; keep Close and footer visible. |
| Production navigation becomes a long block above content at smaller widths | Observed in scaled browser preview | Script/work surface starts far below the initial viewport | Horizontal seven-stage navigation and a setup disclosure. |
| Import/Export have large fixed pane minimum widths | Source inspection | Multiple columns can exceed space remaining after navigation | Preserve the browser/preview; move optional tools into drawers or stack settings. |
| Nodes has three competing panes and dense run controls | Source plus prior Nodes audit | Small canvas and hard-to-reach tools in short/narrow windows | Canvas priority with compact library/inspector drawers; explicit statuses. |
| Floating assistant can compete with lower controls | Observed in scaled Local AI view | Buttons/status may be covered near the corner | Reserve space or use a compact launcher; suppress it over modal dialogs. |
| Focus styling varies by workspace | Source inspection | Keyboard navigation is harder to track | Consistent visible focus with readable labels and adequate hit areas. |

These are layout findings, not evidence that underlying generation, editing or export features are broken.

## Prototype coverage and limits

The HTML includes **27 workspace entries** across Project, Create, Edit, Review and Deliver, and all seven main production stages. Detailed representative layouts cover Local AI, script/story bible, world/map, storyboard/filming, Nodes, Import, Export, Settings and editor panes. Other entries use shared representative layouts with fictional content.

The current-pattern view is a **structural reconstruction**, not a live embed or exact screenshot of the current app. It uses desktop pane and sidebar patterns to make comparisons understandable; it is not a measurement of every current workspace.

The proposed view is a design prototype, not production code. Some tabs share representative content. Fields, sample selections and checkboxes are temporary and may reset when the preview rerenders. No real media, projects, credentials, provider requests, installations, exports or persistent saves are connected.

Nodes recovery buttons are explicitly **proposed** controls. Their appearance does not mean retry-selected, regenerate-selected or rewrite-selected is already implemented in the production Nodes workspace.

## Working project protection

Reverted only the layout-task changes from `index.css` and the `node-workspace__body` class addition in `src/workspaces/NodeWorkspace.tsx`. Preserved previous pipeline/Nodes functionality changes and pre-existing theme fixes. No `git reset`, whole-file checkout, project-file modification or provider request was used for this restoration.

The unapplied patch passes `git apply --check` against the restored files. `layout-production-baseline.json` records SHA-256 hashes after restoration; the preview verification checks those files remain unchanged. The existing production worktree still contains unrelated changes from earlier tasks, so it is intentionally not described as clean.

## Verification

- JavaScript syntax check passes.
- Self-contained HTML contains one intact top-level script and no external runtime assets.
- Pure rendering checks exercise **182 view states** over 27 workspace entries, production stages and Settings sections, plus comparison rendering and simulated action isolation.
- The preview makes no network or app-storage calls. Parent messages are accepted only from its own current preview frames.
- Restored production-file hashes match. See `layout-preview-verification.json`.
- These programmatic checks do **not** prove browser geometry, production responsiveness, accessibility compliance or provider functionality.
- Visual prototype review completed in Chrome: 1200 ? 690 Local AI; 430 ? 690 Local AI; narrow Settings with visible Close, scrollable body and reachable footer; 430 ? 520 short-window selection; Nodes at 430 ? 520; and two-frame current-pattern/proposed comparison. Workspace switching, simulated Settings save, comparison switching and Reset were observed working. This is representative visual coverage, not every one of the 182 programmatically rendered states.
- Earlier Local AI desktop/scaled views were inspected during the implementation experiment; they are not evidence that production-wide integration has passed layout checks.

Run artifact checks with `node future-improve/verify-layout-preview.mjs`.

## Approval and next steps

1. Compare the HTML with the current application at the sizes you use.
2. Request spacing, navigation, colour or panel changes in the preview first.
3. After explicit approval, implement the accepted design in the production app.
4. Retest populated, empty, loading, error and modal states across real workspaces and subtabs. Build and functional checks must follow the production implementation.

**Approval status: pending. No layout proposal is currently applied to the working project.**

## Delivery status

Review report and standalone HTML preview are ready. The browser is left on the separate proposal page. Production integration remains outside this delivery and awaits user approval. The earlier paused goal record is unchanged because the goal service cannot replace its unfinished objective.
