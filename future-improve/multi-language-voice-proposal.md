# Multi-language voice: proposal

Recorded: 2026-11-19, against 3.2.15 (branch `feat/veo-studio-integration`).
Status: **proposal only, deferred by the user ("will do later")**. Nothing is built. Track 24 in the [main index](README.md).

## What the user asked for

Asked on 2026-11-19 whether the editor supports multi-language voice or a separate TTS. After seeing the current state, the user chose all of the following:

- **Languages:** Hindi, Gujarati, other Indian languages, German, and many world languages chosen per project.
- **Functions:** pick a language; translate then speak; dub existing clips; several languages in one project.
- **Providers:** ElevenLabs, Gemini TTS, MiniMax (Replicate), a free local TTS, and a **self-hosted engine the user will provide**.
- **Where:** every page that makes voice.

## Current state (read from the code, not tested with real output)

| Provider | Code | Used in | Language handling |
| --- | --- | --- | --- |
| ElevenLabs, default `eleven_multilingual_v2` | `generateSpeechWithElevenLabs` in `src/services/elevenLabsService.ts` | Avatar voiceover, Sound page, Edit "Generate Speech", Project Hub, MCP tools | Sends text, voice id, model id and output format. No language is sent. |
| Gemini TTS, `gemini-2.5-flash-preview-tts` | `generateSpeechWithTTS` in `src/services/geminiService.ts` | Edit "Generate Speech" | Follows the text. Voice fixed to "Kore" unless multi-speaker is used. No language option. |
| MiniMax Speech 02 HD through Replicate | `generateSpeechWithMinimax` in `src/services/replicateService.ts` | Sound page | Sends text, voice and speed. No language option. |

MCP tools that make voice: `sound_generate_voice`, `avatar_generate_voiceover`, `edit_ai_tts`, `avatar_list_voices`.

Gaps:

- No language picker on any voice page and no per-project dialogue language.
- No translation and no dubbing.
- The ElevenLabs voice list is not filtered or grouped by language.
- No local or self-hosted TTS. Every voice path needs a cloud key.
- The Avatar page offers `eleven_monolingual_v1`, which is English-only, with nothing saying so.

Not part of this: subtitle transcription already records a language code (`languageCode` in `transcriptionService.ts`), but that is speech-to-text.

## Proposed stages

Each stage is usable on its own. Later stages depend on earlier ones.

1. **Language choice everywhere (M).** One shared language setting used by Avatar, Sound, Edit and Project Hub, with a project default "dialogue language". Send the language to each provider where its API accepts one. Filter ElevenLabs voices by language. Label English-only models. Warn when the text's script does not match the chosen language (for example Latin text with Gujarati selected). Add a `language` argument to the three MCP voice tools.
2. **Self-hosted and local voice (M).** A "Custom voice server" entry in Settings, modelled on the existing custom video adapter (`customVideoAdapter.ts`): base URL, optional key, voice list, test button. It appears as a provider on every voice page. Requests stay on the configured server; no fallback to a paid provider.
3. **Translate then speak (M).** Write the script once, translate it with the selected text provider (`pipelineTextService.ts`), let the user review and edit the translation, then generate the voice. Keep the source text and each translation.
4. **Several languages per project (L).** Each language has its own voice tracks. A switch chooses which language plays and exports. Needs a decision on how language tracks are stored in the project file and shown on the timeline.
5. **Dub existing clips (L).** Transcribe, translate, regenerate the voice and fit it to the original timing. Depends on stages 1 to 4.

## Open questions for the user

- **Self-hosted engine:** which engine, and what does its API look like? If it is OpenAI-compatible (`/v1/audio/speech`), stage 2 is simple. Otherwise a sample request and response is needed.
- **Dubbing voice:** keep the original speaker's voice (voice cloning), or use a chosen voice in the new language? Cloning limits which providers can be used and needs a consent rule for cloned voices.

## To check before building

- Which of the three existing providers speak Gujarati and the other requested Indian languages well. Read each provider's current language list; do not assume. The self-hosted engine may be the real answer for Gujarati.
- Whether each provider's API accepts an explicit language, and under which field name.
- Real output in at least Hindi, Gujarati and German on every provider that claims support.

## Acceptance (stage 1)

- Every voice page shows the same language choice, starting from the project's dialogue language.
- With Hindi selected, the ElevenLabs voice list shows voices suited to Hindi first, and an English-only model cannot be picked without a warning.
- The three MCP voice tools accept and report the language.
