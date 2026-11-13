# Bug report — AI Video Production Editor stability issues (VEO Studio integration)

**Date:** 2026-11-13
**Context:** Produced a 29-shot animated short ("Sprocket & the Lantern Grove") end-to-end using the desktop editor's MCP tools against a local VEO Studio API Engine connection (Custom self-hosted video API, API type "VEO Studio", `http://127.0.0.1:38108/v1`). Multiple reproducible stability bugs were hit along the way. Logged here so they can be triaged/fixed in the codebase at `F:\ai-video-production-editor`.

## 1. Renderer goes fully black and unresponsive under generation load (reproduced 3×)

**Symptom:** The main editor window renders solid black and stops responding to input. In the worst cases, even MCP calls that don't touch the UI (`project_list_shots`, `getStudioAgentStatus`, `project_save`) time out — indicating the whole renderer/main IPC bridge locks up, not just paint.

**When it happened:**
- During the first storyboard-image generation pass, after kicking off 3 parallel `project_generate_shot_images` batches (~10 shots each) plus frequent status polling.
- During a second storyboard pass, mid-way through shot 26, when both `project_save` and `project_generate_shot_images` calls hung simultaneously.
- During shot-video generation, immediately after a `project_save` call for shot 6 (this is the state the app was left in when this report was written — screen is currently black again).

**Recovery behavior observed:**
- First crash: a normal window close (titlebar ✕) + relaunch recovered cleanly, no data lost (shots up to that point had already been saved).
- Second crash: normal close + relaunch did **not** recover it even after several attempts with increasing waits (up to ~60s). Had to force-kill all `AI Video Production Editor.exe` processes via Task Manager / `taskkill /F /IM "AI Video Production Editor.exe" /T` and relaunch. This worked and the project reloaded correctly with no data loss (everything had been saved immediately after each shot).
- Third crash (current): happened right after a `project_save` call that was interrupted; the renderer is black and unresponsive. The process is still running (`AI Video Production Editor.exe` and its ~7 child processes all show up in `tasklist`), so this is the same "process alive, renderer dead" failure mode as crash #2 — confirms it's not a plain process crash but a hang/deadlock. **Confirmed data loss for this crash:** shot 6's video (`project_generate_shot_videos` reported success, but the immediate `project_save` was interrupted before it wrote `shot_06_video.mp4` to disk — only `shot_01..05_video.mp4` exist in `media/videos/storyboards/`). Shots 1–5 videos and all 29 storyboard images are safely saved.

**Suspected contributing factor:** `project.json` for a 29-shot project with 7 reference images and ~25 generated storyboard frames had grown to ~17 MB (plus a matching 17 MB `project.backup.json` and ~50 MB `media/` folder). Images appear to be embedded as base64 inline in the JSON rather than referenced by path only for some asset types, which likely means every autosave/read does a lot of JSON (de)serialization work on the UI thread. This correlates with when the hangs occurred (always during/after heavy generation + autosave activity).

**Suggested fix directions:**
- Never store large binary payloads (image/video bytes) inline in `project.json`; always write to `media/` and store only a relative path. Audit the storyboard/reference save path to confirm this isn't happening (it seems to be, at least in some code path, based on file size growth).
- Move JSON parse/stringify for large project files off the main/UI thread (worker thread or incremental write).
- Add a watchdog/heartbeat so a genuinely hung main process can self-detect and show a "the app is unresponsive, restart?" dialog rather than silently freezing.

## 2. Batched/parallel shot generation is unreliable — silent failures and indefinite hangs

**Symptom:** Calling `project_generate_shot_images` with multiple shot numbers at once (tried both 3× parallel batches of ~10, and a single batch of 5) produced either:
- Silent per-shot failures: `"No new frame was produced (check the shot prompt and the selected model)"` for specific shots (3 of 29 the first time), with no further detail, or
- An indefinite hang on one specific shot (6+ minutes, no progress) even though VEO Studio's own Engine page showed `Jobs in queue: 0, Current job: —` — i.e. VEO Studio itself was idle, confirming the hang is in the editor's own job-tracking/polling logic, not in VEO Studio.

**Workaround that proved reliable:** Generating exactly one shot per `project_generate_shot_images` call, with an explicit `project_save` immediately after each success. This worked cleanly for 15+ consecutive shots. Much slower, but reliable.

**Suggested fix directions:**
- Add a timeout + explicit failure state to per-shot jobs inside a batch, instead of hanging indefinitely when the underlying provider reports no active job.
- Surface the actual provider error (not just "No new frame was produced") for failed shots — needed real diagnostic info and didn't get it.
- Consider capping default batch concurrency lower, or queueing batches sequentially instead of launching several parallel batches at once.

## 3. Custom self-hosted video ("VEO Studio") generation fails with generic "Failed to fetch" until a hard app restart

**Symptom:** After recovering from crash #2 via force-kill + relaunch, `project_generate_shot_videos` failed immediately and consistently (no job ID ever created, confirmed via `project_job_status` returning `{"jobs": []}`) with:
```
Failed to film Shot 1: Failed to fetch
```
This repeated on every retry over ~15 minutes, including after:
- Waiting (up to 10s) between retries.
- Confirming VEO Studio's own API Engine was `Ready`, had 0 jobs queued, and successfully completed 2 manual "Test API" jobs during that same window.
- Confirming in Settings → AI providers → Custom self-hosted video API that the config was correct: API type `VEO Studio`, Base URL `http://127.0.0.1:38108/v1`, API key present, 1080p, poll interval 15s, max checks 120 — i.e. **identical, correct configuration** to the one the image-generation path (`veo-studio-image` model) was successfully using throughout.

Notably, **image generation via the same VEO Studio connection worked the entire time** — only the generic "Custom self-hosted video" adapter's `fetch` calls failed. This points to the video code path (`custom-video` model / generic custom-API adapter) having some broken/stale internal state (e.g. a stale `fetch` reference, broken keep-alive agent, or similar) that isn't shared with the dedicated VEO Studio image adapter, and that doesn't get reset by app restart but does get reset by a **full process restart** (force-kill all child processes, not just the main window).

**Resolution:** A full `taskkill /F /IM "AI Video Production Editor.exe" /T` + relaunch (not just closing/reopening the window) cleared the issue; the very next `project_generate_shot_videos` call succeeded and shots 1–6 filmed successfully afterward.

**Suggested fix directions:**
- Investigate whether the generic "Custom self-hosted video" adapter caches a `fetch`/HTTP client instance or Electron `net` session that can go stale (e.g. after the window is destroyed/recreated during a prior crash-recovery) without being re-initialized.
- Make the "Failed to fetch" error path retry at least once with a fresh client before surfacing to the user, and/or log the underlying `TypeError`/cause so it's diagnosable without guessing.
- Add a lightweight self-test ("ping" the configured custom video Base URL) on app start when a custom video provider is configured, surfaced in Settings, so this class of failure is visible before the user burns a generation attempt.

## 4. Project data loss risk when a new project isn't saved to a folder

**Symptom (earlier in this session, not reproduced again after fix):** A project created via `project_new` without an explicit `folderPath` has `savedToDisk: false`. If the app crashes/restarts before an explicit save-to-folder happens, **all work in that project is lost** — it never appears in the project picker and autosave apparently never kicked in. Lost an entire script + 7 references + 29-shot storyboard plan this way on the first attempt.

**Suggested fix directions:**
- Prompt for (or auto-assign) a save folder as soon as a new project has any meaningful content (first reference image, first generated shot, etc.), rather than leaving it indefinitely unsaved.
- At minimum, autosave unsaved projects to a recovery location (e.g. a temp/autosave folder under userData) so a crash doesn't mean total loss even if the user never explicitly picked a folder.

---

### Environment
- App: AI Video Production Editor (this repo), build per `release/AI Video Production Editor Setup 3.2.0` / installed at `F:\ai-video-production-editor-qa\p0-01-installed\`.
- Video/image provider: VEO Studio v1.6.1 (separate local app), local API Engine on `127.0.0.1:38108`.
- OS: Windows 11.
- Project: `C:\Users\Eternal\Documents\AI Video Projects\Sprocket-Lantern-Grove` (`project.json` ~17 MB at time of writing).
