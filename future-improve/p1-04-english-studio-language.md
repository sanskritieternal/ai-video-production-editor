# P1-04 English as the primary Studio language

Status: **complete** as of 10 November 2026. English is now the default across the current Studio and Electron surfaces, with feature behavior and machine-facing values preserved.

## Objective

Make English the default user-facing language throughout the live Studio and Electron workflows without removing localization resources or changing behavior, command IDs, automation IDs, provider values, project data, media names, user-authored text, or provider output.

## Required coverage

Translate user-facing copy in:

- shared navigation, workspace names, page bars and mode selectors;
- buttons, tabs, menus, fields, placeholders, tooltips and accessibility names;
- empty, populated, loading, progress, success, warning, validation and error states;
- dialogs, popovers, notifications, confirmation prompts and keyboard-help text;
- Electron-originated errors and operational messages shown in the renderer;
- export, import, editing, sound, colour, compositing and set-design command descriptions surfaced in the UI.

Do not translate comments, internal identifiers, test fixture names, provider/model names, file paths, user-entered content, imported project content, media metadata, or raw provider responses.

## Preservation rules

1. Translation changes copy only. Existing handlers, shortcuts, panel IDs, command IDs, automation IDs, persistence keys, IPC channels and provider payload values remain stable.
2. German and French locale resources remain available for future localization; English becomes the Studio default rather than deleting other languages.
3. Saved enum values stay unchanged when they are machine-facing. Display labels may be mapped to English separately.
4. A workspace is not complete from a source scan alone. Default, populated, menu/dialog, validation, loading and error states must be checked where applicable.
5. No provider generation, export, payment, destructive project action or real-project mutation is allowed during language auditing.

## Execution order

1. Shared shell and shared post-production navigation.
2. Timeline/Edit and Export.
3. Sound, Color, Composite/Fusion and Trim.
4. Import, Photo, Upscale, Images/Video and Set/Scene design.
5. Remaining creation, collaboration and utility workspaces.
6. Electron-originated operational and error messages.

## Completion gate

P1-04 is complete only when:

- the current-source and live-DOM audits report no confirmed non-English Studio copy;
- every live workspace has matching before/after language evidence in Light and Dark;
- visible copy, titles, placeholders, accessibility labels, menus, dialogs and surfaced errors are English by default;
- populated and failure-state fixtures cover strings unavailable in empty/default screens;
- feature-parity and interaction checks confirm that translation did not hide, remove or disconnect controls;
- the full automated test suite, production build and Windows package build pass; and
- the root changelog and priority index record the verified result.

## Baseline evidence

- Historical HTML/source inventory: [language-audit.md](language-audit.md) and `language-audit.json`.
- Live UI rules and workspace workflow: [live-studio-ui-improvement-plan.md](../docs/live-studio-ui-improvement-plan.md).
- P1-03 final screenshots provide the initial current-app visual baseline under `docs/ui-audit/screenshots/p1-03-workspaces/after-final/` and `docs/ui-audit/screenshots/p1-03-director/after-final/`.
- The repeatable current-app language audit is `scripts/audit-p1-04-language.mjs`; its reports and captures belong under `docs/ui-audit/results/p1-04-language/` and `docs/ui-audit/screenshots/p1-04-language/`.

## Final verification evidence

- `docs/ui-audit/results/p1-04-language/full-final-verified/live-language-audit.json`: 27 artist workspaces × Light/Dark = 54 checks, with zero likely German and zero likely French strings in visible text, titles, placeholders and accessibility labels.
- `docs/ui-audit/results/p1-04-language/director-final-verified/live-language-audit.json`: the director-only Review workspace passes in both Light and Dark with zero likely German/French strings.
- `docs/ui-audit/screenshots/p1-04-language/after-final/` and `after-final-director/` contain 56 matching final captures. The P1-03 workspace captures provide the corresponding before baseline.
- The refreshed renderer/Electron source inventory reports zero confirmed non-English UI lines. Its 27 reviewed exclusions are intentional compatibility aliases, locale output, multilingual input parsers, fixtures or detector false positives; they are not default Studio copy.
- Hidden menus, dialogs, populated states, validation, loading, success, warning and error strings were covered through translated command metadata and focused/full-suite fixtures. `npm test` passes 984 of 985 tests with zero failures and one intentional native OFX-host skip.
- Light/Dark feature parity passes for all 28 workspaces with zero control-count differences, confirming that translation did not hide or disconnect controls.
- TypeScript validation and `npm run build` pass. The Windows unpacked app and NSIS installer were rebuilt as the final packaging gate; the installer remains unsigned because no signing certificate is configured.

The historical HTML inventory still reports German strings because it is deliberately retained as the before snapshot. It is not the current live application result.
