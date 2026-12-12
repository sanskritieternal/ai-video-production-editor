# Studio Tools: master plan and conflict map (read this before plans 33 and 35 to 39)

Priority: Useful
Size: Programme. Seven plans, built in a fixed order by one or more sessions.
Status: Built: the programme is finished. Plans 33 (Reel Maker, APP-154 and APP-167), 35 (captions, APP-155), 36 (promo templates, APP-156), 37 (explainer videos, APP-157) and 38 (analysis tools, APP-158) are built and on main, the registration seam is `src/workspaces/studioToolsRegistry.ts`, and plan 39 (design system) was decided. Only the paid real-model checks of those plans stay open (see plans 33 and 37 and APP-293). Written 2026-11-27 from a read of the veostudioai.com tools menu (signed-in Free account) and a read of this repository.
Related: [33 Reel Maker](33-reel-maker.md), [35 Caption styles](35-caption-style-library.md), [36 Promo templates](36-promo-templates.md), [37 Explainer videos](37-explainer-videos.md), [38 Analysis tools](38-analysis-tools.md), [39 Design system decision](39-design-system-decision.md).

## 1. What the reference site is (read 2026-11-27)
A web app with a left menu of about 40 tools, credit-metered by plan (the Free account saw "0 / 2 scenes", "0 / 10K TTS characters"). Groups: Video tools, Audio tools, Image tools, YouTube automation, API and MCP, account and billing.

- Read in full: Reel Maker (all four modes), Whiteboard Video, Stickman Video, Promo Templates, Lip Sync, UGC Ads, Multi Character Video, Video Studio, Image to Prompt, Video Master Prompt, Video Breakdown, Multi Character Voice, Templates gallery, Dashboard, MCP page.
- Not seen (locked on the Free plan, or sent back to the dashboard): Video Effects (50 face-tracking effects), ElevenLabs Sound Effects, MCP access.
- Only read as one-line cards: Bulk Videos, First and Last Frame, Bulk Images to Video, ElevenLabs Speech to Speech, Voice Design, Voice Cloning, Niche Finder, SEO, Tags, Channel Analyzer, Google Drive.
- Nothing was generated and no credits were used.

## 2. Map: their tool, what we already have, the decision
| Their tool | What we already have | Decision |
|---|---|---|
| Reel Maker (topic, script, website ad, catalogue) | voice, narrator, music, brand kit, caption timing | Build: plan 33 |
| Caption styles (about 30, burned in) | `toAss` in `src/services/voiceTiming.ts` with one look and a font | Build first: plan 35 |
| Promo Templates | brand kits, ffmpeg export | Build: plan 36 |
| Whiteboard and Stickman video | image generation, voice, captions | Build later: plan 37 |
| Image to Prompt, Video Master Prompt, Video Breakdown | Analysis workspace, image analysis | Small: plan 38 |
| Multi Character Voice | character voices dialog, Voice page | Already covered; check only (plan 38) |
| ElevenLabs clone, speech to speech, SFX | `elevenLabsClone.ts`, `voiceConvertClip.ts`, sound lab | Already covered |
| Video Studio, Bulk Videos, First and Last Frame, Bulk Images to Video, Multi Character Video | VIDEO_GEN, bulk queue, character library | Already covered; compare later |
| Lip Sync, UGC Ads | `ugcAdDemo.ts`, avatar workspace | Partly covered; later, needs a provider decision |
| Video Effects (face-tracking) | fx lab | Not now: needs face tracking, large |
| YouTube Niche, SEO, Tags, Channel | none | Not now: different audience |
| Plans, credits, billing, affiliate, child panel | none | Never: their business model |

## 3. Order of work and why
1. Step 0: the registration seam (section 4). Smallest change, done alone, merged first.
2. Plan 35 Caption styles. Reel, explainer and promo all need it; it also works alone on any clip.
3. Plan 33 Reel Maker phase 1.
4. Plan 36 Promo templates.
5. Plan 38 Analysis tools (small; any time after step 0).
6. Plan 37 Explainer videos.
7. Plan 33 phases 2 to 4 (website ad, catalogue, versions, presenter).

Steps 3, 4 and 5 can run in separate sessions at the same time once 0 and 2 are merged, because they touch different folders.

## 4. How to avoid conflicts (rules for every session)
Facts from the repo: `src/App.tsx` is 10,441 lines; the workspace names are one union in `src/types.ts` (`Workspace`); the left menu comes from `src/config/workspaceNav` and `src/components/AppSidebar.tsx`; tokens are in `src/index.css`; feature folders already exist (`src/shotdesigner`, `src/setdesign`, `src/scene`); Electron work lives in `electron/*.js` with a `.test.js` beside each.

1. **One folder per module.** Reel Maker: `src/reel/` and `electron/reel-*.js`. Caption styles: `src/captionStyles/`. Promo: `src/promo/`. Explainer: `src/explainer/`. Analysis: `src/analysisTools/`. A module never imports from another module's folder; shared things live in the shared places below.
2. **Registration seam first (step 0).** Today a new workspace edits `types.ts`, `App.tsx` (an import and a `case`) and the nav config, which is where parallel sessions collide. Step 0 adds `src/workspaces/studioToolsRegistry.ts`, a list of `{ id, label, group, icon, load }` (lazy import), and makes `App.tsx` render any registered id with one generic case. Each later module appends one line to that list and edits nothing else for its screen. First check how `workspaceNav` resolves items; if it cannot take a registry, step 0 instead adds all the module ids and cases in one change.
3. **Shared pieces have one owner each.**
   - Caption looks: plan 35 owns `src/captionStyles/` and the `AssLook` extension in `voiceTiming.ts`. Others only call `formatCaptions` with a style id.
   - Tokens and theme: only plan 39 touches `src/index.css`, and only to add tokens. Modules use existing tokens and keep any CSS in a file inside their folder.
   - Rendering: a new `electron/studio-render.js` (owned by plan 33, reused by 36 and 37) with one IPC channel per job type. Helpers needed from `ffmpeg-handler.js` or `export-render.js` are exported in one small change merged before the others start.
   - `src/types.ts`: only step 0 touches the `Workspace` union; module types live in their folder.
4. **Tracker and changelog.** Each module adds its own row at the bottom of `tracker/APP.md` with the ID reserved here: APP-154 Reel Maker, APP-155 caption styles, APP-156 promo templates, APP-157 explainer videos, APP-158 analysis tools, APP-159 design system decision. Rebuild `MASTER.md` after rebasing, never by hand. Changelog sections and version numbers are taken at release time against `origin/main`, as in RELEASE_PROCESS.md.
5. **A worktree per session**, branch `feat/<module>`, rebased on `origin/main` before any version bump. A session that needs a change in a piece owned by another plan sends that change as its own small change first, or stops and asks.
6. **Tests sit next to the code** and run with `npm test`; the typecheck is `npx tsc -p tsconfig.build.json --noEmit`.

## 5. What we copy and what we do not
- We copy ideas: the workflow, the field list, the kinds of styles. We do not copy their names, logo, wording, template artwork or their voice brand ("Zea Speech"). Every style and template gets our own name and our own artwork.
- Every generated script keeps the truthfulness line from the reference ("never claim facts or offers that are not true"), and a product ad shows the user the facts it will use before it writes.
- Their credits, plan limits and daily quotas are not copied; our app uses the user's own provider keys.
- Provider costs (voice, image, video, lip-sync) are shown before a run, as the bulk queue already does (`batchEstimate`).

## 6. Done when (programme)
Plans 35, 33 (phase 1), 36 and 38 are built and checked live, each with a report in `qa-reports/`; plan 37 and the later phases are either built or have a written reason to wait.
