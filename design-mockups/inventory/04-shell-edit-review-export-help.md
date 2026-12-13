# A. APP SHELL UI INVENTORY (read-only audit of F:\ai-video-production-editor, branch claude/guide-sync)

Paths relative to `src/` unless noted. `App.tsx` = `src/App.tsx`. Line numbers are from the working tree at audit time.

## 0. Shell skeleton (App.tsx:10251-10660)
Render order inside `<div class="app-shell app-frame">`:
1. `<AppDialogHost/>` (toasts + confirm dialog) App.tsx:10253
2. `<MusicChoiceDialog/>` :10254 (global question dialog, see section 11)
3. `<GuideSyncPrompt/>` :10255 (dev builds only, renders nothing; opens a confirm dialog)
4. `<Header/>` (class `app-toolbar`) :10256-10354, with a collapsible drawer (`auxiliaryContent`) holding ActivityCenter, PresenceBar, StudioAgentStrip
5. Recovery banner (`role=alert`, amber) :10355 if `projectRecovery`
6. `ProjectHistoryDialog` :10380 (if `showProjectHistory && projectPath`), `MediaHealthDialog` :10387
7. Read-only banner (`role=alert`, amber) :10390 if `projectNewerVersion`
8. `<RemoteCursorOverlay/>` :10408 (collaborator cursors, no controls)
9. `div.app-frame__body` :10412 = `SidebarComponent` + `div.app-frame__content`
   - `SidebarComponent = designLayout==='rail' ? VividSidebar : AppSidebar` (App.tsx:8678). Default design style = `vivid` (rail) (config/designStyles.ts:206); `classic` = list sidebar (`AppSidebar`). Style key `ui_style_v1`. Styles: vivid (layout rail), studio, clean, cinema, blocks, playful (designStyles.ts:48-178).
   - content: billing banner, director-requests banner, `<main class="app-main-surface">` > `WorkspaceErrorBoundary` > `Suspense` > page (or Settings), then `PostPageBar`
10. Billing block overlay :10479
11. `FloatingActionButton` (AI Tools) :10510 (hidden when active page = AI_ASSISTANT)
12. Assistant quick popup drawer :10518
13. `LiveConversation` :10572
14. `OnboardingModal` :10587
15. Settings as popup (`renderSettings(false)`) :10609 if `settingsPopup`
16. `PricingScreen` :10610 (if `showPricing`)
17. `OptionsModal` :10625 (generic form modal)
18. `AboutModal` :10654 (if `showAbout && user`)

Pre-shell screens (App.tsx:8628-8660): `!user` and Electron -> `AuthScreen`; web and `authStatus==='checking'` -> text "Checking session..."; else `StudioLogin`. See section 14.

---

## 1. Header / top toolbar (`components/Header.tsx`, class `app-toolbar`, `<header>`)
Single row `app-toolbar__row` with 3 zones, plus optional drawer. All props passed from App.tsx:10256-10354.

### 1a. Leading zone `app-toolbar__leading` (Header.tsx:177-203), left to right
| # | Element | Label / aria / title | Behaviour |
|---|---|---|---|
| 1 | Icon button `toolbar-button toolbar-button--icon` (sidebar-toggle glyph) | aria-label `Show sidebar` / `Hide sidebar`; `aria-pressed={!collapsed}`; title `Show sidebar (⌘\)` / `Hide sidebar (⌘\)` | toggles `sidebarCollapsed` (persisted `localStorage studio_sidebar_collapsed_v1`, App.tsx:652, 8584) |
| 2 | Brand `div.app-toolbar__brand` with `AppLogoIcon` | title `AI Video Production Editor` | static, not clickable |
| 3 | Breadcrumb `div.app-toolbar__crumbs` aria-label `Current workspace` | group name (muted) + chevron + page name; fallback text `Workspace` | from `workspaceNav.activeGroup/activeItem` (mode-relabelled names) |
| 3b | `span.app-toolbar__crumb-hint` | active item's `description` | one-line hint after the crumb |
Note: no prev/next buttons exist in the header. `ResolvedWorkspaceNav.nextItem/previousItem` are computed (workspaceNav.ts:244-245) but not rendered anywhere in the shell.

### 1b. Center zone `app-toolbar__center`: Project menu (Header.tsx:205-284)
- Trigger `button.toolbar-project`: aria-label `Project menu`, `aria-haspopup=menu`, `aria-expanded`. Shows FolderIcon + project name (`projectName || 'Choose project'`; App passes `projectName || storyBible.title`) + status pill (`toolbar-project__status--{tone}`, title = label).
- Status pill values (Header.tsx:155-163): `Loading` (busy) > `Saving` (busy) > `Auto-saving` (busy) > `Saved` (ready) / `Not saved yet` (attention; folder chosen but nothing written) > `No folder` (attention).
- Open state is controlled by App (`projectMenuOpen`), also opened by the sidebar Folder button. Closes on outside mousedown / Escape (`useOutsideClose`).
- Popover `app-menu app-menu--project toolbar-popover toolbar-popover--center`, `role=menu`:
  - Section header: `Project` title; name (`projectName || 'Untitled Project'`); path (`projectPath || 'No project folder selected yet.'`); `Saved <locale datetime>` (if lastSavedAt); `Auto-saved <datetime>` (if lastAutoSavedAt).
  - Items (`app-menu-item`), in order:
    1. `Choose Project Folder…` (always enabled) -> handleSelectProjectFolder
    2. `Save Project` + kbd `⌘S`/`Ctrl+S` (hint only; no global Ctrl+S listener found in App.tsx; disabled when `!projectPath || isProjectSaving`)
    3. `Restore Earlier Version…` (disabled when `!projectPath`) -> ProjectHistoryDialog
    4. `Media Health…` (disabled when `!projectPath`) -> MediaHealthDialog
    5. `Show in File Explorer` (Win) / `Reveal in Finder` (Mac) / `Show in file manager` (other) (disabled when `!projectPath`)
    6. `Close Project` (danger style; rendered only when `projectPath`) -> handleCloseProjectFromMenu
  - All items close the menu on click.

### 1c. Trailing zone `app-toolbar__trailing` (Header.tsx:286-497), left to right
1. History group `toolbar-group` role=group aria-label `History`
   - `Undo` icon button: aria-label `Undo`, title `Undo (⌘Z)`, disabled `!canUndo`
   - `Redo` icon button: aria-label `Redo`, title `Redo (⇧⌘Z)`, disabled `!canRedo`
   - Real keys (App.tsx:6556-6577): Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y; ignored when typing in a field.
2. Interface-mode switch `div.toolbar-segmented` role=radiogroup aria-label `Interface mode`, 3 `role=radio` buttons (`aria-checked`), title = description:
   - `Simple` (beginner) title "Perfect to get started — just the tools you need." (default, config/uiModes.ts:7)
   - `Standard` (advanced) title "Balanced tools for most projects."
   - `Pro` (pro) title "Full studio workflow with all advanced controls."
   - Mode persisted `ui_mode_v1` (uiModes.ts:6). Emojis in UI_MODE_META (🎬 🎯 ⚡) are not shown in the header (used nowhere in header; Onboarding uses its own cards).
3. Activity button `button.toolbar-activity toolbar-activity--{idle|busy|attention|ready|error}` (+ `--open`): `aria-pressed={open}`, title `Show activity` / `Hide activity`. Contents: status dot, label, optional thin progress bar (`toolbar-activity__progress`, min 4% to 100%, only if running tasks have determinate progress).
   - Label priority (App.tsx:10207-10217): `Approval needed` > `N running` > Studio-Agent status label (Planning / Needs approval / Working / Verifying / Verified / Needs review; not shown if idle) > `N failed` > `N online` (collab presence > 1) > `Activity`.
   - Tone priority (App.tsx:10218-10228): attention (pending approval) > busy (tasks running or agent planning/acting) > attention (agent awaiting_approval/verifying) > error (failed tasks or agent error) > ready (agent completed) > idle.
   - Drawer auto-opens when the Studio Agent needs attention (pending approval / awaiting_approval / error) (App.tsx:10092-10101 region, :8597).
4. Account avatar (only when `user`): `button.toolbar-avatar`, aria-label `Account menu`, title = user name, `aria-haspopup=menu`. Shows `avatarUrl` image or first-letter initial.
   Popover `app-menu toolbar-popover toolbar-popover--right`, `role=menu`:
   - Identity section: name, email, then `planLabel` (+ ` · €<balance>` if creditBalance is a number). planLabel (App.tsx:8431): `Desktop` (Electron) / `Free` / `Trial · Nd` / `Trial ended` / `Lifetime BYOK` / `Hosted Credits` / plan_id.
   - Profiles section (if `profiles` provided): title `Profiles`; scrollable list (max-h-36) of profile rows: name button (✓ on active; selecting closes menu) + role `<select>` (aria-label `Role for <name>`, title `Change role`, options `Artist` / `Director`). Add row: text input (placeholder `New profile`, aria-label `New profile name`), role select (aria-label `New profile role`, `Artist`/`Director`), `Add` button (no-op on empty name).
     - Role drives nav: Director sees `Director` page (REVIEW), Artist sees `Requests` (section 3).
   - Link list (`app-menu__section--list`):
     - `Settings & API Keys…` with SettingsIcon + kbd `⌘,` (Cmd/Ctrl+, in App.tsx:8617; also rebindable `mod+shift+s`)
     - `Pricing & Usage` -> PricingScreen
     - `About & Updates` (InfoIcon) -> AboutModal
     - `Design System` (only when `canOpenDesignSystem` = Pro mode only, App.tsx:1184) -> goes to DESIGN_SYSTEM page
   - Appearance section: title `Appearance`.
     - field `Theme`: segmented radiogroup aria-label `Theme`: `Dark` / `Light` (dark is treated as active for any non-light value)
     - field `Mode` (label for `#header-mode-select`): `<select>` Simple / Standard / Pro (duplicate of the toolbar switch)
     - helper text: description of current mode
   - Footer list: `Exit Studio` (danger) -> handleLogout
5. Not in header: no credits/balance chip by itself (only inside account menu), no notifications bell, no help button, no search / command palette.

### 1d. Activity drawer `app-toolbar__drawer` (Header.tsx:499-503)
- Rendered only when `activity.open && auxiliaryContent`. Default CLOSED (`activityDrawerOpen=false`, App.tsx:884). Contents `div.app-activity-grid`:
  1. `ActivityCenter` (full width `app-activity-grid__full`), see section 8
  2. `PresenceBar` (section 9)
  3. `StudioAgentStrip` with `showQuickActions={false}` (section 10)

---

## 2. Left navigation: sidebar variants
Both receive `AppSidebarProps` (AppSidebar.tsx:10-24): `nav` (ResolvedWorkspaceNav), `activeWorkspace`, `onSwitch`, `uiMode`, `collapsed`, `projectName`, `projectStatus` {label, tone ready|busy|attention}, `onOpenProject` (opens the header Project menu), `onOpenSettings`, `settingsOpen`, `onCloseSettings`.
`onSwitch` = `handleManualWorkspaceSwitch` (App.tsx:2352): `LOCAL_AI` does not navigate, it opens Settings at section `local`; if the Studio Agent has assistant control, it may prompt/yield before switching.
Folder-status label (sidebar, App.tsx:10229-10237): `Loading` / `Saving` / `Auto-saving` / `Saved` / `Not saved yet` / `Choose a folder` (tone attention).

### 2a. VividSidebar = DEFAULT (rail layout) (`components/VividSidebar.tsx`)
`<nav class="vside" aria-label="Workspaces">` = narrow icon rail `.vrail` + page panel `.vpanel`.
Rail items top to bottom (each `button.vrail__item`, icon 20px + label):
1. `Home` (only if DASHBOARD is in the mode's items): title `Home: the dashboard`; active when page = DASHBOARD and Settings closed. Closes Settings first if open.
2. One button per visible nav GROUP (section 3), class `h-<hue>` from `config/pageHues.ts`: label = group name (mode-relabelled), title `<group name>: <group description>`, `data-studio-action=workspace-group:<id>`. Rail icons (VividSidebar.tsx:7-9): PROJECTS=ScriptIcon, SCRIPT_GENERATOR=WandSparklesIcon, CREATE=SparklesIcon, EDITING=EditIcon, REVIEW=ClipboardCheckIcon, DELIVERY=ExportIcon, HELP=InfoIcon. Hues: PROJECTS violet, SCRIPT_GENERATOR teal, CREATE pink, EDITING blue, REVIEW amber, DELIVERY green, HELP violet.
   - Click: closes Settings if open; sets shown group; if panel is docked and current page is DASHBOARD, navigates to the group's first non-dashboard item; if not docked (collapsed or narrow), toggles the fly-out.
   - Active = `!settingsOpen && group is shown && page != DASHBOARD`.
3. Spacer `.vrail__grow`
4. `Folder` button: title `<projectName> · <status label>` or `Choose a project folder`; FolderIcon with status dot `vrail__dot--{ready|busy|attention}`; opens the Project menu.
5. `Settings` button: title `Settings & API keys`; `aria-current=page` when Settings open; opens Settings.
Panel `.vpanel` (hidden when collapsed/narrow unless fly-out open):
- Docked: shows `<h3>{group name}</h3>` + list `vpanel__item` buttons (colored tile `vtile vtile--sm h-<hue>` with 16px icon + name; title = item description; `aria-current=page`; `data-studio-action=workspace:<id>`).
- While Settings is open and docked: class `vpanel--settings`, group sections hidden, and `div#settings-nav-slot` is filled by the Settings page with its own section list.
- Not docked: class `vpanel--over` (overlay); closes on outside pointerdown or Escape.
- "Docked" = `!collapsed && viewport > 760px` (media query `(max-width: 760px)` = narrow).
- All page buttons stay mounted (only hidden) so Studio Agent `workspace:` actions work.

### 2b. AppSidebar = classic "list" layout (`components/AppSidebar.tsx`), when design style = classic
`<nav class="app-sidebar [app-sidebar--collapsed]" aria-label="Workspaces">`:
- Scroll area: for each group a `section.app-sidebar__group` (aria-label group name; `--active` if holds active page): label `div.app-sidebar__label` (title = group description) then `ul` of `button.app-sidebar__item` (icon + name; title = item description; when collapsed title = `<name> · <description>`; `aria-current=page`; `data-studio-action=workspace:<id>`). Hidden zero-size group hook button (`tabIndex=-1 aria-hidden`, `data-studio-action=workspace-group:<id>`) navigates to the group's first item.
- Footer: project button `app-sidebar__project` (FolderIcon, name `projectName || 'No project folder'`, status line with dot; title `<name> · <status>` or `Choose a project folder`) -> opens Project menu; `Settings` button (`app-sidebar__item--utility`, title `Settings & API keys`).
- Collapsed = icon-only rail (CSS `app-sidebar--collapsed`).
- No group collapse/expand toggles anywhere; groups are always expanded in classic.

---

## 3. Nav tree: groups, items, mode and role filtering (`config/workspaceNav.ts`, `config/uiModes.ts`)
Resolution (`resolveWorkspaceNav`, workspaceNav.ts:203): keeps only items in `allowedWorkspaces` (mode list filtered by role) and `showReview=isDirector`, `showRequests=!isDirector`; applies per-mode label overrides; drops empty groups. App passes it at App.tsx:10193. Allowed list also drops `SCENE_WALL` unless enabled (App.tsx:1192).

Role filtering (`filterWorkspacesForRole`, uiModes.ts:192): `REVIEW` ("Director") only for Director profiles; `REQUESTS` only for Artist profiles.
Studio Tools (Reel Maker, Promo Templates, Explainer Videos) are appended to the END of the CREATE group (all three modes, no `modes` restriction) (`withStudioTools`, workspaceNav.ts:163; studioToolsRegistry.ts:56-83).

Icon / name / description per item (default = Pro labels). Mode columns: S=Simple(beginner), St=Standard(advanced), P=Pro. Y=shown. Label overrides in the right column.

### Group PROJECTS: name `Project` (desc "Brief, assets, research"); Simple label `Start`, Standard `Project`, Pro `Project`
| id | Default name | Description (tooltip) | S | St | P | Simple label | Standard label |
|---|---|---|---|---|---|---|---|
| DASHBOARD | Dashboard | Overview of recent projects and activity | Y | Y | Y | | |
| PROJECTS | Projects | Browse, open, rename or delete projects | Y | Y | Y | | |
| DISTRIBUTION | Distribution | Every platform a project posts to, with its time and state | Y | Y | Y | | |
| PROJECT | Project work | Story, shots, production plan | Y | Y | Y | My Project | |
| MICRODRAMA | Microdrama | Mobile-first 9:16 series pipeline | Y | Y | Y | 9:16 Microdrama | |
| ASSET_LIBRARY | Library | Reusable media and packs | - | Y | Y | | |
| MOODBOARD | Moodboard | Visual direction and references | - | Y | Y | | |
| BRAND_KIT | Brand Kit | Channel logos stamped on the finished video | Y | Y | Y | | |
| NOTEBOOKLM | Research | Source notes and context | - | Y | Y | | |
| TEAM | Team | Collaboration, shared spaces, chat | Y | Y | Y | | |
| PLUGINS | Plugins | Install packs, LUTs and host plugins | Y | Y | Y | | |
| LOCAL_AI | Local AI | Models on your computer; opens in Settings | Y | Y | Y | | |

### Group SCRIPT_GENERATOR: name `Script Generator` (desc "Niches, structures, styles and extras for generated scripts"); NO label overrides; HIDDEN entirely in Simple mode (no item allowed)
| id | Name | Description | S | St | P |
|---|---|---|---|---|---|
| SCRIPT_GEN_RUNS | Runs | Your generator runs, one film each | - | Y | Y |
| SCRIPT_GEN_WIZARD | Wizard | Brief, research, bible, script and shots for the open run | - | Y | Y |
| SCRIPT_GEN_LIBRARY | Library | Niches, structures, visual styles, shot presets, music styles and extras | - | Y | Y |
| SCRIPT_GEN_SETTINGS | Generator settings | Where the AI runs, import from the old generator folder and storage | - | Y | Y |

### Group CREATE: name `Create` (desc "Generate and import media"); Simple `Create`, Standard `Build`, Pro `Create`
| id | Name | Description | S | St | P | Simple label | Standard label |
|---|---|---|---|---|---|---|---|
| SCRIPTFLOW | ScriptFlow | Script to scenes, prompts and clips in one pass | Y | Y | Y | | |
| BULK_QUEUE | Bulk queue | Many prompts to many videos or images | Y | Y | Y | | |
| IMPORT | Import | Bring footage and audio in | Y | Y | Y | Upload | |
| DESIGN | Design | Compose title cards and social assets | Y | Y | Y | Design | |
| IMAGE_GEN | Images | Create stills and references | Y | Y | Y | Make Image | Img Gen |
| VIDEO_GEN | Video | Generate motion clips | Y | Y | Y | Make Video | Vid Gen |
| NODES | Nodes | Build advanced AI chains | - | Y | Y | | |
| SET_DESIGN | Set Design | Arrange props and cameras | - | - | Y | | |
| SCENE_MAP | Scene Map | Floor plan, blocking and camera plan | - | Y | Y | | |
| PREVIS | 3D Previs | Script to 3D scenes, cameras and animatic | - | Y | Y | | |
| WORLD_GEN | World | Develop worlds and settings | - | - | Y | | |
| AVATAR | Avatar | Characters and presenters | - | Y | Y | | |
| VOICE | Voice | Text to speech with free and premium voices | Y | Y | Y | | |
| SOUND | Sound | Voice, music, and effects | Y | Y | Y | Music | |
| REEL_MAKER (studio tool) | Reel Maker | A voiced, captioned vertical reel from a topic or your own script | Y | Y | Y | | |
| PROMO_TEMPLATES (studio tool) | Promo Templates | Pick a template, add your brand and content, and export a promo video | Y | Y | Y | | |
| EXPLAINER_VIDEOS (studio tool) | Explainer Videos | A narrated whiteboard or chalkboard video, drawn on stroke by stroke from a topic or your script | Y | Y | Y | | |

### Group EDITING: name `Edit` (desc "Cut, enhance, finish"); Simple `Edit`, Standard `Post`, Pro `Edit`
| id | Name | Description | S | St | P | Simple label | Standard label |
|---|---|---|---|---|---|---|---|
| EDIT | Timeline | Assemble the main timeline | Y | Y | Y | Edit Video | |
| PHOTO | Photo | Retouch and prepare stills | - | Y | Y | | |
| UPSCALE | Upscale | Improve resolution and detail | - | Y | Y | | |
| COMPOSITING | Composite | Layer, key, and blend shots | - | Y | Y | | Comp |
| TRIM | Trim | Tighten selected clips | - | Y | Y | | |
| POST | Color | Grade and polish the look | - | Y | Y | | |

### Group REVIEW: name `Review` (desc "Check quality and requests"); same label in all modes
| id | Name | Description | S | St | P | Role | Standard label |
|---|---|---|---|---|---|---|---|
| ANALYSIS | Analysis | Find pacing and quality issues | - | Y | Y | all | QC |
| AI_ASSISTANT | AI Assistant | Plan and act with your production copilot | Y | Y | Y | all | |
| REVIEW | Director | Approve and annotate work | - | Y | Y | Director only | |
| REQUESTS | Requests | Handle change requests | - | Y | Y | Artist only | |
(Studio-tool group type allows REVIEW/EDITING placement, none registered there yet.)

### Group DELIVERY: name `Deliver` (desc "Render and deliver"); Simple `Finish`, Standard `Ship`, Pro `Deliver`
| id | Name | Description | S | St | P | Simple label |
|---|---|---|---|---|---|---|
| EXPORT | Export | Choose format and render | Y | Y | Y | Download |

### Group HELP: name `Help` (desc "Guide, version history, agent connection and design system"); no overrides
| id | Name | Description | S | St | P |
|---|---|---|---|---|---|
| GUIDE | Guide | How to use each page, how packages are written and imported | Y | Y | Y |
| CHANGELOG | Changelog | Version history: what changed in every release | Y | Y | Y |
| MCP | MCP | Connect Claude, Codex or another agent and see its tools | Y | Y | Y |
| DESIGN_SYSTEM | Design system | Colours, type, buttons and fields the app is built from | - | - | Y |

Notes
- Simple mode group set = Project(Start), Create, Edit, Review (only AI Assistant), Deliver(Finish), Help. Review group in Simple has a single item.
- Simple-mode Beginner list excludes ASSET_LIBRARY, MOODBOARD, NOTEBOOKLM, all SCRIPT_GEN_*, NODES, SET_DESIGN, SCENE_MAP, PREVIS, WORLD_GEN, AVATAR, PHOTO, UPSCALE, COMPOSITING, TRIM, POST, ANALYSIS, REVIEW, REQUESTS, DESIGN_SYSTEM.
- Standard excludes SET_DESIGN, WORLD_GEN, DESIGN_SYSTEM.
- `SCENE_WALL` workspace exists in code (Pro feature when enabled; `sceneWallFeatureAvailable = uiMode==='pro'`, App.tsx:1186) but is in no nav group.
- Rail uses group label from the resolved (mode-relabelled) name, so Simple shows rail labels `Start / Create / Edit / Review / Finish / Help`, Standard `Project / Script Generator / Build / Post / Review / Ship / Help`, Pro `Project / Script Generator / Create / Edit / Review / Deliver / Help`.
- Per-page hue tiles in the vivid panel (`config/pageHues.ts`): hue per page id else group hue.

---

## 4. Post-page bar (`components/PostPageBar.tsx`)
Bottom bar `nav.post-pagebar aria-label="Post pages"`, rendered after `<main>` only when the active page is one of the 8 post pages (`isPostPage`, App.tsx:10469) and at least 2 are allowed in the current mode.
- Left: summary text `N clip(s) · M media[ · clip selected]` (App.tsx:10474).
- Centre `div.post-pagebar__pages role=tablist`; each `button role=tab aria-selected` with icon + label; title `<hint> (<shortcut>)`; `data-studio-action=workspace:<id>`:
  | Label | Workspace | Hint | Shortcut shown |
  |---|---|---|---|
  | Media | IMPORT | Import and organise footage | ⇧1 |
  | Cut | TRIM | Fast trims and rough assembly | ⇧2 |
  | Edit | EDIT | Timeline, effects, titles, agent | ⇧3 |
  | Fusion | COMPOSITING | Composite, key and relight | ⇧4 |
  | Color | POST | Wheels, LUTs and film looks | ⇧5 |
  | Fairlight | SOUND | Voice, music and mix | ⇧6 |
  | Photo | PHOTO | Retouch stills | ⇧7 |
  | Deliver | EXPORT | Render and hand off | ⇧8 |
- Only pages allowed by the mode are shown (Simple: Media, Edit, Fairlight, Deliver; Standard/Pro: all 8). Right: empty spacer.
- Real shortcut is Ctrl/Cmd+Shift+1..8 (App.tsx:8611), not Shift alone. Separately, on EDITOR pages plain keys 1-7 jump to stages IMPORT, TRIM, EDIT, COMPOSITING, POST, SOUND, EXPORT (App.tsx:6663-6681; Photo has no plain-key).
- Labels here differ from sidebar names (Media vs Import, Cut vs Trim, Fusion vs Composite, Fairlight vs Sound, Deliver vs Export).

---

## 5. EditorPageShell (`components/EditorPageShell.tsx`) - shared chrome of Trim / Color / Fusion / Fairlight (`page` = trim | color | fusion | fairlight)
Not part of the global shell but defines in-page chrome; layout `div.studio-workspace.edit-workspace.page-shell`:
1. Top bar `div.edit-toolbar.page-shell__bar`: page `toolbar` slot (left), spacer, `toolbarEnd` slot, optional text button `Edit page` (EditIcon; title `Open the full Edit page (3)`; only if `onSwitchToEdit`), button `Timeline` with rotated chevron (title `Show or hide the shared timeline`; outline style when open).
2. Body `page-shell__body` with optional `left` aside, centre (`main` or the Program viewer + `belowViewer`), optional `right` aside.
   - Program viewer panel: title `Program` + project name (fallback `Untitled sequence`); hint `<W> × <H>` (md+); icon button Maximize (title `Fullscreen (F11)`); stage double-click = fullscreen; empty overlay: **"Nothing on the timeline yet"** / "Build the sequence in the Edit page. Every page shares the same timeline, playhead and selection."
   - Transport (`EditTransportBar`) inside viewer (`transportPlacement='viewer'`, with scrubber) or as full-width row (`'bar'`, with Maximize button titled `Fullscreen program monitor (F11)`). Disabled when no clips.
3. Clip strip `page-shell__strip` (`ClipStrip`, `role=listbox aria-label="Sequence clips"`): each item `role=option` with thumb (image/video/`T` for text), index, name, duration, title `<name> · <tc start> → <tc end>`. Empty state: "No clips on the timeline yet. Add media in the Edit page."
4. Timeline: when open, draggable divider `edit-divider-h` (title `Drag to resize`, height 160-640px) + `Timeline` component. Default open: Trim & Fairlight open (heights 300/340), Color & Fusion closed (240). Persisted `page_shell_timeline_open_<page>` / `page_shell_timeline_height_<page>`.
5. Fullscreen overlay (z-[9998], black): PreviewPlayer with controls, caption `Double-click or press Esc to exit fullscreen`.
Keys here: Left/Right = 1 frame (Shift = 1 s), Home, End, F11 fullscreen toggle, Esc exits fullscreen. `followPlayhead` (Color) auto-selects the clip under the playhead.
Global editor keys (App.tsx:6580-6747, active when page is one of EDITOR_PAGE_WORKSPACES, no Ctrl/Meta, not in a text field): Space play/pause; K stop; J/L step back/forward 1 s (Shift = 5 s); C split (Edit); V/R/O/Y/U trim mode normal/ripple/roll/slip/slide (Edit); T open Trim (clip selected); Del/Backspace delete clip (Shift = ripple); Alt+Up/Down change active track; Alt+S solo, Alt+M mute, Alt+L lock track; Alt+V / Alt+A target first video/audio track.

---

## 6. AI Tools bubble + quick assistant popup

### 6a. FloatingActionButton (`components/FloatingActionButton.tsx`, App.tsx:10510)
- Rendered on every page except `AI_ASSISTANT`. Fixed dock `div.ai-tool-dock` (+`--open`).
- Trigger `button.ai-tool-dock__trigger`: icon MagicWand (X when open); text `AI Tools` / sub-label `Assistant and live` (open: `Close menu`); aria-label `Open AI tools` / `Close AI tools`; `aria-expanded`.
- Menu `role=menu aria-label="AI tools"` (collapsed by default), items:
  1. `Ask AI` / `Text assistant` (title `AI Assistant`, MessageIcon) -> opens quick popup drawer; closes menu
  2. `Live` / `Voice session` (title `Live Conversation`, AudioIcon) -> opens `LiveConversation`; shown only when `showLiveConversationTool` = `uiMode !== 'beginner'` (hidden in Simple)
- Menu does not close on outside click or Escape (only via trigger or choosing an item).

### 6b. Quick popup drawer (App.tsx:10518-10570)
- Backdrop `button.fixed.inset-0` aria-label `Close assistant` (black/50 blur) -> closes.
- Drawer `div.assistant-drawer` (`role=dialog aria-modal aria-label="AI Assistant quick popup"`, right side, max-w-md). Escape closes; Tab is focus-trapped; focus returns to the previous element (App.tsx:6800-6830).
- Contains `AIAssistant surface="popup"` + `StudioAgentStrip` (as `agentControl`, no quick actions). Also opens automatically after Onboarding if startup pref `autoOpenAssistant`.

### 6c. AIAssistant component, shared by popup and full AI_ASSISTANT page (`components/AIAssistant.tsx`), top to bottom
- (workspace surface only) Left sidebar `aside.assistant-sidebar` aria-label `Conversations by project`: `+ New chat`; `Clean up missing projects` (title "Delete the chats of projects that were never saved or whose folder no longer exists"; shows `Checking…`; disabled while running); search input (placeholder `Search chats`, aria-label `Search chats in all projects`); project groups with open/delete-all buttons (aria-label `Delete all chats of <label>`), per-chat rows (aria-label `Delete chat <title>`, title `Delete this chat`); empty row `No chats match.`
- Header: icon + `AI Assistant` h2; sub line `Project: <label> · <thread title>`; two selects: `Provider` (aria-label `AI provider`, optgroups from ASSISTANT_PROVIDER_GROUPS, unavailable options labelled `<label> — not set up` and disabled unless selected) and `Model` (aria-label `AI model`, disabled if <2 models). Buttons: `Full view` (popup only), `Quick popup` (page only), `Clear chat`, `Close` (popup only, primary).
- Conversations strip (aria-label `Assistant conversations`): popup shows search input (aria-label `Search conversations`, placeholder `Search conversations`) + select (aria-label `Current conversation`); buttons `New chat`, `Rename`, `Archive`, `Delete`, `Export`. Optional `<details>` `Legacy shared chat · N messages` with button `Import into this project`.
- Studio-agent control slot (StudioAgentStrip) when `agentControl` provided.
- Coach panel (toggle; default enabled): `Quick Start Guide` - "Your AI assistant — ask anything or use the quick actions below." button `Hide Guide`; `Tip` card with `New tip` (5 tips: shortcuts, moodboard, references, research query, drift); `Walkthrough` n/5 with `Back`, `Next`, step action button (Open Project Hub / Open Import / Open Image Gen / Open Moodboard / Open Review), `Restart`; `Assistant Memory` textarea (placeholder "Example: Keep answers short. Always propose executable steps first.") + `Save Memory` + feedback counter `Feedback: N helpful / M needs work`; `Go to` chips (🎬 My Project, 🖼️ Make Image, 🎥 Make Video, 🗂️ Moodboard, ⚙️ Settings, ✅ Check Setup, 🔑 Get Gemini Key, 🔑 FAL Key, 🔑 Replicate Key, 🔑 Sonauto Key, 🌅 Get Lighting Ideas); `Ask AI` chips (🗺️ How do I start?, ➡️ What's next?, 💡 Give me inspiration, 🔑 Help me set up AI keys, 🧠 Personalize the assistant). Hidden state shows `Guide is hidden.` + `Enable`.
- Messages area `assistant-messages` (aria-live polite): user bubble right, model bubble left; tool-call placeholder `Performing action: <tool>...`; attachments as file chips; grounding `Sources:` links; per-reply rating buttons `Helpful` / `Improve`; permission card `<agent> asks for permission` with option buttons; loading line `<agent> is thinking…` or activity text + `Stop` (local agent backends only).
- Composer: mode pills `💬 Chat`, `🔍 Search`, `🧠 Deep Think`; image preview with `Remove attachment` (aria-label); document chips (`Remove <name>`), `Reading file…`; attach notice (role=status); attach button (aria-label `Attach a file`, title "Attach an image or a document (PDF, Word, Markdown, text, spreadsheet)", multi-file); textarea (aria-label `Assistant message`, placeholder "Ask anything — e.g. 'Make me a cinematic image of a sunset'", 2 rows; Enter sends, Shift+Enter newline); `Send` (disabled while loading).
- Credit cost: none shown in the assistant UI.

### 6d. LiveConversation overlay (`components/LiveConversation.tsx`, App.tsx:10572): opened from `Live`; not inventoried in detail (voice session modal; separate file).

---

## 7. Onboarding / welcome dialog (`components/OnboardingModal.tsx`, mounted App.tsx:10587)
- Shown at first run: `showOnboarding` = `localStorage studio_onboarding_completed_v1 !== 'true'` (App.tsx:1090). Re-opened from Settings ("restart onboarding": clears key, closes Settings). Overlay `fixed inset-0 z-[90]` black/80 blur; modal `app-modal max-w-2xl max-h-[90vh]` scrolls.
- Header: wand icon, h2 `Welcome to AI Video Production Editor`, line `Step N of 4 · <step title>`; button `Skip` (always; runs finish, same as completing). Progress bar (25/50/75/100%).
- Step titles: 1 `Your Experience`, 2 `Your Look`, 3 `Connect AI`, 4 `You're Ready!`.
- Footer nav: `← Back` (disabled on step 1), `Next →` (steps 1-3) / `Start Creating →` (step 4).
- Step 1 "Your Experience": text "How do you want to use this app? You can change this anytime in the header." Two cards (single select, calls `onSelectUIMode`, pre-selected = current mode): `Just getting started` (🎬, "Simple & guided"; bullets: Create images & videos with AI / Simple timeline editor / AI assistant guides you) = Simple; `I'm a filmmaker / editor` (⚡, "Full studio suite"; bullets: All generation tools / Advanced node workflows / Full production pipeline) = Pro. Selected shows `✓ Selected`. (No card for Standard.)
- Step 2 "Your Look": text "Pick a visual style for your studio. You can change it anytime." Two buttons `🌑 Dark`, `☀️ Light` (applies theme live). (Design style / Vivid is not chosen here.)
- Step 3 "Connect AI":
  - Intro: "This app uses AI models to write, and to make images and video. They can run on this computer, or in the cloud with an API key."
  - Card `Already on this computer` with link-button `Look again`/`Looking…`; states: "Looking for local models, VEO Studio and signed-in agents…" / "Nothing found yet. That is fine: add a key below…"; ready list with `ready` chips; setup hints with `Open Settings` link; plan block `The editor will start with` / `Set up for you` + lines + "You can change any of this later in Settings and Local AI."
  - Key-need line (warn colour if required).
  - 4 key cards (password inputs, aria-label `<label> API key`, auto-save 500 ms, `saved` chip, `Get a key ↗` link, usage hint): `Google Gemini` (placeholder `AIzaSy…`, chip `start here · free` or `optional · free tier`), `fal.ai` (`fal_…`), `Replicate` (`r8_…`), `ElevenLabs` (`sk-…`).
  - Status line: `✓ N of 4 keys connected…` / `Ready without a key` / `Connected` / `○ No key yet…`; link-button `All providers →` (opens Settings).
  - `<details>` `Free on this computer, no key needed` (open by default only if a local service is running; right label `Looking…` / `N running`): rows per local service guide (name, `running · detail` chip or `Get it ↗` link, usage + setup hints; Draw Things only on Mac or when running); `Check again`; `Use Draw Things for images` button or `✓ New projects make images with Draw Things`; note about model pickers.
  - Pro-mode tip card (only when selected mode = pro): "Pro tip: Higgsfield, Midjourney (your own account) and local Claude Code / Codex agents connect in Settings → Providers and Agents."
  - Moving on from step 3 saves detected local defaults once.
- Step 4 "You're Ready!": 🚀 `You're all set!`; Simple: "Here's what you can do in Simple Mode:" + 5 cards (🖼️ Create Images, 🎥 Create Videos, ✂️ Edit Timeline, 🎵 Add Sound, 📤 Export) ; otherwise "Here's a quick overview of the studio:" + list (Image Gen, Video Gen, Project Hub, Edit Timeline, Assistant). Buttons `Open Assistant` (primary), `Open Settings`. Card "Optional: let Claude Code, Codex or another MCP client drive the editor." + `Open Settings` link. Checkbox `Don't show this again` (default checked).
- On finish (App.tsx:8414): stores completion flag if checked; if no local key and not "connected", opens Settings as popup; if startup pref `autoOpenAssistant`, opens the quick assistant after 180 ms.

---

## 8. Activity center (`components/ActivityCenter.tsx`), inside the header drawer
`section.status-card.status-card--tasks aria-label="Tasks"`
- Head: dot (accent when running), title `Tasks`, meta: `N running` / `Nothing running` / `Generations and exports show up here` (when empty); button `Clear` (only when there are finished tasks) clears finished tasks.
- Task list (running/queued first, then finished). Row: kind chip (Image, Video, Audio, 3D, Analysis, Upload, Export, Agent, Task), label (title=label), status (Queued / Running / Succeeded / Failed / Cancelled / Interrupted), provider, model id (title "Effective model submitted for this job"), origin label, elapsed (`Ns` / `Nm Ns`). Actions: running+cancellable -> `Cancel` (or custom `cancelLabel`); finished -> `Open` (title `Open source`; routes by `workspaceId`: `project.<phase>` -> Project page phase, `local-ai.*` -> Settings Local tab, `export` -> EXPORT, `upscale` -> UPSCALE; App.tsx:10238-10249), `Retry` (failed/interrupted with retry), `×` (aria-label/title `Dismiss`). Progress bar `role=progressbar` (indeterminate = 35% estimated stripe). Message line (error style when failed/interrupted).
- Sub-section `Recent messages` (aria-label `Recent messages`): title, meta `What the editor said, newest first`, `Clear` button; last 20 notices (kind label Problem / Warning / Done / Note; message with `(×N)` repeat count; time hh:mm). Source = notice log (max 200).
- Credit cost: none.

---

## 9. PresenceBar (`components/PresenceBar.tsx`), inside the header drawer
`section.status-card aria-label="Collaboration"`
- Head: status dot; title `Live session` (realtimeStatus SUBSCRIBED) / `Local session`; meta `N online` (live) or roster `N on the team` / `Just you`, plus ` · Sync via <provider>`.
- Body: current activity text (`<Workspace> · <Phase> · Shot N · Clip xxxxxxxx`); latest agent activity note `<actor>: <detail>`; lock chips (max 4) `<Scope> · <key> · <name>` (warm chip).
- People list: avatar initials, name, activity (or status label), status dot. Status labels: Active, Idle, Reviewing, Rendering, Syncing. Falls back to the local user as one entry when nobody else is present.
- Empty state: no people block if no user name.

---

## 10. StudioAgentStrip (`components/StudioAgentStrip.tsx`), in header drawer and in the assistant popup
`section.status-card.status-card--agent aria-label="Studio Agent"` (data attrs for automation).
- Head: title `Studio Agent`; status chip (Idle / Planning / Needs approval / Working / Verifying / Verified / Needs review); chips `Assistant control active`, `Approvals: every action|important decisions`, `Queue <status>`, `Approved remaining run`.
- Action buttons (`data-studio-action=studio-agent:*`): quick actions (hidden here: `showQuickActions=false`; list would be Project Hub, Storyboard, Filming, Review Phase, Edit, Focus Clip [disabled w/o selected clip]); `Resume Agent` / `Retry Run` / `Resume Run` (when an unfinished task exists and no pending approval); `Approve Run`/`Approve` + `Reject` (pending approval); `Take control` (running, not yielded); `Stop run` (running or pending).
- Controls (aria-label `Studio Agent controls`): group `Studio Agent mode` toggles `Agent mode` / `Manual only`; group `Studio Agent approval scope` toggles `Important decisions` / `Every action` (`aria-pressed`).
- Notes: `Origin: <project> · <thread>`, `Current step: ...`, manual-control note, `Approval requested: ...`, approval scope note, snapshot summary; task block with title, result summary (`Queue ready.`), `Next: ...` / `All queued steps are complete.`, step rows with chips (Queued, Running, Done, Blocked, Retry, Stopped).

---

## 11. Notifications / toasts and global dialogs
### 11a. AppDialogHost (`components/AppDialogHost.tsx`, mounted first in the shell; service `services/appDialogs.ts`)
- Toast stack `div.app-notices aria-live=polite`: max 4 visible (MAX_VISIBLE_NOTICES); each `div.app-notice app-notice--{info|success|warning|error}`, `role=alert` for error else `status`. Tone label: `Notice` / `Done` / `Check this` / `Problem`. Message. Optional action buttons (`app-button app-secondary text-xs`, dismisses then runs). Close `×` (aria-label `Dismiss`).
- Auto-dismiss 7000 ms (NOTICE_AUTO_DISMISS_MS), except sticky: error and warning tones and any notice with actions stay until closed. Tone inferred from words when not given (`notify(message,{tone,sticky,actions,key})`). Repeat of same message refreshes instead of stacking; `key` replaces older notices with that key. Every notice is also logged (200 max) and listed in Activity center > Recent messages.
- Confirm / prompt dialog: backdrop `app-confirm__backdrop` (click outside = cancel); `div.app-confirm` role `alertdialog` (confirm) or `dialog` (text prompt), aria-modal; h2 title default `Please confirm` / `Enter a value`; message; optional single text input (default value pre-selected, Enter submits, placeholder from caller); queue note `N more question(s) after this one.`; buttons: cancel (default label `Cancel`, secondary) and confirm (default `Continue`, or `OK` for prompts; danger style when `danger`). Escape cancels (captured). Focus returns to the previous element. Non-blocking for agent tool calls.
### 11b. MusicChoiceDialog (`components/MusicChoiceDialog.tsx`)
- Global question (dialog, aria-modal) title `These clips may already have music`; buttons `Keep all`, `Replace all`; per-shot rows (shot, cue text, select aria-label `Shot N: keep the model's music or replace it` with options `Keep the model's music` / `Replace with my cue`); queue note; buttons `Cancel`, primary continue (`data-automation-id=music.choice.continue`).
### 11c. GuideSyncPrompt (`components/GuideSyncPrompt.tsx`): dev builds only, once per new version when generated guide pages are stale. Confirm dialog title `Guide sync`; buttons `Run guide sync now` / `Later`.
### 11d. ProjectHistoryDialog (`components/ProjectHistoryDialog.tsx`), opened from Project menu `Restore Earlier Version…`
- Dialog aria-label `Earlier versions of this project`; h2 `Earlier versions`; text "The editor keeps a few older copies of this project. Restoring one replaces the open project with it."; input aria-label `Name for the version to keep` + keep-now button (title explains kept copies); states `Looking for earlier versions…` / `There are no earlier versions yet. A copy is kept when the project is saved, at most one every ten minutes.`; per entry `Restore` -> inline confirm "What is open now is kept as a version first." with `Cancel` and `Yes, restore`; footer `Close`.
### 11e. MediaHealthDialog (`components/MediaHealthDialog.tsx`), opened from Project menu `Media Health…`
- Dialog aria-label `Media health`; h2 `Media health`; explanatory text; `Looking…`; sections `Not used by the project (N, size)`, `Copies of the same file (N group(s))`, `Expected by the project but not found (N)` (button `Look for them in another…`, copy/relink button), `Moved to the trash earlier` (`Put back` per batch); empty state `None.`; footer `Scan again`, cleanup button (`data-automation-id=media.health.cleanup`, disabled when nothing cleanable), `Close` (primary).
### 11f. OptionsModal (`components/OptionsModal.tsx`): generic form modal driven by `modalConfig` (title h2 + fields with labels + `Cancel` / submit); used for pre-generation options with pricing check (hosted generation guard shows a notice `Hosted generation blocked by billing guardrail.` on failure).
### 11g. Banners in the content column (App.tsx:10427-10456)
- Billing banner (`app-banner app-banner--warm`, web only, not Electron): `Your 7‑day trial ended. Choose a plan to keep full access.` / `Low credits. Top up to continue hosted generation.` (+ ` Credits are exhausted. Generation is paused until top-up.`) + link `Open Billing` (./studio.html).
- Director requests banner (artist role only, when requests pending): title `Director requests`, `N change request(s) pending.`, chips `<type> <action> <target> → shots …`.
- Billing block overlay (App.tsx:10479): "Billing Required" eyebrow, title `Trial ended` / `Credits exhausted`, text, `Open Billing` link, `Refresh Status` button; page area gets `pointer-events-none opacity-45`.
- Project banners (full width, amber, above sidebar+content): `Recovery mode:` text + buttons `Save recovered copy`, `Repair primary file`; `Read-only:` newer-format text + button `Save a copy`.

---

## 12. About modal (`components/AboutModal.tsx`; opened from account menu `About & Updates` or shortcut mod+shift+i; only if `user` exists)
- Overlay z-[80]; `app-modal max-w-md`. Header: info icon, h2 `About Software`, subtitle `AI Video Production Editor`, close `×` (no aria-label). (No Escape handler in the component.)
- Card: `VERSION` `v<APP_VERSION>` (from package.json via config/appVersion); `LICENSE` `Open source, GPL-3.0-or-later`.
- Updates card: heading `Updates`, text "New versions are listed on the project's releases page. The Changelog page shows what changed.", primary link `Check for Updates` (opens `APP_RELEASES_URL`, new tab).
- Registered to: `Registered to` + `<name> (<email>)`. Footer strip `AI Video Production Editor`.
- Credit cost: none.

---

## 13. WorkspaceErrorBoundary (`components/WorkspaceErrorBoundary.tsx`, wraps every page, App.tsx:10458)
- name prop = `This page`; `resetKey` = `<activeWorkspace>:<showSettings>` (switching page clears the error).
- Error panel `div.pk-empty role=alert`: "This page hit an error and was stopped. The rest of the app is still working."; error message in small text; buttons `Try again`, `Save project now` (shows `Project saved.` or `Could not save: <message>`, aria-live polite), `Go to Dashboard`.
- Suspense fallback while a lazy page loads: `Opening page…` (`pk-empty`, role=status).

---

## 14. Auth, pricing and billing screens (only where part of shell)
- `AuthScreen` (Electron, no user; `components/AuthScreen.tsx`): left hero "Desktop Studio" brand tiles (Local Files / Tools / Pro Timeline); right card eyebrow `Desktop Studio`, h1 `AI Video Production`, label `Director Name`, input placeholder `Your Name`, primary submit button (disabled while loading) that creates a local mock user (plan `pro`). No password.
- `StudioLogin` (web, no session): h1 `AI Video Production Editor`; plan bullets (`Trial: 7 days, full access (BYOK)`, `Lifetime BYOK: one‑time 29€`, `Hosted Credits: top‑up and pay per generation`); h2 `Sign in`; `Continue with Google`, `Continue with Discord`, email field (placeholder `you@domain.com`) + magic-link button; status messages (`Check your inbox for the magic link.`, `Supabase not configured.`, failures). Interstitial `Checking session...` while auth status is checking.
- `PricingScreen` (full-screen overlay, `components/PricingScreen.tsx`, App.tsx:10610; account menu `Pricing & Usage` or `mod+shift+p`): `Close` buttons (aria-label `Close pricing screen`, title `Close (Esc)`); plan cards from `STRIPE_PLANS` with `€price / interval` (`once` for one_time) and `Buy License` / `Subscribe` button; `Project Usage & Costs` section: currency select (aria-label `Display currency`, USD/EUR), usage table, invoice export (print HTML `Project Invoice`), `Visibility & Software Fee` toggles (aria-labels `Show usage to artists`, `Show usage to directors`, `Include software fee`, `Software fee label`, `Software fee amount`), `Additional Line Items` (add/remove; aria-labels `Remove line item <label>`, `New line item label`, `New line item amount`, `Add line item`), `Model Rates` (per-row rate inputs, `Select model to add` select + `Add selected model rate`), `Provider Fallback Rates`, `Invoice Notes` textarea. Fields disabled when `!canEdit`; message "Usage visibility is disabled for your role." when hidden for the active role (`costSettings.visibility[role]`). This is where credit/cost lives; the shell shows cost only as `planLabel · €balance` in the account menu.

---

## 15. Keyboard shortcuts in the shell (no command palette exists)
No command palette / global search / spotlight found in the shell.
| Shortcut | Action | Source |
|---|---|---|
| Ctrl/Cmd + \ | Toggle sidebar collapsed (not while typing) | App.tsx:8608 |
| Ctrl/Cmd + , | Open Settings | App.tsx:8617 |
| Ctrl/Cmd + Shift + 1..8 | Go to post pages (Media, Cut, Edit, Fusion, Color, Fairlight, Photo, Deliver) (not while typing) | App.tsx:8611, PostPageBar.tsx |
| Ctrl/Cmd + Z / Shift+Z / Y | Undo / Redo (not while typing) | App.tsx:6556 |
| `toggle_pricing` mod+shift+p | Toggle Pricing | utils/shortcuts.ts:24 (rebindable in Settings) |
| `open_settings` mod+shift+s | Open Settings | :25 |
| `open_design_system` mod+shift+d | Design System (Pro only) | :26 |
| `open_about` mod+shift+i | About | :27 |
| `workspace_project` mod+1 / `workspace_edit` mod+2 / `workspace_review` mod+3 / `workspace_requests` mod+4 | Jump to page if allowed in current mode/role | :28-31, App.tsx:6770-6785 |
| Escape | Closes project/account menus, assistant popup, vivid fly-out, confirm dialog | various |
| Editor keys | see section 5 | App.tsx:6580+ |
Header hints shown to the user: `⌘\`, `⌘Z`, `⇧⌘Z`, `⌘S`/`Ctrl+S` (no listener found), `⌘,`. Mac glyphs are shown even on Windows in titles (only Save item switches by platform).

---

## 16. Other shell facts for the redesign
- Persisted shell state keys: `ui_mode_v1`, `ui_style_v1`, `studio_sidebar_collapsed_v1`, `studio_onboarding_completed_v1`, theme (dark default), `page_shell_timeline_*`.
- `data-studio-action` hooks (must survive any redesign; the Studio Agent clicks them): `workspace:<id>` on every page button, `workspace-group:<id>` on groups, `studio-agent:*` buttons; `data-automation-id` on media-health / music-choice buttons.
- Design-system constraints from CLAUDE.md: colours from tokens, shared buttons in index.css, document-like pages scroll through `app-page-scroll`; new/renamed sidebar pages need `docs/pages/PAGE_<ID>.md`.
- Classes to know: header `.app-toolbar*`, `.toolbar-button`, `.toolbar-project*`, `.toolbar-segmented*`, `.toolbar-activity*`, `.toolbar-avatar*`, `.app-menu*`, `.toolbar-popover*`; classic sidebar `.app-sidebar*`; vivid `.vside`, `.vrail*`, `.vpanel*`, `.vtile`; post bar `.post-pagebar*`; dock `.ai-tool-dock*`; toasts `.app-notice*`; dialogs `.app-confirm*`, `.app-modal`.
- Items NOT present in the shell: breadcrumb prev/next buttons, global search, notifications bell, credit chip in header, help menu button, per-group collapse, "what's new" toast.

## Not covered
- Settings page/popup content (`renderSettings`), LiveConversation internals, per-page content, Dashboard (rail `Home`) content, PricingScreen table internals beyond headings, full SidebarProps behaviours of `index.css`/design-style CSS (class styling not read).
# Settings dialog inventory (for redesign)

Paths relative to `F:\ai-video-production-editor\src\`. `AKM` = `components/ApiKeyModal.tsx`.

## 0. Shell / chrome (AKM)
- Mounted by `App.tsx:8652 renderSettings(page)`: page mode (main area, `settingsPopup=false`, App.tsx:10465) or popup (`fixed inset-0 bg-black/60 backdrop-blur-md z-50`, `role=dialog aria-modal`, App.tsx:10609). Props `initialSection` (LOCAL_AI sidebar entry -> `local`, App.tsx:865/2354; 3D lib event -> `libraries3d`, App.tsx:842).
- Sidebar nav `NAV_ASIDE` (AKM:562): header "Settings" + hint (`onClose` ? "Keys stay on this machine." : "Add one key to start creating."). In page mode portaled into `#settings-nav-slot` of VividSidebar (components/VividSidebar.tsx:87) if present (polled every 400ms), else own aside.
- Nav items (AKM:550), label / dynamic hint / icon:
  1. AI providers / "{connectedCount} of {providerTotal} connected" / Sparkles
  2. On this computer / "Ollama, LM Studio, ComfyUI" / BrainCircuit
  3. 3D libraries / "Poly Haven, ambientCG, Sketchfab" / Folder
  4. Agents / names of installed agents else "Claude Code, Codex" / Keyboard
  5. Cloud / "connected" or "Dropbox, Google Drive" / Folder
  6. Publishing accounts / "YouTube" / Sparkles
  7. Shortcuts / "keyboard" / Keyboard
  8. Startup / "workspace, assistant" / Settings
  9. Autosave / "on"|"off" / Info
- Bottom of nav: button "Close" (popup) or "<- Back" (page); only if `onClose`.
- Footer (all sections, AKM:942): left = error text (`settings__error`) else hint "{n} provider(s) connected"; right primary button "Save" (if onClose) / "Save & start" (first run). Disabled: never.
  - `handleSaveKey` (AKM:264): validates main video connection (required complete only when default video=custom & model custom-video or no endpoint models), writes all key cards to localStorage (empty = remove), google provider, preferred provider, AI defaults + models, transcription, video host, Dropbox/Drive client IDs; then `onKeySelected` (closes). Everything else (shortcuts, startup, autosave, picture-check, pipeline text, endpoints, Models toggles, splash, 3D keys, local AI) saves immediately on change.
- Mode dependence: NONE. `config/uiModes.ts` (beginner/advanced/pro) is not referenced in ApiKeyModal or any section component; every section/tab shows in every mode.
- No credit cost anywhere in Settings (only "Test key"/"Test"/"Fetch models" provider calls; Endpoint generator "can use your plan or cost money").
- NOT in Settings (grep): ExtraAssetsSection (project-hub MarketingPhase), OptionsModal (App generation-options modal), LocalVoicePanel / LocalWhisperBox / VoiceServerBox (VoiceStudioWorkspace), ModelInstallCard (SpeakerToolsBox).

## 1. AI providers (section `providers`, AKM:587)
Order top to bottom:
- `ManagedKeysToggle` (AKM:85, only when `window.electron.secrets.managedInfo/setManaged` exist): checkbox "Keep provider keys out of the page (experimental)"; hint text; appends " Restart the editor to apply." / " On."
- Head h3 "AI providers"; hint: all essential connected -> "Everything essential is connected. Add more providers as you need their models." else "Add {a Gemini or fal.ai key | the remaining recommended keys} to unlock generation. Keys are stored locally and never sent anywhere but the provider."
- Tablist (`data-testid ai-providers-tabs`, default tab = Overview). Tabs (label + small count):
  - Overview ("{n} to fix" if attention) / Connect ("{connected} of {total}") / Custom endpoints (count) / Defaults (none) / Models (registered route total)
  - Panels all rendered, inactive `hidden`.

### 1a. Tab Overview (`AiProvidersOverview.tsx`)
- Search input type=search, placeholder "Search providers, models and endpoints" (:40).
- Three states:
  - Search results (query non-empty): rows (button; title, kind small "task"/"your endpoint"/"provider", detail, status chip connected/ready/"needs a choice"); empty: `Nothing matches "<q>". Try a provider name, or a word like "video" or "voice".` Click jumps to tab (task -> detail view).
  - Task detail (after tile click): "<- Overview" button; title with status dot + chip (Ready / Needs a choice / Not set up); cards: "Default" (default label + button "Change default" -> Defaults tab); "Providers that can do this" (connected = chip "connected"; not connected = button "Add key" -> Connect); "Your endpoints" (hidden for music/subtitles; each "Manage"; empty: "None added for this task." + "Add endpoint").
  - Default: tiles grid (6 tasks: Images, Video, Voice, Music, Subtitles, Text; dot + headline); "Needs attention" box (role=status) with lines + button "Add a key" (fixTab=connect) or "Choose"; three buttons "All keys ({n of m})", "Custom endpoints ({n})", "Model list ({n})"; hint "Only saved keys count here. A key you have typed but not saved yet shows as not connected."
- Task->provider lists: services/aiReadiness.ts:17.

### 1b. Tab Connect (AKM:687)
- h4 "API keys and sign-ins" + chip "{n} of {m} connected".
- Groups (providerKeyCards.ts KEY_GROUPS), each `<section>` h5 + cards. Empty groups skipped except `media` (always shows Midjourney card):
  1. All-round: text, images, video and voice (Google Gemini*, fal.ai*, Replicate*, xAI Grok)
  2. Images and video (Midjourney card first, Runway, LTX, Higgsfield, MachGen)
  3. Voice, music, sound and subtitles (ElevenLabs*, Sonauto, Sonilo, Deepgram)
  4. 3D worlds (World Labs)
  5. Text and planning (OpenAI (API), Anthropic Claude, OpenRouter, DeepSeek, Kimi (Moonshot), GLM (Z.ai), Qwen (Alibaba DashScope), Mistral, MiniMax (text API))
  6. Research and stock media (Brave Search, Unsplash)
  - (*) essential/"recommended". Only essential or filled cards show until "Show N more provider(s)" is pressed.
- Key card (`renderProvider`, AKM:395):
  - Head: status dot, name; chips: "recommended" (warn; essential & empty), "saved" (ok), "unsaved" (accent), "no key" (non-essential empty); link "Get a key ↗" (new tab).
  - Input: lock icon, type=password (toggle), placeholder per card (e.g. `AIzaSy…`, `fal_…`, `r8_…`, `xai_…`, `Runway API key`, `LTX API key`, `KEY_ID:KEY_SECRET`, `MGA_<key_id>:<secret>`, `sk-…`, `sa_…`, `Deepgram API key`, `WLT-…`, `sk-ant-…`, `sk-or-…`, `Z.ai API key`, `Mistral API key`, `MiniMax API key`, `BSA_…`, `Unsplash Access Key`), aria-label "{label} API key"; eye button (title Show key/Hide key; `settings.key.{id}.reveal`).
  - Buttons row: "Test key" (only providers with a key-check, `keyCheckProviderForRow`; disabled when empty or busy; label "Testing…"; result span role=status per `result.status`); "Fetch models" (only providers with `protocol`, i.e. hosted text; disabled when empty/busy; "Asking…"; result message; then multi-select `{label} models found` + button "Add selected"; messages: "N models found.", "Select one or more models first.", "N added to the model list.", "This provider has no API address.").
  - Hint `usedFor` text.
  - Extras: Higgsfield -> segmented "Video host for shared models" Auto / fal.ai / Higgsfield + hint; Google -> select "Run Google models via" (Gemini (AI Studio) / Replicate) + hint "Replicate makes Gemini 3 Pro + Veo work without a Gemini key."
- Midjourney card (AKM:487) "Midjourney · Jeff": chip "desktop app only" / "signed in" / "not signed in"; busy chip "{n} rendering · {m} waiting"; buttons "Show window"/"Hide window" (connected only), "Sign out" ("Signing out…") or primary "Sign in" ("Waiting for sign-in…"); hint (no API key, terms warning); error line; segmented "Parallel jobs" 1-6 + hint (only when available).
- Buttons "Show {n} more provider(s)" (outline) / "Show fewer".
- Collapsible (closed) `<details>` "Providers without a key card" + count: list of provider label + note (`providersWithoutCard()`; notes e.g. auto, minimax, mirelo, veo-studio, custom, local, codex, gemini-cli, planned ones).

### 1c. Tab Custom endpoints (`CustomEndpointsSection.tsx`)
- h4 "Custom endpoints" + chip "{n} added"; hint paragraph (where models appear; Project Hub and Node Space use only main video connection; saved on Save endpoint).
- `MainVideoConnection` card (always first; `MainVideoConnection.tsx`): "Main video connection" chips Video / VEO Studio|Custom JSON / "set up"|"not set up"; hint with base URL; `<details>` "Set up or change this connection" (closed). Inside:
  - select "Request format": Custom JSON API / VEO Studio (switch to VEO sets duration "4, 6, 8", keeps auth value)
  - VEO hint (API Engine, base URL incl /v1, key, 4/6/8 s, 16:9|9:16) or JSON hint with placeholders
  - input "Base URL" ph `http://127.0.0.1:8000`; button "Test connection" (disabled when empty/testing; "Testing…") + ok/error message
  - VEO: select "Video quality" 720p / 1080p (default 1080)
  - JSON: "Model ID (optional)"; "Supported durations in seconds (comma-separated)" ph `2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30`; "Submit path" ph `/generate`; "JSON request body" textarea 3; "Status path (for queued jobs)" ph `/jobs/{{jobId}}`; "Download path (when the response has no video URL)" ph `/jobs/{{jobId}}/download`; raw-named fields jobIdField (ph data.id), statusField, videoUrlField (ph data.output.url), videoBase64Field, errorField; "Complete statuses" ph `complete, completed, succeeded, success`; "Failed statuses" ph `failed, error, cancelled`; "Auth header name" ph `Authorization`
  - "VEO Studio API key" (ph `veo_…`) / "Auth header value" (ph `Bearer …`), password + eye (`settings.key.custom-video-auth.reveal`)
  - number inputs: "Polling interval (seconds)" ph 3; "Maximum status checks" ph 120; "Request timeout (seconds, 30 to 3600)" ph 300
  - primary "Save connection" + result "Connection saved." / error
- Endpoint cards (`EndpointCard`): dot; name; chips media (Text/Image/Video/Voice & audio), format (OpenAI-compatible / Custom JSON / VEO Studio online), "key saved"|"no key"; hint `{baseUrl} · {models}`; VEO notes; buttons "Test" (`settings.endpoint.{id}.test`, disabled busy, "Testing…"), "Edit", "Remove" (confirm "Remove {label} and its saved key?" danger "Remove endpoint"); result span.
- Endpoint form (`EndpointForm`, title "New endpoint" / "Edit {label}", replaces the card in place): grid
  - select "Type" (Text/Image/Video/Voice & audio; disabled when editing); select "Request format" (OpenAI-compatible / Custom JSON); input "Name" max 40 ph "My server"; "Base URL" ph `https://api.example.com/v1` | `http://127.0.0.1:8000`
  - "API key" password + eye; ph "Key saved (type to replace)" / "Optional for a server on your own computer or network"; checkbox "Forget the saved key" (only when key saved)
  - audio: "Voice name (used when the page picks none)" ph alloy
  - VEO host only: video -> select "Quality (1080p is for Veo 3.1 Lite)" 720p/1080p + checkbox "Reword a prompt the safety filter refuses, and try again"; image -> select "Thinking (Nano Banana 2.1 only)" Default (low)/Low/Medium/High; audio -> select "Voice type" (Follows the voice/Premium/Global/Standard), number "Speed (0.5 to 2)" (non-premium), textarea "Instructions (premium voices, up to 400 characters)"
  - textarea "Models (one per line, "id | name")" (JSON: "optional")
  - OpenAI format: format hint per media; JSON format: hint with placeholders + fields: "Submit path" ph generate; "JSON request body"; mapping fields (text: "Field with the answer text"; file kinds: "Field with a link to the result", "…as base64", "Field with the job ID (queued jobs)", "Field with the job status", "Status path", "Download path…"; all: "Field with an error message", "Key header"); non-text: "Complete statuses", "Failed statuses"; video: "Clip lengths in seconds"; numbers: "Polling interval (seconds)", "Maximum status checks", "Request timeout (seconds, 30 to 3600)" (text only the timeout)
  - hint about https / one-time host approval for internet hosts
  - buttons: "Test" (disabled busy/no URL), "Fetch models" (not JSON; disabled busy/no URL), primary "Save endpoint" (disabled busy), "Cancel"; result span
- Import panel (`EndpointImportPanel.tsx`, shown after "Import"): title "Import an endpoint"; hint; method toggle buttons "Paste JSON" / "From a file" / "From a link"; paste: textarea "Endpoint JSON" 8 rows ph `{ "type": "video", "format": "json", … }` + primary "Fill the form" (disabled empty); file: file input `.json` "Endpoint file (.json)"; link: input "Direct link to the .json file" ph `https://example.com/my-endpoint.json` + hint + "Fill the form" ("Reading…"); "Cancel"; error span. Then hint "No endpoint file yet?…", buttons "AI provider generator" (toggle) and "Copy prompt for another AI" (message "Copied. Paste it into your AI together with your API documentation."), `<details>` "View the prompt" (closed; readonly textarea 12 rows).
  - Generator box (`EndpointGeneratorBox.tsx`): hint "Uses your text AI: …sent to it; keys hidden; can use your plan or cost money." (this is the only paid/credit-relevant action); textarea "The API's documentation" (8 rows; ph "Paste the pages about making one result…") / "Your answer" (3 rows); primary "Make the settings" / "Send" / "Reading… this can take a few minutes" (disabled busy/empty); "Start again"; reply "AI: …"; error; "N things that look like keys were hidden before sending."
- Below list: note line (role=status); when no form/import open: "Quick add:" rows per media (Text/Image/Video/Voice & audio) with preset buttons: Text: Groq, Together AI, Fireworks AI, Cerebras (fastText presets, endpointPresets.ts:61-64; more may follow), Image: OpenAI image, Together AI image, Gull Auto Boot image; Voice: Local Kokoro voice; Video: Gull Auto Boot video (`settings.endpoint.preset.{id}`); then outline buttons "Add endpoint" (`settings.endpoint.add`) and "Import" (`settings.endpoint.import`).
- Empty state: no empty-state text for zero endpoints (only chip "0 added" + main connection card).

### 1d. Tab Defaults (AKM:614)
Card head "Default AI providers"; then groups:
- **Preferred provider** (h4): select "App-wide preferred provider" (Custom per workflow / Google Gemini / fal.ai / Replicate / xAI / Local models); hint "This preference is resolved when a new job starts…"; checkbox "Apply to new projects". If not custom: `<details open>` "Preferred-provider task map" ({n} preferred routes) with intro and one row per workflow (Text and planning, Images, Image edits, Video, Voice, Music, Transcription, 3D worlds, 3D objects): title + status, route line (provider · model or "Fallback: …"), explanation, checkbox "Keep workflow override".
- **Text**: read-only "Production pipeline text" value + hint "Change this under Local agents…" (actual control is on Agents tab).
- **Images and video** (grid): select "Images" (Gemini / FAL / Replicate / xAI / MachGen / Local ComfyUI / Custom endpoint / Auto; changing resets model); "Image model" (ModelPicker, empty "Provider preset"; hidden when Auto) + status line; select "Video" (Gemini Omni Flash / FAL / Replicate / xAI / MachGen / Local ComfyUI / Custom self-hosted or added endpoint / Auto); "Video model" ModelPicker (hidden when Auto) + status line.
- **Voice, subtitles and music**: select "Voice" (ElevenLabs / Minimax (Replicate) / "Your voice endpoint" only if an audio endpoint exists); if custom: select "Voice endpoint" ("The first saved voice endpoint" + endpoints); if ElevenLabs: input "ElevenLabs voice model" max 100 ph `eleven_multilingual_v2 (provider preset)`; wide hint about Voice default vs Character Sheet/narrator; select "Subtitle transcription" (Gemini Flash (existing) / ElevenLabs Scribe v3 (evaluation) / Deepgram Nova-3 / Whisper on this computer (offline, free)) with status line per choice (key needed notes); select "Music" (Lyria 2 (Replicate) / Sonauto v3).
- Defaults not shown: image/video "Auto" hides model picker.

### 1e. Tab Models (AKM:675 + `ModelsPanel.tsx`)
- `<details open>` "Models and providers" {n} registered routes; intro counts (live verified / fixture tested / integrated, output unverified / need provider setup / need local setup).
- ModelsPanel: intro; `<details>` (closed) "Add or update a model" ("new versions: Claude Opus 5.6, Seedance 3…") -> `AddModelPanel`:
  - intro; "Text model" form: select Provider (openai-compatible providers), "Model id" ph `claude-opus-5-6`, "Name" ph `Claude Opus 5.6`, select "Replaces (optional)" ("Nothing: keep both"+older), primary "Add model"; status message.
  - "fal video model (a newer version of one you have)" form: select "Newer version of", "Id" ph `seedance-3-t2v-fal`, "Name", "Text-to-video path", "Image-to-video path", "Cost per second, USD (optional)" ph "same as the older one", checkbox "It replaces the older model (hide the older one, move my saved choices)", primary "Add model", "Restart now" (after save; reloads window), list "Models you added:" each with "Remove".
- note line; `<details>` (closed) "Providers" {n registered}: per provider row: label, kind, media list, model count, "Planned: no model runs through it yet"/"Integrated", key state (Key saved/No key saved/Set up/Needs local setup), notes.
- Filter bar: tabs (role=tablist) All / Text / Image / Video / Voice & audio / World & 3D; search input ph "Search models"; select "Provider" (All providers + ...); checkbox "Include switched-off ({n})" (default on).
- Count "{n} of {m} models shown"; empty "No model matches."
- Groups per provider (h4 + count), model rows: title (+ " · default"), media; tasks + entryPoints; gate label + availability label + "N routes: …"; evidence ("Checked {date} · {entry}", checks); notes; actions: checkbox "Show in pickers"; text: button "Use for text and planning" / status "Used for text and planning"; "Newer version…" (-> select "Choose the newer model" + "Replace"/"Cancel"); replaced: "Replaced by X" + "Undo"; image/video: "Make default" (hidden when already default; limited to supported providers).
- Footer hint "Defaults apply where supported. Saved project choices and manual picks take priority. A provider must support the task; connecting a key alone does not add a model."

## 2. On this computer (section `local`, AKM:724 + `LocalAiSections.tsx`)
- h3 "On this computer"; hint "Models that run on your own computer: free, private and offline. Choose one for text in Defaults or under Agents."
- Tabs (`settings-tab`): "Text models" (Ollama · LM Studio) [default] / "Image & video models" (ComfyUI · one-click downloads) / "Draw Things" (Apple silicon). Footer hint "Everything here runs on your computer. Nothing is billed."
### 2a. Text models (`TextModelsPanel`)
- Hero "Text models" + paragraph.
- Card: select "Server" (Ollama / LM Studio / Other (OpenAI-compatible); changing sets default URL and clears model); input "Address"; button "Check"; status line (Checking… / "{provider} is running (vX)." / not-running help with ollama.com/download link, LM Studio Developer->Start server port 1234, or "No server answers at {url}.").
- Card "Production pipeline connection": hint current global choice; select "Model" ("Choose a model…" / "No models installed yet"; options id · size · vision); buttons primary "Test" (disabled no model/testing/offline; "Testing…"; sends a short prompt to the local model, free), "Use globally for text" / "Selected globally" (disabled no model/offline); message line.
- Ollama only: card "Download a model": hint; list of RECOMMENDED_LOCAL_LLMS rows (label, tag · size · memory · vision, note, progress bar, error); actions: installed -> "Use"/"In use" + trash icon (confirm "Delete {id} from Ollama?" "Delete model"); pulling -> "Cancel"; else "Download" (disabled when server offline). Form: input "Any model from ollama.com/library" ph `e.g. qwen3-vl:8b` + "Download".
- LM Studio only: help box "Getting models in LM Studio".
### 2b. Image & video models (`ImageModelsPanel`)
- Not desktop: hero + "Downloading and running open-weights models needs the desktop app." only.
- Hero; card: input "ComfyUI models folder" ph `…/ComfyUI/models`, buttons "Choose" (folder dialog), "Open" (only if set); status "ComfyUI is running at {url}." / "not running…" with ComfyUI Desktop link / "Checking ComfyUI…"; password input "Hugging Face token (only for gated models such as FLUX.3 Klein)" ph `hf_…`; hint.
- List of LOCAL_MODEL_CATALOG: icon image/video, label · vendor, summary, tag chips (capabilities, "{vram} VRAM", size, license link "Commercial use OK|limited|Non-commercial only", "Needs HF token"); actions: "Installed" + trash (confirm "Delete the {label} files from {root}?" "Delete files"), "Cancel" while running, else "Download"/"Resume" (disabled without folder; title "Choose the models folder first"); checkbox "Also download the prompt enhancer (+size): note" (only optional files, not installed); progress bar; error; license note.
### 2c. Draw Things
- Hero; input "Address" ph `DRAW_THINGS_DEFAULT_URL` (saved on type), button "Check"; status "Draw Things is connected · model: X." / "Not connected." / "Checking…"; help box "Setup" with 4 steps.

## 3. 3D libraries (section `libraries3d`, `setdesign/libraries/Library3dSettingsSection.tsx`)
- h3 "3D libraries"; hint (free libraries, keys local, licences stored).
- Providers with a key: card with dot, label, chip types (Models, HDRIs), chips "saved"/"unsaved", link "Get a key ↗"; password input ph `provider.keyPlaceholder || keyLabel || "API key"` (saves on blur/Enter, not by footer Save); hint description (+ "Search works without a key; downloads need it."); "Licence: …".
- Free (no key) providers: card with chip types, chip "no key needed", homepage link, description, licence.
- Nav hint lists Poly Haven, ambientCG, Sketchfab; list comes from `registry.ts` (auto).
- Variant "compact" exists for the Set Design panel (not Settings).

## 4. Agents (section `agents`, AKM:734)
- h3 "Agents"; tabs (`data-testid agents-tabs`): "Run inside the editor" [default] / "Control from outside".
### 4a. Run inside the editor
- Hint (Claude Code and Codex run inside editor, no key); button "Refresh" (outline). Alert info "Local agents are available in the desktop app only." when not desktop.
- select "Pipeline text provider" (`app-select`; options: Gemini API · api-key, Local / OpenAI-compatible · local-server, Codex CLI · subscription-agent, Claude Code · subscription-agent, Gemini CLI · subscription-agent; Codex/Gemini CLI/Claude Code options disabled when not installed); status line `describePipelineTextSelection`; billing note; info alert with availability reason when unavailable; warn alerts (Codex not signed in; Gemini CLI no key found); hint "Applies immediately to eligible text-only pipeline actions…".
- select "Picture checks" (`Picture checks provider`: Gemini / Claude Code (disabled when not installed)); note per option; warn alert if Claude Code not signed in; hint "Applies to Check frames, the continuity review…".
- Agent cards (one per `localAgents`): dot, label; chips version|"installed"/"not installed", sign-in state ("signed in" / "key found"|"login found" / "not signed in" / "sign-in unknown"), "running", "adapter missing"; buttons "Sign in"/"Sign in again" (installed; opens terminal), "Stop" (running); hint binary path or `loginHint`; extra loginHint when installed and not signed in.
- `AgentSafetyPanel` (desktop only): h4 "Permissions and folders"; per running session: label (contextId), chip "Allows without asking"/"Asks first", button "Allow without asking" (confirm danger "Allow without asking?" / "Allow") or "Ask first again"; empty: "No agent is running. Every session starts on Ask…"; hint on approved folders; list: "Open project: …", "Editor workspace: …", added folders each with "Remove"; buttons "Add folder", "Refresh log", "Export log" (downloads agent-activity.jsonl; "The activity log is empty." note); warn alert note; `<details>` (closed) "Activity log (N latest)" with path, empty "Nothing yet. Permission answers, policy changes and refused folders appear here." or `<pre>` log.
- Closing hint "Pick the agent at the top of the Assistant panel…".
### 4b. Control from outside (`StudioConnectPanel.tsx`, rendered only when tab active)
- Not desktop: info alert "Connecting Claude and Codex works in the desktop app only."
- h3 "Claude & Codex" + hint; status line "Editor tools are available on this computer · N tools." / "The tool server is not running. Restart the app."
- Client cards (claude-code, codex, claude-desktop): dot, label, chips "connected"/"not installed"; button "Connect"/"Disconnect"/"Working…" (disabled busy, or not installed & not connected); blurb; "Registered in {path}".
- notice alert (ok/error); hint "Then just ask, e.g. …"; "Recent agent actions" (first 6: tool · done|failed · time ago).
- "Check the connection": button "Test connection" ("Testing…"), result alert.
- "Set up any other MCP client": hint; `<pre>` client config; button "Copy config" ("Copied"); paths: Bridge script, Connection file, Runs with, each with "Copy" and (first two) "Show in folder"; hint if bridge not installed; token warning.
- `<details>` (closed) "Direct HTTP access for scripts (MCP URL / REST / token)": MCP URL, REST lines, Token masked + "Show"/"Hide", "Copy", "New token"; example curl + "Copy".

## 5. Cloud (section `cloud`, AKM:827)
- h3 "Cloud storage"; hint "Paste an OAuth client ID, save, then connect. Files stay in your own account."
- Two cards via `renderCloud` (Dropbox, Google Drive): dot, name, chip "connected"/"not connected", chip "client id saved" (saved & not connected); button primary "Connect" (disabled when client ID empty) or outline "Disconnect"; text input ph "{label} OAuth client ID" (folder icon); hint "Redirect URI: {origin+path}" (code).
- Error alert (danger) `cloudError`. Client IDs persist on footer Save (and on Connect).

## 6. Publishing accounts (section `publishing`, `PublishingAccountsSection.tsx`)
- Not desktop: only text "Publishing accounts need the desktop app." (no header).
- h3 "Publishing accounts"; long hint (nothing is posted yet; developer app IDs; secrets encrypted by OS). Load error alert; "Reading the accounts…".
- Platform cards (YouTube first, then alphabetical by name): name + `accountLine`, state text (right), redirect-URI hint when not connected (OAuth kinds); OAuth: text input "{name} {idLabel}" ph `{idLabel} saved (paste a new one to replace it)` or `{idLabel} ({idHint})`; password input "{name} client secret" (if `needsSecret`) ph "Client secret"/"Client secret saved (paste a new one to replace it)"; buttons "Save" ("Saving…"; disabled empty/busy; YouTube validates `.apps.googleusercontent.com`), "Connect" ("Waiting for the browser…"; disabled until id (+secret) saved). Token kind: password input ph idLabel + "Connect" ("Checking…"; disabled empty). Connected: "Disconnect" ("Removing…"). Error alert.
- Footer card: "Export only, no sign-in (the app writes the package, you upload it): Snapchat, WhatsApp, WeChat, Bilibili, Rumble."
- Platform list comes from main process (`window.electron.publishAccounts.status()`), not hard-coded in the renderer.

## 7. Shortcuts (section `shortcuts`, AKM:842)
- h3 "Keyboard shortcuts"; hint "Format: mod+shift+p, ctrl+k, cmd+1. Leave a field empty to disable it."; button "Reset to defaults" (outline).
- List rows (label + description + mono text input, ph "disabled", aria "{label} shortcut"), saved immediately:
  - Toggle Pricing (Open or close Pricing & Usage) `mod+shift+p`; Open Settings (API keys and studio settings) `mod+shift+s`; Open Design System (UI utility sheet) `mod+shift+d`; Open About (About & Updates modal) `mod+shift+i`; Workspace: Project (Switch to Project Hub) `mod+1`; Workspace: Edit (Switch to Editor) `mod+2`; Workspace: Review (Switch to Director Review) `mod+3`; Workspace: Requests (Switch to Requests) `mod+4`.

## 8. Startup (section `startup`, AKM:865)
- h3 "Startup & assistant"; hint "What you see first, and how much the assistant does on its own."
- Card 1: select "Open on launch" (Project Hub / Images / Video / Moodboard / Edit timeline); switch "Open the assistant automatically" (hint "Shows the assistant panel when the app starts.").
- Card 2: segmented "Studio agent" (Agent mode / Manual only); segmented "Ask before acting" (Important decisions / Every action).
- Quiet card "Welcome walkthrough" (hint "Replay the first-run tour any time.") + button "Start again" (clears onboarding flag, closes Settings).
- `SplashSettingsSection` card "Start" (hint "The short logo animation when the app opens. Click or press Esc to skip it."): button "Play now"; switch "Start animation" (hint "Shown once per app start, never on workspace switches."); switch "Start sound" (hint "A soft 60 Hz hum that opens into a chord."; disabled when animation off); range "Volume" 0-100 step 5 + % + button "Listen" (disabled when sound off); segmented "Style": Gold line / Green silhouette / Minimal (disabled when animation off); segmented "Background": Follow theme / Black / Cream (disabled when animation off).

## 9. Autosave (section `autosave`, AKM:914)
- h3 "Autosave"; hint "Saves the project folder in the background after you stop editing."
- Card: switch "Autosave" (hint "Write changes to the project folder automatically."); switch "Offer recovery after a crash" (hint "Restores the last autosave after an unclean shutdown.").
- Card: number "Wait after the last edit" (3-180 s, default 20, disabled when autosave off); number "At most one save every" (15-900 s, default 60, disabled when off).
- Defaults when props missing: enabled true, debounce 20000, minInterval 60000, recover true.

## 10. Cross-cutting notes
- Tab/segmented UI styles in use: `settings-tabs/settings-tab`, `pk-seg`, `settings-provider` cards, `pk-card`, `pk-switch`, `pk-field`, `pk-chip` variants (ok/warn/accent), `edit-text-btn(--outline|--primary)`, also legacy `btn-secondary/btn-primary` (ModelsPanel/AddModelPanel), `app-button app-secondary/primary` (LocalAi, Publishing), `app-select`/`app-input`. Three button families, worth unifying.
- State saving is split: footer Save (keys, defaults, models choice, transcription, google/video host, cloud IDs, main video) vs instant save (everything else; endpoints save on their own button).
- Tests referencing structure: `components/apiKeyModalTabs.test.ts`; automation ids `settings.ai.tab.*`, `settings.agents.tab.*`, `settings.local.tab.*`, `settings.key.{id}.(reveal|test|models)`, `settings.endpoint.*`, `settings.managedKeys`.
# EDIT (Timeline) page inventory

Sidebar: group "Edit" (Simple mode: "Edit"; Standard: "Post"), item **Timeline** ("Assemble the main timeline", `src/config/workspaceNav.ts:118`). Simple-mode label **"Edit Video"** (`uiModes.ts:153`). Workspace id `EDIT`.
Root: `EditWorkspace.tsx:2381` `.studio-workspace.edit-workspace.ppx-root` (`ppx-dark` when pro). data-automation-id `pp.editor`, `data-workspace`, `data-tool`.

Scope notes
- `cut-pro/*` and `media-pro/*` are NOT rendered by EDIT. cut-pro = TRIM page (`TrimWorkspace.tsx:26-36`), media-pro = IMPORT page (`ImportWorkspace.tsx:2`). Only `cut-pro/sourceEditTrack` is used by App.tsx (logic only). Not inventoried here.
- `AudioMasteringPanel` is NOT on EDIT (only `sound-pro/SoundBrowser.tsx`). `Waveform.tsx` = tiny canvas drawn inside audio clips (Timeline.tsx:1836). `TrackPointDialog` opens from Inspector > Transform.
- `uiModes.ts`: no per-mode UI inside EDIT. Mode only decides (a) whether EDIT is in the sidebar (all 3 modes: yes), (b) sidebar label, (c) which sibling pages show in the bottom Post page bar (see "Bottom page bar"). No `uiMode` reference in any EDIT component (grep clean).
- No credit cost is shown anywhere on this page. Paid/AI actions exist (Music, Auto Cut, Edit Agent, Subtitles, AI effects, Look Agent) but none display credits; only Subtitles shows a Scribe USD estimate (TitlesPanel.tsx:524).

## 0. Two layouts (key redesign fact)
Layout state `pro.workspace` (`proLayout.ts:31`): `editing` (DEFAULT, `createDefaultProLayoutState` workspace:'editing', proLayout.ts:178) | `color` | `effects` | `audio` | `classic`. Persisted localStorage `edit_workspace_pro_layout_v1` (debounced 250 ms).
- `isPro = workspace !== 'classic'` (EditWorkspace.tsx:786). Pro = dark docked-panel NLE ("ppx-*"); Classic = old 3-column (Browser | Monitor+Timeline | Inspector) ("edit-*").
- Render order pro: ModeBar, WorkspaceBar, ProDock body. Classic: WorkspaceBar, 3-col row.
- Overlays (both): ImageEditorModal, toast, ShortcutsOverlay, FullscreenMonitor.

## 1. Pro: Mode bar (top header) — only when pro (`ModeBar.tsx`, EditWorkspace.tsx:2383)
`header.ppx-modebar` `pp.modebar`
1. Home icon button (title "Project overview") -> switches to PROJECT; disabled if no onSwitch or PROJECT not accessible. `pp.modebar.home`
2. nav "Workspace" tabs: **Import** ("Review and import media"), **Edit** ("Cut, color, effects, and audio", active, aria-current), **Export** ("Render the sequence"). Disabled if workspace not accessible in current UI mode. `pp.modebar.import|edit|export`
3. Centre title: project name or "Untitled Project".
4. Trailing: shuttle-rate badge (`pp.shuttle.rate`) e.g. `◂ 2×`, `4× ▸` only while J/L shuttle != 0.

## 2. Workspace bar (both layouts) — `ProPanels.tsx:1074 WorkspaceBar`, `pp.workspace-bar`
Order left→right:
1. Tabs (aria-pressed, `pp.workspace.<id>`): **Edit** ("Source, Program, Project, and Timeline"), **Color** ("Large program monitor with effect controls"), **Effects** ("Effect browser and effect controls in focus"), **Audio** ("Audio mixer and meters in focus"), **Classic** ("Traditional browser, monitor, and inspector layout").
2. spacer
3. trailing (pro only, `proBarTrailing` EditWorkspace.tsx:2360):
   - select "Sequence aspect ratio" `pp.sequence.aspect`: 16:9, 9:16, 1:1, 4:3, 3:4, 1.85:1, 2.35:1, 2.39:1 (Scope), Custom… (1280x720 / 720x1280 / 1080x1080 / 1280x960 / 960x1280 / 1280x692 / 1280x545 / 1280x536 / 1280x720)
   - if Custom: text input placeholder "2.39:1" (`pp.sequence.ratio`; height derived), "or", number Width (`pp.sequence.width`), "×", number Height (`.height`)
   - Keyboard-shortcuts icon button (title "Keyboard shortcuts (?)") `pp.shortcuts`
4. Not classic only: **Window ▾** menu (`pp.window-menu`; role menu; checkbox items `pp.window-menu.<panel>`, ✓ if docked; click toggles open/close). Items (ALL_PANEL_IDS order): Source, Program, Timeline, Tools, Meters, Project, Effects, Markers, History, Info, Effect Controls, Audio Mixer, Properties, Titles, Transitions, Lookbook, Music, Auto Cut, Agent. Closes on outside-click/Esc.
5. **Reset** button (rotate icon; title "Reset the saved layout for this workspace") `pp.workspace.reset`. Not shown in Classic.
Note: in Classic the aspect/shortcut controls live in the center toolbar instead (section 12).

## 3. Pro: Dock system (`ProDock.tsx`) `pp.dock`
- Nested splits (`pp.split.<id>`) with draggable dividers (`pp.divider.<split>.<i>`; col/row-resize cursor; disabled if no flexible neighbour). Min size ~6%/90 px.
- Group (`section`): header with tab strip (role tablist) + tools. Compact groups (Tools, Meters) have NO header.
  - Tab button: label from PRO_PANELS; draggable to dock into another group (drop highlight); dblclick = maximize; title `<hint> · drag to dock, double-click to maximize`; `pp.tab.<panel>`. Click activates + focuses panel (focus drives I/O/J/K/L routing).
  - Active tab gets **≡ panel menu** (`pp.panel.<p>.menu`; title "Menu: <label>"): "Maximize panel"/"Restore", "Close panel", separator, one "Move to "<group active label>"" item per other non-compact group.
  - Group tools right: panel-specific header extras (Project: List/Icon view toggle), Maximize/Restore icon (title "Maximize (`)" / "Restore (`)") `pp.group.<id>.maximize`, Close X (title "Close <label> (reopen it from Window)") `pp.panel.<p>.close`.
- Maximized state: only the maximized group rendered (`maximizedGroupId`), key "`" toggles.
- Panel body: `pp.panel.<active>`.
- Panel ids/labels/hints (`proLayout.ts:77`): Source "Source monitor: review media, set In/Out, insert"; Program "Sequence program monitor"; Timeline "Sequence with video and audio tracks"; Tools "Tool bar"; Meters "Sequence audio levels"; Project "Project media"; Effects "Effects, transitions, and titles"; Markers "In/Out marks and edit points"; History "Changes in this session"; Info "Selection details"; Effect Controls "Clip motion, opacity, and GPU effects"; Audio Mixer "Per-track clip volume at the playhead"; Properties "Complete clip inspector"; Titles "Titles, lower thirds, and subtitles"; Transitions "Transition library"; Lookbook "References, characters, and environments"; Music "Music Assistant"; Auto Cut "AI segment selection"; Agent "Plan and apply AI edit suggestions".

### Default layouts (tab order; first = active)
Bottom row for all: [Project-group | Tools strip 38px | Timeline | Meters strip]. Root splits col.
| Workspace | Top-left group | Top-center | Top-right | Bottom Project-group tabs | Split sizes |
|---|---|---|---|---|---|
| editing (default) | Source, Effect Controls, Audio Mixer, Properties | Program | – | Project, Effects, Markers, History, Info, Titles, Lookbook, Music, Auto Cut, Agent | col .55/.45; top row .5/.5; bottom project .3, meters 64px |
| color | Effect Controls, Properties, Source, Audio Mixer | Program (.68 wide) | – | Project, Effects, Info, Markers, History, Titles, Lookbook, Music, Auto Cut, Agent (.26) | col .6/.4, top .32/.68, meters 64px |
| effects | Effect Controls, Source, Properties, Audio Mixer | Program | Effects, Titles, Info | Project, Markers, History, Lookbook, Music, Auto Cut, Agent (.26) | col .58/.42, top .3/.45/.25, 64px |
| audio | Audio Mixer, Effect Controls, Source, Properties | Program | – | Project, Music, Effects, Markers, History, Info, Titles, Lookbook, Auto Cut, Agent (.24) | col .55/.45, top .45/.55, meters 96px |
Closed panel returns to home group (source/effectControls/audioMixer/inspector cluster; transitions -> effects/project; default project/effects) (proLayout.ts:199).
Transitions panel is not docked by default in any workspace (only via Window menu).

## 4. Pro: Source monitor panel (`EditWorkspace.tsx:1847 sourcePanel`, `pp.source`)
Bar (`.edit-monitor-panel__bar`):
- Title "Source"; if library asset: `<small>` name + chip with project label; if project media with duration: timecode.
- select "Load project media into the source monitor" `pp.source.load`: "Load media…" + all project media names.
- "Clear" text button (only when a library asset is loaded)
- Pro only: playback-resolution select `pp.source.resolution` (Full / 1/2 / 1/4; title "Source playback resolution for the effect preview (export always uses full resolution)")
Stage: video / image / audio (music icon, name, "Audio source · use the transport below to audition and mark a range.")
- Empty state: **"No source loaded"** / "Pick a clip from the menu above or double-click media in the Browser to review it here and mark in and out points."
EditTransportBar `pp.source` (see 6) disabled when no source or image. Trailing: **Insert** (primary; title "Insert the marked range at the playhead, pushing later clips back"; `pp.source.insert`) and **Overwrite** (outline; "Overwrite the timeline at the playhead with the marked range"; `.overwrite`); both disabled until a source is loaded.
- Failure toast examples: "Load media into the Source monitor first."; success "Inserted/Overwrote <name>."
- Source hotkeys (armed only when source loaded AND source panel focused (pro) / monitor not 'program' (classic)): J (back 0.25s, Shift 1s), K pause, L play (Shift = 2x), Left/Right frame, `,` `.` frame (classic only), I mark in, O mark out (EditWorkspace.tsx:1273).

## 5. Pro: Program monitor panel (`EditWorkspace.tsx:2063 proProgramPanel`, `pp.program`)
Top→bottom:
1. Stage (`ppx-monitor__stage`, dblclick = fullscreen unless Text tool; title "Double-click for full screen" / "Click to add a text clip at the playhead"). Canvas `pp.program.canvas` renders PreviewPlayer (`showControls=false`), with hidden-track filtering. Overlays: guides (thirds lines / action+title safe boxes), aspect-mask bars, safe-margins overlay (`pp.program.safe-overlay`, toggle), dropped-frames meter chip top-right while playing ("<n> fps · <m> dropped"; click resets; green/yellow/red) `pp.program.droppedFrames`, image-editor brush button when selected media is image (`pp.program.image-editor`, title "Open image editor").
   - Empty state: **"Your sequence is empty"** / "Drag media from the Project panel onto a track, or set In/Out in the Source monitor and press Insert."
2. Info bar (`ppx-monitor__bar`) left→right: Timecode field (`TimecodeField`, `pp.program.timecode`, click to type), Zoom select `pp.program.zoom` (Fit, 25 %, 50 %, 75 %, 100 %, 150 %, 200 %; title "Zoom level"), playback-resolution select `pp.program.resolution` (Full, 1/2, 1/4), safe-margins toggle icon (title "Toggle safe margins", `pp.program.safe-margins`), Guides select `pp.program.guides` (No guides, Thirds, Safe areas, Thirds + safe areas), Mask select `pp.program.mask` (No mask, 2.39:1, 1.85:1, 16:9, 4:3, 1:1, 9:16), FrameRateSelect compact `pp.program.frameRate`, spacer, project name ("Untitled Sequence"), Full-screen icon (title `Full screen (P / F11)`, `pp.program.fullscreen`), sequence duration (title "Sequence duration").
3. Transport wrap: marker ticks strip above scrubber (`pp.program.markers`, one button per marker; click selects + seeks; title "<name> · <tc>"), then EditTransportBar `pp.program` (see 6). Trailing icon buttons (icon-only, `edit-icon-btn`):
   - Lift (`pp.program.lift`; title "Lift: remove the target-track In/Out range and leave a gap (;)"; disabled if no In and no Out)
   - Extract (`.extract`; "Extract: remove the In/Out range and close the gap (')"; same disable)
   - Insert (`.insert`; "Insert: place the source range at the playhead (,)") only if source loaded
   - Overwrite (`.overwrite`; "Overwrite: replace at the playhead with the source range (.)") only if source loaded
   - Toasts: "Set In (I) and Out (O) in the Program monitor first", "The In/Out range contains no media on the target tracks", "Lifted (gap remains)", "Extracted (gap closed)".
Classic Program panel differs: see section 12.

## 6. EditTransportBar (`components/EditTransportBar.tsx`) — used under Source and Program (both layouts)
- Scrubber range input (aria-label "Scrub"; shows in/out range + progress via CSS vars) `<id>.scrub`
- Left group icon buttons: Go to start (Home) `.start`; Step back one frame (Left) `.step-back`; **Play/Pause** round button (Space) `.play`; Step forward one frame (Right) `.step-forward`; Go to end (End) `.end`
- Timecode: click button to edit (title "Click to type a position"; input aria-label "Go to timecode"; Enter commit, Esc cancel; accepts "1:05", "00:00:12:08", "+2", "-1:00") `.timecode`; `/` ; total duration
- Right group: Mark in (I) `.mark-in`, Mark out (O) `.mark-out` (accent when set); when set: range text `in – out`; "Clear" text button (title "Clear in and out marks") `.clear-marks`; then trailing slot.
- All disabled when `disabled` (program: no clips; source: none loaded or image).

## 7. Pro: Timeline panel + Timeline component (`Timeline.tsx`, `pp.timeline`)
Props: variant "pro" | classic; tool-aware (`tl-root--tool-<tool>`).
### 7a Header (`.tl-header`, Timeline.tsx:1399) left→right
- Pro only: TimecodeField (title "Playhead position") `pp.timeline.timecode`
- Classic only: **Trim mode** segmented tablist (aria "Trim mode"): **Trim** [V] ("Trim a clip edge without touching its neighbors"), **Ripple** [R] ("Trim and shift everything after the edit"), **Roll** [O] ("Move the cut between two clips"), **Slip** [Y] ("Change the source frames without moving the clip"), **Slide** [U] ("Move a clip while trimming its neighbors"). If no onTrimModeChange -> a chip with mode label.
- Timecode readout `now / total` (title "Playhead position / sequence duration")
- Right group icon buttons: **Split** scissors (title "Split clip at playhead (Cmd/Ctrl+K)" pro / "(C)" classic; disabled if no clip at playhead) `pp.timeline.split`; **Snapping** magnet toggle (title "Snapping on|off (N)", accent when on) `.snap`; **Linked selection** (pro only; link icon; title "Linked selection on|off: move the video and audio clips from the same media together") `.linked`; **Add marker** bookmark (pro only; "Add marker at the playhead (M)") `.add-marker`; Gap-fill wand ("Gap fill assistant") rendered only if `onSmartFill` passed — EDIT does NOT pass it (never shown).
- divider; **+ Video** text button (title "Add video track (Alt+V)") `.add-video`; **+ Audio** ("Add audio track (Alt+A)") `.add-audio`; Track height cycler layers icon (title "Track height: small|medium|large (click to change)"; heights 44/64/96 px) `.track-height`
- divider; Zoom group (title "Zoom (Ctrl/Cmd + scroll wheel)"): Zoom out `.zoom-out` (disabled at min 3 px/s), slider aria "Timeline zoom" `.zoom` (log scale 3–400 px/s; default 25), Zoom in `.zoom-in`, Fit sequence to view `.zoom-fit`, `<n>%` value.
### 7b Ruler row
- Corner cell (156 px wide): `<n> track(s)`
- Ruler: ticks + labels, drag on ruler = scrub; content-duration band; program In/Out range band (title "Program in/out range"); selected-clip mark; sequence markers (draggable, title `<name> · <tc>` + comment, `pp.timeline.marker.<id>`; span bar for duration markers); playhead handle.
- Coverage strip (only when video gaps exist): row label **"Coverage"**; per-gap buttons `Need b-roll|alt-angle|insert` (text only if >80 px wide; title "<type> needed around <t>s"; click moves playhead).
### 7c Track rows (`.tl-track`, `pp.timeline.track.<V1|A1…>`) header 156 px wide
- Target badge button "V1"/"A1" (title "Target V1 for inserts and overwrites" / "V1 is a target track. Click to release.") `.target`; name (track.name or "Video n"/"Audio n")
- Controls: **Eye** show/hide in Program (video tracks, pro only; title "Hide track in the Program monitor (preview only, not export)" / "Show track in the Program monitor") `.eye`; **Solo** (Alt+S) `.solo`; **Mute/Unmute** (Alt+M) `.mute`; **Lock/Unlock** (Alt+L) `.lock` — all aria-pressed
- Bottom-edge resize handle (title "Drag to change track height · Double-click to minimize or reset") `.resize`
- Click header = set active track.
- Lane: gap blocks per video track (label "Need B-roll" / "Need alt angle" / "Need insert" if >90 px; hover button **"Match gap"** if >110 px, calls auto-match)
- Clip block `.tl-clip.tl-clip--video|audio|image|title` (selected/linked/locked/disabled/compact classes), title `<name> · <start> → <end>` (+ " · disabled (D)"): thumbnail img/video/waveform, scrim, label (name; meta chips: speed `1.25×`, `FX n`, `GPU n` (title "GPU effects"), transition `<type> <dur>s`), keyframe dots, trim handles (start/end; shown when selected/hovered, track unlocked, and tool in selection/ripple/slip/pen/type), `pp.timeline.clip.<id>`.
- Empty state card (over lanes): **"Your sequence is empty"** / "Drag clips from the Browser onto a track, or load a clip into the Source monitor and press Insert."
- Drag hint overlay: **"New video track"** / **"New audio track"** (`pp.timeline.new-track-hint`) when dragging a clip above/below existing tracks.
- Snap line, razor guide line (Razor tool), playhead line (spans ruler+tracks).
- Drop targets: media-bin items (project + library), effect (`application/x-effect-id`), effect-stack, GPU FX (`application/x-fx-id`; pro opens Effect Controls) onto clips.
### 7d Clip context menu (right-click clip; `.tl-menu`, role menu; title row = clip name)
Split at playhead [C] (disabled if playhead outside clip) · Go to start · Go to end · Zoom to clip · — · Enable clip/Disable clip [D] (disabled on locked track) · Move up one track [Alt+↑] · Move down one track [Alt+↓] · Duplicate [Ctrl+D] · Copy [Ctrl+C] · Paste at playhead [Ctrl+V] (disabled if clipboard empty) · — · **Delete** [Del] (danger) · **Ripple delete** [Shift+Del] (danger). Locked track disables mutating items.
### 7e Timeline keys (Timeline.tsx:1130; plus pro `editShortcuts.ts`, App.tsx:6575)
Ctrl/Cmd C/X/V/D copy/cut/paste/duplicate; Alt+↑/↓ move clip track; ↑/↓ prev/next edit point; D disable/enable; Space play; K pause; J/L (App: ±1 s, Shift ±5 s; pro: shuttle -4..4×; K held + J/L = 1 frame); Alt+↑/↓ also App-level move active track (when no clip); Alt+S/M/L solo/mute/lock active track; Alt+V/A target first V/A track; Del/Backspace delete selected, Shift ripple; M marker / Shift+M next / Cmd+Shift+M prev; `;` lift; `'` extract; `,` insert; `.` overwrite; `=` zoom in, `-` out, `\` fit; Shift+= / Shift+- track heights; Alt+Delete ripple delete; Ctrl+Wheel zoom around cursor; `1-7` jump page (IMPORT, TRIM, EDIT, COMPOSITING, POST, SOUND, EXPORT); N snapping; T = go to Trim page if clip selected; Home/End.
### 7f Tool behaviours (pro `tool`)
selection / ripple / slip: trim handles; trackForward: drag moves all later clips on track; razor: click splits, guide line; hand: pans; type: click Program monitor to add text clip ("New Text" at nearest 3x3 position); pen: planned/disabled.

## 8. Pro: Tools strip (compact vertical, `ToolsPanel`, `pp.tools`)
8 icon buttons (aria-pressed; title `<label> (<key>) – <hint>`; `pp.tool.<id>`): Selection [V] "Select, move, and trim clips" · Track Select Forward [A] "Click and drag to move every later clip on the track" · Ripple Edit [B] "Trim a clip edge and move following clips" · Razor [C] "Click a clip to split it at that point" · Slip [Y] "Drag a clip to change its source range without changing position or length" · Pen [P] "Draw track keyframes — not available yet" (planned; click shows notice "Pen: not available yet") · Hand [H] "Drag to pan the timeline" · Text [T] "Click the program monitor to add a text clip at the playhead".
Tool <-> trim-mode sync (selection=normal, ripple, slip). Tool change toast area `.ppx-tools__notice`.

## 9. Pro: Meters strip (compact, `AudioMetersPanel`, `pp.meters`)
dB scale 0…-54, two bars (L R) with peak hold, footer "L R" or "no data"; tooltip "Levels estimated from the waveform envelope at the playhead (not a calibrated dBFS measurement)".

## 10. Pro: dockable panels (content)
### 10.1 Project (`MediaBin` `density=compact`, `viewMode=pro.projectView`, `pp.project`)
Header extras: List / Icon view toggle (aria "View"; titles "List view", "Icon view"; default Icon; `pp.project.view.list|icon`).
MediaBin (components/MediaBin.tsx):
- Title **"Media Bin"**; if library supported: segmented **Project | Library**
- Project view: meta line "Smart bins are ranked against the current cut." + "`<n>` clips in timeline[ · current gap `<s>`s]"; search input placeholder "Search current project media, prompts, generators..."; smart-bin chips w/ counts (hint as title): **All**, **Best B-roll**, **Unused Takes**, **Generated Shots**, **Needs Coverage**, **Alt Angles**, **Best Match for Current Gap**, **Voiceover**, **Music**.
- Empty (no media): upload icon "Your media will appear here." / "Upload files or collect footage from the library." ; (no match) folder icon "No media matches this smart bin."
- List mode (`pp.project.list`): columns Name | Type (Image/Video/Audio/EXR) | Duration | Status (in edit / unused); row click = view in Source (pro) / add; dblclick = add to timeline; draggable (not EXR archives).
- Icon mode: square cards; top-left badges (generatedBy, "Proxy ready · dur"), top-right "In Cut"/"Unused", bottom-left duration (+ "B-roll Match n" in Best B-roll bin); hover overlay: name, "Drag or Click to add" (EXR: "Download HDR frames"), proxy note, prompt, **Download** link, **Load to Source** button.
- Library view (only if `onImportLibraryAsset`): explanatory line (collect vs import by reference), search "Search library footage, projects, prompts...", filter chips Footage (default) / Audio / Stills / All; "Loading library assets..."; error text; empty "No matching library assets found."; cards with project name + kind badges, status chip (Queued / Copying… / Collected / Copy Failed), duration, "In/Out <d>", "Drag to track"; hover overlay: hover-scrub, In/Out range sliders ("Hover-scrub + clip picker"), buttons **Load to Source**, **Collect into Project** (or **Import by Reference** without project path), **Collect + Add to Timeline** (or **Import + Add to Timeline**); busy states "Queued…"/"Copying…".
- Footer button **Upload Media** (file input multiple, accept video/*,image/*,audio/*).
### 10.2 Effects (pro `EffectsBrowserPanel`, `pp.effects`)
Search "Search effects" (`pp.effects.search`); hint when no clip: "Select a clip in the timeline to apply effects, or drag an effect onto a clip."; tree folders (`pp.effects.folder.<id>`, count badge; only first expanded by default; search force-expands):
1. **Buckswood Post Plugins FX** (default open; GPU FX registry; drag type x-fx-id; needs clip; tile icon "GPU"; vendor tag)
2. **Video effects** (css effects: Grayscale, Sepia, Invert, Blur, Vibrant, Warm Tone, Cool Tone, Noir High Contrast, VHS Texture, Van Gogh/Anime/Watercolor/Comic Ink Stylize, Fire Overlay, Lightning Overlay, Explosion Burst, Glitch Distortion; drag; needs clip)
3. **Look presets** (EFFECT_STACK_PRESETS: Cinematic Punch, Noir Detective, Anime Pop, Oil Canvas, Thunder Impact, Fire Storm; drag; needs clip)
4. **Video transitions** (14, hint "At the end of the selected clip · <dur> s"; needs clip; icon ⇄)
5. **Titles** (6 TITLE_PRESETS; no clip needed; icon T)
6. **Tools** (native: Solid Color [prompts "Color (for example, #RRGGBB):"], Chroma Key (Green Screen) [needs clip], Text Overlay)
7. **AI generators** (Generate Video (Veo), Generate Image (Imagen / Gemini 3 Pro / Flux Pro / Seedream 4.5 / Nano Banana 2), Edit Image (Flux Fill / Qwen / Nano Banana 2), Clarity Upscaler, Avatar Video (OmniHuman), Avatar Replace (Wan Animate), Animate Image (Wan 2.2), Generate Video (Kling 2.6), Motion Control (Kling 2.6), Generate Video from Image, Generate Speech (TTS)) — no clip needed; paid, cost not shown.
Disabled items dimmed + title "· select a clip first". Empty search: `No results for "<q>".`
### 10.3 Markers (`SequenceMarkersPanel`, `pp.markers`)
Bar: **Add marker** (title "Add a marker at the playhead (M)") + "`n marker(s)`". List rows (swatch, tc, name, comment). Empty: "No sequence markers yet. M adds a marker at the playhead; Shift+M jumps to the next marker." Editor for selected marker: Name (placeholder auto label), Position (TimecodeField), Duration (title "Marker duration (0 = point marker)"), Color swatches radiogroup "Marker color" (Green, Red, Violet, Orange, Yellow, White, Blue, Cyan), Comment (textarea), **Delete marker**. Below: group "Program In/Out" (In/Out rows click = seek, "Clear In/Out" link), "Source In/Out" (static), "Edit points (n)" list (clip starts ▸ / ends ◂, current highlighted); footer hint "Markers are saved with the project after a project folder is selected." when not persisted. Max 2000.
### 10.4 History (`pp.history`)
Bar: **Undo** (Cmd/Ctrl+Z), **Redo** (Cmd/Ctrl+Shift+Z), "Clear list" link. List starts "— Session start", entries `time label` (de-DE time). Hint: "Log for this session (view only; jumping to a step is not available). Undo and Redo use the app history."
### 10.5 Info (`pp.info`)
Groups Selection (Clip, Type, Track, Start, End, Duration, Source In/Out, Speed, GPU effects; empty "No clip selected."), Source (Media, Duration; empty "No media in the Source monitor."), Sequence (Playhead, Duration, Format w×h, Tracks "n Video · m Audio", Clips).
### 10.6 Effect Controls (`EffectControlsPanel`, `pp.fxc`)
- Empty: **"No clip selected"** / "Select a clip in the timeline to adjust motion, opacity, and effects. Effects from the Effects panel can be dragged here." Drop zone for GPU FX drag (`ppx-fxc--drop`).
- Header tabs: "Source · <name>", "Sequence · <name>" (active), range `start – end`, keyframe-lane toggle icon (titles "Show/Hide keyframe timeline", persisted `avpe.pp.fxc.lane.v1`, default ON).
- Optional keyframe lane column (KeyframeLane) with "Video"/"Audio" heading + "n keyframe(s)"/"No keyframes".
- Collapsible sections (state persisted `avpe.pp.fxc.sections.v1`; each has reset icon "Reset <title>"):
  - **Motion** (default OPEN; video/image only): Position X, Position Y (%, -100..200), Scale (%, 10–300), Rotation (°). hint "Rotation appears in the preview; HQ export does not apply it yet." when rotated.
  - **Opacity** (OPEN): Opacity %, Blend mode select (Normal, Darken, Multiply, Lighten, Screen, Color dodge, Overlay, Soft light, Difference)
  - **Volume** (closed unless audio clip): Level % + dB
  - **GPU effects (Buckswood Post Plugins FX)** (OPEN; video only; badge count): FxStackPanel — empty hint "No GPU effects yet. Add an effect or drag one here from the Effects panel."; effect cards (enable toggle, ↑ ↓ move, reset all, ✕ remove, Preset select, "Opacity (Mix)" slider, params, 360 view picker); **+ Add effect** -> picker (search "Search effects…", categories, "Rescan OFX plugins", Cancel).
  - **Video effects (Looks)** (closed; only when css looks exist): rows "Intensity n %"; hint "Edit and remove looks in the Properties tab."
- Each numeric uses ScrubNumber (drag; Shift coarse, Alt fine; click to type; dblclick reset) + stopwatch & prev/next keyframe nav when keyframing.
### 10.7 Audio Mixer (`pp.mixer`)
One strip per track (audio tracks first, then video): name (A1/V1), **M** mute, **S** solo, vertical fader (clip volume at playhead; dblclick = 0 dB; disabled with no clip), meter, dB readout, clip name ("no clip"); **Master** strip (estimated). Hint: "Faders control the volume of the clip at the playhead. Levels are estimated from the waveform; video clips without a waveform show no level."
### 10.8 Properties (= InspectorPanel, see section 11)
### 10.9 Transitions (`TransitionsPanel`, same as classic tab) — see 13.5
### 10.10 Titles / Lookbook / Music / Auto Cut / Agent — same content components as classic tabs (wrapped in `.ppx-panel-fill` via `renderLibraryContent`) — see section 13.

## 11. Inspector panel (`InspectorPanel.tsx`) — classic right column and pro "Properties" tab
- Header `<h3>`: "Inspector" (clip selected) / "Assistant" (none). Subject chip: badge A/T/V + clip/media name.
- No clip selected: hint "Select a clip to edit it here. Until then, ask the assistant anything about the cut." and an embedded **AIAssistant** chat (surface 'embedded': conversation select, New chat / Rename / Archive / Delete / Export, search, provider/model selects, Clear chat, quick-start guide). Also the body for tab "Assistant".
- Icon tab strip (role tablist "Inspector sections"; active tab shows label; others icon only with title): **Clip** (always) · for video/image media: **Transform**, **Motion**, **Keyframes**, **Effects**, **Lens & Film FX**, **Color**, **Transition** · **Text** (if text clip) · **Assistant**. Audio clips only get Clip + Assistant. Default tab Clip. Section label `.insp__section-name` under tabs (except Assistant).
- **Clip**: facts card (Name, Type, On timeline `s`, In · out `s · s`); Speed slider 0.25–4× (disabled when speed ramp on; dblclick reset); video only: checkbox **Speed ramp (speed changes across the clip)** -> Start speed / End speed sliders (0.1–4×), Shape select (Even; Late (changes most near the end); Early (changes most near the start)), explanatory hints, button "Set clip length to n s", warning if next clip collides; Blend select (Normal, Screen · lighten, Overlay · contrast, Multiply · darken, Darken, Lighten, Color dodge, Soft light, Difference).
- **Transform**: Scale 10–300%, Opacity 0–100%; Position X / Y (0–100%); card **"Follow a point"** + hint + button **"Follow a point…"** (disabled unless clip sits over a video clip; title "Put this clip over a video clip first") -> TrackPointDialog; hint "Double-click a value to reset it."
- **Motion**: switch **Ken Burns** ("Slow push and pan from a start to an end framing."); when on, sections "Start framing"/"End framing": Scale 1–3×, Pan X, Pan Y (-50..50).
- **Keyframes**: hint "Park the playhead where the value should land, then add a key for that property."; chips + Scale, + Opacity, + Pos X, + Pos Y, + Volume, + "FX · <effect>" per effect; section "Keys · n": rows (time, property, value, remove X); empty "No keyframes / Add one above — it is placed at the current playhead."
- **Effects**: section "Effect stack · n": per layer card (name; buttons **Key** (title "Add an intensity keyframe at the playhead"), **Burst** (title "20-frame burst: 0 → 100 → 0 around the playhead"), remove X; Intensity slider 0–100%); empty "No effects yet / Pick one from the Effects browser on the left — it lands here."; section "Chroma key": hint `Add "Chroma Key" from the Effects browser…` or Key colour picker + hex + Tolerance slider.
- **Lens & Film FX**: FxStackPanel (empty hint "GPU effects from Buckswood Post Plugins (Optics Lab, Film Emulation…). Identical in preview and export.").
- **Color**: Look preset select ("Choose a look…", optgroups Film Stock / Clean Cinematic / Vintage/Lo-fi); section "Primaries": Brightness, Contrast, Saturation (0–200%), Hue (0–360°); section "Film": Emulation select (FILM_LUTS + Custom .cube), description, Strength slider, buttons **Import .cube**, **Clear custom**, Grain slider; section "Glow & lens": Halation, Bloom, Vignette.
- **Transition**: empty "No transition / Choose one in the Transitions browser — it is added at the end of this clip."; else card "Outgoing" + **Remove**, Type select (14 transitions), Duration number (s, min 0.1, step 0.1).
- **Text**: Text textarea (3 rows); Font select; Colour picker + hex; Size slider 12–128 px; Position 3x3 radio grid (aria "Text position"; title e.g. "top left"); `<details>` **Font library** (small: n fonts; default closed): search "Search fonts", "Add a font family by name" + **Add**, **Upload font file**, **Scan local fonts** ("Scanning…"), status message.
- Modal: **TrackPointDialog** (`role=dialog aria-label="Follow a point"`, backdrop z-50): title "Follow a point", close ×; instruction text; clickable still image with target dot + tracked polyline; "Loading the picture…"; result text "Followed n of m frames…"; busy text ("Reading the picture…", "Reading frame i of n…", "Following the point…"); error text; number input "Move the follower up or down (percent)" (-50..50); buttons **Cancel**, **Track** (disabled w/o point or while busy), **Make the clip follow** (disabled w/o result or <2 good frames). Success notify "The clip now follows the point. The Keyframes tab shows the position keyframes that were made."

## 12. Classic layout (workspace 'classic') — `EditWorkspace.tsx:2409`
Row (padding 8, gap .5rem): [Left Browser panel] [toggle] [divider] [Center] [divider] [toggle] [Right Inspector].
- Left panel (`.edit-side-panel`, width 18% default; collapsible; draggable divider w/ grip, title "Drag to resize · Double-click to reset"): `LibraryPanel` = left icon rail (nav aria "Browser panels", 18px icons, title `<label> · <description>`, aria-pressed) + content. Tabs: Media ("Source files and generated assets"), Lookbook ("References, characters, environments"), Titles ("Lower thirds, subtitles, kinetic text"), Effects ("Visual effects and generators"), Transitions ("Cut, fade and wipe transitions"), Music ("Music prompt analysis and generation"), Auto Cut ("AI segment selection and verification"), Agent ("Plan and apply safe AI edit suggestions"). Default Media; persisted `edit_workspace_browser_tab_v1`.
- Chevron toggles: "Hide Browser"/"Show Browser" (left), "Hide Inspector"/"Show Inspector" (right) `.edit-panel-toggle`.
- Center toolbar (`.edit-toolbar`): segmented tablist "Monitor view": **program | source | split** (capitalised; split disabled unless both side panels hidden; title "Hide both side panels to use split view" / "Show <v> monitor") · divider · aspect select "Sequence aspect ratio" (+ Custom inputs: ratio placeholder "16:9", width, ×, height) · divider · select "Panel layout" ("Layout…" + built-ins **Default**, **Wide Monitor**, **Edit Focus**, **Color Review**, **Media Import** + saved) + **Save** (prompt "Name for this layout:" title "Save layout", confirm "Save") + **Delete** (only for saved layouts) · spacer · **Focus** / **Exit focus** (title "Hide side panels and enlarge the timeline (F)") · keyboard icon (title "Keyboard shortcuts (?)").
- Monitor area: Program panel (`programPanel`): bar "Program" + project name or "Untitled sequence"; FrameRateSelect (full labels), Guides select (title "Overlay guides": No guides, Thirds, Safe areas, Thirds + safe), Mask select (title "Aspect mask"), `w × h` hint (≥md), Fullscreen icon (title `Fullscreen (P / F11)`). Stage: PreviewPlayer, guide overlays, empty state **"Nothing on the timeline yet"** / "Drag media from the Browser onto a track, or mark a range in the Source monitor and press Insert." (+ brush button for image). Transport with Insert/Overwrite text buttons (primary/outline; only if source loaded and view not split/source; titles "Insert the source range at the playhead" / "Overwrite at the playhead with the source range"). Source panel as in section 4 (source follows timeline selection in classic). Split view = 2 columns.
- Horizontal divider (row-resize; dblclick resets to 38%); timeline surface (min 180 px; height 38% default, 16–80%; persisted `edit_workspace_timeline_height_v3`) with classic Timeline (header shows Trim-mode segmented control instead of timecode field; no eye/linked/marker/gap buttons).
- Right panel: InspectorPanel (18% default).
- Widths persisted `edit_workspace_panel_widths_v3`, collapse `edit_workspace_panel_collapsed_v1`, layouts `edit_workspace_saved_layouts_v1`, active `edit_workspace_active_layout_v1`. Guides `edit_workspace_guides_v1`, mask `edit_workspace_mask_v1`.
- Focus mode: collapses both panels, TL 55%, monitor=program; key F (classic only).

## 13. Browser/library panels (classic tabs AND pro dock tabs) — shared "fx-browser" skin
### 13.1 Titles (`TitlesPanel`)
Header "Titles" + segmented tabs **Presets | Style | Subtitles | Review[ · n findings]**. 
- Presets: family filter tabs (aria "Preset family"): All, Lower thirds, Kinetic, Subtitles; grouped by family; 6 preset tiles: Clean Lower Third, Bold Lower Third, Kinetic Punch, Kinetic Rise, Subtitle Clean, Subtitle Doc (thumbnail over current source frame, duration badge `n.ns`, hover buttons **Add** (new clip at playhead) and **To selected** (disabled w/o clip; title "Apply this style to the selected clip" / "Select a clip first")). Footer: "Click a preset to add it as a new clip at the playhead · hover for "To selected"".
- Style: safe-area preview thumb ("Safe area · <source label>") when frame available; no text clip: empty **"Select a title clip"** / "Treatments, motion and legibility apply to the text clip selected on the timeline."; else cards **Background** (None | Subtitle plate | Lower-third bar), **Motion** (None | Slide in | Soft fade | Blur settle), **Auto contrast** switch ("Flips the text colour when the frame behind it is too bright or too dark."). Footer "Changes apply instantly to the selected title" / "Select a title clip on the timeline".
- Subtitles: card "From the selected clip" + chip (media type / "nothing selected"), hint "Transcribes with <provider label> and lays subtitle cards across the clip range. Provider failures stop here; the Studio never switches providers silently."; if ElevenLabs Scribe: "Estimated Scribe usage: x minutes (about $y USD at the current published base rate; your plan may differ)." (only credit/cost indicator on page); primary **Generate subtitles** ("Transcribing…"; disabled if not transcribable/running); warnings: "The offline transcription needs the desktop app and its model (Voice page, Offline transcription)." / "Add a <provider> API key in Settings first." / "Select a video or audio clip on the timeline."; status alert; `<details>` Transcript; "Segments · n[ · provider / model]": rows (time chip -> select, **Split** (title "Split at the midpoint"), **‹ Merge**, **Merge ›**, textarea "Subtitle text n"); empty "Generated segments show up here for editing, splitting and merging." Footer "Subtitle cards are regular text clips — edit them here or in the Inspector".
- Review: hint "A quick pass over every title on the timeline: safe margins, line length, timing and readability."; empty **"All titles look good"** / "No margin, length, timing or readability issues found."; finding rows (title, detail, suggestion, severity chip high/medium/low). Footer "Click a finding to jump to the clip".
### 13.2 Effects (classic `EffectsPanel`)
Header "Effects" + segmented **Library | Presets**; search ("Search effects"/"Search presets"); category tabs (aria "Category"): Library: All, Looks, Stylize, VFX, Tools, AI; Presets: All, Looks, Stylize, VFX. Tiles `fx-tile` (hover animated preview; css effects/presets draggable). Footer: disabled -> "Select a clip to apply effects. Solid Color and Text can be added without a selection." else "Click to apply · drag onto a clip[ · previewing <source @ tc>]". Unavailable without clip: all css effects and native effects except Solid Color/Text. Empty `No results for "<q>"`.
### 13.3 Lookbook (`LookbookPanel`)
Header "Lookbook"; search "Search references"; type tabs (aria "Reference type"): All, Characters, Environments, Products, Props. Tiles with hover buttons (icon) "Edit this reference image" and "Generate a video from this reference" (in EDIT both callbacks are no-ops `() => {}` — App.tsx EDIT passes `onGenerateVideoFromReference={() => { }}`, `onEditReferenceImage={() => { }}`). Empty **"No references yet"** / "Run the production pipeline in the Project workspace to create characters, environments and props."
### 13.4 Music (`MusicAssistantPanel`)
Header "Music" + chip "AI ready"/"No API key". Three numbered steps: 1 **Read the cut** (button **Analyze timeline** / "Reading…" / "Read again"; disabled when no clips; hint "The timeline is empty — you can still write a brief by hand below."); 2 **Refine the brief** (textarea aria "Music brief", 5 rows, placeholder "Warm acoustic guitar, slow build, hopeful — or let step 1 write it for you."; chips Mood, Tempo bpm, Cut s, up to 4 instruments; Mix notes); 3 **Generate** (Length number 4–120 s + "Match cut (<n>s)" button; primary **Generate music · Lyria 2** ("Composing…"; disabled w/o brief or busy); `<details>` "Read the brief as a voiceover — ElevenLabs": Voice ID, Model, Output text inputs (defaults JBFqnCBsd6RMkjVDRZzb / eleven_multilingual_v2 / mp3_44100_128), **Generate voiceover** ("Recording…")). Footer status or "Generated audio lands in the media pool, ready to drag onto an audio track." Errors: "Add a Google Gemini API key in Settings first.", "Put some clips on the timeline first.", "Connect your API keys to generate music."
### 13.5 Transitions (`TransitionsPanel`)
Header "Transitions" + count chip (14); search "Search transitions"; category tabs: All, Dissolves, Motion, Cinematic; tiles (title name + description; hover preview animation; click adds at end of selected clip; disabled w/o clip). Transitions: Cross Fade 1.0s, Fade to Black 1.5, Fade to White 1.2, Dip to White 1.0, Zoom In 0.8, Swipe Left 0.7, Glitch Cut, Whip Pan, Whip Pan Left, Whip Pan Right, Push Up, Push Down, Lightning Flash, Film Burn. Footer: no clip -> "Select a clip on the timeline — the transition is added at its end." else "Hover to preview · click to add at the end of the selected clip". Empty `No results for "<q>"`.
### 13.6 Auto Cut (`AutoCutPanel`)
Header "Auto Cut" + chip "`n` clip(s) · `m` in pool" (or "‹ New analysis" when results shown).
Setup view: card **What to analyze**: segmented **Clip | Timeline | Media pool** (disabled when no video clips / no pool videos; default Clip if a clip is selected else Media pool); Clip: select "Clip to analyze" ("Choose a clip…" + clips); Timeline hint "Finds the best moments in every video clip on the timeline and appends them as new clips."; Pool: checkbox "Only footage not yet in the cut" (+ n/m chip) and hint "Builds a rough cut from the strongest takes…"; hint "Import video on the Media page first."; primary button "Analyze clip" / "Analyze timeline" / "Analyze media pool" ("Analyzing…"); progress spinner + text; error alert + **Try again**.
`<details>` (closed) **Quick cut · offline** (small: Silence/Scenes/Fillers; only when scope clip & clip selected & not busy): mode seg Silence | Scenes | Fillers; hints; silence inputs Margin s, Min cut s, Min clip s, Threshold dB; scenes Sensitivity ×, Min scene s; fillers "Cut pauses over" s; **Detect** (shows localBusy text), **Apply n segment(s)**; info alert with notes + "Removes x s of y s."
`<details>` (closed) **Analysis settings** (small: Quality|Fast|Custom · n%): Judge by checkboxes Technical, Content, Emotion; Model select (Quality · Gemini 3.1 Pro / Fast · Gemini 3.1 Flash / Custom model ID + text input placeholder "e.g. gemini-3.1-pro-preview"); slider "Keep segments scoring at least n%" (50–100); inline Min (s), Max (s), Top (1–12), checkbox "Verify cuts".
`<details>` (closed) **Script guidance** (small: "no script" / "on · n%" / "off"): seg **Project script | Custom script** (project disabled if none); custom: file-import label, **Clear**, textarea placeholder "Paste a shooting script, transcript, beat sheet or…", import error; switch "Script-aware ranking"; slider "Script weight · n%" (0–80); text "Embedding model".
Results view: card "n segment(s)[ in n clips/files]" + score `n/100`; "n selected" + **All** / **None**; empty **"No usable segments"** / hint to lower threshold; pool: `<details open>` **Scene coverage** (n/m scenes) with **Select the best take per scene**, per-scene rows (beat label, excerpt, Best · media · range, chips "n takes", "n picked", "No matching footage yet"); clip scope: segment rows with checkbox (aria "Segment n") + **Trim to** (title "Trim the clip to just this segment"); timeline/pool: grouped by clip/file.
Footer: results -> description ("Splits the clip into the chosen segments" / "Appends to the end of the active video track" / "Appends to the first unlocked video track, in script order") + primary apply button: "Split into n clip(s)" / "Append n segment(s)" / "Build rough cut · n" (disabled when 0 selected); else "Auto Cut never changes the timeline until you apply a result."
### 13.7 Agent (`EditorAgentPanel`)
Header "Edit Agent" + chip "AI plan" / "Heuristic plan" (title explains). Field **Goal** (textarea 3 rows; default "Tighten pacing, reduce dead air, and improve continuity without changing the story."; placeholder "What should the agent improve? e.g. tighten pacing, remove dead air…"). Buttons **Generate plan** / "Planning…" / "Plan again" (disabled if busy or no clips); **Review draft** / "Reviewing…" (outline; disabled w/o API key; title "Render a draft and let the agent review it" / "Needs an API key"). Chips: n clips, n tracks, playhead time, "1 selected". Empty "Nothing to plan yet / Add clips to the timeline and the agent will propose trims, moves, transitions and text." Error alert; apply result alert ("Applied n change(s) as one undo step." + skipped list); card **Last agent batch** (label · n ops) + **Undo** (disabled if timeline changed since); review card ("Draft review"/"Timeline review", score n/10, summary, "Weak spots", note, draft video player); plan card ("Plan", source chip, summary, risks, ready/blocked chips), All / None buttons, operation rows (checkbox, description, "Before / after" details or blocked reason, confidence %, "Show" button). Footer: "n of m selected" + primary **Apply n** (disabled when 0 ready/applying) else "Every applied plan is one undo step — nothing changes until you press Apply."

## 14. Overlays and modals
- **Keyboard shortcuts overlay** (`ShortcutsOverlay`, `.edit-overlay` click-outside closes; Esc or `?` closes): title "Keyboard shortcuts", Close button; 2-col grid of sections: Playback, Editing, Trim Modes, Tracks & Media, Monitors, "Pro layout: markers, editing, shuttle", "Pro layout (Edit/Color/Effects/Audio)", Layout; each row desc + `<kbd>`. Footer: "Full screen key:" 1-char input (title "Click the box and press a new key (a letter or F1 to F24). F11 always works.", `pp.shortcuts.fullscreen-key`) "(F11 always works)"; "Press ? to toggle this sheet". Open via `?` key or keyboard icon.
- **Fullscreen monitor** (`FullscreenMonitor`, z-9998 black): PreviewPlayer with `showControls=true` (round play button, `current / total` timecode, "`n` Clips • Canvas Renderer"); footer "Double-click, `P` or `Esc` leaves full screen". Toggle: P / F11 (configurable), dblclick, Esc.
- **ImageEditorModal "Look Agent"** (z-80; opens from brush button when selected media is image): left = image with name + "<tool> · <provider>"; right panel: "Look Agent" / "Controlled edit, relight and critique tools."; tool tiles: **Edit** ("General image surgery."), **Inpaint** ("Targeted region-style fixes."), **Style** ("Reference-led transfer."), **Relight** ("Lighting and mood pass."), **Analyze** ("Critique and shot notes."); Provider segmented **Gemini | Replicate** (only if choosable); **Instruction** textarea (per-tool placeholder; 5 rows analyze else 7); **Reference** upload tile "Upload style or content reference" + "Remove reference" (only for style/relight-type tools); analysis result area; status text; footer **Cancel** and **Run** ("Running" spinner; disabled while processing or empty instruction unless Analyze). `data-studio-action="look-agent:<tool>"`, `look-agent:run`. Cost not displayed.
- **Toast** (`.ppx-toast`, role status, `pp.notice`, auto-hide 2.6 s): e.g. "Marker set · <tc>", "Lifted (gap remains)", "Load media into the Source monitor first.", "No suitable clip was found for the gap — select one manually in the Project panel."
- **Prompt dialogs** (appDialogs): Save layout name (classic), Solid color ("Color (for example, #RRGGBB):" / "Enter a color (for example #RRGGBB, or a color name):", default #2563eb, confirm "Add").
- Inspector `notify()` toasts: "Select an effect in the Effects tab first.", "Playhead is outside the clip range."

## 15. Bottom page bar (outside EditWorkspace; shown under EDIT) — `components/PostPageBar.tsx`, App.tsx:10470
Summary left: "`n` clip(s) · `m` media[ · clip selected]". Tabs (role tablist, icon+label, title `<hint> (<shortcut>)`): **Media** (IMPORT, ⇧1), **Cut** (TRIM, ⇧2), **Edit** (EDIT, ⇧3, active), **Fusion** (COMPOSITING, ⇧4), **Color** (POST, ⇧5), **Fairlight** (SOUND, ⇧6), **Photo** (PHOTO, ⇧7), **Deliver** (EXPORT, ⇧8). Only pages in the current UI mode's allowed set render; hidden entirely if <=1 page.
- Simple (beginner) allowed here: IMPORT, EDIT, SOUND, EXPORT (+ studio tool ids) => Media, Edit, Fairlight, Deliver.
- Standard (advanced): adds PHOTO, COMPOSITING, TRIM, POST => all 8.
- Pro: all 8.
(Note: the ModeBar inside EDIT (pro layout only) is a separate Import/Edit/Export switcher.)

## 16. Mode-dependent summary (uiModes.ts)
- EDIT available in beginner/advanced/pro (`uiModes.ts:41,85,132`). Labels: beginner sidebar "Edit Video"; advanced/pro "Timeline". Group label: beginner "Edit", advanced "Post", pro default name "Edit".
- No other UI mode gating inside the page. Layout choice (Edit/Color/Effects/Audio vs Classic) is per-user localStorage, independent of ui mode; new users land on pro "Edit" dock layout.
- Role gating: none on EDIT.

## 17. Persistence keys (for redesign state migration)
`edit_workspace_pro_layout_v1`, `edit_workspace_browser_tab_v1`, `edit_workspace_panel_widths_v3`, `edit_workspace_panel_collapsed_v1`, `edit_workspace_timeline_height_v3`, `edit_workspace_saved_layouts_v1`, `edit_workspace_active_layout_v1`, `edit_workspace_guides_v1`, `edit_workspace_mask_v1`, `edit_pro_playback_resolution_v1`, linked selection (LINKED_SELECTION_STORAGE_KEY), `timeline_track_height_v1`, `timeline_track_heights_v1`, `avpe.pp.fxc.sections.v1`, `avpe.pp.fxc.lane.v1`, fullscreen key (fullscreenShortcut.ts), `ui_mode_v1`.

## 18. MCP/agent surface hooks (must survive redesign)
`data-automation-id` ids (`pp.*`) listed above; `data-studio-action` on Look Agent and PostPageBar (`workspace:<id>`); live commands `edit.*` (state, inOut, resolution, workspace, shuttle, linked, sourceEdit), `effectControls.ui`, legacy live commands (`useEditLegacyLiveCommands`, `useAutoCutLiveCommands`).
# UI inventory D: PHOTO, UPSCALE, COMPOSITING, TRIM

All paths under `F:\ai-video-production-editor\src\`. WS = `workspaces/`. Line numbers are in the file named in the row.

## Cross-page facts (mode, nav, cost)

- Sidebar entries (`config/workspaceNav.ts:119-122`, group EDITING "Edit"): PHOTO "Photo" (Retouch and prepare stills), UPSCALE "Upscale" (Improve resolution and detail), COMPOSITING "Composite" (Layer, key, and blend shots), TRIM "Trim" (Tighten selected clips). Page hue: PHOTO pink, UPSCALE blue, TRIM blue, COMPOSITING violet (`config/pageHues.ts`).
- Mode visibility (`config/uiModes.ts`, `MODE_WORKSPACES`; modes `beginner`=Simple, `advanced`=Standard, `pro`=Pro; default Simple):

| Page | Simple | Standard | Pro | Mode label override |
|---|---|---|---|---|
| PHOTO | hidden (L27-52) | shown (L86) | shown (L133) | none |
| UPSCALE | hidden | shown (L87) | shown (L134) | none |
| COMPOSITING | hidden | shown (L88) | shown (L135) | Standard: "Comp" (`ADVANCED_LABELS` L161); Pro: "Composite" |
| TRIM | hidden | shown (L89) | shown (L136) | none |

- Group label EDITING: Simple "Edit", Standard "Post", Pro "EDITING"-fallback (`uiModes.ts:165-179`).
- No mode-dependent UI inside any of the four pages: grep for `uiMode` in the Photo/Upscale/Comp/Trim files, photo-pro, upscale-pro, fusion-*, cut-pro and the two comp components returned nothing.
- Credit cost display: only UPSCALE shows cost (see below). PHOTO, COMPOSITING and TRIM show no credit or USD figures anywhere (grep `credit|cost|usd` in PhotoWorkspace.tsx and CompositingWorkspace.tsx: no hits).
- Route in `App.tsx`: UPSCALE L9945 (props: seed, apiKeyReady, costRates, mediaItems, references, shotPrompts, recentProjects, project name/path), PHOTO L9960 (seedImageUrl), TRIM L9967 (commonProps + onSwitchToEdit), COMPOSITING L9970 (commonProps + apiKeyReady, onAddToTimeline, seedVideoUrl, compositionsExtra).
- All four use "Send to" seeds from other pages: Photo `seedImageUrl` opens as "Seed image.png" (`PhotoWorkspace.tsx:961`); Upscale `seed` adds the media as input and sets preset (`UpscaleWorkspace.tsx:359-371`).

---

## PHOTO (`WS/PhotoWorkspace.tsx`, `WS/photo-pro/*`)

Layout: no page header. Full-bleed Photoshop-style frame `div.psx-root.photo-workspace` (L2955): MenuBar, OptionsBar, then `psx-body` = [ToolsPanel | docarea (tabs, viewport, status) | dock (fly strip + fly panel + column of Color / Properties / Layers panels)]. Dialog + adjustment context menu overlays. Hidden file input `photo.file-input` (accept image/*).

### Region 1: Menu bar (`photo-pro/MenuBar.tsx`, menus L2737-2917)
Order: File, Edit, Image, Layer, Select, Filter, View, Window. Shortcut glyph: `Mod` = Cmd on Mac else "Strg+"; Shift = ⇧, Alt = ⌥.

| Menu | Items (label, shortcut, disabled when) |
|---|---|
| File | New … (Mod+N); Open … (Mod+O); Place Embedded … (no doc); sep; Close (Mod+W, no doc); sep; Save to Media Bin (Mod+S, no doc); Export > Quick Export as PNG (no doc); sep; Print … (always disabled) |
| Edit | Undo: <label> (Mod+Z, nothing to undo); Redo: <label> (Shift+Mod+Z); sep; Cut (Mod+X), Copy (Mod+C) (need unlocked raster layer); Paste (Mod+V, no doc); Delete (backspace; needs raster + selection); sep; Generative Fill … (opens Generative flyout; no doc); Fill (Foreground Color) (Shift+F5, needs raster); sep; Transform > Flip Horizontal, Flip Vertical, Free Transform (always disabled); sep; Preferences … (always disabled) |
| Image | Adjustments > (Brightness/Contrast, Hue/Saturation, Exposure, Curves, Color Balance, Invert; each "… " suffix); Shot-Matcher …; sep; Image Size …; Canvas Size …; Image Rotation (always disabled); Crop (needs selection); sep; Crop Tool (C) |
| Layer | New > Layer … (Shift+Mod+N), Layer via Copy (Mod+J); Duplicate Layer …; Delete (not when locked); sep; New Adjustment Layer > (same 6 types); sep; Layer Mask > [Show selection (new mask), Show all, Hide all, sep, Add selection to mask, Subtract selection from mask, Intersect with selection, sep, Invert mask, Enable/Disable mask, Paint mask (checkable), sep, Apply, Delete]; Smart Filter (Lens & Film FX) …; Rasterize (text layer only); sep; Arrange > Bring to Front (Shift+Mod+]), Bring Forward (Mod+]), Send Backward (Mod+[), Send to Back (Shift+Mod+[); sep; Merge Down (Mod+E); Merge Visible (Shift+Mod+E, needs 2 visible); Flatten Image |
| Select | All (Mod+A); Deselect (Mod+D); Reselect (Shift+Mod+D); Inverse (Shift+Mod+I); sep; Subject (AI); Color Range …; sep; Feather …; Modify > Grow …, Shrink …; sep; Edit in Quick Mask mode (Q, checkable) |
| Filter | Lens & Film FX (Smart Filter) …; Neural Filters …; sep; Blur > Gaussian Blur …; Sharpen (always disabled); Apply Smart Filters |
| View | Zoom In (Mod++); Zoom Out (Mod+-); Fit on Screen (Mod+0); 100 % (Mod+1); sep; Pixel Grid (checkable, default on); Rulers, Guides (always disabled) |
| Window | Color; Swatches; Properties; Adjustments; Layers (all checkable show/hide docks); sep; History; Lens & Film FX; Generative (AI); Neural Filters (flyouts); sep; Reset Workspace |

### Region 2: Options bar (`photo-pro/OptionsBar.tsx`; `photo.options`; role=toolbar "Options bar")
Left: current tool icon (title = tool label). Then tool-specific controls; right (always): `Open` (folder icon, title "Open … (Cmd+O)") and primary `Save to Media Bin` (disabled without doc; `photo.save-media`).
- Marquee/Lasso tools (4): Selection-mode segmented radiogroup (New selection / Add to selection / Subtract from selection / Intersect with selection); Feather: input 0-250 px; `Select subject` button (disabled no doc or busy).
- Magic Wand: selection modes; Tolerance (0-255, number + slider); checkboxes Contiguous (default on), Sample all layers.
- Object Selection (AI): selection modes; primary `Select subject`; hint "AI background removal via Replicate (rembg); the result becomes the selection."
- Brush / Eraser: Size 1-2500 px, Hardness 0-100 %, Opacity 1-100 %, Flow 1-100 % (each number + slider).
- Clone Stamp: Size, Hardness, Opacity, Flow; checkboxes Aligned, Sample all layers; hint "Alt-click: set source".
- Dodge / Burn: Size, Hardness, Exposure (1-100, no Flow).
- Selection Brush: Size, Hardness; hint "Paint over the area, Alt paints it away. Then describe the change and press Generate."
- Spot Healing: Size; primary `Repair (AI)` (disabled without selection or busy); hint "Paint over an area, then repair it."
- Gradient: fg-bg preview swatch, Opacity; hint "Linear · within selection".
- Crop: select "Crop ratio" (Ratio, Original, 1 : 1 (Square), 4 : 5 (8 : 10), 3 : 2, 16 : 9, 9 : 16, 2.39 : 1 (Scope)); icon buttons Cancel crop (Esc) and Apply crop (Enter) (disabled until crop active).
- Text: font select (Inter, Helvetica / Arial, Georgia, Times New Roman, Courier, Impact), font size px, Bold, Italic, align left/center/right, text colour swatch (`TextControls`).
- Move: checkbox "Auto-select: Layer" (default off).
- Eyedropper: hint "Sample: All layers · Alt-click sets the background color".
- Hand / Zoom: icon buttons Zoom in, Zoom out; `100 %`; `Fit to Window`.

### Region 3: Tools panel (`photo-pro/ToolsPanel.tsx`, `photo-pro/tools.ts`; `photo.tools`, vertical toolbar)
Single column, one button per group (shows last-used tool of group; right-click or 450 ms long-press opens flyout `photo.tool-flyout.<id>`). Divider gaps before Eyedropper, Type, Hand. Tooltip "<label> (<key>)".

| Key | Group | Tools (label) |
|---|---|---|
| V | move | Move tool |
| M | marquee | Rectangular Marquee tool, Elliptical Marquee tool |
| L | lasso | Lasso tool, Polygonal Lasso tool |
| W | select | Object Selection tool (AI), Magic Wand tool, Selection Brush tool |
| C | crop | Crop tool |
| I | eyedropper | Eyedropper tool |
| J | heal | Spot Healing Brush (AI) |
| B | brush | Brush tool |
| S | stamp | Clone Stamp tool |
| E | eraser | Eraser tool |
| G | gradient | Gradient tool |
| O | dodge | Dodge tool, Burn tool |
| T | type | Horizontal Type tool |
| H | hand | Hand tool |
| Z | zoom | Zoom tool |

Below tools: fg/bg colour swatches (native colour inputs `photo.color.fg/bg`), Swap (X) mini button, Default colors (D) mini button, Quick Mask toggle (Q, `photo.quickmask`). Shift+key cycles within a group. `[` `]` change brush size.

### Region 4: Document area (`psx-docarea`)
- Document tabs (role=tablist "Documents"): one tab per open doc, label `<name> at <zoom> (<layer>, RGB/8)` plus `*` when edited; inactive tabs "<name> bei <zoom>" (German "bei" is a UI string bug); each tab has a close X (title "Close").
- Viewport `photo.canvas`: display canvas `photo.fx-preview` + overlay canvas; text-layer overlay textarea (aria "Text layer content", Esc or Mod+Enter commits); drop files to open (or place if doc open); busy overlay (spinner + message); Shot-Matcher floating panel (see Region 7).
- Empty state `photo.start`: title "Edit a photo"; cards `Open …` and `New file …`; hint "Drag an image here or send one to Photo from the Media Bin."
- Contextual taskbar `photo.taskbar` (floating, shown when doc open, not busy, not editing text, tool not crop):
  - With selection: spot-heal tool => primary `Heal (AI)`; else input "Generative Fill: describe the result (optional)…" + primary `Generate`; then `Invert`, `Deselect`.
  - No selection: `Select subject`, `Adjust` (opens Properties dock on Adjustments tab), `Lens FX` (disabled unless active layer is raster).
- Status bar `photo.status`: zoom input (editable, Enter applies), "Dok: <size>/<size with layers>" (German "Dok" label), "<w> × <h> px", current tool label; or "No document"; right: status message (or "FX error: …", else tool hint).

### Region 5: Dock (right; `psx-dock`)
- Icon strip (role toolbar "Panels"), toggles one flyout at a time: History, "Lens & Film FX (Smart Filter)", "Generative (AI)", "Neural Filters" (`photo.dock.*`).
- Flyout panel (closed by default, title tab + X). Dock layout persisted in localStorage `avpe.photo.dock.v1` (flyout never persisted). Window > Reset Workspace restores defaults (Color shown/tab Color, Properties shown/tab Properties, Layers shown).
- Flyout History: list of snapshot/step entries (click to jump), footer "<n> steps", Undo and Redo icon buttons; empty: "No document open."
- Flyout Lens & Film FX (`photo.fx-panel`): with raster layer: hint "Smart filters for “<layer>” — nondestructive and live on the GPU.", FxStackPanel (empty hint "Lens and film character (including Buckswood Post Plugins Optics Lab). Rendered when saved to the Media Bin."), error "FX error: …", `Apply effects to image` (only when an effect is active). Otherwise hint "Select a pixel layer. Rasterize text layers first; adjustment layers do not have smart filters."
- Flyout Generative (AI) (`photo.generative-panel`):
  - Section "Generative Fill (selection)": textarea "Describe what should be created …"; select "Modell" (German label): Nano Banana Pro (default), Nano Banana 2 Edit (FAL), Flux 2 Pro, Z-Turbo Inpaint; "Resolution": 1K / 2K (default) / 4K for Nano Banana models, "Same as input" / 0,5 MP / 1 MP / 2 MP / 4 MP for Flux 2 Pro, text "Automatic" for Z-Turbo; primary `Generative Fill` and `Repair selection` (both disabled when busy or no selection); hint "Create a selection with the selection tools, Select Subject, or by painting in mask mode (Q). The result is added as a new layer clipped to the selection."
  - Section "Generative Expand": "Rand (px)" number (default 128; German label); textarea default "Extend the scene naturally, matching lighting and style."; `Expand canvas`; primary `Expand + Fill` (both disabled when busy or no doc).
  - No credit cost shown on any of these buttons.
- Flyout Neural Filters (`photo.neural-panel`): "Intensity (opacity)" slider 0-100 (default 75 %); preset buttons (each label + description): Harmonize · Reference ("Match color and mood to a reference image."), Portrait balance, Cinematic Pop, Dehaze, Soft skin; section "Harmonize reference": `Load`/`Change` + thumbnail + file name + remove X; section "Custom AI Look": textarea (default "Balance skin tones and harmonize palette while preserving detail."), primary `Apply custom look` (disabled empty prompt or busy); hint "Looks are created as an editable Neural adjustment layer."
- Docked panel column (top to bottom), each with tabs:
  - Color panel (tabs `Color`, `Swatches`; default open on Color; `psx-panel__body`): fg/bg labels with hex input, R/G/B (`ch`) number fields; Swatches: preset colour buttons (title "<hex> (Alt: background color)").
  - Properties panel (tabs `Properties`, `Adjustments`; default Properties; max-height 45 %): see Region 6.
  - Layers panel (single tab `Layers`; grows): see Region 6.

### Region 6: Properties / Adjustments / Layers panels (`photo-pro/PropertiesPanel.tsx`, `photo-pro/LayersPanel.tsx`)
- Properties tab: no doc "No document open."; no layer: "Document" + "<w> × <h> px · RGB/8"; with layer: title (layer kind or adjustment name) + Reset-to-defaults icon (adjustment layers); adjustment controls by type:
  - Brightness/Contrast: Brightness -150..150, Contrast -50..100.
  - Hue/Saturation: Hue -180..180, Saturation, Lightness -100..100.
  - Exposure: Exposure -5..5, Offset -0.5..0.5, Gamma Correction 0.01..9.99.
  - Curves: SVG curve editor (hint "Click to add a point, drag to move it, or drag it outside the graph to remove it.").
  - Color Balance: select "Tone" (Shadows/Midtones/Highlights), sliders Cyan ↔ Red, Magenta ↔ Green, Yellow ↔ Blue, checkbox "Preserve luminosity".
  - Neural Look: Brightness %, Contrast %, Saturation % (50-150), Hue ° -180..180, Depth blur 0-20.
  - Invert: hint "Inverts the colors of every layer below."
  - Raster/text layers: "Transform" W,H (read-only, raster), X, Y; text layers: "Character" textarea + font controls + `Rasterize Text Layer`; raster: "Smart Filters" (list or "No filters. Lens and film character effects remain nondestructive on this layer."), `Lens & Film FX …`, "Quick Actions" `Select subject (AI)` (disabled busy).
- Adjustments tab: "Add adjustment layer" 6 icon buttons (Brightness/Contrast, Curves, Exposure, Hue/Saturation, Color Balance, Invert; disabled with no doc); hint "Adjustments affect every layer below nondestructively. Opacity and blend mode control their strength."
- Layers panel (`psx-layers`): top block: blend-mode select (Normal | Darken, Multiply, Color Burn | Lighten, Screen, Color Dodge | Overlay, Soft Light, Hard Light | Difference, Exclusion | Hue, Saturation, Color, Luminosity), "Opacity:" number % + slider, "Fixieren:" (German label) lock toggle (title "Lock All"). List (role listbox "Layers"): per layer visibility eye (title "Toggle visibility"), thumbnail, layer-mask thumbnail (click paints mask; Shift+click toggles), name (inline edit, aria "Layer name"), lock/fx icons; sub-rows: mask actions (label "Layer mask"/"Painting mask", toggle eye, `Invert`, Apply check, Delete trash) and Smart Filter rows (eye + button "Smartfilter" (German name) + one row per effect). Empty: "No document open."; no doc at all: same text outside the panel.
  - Footer icon buttons: Add Smart Filter (Lens & Film FX), Add layer mask (from selection or reveal all), Create new fill or adjustment layer (opens context menu with 6 adjustment items), Merge with layer below, Duplicate layer, Create new layer, Delete layer (disabled when no active layer / locked).

### Region 7: Shot-Matcher panel (`photo-pro/ShotMatchPanel.tsx`; Image > Shot-Matcher …; floats over viewport; `photo.shotmatch`)
Header: icon, "Shot-Matcher", "Match the grade to a reference · local, free", close X. Body: "Reference" thumbnail (empty text "Drop a picture here" / "Doc."), name ("No reference chosen"), `File …`, select "Open document …" (only if other docs open), "Strength" slider 0-100 %, primary `Match` ("matching …" while running; disabled w/o reference, doc, or while running), hint "Adds three adjustment layers at the top (curve, colour balance, saturation). You can edit them; matching again replaces them." Result table rows: Mean brightness, Black / white, Midtone cast R/G/B, Saturation with columns target/reference/matched. Free (local), no credits.

### Region 8: Dialogs and menus (`photo-pro/panels.tsx` `Dialog`; buttons `Cancel` + primary `OK`/custom okLabel)
- New document: Name (Untitled-1), Width/Height px (1920x1080, 1-16000), Background contents (White / Black / Transparent); presets HD 1920 × 1080, UHD 3840 × 2160, Portrait 1080 × 1920, Square 2048.
- Image size (Width, Height px). Canvas size titled "Expand canvas" (Padding per side px). Gaussian blur (Radius px, default 4). Refine Selection Edge: Feather (Radius px, default 8). Select by color range (Color text starts as foreground, Fuzziness 0-255 default 40, Selection mode select). Grow selection / Shrink selection ("By" px, default 4).
- Adjustment context menu (from Layers footer): 6 items, backdrop click closes.

### Mode-dependent
None inside page (sidebar visibility only: hidden Simple, shown Standard/Pro).

### German/odd strings to note for redesign
"Modell", "Rand (px)", "Fixieren:", "Smartfilter", "Dok:", "bei" in inactive tab names, "0,5 MP".

---

## UPSCALE (`WS/UpscaleWorkspace.tsx`, `WS/upscale-pro/*`)

Layout: CSS grid `div.ups-root` (L718, tabIndex -1, handles hotkeys): header `ups-top`; left `InputQueue` (aside); centre `main.ups-stage` = ComparePreview + Transport; right `SettingsPanel` (aside); bottom `JobQueue`. Settings persist in localStorage `avpe.upscalePro.settings`; view in `avpe.upscalePro.view`.

### Region 1: Header (`UpscaleWorkspace.tsx:719-738`)
- Title "Upscale"; crumb "› <active input name>" (`upscale-active-name`).
- Centre: view icon buttons (aria-pressed): Single view (1), Side by side (2), Split view with divider (3) (default 3 = wipe). When Single: segmented `Original` / `Result` (default Result).
- Right badges: notice text (warn, truncated); "Test mode — no credits" (flask icon, warn) when mock; "API keys missing" (err) when keys missing and not mock.
- Hotkeys (not inside inputs): Space play/pause (video), ←/→ frame step, I / O set In/Out, 1/2/3 view mode, Z toggle fit/100 %.

### Region 2: Input queue (`InputQueue.tsx`; `upscale-input-queue`; left aside; drag-drop target)
- Header "Inputs (<n>)" + icon buttons: Add files (upload, file picker accept video/*,image/*, multiple), "From Media Bin" (Plus, toggles picker), "From Library" (Library icon, toggles picker).
- List rows (role button): thumbnail (or film/image icon), name, meta ("Reading…" spinner / error text with triangle / "<w>×<h>" plus for video " · ~<fps> fps · m:ss"; `~` = estimated fps), job-status badge (running / queued / done / failed), remove X (title "Remove from list").
- Drop zone text at list end: "Drag videos and images here" / "from Finder, Media Bin, or Library". Drops accepted: files, `application/x-media-id`, `application/x-library-asset`. Non image/video files skipped with notice "Skipped <n> file(s); only images and videos are supported."
- Picker panel (closed by default): header "Media Bin" or "Library" + Close; Library has search input "Search library…" (first 60 results), "Loading library…"; tiles show thumb + name; empty: "No images or videos in the Media Bin." / "No matching assets."

### Region 3: Compare viewport (`ComparePreview.tsx`; `upscale-viewport`)
- Empty state (no ready input): clapperboard icon, "Drag videos or images here", "or use Add on the left to choose from files, the Media Bin, or the Library".
- Single: one pane; Side: two panes labelled "Original · <WxH>" and "<after label> · <target WxH>"; Wipe: both with draggable divider (aria "Compare divider", arrow keys step 0.02; default 50 %). After label = "Simulation (local, no AI)" until a preview/export result exists, then "Preview" / "Result" (+ " (test mode)").
- Pointer: pan; double-click toggles Fit/100 %.
- Zoom bar (bottom): Zoom out, Fit (aria-pressed), `100 %`, `200 %`, Zoom in, zoom % readout. Zoom range 0.05-16.

### Region 4: Transport (`Transport.tsx`; `upscale-transport`)
- Video: scrubber track with In/Out handles ("Drag in point"/"Drag out point"), preview-span marker, playhead. Row: Previous frame (←), Play/Pause (Space), Next frame (→), timecode, "Frame <n> / <total>", `In` (I) + In timecode, `Out` (O) + Out timecode.
- Image: text "Image · no timeline"; no input: "No input selected".
- Right: select "Preview length" (video only): Single frame (default 0), 1 s, 2 s, 3 s; cost hint ("Test mode" or "approx. $x.xx"); `Render preview` button (sparkles icon; disabled unless input ready, plan has no errors, keys present or test mode). Credit cost: estimate shown in hint (USD, hosted rate incl. margin).

### Region 5: Settings panel (`SettingsPanel.tsx`; `upscale-settings`)
Header "Settings" + "Test mode" badge when mock. Scroll area of collapsible groups (all default OPEN; chevron header buttons `upscale-group-<id>`):

1. Group "Output size" (`output`): segmented Factor / Preset / Custom (default Factor).
   - Factor: segmented 1× 2× 4× (default 2×) + slider "Factor" 1-8 step 0.25.
   - Preset: select "Target": 720p HD (1280×720), 1080p Full HD (1920×1080), 1440p QHD (2560×1440), 4K UHD (3840×2160; default), 8K UHD (7680×4320); portrait sources swap w/h.
   - Custom: "W × H" two number inputs 2-16384 (default 3840x2160).
   - Preset/Custom: switch "Crop to fill" (default off).
   - Readout: "<src> → <w>×<h> (<n>×)" or "Select an input to see the target size."
2. Group "Frame Rate" (video only): card "Frame Interpolation" with switch (default off), hint "RIFE: <description>", "Output: <fps> fps".
3. Group "AI Models":
   - Card "Enhancement" (sparkles) with switch (default on); select "Enhancement model" by media kind. Image models: Crystal (default), Clarity, Topaz Image (Cloud), Real-ESRGAN. Video models: Topaz Video (Cloud) (default), Bria Video (up to 8K), Crystal Video. Hint "<description> Max. <n>× / <px> px." and "The cloud API for these models does not offer detail/denoise controls in the app."
   - Card "Post-processing (local)": sliders Sharpen 0-1, Grain 0-1, Grain size 0.5-4 (default 0 / 0 / 1); hint "Grain: Optics Lab sensor grain (GPU). Preview only for video." (image: "Baked into the image.")
   - Card "SDR → HDR" (video only; switch default off): segmented engine LTX ACES HDR (default) / Runway Ruby; engine description; Ruby only: select "HDR format" (HDR10 (HEVC 10-bit), HLG (HEVC 10-bit), ProRes HDR (BT.2020 PQ), EXR sequence (linear BT.2020), EXR sequence (ACEScg 1.3)), select "ProRes profile" (ProRes 422, ProRes 422 HQ default, ProRes 4444; only for ProRes HDR), warning "Add a Runway API key in Settings." when no key.
4. Group "Export":
   - Video: select "Codec" (H.264 (MP4) default, H.265 / HEVC (MP4), ProRes 422 (MOV)); "Quality" Low/Medium/High (default High); switch "Pass audio through" (default on).
   - Image: "Format" PNG (default) / JPEG / WebP; "Quality" Low/Medium/High only when not PNG.
   - Row "Output": folder path or "Media Bin (Project)"; clear X (title "Remove folder"); Choose folder (disabled with title "Desktop app only" in browser).
- Summary footer (`upscale-summary`): rows Output (size [· fps]), Range (video), Estimated file size, "Cost (approx.)" (USD, "+ ?" if a step price unknown, or "Test mode · 0 credits"); error messages (red), warnings (amber), info (blocked reason: "Select an input." / "Input is still being read." / "Connect API keys to render, or enable Test mode."); primary `Export` (label "Export (test mode)" in mock; disabled unless input ready, plan error-free, keys present or mock). Credit cost: shown here and in Render preview hint and per-job "ca. $x.xx".

### Region 6: Job queue (`JobQueue.tsx`; `upscale-job-queue`; bottom strip)
- Header "Jobs (<n>)" + `Clear completed` (disabled while only queued/running exist).
- Empty: "No jobs yet. Render Preview or Export will create one here."
- Row (newest first): name "<input> · Export | Preview | <n> s preview | Still @ <tc>", badge Preview/Export, "Test mode" badge, "ca. $x.xx" (not in test mode), status text (Queued / Running · <step> / Done / Failed · <error> / Cancelled) + saved path, progress bar, actions: Cancel (queued/running), Open in comparison (done), Add to Media Bin (done preview not yet in bin; exports are auto-added), Open folder (when saved), Remove (not active).

### Mode-dependent
None inside page. Test mode (mock) is an env/runtime flag, not a UI mode.

---

## COMPOSITING (`WS/CompositingWorkspace.tsx`)

Two page modes (`FusionPageMode`, localStorage `avpe.fusion.pageMode`, default `comp`; L53-61): `comp` (Composition shell, default) and `tools` (AI tools page). Switch buttons: `Tools` (comp bar) and `To Composition` (tools bar).

### A. Composition mode (`WS/fusion-pro/CompShell.tsx`, `fsh-root`)

Top bar `fsh-bar`:
- Left group: active-composition select (`fusion-comp-select`, "No composition" when empty, disabled when empty); `New composition from clip` (disabled without selected timeline clip; title shows clip name or "Select a clip in the timeline first"); select "From Media …" (non-audio media); icon buttons Empty composition, Duplicate composition, Delete composition (confirm dialog "Delete composition “<name>”?" confirm label "Delete composition", danger).
- Centre: view tablist `Fusion` (default) / `After Effects` / `Nuke` (`fusion-view-<id>`; stored per project store).
- Right: Undo, Redo (disabled when empty history), primary `Render → Media` (shows "Rendering <n>/<count>" while running; disabled without comp; tooltip "Render the range as video (desktop) or PNG to the media pool"), `In Timeline` (appears after a render when onAddToTimeline exists), `Tools` (wrench; tooltip "AI tools (Keyer, Relight, Pose, Reframe, Kling, Merge Tool, Node Studio, Natron/Nuke export)").
- Status strip `fusion-status` with dismiss ×.
- Shortcuts: Mod+Z, Mod+Shift+Z, Mod+Y (not in AE view), Space play, 1/2 reserved for viewers.
- Compositions persist per project (localStorage + project extras).

Empty state (`fusion-empty`): "No composition yet" / "A composition is a node graph that you can edit in Fusion, After Effects, or Nuke view." Buttons `New composition from clip (“<name>”)` (primary, disabled without clip), `Empty composition`; grid of first 12 visual media tiles ("New composition from “<name>”").

#### A1. Fusion view (`fusion-pro/FusionView.tsx`; `fusion-view`)
Order: two viewers, time bar, tool toolbar, node graph, inspector.
- Viewers 1 and 2 (`fxp-viewer`): slot number, node select ("– empty –" + all nodes), chips `RGB` / `A` (alpha), checkerboard toggle; stage (empty hint "Select a node and press 1/2"); footer node name + comp size.
- Time bar (`fusion-timebar`, `fusion-pro/TimeBar.tsx`): render range handles ("Drag render start/end"), Go to start, Previous frame (←), Playback (Space), Next frame (→), Go to end, "Current Frame" input, "<fps> fps".
- Tool toolbar (`fxp-toolbar`, role toolbar "Tools"): one tile per tool: Bg (Background), Txt+ (Text+), Mrg (Merge), Xf (Transform), Elp (Ellipse), Rct (Rectangle), CC (Color Corrector), Blur, FX (GPU Effect), MI (MediaIn), MO (MediaOut, one output per comp). Right side: `Tool …` (search popup, Shift+Space), Swap inputs (Ctrl/Cmd+T; merge only), Toggle passthrough (Ctrl/Cmd+P), Delete, `Arrange`, Fit (F).
- Search popup (dialog "Select tool"): input "Search…", list of tool label + description, "No tool found."
- Node graph (`fusion-nodes`): empty hint "Choose a tool from the toolbar or press Shift+Space"; node viewer-slot buttons.
- Inspector aside (`fusion-inspector`): header "Inspector" + checkbox "active" (bypass; disabled for output node); node name input; ParamEditor by node class (keyframe key buttons, prev/next keyframe ‹ ›, scrubbable labels "Drag to change (Shift = fine)", fx stack with "+ Add GPU effect …" select, effect enable checkbox, remove, "Mix"; media nodes: "Clip" select ("– no media –") + "Start time"). No node selected: hint "No node selected. Click a node in the node editor." plus "Composition" group: Name, Width, Height px, Frame rate fps, Duration s, Background.

#### A2. After Effects view (`fusion-ae/AfterEffectsView.tsx`; `ae.root`)
- Menu bar: Edit, Composition, Layer, Animation, View (drop menus driven by `AE_COMMANDS`; View includes Show grid, Title/action safe margins, Transparency grid, Resolution: Full/Half/Third/Quarter); status text at right.
- Tool bar (`ae.tools`): Selection tool (V), Hand tool (H), Zoom tool (Z), Rotation tool (W), Pan-Behind tool (Anchor Point) (Y), Shape/Mask tool (Q) with shape sub-label, Text tool (Cmd+T); when mask tool active: segmented Rectangle / Ellipse; right label "Standard".
- Banner (when comp has non-layer nodes): "This composition contains nodes that cannot be represented as simple layers, such as nested merges. Reordering, deleting, duplicating, and splitting are locked here; edit them in Fusion view."
- Left column tabs `Project` / `Effect Controls[: <layer>]`. Project panel: search "Search", columns Name/Type/Duration, rows (drag or double-click to add; audio disabled "Audio layers are not supported in the composition"), empty "No media in the project.". Effect Controls: empty "No layer selected. Double-click or drag from Effects & Presets to apply an effect."; text layer fields Source text, Font size, Font, Color; mask fields Mask Feather, Invert.
- Centre: AeViewer (canvas with grid/safe/transparency overlays, drop media/effects).
- Right column: panels `Preview` (First frame Home, Previous frame Page Up, Play/Stop Space, Next frame Page Down, Last frame End, checkbox Loop), `Info` (pixel/layer info), `Effects & Presets` (search "Search effects", groups, "No results.", tip "Tip: select a layer first.").
- Splitter (drag, 140-900 px) + bottom `AeTimeline` (`Timeline` label, timecode button "Current time (click to type)", "Toggle Parent column" chip, columns Video/Solo/Lock switches, Label, Source Name, Mode, Parent; layer switches Video, Solo, Lock, Toggle effects; stopwatch/keyframe nav buttons; zoom out (-) / zoom in (=); empty timeline state).
- Modal "Solid settings": Name, Size, Color, `Cancel`, `OK`.

#### A3. Nuke view (`fusion-nuke/NukeView.tsx`; max 6 property panels)
- Viewer bar: tag "Viewer1", select A, select B ("–" empty), `Wipe` toggle (disabled without B; "A/B-Wipe"), channel buttons (`VIEWER_CHANNELS`, tooltip "Channel <x>"), Checkerboard toggle; stage hint "Select a node and press 1".
- Node graph header: tag "Node Graph", button "Create node (Tab)", one create button per node class (Read, Constant, Text, Merge, Transform, Grade, Blur, Radial, Rectangle, GPU Effect (OFX), Dot, Write), `A↔B` (Swap A/B, Shift+X; merge only), `D` (Disable, D), `Arrange`, Fit (F). Empty hint "Press Tab to create a node". Create-node dialog (aria "Create node"): input placeholder "Node …", result list with label + description.
- Properties bin (`nuke-properties`): tag "Properties", counter "<n>/6" ("Maximum open panels"), close-all button; empty "Double-click or select a node to open its properties."; each panel: collapse toggle ("Ein-/Ausklappen", German), disable checkbox ("disable (D)"), close.

### B. Tools mode (`EditorPageShell` page "fusion"; `CompositingWorkspace.tsx:1721-1733`)
Shell (`components/EditorPageShell.tsx`): top toolbar [ icon + "Fusion · Tools" + hint "<tool label> · <tool hint>" | spacer | `To Composition` (primary) | `Edit page` (if onSwitchToEdit; title "Open the full Edit page (3)") | `Timeline` toggle (show/hide shared timeline; default CLOSED for fusion since only trim/fairlight default open; height default 240, 160-640, divider drag)]. Body = left rail + centre; transport row ("bar" placement, with Fullscreen program monitor button F11); film strip `clipstrip` (role listbox "Sequence clips"; empty "No clips on the timeline yet. Add media in the Edit page."); fullscreen overlay ("Double-click or press Esc to exit fullscreen").

Left rail `fusion-tools` (role listbox "Fusion tools"): header "Tools" + count 7; items (label, hint):

| Tool | Hint | View |
|---|---|---|
| Node Studio | Full node graph for multi-pass comps | nodeStudio |
| Merge | Blend a foreground over a background | tab layer (default) |
| Keyer | Green screen keying with CorridorKey | tab key |
| Relight | Change light direction and mood | tab relight |
| Pose & Replace | OpenPose extraction and animate-replace | tab pose |
| Reframe | Adapt shots to other aspect ratios | tab reframe |
| Kling Bridge | Send composites to Kling O3 | tab kling |

Notice when `apiKeyReady === false`: "Add API keys in Settings to enable AI compositing tools."

Centre (`fusion-page`):
1. Two viewers side by side. "MediaIn" viewer: bar label + meta "<type> · <duration>" or "No clip selected"; stage shows image/video of selected clip; empty "Select a clip in the film strip or timeline"; footer name + contextual buttons: image clip => `Background`, `Overlay` (send to Merge tab); video clip => `Key`, `Reframe` (send to Keyer / Reframe tab). "Program" viewer: timecode, PreviewPlayer 16:9 (1280x720), empty "Timeline is empty", footer project name or "Untitled sequence".
2. Work bar: active tool icon + label + hint.
3. Work body (scrolls; `page-shell__scroll`), by active tool:

**Node Studio** (`components/CompositingNodeStudioView.tsx`): header "Node Studio" / "Composite Viewer", chips A/B, Nodes, Timeline, primary `Render Still` ("Rendering..."; disabled while rendering or no Read B plate); viewer ("No Read B plate selected"), AI layer overlay, "Comp Stack" list (Read B, Read A + Keyer, AI Layer, Grade, Merge), "Live Effects", "AI Jobs", "Timeline" strip (play toggle, "Frame <nnn> / 120"). Left palette "Nodes & Effects" ("Add classic comp, Nuke FX, and AI layer nodes."), `Reset` layout, view toggle Gallery / List / Compact, groups: I/O (Read / Media In, Reference, Viewer), Matte & Key (Chroma Keyer, Luma Key, Roto Mask, Edge Matte, Garbage Matte), Track & Stabilize (Tracker, Stabilize, Match Move; preview-only), Transform (Transform, Corner Pin, Reformat, Crop), Color (Grade, Color Match, LUT), Nuke FX (Blur, Glow, Grain, Noise, Lens Flare, Light Wrap, Chromatic Aberration, Vignette, Defocus, Sharpen), AI Layer (AI Image Generate, AI Image Edit, AI Inpaint (preview only), AI Video Generate, AI Video Edit, AI Video Inpaint, AI Mask, AI Roto, AI Depth / Normal, AI Matte Refine), Composite (Merge, Premult, Unpremult, Write / Render). Centre "Node Graph" (ReactFlow, "Drag panel edges or resize graph height.", Height slider). Right "Inspector" ("Select a node or add an effect from the palette."): per node Keyer / Merge A over B (blend select, opacity) / Viewer (channel select) / Read (select "Select project image..."); AI layer node: Prompt textarea "Describe generation, edit, inpaint, mask, or roto intent...", Model Route select (Image generation model, Image generation/edit model, Video generation model, Video edit/inpaint model, Segmentation / roto model, Depth / normal estimation model), Mask Mode select (Full frame, Prompt mask, Viewer rectangle, Foreground alpha, Tracked roto), Strength %, status chip ("Ready to stage as an AI node job" / "Queued in AI layer"), buttons `Stage AI Node`, `Remove`. Resizable panel edges (aria "Resize node palette panel", "Resize inspector panel"). No credit cost shown; AI nodes only stage jobs.

**Merge tab** (`#composite-layer`, section "Layer Composite"): Background and Overlay columns, each: file input (image/*), select "Select from project images...", preview 16:9. Row: select "Blend Mode" (Normal, Screen, Multiply, Overlay, Soft Light), range "Opacity" 10-100 (default 80), primary `Build Composite` ("Compositing..."; disabled while running or no background). Status text; result image + `Add to timeline at playhead` (if available).

**Keyer tab** (section "CorridorKey Local Key"): description "Runs your local CorridorKey checkout with a source plate and matching alpha hint; no hosted inference is used."; status pill Ready / Setup Required / Local; repo path input placeholder "/path/to/CorridorKey" (stored in localStorage), `Select Checkout`, `Prepare Engine` ("Preparing...") both disabled without desktop app; env error line. Two columns "Source plate" and "Alpha hint": video file input, select "Select from project videos...", preview + `Clear source plate` / `Clear alpha hint`. Selects: Device (Auto, Apple MPS, CUDA, CPU), Backend (Auto, Torch, MLX), Color (sRGB / Rec.709, Linear), Image Size (512, 1024, 2048). Despill 0-10 slider, Refiner 0-4 slider, Despeckle Size number, Max Frames number (placeholder "All"), checkbox Auto-despeckle (default on); primary `Run CorridorKey` ("Keying..."; disabled while running/preparing or without both plates). Status + video/image result (no add-to-timeline button here).

**Relight tab** (`components/ArtRelightPanel.tsx`, "Local Art Relight" / "2.5D Light Pass"): Upload file input; "Project Image" select ("Select from project images..."); presets Key Left, Rim, Top Soft, Neon; "Surface Mode" select Source Luma / Depth Map / Normal Map; guide select "Select guide..."; Depth Anything setup: repo input placeholder "Depth Anything V2 repo...", `Setup` ("Setup..."), Encoder select (ViT-S, ViT-B, ViT-L), Input select (518, 756, 1024, 1536), Normal strength slider 0.5-8, `Generate Depth` ("Working..."; disabled without desktop, non-depth mode, no source, or running); sliders Light X, Light Y, Height, Radius, Intensity, Ambient, Surface, Warmth; select Blend (Screen, Add, Normal, Soft Light); `Reset`; primary `Add` (download icon; disabled without source image; adds to Media Bin). Local, free.

**Pose & Replace tab**: two cards. "OpenPose Extract": image file input, checkboxes Face, Hands, Body (all default on), primary `Generate OpenPose` ("Extracting..."; disabled while running or API keys missing), status, result image + `Add to timeline at playhead`. "Animate Replace": "Motion video" file input (+ preview, `Clear motion clip`), "Character image" file input, select Resolution (480p, 720p), number FPS (8-30), checkboxes Keep audio, Fast mode, primary `Generate Composite Video` ("Processing..."; disabled while running or keys missing), status, result video + `Add to timeline at playhead`. Cost not shown.

**Reframe tab** (section "Reframe Tools"; badge "Luma Ray 2"; "Use Luma Ray 2 Reframe to adapt widescreen shots for vertical, square, or alternate delivery formats."): "Source video" file input + select "Select from project videos..." + preview + `Clear source video`; textarea "Prompt" (placeholder "Optional framing guidance, e.g. keep talent centered, preserve headroom, extend skyline for 9:16."); selects "Aspect Ratio" (9:16 default, 16:9, 1:1, 4:3, 3:4, 21:9, 9:21), "Guide Frame" (None, Use Background image, Use Overlay image); checkbox "Enable manual window coordinates" revealing Grid X, Grid Y, X Start, X End, Y Start, Y End; primary `Generate Reframed Clip` ("Reframing..."; disabled while running or no source video). Status, result video + `Add to timeline at playhead`. Cost not shown.

**Kling Bridge tab** (section "Kling O3 Compositing Bridge"; "Uses your selected Background as start frame, Overlay as end frame, and optional Motion Video as temporal reference."): textarea "Describe camera move, pacing, and transition style..."; selects Duration (3s, 5s default, 8s, 10s, 12s, 15s), Aspect Ratio (16:9, 9:16, 1:1); primary `Generate O3 Bridge Clip` ("Generating..."; disabled while running or no Background). Status, result video + `Add to timeline at playhead`. Cost not shown.

**Natron Node Composite panel** (`components/NatronCompositorPanel.tsx`, section "Natron Node Composite", chip "Read / Merge / Viewer"): rendered at `CompositingWorkspace.tsx:1504` for EVERY tools tab except Node Studio (it appears below Relight, Pose, Keyer, Reframe, Merge and Kling content, unconditionally). Content: "Read A/B plates, grade the foreground, merge, view, and write a PNG render."; 360 px ReactFlow graph with minimap/controls; right card "Properties" (selected node label, `Reset`), per-node properties (Read: select "Select project image..."; Transform: X, Y, Scale, Rotation; Keyer: Key color, Tolerance %, Softness %, checkbox; Grade: Exposure, Gamma, Saturation; Merge A over B: blend select, Opacity %, checkbox; Viewer: channel select), `Swap A/B`, primary `Render Graph` ("Rendering..."; disabled without background); status; three preview boxes "Read B" ("No background"), "Read A" ("No foreground"), "Viewer" ("Render output"); three path lines. No cost shown.

### Live commands (not UI): `useCompositingAiLiveCommands` (fusion-shared) drives all tools-mode state for MCP.

### Mode-dependent
None inside page. Sidebar label "Comp" in Standard, "Composite" in Pro; hidden in Simple.

---

## TRIM (`WS/TrimWorkspace.tsx`, `WS/cut-pro/*`; page title shown as "Cut")

Layout: `div.studio-workspace.cutp` (L590): top bar `cutp-bar`; `cutp-top` = [media pool strip (left, with smart edit footer) | viewer]; draggable divider `cutp-divider` ("Drag to resize timelines", height 170-800 px, default 300); timeline tools bar `cutp-tlbar`; dual timeline `CutTimeline`; hidden `sr-only` edit-points list. UI state persists in localStorage `cut_page_state_v1`. Uses the shared project timeline (not a private one).

### Region 1: Top bar (L591-599)
Title "Cut" (the sidebar calls the page "Trim"); project name or "Untitled sequence"; spacer; transient notice (3.5 s, `role=status`, e.g. "Select a clip in the media pool first.", "The source In/Out points do not define a range.", "There is no clip under the playhead.", "Select an edit point or clip first.", "At the limit: no more material, or a neighbor is in the way.", "Fast review <n>×", "<n> clip(s) cut"); `Edit page` button (title "Go to Edit page (3)").

### Region 2: Media pool (`MediaPoolStrip.tsx`; `cut-media-pool`)
- Header "Media pool" + count; icon buttons: Source tape (title "Source tape: show all clips as one continuous tape in the viewer", toggles tape viewer mode), View toggle Thumbnails / List (default Thumbnails), select "Sort by" (Added default, Name, Type, Duration), sort direction toggle (↑ Ascending default / ↓ Descending), `Import media` (upload icon; file input video/image/audio multiple; only if `onAddMedia`).
- Body (role listbox "Media"): item tiles/rows (tooltip "<name> · Video|Still image|Audio · <tc>"), "Used in edit" dot on clips already on the timeline, In/Out marks; empty: "No media yet. Import clips or create them on the Media page."
- Footer = smart edit bar (`cut-smart-edit-bar`, role toolbar "Edit actions"): six icon+label buttons, all disabled without a source clip except Close Up:
  - `Smart Insert` (Insert at the next edit point, F9)
  - `Append` (Add to the end of the timeline, Shift+F9)
  - `Ripple Overwrite` (Replace the clip under the playhead and ripple the rest, Shift+F10)
  - `Close Up` (Place a 130% copy on the track above, Alt+F9; always enabled)
  - `Place on Top` (Place on the first available track above, F12)
  - `Source Overwrite` (Align the source playhead with the timeline playhead on the track above, Shift+F11)
  - Edits create a new video/audio track when none free (notice "<label>: created a new video|audio track").

### Region 3: Viewer (`CutViewer.tsx`; `cut-viewer`, aria "Viewer")
- Head: mode tablist `Source clip` / `Source tape` / `Timeline` (default Timeline; icon + label, label hidden when narrow); title (project name / clip name / "Source tape" / "No source clip"); subtitle (Timeline: "<n> Clips · <tc>"; source: "In <tc|—> · Out <tc|—>" plus " · Band <tc>" in tape mode); shuttle badge ("▶ 2×" / "◀ 2×"); timecode.
- Stage: Timeline mode = PreviewPlayer (16:9 default 1280x720) with empty state "The timeline is empty" / "Select a clip on the left, set In/Out (I/O), then use Smart Insert or Append."; Source/tape = media surface ("No Clip" when empty; "Audio" label + waveform for audio); while a trim target is selected the stage shows the dual-frame trim view (see Region 5).
- Scrubber (`cut-viewer-scrub-<mode>`) with In/Out marks, tape segments.
- Transport footer (aria "Transport"): Set In point (I), Set Out point (O), `I/O ×` (Clear In and Out, Alt+X), Previous edit (Up arrow), Reverse (J, repeat faster), Stop (K), Forward (L, repeat faster), Next edit (Down arrow), spacer, `Fast review` (tooltip "Fast review: speed adapts to duration (<n>×)"), total duration timecode.

### Region 4: Timeline tools bar (`cutp-tlbar`, role toolbar "Timeline tools"; L657-685)
`Blade` (Cut at playhead, Cmd+B); separator; trim-tool icon + tablist "Trim tool": `Trim` (V; Change an edge without moving neighboring clips), `Ripple` (R), `Roll` (Shift+R; Move the edit point between two clips), `Slip` (Y), `Slide` (U) (default `normal` = Trim); transition group: Hard cut (remove transition), 1-second dissolve (\\), Smooth cut (4 frames); hint text: with trim target "<Tool> · , . = ±1 frame · Shift = ±5 · Esc exits", else "Click an edit to trim · Center = Roll"; spacer; In/Out readout "<tc|--> / <tc|-->" (title "Timeline In / Out"); Zoom out, zoom slider (aria "Detail timeline zoom", 8-600, default 80, log scale), Zoom in.

### Region 5: Trim view (`TrimFrames` in `CutViewer.tsx`, replaces viewer stage while a clip edge/edit is selected)
Two frames (outgoing/incoming; labels "Outgoing · <name>" / "Incoming · <name>" / "Start" / "End" / "Previous end" / "Next start" or "· Gap"), captions "Source <tc> · Timeline <tc>"; badge with tool name (Trim, Ripple, Roll, Slip, Slide), offset "+n Fr", `Done` (Exit trim, Esc). Keys: `,` `.` step ±1 frame (Shift = multiFrame default 5), ↑/↓ jump to prev/next edit.

### Region 6: Dual timeline (`CutTimeline.tsx`; `cut-timeline`, height from state)
- Overview strip ("Total" label): fitted view of all tracks with ruler; click/drag to seek; In/Out range overlay; detail-window indicator.
- Detail timeline: track header column (corner shows playhead timecode; one header button per track, title "<label>[ (locked)] – set as target track", lock icon) and lane area with ruler, clips (poster thumbs, waveforms, name, tooltip "<name> · <start> → <end>", transition-out chip tooltip "<type> · <s> s"), edit-point handles (click to trim; centre = Roll), playhead; accepts media drops.
- Active (target) track highlighted; video tracks above audio.

### Mode-dependent
None inside page. Hidden in Simple, shown Standard/Pro. Keyboard handler is window-level (capture) while the page is mounted: J/K/L, I/O, Alt+X/I/O, `,` `.` `;` `:` `<` `>`, arrows, Space (source/tape), Esc, F9/F10/F11/F12 combos, `\\`, Mod+B, Shift+R.

---

## Not fully captured / caveats
- Photo: exact thumbnails/overlay drawing, ColorPanel/SwatchesPanel swatch list contents, FxStackPanel (`src/fx/ui/FxStackPanel`) per-effect controls, TextControls colour swatch details, and keyboard shortcut map (`PhotoWorkspace.tsx` L2300 area) not listed in full.
- Compositing: AE command list (`fusion-ae/aeOps.ts` `AE_COMMANDS`) menu item contents, AeViewer/AeTimeline row-level controls, ParamEditor per-class parameter lists, Fusion/Nuke node graph glyphs, Natron per-node slider ranges, Node Studio inspector slider ranges, EditorPageShell fullscreen/transport internals (`EditTransportBar`) only summarised.
- Trim: `CutIcons`, `useMediaAssets`, ruler/overview rendering and clip context menus (none found) not detailed.
- Nothing was run; this is static source inventory only (no screenshots or runtime states).
# UI inventory E: POST (Color) + REVIEW group (Analysis, AI Assistant, Director, Requests)

Paths relative to `src/`. Credit costs: none of these pages show a credit cost label anywhere (AI calls bill the connected provider/key; Analysis shows "Runs on <provider>" instead).

## Global: mode + role (config/uiModes.ts, config/workspaceNav.ts, App.tsx)

### Sidebar group REVIEW (workspaceNav.ts:126-136)
| Item id | Nav name | Description (tooltip) | Beginner (Simple) | Standard (advanced) | Pro |
|---|---|---|---|---|---|
| ANALYSIS | Analysis | Find pacing and quality issues | not allowed | shows as **QC** (uiModes.ts:~ADVANCED_LABELS) | Analysis |
| AI_ASSISTANT | AI Assistant | Plan and act with your production copilot | allowed | allowed | allowed |
| REVIEW | Director | Approve and annotate work | not allowed | allowed, **Director profile only** | same |
| REQUESTS | Requests | Handle change requests | not allowed | allowed, **non-director (artist) profile only** | same |
- Group label: Simple = "Review" (BEGINNER_GROUP_LABELS), Standard = "Review", Pro = "Review" (group name "Review", desc "Check quality and requests"). In Simple the group holds only AI Assistant.
- POST (nav name "Color", desc "Grade and polish the look") is in group EDITING (Simple label "Edit", Standard "Post", Pro "Edit"). POST allowed in Standard + Pro only, NOT Simple. Nav group EDITING item order: EDIT(Timeline), PHOTO, UPSCALE, COMPOSITING(Standard label "Comp"), TRIM, POST(Color).
- Role filter: `filterWorkspacesForRole` uiModes.ts: REVIEW visible iff `isDirector`; REQUESTS visible iff `!isDirector`. `isDirector = activeProfile.role === 'director'` (App.tsx:1181). Default role 'artist'. resolveWorkspaceNav also gets showReview=isDirector, showRequests=!isDirector (App.tsx:10197).
- Page hues (config/pageHues.ts:12): POST amber, ANALYSIS teal, AI_ASSISTANT violet, REVIEW pink, REQUESTS blue; group REVIEW amber.
- Live Conversation (voice) launch hidden in Simple: `showLiveConversationTool = uiMode !== 'beginner'` (App.tsx:1185).
- Artist-only banner above every page (App.tsx:10439): "Director requests" / "{n} change request(s) pending." + warm chips `"{type} {action} {target} → shots 1, 2"` (shown when `!isDirector && requestSummaries.length>0`).
- Doc guides exist: docs/pages/PAGE_POST.md, PAGE_ANALYSIS.md, PAGE_AI_ASSISTANT.md, PAGE_REVIEW.md, PAGE_REQUESTS.md.

### Components named in task but NOT rendered on these pages
- `QaPanel` (components/QaPanel.tsx), `CoverageReviewPanel` (components/CoverageReviewPanel.tsx), `ShotReviewGrid`/`ShotReviewButton` (components/ShotReviewGrid.tsx) render only inside Project Hub phases (ConceptPhase/DirectorPhase/FilmingPhase/ReviewPhase etc.), not on ANALYSIS/REVIEW/REQUESTS.
- `DocsSupportChat` (components/DocsSupportChat.tsx) renders only in the docs site (`docs.tsx:161`), not on AI_ASSISTANT.
- `LiveConversation` is an overlay launched from the floating AI Tools dock, not part of the AI_ASSISTANT page (see AI Assistant > Related overlays).
- `AnnotationModal` is only opened from Director page (Annotate).

---

## POST (nav "Color") — GradingWorkspace.tsx + color-pro/*

Root: `PostWorkspace` (workspaces/GradingWorkspace.tsx:123) wraps `ColorPage` (color-pro/ColorPage.tsx:103) with `pageTabs` and (for Audio tab) `altContent`. App.tsx:9968 passes commonProps, onUpdateFilters, storyBible, onSwitchToEdit. Root element `studio-workspace cp-root` (`data-automation-id="color.page"`). Whole page is a dense dark "grading suite" (own CSS `color-pro/colorPro.css`), layout:
```
cp-bar (top)
cp-top: [Gallery | Viewer | Nodes]
Clip strip (+mini timeline)
[optional Timeline]
cp-bottom: tab row + 3 palettes [Primaries | Center palette | Scopes]
```
Persisted prefs (localStorage): `avpe.color.primaryMode` (default wheels), `avpe.color.centerTab` (default curves), `avpe.color.scopeMode` (default parade). Gallery/Nodes toggles default ON, Timeline toggle default OFF (not persisted).

### Bottom page bar (components/PostPageBar.tsx, App.tsx:10470)
- Rendered below `<main>` for any post page (`isPostPage`: IMPORT, TRIM, EDIT, COMPOSITING, POST, SOUND, PHOTO, EXPORT). `nav.post-pagebar` aria "Post pages"; hidden if <=1 allowed page.
- Left: summary text `"{n} clip(s) · {m} media[ · clip selected]"`.
- Tabs (role=tab, filtered by mode allowed set): Media (IMPORT, "Import and organise footage", ⇧1), Cut (TRIM, ⇧2), Edit (EDIT, ⇧3), Fusion (COMPOSITING, ⇧4), **Color** (POST, "Wheels, LUTs and film looks", ⇧5), Fairlight (SOUND, ⇧6), Photo (PHOTO, ⇧7), Deliver (EXPORT, ⇧8). Active = `post-pagebar__page--active`. Tooltip `"{hint} ({shortcut})"`. Spacer on right.
- Mode: Simple lacks TRIM/COMPOSITING/POST/PHOTO (so bar shows only Media, Edit, Fairlight, Deliver on those pages); Standard/Pro all 8.

### Top bar `cp-bar` (ColorPage.tsx:377-394)
| Order | Control | Notes |
|---|---|---|
| 1 | Page tabs `cp-seg` (role=tablist "Color page"): **Color** (ColorIcon) / **Audio** (AudioIcon) | `data-automation-id color.tab.color / color.tab.audio`; default Color |
| 2 | Title: selected media name or "No Clip" | hidden on Audio tab |
| 3 | Meta: `Clip NN · {n} Node(s)` + " · first frame" when playhead outside clip | hidden on Audio tab |
| 4 | spacer | |
| 5 | Toggle **Gallery** (default on) | shows/hides left Gallery panel (grid collapses `cp-top--no-gallery`) |
| 6 | Toggle **Nodes** (default on) | `cp-top--no-nodes` |
| 7 | Toggle **Timeline** (default off) | embeds full `Timeline` component below strip |
| 8 | **Edit page** (outline button, only if `onSwitchToEdit`) | title "Open Edit page" |
(Toggles 5-7 hidden on Audio tab.)

### Region: Gallery panel (color-pro/GalleryPanel.tsx) — left, collapsible via toggle
- Head: title "Gallery"; icon buttons: **Grab still** (Camera; disabled w/o clip), **Apply still grade to selected clips** (Check; disabled w/o selected still or clip), **Delete still** (Trash2; disabled w/o selected still).
- Body empty state: "No stills yet. Use the camera icon or right-click the viewer and choose Grab Still." (note: viewer has no such context menu; stale text).
- Stills grid: thumbnail + name. Click selects; double-click or middle-click applies to targets (selected+marked clips); double-click name = inline rename (Enter commits, Esc cancels). Tooltip `"{name} · {sourceClip} · {n} node(s) – double-click to apply"`.

### Region: Viewer panel (ColorPage.tsx:410-451 + ColorViewer.tsx)
- Head: title "Viewer"; toggles **Bypass** (Eye/EyeOff, "Bypass all grades (⇧D)"), **Wipe** (Blend, "Split-Screen: Original | Graded"), **Mask** (KeyRound, "Show the node key as a mask"; disabled when selected node is not a colour node); spacer; **Export .cube** (disabled w/o clip or empty stack; "Save this clip's grade as a .cube LUT file"; warns if spatial nodes baked w/o mask), **Grab still** (disabled w/o clip; "⌥⌘G").
- Canvas (GPU) with overlay label bottom/top: `Node NN` / `Bypass` / `Mask` / `Node –`. Wipe shows "Original" (left) and "Graded" (right) labels + draggable wipe line. Window overlay (drag centre) when Window tab active and winType>0. Eyedropper mode when Qualifier "Eyedropper" active (click picks colour, toast "Qualifier set from color").
- Empty states in stage: "No clip selected" / "Audio clip — nothing to grade".
- Foot: `EditTransportBar` (play/pause, frame step, timecode; scrubber hidden; disabled if timeline empty) + transient toast text (2.2 s, `color.toast`): "Node 02 added", "Node 01 disabled/enabled", "Grade copied", "Grade pasted → N Clip(s)", "{still} aufgenommen" (German string), "{still} captured", "Qualifier set from color".

### Region: Nodes panel (color-pro/NodeEditor.tsx) — right, collapsible via toggle
- Head: title "Nodes"; **+ (Add serial node ⌥S)** (disabled w/o clip); select **"+ Effect…"** (add effect node; lists all non-native, non-temporal FX definitions from registry); spacer; icon buttons: Move node left, Move node right, Enable/disable node (⌘D; highlighted when node off), Reset node grade (colour nodes only), Delete node (Delete). All disabled w/o clip/node; moves disabled at ends.
- Canvas `cp-nodes` (tabIndex 0, aria "Node Editor"): Source dot -> numbered node boxes -> yellow Output dot. Node box: thumbnail (still image if image media; else blank), "FX" badge for effect nodes, "off" when disabled, number `01`, label (double-click to rename, Enter/Esc), 6 tool dots (Primaries, Curves, Qualifier, Window, Blur/Sharpen, Sizing; lit when used). Empty clip shows a virtual node 01 ("No grade yet — the first change creates Node 01").
- Keyboard (capture phase, ColorPage.tsx:264): ⌥S add serial, ⇧D bypass, ⌘D toggle node, ⌘C/⌘V copy/paste grade, ⌥⌘G grab still, Delete/Backspace inside node panel removes node.

### Region: Clip strip (color-pro/ClipStripPro.tsx)
- Listbox "Timeline Clips" of image/video clips ordered by start then track: card = number, timecode, track name, thumbnail (img or video frame), grade badge `"{n}N"` and `Look` (legacy filter/LUT) badge, footer = text content or media name. States: selected, current (under playhead), marked.
- Click selects (and moves playhead to clip start if outside); ⌘/Ctrl/⇧-click marks multiple; middle-click applies current clip's grade; right-click context menu.
- Empty: "No image or video clips in the timeline."
- Mini timeline below: clickable/draggable scrub bar with segments + playhead (title "Click to set the playhead").
- Context menu (fixed popover; buttons): **Copy grade (⌘C)**, **Paste grade (⌘V)** (disabled w/o clipboard), **Apply current grade** (disabled if no selection or same clip), **Grab still**, **Reset grade** (removes colour nodes only).

### Region: Optional embedded Timeline (toggle, default hidden)
- `cp-timeline edit-timeline-surface` renders shared `Timeline` with full edit props.

### Region: Bottom palette tab row (ColorPage.tsx:526-544, role tablist "Palettes", three groups separated by spacers)
1. Primaries mode (default Color Wheels): **Color Wheels** (Aperture), **Bars** (Columns2), **Log** (SunMedium).
2. Centre palette (default Curves; persisted): **Curves** (Spline), **Qualifier** (Pipette), **Window** (Circle), **Soften** (Droplet), **Key** (KeyRound), **Sizing** (Crop), **LUT & Looks** (Film), **AI Colorist** (Sparkles).
3. Scope mode (default RGB Parade): **Waveform**, **RGB Parade**, **Vectorscope**, **Histogram**.
All tabs have `data-automation-id color.palette.*`.

### Region: Primaries panel (palettes.tsx:28-120)
- Head: "Primaries – {Color Wheels|Bars|Log}"; button **Reset node** (disabled w/o clip or effect node).
- Body: no clip -> "Select a clip below."; effect node -> note "Effect node — its parameters are in the middle palette. Primaries apply only to color nodes."
- Top field row (scrub numbers, double-click resets): Temp (-100..100), Tint (-100..100), Contrast (0..3, def 1), Pivot (0..1, def .435). Wheels mode / Bars mode / Log mode below; bottom field row: Saturation (0..4, shown x50), Hue (-180..180, shown 50-based), Lum Mix (0..1, shown %).
- **Color Wheels**: 4 GradeWheels Lift, Gamma, Gain, Offset (each with title, reset ↺ button, wheel puck, master Y drag, R/G/B channel scrubs).
- **Bars**: groups Lift/Gamma/Gain (Y,R,G,B bars) and Offset (R,G,B); double-click bar resets.
- **Log**: top row + wheels Shadows, Mids, Highlights, Offset + fields "Low range" (def .333), "High range" (def .55) alongside bottom row.

### Region: Centre palette panel (ColorPage.tsx:554-563)
- Head: tab title (Curves / Qualifier / Window / Soften / Key / Sizing / LUT & Looks / AI Colorist); right buttons **Copy** (⌘C; disabled w/o clip), **Paste** (⌘V; disabled w/o clipboard/clip), **Apply to all** (applies to all visual clips; disabled w/o clip).
- No clip -> "Select a clip below." (except none). Effect node selected -> note + FxStackPanel (compact) for that effect (not for Looks / AI tabs).
- **Curves**: SVG curve editor (click add point, drag move, double/right-click delete); side: select [Curves – Custom | Hue vs. Hue | Hue vs. Saturation | Hue vs. Luminance]; channel chips Y R G B (custom only); buttons Reset curve, Reset all curves, "S-Kurve (Y)" (German label, custom only); hint "Click to add a point, drag to move it, and double-click or right-click to delete it. {Center = neutral.} {n}-point GPU LUT."
- **Qualifier**: checkbox "Qualifier active"; buttons Eyedropper (toggle; "Click a color in the viewer to select it"), Show Mask (toggle; grayscale mask); checkbox Invert; swatch + "HSL key limits this node's correction."; checkbox Hue + sliders Center (0-360°), Width (0-180°), Softness (0-90°); checkbox Saturation + Min, Max, Softness (0-1/0.5); checkbox Luminance + Min, Max, Softness. Any slider auto-enables qualifier.
- **Window**: segmented radiogroup "Window type" [Off | Circle | Linear | Gradient]; checkbox Invert; button Reset; Off -> note "Choose Circle, Linear (rectangle), or Gradient. The window limits this node's correction; drag its center in the viewer."; else sliders Center X, Center Y, Width, Height (not for Gradient), Rotation, Feather.
- **Soften**: sliders Blur (0-32 px), Sharpen (0-2); note "Radius is measured in 1080p-relative pixels... Sharpen applies only without blur..."
- **Key**: sliders Key gain, Key offset, Node mix (%); checkbox Invert key; note about qualifier+window key.
- **Sizing**: sliders Pan, Tilt, Zoom, Rotation; checkboxes Flip horizontal, Flip vertical; note.
- **LUT & Looks** (LooksPalette.tsx:35): section "Node presets (GPU)": buttons Teal & Orange, Bleach Bypass, Warm Film, Cool Night, Matte black, Punchy (disabled if selected node not a colour node). Section "LUT (clip look)": select LUT (None, Kodak 2383 Print, Kodak Portra 400, Fuji 400H, Fuji 3513 Print, Cinestill 800T, Ilford HP5, Bleach Bypass, "Import .cube…" / "Custom: {name}", optgroup "Plugins" when plugin LUTs installed); buttons Import .cube (file picker .cube), Remove LUT (disabled when none); select "Look presets…" (grouped by category; 12 presets incl. Neutral Glow, Crisp Cinematic, Warm Lo-Fi, Gritty Bypass, Fuji 400H Soft, Cinestill Night, Commercial Clean, Cool Steel, Neon Dream, Mono Noir, film variants); button Reset look; LUT description note; sliders LUT intensity, Brightness, Contrast, Saturation (0-200%), Grain, Halation, Bloom, Vignette (0-100%); footer note that grain/halation/bloom/vignette not shown in the Color viewer.
- **AI Colorist** (LooksPalette.tsx:125): button **Analyze frame** (Gemini, `suggestColorGrade`; disabled while busy); busy text ("Analyzing colors…"); result: analysis paragraph + suggestion buttons (3 clip looks); empty: "AI analyzes the current frame and suggests three clip looks." Section "Match reference": **Upload Still** (image picker), **Match Look** (disabled without reference/while busy), note = filename or "A frame from a film or a favorite still."; section "Describe look": text input placeholder "e.g. cool, neon-lit night" + **Apply** (disabled when empty/busy). Frame missing -> toast "No frame is available." No credit label.

### Region: Scopes panel (color-pro/ScopesPanel.tsx)
- Head "Scopes – {Waveform|RGB Parade|Vectorscope|Histogram}"; canvas of graded frame scope (vectorscope has colour target labels). Empty canvas when no frame.

### Audio tab (GradingWorkspace.tsx:29-121, replaces grading layout inside `cp-audio`)
- Panel head "Smart audio analyzer" (BrainIcon). Segmented `toolbar-segmented`: **Timeline** (default) / **Upload**.
- Upload mode: dropzone button "Click to upload an edit" (video/*) -> shows filename.
- Primary button **Generate audio cues** (MagicWand; text "Analyzing…" while busy; disabled while busy). Errors via notify: "Timeline is empty." / "Please upload a video file first." / "Audio analysis failed." Uses first 3 visual-clip frames + script (Gemini, `analyzeAudioRequirements`). No credit label.
- Empty hint: "Suggests Suno music prompts, ElevenLabs voice-over scripts, and sound-effect placement with timecodes."
- Cue cards: timecode, type chip (music = accent, voiceover = success, else warm), title, reasoning, prompt block with **Copy** button ("Copy prompt"), voice settings line for voiceover.

### Mode dependence summary (POST)
- Page itself is Standard+Pro only (not in Simple). No other per-mode differences inside the page. Sidebar label stays "Color" in all modes.
- MCP: `mcp/modules/colorTools` + live commands `color.scopes.read`, `color.viewer.set`, `color.viewer.thumbnail` (not UI).

---

## ANALYSIS (Standard label "QC") — workspaces/AnalysisWorkspace.tsx

Props from App.tsx:9986. Root `studio-workspace analysis-tabs flex flex-col` (AnalysisWorkspace.tsx:1061). No page-level credit labels.

### Region: Tab strip (line 1062; role tablist "Analysis tools")
Tabs (tooltip = note): **Viewer reaction** ("How viewers will react (Quick Scan, Deep Analysis, audio, audience)", default), **Image to prompt** ("One generation prompt for each picture, as a table"), **Video master prompt** ("One structured prompt from a few frames of a video"), **Video breakdown** ("A shot list from the cuts of a video"). A tab stays mounted once opened (state kept while switching).

### Tab 1: Viewer reaction (ViewerReactionAnalysis, lines 50-1038) — 2 columns (w-1/2 each), whole page is drag-and-drop target (video/audio/.txt/.md)
**Left column**
- H2 gradient "Neurocinematics Analysis".
- No video: dashed dropzone, brain emoji, "Drag & Drop Video Here", "Optional: Drop a script file (.txt) alongside.", button/label **Select File** (video/*).
- With video: `<video controls>` player; info card: filename, "Duration: m:ss", "✓ Script Context Loaded" (when script text set); buttons **Quick Scan** (disabled while analyzing or Quick route unavailable; tooltip "Runs on {provider}" or reason), **Deep Analysis** (disabled while analyzing / Deep route not ready; Gemini only); note "Quick Scan uses sampled frames for speed. Deep Analysis uses the full video."; **Replace**, **Remove** (red) (disabled while analyzing).
- Card "Quick Scan Frames": range slider 4-12 (default 6) label "{n} frames"; note "Sampling is scene-change aware..."; checkbox **Auto Upgrade to Deep** (default ON; label adds " (needs Gemini)" and disables if no Gemini); checkbox **Focus Time Range** (disabled until duration known; default off) -> reveals "Start: m:ss / End: m:ss" + two range sliders + note "Applies to Quick Scan and Deep Analysis."
- Card "Analysis Models": three text inputs **Quick Scan** (placeholder gemini-3.1-flash-preview; locked and shows local model / "Claude Code" when routed there), **Deep Analysis** (gemini-3.1-pro-preview), **Audio Pass** (gemini-3.1-flash-preview); each followed by route line "Runs on {label}" or red "Not available yet"; explainer note (Quick Scan and Audience Fit can run local; Deep Analysis and Audio Pass need Gemini); optional warning line. Model ids persisted in localStorage `analysis_model_{quick,deep,audio}_v1`.
- Card "Context / Script": textarea (placeholder "Paste script or story context here to enhance analysis...", monospace).
**Right column**
- Route banner `analysis-note` (when any pass blocked): "No AI model is connected for Analysis yet." + "Add a Gemini API key in Settings ... or choose a local vision model in Local AI ... Nothing is sent until one is connected." — or "Some passes are not available with what is connected." + per-pass reasons.
- Card "Audio Quick Pass" ("Psychoacoustics review without video upload."): button **Analyze Audio** (green; text "Analyzing..." busy; disabled w/o file/busy/route), **Upload Audio**, filename (green) or "No audio selected", **Remove** when file selected.
- Card "Target Audience Fit": textarea (placeholder "Describe your target audience (e.g. Gen Z Gamers, Corporate Executives)...", 2 rows, bound to storyBible.targetAudience); button **Analyze Audience Fit** (full width; "Analyzing Fit..." busy; disabled unless script AND audience AND route ready); route line; inline error "Audience analysis error: ..."; result text box (scroll, max-h-60) saved to storyBible.audienceAnalysis.
- Results area (scroll): error boxes "Video analysis error: ..." / "Audio analysis error: ..."; cancellable banner "Upgrading to Deep Analysis in the background..." + **Cancel**; running banner with rotating message ("Simulating Mirror Neurons...", "Checking Event Segmentation boundaries...", "Measuring Cognitive Load...", "Analyzing Kuleshov Effect semantic links...", "Evaluating Psychoacoustics..."); full-screen spinner when running with no result.
- Result view: mode caption "Quick Scan (sampled frames)" / "Deep Analysis (full video)"; partial warning "Partial result. The model left out: ..."; cards "How This Analysis Works"; Audio card (overall, Psychoacoustics, Mix Notes, Emotional Arc, Issues, Suggestions, per-segment timestamp/observation/improvement); 5 feedback cards Neurocinematics, Kuleshov Effect, Cognitive Load, Sound Design, Deliberate Practice (grid 1/2/3 cols); "Scene Analysis" list: each scene card (click seeks video) = timestamp chip, scientific principle, description, Visual, Sound, Mirror Neurons, Event Segmentation, Kuleshov Effect, Cognitive Psychology, Psychoacoustics, Deliberate Practice, green "Recommendation:".
- Empty state: "Upload a video or audio to start analysis."

### Shared tool chrome (analysisTools/toolUi.tsx), used by tabs 2-4
- `ToolFrame`: gradient H2 title + intro paragraph; `GuardNotes` (rights notice + style notice, `analysis-note`); `RouteNote` ("Pictures are read by {label}." or reason, + **Open Settings** link when unavailable). Buttons: toolButton (outline), primaryButton (action), dangerButton (red). `StatusBadge` states queued / running (try n) / done / failed / stopped.
- Confirm dialog when a run exceeds 20 requests (guards.ts `confirmAboveRequests`), cost sentence via `describeCost` (count + who bills; no money figures).

### Tab 2: Image to prompt (ImageToPromptTool.tsx)
- Title "Image to prompt"; intro "Drop pictures or a folder and get one generation prompt for each, in a table you can copy, export as a CSV, or send to the Bulk queue to make new pictures or clips from."
- Dropzone: "Drop PNG, JPEG or WebP pictures, or a folder of them, here"; buttons **Choose pictures…**, **Choose a folder…** (disabled while loading/running); browser-only note; "Reading and checking the pictures…". Max 200 pictures/run.
- Notice banner (duplicates, overflow, skipped files).
- After rows exist: summary card: cost sentence ("Nothing is waiting to be read." when none); buttons **Read N picture(s)** / "Read N more" (primary; disabled when none/route not ready), **Retry failed (n)**, while running **Stop** ("Stopping after the pictures being read…"), **Export CSV (n)**, **Copy all**, **All to image queue**, **All to video queue**, **Clear**; counts line "N pictures: a done, b failed, c refused, d running, e waiting."
- Table columns: Picture (thumb), File (name + KB), Status (badge, "n tries"), Prompt (editable textarea when done; error text / "Reading…" / "Stopped before this picture." / "Waiting"), Actions (Copy, → Image queue, → Video queue, Retry, Remove).

### Tab 3: Video master prompt (VideoMasterPromptTool.tsx)
- Title "Video master prompt"; intro "Pick a video file from your computer. The tool takes a few frames at even intervals... (subject, setting, camera, lighting, style, pacing)".
- `VideoSourceBox` (shared): dashed box "Drop a video file here, or choose one", **Choose a video…**, hint "A local file only. Nothing is downloaded from a link."; with video: name, "{len} long, WxH, fps, MB. Read from your disk; nothing is uploaded except the frames you choose to send."; **Replace**, **Remove**; desktop-only warning "The video tools read a video file with ffmpeg, so they work in the desktop app only."; errors (>8 GB etc.).
- Controls (after video): range **Frames** 1-12 (default 5) with value and times "at m:ss, ..."; cost note; **Make the master prompt** (primary; disabled if route not ready) / **Stop**; phase text "Taking the frames…" / "Describing the frames…" / "Writing the prompt…".
- Frames grid (2 col): thumb, time, status badge, editable caption textarea or error, **Retry this frame**; **Merge the N described frame(s) into a prompt** (when not merged).
- Merge error box. Master prompt card: heading "Master prompt"; buttons **Copy by section**, **Copy as one paragraph**, **Send to the video queue**; 7 labelled editable fields Subject, Setting, Camera, Lighting, Style, Pacing, Avoid; named-person hint; "Make a look from this" with name input (placeholder "Name of the look") + **Make a look from this** (saves camera/lighting/style to Library of looks; notice text).

### Tab 4: Video breakdown (VideoBreakdownTool.tsx)
- Title "Video breakdown"; intro "Pick a video file from your computer and get its shot list... Export it as a CSV, or send the shots to a project."
- VideoSourceBox hint adds "Finding the cuts runs on your computer and is free."
- Controls: select **Cut finder** [Fewer cuts | Normal | More cuts]; **Find the cuts** / "Find the cuts again" / **Stop** + "Looking for cuts…". After cuts: checkbox "Ask the model to read each shot (size, angle, words on screen, a short description)"; cost note when checked; **Read the shots with the model** (primary; disabled when unchecked/running/route not ready) / **Stop**; **Retry the shots that failed**; "Reading the shots…".
- Error and notice banners. Results toolbar: **Export CSV**, **Download 5_Shots.md**, **Copy the shots file**, **Send to project** (primary; disabled w/o open project/while running; tooltip "Add these shots to the open project's Storyboard" / "Open a project first").
- Table columns: #, Start, End, Length, Shot size (select: "—"/"No camera shot"/"Failed"/"Not read (past the cap)" + shot size choices), Angle, On-screen text (input), Description (input + red "Not read: ..." on failure).

---

## AI_ASSISTANT (nav "AI Assistant") — components/AIAssistant.tsx (surface="workspace")

Wrapper `assistant-workspace h-full` in App.tsx:10009. Same component also renders as `surface="popup"` drawer (see Related overlays). Allowed in all 3 modes (only REVIEW-group page in Simple). Layout: `assistant-surface--workspace` flex row = Sidebar | Main(column: header, conversations bar, agent strip, coach, messages, composer).

### Region: Left sidebar `assistant-sidebar` (workspace surface only; showSidebar = surface==='workspace')
- Head: **+ New chat**; **Clean up missing projects** ("Checking…" busy; tooltip "Delete the chats of projects that were never saved or whose folder no longer exists"); search input placeholder "Search chats" (searches all projects).
- List grouped by project: row button (chevron ›/⌄ toggles collapse, default expanded), project name + detail, "Open" badge for current project, **×** delete all chats of project (confirm). Threads: button (active highlighted; disabled if project never saved - tooltip explains; click on other project's thread opens project), **×** delete chat. Empty: "No chats match."

### Region: Header `assistant-header`
- Magic-wand icon, H2 "AI Assistant", sub-line "Project: {name} · {thread title}".
- Backend selects: **Provider** (aria "AI provider"; optgroups "Local — on this computer" / "Cloud API"; unavailable entries suffixed " — not set up" and disabled; tooltip = provider hint) and **Model** (aria "AI model"; disabled if <2 options).
- Right actions: **Quick popup** (workspace surface only; opens drawer & returns), **Clear chat**; (popup surface: **Full view**, **Close**).

### Region: Conversations bar `assistant-conversations`
- Workspace surface: only buttons **New chat**, **Rename**, **Archive**, **Delete**, **Export** (search + conversation select appear only in popup surface: input "Search conversations", select "Current conversation").
- Collapsible `<details>` "Legacy shared chat · N messages" (only if legacy messages/draft exist, default collapsed): explanation, saved draft, last 3 messages, **Import into this project**.

### Region: Studio Agent strip (`agentControl` = StudioAgentStrip, components/StudioAgentStrip.tsx; showQuickActions=false here)
- Card header: status dot + "Studio Agent" + status chip (Idle / Planning / Needs approval / Working / Verifying / Verified / Needs review), mode chip (Agent mode / Manual only), "Assistant control active" chip, "Approvals: important decisions|every action", capability title, "Queue {status}", "Approved remaining run".
- Header actions (conditional): **Resume Agent / Retry Run / Resume Run**, **Approve Run / Approve** + **Reject** (when approval pending), **Take control**, **Stop run**.
- Body: toggle groups **Agent mode | Manual only** and **Important decisions | Every action** (aria-pressed); detail text; "Origin: {project} · {thread}"; "Current step: ..."; manual-control note; "Approval requested: ..."; approval scope note; snapshot summary; task queue card (title, result summary, "Next: ...", step rows with chips Queued/Running/Done/Blocked/Retry/Stopped).
- (Quick-action buttons Project Hub / Storyboard / Filming / Review Phase / Edit / Focus Clip exist in component but hidden here.)

### Region: Quick Start Guide ("coach") — collapsible, default OPEN (until first message auto-hides it; persisted in localStorage `assistant_coach_enabled_v1`)
- When open (max 42vh, scroll): title "Quick Start Guide", sub "Your AI assistant — ask anything or use the quick actions below.", **Hide Guide**.
  - Tip card: "Tip" + **New tip** + 5 rotating tips ("Tip: Use Space to play/pause, C to cut, T to trim, Del to delete." etc.).
  - Walkthrough card: "Walkthrough n/5"; step title+description (1 Create or open a project; 2 Import footage and audio; 3 Generate look development; 4 Build moodboard references; 5 Review and iterate); buttons **Back** (disabled at 1), **Next** (disabled at 5), step action (Open Project Hub / Open Import / Open Image Gen / Open Moodboard / Open Review), **Restart**.
  - Assistant Memory card: text + `/remember ...`, `/clear-memory` hint, textarea (placeholder "Example: Keep answers short. Always propose executable steps first."), **Save Memory**, "Feedback: n helpful / n needs work".
  - "Go to" chips (11): 🎬 My Project, 🖼️ Make Image, 🎥 Make Video, 🗂️ Moodboard, ⚙️ Settings, ✅ Check Setup, 🔑 Get Gemini Key, 🔑 FAL Key, 🔑 Replicate Key, 🔑 Sonauto Key, 🌅 Get Lighting Ideas.
  - "Ask AI" chips (5): 🗺️ How do I start?, ➡️ What's next?, 💡 Give me inspiration, 🔑 Help me set up AI keys, 🧠 Personalize the assistant.
- When hidden: strip "Guide is hidden." + **Enable**.

### Region: Messages `assistant-messages` (aria-live polite; scroll position stored per thread)
- Empty state: none (blank area; coach guide fills the gap).
- User bubble (right, action colour) / model bubble (left). Tool-call turn shows "Performing action: {tool}...". Attachment file chips; "Sources:" list of grounding links; model replies have **Helpful** / **Improve** rating buttons.
- Permission card (local agent): "{agent} asks for permission" + tool title + option buttons (allow = primary, others outline).
- Loading: "{agent activity | '{Agent} is thinking…'}" + **Stop** (agent backends only).

### Region: Composer `assistant-composer`
- Mode pills: **💬 Chat** (default), **🔍 Search**, **🧠 Deep Think** (per-thread).
- Attachment preview: image thumbnail with × ; document chips (name, size, "· first part" if clipped, ×); "Reading file…"; notice line.
- Row: **Attach a file** (upload icon; tooltip "Attach an image or a document (PDF, Word, Markdown, text, spreadsheet)", multiple), textarea (placeholder "Ask anything — e.g. 'Make me a cinematic image of a sunset'", 2 rows, Enter sends, Shift+Enter newline), **Send** (disabled while loading).

### Related overlays (not on this page, but part of the AI group)
- Floating dock `FloatingActionButton` (shown on every page except AI_ASSISTANT): trigger "AI Tools / Assistant and live" (aria "Open/Close AI tools"); menu items **Ask AI** ("Text assistant") and **Live** ("Voice session"; hidden in Simple mode).
- Quick popup drawer (`assistant-drawer`, max-w-md, right side, role dialog "AI Assistant quick popup", backdrop click closes): AIAssistant surface="popup" with Full view / Close.
- `LiveConversation` modal (components/LiveConversation.tsx:~172): header "Live Director Mode" + ×; transcript lines ("You: ..." accent, "AI: ..."), running-tool pill "Running Action: {tool}"; error text; big button **Start Director Mode** (green) / **Stop Director Mode** (red, pulsing dot); hint 'Try saying: "Split this clip", "Mute music", or "Zoom in".' Requires Gemini live key; voice "Zephyr".

---

## REVIEW (nav "Director") — workspaces/ReviewWorkspace.tsx

Visible only to Director-role profile, Standard + Pro (not Simple). Root `studio-workspace review-workspace h-full overflow-y-auto`, single scrolling column of `app-card` sections. No credit use (doc says "Reviewing does not use credits").

### Header
- Kicker "Director Page"; H1 = project name or "Director Review"; right text "Signed in as {profile name | Unknown}".

### Asset filter row
- Label "Assets"; three pill toggles **Images**, **Videos**, **Sketches** (all default ON; tint accent/success/warn when on). Filters asset thumbnails in sections 1 and 3 (and Video Review player visibility via Videos).

### Section 1: Concept Review
- H2 "Concept Review", sub "Score the core concept and give improvement notes."; **Score** number input (1-10, default 7).
- Left card "Summary": logline or "No logline yet."; "Style: ...", "Audience: ..." when set. Right: textarea (4 rows) placeholder "Concept improvements, changes, or guidance."
- Asset grid (poster + references with images; 1/2/3 cols) when any visible.

### Section 2: Character Change Requests
- H2 "Character Change Requests" (also used for environment/product/brand), sub "Mark characters for redo/replace/remove and auto-flag all shots containing them."
- Form grid (140px / 1fr / 140px / 1fr / 120px): select type [character | environment | product | brand]; text input "Target name" with datalist suggestions (characters from bible/refs/shots; environments; products/props); select action [redo | replace | remove]; input "Reason / direction"; button **Add** (no-op if target empty; clears fields after).
- List (empty = nothing shown): row "{type} · {target} · {action} · {note}" + "Affects shots: 1, 2" + red **Remove**.

### Section 3: Storyboard Review
- H2 "Storyboard Review", sub "Rate each shot and leave targeted improvements."; right "{n} shots".
- Empty: "No storyboard shots yet."
- Per-shot card: "Shot N" + amber badge "Locked by {name}" (collaborative lock), description/prompt, warm chips "{action} {target}" for matching change requests, red "Missing: {kinds}"; **Score** (1-10, default 7); textarea (3 rows) placeholder "Shot improvements or change requests."; asset grid (Image, Sketch, Start Frame, End Frame, Video, Motion Ref, OpenPose Src, OpenPose Ref, and "Markup · {label}" items), filtered by asset toggles.
- Asset card: uppercase label, **Annotate** link (only image/sketch/start/end frame), "Markup attached" tag, 36-high thumbnail/video (click -> preview modal; video has controls).

### Section 4: Video Review
- H2 "Video Review", sub "Rate each video output and list improvements."; right "{n} videos".
- Empty: "No videos available yet."
- Per video: name, "{source} · {duration}s", **Score**, textarea "Video improvements or change requests.", inline `<video controls>` (only when Videos toggle ON and url).

### Section 5: Artist Naming Convention
- H2; token list `{project} {type} {name} {scene} {shot} {user} {date:YYYYMMDD} {version}`; input placeholder `{project}_{type}_{date:YYYYMMDD}_v{version}`; button **Save template**; "Preview: ..." rendered example.

### Modals
- **Preview modal** (fixed overlay, click outside closes): asset label, **Close**, image (contain) or autoplay video.
- **AnnotationModal** (components/AnnotationModal.tsx): full-screen; canvas left; right panel 288px: kicker "Director Markup", **Close**, title "Shot N · {asset}"; Tools grid (2 col): Freehand, Box, Circle, Arrow, Text (default Freehand); Color swatches (#f87171, #fbbf24, #22c55e, #38bdf8, #ffffff; default first); Stroke range 2-14; when Text: input placeholder "Annotation text" + "Text Size" range 12-48; buttons **Reset Markup**, **Save Markup**; note "Markups are saved as assets for the artist and attached to this shot."

---

## REQUESTS (nav "Requests") — workspaces/RequestsWorkspace.tsx

Visible only to non-director (artist) profiles, Standard + Pro. Root `studio-workspace requests-workspace h-full overflow-y-auto`.

### Header
- Kicker "Requests"; H1 "Artist Requests"; right buttons **Export JSON** (downloads `director-requests-{ts}.json`), **Export PDF** (print HTML report). Neither is disabled when empty.

### Body
- Empty: "No requests yet."
- Per request card (`app-card`): title `"{type} · {target} · {action}"`, optional note, right "Shots: 1, 2".
  - Tasks list: empty "No tasks generated yet."; row = "Shot N" + red "Missing: {kinds}" + select status [open | in progress | done].
- Also: the cross-page artist banner "Director requests" (see Global) shows request chips on every page.
- No modals, tabs, or collapsibles.
# UI inventory F: EXPORT + HELP group (Guide, Changelog, MCP, Design system)

Sidebar placement (src/config/workspaceNav.ts:137-155): group `DELIVERY` "Deliver" (desc "Render and deliver") holds EXPORT ("Export", "Choose format and render"). Group `HELP` "Help" (desc "Guide, version history, agent connection and design system") holds GUIDE, CHANGELOG, MCP, DESIGN_SYSTEM.
Mode rules (src/config/uiModes.ts): EXPORT, GUIDE, CHANGELOG, MCP are in all three modes (Simple=beginner, Standard=advanced, Pro). DESIGN_SYSTEM is in the **pro** list only. Simple renames EXPORT to **"Download"** (BEGINNER_LABELS); group label DELIVERY = "Finish" (Simple) / "Ship" (Standard) / "Deliver" (Pro). Page content itself has NO mode-dependent parts (no uiMode use in export-pro, ExportWorkspace, GuideWorkspace); only nav label/visibility changes.
Page guides: docs/pages/PAGE_EXPORT.md, PAGE_GUIDE.md, PAGE_CHANGELOG.md, PAGE_MCP.md, PAGE_DESIGN_SYSTEM.md.

---
## EXPORT (src/workspaces/ExportWorkspace.tsx; views in src/workspaces/export-pro/)
Root `div.xp-root` (data-automation-id `export.page`, data-view = premiere|davinci), own CSS `export-pro/exportPro.css` (xp-* classes, NOT app-page-scroll). Keyboard (root onKeyDown, ignored inside input/textarea/select): Space play/pause, I mark In, O mark Out, Left/Right step 1 frame, Home/End seek 0/end. State is a global store (exportStore.ts); defaults exportState.ts:57-63.

### Top bar (ExportWorkspace.tsx:660-671)
- Title "Export".
- Meta line: `{timelineName} · {N} Clips · {output file name}` + ` · rendering (NN %)` if running, or ` · N waiting` if pending. timelineName = project folder name or "Sequence 01".
- Spacer, then segmented control "View": **Premiere** (default) | **DaVinci** (aria-pressed; ids export.view.premiere / export.view.davinci).

### Layout A: "Premiere" (default) (PremiereExportView.tsx): 3 panels + bottom bar
#### A1. Panel "Destinations" (left; :77-104)
- Group label "File". Listbox of 5 rows (icon, name, sub-line, on/off Switch labelled "Export {name}"); click row = select, switch = include in Export. Default selected: Media file; default enabled: only Media file.
  | Row (DESTINATION_LABELS) | Sub-line | Default enabled |
  |---|---|---|
  | Media file | preset label or "Custom" | on |
  | Project file / interchange | selected formats upper-cased ("FCPXML, OTIO") or "No format selected" | off |
  | Still image | file name (sequence-01.png) | off |
  | Image sequence | stem/stem_00000.png | off |
  | Audio only | file name (.wav default) | off |
- Note (always): "Social and cloud uploads are not available because no service integration is configured. Enabled destinations are rendered in sequence when you choose Export."
#### A2. Panel "Settings" + small label of selected destination (:107-182)
Accordion `Section`s (chevron head, optional right-aligned summary text; collapsed state stored per `{kind}.{id}`). All sections default OPEN (state.collapsed = {}).
1. **File name and location** (summary = output file name), all destinations.
   - Field "File name": text input (hint "Output: `name.ext`").
   - Field "Location": path text (default "Project folder / exports", ellipsis) + button "Change…" (folder picker; disabled without desktop app) + icon button "Reset to project folder" (only when a custom folder is set). Browser hint: "In the browser, files are saved to the Downloads folder."
2. Media file only:
   - **Preset** (summary preset label/"Custom"): Select "Preset" = 12 presets + "Custom" (Presets table); hint = preset description, or "Custom settings — changing any option below detaches the preset."
   - **Format** (summary WebM/QuickTime/MP4/MOV): Select "Format" (MP4 | QuickTime (MOV); disabled with only "WebM (Browser)" in browser engine; locked to MOV for ProRes); Select "Render engine": "FFmpeg (high quality)" | "Fast (browser)" (hint switches: "FFmpeg renders from the original sources." / "Real-time preview-canvas capture without audio or baked GPU effects.").
   - **Video** (summary e.g. "1920 × 1080 · 30 fps · H264 8-bit"): Video fields table.
   - **Audio** (summary "AAC · 48 kHz" or "Off"): Audio fields.
   - **Multiplexer** (no summary): read-only "Multiplexer" = MP4/MOV/WebM; "Stream compatibility" = "Standard (Fast Start, moov first)" (MP4) else "Standard".
3. Interchange only: **Formats and compatibility** (Interchange fields).
4. Still only: **Still image**: Image format select; "Frame" read-only timecode of preview playhead (hint "Preview playhead position; scrub in the preview."); Frame size (W x H, 16-8192); Scale (Fit | Fill | Stretch).
5. Sequence only: **Image sequence**: Image format select; "Frames" read-only "N frames in range" (hint "Separate subfolder, numbered from 00000."); Frame size; Scale; **Framerate** select (24, 25, 30, 48, 50, 60 fps).
6. Audio only: **Audio** section (Audio-only fields).
7. Media/Still/Sequence: **Effects** (summary "Image, Timecode, Name, LUT" or "None"): Effects fields.
8. Media/Audio: **Metadata** (summary = title): Title (text), Author (text), Comment (textarea).
9. Not Interchange: **General**: two permanently disabled checkboxes "Use previews" (reason "The app always renders from original sources.") and "Use proxies" ("Proxies are for playback only; export uses original sources.").
#### A3. Panel "Preview" + small label timelineName (:185-230)
- **Viewer** (shared ExportViewer, below).
- Range block (2x2 grid): Select "Range": "Entire sequence" | "Work area (not available)" (disabled option) | "Sequence In/Out" | "Custom"; Select "Scaling": Fit | Fill | Stretch (disabled in browser engine); timecode inputs "In" / "Out" (disabled when range = Entire sequence; commit on blur/Enter).
- Summary list (export.summary): Source (`W × H` or "unknown"), Output (e.g. `1920 × 1080 · 30 fps · H264 8-bit`; audio-only `PCM_S24LE · 48 kHz · Stereo`; browser `... · WebM`), Duration (timecode; "1 frame" for still), **Estimated file size** (large text; null for interchange), and when >1 destination enabled "All destinations (N)" total.
- Preflight list (only with warnings): amber note "Preflight (N):" max 4 bullets + "… N weitere" (German, untranslated, ExportViewShared.tsx:107).
#### A4. Bottom bar (:234-255)
- Left: queue chips (last 8 jobs: icon, file name, status "Waiting/NN %/Finished/Error/Cancelled", progress bar) or text "Queue is empty."
- Status message (info or error tone), e.g. "Finished: {path}".
- **Cancel** (danger, Square icon): only while a job runs.
- **Add to queue** (ListPlus): disabled if no destination enabled; title "Add enabled destinations to the queue".
- **Render queue (N)**: only when pending jobs exist and nothing running.
- **Export** (primary, Upload icon): disabled when running, no destination enabled ("No destination enabled."), or exportBlockReason: "The timeline is empty." / "FFmpeg export is available only in the desktop app. In the browser, use Fast (Browser), a PNG still, or interchange files." / "Save the project in a folder first." (interchange-only exports never blocked). Reason shown as tooltip. Credit cost: none (local FFmpeg/browser render).

### Layout B: "DaVinci" (DavinciDeliverView.tsx): 3 columns + timeline strip
#### B1. Panel "Render settings" + label of active tile (:82-129)
- **Preset tiles** (group "Render presets", 13 toggle buttons, tooltip = preset description): Custom, YouTube 1080p, YouTube 4K, ProRes Master, ProRes 4444, H.264 Master, H.265 Master, Portrait 9:16, Draft 720p, Fast (Browser), Audio only, Image sequence, Still image. Click sets render kind + applies preset ("Custom" sets engine to FFmpeg).
- **Tabs** (role tablist): Video | Audio | File (default Video).
  - Video tab: media = Section "Export video" (Format fields + Video fields) + Section "Overlays & output LUT" (Effects); still = "Still image" (Still fields, Frame size/Scale, Effects); sequence = "Image sequence" (Sequence fields, Frame size/Scale/Framerate, Effects); audio = note "Audio only: no video stream. Use the Audio settings."
  - Audio tab: media = "Export audio" (Audio fields); audio = "Audio only"; still/sequence = note "Image outputs do not contain audio."
  - File tab: "File" (file name + location), "Metadata" (media/audio only), "Advanced" (General: the two disabled checkboxes).
  - All Sections here always open (no chevron).
- Preflight list (if any).
- Foot: `{file name} · estimated {size}`; button **Add to render queue** (primary).
#### B2. Panel Viewer: header `{timelineName}` + playhead timecode; shared ExportViewer.
#### B3. Panel "Render queue" + "N jobs" (:138-161)
- Empty: "No jobs. Select a preset on the left and choose Add to Render Queue."
- Full job cards (Queue job card).
- Foot: status message; overall progress bar while running; **Remove completed** (disabled if no done/error/cancelled), **Render all** (primary; disabled if 0 pending; tooltip = block reason) which turns into **Stop** (danger) while running.
#### B4. Timeline strip (bottom, :164-197)
- Segmented "Render range": **Entire timeline** | **In/Out range**.
- Mini ruler (click to seek) with clip blocks (3 lanes, audio tinted), range highlight, playhead.
- "In" and "Out" timecode inputs (disabled when Entire timeline) + "Duration {tc}".

### Shared: Viewer (ExportViewer.tsx)
- Stage: PreviewPlayer canvas fitted to output aspect; burn-in previews for timecode and name overlays; red "REC" badge during browser recording.
- Empty state: "The timeline is empty — add clips on the Edit page, then export here."
- Transport row: current timecode; icon buttons Go to start (Home), Previous frame (Left), Play/Pause (Space; disabled while recording), Next frame (Right), Go to end (End); scrub slider (aria "Preview position") with range band + In/Out marks + playhead; total duration; small buttons **In** (I), **Out** (O), **×** Clear In/Out (disabled when no marks).

### Shared: Queue job card (ExportViewShared.tsx JobRow)
- Compact chip (Premiere bottom bar) or full card (DaVinci): icon, `{timeline} · {file}`, status pill (Waiting | Running | Finished | Error | Cancelled), preset label + in/out timecodes, progress bar, detail text, `→ output path`.
- Actions: **Rendern** (German label; render this job; disabled while another job runs or when block reason applies; tooltip block reason or "Render this job"), icon **Reset** (retry; for error/cancelled/done), **Folder** (open output folder; desktop + non-interchange only), icon **Delete job** (disabled while running).

### Field tables (ExportFields.tsx)
**Video fields** (media; several hidden in browser "Fast" engine):
| Label | Control / options | Condition |
|---|---|---|
| Codec | H.264 / HEVC (H.265) / Apple ProRes; browser: "VP9/VP8 (Browser)" disabled | |
| ProRes Variant | ProRes 422 Proxy / 422 LT / 422 / 422 HQ / 4444 (4444 hint: CPU encoder prores_ks) | codec = ProRes |
| Frame size | W x H numbers (16-8192); hint "Source: W × H · fps" | |
| Scale | Fit (black bars) / Fill (crop) / Stretch (distort); disabled in browser | |
| **Framerate** (frame rate select) | 23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60 fps (current value appended if custom); default 30 | always |
| Field order | Progressive only (Upper/Lower first listed disabled "unsupported"; tooltip "The render pipeline produces progressive frames only.") | |
| Profile | H.264: baseline, main, high, high10; HEVC: main, main10, main12 | FFmpeg, not ProRes |
| Level | 3.1, 4.0, 4.1, 4.2, 5.0, 5.1, 5.2 | H.264 only |
| Color depth | H.264: 8-bit / 10-bit (CPU x264); HEVC: 8 / 10 (Main10) / 12-bit (CPU x265); ProRes fixed 10-bit disabled | FFmpeg |
| Bitrate mode | VBR, single pass / CBR (constant) | FFmpeg, not ProRes |
| Target bitrate | number Mbit/s (0.5-800) | not ProRes |
| Maximum bitrate | number Mbit/s | FFmpeg + VBR + not ProRes |
| Bitrate | static "ProRes is quality-based and does not use a target bitrate." | ProRes |
| Color tags | Match source / Rec. 709 SDR / Rec. 2020 HLG / Rec. 2020 PQ | FFmpeg |
| Hardware encoder | Automatic / Apple VideoToolbox / NVIDIA NVENC / CPU only | FFmpeg |

Frame rate also appears as "Framerate" in FrameFields (Sequence only: 24, 25, 30, 48, 50, 60 fps) and in Premiere preview summary line.

**Audio fields** (media; whole group off in browser): checkbox "Export audio" (disabled in browser, reason "Browser capture records video only."); when on: Audio codec (MP4: AAC, MP3; MOV: AAC, Uncompressed (PCM 24-bit), Uncompressed (PCM 16-bit)), Sample rate (44.1 / 48 / 96 kHz), Channels (Stereo / Mono), Bitrate (128/192/256/320 kbit/s, lossy only), Loudness target (Off (keep the mix as it is) / -14 LUFS (YouTube, Spotify) / -16 LUFS (podcast, Apple) / -23 LUFS (EBU R128 broadcast) / -24 LUFS (ATSC A/85)), checkboxes "Limit peaks (stops loud clips from clipping)" and "Audio from Mixer (Sound Mixdown)", hint paragraph about the Sound page mixdown.
**Audio-only fields**: Audio format (Uncompressed PCM 24-bit, PCM 16-bit, AAC, MP3, FLAC (lossless)); Sample rate; Channels; Bitrate (lossy only); checkbox "Audio from Mixer (Sound Mixdown)". Defaults: PCM 24-bit, 48 kHz, Stereo.
**Still / Sequence image format**: PNG (8-bit RGB), OpenEXR (32-bit float), TIFF (16-bit RGB), DPX (16-bit RGB). In browser (no FFmpeg) only PNG works (error "EXR, TIFF, and DPX are only available in the desktop app (FFmpeg).").
**Interchange fields**: 10 checkboxes (default FCPXML + OTIO on): FCPXML 1.10 (Final Cut Pro, Resolve); Premiere / Final Cut 7 XML (xmeml); OpenTimelineIO; EDL (CMX 3600 cut list); Subtitles (SRT); Subtitles (WebVTT); Nuke script; Natron Python script; VFX handoff manifest; OCIO / ACES manifest. Then "VFX handles" (0-240 frames, default 8), "OCIO configuration" select (OPEN_COLOR_IO_CONFIG_OPTIONS; default ACES 2.0 Studio; includes Custom), "OCIO path" text (only when Custom; placeholder /show/config/aces/config.ocio), hint "Interchange files download directly without rendering. FCPXML supports Final Cut Pro/Resolve, not Premiere Pro. ...". Files land in `<project>/exports/interchange` (Save-as fallback with no folder or in browser).
**Effects fields** (all except Brand kit/Captions-picker disabled with reason "Available only with the FFmpeg engine." in browser):
- Checkbox "Brand kit: logos, opening and closing clips (chosen in Concept → Brand Kit)" (default on)
- Checkbox "Image overlay": when on, "Image file" (text, placeholder "Absolute path to PNG/JPG" + "File…" button), "Position" (Top left / Top center / Top right / Center / Bottom left / Bottom center / Bottom right), "Size / opacity" (% width, %)
- Checkbox "Timecode overlay": "Position / size" (position select + % 1-20)
- Checkbox "Name overlay": "Text" (placeholder = file name), "Position / size"
- Checkbox "Apply output LUT": "LUT file" (placeholder "Absolute path to the .cube file", "File…" button; hint "Supported: .cube, .3dl, .dat, .m3d, .csp" on wrong extension)
- "Captions" select: "None (plain text lines)" + 36 caption styles (CAPTION_STYLES); hint varies with subtitle-clip count; collapsed `<details>` "Choose or change the caption look" (closed) holding CaptionStylePicker (visual picker with overrides, bundled fonts); hidden in browser
- "Style transfer" select: None / Brushstroke / Anime / Watercolor / Comic ink / Noir; "Intensity" % (0-100, default 70) when not None
- Permanently disabled checkboxes (EFFECT_CAPABILITIES): "HDR-to-SDR conversion" (reason "No tonemapping in the render path – set color tags under "Video"."), "Burn in subtitles" (reason "Text clips are not yet rendered in the HQ export.")

### Presets (DELIVERY_PRESETS, deliveryModel.ts:168-240): Select label | DaVinci tile | detail
| Select label | Tile | Detail |
|---|---|---|
| High Quality 1080p (H.264) (DEFAULT) | H.264 Master | 1920x1080 VBR 20 Mbit/s, AAC 320 |
| Match Source — High Bitrate | Source (high), not shown as a tile | H.264 at source res, VBR 40 Mbps |
| Apple ProRes 422 HQ | ProRes Master | MOV, PCM 24-bit |
| Apple ProRes 4444 | ProRes 4444 | CPU encoder |
| H.265 10-bit | H.265 Master | Main10, VBR 25 Mbps |
| YouTube 1080p Full HD | YouTube 1080p | 16 Mbit/s |
| YouTube 2160p 4K UHD | YouTube 4K | 3840x2160, 45 Mbit/s |
| Instagram 9:16 (1080×1920) | Portrait 9:16 | Fill, 10 Mbps |
| Draft 720p | Draft 720p | 1280x720, 5 Mbit/s |
| Fast (Browser, WebM) | Fast (Browser) | real-time WebM canvas capture, no audio |
| Audio only (WAV 24-bit) | Audio only | kind = audio |
| Image sequence (PNG) | Image sequence | kind = sequence |
Plus "Custom". Defaults (DEFAULT_DELIVERY_SETTINGS): file name `sequence-01` (reset to project title per project), H.264 MP4 1920x1080 30 fps VBR 20/24 Mbit/s, High@4.2, 8-bit, Rec.709, GPU auto, AAC 48 kHz stereo 320 kbit/s, limiter on, brand kit on, range Entire sequence.

### States / empty / errors
- Empty timeline: viewer message above; Export disabled ("The timeline is empty.").
- Browser (no Electron): Change…/File… buttons disabled; FFmpeg destinations blocked; only Fast (WebM download), PNG still, interchange allowed.
- Message bar texts: "Finished: {path}", "Export cancelled.", errors ("Save the project in a folder before exporting.", "This browser cannot record WebM. Use FFmpeg export in the desktop app.", "The timeline is empty.").
- No modals on this page. Progress also reported to the global task center (kind export).
- No credit cost anywhere (local render).
- MCP live commands (export.queue.renderAll/renderJob/cancel, export.preview.seek): no UI.

### Publish panels (NOT on the Export page)
PublishPanel / PublishPlanPanel / PublishingView / PublishingAccountsSection are not rendered by ExportWorkspace. Where they live:
- `PublishPanel` ("Publish details", src/components/PublishPanel.tsx): Project Hub Marketing phase (MarketingPhase.tsx:440). Intro "Title, description, tags, thumbnail text, pinned comment and upload settings...". Button "Copy everything" (disabled if no description and no titles); radio list "Title options" (when titles exist) + reason text; each field has a "Copy" button: "Title to upload" (warn >100 chars), "Description" (14 rows), button "Rebuild chapter times from the scenes" (disabled w/o chapters; tooltip "Needs chapters on the Scene Wall and shots with scene numbers"; note "No chapters found on the Scene Wall."), "Tags (comma separated)" (warn >500 chars), "Thumbnail text", "Thumbnail prompt", "Pinned comment"; "Upload settings" key/value grid (empty: "None yet. Import the YouTube metadata file to fill these in."); "Still to decide by hand" list.
- `PublishingView` (src/components/PublishingView.tsx): Project Hub "Publishing" tab (ProjectHubWorkspace.tsx:12540). Cards: PublishPlanPanel (only when setStoryBible passed); "Publishing: YouTube" card (buttons "Edit in Marketing", "Copy all"; rows each with "Copy"; "To decide by hand"; empty text "Nothing here yet. Make the YouTube extra (or an extra of your own) in step 6 of the Script Generator and import the run in step 7, or type the YouTube details on the Marketing tab."); one `<details open>` "Publishing: {extra name}" per Script Generator extra with "Copy all" and "Remove" (confirm dialog "Remove "{name}" from this project's Publishing tab? ..." confirm label Remove, danger) and per-row "Copy". Nothing is posted from here.
- `PublishPlanPanel` ("Platforms and schedule", src/components/PublishPlanPanel.tsx): per platform profile: checkbox "Post to {name}", datetime-local "{name} time", button "Choose video"/"Choose another video" (desktop only; else notice "Choosing a video needs the desktop app."), checklist chips (tooltip = reason), button "Export package"/"Export again"/"Writing…" (disabled without project path, video or write permission), toggle "Mark uploaded"/"Not uploaded yet". Empty: "No description yet. Write it on the Marketing step, then export."
- `PublishingAccountsSection`: inside the API key / settings modal (ApiKeyModal.tsx:840, section 'publishing'). Not part of Export or Help pages.

---
## GUIDE (src/workspaces/GuideWorkspace.tsx; css `guide-*`)
Wrapper `app-page-scroll` > `section.guide-page`. Two-column layout (nav + main). No modals. Not mode-dependent.

### G1. Header (`guide-head`)
- H2 "Guide"; note "How a script package is written, how the app reads it, and what changed in this version."
- Search input (type=search, aria "Search the guide", placeholder "Search the guide (for example leaveOut, CARD, replaceShots)"). Any text switches main area to search results.
### G2. Live-update banner (`guide-update`, role status): only if a newer published bundle was fetched (one fetch on open, 8 s timeout, URL from GUIDE_BUNDLE_URL or localStorage `guide_bundle_url_override`)
- "A newer guide was published {date} (version X)." + button "Show the newer guide"; when active: "Showing the guide published {date} (version X)." + button "Show the guide built into this version".
- Offline note: "Could not reach the published guide. Showing the guide built into this version."
### G3. Left nav (`nav.guide-nav`, aria "Guide pages"): groups in order; item buttons (active = is-active, not while searching; tooltip = doc summary)
1. **Writing a package** (blurb "For whoever writes the script, bible and shots: what to write and how the app reads it."): docs: Production Bible format, Shot (scene) template, Bible template, Script format rules; plus fixed item **Preset ids for shots**.
2. **Using the app** (blurb "For whoever runs the editor: how a package becomes pictures and clips."): How an import works, From package to film.
3. **Tutorials** (blurb "Step by step, with what you should see at the end."): Tutorial 1: Write and import a package; Tutorial 2: Make a picture and fix a bad one; Tutorial 3: Check frames and the review. Empty-group text "Coming in the next update."
4. **Pages: {nav group name}**: one group per sidebar group (WORKSPACE_NAV_GROUPS), listing only pages that have a docs/pages/PAGE_*.md guide (section `pages`); button label = sidebar item name (~48 pages).
5. **Reference**: collapsible `<details>` (open only while a Reference doc/Timeline is showing; else closed); summary "Reference" + badge "sync needed" when stale; note "One page per app area, built from the source by the guide sync."; dev builds only: SyncControls (button "Run guide sync" / "Syncing…", badge "Out of date", status message); item **Timeline** (+ red badge "failed" if latest attempt failed); then generated reference docs (37 area pages "Project work" ... "Deliver: Export", "Reference index", "Master field reference"; empty "Not generated yet. Run npm run docs:build."). Group hidden when no reference docs and sync unavailable.
6. **This version**: item **What is new** + count badge of releases newer than last visit (localStorage `guide_last_seen_version_v1`, updated on open).
### G4. Main area (`main.guide-main`): one of
- **Doc view** (default = first doc): markdown via ReactMarkdown; headings get anchor ids `{docId}--{slug}`; tables as `guide-table` in scroll wrapper; embedded diagram blocks. Fallback: "This page is not in this version of the guide."
- **Search results**: H2 "Search: {query}"; hit buttons (bold heading, "in {doc title}", snippet) jump to doc + heading; empty "Nothing in the guide matches every word. Try fewer words."
- **Preset ids for shots**: H2, note about being built from the app; one `<details guide-preset>` per field (closed): summary = title + `field` code + "N ids"; inside: note, table "Label in the app" | "Write this", button **Copy table** (-> "Copied" 1.4 s). Dynamic (guidePresetTables()).
- **What is new**: H2 "What is new"; note "Taken from the release notes of this build. Newest first."; first 8 releases (`guide-release`): H3 `{version} {date}` + badge "New since your last visit"; H4 group + bullets; button "Show older releases" (+8 per click).
- **Timeline** (guide-sync history): H2 "Timeline"; note + "The Guide shows the sync of {time}." or "No sync has run yet."; alert "The latest attempt failed. The Guide still shows the last good version."; empty "Nothing recorded yet. Run `npm run docs:build`, or use Run guide sync in a development build."; entries newest first: badge Succeeded/Failed, time, "version X · trigger · commit", description, button "View snapshot"/"Hide snapshot" (ok entries with files) expands: `<details>` "Sync report" (pre), note, file list each with **Before** / **After** buttons, then H3 "Before|After: {file}" with pre text, "Loading…", or "This file did not exist before this sync." / "This build does not carry that copy."
### G5. Diagrams (src/components/GuideDiagrams.tsx, 45 lines)
- Registry GUIDE_DIAGRAMS has one entry `import-flow` -> ImportFlowDiagram: inline SVG figure (viewBox 760x230), 7 step boxes: "1. Pick a folder" (Script → Import → Script package folder…), "2. The app reads it", "3. Preview" (accent), "4. You decide" (Cancel: nothing changes / Import), "5. The project is updated" (accent), "Kept" (Pictures and clips made; Old script (as a revision)); text "Nothing is generated and no credits are spent."; figcaption "The import never makes pictures or clips; it only fills in the project." Uses theme vars --app-panel-rgb, --app-accent-rgb, --shell-hairline. Embedded in a markdown doc via a diagram block.
### G6. DocsSupportChat (src/components/DocsSupportChat.tsx): NOT part of the Guide workspace
Rendered only on the separate public docs page (src/docs.tsx:161, `section#docs-assistant`, docs-chat-* styles), not in the app sidebar. Contents: H2 "Docs Support Chat", sub "Notebook-style support chat with software and documentation context."; settings column: label "Gemini API Key (optional override)" (password input, placeholder "AIza..." or "Override default key (optional)", stored in localStorage `docs_support_gemini_api_key`), status text (env key present / "No environment key detected. Add a key below to enable full chat responses."), quick-question chips (QUICK_QUESTIONS in src/docs/docSupportData.ts, ~10+, e.g. "How should I run a project from Script to Marketing step by step?"); chat panel (aria-live): welcome message "Hi, I can answer AI Video Production Editor documentation and workflow questions...", role labels "You"/"Docs Support", "Sources: ..." per answer, loading "Thinking with documentation context...", composer textarea (3 rows, placeholder "Ask about setup, workflows, errors, or feature usage...") + submit "Ask Docs Support" (disabled while loading/empty), error box, footnote "Context used in this chat: ...". No key = keyword-matched doc notes with a "No Gemini API key detected" message. Calls Gemini (VITE_GEMINI_MODEL, default gemini-3.1-flash-preview); cost = user's Gemini quota, no app credits.
Note: working tree has uncommitted Guide changes on branch claude/guide-sync (guide sync, Reference group, Timeline); this inventory reads the working tree.

---
## CHANGELOG (src/workspaces/ChangelogWorkspace.tsx)
Wrapper `app-page-scroll` > `section.app-page`. Reads GUIDE_CHANGELOG (CHANGELOG.md at build time).
- Header: H2 "Changelog"; note "Version history of the app. You are on version {APP_VERSION}. {N} releases recorded."; search input (aria "Search the changelog", placeholder "Search releases (for example voice, export, 3.2.1)"; all words must match).
- Filter chips (`app-filter-row`, group "Kind of change", aria-pressed): All (default), Added, Changed, Fixed, Removed, Other.
- Empty: "No release matches. Try fewer words."
- Release cards (`article.app-card.guide-doc`, newest first, 15 per page): H3 `{version} {date}` + badge "This version" on current; per group H4 (Added/Changed/Fixed...) + bullet list (inline markdown).
- Footer button (secondary) "Show older releases ({n} more)" (+15). Dynamic list kind: release entries from CHANGELOG.md. No modals; not mode-dependent.

---
## MCP (src/workspaces/McpWorkspace.tsx)
Wrapper `app-page-scroll` > `section.app-page`. Prop otherTools (assistant/project tools published by App.tsx).
### M1. Header: H2 "MCP"; note "Connect Claude, Codex or any MCP client to this editor, and see what it can do here."
### M2. Connect card (`app-card p-4` > StudioConnectPanel, src/components/StudioConnectPanel.tsx)
- Browser/no desktop: info alert "Connecting Claude and Codex works in the desktop app only."
- H3 "Claude & Codex" + hint "Work on this project from Claude Code, Codex or Claude Desktop. They read and write the script, cast, locations and storyboard and can start generations — every change shows up here while you watch."
- Server status: "Editor tools are available on this computer · N tools" or "The tool server is not running. Restart the app."
- One provider card per client (status dot, name, chip "connected" (ok) or "not installed" (warn), button **Connect** / **Disconnect** / "Working…" (disabled while busy or not installed), blurb, "Registered in {config file}").
- Notice alert (ok/danger) after connect/disconnect; hint: Then just ask, e.g. "Break the script into 12 storyboard shots and generate the frames".
- "Recent agent actions" (up to 6 lines: tool code, done / failed: error, time ago), only when any.
- "Check the connection" row + button **Test connection** ("Testing…") + hint + result alert.
- "Set up any other MCP client": button **Copy config**; rows "Bridge script" (path, Copy, Show in folder), "Connection file" (path, Copy, Show in folder), "Runs with" (command, Copy); hints (bridge written on copy/show/connect; connection file holds address + token, treat like a password).
- `<details>` (closed) "Direct HTTP access for scripts (MCP URL / REST / token)": URLs, token with **Show/Hide**, **Copy**, **New token** (connected apps keep working), Authorization header hint, example curl + Copy.
### M3. Tools section
- Sub-header H3 "Tools"; note "{total} tools in this version, {matching} shown."; search input (aria "Search tools", placeholder "Search tools (for example timeline, voice, export)"; typing auto-opens groups).
- Filter chips (group "Kind of tool"): All, Read only, Changes the project, Costs credits, Deletes.
- Empty: "No tool matches."
- Dynamic list: one `<details.app-card.mcp-group>` per tool module (label from module registry, alphabetical; "Assistant and project tools" always last, note ", not marked by kind"), closed by default (open while searching). Summary: bold label + "N tools". Rows: `<code>tool_name</code>` + chips "changes" (accent), "costs credits" (warn), "deletes" (danger) + description. Read from the running app (listStudioToolModules + otherTools); no hand-written rows.
- No modals.

---
## DESIGN_SYSTEM (src/workspaces/DesignSystemWorkspace.tsx): Pro mode only
Props theme + onSelectTheme. Wrapper `app-page-scroll` > `div.app-page`. Token values read live via getComputedStyle.
- Header: H2 "Design system"; note "The colours, type and controls the app is built from. Values are read from the running app, so they match this version."; Theme chips (group "Theme"): Dark | Light (aria-pressed; calls onSelectTheme).
- Section cards (`app-card p-4 ds-section`, H3 `app-page__subtitle`), in order, always expanded:
  1. **Style** (note "Try a style on the whole app. It is saved on this computer; Vivid cards is the look the app ships with. Some editing pages still use their own fixed colours."): toggle buttons (`ds-style`, aria-pressed), one per DESIGN_STYLES entry (default one named "... (default)", Vivid cards) + **Classic** ("The look from before Vivid, with the list sidebar."); each shows name + summary. Click saves + applies immediately.
  2. **Rules**: 4 bullets: Colour, Buttons, Scrolling, Both themes.
  3. **Colour**: swatch grid, 12 tokens (chip + `--token` + use + live value): --app-bg (Page background), --app-panel (Toolbar, sidebar, panels), --app-card (Cards), --app-inset (Fields and wells), --app-border (Borders), --app-text (Main text), --app-muted (Secondary text), --app-accent (Selection, links, icons), --app-action-bg (Primary button fill (white text)), --app-success (Done, connected), --app-warm (Warning, costs credits), --app-danger (Delete, failed).
  4. **Buttons**: 4 rows, live + disabled sample + class and rule: Primary (`app-button app-primary`, "The one main action of a view. At most one per panel."), Secondary (`app-secondary`, "Every other action."), Quiet (`app-quiet`, "Low-weight actions inside rows and toolbars."), Delete (`app-danger`, "Removes or overwrites work. Ask first.").
  5. **Fields and chips**: sample text input, select ("List"), textarea ("Longer text"), chips plain/accent/done/warning/failed (`pk-chip` variants).
  6. **Type** (note "Rem-based scale. Use these in place of px sizes."): 7 lines --fs-2xs ... --fs-2xl with "The quick brown fox" + token + value.
  7. **Spacing and corners**: measure bars --space-1,2,3,4,6; corner boxes --radius-sm, md, lg.
- No modals, no empty states. Dynamic lists: style list (config/designStyles), token values (live).

---
## Cross-cutting notes for the redesign
- Export is the only page here with its own CSS system (xp-* classes, exportPro.css, --xp-* vars); Guide uses guide-* classes; Changelog/MCP/Design system share app-page / app-card / app-filter / app-button.
- German strings left in Export: "Rendern" (job button), "… N weitere" (preflight overflow).
- Only Export has live progress/queue state. Help pages are read-only apart from search/filter, style choice (Design system), connect/disconnect/test/token actions (MCP), guide-sync/Copy actions (Guide).
