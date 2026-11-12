# P1-12 — Scene Wall synchronization and grouping

Status: **Complete — 11 November 2026**

## Outcome

Scene Wall now has one authoritative mapping from screenplay boundaries to stable scene cards and storyboard shots. A 12-scene screenplay remains 12 active scenes even when it contains 190 storyboard shots. Extra AI or user-created cards are preserved in **Parked / Omitted** instead of being deleted or counted as screenplay scenes.

No existing Scene Wall control was removed. Reels, search, filtering, inspector editing, reference and shot links, VFX IDs, renumbering, custom cards, parking, drag ordering, and Storyboard navigation remain available.

## Authoritative mapping

- Explicit screenplay scene boundaries are authoritative; shot or beat counts never create additional screenplay scenes.
- Scene identity is based on the normalized source slugline plus its occurrence order, so duplicate headings remain distinct and stable.
- `sourceSlugline` retains source identity while an edited display slugline remains the user's text.
- A shot with an explicit valid `sceneNumber` links only to that scene. An invalid explicit association is reported as unmatched instead of silently redistributed.
- Legacy/default entries may use scene-number fallback during migration.
- Removed custom or AI-draft cards are parked with their reason and original reel; their edits, links, and reel history are retained.
- Unicode headings, uneven scene sizes, duplicate headings, insertions, and serialization are covered by regression tests.

## User-facing behavior

- The header shows active and parked counts and can filter **All**, **Active only**, or **Parked only**.
- Synchronization reports the linked scene/shot totals and calls out duplicates or unmatched shots truthfully.
- Cards can move by native drag/drop, the explicit **Move to reel** selector, or keyboard-accessible **Move earlier / Move later** controls.
- Nested card/reel drops stop propagation, so one gesture has one deterministic destination.
- Project-phase automation now waits for the requested page to be visibly active. A saved last-page preference can no longer make `project_open_phase` claim success while leaving the UI on Script.

## Verification evidence

The focused gate uses both synthetic edge cases and the existing production QA fixture at `F:\ai-video-production-editor-qa\pipeline-audit-2026-11-06`:

- 12 active screenplay scenes, 4 preserved parked cards, and 190 unique linked shots.
- Stable identity across insertion and duplicate headings.
- Unicode sluglines, uneven shot distribution, custom-card preservation, invalid-association reporting, deterministic move/park/restore, and JSON serialization.
- Exact packaged executable tested at 1440×900 Light and 900×620 Dark.
- Packaged UI checks cover filters, synchronization status, native drag events, reel movement, parking/restoring, keyboard controls, horizontal board scrolling, zero document overflow, Unicode editing, save, and reopen persistence.
- Full regression suite: 1,027 tests, 1,026 passed, 0 failed, and 1 intentional native-host skip.
- Screenshots: [packaged Scene Wall captures](../docs/ui-audit/screenshots/p1-12-scene-wall/packaged/).
- Machine-readable result: [packaged Scene Wall report](../docs/ui-audit/results/p1-12-scene-wall/packaged-scene-wall.json).

## Repeatable gates

```text
npm run verify:p1-12:scene-wall
npm run verify:p1-12:packaged
npm test
npm run build
npm run electron:build
```

P1-12 is complete only while all gates pass and the Windows package is rebuilt from the same source.
