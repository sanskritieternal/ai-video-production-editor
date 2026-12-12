# AI Video Production Editor Documentation

## Overview

AI Video Production Editor is a local-first, open-source AI film production
workspace. It helps creators move from script and references to Director
treatment, storyboard, AI filming, continuity review, timeline editing, review,
and export.

For the fastest repository orientation, start with:

- [First 10 Minutes](FIRST_10_MINUTES.md)
- [Capability Map](CAPABILITY_MAP.md)
- [Demo Project](../examples/demo-project/README.md)

## Quick Start

```bash
npm install
npm run electron:dev
```

Then create a local project and add provider keys only for the models you want
to use.

## API Keys (All Providers)

Add your API keys in **Settings → AI providers**. It has four tabs: **Connect** (keys), **Custom endpoints**, **Defaults** and **Models**, and it opens on an **Overview** that says which tasks (images, video, voice, music, subtitles, text) can run and what to fix. You can enable only the providers you need. Keys stay on this computer and are never saved in a project. Provider usage is billed by the provider unless you run your own
hosted credit/proxy layer.

### OpenAI

- Used for text prompts and planning.
- Paste the API key in the OpenAI field.

### Replicate

- Used for image/video generation models hosted on Replicate.
- Paste the API key in the Replicate field.

### Google (Gemini)

- Used for vision analysis and advanced reasoning.
- Paste the API key in the Google field.

### xAI (Grok)

- Optional provider for text reasoning or creative prompts.
- Paste the API key in the xAI field.

### Other Providers

- Hosted text providers connect with a key: Anthropic Claude, OpenRouter, DeepSeek, Kimi, GLM, Qwen, Mistral, Grok and MiniMax. Use **Fetch models** to see which models your key can use, then **Add selected**.
- VEO Studio and other video, image and voice services connect the same way.
- Models that run on your computer (Whisper, Kokoro, Draw Things and local text models) are set up under **Settings → On this computer**.

### Models and custom endpoints

**Settings → AI providers → Models** lists every provider and model with what each needs (a key or a local setup) and a **Show in pickers** switch. A switched-off model is hidden from the model lists but never deleted, and a project that already uses it keeps working. Under **Custom endpoints** you can add any server that speaks the OpenAI chat protocol. On the desktop, the first time you use a new internet host a dialog asks you to allow it.

## Core Workflows

For annotated screenshots of the current studio UI, see
[`docs/ui-production-workflow-guide.md`](ui-production-workflow-guide.md).

### Script to Filming

1. Create a script, or import a Word, PDF, EPUB or text file with **Import file** in ScriptFlow or the Voice page. Or let the **Script Generator** write the brief, bible, script and shots.
2. Run a Director pass.
3. Apply the Director treatment.
4. Generate concepts and storyboard frames.
5. Generate filming clips from approved frames.
6. Run continuity review after rendered shots exist.
7. Move drift/watch shots into the re-film queue.

### Node Space

1. Open **Nodes** (Create group).
2. Choose or build a graph-style workflow.
3. Route prompts, references, providers, and handoff steps through the graph.
4. Use graph runs to inspect pipeline behavior.

### Filming / Shot Generation

1. Choose a shot from the storyboard.
2. Select the model and style.
3. Generate variations.
4. Pick a final take and push to timeline.

### Auto Cut

1. Import a long clip into the timeline.
2. Run **Auto Cut** to detect best segments.
3. Review and accept or refine the cut.
4. Export the final edit.

### Other things the app does

Each sidebar page has its own help under **Guide** (Help group): Voice and Sound for narration and music, Reel Maker for short promo videos, 3D Previs and Scene Map for planning shots, Review and Requests for approval. Open **Guide** and search for the page you need.

### Marketing Assets

1. Open **Marketing Assets** inside your project.
2. Choose the style and model.
3. Generate posters, thumbnails, or social media visuals.

## Best Practices

- Keep prompts short and visual.
- Use consistent character references for continuity.
- For long clips, let Auto Cut do a first pass, then refine.
- Use multiple providers for different tasks, such as Gemini for analysis and a
  dedicated media provider for visuals.
- Keep provider credentials local and never commit `.env.local`.

## Troubleshooting

- **Nothing renders**: open **Settings → AI providers → Overview** and fix what is listed under Needs attention, then check the model you picked.
- **Model errors**: ensure the provider supports the chosen model.
- **Slow generation**: reduce resolution or switch providers.
- **Install or launch problems**: open a GitHub issue with OS, Node version,
  command, and full error text.

## Support

- Bugs and provider API changes:
  <https://github.com/LudwigKienle/ai-video-production-editor/issues>
- Security issues: follow [SECURITY.md](../SECURITY.md) instead of opening a
  public issue.
- Tutorials: <https://www.youtube.com/@AIVideoProductionEditor>
