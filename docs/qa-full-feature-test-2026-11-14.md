# Full feature QA pass — AI Video Production Editor

**Date started:** 2026-11-14
**Tester:** Claude (via MCP tools), on behalf of the user
**Test project:** `QA-Feature-Test` at `C:\Users\Eternal\Documents\AI Video Projects\QA-Feature-Test`
**Generation backend:** VEO Studio local API Engine (`http://127.0.0.1:38108/v1`) for image/video — the only provider connected (confirmed via `getApiSetupStatus`: gemini, replicate, fal, ltx, xai, elevenlabs, worldlabs, sonauto, sonilo, machgen, unsplash are all **not connected**).
**Scope:** every sidebar feature (PROJECT: Project, Microdrama, Library, Moodboard, Research, Team, Plugins, Local AI / CREATE: Import, Design, Images, Video, Nodes, Set Design, Scene Map, World, Avatar, Sound / EDIT: Timeline, Photo, Upscale, Composite, Trim, Color / REVIEW: Analysis, AI Assistant, Requests / DELIVER: Export), with edge-case checks per feature.

Findings are logged live as testing proceeds, grouped by sidebar section. "Untestable" items are not bugs — they need an API key that isn't configured; the exact service + signup link is given so the user can add it if desired.

## Summary

**26 findings** across every sidebar section (PROJECT, CREATE, EDIT, REVIEW, DELIVER). By category:

- **Data-safety / correctness (high priority):** #1 (restart silently reopens wrong project), #2 (shot video re-assignment duplicates files), #12 (Design export reports success but writes no file), #26 (export preflight and the real export job disagree on what's a hard failure).
- **Stability (high priority):** #5 and #14 (the app's automation/IPC bridge locks up — once under a native dialog, once during plain scrolling with no dialog at all; both need a full force-kill to recover), #18 (Video page generation succeeds but the MCP response is too large and drops the connection, which also makes the app's own "failed" counter wrong).
- **Provider/model routing (high priority):** #11 (new projects default to an unconfigured Gemini model instead of the one actually connected provider, with a raw backend error on failure), #13 (Images' own model picker omits the connected provider entirely and doesn't sync with the project default).
- **Localization — English-only pass left many strings in German (medium priority, but very high count):** #10, #15, #16, #17, #19, #20, #23, #25 — eleven distinct German strings found across Import, Set Design, Scene Map, Sound, Photo, Color, and Export; #23 (four German tab labels on the main Color page toolbar) and #17 (a shared credit-confirmation template) are the two most visible/systemic.
- **UI/UX polish (low-medium priority):** #3, #4, #6, #7, #8, #9, #21, #22, #24 — unreadable text, missing confirmations, silent/no-feedback downloads, a broken image preview, wrong chat attribution, an inert button, a page-open check that disagrees with itself, two tools that silently drop unknown parameters, and a chat-response/onboarding-panel visual overlap.

Full detail for each item is below, in the order found.

## Fix status (added after a follow-up fix pass on 2026-11-14)

| # | Status | Note |
|---|---|---|
| 1 | Mitigated | The silent reopen itself traces to a deliberate prior fix (avoiding a blocking `confirm()`); its `console.info` was invisible in a packaged app, now posts a visible entry to the Activity/Tasks panel naming the recovered project. |
| 2 | **Fixed** | `videoPath`/`imagePath` weren't normalized to the same `file://` form already stored for a shot, so re-pointing at an unchanged file looked like a new version every time. |
| 3 | **Fixed** | Root cause found: a missing `bg-gray-950/90` variant in the light-theme CSS override — text got re-themed, the panel's background didn't. |
| 4 | **Fixed** | Preset buttons now confirm before overwriting a non-empty draft. |
| 5 | Mitigated | Could not safely replace the underlying blocking `alert`/`confirm` calls app-wide without live testing; the MCP bridge's timeout error now explains the likely cause instead of a bare "timed out." |
| 6 | **Fixed** | Replaced `window.open` (routed to the system browser, invisible to the app) with a proper `download` attribute so it goes through Electron's own download manager. |
| 7 | **Fixed** | Added an `onError` fallback so a failed image load shows a clear message instead of a bare broken-image icon. |
| 8 | **Fixed** | Chat author now falls back to the session identity ("Director") instead of a separate, usually-unset "profile" field. |
| 9 | **Fixed** (partially) | Same `window.open`/`download` fix as #6 — "Open" now reliably saves the file; wiring it into Color's LUT list is a separate, unbuilt feature. |
| 10 | **Fixed** | Import's file-browser German strings translated. |
| 11 | **Fixed** | Root cause found in `aiProviderDefaults.ts`: new installs hard-defaulted to Gemini regardless of what was actually configured. Now defaults to VEO Studio when it's the only provider connected. |
| 12 | **Fixed** | Design's export now actually collects the asset to the project's media folder instead of only updating in-memory state. |
| 13 | **Fixed** | Added VEO Studio as a selectable, working option in the Images page's own model picker. |
| 14 | Mitigated | Same timeout-message improvement as #5; the underlying hang itself needs live reproduction to fix. |
| 15–17, 19, 20, 23, 25 | **Fixed** | German strings translated (Set Design, Scene Map, Sound's shared credit-confirmation template, Photo, Color's tab bar, Export). |
| 18 | **Fixed** | Root cause found in the shared `livePageTools.ts` framework (not just Video — also Images and Compositing AI): large `data:` URLs are now shortened before being returned over MCP. |
| 21 | **Fixed** | The Composite page's "Tools" sub-view now switches back to the composition view itself instead of timing out; also fixed a race condition this exposed in the shared live-command bridge. |
| 22 | **Fixed** | Any MCP call with an unrecognized parameter now gets a `_unknownParameters` warning instead of silently dropping the value. |
| 24 | Open | Reviewed the JSX/CSS twice more (including the same missing-theme-variant check that found #3); found no concrete cause without live reproduction. |
| 26 | **Fixed** | `export_ai_export_now` now runs the same preflight check `export_ai_preflight` does and refuses up front instead of queuing a doomed job. |

---

## Needs API key (not app bugs — logged for reference)

| Feature area | Needs | Signup |
|---|---|---|
| World (World Labs Marble generation) | World Labs API key | https://www.worldlabs.ai/ |
| Library → Asset Packs: some third-party sources | Unsplash API key (and similar) | https://unsplash.com/developers |
| Research → web search | Brave Search API key | https://brave.com/search/api/ |
| Research → NotebookLM-style notebook sync | NotebookLM MCP server connection | (configured via an MCP server, not a simple API key — see app's Research settings) |
| Local AI → Text models | Ollama or LM Studio running locally | https://ollama.com/ / https://lmstudio.ai/ |
| Local AI → Image & video models | ComfyUI Desktop running locally, plus the desired model weights (11–18 GB each) | https://www.comfy.org/ |
| Local AI → Draw Things | Draw Things app (Apple Silicon / Mac or iPad only — not available on this Windows machine) | https://drawthings.ai/ |
| Any Images/Video/Design feature defaulting to Gemini | Gemini/Vertex AI key, OR switch the model manually to VEO Studio (see Finding #11) | https://ai.google.dev/ |
| Other unconfigured image/video providers (Replicate, FAL, xAI, ElevenLabs, Sonauto/Sonilo, MachGen) | Respective provider API key | each provider's own developer/signup page |
| Avatar → voiceover generation | ElevenLabs API key | https://elevenlabs.io/ |
| Avatar → talking-avatar / motion video generation | Replicate or FAL API key | https://replicate.com/ / https://fal.ai/ |
| Analysis (Quick/Deep/Audio passes, color AI analyze) | Google Gemini API key (no VEO Studio alternative exists for this feature — it needs multimodal reasoning, not generation) | https://ai.google.dev/ |

---

## Findings

### 1. App restart after a force-kill silently reopens a stale/old project instead of the one that was active

**Symptom:** After force-killing `AI Video Production Editor.exe` (needed to recover a window-focus hang — see existing report item #1) and relaunching, the app came back showing **"Sprocket & the Lantern Grove"** (an old, already-delivered project), not **"QA-Feature-Test"** (the project that was open and active at the moment of the kill, created via `project_new` moments earlier). `project_get_overview` immediately after relaunch confirmed the MCP layer also reports Sprocket as current — this isn't just a UI glitch, the whole session state reverted.

**Why this matters:** combined with the already-documented black-screen hang (report item #1), this means every time that hang forces a restart, the user can silently lose track of which project they were working in — with no warning, no "resume last project?" prompt, nothing. For a short editing session this is just confusing; for a long one it risks someone generating/overwriting content in the wrong project without noticing, or believing unsaved QA-Feature-Test work was lost when it may just need to be reopened via the project picker.

**Suggested fix:** on restart, re-open whatever project was open on the specific *this run's* last close (tracked per-process-start, not a stale "last known good" pointer), or show a clear "reopened project: Sprocket & the Lantern Grove (not QA-Feature-Test, which was open before the restart)" notice so the discrepancy is visible instead of silent.

### 2. `project_upsert_shots` with `videoPath` duplicates the file instead of referencing it

**Symptom:** Setting shot 28's `videoPath` to an existing file already inside `media/videos/storyboards/shot_28_video.mp4` caused the app to copy it twice more, as `shot_28_video_v1.mp4` and `shot_28_video_v2.mp4` (each a full byte-identical 10,062,087-byte duplicate), and pointed the shot's `videoUrl` at the newest copy.

**Why this matters:** harmless here (small test), but on a long-running project with many re-assignments this silently multiplies disk usage with exact duplicate media, and makes "which file is actually current" harder to audit.

**Suggested fix:** when the given path is already inside the project's own media folder, reference it in place instead of copying/versioning it; only copy when the source is outside the project folder.

### 3. Microdrama → Video Prompt Formula: "Generated Model-Calibrated Prompt" output is unreadable (near-zero contrast)

**Symptom:** After filling in the character archetype / environment preset / lens crop / lead character / narrative fields and the engine auto-generates the "Generated Model-Calibrated Prompt" box, the output text renders in a color almost identical to its own dark-navy background. Zoomed screenshot confirms text is present (letter shapes barely visible) but not legibly readable at normal contrast — this looks like a CSS color-token bug (foreground color not set / inheriting too-dark a shade) rather than missing content.

**Where:** Microdrama → "Video Prompt Formula" tab → "Generated Model-Calibrated Prompt" panel.

**Suggested fix:** audit the text color token used for that panel in dark mode; likely same color as the panel background was accidentally applied to the text.

### 4. Microdrama → preset buttons overwrite the screenplay draft with no confirmation / undo path offered

**Symptom:** Clicking "Billionaire Drama Presets" after manually typing custom text into all three phase fields silently replaced all the typed content with the preset's own text — no "replace your draft?" confirmation dialog appeared.

**Why this matters:** low severity, but a user who had spent time writing a custom draft and clicked a preset button out of curiosity would lose their work with no warning (the top-bar undo arrow may or may not cover this — not verified).

**Suggested fix:** confirm before overwriting non-empty fields, or make the top-bar Undo reliably restore the pre-preset text.

### 5. Any open native confirmation/alert dialog blocks ALL MCP/automation calls until dismissed

**Symptom:** Clicking "Inject Audio Specifications into Guidelines" opened a native success dialog ("Specialized Mobile-First Audio specs appended to Project Production Guidelines!"). While that dialog was open (un-dismissed), an MCP call to `project_get_story` **timed out completely**. The instant the dialog was clicked OK, the very next identical call succeeded immediately and returned the correct, updated data.

**Why this matters:** this reproduces, in a controlled way, the suspected root cause already written up in the earlier bug report (item #1 — "renderer/main IPC bridge locks up") and item #3 (API calls failing after the UI gets into an odd state). It shows the app's main/renderer thread genuinely blocks on any native modal — which also means **any VEO Studio/automation/API-driven workflow will silently hang for as long as a human-facing dialog sits open and undismissed**, with no timeout or distinguishing error.

**Suggested fix:** don't let modal dialogs block the IPC/API-serving thread; route confirmation dialogs through a non-blocking renderer-side overlay, or run the API/automation bridge on a thread independent of native dialog state.

### 6. Library → Asset Packs → "Download" gives no feedback and the file is not found anywhere on disk

**Symptom:** In Library → Asset Packs → "Poly Haven Starter HDRIs," clicking "Download" on two different HDRIs ("Studio Small 03," 1.7MB; "Small Empty Room 3," 1.5MB) produced **zero visible feedback** — no progress indicator, no toast, no button-state change, nothing. Searched the project's media folder and the app's entire userData directory (`%APPDATA%\ai-video-production-editor`, including Cache) afterward — no file matching the asset name exists anywhere.

**Why this matters:** either the download silently fails (network/CORS/permission issue swallowed with no error surfaced) or it succeeds but writes somewhere undiscoverable and gives no confirmation either way — a user has no way to know if the download worked.

**Suggested fix:** show a toast/progress state on click, and surface any network error instead of failing silently; confirm the save location is sensible (e.g. inside the project's library/cache folder) and discoverable.

### 7. Moodboard: pasting a direct image URL renders a broken black card instead of the image

**Symptom:** On a Moodboard board (Color Palette), double-clicking to add an item and pasting a direct image URL (`https://upload.wikimedia.org/.../320px-Cat03.jpg`) into the "Paste image or page URL" field and clicking Add produced a card labeled "Image added," but the card itself renders solid black with only a small broken-image icon and the domain name (`upload.wikimedia.org`) — the actual image never displays, even after a few seconds' wait.

**Why this matters:** the field explicitly advertises "image... URL" as a valid input, so a direct image link should render as an image, not fall back to a broken page-preview card. (The sticky-note and board-item-count mechanics otherwise worked correctly in this same test.)

**Suggested fix:** detect a direct image URL (by extension/content-type) and render it as an `<img>` fill rather than routing it through page-preview/favicon fetching; and even for the page-link fallback, show *some* valid preview instead of a plain black box when the fetch fails.

### 8. Team → Project Chat posts messages as "Unknown" instead of the active local identity

**Symptom:** The Team page header shows the local session as "Director" (avatar "D", "Local session · Just you · Sync via yjs"). Sending a message in Project Chat posted it correctly (content, timestamp) but attributed it to **"Unknown"** rather than "Director."

**Why this matters:** minor, but in any multi-person session this would make chat authorship meaningless/confusing.

**Suggested fix:** have Project Chat read the same local-identity name already shown in the Team header instead of defaulting to "Unknown."

### 9. Plugins → DCTL "Open" (direct-to-Color install) produces no visible result and no file on disk

**Symptom:** On the installed "bucswood-post-plugins" pack, clicking "Open" on a DCTL entry (`Buckswood_AI_Photorealizer_v01.dctl`, 5 KB) — the action the page's own description says makes `.cube`/DCTL files "available in Color right away" — gives no toast, no state change on the row, and no new file anywhere searched (app userData folder, the open project folder). By contrast, clicking "Download" on the pack's Windows-specific installer zip in the same list **did** work correctly, saving a byte-correct 352,757-byte file to the Downloads folder (no visual feedback either, but functionally correct).

**Why this matters:** DCTL "Open" looks completely non-functional (or silently targets somewhere unsearchable) — a user trying the pack's main selling point (effects available in Color immediately) would see nothing happen and have no way to tell if it worked.

**Suggested fix:** make "Open" either actually place the DCTL where DaVinci-style Color effects are loaded from and confirm it, or if that integration isn't implemented yet, disable/label the button instead of leaving it silently inert.

**Note:** Local AI → "Image & video models" (ComfyUI one-click downloads) was not deep-tested with a real multi-GB download — the page itself reports "ComfyUI is not running at http://127.0.0.1:38108" and every model listed (FLUX.3 Klein, Qwen Image 2.1, etc.) is 11–18 GB, so even a successful download couldn't be exercised end-to-end without first installing ComfyUI Desktop separately. Logged as untestable in this pass rather than spending tens of GB/minutes on a download that can't be used. Local AI → Draw Things is Apple-silicon-only and is correctly untestable on this Windows machine (not a bug).

### 10. Import → file browser sidebar still shows untranslated German strings

**Symptom:** On the Import page's own file-browser panel (not the OS native file picker — this is the app's custom in-panel browser), several section headers and the breadcrumb render in German instead of English: "ZULETZT VERWENDET" (Recently Used), "FAVORITEN" (Favorites), "LOKAL" (Local), and the top breadcrumb path itself ("Benutzer › Videos" instead of "Users › Videos"). The same leftover German string also shows up elsewhere as data, not just chrome: imported media's "Latest results"/library tiles on the Images page tag these same screenshots with the source label **"Lokaler Import"** instead of "Local Import" (confirmed both in the GUI tile labels and in the `generatedBy` field returned by `image_gen_set`/`image_gen_get_state`), so the untranslated string is actually being persisted into project data, not just rendered client-side.

**Why this matters:** this is a direct regression/gap against the just-completed "Finish English-only localization" work (prior commit `316b7f2`) — that pass apparently didn't cover this file-browser component, which looks like it's pulling labels from the OS locale (German Windows) rather than the app's own language setting.

**Suggested fix:** audit the Import file-browser component specifically for hardcoded/OS-derived locale strings and route them through the same English-only string table used elsewhere.

### 11. Default selected image/video model is Gemini even when only VEO Studio is connected — and the failure leaks a raw backend error to the UI

**Symptom:** `project_list_models` showed the project's default `image.selected` as `"gemini-pro"` and `video.selected` as `"gemini-omni-1.1-flash"` — even though `getApiSetupStatus` confirms Gemini is **not connected** and VEO Studio (`veo-studio-image` / `custom-video`) is the only provider actually configured in this install. Design's "Generate Layer" (AI Asset) inherits this default and fails with a raw internal string printed straight into the canvas toolbar as if it were a normal status message: `"This method is only supported by the Gemini Enterprise Agent Platform (previously known as Vertex AI)."` Calling `project_set_models` to explicitly switch to `veo-studio-image` / `custom-video` fixes the symptom, confirming the root cause is the default model choice, not a hardcoded provider lock on the Design page specifically. **However**, the Images page's own "Creative Engine" picker (GUI dropdown) does not resync to this change — after calling `project_set_models`, the Images page still showed "Gemini 3 Pro" selected (see Finding #13), suggesting the project-level default and the Images page's own local UI state are two separate, desynced settings stores.

**Why this matters:** a fresh project defaults to a model from a provider that was never set up, so the very first AI action a new user tries on an install with only VEO Studio connected (or only any single non-Gemini provider connected) fails immediately — and the failure message is a raw backend/SDK string instead of a clean, actionable one ("no image provider configured — connect one in Settings" or "switch to VEO Studio").

**Suggested fix:** route Design's "Generate Layer" through the same provider-agnostic image-generation path as Images/Video (so it honors whichever provider — VEO Studio, Gemini, Replicate, etc. — is actually configured), and catch/translate provider errors into a user-facing message instead of surfacing raw SDK text.

### 12. Design → "Export" (PNG) always reports success but never writes a file anywhere, regardless of model

**Symptom:** Calling Design's export (`design_export_png`, equivalent to the canvas's "Export" button) on a simple two-layer canvas (one text layer, one rectangle shape — no AI-generated content involved) returned `"ok": true` with a generated filename (`QA-Feature-Test_16:9_<timestamp>.png`). The first attempt also surfaced the stray Gemini error from Finding #11 in its `status` field; after switching the project's default model to VEO Studio (Finding #11's fix) and exporting again, `status` came back `null` (no error) — but **a full search of the project folder (including checking for any file touched in the last several minutes), Documents, Downloads, and the app's AppData/Roaming userData directory still found no file from either export attempt.** So this is independent of the Gemini-default issue: Export never actually writes a file, with or without a provider error.

**Why this matters:** the tool/button reports success (`ok: true`) for an export that produces no actual output file — this is a silent data-loss bug, worse than Finding #6's (Library download) because it actively claims success both times, with and without an accompanying error.

### 13. Images → "Creative Engine" picker omits VEO Studio entirely and doesn't reflect `project_set_models` changes

**Symptom:** On the Images page, the "Creative Engine" model dropdown's full scrollable list (checked top to bottom: Auto, Nano Banana 2, Gemini reasoning/text layout, Imagen 4, Grok Image, Runway Gen-4 Turbo, Flux 2 Klein) never lists **VEO Studio** at all, even though it's the one provider confirmed actually connected and "Live output verified" by `project_list_models`. The list also shows at least one entry ("Runway Gen-4 Turbo") that doesn't appear anywhere in the `project_list_models` MCP data at all, suggesting the GUI dropdown and the MCP model catalog are two different, inconsistent lists. Separately, after calling `project_set_models` with `imageModel: "veo-studio-image"` (which did take effect for Design's export, per Finding #11/#12), the Images page's Creative Engine still displayed "Gemini 3 Pro" as selected — it did not pick up the change.

**Why this matters:** a user whose only configured provider is VEO Studio has no way to select it from the Images page's own model picker at all, and the project-wide default-model setting and the Images page's own selection are out of sync with each other.

**Suggested fix:** make the Images page's Creative Engine list source from the same model catalog `project_list_models` uses (so VEO Studio appears), and have it read the project's actual selected model instead of maintaining separate, divergent UI state.

### 14. App became unresponsive during ordinary GUI scrolling (not just native dialogs) — new trigger for the documented renderer-hang bug

**Symptom:** While scrolling through the Images page's "Creative Engine" dropdown list (Finding #13) via normal mouse-wheel scroll — no native dialog, no heavy generation job, nothing unusual — the entire app stopped responding to clicks, scrolls, and key presses. The on-screen frame visibly froze (later screenshots were byte-identical to the frozen one), and the OS-level foreground-window check began reporting the desktop shell as frontmost instead of the editor, even though `open_application` kept "succeeding." Recovery required the same force-kill + relaunch used for the previously-documented hang (existing report item #1 / this report's Finding #1) — and relaunching again lost the active project, reopening to the project picker with no project loaded (re-confirming Finding #1).

**Why this matters:** this broadens the known renderer-hang bug (prior report item #1; this report's Finding #5) beyond "native dialog left open" to "can happen during a plain scroll interaction with no dialog involved," suggesting the root cause is more general than modal-dialog blocking — possibly the same main/renderer thread contention under any sustained UI interaction, or a memory/GPU issue in a long-lived session with several pages' worth of generated images already in memory.

**Suggested fix:** same as report item #1 — profile what the renderer/main thread is doing during ordinary interactions in a session that's been open a while and has accumulated several generated assets; add hang detection/auto-recovery and a crash reporter so this class of freeze produces diagnostics instead of a silent stall.

### 15. Set Design → camera setup data always includes a German string alongside the English one

**Symptom:** Every camera-setup object returned by Set Design (`setdesign_get_scene`, `setdesign_capture_frame`) includes both `setup.en` ("35mm lens on Super 35, camera 1.60 m above the floor, tilted down 3°, 39° horizontal field of view") and `setup.de` ("35 mm (Super 35), Kamerahöhe 1,60 m, 3° Aufsicht, Bildwinkel 39° horizontal") — a German translation baked directly into the data model on every call, not just a one-off. Functionally the feature itself works fine: adding a box primitive, applying the "Matte Clay" material preset, and capturing a render frame all worked correctly and produced a byte-correct rendered image.

**Why this matters:** this is the same "English-only localization" gap as Finding #10, but found in backend/data-model fields rather than UI chrome — worth checking whether this `de` string ever surfaces in the GUI's own camera info tooltip/panel (not confirmed visually this session due to Finding #14's computer-use lockup), and whether other feature areas carry similar unused bilingual fields.

**Suggested fix:** as part of the English-only localization cleanup, remove or isolate leftover `de` (and any other locale) fields from data the app emits, unless the app actually intends to support multiple languages going forward.

### 16. Scene Map → new characters default to a German auto-generated name ("Figur 1")

**Symptom:** Calling `scene_map_character_add` to place a new character auto-assigned it the name **"Figur 1"** — German for "Figure 1" — instead of an English default like "Character 1" or "Figure 1". This is a live, user-facing default name (shown in the Scene Map character list and inspector), not a background data field like Finding #15.

**Why this matters:** this is the clearest instance so far of the "English-only localization" pass (prior commit `316b7f2`) missing a spot — a brand-new character a user adds gets a German placeholder name by default.

**Suggested fix:** find wherever Scene Map generates its default character-naming template ("Figur N") and change it to the English equivalent ("Figure N" or "Character N"), consistent with the rest of the app.

### 17. Sound → the "spends credits" pre-confirmation message substitutes a German feature name into an otherwise-English sentence

**Symptom:** The cost-confirmation message shown before any credit-spending Sound generation call substitutes a German label for the feature name into an English template sentence. Reproduced identically across three different tools:
- `sound_generate_sfx` → `"SFX-Generierung uses provider credits. After confirming with the user, call again with confirm: true."`
- `sound_generate_music` → `"Musikgenerierung uses provider credits. After confirming with the user, call again with confirm: true."`
- `sound_generate_voice` → `"Sprachgenerierung uses provider credits. After confirming with the user, call again with confirm: true."`

The same German-feature-name pattern also showed up in a different template on the **Photo** page: `photo_ai_expand_and_fill`'s failure message read `"Generatives Erweitern failed: Replicate API Token is missing. Please add it in settings."` ("Generatives Erweitern" = "Generative Expand") — so this isn't confined to the "spends credits" confirmation template specifically; it's a German display-name value being substituted into at least two different English message templates across at least two different pages. A third instance showed up on the **Upscale** page's own job queue: a failed upscale job (`upscale_queue_list`) reported `"stepLabel": "Fehler"` ("Fehler" = "Error") inside an otherwise English job record (`"error": "Replicate API Token is missing. Please add it in settings."`).

**Why this matters:** this is a template-level bug (one English sentence with a feature-name placeholder, where the placeholder values — "SFX-Generierung", "Musikgenerierung", "Sprachgenerierung" — are German) rather than a per-page UI-string miss, so it likely affects every credit-spending feature across the app that shares this same confirmation template, not just Sound. This is the most systemic instance of the localization gap found in this pass, and is user-facing (shown as the actual confirmation prompt before spending credits).

**Suggested fix:** find the shared "spends provider credits" confirmation template and check the data source feeding its feature-name placeholder — it looks like a German display-name field is being used where an English one should be.

### 18. Video page → the generate/state calls' response is so large it drops the MCP connection, even though the video itself generates successfully

**Symptom:** On the Video page, with the model set to `custom-video` (VEO Studio) and a valid prompt, calling the generate action (`video_gen_generate`, `confirm: true`) returned **`"Connection closed"`** instead of a result — reproduced 3 times in a row, as did a follow-up `video_gen_get_state` call. This initially looked like the generation itself was failing. It was not: a screenshot taken moments later showed the Video page's "Latest results" panel with **three fully generated, playable videos** labeled "Custom self-hosted video," and the files were confirmed sitting correctly on disk (`veo_studio_job_*.mp4`, ~10–12 MB each, real H.264 video, correct timestamps) inside the project's `media/videos` folder. Lightweight calls (`project_get_overview`) kept working fine throughout and in between the failures. The top bar's "failed" job counter climbed to 6 across these attempts even though the generations themselves clearly succeeded.

**Why this matters:** the generation pipeline itself is fine — the bug is that the MCP tool call wrapping it returns the entire generated video inline as a base64 data URL in its JSON response, and a payload that size (a multi-megabyte video encoded as base64 is tens of MB of text) appears to exceed what the MCP transport can deliver in one message, so the connection drops before the caller ever sees the result. This makes the Video page's own generate/state tools effectively unusable for any real video-sized job from automation, even though the feature itself works, and it also means the app's own "failed" counter is miscounting these as failures when they weren't.

**Suggested fix:** don't inline full video (or very large image) payloads in the MCP tool response — return a file path/URL reference instead, with the binary data fetched separately on demand, the same way the project's `media/videos` folder already stores it. Also double check why the app's own UI "failed" counter increments for these, since the job clearly completed.

### 19. Photo → opening an image from a URL names the document "Bild.png" (German for "Image.png") instead of using the real filename

**Symptom:** Opening an existing project image (`screenshot_2026_10_08_135345_png_library_collect_1794621403864.png`) in the Photo editor via `photo_open` with a `url` produced a document named **"Bild.png"** — German for "Image.png" — rather than either the source file's real name or an English generic ("Image.png" / "Untitled.png").

**Why this matters:** another concrete instance of the same localization gap (Findings #10, #15, #16, #17): the Photo editor's default-naming-from-URL path is hardcoded to a German placeholder.

**Suggested fix:** derive the opened document's name from the source URL/filename when available, and fall back to the English placeholder ("Image.png") rather than the German one.

### 20. Photo → "Neural Look" preset list has one German entry mixed into an otherwise-English list

**Symptom:** The Photo editor's AI "Neural Look" presets (`photo_ai_expand_canvas`'s `info.neuralPresets`) list five English entries (Harmonize, Portrait balance, Cinematic Pop, Dehaze, Soft skin) and one German one: **`"custom_prompt"` → label "Eigener KI-Look", description "Eigenen Grading-Prompt schreiben."** ("Own AI look" / "Write your own grading prompt.").

**Why this matters:** another isolated, concrete instance of the localization gap (alongside #10, #15, #16, #17, #19) — this one is a single missed string in an otherwise fully-translated list, suggesting these are scattered one-off misses throughout the codebase rather than one single root cause.

**Suggested fix:** translate the "custom_prompt" preset's label and description to English, matching the rest of the Neural Look list.

### 21. Composite page → `fusion_render_frame` and all `ae_*` tools fail with "open the COMPOSITING page" even while the page is visibly open and other Fusion tools work

**Symptom:** With the Composite page genuinely open and visible (confirmed by screenshot — Node Studio tab active, a MediaIn node wired to the comp's output, viewer showing the correct frame) and after successfully using `fusion_comp_create`, `fusion_node_add`, and `fusion_node_connect` on that same page, calling `fusion_render_frame` (with or without an explicit `compId`) and separately `ae_view_state` both failed with the same error: `"Command ... is not available (open the COMPOSITING page)."` Clicking the equivalent "Render Still" button in the GUI itself worked correctly (the project's media count increased by one, confirming a still was rendered) — so the feature works, only the MCP tool call to trigger/read it from automation does not.

**Why this matters:** the page-open check these specific tools use is stale or checks the wrong state — it doesn't reflect whether the Composite page is actually open (other tools on the identical page, at the identical moment, succeeded), which makes `fusion_render_frame` and the whole `ae_*` tool family unusable from automation even when used correctly.

**Suggested fix:** check why `fusion_render_frame`/`ae_*`'s "is the Composite page open" check differs from the one `fusion_comp_create`/`fusion_node_add`/`fusion_node_connect` use, since those succeed in the identical session state.

### 22. Several MCP tools silently drop an unrecognized parameter instead of rejecting the call

**Symptom:** Passing a plausible-but-wrong parameter name to several different tools did not produce a validation error — the call returned `ok: true` and silently discarded the value, leaving the real field empty/default. Reproduced twice: `scene_map_character_update` with `label` (correct name: `name`) silently kept the character's auto-generated name instead of renaming it; `review_add_change_request` with `text` (correct name: `note`) created the change request successfully but with an empty note, discarding the intended text entirely.

**Why this matters:** every other tool mismatch encountered this session correctly rejected the call with a clear "Parameter X is required" error (good behavior) — these two tools are the exception, accepting the call and silently losing data instead. Any caller (a future UI code path, an automation script, or me) that gets a field name slightly wrong here gets no signal that anything went wrong.

**Suggested fix:** make the MCP tool layer reject unrecognized parameters (or at least warn) instead of silently ignoring them, consistent with how the other tools in this same API already behave.

### 23. Color page's main tool tab bar has 4 German labels mixed into the English tab bar

**Symptom:** The Color page's primary row of tool tabs reads: *Color Wheels, **Balken**, Log, **Kurven**, Qualifier, Window, **Weichzeichnen**, Key, Sizing, LUT & Looks, **KI-Colorist**, Waveform, RGB Parade, Vectorscope, Histogram* — four of fifteen tabs are untranslated German ("Balken" = Bars, "Kurven" = Curves, "Weichzeichnen" = Soften/Blur, "KI-Colorist" = AI Colorist), sitting directly between fully-English tabs.

**Why this matters:** this is the most visible instance of the localization gap found this session — a permanently-visible primary navigation row on one of the app's main editing pages, not a background data field or an edge-case error message. Any user on this build sees this immediately upon opening Color.

**Suggested fix:** translate these four tab labels; given how prominent and easy to spot this is, it's worth specifically re-checking every other page's primary tab/nav bar for the same kind of miss, since the Import and Design pages already turned up similar chrome-level misses (Findings #10, #10's note).

### 24. AI Assistant → a chat response renders overlapping the "Quick Start Guide" panel until the guide is hidden

**Symptom:** On the AI Assistant page, with the "Quick Start Guide" walkthrough panel visible (its default state for a project with a `New conversation`), sending a chat message and receiving a reply caused the reply bubble and its "Helpful"/"Improve" feedback buttons to render **on top of** the still-visible walkthrough card's text ("Use Project Hub to set title, script, collaborators, and sync."), with both pieces of text visually overlapping and illegible. Clicking "Hide Guide" immediately resolved it — the identical chat response then rendered cleanly in its own area.

**Why this matters:** any user who hasn't dismissed the onboarding guide yet (i.e. anyone on their first real conversation) gets an unreadable, visually broken response the first time they chat with the assistant.

**Suggested fix:** give the chat message list and the Quick Start Guide panel separate layout space (or auto-collapse/scroll the guide out of the way) instead of letting them occupy overlapping screen positions.

### 25. Export → completed jobs show German "Gespeichert." as the status detail

**Symptom:** Every successfully completed export job in `export_queue_list` shows `"detail": "Gespeichert."` — German for "Saved." — instead of an English status. Reproduced on 3 separate successful exports (2 pre-existing from the prior Sprocket-Lantern-Grove session, 1 new one from this QA project), so it's a consistent default, not a fluke.

**Why this matters:** another concrete, user-facing instance of the localization gap (alongside #10, #15–17, #19, #20, #23) — this one sits in the Export queue, a page every delivery workflow passes through.

**Suggested fix:** translate the completed-job status detail string to English ("Saved.").

### 26. Export preflight check and the actual export job disagree about whether unsupported transitions are a hard blocker

**Symptom:** Calling `export_ai_preflight` on a timeline with one FFmpeg-unsupported transition returned `"ready": false"` but with an **empty `blockers` array** and the transition problem listed only under the softer `issues` array — implying it's advisory, not blocking. But actually running the export (`export_ai_export_now`) on the same timeline failed outright with `"Export preflight failed: ... transitions are not supported in HQ FFmpeg export yet."` — the identical condition that was "just an issue" a moment earlier turned into a hard failure once the job actually ran.

**Why this matters:** a caller (human or automated) who checks `export_ai_preflight` first and sees no `blockers`, only a non-blocking `issues` entry, would reasonably conclude the export can proceed and may complete with a minor caveat — not that it will fail outright. The two checks should agree on what counts as blocking.

**Suggested fix:** make `export_ai_preflight`'s `blockers` list include anything that will actually cause the real export job to fail (like unsupported transitions with the FFmpeg engine), rather than listing it as a soft `issue`.

