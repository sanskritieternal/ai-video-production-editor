# Film look: frozen locks, more than one effect, and reaching the standalone pages (APP-206)

Priority: Useful. Part A and B are small and clear; part C needs your decision.
Size: A small, B small, C small to medium.
Status: Built and completed (APP-206): parts A and B (frozen locked look, three optical layers) in 3.2.151, part C (an off-by-default switch on Make Image and Make Video) in 3.2.153; checked live in the packaged build. The paid picture test with stacked effects was left for the video-clip test of APP-150. Written 2026-12-01 from the source of `main` at 3.2.148 and the reference-file report ([E-film-visual-styles.md](../qa-reports/reference-coverage/E-film-visual-styles.md), gaps 1 to 3).
Related: [32 Film look layer](32-film-look-layer.md) (built in 3.2.125), tracker APP-121, APP-150, APP-206.

## What exists (`src/services/filmLook.ts`)
- Settings: a primary look, an optional secondary look, layers (at most one per type), an intensity (0 to 100) and a `locked` flag.
- `buildFilmLookPrompt` builds the prompt text from the built-in table every time it is called.
- It is used by the Project hub (`ProjectHubWorkspace.tsx` lines 5418 to 5433: the project style), the Film look panel and two agent tools. The standalone Make Image page (`ImageGenerationWorkspace.tsx`) and Make Video page build their own style text and do not read the project's film look.

## Part A. A locked look should be frozen
**Problem:** `locked` stores only ids and the strength. If a later version of the app edits a look's wording or its "avoid" list, a locked project changes silently. The reference file says updating a preset must never change a locked project.
**Proposal:** when the user locks, store the finished film look text and the app version in the project (`lockedPrompt`, `lockedVersion`). While locked, the prompt uses that stored text. The panel says "The library has changed since you locked this look" when the built text for the same ids now differs, with a "Refresh from library" button. Unlock behaves as today. Old projects: locked ones get the text stored the first time they are opened (no visible change).
**Files:** `filmLook.ts` (+ test), the project type, `FilmLookPanel.tsx` (the message and the button), the project package (two new optional fields).

## Part B. More than one optical effect
**Problem:** `normalizeFilmLook` keeps one layer per type. Asking for Bloom, Halation, Vignette, Fine Grain and Heavy Grain keeps only Bloom and Fine Grain; a second optical tile replaces the first without a message. The reference file treats effects as independent and its own typical stack is halation plus light leak plus vignette.
**Proposal:** allow up to **three optical layers**, keep one entry for every other type, keep the existing clash table, change the panel note "One at a time", and add a test. The five-layer cap stays.
**Files:** `filmLook.ts`, `FilmLookPanel.tsx`, tests.

## Part C. The standalone Make Image and Make Video pages
**Problem:** a film look chosen in a project does not reach the standalone pages. A picture made there looks different from the project's pictures. Also unchecked: whether the film look text survives the continuity refinement calls in the hub (they are given the selected style, not the film look).
**Proposal (smallest useful):** on the standalone pages, a switch "Use the open project's film look" (off by default). When on and a project is open, its film look text is added to the style line, like the hub does. The refinement-survival question is checked by reading the text sent in one real draft-then-refine run (a credit-spending test, only with your OK).

## Questions for you
1. **Part A:** build as described (recommended)?
2. **Part B:** three optical layers (recommended) or another number?
3. **Part C:** do you want the switch on the standalone pages, and should it be off by default (recommended)?
4. **Part C test:** may I run one real draft-then-refine test with a picture model to see whether the film look text survives refinement? It spends picture credits.
5. **Order:** A and B together as one release first, then C (recommended)?

## How it would be checked
Unit tests (frozen text stays when the table changes; the message appears when it differs; three optical layers, a fourth replaces the oldest; clash table still works). In the packaged build, in an isolated editor: lock a look, change the built-in text in a test build, open the project and see the old text still in the prompt; pick three effects. Part C: read the prompt text on the standalone page with the switch on and off (no generation).

## Not part of this plan
Per-shot override, scene adaptation and the video-clip test (APP-150, a plan of its own); "My film looks" (saved custom looks); about ten new named looks; the sacred family; rendering the 30 complete looks for picture tiles.

## Decisions (your answers, 2026-12-01)
1. Part A (frozen locked look): build.
2. Part B: three optical layers.
3. Part C: a switch on the standalone pages, off by default.
4. The paid picture test: not yet; run it later with the video-clip test for APP-150.
Build order: parts A and B as one release after plan 43, then part C, then plan 44.
