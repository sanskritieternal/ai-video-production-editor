# VEO Studio online endpoints: live check, 2026-12-05

Dev editor from the main folder (includes PR 312), the owner's saved endpoints and key, an empty test project.

| Check | Result |
|---|---|
| Before the fix, image (endpoint saved as OpenAI-compatible) | HTTP 404, nothing generated |
| Image, Nano Banana Pro, 16:9 | Worked: JPEG, matches the prompt. Three were made (see APP-422); the one timed run took about 3.5 minutes with the two others in progress |
| Video, Veo 3.1 Lite, 4 s, 16:9 | Worked in about 77 s: H.264 1280x720, 24 fps, 3.92 s, with AAC sound; four frames match the prompt |
| Voiceover, voice en-us-andrew (2026-12-06, just after midnight) | Worked in about 10 s: mono MP3, 4.47 s, mean -21 dB, peak -4 dB. Not listened to |
| Omni 10, other image models, 9:16 | Not run |

Result links downloaded without any extra host approval. Reference pictures and start frames are not sent (APP-417).

Test project: `F:\ai-video-production-editor-qa\veo-online-test-2026-12-05`.

Also seen: APP-421 to APP-424.

## Pictures (APP-417), 2026-12-06

Dev editor on main after PR 318.

| Check | Result |
|---|---|
| Image with one reference picture, Nano Banana Pro, 16:9, prompt asking for the same lake at night | Worked: same lake, dock, canoe and trees, now under a full moon |
| Clip from a start frame, Veo 3.1 Lite, 4 s, 9:16, from a 16:9 picture | Worked in about 70 s: 720x1280, 3.92 s; its first frames match the middle cut of the picture, then the canoe rocks |
| End frame, element references, Omni 10, Bulk queue, a picture over 8 MB | Not run |

Before it worked, two requests waited 15 minutes each on the paid-tools approval and sent nothing (APP-422).
