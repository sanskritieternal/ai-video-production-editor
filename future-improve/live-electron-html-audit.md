# Live Electron versus V5 HTML audit

Date: 7 November 2026. Scope: the running Electron development app and `layout-playful-review.html`. This report distinguishes what was directly observed in the live window from what was inferred from captured HTML and source. No generation, export, approval, deletion or provider action was started.

## Evidence and coverage

- Live Electron window: `AI Video Production Editor`, serving `http://localhost:5173/studio.html`. Inspected Project / Filming and its Assistant overlay, then Timeline, Sound, Export, Color, Composite and Moodboard. The active project had 34 media items and one selected timeline clip. A filming task was already running and a Studio Agent approval was pending when the audit began. No approval was granted and no generation/export control was pressed. **Navigating workspaces caused the app to report “Manual workspace switch detected. Studio Agent yielded control.”** The filming task remained listed as running in the final capture. The app returned to Project / Filming.
- HTML: 165 captured views across 30 pages, including five separate Design study views. The original 159 captured views and markup were verified preserved against V4. The HTML is a static, sandboxed review and does not perform editor operations.
- Source: workspace and language inventory across the editor, Electron-side messages, and the saved V5 language audit. Other workspaces were checked against captured/source structure, not directly opened in this live pass.

## Findings, ordered by impact

| Priority | Difference | Live evidence | HTML evidence / action for next review |
| --- | --- | --- | --- |
| High | Populated project states are missing from the preview. | Timeline shows one selected 8-second clip and 34 media items; Source and Program monitors, track controls and the media bin have real data. | Timeline has four captured views: default, Program, Source and Split. The preview shows an empty sequence and empty media bin. Add a read-only, source-derived populated Timeline capture with selected-clip inspector, waveform, source media and alternate panel modes. |
| High | Real task and queue states are not represented. | Project / Filming showed a running shot task and a pending Studio Agent approval. Export showed one completed and one failed queue item, including an error describing a missing input file. | HTML uses static project and export states; the separate Design study has fictional job cards. Capture queued, running, success, failure and approval UI from safe fixtures or live read-only states; keep them labelled as examples. |
| High | Assistant proposal differs materially from production. | Live Assistant is an overlay with a Quick Start Guide, memory, agent tabs, existing chat history and composer. | V5 adds a dedicated project/session page with provider/model and attachment demos. Those are proposals, not current Electron features. Preserve the existing overlay in comparison, and label each proposed feature clearly. The app still uses `assistant_messages_v2` for messages; project-scoped sessions have not been validated. |
| High | Mixed-language labels are present in the live editor. | Timeline has `Importieren`, `Bearbeiten`, `Exportieren`, `Quelle`, `Schnitt`, `Farbe`, `Fenster`, `Zurücksetzen` and many German tool descriptions. Sound, Export, Color and Composite also show German controls and status text. | The HTML reproduces many of these labels; its `lang="en"` document declaration does not translate them. The source language audit found likely German UI text in 13 of 30 captured workspaces. No French labels were found in captured editor views. Translate at source and rebuild captures; avoid a preview-only text substitution that would hide the app issue. |
| Low / unconfirmed | Live-window capture briefly appeared to show a large blank region below workspace content. | Later capture on Project / Filming showed the full workspace, so a persistent layout defect was **not** established. Scroll position or capture timing may explain the earlier frames. | V5 HTML fills its frame. Reproduce deliberately at a fixed window size before filing a live layout defect. |
| Medium | Real project-dependent feature availability is untested in HTML. | Color had a selected clip and grade node controls; Composite offered creation from actual project media; Sound showed real tracks, stem roles, loudness and mixdown controls. | HTML covers Color tabs and Sound views but has no equivalent populated media state. Add populated fixtures and capture disabled/enabled distinctions without running providers or renders. |

## Language findings

The landing site uses `src/i18n`, but the editor workspaces do not use its translation hook. German strings are hard-coded in `src/workspaces/edit-pro/ModeBar.tsx`, `proLayout.ts`, `src/workspaces/export-pro/ExportFields.tsx`, Sound, Color and other workspace components. Electron-side sound/export errors also contain German. See `language-audit.md` and `language-audit.json` for the 165-view static inventory. The inventory is a vocabulary scan and includes repeated views; it is not a count of distinct translation keys.

## What the preview does preserve

The 159 original V4 captures remain in V5 with unchanged captured markup and state patches. The later Assistant and Design study pages add six views. The Timeline feature loss observed here is **coverage loss in the review artifact**: controls and workflows exist in Electron/source but their populated and dynamic states are absent from the static HTML. No production feature was removed by this audit.

## Recommended review sequence

1. Add source-derived populated captures for Timeline, Export queue, Sound, Color, Composite and Project / Filming. Record the project state used and avoid personal media content in shareable artifacts.
2. Compare each live/captured state for visible controls, enabled/disabled behavior, scrolling and labels. Keep the existing and proposed Assistant designs side by side.
3. Introduce editor-wide English message keys, translate the hard-coded labels and runtime errors, then rebuild and repeat the 165-view language scan plus live spot checks.
4. Reproduce the brief blank-region observation at a fixed window size before deciding whether the live app has a viewport-sizing defect.

Limit: this pass directly inspected seven live areas plus the Assistant overlay. It did not exhaustively open every workspace or dialog in Electron, play media, validate provider output, or exercise destructive and costly actions. The HTML/source inventory covers the full captured suite but cannot prove live behavior in uncaptured states.
