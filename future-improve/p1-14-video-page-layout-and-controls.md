# P1-14 — Video page layout and model-specific controls

Status: complete and release-verified on 11 November 2026.

## Completion contract

P1-14 is complete only when the live Video workspace preserves every existing route and input while the controls shown for a selected model match the request actually submitted. Prompt, model, validation, request summary, progress, recovery, results, and cost must remain reachable in Light and Dark themes at desktop, minimum-window, compact, scrolling, and 150% layouts. Development and packaged-app gates must pass without paid generations.

## Implemented

- Preserved all 43 existing video routes and their model selector entries.
- Added a visible request summary for submitted duration, format, resolution, frame rate, audio behavior, and references.
- Removed decorative aspect-ratio selectors from source/provider-controlled routes whose request does not accept that setting.
- Showed start-frame and end-frame upload controls only when the selected route sends them.
- Kept end-frame support for the routes that actually submit it, including Kling O3 and Kling v3 image-to-video.
- Added explicit retry after an error and truthful **Stop waiting** behavior. Stopping prevents a late result from being inserted while warning that an already-submitted provider job may continue.
- Removed the tall sticky action panel that could cover and intercept advanced controls while scrolling.
- Kept generated results, project insertion, library references, storyboard references, Veo elements, Kling controls, Seedance controls, LTX controls, P-Video controls, cost estimates, provider validation, and automation entry points.

## Automated evidence

- `npm run verify:p1-14:video`
  - validates the complete 43-route catalog has explicit duration and format records;
  - rejects known silently ignored format selectors;
  - checks request summary, stop/retry, frame-control truth, and non-covering action layout;
  - exercises 18 representative route/layout/theme combinations in Chromium;
  - captures desktop Light, minimum-window Dark, and compact 150% Light screenshots.
- Full project suite: 1,030 passed, 0 failed, 1 intentionally skipped native-host integration test.
- Production web build: passed.
- Windows production package: passed.
- Packaged app: 2 Light/Dark layouts × 4 representative routes = 8 checks, 0 failures.
- Installer SHA-256: `2C56B3A1A0CF14CD077327D1FC6A0551056AE3B8C5147D561ED4B5A6065A3213`.

## Evidence locations

- Development results: `docs/ui-audit/results/p1-14-video/video-ui.json`
- Development screenshots: `docs/ui-audit/screenshots/p1-14-video/`
- Packaged results: `docs/ui-audit/results/p1-14-video/packaged/packaged-video-ui.json`
- Packaged screenshots: `docs/ui-audit/screenshots/p1-14-video/packaged/`
- Static truth gate: `scripts/verify-p1-14-video-controls.mjs`
- Live UI gate: `scripts/verify-p1-14-video-ui.mjs`
- Packaged UI gate: `scripts/verify-p1-14-packaged.mjs`

No paid provider generation is required for these layout and request-truth gates.
