# P1-05 responsive viewport, scrolling and panel fit

Status: **complete** as of 10 November 2026.

## Objective

Keep every live Studio workspace usable at the supported Electron window sizes and common zoom levels. Headers, navigation, panels, dialogs, menus, status areas and primary actions must remain reachable without removing, disabling or silently hiding existing features.

## Supported layout matrix

- Standard desktop: 1600 × 1000 at 100%.
- Electron minimum window: 1024 × 700 at 100%.
- Desktop at 150% zoom: effective 1067 × 667 CSS viewport.
- Electron minimum window at 150% zoom: effective 683 × 467 CSS viewport.
- Light and Dark modes for every available artist workspace plus the director-only Review workspace.

The final minimum-at-150% state may use compact navigation, stacked panels, deliberate horizontal tool strips, drawers or internal scrolling. It must not discard controls or rely on offscreen page overflow.

## Preservation rules

1. Inventory and compare controls before and after changes; responsive CSS must not remove features.
2. Keep command IDs, handlers, shortcuts, automation IDs, persistence keys, provider payloads and saved-project schemas unchanged.
3. Use deliberate scroll ownership. The application shell remains bounded to the viewport; long page content or panes scroll inside their intended region.
4. A horizontally scrollable editor toolbar is acceptable when its scroll behavior is visible and keyboard-accessible. Clipping interactive controls inside `overflow: hidden` is not.
5. Preserve purposeful media-viewer, canvas, timeline, waveform and scope behavior while allowing surrounding panels to shrink, collapse or stack.
6. Dialog headers, close controls, primary actions, validation and error feedback remain reachable in the smallest supported state.
7. Audits are read-only and must not trigger providers, exports, payments, destructive actions or changes to real projects.

## Completion gate

P1-05 is complete only when:

- matching before/after captures exist for all live workspaces across the supported layout matrix and both themes;
- the repeatable responsive audit reports no unexplained document overflow, unreachable controls or controls clipped by non-scrollable containers;
- feature inventories prove that responsive changes did not remove or disconnect controls;
- representative menus, dialogs, alternate tabs/panels, populated fixtures and long/error states remain reachable;
- keyboard focus and scrolling work in the shell and major dense editors;
- the full automated suite, TypeScript/production build and Windows package pass; and
- the root changelog and priority index record the verified result.

## Verified result

- The final responsive audit passed **224 of 224 checks**: 27 artist workspaces across four viewport scenarios and two themes, plus the director-only Review workspace across the same matrix. It found **zero document-overflow failures, zero clipped controls and zero clipping containers**.
- The compact-state interaction audit passed **212 of 212 states** and inspected **20,144 interactive controls** across minimum-window and minimum-window-at-150% scenarios, Light and Dark themes, safe alternate workspace tabs and every Settings section.
- A separate keyboard/scroll audit passed **36 of 36 checks** across nine dense workspaces at the two compact viewport scenarios in both themes, confirming keyboard focus advances and required internal scroll owners can be operated.
- The feature-parity audit compared all **28 live workspaces** and found **zero Light/Dark control differences**. Responsive changes use bounded panes, internal scrolling, compact navigation and horizontally scrollable tool strips; no workspace feature, command or control was removed.
- Workspace changes now reset inherited shell/pane scroll positions, so opening another page cannot leave its header or primary actions above the visible viewport.
- Compact fixes cover the shared shell and Settings plus Team, Nodes, Edit, Cut, Color, Export, Set Design, Scene Map and other dense editor surfaces. Purposeful dark media viewers remain intact inside the selected Light or Dark application chrome.
- Verification passed TypeScript, the production build, and the full automated suite: **985 tests, 984 passed, zero failed, one intentional native OFX-host skip**.
- The Windows installer rebuilt successfully as version **3.2.0** (412,967,514 bytes; SHA-256 `DBCB3138E2B714290F7424832D73EA9E41C43070B28EBBBAAA7AE7407A6367C1`). The unpacked packaged application also passed a clean-profile startup smoke test and remained responsive. It is unsigned because no Windows signing certificate is configured.

## Evidence locations

- Baseline: `docs/ui-audit/results/p1-05-responsive/before/` and `docs/ui-audit/screenshots/p1-05-responsive/before/`.
- Final responsive results: `docs/ui-audit/results/p1-05-responsive/after-final/`.
- Final responsive captures: `docs/ui-audit/screenshots/p1-05-responsive/after-final/`.
- Interaction results: `docs/ui-audit/results/p1-05-responsive/interactions-final/interaction-verification.json`.
- Keyboard and scroll results: `docs/ui-audit/results/p1-05-responsive/keyboard-scroll-final/keyboard-scroll-verification.json`.
- Feature parity: `docs/ui-audit/results/p1-05-responsive/feature-parity-final/feature-parity.json`.
- Repeatable audit: `npm run audit:p1-05:responsive`.
- Repeatable compact interaction verification: `npm run verify:p1-05:interactions`.
- Repeatable keyboard/scroll verification: `npm run verify:p1-05:keyboard-scroll`.

The older standalone HTML layout proposal is design history only. It does not count as live-app completion evidence.
