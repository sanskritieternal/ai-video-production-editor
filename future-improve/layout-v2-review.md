# Layout V2 — same pattern, corrected fit

Open **`layout-same-pattern-v2.html`** in a browser. This is a separate, self-contained review artifact. It is not imported by the editor and does not change the working project.

## Your requested direction

Keep the current application's visual language, navigation, workspace structure and feature set. Propose only improvements to scrolling, screen sizing, content layout, panels/dialogs, status/actions and accessibility. Review the HTML before any integration.

The first preview remains available as `layout-review-preview.html`; V2 does not overwrite it.

## What stays in the same pattern

- Current light-theme colours: cream background, white panels, cyan actions and pale purple selections.
- Global workspace navigation and its Project/Create/Edit/Review/Deliver groups.
- Header pattern: breadcrumb, project state, history controls, interface modes and activity/account area.
- Vertical seven-stage project navigation, script and Story Bible arrangement.
- Local AI's left section navigation and its existing card order.
- Nodes library, canvas and inspector. Existing Run graph, Auto space, VEO jobs and mode controls remain represented. V2 adds no retry-selected, regenerate-selected or rewrite-selected feature.
- Import's Places/browser/properties/selection pattern and Export's settings/preview/queue order.
- Native dark tool surfaces for media and post-production workspaces, rather than recolouring every tool light.

## Layout-only corrections demonstrated

| Area | V2 treatment |
|---|---|
| Scrolling | Full-height frame; sidebar, content and long panels have deliberate scroll boundaries. |
| Screen sizing | Panes can shrink or stack in the same order; no secondary pane is silently removed. |
| Content layout | Fields wrap, long messages stay within panels, and card padding remains consistent. |
| Panels/dialogs | Settings keeps its section list on the left, Close stays accessible, and its footer is separate from body scrolling. |
| Status/actions | Status labels distinguish sample errors, ready states and simulated actions; important actions wrap instead of being clipped. |
| Accessibility | Visible keyboard focus, accessible names for icon buttons, native labels, keyboard dialog closing and a demo focus trap. This is not a claim of full WCAG compliance. |

At very narrow widths the production-stage navigation is placed above the work area but stays a vertical list inside a bounded scroll panel. This is responsive accommodation, not a replacement with new horizontal stage tabs. Editing panes keep their order and become vertically scrollable where necessary.

## How to compare

1. Select one of the 27 workspace entries.
2. Switch between **Current pattern**, **Corrected V2**, or **Side by side**.
3. Try widths of 1600, 1200, 920, 680 and 430 pixels, and a short 520-pixel height.
4. Explore tabs, production stages and Settings. All operation buttons are simulations.

The current-pattern view is a source/screenshot-informed structural reconstruction, not a live embed or pixel-exact clone. Both views use the same fictional sample content. Some tool tabs share representative content; the HTML does not reproduce every production control or underlying feature. Desktop details and provider behavior must be retested in the real app only after an approved implementation.

## Isolation and verification

- No production files are imported or modified by this preview.
- No API requests, credential storage, model downloads, project writes or real exports occur.
- Original production baseline hashes are checked by the artifact verification.
- JavaScript and representative rendering checks: see `layout-v2-verification.json`.
- Visual checks are recorded after the preview review, without claiming exhaustive coverage.

Rebuild V2 after editing its generator/overrides with `node future-improve/build-layout-v2.mjs`. Generated sources are `layout-v2-source.js` and `layout-v2-frame.css`. The final HTML includes everything it needs and can be opened directly without a server.

**Integration status: not applied. User comparison and approval required.**

## Recorded artifact checks

- Syntax and pure rendering checks pass for 182 representative view states across 27 workspace entries, seven production phases and Settings sections.
- An explicit rendering assertion confirms that the V2 Nodes view adds no retry-selected, regenerate-selected or rewrite-selected controls.
- Production-file hashes still match the restored baseline. No working-app files were changed for V2.
- Visual review in Chrome: desktop Local AI with the retained section column; narrow 430-pixel Local AI; 430 ? 520 Settings with its original left navigation, visible Close and footer action; Escape closes the demo dialog. After the final rebuild, desktop Script showed its full-width toolbar above the script and Story Bible; Nodes showed library/canvas/inspector with existing controls; Export retained the native dark settings/preview/queue pattern.
- These are artifact checks, not a claim of exhaustive production feature, accessibility or responsive testing.
