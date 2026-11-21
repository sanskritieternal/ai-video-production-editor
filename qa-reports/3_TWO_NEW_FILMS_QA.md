# Two new films, whole pipeline (3.2.37 – 3.2.38)

Two new 3-minute projects, made through the installed app, with images and clips generated through VEO Studio:

| | Pip and the Lantern Night | The Keeper of Saltmarrow Light |
|---|---|---|
| Kind | 3D family cartoon (format: Animated Series) | Cinematic horror short (format: Short film) |
| Shots | 23 × 8 s | 23 × 8 s |
| Cast / places / props | 5 / 7 / 7 (4 voiced characters + narrator) | 2 / 6 / 8 |
| Voice setting | "Video model speaks" | "No voice" |
| Folder | `F:\ai-video-production-editor-qa\qa-cartoon-lantern` | `F:\ai-video-production-editor-qa\qa-horror-saltmarrow` |

Scripts, bibles and shot lists were written by me (the app had no usable text provider, see App 1) and brought in through **Script → Import → Script package folder**.

## What worked (cartoon, end to end)

- Script package import: preview matched exactly (23 shots, 5 characters, 7 places, 7 props, 3 chapters, YouTube details, 13 moodboard notes).
- Concept: 18 references generated in about 15 minutes. Voice type per character (Boy / Man / Girl) could be set before filming.
- Storyboard: 23 frames in about 25 minutes, on style, Pip recognisable across shots.
- Filming: 23 clips, 7.85 s each, with sound, about 75 minutes. The "Who speaks the narration?" question appeared on the first film.
- Check sound: flagged shot 9 (sound but no narration) and shot 15 (peaks at 0.0 dB).
- Marketing: publish details filled from the package; "Rebuild chapter times" matched the times I wrote.
- Review → Export to Timeline: 23 clips; Apply planned transitions gave 22 transitions.
- Export (3.2.38): 3:00.57, 1920×1080, video and sound; the Dip to White dips blend as cross fades.

## Findings

### App
1. **No text provider works unless Codex, Gemini or a local server is set up.** Only Claude Code was signed in, but the Project text provider list offers Gemini API, Local/OpenAI-compatible, Codex CLI and Gemini CLI, not Claude Code. Analyze Script, Run Analysis and Marketing "Generate with AI" all depend on it. The Global setting here pointed at Codex (not signed in).
2. **That failure is slow and easy to miss.** Analyze Script and Run Analysis ran 2–3 minutes before giving up, and the reason ("Sign in to Codex first") appeared only as a banner at the very top of the page, off-screen after scrolling. Nothing told me at the button. A check before starting (provider signed in?) would save the wait.
3. **A transition the export cannot draw stopped the whole export.** Two planned "Dip to White" transitions produced "Export preflight failed". Fixed in 3.2.38: they export as a Cross Fade of the same length and show as a note.
4. **Export page keeps range and file name from another project.** After exporting a 0–25 s range in the Ayurveda project, the new project's Export page still said Custom 0–25 s and the old file name ("sequence-have you checked this all"). A full export would have silently been 25 s long. Range should reset to Entire sequence for a different project, and the file name should start from the project name.
5. **"Who speaks the narration?" appears even after Voice is set to "No voice".** The horror film was set to No voice and the question still came up on the first Film.
6. **Marketing asset panel:** "Linked concepts" lists the places and the narrator but not Pip, Mossy, Buttons or the Gloom (the characters with images), and "Linked shots" shows only 1–12 of 23. The imported thumbnail asset also had an empty description (the package's thumbnail prompt was not copied into it).
7. **Character reference images include other people/creatures.** Pip's and the Gloom's base images show bystanders behind them (a bearded man, a woman, a child; background creatures). That can leak into later shots.
8. **Continuity drift is visible and nothing flagged it** (Gemini review needs a key): a blue gem appears on Pip's forehead in later clips.
9. **Check sound and Export failed on every freshly filmed clip until the project was reopened.** Check sound said "0 clips; 23 could not be read", and Export stopped with "source file is missing or offline" for all 23 clips. Cause: right after filming, a clip's address in memory is the video data itself (a `data:` address), not the saved file; both features need the file. Reopening the project loads the files and everything works. Fixed in 3.2.39: Check sound and Export to Timeline now use the saved file name (`media/videos/storyboards/shot_NN_video.mp4`); Remove clip sound on such a clip now says to wait for the save and reopen instead of "not a file inside the project folder". Checked by unit tests only; the live check needs another fresh filming run.
10. **Autosave waits 20 s and then at least 60 s between saves.** After a large change (import, 23 clips on the Timeline) the project file on disk is stale for up to a minute or more. A crash in that window loses the change; consider saving right after an import or a finished batch.
11. Package import notes "Continuity context" as "no place for it" 23 times; the line can simply be dropped from the template.

### Script / content
12. **Title shot already shows the title** (Ayurveda project, see the other report). Fixed in 3.2.37 with a question before drawing a card on such shots.
13. In the horror film shot 17 ("pale figure rising in the reflection") the model drew a man in a coat on the stairs, not a pale figure, and shot 23's "bare, fresh footprints" look like boot prints. Prompts for the unseen presence need to say what it must not look like.

## Horror film (Saltmarrow), results

- Import preview: 23 shots, 10 with narration, 2 characters, 6 places, 8 props, 3 chapters, YouTube details, 14 moodboard notes.
- 15 references in about 6 minutes; 23 storyboard frames; 23 clips (slower: about 2 h 20 min, the estimate said 1 h 18 min).
- "No voice" still produced clips with sound (ambience and effects, −15 to −33 dB mean). Check sound flagged 6 shots: shots 2 and 3 peak at 0.0 dB; shots 3, 15, 17 and others carry sound where no narration was planned.
- Export (3.2.38) with Limit peaks on: 3:00.57, 1920×1080, video and sound, peak −0.4 dB (the clips themselves peak at 0.0 dB).
- The Export page again kept the file name from the cartoon project.
- Publish details came through from the package.

## Fixed afterwards (3.2.40 and 3.2.41)

| App finding | What changed |
|---|---|
| 1 No text provider works | Claude Code can be chosen as the text provider (Settings and per project). A check that only let Codex through ("API Key is missing") also blocked Gemini CLI and Claude Code; any chosen CLI agent is now accepted (3.2.42). Checked live: Script Doctor on the horror script ran through Claude Code in 101 seconds and returned a full report. |
| 2 Failure slow and easy to miss | A signed-out Codex, Gemini CLI or Claude Code fails at once with how to sign in (the retry loop no longer repeats "not signed in", which took about 45 s); the page scrolls up to show the error banner. |
| 4 Export keeps another project's range and name | Opening a different project resets the range, folder and file name (checked: the horror project showed its own name, not the cartoon's). |
| 5 "No voice" still asks who speaks | A voice chosen on the Filming page answers the question (checked live in 3.2.42: a new 3-shot project set to "No voice" went straight to filming with no question). |
| 6 Marketing chips and thumbnail brief | All 16 concepts and all 23 shots are listed (checked live). The thumbnail now gets the YouTube file's thumbnail prompt on import (unit tests; the existing projects were imported before the fix). |
| 7 Bystanders in character images | The prompt now asks for one character only (checked live in 3.2.42: Elias's regenerated reference shows only him on a plain background). |
| 10 Autosave left changes unsaved | A save that came too soon after the last one gave up for good; it now retries. Checked live: 22 transitions reached the project file 20 seconds after being applied. |
| 11 Continuity context noted as lost | "Auto" is no longer reported. |

Not changed: 3 and 9 were fixed earlier (3.2.38, 3.2.39); 8 (continuity drift) needs the Gemini review and a key; 12 and 13 are prompt wording for the scripts.

## Not tested (needs your keys)

Real music and sound effects (Replicate / Lyria), Record narrator (ElevenLabs or Gemini voice), Check frames and the Gemini continuity review (Gemini), Marketing image generation and Analyze Script (a text provider).
