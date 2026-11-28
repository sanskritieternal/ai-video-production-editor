# Design system: should we adopt the VEO Studio design system? (decision note)

Priority: Decided
Size: Small if we only borrow patterns; very large if we replace our system.
Status: DECIDED 2026-11-27 by the user: keep our design system and borrow patterns only (no Violet theme for now). Nothing changed in the app. Tracker: APP-159. Master plan: [34](34-studio-tools-master-plan.md).

## What their system is (read from the live page's CSS variables, 2026-11-27)
- Font: Inter (300 to 700). Body 16 px.
- Light-first. Page `#f0f2f7`, card `#ffffff`, tertiary `#f1f5f9`, text `#0f172a`, secondary `#475569`, muted `#94a3b8`, border `#e2e8f0`. Dark mode is a toggle.
- Primary violet `#8B5CF6` (hover `#7C3AED`, tint 8 percent, glow 20 percent); accent blue `#3B82F6`; a dedicated credit amber `#F59E0B`; success `#10b981`, warning `#f59e0b`, danger `#ef4444`, each with a light tint.
- Radius 10 / 16 / 20 px; five shadow steps, plus a violet button shadow; transition 0.2 s ease and a 0.4 s spring.
- Layout: a 260 px left sidebar (68 px collapsed), a 64 px mobile bottom bar, grouped menu with section labels, cards for tools, quota chips on the dashboard.
- These are common utility-framework colours (violet 500, blue 500, slate) and a common font, not a protected identity. What is theirs: the name, the logo, the wording and the layout of their pages.

## What ours is (DESIGN.md and `src/index.css`)
A calm, editorial, Notion-like workspace with a cinematic tilt; dark canvas `#0f1115` and a warm paper light theme; indigo accent `#7c8cff` with a warm gold highlight; Instrument Sans and IBM Plex Mono; a rem type scale with a 10.5 px floor; pill and sheet navigation; post pages with a fixed reading order (sources left, viewer centre top). The dark and light themes were just unified on shared tokens (commit "Unify dark and light themes on shared colour tokens"), and parts of the app still map old greys to tokens through global overrides.

## Recommendation: do not adopt it as our system
1. **Different product.** Theirs is a light, credit-metered web dashboard of single-form tools; ours is a dense desktop editor with timelines and viewers. Their sidebar, cards and quota chips do not fit our post pages.
2. **Cost and conflict.** Replacing the tokens touches `index.css`, the 10,441-line `App.tsx`, and every panel that still carries old greys; it would collide with every parallel session and the token migration just finished.
3. **Brand.** Looking like another product's identity is a trademark and confusion risk once we ship; our own identity is already written down.

## What is worth borrowing (small, safe, token-level)
1. **Tool gallery pattern** for the new Studio Tools: one card per tool (icon, one-line promise, "Open"), grouped by section label, using our tokens.
2. **Soft tinted status colours:** a `-light` tint beside each of success, warning, danger, info, for chips and banners.
3. **A cost chip** (their credit amber) next to any action that uses provider credits, using our gold highlight, not their amber.
4. **Radius scale and a spring easing token** for the template cards and gallery, added as new tokens.
5. **Template cards with hover preview**, filter chips, Favourites and Recent, for plan 36.

## Optional, if the user wants it
An extra theme "Violet light" that is only a token override block (primary, accent, page, card, border, radius) applied through the existing theme switch, with no change to markup. It can be built in a day, is reversible, and does not touch App.tsx. Our own name and our own values, chosen with a contrast check; not a copy of their file.

## Steps (only after the user decides)
- Borrow only: add the tint, radius and easing tokens to `index.css` in one small change merged before the module work; document them in DESIGN.md; use them in the gallery.
- Optional theme: add the override block, a picker entry, a contrast test over all token pairs.
- Full replacement: not recommended; if still wanted, needs its own plan with a screen-by-screen migration order.

## Done when
The user has chosen one of: keep our system and borrow patterns (recommended), add the optional theme, or replace.
