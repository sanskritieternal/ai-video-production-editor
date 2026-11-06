# Other-device handoff: AI provider defaults and custom video

**Status at handoff:** The provider-defaults and generic self-hosted-video code is implemented locally. The remaining goal work is to connect **your actual video API** and prove a real generation succeeds. The API has only been identified as an "other/custom" service on `127.0.0.1`; its port, endpoints, request/response format, authentication, and running server have not been provided or verified. Do not mark the integration complete from mocked tests alone.

## First: transfer the work safely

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

## Remaining task: map and test the real video API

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
