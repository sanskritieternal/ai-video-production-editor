# Where this fork intentionally differs from upstream

This is the list the [upstream update policy](UPSTREAM_UPDATE_POLICY.md) asks for (audit finding F-044). Read it before you merge, cherry-pick or copy anything from [LudwigKienle/ai-video-production-editor](https://github.com/LudwigKienle/ai-video-production-editor).

**The rule:** never take a whole file from upstream for any file named in part 1 or part 2 below. Read the upstream change, then port the idea by hand into our version of the file, and keep our protections. A clean Git merge does not prove the protections survived.

Compared on 2026-12-08: our `main` at version 3.2.224 against upstream `main` at `d18345d` (2026-12-08), whose `package.json` still says 3.4.0. The audit of 2026-12-04 looked at upstream `fbfd0d5`. See part 6 for what this comparison could and could not check.

## 1. Files that exist only in this fork (security and safety)

None of these files exist in upstream's `electron/` folder. A merge never conflicts on them, so the danger is the other way round: an upstream change to `main.js` or `preload.js` that bypasses them.

| File | What it protects |
| --- | --- |
| `electron/ipc-sender-guard.js` | Every IPC handler only answers the editor's own main frame. Installed first thing in `main.js` (`installIpcSenderGuard`). |
| `electron/secure-network-proxy.js` | Every https request of the page goes through a local bridge that adds the API keys, so the keys never sit in the page. Only approved hosts are reachable. |
| `electron/navigation-guard.js` | Which links may open outside the app (`safeExternalUrl`) and which addresses count as the studio itself (`isStudioNavigation`). |
| `electron/trash-guard.js` | "Delete files too" on a project refuses a folder that is too broad to be a project folder. |
| `electron/project-file-recovery.js` | Project file is written to a temp file, then a backup is kept, so a crash while saving does not lose the project. |
| `electron/redactSecrets.js` | Key and token query parameters are stripped before a message reaches `diagnostics.log`. |
| `electron/comfyui-launch-approval.js` | The exact ComfyUI command line is shown in a native dialog the first time it is used or when it changes. |
| `electron/batch-guard.js` | Keeps the machine awake and checks disk room during long render batches. |
| `electron/export-guard.js` | Checks there is room for the file before an export starts and that the finished file is what was asked for. |
| `electron/tool-target.js` | Picks which window gets an agent tool call (the one that registered the tools), so a minimised editor still answers. |

Each has a test file next to it (`*.test.js`). Do not delete or weaken those tests to make an upstream port fit.

## 2. Files both repositories have, where this fork must win

| File and behaviour | Upstream | This fork |
| --- | --- | --- |
| `electron/main.js`, main window | No `sandbox` setting stated | `sandbox: true`, `nodeIntegration: false`, `contextIsolation: true` (audit F-002) |
| `electron/main.js`, the window that makes PDFs (storyboard export) | `sandbox: false`, `webSecurity: false` | `sandbox: true`, `webSecurity: true`, own `partition: 'pdf-export'` |
| `electron/main.js`, `comfyui:start` | `spawn(..., { shell: true })`: a `&&` or `;` in the command, from settings, a shared project or the `image_gen_set` agent tool, runs as an extra command | `spawn` without a shell, plus the approval dialog in part 1 |
| `electron/main.js` start-up | Does not use them | Installs the sender guard, the secure proxy, navigation guard, trash guard, recovery and redaction from part 1; upstream has none of those files |
| `electron/preload.js` | Exposes upstream's API | Exposes ours; a textual conflict exists here (audit data: 1 hunk) |
| `electron/studio-mcp-server.js` (597 lines here, 570 upstream) | Sends a tool call to the window that registered the tools | Same screenshot tools (ported, tracker APP-316), plus: a call goes to the registering renderer by identity (`tool-target.js`), calls carry `expiresAt` so a frozen editor does not run them late, a caller that hung up is not run, a 503 "still starting" answer, `contextId` per client, `STUDIO_CONNECT_FILE` to move the connection file for a second test editor, a timeout message that says what to check, and our own Settings path in the 401 message |
| `electron/studio-mcp-stdio.js` | Differs; the bridge reads the same `STUDIO_CONNECT_FILE` variable | Ours |
| `package.json`, `package-lock.json`, `CHANGELOG.md`, `RELEASE_PROCESS.md` | Upstream's 3.x line | Our own 3.2.x patch series with a tag per packaged build. Never take upstream's version number or lock file whole. |
| `index.css`, `DESIGN.md`, `studio.html`, `vite.config.ts` | Upstream styling | Tokens and shared buttons guarded by `src/config/designTokens.test.ts`; the limits there only go down |
| `NOTICE`, `AUTHORS.md`, `TRADEMARK.md` | Upstream text | Third-party sections and the author fix are ours; keep upstream's licence and attribution requirements as well |

Other `electron/` files with different content in the two repositories (the reason for each is not written down here; compare before you port): `agent-connect.js`, `audio-mastering-runtime.js`, `audio-remaster-runtime.js`, `entitlements.mac.plist`, `export-render.test.js`, `export-settings.js` and its test, `ffmpeg-handler.js`, `fx-bake.js` and its test, `local-agents.js`, `local-ai.js`, `mcp-client.js`, `ofx/ofxHostClient.test.js`, `sound/mixdown.js` and its test, `surface-map-runtime.js`.

## 3. Product areas that exist only in this fork

Do not let an upstream merge overwrite or "tidy away" these. The audit's protection register lists them as CP-001 to CP-021 in `audit-reports/2026-12-04-cinematic-studio-audit/data/custom_protection_register.json`.

- Script Generator (`src/scriptgen`, `src/workspaces/script-generator`) and the tracker (`tracker/`), `CLAUDE.md`, `AGENTS.md`.
- Per-capability AI provider defaults, project and manual overrides and the custom video endpoint (`src/services/aiProviderDefaults.ts`, `customVideoEndpoint.ts`, the model registry). This is an owner rule, see the policy document.
- Film look layer and look library, caption styles and open fonts, Reel Maker, Promo, Explainer, analysis tools, offline and cloud voice stack, bulk queue, brand kits, speed ramp and rough cut, character sheet, wardrobe and locks, the Project Hub split (`src/workspaces/project-hub`), camera and lens data (`src/data/cameraData.ts`, one source for the editor), i18n additions, and the verification scripts.

## 4. What upstream has that we do not (candidates, not divergence we chose)

These are not protections. They are the open list the owner tracks as L-13 in `tracker/OWNER_TODO.md`. Already ported by hand: clip enable and disable (UP-021), MCP screenshots (UP-022), the drawtext test guard (UP-024), the dropped-frame meter (UP-019, part), the video prompt guide tools (UP-007), SAM Audio and Mirelo SFX (UP-016), Photo documents kept on leaving the page (UP-014), clone stamp options (UP-015) and the magic wand and selection tools (UP-011, part). Per-item decisions are in `audit-reports/2026-12-04-cinematic-studio-audit/data/upstream_adoption_register.json`.

Not ported at the time of writing, by folder: `src/previs`, `src/playback` and `electron/playback-cache.js` (render cache), `src/vr`, `src/media/exr`, `src/setdesign` extras, `src/workspaces/fusion-shared` and `fusion-pro` (Fusion 3D), `src/workspaces/photo-pro` extras, `src/services/localAssetLibrary.ts` with `electron/library-download.js`, the Burst services, `src/services/magi2*`, `src/services/byteplusService.ts`, and `src/workspaces/PrevisWorkspace.tsx`. Porting any of them goes through the audit in the policy document.

## 5. File counts on 2026-12-08

Compared by Git blob id, so a file counts as "identical" only if its content is byte for byte the same after Git's line-ending normalisation.

| Folder | Identical | Different content | Only upstream | Only this fork |
| --- | --- | --- | --- | --- |
| `electron/` | 20 | 21 | 5 | 186 |
| `src/` | 466 | 437 | 229 | 1196 |
| `scripts/` | 39 | 5 | 3 | 96 |
| `docs/` | 54 | 7 | 3 | 65 |
| repository root files | 27 | 17 | 0 | 7 |

Only upstream, in `electron/`: `export-alpha-master.test.js`, `library-download.js` (and its test), `playback-cache.js` (and its test).

## 6. What was not verified

- The audit of 2026-12-04 worked in a shallow clone of upstream (182 commits), so the 31 upstream-only commits and the merge base could not be diffed commit by commit there. This comparison used a depth-1, tree-only fetch of upstream `main` into a throw-away folder. It compares file contents at one moment. It does not show which upstream commit changed which file, who wrote it, or why.
- Nothing here says whether a "different content" file differs because of a security change, a feature, or only formatting. Part 2 names the reason only where the code or the tracker states it.
- The audit's counts (65 files touched by both sides, 33 with textual conflicts, 81 conflict hunks) come from its own dry-run merge and were not repeated. They are against upstream `fbfd0d5`, not today's `d18345d`.
- No upstream code was run. Upstream's tests were not run against our files.
- The audit said our `studio-mcp-server.js` was 392 lines against upstream's 570. It is 597 lines today because of the screenshot port and the call-routing work in the table above; the tool definitions written out in the two files (`studio_screenshot`, `studio_ui_elements`) are the same. The other tools are registered by the editor at run time and were not compared.

## Keeping this list true

When you add a new guard or deliberately diverge from upstream in a shared file, add a row to part 1 or part 2 in the same pull request. When you port something from upstream, move it from part 4 to the "already ported" sentence and record the tracker row.
