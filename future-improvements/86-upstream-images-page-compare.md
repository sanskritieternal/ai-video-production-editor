# Plan 86: upstream Images page redesign, compare report (not built)

Status: owner chose "new parts only" on 2026-12-10; built on branch claude/upstream-images-parts (not merged, not released). Tracker: APP-708, owner O-207.
Upstream commits: `beb67257` (one-screen flow) and `69ec1157` (mini tiles). The second needs the first.

## What is new upstream

- **One screen, five steps**: model, prompt, references, format, Create. The old "Quick Flow", "Main Idea", "Quick Setup" and "Creative Engine / Output Size / Advanced" panels go away.
- **Model picker** (`imageGen/ImageModelPicker.tsx`): search, groups, reference limits and prices in the list.
- **Reference tray** (`imageGen/ReferenceTray.tsx`): drop, paste, upload, or pick from the media bin or project; thumbnails with remove. A text-to-image model switches to its edit variant when references are added (for example `seedream-v55-fal` to `-edit`).
- **Aspect ratio chips**: an unsupported ratio maps to the closest supported one and the page says so.
- **Cost** next to Create Image; Relight, Photoreal and Director under "More tools"; rare settings under "More options".
- **Failed jobs keep the provider error text.**
- **Mini tiles** (`PresetMiniTiles.tsx`): style, shot, lighting and camera/lens as four small tiles with a searchable picker.
- **MCP**: `add_reference` takes `mediaId`; new `switch_to_edit_variant`; `get_state` reports requested and effective ratio, a note and the cost.

## What conflicts

Our copy of the page changed in 26 commits since upstream branched; upstream rewrote the same JSX (about 830 lines). 8 conflict areas, the biggest ones whole panels.

| Area | Ours | Upstream | If we take upstream as is |
|---|---|---|---|
| Model list | `modelOptions` (registry, custom endpoints, show/hide switch, prices of hub models) | fixed `MODEL_OPTIONS` | Endpoint models and the show/hide choice disappear from the page |
| Film look | "Use the open project's film look" switch | none | Switch lost |
| Lenses | "My lenses" (save, remove), one camera and lens source (`data/cameraPictures`) | older `data/cameraData` | Saved lenses lost; two camera sources again (the audit just fixed this) |
| Size | image size gaps and 8K by upscale hand-off (plan 54) | none | Size options and the upscale offer lost |
| Prompt area | Prompt preview, negative prompt, moodboard, character picks | new main-flow block | Mostly kept, but moved |
| References | Reference images, characters, moodboard panel | tray | Tray is better; moodboard link must be re-added |
| MCP tools | current `image_gen_*` set | adds `mediaId`, `switch_to_edit_variant`, cost fields | Gain, if the tools file is merged (it is small) |

## Effect of each choice

- **Port everything by hand**: the page becomes one screen like upstream, and keeps our film look, My lenses, endpoint models and size/upscale. Cost: a large rewrite of a 5,600-line file, and our guide `PAGE_IMAGE_GEN.md`, the design checks (dark/light, 1600 and 1024 wide) and the UI audit must all be redone. Highest risk of a visible regression.
- **Take only the new parts** (picker, tray, tiles, helpers, MCP changes) and place them in our current layout: keeps every feature of ours and gets the better tray, ratio mapping, cost and error text. The page stays longer than one screen.
- **Take nothing**: no risk, no gain. Upstream's page drifts further from ours.
- **Not adding the MCP part** is the one thing with no real downside to adding: it is five lines and a test.

## How to resolve (proposed)

1. Add the helper files unchanged (`imageGenModelUtils`, `ImageModelPicker`, `ReferenceTray`, `PresetMiniTiles`) and their tests.
2. Feed the picker from our `modelOptions` (not the fixed list) so endpoint models and show/hide still work.
3. Replace our reference panel with the tray, keeping the moodboard and character picks.
4. Add ratio mapping, cost, and failed-job text. Keep film look, My lenses (from `cameraPictures`) and the size/upscale section.
5. Only after that, decide on the one-screen layout (moving Relight, Photoreal, Director under "More tools").
6. Update `PAGE_IMAGE_GEN.md`, run `node scripts/audit-ui-pages.mjs`, and look at it live.

## What was built (new parts only)

- Taken: ratio mapping with a note, failed-job error text, the searchable grouped model picker (fed from our model list, so endpoint models, show/hide and the status badges stay), the reference tray (moved under the prompt out of the advanced section, with pick-from-project/library and the edit-variant switch), MCP `mediaId` and `switch_to_edit_variant`, and `get_state` fields for the note and edit variant.
- Not taken: the one-screen layout, the model list as a fixed list, the old camera data, and the mini tiles (`PresetMiniTiles`); the cost already sits next to Create Image.
- Not taken: the one-screen layout, the fixed model list, the old camera data, and the mini tiles; the cost already sits next to Create Image.
- Colours in the new components were changed to our tokens.
