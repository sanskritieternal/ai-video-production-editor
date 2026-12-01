# Urdu captions in the packaged app (3.2.149)

Date: 2026-12-01. Build: packaged 3.2.149 (`release-3.2.149\win-unpacked`, tag `v3.2.149` on `cb7e32a`, built by another session), run from its build folder in an isolated profile (`STUDIO_USER_DATA_DIR`), never from the QA copy. Script: `F:\ai-video-qa-reel\qa6.cjs` (CDP).

This closes the item the 3.2.149 changelog lists as not checked: "a caption export from the packaged app".

Real: the packaged exe, the free Edge **Urdu** voice (`ur-IN` and `ur-PK` voices were offered; the first, Gul, was used), the desktop render bridge, ffmpeg, the burned-in captions.
Stood in over `window.fetch`: the writing model only (Gemini), which returned a four-line Urdu script. Nothing was spent.

## Checked, seen working

- Reel Maker with the language set to Urdu: the four lines were voiced for real (13.9 s, 4 of 4 lines timed by the voice) and the reel was made with captions on (look: Sticky notes, caption look Dark Box): 1080x1920, 13.87 s, one audio stream.
- Word order, measured, not guessed: in every frame where both the already-said words (light blue) and the words still to come (white) are on screen, the said words are to the **right**. 15 of 15 measured frames.
- Looked at two frames. The burned-in bar reads right to left (the first words at the right, in blue, as they are said, the rest at the left in white) and the Urdu on the card reads right to left too.

## Not checked

- The Voice page's own ASS export from the packaged app (it uses the same builder and is covered by the regression test with the real ffmpeg; it needs the native save dialog).
- Arabic and Hebrew by eye in the packaged app (only Urdu was run; the rule is tested for all three).
- The caption looks other than Dark Box in the packaged app.
- Real model scripts.
