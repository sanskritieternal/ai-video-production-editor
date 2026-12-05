# 83 — The next five: results

Branch `claude/gifted-edison-347a1m`, 2026-12-04, after `82_OPTIONS_A_TO_E_RESULTS.md`. Same method: the real editor under a virtual display for live checks, no paid generation.

| # | What | Seen live | Tested | Tracker |
|---|---|---|---|---|
| 1 | Batches redo only out-of-date pictures and clips | Button 'Redo 1 out of date' shown in the Storyboard (not pressed: it would spend credits) | batch planning | APP-318 |
| 2 | Per-project Bulk queue and batch checkpoints (files in the project folder, 5,000 rows) | Two projects kept separate queues, files written, switching back restored the first | queue, files, checkpoint mirror (11) | APP-319 |
| 3 | Remaining live checks | Error panel; snapshot throttle; export with a disabled clip (pixel check on the real export) | — | follow-ups on APP-294/296/315/306 |
| 4 | Release 2: knowledge registry, conflict rules, composition and weather libraries, numeric lens fields, Director on the full library | Vocabulary, search, upsert with conflict warnings and stored fields through the tool server | registry (7), coverage doc (3), agent and Director tests | APP-323; APP-322, 324 pending |
| 5 | Release 6 export gaps: chroma key, custom LUT, opacity keyframes; EDL, SRT, VTT; relaxed FCPXML/OTIO preflight | EDL, SRT, VTT produced by the running app | real-ffmpeg render tests (5), EDL/subtitle (6), interchange | APP-320, 321 |

## Still not done or not seen (at the time of this note; most of it was done afterwards, see `84_FINAL_STATUS.md`)
- A spending limit stopping a real bulk run (needs a configured provider); a checkpoint written by a real batch and resumed elsewhere.
- Blend modes and halation/bloom in the export; AAF and Premiere XML; a fixed 24 fps timeline (E-014); no loudness target (E-006); no audio policy (E-023).
- Pickers for composition, weather, focal length and f-stop in the shot inspector (APP-324); the generator writing those fields (APP-322); costume and prop libraries; merging the two prompt compilers.
- Nothing was imported into Resolve, Premiere or Avid.

## Final numbers
Full run: 4,140 tests, 4,081 pass, 0 fail, 59 skipped; `tsc -p tsconfig.build.json` clean; tracker check clean.
