# Release 3.2.228 - packaged build check (2026-12-09)

Built from commit `9274b14f` (branch `claude/one-voice-per-character`, PR 415, merged as `fcd4ad1a`; origin/main was 3.2.227 before it), tag `v3.2.228` (pushed after the check below).
Package: `F:/ai-video-build-220/release/win-unpacked` (unpacked, unsigned, no installer). The QA copy was not touched by the build; after the check it was updated to 3.2.228 on the owner's word (480 files equal by sha256, ProductVersion 3.2.228.0, not started afterwards).

## What is in it
- Character Sheet: the Voice box is one picker with all eight engines, each engine's voice list (on demand), the ElevenLabs model and output format, Test voice, a line saying what an engine is missing, and Remove voice (APP-546).
- A character with only an old ElevenLabs voice id gets a matching locked voice when a project opens; removing a voice clears the old id too (APP-545).
- Filming, Narrator: a character's voice, or its own voice with any engine; older saved narrators still work (APP-547).
- A shot's voiceover is spoken by the project's voice endpoint, the shot's character, the narrator, then the Settings default; a character locked to Edge or Gemini no longer goes to ElevenLabs (APP-548).
- Settings, Defaults: a line says what the Voice default does.

## Checked
| Check | Result |
|---|---|
| Typecheck and the full suite (4,863 tests) on the release commit | 4,859 pass, 0 fail, 4 skipped |
| `npm run build && npx electron-builder --dir` (in its own build worktree with a real `node_modules`, not a junction) | EXIT=0 |
| Files in `win-unpacked` | 480 |
| `app.asar` sha256 | `71ec5874042e24ebf2ecece3b7f28bed1c16a5aae148475086141b3bb6d447ae` |
| Version and the new strings in the asar | `"version": "3.2.228"`, "Narrator voice source", "character-voice-picker", "has no voice chosen", "the default voice from Settings", "ElevenLabs Model ID" found |
| exe ProductVersion | 3.2.228.0 |
| Start on a robocopy scratch copy with its own profile (debug port) | page loaded; the desktop bridge and the Edge voice bridge present; the Filming page shows the Narrator panel with "Its own voice" and "A character's voice" |
| Shot voiceover in the package: a character locked to Edge (hi-IN-MadhurNeural), sample shot loaded into the page | real audio made: 31,392 bytes of audio/mpeg in 3.1 s, no key and no error |
| Character Sheet picker in the package (a later check, scratch copy of the same build, port 9229, throwaway profile) | all eight engines listed; Edge: the real list of 301 voices, Madhur picked, a real test line played (MP3); Windows: the real list (2 voices); Local: "install the offline voices first"; Gemini, MiniMax, Azure and a custom server: the right missing-key or server line; ElevenLabs: a stand-in voice list, model and output format saved in the old fields; Remove voice cleared it; a character with a locked Edge voice shows it on the sheet in light and dark; no page errors |

Earlier checks on the dev server (before packaging), with stand-ins for ElevenLabs and Gemini: the Character Sheet picker (light and dark, 1600 and 1024 wide); the real Filming page Narrator panel and its dialogs; which service each sample shot's voiceover calls (Edge: none of ElevenLabs; Gemini character: Gemini; no voice or no character: default ElevenLabs voice with a note on the shot; an old ElevenLabs id: that id; with a narrator set: the narrator's voice); the Settings line. See `future-improvements/55-one-voice-per-character.md`.

## Not checked
- Real voice lists or test lines from Azure, MiniMax or a custom server, and any real ElevenLabs or Gemini voice list or recording (they need keys or a server): owner row O-67.
- An older project (saved with only an ElevenLabs voice id) opened in the package.
- The Generate Voiceover button itself was not pressed in the package (the handler behind it was called).
- No installer, macOS or Linux build. CI on PR 415 showed 3 checks passing before the last commit; not read again after packaging.
