# P1-03 Light and Dark design system

Status: **complete** as of 10 November 2026. The shared shell and every artist/director workspace now participate in the paired Light/Dark design system. Final evidence includes matched captures, control-parity inventories, desktop/compact/150%-zoom verification, packaged-app persistence, the full automated suite, production build and Windows package.

## Objective

Complete and unify the Studio's existing Light and Dark modes. P1-03 does not introduce a third theme and does not convert every workspace to white. The user's selected mode governs the shared shell and workspace chrome, while media-inspection surfaces may retain deliberate dark backgrounds where that improves visual judgement.

## Required outcomes

- Preserve the existing Light and Dark choices and their persisted compatibility.
- Define shared semantic tokens with complete values for both modes.
- Replace workspace-specific forced themes and hard-coded neutral colours that conflict with the selected mode.
- Make text, icons, inputs, borders, focus rings, selection, disabled controls, dialogs, menus, overlays, notifications, loading, success, warning and error states readable in both modes.
- Keep media viewers, scopes, timelines, waveforms, transparency grids and similar inspection surfaces deliberately dark where appropriate; theme their surrounding chrome and controls correctly.
- Preserve every existing feature, handler, shortcut, persistence key, provider setting, project field and IPC contract unless a separately approved functional change requires otherwise.
- Persist the selected mode across a packaged Electron close and reopen.

## Shared token roles

The implementation should converge on semantic roles instead of page-specific colour names:

- application, panel, elevated, inset and overlay surfaces;
- primary, secondary, muted, inverse and disabled text;
- subtle, standard and strong borders;
- primary and secondary actions;
- hover, pressed, selected and keyboard-focus states;
- success, warning, error, information and pending states;
- viewer chrome and viewer content backgrounds.

Existing visual identity may be retained through the values assigned to these roles. P1-03 is a consistency and readability program, not a brand replacement.

## Page-by-page workflow

1. Capture matching Light and Dark **before** states in the live Electron app.
2. Inventory every visible and source-discovered feature, including tabs, panels, menus, dialogs, popovers, compact layouts, empty/populated states, progress, errors and disabled controls.
3. Record hard-coded colours, workspace-local theme variables, contrast failures and components that ignore the selected mode.
4. Apply shared tokens without removing, hiding or disabling features.
5. Capture matching Light and Dark **after** states at the same dimensions, zoom, project fixture, selection and scroll position.
6. Verify keyboard focus, primary interactions, compact windows and high zoom in both modes.
7. Run relevant automated checks, production build and packaged Electron verification.
8. Record verified user-visible changes in the root `CHANGELOG.md` before marking the workspace complete.

## Initial implementation order

1. Shared shell: application root, sidebar, header, project menu, settings, common dialogs, notifications and theme persistence.
2. Representative mixed-surface pages: Microdrama and AI Assistant.
3. Dense editing pages: Timeline, Sound, Color, Composite, Trim and Export.
4. Creation and planning pages.
5. Collaboration, utilities and remaining pages.

Shared-component changes may cover several pages only when every affected page is named and receives matching regression checks.

## Completion gate

P1-03 is complete only when:

- every live workspace has a feature inventory and matching Light/Dark before-and-after evidence;
- every inventoried feature has a verified after location and behavior result;
- no workspace forces an independent theme over the user's selected mode;
- open menus, dialogs, overlays, tooltips and error states pass readability checks in both modes;
- purposeful dark inspection surfaces remain visually useful in both modes;
- theme selection survives packaged-app close and reopen;
- compact-window, scrolling, high-zoom and keyboard-focus checks pass;
- relevant automated tests and production/package gates pass; and
- no existing feature was removed without a separate explicit product decision.

## Completion evidence

- Final artist captures: `docs/ui-audit/screenshots/p1-03-workspaces/after-final/` (54 images: 27 available artist workspaces × 2 themes).
- Director-only Review captures: `docs/ui-audit/screenshots/p1-03-director/after-final/` (Light and Dark).
- Automated visual/layout report: `docs/ui-audit/results/p1-03-final/verification.json` — 168 checks, zero findings.
- Director visual/layout report: `docs/ui-audit/results/p1-03-director-final/verification.json` — 6 checks, zero findings.
- Feature-preservation reports: `docs/ui-audit/results/p1-03-feature-parity/feature-parity.json` and `docs/ui-audit/results/p1-03-director-feature-parity/feature-parity.json` — identical visible controls in Light and Dark for all available workspaces.
- Packaged persistence: `docs/ui-audit/screenshots/p1-03-packaged/` — Dark selected in the release app, retained after normal close/reopen, and reconfirmed in the final rebuilt package.
- Regression suite: 985 tests, 984 passed, 0 failed, 1 intentional native OFX-host skip.
- `npm run build` and `npm run electron:build` passed; the Windows unpacked app and NSIS installer were rebuilt. Code signing is not configured, so the generated binaries are unsigned.

## Scope boundaries

P1-03 may fix layout only where required to make the themed component usable. Broad responsive-layout work remains P1-05. English translation remains P1-04, although visible strings encountered during P1-03 should be recorded for that track. Assistant placement and project-specific conversations remain P1-06 and P1-07. These tracks may share screenshots and components, but their completion statuses remain separate.

## Authoritative supporting rules

- [Live Studio UI improvement plan](../docs/live-studio-ui-improvement-plan.md)
- [UI theme, Video and Assistant review plan](ui-theme-video-assistant-review-plan.md)
- [Overall project improvement priorities](overall-project-improvement-priorities.md)

