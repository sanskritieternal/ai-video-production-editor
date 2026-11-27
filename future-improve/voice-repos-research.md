# Voice research: eight outside sources, feature list for the editor

Recorded: 2026-11-21, against 3.2.44 (branch `feat/veo-studio-integration`).
Status: **research, with stages 0 to 2 built and parts of the dialogue, translation and dubbing stages.** Track 26 in the [main index](README.md).

Built so far (the rest is still a proposal):
- **3.2.45** (another session): several speakers in one script (C1, partly: on the Voice page, not yet in ScriptFlow) and the pronunciation list (F2).
- **3.2.46, timed voice:** Edge word times (E1), SRT, WebVTT, Remotion captions and word timings (E6), and a "Word times" button that transcribes a clip once and lines its words up with the script (E3). Rough cut subtitles follow the voice. Gemini and Scribe were only tested with fixtures.
- **3.2.47, voice server slot:** a Custom server on the Voice page for VoiceStudio, voxwell, Mirli or any OpenAI-style server (A2), the model list with licence labels and a models folder, with nothing downloaded (A4, partly: no "fits my GPU" detection, no self-test, no licence acceptance), and plain error messages for the server (A6, for the server only). Tested against a stand-in server, not against a real VoiceStudio or voxwell.
- **3.2.48, character voices:** a voice locked per character (B3, as a pinned engine, voice and settings, not yet a locked take with a seed), the sample checks, tidy and join (B1, B2), the consent question (B5), compare (B8), a voice made from samples with ElevenLabs only, and a character's voice used for script speaker names and storyboard shots (C1, partly). Not built: the speaker-similarity drift check (B4), voice from a description (B6), voice export and import (B7), voice conversion (B9), and any local cloning. Tested with stand-ins, not with the real ElevenLabs.
- **3.2.50, script tools:** inline directives (C2, partly): `[pause …]`, `[beat]` and `[long pause]` as real silence (F3, without room tone) and `[[shown|spoken]]` with captions that follow the shown words; unknown `[tags]` are not spoken and are flagged. The long-text chunker (F1) knows the danda, Arabic and CJK enders, abbreviations and brackets, and joins the pieces with trimmed ends and short fades (no crossfade, and none of voxwell's merge of short title-like paragraphs). A per-line memory and takes (C7), kept only until the editor closes: no jobs that resume after a crash and no queue. Not built: `[voice:]`, `[speed:]`, `[emotion:]` and the tag vocabulary per engine (C3), `[[respelling]]` alone, `# Heading` scenes and comments. Tested with a stand-in voice in the real page, not with a real engine.
- **3.2.51, dialogue on the Timeline:** a script with several speakers lands as a dialogue (C5): a track per speaker, turn-taking gaps (0.35 s on a change of speaker, 0.6 of that for the same speaker, a fixed 12% jitter), `[interrupt]` as a real overlap, no extra gap next to a written pause, and the louder speakers turned down to the quietest, never boosted. Every voice a batch needs is checked before anything is spoken (C6, without one seed per scene). Also fixes All to Timeline and All captions reversing the lines of one batch. Not built: the dialogue split mode in ScriptFlow and auto-cast from the cast (C1), the tag vocabulary per engine (C3), the four sliders (C4), a job queue that resumes (C7). Tested with a stand-in voice in the real page, not with real voices.
- **3.2.52, translate then speak:** the script is translated with the text provider chosen in Settings (D2), with speaker names and directives protected, "match the time" (the model is told each line's measured or estimated length), an editable review, and the original and each translation kept as versions. The measured half of D3: after speaking, each line gets a fit badge against the original and a "Shorter" button; nothing is predicted before voicing, because no per-language speaking-speed table was verified. Also the voice language check from track 24 stage 1 (a warning when the text's script does not match the voice, and a button for a voice of the new language; Edge and Azure only). Not built: the engine capability manifest per language (D1), "Paste translation", a glossary in the project bible, the "cinematic" reflection pass, several languages per project, and dubbing (D4 onward). Tested with a stand-in model and voice in the real page, not with a real model or real Hindi, Gujarati or German voices.
- **3.2.53, dub a clip (first native cut of D4):** a Media Bin clip is transcribed with speakers (Scribe) and cut into lines that remember their time slots; the dub script goes through the tools that already exist (translate with the real length of each original line, the speakers' and characters' voices, the measured fit check, "Shorter"); the voiced lines are placed at the times of the originals, one track per speaker. Fitting follows VoiceStudio's default "concise" idea: the audio is never squeezed, a line that runs over is shortened. Not built: removing the speech from the original with Demucs so the background stays, a clone per speaker and the cast board (D4 steps 4 and 5), the second-transcription QC pass, D5's speed-up and picture-stretch strategies, D7 exports (multi-audio MP4, stems, subtitles) and D8 local diarization. Tested with stand-ins in the real page, not with a real transcript.
- **3.2.54, the original sound and subtitles for a dub:** the original clip is lowered under the dub lines (or muted) with volume keyframes, with no separation step, so music and effects go down with the original voice; separating them (D4 step 2, Demucs, which spends credits) is still the Sound page's job. The dub's lines can be saved as SRT or WebVTT at the times of the original (a part of D7). Placing the dub again replaces the earlier placement. Tested in the real page with stand-ins; the dips were not played or exported.
- **3.2.55, keep each speaker's voice in a dub (D4 steps 4 and 5, partly):** for each speaker the clean lines are chosen from the clip (long enough, nobody talking over them, longest first, about a minute, VoiceStudio's "longest clean passage" idea with pooled short lines), cut out of the original file and put into the Character voices dialog, which keeps the consent question and the confirmation before ElevenLabs makes the voice; the dub then speaks in those locked voices. A Play button lets the user check a line belongs to the right speaker. Not built: the cast board, a drag-and-drop of saved or designed voices onto speakers, per-line references ("Per line" mode), separating the speech from the music before cloning, and local cloning. Tested with stand-ins in the real page, not with real ElevenLabs.
- **3.2.56, check what was said (D4 step 9, and C6 in spirit):** a clip is heard again with the chosen transcription and the words are compared with what was meant (in order, forgiving small spelling differences, with the pronunciation list applied), giving a badge, what was heard, and the words not heard; the clip is flagged and never changed, as in VoiceStudio. It costs one transcription per clip, so it is a button, not automatic. Not built: running it by itself after Speak, re-voicing flagged lines, and thresholds measured on real voices. Tested with a stand-in transcription in the real page.
- **3.2.57, dialogue in ScriptFlow (C1):** a "Dialogue" split mode (and Auto when two or more people speak and there are no headings) makes a scene for each speaker turn with its speaker and mood; speaker lines also come as `[Name]:`, `**Name:**`, `- Name:` and with a mood (`Name (mood):`), which is kept for the picture prompt and never spoken. A cast panel and Assemble give each speaker the voice the Voice page gives the same name (a matching project character's locked voice first, so the match is on the cast and not on capital letters), the storyboard shots name the matched character, and the Voice page opens with the script as speaker lines. Not built: the cast block (`Name: actor=ID`), prose cues ("…, whispered Mara"), capital-letter cues without Fountain, `#`/`//` comments, mood changing the voice (C3), the four sliders (C4). Tested with a stand-in voice and text model in the real pages.
- **3.2.58, karaoke ASS captions (E6, partly):** a caption format ASS in every place captions are saved (clip, all clips, a dub, the two agent tools): the cues are cut as for SRT and each word has a `\kf` highlight from its word time (running through pauses, as VoiceStudio's `karaoke_ass.py` does from word timings), a style and colour for each speaker with the name in the Name field, and a picture shape (16:9, 9:16, 1:1) because an ASS file carries its picture size. Not built: burning the file into the export or importing it as a subtitle track, a font choice in the page (Arial has no Hindi or Gujarati letters), the frame-exact timing manifest and HyperFrames files, moving subtitles after a fit (E7) and snapping starts to the voice onset (E5). Tested in the real page with a stand-in voice; the file was not opened in a player.
- **3.2.59, change a voice (B9, cloud route):** the ElevenLabs voice changer (`POST /v1/voice-changer/{voice_id}`, multipart `audio`, model from `GET /models` where `can_do_voice_conversion`) changes a finished clip into a character's locked ElevenLabs voice, one clip or every clip of a character, keeping words, timing and delivery; the old clip stays as a take. It is the first step of the Gujarati route (an Edge or Azure voice speaks the language, the character's voice replaces the timbre) without a local converter. Not built: MeanVC2, MioCodec or Seed-VC locally, a record-and-change panel for ADR (the `voice_convert` tool takes any Media Bin clip), voice settings and seed. Tested with a stand-in for ElevenLabs in the real page; whether one character sounds the same in Gujarati is still for a listener to judge (the "done when" of B9), and which languages the voice changer models keep is read from their language list, not tested.
- **3.2.60, hear voices (B8):** the compare tray (up to four voices read one line, one after the other, with "use for the main voice or a speaker"), as in soundbox's voice lab, and a fix found on the way: the sample button read one English sentence for every voice, so the voices that matter most here (Hindi, Gujarati) were judged on English. Samples are now in the voice's language (24 sentences, not yet read by native speakers) or the first line of the user's text, and a recording is made once per engine, voice, settings and words. Not built: comparing across engines, a voice from a text description (B6). Tested with a stand-in voice in the real page; nothing was heard.
- **3.2.61, mood and speed (C3, partly, and C2's `[emotion:]` and `[speed:]`):** `Name (mood):`, `[mood: x]`, `[emotion: a, b]`, a bare `[whispering]` and `[speed: 1.2]` become a change of speed, pitch and volume for the engines that have those controls (Edge, Azure, Windows; speed only for MiniMax and a custom server), through a fixed table of 15 moods with strength words (hildegard's idea of a tag with a lift, applied to the controls we have), and are never spoken; an unknown mood is flagged. Not built: moods for Gemini and ElevenLabs (a style prompt or a v3 audio tag per engine, which also needs the engine's own model), `[voice:]`, the four sliders (C4), moods in Hindi or Gujarati words. The numbers are a starting point and nothing was listened to.
- **3.2.62, moods for ElevenLabs (C3 and C4, partly):** the moods of 3.2.61 now also change an ElevenLabs voice's speed, stability and style (the controls it has in place of pitch and volume), added to the voice's stored settings read with `GET /v1/voices/{id}/settings` and sent as a full `voice_settings` with the line; a plain line is unchanged. This is the idea of hildegard's four sliders (expressiveness and stability) applied to the one cloud engine that has them, driven by the mood word rather than by sliders. Not built: Gemini (a style prompt), the model choice, real sliders. Tested with a stand-in for ElevenLabs in the real page; nothing was listened to, and newer ElevenLabs models treat stability and style differently.
- **3.2.63, design a voice from a description (B6, cloud route):** in Character voices, the ElevenLabs Text to Voice calls (`POST /v1/text-to-voice/design` for previews, `POST /v1/text-to-voice` to make the chosen one a voice of the account) give a character a voice from words alone, started from the bible's voice notes, with an optional preview text in the language to be heard, locked like any character voice and marked designed, with the "AI-made voice" consent. This is the cloud half of hildegard's Qwen3 VoiceDesign and voxwell's Parler idea. Not built: remixing, reference audio, the model choice, a seed, a local voice design (Qwen3 VoiceDesign, VoxCPM2) and an agent tool. Tested with a stand-in for ElevenLabs in the real page; nothing was heard.
- **3.2.64, voices as a file (B7):** Export voices and Import voices… in Character voices carry the locked voices of a cast between projects as a small JSON file (name and profile with the clone or design details and the consent, no audio, no keys), matched to the characters of the new project by name with a preview, replacement warnings, conflict checks and a note per engine on what the file cannot promise (an ElevenLabs voice only in its account, a Windows voice only where installed, a custom-server voice only with that server). This is the project-to-project half of soundbox's `.soundbox-voice.json` and VoiceStudio's `.ovsvoice` idea, without their audio samples and watermark. Not built: a shared library without a file, exporting the samples, a character made from a voice with no match. Tested in the real page with an exported and an imported file.
- **3.2.65, ElevenLabs model and language check (D1, for ElevenLabs):** a Model choice from the account's own list (`GET /v1/models`, models with `can_do_text_to_speech`, each with the `languages` it lists), a note when the text is written in a script the chosen model does not list (Gujarati letters, Devanagari for Hindi or Marathi; Latin letters say nothing) naming the models that do, the model kept with a character's locked voice and with the memory of recordings, and no mood change sent to a model without a style setting. This is the engine-manifest idea of A1/D1 read from the engine itself instead of written by hand, for the one cloud engine that publishes it. Not built: the same for Gemini, MiniMax and the custom server, an automatic model choice, the voice changer model. Tested in the real page with a stand-in for ElevenLabs; whether a model that lists Gujarati speaks it well is for a listener.
- **3.2.66, hardening:** a random-input fuzz script for the voice code (`npm run fuzz:voice`) that found a quadratic sentence splitter (a long text with few full stops kept the page busy), a sample memory that did not know the ElevenLabs model, and NaN or Infinity times in captions, dialogue layout and dub placement when a clip's length could not be measured; all fixed with regression tests. It is the cheap answer to the "does it survive what real files throw at it" question for code whose engines cannot be run here. Not built: fuzzing inside the normal suite, fuzzing of the engines' answers beyond ElevenLabs.
- **3.2.67, scoped pronunciations and key terms (F2):** a pronunciation row can be for every voice, the voices of one language, one voice, or one voice in one language, the narrowest row winning for the same word (VoiceStudio's and voxwell's scopes), with the language read from the voice's name or the letters of the text, used in speaking, in the speech check (against what the clip's own voice was asked to read), in the file and in the tools; and voxwell's "hotwords" as an opt-in **key terms** list (characters and the list's written words, 100 at most) sent to Scribe as `keyterms` (20% more, from the API reference) and to Gemini as a sentence. Not built: first names of characters, engine-side lexicons (ElevenLabs dictionaries, Azure phonemes), Marathi against Hindi without a language in the voice name. Tested in the real page with stand-ins for Edge and Scribe; the form encoding of `keyterms` and the gain in spelling were not tried against the real service.
- **3.2.68, captions placed on the speech (E4):** a clip whose voice gave no word times is analysed once when it is made (10 ms loudness windows relative to the loud part of the clip, a quiet stretch of 120 ms or more is a pause, clicks and short dips are not) and keeps where it speaks as `speechRuns`; captions put the first word where the speech starts, the last where it stops, and each pause between two words, chosen by weighing the speaking rate of each group against the punctuation; source `sound`. Measured on the two Windows desktop voices reading six English texts each (their progress events as a rough truth): mean error of a word start 0.257 s plain, 0.060 s placed, worst word 0.79 s against 0.25 s (`npm run measure:speech`). Not built: the voiced-band onset gate and Demucs vocals (E5), moving subtitles after a fit (E7), clips that did not come from the voice tools, Hindi and Gujarati measurements, the audio of the cloud engines.
- **3.2.69, dub lines that fit (D5, with E7):** a choice for a voiced line longer than its slot: leave it, use the quiet before the next original line (nothing in the audio changes; the badge judges the room), or use the quiet and then speed the audio up by as little as it takes, never above x1.15, pitch kept on export (VoiceStudio's "use any silence first, then speed up" without its picture-slowing share); the line is placed as a clip with that speed, the original sound follows its new end, and the dub subtitles move with it. `voice_dub_fit` and a `speed` on `voice_dialogue_place` and `voice_subtitles_at` for agents. Also a fix found on the way: the Timeline preview never set the playback rate of an audio clip with a speed. Not built: sharing the stretch with the picture and re-filming the shot at the voice's length, pushing the next line later, cutting what overflows, a speed per line. Tested in the real page with stand-ins; whether x1.1 to x1.15 sounds natural was not listened to, and no video was exported.
- **3.2.70, moods for Gemini (C3, the Gemini part):** the moods and `[speed:]` of 3.2.61 now reach a Gemini voice as a short instruction in front of the line ("Say very sadly: …", "Say angrily and quickly: …"), which is how Gemini's speech guide says its style is controlled: an adverbial phrase for each of the 15 moods, "very" and "slightly" for the strength words, a speed written as quickly or slowly (it cannot be asked for a number), the instruction kept out of the clip's text and captions and part of the recording's memory key, and `geminiStyle` in `voice_script_check`. This is hildegard's "tag with a lift" idea and the VoiceStudio instruct idea for the one keyed engine that takes style as words. Not built: a Gemini model choice, the newer style field, named speakers in one request, a scene prompt, inline tags. Tested in the real page with a stand-in for Gemini; whether Gemini follows the phrases, or reads one aloud, was not tried.
- **3.2.71, test the voices (A4 and A6, the self-test):** a Voice page box and a `voice_self_test` tool in which each engine that is set up speaks one short line (the sample sentence of English, Hindi or Gujarati) and what comes back is measured: latency, audio length, the sample rate written in the file, where the speech starts and stops, level, clipping, word times, and optionally what a transcription hears (the check of 3.2.56), with a verdict (working, to check with its reasons, failed with the engine's own error) and a report to copy. It is what the research's "self-test" for the engine slot asks for, applied to every engine and run on the machine that will use them. Found on its first run: clips that Gemini and ElevenLabs return as a Blob could not be read back by the app, because the page's Content Security Policy blocks `fetch()` of `blob:` addresses; their Blobs are now registered and read from memory. Not built: GPU fit and licence acceptance, testing a locked character voice, a test that runs by itself. Tested in the real page with stand-ins; no real engine was run, and the limits were not calibrated on cloud voices.
- **3.2.72, blob and data addresses (a fix found by the self-test, and a cost note):** the page's Content Security Policy refuses `fetch()` of `blob:` and `data:` addresses, which the app's own code does in several places, so a clip or image made as a Blob could not be read back; `installInPageUrlFetch` now remembers the Blobs the page makes and answers those two kinds of address itself at start, before the desktop request bridge, leaving every other request and the policy alone. The question before a paid Speak now says how many characters are sent (providers bill by it; no price list was checked). This is the cheapest part of the research's "no surprise" idea for paid engines. Tested in the real page; the packaged app was not run.
- **3.2.73, Clean voice (I, the voice clean-up chain):** the safe part of hildegard's chain as parameters, not code: a 4th-order high-pass at 80 Hz, notches for 50 or 60 Hz mains hum and its harmonics found only in the quiet pauses (where a voice's own harmonics cannot be mistaken for it), and a gated BS.1770 loudness change to -16 LUFS (12 dB at most, -1 dBFS peak), on the reference samples before they are joined for a clone, on a Voice page clip as a new take, and as `voice_clean`. Measured on the two Windows desktop voices with added hum and rumble (their hum found in all six clips and down 31 to 65 dB, rumble down 40 dB, the voice within 0.31 dB; `npm run measure:clean`). Not built: noise reduction, gate, compressor and de-click (they need listening), a true-peak limiter, cleaning a dub source. Tested; nothing was listened to, and no real microphone recording was tried.
- **3.2.74, moods for ElevenLabs Eleven v3 (C3, the v3 part):** the moods and `[speed:]` now reach Eleven v3 and later models as audio tags in front of the line ("[whispers] …", "[very angry] [quickly] …"), the way ElevenLabs says v3 is directed (it has no stability or style), with one plain word per mood, strength words where they fit, the tags kept out of the clip's text and captions and part of the recording's memory key, and `elevenV3Tags` in `voice_script_check`; the other ElevenLabs models keep the speed, stability and style change. This completes the research's C3 for the three keyed engines that can act on a mood (Gemini by a style instruction, ElevenLabs v3 by tags, ElevenLabs v2 by settings). Not built: sound tags inside a line (`[laughs]`, `[sighs]`). Tested in the real page with a stand-in for ElevenLabs; whether v3 follows the tags, or reads one aloud, was not tried.
- **3.2.75, ElevenLabs account check (cost before you send it):** ElevenLabs answers `GET /v1/user/subscription` for free, so the editor now says what the account has before a paid request is made: a "Check the account (free)" button in the Test the voices box (plan, characters left and when they reset, voice slots, whether a voice can be made from samples), one sentence in the Speak question (characters left against the characters of the ElevenLabs clips, with "probably refuse" or "may bill as overage" when they do not fit), one in the Character voices question (plan and free slots), and a free `voice_account` tool. It is advice only, read at most once a minute with a 6 second limit, and silent when the account cannot be read. Tested in the real page with a stand-in for the subscription call, and with hostile answers in the fuzz script (which found two faults, fixed); not tried against a real account, so the field names rest on the API reference. Not built: a block, Gemini/Azure/MiniMax quotas, money prices.
- **3.2.76, sound cues for Eleven v3 (C3, the sound-tag part):** a word or two in brackets without a colon (`[laughs]`, `[sighs]`, `[clears throat]`, `[strong French accent]`) is now a cue sent where it stands to Eleven v3 and later ElevenLabs models, which ElevenLabs says act on audio tags in the text and whose list is open; never shown or counted as a word, part of the recording's memory key, kept out of the pronunciation list, counted in the characters sent, flagged when it has no words next to it, and skipped (and still flagged as unknown) for every other voice. The page, each clip and `voice_script_check` / `voice_speak` say what happens to the cues. Also fixed: a clip made with the default model took its mood note from the page's current model. Tested in the real page with a stand-in for ElevenLabs; whether v3 follows a cue, in Hindi or Gujarati, or reads one aloud, was not tried. Found on the way and not acted on: Gemini's newer TTS models (3.1, 3.8) use angle-bracket tags and a separate style field and treat the text as a verbatim transcript, so the 3.2.70 "Say …:" instruction needs a check if the editor ever calls them.
- **3.2.77, the quiet round each line is cut when it is placed (C5, C8):** a dialogue or a dub line is placed from its first sound to its last, with 0.08 s of air (0.12 s for a transcription's times), as the clip's source in and out points, so the audio is untouched; the speech is found from the speech map of 3.2.68, else word times; turn gaps, dub starts and fits, the Translate box's fit badges and the dub subtitles (and `voice_subtitles_at`) follow the speech. A choice in the dialogue options and the dub box (on by default), and `trim` on `voice_dialogue_place` and `voice_subtitles_at`. Tested in the real page with a stand-in whose clips have known silences (the page cut exactly the silences added up); the dub path was covered by unit tests only, and nothing was played or listened to.
- **3.2.78, ElevenLabs voice settings (C4, the ElevenLabs part):** a Voice settings box with sliders for speed, stability, similarity and style and a speaker-boost checkbox, starting at the voice's own stored settings; a moved slider replaces the voice's value for every line of the engine, the others stay each voice's own, a mood is added on top, and nothing moved sends nothing; saved with the page's settings, part of the recording's memory key, noted on each clip, and not sent (the box says why) with Eleven v3 or a model the account lists as taking no style. `voice_speak` takes `elevenSettings`. Tested in the real page with a stand-in for ElevenLabs that records each request; whether every model accepts all five fields, and whether the sound follows the sliders, was not tried. Not built: sliders per voice, a numeric directive in a line, the four-slider mapping for local engines.
- **3.2.79, direct the line (F5):** a box under the Voice page's text turns a note in plain words ("angrier, a bit faster", "sad and slow", "20% faster", "neutral") into the mood and speed tags of the line the cursor is on or the selected lines, read against what the line says now ("angrier" on an angry line is "very angry"), by a small fixed grammar with no model; a mood after the speaker's name stays there, other tags are replaced, the rest of the line is untouched, Undo is there; when no word is understood, an option (off by default) asks the text provider, sending only the note and the line's current mood and speed, and the answer is kept to the moods and speeds the editor knows. `voice_direct_line` does it for agents. Tested in the real page (with a stand-in for Gemini for the provider) and with the fuzz script, which found four faults, fixed; not tried with a real provider, the moods were not judged by ear. Not built: notes in Hindi or Gujarati without the provider, directing all the lines of a speaker, a mood table per engine.
- **3.2.80, comment lines (C2):** a line that starts with `//` is a note for the writer and is not spoken, shown, cut into a clip, translated or counted as words (the clip splitter, the speaker lines, the translation, `voice_script_check` and the Direct box all skip it; Script tools counts them). Tested in the real page with a stand-in for ElevenLabs and with the fuzz script, which found one inconsistency, fixed. Not built: ScriptFlow's own scene splitting, `#` comments, comments after text, block comments.
- **3.2.81, fit badges that judge a dub line like the placement (D3, D5):** the Translate box's badge for a line of a dub now uses the fit mode of the dub box and the quiet before the next original line, through the same function (`fitDubLine`) that `planDubPlacements` now calls ("Fits in the quiet after it: 2.4 s for 1.8 s and 0.6 s of quiet" instead of "Won't fit"); a line outside a dub is judged as before. Tested in the real page with a whole dub made from stand-ins (Scribe, Gemini, ElevenLabs), which also checked the trimmed dub placement of 3.2.77; not tried with real services or names.
- **3.2.82, direct the line in Hindi and Gujarati, and for a whole speaker (F5):** the Direct box reads a note in Hindi, Gujarati or Hindi in Latin letters by turning its words for moods, speed, strength, more and less and neutral into the English ones first (a word not in the lists is reported, never guessed; the lists are not reviewed by a native speaker), and an option directs every line of the speaker the cursor is in, each read against its own delivery; `voice_direct_line` takes `speaker`. Tested in the real page and with the fuzz script. Not built: negation, more word forms, Gujarati in Latin letters.
- **3.2.83, ElevenLabs voice settings per voice (C4):** the sliders can be set for every ElevenLabs voice or for one voice only, the voice's own set going over the shared one field by field, so a cast of several voices keeps what makes each different; saved with the page's settings, part of the recording's memory key (a setting of one voice never changes another voice's recordings), noted on each clip. Tested in the real page with a stand-in for ElevenLabs holding two voices' stored settings; a cast assigned to speakers was not driven. Not built: a numeric directive in a line, settings that follow a character's locked voice.
- **3.2.84, characters' voices for agents (H):** `voice_characters_list` (the cast and each locked voice in words, never an id or a key), `voice_character_voice_set` (lock an existing voice to a character, or clear it; never a clone, a design or a consent record; a clone's record stays only with its own voice) and `character` on `voice_speak` (speak with the locked voice as locked), through a new route for `references` from the tool context to the editor's state. Tested with the tool harness; the route in `App.tsx` and the real MCP server were not run. Not built: a whole script in each speaker's voice in one call, and anything that starts a clone from an agent.
- **3.2.85, comment lines in ScriptFlow (C2):** the splitter ScriptFlow's preview and `scriptflow_split` share skips `//` lines in every way of splitting, as the Voice page has since 3.2.80. Tested with the unit test and in the real page.
- **3.2.86, spoken lines kept between sessions (C7, D6):** what the voices said is also kept in the browser's database (the sound, name, length, word times and speech runs, under the key the session memory uses), so Speak after a restart asks only for the lines that are new or changed and a paid voice is not billed twice; up to 300 MB for 30 days, a row under Script tools to switch it off and forget, and a damaged line is asked again. Tested with unit tests, a fuzz of random sessions over a failing database and the real page with a stand-in for ElevenLabs.
- **3.2.87, transcripts and translations kept between sessions (D6):** the words Scribe or Gemini heard in a clip (under a SHA-256 of its sound, the provider, model and key terms) and the replies of the text model to a translation prompt (under the prompt and the provider and model) are kept in the same browser database as 3.2.86's lines, so a dub run again asks for nothing it already has and, the same words coming back, finds the voice lines kept for them. A reply is kept only when it answered every line; a **New wording** tick and `fresh` on `voice_translate_script` ask the model again. Tested with unit tests, a fuzz of random sessions over a failing database and the real page with stand-ins.
- **3.2.97, dub placement answers where the dub is (a fix found by running a whole dub in the packaged app):** `voice_dialogue_place` reported the start and end of an unused layout when the lines were given starts of their own, and put a line without a start where the natural layout had it; it now answers with the span of the lines as placed, and the lines after a given start follow from it. Tested with the tool's own tests and the layout tests.

Related: [Multi-language voice](multi-language-voice-proposal.md) (track 24), [Voice source choice](voice-source-choice-proposal.md) (track 25), [Voice from clips: one locked voice per character](../future-improvements/14-voice-from-clips-character-voices.md), [One narrator voice](../future-improvements/03-single-narrator-voice.md).

## Coverage of the feature list (checked 2026-11-27)

Counted from the 43 features of section 5 (A to F), the build notes above and the code on `main` (3.2.97 and later). **Built** means it does what the feature says, inside the editor. **Partly** means some of it, with the gap named. **Not built** means nothing yet. The sorting is a judgement, written down so it can be argued with.

Of the 43: **26 built, 17 partly, none left unbuilt.** A3 and A5 changed on 2026-11-27 (3.2.114), B4, D8 and E2 the same day (3.2.115 and 3.2.116), and F4 (the import part only, 3.2.117).

| ID | Feature | Status | Where, or what is missing |
| --- | --- | --- | --- |
| A1 | One engine slot with a capability manifest | Partly | Engines sit in one list with notes for what each takes (moods, ElevenLabs settings, sound cues); there is no formal manifest and not every engine refuses a language it does not list |
| A2 | Custom voice server | Built | 3.2.47 |
| A3 | Local voice engine sidecar | Built | 3.2.114: Kokoro through sherpa-onnx-node in a worker process, English and Hindi, no cloning; installed by a button into a folder you choose. No Chatterbox or OmniVoice yet |
| A4 | Model catalogue with licence and "verified" | Partly | Model list with licence labels (3.2.47) and the self-test (3.2.71); no "fits my GPU" check, no licence acceptance |
| A5 | Setup: "on this computer" or "elsewhere" | Partly | 3.2.114: the Local voices tab is the install card (size, source, licence, folder, free space). There is no first-run question that suggests "here" or "elsewhere" by the hardware |
| A6 | Errors with a plain hint | Built | 3.2.47, 3.2.71 |
| B1 | Voice profile from 1 to 5 clips | Built | 3.2.48 |
| B2 | Reference clip intake and clean-up | Partly | Checks, tidy and join (3.2.48); no Demucs separation |
| B3 | Lock the voice from a chosen take | Partly | Locked as engine, voice and settings (3.2.48, 3.2.84); not a locked take with a seed |
| B4 | Voice-drift check | Partly | 3.2.115: Check voices on the Voice page and `voice_check_drift` (WeSpeaker CAM++ fingerprints, offline); compares clips of one speaker with each other or with a chosen clip. 3.2.122: a reference voice (the fingerprint) kept on the character; `voice_speak` with a character compares each new line with it and a line under 0.80 is not placed and the result says `needsYou`; the Voice page badges drifted lines of a batch. Not done: lines made one by one on the Voice page are not compared automatically |
| B5 | Consent and provenance | Partly | The consent question (3.2.48) and the record that goes with a clone (3.2.64, 3.2.84); no live consent read (open question 3) |
| B6 | Voice from a text description | Built | 3.2.63 (ElevenLabs route) |
| B7 | Voice export and import | Built | 3.2.64 |
| B8 | Compare voices | Built | 3.2.60 |
| B9 | Voice conversion | Partly | ElevenLabs voice changer only (3.2.59); the Gujarati route through another converter was not tried |
| C1 | Dialogue script format and auto-cast | Built | 3.2.45, 3.2.57 |
| C2 | Inline directives | Built | 3.2.50, 3.2.61, 3.2.76, 3.2.80; small ones skipped on purpose (numeric directives, `#` comments, negation) |
| C3 | One tag vocabulary, mapped per engine | Built | 3.2.61, 3.2.62, 3.2.70, 3.2.74, 3.2.76 |
| C4 | Four sliders mapped to engine controls | Built | 3.2.78, 3.2.83 for ElevenLabs; Edge, Azure and Windows already had speed, pitch and volume |
| C5 | Turn-taking gaps and the Timeline | Built | 3.2.51, 3.2.77 |
| C6 | Check every voice first, one seed per scene | Partly | Check what was said (3.2.56) and the self-test (3.2.71); no seed per scene |
| C7 | Per-line cache, takes, jobs that resume | Built | 3.2.86 (kept lines), 3.2.87 (kept answers), and the take counter |
| C8 | Stitching quality defaults | Partly | Quiet cut (3.2.77), hum and loudness (3.2.73), speakers levelled (3.2.51); no fade at each join |
| D1 | Language choice, checked per engine | Partly | ElevenLabs model and language check (3.2.65) and the Edge voice language note (3.2.52) |
| D2 | Translate, then speak in the same time | Built | 3.2.52, 3.2.87 |
| D3 | Predict whether a line fits | Built | 3.2.52, 3.2.81 |
| D4 | The full dubbing pipeline | Partly | 3.2.53 to 3.2.56 and 3.2.69: everything except source separation (Demucs), which stays the Sound page's job |
| D5 | Fitting a line into its slot | Built | 3.2.69, 3.2.81; the "re-film" strategy is not built |
| D6 | Re-dub only what changed | Built | 3.2.86, 3.2.87 |
| D7 | Exports | Partly | SRT, WebVTT, ASS, Remotion captions and word times; no MP4 with several audio tracks, no per-speaker stems |
| D8 | Speaker diarization on the CPU | Built | 3.2.115: pyannote segmentation 3.0 and WeSpeaker CAM++ through sherpa-onnx; `voice_diarize`, `voice_dub_lines` with `speakers: "local"` and "Tell the speakers apart on this computer" in Dub a clip. Turn edges are found well; the automatic speaker count merges voices that sound alike, so the count should be given (see the results under section 10) |
| E1 | Edge word boundaries | Built | 3.2.46 |
| E2 | Local Whisper word timestamps | Partly | 3.2.116: Whisper base (int8) through sherpa-onnx as a third transcription provider next to Gemini and Scribe, installed by a button; free, so no credits question. The model gives the words of up to 30 s without a time for each, so the word times are placed on the speech in the sound (within 0.25 s for 51 of 60 words against a real clip). Base reads English well and Hindi not at all; small (3.2.121, on sherpa-onnx 2.x) reads Hindi in Devanagari with mistakes, and turbo repeated itself on Hindi. A language can be chosen. No probability per word, no beam setting |
| E3 | Align a known script to audio | Built | 3.2.46 |
| E4 | Fallback timing without speech-to-text | Built | 3.2.68 |
| E5 | Snap caption starts to the voice onset | Partly | Captions follow the speech found from the loudness (3.2.68); the voice is not separated first |
| E6 | Caption export formats | Built | 3.2.46, 3.2.58 |
| E7 | Move subtitles after a fit | Built | 3.2.69 |
| F1 | Long-text chunker that knows Indic punctuation | Built | 3.2.50 |
| F2 | Pronunciation dictionary | Built | 3.2.45, 3.2.67 |
| F3 | Pauses with room tone | Partly | Real silence (3.2.50); no room tone |
| F4 | Audiobook-style long form | Partly | 3.2.117: only the part meant for the editor, script import from DOCX, PDF and EPUB with chapter detection into ScriptFlow and the Voice page (and `script_import_file`). No audiobook rendering, M4B, resumable renders or tone memory: a separate-app candidate |
| F5 | An LLM that picks a category, not a number | Built | 3.2.79, 3.2.82 |

The rest of the file:

- **G.** G1 (streaming preview) is not built. G2 and G3 are separate-app features and were never meant for the editor.
- **H.** Built as `voice_characters_list` and `voice_character_voice_set` (3.2.84), `scriptflow_split` with a dialogue mode (3.2.57), `voice_dialogue_place`, `voice_translate_script` with `voice_fit_check`, `voice_captions` for script alignment, and `voice_pronunciations_get` and `voice_pronunciations_set`. Not built: `voice_lock_take`, `voice_check_drift`, progress heartbeats for long voice tools, recording the calling agent's name on a job, and a default voice for each agent.
- **I.** Clean voice is partly built (3.2.73: high-pass, hum notches, loudness; no declick, denoise, gate or compressor). The self-test (3.2.71) covers part of the objective audio checks. Procedural sound effects and the music extras are not built.
- **J.** A separate voice app is outside the editor.
- **Section 9 (to check before building).** Mostly not done: the measurements of local engines on this PC, the Gujarati comparison and the licence checks. Edge word boundaries have been in use since 3.2.46.
- **Section 10 (open questions).** Answered on 2026-11-27 (see the answers under section 10): the first local engine is Kokoro through sherpa-onnx, English and Hindi first, models on D:, and only script import from F4. The other questions are still open. Nothing is left marked **Not built**: the six that waited on these answers are built in full or in the part meant for the editor.

**Checked live, and not.** The whole dub (transcribe with speakers, translate, voice, fit, place, original sound lowered, subtitles) was run in the packaged app on 3.2.96 and on the QA copy 3.2.101, with stand-ins for the paid services and the real free Edge voices. Not checked by anyone: real ElevenLabs, Gemini or MiniMax accounts, and listening to real output.

## What the user asked for

On 2026-11-21 the user asked for a deep report on eight sources, with a detailed feature list, to plan future work. Their answers to the scoping questions:

| Question | Answer |
| --- | --- |
| What should the report drive? | **Both**: features for this editor, and notes for a possible separate voice app. |
| Where should voice models run? | **All three**: local on this PC, a self-hosted GPU server, and cloud keys, all through one engine slot. |
| Priorities | **Character voice cloning, multi-speaker dialogue, dubbing and translation, word-timed captions** (all four). |
| Licensing | **Hybrid**: a commercial tier and a personal/free tier. Every model below carries a commercial label. |

Sources:

| # | Source | Read as |
| --- | --- | --- |
| 1 | [debpalash/VoiceStudio](https://github.com/debpalash/VoiceStudio) | Code, shallow clone of 2026-11-21 |
| 2 | [voicestudio.sh/voices](https://voicestudio.sh/voices) and the rest of the site | Web pages (the VoiceStudio project's site) |
| 3 | [HamSanders/soundbox](https://github.com/HamSanders/soundbox) (now called "Mirli") | Code |
| 4 | [Troy2727/voxwell](https://github.com/Troy2727/voxwell) | Code |
| 5 | [baney75/hildegard](https://github.com/baney75/hildegard) | Code |
| 6 | [RTY2345RR/multi-speaker-tts](https://github.com/RTY2345RR/multi-speaker-tts) | Code |
| 7 | [RTY2345RR/remotion-voiceover](https://github.com/RTY2345RR/remotion-voiceover) | Code |
| 8 | [allmybusinessorg/Freeelevenlabs](https://github.com/allmybusinessorg/Freeelevenlabs) | Code (website only) |

## How this was made, and how far to trust it

- All seven repos were cloned and **only read**. No code from them was installed or run. The site was read as web pages.
- Each repo was read by a separate research pass. The claims the report relies on most were then checked again by hand against the files: licences, the OpenAI-style routes, VoiceStudio's voice lock, OmniVoice's language hours and weight licence, voxwell's Whisper float16 setting, soundbox's verified-model count, and hildegard's engine licence.
- **Nothing was measured on this PC.** Speed and memory numbers are what each project says, often measured on a much larger GPU. Treat them as estimates.
- "(docs claim)" means the project says it but the code was not checked. File paths are relative to that repo's root.
- These projects are weeks or months old and change fast. VoiceStudio's latest merge is pull request #4315, and soundbox is six weeks old. Re-read a file before relying on a detail in it.

## Summary

1. **Two projects can be our "custom voice server" today**, without writing an engine: **VoiceStudio** (`http://127.0.0.1:3900/v1/audio/speech`) and **voxwell** (`http://127.0.0.1:8765/v1/audio/speech`). Both speak the OpenAI shape and accept a saved voice by id or name. One OpenAI-compatible slot plus a soundbox-style template slot covers them, a remote GPU box, LocalAI, and hosted APIs. This is track 24 stage 2.
2. **Every priority feature has working reference code.**
   - **Character cloning:** VoiceStudio's **voice lock** pins the best take, its seed and exact text. Hildegard's speaker check catches voice drift on the CPU. Soundbox's voice profiles take 1–5 clips with clean-up rules.
   - **Multi-speaker dialogue:** a `Name: line` parser (multi-speaker-tts, soundbox) plus turn gaps, with each line landed as a clip on a per-character track.
   - **Dubbing:** VoiceStudio has the most complete pipeline: separate, transcribe, find speakers, clone each one, translate to fit the time, fit, check, export.
   - **Word-timed captions:** voxwell's script-to-audio alignment needs no new model.
3. **A free win inside our own code.** `electron/edge-tts.js` asks the Edge voice service **not** to send word timings (`"wordBoundaryEnabled":"false"`, line 110). Turning that on gives exact word timestamps for every Edge line at no cost, and that is the default engine.
4. **Licences split cleanly.**
   - **Our code can reuse:** voxwell, soundbox, multi-speaker-tts and remotion-voiceover are MIT, and hildegard's `voice-engine/` and `packages/presets/` are Apache-2.0.
   - **Call, don't copy:** VoiceStudio and the rest of hildegard are AGPL-3.0.
   - **Don't use:** Freeelevenlabs has no licence and no app code.
   - **The real risk is model weights.** OmniVoice, VoiceStudio's default model and the only open model in these sources that clones **Gujarati**, has non-commercial weights. It belongs in the personal tier only.
5. **The GTX 1050 Ti (4 GB, Pascal) is the main limit.** Light models fit: Kokoro, Whisper small on int8, MOSS-TTS-Nano, Supertonic, PocketTTS, and probably Chatterbox Turbo. The models that clone well and widely want 6–8 GB. Three Pascal traps are found in these repos:
   - CUDA 13 and cu128 PyTorch builds have no Pascal support.
   - faster-whisper float16 needs a newer card.
   - Qwen3-TTS loads in bfloat16, which Pascal lacks.

   Plan for "local = light models or CPU, heavy models = self-hosted GPU or cloud".
6. **Gujarati** has no open TTS that clones, except OmniVoice (personal tier). Commercial Gujarati speech means stock Edge or Azure voices, which the editor already has (to verify). An untested idea: speak the line with Edge, then re-voice it into the character's timbre with a voice-conversion model (MeanVC2, MioCodec or Seed-VC, see B9).
7. **For "Both":** build one **voice engine service** that both the editor and a future standalone voice app talk to. Don't build two engines. voxwell is the closest model for a separate app: MIT licence, Windows-hardened, OpenAI API, every model allowed for commercial use.

## 1. The sources at a glance

| Source | What it is | Code licence | Default weights | Stack | Maturity (2026-11-21) | OpenAI-style speech API | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VoiceStudio | Full local voice studio: about 20 TTS engines, cloning, design, dubbing, audiobooks, dictation, API, MCP, mobile | **AGPL-3.0-only**, dual-licensed with a paid commercial licence (CLA) | OmniVoice, **CC-BY-NC** | Electron + React, FastAPI (Python 3.11, torch 2.10 cu128), SQLite | v0.5.9-beta.7; about 10,600 Python tests; several releases a week | **Yes**, `:3900/v1/audio/speech` with SSE streaming | Call as a server. Copy ideas, not code. Best dubbing reference. |
| voicestudio.sh | The VoiceStudio site: 50-voice gallery, 27-model library, docs, Pro/Cloud pricing | — | — | — | Says 82K stars (snapshot 23 Oct 2026) | Local API has 248 paths; Cloud API "coming soon" | Context only. Pro = $99/yr launch price; MCP is a Pro feature. |
| soundbox / Mirli | Local "ElevenLabs + Suno": 66 models through one native engine (audio.cpp), voice lab, studio timeline, 24 MCP tools | **MIT** | Per model; catalogue marks each | Node 22 + Fastify, React, Tauri, audio.cpp (no Python) | v0.6.2, six weeks old, about 790 tests, **9 of 66 models verified** | No own `/v1`; drives audio.cpp's `/v1/audio/speech`; has `/api/render` | Reuse code. Best model catalogue and endpoint-template design. |
| voxwell | Local voice studio: Chatterbox cloning, design, stories, audiobook, dubbing, dictation, agents, SFX, music | **MIT** (says clean-room rewrite of an AGPL app) | All permissive by policy (Stable Audio the exception) | FastAPI (Python 3.11), Electron + React, uv | v0.1.0, latest merge is PR #113, about 773 backend tests, CI on Windows | **Yes**, `:8765/v1/audio/speech` (no streaming) | Reuse code. Best fit as the commercial-safe server or the base of a separate app. |
| hildegard | Local "AI studio": video (LTX, Wan via ComfyUI), voice, characters, 3D, sites, MCP | **AGPL-3.0-only**; `voice-engine/` and `packages/presets/` **Apache-2.0** | Kokoro, Chatterbox, Qwen3-TTS (all permissive) | Node 22 + Hono, React, Tauri, Python workers in uv | v0.1.17 "pre-alpha" | No; async `/api/voice/speak` | Reuse the Apache voice engine and tag parser. Copy consent and dub ideas. |
| multi-speaker-tts | Python CLI: `Name: line` dialogue script into one stitched file with a voice per speaker | **MIT** (copyright: Miragea, the API vendor) | Paid Miragea API | Python, httpx, ffmpeg | v0.1.0, 28 tests (mocked) | No (client of Miragea) | Port the script parser, gap model and job state. Don't use the vendor. |
| remotion-voiceover | Node CLI: narration script into per-line WAVs, timing manifest, word-timed captions | **MIT** | Paid Miragea API | Node, no dependencies | v0.1.0, 17 tests (mocked) | No (client of Miragea) | Port the directives, per-line cache and caption exporters. |
| Freeelevenlabs | Marketing site for a closed Windows app that says it runs VoxCPM2 locally. Never calls ElevenLabs. | **None** (all rights reserved) | — | Next.js | 1 commit; fake live stats | No | Don't use the code, the binary or the name. |

## 2. What the editor has today (the baseline)

Read from the code on 2026-11-21.

| Area | Today | Files |
| --- | --- | --- |
| Voice engines | Edge neural voices (free, unofficial websocket), Azure Speech (REST), Windows voices, Gemini TTS (30 voices, multi-speaker config), ElevenLabs, MiniMax via Replicate. A backup chain when Edge fails. | `src/services/voiceStudio.ts`, `voiceFallback.ts`, `electron/edge-tts.js`, `azure-tts.js`, `windows-tts.js`, `src/services/elevenLabsService.ts`, `geminiService.ts` (`generateSpeechWithTTS`) |
| Word timings from voice | **None.** Edge asks for no word boundaries (`wordBoundaryEnabled":"false"`). Azure uses the REST endpoint, which returns no boundaries. | `electron/edge-tts.js:110`, `electron/azure-tts.js:51` |
| Transcription | Gemini or ElevenLabs Scribe v3, both cloud, with word timings and speaker ids. No local speech-to-text. | `src/services/transcriptionService.ts` |
| Stems | Demucs through Replicate (cloud). | `src/services/replicateService.ts` |
| Script tools | ScriptFlow splits a script into lines; Narrator panel records one narrator and places it; voice source per project and shot. | `src/services/scriptFlow.ts`, `src/components/NarratorPanel.tsx`, `src/services/videoNarrationPrompt.ts` |
| Sound | DAW-style Sound workspace: tracks, mixer, automation, loudness, mixdown. | `src/workspaces/sound-pro/*`, `electron/sound/mixdown.js` |
| Local AI | ComfyUI, Draw Things, Ollama and LM Studio detection; ComfyUI model downloads. **No local voice service.** | `src/services/localSetupService.ts`, `localModelService.ts` |
| A pattern to copy | The custom video adapter (base URL, key, test) is the model for a custom voice server. | `src/services/customVideoAdapter.ts` |
| MCP voice tools | `voice_speak`, `voice_list_edge_voices`, `sound_generate_voice`, `avatar_generate_voiceover`, `edit_ai_tts`, `scriptflow_split` | `src/mcp/modules/voiceScriptFlowTools.ts`, `soundTools.ts` |

Gaps that match the user's priorities:
- No cloning engine, so no locked character voice.
- No dialogue mode in ScriptFlow.
- No language choice, translation or dubbing.
- No word timings from the voice itself.
- Nothing runs locally for voice or speech-to-text.

## 3. Licensing guide for the hybrid plan

### 3.1 Can we reuse the code?

The editor is GPL-3.0-or-later.

| Source | Rule for us |
| --- | --- |
| voxwell, soundbox, multi-speaker-tts, remotion-voiceover (MIT) | Copy freely. Keep the MIT notice in `NOTICE` and the copied files. Don't reuse the names "Mirli", "Soundbox", "Voxwell". |
| hildegard `voice-engine/`, `packages/presets/`, `presets/*.toml` (Apache-2.0) | Copy into GPL-3.0 code (one-way compatible). Keep the licence and attribution. `voice-engine/hildegard_voice/speaker.py` also carries MIT notices from Chatterbox and Real-Time-Voice-Cloning. |
| hildegard server, MCP, tools, skills, evals (AGPL-3.0-only) | Ideas only. GPLv3 §13 allows combining, but the AGPL network-source duty would come with it. |
| VoiceStudio (AGPL-3.0-only) | Call it as a separate program over HTTP. For code, use the MIT originals it ported from (jamiepine/voicebox for `chunked_tts.py`, PatterAI/Patter for `sentence_chunker.py` and `aec.py`) or the Apache-2.0 `omnivoice/` package. |
| Freeelevenlabs (no licence) | Nothing. |
| audio.cpp (the engine soundbox downloads) | **Licence not stated in soundbox. Check upstream before bundling its binaries.** |

### 3.2 Model tiers

Each model gets one of three labels in the editor, following soundbox's rule: **an unknown licence counts as non-commercial**. "VRAM" is the project's estimate, not measured here.

**Commercial tier: code and weights allow commercial use**

| Model | Use | Languages (of interest) | Clone | VRAM / device | Seen in |
| --- | --- | --- | --- | --- | --- |
| Kokoro-82M | Fast stock voices | en, es, fr, **hi**, it, ja, pt, zh | No | about 0.6 GB or CPU | hildegard, soundbox, VoiceStudio |
| Chatterbox Multilingual (V2/V3) | Clone + TTS + voice conversion | 22–23 incl. **hi, de**; no gu | Yes | 3–6 GB (hildegard says a 4 GB GTX 1650 fits; its catalogue says 6) | voxwell, hildegard, soundbox |
| Chatterbox Turbo | English with cue tags (`[laugh]`, `[sigh]`) | en | Needs a reference over 5 s (voxwell) | 1.8 GB measured on an RTX 5080 (soundbox) | soundbox, voxwell |
| Qwen3-TTS 0.6B Base / 1.7B VoiceDesign | Clone / voice from description | 10 incl. **de**; no hi | Yes / design | 4 GB / 8 GB; bf16 is a problem on Pascal | hildegard, soundbox, VoiceStudio |
| Parler-TTS Mini v1 | Voice from description | en | Design | about 1.5–3 GB | voxwell |
| VoxCPM2 | Clone + free-form design | 30 incl. **hi, de**; no gu | Yes | about 8 GB upstream; 3.6 GB in audio.cpp (estimate) | VoiceStudio, soundbox |
| Fun-CosyVoice3 0.5B | Clone, instruct, speech-to-speech | 10 incl. **de**; no hi | Yes | 4 GB; GGUF Q4 about 0.9 GB | VoiceStudio, soundbox |
| MOSS-TTS-Nano 100M | Light clone | 20, no hi | Reference | 0.4–0.6 GB, CPU real-time | VoiceStudio, soundbox |
| FireRedTTS3, Confucius4, dots.tts, Ming-TTS, GPT-SoVITS | Heavier clone engines | various | Yes | 3.6–16 GB | VoiceStudio, soundbox |
| MeanVC2 (Apache), MioCodec (MIT) | Voice conversion | any (keeps the words) | Converts | 1.5 GB / 0.7 GB, **unverified** | soundbox |
| Seed-VC | Voice conversion | any | Converts | 2.5 GB; **GPL-3.0**, fits our licence | soundbox |
| faster-whisper (Whisper small … large-v3) | Speech-to-text with word times | about 100 incl. hi, gu, de | — | small runs on CPU int8 | voxwell, hildegard, VoiceStudio |
| Qwen3-ASR 0.6B | Speech-to-text (no word times) | 30, no gu | — | about 2 GB | soundbox |
| sherpa-onnx pyannote-seg-3.0 + 3D-Speaker CAM++ | Who-spoke-when | any | — | CPU, about 35 MB | voxwell |
| M2M100 418M | Offline translation | 100 incl. hi, gu, de | — | about 1.7 GB | voxwell |
| Resemble Perth | Watermark mark and detect | — | — | CPU | hildegard, voxwell |

**Conditional tier: allowed with limits (revenue caps, use rules, attribution)**

| Model | Limit | Notes |
| --- | --- | --- |
| Stable Audio Open 1.0 / 3.0 (SFX, music) | Free under US$1M yearly revenue | Gated on Hugging Face; too big for 4 GB |
| Supertonic 3 | OpenRAIL-M use rules | CPU, 31 languages incl. hi, preset voices only, streams |
| PocketTTS (Kyutai) | CC-BY-4.0, gated | CPU cloning in en, fr, de, pt, it, es |
| MagpieTTS 357M | NVIDIA Open Model licence | hi and de, preset voices |
| IndexTTS 2 / 2.5 | bilibili licence with a user threshold | Graded emotion control |
| NeuTTS, VibeVoice 1.5B, KugelAudio, MiniMax Music 3 | Revenue caps or "research" cards | See soundbox catalogue |
| HTDemucs weights | **Conflict:** voxwell lists MIT, soundbox marks the weights research-only | The editor already uses Demucs through Replicate. Check before bundling locally. |

**Personal tier: non-commercial only**

| Model | Why it matters | Licence |
| --- | --- | --- |
| **OmniVoice** (PyTorch and GGUF) | 646 languages, **the only open clone engine here with Gujarati** (91 training hours) and good Hindi (117 h) | CC-BY-NC + Higgs Audio 2 + Llama 3 terms |
| NLLB-200 600M | Offline translation | CC-BY-NC-4.0 |
| Fish Audio S2 Pro, Vevo2, BreezeTTS 2, OuteTTS | Strong clone or design engines | research / NC / NC-ND / NC-SA |
| XTTS-v2, F5-TTS, Fish-Speech | Named in our earlier notes (track 14) | non-commercial |

What the editor needs for this:
- The model record stores `commercial: yes | conditional | no` plus a short note.
- In the commercial tier, Auto routing never picks a conditional or personal model.
- The personal tier shows a plain "Personal use only" label on the voice and on every file it makes.
- VoiceStudio keeps a per-model licence registry with acceptance per revision (`backend/config/model_licenses.json`, `backend/services/model_acceptance.py`). Soundbox puts the licence on each catalogue entry. Both are good patterns.

## 4. What fits on this PC

The PC has a GTX 1050 Ti (4 GB, Pascal, compute 6.1), 24 GB RAM and Windows 11. Nothing here is measured. The notes come from each project.

| Model | On this GPU | On CPU | Source of the note |
| --- | --- | --- | --- |
| Kokoro-82M | Yes | Yes, fast | hildegard (`minVramGb = 0`) |
| Whisper small (faster-whisper) | Only as int8; **float16 needs compute 7.0+** | Yes, int8 | voxwell hard-codes float16 on CUDA (`dictation/engine.py:50`), so it likely fails here; VoiceStudio steps fp16 → int8_float16 → int8 on Pascal |
| MOSS-TTS-Nano, Supertonic 3, PocketTTS, KittenTTS | Not needed | Yes, real-time or near | VoiceStudio, soundbox |
| Chatterbox Turbo | Probably (1.8 GB measured on a big card) | Slow | soundbox |
| Chatterbox Multilingual | Borderline | Slow but works with 24 GB RAM | hildegard docs vs. catalogue disagree (4 vs. 6 GB) |
| Qwen3-TTS 0.6B | Unlikely: loads bfloat16, which Pascal lacks | Yes, slow | hildegard `backends/qwen.py` |
| OmniVoice (PyTorch) | No: 6 GB floor | Times out on 4 GB cards | VoiceStudio `min_vram_gb = 6.0` |
| OmniVoice GGUF Q4_K_M (about 659 MB) | Vulkan may crash (seen on a GTX 1080) | Yes, slow but workable; `OMNIVOICE_GGUF_BACKEND=cpu` | VoiceStudio `docs/engines/omnivoice-gguf.md` |
| VoxCPM2, CosyVoice3 (PyTorch) | No | "Minutes per sentence" | VoiceStudio |
| Stable Audio, ACE-Step music, MOSS-SoundEffect | No | Not practical | voxwell, soundbox, VoiceStudio |

Pascal traps to handle in any local engine:
1. **Use a cu126 PyTorch build.** cu128 builds have no Pascal kernels. VoiceStudio picks cu126 for compute below 7.0 (`backend/core/device_caps.py`).
2. **Pin CUDA 12.x binaries.** Soundbox's installer picks the newest CUDA build the driver supports, and CUDA 13 dropped Pascal (`server/src/models/audiocppBinary.ts`).
3. **Never assume float16 or bfloat16 works.** Fall back to int8 or float32.
4. **Keep one model loaded at a time** and free it when idle. Every studio here does this: VoiceStudio `engine_memory.py`, soundbox `maybeAutoUnload`, hildegard's 120 s release. Dubbing loads Whisper, a translator and a TTS model in turn; on 4 GB they cannot sit together.

## 5. Feature list

Each feature lists where it was seen, how it works there, where it would go in the editor, licence and hardware notes, and a size (S, M, L as in the other proposals). Features are grouped by the user's four priorities, after the engine layer they all need.

### A. Engine layer (needed by everything else)

#### A1. One engine slot with a capability manifest (M)
- **Seen in:** VoiceStudio `backend/services/tts_backend.py` (`TTSBackend`), soundbox `server/src/models/audiocpp_models_catalog.json`, hildegard `presets/voices.toml`.
- **How it works:**
  - Every engine declares what it can do:
    - its languages, and whether it clones or designs voices
    - which emotion controls it takes (tags or free text)
    - its inline tags, maximum reference length and minimum VRAM
    - its sample rate and whether it streams
  - The UI reads the manifest and greys out controls the engine ignores, saying why (hildegard `controlState`).
  - A request in a language the engine doesn't list is refused with a readable reason (VoiceStudio).
- **In the editor:** extend `VoiceEngine` in `src/services/voiceStudio.ts` from a fixed list into records: built-in engines plus "custom server" and "local engine" entries. Reuse the shared model capability record from track 09 for the commercial label and the verified flag.
- **Done when:** every voice page lists engines from one registry, and an unsupported control or language is shown as unavailable with a reason.

#### A2. Custom voice server: OpenAI-compatible plus a template mode (S–M)
- **Seen in:**
  - OpenAI shape: VoiceStudio `backend/api/routers/openai_compat.py`, voxwell `backend/voxwell/features/integrations/openai_api.py`.
  - Template mode: soundbox `server/src/endpoints/template.ts` and `presets.ts`.
- **How it works:**
  - **OpenAI mode** sends `POST /v1/audio/speech` with `{model, input, voice, response_format, speed}`. Both servers add `language`.
    - VoiceStudio also takes `instructions`, `seed`, `stream_format: "sse"`, and voice lookup by profile id or name.
    - voxwell maps OpenAI voice names (`alloy` …) to its default voice.
    - Both list voices: VoiceStudio `GET /v1/audio/voices`, voxwell `GET /api/voices`.
  - **Template mode** (soundbox):
    - a JSON body with placeholders: `{{text}}`, `{{voice}}`, `{{voice_ref_b64}}`, `{{language}}`, `{{seed}}`
    - a configurable key header and prefix (`xi-api-key`, `Bearer `, `Key `)
    - a `response_path` into JSON wrappers (base64, a URL, or `{url}`)
    - WAV detected by its header, and a **Test** button
    - an endpoint outside localhost, the LAN or Tailscale counts as "metered" and is never picked automatically.
- **In the editor:** a "Custom voice server" entry in Settings, modelled on `customVideoAdapter.ts`, with presets for VoiceStudio, voxwell, a remote Mirli (`POST /api/render`), LocalAI and plain OpenAI. Call it from the **Electron main process**: voxwell's CORS list doesn't include our renderer, and both servers check the Host header. Ask for `wav` to avoid depending on the server's ffmpeg.
- **Licence:** no code is needed from AGPL projects; the call is plain HTTP.
- **Done when:** VoiceStudio and voxwell each speak a test line from the Voice page and the MCP `voice_speak` tool, and a non-local endpoint is labelled "metered" and never chosen by Auto.

#### A3. Local voice engine sidecar (L)
- **Seen in:**
  - hildegard `voice-engine/hildegard_voice/` (Apache) and `apps/server/src/voice-engine.ts`
  - VoiceStudio `backend/services/subprocess_backend.py`
  - voxwell `app/electron/backend-setup.cjs`
  - soundbox `server/src/models/audiocppRuntime.ts` and `audiocppBinary.ts` (MIT)
- **How it works (the best parts of each):**
  - **One worker process per model family.** Chatterbox pins torch 2.6, while Qwen pins a different transformers version. Requests are one JSON line on stdin and answers come back on stdout. Audio travels as file paths. The worker prints `{"ready":true}` first.
  - **Cancel by killing the worker.** None of these engines can cancel a single request.
  - **Keep stdout clean** by sending library prints to stderr. Run offline with `HF_HUB_OFFLINE`.
  - **Install on first run** (voxwell):
    - a bundled `uv` creates the Python environment under userData with `uv sync --frozen`
    - a free-space check (12 GB) and a "ready" marker written last
    - retries on antivirus "Access is denied"
    - the backend exits when its stdin closes, because Windows does not kill child processes on its own
  - **Native option** (soundbox): audio.cpp's `audiocpp_server` is one binary with no Python. It offers `/v1/models/load`, `/v1/tasks/run` (clone, convert, speech-to-text) and an OpenAI-style `/v1/audio/speech`, plus its own model installer. The binary is picked per GPU and driver and its SHA-256 is checked.
- **In the editor:**
  - a "Local voice engine" service started by Electron main, listed next to ComfyUI and Ollama in `localSetupService.ts`
  - it exposes the same OpenAI shape as A2, so the rest of the app does not care where speech comes from
  - **start with Kokoro on the CPU** (tiny, Apache, includes Hindi), then add Chatterbox, then OmniVoice GGUF (personal tier)
- **Hardware:** see section 4. Pin cu126 or CPU builds; add a device switch.
- **Done when:** the editor installs and starts the local engine itself, speaks a Kokoro line with no internet, and stops the engine when the app closes.

#### A4. Model catalogue with licence, VRAM and "verified" (S)
- **Seen in:** soundbox catalogue (one JSON entry per model: `license.commercial` yes/conditional/no, `vram_estimate_mb`, `verified`, `supports`, `voice_ids`, and users can add entries in a custom JSON); VoiceStudio `models.yaml` + `model_licenses.json` (licence accepted per model revision); hildegard `voiceFit()` (good / slow / no for this GPU).
- **In the editor:** a voice-model catalogue file with "Fits my GPU" and "Commercial use" filters; a licence must be accepted by the user, never by an agent (hildegard MCP `install_voice_model` says "never decide this yourself"); a one-second self-test render that proves a model runs on this PC (soundbox `selfTestModel`).

#### A5. Setup: "on this computer" or "elsewhere" (S)
- **Seen in:** soundbox `app/src/components/onboarding/step-where.tsx`, `lib/onboarding.ts`.
- **How it works:** first run asks whether models run here or elsewhere. It suggests "here" only with at least 6 GB VRAM, and recommends one model per task, ranked by licence, VRAM, verified status and whether it needs a reference clip.
- **In the editor:** on the Voice page's first local-engine use. On this PC it would suggest "elsewhere, or light models on CPU", which is the honest answer.

#### A6. Errors with a plain hint (S)
- **Seen in:** soundbox `server/src/failure.ts` (errors matched to cards with a title, a hint and up to two fixes, e.g. "this is VRAM, not system RAM"), hildegard `errors.py` (`out_of_memory`, `model_missing`, `unsupported`, `no_watermark` …).
- **In the editor:** map local and custom-server errors into the existing Activity failure states, with one sentence and a fix.

### B. Character voice cloning (priority 1)

This completes [future-improvements/14](../future-improvements/14-voice-from-clips-character-voices.md). The sources show a working shape for every stage of that plan.

#### B1. A voice profile built from 1–5 sample clips (M)
- **Seen in:** soundbox `server/src/audio/reference.ts`, `service.ts` (`createVoice`, `addVoiceSample`, `rebuildVoiceReference`).
- **How it works:**
  - **Clip rules:** each clip 1–60 s and 90 s in total ("past that, models stop listening"). A clip quieter than −50 dBFS is refused as silent.
  - **Optional tidy:** removes DC offset, trims the ends at −45 dB with 0.15 s padding, and only ever lowers the peak. It never boosts a clip or changes its tone.
  - **Joining:** clips are made mono, levelled to the group's median loudness and joined with 0.3 s gaps into one reference file. The file gets a new name on every rebuild so caches don't replay an old one.
  - **Transcripts:** each clip has its own; some models (Fish, OmniVoice) need them.
  - **Model binding:** each voice is tied to a model, so a line is read on its voice's model by default.
- **In the editor:** the character sheet's Voice section: sample list, an "Add as voice sample" button on clip cards, engine, status, lock and a test line, as in track 14. Store the voice with the character.

#### B2. Reference clip intake and clean-up (S)
- **Seen in:**
  - hildegard `voice-engine/hildegard_voice/audio.py` (`decode`, `analyze`) and `packages/presets/src/voice.ts` (`sampleQuality`, Apache)
  - VoiceStudio `tts_backend.py` (`best_window`), `backend/services/audio_quality.py` and `POST /clean-audio`
- **How it works:**
  - **Decode once:** every upload is converted to 24 kHz mono WAV and stored by its SHA-256. The file type is found from its first bytes, not its name.
  - **Score the clip:** peak, RMS, noise floor, SNR, clipping ratio and speech ratio are measured over 20 ms frames, then turned into tips ("move closer to the mic", "background noise").
  - **Pick the best part of a long clip:** for clips over 20 s, rank 15 s windows by detected speech, keep the best one, and transcribe only that window, so the transcript matches the audio.
  - **Remove music first:** run Demucs on the clip before cloning.
- **In the editor:** clips taken from filmed shots carry music and ambience, so run our Demucs stems on them first, as track 14 stage 2 already plans. Auto-fill each clip's transcript with our transcription.

#### B3. Lock the voice from a chosen take (S)
- **Seen in:** VoiceStudio `POST /profiles/{id}/lock` (`backend/api/routers/profiles.py:1148`), hildegard `keepDesign` (`apps/server/src/voice.ts`), soundbox "one seed for the whole read".
- **How it works:**
  1. The user picks the best generated take.
  2. That take becomes the voice's reference audio, with its exact text as the reference text, its seed pinned, and a new filename.
  3. From then on the voice is always cloned from that take, so it "speaks the same way every time".
  4. Designed and built-in voices work the same way: their sample becomes a locked reference.
- **In the editor:** "Lock this take" on the character voice test line. Store `{engine, voiceRef, refText, seed}` on the character. Use the same lock record for Edge, Azure and ElevenLabs voices (voice and settings pinned) so every engine behaves the same.
- **Done when:** re-rendering a locked line on the same engine gives the same voice, and the lock survives save and reopen.

#### B4. Voice-drift check with a speaker embedding (S)
- **Seen in:** hildegard `voice-engine/hildegard_voice/speaker.py` (Apache plus MIT notices; Chatterbox's 5.7 MB voice encoder on the CPU).
- **How it works:** each clip becomes a 256-number fingerprint, and two fingerprints are compared by cosine similarity.
  - Unrelated people score about 0.4–0.6.
  - The same person on two microphones scores about 0.8–0.9.
  - Hildegard treats 0.75 or more as the same speaker.
- **In the editor:** score every generated line against the character's locked reference and flag lines under the threshold. This is the "automatic check" track 14 stage 3 needs for autonomous runs: pause with "needs you" when it fails.

#### B5. Consent and provenance (S–M)
- **Seen in:**
  - voxwell: a consent card in the UI only.
  - hildegard: a live consent read, checked by its AGPL server.
  - VoiceStudio: consent recording plus attestation, and a watermark (`backend/services/watermark.py`).
  - Perth (MIT) in hildegard and voxwell.
- **How it works:**
  - **voxwell** asks before upload "Whose voice is in this clip?", with three answers: my own, someone who agreed, someone who hasn't agreed. The last answer refuses the upload.
  - **hildegard** makes the person read a fresh line aloud containing four random words, valid for 10 minutes. It checks the recording three ways:
    - the recording must not carry the app's own watermark, so a generated voice cannot consent
    - Whisper must hear the line, at least 85% word match, including every random word
    - extra samples must match the consent clip's speaker fingerprint (0.75 or more)

    It then signs a certificate (Ed25519) and keeps a usage ledger. Revoking a voice deletes its reference audio.
  - **VoiceStudio** records a consent statement plus a basis ("my voice", "I have permission"), and only verified voices can be used by agents or shared.
  - **Watermarks:** Perth is MIT, and Chatterbox output carries it already. VoiceStudio uses AudioSeal (check its licence).
- **In the editor:** track 14 already says "clone only synthetic voices, the user's own voice, or voices with consent".
  - Add voxwell's three-answer card before any clone. Voices made from video-model clips get a fourth answer, "AI-generated voice".
  - Block cloning from MCP and agents unless the voice is already marked consented.
  - Optionally watermark cloned output and record "AI-generated speech, voice X" in the file metadata, as hildegard does.

#### B6. Voice from a text description (M)
- **Seen in:** VoiceStudio `POST /design/describe` (`backend/core/describe_voice.py`), hildegard Qwen3-TTS VoiceDesign, voxwell Parler-TTS, and the Freeelevenlabs site (VoxCPM2).
- **How it works:**
  - **VoiceStudio:** a keyword mapper with no model and no network. It reads gender, age, five pitch levels, whisper, English accents (including **Indian**) and 12 Chinese dialects. It ignores free words such as "raspy".
  - **Locking a designed voice:** a fixed-seed sample (42 by default) becomes the voice's identity.
  - **hildegard:** makes 1–3 candidates with Qwen3 VoiceDesign (8 GB), then locks one (B3).
  - **voxwell:** Parler-TTS (English).
  - **voxwell remix:** blends two voices by mixing the sound of the same words spoken in each (`voice_remix/engine.py`).
- **In the editor:** "Design a voice" for characters with no sample clip. The character bible's voice notes, which `videoNarrationPrompt.ts` already sends, become the description. Cloud now (Gemini style prompt, ElevenLabs voice design), local or self-hosted later (Qwen3 VoiceDesign or VoxCPM2 on a bigger GPU).

#### B7. Voice export and import (S)
- **Seen in:** soundbox `.soundbox-voice.json` (`{format, version:1, voice{…}, samples[{wav_base64, duration_s, reference_text}]}`; an import is all-or-nothing and a clashing name gets " (2)"), VoiceStudio `.ovsvoice` ZIP (manifest, reference, consent attestation, SPDX licence tag, watermarked preview; `docs/persona-format.md`).
- **In the editor:** an exported character voice keeps its consent and licence tags. This settles the track 14 open item "where saved voices live": in the project, with export to a shared library.

#### B8. Compare voices (S)
- **Seen in:** soundbox `app/src/routes/voice-lab.tsx` (one line read by 2–4 voices side by side), voxwell, VoiceStudio Tools.
- **In the editor:** a compare strip on the character Voice section and the Voice page.

#### B9. Voice conversion: re-voice a recording, and the Gujarati route (M)
- **Seen in:**
  - VoiceStudio `POST /convert` (`keep_delivery=true` uses CosyVoice3 speech-to-speech; long sources are split at the quietest frames; a video upload swaps only the voice and keeps the background through Demucs)
  - voxwell `/api/tools/convert` and hildegard (both Chatterbox VC; windows of 20 s or less cut at the quietest 100 ms)
  - soundbox `--task vc` with RVC, Seed-VC, MioCodec or MeanVC2
- **Uses in the editor:**
  - **ADR and scratch reads:** the user records a line and it is re-voiced as the character, keeping the timing. This fits the Sound workspace's ADR cues (`sound_adr_*`).
  - **Gujarati and other languages no clone engine speaks.** This is an idea, not tested:
    1. Speak the translated line with an Edge or Azure Gujarati voice.
    2. Convert it into the character's locked timbre with MeanVC2 (Apache, 1.5 GB), MioCodec (MIT, 0.7 GB) or Seed-VC (GPL-3.0).

    That keeps one voice per character in any language, in the commercial tier. All three converters are unverified upstream.
- **Done when (for the Gujarati route):** one Gujarati line, converted, is judged by a listener to be the same character as an English line.

### C. Multi-speaker dialogue (priority 2)

#### C1. Dialogue script format and auto-cast (M)
- **Seen in:** multi-speaker-tts `src/multi_speaker_tts/script.py`, soundbox `app/src/lib/script-parse.ts` (MIT, 275 lines), voxwell `stories/script.py`.
- **How it works:**
  - **Speaker lines** (multi-speaker-tts): `Name: text`, `[Name]: text`, `**Name:** text`, `- Name: text`.
  - **Mood:** `Name [mood]:` or `Name (mood):`.
  - **Continuation:** a line without a name continues the last speaker. Comments start with `#` or `//`.
  - **Cast block** at the top: `Name: actor=ID` or `Name: <clip> | exact words | speed=1.1`.
  - **soundbox auto-cast** also reads screenplay cues (`MARA:`, a name alone in capitals, parentheticals skipped) and prose like "…, whispered Mara". Each character goes to a saved voice of the same name, else the next unused voice. It can split by sentence, paragraph or chapter, capped at 280 characters.
- **In the editor:** a "Dialogue" split mode in ScriptFlow (`src/services/scriptFlow.ts`) that fills each line's speaker from the project's cast (references with voices).
- **Watch for:** the parsers decide "is this a name?" from capital letters, which fails silently for Devanagari and Gujarati names. Match against the known cast first.
- **Done when:** a pasted scene with three characters, a mood and a continuation line splits into speaker-cast lines that match the cast.

#### C2. Inline directives (S)
- **Seen in:** remotion-voiceover `src/script.js`, VoiceStudio `longform_parser.py`, `ssml_lite.py`, hildegard `parseScript`.
- **The syntax, merged:**

| Directive | Effect | Source |
| --- | --- | --- |
| `[voice: id]` | Switch voice | remotion-voiceover, VoiceStudio |
| `[emotion: a, b]` / `[tags: …]` | Delivery tags | remotion-voiceover, VoiceStudio |
| `[speed: 0.25–4]` | Speed | remotion-voiceover |
| `[pause 500ms]`, `[pause 1.5s]`, `[beat]`, `[long pause]` | Silence, stitched as real silence; up to 10 s | all |
| `[[shown|spoken]]` | Caption shows one text, the voice says another ("NPX" / "N P X", digits vs. Hindi words) | remotion-voiceover |
| `[[respelling]]` | Pronunciation override for one word | VoiceStudio |
| `[slow]`, `[fast]`, `[emphasis]`, `[spell]` | SSML-lite | VoiceStudio |
| `# Heading` | Starts a scene; the slug becomes the line-id prefix | remotion-voiceover |

- **Rules:** tags are never spoken, and an unknown tag is kept, flagged and still not spoken (hildegard). Soundbox's MCP docs warn agents never to write "(whispering)" into the text, because the model says it aloud.
- **In the editor:** ScriptFlow and the Voice page share one parser, and the MCP voice tools accept the same syntax. `[[shown|spoken]]` matters for dubbing: numbers, acronyms, transliteration.

#### C3. One tag vocabulary, mapped per engine (S)
- **Seen in:**
  - hildegard `presets/voices.toml` (18 tags, each with a `direction` text and a `lift` from −1 to 1)
  - multi-speaker-tts `tags.py` (English words mapped to each engine's labels, with a warning for unknown tags)
  - soundbox `server/src/models/params.ts` and `audiocpp_model_params.json` (each engine's real controls)
- **How it works:**
  - hildegard's 18 tags:

| Group | Tags |
| --- | --- |
| Emotion | excited, happy, sad, angry, afraid, tender, exhausted, exasperated, calm |
| Delivery | whispers, shouts, slowly, quickly, sarcastic |
| Sounds | laughs softly, laughs, sighs, clears throat |

  - The same tag becomes direction text for engines that take instructions (Qwen3 `instruct`), and a raise or drop in expressiveness for Chatterbox.
  - Engines that can't act (Kokoro) drop the tag.
  - Soundbox's key finding: engine controls must go as request **options**. Sent as flags they are "silently ignored", a bug that had dropped every delivery control.
- **In the editor:** one English tag set mapped to ElevenLabs v3 audio tags, Gemini style prompts, Azure SSML `express-as` styles, and local engine options, with a warning for tags an engine can't use.

#### C4. Four sliders mapped to engine controls (S)
- **Seen in:** hildegard `packages/presets/src/voice.ts` (`engineSettings`, Apache).
- **How it works:** the user sees speed, expressiveness, stability ("Similarity") and variety. For Chatterbox, where e is the expressiveness value (0–1):

| Engine control | Formula |
| --- | --- |
| exaggeration | 0.25 + 1.25·e |
| cfg | 0.15 + 0.7·stability − max(0, e − 0.5)·0.3 |
| temperature | 0.5 + 0.6·variety |

  For Qwen, temperature = 0.6 + 0.6·variety. Where an engine has no native speed, a time stretch is applied after rendering.
- **In the editor:** replace engine-specific rate, pitch and volume fields with these four where they apply; keep Edge's rate, pitch and volume as they are.

#### C5. Turn-taking gaps, and lines landed on the timeline (M)
- **Seen in:** multi-speaker-tts `dialogue.py` (`Dialogue.gaps`).
- **How the gaps work:**
  - An explicit pause always wins.
  - A line tagged "interrupting" gets 0.05 s.
  - A change of speaker gets the base gap (0.35 s).
  - The same speaker continuing gets 0.6 × the base gap.
  - A fixed ±12% jitter keeps turns from sounding mechanical.
  - Every line is trimmed of silence at −50 dB first, with a 10 ms fade-in.
- **What multi-speaker-tts lacks:** it mixes everything into one flat file, with no overlaps and no level matching per speaker.
- **In the editor:** use the same gap model, but place **each line as its own clip on a per-character track** in the Sound workspace, and use our mixer for real overlaps, interruptions and level matching. Gemini's native multi-speaker mode (already in `generateSpeechWithTTS`) stays as a one-file option.
- **Done when:** a three-speaker scene lands as three tracks with natural gaps, and moving one clip doesn't re-render the others.

#### C6. Check every voice first, one seed per scene (S)
- **Seen in:** soundbox `service.ts runSpeak`.
- **How it works:**
  - Every voice and model is checked **before** anything is spoken, so a run never fails on line 40.
  - One seed is used for the whole read "so the same character doesn't drift".
  - If a voice's model isn't installed, the line falls back to another model, and the result says which (`notes`).
- **In the editor:** the Bulk queue and "Generate all voiceovers" (track 25 stage 5) check the cast first and report fallbacks per line.

#### C7. Per-line cache, takes, and jobs that resume (S–M)
- **Seen in:** remotion-voiceover `src/voiceover.js` (`.voiceover-cache.json`), multi-speaker-tts `dialogue.py` (`arender`, `.multi-speaker-tts/state.json`).
- **How it works:**
  - **Per-line hash:** hash `{engine, voice, text, settings, take}` for each line; re-render only the lines whose hash changed.
  - **Takes:** "new take" bumps the take counter to force a fresh render.
  - **Idempotency key:** a key stored with each submitted job means a retry never makes a duplicate, and a re-run after a crash continues where it stopped.
  - **Shared lines:** identical lines share one job.
  - **Concurrency:** at most 4 at a time (configurable 1–16).
  - **Partial results:** if any line fails, the run says how many were voiced out of how many.
- **In the editor:** voice jobs in Activity and the Bulk queue. This also saves money on paid engines: editing one line of 31 re-voices one line.

#### C8. Stitching quality defaults (S)
- **Seen in:** hildegard `audio.py` (silence trim at −40 dB keeping 60 ms of air, 8 ms fades at every join, −18 LUFS and −1 dBFS ceiling), multi-speaker-tts (`loudnorm I=-16:TP=-1.5:LRA=11`), VoiceStudio (two-pass loudnorm presets for ACX and podcasts).
- **In the editor:** defaults for any joined voice file, and a "match loudness per speaker" step our mixer can do that none of these tools do.

### D. Dubbing and translation (priority 3)

#### D1. Language choice, checked per engine (M)
- **Seen in:** VoiceStudio language enforcement, soundbox per-model language lists, voxwell `LANGUAGES`.
- **In the editor:** this is track 24 stage 1. The engine manifest (A1) supplies the language list, so a Gujarati project shows only engines that speak Gujarati.
- **Coverage for the user's languages** (from the sources; to verify with real output):

| Engine | Hindi | Gujarati | German | Clone | Tier |
| --- | --- | --- | --- | --- | --- |
| Edge / Azure (in the editor) | Yes | **Yes, stock voices (verify in our list)** | Yes | No | Edge unofficial; Azure commercial |
| Kokoro | Yes (`hf_alpha`, `hm_omega`) | No | No | No | Commercial |
| Chatterbox Multilingual | Yes | No | Yes | Yes | Commercial |
| VoxCPM2 | Yes | No | Yes | Yes | Commercial (heavy) |
| CosyVoice3, Qwen3-TTS, PocketTTS | No | No | Yes | Yes | Commercial / conditional |
| MagpieTTS, Supertonic 3 | Yes | No | Magpie yes | No | Conditional |
| **OmniVoice** | Yes (117 h) | **Yes (91 h)** | Yes (21,927 h) | Yes | **Personal only** |
| Whisper (speech-to-text) | Yes | Yes | Yes | — | Commercial |
| M2M100 (translation) | Yes | Yes | Yes | — | Commercial |

#### D2. Translate, then speak in the same time (M)
- **Seen in:**
  - hildegard `voice.ts` (`llmTranslator`)
  - VoiceStudio `backend/services/translation_engines.py`, `director.py`, `docs/dubbing/translation-engines.md`
  - voxwell `dubbing/translate.py` (M2M100)
- **How it works:**
  - **hildegard** asks a local LLM to "keep each line about as long to say as the original", wants JSON `{"lines":[…]}` back, and checks the count.
  - **VoiceStudio** has three modes:
    - **Fast:** direct translation.
    - **Cinematic:** the LLM reflects on the translation, then adapts it.
    - **Autofit:** Cinematic plus a rewrite to fit each line's time slot, using each language's speaking speed.

    It also has:
    - an auto-glossary pass for names and terms (manual entries win)
    - "Paste translation", which maps an outside SRT or numbered lines onto existing segments
    - a per-project glossary
  - **voxwell** uses M2M100 offline (modest quality).
- **In the editor:** track 24 stage 3, built on `pipelineTextService.ts` (any text provider: Gemini, local, Codex CLI). Keep the source text and each translation, let the user edit, then voice. Add a glossary to the project bible so character and place names never get translated.

#### D3. Predict whether a line fits before voicing it (S)
- **Seen in:** VoiceStudio `backend/services/duration_planner.py`, `speech_rate.py`.
- **How it works:** predicts each line's spoken length from characters per second, calibrated from lines already rendered in this job, with a per-language table as fallback. Lines get a "Tight fit" or "Won't fit +Ns" badge, and an optional LLM "suggest shorter line" button.
- **In the editor:** shots already store `voiceoverDurationSeconds`. Show the badge on storyboard lines against the clip length (track 25 "To check": a line longer than the clip should warn).

#### D4. The full dubbing pipeline (L)
- **Seen in:** VoiceStudio `backend/services/dub_pipeline.py` and `dub_*` routers (deepest), voxwell `dubbing/pipeline.py`, `fitting.py` (simplest), hildegard `runDub` (in between).
- **VoiceStudio's steps:**
  1. **Ingest** a file, or a URL through yt-dlp (see the risks section).
  2. **Separate** vocals from the background with Demucs (htdemucs).
  3. **Transcribe and find speakers.** The user can fix speakers: split a line, insert lines, set speakers in bulk.
  4. **Extract a clone per speaker** (`speaker_clone.py`):
     - the longest clean passage per speaker, 5–15 s (8 s ideal)
     - skip slices under 1.5 s, and avoid anything within 0.3 s of another speaker
     - pool short turns of 0.8 s or more
     - choose "Consistent" (one reference per speaker) or "Per line" (lines of 3 s or more use their own reference)
  5. **Cast board:** auto-clone each speaker, or drag a saved or designed voice onto them.
  6. **Translate** (D2) and check the fit (D3).
  7. **Voice** each line, then **fit** it (D5).
  8. **Mix** over a dialogue-free background bed.
  9. **QC:** a second speech-to-text pass compares what was asked with what was heard and flags lines without overwriting them (`dub_qc.py`).
  10. **Export** (D7).
- **In the editor:** we have Demucs, transcription with speaker ids (Scribe), the Sound workspace and a renderer, so most of this is wiring. Two ways in:
  - **Black box first:** send a clip to VoiceStudio's `/dub/*` or voxwell's `/api/dubbing/jobs` (MP4 + SRT back) and import the result.
  - **Native later:** run each step ourselves so dub lines land as editable clips on tracks.
- **Done when:** a 30-second clip with two speakers is dubbed into Hindi with each speaker's voice kept, the background music intact, and the dub lines editable on the timeline.

#### D5. Fitting a line into its time slot (M)
- **Seen in:** VoiceStudio `backend/services/fit_planner.py`, `fitted_subtitles.py` (pure functions, says clean-room), voxwell `dubbing/fitting.py`, `stories/subtitles.py`, hildegard `audio.py fit`.
- **Strategies:**
  - **concise** (VoiceStudio's default): never squeeze the audio; shorten the text instead.
  - **smart fit:**
    1. Use any silence after the line first.
    2. Speed up the audio only, up to about 1.2×.
    3. Beyond that, share the stretch between the audio speeding up and the video slowing down, each by the square root of the need.
    4. Trim whatever still overflows.

    Subtitles are moved to match.
  - **voxwell:** speed up to 1.5×, then spill into the gap before the next line, then push the next line later rather than cutting words.
  - **hildegard:** speed up to 1.35×, then cut with a 10 ms fade.
- **In the editor:** a per-project or per-shot fit strategy. For AI video the video side is regenerable, so "re-film the shot at the voice's length" is a fourth strategy none of these tools have. That ties into track 25 stage 4.

#### D6. Re-dub only what changed (S)
- **Seen in:** VoiceStudio `backend/services/incremental.py` (a hash per segment over text, language, voice, instruction, speed and direction).
- **In the editor:** the same per-line cache as C7.

#### D7. Exports (S)
- **Seen in:** VoiceStudio `docs/dubbing/export.md`.
- **How it works:**
  - **MP4 with several audio tracks:** the dub is the default track and the original is kept; the background level runs 0–4× with a limiter.
  - **Per-speaker stems**, plus SRT, VTT and ASS. The karaoke ASS uses word timings when they still match the text (`karaoke_ass.py`).
  - **Burned-in subtitles,** re-timed to the fitted timeline.
- **In the editor:** multi-language audio tracks are track 24 stage 4 ("several languages per project"). The export side needs the Export workspace to write several audio streams.

#### D8. Speaker diarization on the CPU (S–M)
- **Seen in:** voxwell `transcription/diarization.py` (sherpa-onnx pyannote segmentation-3.0 + 3D-Speaker CAM++, about 35 MB, SHA-pinned, CPU, up to 20 speakers; known to merge two different voices sometimes), VoiceStudio (WhisperX, pyannote 3.1 with a gated token, FunASR).
- **In the editor:** Scribe v3 already returns speaker ids from the cloud. A local CPU option fits the local-first tier.

### E. Word-timed captions (priority 4)

#### E1. Turn on Edge word boundaries (S, quick win)
- **Seen in:** our own `electron/edge-tts.js:110`. The open-source `edge-tts` tools these clients follow support word-boundary events on the same websocket.
- **How it works:** with `wordBoundaryEnabled: "true"`, the service sends a `WordBoundary` metadata message per word, with offset and duration, alongside the audio.
- **In the editor:** parse the metadata messages into `SubtitleWordTiming[]` and save them with the voice clip, so captions for Edge narration need no transcription. Azure can do the same over its websocket or SDK, but not over the REST call we use.
- **To check:** that the current token and endpoint still send boundaries; the unofficial service can change without notice.
- **Done when:** an Edge line comes back with a word list whose times land within a frame of the audio.

#### E2. Local Whisper word timestamps (S)
- **Seen in:** hildegard `voice-engine/hildegard_voice/backends/whisper.py` (Apache).
- **How it works:**
  - The call: `transcribe(…, word_timestamps=True, vad_filter=True, beam_size=5)`, with a probability per word.
  - Audio is decoded first, because a PyAV update broke faster-whisper's own decoding.
  - A warm-up on load catches a missing cuBLAS and falls back to CPU int8.
  - **Bug to fix if copied:** the fallback only matches Linux `.so` errors, so add the Windows `cublas64_*.dll` names. On this PC, use int8 from the start (section 4).
- **In the editor:** a local option next to Gemini and Scribe in `transcriptionService.ts`, run by the local engine (A3).

#### E3. Align a known script to audio (S, high value)
- **Seen in:** voxwell `transcription/alignment.py` (MIT, pure Python, easy to port to TypeScript).
- **How it works:**
  - Whisper's word times are matched to the script's words with `difflib.SequenceMatcher` on normalised words.
  - Unmatched runs are spread in proportion to word length.
  - Cues are built with defaults of 42 characters, 6 s, and a break at a 1 s gap.
- **In the editor:** we usually **know** the text, because we wrote the script. Align our script to any engine's audio (Gemini, ElevenLabs, MiniMax, local) through our existing transcription, and captions show the script's exact words and spelling, not Whisper's guesses. It works in any language Whisper hears, including Gujarati.

#### E4. Fallback timing without speech-to-text (S)
- **Seen in:** remotion-voiceover `src/wav.js` (`analyzeSpeech`), `src/timing.js` (`wordTimings`).
- **How it works:**
  1. Find speech by RMS energy over 10 ms windows (threshold 0.02, about −34 dBFS). A quiet run of 120 ms or more counts as a pause.
  2. Spread the words over the speech by syllable weight, adding weight after punctuation.
  3. Snap word edges to the detected pauses.
- **Limits:**
  - The syllable counter knows only Latin vowels, so every Devanagari or Gujarati word counts as one syllable.
  - The danda `।` isn't treated as punctuation.
  - Timings drift on long lines; the README admits this.
- **In the editor:** a last resort when no word timings and no transcription are available. Add Indic vowel-sign counting before use.

#### E5. Snap caption starts to the voice onset (S)
- **Seen in:** VoiceStudio `backend/services/onset_align.py`.
- **How it works:** moves each segment start forward to the first sustained voiced sound in the Demucs vocals track. A 70–400 Hz voicing gate skips breaths and rustles.
- **In the editor:** tightens caption starts after transcription.

#### E6. Caption export formats (S)
- **Seen in:** remotion-voiceover `src/exporters.js`, multi-speaker-tts `exports.py`, VoiceStudio `karaoke_ass.py`, voxwell (VTT with `<v Speaker N>`).
- **Formats and rules worth copying:**

| Format or rule | Detail | Source |
| --- | --- | --- |
| Balanced cue splitter | No one-word orphan cues; splits after punctuation once a cue is half full | remotion-voiceover |
| Speaker-labelled cues | `Speaker:` on each turn's first SRT cue; `<v Speaker>` on every VTT cue; 84-character cues, short sentences glued together | multi-speaker-tts |
| Karaoke ASS | Built from word timings | VoiceStudio |
| `@remotion/captions` JSON | `Caption[]` items with `text, startMs, endMs, timestampMs` | remotion-voiceover |
| HyperFrames `audio_request.json` | Per-line audio and words | remotion-voiceover |
| Timing manifest | Frame-exact: lines, scenes, `durationInFrames` sized from the audio | remotion-voiceover |

- **In the editor:** extra export targets from our subtitles, and an MCP tool that returns the manifest so outside agents can build on our voice tracks.

#### E7. Move subtitles after a fit (S)
- **Seen in:** VoiceStudio `fitted_subtitles.py`.
- **In the editor:** when D5 speeds up or moves a line, its words move with it.

### F. Long text and pronunciation (supports all four priorities)

#### F1. Long-text chunker that knows Indic punctuation (S)
- **Seen in:** VoiceStudio `backend/services/chunked_tts.py` (AGPL; MIT original is jamiepine/voicebox), voxwell `audiobook/chunking.py` (MIT).
- **How it works:**
  - **VoiceStudio:** splits at sentence ends up to 800 characters, with these rules:
    - guards for abbreviations
    - a smaller limit for dense CJK text
    - splits on the Devanagari danda (`।`, `॥`) and Arabic enders
    - never splits inside `[...]` tags
    - joins chunks with a 50 ms crossfade

    It keeps ZWJ and ZWNJ in Indic scripts (docs claim).
  - **voxwell:**
    - pieces of 250 characters or less
    - paragraphs under 40 characters merge into the next, because Chatterbox loops on title-like phrases
    - pauses of 0.25 s between sentences and 0.7 s between paragraphs
- **In the editor:** one chunker in front of every engine. Edge and Azure Hindi narration benefits too.

#### F2. Pronunciation dictionary for every engine (S)
- **Seen in:** voxwell `pronunciation/store.py`, VoiceStudio `backend/api/routers/pronunciation.py`.
- **How it works:**
  - Entries are word → respelling, scoped from narrow to wide: voice + language, voice, language, global. The narrowest match wins.
  - Matching is literal, case-insensitive and whole-word, done in one pass where the longest match wins.
  - It runs after number normalisation and before chunking.
  - voxwell also passes the same words to Whisper as "hotwords", so transcription spells names the user's way.
- **In the editor:** a project-level dictionary (character and place names, Sanskrit or Ayurveda terms) applied before every voice call and given to transcription.

#### F3. Pauses with room tone (S)
- **Seen in:** VoiceStudio (silence for `[pause]`, optionally filled with noise shaped from the take itself).
- **In the editor:** pause silence that doesn't sound like a dropout.

#### F4. Audiobook-style long form (M, separate-app candidate)
- **Seen in:** voxwell `audiobook/*`, VoiceStudio `/audiobook*`, `longform_render.py`.
- **How it works:**
  - **Import:** EPUB, DOCX, PDF, TXT and Markdown with chapter detection. voxwell uses only standard-library parsers because the popular EPUB libraries are AGPL.
  - **Rendering:** per-chapter preview, and renders that resume after a stop.
  - **Output:** M4B with chapters, plus ACX and podcast loudness presets.
  - **voxwell "tone memory":** a small LLM rates each paragraph's energy and pace from its neighbours, and the result is smoothed into engine settings.
- **In the editor:** mostly out of scope. A script import from DOCX or PDF into ScriptFlow is the useful piece.

#### F5. An LLM that picks a category, not a number (S)
- **Seen in:** voxwell `tools/direction.py`, `audiobook/tone.py`.
- **How it works:**
  - A note like "angrier, faster" is turned by a small LLM into energy (low / medium / high) and pace (slow / normal / fast).
  - A fixed table turns those into engine settings.
  - Regexes for "fast", "slow" and "whisper" override the model.
  - Smoothing allows small steps unless the next paragraph confirms a big shift.
- **In the editor:** "direct this line" on the Voice page and in the Studio Agent, using our text provider.

### G. Streaming and live features

| ID | Feature | Seen in | In the editor | Size |
| --- | --- | --- | --- | --- |
| G1 | Streaming preview ("play while it renders") | soundbox `/api/speak/stream` (SSE: `start`, base64 PCM `audio`, `done` with time-to-first-audio; `409 busy` instead of queueing; hang up = cancel); VoiceStudio `/ws/tts` (binary PCM, then `{ttfa_ms, rtf}`) and SSE on `/v1/audio/speech` | Voice page preview. Streaming loads a second model copy (twice the VRAM), so it suits a remote server more than this PC. | M |
| G2 | Live dictation and transcription | voxwell (global hotkey, overlay, paste-in-place), VoiceStudio (Sherpa-ONNX streaming, echo cancellation) | Not for the editor. Separate-app feature. | — |
| G3 | Voice agents and phone calls | voxwell (Qwen 1.5B, cut-in, sentence-streamed replies), VoiceStudio (Twilio), hildegard Talk | Not for the editor. Separate-app feature. | — |

### H. Agents and MCP

Patterns worth copying into our MCP server:
- **Progress for long voice tools:**
  - soundbox sends progress at most once a second plus a 5-second heartbeat during model loads, so client timeouts don't fire.
  - hildegard offers `wait` with progress notifications, and `include_audio` returns up to three audio blocks.
- **Attribution:** record the calling agent's name, from `clientInfo`, on each job (soundbox, hildegard ledger).
- **Licence acceptance is user-only:** an agent may not accept a model licence (hildegard).
- **Per-agent voice bindings:** each agent client gets its own default voice (VoiceStudio `/api/mcp/bindings`).
- **Cloning is never started by an agent** (hildegard `clone_voice` only explains how).

New MCP tools this report implies:

| Tool | What it does |
| --- | --- |
| `voice_character_set` | Bind a locked voice to a character |
| `voice_lock_take` | Lock a take as the character's voice (B3) |
| `voice_check_drift` | Score lines against the character's voice (B4) |
| `scriptflow_dialogue_split` | Split a scene into speaker-cast lines (C1) |
| `voice_render_scene` | Voice a scene onto per-character tracks (C5) |
| `voice_translate_lines` | Translate lines with a fit check (D2, D3) |
| `voice_align_script` | Align a known script to audio (E3) |
| `voice_pronunciation_*` | Manage the pronunciation dictionary (F2) |

### I. Sound and music extras (lower priority)

| Feature | Seen in | Note |
| --- | --- | --- |
| Sound effects from text | voxwell and soundbox (Stable Audio Open, conditional licence), VoiceStudio (MOSS-SoundEffect v2, Apache, 10.5 GB) | Too heavy for this PC; the editor's `sound_generate_sfx` already uses cloud providers |
| Music with lyrics, extend, repaint | soundbox, voxwell (ACE-Step 1.5, MIT, 13 GB measured) | Remote GPU only |
| Procedural SFX and beds | hildegard `skills/hildegard-music/scripts/sfx.py`, `soundscape.py` (AGPL: ideas only) | 25+ recipes (whoosh, riser, impact) without any model; could be rewritten for the Sound workspace |
| Voice clean-up chain | hildegard `tools/voice_clean.py` (AGPL: copy the parameters, not the code) | High-pass at 80 Hz, hum notches, declick, two denoise passes, gate, compressor, two-pass loudnorm; a "Clean voice" insert preset |
| Objective audio checks | hildegard `evals/creative/score_audio.py` (AGPL: reimplement) | LUFS and true peak, hum in pauses, rumble, ducking depth; regression tests for our mixdown |
| Ducking from the voice level | hildegard `tools/export_film.py` | Envelope starts 50 ms before a word and releases over 300 ms; compare with our `sound_studio_duck_music` |

### J. A separate voice app (the "Both" answer)

What only makes sense outside the editor:
- Dictation with a global hotkey.
- Voice agents and phone calls.
- Live speech translation.
- An audiobook studio.
- Watch-folder batch dubbing.
- Phone apps.

These are where voxwell and VoiceStudio spend most of their code.

Options:

| Option | Good | Bad |
| --- | --- | --- |
| 1. **One voice engine service** (A3) shared by the editor and a later standalone UI | One install and one model store; the editor gets the features first; the separate app is a UI over the same API | The service has to be designed for two clients from the start |
| 2. **Fork voxwell** as the separate app | MIT, commercial-safe models only, Windows-hardened, OpenAI API, about 773 tests | Single maintainer, v0.1.0, an install of about 11 GB, needs Pascal fixes (section 4), Chatterbox retired upstream |
| 3. Build on hildegard's Apache `voice-engine/` plus soundbox's MIT audio.cpp runtime | Light, clean licences, native engine option | Most new code to write |
| 4. Recommend VoiceStudio to users and integrate with it | No work; the most features | AGPL; non-commercial default weights; its MCP and commercial licence are paid |

Recommendation: **option 1**, designed so voxwell could be the first engine behind it. For a separate app later, start from option 2 and swap its engine layer for ours.

## 6. Servers the editor could call

| Server | Address | Speech | Voices | Clone | Dub | Auth / access | Best for |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VoiceStudio | `127.0.0.1:3900` (Docker `ghcr.io/debpalash/voicestudio:stable`) | `POST /v1/audio/speech` (OpenAI + `language`, `seed`, `instructions`, SSE), `POST /generate`, `WS /ws/tts` | `GET /v1/audio/voices`, `/profiles` | `POST /profiles` + `/profiles/{id}/lock` | `/dub/*` | None on loopback; `Bearer OMNIVOICE_API_KEY` remotely; Docker lacks the GGUF binary | Most features; personal tier (OmniVoice) or Apache engines on a big GPU |
| voxwell | `127.0.0.1:8765` | `POST /v1/audio/speech` (no streaming, 4,096 chars, `language` extension) | `GET /api/voices` | `POST /api/voice_cloning/voices` | `/api/dubbing/jobs` | None; Host must be localhost; CORS excludes our renderer (call from main) | Commercial-safe server |
| Mirli (soundbox) | `127.0.0.1:17494` | `POST /api/render` (holds open, returns WAV), `/api/speak` (job), `/api/speak/stream` | `/api/voices` | `/api/voices/upload` | No | `X-Soundbox: 1` header; optional `MIRLI_API_TOKEN` | Many models; remote Mirli on a bigger GPU |
| audio.cpp server | random loopback port | `POST /v1/audio/speech` (SSE PCM), `POST /v1/tasks/run` | per model | `task: "clon"` | No | Loopback | A native local engine with no Python |
| hildegard | `127.0.0.1:7341` | `POST /api/voice/speak` (async job) | `/api/voice/voices` | Only with live consent | `/api/voice/dub` | `x-hildegard: 1` header | Consent-checked cloning |

## 7. Suggested build order

Each stage is usable on its own.

| Stage | Contents | Size | Links |
| --- | --- | --- | --- |
| 0. Quick wins, no new engine | E1 Edge word boundaries; F2 pronunciation dictionary; F1 chunker with danda; C2 directive parser; C7 per-line cache and takes; E3 script alignment (with our transcription) | S each | — |
| 1. The engine slot | A1 capability manifest; A2 custom voice server (OpenAI + template, test against voxwell and VoiceStudio); A4 catalogue with commercial labels; A6 error hints | M | Track 24 stage 2 |
| 2. Character voices | B1 profiles from clips; B2 intake with Demucs; B3 lock a take; B5 consent card; B4 drift check; B8 compare | M–L | Track 14 stages 1 and 3, track 25 stage 2 |
| 3. Local engine | A3 sidecar with Kokoro (CPU), then Chatterbox, then OmniVoice GGUF (personal tier); A5 setup choice; E2 local Whisper int8 | L | Track 14 stage 2 |
| 4. Dialogue | C1 dialogue split and auto-cast; C3 tag map; C4 sliders; C5 per-character tracks; C6 checks first | M | Track 25 stages 4 and 5 |
| 5. Translation | D1 language choice; D2 translate to fit; D3 fit badges; B9 Gujarati via voice conversion (test) | M | Track 24 stages 1 and 3 |
| 6. Dubbing | D4 pipeline (black box first, native later); D5 fit strategies incl. re-film; D6 incremental; D7 exports; D8 diarization; E5, E7 | L | Track 24 stages 4 and 5 |
| 7. Extras | G1 streaming preview; B6 voice design; B7 export format; E6 caption exports; H MCP tools; I extras | S–M each | — |

## 8. Risks and things not to copy

- **Freeelevenlabs:**
  - It has no app code and no licence.
  - Its "live preview" only animates bars, and its visitor and download counts are hard-coded and random-walked.
  - The app is a closed binary.
  - Don't download it, and never use the "ElevenLabs" name.
- **Miragea (the two RTY2345RR repos):**
  - A paid single vendor.
  - Clone samples must be hosted at a public URL, which is a privacy problem.
  - The clients fake a browser user agent to get past Cloudflare.
  - Tests only use a mock, so the live API is unverified.
  - The two repos disagree about the tag format.
  - Port the techniques, not the dependency.
- **Harvesting voices:**
  - VoiceStudio searches and downloads YouTube clips through yt-dlp to make voices, and scrapes Google thumbnails for portraits.
  - That conflicts with platform terms and with consent.
  - Leave it out.
- **Free translation scraping:** "Google free" and MyMemory through `deep_translator` are unofficial. Use the text provider we already have.
- **AGPL code:** VoiceStudio, and hildegard outside `voice-engine/` and `packages/presets/`. Call these over HTTP, or copy ideas.
- **Non-commercial weights in the commercial tier:**
  - VoiceStudio flags every model registry entry `commercial_use: false` until reviewed. Treat the same way any model we haven't reviewed.
  - HTDemucs weights are contested (section 3.2).
- **Chatterbox is retired upstream** (voxwell docs, August 2026). Pin its version, and plan for no upstream fixes.
- **Watermarks:** Chatterbox output is always watermarked (Perth). Fine for honesty, but say so in the UI.
- **Churn:** all four studios change daily. Pin exact versions of anything we call, and re-check the API at each upgrade.
- **Security of local servers:** voxwell and VoiceStudio accept any local process with no auth on localhost, and voxwell's CORS deliberately admits its public website. Bind to loopback only, and use a token when reaching a server on another machine.

## 9. To check before building

1. Measure on this PC:
   - Kokoro on the CPU
   - Chatterbox Turbo and Chatterbox Multilingual on the 1050 Ti and on the CPU
   - OmniVoice GGUF Q4_K_M on the CPU and on Vulkan
   - faster-whisper small and medium on int8

   Record seconds of audio per second, and whether each runs at all.
2. Edge word boundaries with the current token: do the `WordBoundary` messages arrive, and are the offsets accurate?
3. Gujarati:
   - list the Edge and Azure `gu-IN` voices in our voice picker
   - listen to one line on each
   - compare with OmniVoice (personal tier)
   - test one Edge Gujarati line through MeanVC2 or Seed-VC conversion into a character voice
4. The audio.cpp licence, before bundling any binary.
5. The HTDemucs weight licence, before running it locally.
6. AudioSeal's licence, if we watermark with it instead of Perth.
7. voxwell and VoiceStudio: call each from Electron main with a saved voice and `language=hi`, and check the WAV comes back.
8. Whether Gemini and ElevenLabs speak Gujarati acceptably (track 24 "To check").

## 10. Open questions for the user

1. **First local engine:** Kokoro (fast, Hindi, no cloning), or go straight to a cloning engine on the CPU (slow), or skip local and use a self-hosted GPU server first?
2. **Where voices live:** in each project (moves with the project), or in a shared library that projects reference? Track 14 left this open; B7 suggests in the project with export to a library.
3. **Consent strength:** a three-answer card is enough, or a live consent read (hildegard style) for any real person's voice?
4. **Personal tier mechanics:** a per-model label and warning only, or a separate build or app setting that unlocks non-commercial models?
5. **Separate app:** build it later on the shared engine service (recommended), fork voxwell, or not at all?
6. **Self-hosted GPU:** is there a machine or a rented GPU in mind, so stage 1 can be tested against it?

**Answers and results (2026-11-27).**

- **Route (1):** a native engine inside the editor, the `sherpa-onnx-node` package (Apache-2.0), with no Python and nothing cloned. Kokoro first, English and Hindi. Built as A3 in 3.2.114.
- **Where the models live:** a folder you choose, suggested as `D:\ai-video-voice-models` (D: has about 66 GB free, C: about 4 GB).
- **F4:** only the script import (DOCX, PDF, EPUB) into ScriptFlow and the Voice page. The audiobook tools stay out.
- **Hindi voice:** after hearing samples you chose Kokoro's Hindi voices (slower, two female and two male) over Piper's (faster, three voices).
- **Version pin:** sherpa-onnx 2.x removed espeak-ng, so Hindi gave silence or an error; 1.12.40 works. Pinned in `package.json`.
- **Electron:** the library's default of handing back samples as an external buffer fails inside Electron ("External buffers are not allowed"); the worker asks for a copy (`enableExternalBuffer: false`).
- **Speed on this PC (CPU only, 2 threads best, GPU not used):** Kokoro English about 2.2 seconds of work for each second of speech, Kokoro Hindi about 2.0 to 2.5, Piper Hindi about 0.5 to 0.6. Memory about 300 to 450 MB for one Kokoro language. So local voices suit short lines, samples and drafts, not a long batch.
- **B4 and D8 (3.2.115):** two files from the official releases, 36 MB (pyannote segmentation 3.0, MIT; WeSpeaker CAM++ trained on VoxCeleb, CC-BY-4.0, so it asks for credit). The fingerprint has 512 numbers. Measured with 6 Kokoro voices, 3 lines each: 17 of 18 pairs of one voice scored 0.90 or more (lowest 0.86); of 135 pairs of different voices 88 scored under 0.80, 46 between 0.80 and 0.90 (the same kind of voice, two men or two women) and 1 scored 0.91. Hildegard's 0.75 for "the same speaker" would call most of these different voices the same, so the bands here are 0.90 and 0.80. Under 1.5 s of speech the same voice scored as low as 0.57, so shorter clips are not judged. Diarization runs at about a fifth of the recording's length on this PC (a 27 s recording in 3 to 5 s); the turn edges matched the truth within about 0.1 s; with the speaker count given, a woman and a man and also two similar men were separated perfectly, but the automatic count at the default threshold (0.5) found one speaker in both (threshold 0.2 found them, and kept one voice as one; 0.15 split a voice in three). The test voices are synthetic and from one model, which sound more alike than people do, so the default was kept and real recordings are still to be tried. The int8 segmentation model did worse than the full one (one speaker where the full one found turns), so the full one is used.
- **E2 (3.2.116):** Whisper base multilingual from the official ASR release: 208 MB (`sherpa-onnx-whisper-base.tar.bz2`), of which the int8 files (about 160 MB) are kept; GitHub lists no digest, so the SHA-256 is the one measured on 2026-11-27. English is read exactly ("The morning train leaves the station at 6 and nobody ever seems to be late."), at about 0.2 to 0.3 seconds of work for each second of speech and about 260 MB of memory. Hindi is poor: a Kokoro Hindi sentence came out in Latin letters with wrong words; the small (609 MB) and turbo (537 MB) models would be the next step and need the user's OK to download. This sherpa-onnx build returns no per-word times for Whisper (`timestamps` is empty), so each stretch of speech (at most 28 s, cut at pauses) is read and its words are placed on the detected speech, the placing a script already gets (`estimateFromRuns`). Measured against an Edge clip with real word times (19 s, 60 words): start error mean 0.15 s, median 0.11 s, 90th percentile 0.29 s, worst 0.41 s. Whisper can skip a sentence that repeats the one before, which shifts the words after it. The answer store keeps a transcript by audio and provider, so a wrong transcript is reused until the store is cleared (the stored answers of the test profile were cleared after an escaping slip in the worker produced "leave the tation").
- **D8 on real recordings (3.2.121):** the four official sherpa-onnx test recordings (one in Chinese with four speakers, three in English with two) were tried with the default threshold of 0.5 and the speaker count left out: the number of speakers was right on all four, so the default stays. Asking for a count can still come back with fewer speakers (on one real two-person recording it returned one), so when fewer are found than asked for the thresholds 0.5, 0.45, 0.4, 0.35, 0.3 and 0.25 are tried in turn and the result with the most speakers that is not more than asked for is kept; `voice_diarize` says how many were asked for and how many were found.
- **B4 locked reference (3.2.122):** the reference is the fingerprint of one clip (3 s of speech or more, 512 numbers kept to four places, about 4 KB in the project), never the clip. A new line is compared with it by the bands of the drift check (0.90 and 0.80); only "different" (under 0.80) stops a run, because the middle band cannot be told from a voice of the same kind. Measured with Kokoro voices: another line of the reference voice 0.91 and 0.96, two other voices 0.65 and 0.72, and a line made by another voice after the character's voice was changed 0.65 (stopped). The stop is "the line is in the Media Bin and not on the Timeline, and the result says needsYou", which an agent can act on; the editor has no run that dubs lines by itself, so there is no queue to park.
- **E2 follow-up (3.2.121):** the small (639 MB, SHA-256 486a46af…) and turbo (564 MB, SHA-256 b11acbbc…) models were downloaded from the same official release and read on this PC (2 threads, int8), with Kokoro and Piper Hindi voices, Edge Hindi voices (natural), Edge English voices and one Edge Gujarati voice reading known sentences. Findings. (1) **sherpa-onnx-node 1.12.40 loses letters:** Whisper writes a Devanagari letter in two or three tokens, and that build drops the pieces that are not a whole letter by themselves, so Hindi came out with about half its letters missing ("आज सुबह मौसम बहुत सुंदर है" as "सह मोसम हत सन्र है"), even for small. Version 2.0.3 keeps them. (2) **The default limit of 6 tokens for each second of speech cuts a Hindi sentence after its first words** (2.x logs that it stopped at the token limit); with 30 the whole sentence is written. (3) So the transcription reads on 2.0.3, installed beside 1.12.40 under the name `sherpa-onnx-node-asr` (the voices and the speaker models stay on 1.12.40, which they were checked with; each runs in its own process; 23 MB more on Windows). (4) Results with that setting, character error rate against the text the voice was given (0 is exact): **small:** English 0.00 to 0.05; Hindi 0.09 to 0.25 for Edge voices (mean 0.18) and 0.13 to 0.23 for Kokoro and Piper voices, in Devanagari, with wrong words here and there ("मौसम" as "मोसम", "बाज़ार" as "भाजार"); Gujarati came out in Devanagari letters ("आजे सवारे हवामान कुब सरस चे"), not in Gujarati ones; about as long as the recording to read (x0.9 for English, x1.5 to 2.9 for Hindi on short clips, x0.6 for 16 s of English), about 1 GB of memory. **turbo:** English 0.00 to 0.05 (x1.2 to 2.2); Hindi repeated one syllable until the token limit ran out on every clip ("पुपुपुपु…"), so it is not usable for Hindi in this build; about 3 GB of memory and 28 s to load. **base:** English 0.02, Hindi in Urdu or Latin letters (CER about 1.1), also on 2.x. (5) The language can be chosen, which does not change small's Hindi (it detected Hindi correctly) but is needed when a recording starts with a name or a number. The test voices are synthetic; no real Hindi speech was available, so a real speaker is likely to do worse.
- **OCR for scanned PDFs (3.2.123, follow-up to F4):** tesseract.js 7.0.0 (Apache-2.0; its core is WebAssembly, 44 MB in node_modules) with the tessdata_fast files of English (4.1 MB), Hindi (1.1 MB) and Gujarati (1.4 MB), pinned to commit 87416418 of github.com/tesseract-ocr/tessdata_fast; the `best` files would be larger and slower and were not tried. On three clean synthetic pages (Chromium canvas text at 200 dpi: Georgia for English, Nirmala UI for Hindi and Gujarati) read in plain Node: character error rate 0.00 (English), 0.00 (Hindi), 0.02 (Gujarati, one "ન" read as "ન।"), 0.5 to 0.8 s a page, 95 to 114 MB of memory, and the three languages read together gave the same text and 0.5 to 0.8 s a page, so the page needs no language choice. Windows.Media.Ocr (no download) was not used because it is Windows only and its Hindi pack is an optional Windows feature. Real scans are untried.
- **F4 (3.2.117):** script import only. A DOCX is read with mammoth (headings kept), a PDF with pdf.js as positioned lines that are reflowed into paragraphs (line gaps below the usual gap join, a gap of 1.45 times the usual or an indented line after a sentence end starts a paragraph; a first or last line that repeats on a third of the pages is a running header; a line larger than the body text is a heading), an EPUB as a ZIP with its own small reader (no library: the popular ones are AGPL) through the platform's deflate. Chapters come from headings (the highest level that repeats), else from lines like "Chapter 3". A book of more than 4,000 words asks which chapters to load. Tested with one generated book in the three formats (all three gave the same 6 chapters and the same text); real books, two-column PDFs and scans are untried.
- Still open: 2 (where voices live), 3 (consent strength), 4 (personal tier), 5 (separate app), 6 (GPU).

## Appendix: notes per source

### A.1 VoiceStudio (debpalash/VoiceStudio)

- **What:** "the free, open-source ElevenLabs alternative" (site). Formerly OmniVoice Studio, so env vars still say `OMNIVOICE_*`.
- **Shape:** Electron + React UI, a FastAPI backend on `:3900` with 45 routers and an MCP server at `/mcp`, engine sidecars in their own environments, a Rust helper for global hotkeys, Docker images, and Android and iOS apps (preview).
- **Engines:** about 20, all local.
  - Default: OmniVoice, 646 languages, CC-BY-NC.
  - Also: OmniVoice GGUF, VoxCPM2, CosyVoice3 (+GGUF), IndexTTS 2.5, MOSS-TTS Nano and v1.5, dots.tts (+GGUF via audio.cpp), Breeze-TTS-2, Confucius4, Ming-TTS, PocketTTS, Supertonic 3, KittenTTS, GPT-SoVITS (external server), Sherpa-ONNX (Piper, VITS, Kokoro …), MLX on Mac, Qwen3-TTS.
  - One engine stays loaded at a time. Load and generate have separate time budgets. There is no silent CPU fallback: a CPU route is reported in headers.
- **Features:**
  - clone (with best-window reference selection and a prompt cache on disk)
  - lock a take
  - design from a description (a keyword mapper; 1,126 archetypes)
  - emotion: IndexTTS graded vectors, CosyVoice and VoxCPM instructions, OmniVoice's 13 inline sound tags
  - pauses with room tone, `[[respell]]`, a director that turns natural-language direction into tokens, prosody mirroring from the source line
  - speech-to-text: WhisperX, faster-whisper, Parakeet, SenseVoice, Moonshine, Sherpa streaming, OpenAI-compatible ASR; plus diarization, onset snapping and echo cancellation
  - voice conversion (CosyVoice VC, RVC)
  - the full dubbing pipeline (D4), Stories and Audiobook, a workflows canvas, a batch queue (kept in memory), watch folders
  - SFX (MOSS-SoundEffect)
  - AudioSeal watermark, voice gallery, `.ovsvoice` personas, marketplace, LAN sharing with a PIN, and a Twilio call agent
- **API:**
  - OpenAI-compatible: `/v1/audio/speech`, `/v1/audio/transcriptions`, `/v1/audio/translations`, `/v1/models`, `/v1/audio/voices`
  - native: `/generate` (multipart, many controls, WAV with `X-Audio-Id` and `X-Seed`), `/ws/tts`, `/profiles*`, `/convert`, `/dub/*`, `/audiobook*`, `/pronunciation*`, `/engines/tts`
  - MCP tools: generate_speech, clone_voice, describe_voice, design_voice, transcribe, list_voices, and others; per-agent voice bindings
  - a CLI with about 170 commands
- **Site extras:** a gallery of 50 voices, filtered by language and use; a library of 27 models with licence-review badges; pricing:

| Plan | Price | Includes |
| --- | --- | --- |
| Pro | $99/yr launch ($199 list) | Commercial licence, 3 devices, MCP |
| Lifetime | $199 launch ($499 list) | Same as Pro, one-time |
| Cloud | — | Early access; promises "change the base URL and the key" ElevenLabs compatibility (not verified) |

- **On this PC:** cu126 is chosen for Pascal; OmniVoice PyTorch needs 6 GB; GGUF Q4 is about 659 MB on the CPU; Faster-Whisper steps down fp16 → int8.
- **Take:** voice lock, fit planner, duration prediction, speaker-clone rules, incremental re-dub, QC, onset snapping, the licence registry, and engine memory hygiene, as ideas. Call it as a server.

### A.2 soundbox / Mirli (HamSanders/soundbox)

- **What:** "the free, open-source, local alternative to ElevenLabs and Suno". It covers sound effects, music, songs, speech, cloning, voice conversion and stems.
- **Shape:** one Node 22 + Fastify process on `:17494` serves the UI, `/api/*`, MCP and `/files/*`. A Tauri shell only opens a webview. Inference runs entirely in the native **audio.cpp** binaries (CUDA, HIP, Metal, Vulkan, CPU), with no Python. Every slow call is a job with SSE progress and an ETA. Data lives in SQLite under `~/.mirli/`.
- **Models:** 66 in the catalogue, of which only 9 are verified (on one RTX 5080). The light ones (0.4–3.5 GB) are listed in section 4.
- **Features:**
  - speak (1–200 lines, a voice and a model per line, one seed, gap, loudness)
  - Voice Lab (B1, B7, B8; auto-transcribed references with Qwen3-ASR, which gives no word times)
  - delivery controls per model family (C3)
  - auto-cast from screenplay or prose (C1)
  - streaming (G1)
  - voice conversion (B9)
  - SFX and music with lyrics, extend, cover and repaint; a fix that retries Stable Audio when it clips
  - stems
  - non-destructive edits (trim, normalise, pitch, stretch) and BS.1770 loudness written in TypeScript
  - Studio: lanes, clips, crossfades, mic recording, MIDI piano roll, 8 effect devices (heard on playback only; exports are mixed dry), and a natural-language command bar that returns a checked action plan
  - 24 MCP tools with heartbeats; profiles
- **API:** `/api/render` (one call returns a WAV), `/api/speak`, `/api/speak/stream`, `/api/voices*`, `/api/transcribe`, `/api/convert`, `/api/models*`, `/api/health` (GPU and VRAM free), and custom endpoints (A2).
- **On this PC:** its installer may pick a CUDA 13 build, which won't run on Pascal; force a 12.x binary or Vulkan. Setup won't suggest local mode below 6 GB.
- **Take (MIT code):** the catalogue format, endpoint templates, voice profile rules, script parser, delivery-parameter table, the audio.cpp runtime and installer, the failure cards, and the MCP heartbeat.

### A.3 voxwell (Troy2727/voxwell)

- **What:** a local voice studio on `127.0.0.1:8765`, shared by an Electron app, a CLI, an MCP server, an agent skill and an OpenAI-compatible API.
- **Licence policy:** every model's code and weights must allow commercial use, with Stable Audio the one exception. A test fails the build if a GPL, AGPL or non-commercial package gets installed.
- **Engines:**

| Model | Used for |
| --- | --- |
| Chatterbox Multilingual V3 (and Turbo) | Cloning and speech; Turbo for English cue tags |
| Parler-TTS Mini | Voice design, gallery, remix |
| faster-whisper | Speech-to-text |
| sherpa-onnx | Speaker labels |
| M2M100 | Translation |
| Qwen2.5-1.5B | Direction, clean-up, agents, tone, lyrics |
| HTDemucs | Voice isolation, music stems |
| Stable Audio Open | Sound effects |
| ACE-Step 1.5 | Music (its own environment) |

- **Speech languages:** 22, including hi and de; no gu, and no ja (its dependency is GPL).
- **Features:**
  - clone with a consent card (B5)
  - pause and cue tags
  - design, remix, and a 40-preset gallery
  - collections
  - a pronunciation dictionary that is also fed to Whisper (F2)
  - Stories from `Speaker:` scripts, including speaking an SRT on time
  - Audiobook (F4)
  - dubbing, batch dubbing and a watch folder
  - translation of text, files, and live
  - dictation with a global hotkey
  - transcription with speaker labels, script alignment (E3) and clean-up
  - voice conversion and isolation, AI direction (F5), fit to length
  - effects (speed, pitch, reverb, "distance", noise beds, pan)
  - SFX and music, voice agents, a Twilio gateway, and Tailscale phone access
- **API:** `/v1/audio/speech` and `/v1/audio/transcriptions`; native `/api/<feature>/*`; WebSocket live audio (`start`, PCM16 frames, `end`); 18 MCP tools; the `voxwell` CLI.
- **Installers:** one-line PowerShell and shell scripts; a desktop first-run uv install of about 11 GB; antivirus, OneDrive and network-path hardening.
- **On this PC:** float16 Whisper is hard-coded and likely fails on Pascal; there is no device switch (hide the GPU to force the CPU); models are never unloaded, so dubbing exceeds 4 GB.
- **Take (MIT code):** the alignment, pronunciation, chunking, fitting, live voice-activity detection and sentence streaming, the first-run installer, the Windows file hardening, and the consent card. As a server: commercial-safe speech, cloning and dubbing.

### A.4 hildegard (baney75/hildegard)

- **What:** a self-hosted "AI studio". Voice is one room among several:
  - Cinema Studio: LTX-2.5, LTX-2 and Wan 2.2 through ComfyUI, with camera, lens and look presets
  - characters (FLUX.2 klein), images
  - a make-measure-critique loop for 3D and prints, websites and a blog, a writing-style profile
  - multi-device rendering over Tailscale, and hosting
  - an MCP server and skills for coding agents
- **Voice engine (Apache):**
  - a JSON-lines Python worker per environment (`speech`: Kokoro, Whisper, Perth, speaker encoder; `chatterbox`; `qwen`)
  - ops: `speak`, `convert`, `transcribe`, `embed`, `analyze`, `mark`, `decode`, `dub`, `release`
  - seeded reads (seed + segment index), silence trim, 8 ms joins, −18 LUFS, a mandatory Perth watermark, provenance in the WAV metadata
- **Server features (AGPL):**
  - a voice library and a job queue that shares the GPU with video
  - script markup with 18 tags (C3), four sliders (C4), voice design with candidates and lock (B3, B6)
  - consent-checked cloning (B5), speech-to-speech (B9), transcription (E2)
  - dubbing: transcribe, LLM translate at the same spoken length, voice, fit to 1.35×, duck the original by −14 dB. There is no stem separation, so the original voice is only ducked.
  - Talk (push-to-talk with a local LLM)
  - recording links for phones, a voice clean-up chain, film export with voice-led ducking
  - a motion-graphics skill with captions and checks for reading speed and contrast; procedural SFX and music skills; audio evals
- **API:** async `/api/voice/*` jobs with SSE events, and MCP voice tools (`speak`, `design_voice`, `keep_designed_voice`, `convert_voice`, `transcribe`, `dub`, `check_watermark`, `install_voice_model`). There is no OpenAI speech route.
- **On this PC:** Kokoro and Whisper are fine. Chatterbox is borderline. Qwen loads in bf16, so expect the CPU. VoiceDesign needs 8 GB. Whisper's CUDA fallback misses Windows DLL names.
- **Take:** the Apache engine and presets as code (worker protocol, tags, sliders, speaker check, clip analysis). Consent, dub fitting, clean-up and eval ideas, reimplemented.

### A.5 multi-speaker-tts (RTY2345RR/multi-speaker-tts)

- **What:** a Python library and CLI. It turns a `Name: line` script into one MP3 or WAV with per-line files, speaker-labelled SRT and VTT, a transcript and a JSON timeline. It is a client of the paid Miragea API, whose company holds the MIT copyright.
- **Features:**
  - the parser (C1: tags, pauses that split lines into separate jobs, continuations, cast block)
  - a tag table that maps English words to Chinese engine labels, which suggests a Chinese-trained model
  - the gap model (C5)
  - resumable de-duplicated jobs (C7)
  - trim, stitch and a single-pass loudnorm (C8)
  - cue splitting with times proportional to characters (no word timings)
- **CLI:** `render | plan | voices | tags | example`.
- **Python API:** `Dialogue(...).say(...).render()`.
- **Limits:**
  - only one vendor, with public sample URLs
  - Hugging Face hosts refused as sample sources
  - file names are ASCII-only, so a Hindi speaker name becomes `001-speaker.wav`
  - the unknown-speaker check depends on capital letters
- **Take:** the parser, the gap model and the job state.

### A.6 remotion-voiceover (RTY2345RR/remotion-voiceover)

- **What:** a Node CLI and library with no dependencies. It turns a Markdown or JSON narration script into per-line WAVs, one stitched WAV, a frame-exact manifest, `@remotion/captions` JSON, SRT/VTT, and a HyperFrames request. Also a client of Miragea.
- **Features:**
  - directives (C2), including `[[shown|spoken]]`
  - front matter for voice, model, language, fps and gaps
  - a per-line hash cache with takes (C7)
  - an async client with idempotency keys and downloads that don't carry the key
  - timings read from the WAV header, and energy-based speech detection with syllable-weighted word timing (E4)
  - a frame-exact layout where the audio sets the composition length
  - a cue balancer (E6)
  - `plan` (an offline estimate) and `doctor` (a capability check)
- **Limits:**
  - one vendor
  - user-agent spoofing
  - text inside a fenced code block gets voiced (a bug)
  - weak for Indic scripts
- **Take:** the directives, the cache and takes, the manifest layout, the exporters, and the `plan` and `doctor` ideas.

### A.7 Freeelevenlabs (allmybusinessorg/Freeelevenlabs)

- **What:** a Next.js marketing site and blog for a closed Windows app ("Creative Audio AI" / "Luxe Audio") that says it runs OpenBMB **VoxCPM2** locally.
- **What the code shows:** it never calls ElevenLabs. It makes only two network calls, a newsletter proxy and a visit counter, both to the author's other site.
- **License:** none. The README promises Apache or MIT, but no `LICENSE` file exists.
- **Misleading parts:** the stats are hard-coded and random-walked; the "Live Preview" only animates bars.
- **Upstream facts about VoxCPM2,** read from the VoxCPM README during the research: Apache-2.0, 2B parameters, 48 kHz, 30 languages including hi and de (not gu), about 8 GB VRAM. It has an OpenAI-compatible `/v1/audio/speech` through vLLM-Omni, and cloning from a clip alone or a clip plus its transcript.
- **Take:** nothing from the repo. The useful idea is VoxCPM2 as a commercial-tier engine on a self-hosted GPU (A2).
