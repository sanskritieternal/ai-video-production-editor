# Plan 90: upstream Photo editor, compare report (not built)

Status: report only, 2026-12-10. Nothing was merged or kept; the trial copy was removed. Tracker: APP-715 (core) and APP-716 (generative fill).
Upstream commits, in order: core `40169034 3b8db7b8 fdcbd6c3 a29f2691 622c46d7 dd358601 8cac85eb`; fill `c2a82ee3 a37d20a7 6b9349cc ae3ba84c dddbadf2`.

## What upstream has, and what we already have

| Part | Upstream | Our Photo page |
|---|---|---|
| Magic wand, selection grow and invert | `fdcbd6c3` | **Yes**, partly ported (UP-011) |
| Clone stamp from all layers, aligned | `dd358601` | **Yes** (UP-015) |
| Documents kept when you leave the page | `622c46d7` | **Yes**, our own way (UP-014) |
| Selection brush (paint the selection) | `40169034` | No |
| Click an object to select it (SAM 3, paid per click) | `fdcbd6c3`, `8cac85eb` | No. Our "Select subject" picks the whole subject |
| Generative fill models | `40169034`: 14, with real masks | 4 (Nano Banana Pro, Nano Banana 2, FLUX 2 Pro, Z-Turbo) |
| Reference pictures in a fill | `c2a82ee3`, `ae3ba84c` | No |
| Non-destructive fill with editable layer masks | `6b9349cc`, `dddbadf2` | No layer masks at all |
| A fill result reaches its document after a tab or page switch | `a37d20a7` | To check; this may be a real bug here too |
| Shot-Matcher (grade a photo like a reference frame, free and local) | `a29f2691` | No |
| Copilot (talks, listens, runs edits) | `40169034`, `3b8db7b8` | No. We have AI Tools and MCP |
| Agent selection tools | `fdcbd6c3` | Part |

## What conflicts

Commits were applied one after another on today's `main` (later ones build on earlier ones). The counts are approximate, because each conflict was settled automatically to reach the next commit.

| Commit | Conflicts | Note |
|---|---|---|
| `40169034` brush, models, SAM, Copilot | 15 places in 5 files, 8 in `PhotoWorkspace.tsx` | The hard one: one commit holds four features |
| `fdcbd6c3` selection tools | 6 places, `selectionOps.ts` added on both sides | Merge with our wand work; upstream also bumps the version and packages: not taken |
| `dd358601` clone stamp | 2 | Already ours; skip |
| `8cac85eb` SAM click tool | 2 | Small |
| `c2a82ee3` references | 2 | Needs the model list from `40169034` |
| `6b9349cc` layer masks | 2 | Large feature, few conflicts |
| `3b8db7b8`, `a29f2691`, `622c46d7`, `a37d20a7`, `ae3ba84c`, `dddbadf2` | 0 | Apply cleanly after the ones before |

Upstream's Photo page is **German**: menus, panels and messages. Every new string needs translating.

## Hidden dependencies

- **Models we do not have**: FLUX Pro Fill, FLUX Kontext inpaint, Qwen inpaint, Bria Eraser, GPT Image 2.5 and 2.6 as fill models, Seedream 5.5. They need new service calls and price entries; Seedream 5.5 belongs to the models group.
- **SAM 3** is a new fal service call; each click costs about half a cent.
- Fill results must be masked to the selection by us for models without a real mask.
- Paid calls should go through our spending limit; upstream has no such gate.

## Effect of each choice

- **Layer masks and the fill fixes** (`6b9349cc`, `dddbadf2`, `a37d20a7`): a fill can be adjusted or painted back later, and is not lost on a tab switch. Free to use, no new provider. Highest value for the risk.
- **Shot-Matcher** (`a29f2691`): free, local, self-contained, no conflicts of its own.
- **Selection brush**: small and useful, but sits inside the big commit, so it is taken out by hand.
- **More fill models and references**: better fills; most work, needs keys to prove each model.
- **SAM 3 click select**: nice, paid, needs a key.
- **Copilot**: large, and overlaps our AI Tools assistant. Not recommended.
- **Nothing**: no risk; Photo stays as it is.

## How to resolve (proposed)

1. Layer masks, then the two fill fixes.
2. Shot-Matcher.
3. Selection brush, lifted out of `40169034`.
4. Later, if wanted: fill models and references (with the models group), then SAM 3.
5. Leave the Copilot.

Each step: translate, typecheck, tests, look at it live, update `PAGE_PHOTO.md`.

## Open question for the owner

Take steps 1 to 3 (masks, Shot-Matcher, selection brush), or also the fill models and SAM 3?
