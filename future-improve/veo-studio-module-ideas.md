# Modules from VEO Studio worth building next

Written 21 November 2026, after ScriptFlow and Voice were added (see CHANGELOG, Unreleased).

## How this was checked

VEO Studio 1.6.1 (`F:\VEO Studio 1.6.1`) is a compiled PyQt6 app, not Electron. Its window blocks screen capture, so its screens could not be looked at with computer use. The page list below comes from the module names in its own `ui_hang.log` (`%APPDATA%\VEOStudio`) plus its readable config files (`prompt_templates.json`, `rewrite_settings.json`, `ui_settings.json`).

Pages VEO Studio has: ScriptFlow studio, Text to speech (Edge voices), Bulk text-to-video with a prompt table, Bulk text-to-image, a simple video editor with transition previews, Facebook uploader and Facebook ScriptFlow card, Google Drive status/upload, a yt-dlp download engine, a local API page (port 51008), and Gemini settings.

Not to copy: its shared Google Flow session extension (cookie injection, credit pooling), captcha solving and anti-debug guards. Those are account sharing and bot-check bypass, not features.

## Ranked proposals

| Rank | Module | What it does here | Reuses | Size |
| --- | --- | --- | --- | --- |
| 1 | **Bulk queue** (text-to-video and text-to-image) | Paste or import many prompts (one per line, CSV, or ScriptFlow's .txt export) into a table: per-row model, aspect, length, seed, status, retry, open the result. Concurrency limit, pause/resume, survives an app restart, names files `001_prompt-start.mp4`. | `customVideoAdapter` (VEO Studio connection), Image/Video provider routes, `runLimited` from `scriptFlow.ts`, task center | Medium |
| 2 | **One-click assemble** from ScriptFlow | Filmed scenes + Voice clips + auto subtitles + a music bed placed in one go, each scene's clip trimmed or slowed to its narration length, cross-fades between scenes. | `appendClipsInOrder`, `placeSounds`, `edit_subtitles_generate`, `sound_studio_duck_music`, export cross-fades | Medium |
| 3 | **Publish** (YouTube, Facebook pages) | Upload the export with title, description, tags, thumbnail and schedule through each platform's official API and OAuth; ScriptFlow can draft the title and description. | Export queue, brand kit, text provider | Medium–large (OAuth apps, review) |
| 4 | **Reference to script** | Import a video or link you have rights to, transcribe it, and turn the transcript into a ScriptFlow script (remake or translate your own content). yt-dlp optional, for the user's own channels. | Analysis audio transcription, ScriptFlow | Small–medium |
| 5 | **Cloud handoff** | Send finished exports and project backups to Google Drive or Dropbox automatically (Settings already has Cloud sign-in). | Existing Cloud settings | Small |
| 6 | **Voice extras** | Word-timed subtitles from the Edge engine (it can return word boundaries), several speakers in one script (`Name: line` → a voice per name), and a pronunciation list for names. | `electron/edge-tts.js` (`wordBoundaryEnabled`), Voice page | Small |

Recommended next step: rank 1, the bulk queue. It covers VEO Studio's two bulk pages and it is the natural place for ScriptFlow's exported prompts.
