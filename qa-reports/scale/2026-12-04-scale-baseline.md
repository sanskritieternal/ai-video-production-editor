# Scale baseline: 100, 500, 1,000 and 5,000 shots

Measured 2026-12-04 on the editor with Electron 45.6.1, on a Linux container with software rendering (no GPU), so frame times are slower
than on a normal computer; the *growth* between sizes is what matters. Synthetic projects (`src/services/syntheticProject.ts`): every shot has
two prompts, scene numbering, picture versions, tracking and a media path, plus 12 references. No media files, no provider calls.

Seen live (in the running window) are the **window numbers**; the **Node numbers** are from `node scripts/bench-scale.mjs` and
`bench-2026-12-04.json`.

## Window (live): open, switch page, scroll, save

Before the fix (first run of `$S/live29.cjs`, the numbers were printed to the terminal; the run itself was not stored):

| Shots | Open until listed | Storyboard page | Filming page | DOM nodes (storyboard) | Scroll, median / worst frame | Save |
|---|---|---|---|---|---|---|
| 100 | 661 ms | 456 ms | 427 ms | 1,909 | 17 / 36 ms | 264 ms |
| 500 | 620 ms | 575 ms | 480 ms | 6,459 | 34 / 63 ms | 278 ms |
| 1,000 | 852 ms | 739 ms | 681 ms | 12,145 | **84 / 130 ms** | 442 ms |
| 5,000 | 2,289 ms | 2,298 ms | 2,198 ms | 57,645 | **410 / 715 ms** | 1,160 ms |

After the fix (`content-visibility: auto` on the shot tiles, `index.css`); stored in `live-2026-12-04-after-fix.json` (this run was 100, 1,000, 5,000):

| Shots | Open until listed | Storyboard page | Filming page | DOM nodes (storyboard) | Scroll, median / worst frame | Save |
|---|---|---|---|---|---|---|
| 1,000 | 588 ms | 554 ms | 494 ms | 12,145 | **25 / 46 ms** | 325 ms |
| 5,000 | 1,303 ms | 1,228 ms | 929 ms | 57,645 | **124 / 477 ms** | 671 ms |

(The 100-shot row of the second run is in the JSON file. Open and save times differ between runs by up to a factor of 1.5 on this machine; the
scroll numbers moved much more than that.)

## After windowing (2026-12-05, live)

The shot tile grids of the Storyboard and Filming pages now render only the rows in view (`WindowedGrid`, `src/services/gridWindow.ts`). The scroll height is unchanged (the empty rows are padding), so the scrollbar still means what it did.

| Shots | Tiles in the page | DOM nodes | Scroll height | Scroll, median / worst frame | Open until listed | Save |
|---|---|---|---|---|---|---|
| 100 (all rendered) | 100 | 1,909 | 22,274 px | 17 / 22 ms | 586 ms | 205 ms |
| 1,000 | 7 to 10 | 302 | 228,785 px | **17 / 21 ms** | 626 ms | 251 ms |
| 5,000 | 7 to 10 | 302 | 1,140,785 px | **17 / 21 ms** | 703 ms | 436 ms |

5,000 shots now scroll as smoothly as 100 (60 frames a second in the window, with software rendering). Scrolling 60 steps of 700 px at 5,000 shots showed 185 different tiles one after the other. Open and save time did not change with the windowing (they were already about a second). The numbers above replace the ones in "What the numbers say" for scrolling; the earlier tables stay as the record of the first two measurements.

## What the numbers say

* **Open and save are not the problem.** 1,000 shots open and save in under a second (`project.json` is 1.7 MB, 62 KB compressed for the
  history); 5,000 shots open in about 1.3 to 2.3 s and save in 0.7 to 1.2 s (8.7 MB).
* **Scrolling was.** The tile grids of the Storyboard and Filming pages put every shot in the page: about 12 DOM nodes per shot, 12,000 at
  1,000 shots. Scrolling at 1,000 shots ran at 12 frames a second (84 ms per frame). With `content-visibility: auto` the browser does not lay
  out or paint the tiles that are off screen: 25 ms per frame at 1,000 shots (40 frames a second on this machine). The DOM size is unchanged.
* **5,000 shots were usable but not smooth** (about 8 frames a second); the windowed tile grid fixed that (section above). The 22,000-line Project Hub file is still one file (L-19, the split part).
* The hover and selection ring of a tile is not cut off by the containment (checked in the running window, `live-tiles.png` in the session
  scratch folder, not kept in the repository).

## Node-side costs (per edit, save, check)

| Shots | project.json | Compressed | Serialise | Parse | Tracking | Continuity checks | Coverage review |
|---|---|---|---|---|---|---|---|
| 100 | 182 KB | 7 KB | 0.3 ms | 0.2 ms | 1.1 ms | 0.3 ms | 2.5 ms |
| 500 | 874 KB | 32 KB | 1.2 ms | 1.3 ms | 3.2 ms | 1.2 ms | 7.3 ms |
| 1,000 | 1,740 KB | 62 KB | 2.3 ms | 1.6 ms | 6.3 ms | 0.7 ms | 12.9 ms |
| 5,000 | 8,703 KB | 304 KB | 14.5 ms | 8.6 ms | 33.8 ms | 7.8 ms | 103.3 ms |

Everything grows about linearly. Nothing here needs work up to 5,000 shots.

## Budgets (set after the baseline)

`src/services/scaleBudget.test.ts` runs a 1,000-shot synthetic project and holds each of these to about ten times its measured time:
serialising < 50 ms, parsing < 50 ms, shot tracking < 150 ms, continuity checks < 100 ms, coverage review < 300 ms, `project.json` < 4 MB;
and the bulk queue accepts 1,500 rows in < 200 ms (the queue without a project is capped at 1,000 rows, with a project folder at 5,000).
The window numbers (open, save, scroll) are measured by hand with the script in this folder's history; they are not run by `npm test`.

## What was not measured

* Memory of the window: `performance.memory` reported the same rounded figure at every size, so no memory number is claimed.
* A project with real pictures and clips (thumbnails decoding while scrolling): the synthetic project has no media files.
* Windows and macOS.
* The Edit page timeline with thousands of clips (this measurement is about the Project Space pages).

## Memory (live, Windows 11, 2026-12-05)

`node scripts/measure-memory.mjs 100 1000 5000` (stored in `memory-2026-12-05.json`): a fresh start per size, synthetic project opened on the Storyboard page, page heap read after a forced garbage collection, and the working set of all editor processes. One run per size.

| Shots | project.json | Page heap, empty to open | All processes, empty to open |
|---|---|---|---|
| 100 | 0.2 MB | 17 to 21 MB | 649 to 716 MB |
| 1,000 | 1.7 MB | 17 to 25 MB | 667 to 698 MB |
| 5,000 | 8.5 MB | 17 to 41 MB | 655 to 754 MB |

The page heap grows by about 5 MB per 1,000 shots. The process total is dominated by Electron itself and moves by tens of MB between runs, so it does not show the growth reliably. No media files were in these projects.
