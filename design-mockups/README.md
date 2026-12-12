# Design mockups for plan 96 (a calmer look and one sidebar)

Static HTML pages that show the planned look. They are a design reference, not part of the app and not shipped. Plan: [future-improvements/96-redesign-new-look-and-single-sidebar.md](../future-improvements/96-redesign-new-look-and-single-sidebar.md).

## Open them

Open `pages/index.html` in a browser from this folder (the pages link to each other and to `kit.css` and `shell.js`). The Light / Dark button is in the top bar. `00-design-kit.html` shows the parts (colours, buttons, fields, tool groups, the sidebar). `compare-buttons.html` and `one-button-demo.html` show the "one filled button per page" change.

## What is here

| Path | What |
|---|---|
| `kit.css`, `shell.js` | The shared look and the shared app shell (top bar, single sidebar, step panel). Every page uses them |
| `pages/` | 54 pages, one per sidebar page and pipeline step. Each ends with Coverage notes saying what it covers |
| `PAGE_SPEC.md` | The rules the pages were built to |
| `inventory/` | What the real pages hold, read from the code (the checklist for the build) |
| `qa/AUDIT.md`, `qa/audit.cjs` | Completeness check: real source text against each page (98.9% of 4,094 strings found on 2026-12-13; the rest are code fragments). `audit.cjs` needs Playwright and a local server |

Screenshots and scratch data from the checks are not committed (see `.gitignore`).

## Known limits

Sample data; long option lists shortened ("all N in the real list"); canvases, graphs and scopes are drawings; some options and labels were taken from the real source on 2026-12-13 and may drift as the app changes. The plan lists the additions beyond today's app and the owner's decisions.
