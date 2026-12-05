# Packaged check of 3.2.212 (Windows, 2026-12-05)

Built from `main` at `2084d20a` (PR 311, 312 and 313) with the version bump, on Windows 11.

## Package

| | |
|---|---|
| Installer | `release-3.2.212/AI Video Production Editor Setup 3.2.212.exe` (458,904,506 bytes, unsigned) |
| Installer SHA-256 | `acb8c03194f3283f42272704ad603b7523471fb5bbff85c267b7d00d7883138c` |
| `win-unpacked/resources/app.asar` SHA-256 | `9096172c7b428f769cd4a7813ad6202796e58ad1fd136f0f2cbb51f831a38714` |
| Files in `win-unpacked` | 482 |

## Checks on the source

- Typecheck, release-environment check and build passed.
- `npm test`: 4369 tests, 4366 passed, 3 skipped, 0 failed.
- An earlier run of the same release (before `main` gained PR 312 and 313) had one failure, a 5 s wall-clock limit while another build was loading the PC (APP-419).
- The public-release check's only hits are in old, git-ignored build folders inside this working copy.

## Smoke test of a copy of the packaged build: 13 of 13

Throw-away profile, a dummy key, no provider calls: starts as 3.2.212; the dummy key is stored encrypted; a project is saved; an export with a LUT and chroma key finishes without a warning and shows both; no page errors; closes normally; a restarted editor reopens the project, previews the LUT, plays to the end, still has the key; Settings opens as a page.

The first run of the script stopped after its 90 s wait: on a first start with a new profile the automation tools answered "Unknown tool" for a long while (71 s after the connection file in the passing run; 1 s on the second start). See APP-420.

## Not checked

- Running the installer.
- In the packaged copy: the fixes of this release (APP-411 and APP-412 were seen live in the built, unpackaged editor), and the VEO Studio online endpoints of PR 312 (unit-tested only, APP-415).
- A real provider call, macOS.
