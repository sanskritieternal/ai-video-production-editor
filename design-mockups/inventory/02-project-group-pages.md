# 02 - Project group pages: UI inventory

Scope: sidebar group "Project" (BASE_NAV_GROUPS id `PROJECTS`, `src/config/workspaceNav.ts:57-77`), except PROJECT (Project work), which is another inventory.
Credits: none of these pages calls a paid generator. Pages that need a key: Library stock (Unsplash Access Key), Research (Brave Search API key).
All paths relative to `F:\ai-video-production-editor\src` unless stated.

## Cross-page facts

- Group label by mode (`config/uiModes.ts:165-179`): Simple = "Start", Standard = "Project", Pro = "Project" (fallback name). Group description: "Brief, assets, research".
- Item labels by mode (`uiModes.ts:146-163`): Simple renames PROJECT -> "My Project", MICRODRAMA -> "9:16 Microdrama". Standard renames none of this group's items (it renames IMAGE_GEN, VIDEO_GEN, COMPOSITING, ANALYSIS only). Pro = base names.
- Which items each mode shows (`uiModes.ts:27-144`):
  - Simple: DASHBOARD, PROJECTS, DISTRIBUTION, PROJECT, MICRODRAMA, BRAND_KIT, PLUGINS, LOCAL_AI, TEAM (also GUIDE, CHANGELOG, MCP outside the group). HIDDEN in Simple: ASSET_LIBRARY, MOODBOARD, NOTEBOOKLM.
  - Standard and Pro: all 12 items. (Pro additionally shows DESIGN_SYSTEM in Help.)
- Sidebar item descriptions (tooltips) (`workspaceNav.ts:64-75`): Dashboard "Overview of recent projects and activity"; Projects "Browse, open, rename or delete projects"; Distribution "Every platform a project posts to, with its time and state"; Microdrama "Mobile-first 9:16 series pipeline"; Library "Reusable media and packs"; Moodboard "Visual direction and references"; Brand Kit "Channel logos stamped on the finished video"; Research "Source notes and context"; Team "Collaboration, shared spaces, chat"; Plugins "Install packs, LUTs and host plugins"; Local AI "Models on your computer; opens in Settings".
- Sidebar icons: Dashboard HomeIcon, Projects FolderIcon, Distribution ListIcon, Microdrama FilmIcon, Library BoxIcon, Moodboard PaletteIcon, Brand Kit TagIcon, Research BrainIcon, Team UserCircleIcon, Plugins LayersIcon, Local AI BrainCircuitIcon.
- Role filter (`uiModes.ts:192`): only REVIEW/REQUESTS are role-gated; none of these pages are.
- Routing: `App.tsx:9666-9760` (DASHBOARD, DISTRIBUTION, PROJECTS, TEAM, ASSET_LIBRARY, MICRODRAMA), `App.tsx:10079-10170` (MOODBOARD, BRAND_KIT, PLUGINS, NOTEBOOKLM). Default workspace on start = DASHBOARD (`App.tsx:850`).
- Style-dependent layout: Dashboard switches on `useDesignLayout()` (`services/designStyle.ts:27`): `'rail'` (Vivid style, default per plan 50) renders VividHome; `'list'` renders the classic dashboard.
- Pages that read/write the open project's StoryBible: Microdrama, Moodboard, Brand Kit (kit id), Research. Pages that work without a project open: Dashboard, Projects, Distribution, Brand Kit, Plugins, Library (partly), Local AI.

---

## DASHBOARD

Files: `workspaces/DashboardWorkspace.tsx` (401 lines), `workspaces/VividHome.tsx` (262), helpers `services/homeSummary.ts`, `services/jobHistory.ts`, `services/projectProgress.ts`, `services/taskCenter.ts`. Two layouts; same data.

### Shared data blocks (built in DashboardWorkspace, used by both layouts)

**Recent projects block** (`DashboardWorkspace.tsx:187-247`)
- Label "Recent projects" (xs muted).
- Source: `recentProjects` minus the open project, first 6 (`:161`).
- Empty state: "Projects you open appear here."
- Grid: 1 col, 3 cols at md. Card per project: name (bold, truncated; falls back to folder name), folder basename (title attr = full path), time ("just now", "Nm ago", "Nh ago", "Nd ago", or "Never opened") from lastSavedAt or lastOpened.
- Per-card buttons:
  - Trash icon button (aria "Delete <name>", title "Delete project") -> switches the card to confirm state (does not delete).
  - "Open" (app-button app-tertiary) -> opens the project.
  - Confirm state (replaces both buttons): red text "Delete?", "Cancel", "Remove from list" (title "Take it off this list. The folder and its files stay on disk."), "Delete files too" (red, title "Remove the project folder too. It is moved to the app's DeletedProjects recovery folder, not erased."; label becomes "Deleting…" while busy). Both action buttons disabled while deleting.
  - Inline red error line on a failed delete (message from the exception, default "Could not delete this project.").

**Provider health block** (`:249-283`)
- Label "Provider health"; one card that is a single button (whole card -> opens Settings).
- Rows, in order: one row per local agent (Claude Code, Codex, via `listLocalAgents`, only in desktop) = "<label> · local agent" + status "Signed in" (green check) or "Sign-in not found" (installed, no login) or "Not installed" (x icon). Then fixed list: Gemini, Replicate, ElevenLabs, Fal, Runway (`PROVIDER_CHECKS`, `:43-49`) each "Connected" (key found in localStorage: gemini_api_key, replicate_api_key, elevenlabs_api_key, fal_api_key, runway_api_key) or "Not set". Re-checks on window focus and storage events.

### Layout A: classic ("list" layout) `DashboardWorkspace.tsx:305-398`
1. Header row: H2 "Dashboard"; buttons right: "Open project folder" (FolderIcon, app-tertiary, opens folder picker), "New project" (AddIcon, app-primary, goes to PROJECTS page - does not create anything itself).
2. Four stat cards (2 cols, 4 at md): "Recent projects" (count of all recent projects); "Shots filmed" (`filmed / total` of open project, shots with videoUrl); "Active jobs" (tasks running or queued); "Providers connected" (`connected / (5 + local agents)`).
3. "Continue working on" card: label; clapper icon + open project name (bold, truncated); sub line `<Phase> · <folder name>` or "Not saved to a folder yet"; three mini progress bars each 28 wide: "Setup", "Production", "Delivery" with percent or "-" when unmeasurable (bar colour: green complete, red blocked, accent in-progress, grey other); right button "Resume" (app-primary) -> PROJECT workspace.
4. Recent projects block (above).
5. Two columns (md): Provider health block; "Recent activity" card = last 6 tasks by updatedAt: kind icon (image/video/audio/export, else Box; red when failed), label, "Nm ago". Empty: "Generations and exports appear here."
- No tabs, no modals, no collapsibles. Scroll: `h-full overflow-y-auto custom-scrollbar p-6`.

### Layout B: Vivid ("rail" layout) `VividHome.tsx`
Wrapper `app-page-scroll` > `.vhome`.
1. Header (`app-page__head`): H2 greeting = "Good morning" (<12h) / "Good afternoon" (<17h) / "Good evening"; note `<Weekday, D Month> · N job(s) finished or stopped today`. Buttons: "Open project folder" (app-secondary), "New project" (app-primary -> PROJECTS page).
2. Four stat cards (`vstats`), each = coloured icon tile + label + big value + note + mini chart:
   - "Jobs today" (violet, Sparkles): count of finished jobs today; note "N running now" / "Nothing running now"; 8-bar sparkline by 3-hour blocks.
   - "Waiting for you" (amber, Info): count; note = first waiting title or "Nothing is waiting"; split bar by kind.
   - "Failed today" (red, X): count; note "See the list below" / "No failed jobs"; split bar red/green/grey.
   - "Shots filmed" (teal, Clapperboard): `done / total`; note "<n>% of the open project" or "No shots yet"; progress bar.
3. Row main (2 cards):
   - Card "Production today" (note "Finished jobs on one clock. Each ring is a kind of work."; pill "Today"): left 24-hour SVG dial (rings: video r96, image r76, audio r56, other r108; dots coloured by kind or red if failed; tooltip "HH:MM label"; centre clock + "Now"; labels 00/06/12/18; aria "N jobs finished today, shown on a 24 hour clock"); right feed of up to 6 jobs: time, kind tile, "<Kind name> <label>", status chip (Done green / Failed red / Cancelled grey / Interrupted amber). Empty: "No job has finished today. Pictures, clips, recordings and exports show up here."
   - Card "Waiting for you" (pill "N open"): up to 4 items, each tile + bold title + detail + action button (app-primary xs). Items generated by `waitingItems`: "Add a provider key" / "Nothing can be generated with a hosted model until one is set." / "Open Settings" (only when `apiKeyReady` false); up to 3 failed tasks (title = task label, detail = error or "The job failed.", button "Retry" if task has retry else "Open" -> its workspace or PROJECT); "N shot(s) without a picture" / "In the open project" / "Open shots" -> PROJECT; "N shot(s) ready to film" / "They have a picture and no clip yet" / "Open shots" -> PROJECT. Empty: "Nothing needs you right now."
4. Row three (3 cards):
   - "Film progress" (note = `<Phase> · <folder>`; pill = project name): three steps "Pictures", "Video", "Timeline" each icon tile + label + bar + pill `done/total`; button "Resume project" (app-secondary xs) -> PROJECT.
   - "Project readiness" (note "Setup, production and delivery"; pill "Open project"): rows Setup (violet), Production (pink), Delivery (green): label, "not started" or "NN%", bar, detail sentence from `projectProgress.ts` (e.g. "3 of 4 setup requirements are complete.", "No delivery history was supplied for this project.").
   - "Made this week" (note "Jobs that finished well, per day"; pill "7 days"): big total "N job(s)"; 7 day columns (count, bar, weekday short); footnote "Counted on this computer from the day this page was added."
5. Row two: card with Recent projects block; card with Provider health block (the same blocks as layout A).
- No tabs, no modals. Kind names: Pictures, Video, Sound, Export, Upload, Analysis, Assistant, 3D, Other, Settings (`VividHome.tsx:28-39`).

Mode dependence: none (identical in Simple/Standard/Pro).

---

## PROJECTS

File: `workspaces/ProjectsTableView.tsx` (625 lines). Helpers `services/projectService.ts` (`statProjectSummary`, `selectProjectFolder`).
Container: `h-full overflow-y-auto custom-scrollbar p-6 space-y-4`.

1. Header (`phase-bar`): H2 "Projects"; subtitle "Open a saved workspace or switch to a different project folder." Buttons: "New Project" (AddIcon, app-secondary; opens the New project modal), "Open Project Folder" (FolderIcon, app-primary; folder picker).
2. Filter row:
   - Five status filter buttons (xs): "All N", "Pending N", "Active N", "Paused N", "Completed N" (active one filled with accent). Status is derived, not stored (`deriveStatus` `:54`): Pending = no summary or 0 references or 0 shots; Completed = all shots filmed; Paused = last touched 14+ days ago; Active = otherwise.
   - Search box with search icon, placeholder "Search projects" (matches name or path).
3. Autonomous run bar (only if `autonomousControl` exists and status != 'idle'): text "Autonomous run: running | pausing after the current step… | paused | stopped | finished" + optional " - <pauseReason>"; buttons: "Pause" (when running, secondary), "Resume" (when paused/pausing, primary), "Stop" (when running/pausing/paused, tertiary).
4. Selection bar (only when >= 1 row ticked): "N selected"; buttons "Clear"; "Run autonomous" (primary; rendered only if the editor passes `onRunAutonomous`; title "Import each project's script folder and generate everything, one project after another, until you pause. A project that fails waits for you and the next one starts."). This is the only action here that can start paid generation (autonomous run generates everything).
5. "Autonomous list N" table (only when the run has entries). Columns: No., Project, Status, Details, Actions. Status text: Waiting / Running / Done / Needs you (colours muted/accent/green/red). Details: error text, or "Working on it now" / "Saved to the Output folder next to the script". Actions: when "Needs you": "Retry", "Change script folder"; always "Open".
6. Main table (hidden when empty). Columns: [checkbox: select all shown, aria "Select all shown projects"], No., Project, Status, Shots, Last saved, Folder, Actions.
   - Project cell: name (truncated 200px) + " (current)" accent tag on the open project; pencil icon button (aria "Rename <name>"; disabled on the open project, title "Close this project before renaming it", else title "Rename"; only if `onRenameProject`). Rename mode: text input (autofocus, Enter saves, Esc cancels), check icon button "Save name", X icon button "Cancel rename"; error text "Enter a name first" or failure message. Optional small caps line `<projectGroup or "Project"> · <projectSubgroup>` when set.
   - Status cell: dot + label (Pending muted / Active accent / Paused warm / Completed green); extra line "In the autonomous list below" when that project is in the run.
   - Shots: "<filmed> / <total> filmed" or "-" (no summary).
   - Last saved: relative time or "never".
   - Folder: full path, truncated, title = path.
   - Actions: trash icon button (aria "Delete <name>", title "Delete project" or "Delete this project (it is closed first)" for the open one; only if `onDeleteProject`) -> confirm state: red "Delete?" (or "Close and delete?" for the open project), "Cancel", "Remove from list", "Delete files too" (same titles as Dashboard). "Open" (secondary xs). Inline red delete error above.
7. Empty states: no projects at all = dashed panel, large folder icon, "No recent projects yet. Save a project to see it here."; filter yields none = "No projects match this filter."
8. Modal "New project" (`:545-620`, backdrop click closes unless creating): title "New project", sub "Name it, then choose where to save it." Fields:
   - Text input (placeholder "Untitled Project", autofocus, Enter submits).
   - Select "Start in": "Project Space - script to storyboard to video" (PROJECT, default) / "Microdrama - 9:16 vertical series" (MICRODRAMA) / "Nodes - build an AI workflow graph" (NODES).
   - Hint "You'll be asked to pick or create a folder to save it in."
   - Checkbox "Run autonomous" + sub "Add it to the autonomous list now. You choose its script folder next, then it runs on its own until you pause." (only if autonomous supported). Default off.
   - Select "Narrator voice": "Ask me when the first clip is made" (ask, default) / "Record once, film clips silent (same voice in every shot)" (provider) / "Video model speaks (free, the voice can change between clips)" (model). Hint "Applies to shots that have narration. You can change it later in the project's Filming page."
   - Red create error line.
   - Buttons: "Cancel", "Choose folder & create" (becomes "Creating…"; disabled while creating). It opens a folder picker, then creates; no credits.
9. Mode dependence: none. Rename/delete buttons absent if handlers are not passed (they are always passed from App).

---

## DISTRIBUTION

File: `workspaces/DistributionWorkspace.tsx` (146 lines). Services `distributionQueue.ts`, `publishPlan.ts`. Read-only page (nothing is posted from here). Container `h-full overflow-y-auto` with `data-distribution`; cards use `pk-card`.

1. Header card: H2 "Distribution"; text "Every platform your projects are set to post to, with its time and state. Nothing is posted from here: upload each item by hand (or post it from the platform), then mark it uploaded in the project's Publishing step."; sub-note "No platform accounts are connected. Posting straight from the app is not available yet."; summary row (aria "Queue summary"): "N items", "N ready to export", "N exported", "N uploaded", "N overdue", "N not ready".
2. Status lines: "Reading the other projects…" while loading; "Could not read: <names>. Their items are not shown." when some project files failed.
3. Empty state card: "Nothing scheduled yet." + "Open a project, go to its Publishing step and tick the platforms the film goes to. Each one shows up here with its time."
4. Table (aria "Distribution queue", horizontally scrollable). Columns: When, Film, Platform, State, (sr-only "Actions").
   - When: locale date-time or "No time set"; adds " · same time as another item on this platform" on a conflict.
   - Film: project name (story title or project name). Platform: platform name.
   - State: one of "Not ready", "Ready to export", "Exported", "Uploaded", "Overdue" (Overdue is semibold; others muted).
   - Action: "Open project" (app-secondary xs, aria "Open <film> for <platform>") -> opens that project (not the Publishing step directly).
5. Data: open project read from memory, up to 50 other recent projects read from disk (desktop only; browser build shows only the open project). No modals, tabs, toggles, inputs, or sort/filter.
6. Mode dependence: none.

---

## MICRODRAMA

File: `workspaces/MicrodramaWorkspace.tsx` (844 lines). Props: storyBible, shotPrompts, mediaItems, references (only storyBible and shotPrompts are written). Container `studio-workspace microdrama-workspace h-full flex flex-col bg-surface`. Does not use the shared `app-page-scroll`; uses Tailwind utility styling and emoji in buttons.
Simple mode label: "9:16 Microdrama". Costs credits: none (builds text only; no generation).

### Header banner (`:352-380`)
- H1 "Microdrama Studio Workspace" with pin icon; sub "Automated 9:16 Mobile-First Production & Screenplay Pipeline (Hook Formula)".
- Tab buttons (state `activeTab`, default `script`): "Screenplay (Hook Formula)", "Video Prompt Formula", "Mobile EQ & Audio".

### Tab 1: Screenplay (default)
Two columns (lg 2:1).
- Left panel H2 "Screenplay Draft (90s Beat Timeline)"; preset buttons "Billionaire Drama Presets" (lightbulb emoji) and "Intense Enemies Presets" (bolt emoji). Each fills all three boxes with canned dialogue; if any box has text a confirm dialog asks "Replace your current Hook / Escalation / Freeze Frame text with this preset? This cannot be undone." (confirm label "Replace text", danger). (A third generic preset exists in code but has no button.)
- Three textareas:
  - Label "Phase 1: The Hook (0 - 15 Seconds) - Immediate high crisis / betrayal", placeholder "Enter mid-crisis (in media res). No setup. e.g., SLAP! 'You betrayed our contract marriage!'" (h-32).
  - Label "Phase 2: The Escalation (15 - 60 Seconds) - Mini-conflicts & 40s Climax Reversal", placeholder "Layer intense mini-conflicts. REMEMBER to specify a major climax twist/reversal at precisely the 40-second mark!" (h-40).
  - Label "Phase 3: The Freeze (60 - 90 Seconds) - Abrupt high-stakes cliffhanger", above it five toggle buttons "DECISION FREEZE", "IDENTITY FREEZE", "THREAT FREEZE", "BREAK FREEZE", "Power Shift" (state `selectedCliffhanger`, default decision; selection is cosmetic, it is not used in the saved text); placeholder "Withhold resolution completely. Freeze characters at a devastating decision point, reveal, or sudden physical threat!" (h-32).
- Button "Save Screenplay to Project Bible" (full width): writes `storyBible.script` as three "=== PHASE n ... ===" blocks and sets `projectType: 'micro-drama'`; toast "Detonation screenplay successfully saved to the active Story Bible!".
- Right column: card "Peak-Moment Pacing Checklist" with three live checks (green check / warning icon): "Peak-Conflict Hook (0-15s)" (hint "Must start directly mid-crisis (e.g. slaps, betrayals, sudden reveals)."), "40-Second Dopamine Jolt / Reversal" ("Pacing requires a powerful plot twist/reversal at the 40-second mark."), "Cliffhanger Freeze (No Closure)" ("Must deny closure completely using one of the 5 cliffhanger templates."). Pass rules are keyword/length heuristics. Card "Technical Framing Tips" (static text about 48mm portrait focal length).
- On load, an existing `storyBible.script` is split back into the three boxes.

### Tab 2: Video Prompt Formula
- H2 "Engine-Specific Video Prompt Builder (9:16 Vertical)".
- Select "Subgenre & Visual Aesthetics" (default Billionaire Romance): Contemporary Drama, Billionaire Romance, Enemies to Lovers, Historical Period, Mystical Fantasy, Cozy Small Town.
- "Target Video Model Engine" 3-way toggle buttons: "Kling 2.6 (Emotions)" (default), "Veo 3 (Camera Moves)", "SeaDance (Intimacy)".
- Panel "Character Archetypes (Midjourney V7 formula)" + hint "Loads ready-to-render character profiles with emotional triggers."; number input "Set Character Age:" (18-100, default 28); six preset buttons (title = description): The Ice King CEO, The Fallen Heiress, The Fake Fiancee, The Fated Mate, The Cursed Alpha, The Phoenix Rising. Click replaces Lead Character name and Shot description with the archetype prompt (age substituted).
- "Cinematic 9:16 Environment Presets": The Power Office, The Penthouse Palace, The Moonlit Forest, The Alpha's Den (click replaces Shot description).
- Select "iPhone Pro Portrait Lens Crop" (default 48mm): 13mm (0.5x) Ultra-Wide, 24mm (1.0x) Main Wide, 28mm (1.2x) Street Wide, 48mm (2.0x) portrait Crop, 77mm (3.0x) telephoto (each option shows its description).
- Text input "Lead Character Name / Subject" (placeholder "e.g. Evelyn (betrayed wife, white silk dress)").
- Textarea "Shot Action & Narrative Description" (placeholder "Describe the action and expression in detail...").
- Read-only box "Generated Model-Calibrated Prompt" with badge "<engine> engine preset active" (rebuilds on every change; selectable text).
- Button "Inject into Storyboard / Shot List": appends a ShotPrompt (next shot number, environment hard-coded "Rainy City Street", cameraAngle = lens, lightingPresetId = subgenre id) to the project; toast "Successfully added Shot #N to the main project storyboard!".
- Right column: card "Engine Highlights" (3 bullets: Kling, Veo 3, SeaDance); card "Visual Style Spec" (Current Palette / Current Lighting of the subgenre).

### Tab 3: Mobile EQ & Audio
- H2 "Mobile-First EQ & Audio Mastering Console".
- Checkbox card "Steep HPF Filter (80Hz)" / "Cuts low distortion on tiny phone speakers." (default on).
- Sliders: "Dialogue Boost at 2.5kHz (Clarity)" 0-8 dB step 0.5 default 3.5, hint "Intelligibility in noisy environments."; "Vocal Intimacy Boost at 3.0kHz" 0-6 default 3.0, hint "Brings vocals forward for close-up face framing."; "Crisp High-Shelf Boost at 12kHz" 0-5 default 2.0, hint "Crystalline sparkle on earbuds."; "Target Loudness (Integrated)" -16 to -6 LUFS step 1 default -10, hint "Social standard feed volume matches."
- Select "Cliffhanger Audio Design": "Hold Unresolved Suspended Chords (sus2/sus4/diminished)" (default), "Sudden Vacuum of Silence (Anxiety cliffhanger spike)", "Subliminal Low 110 BPM Heartbeat pulse".
- Button "Add Audio Specifications to the Guidelines (notes only)": appends text to `productionGuidelines`; toast says it does not change the export (export loudness is set on the Export page).
- Right: card "Mobile EQ Profile Curve" (SVG curve reacting to HPF and sliders, frequency tags 80Hz/1kHz/4kHz/15kHz, badge "Mobile Filter Active") + caption.
- State is local (resets when the page is remounted) except what is saved to the story bible.
- Mode dependence: label only (Simple: "9:16 Microdrama").

---

## ASSET_LIBRARY (Library)

File: `workspaces/AssetLibraryWorkspace.tsx` (651 lines). Hidden in Simple mode. Layout: three-pane (`lib-workspace`): sidebar, main, optional inspector; plus quick-look overlay. Data: open project (media items, references, shots' storyboard/sketch/start frame/end frame/motion ref/video) plus every other recent project loaded from disk (desktop only). Keyboard: arrows move selection, Space = quick look, Esc clears.

### Sidebar (`:509-537`)
- Search field (icon, placeholder "Search", clear X button aria "Clear search"). Matches name, project name, detail, generatedBy.
- Section label "Library", collection buttons with counts: "All assets", "Images", "Videos", "Audio", "References", "Shots", "Generated" (Generated = source generated or has generatedBy).
- Section label "Sources": "Unsplash stock" (no count), "Asset packs" (count of packs).
- Footer status: "Loading other projects…"; load error ("Assets from other projects are available in the desktop app." / "Could not load assets from recent projects."); "Save a project to grow the library across projects." when no recent projects.

### Main toolbar (`:540-565`)
- Title = collection name + count.
- "Upload files" button (UploadIcon, app-secondary xs; hidden for Unsplash/Packs collections, and only present if the editor passes `onAddMedia`; accepts image/*, video/*, audio/*, .mkv .mov .avi .wav .flac .aac .m4a .otio, multiple).
- Select "Sort" (aria; hidden for Unsplash/Packs): "Recent first", "Name", "Project".
- Segmented "Thumbnail size" radio group: S / M / L (titles "small thumbnails" etc.; default M).

### Asset grid (collections other than stock/packs)
- Empty state: image icon, "Nothing here yet", sub "No assets match your search." or "Generate or import media and it shows up here automatically."
- Card: preview (image, hover-play muted video, "Audio" placeholder, "3D"/"Archive" placeholder for zip/exr/glb/gltf/fbx/obj, else box icon); badge (kind icon + detail or kind, e.g. storyboard, sketch, start frame, end frame, motion ref, storyboard video); project-name tag on assets from other projects; name; sub line = generatedBy or source or project name. Click selects; double-click opens quick look.
- Hover actions: pencil "Edit in Photo" (images/references; goes to PHOTO with the picture), pencil "Open in Edit" (videos that are not archives; goes to COMPOSITING with the clip), download link "Download".

### Inspector (right, only when an asset is selected and collection not stock/packs)
- Preview, name, facts list: Type, Project, "Made with" (if generatedBy), Source (if source), Path (other-project assets).
- Buttons: "Quick look" (primary xs), "Edit in Photo" (secondary; images/references), "Open in Edit" (secondary; videos), "Download" (tertiary link).

### Unsplash stock collection
- Form: input placeholder "Search Unsplash" (default text "cinematic production design"); select Landscape (default) / Portrait / Square; submit "Search" ("Searching…"; disabled when empty or loading). Fetches 18 photos.
- Notes: warning "Add your Unsplash Access Key in Settings (Access Key only)." when no key; status line ("Add an Unsplash Access Key in Settings to search stock photos.", "Searching Unsplash…", "N photos", "No photos found.", add/failed messages).
- Result card: thumbnail (click = quick look), badge "Unsplash", name, photographer link, buttons "Add" (adds to project media and fires Unsplash download tracking; disabled if no handler) and a download icon button.

### Asset packs collection
- Left list: pack buttons (label + "<provider> · <n> <Type>" counts); built-ins: "Poly Haven Starter HDRIs", "Unsplash Stock Search Presets", "Set Design Lookdev Presets"; imported packs appended. Button "Import pack" (UploadIcon; accepts .json manifest); status line.
- Detail: pack name, description, license note; buttons "Source" (link), "Download" (if pack has downloadUrl), "Manifest" (saves `<id>.asset-pack.json`), "Remove" (imported packs only).
- Item cards: preview or box placeholder; type badge (HDRI, Model, Material, Render preset, Stock preset); name; sub = size or license or provider; primary button "Search" (stock preset: runs it in the Unsplash tab), "Download" (direct file) or "Open" (source page); disabled when no target.

### Quick look overlay
- Header with name and close X (aria "Close"); body: video with controls autoplay / audio with controls / image. Click outside closes.

Mode dependence: Hidden in Simple. No other differences.

---

## MOODBOARD

File: `workspaces/MoodboardWorkspace.tsx` (1288 lines). Hidden in Simple mode. Infinite canvas (PureRef/Miro style) bound to `storyBible.categorizedMoodboard`; needs an open project to be meaningful (writes into the StoryBible). Container `mood-workspace`: collapsible left sidebar + main (top bar, stage, status bar) + preview modal.

### Left sidebar "Boards" (visible by default; toggled by grid-icon button in top bar, title "Hide boards"/"Show boards")
- Header "Boards" + "+" icon button (title "New board").
- New board form (when adding): text input "Board name" (Enter adds, Esc cancels), 2-char icon input (aria "Icon", default pin emoji), buttons "Add", "Cancel".
- Board list (icon, label, item count; tooltip = description; items can be dropped on a board to move the selection). Default boards (`data/moodboardTypes.ts`): Color Palette (default selected), Lighting, Composition, Environment, Set Design, Architecture, Character Design, Costume, Hair & Makeup, Sound Design, Music, VFX, Editing, World Building, Uncategorized. Custom boards show a trash icon (title "Delete board"); confirm only when the board holds items: "This board holds N item(s). They will move to "Uncategorized". Continue?" (confirm label "Delete board", danger).
- Collapsible "Research import" (default collapsed; toggle text "Show"/"Hide"): input placeholder "Search Wikimedia Commons"; textarea "Page or video URLs, one per line"; number "Max" (1-24, default 8); number "Frames/video" (1-6, default 3); checkbox "Extract stills from video URLs" (default on); button "Import to board" ("Importing…"); status text ("Add a query or at least one URL.", "No images found for this query/URL input.", "Imported N research image(s).", errors). Free (Wikimedia + page scraping), no credits.

### Top bar
- Left: sidebar toggle, current board icon + name + "N item(s)".
- Toolbar (aria "Board tools"): tool buttons Select (V; "click, drag, marquee"), Pan (H; "or hold space"), Note (N; "click to place a sticky note"), Text (T; "click to place text"), Connect (C; "click two items"); then "Image" (upload images; also drop/paste) and "Tidy" (arrange into rows; disabled with no items).
- Right: select "Move N to..." (only with a selection; options = other boards with icon) and zoom group: "-", percent button (fit to content), "+".

### Stage
- Dotted grid, pan (space-drag, middle mouse, hand tool, scroll, touch), zoom (cmd/ctrl+wheel, pinch, buttons; 10%-400%), marquee selection, shift/cmd additive, drag move, resize handle (title "Resize (hold alt for free aspect)"), arrow-key nudge (Shift = x5), Delete/Backspace deletes, cmd+A, cmd+D duplicate, cmd+0 fit, F bring to front, B send to back, Enter edits note/text or opens image preview, Esc clears. Paste image or http URL; drop files or URLs ("Drop to add to <board>" hint).
- Item kinds: image (with caption; fallback text "Couldn't load image[ from <source>]" or "Image unavailable"), note (six colours #FFE58F #FFC2A8 #B8E7C8 #BFE3FF #E4C9FF #F6F6F6; placeholder "Write a note…" / "Double-click to write"), text (placeholder "Type something…" / "Double-click to edit").
- Floating selection bar above selection: note colour swatches (single note), "A-" and "A+" (single text/note; 10-72), connect (arrow glyph), bring to front (up arrow), send to back (down arrow), duplicate, lock/unlock (padlock), delete (trash, danger).
- Connectors: arrows between items; mid-point dot removes ("Remove connection").
- Double-click empty space opens "Add here" popover: "Sticky note", "Text", "Upload images", URL field placeholder "Paste image or page URL" + "Add" (disabled when empty), close X.
- Empty board overlay: image icon, "An empty board", "Drop images here, paste from the clipboard, or double-click anywhere to add a note.", buttons "Upload images" (primary), "Import research" (secondary; opens the Research import section).
- Status bar: default "Double-click to add · Space+drag or two fingers to pan · cmd+scroll or pinch to zoom" (connect tool: "Connect: click two items."); right "N selected". Transient: "N image(s) added.", "Fetching image…", "Image added.", "Now click the item to connect to.", "Connected.".

### Image preview modal (double-click image / Enter)
- Title (label or "Image"), meta "<source label or Local>[ · query: <q>]", "Open source" link (if sourceUrl), close X (aria "Close preview"), image or "Image unavailable", caption input (placeholder "Caption", edits label live).

Mode dependence: Hidden in Simple. Viewport is remembered per board for the session only.

---

## BRAND_KIT

File: `workspaces/BrandKitWorkspace.tsx` (261 lines). Services `brandKits.ts`, `brandKitStore.ts`; overlay `components/BrandLogoOverlay.tsx`. Works with no project open; kits are app-wide, files stored in the app data folder. Shown in all modes.

1. Browser build (`available` false) = empty page: TagIcon, H2 "Brand Kit", "Brand kits keep their files on this computer, so they are available in the desktop app only."
2. Two-pane layout.
   - Left list (aria "Brand kits"): H2 "Brand Kit"; button "New kit" (AddIcon, primary; creates "New brand kit" and selects it); hint "One kit per channel: the logos stamped on the finished video, and its opening and closing clips. A project chooses its kit in Concept -> Brand Kit."; empty hint `No kits yet. Press "New kit" to make the first one.`; list item per kit: up to 2 logo thumbnails (or tag icon), bold name, line "N of 4 logos" + optional " - opening and closing clips" (or "opening clip"/"closing clip") + " - used by this project" when it is the project's kit. Selected state `is-selected`.
   - Editor (right), when a kit is selected:
     - Header: text input "Kit name" (placeholder "Channel name", max 80, saves on blur/Enter); buttons: "Use in <project name | this project>" (primary) or, when already used, "Stop using in <...>" (secondary); "Delete kit" (TrashIcon; confirm dialog "Delete the brand kit "<name>"? Its logos are removed from the app. Projects that use it will have no brand kit. This cannot be undone." title "Delete brand kit", confirm "Delete", danger). The use/stop button exists only if the page has a handler (always, from App).
     - Preview section: H3 "Preview"; frame group (aria "Frame shape") buttons "16:9" (default), "9:16", "1:1"; stage showing "Your video" label with logos overlaid at export geometry; hint "This is where the logos sit on the exported video. Size is a share of the frame width. Margin is measured on a 1080-pixel-high frame and scales with the export, so it looks the same at 4K."
     - Logos section: H3 "Logos", hint "One per corner. PNG files with a clear background work best." Four corner blocks: "Top left", "Top right", "Bottom left", "Bottom right". Each: button "Choose image" (or "Replace"; disabled while importing), trash icon button (aria "Remove the <corner> logo"; only when a logo exists). With a logo: thumbnail, file name, three combined slider+number fields: "Size" (% of width, 2-60, default 12), "Margin" (px at 1080p, 0-400, default 40), "Opacity" (%, 5-100, default 100). Empty corner text: "Empty."
     - Clips section: H3 "Opening and closing clips"; hint "Your channel's animated logo or end card. On export the opening clip is joined before the film and the closing clip after it, each with its own sound. A clip with a different shape is fitted inside the frame with black bars. The corner logos do not show over these clips." Two blocks "Opening clip" and "Closing clip": button "Choose video" / "Replace" ("Copying…" while busy), trash icon button (aria "Remove the opening clip"/"Remove the closing clip"); with a clip: video player with controls + file name; empty text "None. The film starts without one." / "None. The film ends without one."
   - No-kit state: tag icon + "Make a kit for a channel, then add its logos." (or "Loading brand kits…").
3. Errors are toasts (e.g. "The brand kits could not be saved."). No credits.
4. Mode dependence: none. Max 100 kits.

---

## NOTEBOOKLM (Research)

File: `workspaces/NotebookLMWorkspace.tsx` (81 lines) mounting three panels. Sidebar name "Research". Hidden in Simple mode. No page title/header; the tab strip is the top of the page. Writes into the StoryBible (researchReports, researchSources, categorizedMoodboard).

Tab strip (state default "Internal Research"): "Internal Research" (SearchIcon), "Knowledge Graph" (GridIcon), "NotebookLM MCP" (BrainCircuitIcon). Tab body fills the rest of the height.

### Tab 1: Internal Research (`components/ProjectResearchPanel.tsx`, 626 lines)
Two columns (left 320px, right fluid).
- Left card "Internal Project Research" / "Brave Search based. No MCP server required."
  - Select "Research Mode": "Creative / Film" (hint "Look, tone, references, visual direction, cinematography."), "Script Theme" ("Theme research, symbolism, world building, story motifs."), "Brand History" ("Company background, heritage, launch history, archive material."), "Market & Ads" ("Audience trends, competitors, ad references, campaign signals."), "Technology Scan" ("New inventions, product launches, innovation and future scanning."). Hint line under select follows the choice.
  - Textarea "Topic / Brand / Theme" (4 rows; placeholder = auto-suggested query from the project or "Example: eco-futurist sneaker brand launch campaign"); link button "Use project context: <suggested query>" shown when box empty and a suggestion exists.
  - Three checkbox chips: "Web", "News", "Images" (all on).
  - Slider "Sources Per Kind" 4-12 (default 8), caption "N results per source lane".
  - Warning box when no Brave key: "Brave Search API key missing." / "Open settings and save a Brave Search API key to use the internal research tool." + button "Open Settings".
  - Button "Run Internet Research" ("Running research..."; disabled while running or without a Brave key). Uses the user's Brave Search API quota (external key, not app credits). Error if empty query: "Enter a topic or use a project with a title/logline/script so the research query can be derived."
- Left card "Saved Dossiers" + "N saved" (max 12 kept). Empty: "Run your first research dossier to save sources, moodboard queries, and pitch deck notes to the project." Each dossier: query, mode label, date-time, check icon on the active one; counts "N web", "N news", "N images"; "Remove" (red, no confirm).
- Right pane: green status / red error banners (e.g. "Saved research dossier with N sources.", "Research brief copied to clipboard.", "Pitch deck outline copied to clipboard.", "Imported N research image(s) to the moodboard.", "All top image references from this report are already in the moodboard.", "This report does not have importable image references yet.", "Research dossier removed from the project.").
  - Empty state: brain icon, "Build a project research dossier", "Research themes, film references, company history, latest inventions, audience trends, campaign examples, and image references directly through Brave Search."
  - Dossier view: mode chip + date chip; title (the query); context summary; buttons "Copy Brief", "Copy Pitch Deck", "Import Top Images" (max 8, into the chosen board), "Open Moodboard" (only if handler); "Import category" select (default "Composition"; all default boards except custom).
  - Cards: "Overview", "Key Findings", "Opportunities", "Moodboard Queries" (lists); "Pitch Deck Outline" (per slide: "Slide N", title, objective, bullets, "Sources: ..."); three columns "Web Sources" (title, host, snippet; empty "No web sources."), "News Sources" (adds " | <published>"; empty "No news sources."), "Image References" (2-col thumbnails, "No preview", empty "No image references."); closing info note about being internal and using the saved Brave key.

### Tab 2: Knowledge Graph (`components/KnowledgeGraphPanel.tsx`, 450 lines)
- Left side: section "Add a source": inputs "https://...", "Title (optional)", "Tags, comma separated"; button "Add to graph" (disabled unless the URL starts http/https). Section "Show": checkboxes "Reports", "Found sources", "Your sources", "Topics" with colour swatch and counts; slider "Topics" 4-40 (default 18). Section "Your sources": empty "Add links above. Research reports from the Internal tab appear automatically."; list of sources (title, host + tags) with trash icon (aria "Remove").
- Main: filter input "Filter nodes"; caption "N nodes . N links . drag to move, shift-drop to pin"; zoom group "-", percent (reset), "+" (25%-300%). SVG force graph: report (large), source, link, topic nodes; click selects and dims non-neighbours; wheel zooms; drag canvas pans.
- Empty overlay: "No research yet" / "Run a search in the Internal tab or add links on the left; the graph builds itself from the sources and the topics they share."
- Detail card for the selected node: swatch + kind, close X, title, meta, host link, "Connected" chips (up to 12, click to jump).

### Tab 3: NotebookLM MCP (`components/NotebookLMPanel.tsx`, 376 lines)
- Header H2 "NotebookLM Research"; when connected: green chip "Connected", buttons "Refresh", "Clear Chat". Red error banner.
- Not connected: button "Connect to NotebookLM" ("Connecting..."), note "Requires local MCP server"; failure text "Failed to connect to NotebookLM MCP. Make sure the server is running."
- Connected: select "Select Notebook" ("-- Select a Notebook --", options "<title> (<n> sources)"); once chosen, chat box (user bubbles, assistant bubbles with "Copy answer", "Thinking..." indicator), input "Ask a question..." (Enter sends) + "Send".
- Right column cards: "MCP Resources" (Refresh, filter "Search resources...", list with "Preview" and "Copy URI"; "Loading resources...", "No resources found."), "MCP Tools" (Refresh; name + description; "Loading tools...", "No tools reported."), "Resource Preview" ("Select a resource to preview.", title, uri, scroll box, "Copy content").

Mode dependence: Hidden in Simple.

---

## TEAM

Files: `workspaces/TeamWorkspace.tsx` (74 lines), `components/PresenceBar.tsx` (188), the Project hub in team mode (`workspaces/ProjectHubWorkspace.tsx` teamMode, `:518-525`, `:12284-12503`), `workspaces/project-hub/TeamPhase.tsx` (986). Shown in all modes (in Simple it is in the Start group). Container `team-workspace`.

1. Head (`team-workspace__head`): H2 "Team"; text "Who is here, what is shared, and how the crew talks. This layer sits next to the project, not inside it." On the right the **PresenceBar** card (aria "Collaboration"):
   - Title "Live session" (green dot, when realtime SUBSCRIBED) or "Local session" (muted dot); meta "N online" or "Just you" / "N on the team" (+ " · Sync via <provider>").
   - Body: current activity text `<Workspace> · <Phase> · Shot N · Clip xxxxxxxx`; optional agent note `<actor>: <detail>`; up to 4 lock chips `<Scope> · <key> · <owner>` (warm).
   - People list: initials avatar, name, activity line or status label (Active, Idle, Reviewing, Rendering, Syncing), status dot. With no live presence it shows the local user as "Active".
2. "Shared spaces" label. Empty: "Projects you open appear here; the ones with a sync provider are shared with the crew." Otherwise up to 8 recent projects as buttons (name; meta "Open now" for the open project or "Open"; plus " · synced via <provider>" for the open project when a sync provider is set); click opens that project.
3. Project hub in team mode (below; `renderProjectHub(true)`): shows only the "Team" phase. Left rail: kicker "Project", H2 project name, three progress cards (clickable): "Setup" (-> concept phase), "Production" (-> filming), "Delivery" (-> Export page), each `NN%` or "-", bar, label (e.g. "completed/total" except Setup), title = detail. Select "Format" (production formats; hint text = tagline, description, typical shot length). When format is Commercial: select "Commercial subject" ("None (general commercial)" + subjects; hint). One phase button (Team) with number/check; "Next step" / "Ready to produce" card with next readiness item; collapsible "Tips for <format>". The "Switch project" link, AI Chat button and "Team & sync" tool button are hidden in team mode. Phase head: "Step 1 of 1", H3 "Team", description. (Full hub shell is inventoried with the PROJECT page.)
4. **Team phase page** (`TeamPhase.tsx`): H2 "Team"; text "Keep the crew in sync: shared folder, collaborators, chat and meeting links live here instead of the script." Two collapsible sections (`<details open>`, both default OPEN):
   - "Cloud Sync" (sub "Shared folder and collaborators"): text "Link a shared folder to keep everyone up to date."; right tag "You: <profile name>" or "No profile".
     - Select "Provider" (aria "Cloud sync provider"): Not configured / Dropbox / Google Drive.
     - "Sync Folder" read-only path input (placeholder "Choose a shared folder") + "Browse" (disabled when the desktop folder picker is unavailable).
     - Checkbox "Auto-sync in the background" (default on).
     - Chips: provider label ("Dropbox", "Google Drive", "Not configured"); project state "Project in sync folder" / "Project outside sync folder" / "No sync folder selected" / "Save the project to enable sync" (no project path).
     - Status box: "Status" + message (sync status message or "Checking for updates..." / "Sync not configured"); lines "Last saved by <name> - <time>", "Cloud updated - <time>", "Editing lock: <name> - <time>" or "Your editing lock is active - <time>", "Latest: <name> - <time>". Buttons: "Reload" (only when an incoming change exists and project saved), "Push" and "Pull" (both disabled without a saved project or provider).
     - "Collaborators" + "N people": empty "Add collaborators to share this project."; each row: name input, role select (aria "Collaborator role": Owner, Admin, Editor, Viewer), "Remove". Add row: input "Add name or email", role select (aria "New collaborator role"), "Add".
   - "Team Chat" (sub "Updates, meeting links, shared drives"): text "Save quick updates, meeting links, and shared drives inside the project."
     - "Meeting Links" + "N links": empty "Add Zoom, Google Meet, or Microsoft Teams links."; rows: provider chip, link (label or URL), timestamp, "Remove". Add row: select (aria "Meeting provider": Google Meet, Zoom, Microsoft Teams), URL input "https://...", input "Label (optional)", "Add".
     - "Shared Storage Links" + "N links": empty "Add a shared Dropbox, Google Drive, or OneDrive folder link."; rows like above. Add row: select (aria "Shared folder provider": OneDrive, Google Drive, Dropbox, Other), input "Shared folder link", input "Label (optional)", "Add".
     - "Project Chat": select (aria "Shared folder scope"): "Project" or "Shot N" per shot; message box (h-56; empty "Start the conversation for this thread."; each message: author, time, "Mentions: ...", body, attachments as image thumbnails or "File" tiles with names); pending attachment chips with "Remove"; textarea "Write a message, use @ to mention"; @name suggestion chips; buttons "Attach" (file input, multiple) and "Send".
5. No credits. Cloud push/pull use the user's Dropbox/Drive folder, not app credits.
6. Without a saved project: Push/Pull disabled, hub progress cards show unmeasurable values.

---

## PLUGINS

File: `workspaces/PluginsWorkspace.tsx` (385 lines). Service `pluginService.ts`, `pluginAssetState.ts`. Shown in all modes. Two-pane `plugins-workspace`. Installs from GitHub (network, no credits).

### Left sidebar
- Header "Installed" + count.
- Empty: "Nothing installed yet. Add a plugin from GitHub on the right."
- List of installed plugins (box icon, name, meta `<version or latest>[ · N LUTs][ · off]`); disabled plugins dimmed.
- Footer when any enabled plugin has LUTs: "N plugin LUT(s) available in Color." + button "Open Color" (-> POST workspace).

### Main pane A: Install view (no plugin selected; default)
- Hero: H2 "Plugins"; "Install effect packs, LUTs, DCTLs and presets straight from GitHub. .cube LUTs are added to Color when you install a pack, and you can add or remove single LUTs afterwards. DCTL and OpenFX files do not run in this editor: they are saved for DaVinci Resolve, Premiere or Nuke."
- Form: search icon, input placeholder "https://github.com/owner/repo  or  owner/repo", button "Inspect" ("Reading…"; disabled when empty or busy).
- Status line (progress / "Found N file(s)[, including N LUT(s) that can be used directly in Color]." / errors "Could not read that repository." / "Install failed." / "<name> installed[ with N LUT(s)].").
- Preview card (after Inspect): name; meta `author · version · license · stars · manifest found | derived from repository`; button "Install" (or "Reinstall" if already installed; disabled while busy); dismiss X (aria "Dismiss"); description; tag chips; asset list (compact, 6 per group).
- "Featured" grid: card per featured plugin (box icon, name, description, tag chips); buttons "Get" (fills the input and inspects; disabled while busy) or "Installed" (opens it), and "GitHub" link. Currently one entry: "Buckswood Post Plugins".
- Help card "Make your own plugin": explains `studio-plugin.json` (name, description, version, assets list with url, kind lut/dctl/ofx/installer/preset, optional platform and host).

### Main pane B: Plugin detail (plugin selected)
- Head: name, meta `author · version · license · ★ stars`; right: checkbox toggle labelled "Enabled"/"Disabled"; "Check for updates" (secondary xs; disabled while busy); "GitHub" link; trash icon button (title "Uninstall"; no confirm).
- Description, tag chips, "In Color now N" with LUT name chips (if any), asset list (full, 40 per group, "+N more"), collapsible "README" (`<details>`, default collapsed).

### Asset list (shared by preview and detail)
- Empty: "No downloadable files detected in this repository."
- Groups in order with count: Installer, LUT, DCTL, OpenFX, Preset, Docs, Script, File (group notes from `pluginGroupNote`).
- Row: name (title = path), meta `<host> · <platform> · <size> · SHA-256 <10 chars>… · for this Mac/PC` (host names DaVinci Resolve, Premiere Pro, Nuke, This studio, Any host), recommended highlight for the installer matching the user's OS; state text; button "Add to Color" (primary xs; for .cube LUTs of an installed plugin; "Adding…") or "Remove" (text button, removes from Color); download link with label from `describePluginAsset` (save label). Toasts: "<LUT> is now in Color, under the plugin LUTs." / "...was added, but this plugin is turned off. Turn it on to see its LUTs in Color." / "<LUT> removed from Color."
- Mode dependence: none.

---

## LOCAL_AI

No page of its own. `App.tsx:864` `setActiveWorkspace('LOCAL_AI')` calls `openSettingsAt('local')` and does not change workspace. Same for the Activity drawer and agent tools. Shown in all modes (sidebar description "Models on your computer; opens in Settings"; icon BrainCircuitIcon). Docs: `docs/pages/PAGE_LOCAL_AI.md`.

Result: Settings page (replaces the main area; first-run without a key shows a popup instead) landing on section "On this computer" (hint "Ollama, LM Studio, ComfyUI"; second item in the Settings nav `components/ApiKeyModal.tsx:552`). Leaving via the sidebar closes Settings.

Settings nav, for reference (`ApiKeyModal.tsx:549-558`): AI providers, On this computer, 3D libraries, Agents, Cloud, Publishing accounts, Shortcuts, Startup, Autosave.

Panel (`ApiKeyModal.tsx:724-733`, `components/LocalAiSections.tsx`): H3 "On this computer"; hint "Models that run on your own computer: free, private and offline. Choose one for text in Defaults or under Agents."; tab strip (aria "On this computer"): "Text models" (sub "Ollama · LM Studio"), "Image & video models" (sub "ComfyUI · one-click downloads"), "Draw Things" (sub "Apple silicon"); default tab Text models; footer hint "Everything here runs on your computer. Nothing is billed."

- Text models tab: hero H2 "Text models" + text about running script/breakdown/prompt/assistant features locally (image/video/audio steps still use Gemini when a key is set). Card 1: select "Server" (Ollama, LM Studio, Other (OpenAI-compatible)), input "Address", button "Check"; status ("Checking…", "<server> is running (vX).", Ollama-not-running help with link ollama.com/download, LM Studio "server is off" help, "No server answers at <url>."). Card 2 "Production pipeline connection": line "Current global choice: ..."; select "Model" ("Choose a model…" / "No models installed yet"; options with size and "vision"); buttons "Test" ("Testing…"; disabled without model/server) and "Use globally for text" (becomes "Selected globally"); message line. Ollama only: card "Download a model" (hint about memory and "vision") with list of Qwen 3.5 4B, Gemma 4 4B, Qwen 3.5 9B, Gemma 4 12B, gpt-oss 20B, Qwen 3.6 27B (each with tag, size, memory, vision flag, note, progress bar, error text) and per-row buttons "Download" (disabled when server offline) / "Cancel" / "Use" ("In use") + trash icon "Delete"; plus form "Any model from ollama.com/library" (placeholder "e.g. qwen3-vl:8b") + "Download". LM Studio only: help "Getting models in LM Studio".
- Image & video models tab (desktop only; browser shows "Downloading and running open-weights models needs the desktop app."): hero H2 "Image & video models". Card: input "ComfyUI models folder" (placeholder ".../ComfyUI/models"), buttons "Choose" and "Open"; ComfyUI status ("Checking ComfyUI…", "ComfyUI is running at <url>.", or not-running help with ComfyUI Desktop link); password input "Hugging Face token (only for gated models such as FLUX.3 Klein)" (placeholder "hf_..."), hint about read token. Model list from `data/localModelCatalog.ts`: icon, name + vendor, summary, chips (capabilities, "<n> VRAM", file size, licence chip colour-coded "Commercial use OK" / "Commercial use limited" / "Non-commercial only", "Needs HF token"), button "Download" ("Resume" if partial; disabled without folder, title "Choose the models folder first") / "Cancel" / "Installed" + trash "Delete files" (confirm "Delete the <model> files from <folder>?" confirm "Delete files", danger); optional checkbox "Also download the prompt enhancer (+size): <note>"; progress bar "File i of n . file . x of y . speed"; error text; licence note. Downloads create Task Center entries ("Download . <model>", cancellable).
- Draw Things tab: hero H2 "Draw Things" + text; card: input "Address" (placeholder = default URL), "Check"; status "Checking…" / "Draw Things is connected[ . model: <m>]." / "Not connected."; help "Setup" (4 steps).
- No credits; downloads are large (GB). Settings has its own full inventory (not repeated here).

---

## Not covered / caveats
- Project hub (PROJECT page) internals beyond the team-mode shell: other inventory.
- Settings page other tabs: other inventory.
- `LOCAL_MODEL_CATALOG` entry names not enumerated (built via helper in `data/localModelCatalog.ts`).
- Global chrome (toolbar breadcrumb, sidebar, activity drawer) not included.
- Visual states (dark/light, 1024 vs 1600) not checked live; inventory is from source only.
