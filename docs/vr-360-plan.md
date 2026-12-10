# VR / 360° layer: plan

As of 5 December 2026 (upstream branch `feat/vr-360`). This is an English translation of the upstream German plan. Stage 1 is built in this app (tracker APP-705); stages 2 and 3 are proposals only.

## Goal

360° material (shot, generated, or from a world model) should work in the editor
like normal material: view it, look around, reframe it to 16:9 or 21:9, keyframe
the view direction, and export it as a 360° file or as a flat clip.

## What the editor already has

- **World (Create › World):** World Labs Marble makes a world from text, a picture,
  a 360° panorama or a video. Assets: Gaussian splats (SPZ), collider mesh (GLB),
  panorama, thumbnail. The mesh goes to Set Design.
- **FX engine (`src/fx`):** WebGL2, keyframeable parameters, the same picture in
  the preview, the Photo editor and the export.
- **Set Design:** a three.js 3D stage with camera moves and frame capture.

What was missing: playing equirectangular material as a sphere, reframing,
360° metadata in the export, and a way from "world" to "clip on the timeline".

## Stage 1: core (built)

1. **360° maths (`src/vr/`):** equirectangular ↔ direction vector,
   yaw/pitch/roll rotation, rectilinear projection, little planet, stereo
   (mono, top/bottom, side-by-side; left or right eye).
2. **Effect "360° Reframe":** computes the view of a virtual camera from an
   equirectangular picture. Yaw, pitch, roll and FOV are keyframeable like any
   FX parameter. Output aspect ratio is the frame itself, 16:9, 1.85:1, 2.39:1,
   9:16 or 1:1 (with black bars). For tilted spheres there is also a horizon
   correction.
3. **360° viewer:** a window with mouse control (drag = view direction, mouse
   wheel = FOV, double-click = back). "Set view at the playhead" writes the
   current view direction as a keyframe of the Reframe effect at the playhead.
4. **Spherical Video V2 metadata:** its own MP4 box writer in TypeScript
   (`st3d` + `sv3d` in the video sample entry; offsets in `stco`/`co64` are
   adjusted). With it YouTube, the Quest browser and VLC recognise a file as
   360° (mono or top/bottom stereo). No Python helper needed.
5. **MCP tools (`vr_*`):** add a reframe, set the view direction or set it as a
   keyframe, read the reframe, work out a direction from a pixel position, and
   write 360° metadata into an exported MP4.

Exporting a flat clip uses the normal export, because the reframe is an effect.
The 360° export is the normal export without a reframe, plus a metadata step.

## Stage 2: world models as generator nodes (proposal, not built)

Flow: picture or prompt → 360° panorama or walkable world → render a camera
move → clip on the timeline.

| Route | Status (checked 5 Dec 2026) | How to build it in |
| --- | --- | --- |
| **World Labs Marble** (already in) | API with credits: $1 per 1,250 credits, HQ mesh export 3,500 credits ($2.80); every world also delivers a panorama ([pricing](https://docs.worldlabs.ai/api/pricing)). Third parties estimate about $1.20 per world with Marble 1.1, up to about $2.50 with 1.1 Plus. | Use the panorama directly as a 360° clip; load splats in a splat viewer in Set Design and render the camera move there. |
| **Google Genie 3 / Project Genie** | Web prototype only for Ultra subscribers in the US, clips up to 60 s, no public API ([Google](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/project-genie/)). | Cannot be built in for now. At most import screen recordings. |
| **Tencent HY-World 2.0** (open source) | Code and weights since April/May 2026: panorama (HY-Pano 2.0), path planning, world expansion, 3DGS ([GitHub](https://github.com/Tencent-Hunyuan/HY-World-2.0)). HY-Pano-2 has about 80 billion parameters (needs a cloud GPU); there is a small variant with about 425 million. The licence excludes the EU: check before use. HY-World 2.1 panorama is available as an API through OpenRouter. | Generator node "Panorama" with a choice of provider; local only after a licence check. |
| **Panorama from image models** | Many image models can make equirectangular pictures with a fitting prompt or LoRA; seams at the edge must be checked. | Node "360° panorama" in Image Gen with a seam check (left and right edge). |
| **Blender** (local, MCP exists) | Cycles renders equirectangular and stereo natively. | Set Design scene → Blender script with a panorama camera. |

Suggested order for stage 2:
1. Marble panorama as a 360° clip on the timeline with one click
   (no extra cost; the panorama comes with every world).
2. Splat viewer in Set Design (load SPZ, camera move with the existing
   keyframes, render as a clip).
3. Generator node "360° panorama" with provider choice and seam check.

## Stage 3: headset preview (optional)

Electron on the Mac has no WebXR runtime for headsets. The practical route: the
editor starts a local server on the Wi-Fi, the Quest opens the page in its
browser and plays the 360° export with WebXR. For the Vision Pro the same route
works through Safari. This is a separate step after stage 1.

## Limits of stage 1

- Reframing from 2:1 to another aspect ratio: the effect renders at the size of
  the source picture. For a clean 16:9 clip, let the clip fill the 16:9
  timeline or export flat (the export computes at the target size).
- The metadata is written into a finished MP4, not while encoding.
- Spatial audio (ambisonics) is not included.
