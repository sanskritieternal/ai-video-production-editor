# Packaged check of 3.2.249 (2026-12-11)

Built from commit 0b986132, unpacked build, app.asar sha256 6f3e33db5f4d1c9d22b92901e16e431f24eeb25abc89c8010dc0aa4bced26c5f, 480 files. Full suite on the same commit: 5272 passed, 4 skipped, 0 failed.

Checked on a copy with a throwaway profile (728 tools, a test voice endpoint with no key):

- Narrator, Custom server: the picker names the endpoint (APP-598).
- Load voices with no key: the picker says the list was refused (HTTP 502 in this profile) and to type the voice id. The real list with a key was checked before the release, in a copy of 3.2.247 with the same change.
- Record narrator window with Ambience only: says room sound and effects, no voice (APP-599). Cancelled, nothing recorded.
- The Lens and framing panel is on the Filming page (APP-596). No clip was filmed.

Not checked: the message after recording, the "Who speaks the narration?" window.
