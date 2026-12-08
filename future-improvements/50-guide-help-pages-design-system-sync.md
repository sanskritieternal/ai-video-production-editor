# 50. Help pages, design system and keeping the app in sync

Status: Built and completed in 3.2.211 (APP-401 to APP-403); later pages follow the sync rule in CLAUDE.md.

Written 2026-12-05 against 3.2.208. Tracker: APP-401 to APP-407. Status: built 2026-12-05 on branch claude/plan50-help-design-sync (not pushed, not packaged). Open: the owner picks a style (APP-408). Report: qa-reports/ui-audit-2026-12-05.md. The phases were committed on one branch, not one each, because they share files.

## What was asked

1. Update the Guide page, and make it scroll.
2. An MCP page in the sidebar.
3. A Changelog / version history page in the sidebar.
4. The current design system in the sidebar; update it, because things still conflict (scrolling, button colours and more). Check every page and report how to improve it.
5. Keep the whole application in sync, so that an update carries through everywhere.

## Where things stand (from reading the code; not checked in the running app)

| Area | Today |
|---|---|
| Guide | `GuideWorkspace.tsx` has no scroll box, and `.app-frame` / `.app-main-surface` hide overflow. User guides and tutorials date from 2026-11-27. |
| MCP | Connect panel (`StudioConnectPanel`) only inside Settings. Tool list readable at run time (`listStudioToolModules`). `docs/mcp-coverage.md` is hand-written, in German, dated 2026-10-27. |
| Changelog | `parseChangelog` exists; shown only in Guide > What is new, 8 releases at a time. |
| About | Fixed "v1.0.0 (Retail)", Gumroad link, 2025. |
| Design system | `DesignSystemSheet` is a static Pro-only sample. `.app-button` and `.app-primary` are defined more than once. About 350 six-digit hex colours in 54 `.tsx` files. `DESIGN.md` accent differs from `--app-accent`. |
| Sync checks | One test ties the writer docs to the importer. Nothing checks design rules, changelog against version, or guide coverage. |

Plan 39 (APP-159) decided to keep our own design system. On 2026-12-05 the owner replaced the "keep the look" part: a new visual design, shown first as HTML samples and applied only after the owner confirms one.

## The sync rule

Each page reads from one source of truth, and a test fails when something falls behind (the pattern of `src/scriptgen/fieldGuide.ts`).

| Page | Source of truth | Test |
|---|---|---|
| Changelog | `CHANGELOG.md` | Top release entry equals the version in `package.json` |
| About | `package.json` version | No version written by hand |
| MCP | Live tool registry | None needed for the list; every module has a title and description |
| Design system | CSS tokens and the real shared classes | Counts of hard-coded colours and duplicate button rules may only go down |
| Guide | `docs/*.md` | Every sidebar page has a guide entry, or a written reason to skip it |

The same rule goes into `CLAUDE.md`: a change to a page, a tool, a shared style or a version updates its source in the same pull request.

## Phases

Order: 1, 2, 3, 4, 5. Each phase has its own branch. Push, merge, tags and packaging only on the owner's word.

### Phase 1: quick fixes and three pages
- A new **Help** group in the sidebar: Guide, Changelog, MCP, Design system. Design system shows in Pro mode only; the others in all modes.
- Guide scrolls (APP-401): one scroll wrapper, side list stays in view.
- About shows the real version; old link and year removed (APP-407).
- Changelog page: all releases, search, filter by Added / Changed / Fixed, current version marked (APP-404).
- MCP page: connection steps, server status, searchable tool list grouped by module with writes / paid / destructive marks (APP-403). No activity log or tool switches.
- Design system page: colours, type, spacing, buttons, fields, cards and scroll patterns, drawn from the real styles in both themes, so it follows the new look when that lands (APP-405).
- Register each page: `types.ts`, `workspaceNav.ts`, `uiModes.ts`, `App.tsx`.

Done when: tests, typecheck and build pass, and each page has been opened and scrolled in the browser preview.

### Phase 2: style samples in HTML (APP-405). The owner chooses here
- One HTML file in `mockups/` with a style switcher and a dark / light toggle.
- Five styles: Studio dark, Clean light-first, Cinematic warm, Bold colour blocks, Playful.
- Real screens in each: sidebar, Dashboard, timeline editor, Settings, Guide, plus buttons, fields and cards.
- Nothing in the app changes. Work stops until the owner confirms a style (or a mix).

### Phase 3: audit and report (APP-406)
- Every sidebar page, dark and light, a large and a small window.
- Per page: scrolling, button hierarchy and colour pairs, contrast, spacing, empty / loading / error states, keyboard focus.
- Report in `qa-reports/` with screenshots, each finding marked High / Medium / Low and shared or page-only, and what the chosen style needs on that page.
- No fixes in this phase. Desktop-only states that the preview cannot show are listed as not checked.

### Phase 4: apply the chosen style and clean up (APP-405)
- Write the rules: button types (primary, secondary, quiet, danger), allowed colour pairs, one scroll pattern per page type, tokens for colour, radius and motion.
- Put the new tokens in; make `DESIGN.md` and the CSS agree; one definition per shared class.
- Fix shared causes first, then pages in batches by priority from the report.
- Switch on the tests that fail the build on new hard-coded colours or duplicate button rules.

### Phase 5: guide content and sync checks (APP-402)
- One short guide per sidebar page, in simple English, text and steps, written after the new design settles.
- Switch on the guide coverage and changelog / version tests (they fail the build); add the rule to `CLAUDE.md`.

## Risks

- A new visual design touches almost every page. Pages with hard-coded colours (about 350 in 54 files) will not follow the new tokens until each is converted.
- Merging duplicate button rules can change how many pages look. Compare screenshots before and after.
- Failing builds add a small step to every change, in every session.
- Other sessions edit the same folder; `index.css` and `App.tsx` are likely collision points.
- `claude/app-settings-providers-layout` holds two Settings commits (APP-396) not yet in `main`; phase 1 touches the same files.

## Questions and answers (owner, 2026-12-05)

| Question | Answer |
|---|---|
| Where do the four pages sit? | A new Help group |
| Design direction | New visual design; show it in HTML first, work on the app after confirmation |
| Which style samples? | All of: Studio dark, Clean light-first, Cinematic warm, Bold colour blocks, Playful |
| How to show the samples | Real screens |
| What first? | Quick fixes and the new pages |
| When something falls behind | Fail the build |
| MCP page contents | Connection steps and the tool list |
| Guide | Simple English |
