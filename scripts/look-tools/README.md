# Look tools

Helper scripts used to make the look pictures (plans 24 and 25) and to test whether a look really shapes a project's images (plan 26). They talk to a **running editor** through its local tool API. Nothing here ships with the app.

| Script | What it does | Spends credits |
|---|---|---|
| `generate-pictures.mjs` | One picture per added look, from the subject tables in plans 24 and 25 plus the look's own prompt | Yes |
| `make-tiles.mjs` | Crops the pictures to 480×300 JPEG tiles in `src/assets/styles/looks/` | No |
| `render-test.mjs` | Renders chosen looks as the only shot of a scratch project, to compare them on one neutral scene | Yes |
| `film-look-test-set.mjs` | Renders chosen film looks on the fixed scenes of `docs/FILM_LOOK_BIBLE.md` (the style test set), each as the only shot of the open scratch project | Yes |
| `cdp.mjs` | Small DevTools-protocol client for checking a packaged editor | No |
| `lookData.mjs`, `common.mjs` | Shared reading of the look list and the editor connection (tested in `lookData.test.mjs`) | No |

## Before you run anything that spends credits
- Open the editor. The scripts read its connection file (`~/.ai-video-production-editor/studio-connect.json`, or the file named by `STUDIO_CONNECT_FILE`). The file holds a token; the scripts never print or save it. It is rewritten each time the editor starts, so after a restart just run the script again.
- Use `--dry-run` first: it lists what would be made and sends nothing.
- The scripts open or create a **scratch project** under `--work` (default `./look-tools-work`, keep it out of git) and refuse to work in any other open project, so paid calls never land in a real one.
- Every run is resumable: finished looks are skipped.

## Typical runs
```bash
node scripts/look-tools/generate-pictures.mjs --dry-run
node scripts/look-tools/generate-pictures.mjs --ids ink-wash,woodcut-print
node scripts/look-tools/make-tiles.mjs
node scripts/look-tools/render-test.mjs --ids ink-wash --overrides my-prompts.json
```
`my-prompts.json` is `{ "ink-wash": { "prompt": "...", "avoid": "..." } }`, to try a new prompt before changing it in the app.

## Lessons from the render tests
- Test **one look per render with one shot**. Later shots in a project are anchored by the previous frame, which hides the look.
- Look at the frames side by side before trusting a prompt. A "film grain" or "halation" word may not show.
- A look id the app does not know is dropped silently by older builds (fixed in 3.2.95: a notice and a tool warning).

## Checking a packaged build
Start the packaged editor with its own data and connection file, and a debugging port, so your own data is untouched:
```bash
STUDIO_USER_DATA_DIR=/tmp/qa-data STUDIO_CONNECT_FILE=/tmp/qa-connect.json STUDIO_PACKAGED_TEST=1 "<packaged exe>" --remote-debugging-port=39517
```
Then drive it with `cdp.mjs` (`connect(39517)`, `evaluate(...)`).

Run the tests with `node --test scripts/look-tools/lookData.test.mjs` (the normal `npm test` also picks them up).

Check the Gemini Continuity Review in the Activity panel (APP-112) with a stand-in for Gemini: `node scripts/look-tools/review-activity-check.mjs "<packaged exe>" ok|stop|quota`.
