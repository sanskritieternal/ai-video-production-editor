# Nodes UGC feature audit ? 7 November 2026

Task: create a two-minute English ad with a fictional adult woman explaining dummy Sanstan community-app features, and exercise the Nodes workspace. Real product claims and real-person endorsements are not used.

Project: `F:/ai-video-production-editor-qa/sanstan-ugc-nodes-2026-11-07`. Historical projects remain separate.

## Ad graph

The UGC Ad Demo blueprint contains 36 nodes, 34 edges and 17 sinks: one presenter image, one Codex script review and fifteen native-audio VEO videos. Image output is cached and shared across all video branches within the run. Each dialogue is an editable Prompt node. The 266-word script allocates 8 seconds to each of 15 scenes (120 seconds planned).

Added explicit VEO Studio Image, VEO Studio Video (8s) and signed-in Codex selections to Nodes. These reuse existing local settings; no keys are copied into graph data or report files. Blueprint insertion replaces only an untouched empty starter graph, preserving edited graphs.

## Coverage matrix

| Node family | Status | Evidence / limit |
|---|---|---|
| Prompt | PASS | Presenter and per-scene dialogue routed through graph links. |
| Image Model | PASS - VEO selection | Real fictional presenter image generated. Other image models not established by this test. |
| Sampler | PASS as pass-through only | Image passed to Output; quality and step controls do not currently change execution. |
| Output | PASS | Presenter captured into project media. |
| LLM Agent | PASS - Codex selection | Signed-in CLI text review completed in the graph. |
| Video | PASS with provider rejection | 14 native-audio clips saved. Scene 11 rejected with PUBLIC_ERROR_UNUSUAL_ACTIVITY and was not retried. Most sources 1080 x 1920, scene 4 is 720 x 1280. Actual lengths about 7.85 seconds; UI measured 14/14. |
| Media In | PASS | Saved presenter, speaking video and SVG title sources fed the capability graph. |
| Filter | PASS | Local processing. |
| Chroma | PASS | Local processing. |
| Composite | PASS | Local processing. |
| Sketch | PASS | Local edge-map processing. |
| Upscale | BLOCKED output; error handling PASS | Requires configured image/video provider. |
| OpenPose | BLOCKED output; error handling PASS | Requires configured provider. |
| Depth | BLOCKED output; error handling PASS | Requires configured provider. |
| Face Restore | BLOCKED output; error handling PASS | Requires configured provider. |
| Background Remove | BLOCKED output; error handling PASS | Requires configured provider. |
| RIFE | BLOCKED output; error handling PASS | Requires configured provider. |
| Music | BLOCKED output; error handling PASS | Sonilo is separate from native VEO dialogue. |
| SFX | BLOCKED output; error handling PASS | Sonilo is separate from native VEO dialogue. |

## Findings

- VEO/Codex routing was available in the film pipeline but absent from Nodes; explicit Nodes routes were added and exercised.
- The new test fixture supplied an empty marketing object without an assets array. Saving failed. Marketing serialization now tolerates the empty state; an automated regression check was added. The graph and initial media then saved successfully.
- Locked now blocks execution; Local blocks provider-backed graphs, including Music/SFX. Both guards were exercised through the UI with no new provider requests. A separate 7-node Local graph generated all four local outputs. Hybrid/Cloud are routing labels, not independent backend implementations; Draft/Review do not implement human approval.
- Run trace now lists every sink, reports running/errors accurately, and video previews expose playback controls. Canvas sizing and Auto space were fixed for large graphs. Library search hides blueprints so matching node cards are reachable. Sampler quality/steps controls are disabled because it is only pass-through.
- Generated media are added to the project as each sink completes. Latest outputs is capped at six thumbnails; that is not the total asset count.

## Output verification

Local English ASR checks each generated clip against its planned sentence and records approximate similarity. ASR is not a substitute for listening, especially for the invented brand name. Frame checks inspect the generated presenter. A verification script records codec, resolution, duration and audio presence, then verifies the available native clips. Offline FFmpeg assembly creates fifteen 8-second editorial slots: fourteen generated videos with short end-frame/audio padding, plus a clearly labelled silent illustrative app card at slot 11. The rejected sentence is omitted from burned captions. Nodes has no concatenation node; the final assembly and burned captions are external finishing steps, not a proven native Nodes export.

Artifacts: `exports/sanstan-ugc-script.md`, `speech-and-media-check.json`, `media-verification.log`, and final video/contact sheet when generation finishes.

## Final audit evidence

- Capability project: `F:/ai-video-production-editor-qa/sanstan-node-capability-2026-11-07`: 16 nodes, 14 links, 12 sinks. Four image outputs succeeded. Six Replicate branches reported missing token and two Sonilo branches reported missing key. These are explicit handling checks, not successful provider-output tests.
- Local-only project: `F:/ai-video-production-editor-qa/sanstan-local-finish-2026-11-07`: 7 nodes, 6 links, four successful outputs without provider calls.
- Pixel checks: grayscale channels identical; keyed PNG contains transparent and opaque pixels; composite is fully opaque. Presenter and composite are 768 x 1376; keyed title is 720 x 1280. See capability project's `local-output-check.json`.
- All 19 node families were exercised at representative settings. Eleven have working outputs/pass-through in this test; eight have only missing-provider handling verified. This is not coverage of every model or parameter permutation.
- All fourteen speech clips have AAC audio; approximate local ASR similarity is 0.96?1.00. Brand pronunciation, continuity between separately generated clips and lip sync still need human listening review. Contact sheet confirms a consistent fictional adult presenter at sampled frames.
- Source scene 4 was upscaled in the final 1080 x 1920 export. Do not describe every source as native 1080p.
- Added stop-on-unusual-activity protection for future queued runs. The already-running original loop continued after scene 11 before this change loaded; the new guard is not claimed as live-provider retested. No restriction bypass or rejected-scene resubmission was attempted.
- Project save/reopen preserves graph and media. Node workspace is keyed by project path to isolate transient state. Run traces are transient and do not form a durable background job queue.
- Automated checks: 964 tests, 963 pass, 1 skip, 0 failures. Final production build passes. Tests cover blueprint ports, 120-second script budget/disclosure, run policy and empty marketing serialization.

Final export: `exports/sanstan-english-ugc-ad-captioned.mp4`. Script: `exports/sanstan-ugc-script.md`. A labelled demo only; Sanstan feature claims are invented for this software test.

- Reopen exposed a saved-graph hydration problem: initial starter state could be emitted before the persisted graph was applied. Nodes and edges now initialize directly from the supplied graph, and empty arrays remain intentional. Restored the demo blueprint, removed its four unintended starter nodes, saved explicitly, then reopened the 36-node / 34-link graph successfully. An independent `ad-graph-snapshot.json` recovery copy is retained.
- Final media validation: exactly 120.000 seconds, 1080 x 1920, AAC audio, all 2,880 video frames decoded at 24 fps. Burned caption and demo-card samples were visually inspected. The native 14 clips occupy 112 seconds; the labelled silent card occupies 8 seconds.
