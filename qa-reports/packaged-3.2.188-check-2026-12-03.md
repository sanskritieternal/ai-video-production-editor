# Packaged check of 3.2.188, 2026-12-03

Tag `v3.2.188` (local, not pushed) on the release commit `21dc75a`, built from main `de68d39` (PR #258). Package: `F:\ai-video-production-editor-build-188\release-3.2.188\win-unpacked`, made with `npm run build && npx electron-builder --dir --config.directories.output=release-3.2.188` (unpacked build, no installer), `TEMP` and `TMP` on F: because C: had 1.8 GB free.

## The package

| What | Value |
|---|---|
| `app.asar` sha256 | `A89ECCBBF90586E741B8AA7FCF388C8C200B4225F20B95DE3D1374DEA37F1F1B`, 229,434,311 bytes |
| Entries in the asar | 13,000 (`isexe` 6, so the dependency tree is whole) |
| Files in `win-unpacked` | 482 (the 3.2.186 package had 477; the five new ones are the bundled Devanagari font, its licence and manifest entries in the promo and captions fonts folders) |
| Exe `ProductVersion` | 3.2.188.0 |
| Strings of the changes in the asar | `"version": "3.2.188"`, the `[3.2.188]` changelog section, "No camera shot", "Numbers the check reads", "Finished extras", "NotoSansDevanagari", "Image to prompt": all found |
| Fonts | `resources\fonts\promo\NotoSansDevanagari-Variable.ttf` and `resources\fonts\captions\NotoSansDevanagari-Variable.ttf` are present |

It contains the other session's `v3.2.187` (`b4c0d57`, Quick Scan follows Picture checks, which is an ancestor of the release commit) and everything merged after it: APP-263, APP-264, APP-262 and the 3.2.186 release notes.

## Tests before the build

- `npm test` on the exact tree that was built: 3,755 tests, 3,754 passed, 0 failed, 1 skipped (the same skip as before). Run in parallel with the build.
- `npx tsc -p tsconfig.build.json --noEmit` is the first step of `npm run build`; it passed.
- `npm run bake-looks --dry-run`: "Already built in: Cinematic Botanical Documentary", nothing to bake.

## The packaged app, run on a copy

A copy of `win-unpacked` made with `robocopy /MIR` into `F:\ai-video-build-temp\pkg188` (482 files, asar sha256 equal to the build), started with its own profile, its own connection file, `STUDIO_PACKAGED_TEST=1` and port 39545, with the Claude desktop app's variables removed; the real Claude Code route (signed in), no stand-in. Driven over the remote-debugging port. Stopped by its own pid afterwards; nothing from the copy was left running. The owner's editor was not touched.

10 of 10 checks passed (`pkg188.cjs`):

1. The packaged app answers `/health` with 675 tools.
2. The Analysis page has its four tabs.
3. The route line says "Pictures are read by Claude Code".
4. The packaged picture check refuses a cut-short PNG ("It could not be read (it is cut short)") and a GIF ("it is not a PNG, JPEG or WebP picture") before any request.
5. Two pictures (a JPEG and a WebP) got a prompt through the real Claude Code route (16 s).
6. The packaged ffmpeg reads the 15 s test clip.
7. The packaged cut finder finds the four shots (cuts at 4, 8 and 11 s).
8. All four shots were read by the real model in one request.
9. The title card (shot 3) has no size and no angle and its words ("GRAND OPENING") are read; the size menu says "No camera shot". This is the APP-261 fix of this release, in the package.
10. The three filmed shots keep a size and an angle.

Screenshots: [pkg188-image.png](packaged-3.2.188-check-2026-12-03/pkg188-image.png), [pkg188-breakdown.png](packaged-3.2.188-check-2026-12-03/pkg188-breakdown.png).

## Not checked

- A caption export with Hindi lines from the package (APP-262), and a computer with no Devanagari font.
- The Script Generator pages in the package (status line, YouTube limits, extras builder, the Publishing tab, step 7 with preset aliases): their strings are in the asar and each was seen live in a source build in its own pull request, but they were not opened in the packaged app.
- The promo templates in the package (the bundled font is in the folder; no export was run).
- The installer (`--dir` build only), a Mac or Linux build, listening to the Hindi voice.
- The QA copy was not touched, the tag and the branch were not pushed, no pull request was opened.

## What is not in the package

Anything merged into main after `de68d39`. Another session's `v3.2.187` package (built from `b4c0d57`) is a subset of this one in content.
