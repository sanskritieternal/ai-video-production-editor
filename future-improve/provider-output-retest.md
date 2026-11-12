# Image, voice and 3D provider retest - 7 November 2026

QA project: `F:\ai-video-production-editor-qa\pipeline-audit-2026-11-06`. The original project in Documents was preserved.

## Provider inventory

The editor reports 0 of 14 cloud providers connected. The separate existing local VEO Studio connection is configured and operational. No image service answered the checked loopback endpoints on ports 8188, 7860 or 8000; this does not rule out another non-default installation.

VEO Studio's running `/docs` documents `/v1/image/text` and `/v1/image/image` in addition to the video API. Its documented API has no standalone speech or 3D endpoint. The editor had exposed only its video integration.

## Implemented and exercised

Added **VEO Studio Nano Banana Pro** as an explicit pipeline image choice in Concept, Storyboard and Marketing. It reuses the existing saved URL/key; credentials stay on the local API requests and are not forwarded to media downloads. Reference editing, character age/outfit/angle render dispatch, storyboard render dispatch and marketing render dispatch can use the adapter. Dispatch coverage does not establish live success for every subfeature.

The adapter validates inputs, uses the documented text/reference endpoints, polls the returned job, handles failed or unfinished jobs without resubmission, and validates downloaded image MIME types. Cinemascope requests use 16:9 generation followed by the existing crop; 2:3 marketing posters use 3:4 generation followed by a 2:3 crop. Image quality is original.

| Feature | Result | Evidence |
| --- | --- | --- |
| Concept base image | PASS - real output | Chetak generated through the UI with the saved VEO connection. JPEG 1376 x 768, 835,990 bytes, decoded and visually inspected. |
| Concept reference-based regeneration | PASS - real output | Generate again used the existing image and preserved two versions. Second JPEG 1376 x 586, 193,143 bytes; dimensions reflect the selected 2.35:1 crop. UI shows 2/2. |
| Marketing thumbnail | PASS - real output and reload | Thumbnail 1 generated via VEO Studio; JPEG 1376 x 768, 750,024 bytes. Explicit save, renderer reload, QA reopening and thumbnail display passed. Standalone inspection copy: `exports/marketing-thumbnail-retest.jpg`. |
| Voice list | BLOCKED - validation handled | Fetch Voices reports missing ElevenLabs key without a renderer crash. |
| Shot voice synthesis | BLOCKED - validation handled | Entered a short English voiceover on S01-01, selected Maharana Pratap explicitly, and invoked Generate Voiceover. Missing ElevenLabs key shown; no audio generated. Text/selection retained as QA fixture. |
| Environment Hunyuan3D v3 build | BLOCKED - validation handled | Invoked Build 3D with an existing base image. Missing fal.ai key reported, failed Activity task recorded, editor usable. No mesh generated. |
| Marble explorable world | BLOCKED - validation handled | Generate World reports missing World Labs key and opens Settings. No world generated. |

Image files are under `media/images/references/character_chetak_char_1793971561761_v1.jpg` and `_v2.jpg` in the QA project.

A further persistence bug was fixed: Marketing generated images could be saved as expiring blob URLs. Project save now converts those image URLs and all prior versions to persistent image data, preserves originals, and clears transient generating flags. A regression test revokes the object URL and verifies the saved image is still readable. Marketing generation failures now reach the pipeline error banner.

## Remaining output verification

Provide existing credentials locally in **Settings > AI providers** to continue:

- **ElevenLabs:** character voice list and pipeline shot voiceover, audio playback/duration, save/reload and timeline insertion.
- **fal.ai:** Hunyuan3D v3, Rodin v2.5 or Trellis 2 environment mesh generation and downstream mesh viewing/persistence.
- **World Labs:** Marble world generation and returned panorama/splat/mesh/viewer assets.

No credentials should be pasted into chat. Adding an unrelated image provider is unnecessary for the verified VEO image path. Character age/outfit/angle outputs, dedicated inpainting/relighting, every image-model permutation and 3D quality remain unverified until each is actually exercised. Those statuses are not changed to PASS by mocked service tests.

## Automated checks

Full suite: 953 tests, 952 passed, 0 failed, 1 native OFX integration test skipped. New adapter tests cover actual request shapes with injected transports, failed/unfinished jobs, invalid credentials/aspect ratios, wrong download media types and credential-free downloads. Existing downloader tests now cover image MIME acceptance and rejection of video for an image request.

Logs in QA folder: `test-provider-retest.log`, `build-provider-retest.log`.

Current scope: the user has no fal.ai or ElevenLabs keys and explicitly chose VEO Studio plus Codex. Voice, cloud mesh and explorable-world output tests are deferred until later provider setup. No additional keys are requested for the current work.


## VEO/Codex continuation ? 2026-11-07

The user deferred additional providers. This continuation uses the existing VEO Studio and signed-in Codex configuration only; the original project remains preserved and output changes are in the Pipeline QA copy.

Verified live in the desktop pipeline:
- Character Ages: Maharana Pratap base age 35, age-55 variant generated by VEO and displayed. Fixed age variants to persist image data and version history rather than expiring renderer object URLs. Ages now opens its own controls without rendering the entire base-reference grid first.
- Character Outfits: Codex inferred the practical Rajput armor outfit. An existing clothed character reference was used as its base. VEO rendered the outfit; it survived reopening the QA project. The optional FAL swimsuit generator was not used or verified.
- Review: full-project Codex analysis returned score 7 and feedback covering the 25-minute plan and 190 shots. Removed the 5,000-character script cutoff. This is a description-based review, not approval of unseen footage.
- Storyboard: S01-02 generated through VEO and saved to `media/images/storyboards/shot_02_image_v1.jpg`. Continuity was explicitly set to Force Off for this direct-render test; the earlier automatic continuity preflight stalled before API submission and remains a separate retest item.
- Relight: VEO Studio Nano Banana Pro added to reference/shot relight models. A Maharana Pratap reference relight completed and appeared as a second reference version. Save/reload verification is recorded below when complete.

Other fixes: separate the existing Nano/Gemini routes from the new VEO edit route; surface outfit generation errors in the pipeline; repair light-theme wardrobe/relight backgrounds; wrap and scroll storyboard image actions so Generate is accessible in short previews; use reference-card widths that keep action buttons inside their cards. Added a read-only VEO job-status button that does not submit renders or expose authentication values.

Machine recovery: C: was full, preventing computer-control services from starting. The disposable npm `_npx` cache was moved, not deleted, to `F:/ai-video-production-editor-qa/maintenance-cache-backup-2026-11-07/npx-cache`, freeing approximately 4 GB. Project files and credentials were not moved.

Latest automated suite: 954 tests, 953 passed, 0 failed, 1 skipped. Logs: `test-veo-remaining.log` and `build-veo-remaining.log` in the QA folder. Provider-specific voice, 3D, World Labs, masked inpainting and unexercised model permutations remain unverified.


### Visual retest findings and corrections

- S01-02 first output was a Pratap close-up instead of the specified grass insert: visual FAIL, despite successful API/download/save. Added an authoritative visual-action instruction for labelled storyboard prompts so cast references and offscreen sound do not introduce extra subjects. Retested at 16:9: `shot_02_image_v2.jpg`, 1376 x 768, now shows dry grass and the Aravalli landscape with no people or horse. Original failed output remains as version 1.
- Generated four angle views for each of the two characters with base images. This exposed full-body cinematic cropping and Chetak's close-up incorrectly depicting a human/story event. Character angles now request native portrait 3:4 and bypass the storyboard crop. Turnaround prompts isolate the requested subject and its appearance rather than replaying narrative reference prompts. A new Chetak close-up is an isolated horse portrait, 896 x 1200, visually checked. Earlier outputs are retained in reference image versions; selected angle sets may replace the previous angle library.
- Generated and saved eight AI-planned Aravalli coverage views, including the manual ridge-overlook requirement. Reviewed contact sheet: `exports/environment-coverage-contact.jpg`. The views include screenplay characters and staging; this verifies coverage generation/persistence, not a clean environment plate, calibrated geometry or 3D reconstruction quality.
- Character sheet and relight dialogs now use readable theme backgrounds. Character angle batches can continue in the background, with duplicate batch submission disabled while character angles are generating.
- Age-version save was rechecked: one durable data URL version and zero blob URL versions. Reference generation flags are cleared in saved project data so reopening cannot restore a stale busy state.

Latest automated suite after the visual-action regression tests: **956 tests, 955 passed, 0 failed, 1 skipped**. Production build and diff checks pass. No external provider credentials were added.


### Final save/reopen result

The Pratap left-side retest is 896 x 1200 with the entire figure, head and boots visible. Chetak's latest close-up is an isolated horse portrait. Both were visible again after a full renderer reload and reopening the QA folder.

The reload test exposed and fixed another persistence defect: angle metadata retained expired blob URLs even though the image files were saved. Save now records corresponding relative image paths in angle metadata; load remaps metadata to resolved local asset URLs for references and outfits. A regression test covers stale URLs, missing images and preserved angle labels/yaw. Reopened previews now display correctly.

Final checks: **957 tests, 956 passed, 0 failed, 1 skipped**; production build and `git diff --check` passed. Earlier totals in this report describe earlier passes. The original project is unchanged. Additional image/model permutations, automatic previous-shot continuity preflight, voice/3D/world outputs and the full 25-minute film remain outside the verified output set.
