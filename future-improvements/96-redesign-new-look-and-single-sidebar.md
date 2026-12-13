# Plan 96: a calmer look and one sidebar, page by page

Status: stages 1 to 9 built 2026-12-13 on branch claude/plan96-redesign-mockups (page chrome on the calm parts; some page bodies, Moodboard, Sound, Import and the Script Generator bodies not redone), unit-tested and typechecked, not yet seen live in the desktop app; stage 10 done 2026-12-13 on the owner's word: calm is now the default style, Vivid and Classic stay selectable. Tracker: APP-781. Owner: O-222, O-223.
Mockups (the design to build from): `design-mockups/` (untracked on 2026-12-13): `00-design-kit.html`, `kit.css`, `shell.js`, `pages/index.html` (54 pages), `PAGE_SPEC.md`, `inventory/` (what the real pages hold), `qa/AUDIT.md` (completeness check).

## Goal

The editor looks and works like one product. Every page uses the same few parts, so nothing feels crowded or different from the page next to it:

1. **One sidebar** instead of the icon rail, the page list and the Project work step column. Grouped, foldable, with the current project on top, a Pinned group, a find box (Ctrl K) and a shrink-to-icons button.
2. **A step panel inside the pipeline pages** (Script to Export), like Settings' section list: AI Chat, project head, progress, Format, the steps, Next step, Setup checklist, Tips, Team and sync.
3. **A calmer look** (neutral base, one indigo accent, status colours only for status), light and dark.
4. **The same page anatomy everywhere**: a sticky action bar with the one main button, settings shown as chips with a folded drawer, a list or grid with an inspector, tools in titled groups with a one-line reason, a "credits" marker on every button that spends credits.

Not a goal: new features. Every control and setting that exists today stays. The only new things are the ones listed under "Additions beyond today's app" below, and each needs the owner's yes.

## What the mockups are, and are not

54 static pages with sample data, built from code inventories and checked against the real `.tsx` text (2026-12-13: 4,094 strings, 98.9% found; the rest are code fragments). Checked in a browser at 1600 and 1024 wide, light and dark: no script errors, no overflow. They are **not** working screens: long option lists are shortened ("all N in the real list"), 3D, canvases, scopes and graphs are drawings, and three pages were built without reading their source in full. Each page ends with Coverage notes that say what was merged, moved or not placed. A page is rebuilt from the real source in its own pull request; the mockup is the picture, the source decides what exists.

## Main decision: a new design style, not a rewrite

The app already has a style system (`src/config/designStyles.ts`: classic, vivid, studio, clean, cinema, blocks, playful; a `layout: 'rail'` option; the Design system page applies them live). So:

- The new look becomes **one more style** (working name `calm`) with a **new layout** (`layout: 'single'`). It is switchable on the Design system page from the first stage, and `vivid` stays the default until the owner flips it (last stage).
- No page is rewritten in one go. A page moves to the new anatomy when its stage is built; before that it shows in the new colours and the new sidebar like any other style.
- `classic` and `vivid` keep working. Whether they are removed later is an owner decision, not part of this plan.

## Stages

Each stage is its own pull request and can be stopped after. Each carries its page guides (`docs/pages/PAGE_<ID>.md`), tests, the design-token limits (only go down), a `CHANGELOG.md` section and a version, as in CLAUDE.md.

| # | Stage | What is done | Proof before going on | Size |
|---|---|---|---|---|
| 0 | **Sign-off** | The owner reviews the mockups and answers O-222 (the decisions below). Decide where the mockups live (see decision 9) | Owner's notes applied to the mockups; audit re-run | S |
| 1 | **Tokens and fonts** | `calm` style in `designStyles.ts` from the kit's colours, radii, spacing and type scale (light and dark); font choice; `DESIGN.md` updated; `scripts/build-style-mockups.mjs` draws it | `designStyles.test.ts` and `designTokens.test.ts` pass with the limits unchanged or lower; the Design system page shows it live; contrast of the small grey text checked (the mockups needed a darker grey than the first draft) | S |
| 2 | **Shared parts** | In `index.css`, built on the existing `pk-*` kit where it fits: action bar, setup chips with a folded drawer, inspector panel, tool-group rows, credits marker, empty state, confirm dialog. Classes get unique names so a page cannot clash with the shell (a real problem in the mockups: `.st`, `.ic`, `.tx`, `.pl` were reused by pages) | Shared button classes still defined once; no new `!important`; a test page per part in dark and light, 1600 and 1024 | M |
| 3 | **One sidebar** | New sidebar component for `layout: 'single'` next to `AppSidebar` and `VividSidebar`, reading the same groups in `src/config/workspaceNav.ts` (names, icons, Simple/Standard/Pro stay); Pinned (saved per user), fold state and shrink state saved; find box (a new command palette: see decision 5) | `uiModesNavDrift.test.ts` extended; every page reachable in every mode; keyboard use; Simple still hides Library, Moodboard and Research | M |
| 4 | **Step panel in the hub** | The Project work left column (`project-hub__nav`) becomes the in-page panel with AI Chat, progress cards, Format, steps, Next step, checklist, tips, Team and sync; steps decided in decisions 1 and 2; the sidebar shows one "Project work" item | Live in the desktop app: every step opens, done marks match `projectProgress.ts`, chat opens beside the page, Format change still sets the aspect ratio | M |
| 5 | **Pipeline pages** | Script, World, Concept, Storyboard, Filming, Review, Director, Marketing and Publishing, Export; one pull request per page; Filming first (the owner's reference page: Review grid in the Checks tab, film bar, setup drawer, shot grid with the inspector) | Per page: real data, every control from the inventory still there, `node scripts/audit-ui-pages.mjs` dark and light, 1600 and 1024; live check of one real film | L (largest) |
| 6 | **Workspace and assets pages** | Dashboard, Projects, Distribution, Team, Library, Moodboard, Brand Kit, Research, Plugins, Microdrama, Local AI | As stage 5 | M |
| 7 | **Generators** | Images, Video, Voice, Sound, Avatar, World (Create), ScriptFlow, Bulk queue, Import, Design, Script Generator (4 pages) | As stage 5; no change to what gets sent to a model | L |
| 8 | **Studios and editors** | Timeline, Photo, Composite, Color, Trim, Upscale, Nodes, Set Design, Scene Map, 3D Previs: **new colours and sidebar only**, docked layouts kept (see decision 6). Preview-first layout on Export, Upscale, Color, Avatar and Trim | Pictures before and after for the canvases; no editing behaviour change; frame timing unchanged | M |
| 9 | **Review, Help, Settings** | Analysis, AI Assistant, Director (review), Requests, Guide, Changelog, MCP, Design system, Settings. The Guide, Changelog, MCP and Design system pages keep reading from the app itself | As stage 5 | M |
| 10 | **Make it the default** | Flip the default style to `calm` only on the owner's word; keep `vivid` and `classic` selectable | Owner uses it for a film end to end | S |

Stages 1 to 4 can be released alone and change how the app looks and navigates without touching a page's insides. Stage 5 onwards is page by page and can stop at any page.

## Additions beyond today's app (each needs a yes or no; the mockups show them)

| What | Where | Why it is here |
|---|---|---|
| Find a page or tool (Ctrl K) | Sidebar | The app has no command palette; 55 pages are hard to reach |
| Pinned group | Sidebar | Quick access to a user's most-used pages |
| Export as step 9 of the pipeline | Step panel | The owner's request; Deliver also stays at the bottom |
| Director numbered as step 8; Publishing folded into Marketing | Step panel | **Not the owner's request.** Today Director is a tool under Storyboard and Publishing is step 8. Decision 1 |
| Review grid in the Checks tab, not the film bar | Filming | The owner's request |
| Preview first, settings below | Export (Premiere view), Upscale, Color, Avatar, Trim | The owner's request. Export's DaVinci view keeps three columns |
| Status filter on Requests | Requests | Not in today's page |
| Beat bar and phone preview | Microdrama | Not in today's page |
| "credits" marker on AI buttons in Photo, Color, Composite, Nodes' Run graph; credit chips on the Script Generator wizard, ScriptFlow, Bulk queue, Design | Those pages | Today's pages show no price there. Build only if the cost is known (see decision 7) |
| Components block and old-to-new token table | Design system | Documents the new look |
| Run controls of Bulk queue in the action bar | Bulk queue | Today they are in the top bar |
| Sample data, Vivid/Classic switch on the Dashboard | Dashboard | The switch exists today; keep or drop with decision 8 |

## Risks

| Risk | What we do about it |
|---|---|
| A page loses a setting while it is rebuilt | Rebuild from the source, not from the mockup; the inventory and the audit list are the checklist; a test lists the controls that must still be there |
| Half the app looks new and half old for a long time | The new look is a style: stages 1 to 4 change colours and navigation everywhere at once; page anatomy follows page by page |
| The big editors (Timeline, Photo, Nodes, Set Design) break | Stage 8 changes colours and the sidebar only; their layouts are not redone in this plan |
| The step panel makes the hub too narrow at 1024 | It shrinks to a strip of numbers by itself below 1280 px (built and checked in the mockups) |
| Page styles clash with the shell | Unique names for shell classes (found and fixed in the mockups: five pages reused `.pl`, `.st`, `.ic`, `.tx`) and a test that fails on a clash |
| Contrast and dark mode slip | Stage 1 checks the small grey text; every page stage runs the dark and light checks |
| Packaging and tags are forgotten | One packaged build per release, its own patch version, changelog section and local tag, as in `RELEASE_PROCESS.md` |
| Other sessions edit the same files | Work in worktrees; `index.css`, `App.tsx`, `ProjectHubWorkspace.tsx` and `workspaceNav.ts` are hot files: one stage at a time touches them |

## Decisions (owner, answered 2026-12-13)

| # | Question | Answer |
|---|---|---|
| 1 | Pipeline steps | **Today's eight plus Export as step 9**: Script, World, Concept, Storyboard, Filming, Review, Marketing, Publishing, Export. Director and Scene Wall stay tools under Storyboard (not numbered). The mockup's "Director as step 8, Publishing inside Marketing" is dropped |
| 2 | Deliver at the bottom of the sidebar as well as Export as step 9 | **Yes, keep both** |
| 3 | Font | **Keep the app's font** (Instrument Sans; Plus Jakarta Sans stays with Vivid). No new font |
| 4 | Default and old styles | **Decide at the end** (stage 10). Built as a selectable style first; Vivid and Classic stay selectable |
| 5 | Ctrl K find box | **Build it** (a new command palette, in stage 3) |
| 6 | Studios and editors | **Colours and sidebar only**; docked layouts stay. Preview-first layout only on Export, Upscale, Color and Avatar (and Trim's larger viewer) |
| 7 | Credit markers on pages that show no price today | **Only where a cost is known**; otherwise the page stays as today |
| 8 | Additions | **In:** Pinned group, Requests status filter, Microdrama beat bar and phone preview, Bulk queue run controls in the action bar. Also in, from earlier requests: Export as step 9, Review grid in Filming's Checks tab, preview-first layout (see decision 6). **Not decided, treated as out until asked:** Design system's Components block and old-to-new token table (kept only if the new Design system page needs them), the Dashboard's Vivid/Classic switch (it exists today and stays) |
| 9 | Where the mockups live | **Commit `design-mockups/` without the `qa/` screenshots** (about 37 MB is screenshots). Not committed yet; committed on the owner's word |
| 10 | Build order | **Filming first, then the rest of the pipeline**, then workspace pages, generators, studios, Review/Help/Settings |

### What this changes in the plan

- Stage 4 builds the step panel with **nine steps** (decision 1) and the sidebar shows one "Project work" item plus Deliver at the bottom (decision 2).
- Stage 1 adds no font (decision 3).
- Stage 3 includes the command palette (decision 5).
- Stage 8 stays colours and sidebar only (decision 6); the credit chips in the mockups are removed from pages with no known cost before they are built (decision 7).
- **Stage 0 follow-up, done 2026-12-13:** the mockups now match decisions 1, 7 and 8. The step panel lists Publishing as step 8 and Export as step 9; Director is a tool under Storyboard ("Storyboard · tool" with a back link); the Publishing panels moved from Marketing to their own `publishing.html` (Marketing keeps Publish details and Assets); credit markers were removed from Photo, Color, Composite, Nodes, Design and the Script Generator wizard, and kept only on ScriptFlow's Film buttons and Bulk queue's Run, where the real confirm dialog says credits can be used.

## Checks that run at every stage

`npm test`, `npx tsc -p tsconfig.build.json --noEmit`, `npm run build`, `node scripts/audit-ui-pages.mjs` against a dev server in dark and light at 1600 and 1024, the page guide and changelog tests, `npm run tasks`. Report what was seen live and what was only unit-tested.
