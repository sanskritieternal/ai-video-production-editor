# Reel Maker phases 2 to 4: check in the packaged app

Date: 2026-12-01. Build: packaged 3.2.133 (`release-3.2.133\win-unpacked`, tag `v3.2.133`), run from its build folder in an isolated profile (`STUDIO_USER_DATA_DIR`), never from the QA copy. Script: `F:\ai-video-qa-reel\qa2.cjs` (CDP).

What was real: the packaged exe, the free Edge voice (network), the desktop bridges (`reel:chooseFolder`, `reel:render`, `reel:presenterAudio`), ffmpeg, the files on disk.
What was stood in over `window.fetch`: the writing model (Gemini) and the paid presenter provider (fal). Nothing was spent.

## Checked, seen working

| Step | Result |
|---|---|
| Versions to test (3, from a website-mode script) | Cost line before anything ran ("8 lines to speak ... 3 videos"; the body is spoken once). V1 is the user's script, V2 and V3 have new hooks and calls to action. Three files saved into the chosen folder, named `<title> - V1 - <start of hook>`, 1080x1920, 12.0 to 12.6 s, one audio stream each. |
| Catalogue (3 products from pasted CSV) | Blue Mug and Tea Pot made (11.8 s and 11.7 s). Red Pot's script said "9.99" and "only", which its feed does not: shown as "Needs review, not made" and no file was written. |
| Presenter (Aurora, provider stood in) | Cost shown first ("about $1.88 for 13 s"); the confirmation appeared and the provider had been called 0 times before "Yes"; the request went out at 480p with the picture and 1,133 KB of voice audio built by the real `reel:presenterAudio` (ffmpeg, in the main process). The finished reel (13.87 s, 1080x1920, one audio stream) has the presenter circle top right: centre pixel red (252, 0, 0) at 2 s and 12.5 s, the corner of the circle's square and the far corner are the reel's own picture; the captions are drawn over the picture. Looked at the frame. |
| Voice | Real Edge voice, 4 of 4 lines timed by the voice (13.9 s). |

## Found

- **APP-202, a real bug:** the "From a website" tab could not read ordinary sites in the packaged app. The desktop request bridge answers `502 Remote host is not allowed by the desktop request bridge.` for python.org and obsidian.md (its allowlist is provider hosts only, on purpose); `api.github.com` worked. The phase 2 live check had stood in for the page request, which hid it. Fixed on branch `fix/reel-site-reader` with a page reader in the main process (`electron/site-reader.js`); not yet in a packaged build, so not seen working in the app.
- The test-folder hook (`STUDIO_TEST_REEL_DIR`) saves a single reel under its plain name and overwrites a file of the same name; the real save dialog asks first. Test artefact only, but it hid the presenter render in the first look.

## Not checked

- Real model replies (scripts, versions, ads), a real paid presenter video from Aurora or OmniHuman, and how lip-sync looks on a real face.
- Reading a real website from the packaged app (the fix needs a new build).
- The real folder and save dialogs, and a batch of more than three products.
- Urdu, Hindi and the right-to-left looks; the other 11 looks and the 1:1 and 16:9 shapes in a real export.
- Voice history in this run (checked separately in 3.2.133 across a restart).
