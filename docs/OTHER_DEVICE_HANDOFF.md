# Other-device handoff: AI provider defaults and custom video

**Current status (2026-11-06):** VEO Studio v1.5.8 is integrated and verified with real text-to-video and image-to-video jobs in the desktop editor. Both clips downloaded, played and saved with a separate test project. VEO defaults are **1080p and 8 seconds**. See the evidence and limitations below; another device still needs its own running VEO API Engine, URL and locally entered key.

## VEO Studio integration update (2026-11-06)

The service has now been identified as **VEO Studio v1.5.8**, with documentation
observed at `http://127.0.0.1:51008/docs` and API base URL
`http://127.0.0.1:51008/v1`. Its unauthenticated health endpoint reported
`{"status":"ok","engine":"running"}`. The API contract was read from the running
software before implementation.

Implementation branch: `feat/veo-studio-integration`. The integration commit can be
identified with `git log -1 --format="%h %s"`; its subject is
`Integrate VEO Studio video API with secure downloads and 1080p defaults`.

- Settings now has a VEO Studio API type with a local URL, API key and 720p/1080p quality.
- Text/image video submission uses separate documented endpoints, one clip per job,
  supported durations 4/6/8 seconds, and `done`/`success` polling every 15 seconds.
- API authentication remains local. A separate Electron downloader handles approved
  HTTPS Google media URLs without forwarding API keys; it validates redirects and
  enforces response type, size and time limits. Generic adapter restrictions remain.
- Focused verification passed: the original 38 tests plus eight VEO service/download
  tests. The production web/Electron build passed. The existing provider UI smoke
  test passed, including the expanded VEO-specific checks for preset persistence,
  quality, supported durations and video aspect ratios.
- Full suite at this stage: 936 tests, 927 passed, 8 failed, 1 skipped (before the
  additional redirect test was added). Failures were in OFX fake-host startup/path
  behavior and film-emulation fixture line endings, outside the modified VEO code.
- **On another device:** enter the key locally, run VEO Studio's API Engine, confirm
  the current port, and repeat a real generation/playback/save test. Credentials and
  the temporary verification media are not transferred through Git.

### Live text-to-video evidence

- VEO settings were saved locally and reopened to verify **1080p**. Both workspaces
  now start VEO at **8 seconds**, retaining 4/6 second manual choices.
- Real job `job_0b7069a8db0d` was accepted, polled through queued/running to successful
  completion, downloaded through Electron and played visibly in the editor.
- Prompt: a red paper boat drifting on a calm blue pond in soft morning light,
  static camera, gentle ripples, no text. Requested one 8-second 16:9 1080p clip.
- The actual download host was `flow-content.google`; it is now allowed exactly,
  with no subdomain wildcard. Google's [.google registration policy](https://www.registry.google/policies/registration/google/)
  restricts this domain suffix to Google and its affiliates. The initial download
  rejection was recovered by polling/downloading the same job, without resubmission.
- A **Resume an existing VEO job** field supports this recovery in Video Generation.
- Explicit project save wrote the MP4 under `media/videos/` and recorded a relative
  media path in `project.json` in a separate temporary verification project.
- FFmpeg inspection: H.264, **1920×1080**, **24 fps**, actual duration **7.85 seconds**
  for the requested 8 seconds. The adapter does not pad or transcode VEO's output.
- Reloaded the editor, selected the existing temporary project and loaded its saved
  `project.json`; the clip remained available from its local MP4 path.
- Real image-to-video job `job_c74126dc51a0` also completed, downloaded, played and
  saved. Its reference was a PNG frame extracted from the first test clip. Prompt:
  the same red paper boat drifting right, same morning light, static camera, no text.
- Both saved files were independently inspected: H.264, 1920×1080, 24 fps, 7.85 seconds.
  The saved project contains both relative media paths and no VEO credential pattern.
- Final UI smoke checks passed for VEO preset/quality persistence, eight-second
  defaults in Video Generation and Project Hub, supported duration/aspect choices,
  and existing provider-default versus manual/project-override behavior.
- The API manages the underlying video model automatically; its exact model ID was
  not exposed by these generation responses. First/last frames, ingredients, batch
  generation and VEO image generation are outside this video integration's scope.
- The separate verification project is in the device's temporary directory as
  `avpe-veo-live-project`. Preserve it elsewhere if keeping the example clips matters.

See [model-providers.md](model-providers.md#veo-studio-local-api) for configuration
and current scope. Never copy the API key embedded in VEO's documentation examples
into repository files or test artifacts.

## First: transfer the work safely

### Current checkout verification (2026-11-06)

- Verified commit: `913be29` (`Add AI provider defaults and custom video adapter`). The working tree was clean before this verification note.
- `origin` already points to `https://github.com/sanskritieternal/ai-video-production-editor.git`; the original transfer warnings below describe the earlier device state.
- Node `v24.14.1` and npm `11.11.0` satisfy the package engine requirements. `npm ci` completed successfully.
- All 38 focused tests in the five test files listed below passed. The provider-default UI smoke test passed in Chrome.
- `npm run build` passed, including TypeScript, the web production bundle, and the Electron main-process build. Vite reported configuration, chunk-size, and ineffective dynamic-import warnings.
- The full repository test suite was not rerun. Installation reported 13 dependency vulnerabilities (10 moderate, 3 high); dependencies were not changed by this verification.
- Real video API contract, server identity/address, generation, playback, download, and project save remain unverified. The adapter tests use controlled responses and a test HTTP server, not the user's generation service.

### Original device transfer instructions

This working copy has **uncommitted changes and new files**. Cloning GitHub on another device will not include them until they are reviewed, committed, and pushed to our repository. See [UPSTREAM_UPDATE_POLICY.md](UPSTREAM_UPDATE_POLICY.md) for the repository rules.

1. On this device, inspect `git status --short`, `git diff --check`, and the diff. Ensure no API keys, auth values, `.env.local`, private media, or device-specific settings are staged. Do not post secrets in an issue or pull request.
2. Verify that `https://github.com/sanskritieternal/ai-video-production-editor.git` exists and is accessible with your GitHub account. This checkout currently has `origin` set to `LudwigKienle/ai-video-production-editor`, **not** our repository. Correct remotes as described in the policy; confirm with `git remote -v` before pushing. Do not force-push or overwrite any existing history in our repository.
3. Commit the reviewed code and these handoff docs on an appropriate branch, then push that branch to **our** repository. Open/review a pull request to our `main` if that is your workflow. Record the branch name and commit SHA below.
4. On the other device, clone **our** repository (or fetch the branch if it is already cloned), check out the transferred commit, and run `npm ci`. Use a compatible Node/npm version from `package.json`.
5. Re-enter provider keys and defaults in Settings as needed. They are stored on the original device, not in Git. Run the video server on the other device if using `127.0.0.1`; that address always refers to the device running the app.

On the other device, run `git log -1 --format="%h %s"` after checking out our branch and compare it with the commit reported in the handoff message.

## What is already implemented

- Starting provider defaults for text, image, video, voice, and music, with image/video model defaults and an optional ElevenLabs voice model. Saved project and manual choices take priority.
- Default behavior in Image Generation, Video Generation, Project Hub, and Sound; Sound manual voice/music selections persist per project on each device.
- A configurable local custom-video adapter in Settings. It supports a JSON POST, optional queued-job polling, video URL or download path, base64/direct binary video, duration options, and an optional auth header.
- Local-only endpoint validation and tests. The desktop Electron bridge avoids browser CORS restrictions. The browser fallback may need the server to allow CORS. The custom adapter currently accepts only loopback hosts (`localhost`, `127.0.0.1`, `::1`) and keeps requests on the configured origin; a remote-LAN server needs a deliberate security/design change.
- UI selection of the custom video provider in Video Generation and Project Hub, including configured duration choices.

Relevant code: `src/services/aiProviderDefaults.ts`, `src/services/customVideoAdapter.ts`, `src/services/customVideoEndpoint.ts`, `src/services/localLlmService.ts`, `src/components/ApiKeyModal.tsx`, and the Image/Video/Project Hub/Sound workspaces. See [model-providers.md](model-providers.md) for user-facing settings.

## Repeat API mapping and verification on another device

1. Start the video server and record its local base URL including port, for example `http://127.0.0.1:8000`. Verify it responds locally. A host without a port or API paths is insufficient.
2. Obtain a **redacted** API contract or examples: submit method/path and JSON body; prompt, model, image, duration, and aspect-ratio fields; immediate response; job ID field; status method/path and pending/completed/failed responses; output URL or binary download method/path; supported durations; content type; and authentication header format. Keep the real secret out of docs and Git.
3. In Settings → AI providers, configure **Custom self-hosted video** to match the server. Supported JSON-body placeholders are `{{prompt}}`, `{{model}}`, `{{durationSeconds}}`, `{{aspectRatio}}`, `{{imageBase64}}`, and `{{imageMimeType}}`. Paths may also use `{{jobId}}`. Set response field paths (for example `data.id`), completion/failure values, polling, and supported durations as required. Validate and save.
4. If the server's contract cannot be represented by these settings (for example multipart upload, WebSocket events, non-GET polling, or a different authentication sequence), adapt `src/services/customVideoAdapter.ts` and its tests for the **documented** contract. Do not guess an endpoint or weaken the loopback/origin restrictions just to make a test pass.
5. Generate one short text-to-video clip in the **desktop app**. If supported, also test image-to-video, status polling, failures, and download. Confirm the video plays and is saved with the project. Check Video Generation and Project Hub both honor default versus explicit project/manual selection.
6. Capture only non-secret evidence in the completion note: server version/model, redacted paths, test inputs, observed result, any limitations, and the commit SHA. If the server cannot run, say exactly what remains untested.

## Verification commands

From the repository root on the other device:

```powershell
npm ci
npm run build:web
node --test src/services/aiProviderDefaults.test.ts src/services/customVideoAdapter.test.ts src/services/customVideoEndpoint.test.ts src/services/soundProviderPrefs.test.ts src/services/localLlmService.test.ts
npm run test:provider-defaults:ui
git diff --check
```

The UI smoke test requires local Google Chrome. Run `npm run build` for the Electron main-process build, then test live generation in the desktop app. The focused provider tests and UI smoke test passed on the first device before handoff. The full repository test suite had unrelated failures in native/Photorealizer areas; run it again when practical and distinguish existing failures from regressions.

## Completion criteria

- The custom adapter matches the real API contract; no secrets are committed.
- A real video generation, download, playback, and project save succeed on the other device.
- Provider defaults and manual/project overrides still work after the API-specific change.
- Builds and focused tests pass, and any other failures or unsupported server features are documented.

Only then is the custom-video part of the goal complete. Future original-repository features should be audited under [UPSTREAM_UPDATE_POLICY.md](UPSTREAM_UPDATE_POLICY.md) before integration.
