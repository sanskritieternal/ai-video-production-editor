# My lenses on the Make Image page

Priority: Useful
Size: Small (about one release, 3.2.144).
Status: Built and completed in 3.2.144 (APP-201): Make Image loads the saved lenses and shows the My lenses control; checked live in the installed 3.2.144 build, no image generated. Written 2026-12-01 from the source of `main` at 3.2.143.
Related: tracker APP-195 (My lenses on the storyboard, built 3.2.138, "Not done: My lenses on the Make Image page"), APP-201 (this plan), [40 Camera library: where to add](40-camera-library-where-to-add.md).

## What exists
- **Storyboard (Project Hub):** `ProjectHubWorkspace.tsx` loads the saved lenses (`loadCustomLenses`), merges them after the built-in ones (`mergedLensPresets`), and shows `MyLensesControl` ("+ Add my lens", "x Remove") next to the lens chips. A shot can store a custom lens id (`custom-lens-...`) in `lensPresetId`; the project keeps a copy of the lenses its shots use (`storyBible.customCamera`).
- **Make Image (`ImageGenerationWorkspace.tsx`):** uses the built-in `LENS_PRESETS` directly (lines 1060, 3127, 3208). The lens is chosen in `LensSelection.tsx`, which shows a Lens card and a picture grid in a modal, reading `LENS_PRESETS` itself. The chosen id goes into the prompt through `lensPreset.prompt`, into the history entry (`lensPresetId`, kept for the last 20 images), and into the agent tools (`options: ['auto', ...LENS_PRESETS ids]`).
- So a lens saved on the storyboard is not offered on Make Image, and a custom id restored from history on Make Image would not be found.

## Proposal
1. **One shared list.** Make Image loads the saved lenses the same way the storyboard does (`loadCustomLenses`, `mergedLensPresets`) and uses the merged list for the prompt, the agent-tool options, the lens list sent to the assistant and the history restore. When a custom lens is gone, a history entry falls back to "Auto" (the storyboard already does this).
2. **`LensSelection` takes the lens list as an optional prop** (default: the built-in list, so nothing else changes). Custom lenses have no picture, focal length or type, so the card and the modal tiles need a safe fallback: a plain lens icon (or the existing default lens picture), the label "My lens", and no focal-length number (a dash). Today `selectedLens.focalLength.replace(...)` would throw on a custom lens, so this guard is the main fix.
3. **My lenses control on the Make Image page**, under the Lens card: "+ Add my lens" and "x Remove". Reuse `MyLensesControl` as it is (name, prompt text, 40 and 160 character limits, no copy of a built-in name). After saving, the new lens is selected; after removing, "Auto" is selected.
4. **Keep the two pages in step.** Both read the same localStorage key (`custom_camera_lens_presets`). Saving on one page shows on the other when it is opened (a reload of the list on mount and on the window `storage` event is enough; no live sync is needed).
5. **No project copy for Make Image.** Make Image is not a project page, so it does not write `storyBible.customCamera`; only shots do.

## Files
- `src/components/LensSelection.tsx`: optional `lenses` prop, fallback picture and text for custom lenses, optional slot for the My lenses control.
- `src/workspaces/ImageGenerationWorkspace.tsx`: load and merge custom lenses; use the merged list in the three places above; pass it to `LensSelection`; restore from history with a fallback.
- `src/components/MyLensesControl.tsx`: no change expected.
- Tests: a pure test for "merged list and fallback" (the helper already exists in `customLenses.test.ts`); a render test of `LensSelection` with a custom lens (no throw, label shown, dash for the focal length); the history fallback.
- Tracker: APP-201, changelog, version 3.2.144.

## Questions for you
1. **Picture for a custom lens:** use the existing generic lens picture (recommended, nothing to make), or leave the tile without a picture?
2. **Where to put the control:** under the Lens card inside Framing and Camera Feel (recommended, same wording as the storyboard), or inside the lens modal?
3. **Make Image history:** keep the 20-entry history as it is, with a custom lens falling back to Auto when it was removed (recommended).

## How it would be checked
- Unit tests as above, the full suite and the type check.
- In the packaged build, in an isolated editor: save a lens on the storyboard, open Make Image and see it in the lens modal; add one on Make Image and see it on the storyboard; remove it; restore a history entry whose lens was removed. No image needs to be generated for this (the prompt text can be read from the page); an image would spend credits and is not needed.

## Not part of this plan
Custom camera bodies, My movements on Make Image (Make Image has no movement control), and pictures drawn for custom lenses.
