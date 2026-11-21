# First-page review: Local AI → Text models

Open `local-ai-text-models-review.html` in Chrome, or use the local development URL:
http://localhost:5173/future-improve/local-ai-text-models-review.html

Only this page has been prepared for this review. Other pages await your confirmation.

The HTML is generated from the current production Header, AppSidebar, LocalAiWorkspace and FloatingActionButton React components, using the current index.css and locally compiled Tailwind utilities. It retains their icons, copy, model list, cards and navigation. The existing Google Fonts import is retained, so loading those fonts requires internet access.

Review-only CSS adjusts viewport sizing, independent scrolling, flexible form widths, narrow-window wrapping, bottom clearance for the AI Tools control, keyboard focus visibility and reduced motion. No production components or styles were changed by this work.

This is a static visual preview with editable temporary form fields. It shows a sample Untitled Project and an illustrative disconnected server state, not your live model configuration. It does not save settings, run provider checks or download models. Navigation to other pages is intentionally inactive. Dialog behavior is outside this first-page preview.

Visual checks in Chrome covered a restored window and a maximized window. Scrolling the main content reached the final custom-model input while the header and both navigation panels stayed in place. The production index.css hash matches the earlier baseline. This is layout verification, not an AI provider functionality test.

Build again with `node future-improve/build-local-ai-review.mjs`. Rendering uses React server rendering without mounting the app or running its effects.
