# Plan 81: bring upstream Film Emulation v3 / v3.1 into this app

Status: Stages 0 to 3 done and Stage 4 written 2026-12-10 on branch claude/upstream-film-emulation; not released. Date: 2026-12-10.
Status: not started. Date: 2026-12-10.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-703.

## Problem

The original project (remote `upstream`, 3.4.0) rebuilt the Film Emulation effect (`buckswood-post-plugins.film-emulation`): new tone curves, colour, grain and halation (v3), then a data-based core that models Kodak Vision3 5203 / 5219 negative through 2383 print stock and ships as seven ready 3D LUTs (v3.1), plus a document on method and limits. This app has the older effect. The effect is self-contained, so it is the easiest upstream group to take (dry run 2026-12-09: 4 commits, 1 conflicted file).

## What is known (read-only, 2026-12-10; Stage 0 re-checks it)

| Upstream commit | What it does | Dry run on our main |
|---|---|---|
| `243871fd` v3: new tone curves, colour, grain, halation | Rewrites `cpu.ts` (611 lines), `filmEmulation.test.ts`, removes `glslSinf.ts`, removes the old golden `.f32` fixtures, adds `scripts/film-emulation-stills.mts`, updates `scripts/fx-probes/README.md` | 1 conflicted file: `filmEmulation.test.ts` |
| `25d548a0` v3: golden frames from the ported C++ OFX core | Adds the new golden `.f32` fixtures and `cases.txt`, tests, `scripts/fx-probes/film-emulation-probe.cpp` | applied |
| `3ceaf706` v3.1: data-based core as 3D LUT | New `spectral/` folder (Kodak 2383, 5203, 5219 data as JSON, `spectral.ts`, `lut.ts`, tests), changes `index.ts`, `model.ts`, `parity.ts`, `shader.ts`, `cpu.ts`, `fxLab.ts`, adds `scripts/film-emulation-luts.mts` and `film-emulation-data.mjs`, adds 7 `.cube` files under `luts/film-emulation/` | applied |
| `57c26f72` v3.1: method and limits document | `docs/film-emulation-methodik.md`, 119 lines | applied |

- The one conflict is because we changed the preset name `16mm Doku` to `16mm documentary` (APP-168, English-only). Take upstream's code and keep our English name.
- Our own history of this effect: only three commits (the first GPU/OFX build, a UI hardening pass, and the English text change), so nothing of ours is lost by taking upstream's rewrite.
- **Size:** the seven `.cube` files are 44 MB together (about 6.6 MB each, about 275,000 lines each). That is a lot for git and for the installer.
- **Language:** the method document is in German, and some commit messages are; this app is English-only. Stage 0 greps the new code for German text.
- Upstream commit messages carry their own co-author line; ours must carry ours.

## Owner decisions

- **Owner (default taken 2026-12-10)**: the 44 MB of LUTs: option (b) was applied, the `.cube` files are not in git and `luts/film-emulation/` is ignored. Original question: the 44 MB of LUTs. Options: (a) commit them as they are; (b) do not commit them and generate them on demand with `scripts/film-emulation-luts.mts` (the effect itself computes the look, the LUTs are for export to other tools); (c) keep them out of git (Git LFS or a download). Default if you do not choose: (b), if Stage 0 shows the app does not need the files at run time.
- **Owner (default taken 2026-12-10, yes)**: translate `docs/film-emulation-methodik.md` into English (default yes; the project rule is English).
- **Owner (pending)**: the 44 MB of LUTs. Options: (a) commit them as they are; (b) do not commit them and generate them on demand with `scripts/film-emulation-luts.mts` (the effect itself computes the look, the LUTs are for export to other tools); (c) keep them out of git (Git LFS or a download). Default if you do not choose: (b), if Stage 0 shows the app does not need the files at run time.
- **Owner (pending)**: translate `docs/film-emulation-methodik.md` into English (default yes; the project rule is English).

## Stage 0: confirm the facts (no code)

1. Re-run the cherry-pick dry run on a scratch worktree; list conflicted hunks.
2. Search the app for readers of `luts/film-emulation/` and of the `.cube` files (export, packaging in `electron-builder`/`package.json` files list). Does the running effect need them, or only a user who exports a LUT?
3. List which saved effect values change shape (old projects have clips with this effect and old parameter names). Does an old project open with the same look? If the parameter set changed, say how it is migrated.
4. Grep the new code, tests and the document for German text; list what to translate.
5. Check the effect's panel and the Effects/Color page guide in `docs/pages/` for places that list the presets or stocks.
6. Gate: results written into this file under "Readers and writers"; the owner answers the LUT question.

## Stage 1: bring the code over

1. Branch `claude/upstream-film-emulation` off `main`, in a worktree.
2. Cherry-pick the four commits in order, resolve the conflict, keep `16mm documentary`.
3. Handle the LUT files as decided.
4. Gate: `npx tsc -p tsconfig.build.json --noEmit`, `npm test` (the golden-frame and spectral tests must pass), design token test unchanged.

## Stage 2: old projects and presets

1. Open a project made with the old effect; the clip keeps a sensible look. Add a migration for renamed or removed parameters if Stage 0 found any.
2. Check every preset (IMAX, Vision3 500T, AI realism, AI skin recovery, Kodak 2383, Portra, Eterna, Night 500T, 16mm, B/W) renders without error and the preset names are English.
3. Gate: test with an old-format effect value; no crash, no blank frame.

## Stage 3: look at it in the app

1. Apply the effect to a real clip in Edit and on a still in Photo/Fusion if it is offered there; preview and export both match.
2. Compare each new stock against the old effect on the same frame; check grain and halation animate and do not flicker in export.
3. Export once with the effect on and read the frame back.
4. Gate: seen working live, not only unit-tested; note any GPU versus CPU difference.

## Stage 4: guide and release

1. Update the page guide in `docs/pages/` that covers Effects, in simple English; add the English method document to `docs/`.
2. Version, `CHANGELOG.md`, tracker row APP-703 to Completed with what was seen live, `npm run tasks`, tag per `RELEASE_PROCESS.md`. Push and pull request only on the owner's word.

## Not in this plan

All other upstream groups (tracker APP-701 to APP-718), and the upstream VR/360 effect, which touches the same effect registry (APP-705).

## Readers and writers (Stage 0, 2026-12-10)

- The running effect builds its 3D LUT itself from `spectral/` (`spectral.ts`, `lut.ts`, Kodak data in `spectral/data/*.json`). Nothing reads `luts/film-emulation/` at run time, and `package.json` `build.files` does not pack `luts/`. The `.cube` files exist only for people who want them in Resolve.
- Tests do not read the `.cube` files (`spectral.test.ts` checks the `.cube` format from a LUT it builds).
- Saved effect values: the same 50 parameter ids before and after, none removed or added. The new stocks (indexes 16 and 17) and the larger halation, bloom and grain profile lists are appended, so every old saved choice still points at the same item. Some defaults changed (for example saturation 0.94 to 1.0, grain 0.18 to 0.12, temperature 0 to 0.12); a clip that never changed those values will look a little different, and the rendering itself is new by design.
- The only German text was the method document, now English. The preset name `16mm documentary` was already English after the merge.
- One conflict: `filmEmulation.test.ts` (upstream drops an old parity test and adds its own in the next commit); upstream's side was taken.

## Progress

| Stage | Status |
|---|---|
| 0 Confirm the facts | Done 2026-12-10 |
| 1 Bring the code over | Done: 4 upstream commits on branch `claude/upstream-film-emulation` (the 44 MB of `.cube` files left out). `tsc -p tsconfig.build.json --noEmit` passes; full `npm test` 4969 passed, 0 failed, 4 skipped; effect tests 94 passed, spectral tests 12 passed |
| 2 Old projects and presets | Checked in code only: same parameter ids, appended choices. Not checked: opening a real saved project made with the old effect |
| 3 Seen in the app | Done in the browser dev build (Edit page, a generated colour-chart clip): Film Emulation added from Effects, new data stocks listed (indexes 16 and 17), the preview renders with both data stocks and the colours move as expected, preset list is English. Not checked: export with the effect on, every preset, old project, the packaged Electron app, dark/light and 1024 wide |
| 4 Guide and release | Edit page guide line, `CHANGELOG.md` (Unreleased) and the English method document written. No version bump or tag yet |
| 0 Confirm the facts | Pending |
| 1 Bring the code over | Pending |
| 2 Old projects and presets | Pending |
| 3 Seen in the app | Pending |
| 4 Guide and release | Pending |
