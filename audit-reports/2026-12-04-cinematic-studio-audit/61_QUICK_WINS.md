# 61 — Quick wins

Confirmed findings with effort **S** and priority P0–P2 (effort ranges are the domain agents' judgement, not measured).

| ID | Pri | Title | Action |
|---|---|---|---|
| B-012 | P1 | In-app Director apply writes 'Camera: <word>' and never sets cameraMovementPreset (APP-193 closed only for the MCP path) | FIX |
| D-004 | P1 | Video workspace 'Auto' routing mostly cannot match its ranking table (id namespace mismatch) | FIX |
| F-022 | P1 | CI is switched off and, when enabled, runs tests/audit only on tags | FIX |
| F-023 | P1 | check-public-release fails on the current tree (22 findings) and is a release gate | FIX |
| B-001 | P2 | Camera movement library: 73 ids in 9 groups with tested notes | KEEP |
| B-003 | P2 | Lens and camera-body libraries: text-only, brand-name prompts, and a duplicate copy inside ProjectHub | CONSOLIDATE |
| B-011 | P2 | Deterministic Director coverage review is reachable only through MCP agent tools | INTEGRATE |
| B-014 | P2 | Director plan validation does not check preset ids and silently defaults them | CONSOLIDATE |
| B-038 | P2 | Script Generator checks preset ids but not camera grammar; message text is stale | INTEGRATE |
| B-041 | P2 | Validation tests exist for camera, movement, emotion, presets and film look; none for lighting, styles, formats content | ADD |
| C-007 | P2 | ProductionFormat.shotDuration is defined for 13 formats but read by no code | INTEGRATE |
| C-011 | P2 | Starter music styles carry no niche suggestions, so niche-based music suggestion is empty by default | IMPROVE |
| D-014 | P2 | Batch cost estimate uses a user-typed price per item, not the repo's own pricing data | INTEGRATE |
| E-004 | P2 | Classic renderTimeline (no delivery block) ignores audio and FX bake; the agent Review draft uses it | FIX |
| E-010 | P2 | No disk-space check or sleep guard for Export; the existing batch guard serves generation batches only | INTEGRATE |
| E-034 | P2 | Node Studio 'Tracker', 'Stabilize', 'Match Move' and AI Inpaint nodes are catalog entries that only switch a preview overlay flag; no tracking, stabilisation or inpainting runs | DEPRECATE |
| F-006 | P2 | comfyui:start spawns a renderer/project-supplied command (shell disabled, but any executable and args) | FIX |
| F-021 | P2 | macOS entitlements are broad and lack microphone entitlement / usage string | FIX |
| F-039 | P2 | Licensing: GPL-3.0-or-later and upstream attribution are intact, but the product name is still the upstream's reserved name | DEFER |