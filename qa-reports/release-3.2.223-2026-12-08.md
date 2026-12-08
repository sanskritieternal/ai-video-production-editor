# Release 3.2.223 (2026-12-08)

Cut from `release/3.2.222` plus main (PR 383). Adds one change: the editor page lets frames show only the World Labs viewer, and the in-app world viewer checks its address (APP-504). 3.2.222 already holds the ffmpeg local-routes work (APP-503), the collaboration policy (APP-499) and the Filming review and ranking models; 3.2.221 is a changelog-order fix.

## Checked
- Tests for the change on PR 383's branch: full suite 4,679 tests, 4,676 pass, 0 fail, 3 skipped (before the merge with 3.2.222). Typecheck clean.
- Packaged check on a copy of the unpacked build (`vf/pkg223.mjs`, 13 of 13): Electron 45.6.1, Vivid style and Home cards, Changelog marks 3.2.223, pages take their own colour, Project hub, Settings sections, MCP lists 688 tools, the page's frame-src is `'self' https://worldlabs.ai https://*.worldlabs.ai`, a frame to https://example.com is refused by the policy, no page errors, the test connection file was used and the user's was untouched.
- app.asar sha256 starts ac8e91bc05574e91.

## Not checked
- A real World Labs world in the in-app viewer (needs a generated world); the packaged check only shows the policy refuses another host. In the same run a frame to marble.worldlabs.ai raised no violation, but that page's own content was not looked at (owner rows O-45, O-47).
- The full suite on the merged release tree was not run again.
- An Analysis run and a mixdown in the packaged app (ffmpeg local routes, in 3.2.222).
