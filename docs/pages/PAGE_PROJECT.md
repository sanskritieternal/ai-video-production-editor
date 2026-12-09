<!-- guide: pages | title: Project work | page: PROJECT | summary: Take one project from script to storyboard, filming, review and publishing. -->

# Project work

This is where you build one film or series. The steps on the left follow the production order. In Simple mode the sidebar calls this page "My Project".

## What you can do here
- Pick a "Format" for the project. Open "Tips for ..." under it: besides the tips it names a colour grade to start from on the Color page and the image and video engines that suit the format. These are only suggestions; nothing is switched for you.
- Work through Script, World, Concept, Storyboard, Filming, Review, Marketing and Publishing.
- Fill in the Story Bible: title, logline, director persona and style.
- Open "AI Chat" to talk about this project.
- Follow the "Next step" box and the "Setup checklist".
- Open "Team & sync" for sharing, or "Switch project" to go to the Projects page.

## Steps
1. On the Script step, type or paste your script in the "Editor" tab. You can also use the "Import" menu, for example "Script file" or "Script package folder".
2. Fill in the project title and logline in the Story Bible.
3. Press "Analyze Script" to extract characters, locations and assets.
4. Open Concept and make or add pictures for the cast, sets and props.
5. Open Storyboard and prepare the shots and frames.
6. Open Filming to make the clips, then Review to check continuity and approve.
7. On Publishing, tick the platforms the film goes to, set a time for each, and choose the finished video. Press "Export package" to write a folder per platform with the caption, tags and a readme. After you upload by hand, press "Mark uploaded". The Distribution page lists all of them.

## Good to know
- AI actions need a working text, image or video connection: a provider key, a local model or a local agent, depending on the step.
- Generating with a paid provider uses that provider's credits.
- The "Text" menu on the Script step lets this project use a different text connection from the global one.
- A tick on a step means it has produced something. World is optional.
- The image and video model lists also show your own endpoint models from Settings, AI providers. **Auto** never picks one. If the endpoint takes fewer pictures than the step has, only the first ones are sent.
- With a saved voice endpoint, a shot's voiceover has a **Voice** list: ElevenLabs or your endpoint. An endpoint speaks with its own voice.
- On a character's **Character Sheet** (Concept step), **Voice** gives that character one voice. Pick an engine (Edge, Azure, Windows, Local, Gemini, ElevenLabs, MiniMax or your own server), then a voice from its list. **Fetch Voices** or **Load voices** reads the list when you press it. **Test voice** says a short line; a paid engine asks first because it spends credits. This is the same voice that Character voices on the Voice page locks, so the two always agree. **Remove voice** takes it away. If an engine is missing a key or needs the desktop app, a line under the voice says so.
- In the Filming step, **Narrator** gives the whole film one voice. Choose **A character's voice** (the voice set on that character's sheet) or **Its own voice** (any engine, with the same picker as the Character Sheet). A shot's voiceover is spoken by the first of these that has a voice: the voice endpoint picked for the project, the voice of the shot's character, the narrator, then the Voice default in Settings, AI providers, Defaults. When a character has no voice chosen, the shot's notes say which voice was used instead.
- Saving to a folder needs the desktop app.
- Publishing packages are written into the project's Export folder, so save the project first. Nothing is posted from the editor; you upload each package yourself.
- Before a batch of pictures or clips starts, the line beside the button gives the time and, when the app knows the model's price, a rough cost in US dollars. A price you save yourself for that model always wins over the app's list. Your provider's bill decides.
- On a shot's camera box, a suggestion line offers a stability and pace to **Apply**. It comes from the world's genre, or, when the genre gives none, from the project's camera behaviour in Creative DNA.
- When the Director's shot plan is ready to apply, the review box also lists camera notes (the same ones as the Coverage review) next to a rule id such as axis-180 or one-lens. They are warnings only and never stop **Apply validated plan**. The same notes are returned to an agent that writes a scene, and appear as warnings when a script package is checked in the Script Generator. The 10 camera rules each either have a check on the shot data or are marked as depending on the story or the genre, which only the writer can judge.
- In the storyboard step, **Play animatic** plays the pictures in shot order. A shot with narration stays on screen as long as the narration takes to say; a shot without it uses the typical shot length of the production format. It plays no sound and makes no file. Shots without a picture are left out and listed.
- In the Filming step, **Ranking model** picks which model chooses the references that go into a shot. It lists Gemini, OpenAI, Claude, DeepSeek, Kimi, GLM and Qwen models; each needs its own key under Settings, AI providers, and none of the DeepSeek, Kimi, GLM or Qwen ones has been run with a real key yet. The choice is saved for this project; **Use as default for all projects** saves it for the others. Pick **Gemini embeddings only** to keep the current ranking. When a model is chosen, it scores each reference for the shot and gives a reason; your approval and priority settings add to the score. A large library is narrowed first by Gemini embeddings when a Gemini key is set. If the model cannot answer, references are matched by name and a note says so. Each shot is one paid call, and the batch dialog says so before it starts. Open **Ranking weights** under it to change how much the model's score, the approval state and the priority count, the lowest score that is kept, how many references one shot gets, and how large a library must be before it is narrowed first. The values are saved for all projects, and **Back to defaults** restores them.
- In the Filming step, **Stabilize this clip** makes a steadier copy of a filmed clip that has small camera shake. The original stays as it is, and the steadier copy becomes the shown version. It needs the desktop app and a clip saved in the project folder. It cannot fix big shaking or a clip that is blurred.
- In the Filming step, **Review model** picks which model checks the clips' continuity. The choice is saved for this project; **Use as default for all projects** saves it for the others. Pick **Gemini embeddings only** to keep the current check. The list has Gemini, OpenAI, Claude, Kimi and DeepSeek models that take pictures; none of the Kimi or DeepSeek ones has been run with a real key yet. When a model is chosen, the continuity review looks at frames from the saved clip, next to the reference pictures, instead of the still picture. Each clip's frames are reviewed once; an unchanged clip is reused. If the chosen model cannot be reached, the still-picture review runs instead. Each review is a paid call.
- In the Filming step, **Resolution** sets the size of every clip (480p, 720p, 1080p, 1440p or 2160p). Each shot has its own **Video Resolution** under Camera Movement; it wins over the project's, and "Project" means follow it. Until you pick, each engine uses its own default size. An engine that cannot make the size you pick uses the nearest one it can; the choice list says so (for example "2160p (uses 1080p)"). Some engines have a fixed size and show "Fixed by this engine". Both choices are saved in the project. Veo is filmed 9:16 when the project or the shot is tall, and 16:9 otherwise. The old LTX and P-Video size boxes are gone; this one replaces them.  The Script Generator can write them: a `videoResolution` line in the bible's project basics and in a shot of `5_Shots.md`, and the importer reads them back.
