# Packaged 3.2.282 check: Stop, Hold and Pause per shot and scene (plan 99)

Date: 2026-12-16. Package: `release/win-unpacked` of branch `release/3.2.282` (tag `v3.2.282`), `app.asar` sha256 starts `85beb1630f78ee43`, ProductVersion 3.2.282.0, 480 files, `isexe` present. Run on a `robocopy /MIR` copy with its own profile (`STUDIO_USER_DATA_DIR`, `STUDIO_PACKAGED_TEST=1`, `--remote-debugging-port`), driven over CDP. No key and no credit: `window.fetch` in the page answers `api.replicate.com` (create, poll, cancel) and logs each request. Four test shots in two scenes were put into the Filming step through the React props; the video model was set to Veo 3.1 Fast (Replicate).

## Result: 11 of 11

| Check | Seen |
|---|---|
| App starts | yes |
| Scene controls show while the batch runs | "Scene 1 1 being made · 1 clip waiting", "Scene 2 2 clips waiting" |
| First shot reached the provider | one create |
| Stop button on the running shot card | clicked |
| Provider told to cancel the stopped shot | one cancel for the running job |
| Batch moved on, one stopped | "1 of 4 · now 1.2 · 1 stopped" |
| Pause scene 2 | "2 clips paused" |
| Resume scene 2 | "2 clips waiting" |
| Stop scene 2 | scene 2 gone from the batch |
| Batch ended after the last scene stop | Film remaining shown again |
| No extra job after Stop | 2 creates, 2 cancels (shot 1 and shot 2) |

## Found and fixed during this check (APP-942)

The first build of 3.2.282 created a second prediction 0.3 s after the cancel (3 creates, 3 cancels over a run that should have made 2 and 2). `generateVideoWithVeoReplicate` and the FLUX, Z-Image, GPT Image and Nano Banana Pro functions in `replicateService.ts` caught every error and ran the call again with a fallback payload, so the cancel started and billed a new job. Fix: `isProviderCancel` in `providerAbort.ts`; every such fallback rethrows a cancel. The package was rebuilt (this report is for the rebuilt one) and the run repeated.

## Not seen

- Stop with a real provider job (needs the key of the hosted VEO Studio in the user's profile; an isolated profile has none).
- The look in light mode and in a 1024 px window.
- Two shots running at once with one stopped (by design the provider job is then not called off).
- Gemini, custom endpoints and other providers' fallbacks (only Replicate, fal, Higgsfield, MachGen, xAI and Runway services were searched for catch-and-resubmit).

## Addendum 2026-12-17: real provider

Same package (3.2.282, asar sha256 starts `85beb1630f78ee43`) started from a scratch folder with a copy of the owner's settings (Local Storage, Local State, Preferences, secrets.json; no projects) so the saved hosted VEO Studio endpoint worked; recovery markers were removed before the app's code ran, so no project was opened. Two shots (4 s each, Veo 3.1 Lite image to video) were filmed as a batch.

- Stop on the running shot 1 card: the bar read "1 of 2 · now 1.2 · 1 stopped" four seconds later, and the hosted job of shot 1 showed `canceled` at VEO Studio.
- One job per shot: two jobs in all, no second job after Stop.
- The job of shot 2 was still running when the scratch app was closed; it was cancelled through the connector. The scratch profile and package copies were deleted.
- Not seen: two shots running at once with one stopped, light mode at 1024 px.

## Addendum 2 2026-12-17: two shots at once, light 1024 px

Same package, isolated profile, in-page Replicate stand-in. 11 of 11:

- Two shots started together (the way the Film Shot buttons start them): two provider jobs ran at once.
- Stop on shot 1's card while shot 2 ran: shot 1 stopped at once; no provider cancel was sent (by design, with two shots running the job is only called off when one shot runs); shot 2's job kept being polled and shot 2 finished with its clip; shot 1's late result was dropped (no clip saved on it); no alert.
- Light mode at 1024 px (scene rows, the shot's Waiting / Hold / Remove buttons): rows 27 px high, right edge at 993 of 1024, no sideways overflow, buttons readable.
