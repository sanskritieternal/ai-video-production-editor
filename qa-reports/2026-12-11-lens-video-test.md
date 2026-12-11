# Lens words in video: live test, 2026-12-11

Checks APP-596 (pull request 462). Model: VEO Studio hosted, veo-3.1-lite, 720p, 16:9, 4 s. One clip per case.

The prompts are the "Final prompt" text the app built for shot 1 (dev server, video model veo-3.1-lite). They were sent through the VEO Studio connector, not through the app's own filming call, which was not exercised.

Base prompt: a woman in a red coat on a cobblestone street turns her head to the camera, overcast light, quiet ambience, no speech.

| Case | Start | Lens words added | Seen |
|---|---|---|---|
| 1 | text only | none | medium shot, deep street |
| 2 | text only | 14mm ultra-wide | whole body, strong wide perspective, dark round corners like a fisheye |
| 3 | text only | 200mm telephoto | tighter shot, soft background |
| 4 | same starting picture | 14mm ultra-wide | framing and look of the picture |
| 5 | same starting picture | 200mm telephoto | framing and look of the picture, no visible difference from 4 |

Compared on still frames at the start, middle and end.

## What this means

- With no starting picture, the lens words change the clip clearly.
- With a starting picture, the picture decides the lens. To change it, change the lens and make the storyboard frame again.
- Case 2 added dark round corners that were not asked for. One sample only.

Not tested: other video models, aperture and focus words.
