# Editor UI language audit

Originally checked 7 November 2026 against the V5 HTML capture and editor source. P1-04 implementation started on 10 November 2026; the historical results below remain the before inventory.

## Current verified result

P1-04 completed on 10 November 2026. The final current-app audit covers all 28 available workspaces in both Light and Dark: 54 artist-workspace checks plus two director-only Review checks. It found zero likely German and zero likely French strings in visible text, titles, placeholders or accessibility labels. The final captures and reports are stored under `docs/ui-audit/screenshots/p1-04-language/after-final*/` and `docs/ui-audit/results/p1-04-language/*final-verified/`.

The current renderer/Electron source audit reports zero confirmed non-English UI lines. Twenty-seven remaining candidates are reviewed exclusions for compatibility aliases, locale-specific output, multilingual input parsing, fixtures or detector false positives. The historical V5 results below are retained as the before inventory and therefore still contain German strings by design.

## Initial live baseline and first implementation slice

The new read-only live audit (`npm run audit:p1-04:language`) checks visible text, titles, accessibility labels and placeholders in the current Studio using isolated empty state in both Light and Dark. Its initial artist-role baseline covered 54 theme/workspace combinations and found 255 unique likely German strings across 13 visible workspaces. No confirmed French UI copy was found after correcting the detector so German umlauts are not misclassified as French.

The first bounded implementation slice translated the Edit workspace's shared mode bar, panel and workspace names, editor tools, monitor controls, timeline tooltips, layout/window controls and accessibility labels. The live default-state result fell from 61 likely German strings to zero in both Light and Dark. The corrected full audit after this slice reports 205 unique likely German strings in the remaining 12 affected artist workspaces and zero likely French strings. Evidence is stored in:

- `docs/ui-audit/results/p1-04-language/live-language-audit.json` and `docs/ui-audit/screenshots/p1-04-language/before/`;
- `docs/ui-audit/results/p1-04-language/edit-default-final/live-language-audit.json`;
- `docs/ui-audit/results/p1-04-language/current-after-edit-slice/live-language-audit.json`.

That initial Edit-only limitation was subsequently closed by the completed P1-04 full-source, fixture and live verification recorded in the [P1-04 final evidence](p1-04-english-studio-language.md).

## Findings

- The V5 capture has 30 pages and 165 views. Likely German UI text occurs in 13 workspaces: Composite, Timeline, Export, Images, Import, Photo, Color, Scene Map, Set Design, Sound, Trim, Upscale and Video. The heaviest visible groups are Export, Sound, Color and Timeline. Counts in `language-audit.json` repeat labels across captured views; they are not counts of distinct translations.
- No French UI labels were detected in the captured editor views. This does not prove every dynamic dialog or provider response is English.
- Examples include **Importieren / Bearbeiten / Exportieren** in the Timeline mode bar, **Quelle / Schnitt / Klassisch / Zurücksetzen** in its panels, and **Alle rendern / Bilder im Bereich / Ausgabe-LUT anwenden** in Export.
- The application has `src/i18n/en.ts`, `de.ts` and `fr.ts`, but `useTranslation` is used by the landing page, not the editor workspaces. The editor's German labels are hard-coded in components and supporting data. English is the fallback language in `src/i18n/index.ts`, but it does not translate hard-coded workspace text.
- Electron-side error and warning text also contains German, including sound mixdown and audio-only export errors in `electron/sound/mixdown.js` and `electron/ffmpeg-handler.js`. Those messages can surface during operations even when the captured screen is English.
- A source vocabulary scan found candidates in 143 non-test source files and 1,657 lines after excluding `src/i18n`. This is a triage list, not a confirmed count of visible UI strings: source lines may be tool descriptions, sample content, comments embedded in code, or text shown only in certain states.

## Scope and next implementation step

For a consistent English editor, translate the studio UI at the source with stable message keys, keeping behavior, panel IDs, commands, and saved project data unchanged. Start with the shared mode bar and Timeline/Export labels, then Sound, Color and Composite, followed by the remaining affected workspaces. Preserve German/French language support if the editor later exposes a language selector. Rebuild the HTML capture from the updated app and inspect populated, dialog and error states; the static V5 snapshot alone cannot validate those states.

Run `python future-improve/audit-ui-language.py` to refresh the historical HTML/source inventory in `language-audit.json`. Run `npm run audit:p1-04:language` while the development server is available to refresh the current live default-state audit. Both scanners match selected vocabularies and may miss other languages or phrases without those words.
## Update 2026-11-29 (APP-164)

The 10 November result above ("zero likely German") came from a fixed word list and from reading each workspace only as it opens. Texts such as "auf -23 LUFS normalisieren", "Mixdown als WAV" and "Stimmeinstellungen" passed it. The live audit now decides with `scripts/lib/language-detect.mjs` (German letters, a larger list of German interface words, common German function words and typical German word endings; tests in `scripts/lib/language-detect.test.mjs`) and by default also opens every collapsed section and clicks each unselected tab once (`P1_04_DEEP=0` reads only the page as it opens). It prints every flagged string, so a false positive is easy to see. A run over all 28 workspaces in Light and Dark found six German strings in the Edit, Export, Color, Media and Set Design pages (APP-166). It is still a heuristic: German written only with words that look English is not flagged, and it does not open dialogs or trigger busy texts.
Follow-up (APP-166): the audit now also reads the options of dropdowns and clicks inner tabs first, up to 60 tabs per workspace (`P1_04_MAX_TABS`). With that it found German in the Edit, Export, Color, Media, Set Design, Photo, Upscale and Sound pages. They were translated, and a run over all 28 workspaces in Light and Dark (54 checks, 824 tabs read) then found no German and no French. German in code the audit does not reach (menus, undo labels, Fusion and Effects) is APP-168.
Follow-up (APP-168): the audit now also reads what is below the window in a long panel (a settings column was read only as far as the window showed), and `P1_04_DUMP=1` writes every string it read into the report so a replaced text can be looked up (`P1_04_THEMES=light` reads one theme). The detector got about 125 more words and the "-ung" and "-iert" endings. A new script, `scripts/find-unknown-words.mjs` (`npm run audit:source-words`), lists the words of the source that occur in no English text (the READMEs of node_modules, the TypeScript declarations and the project documents are the English text), in string literals, template strings and JSX text; it found most of the roughly 300 German texts of APP-168, among them whole pages the fixed word list did not know (Export settings, Upscale, Sound commands, Fusion and Nuke). Words with an umlaut are better found with a search for `[äöüÄÖÜß]`, and a text that is German word order with English words ("Audio-Codec") needs a look at the live page: the audit run with `P1_04_DUMP=1` and a search of the dump for words such as `-Codec` finds them. German on purpose is listed in the APP-168 row of `tracker/APP.md`.
