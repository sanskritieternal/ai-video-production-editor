# Packaged check of 3.2.251 (2026-12-11)

Built from commit 613d3bae, unpacked build, app.asar sha256 01dd039738821ead55012f8498824cdb49a260a4243f57e45e5520eedf37f0c6, 480 files. Full suite on the same commit: 5273 passed, 4 skipped, 0 failed.

Checked on a copy with a throwaway profile (728 tools, a test voice endpoint with no key):

- Narrator, Test voice with `grace` and `heart`: both requests carried the voice as chosen (APP-597). With no key the service made no audio.
- The start-picture lens note (APP-600) is in the packaged files; it was not seen on screen in this build.

The real service answering `grace` as Premium and `heart` as Standard was checked before the release, in a temporary copy with the same change.

Not checked: listening to a Premium or Standard line.
