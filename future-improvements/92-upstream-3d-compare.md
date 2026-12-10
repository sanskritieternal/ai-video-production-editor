# Plan 92: upstream 3D and Set Design, compare report (not built)

Status: report only, 2026-12-10. Nothing was merged or kept; the trial copy was removed. Tracker: APP-718.
Upstream commits: `fe3b4514` (builder and 3D libraries), `096000a9` (3D Previs), `8c2ee6cc` (animation and MAGI-2). About 12,000 lines in all.

## What upstream has, and what we already have

We have the Set Design page (add, move, rotate and scale objects, cameras, lights, a classic camera path, Sketchfab search, Blender script export) and our `setdesign_*` agent tools.

| Part | What it does | Do we have it? |
|---|---|---|
| **Scene builder for agents** (`fe3b4514`) | Groups and parents, materials with texture maps, many steps as one undo, spatial checks (what touches, what a camera sees), rooms with doors and windows, arrays, stairs, furniture shapes | No |
| **Free 3D libraries** (`fe3b4514`) | Poly Haven and ambientCG (no key), Sketchfab (token), Smithsonian (free key). Files are saved into the project with licence and author | Sketchfab only |
| **3D Previs** (`096000a9`), a new page | Builds an animated 3D scene from the storyboard: a mannequin per character, a camera per shot, renders frames back to the storyboard, records an animatic, accepts Mixamo animations | No |
| **Animation** (`8c2ee6cc`) | Timeline, dope sheet and graph editor for objects, cameras and lights; saved with the project | No |
| **MAGI-2 video** (`8c2ee6cc`) | A new video model (Sand AI or WaveSpeed), about $0.08 per second | No |

## What conflicts

Each commit was applied after the one before it on today's `main`. This is far less than the first estimate: the new work is mostly new files.

| Commit | Conflicts | Note |
|---|---|---|
| `fe3b4514` | 19 places in 13 files | The real work: it changes the scene model, commands, outliner and viewport that we also use |
| `096000a9` | 1 place (`projectService.ts`) | Almost clean: a new folder and page |
| `8c2ee6cc` | 9 places in 6 files | The animation part is new files; MAGI-2 touches the video pages and the key settings |

Upstream's Set Design is **German** (menus, hints, panels). Translating it is a large share of the job.

## Hidden costs and risks

- **Scene format changes** (parents, materials, animation). Projects saved before must open unchanged; this needs a test with a saved set.
- **Library downloads** come through a new desktop-app download path (`electron/library-download.js`). It fetches files from the internet into your project, so it needs a safety review (allowed sites, file size, zip unpacking) before it ships.
- **Previs** needs a new sidebar page: page guide, interface modes and the design checks.
- **MAGI-2** is a new paid provider; it belongs with the models and providers group and our spending limit.
- Much of this can only be proven in the desktop app.

## Effect of each choice

- **3D Previs only** (`096000a9`): the most useful to a filmmaker (storyboard to moving 3D with a camera per shot), almost no conflicts, about 1,750 lines. It builds its own scenes, so it does not need the builder or the libraries.
- **Free 3D libraries** (part of `fe3b4514`): real models and sky lighting in your sets. Needs the safety review above.
- **Agent scene builder** (the rest of `fe3b4514`): lets an agent build a furnished room. Largest change to code we already use.
- **Animation editor** (part of `8c2ee6cc`): keyframe animation like a 3D program. Large, and depends on the builder's scene changes.
- **Nothing**: no risk.

## How to resolve (proposed)

1. **3D Previs** first, as its own page.
2. Then the 3D libraries, after the download safety review.
3. Builder and animation later, only if you work in 3D often.
4. MAGI-2 with the models group.

## Open question for the owner

3D Previs only, Previs and the libraries, or all of it?
