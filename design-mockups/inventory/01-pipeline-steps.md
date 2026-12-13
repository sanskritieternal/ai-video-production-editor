# 01 Pipeline steps: UI inventory (Project work hub)

Source: `src/workspaces/ProjectHubWorkspace.tsx` (shell, ~L12284-12816), `src/workspaces/project-hub/phases.ts`. Line refs of phase sections are approximate (+-2).

## Hub shell

### Step catalogue (phases.ts L10-23, descriptions L28-40)
Order / label / hint (kind): 1 Script "Write the story base"; 2 World "World rules and lore · optional"; 3 Concept "Cast, sets, props and style"; 4 Storyboard "Shots and frames, scene by scene" (tools: Director "Shot list with cinematic direction", Scene Wall "Reels and scene cards for long scripts" - kind=tool, parent Storyboard, not numbered; Scene Wall shown only if `canUseSceneWall`); 5 Filming "Film the frames, scene by scene"; 6 Review "Continuity check and approval"; 7 Marketing "Posters, thumbnails, promo"; 8 Publishing "YouTube details and finished extras · copy out"; Team "Sync, chat and meetings" (tool, parent Script; own mode `teamMode` where it is the only phase). `allowedPhases` prop can filter the list. phases.ts:12-23, ProjectHubWorkspace.tsx:524,532,12124.

### Layout (L12284-12498)
- Root `.project-hub` (+`--team` in teamMode). Scroll container `.project-hub__scroll` (re-keyed per activePhase) > `.project-hub__inner` (`--chat` modifier when AI chat open).
- Overlays: `StyleReferencePicker` (L12288); loading banner `.project-hub__loading` role=status, spinner + text (default "Working…"); if text starts "Generating required character angles" a "Run in background" button (L12290-12296).
- Error banner `.pk-alert--danger` role=alert with message (truncated 400 chars) and "×" Dismiss button (L12302).

### Left rail `<aside class="project-hub__nav" aria-label="Project navigation">` (L12307), top to bottom
1. Head: kicker "Project"; title `<h2>` = storyBible.title, else project folder name, else "Untitled Project" (L12151); button "Switch project ›" (hidden in teamMode or without onOpenWorkspace; opens PROJECTS workspace).
2. Progress cards (aria-label "Project progress", L12314-12326): three buttons, each = label + percent ("—" if null) + bar + sub-label (+ " · done/total" except Setup). Tooltip = metric.detail. Class modifier = metric.state.
   - Setup: click -> Concept. Sub-label "Setup ready" / "Setup in progress".
   - Production: click -> Filming. Labels: "Production not measurable", "Production not started", "Production in progress", "Production complete".
   - Delivery: click -> EXPORT workspace; disabled without onOpenWorkspace. Labels: "Delivery status unavailable", "Delivery not applicable yet", "Delivery not started", "Delivery in progress", "Delivery created", "Delivery needs attention".
   - Source: src/services/projectProgress.ts.
3. Format select (L12329): kicker "Format"; `<select class="app-select app-select--compact">` options = PRODUCTION_FORMATS (src/data/productionFormats), default 'feature'; changing sets storyBible.productionFormat (also drives default aspect ratio, L703). Hint line below: "{tagline} — {description} Typical shot: about {n} s."
4. Commercial subject select (only when format = commercial, L12346): label "Commercial subject"; options: "None (general commercial)" + COMMERCIAL_SUBJECTS; hint = subject hint or "Optional: adds a camera guide line for product, fashion, food, sports, car or property films."
5. "AI Chat" button (shown if `chatPanel` and not teamMode, L12367): step dot "·", sparkles icon, hint "This project's conversations · optional"; toggles chat panel (aria-pressed); tooltip "Chat with the AI about this project. Optional."
6. Step list `<ol class="project-hub__phases">` (L12385): one button per step (only kind='step'; in teamMode only Team): number or "✓" when done and not active; icon; label; hint (PHASE_DESCRIPTIONS); small dot (tooltip "Key phase for this format") when format emphasises the step. Active = also highlighted when a child tool is open. Done rules (L12142): script has text; world has any content; concept any reference has image; storyboard any shot has image; filming any shot has video; review has feedback; marketing any extra asset image; publishing has titles/description/extra docs. Clicking closes chat and switches step.
7. "Next step" card (L12411): kicker "Next step" or "Ready to produce"; title = first incomplete readiness item label or "Foundation is ready"; text = its detail, else "Continue with {next}." / "Review the final pass or export when the cut is ready."; buttons: primary item action (labels: "Open Settings" [Generation route], "Add References" -> Concept, "Open Storyboard" [Shot plan], "Complete Storyboard") and tertiary "Open {nextPhase.label}".
8. `<details>` "Setup checklist · n/4" (collapsed by default, L12436): 4 rows (✓/○, label, detail or "Ready", click runs the same action; disabled if no action): "Generation route", "Visual references", "Shot plan", "Storyboard coverage" (projectProgress.ts:60-63).
9. `<details>` "Tips for {format label}" (only if format has tips/suggestions; collapsed, L12453): bullet list.
10. "Team & sync" tertiary button (hidden in teamMode or if team not allowed; `is-active` when on Team) -> Team tool (L12462).
- AI chat section `.project-hub__chat` (aria-label "Project AI chat") renders `chatPanel` beside content when open (L12470).

### Project header / phase-nav (L12474-12497)
- Kicker: "Step {n} of {total}" or "{Parent} · tool" (for Director/Scene Wall/Team); `<h3>` active step label; `<p>` PHASE_DESCRIPTIONS.
- `.project-hub__phase-nav`: in tool mode one button "‹ Back to {Parent}"; else "‹ {Previous step}" (hidden at first step) and "{Next step} ›" (text style; hidden at last step).

### Step content mounting (L12499-12548)
script -> ScriptPhase; team -> TeamPhase; worldbuilding -> WorldbuildingPhase; director -> DirectorPhase; concept -> ConceptPhase; scene_wall -> SceneWallPhase; storyboard -> StoryboardPhase; filming -> FilmingPhase; publishing -> PublishingView (onEdit goes to Marketing); marketing -> MarketingPhase; review -> ReviewPhase.

### Hub-level modals (rendered after content)
- Review shot-plan changes dialog (`pendingDirectorApply`, L12550): role=dialog `director-plan-preview-title`. Header "Review shot-plan changes" / "Nothing changes until you apply this validated preview." + "Close". Body: 4 stat tiles ("proposed shots", "existing affected", "media records preserved", "scene coverage" = count or "All"); info alert "{n} affected existing shot(s) ..." when media replaced; camera-notes alert listing rule findings (warnings) when any; one card per proposed shot (label, shot-type chip, description, prompt, "Existing frame/video retained"). Footer: "Keep current plan" (close), primary "Apply validated plan" (applies, selects first scene if scoped, goes to Storyboard).
- ShotInpaintModal (L12603), RelightModal (L12609, opens only when activeRelight), Compare Versions modal (L12640; shown if >1 version): title "Compare Versions — Shot {n}", "Pick two versions to compare side by side.", "Swap", "×"; two panes each with Version select ("Version {i} (current)"), "Set Current", "Full View", image or "No image". CharacterSheetModal (L12760, when activeCharacter), FullResModal (L12789), LibraryPickerModal (L12795), LiveConversation (L12806, Director voice, when isDirectorVoiceOpen). Details of these are under "Modals" and "CharacterSheetModal" below.
- NewProjectModal (src/workspaces/project-hub/NewProjectModal.tsx, 58 lines; not mounted in the hub shell, used by project list flows): overlay click closes unless creating; title "New Project", sub "Name it, then choose where to save it."; "×" close; label "Project name" input (placeholder "Untitled Project", autofocus, Enter creates); hint "You'll be asked to pick or create a folder to save it in."; error text; "Cancel"; primary "Choose Folder & Create" ("Creating…" while busy). Credits: none.
- FullResModal (FullResModal.tsx:1-19): header title or "Full View", "×"; image; click backdrop closes. LibraryPickerModal (LibraryPickerModal.tsx): "Asset Library" / "Pick an image from recent projects."; search placeholder "Search assets or project names..."; states "Loading assets..." / error / "No assets found."

### Filming
See `FilmingPhase.tsx` (src/workspaces/project-hub/FilmingPhase.tsx) - inventoried elsewhere. Header/phase-nav as in "Project header" above: kicker "Step 5 of N", title "Filming", hint "Film the frames, scene by scene", nav "‹ Storyboard" / "Review ›".


# Part A: Script and World step UI inventory

Sources: `SP` = src/workspaces/project-hub/ScriptPhase.tsx. `WP` = src/workspaces/project-hub/WorldbuildingPhase.tsx (thin wrapper; all UI is in `PWP` = src/components/ProjectWorldbuildingPanel.tsx). `PIB` = src/components/PackageImportButton.tsx. `FLP` = src/components/FilmLookPanel.tsx. `FLD` = src/components/FilmLookDriftCheck.tsx. `WCP` = src/components/WorldChipPicker.tsx.
Credit key: FREE = local only. API = calls a text/vision model (may cost credits).

## Script

Layout (SP:629): `.script-page` > top bar `.script-page__bar` (L630) + body `.script-page__body` (L715) = left inspector `<aside class="script-page__inspector">` (L716) + right editor `.script-page__editor` (L1202). No footer/back/next buttons in this step. Wrapper chrome (phase tabs) lives in ProjectHubWorkspace, not here.
Feature flags (ProjectHubWorkspace.tsx:583-584): `canGenerateScript` = isFeatureEnabled('script-generation'); `canAnalyzeScript` = isFeatureEnabled('script-analysis'); `canUseSceneWall` prop (default false).

### Top bar, left (SP:631-641)
- Segmented radiogroup, aria-label "Script mode" (L632):
  - "Editor" (always; sets scriptInputMode='paste'; default active)
  - "AI Writer" + wand icon (only if canGenerateScript; sets 'generate')
- Stats text (L638): `{N} words · {M} scenes` (scenes = lines starting INT./EXT./INT/EXT./EXT/INT./I/E.) or "No script yet" when script empty.

### Top bar, right (SP:642-713), in order
1. `<details>` menu, summary button "Text: Project" / "Text: Global" (sparkles icon; title "Choose a text connection for this project") (L643-677). Panel:
   - Label "Project text connection"; select aria-label "Project text provider": option "Use global setting" + one option per PIPELINE_TEXT_PROVIDERS `{label} · {connectionType}`. Choosing a provider sets storyBible.pipelineTextOverride (enabled, local-server also stores model); "global" clears it.
   - Status line (describePipelineTextSelection); warning hint with availability.reason when provider unavailable.
   - Hint: "Saved with this project without credentials. Image and video providers are unchanged. No automatic paid fallback."
   - FREE (setting only).
2. Hidden file inputs (L678-681): script (.pdf,.docx,.xlsx,.xls,.csv,.txt,.md,.json), scene-wall PDF (.pdf), images (image/*, multiple), moodboard PDF (.pdf).
3. `<details>` menu "Import" + PDF icon (L682-695), role=menu, items:
   - "Script file (PDF, DOCX, TXT…)": opens script file picker (handleScriptUpload). Parses file into editor. FREE (OCR/parse local; see handler for any model use).
   - `PackageImportButton` item "Script package folder…" (busy label "Reading the folder…"; disabled while busy). Picks a folder (desktop app only), reads .md/.txt/.markdown/.fountain + `Extras/`, shows preview dialog (PIB:104-145). FREE ("Nothing is generated by the import"). Menu closes on done.
   - "PDF → Scene Wall (1 click)": only if canUseSceneWall; picks PDF -> handleOneClickSceneWallPdfImport. Likely API (scene wall analysis).
   - "Images → Script": disabled if !canGenerateScript; picks images -> handleScriptImageUpload (generateScriptFromImages). API.
   - "PDF → Moodboard": picks PDF -> handlePdfMoodboardExtract (extracts page images into moodboard). FREE (extraction).
4. Only if script non-empty AND canAnalyzeScript (L696-701):
   - "What's next?" brain icon, title "Suggest the next story beats" -> handleSuggestNextBeats. API. Result shows Plot Suggestions overlay.
   - "Script Doctor" clipboard icon, title "Plot holes, dialogue notes, golden shots" -> handleAnalyzeScriptQuality. API. Result shows Script Doctor Report overlay.
5. If canAnalyzeScript (L702-712): primary button "Analyze Script" sparkles icon, title "Extract characters, locations and assets from the script"; disabled when script blank -> handleAnalyzeScript. API.

### Left inspector (SP:716-1200): two collapsible sections

#### Section 1: "Story Bible" (small: "Title, logline, personas and style") `<details open>` default OPEN (L717-1061)
Fields in order:
- "Project Title" text input, placeholder "Enter project title..." (storyBible.title) L720-729
- "Logline" textarea 3 rows, placeholder "In a world where..." L730-739
- "Director Persona" select aria-label "Director persona" (options = directorPersonas list: built-in BASE_DIRECTOR_PERSONAS first is "None", plus custom; value 'custom' reveals prompt field) L740-754. Under it small text: "Style inspiration only. {persona summary}"
- Collapsible `<details class="script-more">` "Persona import, stacks and custom prompt" default CLOSED (L758-973). Contents:
  - Text button "Import Personas (JSON)" / "Hide JSON Import" (toggles panel)
  - Text button "Clear Custom" (only if storyBible.directorPersonas non-empty)
  - Import panel (when open): textarea 4 rows, placeholder `Paste JSON: {"id":"precision-thriller",...}`; error text (e.g. "No valid personas found. Ensure label + prompt are set." / "Invalid JSON. Paste an object or array."); button "Add Personas" (merges new ids)
  - If persona == 'custom': label "Custom Persona Prompt", textarea 3 rows, placeholder "e.g., minimalist framing, clinical lighting, slow push-ins, restrained color"
  - Box "Persona Stacks" (L839-946): text button "Use Current" (copies current persona/camera/lens/lighting into form); inputs: text "Stack name"; select persona (directorPersonas); select camera (CAMERA_PRESETS); select lens (LENS_PRESETS); select lighting (LIGHTING_PRESETS, spans 2 cols); button "Save Stack". Saved stacks list: name, line "Director: … · Camera: … · Lens: … · Light: …", three text buttons "Apply to All Shots" (green, rewrites all shots, FREE), "Load", "Delete". Empty state: list simply absent.
  - Nested `<details class="script-more">` "Project group and subgroup" default CLOSED (L947-971): "Project Group" input (placeholder "Client / Show / Franchise"), "Subgroup" input (placeholder "Campaign / Season / Batch"). (Nested inside the Persona Stacks box.)
- Visual style tabs (role=tablist aria-label "Visual style") L975-979: tab "Art style" (default) / tab "Film look" (+ " ●" when a film look is set). When Art tab active and film look set: faded text "Film look: {description}".
- Film look tab (styleTab==='film'), L980-989:
  - `FilmLookPanel` (FLP), see below.
  - `FilmLookDriftCheck` (FLD) only when a film look is set.
- Art style tab body (L990-1047; wrapper is `hidden` when film tab active):
  - Label "Visual Style" + text button "Presets" (palette icon) toggles preset grid.
  - Preset grid (showPresets, default closed): heading "Visual Style Presets"; grid of thumbnail buttons (RICH_STYLE_PRESETS, image + label overlay; max-h 300px scroll). Click = addPreset(prompt), setVisualStyle(prompt), closes grid. FREE.
  - Textarea 3 rows, placeholder "e.g., Cyberpunk, Neo-Noir..." (saves selectedStyle).
  - Conditional note when styleLock: "Style lock on: {medium}. Photo wording (camera body, lens, “studio”, “photo of”) is left out of image prompts."
  - Conditional note when worldLook set: "World → Look is added to every image prompt{, with N thing(s) to keep out}."
- "AI Suggested Styles:" (art tab, only when styleSuggestions non-empty) L1048-1059: pill buttons with sparkles, click = addPreset(style).

##### FilmLookPanel (FLP:37-161) contents, data-testid film-look-panel
- Intro paragraph: "The art style says what the picture is made of. The film look says how it is rendered: colour, tone, texture, air and lens. It is added to every picture and video prompt of this project."
- Checkbox "Lock film look" (top right). When locked: explanation paragraph; if library changed: status text + link button "Refresh from library".
- Checkbox "Adapt the film look to each scene (night, day, inside, outside)" (tooltip explains; not frozen by lock).
- Blend slider (only if a secondary look set): label "Blend", range (disabled when locked), text "{100-share}% primary, {share}% secondary" or "Primary with a lighter touch of the secondary"; link "Back to a lighter touch".
- "Strength" range 0-100 step 5 (disabled when locked) + "{n}% · {band label}"; text button "Clear film look" (disabled when locked or nothing chosen).
- Chips row: "No film look chosen." or chips "{Primary|Secondary|Layer} {label} ×" (× hidden when locked).
- Type filter buttons (aria-pressed): "Complete looks" (default), "Palettes", "Atmosphere", "Film and medium", "Tonal", "Optical", "All"; search input "Search film looks"; helper note per type (e.g. "A whole look. Pick one as the primary and, if you like, one lighter secondary.").
- Look grid (2-3 cols, max-h 340px): gradient swatch tile + label + role ("Primary"/"Secondary"/"Layer"; type name in All view). Click selects (disabled when locked). Small "2nd" / "Not 2nd" button on complete looks when a primary exists. Empty: "No film look matches."
- Warnings box (advice only) + "These are advice only. You can keep the combination if it is what you want."
- Collapsible `<details>` "Prompt preview · {describeFilmLook}" default CLOSED; shows prompt text or "Nothing is added to the prompts."
- All FREE.

##### FilmLookDriftCheck (FLD)
- Button "Check the pictures for look drift" (busy: "Measuring pictures…"; disabled when busy or 0 shot pictures); text "{n} shot picture(s) to compare"; result paragraph (+ "Could not read the picture of shot N."). FREE (local pixel measure).

#### Section 2: "Moodboard" (small: "Style references for preproduction") `<details>` default CLOSED (L1062-1200)
- Intro "Collect style references for preproduction." + text button "Create" / "Hide" (toggles showMoodboard, default hidden).
- Hidden state text: "Add a moodboard when you want visual direction before concepting."
- Shown state:
  - Buttons: "Upload Images" (upload icon; multi image picker; FREE); "Auto-Link to Concept" (sparkles; disabled if no items or !apiKeyReady; API, vision matching, creates/links concept references); "Clear" (only if items; trash icon); counter "{n} items".
  - Green summary box (moodboardLinkSummary) when present.
  - Blue progress box "Analyzing|Mapping {processed}/{total}" when running.
  - "Auto-Link Report" list (max-h 160px scroll): per entry label, "{type} -> {target} ({confidence}%)", action text (linked/created/other), reason; for linked/created with pending decision: buttons "Approve" / "Reject"; after decision shows "approved"/"rejected".
  - Empty: dashed box "Upload references if you want a moodboard."
  - Otherwise 2-col grid of 16:9 thumbnails, each with overlay button "Remove".

### Right editor (SP:1202-1417)
Card containing, in order:
1. AI Writer panel (only when scriptInputMode==='generate' && canGenerateScript) L1205-1255:
   - Text input placeholder "Describe your story idea..."
   - Select script length (updates scriptLength + storyBible.projectType): "Teaser (30s)", "Social / Reels Short (15-60s)", "Micro Drama (45-120s)", "ReelShort Episode (2-4m)", "Commercial / Ad (30-60s)", "Trailer (60s)", "Explainer / Educational (2-5m)", "Short (5-10m)", "Documentary Treatment (5-20m)", "Audiobook / Narration", "Feature Treatment", "Series Pilot"
   - Select writing mode: "Fast Mode" / "Slow Quality"
   - Full-width button "Generate (Fast)" / "Generate (Quality)" -> handleGenerateScript. API (credits). Not disabled when prompt empty (handler decides).
   - Tip: "Tip: use Image -> Script above to generate from visual references." (text stale: menu item is named "Images → Script")
2. Script textarea (always) L1257-1266: monospace, placeholder "INT. SCENE - DAY...", spellcheck off, onSelect -> handleScriptSelect (selection drives Edit popup). Value = storyBible.script.
3. Overlays on top of the textarea (absolute):
   - "Edit Selection" popup (showEditPopup && selectedScriptText) bottom: title "Edit Selection" wand icon; × close; quoted selection; input placeholder "e.g., Make dialogue funnier, add more tension..." (Enter submits); button "Rewrite" -> handleEditScriptSelection. API.
   - "Plot Suggestions" card (top-right, w-64) when plotSuggestions non-empty: × clear; each suggestion is a button -> handleAppendBeat (appends to script). FREE once shown.
   - "Script Doctor Report" full overlay when scriptReport set (L1308-1414): header "Script Doctor Report" (clipboard icon); button "Apply Improvements" (shows "Applying..." and disables while isApplyingScriptDoctor; API, rewrites script); × close. Left column: "Overall Quality" ring score (green >80, amber >60, red else), "Pacing" text, "Consistency" text. Right column: status banner (scriptDoctorStatus); "Plot Holes & Logic Gaps" list (empty: "No major plot holes detected."); "Golden Shots (Visual Enhancements)" cards (scene header, description, "✨ {visualEnhancement}"); "Dialogue Notes" list; if scriptDoctorPreview: "Applied Changes" list, "Diff" heading + link button "Copy Diff" + `<pre>` diff.

### Empty / mode-dependent summary (Script)
- No script: stats "No script yet"; "What's next?" and "Script Doctor" hidden; "Analyze Script" disabled.
- scriptInputMode 'paste' = "Editor" (no AI panel); 'generate' = "AI Writer" (panel above textarea). If feature flag turns off while in generate mode, the hub resets mode (ProjectHubWorkspace.tsx:647).
- Moodboard collapsed by default; Story Bible open by default.
- Props-only component; state for presets/persona stacks/moodboard lives in ProjectHubWorkspace.

## World

Wrapper `WP` renders only `ProjectWorldbuildingPanel` (`PWP`), root `.wb` (PWP:1386). Props wired in WP:432-454: back = backFromWorldbuildingPhase (label via getPhaseLabel), next = nextFromWorldbuildingPhase, concept button = conceptLandingPhase, scriptReady = Boolean(storyBible.script.trim()), conceptCount = references.length, onSuggestLore = text-model call (generateTextWithGemini3Pro with buildLoreSuggestionPrompt; API; throws "The text model did not return a usable list. Try again, or pick another text model in Settings." if unparseable).
Active section persists in localStorage key `project_world_section_v1`; default 'overview'.

### Top bar `.wb-bar` (PWP:1387-1407)
- Segmented nav aria-label "World sections" (aria-pressed): "Universe" (brain), "Map" (map), "Factions" (user-circle), "Places" (box), "Lore" (list), "Look" (palette). Count badge shown when >0 for Map (regions), Factions, Places, Lore (terms), Look (selected looks); none for Universe.
- Right side: pill "{readyCount}/{4} ready" (tooltip "Universe, map, factions and places"; green when all 4); button "‹ {backLabel}" (quiet; title "Back to {backLabel}"); button "{conceptLabel}" with sparkles (title "Open {conceptLabel} with world context"); primary button "Next: {nextLabel} ›".
- Readiness rule: universe ready = name or core conflict filled; map >=1 region; factions >=1; places >=1.

### Universe (overview) section (PWP:675-809)
Empty-world hero (only when isWorldEmpty) `.wb-hero`: heading "Start with a world"; text "Pick a template to get a universe, a map, factions, places and lore in one step, or begin with a blank universe below. Everything stays editable."; category tabs aria-label "Template categories": "All {n}" + Fantasy, Sci-fi, Horror and thriller, Crime, spy and heist, Historical and period, Drama, Real-world and documentary, Comedy and family (each with count); template grid: first card "Blank world" ("Start empty and fill in the universe yourself", "0 regions · 0 factions · 0 places"; scrolls/focuses the Name field), then TemplateCards (gradient art, name, tagline, "{r} regions · {f} factions · {p} places"). Picking a template applies it (FREE; confirm dialog "Replace the current world with "{name}"? Existing regions, factions and places will be removed." [Replace world] only when world not empty), then goes to Universe.
Grid `.wb-grid--overview`:
- Left card "Universe" ("The facts every other page refers to."):
  - "Name" input large, placeholder "Name your world"
  - "Genre" input (placeholder "Dark fantasy, mythic adventure") + WorldChipPicker row genre
  - "Tone" input (placeholder "Melancholic, epic, dangerous") + chips row tone
  - "Story blend" (hint "How the story is built") input (placeholder "Political intrigue, slow-burn mystery") + chips row blend
  - "Era" input (placeholder "Fifth age after the eclipse war") + chips row era
  - "Technology" input (placeholder "Pre-industrial, arcane machinery…") + chips row technology
  - "Core conflict" (hint "The power struggle or threat the story turns on") textarea, placeholder "What is the major power struggle or existential threat?"
  - `<details class="wb-more">` "World rules, magic and history": open by default only if magicSystem/rules/history has text. Inside: "Magic or power logic" (hint "Costs, limits, taboos") short textarea + chips row magic; "Rules of the world" textarea; "History snapshot" textarea.
- Right stack:
  - Card "Readiness" + pill "{n} of 4": 4 clickable rows (check icon, label, detail, chevron) jump to that section: "Universe core" (detail universe name / "Conflict defined" / "Name the world or its conflict"), "Map regions" ("{n} placed" / "Add at least one region"), "Factions" ("{n} defined" / "Who wants what"), "Places" ("{n} ready" / "Reusable locations for scenes"). Note: "Script context is available for the concept phase." or "No script yet. The world still works on its own; add a script later for grounded prompts."
  - Card "Template" (+ badge of active template name): note "Seeded from a template. Everything above has been yours to change since." / "Not using a template. You can still pull one in and keep editing."; buttons "Browse templates" (opens Templates sheet) and "Clear world" (only if world not empty; confirm "Clear the whole world? This removes every region, faction, place and term." [Clear world]).
  - Card "At a glance": Regions, Factions, Places, Terms, Look refs, Concept refs (counts).

#### WorldChipPicker (WCP) reused under Genre/Tone/Story blend/Era/Technology/Magic (and Archetype in Factions)
- Search input "Search {plural}" (plurals: genres, story blends, tones, eras, technologies, magic styles, archetypes) + "{n} selected".
- Tabs: "Popular" (if row has popular list), "My {plural}" (+count), then group tabs (shown when >1 group or no Popular). Tabs dim during search.
- "My" tab: input "Add your own ({plural})" (max 60, Enter adds) + button "Add"; button "Save typed ({n})" when typed words not yet saved; empty note "Words you add here become chips you can reuse in every project."; notices "That chip already exists." / "Type a word or phrase first." / "A chip needs a name."
- Chips toggle comma-separated words in the row's text field (aria-pressed). Own chips on My tab have rename (pencil) and delete (x) buttons; rename inline input (Enter/blur commit, Esc cancel).
- Search results note "{n} match(es)" / "No {plural} match "{q}"." Custom chips stored app-wide (loadCustomChipStore).
- FREE.

### Map section (PWP:811-922) layout `.wb-grid--map`: list | map | detail
- Left MasterList "Regions {n}": header add control is a `<details>` menu (plus icon, title "Add region") with items = Continent, Kingdom, City, Wildlands, Landmark, Sea, Route (adds a "New {kind}" region at a random spot), separator, "From preset…" (opens Region presets sheet). Rows: colour dot, name ("Untitled" fallback), kind meta. Empty: "No regions yet. Add one, double-click the map, or browse presets." Footer button "Browse presets" (sparkles).
- Centre map (`.wb-map`): draggable markers (kind class, colour, up to 3 faction-owner dots); click blank area deselects; double-click blank adds region at pointer. Empty overlay "An empty map" / "Double-click anywhere to place a region, or add one from the list." Hint "Drag markers to place them · double-click to add".
- Under map `<details>` "Map legend and travel rules" (open only if text exists): textarea placeholder "Roads, forbidden zones, portal routes, borders…".
- Right detail (selected region): header = colour swatch (colour input), name input (placeholder "Region name"), delete icon (confirm `Delete "{name}"?` [Delete region]); fields "Kind" select (7 kinds), "Climate" (placeholder "Temperate, arid…"), "Terrain" ("River delta, stone walls…"), "Why it matters" textarea ("What makes this place important?"), "Controlled by" (faction chips toggle; if no factions: link button "Add a faction to assign control" -> Factions), "Notes" textarea, "Position" X and Y range sliders 4-96.
- Empty detail: title "No region selected", hint "Select a marker on the map or a row in the list to edit its lore and placement.", button "Browse region presets".

### Factions section (PWP:924-970) layout `.wb-grid--split`: list | detail, then wide card
- MasterList "Factions {n}": plus button (title "New faction"), rows name + "{archetype} · {base region}" + colour dot, empty "No factions yet. Who holds power, and who wants it?", footer "Browse presets".
- Detail: header colour + name ("Faction name") + delete (confirm [Delete faction]); "Archetype" input ("Empire, cult, guild…") + chip picker row archetype; "Influence" ("Military, trade, occult…"); "Leader" ("Who speaks for them"); "Base region" select ("No base region" + regions); "Agenda" (hint "What they want right now") textarea; "Beliefs" textarea; "Allies" input; "Rivals" input; "Visual identity" (hint "Uniforms, sigils, rituals") textarea.
- Empty detail: "No faction selected" / "Add a faction or start from an archetype like an empire, a guild or a cult." / button "Browse archetypes".
- Wide card "Balance of power" ("One paragraph on who is winning and who is about to lose."): textarea placeholder "High-level balance of power across the universe…".

### Places section (PWP:972-1015)
- MasterList "Places {n}" (plus "New place"), rows name + "{type} · {region}", empty "No places yet. Reusable locations keep scenes and set design consistent.", footer "Browse presets".
- Detail: header name ("Place name"), type badge, delete (confirm [Delete place]); "Type" select (Region, City, Dungeon, Settlement, Frontier, Sanctuary); "Region" select ("Not on the map" + regions); "Biome" ("Interior, coastal…"); "Mood" ("Hushed, electric…"); "Used for" ("Chases, deals, the climax"); "What it feels like" textarea; "Hazards" textarea; "Resources" textarea; "Set design notes" (hint "Recurring props, creatures, dressing") textarea.
- Empty detail: "No place selected" / "Add a place or pick a preset such as a throne hall, a night bazaar or an underground lab." / button "Browse place presets".

### Lore section (PWP:1017-1161) layout `.wb-grid--lore`
- Left card "Lore terms {n}": description "Every name the crew needs explained: ranks, places, relics, powers, customs, sayings. Pick a type, then open a term to add details and how it looks on screen."; buttons "Starter packs" (quiet, opens Lore sheet) and "Add term". Empty: "No terms yet. Add one and follow the guide on the right, or pull in a starter pack for ranks, magic, tech jargon, faith, travel or creatures."
- Each term card: inputs "Term" (placeholder "Term"), select "Type" ("Type…" + Rank or title, Place name, Object or relic, Power or magic, Technology, Faith or custom, Concept or idea, Creature, Slang or saying, Event or era), "Meaning" ("Meaning in one short sentence"), chevron toggle (title "Add details"/"Hide details"), x "Remove term". Collapsed by default; collapsed shows link "Still to add: {gaps}". Expanded: "Details" (hint "origin, who uses it, why it matters"), "On-screen look" (hint "used when it appears in a shot"), "Example line" (hint "optional"). Focusing a field syncs the guide panel to that term's type.
- Right stack:
  - Card "What to add" ("Pick a type to see what a complete entry answers."): select aria-label "Guide type"; summary; question bullets; Example box (term, meaning, details, "On screen: …", usage); button "Add this example to edit" (disabled if already in list).
  - Card "Suggest from script" (only if onSuggestLore given): "Reads your script and proposes terms it uses but the world does not explain yet. Uses your text model, so it may cost credits. Nothing is added until you choose." Button "Suggest terms" (API; label "Reading the script…" while loading; disabled if no script or loading); note "Write or import a script first."; error text. When results ready: checkbox list (term, type, meaning; all pre-checked), buttons "Add {n} term(s)" (disabled at 0) and "Discard". Error "The model found no new terms in the script." when none new.
  - Card "Starter packs" ("Add a themed set in one click."): one button per pack (name + "{n} terms · {description}", tooltip lists terms); clicking opens the Lore sheet (not an immediate add).

### Look section (PWP:1163-1374) layout `.wb-grid--look`
- Left card "Visual look {n}/4": text "Pick up to 4 looks that define how this world should be rendered: your own or from the library. They are added to every image prompt, after the project's Visual Style." Button "Clear" (when any selected).
  - Group "Your looks {n}": tile "New look" (opens editor); each own look = thumbnail tile (toggle select, check mark when active, disabled when 4 chosen and not active) + pencil "Edit {label}".
  - Group "Library {n}": search input "Search looks" + "{n} shown"; group tabs "All {n}" + Cinematic and film, Animation and illustration, Horror and dark, Sci-fi and neon, Retro and lo-fi, Dreamy and abstract, Real-world and documentary, Anime and manga, Paper and craft (+ more in STYLE_GROUPS; each with count). Tiles: user Library looks (badge "Yours", x "Remove {label} from the Library") then built-in STYLE_PRESETS (image, name, toggle). Empty: "No look matches that search."
  - Group "Script Generator styles {n}" (only if Script Generator Library styles load): hint text; tile grid (search box above filters it; empty "No Script Generator style matches that search."); picking copies the style into the project as a custom look; variations block (only if styles have variations): select aria-label "Variations of a Script Generator style" ("Variations of ... (choose a style)"), then chip buttons per variation name.
- Right stack:
  - Look editor card (only when editing; title "New look" / "Edit look"): "Name" (placeholder "Dust and brass"), "Style text" (hint "medium, palette, light, texture"), "Never show" (hint "optional, comma-separated"), thumbnail preview ("No thumbnail") with "Add thumbnail"/"Replace image" (file input) and "Remove"; note "The thumbnail only identifies the tile. It is not sent to the image model."; checkbox "Add to my Library: kept on this computer and available in every project"; notice (e.g. "A look needs a name and style text.", "This project already has a look with that name.", Library-full message); buttons "Save look", "Cancel", and for existing looks "Delete" -> "Confirm delete" (two-step, no dialog).
  - Card "Selected looks": alert when looks unknown to this version ("{n} look(s) not in this version of the editor: …" + button "Remove"); empty "Nothing selected yet. Templates come with a suggested look." (or "No look this version can use is selected."); list rows (thumb, name, " · yours" tag, prompt) with pencil "Make my own version" (built-ins only; opens editor pre-filled "{label} (mine)") and x "Remove".
  - Card "Art direction notes": textarea placeholder "Palette, lenses, materials, what must never appear…"; note "Added to every image prompt. A sentence that starts with “Never shown:”, “Avoid” or “No” becomes a list of things to keep out of the image."

### Preset sheet modal `PresetSheet` (PWP:225-298; opened via `sheet` state, Esc closes, overlay click closes)
- Header title + description + close x ("Close (Esc)"); search "Search presets" (autofocus); group tabs "All {n}" + groups (only when >1 group); grid of cards (gradient art or colour dot, name, subtitle, meta, "Added" tag when already in project, CTA text). Empty: "Nothing matches that search."
- Variants:
  - Templates: "World templates" / "Start from a complete universe with regions, factions, places and lore. You can change everything afterwards." CTA "Use"; large grid; groups = 8 template categories. Replaces whole world (confirm if not empty).
  - Regions: "Region presets" / "Drop a ready-made region onto the map, then rename and move it." CTA "Add"; groups City, Kingdom, Wildlands, Sea, Landmark, Route, Continent.
  - Factions: "Faction archetypes" / "Power blocks with an agenda and a belief. Rename them to fit your story." CTA "Add"; groups State and rule, Military and law, Rebels and underground, Faith and secrets, Trade and crime, Knowledge and craft, Tribe and community, Tech and machine, Modern and real-world.
  - Places: "Place presets" / "Reusable locations for scenes and set design." CTA "Add"; groups Fantasy and historical, Sci-fi, Horror and mystery, Modern and urban, Nature and outdoors, Work and documentary.
  - Lore: "Lore starter packs" / "Add a handful of terms at once. Terms you already have are skipped." CTA "Add pack"; no groups.
- All preset/template actions FREE (local data). Only AI call in the whole World step: Lore "Suggest terms".

### Not covered / notes
- Per-handler behaviour of ProjectHubWorkspace callbacks (handleScriptUpload etc.), exact credit use of "PDF → Scene Wall", "Images → Script", "Analyze Script" and the camera/lens/lighting/persona option label lists were not read in full (only labelled by function name).
- Chip-row item lists (genre, tone, era, tech, magic, archetype, blend groups), the full STYLE_GROUPS list tail, template/preset names and glossary pack names were not enumerated.

# Part B: Concept step inventory

Source root: `src/workspaces/project-hub/` (abbrev `PH/`). `CP` = `PH/ConceptPhase.tsx`, `RC` = `PH/ReferenceCard.tsx`, `CSM` = `PH/CharacterSheetModal.tsx`. Components: `src/components/`.
Legend: $ = spends credits / calls a paid or local generation API. "gated" = visibility condition. Tailwind-token buttons are not shared `.app-button` unless noted.

## Concept

Root wrapper: `<div className="space-y-8">` (CP:658). Page label: "Concept & Casting". State (tab, subtabs, model, aspect) is held in ProjectHubWorkspace and passed as props; tabs persist via ui prefs (defaults `characters` / `base_ref`).

### 1. Header bar (`phase-bar phase-bar--stack`, CP:659-799)

Row 1 (`phase-bar__row`):
- Title block (CP:661-668)
  - H2 "Concept & Casting"
  - Sub text "Review extracted assets and generate visual references."
  - gated `referenceImageModel === 'veo-studio-image'`: button "VEO job status" (CP:665; calls `getVeoStudioJobSummary`, result shown in `role=status` line below; API call, no generation)
- Actions (`phase-bar__actions`, CP:669-692)
  - gated `canGenerateConcepts` (feature flag `concept-generation`):
    - "Write All Prompts" (EditIcon, `app-button app-secondary`, CP:672) -> `handleGenerateAllPrompts`; $ text-LLM calls for all references
    - `<BatchControls verb="Generate" items=conceptBatchItems>` (CP:678; see BatchControls below) $
  - "Next: Storyboard →" (`app-button app-secondary phase-next`, CP:681): if `canGenerateStoryboard` also fires `handleGenerateStoryboard()` ($ storyboard generation), then `setActivePhase('storyboard')`. Always enabled.

Row 2 (`phase-bar__tools`, CP:694-798)
- `AspectRatioPicker` (PH/AspectRatioPicker.tsx): segmented toggle, one button per ratio with a ratio-shaped glyph + label, `aria-pressed`. Options: `16:9`, `9:16`, `4:3`, `3:4`, `1:1`, `21:9`, `2.39` (value 2.39:1), `235:100`, `239:100`. Cinemascope ones get title "<label> Cinemascope". No cost.
- `styleRefsButton` (from ProjectHubWorkspace:1434; `style-refs-btn`): up to 4 thumbnails or "+" when empty, text "Style" or "Style · N". Title "Style references: the first one is the style frame sent with every image (Midjourney: --sref)". Opens StyleReferencePicker modal (below).
- Model box (CP:697-777): label "Model:"
  - Custom dropdown trigger (div, click toggles): icon (or provider initial), model label, optional capability-status chip (`model-capability-status`, from `describeModelStatus`), "▼". 
  - Dropdown (`isReferenceModelDropdownOpen`): list from `referenceModelOptions()` (REFERENCE_MODEL_OPTIONS + custom endpoints) filtered by `isModelOptionVisible(id,'project-hub',current)`. Each row: icon, label, badge (Recommended = warn, Cheapest = success, other = accent), provider tag, `goodFor` description. Click selects (choosing `seedream` while size is 1K forces 2K) and closes. Max height 300px scroll. Catalog is large (all image providers: Gemini/Nano Banana, Seedream, Flux, Z-Image, Qwen, GPT Image, Grok, Wan, Krea, Ideogram, Midjourney, Higgsfield, local/Draw Things/MachGen, VEO Studio, custom endpoints).
  - Size `<select>` (gated: model is one of gemini-pro, gemini-flash, nano-21, nano-banana-2-fal, nano-banana-21-fal, wan-v27-image-pro-replicate, seedream, qwen-21-fal, machgen-flux2-dev, machgen-hidream-o1): options `1K` `2K` `4K`; for `seedream` only `2K` `4K`.
- gated model in {flux, flux-2-klein, flux-2-turbo, z-image, z-turbo}: box "LoRA:" with text input (placeholder "LoRA URL (optional)") + number input (0..1, step 0.05, LoRA scale).

### 2. Suggested styles strip (CP:801-810)
- gated `styleSuggestions.length > 0`: horizontal scroll row, label "Suggested Styles:", pill buttons (one per style string) -> appends to visual style (`setVisualStyle`, comma-joined). No cost.

### 3. Concept area navigation (CP:812-954)
Primary row (label "CONCEPT AREAS"; active = `bg-accent-fill/80 text-white`): buttons "Characters", "Environments", "Props", "Products" (value `branding`), "Brand Kit" (value `brand_kit`). Default `characters`.
Secondary row (label "TAB"; hidden when Brand Kit is active). Subtab set depends on area:
- Characters: "Base Ref" (`base_ref`, default), "Angles", "Outfits", "Ages"
- Environments: "Base Ref", "Angles", "Time of Day"
- Props: "Base Ref", "Angles", "State"
- Products: "Base Ref", "Variations"

### 4. Brand Kit area (`conceptEntityTab==='brand_kit'`, CP:956 -> `components/ConceptBrandKitPanel.tsx`)
- H3 "Brand Kit" (TagIcon)
- Lead text: channel logos stamped on finished video, opening/closing clips joined; logos never sent to model; things inside shots belong in Products.
- gated `!available` (not desktop): note "Brand kits are available in the desktop app only."
- Else two columns:
  - Choose: select "Kit for this project" (options "No brand kit" + each kit `Name (N logo(s))`); notes (conditional): deleted-kit alert (role=alert), "No kits yet. Make one for your channel on the Brand Kit page.", "This kit is empty, so the video is exported unchanged.", "On export: "<intro>" is joined before the film, and "<outro>" after it."; button "Edit brand kits" / "Make a brand kit" (gated `onOpenWorkspace`; opens BRAND_KIT workspace). No cost.
  - Preview: frame with aspect from `referenceAspectRatio` (portrait -> 1080x1920 else 1920x1080), first storyboard frame image or placeholder "Your video", `BrandLogoOverlay`; caption `Preview of "<name>" on a frame from this project / an empty frame.` or "No brand kit: the video is exported without logos."

### 5. Characters area (`conceptEntityTab==='characters'`, CP:1104-1768)
Header row: icon + H3 "Characters"; right-side single "Generate All ..." button depending on subtab (accent-fill small):
- `angles`: "Generate All Angles" (disabled while any character `isGeneratingAngles`) $ -> `handleGenerateAllCharacterAngles`
- `base_ref`: "Generate All Characters (N)" (N = characters without image; disabled when `isLoading` or N=0; title "Every character already has a base image." / "Generate the base image for N character(s) that have none.") $
- `outfits`: "Generate All Outfits (N)" (N = chars with base image and no outfits; disabled when loading or 0) $
- `ages`: "Generate All Ages (N)" (N = missing age images; disabled when loading or 0; title explains) $
`ConceptAreaHelp area="characters"` (collapsible `<details>`, closed): summary "Everyone who appears on screen or speaks, so they look and sound the same in every shot." toggle "What goes here?"; body: "What to add" (3 bullets), "How the editor uses it" (2 bullets), "When to skip it: A film with no people on screen and no narrator can leave this empty."

#### 5a. Characters / Base Ref (also Angles; grid hidden for Outfits and Ages)
- Angles-only note box: "Standard angle set from base reference: left side, right side, back view, and face close-up. Character views use portrait 3:4 framing without the storyboard's cinematic crop."
- Grid `repeat(auto-fit,minmax(min(100%,280px),1fr))` of `ReferenceCard` (aspect 3/4, `detailsLabel="Character Sheet"`, `showAngleStrip`, `onOpenSheet`), then dashed tile "+ Add Character" (adds `New Character`, background white, perspective full_body). Same grid is shown on Base Ref and Angles subtabs (no subtab-specific card content except the note and header button).
- **ReferenceCard** (RC; reused by all four areas; see ReferenceCard section) with character-specific "Character Sheet" collapsible (`<details class="pk-details">`, closed by default; summary "Character Sheet"):
  - gated `isMultiAngleModel` (model qwen-multiangle or qwen-max-fal-edit): `CameraAngleControl` (see below)
  - Two selects: "Background" (Auto, White Studio, Black Studio, Green Screen, Natural Environment), "Perspective" (Auto, Close-up (Face), Full Body, Side Shot, Profile Full Body, Back Shot)
  - Buttons: "Auto Profile" ($ text-LLM, `handleGenerateCharacterProfile`); "Generate Outfits" / "Generating Outfits..." ($ image, `handleGenerateCharacterOutfits`); `OutfitModelSelect` (title "Model used for outfits and garment pieces"; first option = `sameAsImageModelLabel`, optgroups "Cloud" and "Local (download in Local AI)")
  - Checkbox "Use these notes when drawing and filming" + hint "Rules, gestures, personality and design notes go into the prompts. Off until you switch it on."
  - Textareas (2 rows): "Personality & emotional tone", "Voice, accent, cadence"
  - `CharacterVoicePicker` (see below)
  - Textareas: "Backstory & history", "Needs, goals, or motivations", "Arc / change over story", "Design notes (wardrobe, silhouette, materials)"
  - gated outfits exist: sub-heading "OUTFIT VARIATIONS"; per outfit: 64px thumb ("..." while generating, "No Image"), name input, prompt textarea, button "Regenerate"/"Generating..." ($ -> `handleRegenerateOutfitImage`)
- Card "Open sheet" (in "..." menu) opens CharacterSheetModal (section below).
- "Angle library" strip inside Character Sheet details (gated `showAngleStrip && hasMultiAngle`): 64px thumbs, click sets primary.

#### 5b. Characters / Outfits (CP:1362-1705)
- Info box: "Use one base swimsuit reference per character. Outfit outputs are generated as white-studio T-pose references with the selected outfit pieces applied."
- Empty (no characters): "Add a character first, then generate or define outfits."
- Per character `outfit-workspace` panel:
  - Head: name (or "Unnamed Character"), hint "Keep one base identity. Outfit variants should stay in this section only."; `OutfitModelSelect`; "Generate Outfits"/"Generating Outfits..." $
  - Left column (260px) "SWIMSUIT BASE": 3:4 preview (img or "No base image"); buttons "Upload Base" (file), "Use Character Ref" (gated char has image), "AI Swimsuit Base"/"Generating Base..." (gated has image; disabled while generating; $), "Clear" (gated base set); "Full View Base" (gated base set); note "Auto model routing: Nano Banana 2 (default) -> Seedream v5 Lite for child profiles."
  - Right column: empty "No outfits yet. Click Generate Outfits or add prompts in Character Sheet."; else per outfit card:
    - 80px thumb (click = full view; "..." / "No Image"), name input, prompt textarea, status line "Swimsuit base active"/"No swimsuit base" + "· N outfit ref(s)"
    - "GLOBAL OUTFIT REFERENCES" + "Add Refs" (multi file); warn "Garment-only refs only. No human/model/mannequin in these images."; empty hint "Add garment refs for better matching (jacket, pants, shoes, accessories) with no person visible."; thumbs row with "×" remove (title "Remove reference")
    - "GARMENT SLOTS (VIRTUAL TRY-ON)" + "Swap one piece, then apply"; warn "Slot refs should show only the clothing item on a plain background."; 6 slot cards (Top: shirt, blouse, hoodie, sweater; Bottom: pants, skirt, shorts; Shoes: sneakers, boots, heels; Outerwear: jacket, coat, blazer; Accessory: bag, belt, jewelry; Headwear: hat, cap, scarf), each: 80px preview ("No ref selected"), prompt input `<Label> prompt`, "Upload" (multi), "Generate"/"Generating..." ($ `handleGenerateOutfitGarmentPiece`), thumb strip (click selects "Select for try-on", "×" Remove)
    - Buttons: "Apply to Character"/"Applying..." ($ `handleRegenerateOutfitImage`), "Generate Angles"/"Angles..." ($ `handleGenerateOutfitAngles`)
    - gated `isMultiAngleModel`: `CameraAngleControl` for the outfit
    - gated outfit has angles: "OUTFIT ANGLES" thumb strip (click = set primary, title "Set as primary angle")
  - Bottom: full-width dashed "Add Character"

#### 5c. Characters / Ages (CP:1706-1766)
- Hint (`pk-hint`): "One base age per character; every other age is derived from that base so identity stays locked. Pick a preset or type an age, then generate. Under-18 variants are always rendered fully clothed."
- Empty: "No characters yet" / "Add a character in Base Ref first."
- Per character `pk-card`:
  - Head: 48px thumb, name, number input "Base age" (1-110, placeholder "e.g. 32"); gated `pending>0`: button "Generate N missing" (disabled w/o base image; $ `generateAllAgeVariants`)
  - Warn alert (gated no base image): "Generate the base reference first — ages are derived from it."
  - Chips: `+ <label> · <age>` for presets not yet added: Child 8, Teen 15, Young adult 24, Adult 40, Middle-aged 55, Senior 72; inline form: number input "Custom age" (aria) + "Add"
  - Variant tiles (grid min 7.5rem, 3:4): image or placeholder + shimmer while generating, age badge; hover actions "Generate"/"Again" ($ `generateAgeVariant`; disabled while generating or no base), "View" (gated image), "×" (title "Remove this age"); caption = variant label

### 6. Environments area (`conceptEntityTab==='environments'`, CP:1771-2085)
Header: icon + H3 "Environments"; right controls:
- "World:" select (`environmentWorldModelOptions`, world-model provider options)
- "3D:" select (title "How Build 3D turns an environment into 3D"): "Blockout · Hunyuan3D v3 (front/back/left/right)", "Blockout · Rodin 2.5 (up to 5 views)", "Blockout · Trellis 2 (base image)", "World · Marble from views" (filtered by model visibility prefs)
- gated subtab `angles`: `AngleModelSelect` (title "Model used for angles and coverage"; first option = `angleSameLabel`; "Qwen Multi-Angle (Replicate) · camera-aware" + all edit models) and "Generate All Angles" $ (`handleGenerateAllReferenceAngles('environment')`)
`ConceptAreaHelp area="environments"`: summary "The places the story happens in, so a location looks the same each time you return to it." (+ add/used/skip lists).
- Angles-only note: "Generates environment-type-aware coverage from the base reference (AI-planned per location, e.g. bar/apartment/street) with the chosen angle model. Manual zones are used as required detail shots. Left, right and reverse angles feed Build 3D."
- Grid (hidden on Time of Day): `ReferenceCard` per environment (aspect follows project aspect, 3/4 if portrait; no "Details" collapsible) + `extraContent` block (always shown on Base Ref and Angles):
  - select "Time of Day" (Auto, Day, Night, Sunset, Sunrise)
  - "World Model" box: label of model; button "Generate World" / "Regenerate" / "World..." (disabled while generating; $ Marble/World Labs)
  - Line "Views: <sides or none>"; buttons "Build 3D"/"Building..." (disabled w/o image or while building; $ via chosen 3D engine), "Agent" (gated `onAskAssistant`; disabled w/o image; title "Hand angles and 3D build to Claude Code or Codex in the AI assistant"; sends to assistant)
  - gated `blockoutMeshUrl`: "Blockout · <engine>" + "Send Blockout to Set"
  - gated world view/mesh: "Open World" (opens URL), "Send to Set"
  - gated subtab `angles`: "COVERAGE ZONES" chips (suggestions: bar counter, seating area, window area, entrance area, service counter, back room, stage area, stair or hallway; toggle selected), selected chips with "×" (title "Remove zone"), text input "Custom coverage zone" (Enter adds), "Add Custom Zone" (disabled when empty), "Clear Zones" (gated zones exist), "Generate Angles"/"Angles..." ($ `handleGenerateReferenceAngles`)
- Dashed tile "+ Add Location" (adds `New Location`, 4:3)
- Time of Day subtab (CP:2042): empty "Add an environment first in Base Ref."; per environment: 80px thumb ("No image"), name, select Time of Day (same options), button "Regenerate Time of Day"/"Generating..." ($ `regenerateReferenceImage` with time-of-day suffix)

### 7. Props area (`conceptEntityTab==='props'`, CP:2088-2199)
Header: icon + H3 "Props, Weapons & Insignia"; gated subtab `angles`: `AngleModelSelect` + "Generate All Angles" $ (`handleGenerateAllReferenceAngles('prop')`).
`ConceptAreaHelp area="props"`: summary "Objects that come back in more than one shot and must stay the same, such as a book, a tool or a symbol."
- Grid (hidden on State): `ReferenceCard` per prop (no Details collapsible; camera control inline gated `isMultiAngleModel`); card also shows leave-out input (prop/product). `extraContent` only on Angles subtab: button "Generate Angles"/"Angles..." $
- Dashed tile "+ Add Prop/Emblem" (4:3)
- State subtab: info "Define prop state variants (e.g. new, damaged, dirty, burnt, wet, glowing) and regenerate."; empty "Add a prop first in Base Ref."; per prop: 80px thumb, name, textarea (placeholder "State prompt (e.g. scratched and weathered metal, partially broken handle)"), button "Generate State Variant"/"Generating..." $

### 8. Products area (`conceptEntityTab==='branding'`, CP:968-1101)
Header: BoxIcon + H3 "Products". `ConceptAreaHelp area="branding"`: summary "Real products and packaging that appear inside the shots and must match the real thing."
- Base Ref: grid (2/3/4 cols) of `ReferenceCard` (type product, aspect per project; camera control inline when multi-angle model) + dashed "+ Add Product" (adds `New Product`, 3:4)
- Variations: info "Create logo/product variants by colorway and usage context (e.g. on packaging, on uniforms, on props)."; empty "Add a product/logo first in Base Ref."; per product card: 64px thumb ("No image"), name ("Brand Asset" fallback), "Base ref + variation prompts"; two textareas "Color variations (e.g. white logo on black, monochrome, red accent)" and "Application context (e.g. logo embroidered on jacket, logo on coffee mug)"; button "Generate Variant"/"Generating..." ($); "GENERATED VARIANTS" thumb strip (gated versions; click sets active, title "Set as active variant")

### 9. ReferenceCard (RC; shared by Characters/Environments/Props/Products)
In order:
- Media box (`ref-card__media`, aspect from prop): 2x2 angle grid if multi-angle (click sets primary, double-click full view, "+N" overlay for extra angles), else image (double-click full view), else empty state: voice-only icon + "Voice only", or type icon + type label ("character", "environment", ...)
- Overlays: batch-failure alert "Failed in the last batch." + reason (gated last Concept batch failure); busy overlay spinner "Generating…"; badge "Multi-angle" or `generatedBy` model label; version pager "‹ n/N ›" (gated >1 version)
- Name input (placeholder "Name")
- gated has image: Approval select (No sign-off, Draft, Approved, Locked; tooltip explains) + number "Priority" (1-5, default 3)
- Description textarea (placeholder "Brief description…", 2 rows)
- gated prop/product: input "Leave out (optional): what the picture must not show"
- gated character: checkbox "Voice only (no image)"; select "Voice when the video model speaks" (options: "From the description (<type>)" or "Not set: the model chooses", Man, Woman, Boy, Girl) + hint when unset
- gated character and not voice-only: "Base wardrobe" segmented (Auto, Neutral, Outfit; label shows "· auto → <mode>")
- Actions row: "Generate"/"Generate again" ($ image; hidden for voice-only; disabled while generating), "Upload" (file picker), "⋯" menu (`<details>`): "Write prompt with AI" ($ text-LLM), "Pick from library…", [has image] "Full view", [has image] "Download", [has image] "Start over from the text" ($; tooltip explains), [has image + handler] "Relight…" ($ opens RelightModal), [handler] "Open sheet" (characters only), "Remove reference" (danger; confirm dialog "Remove "<name>"? This cannot be undone.")
- `PromptPreview` (gated `previewModelId`): collapsed `<details>` "Prompt for <model>" / "Final prompt for ..." with family + "· as written/reshaped/final", pre text, guide hint, copy button
- `detailsContent` collapsible (characters only) / camera control (gated multi-angle and no details) / `extraContent` (env, prop angles)

### 10. Child components used in Concept

BatchControls (`components/BatchControls.tsx`), idle state:
- gated checkpoint: "An unfinished batch was found: N done, M left." + "Resume it" + "Discard"
- "N failed ▾" menu (list of failed items with reasons)
- status text: estimate for remaining, or "X of Y done"
- "Retry N failed" (gated failures)
- "Redo N out of date" (gated stale items; title explains)
- "Regenerate ▾" menu: "All N" (hint "New versions; current ones are kept"), "Selected…" (opens BatchPicker dialog)
- Split primary "Generate remaining (N)" + "▾" menu: "Remaining (N)", "From the first, one by one (N)", "From a chosen item…", "Set price per item…" (PriceDialog; gated provider)
- All start buttons disabled when autonomous lock or no work; all $
- Running state: spinner + progress text (prefix "Paused · ", "Pausing after the current item… ", "Stopping after the current item… "), "N failed ▾", "Pause" / "Resume", "Stop"
- BatchPicker modal (portal): title "Choose <items> to regenerate" or "Choose where to start"; search input; quick buttons All / None / With a result / Without a result / Failed last time; grouped checkbox (or radio in "from" mode) rows with state text ("Not made yet", "Has a result", "Failed last time", blocked reason); checkbox "Also redo items that already have a result (a new version is added)" (from mode); Cancel; "Regenerate N selected" / "Generate N from here"
- PriceDialog: "Price per item: <provider>", number input, Cancel / Save

CameraAngleControl (`PH/CameraAngleControl.tsx`; shown when `isMultiAngleModel`): label "Camera Angle"; 120px wireframe canvas; view label; sliders "Yaw N°" (-180..180), "Pitch N°" (-45..45); preset buttons Front, 3/4 Right, Right, Back, Left.

CharacterVoicePicker (`components/CharacterVoicePicker.tsx`, inside Character Sheet details and in the sheet's data): label "Voice"; link "Remove voice" (gated profile); select "Voice engine" ("No voice chosen (the default is used)" + engine list); engine note; gated Gemini voice select; gated loadable engines (edge, azure, windows, local, elevenlabs, custom): button "Load voices" / "Reload voices" / "Fetch Voices" (ElevenLabs) / "Loading…", search input "Search the list" (gated >12 voices), select "Select voice…"; error text; input "Voice name or id" (placeholder varies; ElevenLabs "ElevenLabs Voice ID (e.g. JBFqnCBsd6RMkjVDRZzb)"); ElevenLabs: "ElevenLabs Model ID (e.g. eleven_multilingual_v2)", "ElevenLabs Output Format (e.g. mp3_44100_128)"; button "Test voice"/"Speaking…" ($ when engine is paid; confirm dialog "Test this voice?" / "Speak the test"); summary line; problem warning; clone note.

StyleReferencePicker modal (`PH/StyleReferencePicker.tsx`, opened by the Style button; `fixed z-[70]` dialog "Style references"):
- Header: H3 "Style references" + hint (first = style frame, sent with every concept image and storyboard frame; Midjourney uses up to five as --sref); button "Done"
- Selected strip: empty text "Nothing selected — no style frame is sent. Midjourney falls back to the project's first moodboard image."; chips: first labelled "Style frame", others "N · Make first"; "×" Remove
- Controls: range "Style weight · N" (0-1000, step 10, default 100); text "Midjourney defaults" (default `--v 8.2 --style raw`)
- Tabs: "This project · N", "Moodboard · N", "Library · N", "Uploads · N" (default project)
  - Project: groups "Concept art" and "Storyboard frames" tile grids; empty "No project images yet" / "Generate a concept image or a storyboard frame you like, then pick it here as the style frame."
  - Moodboard: grouped by moodboard category; empty "No moodboard images yet" / "Add images in the Moodboard workspace, or upload style references here."
  - Library: tile grid of library images; empty "No library images" / "Images from your other projects show up here once a project folder is set."
  - Uploads: button "Upload images…" (multiple, max 8 per pick) + tile grid
  - Tiles toggle selection (checkmark when on)

Other modals opened from Concept (defined elsewhere): FullResModal (full view), LibraryPickerModal ("Pick from library…"), RelightModal ("Relight…").

ResolutionSelect.tsx: not used by ConceptPhase (image size is the inline `<select>` in the header model box).

## CharacterSheetModal

File `PH/CharacterSheetModal.tsx`. Opened from a character ReferenceCard "⋯ > Open sheet" (`setActiveCharacterSheetId`); mounted in ProjectHubWorkspace (~12760) only when an active character exists. Overlay `fixed inset-0 z-50 bg-black/80`; panel `character-sheet-workspace` max-w-6xl, max-h 90vh, flex column. Active tab resets to Bio when switching characters.

### Header (CSM:377-391)
- Name (or "Character Sheet") + sub "Detailed character reference"
- Button "Generate Angles" / "Generating Angles..." ($ `onGenerateCharacterAngles` with currently selected angle presets; no disabled state)
- "×" close

### Left column (w-72, scroll; CSM:393-433)
- 3:4 preview of base image, or "No image yet"
- gated has image: "Full View"
- gated has angles: "ANGLE LIBRARY" 3-col thumb grid (click sets primary, title "Set as primary angle (<label>)")

### Tab bar (CSM:435-451)
Tabs (uppercase): "Bio" (default), "Look", "Sheet", "Creature" (gated: character reads as creature or has `creature` data), "Wardrobe", "Angles", "Versions".

### Bio tab (CSM:453-573) 2-col grid
- Checkbox (full row) "Use these notes when drawing and filming" + hint "Rules, gestures, personality and design notes go into the prompts. Backstory, goals and arc stay on the sheet. Off until you switch it on."
- Textareas (3 rows): "Personality & emotional tone", "Voice, accent, cadence", "Speech style (formal, casual, pace, tone)", "Gesture / motion notes", "Do / Don't rules", "Backstory & history", "Needs, goals, or motivations", "Arc / change over story"
- Relationships block: label "RELATIONSHIPS" + button "Add relationship"; empty "None yet. Say who <name> is to the others (a mentor, a rival, a best friend). It is read when two related characters share a shot."; per row: input "Who" (datalist of other character names), input "Kind (mentor, rival, ...)" (datalist: Father, Mother, Sibling, Family, Friend, Best friend, Mentor, Guru, Teacher, Student, Partner, Spouse, Child, Rival, Enemy, Ally, Follower, Community; normalised on blur), input "Short note (optional)", "Remove"; warning per unknown name: `There is no character named "<name>" in this project yet.`

### Look tab (CSM:574-1143), vertical stack
- Textareas: "Physical description", "Design notes (wardrobe, silhouette, materials)"
- Selects: "Background" (Auto, White Studio, Black Studio, Green Screen, Natural Environment), "Perspective" (Auto, Close-up (Face), Full Body, Side Shot, Profile Full Body, Back Shot)
- "Recognition signature" input (placeholder "What makes them recognisable at a glance (a red scarf, a silver bun, a limp)") + hint "One short line. It goes first among the identity details of every picture prompt of this character."
- "CONSISTENCY LOCKS": input "e.g., face, hair, outfit" (Enter adds) + "Add"; lock chips: name + state select (Locked, Flexible, Scene-dependent, Not applicable) + "×"; quick-add dashed chips "+ Face/Hair/Eyes/Body/Skin/Costume/Signature colours/Accessories/Species features" (hidden once added); textarea "Notes that must stay consistent across versions". Lock add/remove/state changes auto-write to change history.
- "TURNAROUNDS": button "Generate turnaround (3 pictures)" / "Generating..." ($ 3 images; disabled w/o base image or while another sheet job runs; title explains); no-base hint; inline error alert; three cards Front / Side / Back: 3:4 preview ("No image"), "Upload", "Generate"/"Again" ($; gated base image), "Clear" and "Full" (gated image)
- "EXPRESSION SET": button "Add Expression"; chip rows "Core" (Neutral, Happy, Sad, Angry, Surprised, Afraid, Thinking, Laughing, Confused, Disgusted, Excited, Curious, Calm, Worried, Embarrassed, Proud, Frustrated, Loving) and "More" (Sarcastic, Mischievous, Suspicious, Exhausted, Determined, Devotional, Peaceful, Compassionate, Nostalgic, Shocked, Guilty, Relieved, Awe, Melancholy) (toggle, default Neutral/Happy/Sad/Angry); button "Generate N expression(s)" / "Generating..." ($ N images; disabled w/o base, none picked, or busy); empty "No expressions yet." (+ " Make the base picture first to generate them."); rows: 64px thumb ("None"), label input "Expression label", "Upload", "Clear", "Remove"
- "POSE SET": "Add Pose"; chips (Neutral Standing, Sitting, Walking, Running, Resting, Working, Thinking, Listening, Speaking, Greeting, Praying, Dancing; default first three); "Generate N pose(s)" $; empty "No poses yet."; rows with "Pose label", "Upload", "Clear", "Remove"
- "MATERIALS & TEXTURE SWATCHES": "Add Swatch"; input (placeholder "Materials, e.g. <suggested>" / "Materials, e.g. leather, linen, brass") + "Generate swatches" / "Generating..." ($ up to 8 images; no base image needed; error if nothing typed); empty "No swatches yet. Leave the box empty to use the materials found in the description (...)."; rows with "Material label", "Upload", "Clear", "Remove"
- "SCALE REFERENCE": 96px preview ("None"); "Upload"; "Generate"/"Generate again"/"Generating..." ($; gated base image; title "Makes one full-body picture next to a measuring marker, using the scale notes"); "Clear"; textarea "Scale notes (height, proportions, comparison object)"
- All sheet-picture jobs run one at a time; each result saved immediately; error shown beside the button that failed.

### Sheet tab (`components/CharacterSheetTabs.tsx` ReferenceSheetTab)
- Card: explainer (one 16:9 sheet on grey: full-body front with face hidden, full-body back, front close-up; storyboard frames use it as reference when it exists)
- Model select: "Seedream 5.0 Pro Edit (keeps the base image)", "Nano Banana 2 Edit (keeps the base image)", "GPT Image 2 Edit (keeps the base image)", "Project reference model"
- Buttons: "Generate sheet" / "Regenerate sheet" / "Generating sheet…" ($, disabled while generating), "Upload sheet", "Don't use a sheet" (gated sheet exists)
- Warn (gated no base image): "No base image yet: the sheet is generated from the description. With a base image it keeps that exact person."
- 16:9 preview ("No sheet yet"; click = full view); gated >1 versions: label "VERSIONS" 3-col thumbs ("Use this version")

### Creature tab (gated; CreatureWorkshopTab)
- Intro text (clay -> real face -> real materials -> makeup-test photo)
- Step 1 "1 · Clay sculpt (shape only)": textarea concept; input features-to-lock; select clay model ("Seedream 5.0 Pro (anatomy, giants)", "Soul 2 (when the face matters)", "Project reference model"); buttons "Sculpt clay bust" ($), "Clay turnaround (3 views)" ($), "Upload clay"; hint; thumbs "Clay bust" (3:4) and "Clay turnaround" (16:9)
- Step 2 "2 · Real face": input "Whose face to borrow..."; button "Photograph face (Soul 2 | Seedream 5.0 Pro)" ($), "Upload a real photo", "No face reference" (gated); square thumb "Optional"
- Step 3 "3 · Real materials · one per part (<model>)": "+ Material"; empty hint; rows: thumb, inputs "Part", "Real material", buttons "Macro" ($; disabled if empty or busy), "Upload", "Remove"
- Step 4 "4 · Combine into a makeup-test photo (Seedream 5.0 Pro)": inputs "Body covering in words..." and "Pieces never sculpted..."; select "Makeup test · flash on grey paper" / "Phone snapshot · flash in a dim room"; button "Combine" / "Combining…" ($; disabled without clay); result thumb; gated result: "Use as main reference", "Use as reference sheet"
- Footer note (creature location note)
- All step buttons disabled while any creature step runs

### Wardrobe tab (CSM:1170-1403)
- Row: heading "Outfit Variations"; `OutfitModelSelect`; count select ("1 outfit" ... "7 outfits", default 4); "Generate Outfits"/"Generating..." ($ `onGenerateOutfits` with count)
- "SWIMSUIT BASE (CHARACTER)" card: status "Configured" / "Optional, recommended"; 80px preview ("No base"); explainer; routing note "Auto model routing: Nano Banana 2 (default) -> Seedream v5 Lite for child profiles."; buttons "Upload Base", "Use Current Character" (gated image), "AI Swimsuit Base"/"Generating Base..." ($; gated image), "Clear" (gated base)
- Empty: "No outfits generated yet." (+ " Outfits are made from the base picture: make the base picture first.")
- Per outfit card: 112px thumb ("No image"), name input, prompt textarea, status line, "OUTFIT REFERENCES" + "Add Refs" (multi), warn "Use garment-only refs (no person/model/mannequin visible).", empty hint, thumbs with "×"; buttons "Regenerate"/"Generating..." ($), "Generate Angles"/"Angles..." ($); gated `showCameraControls`: CameraAngleControl; gated angles: "OUTFIT ANGLES" strip

### Angles tab (CSM:1404-1562)
- "Angle model" label + `AngleModelSelect`
- Panel: note "Default set: Left Side, Right Side, Back, Face Close-Up."
  - "PRESET ANGLES" toggle chips: Front, 3/4 Left, 3/4 Right, Left Side, Right Side, Back, Face Close-Up, Top, Low Angle (default selected: Left Side, Right Side, Back, Face Close-Up; selection is saved on the character)
  - "CUSTOM ANGLE": CameraAngleControl + hint text of angle + "Add Angle"
  - "SELECTED ANGLES": removable pills ("×"); empty "Pick at least one angle to generate."; buttons "Generate Selected Angles"/"Generating..." ($; disabled when none or generating), "Clear"
- Gated has angles: "Click an angle to set it as the primary image." + "Select all", "Clear", "Regenerate Selected"/"Regenerating..." ($; disabled when none ticked or generating); grid of angle cards (square image = set primary, name input, checkbox "Re-generate")
- Else: "No angles generated yet." (+ " Angles are made from the base picture: make the base picture first.")

### Versions tab (CSM:1563-1669)
- Empty: "No versions saved yet. Each picture made for this character is kept here once the base picture exists."
- Grid (2-col) per version: 3:4 image (click sets primary, title "Set as primary"; logs a history entry), label "Version N", textarea "Notes / differences"
- "CHANGE HISTORY": hint "What changed on this sheet, why, and from which scene. Lock changes and a new primary picture are written here automatically; add your own entries too."; inputs "What changed (cut her hair)", "Why (after the fire)", select scope (Permanent, Story arc, Episode, Scene, Temporary), "Scene (optional)"; button "Add to history" (disabled when "what" empty); empty "Nothing recorded yet."; list newest first: timestamp, description, "automatic" tag, "Remove"

# Part C inventory: Storyboard, Director, Scene Wall, modals

Legend: `$` = costs credits / calls a paid or metered API. `LLM` = text-model call (uses the pipeline text provider, may cost). `local` = no network cost. File refs are `file:line` (approx. +-2). Paths: `SB` = src/workspaces/project-hub/StoryboardPhase.tsx, `DP` = DirectorPhase.tsx, `SW` = SceneWallPhase.tsx, `SWW` = src/workspaces/SceneWallWorkspace.tsx, `C/` = src/components/. All Storyboard UI is one JSX expression (`SB:716-2410`); all state/handlers live in ProjectHubWorkspace.tsx and arrive as props. Not mounted in Storyboard (despite imports): FrameChainControls, ResolutionSelect, ModelSelects (Outfit/Angle), FilmLookPanel, FilmLookDriftCheck, CuePlanPanel, NarratorPanel, ExtraAssetsSection (imports only; Filming/other pages use them).

---

## Storyboard

Page order (top to bottom): [modals/overlays] > phase bar (title row, action row, tools row) > scene strip > "Camera, lens & context" collapsible > Extra-shot adder > shot grid + inspector (or empty state).

### 0. Overlays mounted at top (only when opened)
- `BurstScenePanel` (SB:665) when `burstSceneNumber !== null` - full-screen panel "Fill scene with Burst Frame" (details in Modals > Burst panels below).
- `BurstFrameShotModal` (SB:680) when `burstShotNumber !== null` - dialog "Burst Frame" (details below).
- Parent also mounts (outside this file): StyleReferencePicker (opened by Style button), loading banner "Working…" (+ "Run in background" button for angle generation), red error alert with "×" dismiss, left nav (Project title, Switch project, Setup/Production/Delivery progress cards, Format).

### 1. Phase bar - title row (`phase-bar__title`, SB:700)
- H2 "Storyboard" (SB:702)
- Subtitle "Visualize the narrative flow. Click "Edit" to refine prompts."
- Right: label "Director" (uppercase) + accent pill = current persona label (`directorPersonaMeta.label`) + text button "Edit" -> `setActivePhase('director')` (local, navigates).

### 2. Phase bar - action row (`phase-bar__actions`, SB:716-795), left to right
| Element | Label (verbatim) | Shown when | Does | Cost |
|---|---|---|---|---|
| Primary button (SB:719) | `Shot list for scene {n}` if a scene is selected, else `Generate from Script` | `canGenerateStoryboard` AND (no shots at all OR selected scene has no visible shots) | `handleGenerateStoryboard` builds shot list from script | LLM |
| BatchControls (SB:726) | see "BatchControls" below; verb "Generate", scope = scene scope | shots exist AND canGenerateStoryboard AND visible shots > 0 | batch image generation for shots | $ images (batch) |
| CoverageReviewPanel (SB:727) | `Review coverage` / `Hide coverage review` | same group as BatchControls | local analysis report inline panel | local |
| AnimaticButton (SB:728) | `Play animatic` (disabled, title "Make some storyboard pictures first", when no frames) | same group | opens full-screen animatic player | local |
| ShotReviewButton (SB:729) | `Review grid` (title "See every shot as a thumbnail, with its progress, and compare a frame with its clip"); grid dialog titled "Storyboard review", mode "frames" | same group | opens review grid dialog | local ($ only via its "Make this one again" = re-run batch for that shot) |
| Director button (SB:735) | `Director` / `Direct scene {n}` / `Directing scene {n}…` (clapperboard icon) | `canRunDirector` AND 'director' page allowed | `handleDirectScene`: if scene has matching heading in script, Director reads only that scene, proposes shots and merges them into storyboard; else opens Director page. Disabled while running. Tooltips differ for the 3 states | LLM |
| Burst Frame (SB:757) | `Burst Frame` + ` ✓` if focused shot has burstFrame | shots exist | opens BurstFrameShotModal for focused (or first) shot; title explains 20 static setups / 5 s / no audio | none until filming |
| Fill scene with Burst Frame (SB:761) | `Fill scene {n} with Burst Frame` / `Fill scene with Burst Frame` | shots exist AND canGenerateStoryboard AND scenes parsed from script (`burstScenes.length>0`) | opens BurstScenePanel; title "One frame of the scene becomes 20 continuity-locked stills (hard cuts); you pick which fill the scene's shots" | opens only |
| Scene Wall (SB:772) | `Scene Wall` (tertiary button, title "Reels, scene cards, parking and ordering for long scripts") | `canUseSceneWall` AND scene_wall allowed | navigate to Scene Wall | none |
| Export PDF (SB:777) | `Export PDF` (PDF icon) | shots exist; disabled if no visible shots | `handleExportStoryboardPdf` | local |
| Next (SB:787) | `Next: Filming →` (class phase-next) | `canGenerateFilming` | navigate to Filming | none |

### 3. Phase bar - tools row (`phase-bar__tools`, SB:797-879)
- AspectRatioPicker (always): segmented toggle group, `aria-pressed`, icon + label. Options in order: `16:9`, `9:16`, `4:3`, `3:4`, `1:1`, `21:9`, `2.39`, `235:100`, `239:100`. Title: cinemascope ones "{label} Cinemascope". Writes project reference aspect ratio.
- Style button (`styleRefsButton`, from parent): up to 4 thumbnails or "+", text `Style` / `Style · {count}`; title "Style references: the first one is the style frame sent with every image (Midjourney: --sref)"; opens StyleReferencePicker.
- Image-model bar (card with border):
  - Size select (SB:801-820): shown ONLY for models gemini-pro, gemini-flash, nano-21, nano-banana-2-fal, nano-banana-21-fal, wan-v27-image-pro-replicate, seedream, qwen-21-fal, machgen-flux2-dev, machgen-hidream-o1. Options `1K` `2K` `4K` (Seedream: only `2K` `4K`; switching to Seedream bumps 1K to 2K).
  - Divider, text `Model:`
  - Custom dropdown (SB:823-877, min-w 220, closed by default): trigger shows model icon (or provider initial), model label, `▼`. Opened list (w 320, max-h 340, scroll) filtered by model prefs (`isModelOptionVisible`); each row = icon, label, optional badge (Recommended = warn, Cheapest = success, other = accent), provider tag, `goodFor` sentence. Click selects and closes. Option list is data-driven (`referenceModelOptions()`), not enumerated here.

### 4. Scene strip (`renderSceneStrip('storyboard')`, SB:880; defined ProjectHubWorkspace.tsx:12236)
- Nav "Scenes", hidden when scene navigation unavailable.
- Chip `All` + small `{framed}/{total} framed`. Per scene chip `Sc {n}` + small `no shots` or `{frames}/{shots}` (title = slugline; done state styled).
- Note `{n} without scene` when unassigned shots exist.
- Extra chip `Next: Sc {n} ›` + small `scene {m} is done` appears when selected scene fully framed and a next scene exists.

### 5. Collapsible "Camera, lens & context" (`<details class="phase-settings">`, SB:881, CLOSED by default)
- Summary text: `Camera, lens & context` + small `{camera label|Auto} · {lens label|Auto}` (+ ` · persona filter` when filter != all).
- Body (`phase-settings__body`):
  1. `Persona:` select (shotPersonaFilter): `All Personas` + director personas (`None`, `Large-Format Realist`, `Kinetic Dialogue`, `Symmetric Pastel`, `Classic Suspense`, `Warm Adventure`, `George Lucas`, `Custom`). Filters visible shots.
  2. `LoRA:` row (only for model flux, flux-2-klein, flux-2-turbo, z-image, z-turbo): text input placeholder `LoRA URL (optional)`; number input 0-1 step 0.05 (strength, no label).
  3. Camera/lens chip bar (card, wraps): camera icon + `Camera` + chips (data-driven from cameraData: `Auto (No Camera Hint)`, `ARRI Alexa 35`, `RED V-Raptor 8K`, `Sony Venice 2`, `Blackmagic 6K`, `35mm Film`, `16mm Film`, `IMAX 70mm`, `iPhone 15 Pro`; each with thumbnail when not Auto); divider; aperture icon + `Lens` + chips (`Auto (No Lens Hint)`, `14mm Ultra Wide`, `20mm Wide`, `24mm Wide`, `28mm Wide`, `35mm`, `40mm`, `50mm`, `65mm`, `70mm`, `85mm Portrait`, `100mm Macro`, `135mm Telephoto`, `200mm Telephoto`, `40mm Anamorphic 2x`, `45mm Tilt-Shift`, `24mm Probe Macro`, `58mm Vintage`, `8mm Fisheye` + user lenses). Selected chip highlighted. Warn text `Auto AR {ratio}` (title "Lens overrides aspect ratio") when lens forces aspect (anamorphic). Button `Apply to All` (only if shots exist) -> `applyCameraLensToAllShots` (writes camera+lens to every shot; local).
  4. MyLensesControl (C/MyLensesControl.tsx): link-button `+ Add my lens`; when a custom lens is selected, button `x Remove "{label}"`; open form: input placeholder `Name, e.g. Soft portrait`, textarea placeholder `Prompt text, e.g. 75mm lens, soft creamy background`, buttons `Save`, `Cancel`, inline error.
  5. "Gemini Context Memory" card: brain icon + `Gemini Context Memory`; checkbox `Auto-rank multimodal refs for shots` (disabled unless Gemini key configured); checkbox `Self-refine storyboard continuity` (disabled unless key AND first checkbox on); button `Re-match references with AI` (disabled if no references or no shots; title "Let AI re-read every shot and attach the matching characters, location and props from Concept") -> LLM; helper text switches: key set = "Uses Gemini Embedding 2 to pull the most relevant project images and references into each shot. Optional self-refine retries drifted storyboard frames up to two extra passes." / no key = "Add a Gemini API key in Settings to enable image + text context matching." Self-refine costs extra image passes ($).

### 6. Extra-shot adder card (SB:1019; shown when shots exist AND canGenerateStoryboard)
- Label `Insert after` + select of all shots sorted: `Shot {label}`.
- Textarea placeholder `Extra shot idea or type (e.g., 'insert close-up of the pendant under rain')`.
- Button `Add Extra Shot` / `Generating...` (disabled while generating or idea empty) -> LLM.
- After generation, if suggestions exist: label `Suggested references`, link-button `Add all`, pill buttons `Add {type}: {name}` per suggestion (adds concept reference; local).

### 7. Shot area (`shot-page`, SB:1080)
- State A (shots exist and visible > 0): two columns: tile grid + inspector aside.
- State B (shots exist, none visible): empty state grid icon + `No linked shots for this scene yet.` (sub: `Link shots in Scene Wall Inspector or run Sync from Context.`) when scene has no linked shots; else `No shots match this filter.` (sub: `Switch persona or scene filter to widen the board.`).
- State C (no shots at all): film icon + `No storyboard shots available.` / `Complete the storyboard phase first.`

#### 7a. Tile grid (WindowedGrid, virtualized; portrait class when aspect is portrait)
Each `ShotTile` (ShotTile.tsx, button, aria-pressed; click = focus shot in inspector; title = description or prompt):
- Thumbnail (aspect of the shot): image / startFrame / sketch, else film icon placeholder; shimmer while busy.
- Corner label = shot label (e.g. 1.2).
- Status chips (hidden while busy): `Generating…` (accent; busy = generating/editing/sketching/angle-generating), `Failed` (warn, title shows last batch error), cinematography `{score}%` (title "Cinematography score"), `Out of date` (warn; title explains prompt/camera/lens/cast/place changed), `Burst` (accent; title "Burst Frame: Filming uses the 20-shot burst prompt (5 s, no audio)"). Filming-only chips (`Filming…`, `Video`, take-review score, `Frame ready`, `No frame`, `Clip out of date`, `Chained`, `Drift`) do not apply in storyboard mode.
- Text: bold = scene slugline or environment or `Shot`; small = description or prompt.
- Active tile highlighted.

#### 7b. Inspector aside (`shot-page__inspector`, SB:1086) - one panel for the focused shot
Head: text `Shot {label}` (or `Inspector`); `‹` previous and `›` next icon buttons (aria "Previous shot"/"Next shot", disabled at ends).

**(i) Frame area** (`shot-frame`, aspect = shot's effective ratio; has hidden file input accept image/*):
- Sketch mode (when `isSketching`): SketchCanvas 420x236 with its own tools + `Done` button top-right (saves sketch).
- Else shows image (double-click = Full View) / sketch image (dim) / placeholder grid icon + `Shot {label}`.
- Hover overlay (visible on hover or focus-within; hidden while generating), pill buttons in order:
  - `Regenerate` / `Generate Shot` (wand) - only if `canGenerateStoryboard` - `handleGenerateShotImage` - $ image
  - `Upload Frame` (opens file picker, saves as new version; local)
  - `Library` (opens LibraryPickerModal for this shot)
  - `Edit Sketch` / `Sketch Layout` (enters sketch mode)
  - `Full View` (if image or sketch) -> FullResModal
  - `Download` (anchor, if image/sketch)
  - `Inpaint Shot` (disabled w/o image) -> ShotInpaintModal
  - `Relight` (disabled w/o image) -> RelightModal
- Generating overlay: spinner + `Creating...`.
- Top-left badges (stack): `SHOT {label}`; `Director: {persona label}` (shot override or project); `Locked by {name}` (warn, when collaborative lock); button `Angle` (camera icon; toggles angle panel, aria-expanded, disabled while generating); `Compare` (only when >1 version; opens compare); version stepper (only when >1 image version): `‹` `v{n}` `›`; model tag = `generatedBy` text.
- Top-right badges: `SKETCH REF` (if sketch), `POSE MAP` (if openPose map), End Frame thumbnail button with text `End Frame` (if endFrameUrl; opens Full View).
- Bottom: `💡 Suggestion: {aiFeedback}` strip when AI feedback exists.
- **Angle overlay panel** (when Angle open and not generating): label `Angle Edit (FAL)`, buttons `Reset`, `Close`; preset buttons from STORYBOARD_ANGLE_PRESETS: `Front`, `Side`, `Back`, `Top`, `Above Eye`, `Below Eye`, `Top-Down 90°`; CameraAngleControl (below); text hint from angles; checkbox `Angle only, keep everything` (default on); button `Regenerate with Angle (FAL)` / `Adjusting Angle...` (disabled w/o image or while running) -> $ FAL; note `Requires a FAL API key and a base frame.`
- **CameraAngleControl** (CameraAngleControl.tsx): label `Camera Angle`; wireframe canvas preview; view label (e.g. front/3-4); slider `Yaw {n}°` (-180..180); slider `Pitch {n}°` (-45..45); quick buttons `Front` (0), `3/4 Right` (45), `Right` (90), `Back` (180), `Left` (-90).

**(ii) Body** (below frame, SB:1413):
- Row: H4 `Action Description` + edit icon button (toggles `isEditing`; accent when on).
- `Director Persona` select (per shot): `Project Default ({label})` + all personas.
- Then EITHER read-only view OR edit form (toggled by the edit icon). Everything in the numbered list below sits inside the EDIT form (`isEditing`) unless stated.

**Read-only view** (isEditing false, SB:2258): description paragraph (3 lines clamp); small `Prompt` label + mono prompt (2 lines); `Camera: {label} · Lens: {label}`; conditional green `Continuity: Using previous shot` (if forced/auto on; title = reason); accent `Context: Gemini matched refs`; `Voice: {character or ElevenLabs}` when voiceover exists.

**Edit form, in on-screen order:**
1. Textarea description (2 rows); textarea `Image Prompt...` (3 rows; editing clears continuity-refine data).
2. `Key Message (planning note, not rendered)` textarea (1 row), placeholder `What this scene is meant to convey...`.
3. `Leave out (things this picture must not show)` input, placeholder `e.g. text, a logo, a second person` (title "Added to the end of the picture's prompt as 'Do not include: ...'").
4. Checkbox `Draw the card's words in the app ("{text}")` - only when shot is a text card (title explains app draws text clip).
5. `Music cue (planned, used by Build soundtrack on the Filming page)`: MusicCueField = (if music styles exist) select "Music style" with `Write my own` + styles; text input placeholder `e.g. Calm acoustic strings, slow tempo; 16 s`.
6. `Sound effects and ambience (planned)` textarea, placeholder `e.g. Light wind throughout, distant birdsong`.
7. `Transition into the next shot (planned)` input, placeholder `e.g. cross fade, 1 s`.
8. PromptPreview (C/PromptPreview.tsx): collapsed `<details>` "Prompt for {model}" + small `{family} · as written/reshaped`; body shows prompt as shaped for the model, hint text, `Copy`/`Copied` button. Renders nothing when prompt empty.
9. 2-col grid: `Camera` select (icon label; presets list above) and `Lens` select; value = shot override or project default.
10. Section (border-top) `Angle Edit (FAL)`: `Reset` button, same preset buttons, CameraAngleControl, hint, checkbox `Angle only, keep everything`, button `Regenerate with Angle (FAL)`/`Adjusting Angle...`, note `Requires a FAL API key and a base frame.` (duplicate of overlay panel but always visible in edit form) -> $ FAL.
11. Section `Continuity Context`: right-aligned state text `Forced On` / `Forced Off` / `Auto`; 3 buttons `Auto`, `Force On`, `Force Off`; if suggestion exists: text `Smart Assist: Suggest On|Suggest Off — {reason}` + button `Apply` (disabled if can't apply or already equal).
12. Section `Voiceover (ElevenLabs)`: button `Clear` (if voiceover exists); textarea `Voiceover text for this shot...` (3 rows); `Voice Character` select (`Auto (match shot)` + character references); checkbox `Use the character's voice for the generated voiceover` (default on); `Speaker Type` select (`Unset`, `Narrator`, `Character`); ShotLookPanel (see below); `Sound policy (this shot)` PolicySelect; `Music and sound effects (this shot)` MusicSourceSelect; `Dialogue voice (this shot)` select (only when Speaker Type = Character); `Film look` select (+ conditional strength slider and "Why?" input); `Voice Source` select; clip tools; `Voiceover Duration (s)`; warnings; voice engine select; Generate button; audio player. Detail:
    - ShotLookPanel (C/ShotLookPanel.tsx): selects `Composition`, `Weather`, `Eyeline`, `Screen side` (each `None` + knowledge-base options); number inputs `Focal length (mm)` (8-800, placeholder `from the lens`), `Aperture (f-stop)` (0.95-32, placeholder `e.g. 2.8`), `Focus distance (m)` (0.1-1000, placeholder `e.g. 2`); under them a list of conflict notes prefixed `Avoid:` (danger) or `Check:`.
    - PolicySelect options: `Like the scene or film` (inherit), `Narration only`, `Ambience only (may still contain some music)`, `Dialogue only`, `No music`, `Silent`, `Model sound on` (each has hover hint).
    - MusicSourceSelect options: `Like the scene or film`, `Model's own music`, `Build from my cues`, `No music`; choosing asks confirmation first (`confirmMusicSource`).
    - Dialogue voice options: `Like the film ({current})`, `Automatic`, `Recorded voice into the model`, `Change the voice afterwards`, `Video model speaks`.
    - Film look select: `Project film look` (+ ` (none set)`), `Off for this shot`, `Other strength` (disabled when project has no look). If Other strength: label `Strength {n}` + range 1-100; if any override: input placeholder `Why? (for example: flashback, no look)` (max 160) + description line.
    - Voice Source options: `Project setting ({current})`, `Automatic`, `Video model speaks`, `Recorded voiceover`, `No voice`.
    - Clip tools (only when shot has a video AND a project path): button `Remove sound from this clip` (-> `Sound removed` disabled once done; local ffmpeg, keeps `.with-audio` copy) and button `Stabilize this clip` (local; makes a steadier copy as a new clip version; toasts "steadying the clip...").
    - `Voiceover Duration (s)` number (min 0, step 0.1), placeholder `Planned length`.
    - Warnings (warn/subtle text): `Multiple cast matches: {names}. Select a voice.`; `Selected voice is not in this shot’s cast.`; `No cast match — using default ElevenLabs voice.`
    - Voice engine select (only if canGenerateStoryboard and custom audio endpoints exist): `Voice: ElevenLabs` + `Voice: {endpoint}` (saved as hub default).
    - Button `Generate Voiceover` / `Generating Voice...` (only if canGenerateStoryboard; disabled when text empty or running) -> $ ElevenLabs (or custom endpoint).
    - Native audio player when a voiceover exists.
13. Section `Context References`: buttons `Gemini Context` / `Matching...` (disabled while running or no Gemini key; embedding API call) and `+ Add` (blank reference row); notes: Gemini context note text, continuity auto-refine note text; three quick-add selects `+ Character`, `+ Environment / World` (names suffixed ` (World)` when a world exists), `+ Prop / Product`. Each reference row: thumbnail or `No Image`; badge `Auto-matched by text` (warn; title "Nothing was listed on this shot for this slot, so it was attached because this name appears in the shot's text - double-check it's actually needed here."); inputs placeholder `Name (e.g., Wardrobe)`, `Purpose (e.g., match lighting)`; tag select `Lighting`, `Wardrobe`, `Props`, `Other`; buttons `Upload`, `Clear` (if image), `Remove`.
14. Section `OpenPose Composition`: button `Clear Pose` (if map set); help `Lock character position with a pose map. Upload a frame or pick a preset.`; subsection `Pose Source` (button `Upload`/`Replace`, `Clear`, preview image or `Upload a pose source image`, button `Generate OpenPose` / `Generating OpenPose...` (needs source; canGenerateStoryboard) -> $ model call); subsection `Pose Map (OpenPose)` (button `Upload`/`Replace`, `Clear`, preview or `Upload a pose map or pick a preset`, `View Full` (opens FullResModal)); preset buttons `Hero Stand`, `Walk Cycle`, `Seated` (render a local pose map).

**Always-visible below edit/read view (SB:2286-2370):**
- `Refs` row: small thumbnails of the concept references actually sent with this shot, ordered by importance (title "Concept references sent with this shot, most important first"; each thumb title `{n}. {label}`); hidden when none.
- Chips: characters (accent), environment (accent), products (danger).
- `Wardrobe Override (Optional)` block (only when candidate characters have outfits): per character: name + select (`Auto ({outfit})` / `Auto`, plus outfits) + italic auto reason; line `Wardrobe: {outfit names}` when outfits resolved.
- `Cinematography Score` badge (only when a critique exists): aperture icon, lighting bar (title "Lighting"), composition bar (title "Composition").

### 8. BatchControls (C/BatchControls.tsx) states
- Idle: [resume banner `An unfinished batch was found: {n} done, {m} left.` + `Resume it`/`Discard`] [failed-list dropdown `{n} failed ▾`] [status text = estimate (time, disk, cost) or `{x} of {y} done`] [`Retry {n} failed`] [`Redo {n} out of date`] [`Regenerate ▾` menu: `All {n}{where}` (hint "New versions; current ones are kept"), `Selected…` (hint "Tick the ones to redo")] [primary `{Generate} remaining ({n}){where}` (title "Run the N without a result, in order"; disabled when none remaining)] [split `▾` menu "More ways to start": `Remaining ({n})`, `From the first, one by one ({n})`, `From a chosen item…`, `Set price per item…` (only when provider known)].
- Running: spinner + progress text (`Pausing after the current item…`, `Paused · `, `Stopping after the current item… `), failed-list, buttons `Pause` (running), `Resume` (paused/pausing), `Stop` (title "End the batch. Finished items are kept.").
- Picker dialog (`Choose {items} to regenerate` / `Choose where to start`): search input `Search`, quick buttons `All`, `None`, `With a result`, `Without a result`, `Failed last time` (if any), grouped rows with group toggle `Select|Clear {n}`, row status `Has a result` / `Not made yet` / `Failed last time` / blocked reason, checkbox `Also redo items that already have a result (a new version is added)`, buttons `Cancel`, `Regenerate {n} selected` or `{Verb} {n} from here`; empty `Nothing matches.`
- Price dialog `Price per item: {provider}`: number input, `Cancel`, `Save`.
- All batch image generation = $ per item.

### 9. Review Grid dialog (C/ShotReviewGrid.tsx, via ShotReviewButton)
- Title "Storyboard review"; selects `Show frames or clips` (`Frames`, `Clips`), `Scene` (`All scenes`, `Scene {n}`); `Close`. Cell grid with state chips; click cell opens detail: hint `Frame on the left, the clip's start, middle and end on the right.`, buttons `Remove sound from this clip`/`Sound removed`, `Make this one again` (retry -> $), `Hide`; `No frame yet.` / `No clip yet.`

### 10. Animatic player (workspaces/project-hub/AnimaticPlayer.tsx)
- Button `Play animatic`; full-screen overlay (aria "Animatic") with `×` close, play control `Play`/`Pause`/`Replay`, range scrubber 0..duration; local only.

### 11. Coverage review (C/CoverageReviewPanel.tsx)
- Toggle `Review coverage`/`Hide coverage review`. Report: green `Nothing to flag: every scene has coverage, no camera notes, no conflicting choices.` or sections: per scene `Scene {n}: {slugline} ({x} shots, about {y} expected)`; `Camera direction` list; `Continuity between shots` list with confidence, message, reference + button `Intended`; `Choices that work against each other` list `Shot {n} ({severity}): {message}`.

### 12. Burst panels (see also Modals)
- BurstFrameShotModal (C/BurstFrameShotModal.tsx, dialog "Burst Frame"): title `Burst Frame`; text "Create a five-second video with 20 static setups and hard cuts from this frame or its concept references. Filming uses the prompt exactly, with audio off. Choose a model that supports exactly five seconds."; button `Close`; `Shot` select (shot labels + ` · Burst` / ` (no frame)`), frame thumbnail, description; when stored: green block `Burst active for {shot}: 5 s, 20 setups, audio off…` with buttons `Film now`/`Filming...` (disabled if filming unavailable; -> $ video) and `Remove Burst`; `Prompt check: …` warning; `<details>` `View prompt ({n} characters)`; then BurstFramePanel: header `Burst Frame · Phil Langer`; source toggle `Start frame` (+ ` + References`) / `References only`; warning `Choose at least one reference image.`; link `Choose Seedance 2.5 Omni`; upload references button, reference thumbs (click removes), `No references; use the start frame.`, `Add:` selector; buttons `Analyze start frame` / `Start frame + Analyze references` / `Analyze references` / `Analyzing...` (Gemini; disabled w/o key; title "Gemini key missing; fill in the fields manually") -> $ Gemini; `Apply Burst prompt`; textareas `Continuity (preserve the same subject and setting)`, `Style (light, palette, texture, lens)`; selects `Subject`, `Lighting` (`Consistent with start frame`, `Time-of-day variants (shots 18-20)`); checkbox `Compact version (for models with short prompt limits)`; `<details>` `Shot list ({n}) – Default|from image analysis`.
- BurstScenePanel (C/BurstScenePanel.tsx, full-screen): title `Fill scene with Burst Frame`; text "One frame → 20 still compositions with hard cuts (same subject, set and light; only the camera changes). You choose which stills go into the storyboard."; scene select `Scene {n} · {slugline}`; `×`; label `Source frame` (thumbnails; warn `No shot of this scene has a frame yet. Generate the establishing frame first (or add a location reference).`); `Video model (start frame)` select; settings line; selects `Subject`, `Light` (`Same as source`, `Time-of-day variants (18–20)`); checkbox (analyze with AI; disabled if no key or continuity typed); textarea `Continuity (optional, skips the analysis)` placeholder `e.g. woman in a red wool coat at a kitchen table, mug in front of her, pendant lamp above`; `<details>` `Planned coverage of this scene ({n} of 20 setups)`; `<details>` `Prompt preview · {n} characters` + checkbox `Edit by hand (sent verbatim)` + check text `Prompt check ok.`; primary `Generate burst (spends credits)` / `Running…` ($, disabled w/o source or key); `Cancel` while running; section `Burst stills` with job select (`{time} · {model} · {status}`), empty `No burst for this scene yet. Pick a source frame and a model, then generate.`; status line; buttons `Suggest: empty frames in scene order` (title "Stills 2… follow the scene's shot order"), `Clear choice`; 4-col still grid, each with select `Not used` / `Next empty frame` / `New shot` / `shot:{n}`; primary `Apply {n} to storyboard`; result lines `New shot {n} from still {i} ({label})` / `Replaced|Filled shot {n} with still {i}`.

---

## Director

Mounted by DP:507 (single JSX expression, `h-full flex flex-col gap-6`). Props are state from ProjectHub.

### Disabled state
- `!canRunDirector`: dashed card, clapperboard icon, `AI Director Mode is disabled for this integration.` Nothing else renders.

### 1. Phase bar (`phase-bar`, DP:517)
- Left: H2 `AI Director Mode` (clapperboard icon); subtitle `Turn your script into a shot list with cinematic direction.`
- Right (row), in order:
  - Danger button `Cancel text request` - only while `isDirecting` AND resolved text provider supports cancellation.
  - Hidden file input (.json) + button `Import plan` (title "Import and validate a JSON shot plan without calling a model"; local validate).
  - Persona select in a card (writes project `directorPersona`): None, Large-Format Realist, Kinetic Dialogue, Symmetric Pastel, Classic Suspense, Warm Adventure, George Lucas, Custom.
  - Button `Talk to Director` (audio icon; disabled without `apiKeyReady`) -> opens live voice conversation (LiveConversation, Gemini live; $).
  - Primary switches on `directorTreatment`:
    - none: button `Auto-Direct Scenes` / `Auto-Direct Selected Scenes` (when scene selection enabled and scoped) / `Analyzing...` (spinner while running; disabled while running) -> LLM (long).
    - exists: button `Save` (saves snapshot) + button `Apply to Storyboard` / `Apply to {scope summary}` (grid icon) -> writes shots into storyboard (local).

### 2. Storyboard Scope card (only when `directorSceneSelectionEnabled`, DP:~600)
- Label `Storyboard Scope`; toggle buttons `All`, `Range`, `List`; right text `{n} scenes detected`; button `Missing Shots` (selects scenes with no shots); text `{n} scenes without shots` or `All detected scenes already covered`.
- Range mode: number input (start, 1..N), text `to`, number input (end), hint `Example: 12 to 34`.
- List mode: text input placeholder `1,2,7-10,33`, hint `Comma list and ranges are supported.`
- Summary pill (`directorSceneScope.summary`) + text `Applies to Director and Generate Storyboard from Script.`; parse error in danger text.

### 3. Snapshots (DP:~690)
- When treatment exists: text input placeholder `Snapshot name (optional)` + button `Save Snapshot`.
- Heading `Saved Storyboards ({n})`; empty text `No saved director storyboards yet.`; list (max-h 44, scroll): name, `{scope summary or All scenes} · {n} shots · {date time}`, buttons `Load`, `Delete`.

### 4. Director Voice & Transcript card (DP:~750)
- Title `Director Voice & Transcript` (audio icon); text `Speak live with Director Mode or import audio, podcasts, interviews, or video clips and turn them into a transcript for Script.`
- Hidden file input (audio/video types) ; buttons `Live Talk` (disabled w/o apiKeyReady) and `Import Audio / Video` (upload icon; disabled w/o key or while `Transcribing...`) -> transcription $ (Gemini).
- Status text (`directorAudioStatus`) when present.
- When a transcript exists: label `Last Transcript`, source name (or `Audio transcript`), buttons `Use as Script` (replace), `Append to Script`, `Clear`; scrollable `<pre>` transcript; tip `Tip: this imports the transcript into Script. If you want screenplay formatting afterwards, use AI Writer or Script Doctor in the Script phase.`

### 5. Result area (mutually exclusive)
- Running: big clapperboard, `The Director is reading your script...`, `Analyzing mood, pacing, and visual symbolism.`
- Idle, no treatment: script icon, `Ready to direct. Click "Auto-Direct Scenes" to begin.`
- Treatment present: two columns:
  - Sidebar H3 `Director's Notes`: `Mood` (quoted italic), `Visual Theme`, `Pacing`, `Key Symbols` (chips).
  - Main: H3 `Proposed Shot List ({n})` + button `Discard & Retry` (clears treatment + active snapshot); grid of cards, each: badge `Shot {label}` (shotLabel or `scene.shot` or number), shot-type preset id, description (2-line clamp, title = full), camera icon + camera angle, sparkles icon + lighting preset id, italic rationale in quotes (3-line clamp). Cards are read-only (no per-card buttons).

---

## Scene Wall

### A. SceneWallPhase wrapper (SW:448, `space-y-6`)
- Phase bar: H2 `Scene Wall (Pro)`; text `The wall view of your storyboard for long scripts: reels, scene cards, parking and drag ordering. The scene strip in Storyboard and Filming follows the scene you pick here.`
- Stat pills: `Shots: {n}`, `Characters: {n}`, `Environments: {n}`, `Script: Loaded|Missing`.
- Buttons (right):
  - Not enabled: primary `Activate Scene Wall Pro` (enables feature).
  - Enabled: `Sync from Context` (`handleDeepSyncSceneWallFromScript('Project Context')`, local), `Generate Outfits` (disabled when no character has a base image; -> $ image generation for outfits), `Disable`.
  - Always: `Back to Storyboard`.
- Not enabled: text `Scene Wall is optional in Pro mode. Activate it to unlock reel/scene cards, drag-and-drop ordering, and script-context sync.`
- Enabled: SceneWallWorkspace; if no change handler: `Scene Wall state is not connected in ProjectHub.`

### B. SceneWallWorkspace (SWW:417) top to bottom
1. Header: H2 `Scene Wall Pro`; `Organize reels, plan story flow and discuss the edit.`
2. Toolbar buttons: `Sluglines from Story Bible`, `Sync Storyboard + Concept`, `Renumber` (renumber by board order), `+ Reel` (adds a 20-scene reel), `Reset 6x20` (danger; confirm dialog "Reset Scene Wall to 6 reels / 120 scenes?", confirm label `Reset Scene Wall`). All local.
3. Search input placeholder `Search scenes (slugline, code, number, VFX label)`; select (aria "Filter scenes by status") `All scenes`, `Active only`, `Parked only`; text `{n} active scenes · {m} parked`.
4. `VFX Prefix` input (sanitized); button `Generate VFX IDs`; checkboxes `Auto Storyboard Link`, `Auto Concept Link`, `Auto Sync` (all default on).
5. Status text (success) after script ops; sync report banner (`role=status`) with message + `{n} scene(s) preserved in Parked / Omitted.` + `Duplicate headings are tracked by occurrence: …` + `Unmatched shots: …`.
6. Board: CSS grid of reel columns (min 260px) + Parked column. Each reel column (drop target): editable reel name input, `Sc 001 - 020` range text, button `+ Scene`, empty text `Drop scene here`. Scene card (draggable, click selects, double-click opens in Storyboard): `{sceneCode} · {###}`, slugline (truncated), VFX label chip, still image or `Still Placeholder`, `{n} Shots`, `{n} Links`. Last column `Parked / Omitted`: `Scenes parked outside the structure`, empty `Park removed scenes here`, cards with `Reason: {reason}`.
7. Scene Inspector panel: empty `No scene selected.`; else H3 `Scene Inspector`, button `Open in Storyboard` (if handler), text `Storyboards, shots and metadata for each scene.`; fields: `Scene #` number, `Scene Code`, `Move to reel` select (reels + `Parked / Omitted`), buttons `Move earlier` / `Move later` (disabled at ends; group aria "Keyboard scene ordering controls"), `Slugline` textarea (3 rows), `VFX Label (e.g. CAF)`, `Scene Notes` textarea (2 rows); `Scene Still` preview or `Placeholder` + `Upload Still`, `Clear`; `Linked Project Shots` (count, buttons per shot number toggle link, title = description; empty `No ShotPrompts in the project.`); `Linked Concept References` (count, toggle buttons `{TYP} · {name}`, empty `No concept references in the project.`, joined names line); `Storyboard / Shot Cards` + `+ Shot` (empty `No shot cards yet.`; per card: code input, `Remove`, title input placeholder `Shot title`, notes textarea placeholder `Shot notes`, image or `Shot Placeholder`, `Upload`, `Clear`); bottom actions: `Park Scene` (or `Restore to Reel` if parked), `Duplicate`, `Delete` (no confirm).
- No credit cost anywhere in SceneWallWorkspace.

---

## Modals

### ShotInpaintModal (workspaces/project-hub/ShotInpaintModal.tsx)
- Opens from inspector overlay `Inpaint Shot`; renders null without an image. Title `Inpaint Shot {n}`; text `Paint a mask over the area you want to replace.`; `×`.
- Canvas: base image + red mask canvas (pointer paint).
- Buttons: `Paint`, `Erase` (mode toggle), `Clear Mask`; slider `Brush Size` (6-120, default 28).
- Textarea `Prompt` (3 rows), placeholder `Replace with...` (empty prompt falls back to "Reconstruct the masked area seamlessly.").
- Select `Model`: `Nano Banana Pro` (default), `Nano Banana 2 Edit (FAL)`, `Flux 2 Pro`, `Z-Turbo Inpaint`, `Grok Imagine Edit (FAL)`.
- `Resolution`: select `1K`/`2K`/`4K` (Nano Banana models, default 2K) or `Match Input`/`0.5 MP`/`1 MP`/`2 MP`/`4 MP` (Flux 2 Pro, default Match Input); static text `Auto` for Z-Turbo and Grok.
- Button `Run Inpaint` / `Inpainting...` (disabled until mask painted or while running) -> $ image edit; status line (`Paint a mask before inpainting.`, `Inpainting...`, `Inpaint applied to shot.`, `Inpaint failed: …`). Result replaces shot image as new version.

### RelightModal (workspaces/project-hub/RelightModal.tsx)
- Title = passed title (shot); text `Relight the scene while preserving composition.`; `×`.
- Left: label `Source Image`, image, button `Full View`.
- Controls: `Model` select (`VEO Studio Nano Banana Pro`, `Gemini 3 Pro`, `Replicate (Qwen Edit)`); `Preset` select (`Neutral Soft`, `Golden Hour`, `Noir`, `Neon Night`, `Studio Softbox`, `Cinematic Rim`, `Volumetric`, `Split Key + Neon Rim`, `High-Key Fashion`, `Window Bounce`, `Warm Practical + Cool Fill`, `Overhead Stage`); `Direction` select (`Front`, `Left 45`, `Right 45`, `Back / Rim`, `Top`, `Under`); `Light Color` (color swatch + hex text input, default #ffffff); `Intensity` slider 0-1 step .05 + value (default 0.70); `Softness` slider 0-1 + value (default 0.60); `Environment` input placeholder `e.g., rainy alley, studio haze`; `Notes` input placeholder `e.g., keep skin tones natural`.
- Prompt preview text (first 160 chars + "...").
- Button `Relight Image` / `Relighting...` (disabled while running) -> $ image edit; status text beside it.

### FullResModal (workspaces/project-hub/FullResModal.tsx)
- Backdrop click closes. Header `{title}` or `Full View`; `×`; scrollable black area with the image at full width. No other controls. (Used by Full View buttons, double-click on frame, End Frame, pose map, Relight.)

### LibraryPickerModal (workspaces/project-hub/LibraryPickerModal.tsx)
- Returns null when closed. Header `Asset Library` / `Pick an image from recent projects.`; `×`.
- Search input placeholder `Search assets or project names...` + count `{n} items`.
- Body states: `Loading assets...`; warn error text; `No assets found.`
- Grid (2/3/4 cols) of cards: 16:9 image, bold name, project name, optional detail line; click = pick asset (applies to the target shot or reference).

### NewProjectModal (workspaces/project-hub/NewProjectModal.tsx)
- Header `New Project` / `Name it, then choose where to save it.`; `×` (disabled while creating; backdrop close disabled while creating).
- Label `Project name`; input placeholder `Untitled Project` (autofocus, Enter submits).
- Text `You'll be asked to pick or create a folder to save it in.`; warn error text.
- Buttons `Cancel`, primary `Choose Folder & Create` / `Creating…`.

### Other dialogs mounted from Storyboard (cross-reference)
- BurstFrameShotModal, BurstScenePanel, Review grid, Animatic, BatchPicker/Price dialogs, MyLensesControl inline form, StyleReferencePicker (parent), LiveConversation (Talk to Director, parent) - described above.

# Part D inventory: Review, Marketing, Publishing, Team

Paths: `PH` = src/workspaces/project-hub, `C` = src/components, `S` = src/services. Mounts in src/workspaces/ProjectHubWorkspace.tsx: team 12503, publishing 12540, marketing 12544, review 12547. Phases in `PH/phases.ts`: review "Continuity check and approval", marketing "Posters, thumbnails, promo", publishing "YouTube details and finished extras · copy out" (step), team "Sync, chat and meetings" (kind tool, parent script, only reachable from header/team mode).

Cost legend: PAID = sends a model/API call (credits/quota); LOCAL = no API call.

## Review
Source `PH/ReviewPhase.tsx` (props-only component, root `div.space-y-6`, 452-673). Note: ShotTakeReviewPanel, RankingWeightsPanel are NOT mounted here (only FilmingPhase/ShotTile use them). AnimaticButton, CoverageReviewPanel, QaPanel etc. are imported (lines 14-15, 208) but NOT rendered. Whole page has no collapsibles, tabs, selects, toggles or text inputs.

### A. Header bar `.phase-bar` (453-505)
- H2 "Project Review & Analysis" (455); sub "AI-powered continuity checks and quality assurance." (456)
- Button row (458-504), left to right:
  1. "Gemini Continuity Review" (BrainIcon, app-secondary) 459-465. Label while running: "Reviewing...". Disabled when `geminiContinuityReviewRunning` OR no shot has videoUrl/imageUrl/startFrameUrl. PAID: Gemini Embedding 2 (or chosen vision model); throws "Add a Gemini API key in Settings to enable Gemini Continuity Review." if no key and no vision model (ProjectHubWorkspace.tsx:8135). Errors go to setError. Creates Activity task "Gemini Continuity Review" with "Stop review". Writes `continuityReview` onto shots.
  2. "Re-Film Drift Queue" (PlayIcon, app-secondary) 466-474. Hidden unless `canGenerateFilming` (feature 'filming-generation'). Disabled when `continuityPriorityQueue.length === 0`. PAID: re-generates video per queued non-aligned shot (handleGenerateShotVideo, ProjectHubWorkspace.tsx:10889); shows error "No continuity-priority shots are ready for re-filming." if none ready (needs frame, voiceover if required, motion ref for kling-motion).
  3. "Analyze Project" (MagicWandIcon, app-primary) 475-482. Hidden unless `canAnalyzeReview` (feature 'review-analysis'). Never disabled. PAID: analyzeProjectDraft text-model call (script + guidelines + shots); fills reviewFeedback and each shot's aiFeedback. Loading text "Analyzing Project Draft for Consistency...".
  4. "Export to Timeline" (ListIcon, app-secondary + `phase-next`) 483-489. Disabled when no shot has videoUrl. LOCAL: reads video durations, hands rough cut to Export/timeline (onRoughCutReady). Errors "No filmed content to export." / "A filmed shot has no usable duration. Check its video before exporting."
  5. "XML for Premiere" (PdfIcon) 490-496. Disabled when no videoUrl shots. LOCAL: downloads `<project>_premiere.fcpxml`.
  6. "XML for Resolve" (PdfIcon) 497-503. Same, `<project>_resolve.fcpxml`.

### B. Card "Gemini Continuity Review" `.pk-card.pk-card--accent` (507-565)
- Title (BrainIcon) "Gemini Continuity Review" (512)
- Body: "Uses Gemini Embedding 2 after render to compare each filmed shot against start frames, prior shots, motion refs, concept anchors, moodboard and research context." (515)
- Status line, conditional:
  - reviewed > 0: "Reviewed {n} shots." + " Last pass: {locale date-time}." (519-520)
  - else: "Run the continuity review once you have rendered shots to surface drift and create a re-film priority queue." (524)
- 4 stat tiles (528-545), read only: "Average" ({averageScore or --}), "Aligned" (success tone), "Watch" (warn), "Drift" (danger). Each min-w 88px.
- Priority queue grid (547-564), shown only when queue non-empty; 3-col md, first 3 only (`slice(0,3)`): each tile "Shot {label}", "Priority #{rank}", review summary (warn text), "Score {n}% · Queue {priority}". Tiles are not clickable.

### C. Result area, mode-dependent on `reviewFeedback` (567-671)
**C1. No feedback yet (empty state 652-670)** dashed box, centered:
- Icon tile (MagicWandIcon), H3 "Ready for Review", text "Let the AI Producer analyze your project draft for continuity, pacing, and visual consistency before export."
- 4 static chips: "Continuity Check", "Pacing Analysis", "Visual Consistency", "Shot-by-Shot Feedback"
- Button "Run Analysis" (custom bg-action classes, not app-button) 665-669; hidden unless `canAnalyzeReview`; same handler as "Analyze Project" (PAID).

**C2. Feedback present** `grid lg:grid-cols-3 animate-fadeIn` (568-651)
- Left col (1/3):
  - Score card (571-581): H3 "Overall Quality Score"; SVG ring 0-10 (green >7, amber >4, red else) with big number; italic quote of `summary`.
  - Card "Critical Feedback" (ClipboardCheckIcon) 583-606 with three bullet lists: "Strengths" (success), "Weaknesses" (danger), "Continuity Issues" (warn; empty state italic "None detected.").
- Right col (2/3) card (610-650): header "Shot-by-Shot Analysis"; scroll list max-h 600px, one row per shot in `shotPrompts` (all shots, not only reviewed):
  - 128x80 thumb of `imageUrl` or "NO IMG"; green dot top-right if `videoUrl` exists
  - "Shot {label}"; pill "{Drift|Watch|Aligned} {score}%" if shot has continuityReview (tone classes)
  - description (2-line clamp)
  - continuity summary strip (if review)
  - "AI Critique:" {feedback} block if per-shot feedback exists, else italic "No specific feedback."
  - Rows are read only.

## Marketing
Source `PH/MarketingPhase.tsx` (root `div.h-full.overflow-y-auto`, 439-547). Order: PublishPanel, Marketing Image Models card, ExtraAssetsSection. No page H2/phase-bar.

### A. PublishPanel (`C/PublishPanel.tsx`; mounted 440-445 with chapters from Scene Wall reels: reel name minus "Chapter N:" prefix, sceneStart). `.pk-card` aria "Publish details" (45). All edits LOCAL (write storyBible.publishDetails); Copy buttons use clipboard + toast "{what} copied." or warning "Could not copy ...".
- H3 "Publish details" (48); sub "Title, description, tags, thumbnail text, pinned comment and upload settings. They come from the YouTube metadata file in the script package, or type them here." (49)
- Button "Copy everything" (51): disabled when no description AND no titles. Copies publishDetailsAsText.
- Fieldset "Title options" (legend) radios (`name=publish-title`), shown only if titles exist (55-66); plus reason paragraph `titleReason` if set. Choosing sets `chosenTitle`.
- Field "Title to upload" single-line input + "Copy" (67). Warning (role=alert) "This title is {n} characters; YouTube allows 100." when >100 (68).
- Field "Description" textarea 14 rows + "Copy" (69).
- Button "Rebuild chapter times from the scenes" (71-79): disabled when no chapter lines (needs Scene Wall chapters + shots with scene numbers); tooltip when disabled "Needs chapters on the Scene Wall and shots with scene numbers", else "Rewrite the Chapters list from the scenes (8 seconds per shot unless a shot says otherwise)". Hint text "No chapters found on the Scene Wall." when none. LOCAL.
- Field "Tags (comma separated)" textarea 2 rows + Copy (82); warning "Tags are {n} characters; YouTube allows 500." when >500 (83).
- Field "Thumbnail text" input + Copy (84); "Thumbnail prompt" textarea 3 rows + Copy (85); "Pinned comment" textarea 2 rows + Copy (86). Every Copy disabled when its value is blank.
- Block "Upload settings" (88-99): label + 2-col grid, one text input per existing key in `settings` (key shown as label, e.g. videoLanguage, category, madeForKids, aiDisclosure; not fixed). Empty: "None yet. Import the YouTube metadata file to fill these in."
- Block "Still to decide by hand" bullet list, only when `toDecide` non-empty (101-106).
- Empty-project state: all fields blank; nothing hidden except title options and toDecide.

### B. Card "Marketing Image Models" `.pk-card` (446-528)
- H3 "Marketing Image Models" (449); sub "Choose the generator for posters, thumbnails, and promo creatives." (450)
- Right of header, conditional (452): label "Output Size" + select (value imageSize). Shown only when model is one of gemini-pro, seedream, nano-21, nano-banana-2-fal, nano-banana-21-fal, wan-v27-image-pro-replicate, qwen-21-fal, machgen-flux2-dev, machgen-hidream-o1. Options: seedream => "2K","4K"; others "1K","2K","4K". Default state from parent (`imageSize`).
- Chip row (single-select buttons, max-h 80px scroll, 476-517), in order (label via `marketingModelName`, modelCatalogs.ts:257/493): VEO Studio Nano Banana Pro; Nano Banana Pro; Nano Banana 2.1; Nano Banana 2.1 (FAL); Imagen 4; Gemini 3 Pro; Grok Image; Grok Imagine (FAL); Nano Banana 2 (FAL); Z-Image; Qwen Image 2512; Qwen Image Max (FAL); Qwen Image 2.1 (FAL); Qwen Multi-Angle; Qwen Image Max Edit (FAL); Qwen 2511; FLUX.2 dev (MachGen); HiDream O1 (MachGen); Nano Banana 2 (fast); Z-Turbo; `flux` (no label entry exists for id `flux` in REFERENCE_MODEL_LABELS, so the chip shows the raw text "flux"; only `flux-pro` => "Flux 1.1 Pro" is labelled); Flux 2 Klein; Flux 2 Turbo; GPT Image 1.5; Seedream v5 Lite (FAL); Seedream 4.5; then one chip per custom image endpoint (`endpointOptions('image')`). Active chip = filled action colour. Choosing does not call anything; it only sets the model for later Generate clicks (PAID later).
- Warnings (conditional):
  - "Gemini API key required for Google-hosted models." (warn) when no apiKeyReady, not Replicate-Google provider, and model in gemini-pro/imagen/gemini-flash (518-522)
  - "Tip: Upload a base image first to unlock edit/multi-angle models." when model is qwen-2511, qwen-multiangle or qwen-max-fal-edit (523-527)

### C. ExtraAssetsSection "Marketing Assets" (`C/ExtraAssetsSection.tsx`, mounted 529-546; own styled-jsx card `.extra-assets-section`)
- H3 "Marketing Assets"; sub "Create posters, thumbnails, and promo materials for your project" (142-143)
- Category tabs (147-161), with count badge each; default active "Movie Poster": 🎬 "Movie Poster", 📷 "Thumbnail", 📱 "Social Media", 📢 "Promo Material", ✨ "Custom" (data/extraAssetTypes.ts:23-58).
- Asset grid (165-215): card per asset in active category: preview (aspect-ratio from asset.aspectRatio, default 16/9), image or placeholder icon + "No image", overlay spinner "Generating..." while generating; footer name + ratio; click selects. Last tile button "+ Add {Movie Poster|Thumbnail|Social Media|Promo Material|Custom}" (creates asset "{Label} {n}", selects it, default aspect for category). LOCAL.
- Asset Details panel (218-435), only when an asset is selected: header "Asset Details" + "×" close.
  - "Name" text input
  - "Description / Prompt" textarea 3 rows, placeholder "Describe what this asset should show..."
  - "Aspect Ratio" button group (single select): "Movie Poster" 2:3, "One-Sheet" 27:40, "16:9 Landscape", "Ultrawide" 21:9, "Square" 1:1, "9:16 Portrait", "4:5 Portrait", "Banner" 3:1, "Wide Banner" 16:3 (data/extraAssetTypes.ts:79-88)
  - "Script Excerpt (Context)" textarea 2 rows, placeholder "Paste relevant script text for context..."
  - "Linked Concepts": chip toggles per project reference (name), max-h 180 scroll; shown only if references exist
  - "Linked Shots": chip toggles per shot number, max-h 180 scroll; shown only if shots exist
  - "Versions": thumbnail strip, shown only when >1 version; click selects version
  - Actions: "Upload" (file picker image/*, reads as data URL, becomes version 0; LOCAL); "Generate with AI" (SparklesIcon; shown only when onGenerateAsset provided AND apiKeyReady computed as custom endpoint model OR veo-studio-image OR gemini key OR Replicate-Google OR nano-banana-pro; disabled while generating; label "Generating..."; PAID: calls generateMarketingImage with selected Marketing model + Output Size; errors via handleError); "Delete" (TrashIcon, red; removes asset immediately, no confirm).
- Empty state: no assets in category shows only the "+ Add ..." tile; no separate empty text.

## Publishing
Source `C/PublishingView.tsx` (127 lines), root `div.h-full.overflow-y-auto` (82). Props from hub: `onEdit` => switches to Marketing; `onRemoveExtra`; `setStoryBible`; `projectPath`; `projectName`. No page H2/phase-bar. Nothing is posted from the app. Order:

### A. "Platforms and schedule" card (`C/PublishPlanPanel.tsx`, `.pk-card`, aria "Platforms and schedule"), rendered only when `setStoryBible` passed (always in hub) (83-85)
- H3 "Platforms and schedule" (97); sub "Tick the platforms this film goes to, set a time, and choose the finished video. Export writes a folder per platform into the project (Export/…) with the caption, tags and a readme. Nothing is posted from here." (99)
- Counter "{n} of 16 chosen" (102)
- Conditional notes: "Save the project first: an export package is written into its folder." (no projectPath, 105); "No description yet. Write it on the Marketing step, then export." (no publishDetails.description, 108)
- 16 platform rows (PLATFORM_PROFILES, services/socialPlatforms.ts:38-55), each with checkbox aria "Post to {name}", bold name, optional "export only" tag, optional "uploaded {date}": YouTube, Vimeo, Telegram (channel), Facebook Pages, Instagram (Reels), Threads, TikTok, X (Twitter), Pinterest, Dailymotion, LinkedIn; export-only: Snapchat, WhatsApp, WeChat, Bilibili, Rumble. Default unchecked.
- When a row is checked (123-172), indented block:
  - "When" `datetime-local` input (aria "{name} time"); LOCAL
  - Button "Choose video" / "Choose another video" (native file picker; needs desktop app else toast "Choosing a video needs the desktop app."; disabled while that row busy). Reads length/shape via ffmpeg probe; after pick shows "{file} · {n} s · {vertical|horizontal|square}". Toast warning if probe fails.
  - Checklist (aria "{name} checklist"): "✓/○ Video chosen", "Caption written", "Within limits", "Time set" (tooltip of unmet reason). "Uploaded by hand" check is filtered out.
  - Problems bullet list (limit messages) when any.
  - Button "Export package" / "Export again" / "Writing…": disabled when no projectPath, writer unavailable, busy, or no video chosen. LOCAL: writes Export/<platform> folder (caption, tags, readme, video). Success toast "{name} package written to {folder}."; shows "in {folder} · {date-time}" afterwards.
  - Button "Mark uploaded" (sets uploadedAt) or "Not uploaded yet" (clears it) (163-167)
  - Line "Not ready yet: {first unmet reason}" when not ready (170)

### B. "Publishing: YouTube" card `.pk-card` aria "Publishing" (86-121), shown when YouTube details exist OR the project has no extras
- H3 "Publishing: YouTube" (90); sub "What the Script Generator wrote for the upload. Nothing is posted from here: copy each field into YouTube." (91)
- Buttons: "Edit in Marketing" (94, only when onEdit; navigates to Marketing step); "Copy all" (95; disabled when no details / no publishing text; copies all publish details; toast "All publish details copied.")
- Empty state (99): "Nothing here yet. Make the YouTube extra (or an extra of your own) in step 6 of the Script Generator and import the run in step 7, or type the YouTube details on the Marketing tab."
- Otherwise read-only rows from `publishingRows` (scriptgen/publishing.ts:52-73), each: small caps label + "Copy" button (aria "Copy {label}") + pre-wrap box + optional note. Row labels in order (empty ones omitted): "Title 1 (recommended)"/"Title N" (or "Title"), "Why the recommended title", "Description", "Tags", "Thumbnail text", "Thumbnail picture prompt" (note "Based on shot N"), "Pinned comment", "Video language", "Category", "Made for kids" (note reason), "AI disclosure" (note reason), then any other settings by key name.
- "To decide by hand" bullet list when `toDecide` non-empty (112-117).

### C. Extra cards, one per `storyBible.extraDocuments` (122, ExtraCard 31-67): `<details open>` (default open), aria "Publishing: {name}"
- Summary: "Publishing: {name}" + small "made {date}" + ` · from the run "{run}"` when set
- Text "What the Script Generator wrote ({fileName}). Nothing is posted from here: copy each field where it goes."
- Buttons: "Copy all" (aria "Copy all of {name}"; toast "All of {name} copied."); "Remove" (only when onRemoveExtra; confirm dialog title "Remove extra", confirm label "Remove" (danger), text `Remove "{name}" from this project's Publishing tab? The run in the Script Generator keeps its own copy.`)
- Rows per section: label (section name) + "Copy" + pre-wrap value + optional note.

## Team
Source `PH/TeamPhase.tsx` (props 419-478; render 479-984). Tool phase (kind 'tool', parent script): hidden in solo mode, shown when `teamMode` or via header. Root `div.team-page`. All data comes through props; no API/credit calls anywhere (LOCAL / filesystem / project file), except Push/Pull which copy to the linked cloud folder.

### A. Header `.phase-bar` (546-551)
- H2 "Team" (548); sub "Keep the crew in sync: shared folder, collaborators, chat and meeting links live here instead of the script." (549)

### B. `.team-page__grid` with two `<details class="script-section" open>` (both default OPEN)
**B1. "Cloud Sync" (summary: "Cloud Sync" + small "Shared folder and collaborators"), 554-730**
- Intro "Link a shared folder to keep everyone up to date." + right tag "You: {activeProfileName}" or "No profile" (550-554)
- Select "Provider" (aria "Cloud sync provider"): "Not configured" (''), "Dropbox", "Google Drive". Changing calls handleSyncProviderChange.
- "Sync Folder": readonly text input (placeholder "Choose a shared folder") + button "Browse" (disabled unless `canSelectSyncFolder`, i.e. desktop picker present).
- Checkbox "Auto-sync in the background" (checked unless autoSync === false).
- Status chips: provider chip ("Dropbox"/"Google Drive"/"Not configured"); then, with projectPath: "Project in sync folder" (green) / "Project outside sync folder" (warn) / "No sync folder selected" (green when no root); without projectPath: "Save the project to enable sync".
- Status box "Status": text `syncStatus.message` or "Checking for updates..." (configured) / "Sync not configured"; optional lines: "Last saved by {name} - {time}", "Cloud updated - {time}", editing-lock line ("Editing lock: {by} - {time}" warn when active, else "Your editing lock is active - {time}"), "Latest: {by} - {time}" (accent).
- Buttons in status box: "Reload" (primary; only when syncStatus.state === 'incoming' and projectPath; reloads project from disk); "Push" and "Pull" (disabled when no projectPath or no provider; copy project to / from cloud folder).
- "Collaborators" label + "{n} people". Empty: "Add collaborators to share this project." Rows: name text input (inline-editable), role select aria "Collaborator role" (Owner, Admin, Editor, Viewer), "Remove" (no confirm in this file).
- Add row: input placeholder "Add name or email", select aria "New collaborator role" (Owner, Admin, Editor, Viewer), button "Add" (primary).

**B2. "Team Chat" (summary: "Team Chat" + small "Updates, meeting links, shared drives"), 731-981**
- Intro "Save quick updates, meeting links, and shared drives inside the project."
- "Meeting Links" + "{n} links". Empty: "Add Zoom, Google Meet, or Microsoft Teams links." Rows: provider pill (Google Meet / Microsoft Teams / Zoom), link (opens new tab, label or URL), timestamp, "Remove". Add row: select aria "Meeting provider" (Google Meet, Zoom, Microsoft Teams), input placeholder "https://...", input placeholder "Label (optional)", "Add" (primary).
- "Shared Storage Links" + "{n} links". Empty: "Add a shared Dropbox, Google Drive, or OneDrive folder link." Rows as meeting rows with provider pill (Google Drive / OneDrive / Dropbox / Shared Link). Add row: select aria "Shared folder provider" (OneDrive, Google Drive, Dropbox, Other), input placeholder "Shared folder link", input placeholder "Label (optional)", "Add" (secondary style).
- "Project Chat" with thread select aria "Shared folder scope" (mis-labelled; it is the chat thread): "Project" plus one "Shot {n}" per shot.
  - Message list (h-56 scroll). Empty: "Start the conversation for this thread." Message: author (bold), timestamp, optional "Mentions: a, b", body (renderChatMessageBody, handles @mentions), attachment tiles (image thumbnail 64px or "File" box + name; download link).
  - Pending attachments chips (name + "Remove").
  - Textarea placeholder "Write a message, use @ to mention" (min-h 72px); @mention suggestion chips "@{name}" when typing @.
  - Buttons: "Attach" (UploadIcon; hidden multi-file input) and "Send" (primary). Send never disabled.
