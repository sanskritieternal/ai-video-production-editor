# Page mockup spec (for everyone building a page)

Folder: `F:\ai-video-production-editor\design-mockups\`. Kit (approved): `kit.css` + `shell.js` (see `00-design-kit.html` for how each part looks). Inventories (the real controls, from the code): `inventory\01..04-*.md`. Reference page already built in the new style: `pages\filming.html` (once written) and `pages\_template.html`.

## Each page = one file `pages/<slug>.html`
Copy `pages/_template.html`. It links `../kit.css`, sets `window.PAGE={slug,title,crumb}`, puts the page content in `<template id="page">`, and loads `../shell.js` (which draws the top bar, the single sidebar, and the AI Tools button). Do NOT change kit.css or shell.js. Add page-only CSS in a `<style>` block inside the page and only with kit variables (`var(--acc)` etc.), so light and dark both work. No external fonts, images, CDNs or libraries; use gradients/emoji/CSS shapes for pictures. Plain JS only, inline.

Slugs (also the file names, and what the sidebar links to): script, world, concept, storyboard, filming, pipeline-review, marketing, pipeline-director, export, dashboard, projects, distribution, team, microdrama, library, moodboard, brand-kit, research, plugins, local-ai, sg-runs, sg-wizard, sg-library, sg-settings, scriptflow, bulk-queue, import, design, images, video, nodes, set-design, scene-map, previs, world-gen, avatar, voice, sound, timeline, photo, upscale, composite, trim, color, analysis, ai-assistant, review-director, requests, guide, changelog, mcp, design-system, settings.

## Templates (pick one per page, say which in a comment at the top)
A pipeline step (header with "Step N of 9", sticky `.actionbar`, setup chips + folded drawer, content + right inspector) · B list/table (header, filters, table or cards, detail panel) · C dashboard (stat cards, timeline, readiness) · D studio/editor (full-bleed canvas, left tool strip, right inspector, bottom timeline/panel) · E generator (prompt + options left, results middle, history right) · F wizard (numbered steps, one focus per screen, summary right) · G settings/docs (left section list, right content with tabs).

## Rules
1. **Nothing may be lost.** Every control, setting, option list, button, state, empty state, dialog and mode difference named in that page's section of the inventory must exist on the page or in a drawer/accordion/tab/dialog of it. Where an inventory summarises a long option list, show a realistic subset and add a note "all N options in the real list". Keep the exact visible labels from the inventory.
2. **Less crowding.** One filled (`.primary`) button per view. Group tools under titled cards with a one-line reason each (`.act` rows). Put rarely changed settings in `details.acc` or a tabbed/folded drawer, shown as chips when closed. Never repeat the same sentence per item; show it once per group.
3. Buttons that spend credits get class `cost`. Disabled/hidden conditions from the inventory appear as disabled buttons with the reason in the caption.
4. Use realistic sample content from the project "The Jar That Lied" (characters Mira the fox girl, Pip the otter boy, Fen the heron, Nico the hedgehog, Boru the tortoise; pond market; 20 shots in 4 scenes).
5. Make it clickable where it helps: tabs (`data-tabs` on a wrapper, `data-tab="x"` on tab buttons, `data-pane="x"` on panes — handled by shell.js), accordions (`<details>`), selecting a list row or thumbnail, opening a dialog (a hidden `.modal-bg` toggled by a button), collapse/expand.
6. Mode differences (Simple / Standard / Pro) from the inventory: show the Pro version, and add a small "Simple / Standard" note in the Coverage block.
7. Each page ends with `<details class="acc"><summary>Coverage notes</summary>…</details>` listing: which inventory section it covers, where each group of controls went, anything intentionally merged, and anything from the inventory you could not place. Be honest.
8. Must work offline as a static file and pass `new Function()` on its script.
9. Reply when done with 4 lines max: files written, anything not covered.
