# Windows live checks, 2026-12-05

Windows 11, branch `claude/gifted-edison-347a1m`, built editor with a throw-away profile. No provider calls, no real keys.

## Export (O-11 item 8)

Test clip: 3 s, red square on green. On the timeline: Chroma Key, an imported `.cube` LUT that swaps red and blue (strength 100), opacity keyframes 0.2 at 0 s to 1.0 at 2 s. Exported with FFmpeg (NVIDIA H.264) to 1920x1080 MP4 and pixels measured.

| Where | 0.02 s | 1.0 s | 2.5 s |
|---|---|---|---|
| Centre (red in the source) | 0,3,57 | 0,9,161 | 0,15,255 |
| Corner (green in the source) | 0,0,0 | 0,0,0 | 0,0,0 |

Chroma key, LUT and opacity keyframes: PASS.

## Managed keys confirmation (APP-365)

| Check | Result |
|---|---|
| Not yet running: switching off needs no dialog | PASS |
| Running: switching off opens "Turn off managed keys?" and the call waits | PASS |
| Editor closed with the dialog open: setting still on | PASS |
| Pressing "Turn it off" | not pressed; unit-tested only |

## Other

- `scripts/verify-on-machine.mjs`: all five checks PASS after the change.
- `npm test`: 4264 passed, 0 failed. Typecheck and build pass.
- `node scripts/check-public-release.mjs`: passed (O-06).
- Not checked: installer, playback, reopening a project, FCPXML or Premiere XML import (no Final Cut, Premiere or Resolve), macOS.

## Reopen, playback and history copies (later the same day)

| Check | Result |
|---|---|
| A restarted editor reopens the saved project with its clip, key, LUT and keyframes | PASS |
| Playback from 0 reaches the end of the 3 s clip | PASS (playhead sampled; smoothness and sound not judged) |
| Program monitor against the export, centre pixel at 0.02 / 1.0 / 2.5 s | 0,0,53 / 0,0,152 / 0,0,254 against 0,3,57 / 0,9,161 / 0,15,255: PASS after APP-369 and APP-370 (before: unkeyed, red) |
| Real **Import into this project** button makes a `before-import` copy | PASS |
| Real **Generate plan** and **Apply** buttons (no key, local planner) make a `before-agent` copy 2 min 41 s later | PASS (APP-367) |

The folder picker was answered by the test setting `STUDIO_TEST_PROJECT_FOLDER`.
