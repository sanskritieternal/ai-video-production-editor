# Desktop HTML design review

## V5 interaction design study

### Border visibility pass

The three reported gaps in Plugins, Team and Moodboard were caused by `--shell-hairline` using 12%-opacity gray on adjacent white surfaces. The V5 HTML now uses a solid neutral separator. The same treatment covers shared panel, card and editor hairline variables, plus World menus and dialogs, Marketing assets, Images, Research, Set Design and Timeline empty-state panels. Production CSS remains untouched.

`node future-improve/audit-borders.mjs` scanned all **165 captured views across 30 pages** at a 1850 × 960 browser viewport, waiting for each exact view and a painted frame. The final scan found **zero faint borders on large structural panels** by its computed-color heuristic. Six views retain 31 pale border sides on small icons, controls and Trim overlays; the Trim overlay uses a light line on a dark viewer, so a white-background heuristic does not establish that it is invisible. Results are in `border-audit.json`. Fresh visual captures of Plugins, Team, Moodboard and the unobstructed Timeline are saved as `border-review-*.png`. This scan checks rendered border color and size, not every possible interaction or media state.

The latest HTML preview adds a separate **Design study** page with Video, Sound, Timeline, Export, and AI Assistant views. It keeps the current item, tool, and suggested next action visible in that page without covering the captured editor workspaces. Its Layout tab demonstrates an adjustable inspector width, a reset control, and stacked panels at narrow widths. The Job states tab compares queued, running, completed, failed, and cancelled cards with context-specific actions. The Keyboard tab documents tab, arrow-key, and slider behavior; visible focus styling has been added to the preview. The preview now has 30 pages and 165 views.

The dedicated Assistant page now displays project and session identity more prominently, wraps long messages, and offers a Jump to latest control when scrolling through history. Provider and model controls remain illustrative. The study and job actions are UI demonstrations only; they do not alter editor projects, submit jobs, or connect to providers.

Rebuild with `node future-improve/build-layout-white-scroll.mjs`. Artifact verification is `node future-improve/verify-layout-white-scroll.mjs`; interactive Chrome checks for the five workspaces are `node future-improve/verify-design-interactions.mjs`.

Reviewed on 7 November 2026. The comparison preview is `layout-playful-review.html`, labelled **V5 White Studio**. The same output was also saved as `layout-white-scroll-review.html`; that byte-identical copy is now a small stub that links to `layout-playful-review.html` (APP-803). The V4 purple version remains available in the Layout selector and as `layout-playful-review-v4.html`.

This review covers the complete captured desktop suite: **28 workspaces and 159 views**. Every main workspace was opened and visually inspected in maximized Chrome. Every captured view received browser checks at a **1440 × 850 content viewport** for overflowing scroll regions, clipped form areas and computed text contrast. This is an HTML presentation review; the working Electron app was not modified.

Final browser result: **159/159 passed**, with **17694 rendered text checks** and **321 scroll-region checks**.

## Results and corrections

- White main surfaces, light neutral panel backgrounds, dark navy text, blue primary actions and pale blue selections replace the purple background.
- The viewport, workspace and panel flex chains allow bounded scrolling. Research settings and results scroll independently. Long forms, inspectors, toolbars and Settings content remain reachable.
- Text contrast checks cover actual rendered text/background pairs. Remaining unreadable Project-stage numbers and the World-map hint were corrected and retested.
- All 28 main desktop layouts and all seven Settings sections were visually inspected. The Assistant was also tested with a long message, a local demo reply, project switching, expansion and Escape dismissal. The captured guide bar and floating AI Tools dock remain visible in the latest preview.
- Documentation opens in a bounded dialog. Expanding the Local AI guide exposes its own scrolling content.
- Production source hashes match the 464-file baseline taken for the preview. Existing repository changes from earlier work remain intact.

## Complete workspace coverage

“Views” counts the captured states included in the browser audit. “Visual” means the main workspace was inspected directly; it does not mean every possible populated, loading or failure state was simulated.

| Desktop workspace | Views | Visual review |
| --- | ---: | --- |
| Project, including pipeline stages | 40 | Completed |
| Microdrama | 4 | Completed |
| Library | 10 | Completed |
| Moodboard | 1 | Completed |
| Research | 4 | Completed |
| Team | 1 | Completed |
| Plugins | 1 | Completed |
| Local AI and Settings | 15 | Completed |
| Import | 1 | Completed |
| Design | 1 | Completed |
| Images | 6 | Completed |
| Video | 1 | Completed |
| Nodes | 1 | Completed |
| Set Design | 1 | Completed |
| Scene Map | 4 | Completed |
| World | 4 | Completed |
| Avatar | 1 | Completed |
| Sound | 19 | Completed |
| Timeline | 4 | Completed |
| Photo | 1 | Completed |
| Upscale | 1 | Completed |
| Composite | 9 | Completed |
| Trim | 1 | Completed |
| Color | 11 | Completed |
| Analysis | 1 | Completed |
| Director | 1 | Completed |
| Requests | 1 | Completed |
| Export | 14 | Completed |
| **Total** | **159** | **28 main workspaces** |

Additional direct visual review: Settings → Providers, Local agents, Claude & Codex, Cloud, Shortcuts, Startup and Autosave; Assistant default and expanded layouts; separate demo projects; long chat content; Documentation and expanded guide.

## Evidence and comparison

- `desktop-audit-first-pass.json`: initial browser results and the two repeated contrast failures.
- `desktop-audit-passed.json`: passing desktop browser audit, with a result for every captured view and scroll region.
- `layout-white-scroll-verification.json`: artifact checks, palette contrast, browser summary and source-preservation checks.
- `layout-suite/coverage.json`: exact captured view IDs, labels and source components.

Open `layout-playful-review.html` in Chrome. Confirm **V5 White Studio** in the header and **V5 white + scrolling** in Layout. Use Page and View to compare workspaces and subtabs. Use **Current app CSS** or **V4 purple comparison** for the previous appearance. **Check all desktop views** reruns the full captured suite and can save its JSON report.

## Limits before integration

The audit does not call providers, render real media, execute WebGL editing tools, validate persistent project chat, or prove every production feature works. Existing German/English labels are preserved. Text-pair checks are not a complete WCAG certification: icon-only contrast, screen-reader workflows and all focus sequences need a separate accessibility pass. Desktop sizes outside the tested viewport, including OS scaling combinations, need integration verification if this proposal is approved. A full control-by-control manual remains separate from the included existing guides.

No production UI integration is included. The next step is your comparison of this desktop HTML proposal.

## Assistant page revision

The latest revision adds **AI Assistant in the left navigation, immediately before Review**. It opens a dedicated full-width workspace with project selection, session tabs, New chat, Rename, separate messages and drafts, and an independently scrolling conversation area. It is also available in the preview's Page selector as AI Assistant. The preview now contains 30 pages and 165 views, including the separate Design study page. The earlier browser audit remains evidence for the previous 159-view base suite.

The dedicated page now includes **AI provider / agent** and **Model** selectors above the sessions. Provider choices are Codex, Claude Code, Gemini, Local model and Custom API; model choices are explicitly illustrative, including a custom model ID field. Each session retains its own selection. **Attach files** appears beside Send, supports multiple local selections, shows names and sizes, allows removal and includes the attachment list in the demo message. File contents are neither read nor uploaded; only metadata stays in preview memory. These additions passed artifact construction/script checks; native picker and provider execution are not claimed as end-to-end verified.

### Earlier dock interaction checks

The updated HTML now has an **AI Assistant** tab on the right edge. Opening it docks a chat panel beside the workspace. It includes project selection, multiple session tabs, New chat, Rename, separate messages and drafts, a scrolling conversation log, a fixed composer, Close and the existing Popup option. Session tabs support arrow keys, Home and End.

Direct desktop verification confirmed opening the dock, creating another session, sending a labelled demo reply, switching back to the original history and retaining the dock and sessions when moving from Microdrama to Library. The dock state lives in the parent preview tab's memory and resets on reload. Popup conversations remain a separate demo. No model or persistent production storage is connected.

The earlier 159-view browser report describes the base desktop layout before this dock addition. Artifact checks were rerun after the addition; the new dock interactions received the direct desktop checks above.
