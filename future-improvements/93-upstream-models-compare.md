# 93. Upstream models and providers: compare report

Status: option A built 2026-12-10 on branch claude/upstream-models (not merged). Options B and C not built. Tracker: APP-711.
Compared: your `origin/main` (bcd9c947) with `upstream/main` (78e976a6).

## Short answer

Most of upstream's models are already in your app: FLUX.3, Krea, Nano Banana 2.1, Qwen Image 2.1,
MachGen, the local models, Draw Things, Midjourney (Jeff), Seedance 2.5 and Seedream 5.0 Pro.
Five things are missing.

## What is missing

| # | New in upstream | Effect of adding | Effect of not adding | Needs a new key? | Size |
|---|---|---|---|---|---|
| 1 | GPT Image 2.6 (Flare and Sunburst, make and edit) on fal | Newer OpenAI image model. Upstream also makes Flare the first choice of Auto. | You stay on 2.5. Nothing breaks. | No (fal) | Small |
| 2 | Seedream 5.5 (make and edit) on fal | Newer image model, up to 10 reference pictures, see-through PNG. | You stay on 5.0 Pro. | No (fal) | Small |
| 3 | MAGI-2 video, 1080p with sound, 4 to 30 seconds | A longer clip than most of your video models give. | No long single clips from this model. | No on fal. Upstream uses two new keys (Sand AI, WaveSpeed). | Medium |
| 4 | ElevenLabs v4 and v4 Turbo | More expressive speech; long texts (100,000 characters); Hindi is listed. | The Voice page already lists every model of your account, so you can pick v4 there. Avatar, Sound and the Music assistant stay on the old fixed list. | No | Small |
| 5 | BytePlus ModelArk, a second place to run Seedream and Seedance 2.5 | Works without a fal key; Seedance 2.5 in 4K. | Seedream and Seedance keep running on fal. | Yes (BytePlus) | Medium |

Also small: Higgsfield Soul, Soul 2 and Soul Cinema are in your Project work lists but not on the
Images page.

## Checked on the public pages (2026-12-10)

- fal has GPT Image 2.6 Flare and Sunburst. Price is by tokens, no price per picture is shown, and
  quality starts at "high", which costs more.
- fal has Seedream 5.5: $0.03 per picture at 1K, $0.0525 at 2K, $0.1185 at 4K.
- fal has MAGI-2: $0.10 per second at 1080p (5 seconds = $0.50). Upstream shows $0.08 per second on
  the Sand AI and WaveSpeed route.
- ElevenLabs lists `eleven_v4` and `eleven_v4_turbo`, with Hindi.
- BytePlus: the model names could **not** be confirmed; the public list did not load.
- No model was run. No key was used.

## Conflicts

A trial merge of the two upstream commits (81a9859b, 612ded7d) conflicts in 11 files: App.tsx,
ApiKeyModal.tsx, soundMediaTools.ts, falAiService.ts, types.ts, modelAutoSelect.ts,
AvatarWorkspace.tsx, ImageGenerationWorkspace.tsx, ProjectHubWorkspace.tsx,
VideoGenerationWorkspace.tsx, SoundBrowser.tsx. MAGI-2 is in a third, mixed commit (8c2ee6cc,
together with the animation editor).

## How to resolve

Do not cherry-pick. Add each model by hand to your own model registry (plan 49) and lists, copying
only the model names and request shapes. Then each model also appears on your Models page with a
price, and the spend guard covers it.

Choices already made in this report, change them if you want:

- **Auto stays as it is.** New models are added to the lists, not made the first choice, until you
  have seen their pictures.
- **ElevenLabs v4 is offered, not made the default.** A new default would change how existing
  character voices sound.
- **MAGI-2 through fal**, so no new key and no new download route. fal's input fields must be read
  from its API page before building.

## Options

- **A. fal models** (1, 2 and Soul on the Images page). Small, no new key. Recommended.
- **B. A plus MAGI-2 on fal and ElevenLabs v4 in the other lists** (1 to 4).
- **C. Everything**, with BytePlus. Needs a BytePlus key from you to check it.

A live check of any new model costs money on your fal or ElevenLabs account.
