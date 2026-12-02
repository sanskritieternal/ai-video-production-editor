# Plan 65: upstream Edit pipeline, compare report (not built)

Status: report only, 2026-12-10. Nothing was merged or kept; the trial copy was removed. Tracker: APP-570.
Upstream commits: `01832df6`, `c3555d9a`, `cfd15035`, `574ec3ac`, `6c76675c` (all 2026-12-02).

## What upstream has, and what we already have

| Part | Upstream | Our app |
|---|---|---|
| Clip disable / enable (D) | `cfd15035`, `574ec3ac` | **Yes**, ported by hand (UP-021) |
| Speed ramps | `6c76675c`: curve over source time, presets, MCP `cut_speed_ramp` | **Yes, our own** (APP-190, `utils/speedRamp.ts`, `electron/speed-ramp.js`). A different design |
| Dropped-frame meter | part of `c3555d9a` | **Yes** (APP-351) |
| Playback resolution (full, 1/2, 1/4) | `c3555d9a` adds 1/8 and a separate pause resolution | Full, 1/2, 1/4 for playback only |
| **Render cache** and render bar over the ruler | `c3555d9a` | **No** |
| **Proxy switch**, "make proxies", Optimized Media | `c3555d9a` | **No** controls. We do make an MP4 proxy for `.mov`, `.mxf` and the like on drag-in |
| Playback MCP tools | `c3555d9a` | No |
| Proxies for path, MCP and library imports; transparency kept (VP9/WebM) | `01832df6` | **No**: drag-in only, and the MP4 proxy has no transparency, so a title in ProRes with alpha is not see-through in the preview |
| Preview rebuilds a clip when its file changes (proxy swap) | `01832df6` | To check while porting |
| Waveforms for every audio item, finer for long files | `01832df6` | Made for drag-in audio only |
| Sequence shapes 1.85:1 and 2.39:1; custom size typed as a ratio | `01832df6` | 2.35:1 and a custom ratio. 1.85 and 2.39 exist only as mask overlays |
| P for fullscreen, key changeable | `01832df6` | F11 only |

## What conflicts

Each commit was tried alone on today's `main`.

| Commit | What it is | Size | Conflicts | How hard |
|---|---|---|---|---|
| `01832df6` | Small items (proxies for path imports, waveforms, shapes, P) | 8 files | 3 places in `App.tsx` and `EditWorkspace.tsx` | Easy |
| `c3555d9a` | Render cache, proxy toggle, playback menu, MCP | 25 files, +3,362 | 14 places in 6 files, 9 of them in `PreviewPlayer.tsx` | **Hard** |
| `cfd15035` | Clip disable | 16 files | Already ours; only its render-cache pieces would be new | Nothing to take |
| `574ec3ac` | Muted disabled clip in mixdown | 2 files | Already ours | Nothing to take |
| `6c76675c` | Upstream's speed ramps | 22 files | 11 places | Do not take: it would replace our ramp design and break saved projects that use ours |

**Why the render cache is hard.** Upstream replaces its preview player with a new compositor (`playback/compositor.ts`, about 1,100 lines; its `PreviewPlayer.tsx` changes by 1,350 lines). Our preview player has since gained its own work (11 changes), among them custom LUT and chroma key preview matching the export, the Fade to White and directional transitions, and our speed ramp. Each of these would have to be re-made inside the new compositor and checked picture by picture.

## Effect of each choice

- **Small items only** (`01832df6`): transparent titles preview correctly, library and agent imports of professional formats stop showing black on upper tracks, plus waveforms, two sequence shapes and the P key. Low risk. About a day-sized change.
- **Render cache too**: heavy effect stacks play smoothly. Large job, high risk of the preview no longer matching the export, and it only works in the desktop app, so it cannot be proven in the browser preview.
- **Nothing**: no risk. The black-upper-track case for path imports stays.
- **Speed ramps from upstream**: not recommended in any case.

## How to resolve (proposed)

1. Port `01832df6`: path-import proxies with the alpha VP9 proxy in `ffmpeg-handler.js`, preview element rebuild on url change, waveforms for every audio item, the two shapes and ratio typing, the P key with the shortcuts sheet. Translate German strings.
2. Check export still uses the original file, never the proxy (APP-391).
3. Typecheck, full tests, a real-FFmpeg test for the alpha proxy, look at it in the desktop app.
4. Render cache: a separate plan later, only if heavy playback is a real problem on your machine.

## Open question for the owner

Take the small items only, or also plan the render cache?
