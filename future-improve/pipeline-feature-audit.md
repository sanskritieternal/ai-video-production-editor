# Production pipeline feature audit

Date: 2026-11-06. Status: all seven stages exercised; exhaustive feature/output verification remains incomplete. Provider blockers and unverified branches are listed explicitly below.

Audit project: `F:\ai-video-production-editor-qa\pipeline-audit-2026-11-06`.
Original project preserved at `C:\Users\Eternal\Documents\Maharana Pratap - Unbowed`.

This is an observed desktop UI audit. Opening a tab is not equivalent to successful generation. PASS applies only to the operation described. Provider blockers are not reported as successful generation. No full-film batch generation is authorized by the audit execution plan; use small samples.

## Additional image / voice / 3D retest - 7 November 2026

## P1-11 verification gate — 11 November 2026

The shared live catalog now inventories 190 advertised model/task routes after Project Hub, Images, Video, Nodes, Avatar, World and Sound load. Each route has one explicit output-gate state: live-output verified, fixture-tested, integrated-but-unverified, blocked by provider/local setup, or unsupported. Provider configuration no longer counts as output verification.

The existing VEO evidence was revalidated from the preserved QA project: the 1376×768 Marketing and Storyboard JPEGs decode successfully; the 1920×1080, 24 fps, 7.85-second H.264/AAC storyboard video fully decodes; and the saved project still references the storyboard image and video. The signed-in Codex route retains its real text/structured-planning evidence. No ElevenLabs, fal.ai or World Labs credential is recorded in the current editor profile, so voice, cloud mesh and world generation remain truthful configuration-blocked states; focused checks prove they stop before billable submission without fallback.

Repeatable evidence is under `docs/ui-audit/results/p1-11-provider-output`. This status does not claim real output for the remaining integrated or fixture-tested catalog permutations.

See [provider-output-retest.md](provider-output-retest.md) for current evidence. VEO Studio images are now integrated and live-tested: Chetak base image, reference-based regeneration with two saved versions, and a Marketing thumbnail. Thumbnail save/reload passed after fixing expiring Marketing blob URLs. Voice synthesis, fal.ai mesh builds and Marble worlds reached handled missing-key errors; actual outputs await their provider setup. Storyboard and derivative image dispatch are wired, with individual subfeature output tests still pending.

## Fix and retest results - 6 November 2026

This section supersedes the earlier ISSUE / BLOCKED entries where a successful retest is explicitly recorded. Work was performed on the QA copy; the original Maharana Pratap project was preserved.

| Change | Retest result |
| --- | --- |
| Scene Wall grouping | PASS: screenplay sluglines determine 12 active scenes and all 190 storyboard links. Four additional AI draft cards are parked and preserved. Shot count no longer creates 190 scene placeholders. Unicode sluglines and uneven scene sizes have regression coverage. |
| Reel movement | PASS through the new explicit Move scene to reel selector: moved a scene to Reel 2 and back. Native drag relocation remains unconfirmed; nested drop propagation was corrected. |
| Storyboard PDF | **PASS (P1-13):** the recorded 12-shot case now exports 14 intentional A4-landscape pages—one overview, 12 ordered shot pages, and one labeled continuation for the unusually detailed final shot—instead of 26 browser spill pages. Development and packaged Light/Dark exports plus single-shot, 24-shot uneven-text, Unicode and missing-media fixtures pass rendered geometry, bounds, order, ownership, page-number and visual checks. |
| Signed-in Codex text routing | PASS: added Settings > Local agents > Pipeline text provider. Live What's next, Script Doctor and deep context extraction returned results using Codex CLI login. JSON responses are validated. Media/tool requests retain their own provider. |
| P1-10 shared production text | PASS (11 November 2026): Gemini API, local/OpenAI-compatible and signed-in Codex are explicit global/project choices. Director plans and manual imports are validated and previewed before application; stable shot/media data is preserved; unavailable routes fail visibly without paid fallback. A fresh packaged Codex run produced a structured shot plan through the production UI. See `p1-10-shared-text-provider.md`. |
| Full screenplay context | PASS: removed silent script truncation from Doctor, reference extraction and shot planning requests. Doctor retest discussed the ending of the full 25-minute plan. No suggested rewrite was applied. |
| Scrolling and video inspector | PASS: phase changes reset scroll; inspector controls scroll independently, video uses full inspector width, and excessive empty grid spacing is removed. |
| Activity and failure handling | PASS: an unconfigured custom-video request produced one failed Activity task and an inline error while preserving the existing video and usable editor. No new video generation is claimed for this error test. |
| Burst Frame / duration | PASS: incompatible video models are stopped before submission with an exact-five-seconds explanation. Replicate Veo 3.1 requests and UI now agree on eight seconds. A paid Replicate render remains unverified without its token. Custom VEO Studio retains 4/6/8-second options and 1080p. |
| Labels and style | Scene Wall and main Burst Frame controls translated to English; Historical Drama no longer inserts unrelated nineteenth-century Berlin content. Wider timeline/Deliver localization remains incomplete. Progress now says setup ready. |
| Shutdown and settings | PASS: closing the main Windows window exits the Electron process even with hidden helper windows. Single-instance locking prevents competing profiles. Clean close/reopen restored the QA project; Codex selection persisted. Existing VEO Studio URL and 1080p settings were recovered and preserved. |
| Earlier crash/timeline/media fixes | Coverage input, continuity error catches, measured sequential timeline insertion and safe media extensions remain in this change set. Saved QA timeline retains three test clips and two filmed shot paths. |

Validation: final `npm test` completed with **948 passed, 0 failed, 1 skipped** (949 total). The skip requires a native OFX integration environment. Windows fake-host launching, path expectations and CRLF fixture comparisons were made portable. Final `npm run build` and `git diff --check` passed. Existing Vite chunk/configuration warnings remain.

Logs: QA folder `test-results-retest.log` and `build-results-retest.log`. PDF evidence: `exports/retest-contact-sheet.png`, `retest-page-1.png`, `retest-page-2.png`, `retest-page-13.png`.

Remaining limits: image editing/generation, voice, 3D/world and multimodal continuity still require their corresponding configured providers; a Codex text subscription does not supply these services. No claim of exhaustive model coverage, successful external NLE import or a completed 25-minute render is made. The earlier Remaining audit scope list still applies where not superseded above.

## Findings recorded so far

| Stage | Feature | Result | Evidence / limitation |
| --- | --- | --- | --- |
| Project | Isolated copy / load | PASS | QA folder selected through native picker, existing-project confirmation accepted, F: path verified in Project menu. |
| Script | Editor and Story Bible | PASS | Existing 12-scene screenplay loaded; QA title edited visibly. |
| Script | AI Writer | BLOCKED | Generate reports missing Gemini API key or local model. Codex Assistant selection does not route this button. |
| Script | What's Next, Script Doctor, Analyze Script | BLOCKED | Actions invoked; missing Gemini/local text provider message. |
| Script | Persona JSON import | PASS | Invalid JSON rejected; valid custom QA Historical Cinema persona imported and selected. |
| Script | Persona stacks | PASS | QA Dawn Cinema saved and shown with Load / Apply to All Shots controls. Applying to all 190 shots not yet tested. |
| Script | Visual preset | PASS WITH CONTENT CAVEAT | Historical Drama appends 19th-century Berlin to the style. This conflicts with sixteenth-century Mewar; QA style corrected manually. |
| Script | Moodboard create/upload | PASS | Imported sample-reference.png; thumbnail and one item visible. |
| Script | Moodboard auto-link | NO MATCH | Action completed with No reliable mappings found; no successful association claimed. |
| Project | Readiness | CONTENT CAVEAT | Shows 100% ready after moodboard upload while 189 videos remain unrendered. It is setup readiness, not film completion. |
| World | Universe | PASS | Name/tone edited; era, technology and conflict loaded. |
| World | Map regions | PASS | Created Mewar kingdom, edited climate/terrain/purpose/notes, dragged marker visibly. |
| World | Map legend | PASS | Entered travel rules. |
| World | Factions | PASS | Created Mewar resistance; edited descriptions and selected Mewar base region. |
| World | Places | PASS | Searched Throne preset, added/customized Gogunda hall, linked it to Mewar. |
| World | Lore | PASS | Added Maharana glossary term and meaning. |
| World | Look | PASS | Entered palette, materials and exclusions. |
| Concept | Character / environment upload | PASS | Local PNG appears in both references; environment front view and dependent controls enabled. |
| Concept | Character sheet | PASS | Edited personality, voice description, backstory, goals, arc and design notes. Voice synthesis not tested. |
| Concept | Image generation | BLOCKED | Missing Gemini API key. |
| Concept | Environment world generation | BLOCKED | Requests World Labs API key and opens Settings. |
| Concept | Build 3D | BLOCKED | Invoked after front-view upload; FAL API key missing. |
| Concept | Add Custom Zone | FIXED / RETEST PASS | Before: window.prompt crashes Electron renderer with prompt() is not supported. After: inline input accepts Enter, normalizes whitespace, adds ridge overlook, clears draft and disables empty add. |
| Concept | Character Angles / Outfits / Ages | OPENED / OUTPUT UNVERIFIED | All tabs opened; outfit generation reports missing Gemini key. Angle/age outputs not verified. |
| Concept | Environment Time of Day | BLOCKED | Regenerate invoked; missing Gemini key. |
| Concept | Props | PASS | Added Chetak's bridle with continuity description. |
| Concept | Branding | PASS (EDITING) | Added film title identity and opened Variations. Generated variants not verified. |
| Project | Crash recovery | PASS (DATA RESTORE) | Reload required reopening recent QA project; saved references and World data restored. Automatic workspace reopening was not verified. |
| Script | TXT import | PASS | Imported the QA scripts/script.txt through the native picker; 3,320 words / 12 scenes retained. Import replaces title with filename `script`; restored QA title manually. PDF/DOCX/OCR imports are not covered by this TXT result. |
| Script | Stack load / apply | PASS (UI) | Loaded QA Dawn Cinema and applied to all shots; director changed to None as stored in that stack. |
| Script | Project grouping | PASS (EDITING) | Entered Pipeline QA / Mewar feature audit. |
| Storyboard | Scene filtering / camera / lens | PASS (UI) | Scene 1 selected; ARRI Alexa 35 / 50mm and Apply to All invoked. Later persona stack intentionally resets camera/lens hints to Auto. |
| Storyboard | Frame upload / Sketch Layout | PASS (UI) | Uploaded S01-01 frame; drew two sketch strokes and saved; Edit Sketch / sketch reference became visible. |
| Storyboard | AI reference re-match | BLOCKED | Missing Gemini API key. Auto-rank and self-refine unavailable without provider. |
| Storyboard | Inpaint | INPUT PASS / OUTPUT BLOCKED | Drew mask, entered prompt, invoked Run Inpaint; missing Replicate token. |
| Storyboard | Relight | INPUT PASS / OUTPUT BLOCKED | Configured environment/notes and invoked relighting; missing Gemini key. |
| Storyboard | Burst Frame | PROMPT PASS / OUTPUT UNVERIFIED | Manual continuity/style accepted; modal reports five seconds, 20 setups, audio off. Mixed German UI. VEO supports 4/6/8 seconds, so this combination needs a compatibility test. |
| Storyboard | PDF export | PASS (P1-13) | Deterministic A4-landscape page units preserve all selected shots, metadata, prompts, frames/aspect ratios and Unicode. The former 12-shot/26-page failure is 14 intentional pages with numbered footers and a labeled continuation; no blank spill, clipping, duplicate or missing shot was found. |
| Director | Scope range / list | PASS | Range 1–2 resolves two of 12 scenes; list 1,3–4 resolves three. |
| Director | Auto-Direct | BLOCKED | Invoked; missing Gemini/local text provider. |
| Scene Wall | Activate / search / inspector | PASS (UI) | Optional feature activated, first slugline edited, ARAVALLI search returned edited card. Disabled afterward to restore normal 12-scene navigation. |
| Scene Wall | Sync from context / sluglines | PASS (P1-12) | Screenplay boundaries now produce 12 stable active scenes, four preserved parked custom/AI cards, and 190 unique storyboard links. Duplicate/Unicode headings, uneven scenes and unmatched explicit associations have deterministic regression coverage. |
| Scene Wall | Drag between reels | PASS (P1-12, packaged UI) | Native drag events move the selected card between reels; the new reel and a Unicode slugline edit persist after save/reopen. Explicit reel selection and keyboard ordering remain available. |
| Filming | Duration / model options | PASS (UI) | Custom self-hosted video exposes 4/6/8 seconds; 6 selected visibly; component reload defaults to 8. |
| Filming + Review | Missing-key continuity review | FIXED / RETEST PASS | Previously unhandled rejection crashed renderer. Both buttons now catch and show inline missing-key error; app stays usable. |
| Review | Project Analysis | BLOCKED | Missing Gemini/local text provider; app remains usable. No analysis report or drift queue generated. |
| Review | Premiere / Resolve XML | FILE PASS / IMPORT UNVERIFIED | Both downloaded FCPXML files parse, contain one clip with 236/30s duration, and reference an existing QA video. No actual Premiere/Resolve application import tested; Premiere compatibility not established by valid FCPXML. |
| Review | Export to Timeline | FIXED / RETEST PASS | Before: added media to bin only, empty sequence, hardcoded 5s. After: measures source duration, appends clips sequentially to unlocked video track, catches metadata errors. UI shows one playable Maharana clip ending 00:00:07:20. |
| Marketing | All five categories | PASS (CREATION) | Created one Movie Poster, Thumbnail, Social Media, Promo Material and Custom asset. Defaults shown include 2:3, 16:9 and 1:1. |
| Marketing | Poster metadata / upload | PASS (UI) | Edited name/prompt, entered script excerpt, toggled concept and shot-11 links, uploaded sample PNG; thumbnail visible. |
| Marketing | AI output | UNVERIFIED | Generate invoked, but no generated result verified. Uploaded image is a fixture, not proof of image generation. |
| Project | Format switching | PASS (UI) | Selected all seven formats: Feature / Series, Short film, Microdrama, Commercial, Music video, Documentary, Social clip. Descriptions changed appropriately; restored Feature / Series. This does not establish generated output quality for each format. |
| Filming | Manual motion / movement preset | PASS | Entered motion prompt on S01-12; Zoom In selection appended camera movement text. |
| Filming | Start-frame guide / VEO image-to-video | PASS | Uploaded PNG start frame; Film Shot completed job_0a708473978d. QA video saved to media/videos/storyboards/shot_12_video.mp4. Fully decoded with FFmpeg: H.264 1920×1080, 24fps, 7.85s, AAC stereo. No end-frame behavior claimed. |
| Project | Explicit save / close / reopen | PASS | Reopened QA folder through recent-project card. 190 shots, two video paths, S01-01 sketch and Burst settings, five Marketing assets and QA project grouping persisted. Timeline clip persisted. |
| Review | Batch timeline handoff | PASS | Exported both rendered shots after the existing test clip: 3 clips total, sequential ranges 0–7.85–15.70–23.55 seconds. Repeated export intentionally appends duplicates; it is not a replace operation. |
| Persistence | Ellipsis media names | FIXED / RETEST PASS | resolveExtension treated trailing `...` as an empty extension. Saved records ended in a dot; FFmpeg could not open those paths after reload. Reject empty/non-alphanumeric suffixes, fall back to MIME/media type. Re-save/reload produces .mp4 paths; subsequent delivery succeeds. |
| Deliver | 1080p MP4 export | PASS | QA timeline exported to exports/pipeline-qa-1080p.mp4. 38,531,899 bytes; H.264 High 1920×1080, 30fps, AAC 48kHz stereo, 23.57s. Entire file decoded successfully with FFmpeg. This is an assembly test with a repeated shot, not a finished film. |
| Activity | Render task visibility | CONCERN | VEO shot showed Filming in progress while main Activity area showed no corresponding task. VEO engine log did show queued/generating/upscaling/completed. |

## Fix validation

- Custom coverage input replaces unsupported browser prompt in `src/workspaces/ProjectHubWorkspace.tsx`.
- `npx tsc -p tsconfig.build.json --noEmit` passed.
- Live desktop regression: added `  ridge   overlook  ` using Enter; visible chip is `ridge overlook`; no renderer crash.
- Both continuity-review buttons catch missing-key failures; live retests preserve the renderer.
- Timeline handoff now measures actual video duration and appends a batch sequentially, rather than only populating the media bin. Live single-clip retest displays the original video in the program monitor.
- Added `getFileExtension` utility and two regression tests covering ellipsis/invalid names and valid mixed-case extensions; both pass. Saving and reopening corrected the bad paths; real FFmpeg export then passed.
- `npm run build` passed (TypeScript, Vite and Electron main). Existing Vite configuration/chunk warnings remain.

## Export artifacts

- Storyboard PDF: QA folder `exports/maharana-pratap-unbowed-pipeline-qa-storyboard.pdf` (selected scene 1 only).
- Rendered PDF evidence: QA folder `exports/qa-pdf-page-1.png`, `qa-pdf-page-14.png`, `qa-pdf-page-26.png`.
- XMLs: `C:\Users\Eternal\Downloads\maharana-pratap-unbowed-pipeline-qa_premiere.fcpxml` and `_resolve.fcpxml`.
- The 190-shot / 25-minute plan is not a rendered 25-minute film. Original project remains preserved.
- New QA VEO result: `media/videos/storyboards/shot_12_video.mp4` in the QA folder; 10,699,910 bytes, job `job_0a708473978d`.
- Final assembly test: QA folder `exports/pipeline-qa-1080p.mp4`; deliberately contains one previous clip plus a two-shot append test. Do not label it the 25-minute deliverable.

## Original findings before the fix/retest pass

The findings below are historical; see the current fix/retest results at the top of this report.

### Original outstanding issues and prerequisites

1. **Resolved by P1-12:** Scene Wall grouping/sync now retains 12 active screenplay scenes, four parked drafts and all 190 shot links; packaged reel/filter/drag/save-reopen checks pass.
2. **Resolved by P1-13:** Storyboard PDF pagination now produces explicit cover, shot and labeled continuation pages. The former 12-shot/26-page sparse result is 14 intentional pages and passes development/packaged rendered-page audits.
3. Provider routing: Codex is signed in for Assistant/MCP use, but native AI Writer/Doctor/analysis/Director buttons still request Gemini or a configured local text model. Subscription login is not presently a universal provider for these buttons.
4. Image/edit/3D/world/voice outputs need the corresponding configured provider (e.g. Gemini, Replicate, FAL, World Labs, voice service). VEO video success does not establish these capabilities.
5. Mixed English/German labels appear in Burst Frame, Scene Wall, timeline and Deliver. Historical Drama preset contains unrelated 19th-century Berlin text.
6. Setup readiness is not production completion. Only two of 190 planned shots are rendered in QA.
7. Cross-stage scroll retention can hide controls; some lower inspector controls required keyboard focus navigation. Treat as a usability follow-up, not a failed button solely because automation initially clicked offscreen.

## Provider continuation ? 2026-11-07

VEO image, age, outfit, relight, storyboard and angle/coverage output retests are recorded in [provider-output-retest.md](provider-output-retest.md). That report includes visual failures, corrections and the current test totals. Voice/3D/World Labs outputs remain deferred at the user's request.

## Remaining audit scope

The audit is not an exhaustive green check. Remaining operations include PDF/DOCX/image script import; persona custom-prompt editing; destructive reference/shot actions; character age/angle/outfit outputs and voice synthesis; all image-model permutations; Director live conversation/audio/snapshots; Marketing generated variants; full-film render and actual NLE import. P1-12 separately closes Scene Wall synchronization, reel/filter/drag/parking, edit, persistence and layout coverage. Missing providers prevent successful generation checks and downstream quality checks. Other untested branches must remain UNVERIFIED rather than counted as working.
