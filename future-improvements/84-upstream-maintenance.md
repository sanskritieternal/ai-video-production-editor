# Plan 84: the two upstream maintenance commits

Status: done 2026-12-10 on branch claude/upstream-maintenance, one commit taken, one deliberately not taken; not released. Date: 2026-12-10.
Owner decisions are marked **Owner**.
Tracker: APP-707 (this group) and APP-719 (a problem found on the way).

## Problem

The original project had two small maintenance commits: (1) `aca14311` fixes four `npm audit` advisories that fail the desktop release workflow (`npm audit --audit-level=low`) by bumping Electron from 41 to 42 and overriding two Tailwind dependencies; (2) `830bc575` makes the burn-in delivery test skip when the FFmpeg build has no `drawtext` or `lut3d` filter (the Linux CI binary).

## What is known (Stage 0, 2026-12-10)

- **`aca14311` does not apply to us and would do harm.** This app is already on Electron 45.6.1 (package.json `^45.6.1`); upstream's bump goes to 42.x, which would be a downgrade across three major versions. The Tailwind overrides target advisories that `npm audit` no longer reports for this app. The commit is therefore **not taken**.
- **Today's audit is different.** `npm audit` on `main` reports 11 moderate advisories, all from build tooling under `electron-builder` (`@electron/asar`, `@electron/universal`, `app-builder-lib`, `dmg-builder`, `electron-builder`, `electron-builder-squirrel-windows`, `electron-winstaller`, `glob`, `minimatch`, `rimraf`, `temp`). The only fix npm offers is `electron-builder@25.1.0`, a breaking downgrade from 26.x. The release workflow runs `npm audit --audit-level=low`, so that step would fail today. This is a separate problem, tracked as APP-719 and O-205; it was not changed here.
- **`830bc575` is mostly already here.** Our `export-render.test.js` already skips the burn-in test when `drawtext` is missing (through `electron/test-support/ffmpeg-capabilities.js`). The one gap: the delivery test also applies a LUT, so it needs `lut3d` too. A new `noBurnIn` check (`drawtext` and `lut3d`) now guards that test only; the text-clip test still needs only `drawtext`.

## Owner decisions

- **Owner (open, O-205)**: what to do about the 11 moderate advisories in the electron-builder build tooling and the release workflow's `npm audit --audit-level=low` step. Options: (a) change the step to `--audit-level=high` (the advisories are in build-time tools, not shipped code); (b) add npm `overrides` for `glob`, `minimatch` and the rest and check a build; (c) wait for a patched `electron-builder` 26.x; (d) do nothing until the workflow can run at all (it is currently blocked by billing).

## Stages

| Stage | Status |
|---|---|
| 0 Confirm the facts | Done: Electron version, audit result and our own test helper read |
| 1 The test skip | Done: `electron/export-render.test.js`, 8 of 8 pass here (FFmpeg has both filters, so nothing is skipped) |
| 2 The dependency commit | Not taken, see above |
| 3 Check | `tsc` passes; full `npm test` 4902 passed, 0 failed, 4 skipped; the skip path itself could not be seen (this FFmpeg has both filters) |

## Not in this plan

Changing Electron, electron-builder or the release workflow.
