# P1-22 — Real NLE interchange verification

Status: **COMPLETE — all applicable gates passed**  
Started: 2026-11-12
Completed: 2026-11-12

## Completion rule

P1-22 is complete only when the source and final packaged Windows app produce structurally valid representative interchange files, the UI and Assistant/MCP report the same limits, save/reopen and responsive/theme gates pass, and imports are exercised in every supported target NLE actually installed on the QA machine. An unavailable NLE is recorded as unavailable; it is never reported as a passed live import.

## Initial audit

- Formats retained: FCPXML, OpenTimelineIO, Nuke script, Natron Python script, VFX handoff manifest, and OCIO/ACES manifest.
- The old FCPXML label claimed Premiere Pro compatibility without evidence. Premiere Pro does not use the exported FCPXML 1.10 dialect; the label and output note now identify Final Cut Pro and Resolve only.
- The old builders could silently flatten multi-track FCPXML and omit transitions, effects, speed changes, gain, blend modes, titles/subtitles, transforms, crop, opacity, Ken Burns, and sequence markers.
- Preflight now blocks known destructive/lossy FCPXML/OTIO cases and reports markers as an explicit warning.
- Windows uninstall inventory on 2026-11-12 found no Adobe Premiere Pro, DaVinci Resolve, Final Cut Pro, Kdenlive, Shotcut, or OpenTimelineIO application. Final Cut Pro cannot run on Windows.

## Target statement

| Format | Intended readers | Current verification |
| --- | --- | --- |
| FCPXML 1.10 | Final Cut Pro 10.6+; DaVinci Resolve 18+ | Automated generation/structure only; target import unavailable on this QA machine; not supported for Premiere Pro |
| OpenTimelineIO | OTIO 0.16+ readers; Resolve OTIO importer | Automated generation/structure only; target import unavailable on this QA machine |
| Nuke/Natron/VFX/OCIO files | Named specialist tools | Structure tests only; they are retained but are not evidence of NLE import |

## Format and path audit

| Format/path | Schema or contract | Mapping and relink behavior | Verified limit |
| --- | --- | --- | --- |
| Export UI direct download | Same builders as below | Reads current media, clips, tracks and delivery settings; requires `file://` or HTTP(S) sources | Browser download path covered by source UI and builder tests |
| Studio Connect/MCP `export_ai_interchange` | Same builders as UI; returns MIME, note and compatibility report | Writes to `<project>/exports/`; no provider call or credit use | Final packaged app wrote and reread FCPXML and OTIO |
| FCPXML | FCPXML 1.10 | One active track; frame-quantized offsets/source ranges; XML escaping; muted/solo filtering; relinkable source URL required | Final Cut Pro/Resolve target import unverified; Premiere unsupported |
| OpenTimelineIO | `Timeline.1`, `Stack.1`, `Track.1`, `Clip.2`, `Gap.1`, `ExternalReference.1`, `TimeRange.1`, `RationalTime.1` | Preserves non-overlapping video/audio tracks, gaps, trims, source/timeline metadata and external references | Target-reader/Resolve import unverified |
| VFX handoff manifest | `ai-video-production-editor.vfx-handoff.v1` | Includes clip/track media ranges, handles, delivery format and OCIO metadata | Specialist-tool handoff, not an NLE-import claim |
| Nuke script | Generated from validated VFX handoff v1 | Read nodes plus project/handle/OCIO notes | Nuke execution not available on this machine |
| Natron Python script | Generated from validated VFX handoff v1 | Project settings and Read nodes | Natron execution not available on this machine |
| OCIO/ACES manifest | `ai-video-production-editor.open-color-io-manifest.v1` | Records chosen config/profile and delivery colour metadata; does not need timeline clips | Colour metadata handoff, not an edit interchange |

## Gate ledger

| Gate | State | Evidence |
| --- | --- | --- |
| Inventory and claim audit | PASS | Source audit plus Windows uninstall inventory |
| Compatibility/loss preflight | PASS | `interchangeCompatibility.ts`; unsupported feature and overlap fixtures fail clearly instead of creating lossy files |
| Source structural fixtures | PASS | `npm run verify:p1-22:interchange`: 10 passed, 0 failed |
| Assistant/MCP parity | PASS | `export_ai_options` exposes corrected labels; `export_ai_interchange` returns targets, verification level, blockers, and warnings |
| Live source UI, Light/Dark/responsive/keyboard | PASS | `npm run verify:p1-22:ui`: 4 layouts, 0 failures; screenshots in `docs/ui-audit/screenshots/p1-22-interchange/` |
| Save/reopen and legacy state | PASS | Existing deserializer tests pass; settings commands now synchronously cross the persistence boundary; exact packaged restart retained filename and both formats |
| Full regression and production build | PASS | 1,073 passed, 0 failed, 1 intentional native-host skip; `npm run build` passed |
| Final packaged-app export/restart | PASS | 5 checks, 0 failures; executable SHA-256 `4a2cb8058fd7268db233800c476f827b72cbec9eb73267a3cefb608dbc0a6238` |
| Installed target NLE import | NOT AVAILABLE | No supported target NLE installed; do not claim a live import pass |

## Explicitly unsupported without baking

- FCPXML: more than one active timeline track or overlaps.
- OTIO: overlaps on one track.
- Both: transitions, effects/FX, speed changes, non-unity gain, non-normal blend modes, titles/subtitles, transforms/crop/opacity/Ken Burns, and sequence markers.

These cases fail or warn instead of silently producing a partial handoff. Existing formats and project data remain unchanged.

## Representative coverage

- Empty timeline: rejected clearly.
- Simple and trimmed timeline: frame ranges, gaps, source offsets, durations, asset references and XML escaping validated.
- Multi-track video/audio: preserved by OTIO; rejected by FCPXML until a lane-preserving exporter exists.
- Overlaps: rejected where the current serializer cannot preserve them.
- Transition, effects/FX, speed, gain, blend mode, title/subtitle and non-default transform states: rejected rather than omitted.
- Markers: reported as an explicit compatibility warning because this version does not serialize them.
- Muted tracks: omitted without causing a false multi-track blocker.
- Missing/preview-only media: rejected with a relinkable-source error.
- Unicode project/media paths and names: generated and validated in the packaged app.
- Legacy export state and default formats: retained and covered by deserialization/full-regression tests.

## Packaged evidence

The final unpacked Windows executable was rebuilt on 2026-11-12 and exercised through the live Studio Connect/MCP bridge. It wrote real `.fcpxml` and `.otio` files into an isolated Unicode-path QA project, returned compatibility metadata, passed structural checks, rendered correct English compatibility copy in Light and Dark at desktop/minimum/150%-effective sizes, and passed a close/relaunch persistence check. See `docs/ui-audit/results/p1-22-interchange/packaged/packaged-interchange.json`.

The first NSIS attempt exhausted the compiler's mmap path on its compressed 429 MB payload. A second installer-only build used store compression against the already verified unpacked payload and succeeded. Final installer: `release/AI Video Production Editor Setup 3.2.0.exe`, 413,550,086 bytes, SHA-256 `08747f53ab547b0050fff4e147525c0c02104ba171a09aedfd699a389fe65ac8`. Code signing remains intentionally unavailable in the current release configuration and is not claimed.

## Compatibility conclusion

P1-22 verifies truthful generation and structural interchange behavior, not universal NLE acceptance. Final Cut Pro is unavailable on Windows, and neither DaVinci Resolve nor Premiere Pro is installed on this QA machine. Therefore:

- Final Cut Pro and Resolve FCPXML import remain explicitly **unverified in the target application**.
- Resolve OTIO import remains explicitly **unverified in the target application**.
- Premiere Pro is explicitly **not a supported target** for the current FCPXML 1.10 exporter.
- No live-import pass is claimed for an unavailable application.
