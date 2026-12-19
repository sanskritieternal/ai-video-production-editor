# Plan 100: Project Setup page (step 0 of the pipeline)

Status: built 2026-12-19 on branch claude/project-setup (see "What was built, and where it differs from this plan" at the end). A mockup exists at `future-improvements/mockups/project-setup.html` (v3, owner-reviewed 2026-12-19). Date: 2026-12-19.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-959. Source: owner message 2026-12-19 ("set some project settings from the start, in a new pipeline page, connected with the pages where they sit now").

## What the owner asked

- A new first page, **Project Setup**, in the sidebar. A new project opens on it. **Owner**.
- It holds the settings that sit on the pipeline pages today: generation at the same time, picture model and resolution, video model and resolution, voice, context memory, and more. Each field shows on **both** the Setup page and its pipeline page and is the **same stored value**: change it in either place and both update. **Owner**.
- Saved **per project**; a new project starts from the owner's own defaults ("Save as my defaults", "Use my defaults", "Copy from another project"). **Owner**.
- Fields to include (first build), all chosen by the owner:
  - Generation speed: pictures at once and clips at once as two settings, 1 to 32, plus "when a limit is hit".
  - **Limit spending** as a toggle: off = unlimited; on = an amount box. **Owner**.
  - Pictures: reference model, storyboard model, resolution (SD, HD, 1K, 2K, 4K, 8K), aspect ratio (the app's own list, not a new one).
  - Clips: video model, resolution (480p to 4K, and 8K greyed out), seconds per clip (the model's own lengths, which can reach 45 s on a model that makes it, plus Auto and Custom; a longer length is a separate "chain N clips" choice), frame chaining.
  - Voice and narrator: voice mode (Automatic, Video model speaks, Recorded voiceover, No voice), language, provider with voice ID, off-screen narrator and its length, "one voice per character" rule. The per-character voices stay in the character sheet; the Setup page lists them read-only with an "Edit in character sheet" link. **Owner**.
  - Music card: mode (None, Auto-pick, Own file, Generate), file, volume, ducking, fades; linked to the existing Music setting on Filming.
  - Memory, look and checks: context memory, film look, auto-fix continuity (Storyboard, Filming), vision review model, reference ranking model.
  - Quality preset (Draft, Standard, Final, Custom) and export target (YouTube, Reels, and so on).
- Every model dropdown gets a **search box and a scroll list** (recent and favourites first), because lists can reach 20 to 30 or more models. **Owner**.
- **Unsupported options are greyed out with a reason** (for example 4K on a model that cannot make it). **Owner**.
- **Upload and auto-fill:** drop a script package folder or files on the page and fill the fields the package carries, as the existing script package import does. Default is *fill empty fields only*; the owner can pick *overwrite all* or *ask per field* at drop time, and afterwards each row shows package value next to the owner's value with "Use package value" or "Revert", plus "Overwrite all with package values" and "Undo import". **Owner**.
- **Manual or Autonomous** sits under "Save and go to Script" and covers every next step (Script, Concept, Storyboard, Filming, Voice, Music, Export), not only the next one. Autonomous has a "Pause for my OK" choice (never, before each step, before spending) and stays inside the spending cap. **Owner** (the default pause is before each step).

## What exists (read 2026-12-19, nothing run)

| Part | Where | Notes |
|---|---|---|
| Per-project Hub prefs | `src/workspaces/project-hub/hubPrefs.ts` (`ProjectHubUiPrefs`, localStorage key `project_hub_ui_prefs_v1`, scoped) | Holds `referenceImageModel`, `marketingImageModel`, `videoModel`, `useGeminiContextMemory`, `useStoryboardContinuityAutoRefine`, `useFilmingContinuityAutoRefine`, `visionReviewSelection`, `rankingSelection`. Saved in the browser store, not in the project file. |
| Generation at the same time | `src/services/generationLanes.ts`, `src/hooks/useGenerationLanes.ts` | One app-wide number, 1 to 32, key `generation_lanes_v1`. APP-957 (branch tip `4cfcdf76`) separates places for pictures and clips. |
| Per-model facts | `src/data/videoModelFacts.ts` | Durations, aspect ratios, resolutions and capabilities per video model (4, 6, 8 s on veo-3.1-lite; 6 to 20 s and 1 to 20 s on others). The source for greying out options. Magi-2 and HappyWan are not in the app (searched 2026-12-19). |
| Production formats | `src/data/productionFormats.ts` | Aspect-ratio and format presets. The source for the aspect-ratio list and export targets. |
| Voice modes | `src/components/NarratorPanel.tsx`, `StoryboardPhase.tsx`, `useShotVideoGeneration.ts` | The Voice dropdown (Automatic, Video model speaks, Recorded voiceover, No voice). |
| Music setting and soundtrack after filming | Plan 70, release 3.2.254 | Already a Music setting on Filming. |
| Script package import | The importer behind "Import script package folder" | The source of the fill rules for the upload. Stage 0 lists which package fields map to which setting. |
| Spending | `src/services/veoStudioPlanLimit.ts`, plan 98 cost ledger | The cap reads the cost the app already records. |

## Design

**One store, two views.** Create `src/services/projectSetup.ts`: a typed `ProjectSetup` record per project with a version number, and a `useProjectSetup(projectId)` hook. Each existing control (on Concept, Storyboard, Filming, Voice, Music) is changed to read and write this record through the hook; it no longer keeps its own copy. The Setup page and the pipeline controls are two views of the same record, so they cannot disagree. An event (as `GENERATION_LANES_EVENT` does) tells open pages to refresh.

**Where it is saved.** In the project file, so it travels with the project, is covered by the project backup and is read by the Script Generator. Migration: when an old project is opened, build its `ProjectSetup` from the values the old controls held (hub prefs, generation lanes, narrator settings) so nothing changes for existing projects. This is the riskiest part; it gets its own stage and tests. Under the repo rule, a new saved field of Project work needs a decision in `src/scriptgen/fieldGuide.ts` (`written`, `planned` or `skipped`), made in the same change.

**Defaults and copy.** "My defaults" is one app-wide `ProjectSetup` template (a new key). A new project copies it. "Copy from another project" copies one project's record. Spending cap, voice IDs and per-character voices are never copied silently from defaults (the first two are listed in the copy dialog).

**Generation lanes.** The app-wide number becomes the default; each project may override it with two values (pictures, clips). A project that has no value follows the default. The cap on the Setup page shows the plan limit read from the provider account.

**Supported options.** A small function `supportedOptions(modelId, kind)` reads `videoModelFacts.ts` (and the image equivalent) and returns the allowed resolutions, durations and aspect ratios. The Setup page and the pipeline pages both use it, so a greyed option is greyed in both places. When the owner changes the model and the current resolution or length is no longer allowed, the page says what it moved to and shows an undo.

**Seconds and long clips.** The Seconds list is built from the chosen model's own lengths (`supportedOptions`), plus Auto and Custom. A model that makes 45 s natively shows 10, 12, 15, 20, 30 and 45 as normal choices. Typing a length above the model's maximum shows a separate "Longer: chain N clips" choice that uses the existing frame chaining and says so on the page, with the usual cost estimate. Auto picks a native length first. Chaining and a native long clip are different things (chaining can drift or show seams; a native long clip may cost, take and behave differently), so the page never mixes them silently.

**Searchable dropdown.** One shared component (`SearchSelect`) with a search box, grouped lists (Recent, Favourites, All), keyboard support and a scroll list. Used on the Setup page first, then swapped into the pipeline pages' model dropdowns. Built once in `index.css` and a shared component, with colours from tokens.

**Upload and auto-fill.** Reuse the script package importer's reader; add a mapping `package field -> ProjectSetup field`. Modes: fill empty only (default), overwrite all, ask per field. Keep an "import record" (field, package value, previous value, result) so Revert, Use package value and Undo import work. A field counts as "empty" if the owner has not set it (so the record needs a `source` per field: default, user or package).

**Manual or Autonomous.** Stored on the project (`runMode`). Autonomous starts the existing Autonomous run engine (`ProjectsTableView.tsx` Autonomous run) from step 1 and carries it through every later step using the saved Setup. It reads the spending cap before every paid step, stops at the cap, and pauses for the owner's OK as chosen. Pause, Resume and Stop use the controls from plan 99. Stage 0 checks how far today's Autonomous run already goes (which steps it covers) before the work is sized.

**Page.** Sidebar page `projectSetup`, first in the pipeline (a new project opens on it; an old project does not). Guide in `docs/pages/PAGE_PROJECT_SETUP.md`. The right-hand panel (at a glance, cost estimate from plan 98's numbers, ready check) reads live values and shows no made-up figures.

## Stages

### Stage 0: map (read only)

- List every control that holds one of the settings (page, file, where it is saved). Write the table here with the storage key for each.
- List the package fields the importer reads and which Setup field each fills.
- Read how far the Autonomous run goes today and which steps it skips.
- Read the image model facts (resolutions per image model) and what `productionFormats.ts` offers, to fix the final aspect-ratio and export-target lists.

Gate: the tables written here, with a list of settings that have no per-model facts (those cannot be greyed and are listed).

### Stage 0b: Magi-2 and HappyWan entries

- Look up each model's own documentation (the maker's page and the provider that hosts it): maximum length, allowed lengths, resolutions, aspect ratios, text-to-video, image-to-video, end frame, audio, price per second, and how it is called (route, request fields, polling or streaming).
- Add built-in entries to `videoModelFacts.ts`, `modelCatalogs.ts` and the Filming model list, through the existing provider adapter path (or a custom endpoint where the provider has no built-in route). A model whose limits cannot be confirmed is added as unverified and says so on the page.
- Tests for the entries and for `supportedOptions` on them.

Gate: both models appear in the Filming model list with correct lengths and sizes; a no-credit check with a fetch stand-in shows the request body and the polling; a real-provider run only with the owner's key and word.

### Stage 1: store and migration (unit tests only)

- `projectSetup.ts`: types, defaults, versioning, `supportedOptions`, per-field `source` (default, user, package), "my defaults", copy-from-project.
- Migration from the old locations, with tests that open old project fixtures and check the values are the same afterwards.
- `fieldGuide.ts` decision for the new saved fields.

Gate: tests for migration, defaults, copy, supported options and the unsupported-then-moved rule; typecheck and the full suite green.

### Stage 2: connect the existing controls

- Move each pipeline control to the store, one page at a time (Concept, Storyboard, Filming, Voice, Music, Projects table), with the "from Project Setup" tag where a field is shared.
- Generation lanes: two project values over the app default.
- No new page yet; behaviour on the pipeline pages stays the same.

Gate: for each page, a test that changing the control changes the store and the reverse; the existing page tests unchanged and green.

### Stage 3: shared dropdown

- `SearchSelect` with tests (search, groups, keyboard, long list). Swap it into the model, voice and look dropdowns on the pipeline pages.

Gate: seen in the dev server in dark and light at 1600 and 1024 wide (`node scripts/audit-ui-pages.mjs`).

### Stage 4: the Setup page

- The page with all sections of the mockup, the sidebar entry, the "new project opens here" rule, defaults and copy buttons, spending-cap toggle, greyed options, ready check, estimate.
- Guide `docs/pages/PAGE_PROJECT_SETUP.md`; page guides for the pages whose controls changed.

Gate: the design token and page-guide tests green; screens seen in dark and light at both widths; a project made from scratch opens on the page and every linked field matches its pipeline page.

### Stage 5: upload and auto-fill

- Drop zone and folder or file chooser; the three modes; the import record, Revert, Use package value, Overwrite all, Undo.

Gate: tests with a real script package fixture (fills empty only, overwrite, ask, undo, a field the owner set by hand is kept); one package imported in the dev server and seen.

### Stage 6: Manual or Autonomous

- `runMode`, the button under Save, the pause choice, the cap check, the hand-off to the Autonomous run engine, plan 99 controls on the run.

Gate: a fake-provider test that runs Script to Export, stops at the cap, pauses before each step and before spending, and resumes. A paid real-provider run only with the owner's word and a small cap.

### Stage 7: docs, release

- `CHANGELOG.md`, version in `package.json`, tracker row Completed saying "checked live" or "unit-tested only" plainly, `npm run tasks`, release process in `RELEASE_PROCESS.md`.

## Owner decisions (2026-12-19)

1. **Long clips:** the Seconds list shows only the lengths the chosen model makes natively (from `videoModelFacts.ts`). When the owner types a length above the model's maximum, a separate **"Longer: chain N clips"** choice appears, never a silent stretch. Auto prefers a native length and chains only as a fallback. **Owner**.
2. **New long-clip models:** **add built-in entries for Magi-2 and HappyWan first** (Stage 0b), with their real lengths, sizes and capabilities looked up from the providers' own documents, so up to 45 s is native where the model makes it. **Owner**.
3. **Autonomous "Pause for my OK":** three choices (never, before each step, before spending); default **before each step**. **Owner**.
4. **Presets:** the owner can edit what Draft, Standard and Final set; saved with "my defaults". **Owner**.
5. **Existing projects:** get the Setup page but still open where they open now; only new projects open on it. **Owner**.
6. **8K video:** shown greyed out with a reason, always visible. **Owner**.

## Risks

- **Migration** (Stage 1) can change how old projects behave if a value is read wrong. Mitigation: fixtures of real projects and a project backup before the first migration.
- **Double sources**: any control left on its old storage breaks the "same value" promise. Mitigation: a test that fails when a setting key is read outside `projectSetup.ts`.
- **Autonomous run spending money**: the cap is checked before every paid step, with a hard stop and a test; real-provider checks need the owner.
- **Parallel sessions** edit the same pages (plans 98 and 99 touch the same controls). Run `git status` before each stage, use a worktree for the stages that edit the pipeline pages, and recheck the free plan, APP and O numbers against `origin/main`.

## What was built, and where it differs from this plan (2026-12-19)

The plan above was the design; the build changed some of it after reading the code:

- **No second store, no migration.** Setup is a Project work step (phase `setup`, first in the panel) that receives the same React state and saved fields the pipeline pages use, so the two views are one value by construction. `src/services/projectSetup.ts` holds only what is new (presets, my defaults, export targets, run mode and pause rule, import planning). Stages 1 and 2 shrank to: per-project saving of picture size, seconds and aspect ratio (they used to reset), "my defaults" applied to a project that has saved nothing, and a number per kind for "at the same time".
- **A hub step, not a sidebar page.** The sidebar-page guide rule therefore does not apply; `docs/pages/PAGE_PROJECT.md` describes the step. A new project (created from the app) opens on Setup; a project opened from the list still lands on Script.
- **"At the same time"** is two app-wide numbers (pictures, clips) because the number follows the provider plan, not the project.
- **Spending limit** is the existing spend guard (`spendGuard.ts`, `maxCost`, 0 = no limit), so it is app-wide and counts since the editor was opened.
- **Not built** (tracker APP-960, APP-961, APP-962): chaining short clips into a longer shot ("Longer: chain N clips"; the page says so and offers models that make the length in one take), Voice, Music and Export steps in the Autonomous run, project language, picture sizes SD/HD/8K (greyed), "when a limit is hit", a cost estimate, music volume and fades on the page.
- **Model entries (stage 0b):** MAGI-2 (4 to 30 s) was already built in; HappyWan (`alibaba/happy-wan`, 2 to 45 s, 480p to 1080p) was added from fal's own schema, with a request-body test. Prices are fal's listed ones and unverified until a real run (O-301).
- **Search boxes:** `SearchSelect` on the Setup page (recent choices first), and a search box inside the three model dropdowns of Concept, Storyboard and Filming.
- **Autonomous pause rule:** `runAutonomousProject` got a `beforeStep` hook; the hook in `useAutonomousRun.ts` pauses the run before a step the saved rule says to wait for, and the Projects page shows Resume.

