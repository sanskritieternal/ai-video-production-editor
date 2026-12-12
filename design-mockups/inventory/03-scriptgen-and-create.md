# 03 - Script Generator group + CREATE group: UI inventory

Paths are relative to `F:\ai-video-production-editor\src`. `file:line` = where the control is rendered. "Auto-save" = the page writes on its own (no Save button). Inventory is read from source, not run live.

## Mode availability (config/uiModes.ts)

| Page id | Simple (beginner) | Standard (advanced) | Pro | Label override |
|---|---|---|---|---|
| SCRIPT_GEN_RUNS / _WIZARD / _LIBRARY / _SETTINGS | no | yes | yes | none |
| SCRIPTFLOW, BULK_QUEUE, VOICE | yes | yes | yes | none |
| IMPORT | yes | yes | yes | Simple: "Upload" |
| DESIGN | yes | yes | yes | none |
| IMAGE_GEN | yes | yes | yes | Simple: "Make Image"; Standard: "Img Gen" |
| VIDEO_GEN | yes | yes | yes | Simple: "Make Video"; Standard: "Vid Gen" |
| SOUND | yes | yes | yes | Simple: "Music" |
| NODES, SCENE_MAP, PREVIS, AVATAR | no | yes | yes | none |
| SET_DESIGN, WORLD_GEN | no | no | yes | none |

- Group label CREATE: Simple "Create", Standard "Build", Pro "CREATE" (uiModes.ts:~170-185). Nav entries: config/workspaceNav.ts:79-109.
- Only IMAGE_GEN receives a `uiMode` prop (App.tsx:9831). Inside it the mode changes ONE string: the Quick Flow hint (ImageGenerationWorkspace.tsx:3685): Simple = "Fastest setup: write what you want, keep the suggested engine, and press Create Image."; other modes = "Start simple. Use the advanced section only when you need tighter control over look, framing, or references." (`isProMode` is declared at :985 but unused.) No other page in this file changes its layout by mode; mode only gates the sidebar entry and label.
- Shared classes: Script Generator uses its own `sg-*` classes (`.sg-page`, `.sg-card`, `.sg-field`, `.sg-input`, `.sg-tabs`, `.sg-master`); most CREATE pages use `app-panel`, `app-card`, `app-button app-primary|app-secondary`, `app-select`, `app-input`, `app-textarea`, `studio-workspace`.

---

## SCRIPT_GEN_RUNS (Runs)

Component: workspaces/script-generator/RunsWorkspace.tsx (App.tsx:10093). Props: `onOpenWizard`. Page shell `sg-page`: header, optional notice, optional New run card, body, footer StatusLine.

1. Header (`sg-page__head`) :188-191
   - H1 "Script Generator runs"; hint "One run is one film: the brief, the research, the bible, the script and the shots, the check, the extras and the import into a project. Open a run to carry on where it stopped."
   - Button primary "New run" (opens card; no disabled state).
2. Notice (`sg-notice`) :193 shown when library loaded and zero niches: "The Library has no niches yet. You can still start a run with the niche General, or import the old folder in Generator settings."
3. "New run" card (`sg-card`, aria-label "New run"), collapsed until "New run" pressed :194-216
   - H2 "New run"
   - Textarea "Topic" (2 rows, autofocus, placeholder "For example: Why kites fly on Makar Sankranti")
   - Select "Niche": "General (no niche rules)" + each Library niche name
   - Radio fieldset "Approval": "Stop after each step" (step-by-step) | "Run all" (run-all; tooltip: app model goes through steps itself, stops at research step because you must open and tick each source)
   - Buttons: secondary "Cancel"; primary "Start the brief" (disabled while Topic is empty)
4. Body (`sg-page__body`) :218-266
   - Empty state (no runs, card closed): "No runs yet. Press New run to start one."
   - Filter bar (`role=search`, only when >=1 run): Search input "Name or topic"; Select "Niche" (All + niche names in use); Select "State" (All + RUN_STATES from scriptgen/runList.ts)
   - Filtered-empty: "No run matches the filters."
   - Table `sg-runs` columns: Run (link-button = name, opens Wizard) | Niche | Planned (`N s`) | Step reached (`n. label`) | Check (text) | Imported | Changed (locale date-time) | actions
   - Row buttons (secondary): "Open", "Duplicate" (copies run, no confirm), "Delete" (confirm dialog title "Delete run": `Delete the run "<name>"? Its brief is deleted with it.`, danger, confirm label "Delete")
   - Sorted newest first by updatedAt.
5. Footer `StatusLine` (script-generator/StatusLine.tsx) :267 - `<ul class=sg-status>` segments: Library counts (niches, structures, styles, music, extras), runs state, settings, AI model description + availability. States: "Reading the Library…", warn "The Library could not be read: <err>". Same footer appears on all four SG pages (Wizard, Library, Settings do NOT all show it: Runs, Wizard, Library, Settings call it - Library at LibraryWorkspace.tsx, Settings via SettingsWorkspace).

Modals: only the Delete confirm (appDialogs.confirmAction).

---

## SCRIPT_GEN_WIZARD (Wizard)

Component: workspaces/script-generator/WizardWorkspace.tsx (App.tsx:10094). Props: `onOpenRuns`, `project` (open project, for step 7), `onOpenProject(area)`. Saves automatically (500 ms debounce, flush on leave).

Empty states (:82-91): no run chosen -> H1 "Script Generator wizard", hint "Open a run to work on its brief.", primary "Go to Runs"; while loading: "Opening the run…".

Layout: header -> step strip -> (Run all panel) -> notices -> two-column body (`sg-wizard`: form column `sg-wizard__form`, side column `sg-wizard__side`) -> StatusLine.

1. Header :235-241: H1 = run name; hint "Script Generator wizard · run created <date>"; secondary "Back to Runs".
2. Step strip `ol.sg-steps` (aria-label "Steps") :242-257: seven buttons "1 Brief", "2 Research", "3 Bible", "4 Script + shots", "5 Check", "6 Extras", "7 Import"; done steps get " ✓". Disabled until predecessor approved (2 needs brief approved; 3 needs 2; 4 needs 3; 5 needs 4; 6 needs 5; 7 needs 5/package approved). Disabled tooltips: "Approve the brief first" / "Approve the package (step 5) first" / "Approve step N-1 first".
3. `RunAllPanel` (only when run's approval = run-all) RunAllPanel.tsx:58-71: card "Run all": primary "Run all the steps" (label "Running…" while busy; disabled when running, all steps done, or no model: reason text - agent route set, or model unavailable), secondary "Stop" (while running). Status lines: progress notice; result notice/warning (stop kinds: research-tick, refused, failed, cancelled, done). Opens the step it stopped on.
4. Agent-route notice (AgentRouteNotice.tsx:33) on step 1 when Generator settings route = "MCP agent": notice "Waiting for your agent" + secondary "Check" + link "Use the app model for this step" + result text.
5. Message line (`sg-notice` / `sg-warning role=alert`) after AI fill/approve.

### Step 1: Brief (WizardWorkspace.tsx:262-299)
- Form card: H2 "Step 1: Brief"; actions secondary "Fill empty fields with AI" ("Asking…" while busy), secondary "Redo all with AI" (confirm dialog title "Redo the brief with AI", confirm label "Redo"; first saves a backup copy of the run if setting "Back up a run before redoing" on). Both disabled when approved, busy, or text model unavailable (tooltip = reason; "Fill the empty fields and the defaults" / "Rewrite every field the model may fill"). No credit figure shown.
- Hint "AI: <model description> (not ready: <reason>). Change it in Settings; the wizard uses the same text model as the rest of the app."
- Approved banner: "The brief is approved. [Reopen it] to change it." (all fields disabled when approved)
- Fields in order (scriptgen/brief.ts:26-51), `*` = required:
  Topic* (textarea), Niche* (select: "General (no niche rules)" + Library niches; "(not in the Library)" fallback), Promise* (textarea), Audience* (textarea), Length (seconds)* (number), Seconds per shot* (number), Format* (select, 16: feature, short, microdrama, commercial, music-video, documentary, social, explainer, audiobook, animated-series, podcast, corporate, game-trailer, arch-viz, travel, devotional), Aspect ratio* (16:9, 9:16, 1:1, 4:5), Narration language* (text), On-screen text (none | key terms | full quotes), Narrator setup (one narrator | narrator plus speaking characters | characters only), Narrator voice (man | woman | boy | girl), Look* (composite: select "Style from the Library" with "Write my own look" + optgroups per style group `<id> <name>`; select "Variation" ("No variation"/"No variations"); textarea "Look line"), Film look (text, optional), Tone* (text), Must include, Must avoid, Preferred sources (textareas), Structure (select: "The niche's default" + Library structures `name (N beats)`), Title card seconds, Chapter banner seconds, End card seconds (numbers), Spoken cards (on | off), Approval (step-by-step | run-all), Extras (checkbox chips: "YouTube metadata" + Library extras with a form; "none" text when empty; unknown ids "(not in the Library)").
  Each field: label, `(default)` marker if app-defaulted, control, help text, inline `sg-issue-error` / `sg-issue-warning`.
- Side column :277-298 (cards, in order):
  a. Shot-count warning card (`ShotWarningCard`, SidePanels.tsx:352; only when a warning) - text + action buttons (drop extra / raise length / switch structure); hidden when approved.
  b. Card "Check": "No errors." or error list; general warnings list; primary "Approve the brief" (label "Approved" when locked; disabled when locked or errors; tooltip "Fix the errors first"); hint about step order.
  c. Card "What the choices mean" (`ChoicesCard`, SidePanels.tsx:320): Niche name + use-when + Must/Never lists + default structure; Structure name + beats list with shares + needs; Look id/name/line; plan line. Empty copies: "No niche rules. The film follows only what the brief says." / "No structure chosen yet."
  d. Card "1_Brief.md": secondary "Copy", secondary "Download"; `<pre aria-label="Brief text">`.

### Step 2: Research (ResearchStep.tsx; two columns)
- Card: H2 "Step 2: Research"; secondary "Draft research with AI" (disabled: locked/busy/no model); approved banner with "Reopen it"; textarea "Research question".
- Card "Search the web" (:153): secondary "Search the web" ("Searching..."), input "What to search for" (placeholder = question/topic); result list with checkboxes "Add <title>" and "I opened <title>" (opened box disabled until Add ticked); primary "Add the ticked (N)".
- Card "From the project's Research page" (:189): toggle secondary button "Import notes from this project's Research page" / "Close" (`aria-expanded`); expanded: H4 "Sources (N)" list with "Bring <title>" checkboxes (disabled if already in), H4 "Notes (N)" list with "Bring the note of <from>"; buttons "Tick all", "Tick none", primary "Bring in the ticked (N)". Below: "Notes the research draft uses (N)" list with "✕" remove per note.
- Card "Sources": secondary "Add source"; table columns Id | Link | Title | Type (select SOURCE_TYPES) | Why it is trusted | Opened (checkbox "I opened <id>", disabled when no link) | remove "✕"; extra row inputs "Edition (publisher, year)", "Page" for citable types.
- Card "Verified facts": secondary "Add fact", secondary "Add canon fact" (tooltip "A fact the story itself invents"); table Id | Fact | Sources (ids input) | Confidence (select CONFIDENCE_LEVELS) | Notes | remove. Inline "Fix: rate it medium" link on confidence issues.
- Card with 3 LinesBox: "Disputed or uncertain", "Do not claim", "Open items for you" (one per line).
- Card "Names, terms and pronunciation": secondary "Add term"; table Term | Meaning | Pronunciation or spelling | Source.
- Card "People, places and things to show": secondary "Add item"; table What | Kind (select SHOW_KINDS) | Why it matters | Facts it rests on.
- Side: card "Check" (errors/warnings, primary "Approve the research"/"Approved"); card "2_Research.md" (Copy, Download, `<pre aria-label="Research text">`); niche research rules card (`NicheRulesCard` "Niche research rules (<niche>)", empty: "This run has no niche, so there are no niche rules." / "This niche has no research rules.", sub-lists "Must (all steps)", "Never (all steps)").

### Step 3: Bible (BibleStep.tsx)
- Card: H2 "Step 3: Production bible"; approved banner; tablist "Bible parts": World | Direction | Places | Characters | Props (`sg-tab`, role=tab).
- World tab: card H3 "World" + secondary "Draft world and direction with AI"; field groups from BASICS_FIELDS; H3 "Universe" (UNIVERSE_FIELDS); H3 "Glossary" with secondary add button, table Term | Meaning | remove; `<details>` "Lore details of the glossary terms (optional)" (closed); H3 "Map and factions": textarea "Map and factions note", input "Factions summary"; `<details>` "Moodboard (UI only)", "Project-wide look", "Film look (optional, section 9a)" (all closed).
- Direction tab: card H3 "Direction (Creative DNA)" + same AI button; DNA_FIELDS.
- Places tab: H3 "Places" + secondary "Draft places with AI" + add; per place card: id, Remove; Name, Time of day (select TIMES_OF_DAY), Description, "Coverage zones (optional: named areas shots can use, separated by semicolons)", "Image prompt (the empty place)".
- Characters tab: H3 "Characters" + "Draft characters with AI" + add; master list (`sg-chars__list`, aria-label "Characters") + detail: buttons "Reset from the brief" (CH-NARRATOR only), AI per-character button (others), "Remove"; main fields + `<details>` "More fields". 
- Props tab: H3 "Props and products" + "Draft props with AI" + add; per prop id + Remove + PROP_FIELDS.
- Optional blocks inside sections: `<details>` "<title> (N, optional)" (open when it has rows) + "Add to <title>".
- Bible rules box (BibleRulesBox.tsx, used in Library Niches): "Bible rules, by section of the bible".
- Side: card "Completeness N of M done" (link-buttons per section "✓/○ <label>", jump to tab); card "Check" (+ primary "Approve the bible"/"Approved"); card "3_Production_Bible.md" (Copy, Download, `<pre aria-label="Bible text">`); niche bible rules card.

### Step 4: Script + shots (ScriptStep.tsx then ShotsStep.tsx stacked; side column = BeatsCard)
- Script card: H2 "Step 4: Script"; approved banner; hint "N shots planned: N cards and N narrated shots…" (aria-label "Shot budget").
- Card "Chapters": secondary "Draft chapter plan with AI"; number "Chapters in the growing beat" (0-8); input "Sentence after the title on the title card"; table # | Beat | Title (about the content) | Summary | Banner sentence (only when framed and cards narrated) | Shots.
- Per chapter card (aria-label "Chapter N scenes"): H3 "Chapter N: <title>"; secondary "Draft this chapter with AI" (disabled when title empty), secondary "Add scene"; per scene: ↑ / ↓ / Remove icon buttons; Slugline; Place (select bible places, "(not in the bible)" fallback); Narrated shots (select 1-3); Facts it rests on (ids); fieldset "In frame" (character checkboxes); textarea "Action (what is seen, present tense, no camera directions)"; "add line" button, per line Speaker select + Words textarea + Remove.
- Side: card "Check" (+ "Approve" button), card "4_Script.txt" (Copy, Download), `BeatsCard` (SidePanels.tsx:384: "Beats (<structure>)", live shot count "under/ok/over !" per beat, niche script-and-shots rules, Must, Never).
- Shots card (ShotsStep.tsx:148): H2 "Step 4: Shots"; select "Who draws the card words" ("The video model (the words are in the picture)" | "The app (the words are placed on top)"); select "Thumbnail shot" ("Automatic" + "Shot N (label)"); card "Seconds count" H3 "<N> s in <N> shots" + secondary "Redo all shots with AI".
- Per chapter card (aria-label "Chapter N shots"): secondary "Draft these shots with AI"; per shot: secondary "Redo shot" ("Writing..."), "Sources for the spoken line (one per line: url | title | tags), or 'No factual claim'", "In frame" checkboxes + "Back to the scene's cast", select "Voice of this line" ("As the script says (<speaker>)" + voices), "Picture prompt (N of 40 words; repeat the locked look of everyone in frame)", "Action (what is seen in this shot)", Key message, Camera angle (words), selects Shot type / Lighting / Camera / Lens (preset lists), number "Yaw (-180 to 180)", "Pitch (-60 to 60)", select camera movement ("none" blank), "Motion (speed and feel)", select "Music cue for the scene" ("Write my own" + Library music styles) + text, "Sounds and ambience", "Leave out (...)" (placeholder "text, a logo"), "Film look for this shot (optional)" (placeholder "off | flashback, or strength 90 | night"), select "Transition out" ("None" + ids).
- Per shot `<details>` "More choices for this shot (frame, weather, eyeline, lens numbers, sound, camera feel, continuity, persona, voice, transition length)" (closed): composition, weather, eyeline, screen side, focal length (8-800 mm), aperture (0.95-32), focus distance (m), audio policy, second movement, focus, camera stability, camera pace, continuity (Auto | Force On | Force Off), director persona, Creative DNA, Visual triggers, "Who speaks this line" (Follow the project | Auto | The video model | A voice provider…), per-character "Outfit of <name>" (Base look + outfits), "Transition length (seconds)" (0.2-5).
- Inline fix links per issue: "Fix" / "AI Fix" (AI one disabled w/o model).
- Side: card "Check" + Approve; card "5_Shots.md" (Copy, Download, `<pre>` first 6000 chars); card "3_Production_Bible.md" (Download, "Download 4_Script.txt").

### Step 5: Check and package (CheckStep.tsx)
- Card H2 "Step 5: Check and package"; package summary line; approved banner with reopen link.
- Card "Errors (N)" with secondary "Fix all" (AI fixes disabled without model); card "Warnings (N)"; card "What the checker looks at".
- Side: card "What the app's importer reads"; card "Approve" (primary "Approve the package", disabled when errors); card "The files" (secondary "Download all", per-file link "<name> (N lines)" download, secondary "Save to a folder" - disabled without desktop bridge, tooltip "Choose a folder; the files are written into a new folder named after the run"); card "Package: <run name>".
- Go-to links "Go to step N, <name>".

### Step 6: Extras (ExtrasStep.tsx, CustomExtraForm.tsx)
- Card H2 "Step 6: Extras (optional)"; secondary AI draft button (only when something wanted); list of extras (aria-label "List of extras") each with status ("not asked for" etc.) and button "Write <name>" (YouTube) / start custom; primary "Skip the extras and finish".
- YouTube form: cards Titles (radio "Recommend title N", inputs "Title N", "Why the recommended one"), Description (Intro, Covers, Caution, AI line, Hashtags, `<pre>`), Tags (textarea), Thumbnail (select "Based on shot", "Text on the picture (two to four words)", fieldset "References" chips, "Picture prompt"), "Pinned comment and upload settings" (Pinned comment, Video language, YouTube category, "Made for kids" select + Why, "AI disclosure" select + Why, "To decide by hand").
- Custom extra form (`sg-card data-extra`): H3 name, "Draft <name>" button, section controls by kind (text, list, options radio, select, chapters pre), errors/warnings lists, `<details>` "<file>" with Download and `<pre>`.
- Side: Check + approve; "YouTube_Metadata.md" (Copy, Download, `<pre>` 5000 chars).

### Step 7: Import into the project (ImportStep.tsx)
- Opens only when step 5 approved. Warnings: "Approve steps 1 to 5 first." / "No project is open. Open or create one, then come back."
- Card H2 "Step 7: Import into the project"; after import: buttons primary "Open the project", secondary "Open Storyboard", "Open Publishing", "Back to Runs"; link "Reopen it".
- Card "What it will do to "<target>"" (list of counts: script words, shots/scenes, characters/places/props, chapters, extra assets, sources, sound notes, leave-outs, moodboard notes, film look, YouTube extra, finished extras, missing pictures) + "These will be replaced:" list.
- Side card "Import": fieldset "Target" radios "Update the open project" / "Create a new project from this package" (disabled with reason text if no project / no desktop); for new: "Project name" input, "Folder: <path|none chosen yet>" + button "Choose folder…"/"Change folder…"; primary Import button (disabled until ready, preview built, target chosen; not busy; not already done). Confirm dialog "Import into this project?" (confirm "Import") when the project already has content.

Modals: confirms (Redo with AI, Import into project, Delete run), no custom modal. Credit cost: none shown; AI steps use the app text model (or MCP agent route).

---

## SCRIPT_GEN_LIBRARY (Library)

Component: script-generator/LibraryWorkspace.tsx (App.tsx:10118). Props `onOpenWizard` (used by "Used by runs" links).

1. Header `sg-page__head`: H1 "Script Generator Library"; right side button secondary "Import from <old folder>" (`aria-expanded`; only on tabs that can re-import: niches, structures, styles, extras) -> opens `ReimportCard` (ReimportCard.tsx; H2 "Import <what> from D:", buttons Close / Try again / Choose another folder… / Read again / primary "Import N" ("Saving…"), per-item checkboxes).
2. Tabs (`role=tablist` aria-label "Library", `sg-tab`): "Niches (n)", "Structures (n)", "Visual styles (n)", "Shot presets", "Music styles (n)", "Extras (n)". Default Niches.
3. Empty library notice when niches+structures+styles+extras all 0.
4. Footer StatusLine.

Common master-detail pattern (`MasterDetail`, ui.tsx:41): left list (`aside.sg-list`): title + count, primary "New" (label per tab), search input "Search <title>", optional header filters, grouped list buttons (label, sub text, optional thumb), optional footer button, empty text; right editor (`section.sg-editor`): H2 name, buttons secondary "Duplicate", "Delete", "Undo changes" (disabled until dirty), primary "Save" (disabled until dirty, or while checks fail - tooltip "Fix the checks first: ..."); `OriginNote` ("Made in the app." / "Imported from <source>[ and edited in the app. A later import leaves it alone.]"); `UsedByRuns` line "Used by runs: <links>|no run yet."

- Niches (NichesTab.tsx; empty: "No niches yet. Add one, or import them from the old folder in Generator settings."): Field "Name"; select "Default structure" ("None chosen"; hint "Set here and nowhere else. The brief can still choose another."); LinesBox rules per section of the niche (labels from NICHE_SECTIONS, "One line each."); Must; Never; `BibleRulesBox` ("Bible rules, by section of the bible", "Every part of the bible").
- Structures (StructuresTab.tsx; list footer toggle button "Frame rules"; empty "No structures yet…"): editor fields Name, Id (read-only, hint "Used in the brief (for example structure: Story_Arc). Fixed once made."), "What it is for"; H3 "Beats" + add button; table # | Beat | Share % from | to | Chapters (1 | 1+) | Card (CARD_KINDS) | What it must do | move/remove (↑ ↓ Remove); field "Also suggested for" chips (aria-pressed toggles). Frame-rules card (toggled): H3 "Frame rules (one set for every structure)", buttons "Reset to the generator's wording", "Save"; table Card | What is added | Where; fields "Applies to films of (seconds or more)", "Shots one card takes".
- Visual styles (StylesTab.tsx; list header: select "Group" ("All groups" + groups), checkbox "Mine only"; list footer toggles "Variation types"; empty "No styles yet…"): fields Name, Id (readonly), Group (datalist), "About this style", "Look line" (hint "Goes into the brief, the bible and every shot prompt…"), "Keep out of the picture (comma separated)", "Suits these niches (comma separated)", "Watch out for", H3 Notes; H3 "Sample picture" (`StylePicture`: buttons "Upload", "Generate" ("Working..."; disabled w/o look line, tooltip "Write a look line first", uses app image model - paid, no credit text), "Remove"); H3 "Variations this style offers" (checkboxes); select "Preview with a variation" ("None (the style as it is)"); table Option | What it changes | Look line with it | Sample picture. Variation-types card: H3 "Variation types (edited once, offered by the styles that list them)", buttons "Add variation", "Save"; table Variation | What it changes | Words it adds | Offered by.
- Shot presets (PresetsTab.tsx; read-only tables): sub-tablist "Shot presets": Camera | Lens | Camera movement | Shot type | Lighting; secondary "Copy all ids as text"; table "Id (what the shot holds)" | "Label (what the editor shows)" | "Adds to the prompt" (movement only) | "Used in runs". Card "Replace an id the app does not have" (aria testid preset-replace): table Id in the shots | Field | Used in | Replace with (select "Pick an app preset") | secondary "Replace"; H4 "Replace an id by name": input "Id to replace" (placeholder "For example golden_hour"), select "Field of the id", button; H4 "Replacements in use" with link "Remove".
- Music styles (MusicTab.tsx; empty "No music styles yet. Add one."): Name, Id (hint "Fixed once made."), Group (hint "For example Calm and warm."), "Mood tags" (hint "Separate with commas."), "Text added to the music cue" (hint "Style, instruments, tempo, mood. Say no vocals when the music sits under a voice."), fieldset "Suggested for niches" (checkboxes).
- Extras (ExtrasTab.tsx; list footer toggle "Built-in checks"; empty "No extras yet…"): Name, "Limits last checked on" (date; stale warning after LIMITS_STALE_DAYS), "What it is for", card "Numbers the check reads" (number fields + button "Put back..." disabled unless custom), H3 "Platform limits and their sources" (table Item | Limit | Source | remove), H3 "Sections and their rules" (name, rules textarea, remove), H3 "Sections (the form of step 6, in order)" (ExtraSectionEditor: ↑ ↓ Remove, Name, Kind select (EXTRA_KINDS or "Rules only (not in the form)"), count/option numbers, "Answers (one per line; empty means yes and no)", "Rules (what the writer, human or model, must follow)", fieldset "Checks" chips, "may be left empty"), textarea "The form the AI fills (kept as written)" (monospace, 10 rows), "What the checker tests (notes)". CustomExtraForm.tsx is the step-6 render of these sections.

---

## SCRIPT_GEN_SETTINGS (Generator settings)

Component: script-generator/SettingsWorkspace.tsx (App.tsx:10119); body `sg-page__body sg-settings`. Header H1 "Generator settings", hint "The Library lives in the app, on this computer. The old generator folder is read once, here; after that you edit in the Library and the folder is not read again."

Cards in order:
1. `AiRouteCard` (SettingsAiStorage.tsx:41) H2 "Where the AI runs": radio "App model" (same text model as the rest of the app) + secondary "Test the app model" (disabled when busy/unavailable; tooltip "Send one tiny request to the model"); radio "MCP agent" (connected agent, e.g. Claude Code) + secondary "Test the MCP bridge" (tooltip "Check that the editor's MCP server is running"). Choice saves immediately.
2. `StorageCard` :108 H2 "Storage": secondary "Export everything"; secondary "Import a backup…" (hidden file input "Backup file", .json); checkbox "Overwrite items I have edited or runs I changed"; select "Run to export" ("No runs yet" disabled) + secondary export-run button (disabled w/o desktop bridge / run; tooltip "Write the run's package files into a new folder"); checkbox "Back up a run before redoing" (setting backupBeforeRedo).
3. Card H2 "In the Library now" (counts of niches/structures/styles/music/extras/runs).
4. Card H2 "Import from the old generator folder (one time)": hint lists folders Niches, Structures, Visual_Styles, Extras; warn "Importing a folder needs the desktop app." when not desktop; primary "Choose the folder…" (disabled w/o desktop or busy; "Reading the folder…"); after read: counts, `<details open>` "N thing(s) to know about", checkbox "Overwrite items I have already edited or made in the app", secondary "Cancel", primary "Import into the Library" ("Importing…").
5. Card H2 "Earlier imports" (list, only when any).
6. `CheckFolderCard` H2 "Check a project folder": primary "Choose a project folder…" ("Checking…"; disabled w/o desktop); result `<details open>` "N error(s): the project cannot be imported until these are fixed", `<details>` "N warning(s)" (open when no errors).
7. Footer StatusLine.

---

## SCRIPTFLOW

Component: workspaces/ScriptFlowWorkspace.tsx (641 lines; root `.scriptflow-workspace`, data-testid `scriptflow-workspace`). Page shell: top bar + 3-column grid (xl: `minmax(260px,1fr) minmax(380px,1.6fr) minmax(260px,1fr)`; below xl stacked, scrolls).

1. Top bar :408-421: icon + H1 "ScriptFlow"; sub "Script -> scenes -> one video prompt per scene -> film, voice or storyboard."; right "Text model: <description>" (tooltip "Change it in Settings -> Text model"); when busy: status pill `<busy text>` + link-button "Stop".
2. Column 1, section aria-label "Script" :425
   - Label "1 · Script"; secondary "Import file" (hidden input `scriptflow-import-input`, accept = SCRIPT_IMPORT_ACCEPT)
   - Textarea aria-label "Script text", placeholder "Paste your script or narration here. (blank lines between paragraphs, or headings like "INT. TEMPLE - NIGHT" or "Scene 2".)"
   - Counter "N words · about N s of narration"
   - Select "Split into scenes by" (aria "Split mode"): "Auto (headings, else dialogue or paragraphs)", "Scene headings (INT./EXT., Scene 1…)", "Paragraphs (blank line)", "Every line", "By length (clip-sized pieces)", "Dialogue (a scene for each speaker turn)"; hint for "words" mode "Pieces of about N words, to match N s clips."
   - Primary "Split into N scene(s)" (disabled while busy)
3. Column 2, section aria-label "Scenes" :451
   - Label "2 · Scenes (N) · N with prompts"; secondary "Write prompts" (sparkles), "Rewrite all from script" (tooltip "Write every prompt again"), "Vary wording" (tooltip "Vary the wording of every prompt, keeping its meaning"); first two disabled when busy/no scenes, third when busy/no prompts.
   - Warning strip when text model unavailable (reason text).
   - Card `scriptflow-cast` "Voices for the dialogue": list `<speaker> (N lines) -> voice name` + explanatory note "As on the Voice page: ...".
   - Empty state: "Paste a script on the left and press Split. Each scene gets its own video prompt, written in the style of the template on the right."
   - Scene cards (`scriptflow-scene`): "Scene N", slugline, speaker chip (`scene-speaker`, "<speaker> · <mood>"), status chip (edited / no prompt / status); icon buttons ↑ (disabled first), ↓ (disabled last), "Merge ↓" (tooltip changes if next speaker differs), Split, delete (danger, "Delete scene"); textarea "Scene N script" (~N s); textarea prompt placeholder "Video prompt (written by AI, or type your own)"; buttons secondary "Write prompt" (disabled without model), "Vary", "Film", "Voice" (opens Voice page with this scene's text).
   - Secondary "+ Add scene".
4. Column 3, section aria-label "Style and output" :516
   - Label "3 · Style"; select "Prompt template" (optgroups by category; "(mine)" suffix) ; buttons "Edit"/"Duplicate" (built-in copies to new), "New", "Delete" (custom only, danger), "Import" (accepts template files incl. VEO Studio's), "Export mine" (disabled when no custom). Inline template editor: inputs "Template name", "Category", "Short description", textarea "Instructions to the AI: who it is, the look, the rules, the length."; primary "Save template", secondary "Cancel".
   - Textarea "Keep the same in every scene" (placeholder "Look, era, palette, main character (e.g. 'a young monk in saffron robes, shaven head'), location…")
   - Selects: Frame (16:9 landscape | 9:16 vertical | 1:1 square), Clip length (4,5,6,8,10 s), "Prompts at once" (1-5), "Clips at once" (1-4)
   - Text-button toggle "Edit the "Vary wording" instructions" / "Hide" (default hidden): textarea + "Reset".
   - Label "4 · Use the scenes": primary "Film all scenes" (video icon; disabled busy/no prompts; opens confirm "N clip(s) of N s at <ratio> will be filmed with <engine>, N at a time. This can use…" - paid, count shown in dialog, no price line); secondary "Put filmed clips on the Timeline" (disabled until a scene has a video).
   - Panel `assemble-panel`: secondary "Assemble rough cut" (disabled busy/no scenes) + toggle "Options"/"Hide options" (default hidden): checkboxes "Filmed clips, trimmed or slowed to each scene", "Narration under each scene" (+ sub-checkbox make missing voices; confirm "...This uses provider credits."), "Subtitles from the script text"; select "Music bed (quiet, under the whole cut)" ("None" + audio media; hint "Make or import music on the Music page to use it here."); select "Between scenes" (Straight cut | Cross-fade 0.5 s | Cross-fade 1 s); summary line "clips + narration + ... placed after what is on the Timeline."
   - Secondary buttons: "Send to Bulk queue" (disabled w/o prompts), "Send to Storyboard (with narration)", "Send to Storyboard (pictures only)", "Voice the narration" (opens Voice page), "Copy prompts"; export buttons ".txt", "Numbered .txt", ".csv", ".json"; danger "Clear scenes" (confirm).

---

## BULK_QUEUE

Component: workspaces/BulkQueueWorkspace.tsx (352 lines). Layout: top bar, optional run-status strip, grid with left settings column and right queue table.

1. Top bar :150-169: icon + H1 "Bulk queue"; sub "Many prompts -> many videos or images, a few at a time. The queue is kept when you close the app."; summary (aria-label "Queue summary") "N rows · N queued · N running · N done · N failed"; run controls by state: idle -> primary "Run N queued" (disabled with 0 queued); running -> "Pause"; paused -> primary "Resume"; running/paused -> danger "Stop" (tooltip "No new row starts; rows already running finish"); running/paused/stopping -> danger "Cancel running" (confirm, stops waiting for running rows); stopping -> "Stopping after the running rows…".
2. Status strip: "Paused - rows already running finish; press Resume to continue." or progress text.
3. Left section aria-label "Add prompts" :174
   - Label "Add prompts"; secondary "Import file" (.txt, .csv, .json); textarea aria-label "Prompts to add" (placeholder "One prompt per line. Or paste a CSV with a "prompt" column (optional aspect_ratio, duration, type, model), or a ScriptFlow export (...)"); primary "Add N prompt(s)" (disabled with none).
   - Label "New rows get": radiogroup "Kind" buttons "Video" | "Image"; select "Model" (aria "Default model"; routes for kind, "(not set up)" suffix) + warning with link "Open Settings"; select "Aspect" (route-dependent); select "Length (s)" (video only); secondary "Apply to queued rows" (tooltip "Give every queued and failed row this kind, model, aspect and length"; disabled when no queued/failed rows).
   - Run settings: number "At a time" (aria "Rows at a time"), number "Extra tries..." (retries; aria "Extra tries for a row that failed in a way that may…"), checkbox "Place results on the Timeline in row order".
   - Label "Spending limit": number "Rows per run" (tooltip "...0 = no limit."), number "Items per session"-style ("Most paid items in one session (0 = no limit)"). Credit cost not shown; limits are the guard.
4. Right section aria-label "Queue" :255
   - Label "Queue (N)"; buttons "Retry failed (N)" (disabled none), "Renumber" (disabled while running or empty; tooltip "Number the rows 1…n in…"), "Clear finished" (disabled none done; confirm), danger "Clear all" (trash icon; confirm).
   - Empty state: "The queue is empty. Paste prompts on the left, import a file, or use "Send to Bulk queue" on the ScriptFlow page."
   - Table aria-label "Bulk queue rows" (windowed, min width 860): # | Prompt (textarea "Prompt of row N") | Kind / model (selects "Kind of row N" Video|Image, "Model of row N", "Unknown: <id>" fallback) | Aspect | Length | Status (queued/running/done/failed, error text up to 160 chars) | Result (thumbnail/"In Media") | Actions: "Retry"/re-make (tooltip "Make it again (a new request)"), "Run" (queued rows, disabled while running), "Media" (opens in Media), remove (trash, aria "Remove row N"). Fields disabled (`locked`) while row is running.

---

## IMPORT (Media page)

Components: workspaces/ImportWorkspace.tsx (16-line wrapper) -> workspaces/media-pro/MediaImportPage.tsx (1278 lines; css media-pro/mediaPro.css `mpx-*`). Simple mode label "Upload". Layout: header, 3 columns (Places | browser | Import settings + preview), footer tray.

1. Header `mpx-head` :973-980: "Import"; "Project <name>" + path (`No project folder selected`).
2. Left `aside` aria-label "Places" :982
   - Primary block button "Choose Files…" (hidden input; text "or drag files here")
   - H4 "Recently Used" (when any), "Favorites" (hint "Pin folders with the star"; per-item "Remove favorite"), "Local" (desktop folder shortcuts; web fallback "Local" group), "This App" ("Project Media (N)" + one entry per bin `<name> (N)`, per-bin "Remove bin" X, tooltip "Remove bin (media stays in the project)"), "Interchange" (segmented tablist "OTIO mode": Replace | Append; block button "Import OTIO Timeline", disabled unless handler supplied; accepts .otio/.json).
3. Centre browser: toolbar: icon buttons "Parent folder" (Backspace; disabled at root), breadcrumb nav (aria "Path"), "Pin as favorite" (aria-pressed), "Reload"; search input "Search" (+ clear X); segmented tablist "Type filter": All | Video | Image | Audio; ghost button "Select All" (disabled when none selectable); select "Sort by": Name A-Z, Name Z-A, Newest first, Oldest first, Largest first, Type; tablist "View": Grid | List; range "Thumbnail size" (110-320, disabled in list view). List view header columns: Name | Type | Duration | Resolution | Size | Modified. States: "Loading folder…", "Folder not readable", empty-picked-source primary "Choose Files…", note "Only the first 5,000 entries are shown." Cards: MediaCard.tsx (checkbox select, thumbnail).
4. Right `aside` aria-label "Import settings" :1198
   - H4 "Import Settings": toggle rows: "Copy to project folder" (disabled unless desktop + saved project folder; note "Files will be copied to the project media folder." / "Available only in the desktop app with a saved project folder. Otherwise, media is imported by reference."), "New bin" (+ input "Bin name" placeholder = suggested name), "Create a new sequence from the selection" (+ input "Sequence name" + select "Order": Selection order | By Name | By Date; note "Clips are appended to the end of…"), "Transcribe automatically" (only when transcription available; note "Video and audio clips are transcribed after import.").
   - H4 "Preview": media preview + definition list Name, Type, Duration, Resolution, Frame rate, Size, Modified, Source, Path, In Timeline; block button "Add to Timeline" (project items).
5. Footer tray (`footer`): selection strip (role list "Selection", chips with remove X), link "Clear selection", hint "Select with the checkbox, Space, or ⌘/Ctrl-click · Enter imports", status line (role=status, "Import failed: <msg>"), primary "Import" ("Importing…" while busy; label "Apply" when only project items; disabled when busy or nothing selectable).

---

## DESIGN

Component: workspaces/DesignWorkspace.tsx (910 lines). Root `.design-workspace`; left rail | canvas | right rail (xl 3-col; stacked below). Presets from utils/designCanvas.ts:7.

1. Header :496-533: H2 "AI Design Canvas"; sub "Compose thumbnails, title cards, posters, lower thirds, and social covers from generated or library assets." Right: preset buttons "16:9" (Landscape 1920x1080), "9:16" (Vertical 1080x1920), "1:1" (Square 1080x1080), "4:5" (Portrait 1080x1350) (active highlighted); secondary "Export" (tooltip "Export PNG to media bin"; disabled while exporting); primary-ish "Timeline" (tooltip "Export PNG and add it to the timeline"; disabled while exporting).
2. Left aside :537
   - H3 "Tools": "Text", "Rect", "Circle", "Duplicate" (disabled with no selected layer)
   - H3 "Templates": "Title Card", "Thumbnail", "Lower Third"
   - H3 "AI Asset": textarea aria "AI Asset prompt" (4 rows); primary "Generate Layer" ("Generating..."; disabled while generating or empty prompt; uses the app image model; cost not shown)
   - H3 "Project Assets": grid of image media buttons (tooltip "Add <name>"); empty: "Generated and imported images appear here."
3. Centre: scaled canvas with element boxes, drag, resize handle (tooltip "Resize").
4. Right aside :703
   - H3 "Layers": list sorted by z (name + type chip), empty "Add text, shapes, AI images, or project assets."
   - H3 "Inspector": nothing selected -> input "Background" (color); selected -> Name; X / Y / WIDTH / HEIGHT numbers; Rotation; Opacity; text layers: "Text" textarea, Size, Color, select aria "Text align" (Left | Center | Right); shape: "Fill" color; buttons "To front", "To back"; checkboxes "Visible", "Locked"; danger "Delete layer".

Modals: none. Mode: none.

---

## IMAGE_GEN (Images)

Component: workspaces/ImageGenerationWorkspace.tsx (5702 lines) + imageGen/ImageModelPicker.tsx (153) + imageGen/ReferenceTray.tsx (243). Root `.studio-workspace` max-w-6xl. Props include `uiMode`.

1. Tab bar (buttons `workspace-tab--active`) :3543-3567: "Generate" | "Moodboard" | "Relight" | "Photoreal Check" | "Director Mode 🎬". Default Generate.
2. Two-column grid `lg:[1.2fr_0.8fr]`: main panel (left/wide) + results aside (right). Director tab spans both columns.

### Generate tab (`section.app-panel`, :3666)
- Hero: H2 "Create Images"; sub "Describe the shot, optionally add a reference, then create a new image."
- "Quick Flow" strip (`image-quick-flow`): "Quick Flow  1. Describe  2. Add references  3. Create" + mode-dependent hint (see Mode section).
- Warning panel when no key and not ComfyUI: "Add your API keys in Settings before creating images."
- Left card `app-card` "Main Idea": textarea "What Should The Image Show?" (placeholder "Describe the scene, subject, mood, and setting..."); `PromptPreview` (final compiled prompt); textarea "What Should It Avoid?" (placeholder "Optional: unwanted styles, artifacts, or details to avoid..."); `ReferenceTray` (title "Reference images": button "Upload", add-by-URL, thumbnails with remove, "Clear", per-model reference limit text, hint lines e.g. FireRed needs at least one reference or moodboard image, "N moodboard images are used where supported" + link to Moodboard tab, edit-variant switch).
- Right card "Quick Setup": "Smart Model Router" (input placeholder "Goal: realistic product shot, fast preview, low-cost variation...", apply button, suggestion chips with ETA, "Active route: <label>"); "Creative Engine" (`ImageModelPicker`: toggle button with `aria-haspopup=listbox`, search input "Search N models… (e.g. "seedream edit", "flux", "local")", reference badge); select "Format" (aspect ratios; disabled if model has none; notes "Uses default ratio for this model.", "Imagen supports standard ratios only."); select "Output Size" (disabled if model fixed; note "Imagen sets its own size; only the aspect ratio can be chosen."); input "Extra Look Notes" (placeholder "Optional look or mood notes...").
- Action row :3895: primary "Create Image" (label "Create Image (N running)"; disabled until `readyForGeneration`); cost chip: ComfyUI "Local ComfyUI - no cost"; BYOK `~$x.xx`; hosted `N credits`; "ETA <t>"; "BYOK" badge; "Final: <prompt, 200 chars>".
- Status box (`status` text) under it.
- `<details>` (closed by default) "Creative Direction & Advanced Options (Look, framing, references, extras)" :3930 containing:
  - Panel "Framing & Camera Feel": `LensSelection` (camera preset, lens preset), `MyLensesControl` (custom lenses), "Camera Feel", "Focus & Lens Feel".
  - "Custom LoRA (Flux / Z-Image)" with "Strength"; "LoRA Trainer (Replicate Fast Flux)" with Subject/Style, buttons "Start Training" ("Working..."), refresh, status.
  - "ComfyUI Local" block (shown for ComfyUI engine): folder hints models/checkpoints, loras, vae, clip; Checkpoint (select, "No checkpoints found"), VAE (optional) + "Use checkpoint VAE", Text Encoder (optional) + "Use checkpoint CLIP", LoRA (optional; "None"; "LoRA overrides CLIP selection."), Strength, "FreeFuse Multi-LoRA" (install hint "comfy node install freefuse"), Steps, CFG, Sampler, Scheduler, Seed (optional), "Denoise (img2img)", "Workflow Mode" (+ "Invalid workflow JSON."), "Patch Mapping" (Positive Prompt / Negative Prompt / Checkpoint / VAE / CLIP / LoRA / Sampler / Latent / Load Image node selects, each "Auto"), "Presets" ("Select preset"), "Workflow Chain" ("Chain templates", "Add chain steps to run multiple workflows (e.g., upscale)."; per-step Prompt/Negative/Checkpoint/Sampler/Load Image node selects), "Auto-Start (Desktop)" + "Auto profile (optional)", "Diagnostics" ("Log buffer empty.").
  - "Characters" chips (project character references to add) and "N moodboard images" + button to Moodboard tab.

### Moodboard tab :4992
H2 "Moodboard"; "Upload style references for consistent visual direction."; upload button, grid of images with remove, "N references" count.

### Relight tab :5053
H2 "Relight"; "Rebuild lighting on an existing image without changing the scene."; "Source Image" (upload / library pick); select "Relight Model" (options "Gemini 3 Pro", "Replicate (Qwen Edit)"); "Preset" (+ "Custom"), "Light Direction", "Light Color", "Intensity", "Softness", "Environment", "Extra Notes"; run button.

### Photoreal Check tab :5265
H2 "Photorealism Check"; "Analyze how photoreal an image feels and get fixes."; "Source Image" (upload/library/"Use for Check"), analyze button, result + status.

### Director Mode tab :3581
H2 "Director Mode (ViMax)"; "AI Director Agent analyzes your script and creates a shot list."; textarea "Script / Scene Description" (placeholder "INT. CYBERPUNK BAR - NIGHT…"); run button (disabled while directing); "Director's Analysis" card (Mood, Visual Theme, Pacing); "Shot List (N)" with per-shot buttons.

### Right aside (all tabs) :5360
- "Latest results": image cards (double-click opens preview modal `assetPreview`); per image: generatedBy, "Download", send-to-Upscale button (label from `upscaleOfferFor('image')`, testid image-send-to-upscale), "Reuse Settings" / "Reuse Prompt", "Copy Prompt", "Animate in Video Gen", (Photoreal tab) "Use for Check".
- "Active jobs" (when any) with "Clear completed".
- "History": rows with "Reuse Prompt" / "Copy"; empty "No iterations yet. Generate to build a history."
- "Library assets": action pills (reference | moodboard | relight | photoreal ["Use for Check"]) choose what clicking an asset does; search input; asset grid with "Download"; "Image only" tag; empty "No library assets found."; "Loading…".
- Modal: asset preview (title, "Close").

Credit cost: shown next to Create Image (credits or BYOK USD; ComfyUI free).

---

## VIDEO_GEN (Video)

Component: workspaces/VideoGenerationWorkspace.tsx (3037 lines). Root `.studio-workspace` max-w-7xl; grid `lg:[1.2fr_0.8fr]`: left `section.app-panel` | right `aside`.

Left panel (:1943):
1. Hero (`workspace-hero`): eyebrow "AI video generation"; H2 "Create Videos"; "Compose the scene, choose the engine, then add only the guides the model needs."; 4 stat tiles: Engine (model label), Duration (`Ns`), Format (aspect), Readiness ("Ready" | "N needed").
2. Row grid `xl:[1.25fr_0.9fr]`:
   - Card "Main Idea" ("Write what should happen in the clip. This should be enough for a first result."): checkbox "Burst Frame (Phil Langer): 20 settings from one start image" (testid burst-frame.toggle; opens `BurstFramePanel`); textarea "What Should The Video Show?" (placeholder "Describe the action, subject, mood, and camera feel..."); `<details>` "Camera: shot type, lens, movement" (closed; suffix " (set)"; note "These add the same camera words the Filming page of a project writes. Leave them on Auto to write the camera yourself."; `CameraChoiceSelects`); `ProjectFilmLookSwitch`; `PromptPreview`.
   - Card "Quick Setup" ("Choose the engine, clip format, and duration. Model-specific controls stay below."): select "Video Engine" (aria; first "✨ Auto (best for the shot)"; optgroups by provider; custom endpoint groups); box "Selected model" (label, capability status, cost estimate `N credits est.` or `$x est.` BYOK, guidance text, badge tags e.g. "Start frame required"/"End frame"); "Format" ratio buttons (testid video-aspect-ratio-controls; or "Source or provider controlled"; note "Only ratios accepted by this model are shown."); select "Duration" (disabled when fixed; "Adjustable for this model." / "Fixed by provider (uses Ns).") ; "Resolution" buttons (aria-pressed, unsupported dimmed with tooltip; "Set by the engine Auto picks" / "Fixed by this engine (...)"; "Need 8K? Make the clip at the highest size above, then use the Upscale page."); box "Request that will be sent" (Duration, Format, Resolution, Frame rate, Audio, References); cost line "Estimated cost: N credits" / "Estimated provider cost: $x".
3. Collapsible `<details class=guides-disclosure>` "Guides, References & Advanced Controls - frames, elements, motion, model-specific settings" :2204 - CLOSED by default (`guidesOpen` false, :755); right-aligned status chip (guideDisclosureStatus; needed/ready). Contents depend on model: "Elements" (input "Add element (e.g., neon signs, rain)" + add), "Element References", "Kling Advanced" (select "Shot Type": dynamic | static | customize | intelligent; etc.), "Storyboard References", "LTX 2.3 Controls" (FPS, select "Camera Motion" None/Low/Medium/High), "Audio-to-Video Controls", "P-Video Controls" (FPS; note "P-Video can run text-only, image-conditioned, or audio-conditioned generations."), "Seedance 2.5 Text-to-Video", "PixVerse C1 Reference", "Start Frame" (upload / library), "End Frame" (note "Optional ending composition for this model."), motion-reference video ("Optional for Kling O3. Enable "Use motion reference video" above to require it."; "Optional: Seedance Omni can use one extra video reference alongside the storyboard images."), "Audio Track" ("<model> requires an audio track." / "Optional: add audio to drive timing, sync, or motion when the model supports it.").
4. Sticky action bar `generation-action-bar` :2726: "Generation readiness" list (Ready / "N item(s) needed" with blocker rows); primary full-width button label `Complete N item(s)` (disabled) | `Generate Video` | `Retry Generation` (disabled until `canStartGeneration`); while generating: secondary "Stop waiting" (testid video-stop-waiting) replaces it; cost box "Estimated Cost" + "BYOK"/"Hosted" chip + "Provider price: $x" or "This generation: N credits ($x)" or "Price estimate unavailable for this model." + detail line; for custom VEO endpoint: input "Resume an existing VEO job (optional)" (placeholder "job_… (leave empty for a new video)"); status box.
Right aside (:2806):
- Card "Latest results": empty "Generate a video to see previews here."; per video: preview, name, generatedBy, secondary "Send to Upscale" (label from `upscaleOfferFor('video')`, testid video-send-to-upscale).
- Card "Library assets": toggle buttons "Use as Start" / "Use as End"; search; asset list (video/image only; "Not compatible" tag); "Loading library assets..."; "No library assets found."

---

## NODES (Node Space)

Component: workspaces/NodeWorkspace.tsx (4710 lines; React Flow graph). Root `.node-workspace`, max-w 1800, flex col: header panel then 3-col grid (lg `320px 1fr`, xl `340px 1fr 360px`).

1. Header panel :4040-4086: icon; H2 "Node Space"; green chip "Studio orchestration"; sub "Modular AI workflows for images, video, text agents, compositing, and finishing."; right: graph-health chip (`graphHealth.label`), execution-mode chip (label + tooltip); primary "Run graph" - label variants "Running", "Locked" (safety locked), "Approve & run" (review gate staged), "Review graph" (safety=review), disabled when `!runActionEnabled || isRunning` (tooltip = block reason or first validation error); secondary "Auto space"; "Save graph file" (tooltip "Write this graph to a file"); "Open graph file" (tooltip "Open a graph file (replaces the canvas)"; hidden .json input); "VEO jobs" (status summary into the run-status text).
2. Left aside "Node library" :4090: header "Node library  N nodes"; search input "Search nodes"; group filter chips "All N" + Inputs / Models & Agents / Generation / Processing / Composite / Outputs each with count; palette lists grouped (hidden when searching/filtered): each item card button aria "Add <label>" with description, port label and tone; Blueprints section (templates): "Text -> Image", "Image -> Video", "Image Polish", "Agent Concept Pass", "VFX Matte Stack", "Two-Plate Composite", "Video Polish", "Video Soundtrack", "Video SFX"; Media section: search input "Search project media" + project/library media buttons (empty "No library assets found."; "Loading library assets..."); node types: Prompt, Camera, Media In, LLM Agent, Image Model, Sampler, Video Model, Music Model, SFX Model, Upscale, Look Filter, Chroma Key, Background Remove, Face Restore, Depth Map, OpenPose, Sketch, RIFE Interpolate, Composite, Output.
3. Centre canvas column :4285-4384: segmented buttons execution mode (NODE_EXECUTION_MODE_COPY: "Local only" | "Mixed routing" | "Provider allowed"; tooltips = descriptions) and run policy (aria "Run mode: <label>", aria-pressed: "Run immediately" | "Review before run" | "Locked"); truth strip `node-mode-truth` ("Routing · <mode>: <desc>", "Run policy · <mode>: <desc>"); amber banners: provider-setup note (when provider nodes), validation errors (first 3 + "+N more"), missing shot-link banner `node-missing-shot`; React Flow canvas with `MiniMap` (pannable, zoomable), `Controls`, `Background` (dot gap 20); custom node cards with inline selects (Model, Aspect ratio, Picture size, Sampler, Composite mode, Depth map model, Face restore model, Language model, Camera Motion).
4. Right aside "Inspector" :4385 (xl only column; spans 2 cols at lg): header "Inspector" + current run-policy label; when media exists button "Verify output durations"; node selected -> name, id, type, description, buttons "Duplicate"/"Delete" (disabled without selection); "Storyboard shot" link card (`node-shot-link`, select aria "Linked storyboard shot": "Not linked" | shots; "Missing shot" + "The linked shot is no longer in the storyboard. Pick another shot or choose "Not linked"."); send-result control (disabled message "No result to send yet. Run the graph first."); "Graph health" (Nodes, Links, Issues counts); "Connections" (Incoming, Outgoing); "Parameters"; `node-capability-contract` "Execution contract" (Provider, Tasks, Inputs, Setup, Output evidence); `node-native-finishing` "Native finishing" (selects aria "Native finish frame" / "Native finish timing", "Frame", "Timing", "Source length"); `node-job-queue` "Durable jobs  N saved" (rows with `<details>` "Trace · N step(s)", buttons "Prepare retry (resume)", "Open output"; empty "No saved jobs yet. Runs appear here and recover safely after restart."); "Run trace" (empty "No run trace yet."); "Latest outputs".
Keyboard: window keydown handler (:1696) for delete/duplicate etc. Credit cost: none shown; provider nodes validated at run.

---

## SET_DESIGN (Pro mode only)

Components: workspaces/SetDesignWorkspace.tsx (3270; exports the shell at :3258) -> workspaces/set-pro/SetProWorkspace.tsx (601) with Viewport3D.tsx (1110), Outliner.tsx, PropertiesEditor.tsx, LibraryBrowserPanel.tsx, ui.tsx; css setPro.css, libraryBrowser.css. The "Classic" tab hosts the old SetDesignWorkspace. Root `.sdx-root` (data-automation-id setdesign-root).

1. Top bar `sdx-topbar` :488: title "Set Design"; tabs `Layout | Camera | Lighting | Assets | Classic` (default Layout; ids setdesign-tab-*); spacer; (non-Classic) icon buttons Undo / Redo (tooltips show last action; disabled when empty), readout `W × H`, primary button "Capture"-style frame save (tooltip "Save the active camera as a reference frame in Media (F12)"; disabled while capturing or no camera).
2. Left panel (`aside.sdx-left`, hidden when viewport maximised) depends on tab; Layout has none:
   - Camera tab: "Cameras" list with "From view" (add camera from view) and "Align to view" (Ctrl+Alt+Num0); active camera: "Focal length" number (mm), lens preset chips (LENS_PRESETS_MM), select "Sensor", select "Format" (OUTPUT_PRESETS: 16:9 1920x1080, 16:9 3840x2160 UHD, 2.39:1 2048x858, 1.85:1 1998x1080, 4:3 1440x1080, 1:1 1080x1080, 4:5 1080x1350, 9:16 1080x1920); note "When locked, orbit, pan, zoom, and walk (Shift+`) move the camera itself."; "Frame" -> "Passepartout" slider; "Reference frame" -> pass segmented buttons (testid setdesign-capture-pass-*), selects "Storyboard" and "Reference", primary capture button, note "Renders the active camera to Media without grids or icons. Clay uses neutral gray; in Depth, brighter means nearer-useful as a structure guide for image and editing…"; copy-camera-prompt icon.
   - Lighting tab: "Place lights" tiles: "Daylight (sun)", "Window light", "Fresnel 1 kW", "Practical", "Fill light"; "Lights in set" (empty "No lights yet.", per-light row with temperature K); "World" -> "Environment" strength; note "The Light tab switches to Rendered mode, showing shadows and light colors as they appear in the reference frame."
   - Assets tab: H "Import": primary "File (GLB, glTF, OBJ, F…)" , URL input (placeholder "https://…/modell.glb") + "Add model from URL"; "Primitives" tiles: Cube, Plane, Sphere, Cylinder, Cone, Torus, Wall, Stand-in, Point Light; "Library" (3D models from library; empty "No 3D models in the library."); `LibraryBrowserPanel` (search "Search…", "Enter key", "Settings", "Searching …", "Nothing found."); "AI tools" note + button "Open Classic".
3. Centre `sdx-main`: viewport header `sdx-areahead`: "Object Mode"; header menus (View, Add, Object, …) and "Overlays" popup (Floor grid, Camera icons, Thirds (camera), Safe areas (camera)); segmented "Gizmo orientation" Global | Local; Snap toggle icon; shading segmented (Wireframe | Solid | Material Preview | Rendered; shortcut Z); `Viewport3D` with floating tool column (Select W, Move G, Rotate R, Scale S, Transform; "Add camera from view", "Walk (Shift+`)"); N-panel sidebar `sdx-vp-sidebar` ("View": Focal length, checkboxes "Lock camera to view", "Number row as Numpad"); toast `sdx-vp-toast`; context menu popups.
4. Right column `sdx-side` (hidden when maximised): `Outliner` ("Outliner", "Scene Collection", rename inline) above `PropertiesEditor` (tabs Output, Scene, World, Object, Camera data/Light data, Material; panels "Format", "Scene", "View", "World", "Transformation", "Object", "Lens", "Camera (Sensor)", "Depth of field" (collapsed by default), "Setup as text" (copy prompt line icon), "Ambient Light", "Light", "Surface"; fields "Resolution", "Background").
5. Status bar `sdx-status`: context key hints (`STATUS_HINTS[mode]`, e.g. "G: Move") and right text "N objects · <camera> N mm · Last: <action>".
6. Classic tab (SetDesignWorkspace.tsx:2175; classic page): header H2 "Set Design", sub "Build 3D scenes, place assets, and capture snapshots for storyboards."; primary "Import Model", secondary "Capture Snapshot"; "AI Director (Copilot)" card (reply text "The director will reply with what changed and ask for clarifications."); left column cards: "Import Assets", "Library 3D Assets" (empty "No 3D assets found in library yet."), "3D Blockout from Reference" / "Image → mesh" (Hunyuan3D/Trellis/Rodin image input; paid, no credit text), "From this project", "Camera Move" (keyframes; Smooth | Linear), "Blender Bridge", "World Model Provider" (warn "Add your World Labs API key in Settings."; "Model"), "Sketchfab Integration" ("API Token"); centre 3D canvas; right column cards: "Storyboard Camera" ("Pick a shot"), "Free Camera FOV (deg)", "Render Engine" ("Quality": Realtime | Cinematic Preview | Final Still; "Exposure"), sun "Azimuth", "Elevation", "Sun power", "HDRI Packs", "Render Presets", "Material Presets", "Grid & Snap" (Size, Div, Snap), "Scene Assets" (empty "Add a model or primitive to get started."), "Selected Asset" (empty "Select an asset to edit."; "Material": Color, Roughness, Metalness, Opacity; "Attribution"), "Lights". Marked secondary: "kept as the Classic tab".

---

## SCENE_MAP

Component: workspaces/SceneMapWorkspace.tsx (867 lines) + shotdesigner/ui/ScenePlanEditor.tsx (533) for the Camera plan view + components/SceneMap3DView. Root `.scene-map-workspace`.

1. Scene tabs row `scene-tabs` :250-: one tab per scene (name; active highlighted); "+ New Scene" (`add-tab`); spacer; segmented `toolbar-segmented` (role radiogroup aria "View"): "Camera plan" (only if `onSetDesignChange` provided; testid scene-map-view-plan) | "2D plan" (default overview) | "3D blockout" (`SceneMap3DView`).
2. Camera plan view (ScenePlanEditor): toolbar "Object ▾", "Template ▾", "From Overview", "Export ▾"; title "Camera Plan"; empty state buttons "Create Room", "Example: Two-Person Dialogue", "Import from Overview"; scale readout "px/m"; "N cameras"; panels "Set elements" and "Cast" (empty "No characters in the project. Place one freely with Character (F)."); "Pl-im" tool hints.
3. 2D plan: left panel "Elements" (H3): "Add Elements" palette (draggable tiles from ELEMENT_TEMPLATES: Character, Prop, Camera, Light, Environment, Area; click adds); H4 groups "Characters", "Props", "Environments" (project references, drag/click to place); canvas with grid (size from scene gridSize), pan/zoom, drag, `zoom-indicator` "NN%"; right panel "Properties" (H3): when an element is selected: "Label", "Position" (X, Y), "Size" (Width, Height), "Rotation", "Color", "Linked Shots" (shot toggle buttons), danger "Delete Element"; otherwise "Select an element to edit its properties".

---

## PREVIS (3D Previs)

Component: workspaces/PrevisWorkspace.tsx (473 lines). Root `data-automation-id previs.workspace`; flex row: left aside w-60 | main | right aside w-72.

1. Left aside :346: title "3D Previs"; primary "Build from storyboard" (testid previs.build; wand icon); hint "Builds each scene in 3D: the room from the slugline, a figure per cast member, a camera per shot (size, angle, move) and the actions from the description."; section "Scenes" (list of scene buttons; empty "No scene yet."); section "Animations": label-button "Import Mixamo FBX / GLB" (accepts .fbx,.glb,.gltf; imported clip names listed); hint "Built in: stand, walk, run, talk, sit, point, punch, fall, wave, look around. Your own Mixamo clips are retargeted onto the mannequin."; section "Set": label-button "Prop from a picture (Trellis 2, paid)" (accepts image/*; disabled/dim until a scene exists).
2. Main: 16:9 canvas (rounded, black) with overlay when no scene (icon + empty text), label badge top-left, busy bar at bottom (spinner + `busy` text); transport row: round primary play/pause (testid previs.play; disabled while busy), range scrubber (0..total), secondary "frames to storyboard"-button (testid previs.frames) and "record animatic"-button (testid previs.record) (disabled while busy); shot strip (h-12; proportional width buttons: label + `SIZE · Ns`); status line text.
3. Right aside :421 (selected shot): "Length (s)" (0.5-30), select "Shot size" (ECU Extreme close-up, CU Close-up, MCU Medium close-up, MS Medium shot, MLS Medium long shot, WS Wide shot, EWS Extreme wide shot), select "Camera angle" (Eye level, Low angle, High angle, Top-down), select "Camera move" (MOVES list), section "In the shot" (cast checkboxes + per-actor action select: Stands, Walks, Runs, Talks, Sits down, Points, Punches, Falls, Waves, Looks around, plus "Mixamo · <clip>"); empty "Pick a shot in the strip under the picture." Credit cost: only the "paid" label on the Trellis prop button.

---

## WORLD_GEN (World; Pro mode only)

Component: workspaces/WorldGenerationWorkspace.tsx (575 lines). Root `.studio-workspace`; header; key warning; grid `lg:[1.2fr_0.8fr]`.

1. Header :262-: H2 "World Generation"; sub "Generate explorable environments with World Model providers, manage results, and save assets."; map icon. Warning panel when no key: "Add your World Labs API key in Settings to generate worlds."
2. Left panel: mode buttons `text` | `image` | `video` (lowercase labels; active primary); input "World Name"; select "World Model" (World Labs options); textarea "Prompt" (placeholder "Describe the world, atmosphere, and key landmarks..."); image mode: "Image Input" with upload label-button ("Upload an image or paste a URL.") + URL input (placeholder "https://...") + checkbox; video mode: "Video URL" input (placeholder "https://...") + "Video uploads are not supported yet, use a URL."; primary "Generate World" ("Generating World..."; disabled while generating; no cost line); status text.
3. Right aside: card "World History" (list of generated worlds with thumbnail, empty "No worlds generated yet."); card "Selected World" (empty "Select a world to manage assets.") with buttons: "Open Viewer (In-App)", "Save All Assets", "Open Viewer (New Tab)" (disabled without view URL), "Add Mesh to Set Design" (disabled without mesh or handler), "Save Mesh (GLB)", "Download Mesh (GLB)" (disabled without mesh), "Save Splat (Full)", "Download Splat (Full)" (disabled without splat), "Save Panorama", "Save Thumbnail", and a disabled tertiary button + note "Mesh conversion is not available in the World Labs API yet."
4. Modal: in-app viewer (title = world name, × close, iframe `title={viewerTitle}`).

---

## AVATAR

Component: workspaces/AvatarWorkspace.tsx (769 lines). Layout: left column library + right column studio.

1. Left card "Avatar Library" :345: input placeholder "Avatar name"; label-button "Upload reference image" (image/*); primary "Create Avatar"; H3 "Saved Avatars" (items select on click, "Delete"; empty "No avatars yet. Add one above.").
2. Right card :418: H2 "AI Avatar Studio"; sub "Generate lectures, podcasts, and animated scenes."; select "Avatar"; select "Model" (OmniHuman (avatar + audio), Creatify Aurora (avatar + audio), Wan Animate Replace (video + avatar), Wan 2.2 Animate (image to video), Kling 2.6 (text or image), Kling Motion Control; plus "<label> (your endpoint)" entries; capability-status line).
3. Mode-dependent blocks:
   - Audio models (omni-human, aurora-fal, endpoints): checkbox/label "Upload audio (mp3/wav)"; "Voiceover Text (optional)" textarea (placeholder "Type voiceover text to auto-generate audio...") + generate-audio button (disabled while generating or empty text); "Uses ElevenLabs voice."; selects "Voice" ("Loading voices..."), "Voice Model" (Multilingual v2, Turbo v2.5, Monolingual v1, "(your endpoint)"), "Output Format" (MP3 etc.).
   - Prompt field "Prompt" (placeholder varies; Aurora: "Optional: add direction for the avatar performance..."); "Resolution" (720p | 480p); "Negative Prompt".
   - Wan: "Optional start image" upload; Resolution (720/480), "FPS", "Reference Frames" (1 | 5), checkboxes (merge audio, go fast), "Frames", "Interpolate output".
   - Kling 2.6: "Aspect Ratio" (16:9, 9:16, 1:1), "Duration" (5s, 10s), checkbox audio; Kling Motion: "Mode" (Standard | Pro), keep-sound checkbox, "Orientation" (Image | Video), motion video upload.
4. Footer button :754: primary-action "Generate" ("Generating..."; disabled while generating or no avatar selected). No credit text.

---

## VOICE

Component: workspaces/VoiceStudioWorkspace.tsx (1916 lines) + components/VoiceTranslateBox, VoiceDubBox, VoiceSelfTestBox, CharacterVoicesDialog, ScriptImportDialog, VoiceLineMemoryRow. Root header + 3-column grid (xl `minmax(280px,1fr) minmax(360px,1.4fr) minmax(280px,1fr)`).

1. Header :1279-1305: H1 "Voice"; sub "Text to speech: pick a voice, speak a script, put it on the Timeline or under your shots."; Edge health pill (testid edge-health: "Edge voices: not checked" | "working" | "down since <date>"; click rechecks; shown when Edge ready); tablist "Voice engine" (VOICE_ENGINE_LABELS: "Edge neural voices (free)", "Azure neural voices", "Windows voices", "Local voices (offline)", "Gemini voices", "ElevenLabs", "MiniMax", "Custom server"); secondary "Character voices" (testid open-character-voices; tooltip "Give each character one voice that the Voice page and the storyboard use"); busy pill + "Stop".
2. Column 1 section aria-label "Voices" :1309: label "Voice"; select "Sample" (standard sentence in the voice's language | first line of my text); compare tray (up to MAX_COMPARE voices; "Clear"; input for line; per voice: play, select "Use for…" ("The main voice" + speakers), remove; secondary "Hear all" testid; "Stop"); engine-dependent list: Edge: search input "Search name, language, style", selects "Language" ("All languages (N)") and "Gender" ("Any voice", Female, Male), checkbox favorites only, list "Edge voices" (select, play sample, favorite star), "Loading voices…", "No voice matches.", error with "Try again", desktop-only note "Open the desktop app to use the Microsoft neural voices."; Windows: list "Windows voices" (note "Windows voices need the desktop app."); Azure: password input "Key", input "Region, e.g. centralindia", "Test"; Gemini: voice list (paid, play sample "uses credits"); ElevenLabs: select "Model", button "Load my voices"/"Reload my voices", input "Voice ID", voice list with preview; MiniMax: input "MiniMax voice ID (empty = default)"; Custom: server settings; paid engines show link "API keys in Settings"; local: install/engine note.
3. Column 2 section aria-label "Text" :1467: label "Text"; counter "N characters · N words · ~N s"; textarea aria "Text to speak" (placeholder "Type or paste what the voice should say. Blank lines split it into separate clips. Write [pause 1s] for silence."); row: select "Make" (One clip | One clip per paragraph | One clip per line; disabled in speaker mode), secondary "Import script file" (testid voice-import-script-input), "use storyboard narration" button (when narrated shots exist), primary "Speak" / "Speak N clips" (disabled while busy or no pieces); card testid voice-speakers (when script has `Name:` lines) "Speakers (N)": checkboxes "Use character voices", "Read speaker names as text" (note "The names and colons are read as written, with the main voice."), per speaker select voice / voice-id input / locked-voice chip + play; "On the Timeline:" checkboxes "a track per speaker", "natural gaps between turns", "cut the quiet round each line", "level the speakers" (testid voice-dialogue-options); collapsible "Pronunciation:" (default closed; table Write | Say as | Used for | Match case; buttons "Add word", "Import", "Export"; checkbox "Give these words to transcription" testid voice-key-terms); `VoiceSelfTestBox` "Test the voices:" ("Test", "Copy report", "uses credits"); collapsible "Script tools:" (warnings list testid voice-script-warnings; buttons "Pause 1 s", "Beat", "Long pause", "Interrupt", "Shown | spoken"; select "Longest piece" (Automatic | N characters); `VoiceLineMemoryRow`); `VoiceDubBox` ("Dub a clip:", "Use these lines", "Keep each speaker's own voice", "Make voices from the clip…", "Place the dub on the Timeline", "Subtitles…" menu SRT / WebVTT / ASS (words highlighted)); `VoiceTranslateBox` ("Translate:", "Match the time", "Same meaning", "Translate", "Stop", "Use this translation", "Shorter"); tuning sliders (Edge/Azure/Windows: Speed %, Pitch Hz, Volume %; MiniMax/Custom Speed; local/Gemini Speed/Volume ranges); collapsible "If the free Edge voices fail:" (default closed; selects "When they fail", "Backup engine", "Backup voice for <language>" with Automatic options). Language warning `voice-language-note`.
4. Column 3 section aria-label "Clips" :1750: toolbar: select caption shape; select "All captions…" (CAPTION_FORMATS); secondary "Convert all"-style plan button (disabled w/o plan), "Check all", "All to Timeline", "Check voices", "Clear"; `<details>` testid caption-look "Caption look for ASS files: <style>"; drift note with "Hide"; empty state "Clips you make appear here. Play them, then add them to Media or the Timeline."; per clip card: text (2-line clamp), speaker chip (clip-speaker), status "Speaking…"/"Waiting…", drift chip (clip-drift), "word times" chip, audio player, select "Captions…", take ← / → buttons, "Clean voice", new-take button, "Add to Media" (disabled once added), "Check", "Change voice" (opens convert panel: select "Change into" (characters "(locked voice)", "An ElevenLabs voice id…"), input "ElevenLabs voice id", checkbox "Remove background noise first (ElevenLabs)", button "Change voice"), "Timeline", download icon, remove "×"; check result shows "Heard:", "Meant:", "Not heard:" with word-add buttons. Footer "Storyboard narration": "Record missing lines", "Record all again", "Place under shots", "Open Timeline".
5. Modals: `ScriptImportDialog` (imported script, purpose "one batch of voice clips"), `CharacterVoicesDialog` (title "Character voices"; buttons "Export voices", "Import voices…", "Close", "Cancel"; sections "Reference voice" ("Choose a clip from the Media Bin…", "Remove the reference"), "Design a voice from a description" (needs ElevenLabs key; "Uses ElevenLabs credits. Nothing stays in your account until you choose a voice."), "Make a voice from samples" ("Add from Media…", "Reading…", Play, Remove, "No clips yet.", "Uses your ElevenLabs plan. To remove the voice later, delete it in your ElevenLabs account."), "Compare the voices", "Replace with the Voice page voice").
Credit cost: no price numbers; paid engines flagged (tooltip "Play a sample (uses credits)", VoiceSelfTestBox "uses credits"; `engineIsPaid`).

---

## SOUND

Component: workspaces/SoundWorkspace.tsx (234 lines) + workspaces/sound-pro/ (SoundBrowser.tsx 558, ui/Views.tsx 363, ui/SoundTimeline.tsx, ui/ChannelStrip.tsx, ui/InsertEditor.tsx, ui/Panels.tsx, ui/widgets.tsx, sound.css; engine/ for DSP). Simple mode label "Music". Root `.snd.snd--<view>` (data-sound-view).

1. Top bar `snd-bar` :200-227: icon + "Sound"; segmented group aria "View": "Fairlight" (tooltip "Console with EQ, dynamics, bus assignment, and loudness") | "Pro Tools" ("Edit and Mix windows, tools, edit modes, automation") | "Studio" ("Dedicated view for AI audio, stems, mix checks, and output") (testids sound-view-*); play/stop icon button (testid sound-transport-toggle, tooltip "Play / Stop (Space)"); timecode (sound-timecode); button "+ Track"; hint "Loading audio…"; errors ("N audio file(s) could not be loaded", audio error, last error role=alert click-to-clear); right: view hint, secondary "Edit page" (only when handler supplied).
2. Keyboard (:152): F1-F4 edit modes (Shuffle, Slip, Spot, Grid), F6/F7/F8/F10 tools (Trimmer, Selector, Grabber, Smart), Ctrl/Cmd+= toggles Mix window, Delete/Backspace, B split, +/- nudge, A toggle automation.
3. Shared browser `SoundBrowser` (left panel in each view): tablist "Sound browser": "Generate" | "Library" | "Mastering".
   - Generate: tablist "Generate": Voice | Music | SFX | Stems. Voice: select "Voice provider" (ElevenLabs, Minimax Speech 02 HD, Your voice endpoint), `<details>` "Voice settings" (Voice ID, Model, Output / Voice (optional)), primary "Generate voice" ("Generating…"). Music: select "Music provider" ("Google Lyria 2 · short cue", "Sonauto v3 · full song"), Duration, checkbox "Instrumental", primary "Generate music". SFX: select "Sound effects model" ("Lyria 2 · from a description", "Mirelo SFX 1.5 · follows the selected video clip"), Duration, "Variants", primary "Generate sound effect(s)" and "Mirelo" button (disabled without a selected video clip). Stems: select "Separation model" ("Demucs · vocals, drums, bass, other", "SAM Audio · one sound you name"), "Split a mix into vocals, drums, bass and other with Demucs.", Quality (Fast | Balanced | Quality), checkbox "Also return everything else", "Use selected clip · <name>" button, SAM presets (aria "Sound presets"), primary "Separate"/"Isolate" buttons.
   - Library: "Project" (Timeline, Stems lists with add-to-timeline / use-as-source buttons; empty "No audio in this project yet - generate some or import it on the Media page."), "Library" ("No library audio found.", "Loading library…").
   - Mastering: `AudioMasteringPanel` (component).
   - Footer status line (role=status).
4. Fairlight view: `FairlightView` = browser + SoundTimeline + channel strips (ChannelStrip: Inserts: Compressor, Gate, Limiter, Delay, Dialog Pro; Dynamics; Sends; Auto; Role; Master) + Panels (Loudness (EBU R128) with LUFS, LRA, True Peak dBTP; ADR-Cues table with "+ Cue", Role, Text, empty "No cues yet. Select a range with the Selector and choose + Cue."; video frame viewer, "No image at this position"). `InsertEditor` per insert.
5. Pro Tools view: toolbar toggles "Edit" | "Mix" windows (testids sound-pt-window-*), edit-mode buttons (Shuffle/Slip/Spot/Grid), tool buttons (Trimmer/Selector/Grabber/Smart), select grid (testid sound-grid), "Automation" toggle, zoom − / +, selection readout "Selection <t> – <t>" + "Delete selection", "Crossfade", "Split", spot dialog ("Place" button), dialogue preset select with "Polish dialogue" and preset hint; table rows per track with S / M / lock, role select; "+ Aux".
6. Studio view: track table (Track index, Track, Bus, Fader, Clips; S/M/lock; Role select), buttons "Assign Stems", "Duck Music Under Dialog −10 dB", "Mix Check" (measure; primary), "Output": "Normalize to … LUFS" checkbox, "Include stems (dialogue, music, effects, ambience)" checkbox, primary mixdown ("Placed in the media pool."); warnings "Bus missing – "Assign Stems" creates it." and "Role –".
7. Empty state in timeline: "No audio tracks. Use "+ Track" or create audio in the Studio browser."
Credit cost: not displayed (provider runs via fal/ElevenLabs/Replicate).

---

## Not covered / caveats

- Read from source only; nothing run live. Dynamic label strings built from data (Library item names, model option labels, preset lists) are described, not enumerated.
- Not enumerated micro-options: ImageGen ComfyUI sub-forms and workflow-chain node selects (listed by name only); VideoGen per-model advanced blocks (listed by heading); Voice ElevenLabs/Gemini/custom-server sub-forms; Sound ChannelStrip/InsertEditor parameter knobs; Set Design PropertiesEditor field-level controls and Viewport3D internal gizmos; Scene Map ScenePlanEditor menu items; MediaCard internals.
- Credit/cost display exists only on IMAGE_GEN (credits / BYOK USD / local-free), VIDEO_GEN (credits / BYOK USD, per model), and confirmation dialogs in SCRIPTFLOW (film, paid narration). All other pages show no price.
- `studioToolIdsForMode` (workspaces/studioToolsRegistry.ts) can add extra tool pages per mode beyond the lists above; not inspected here.
