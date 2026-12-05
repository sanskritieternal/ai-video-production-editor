<!-- guide: pages | title: Video | page: VIDEO_GEN | summary: Generate short video clips from a prompt and optional guide images, video or audio. -->

# Video

The Video page makes motion clips with AI video models. You describe the clip, choose an engine, and add only the guides that model needs.

## What you can do here
- Choose a **Video Engine**, a format and a duration.
- Add a **Start Frame**, end frame, audio or other references when the model supports them.
- Open **Guides, References & Advanced Controls** for model settings.
- With a **VEO Studio online** model (your own endpoint), add a start frame (Veo 3.1 Lite also takes an end frame), or use **Add as Element Ref** on library pictures: up to 3 with Veo 3.1 Lite (8 seconds), up to 10 with Omni 10. Use frames or element references, not both. A frame of another shape is cut to the clip's shape from the middle.
- With another OpenAI-compatible video endpoint of your own, you can add one start frame.
- Use library images with **Use as Start** or **Use as End**.
- Turn on **Use the open project's film look**.
- Try **Burst Frame** to get 20 settings from one start image.

## Steps
1. Write in **What should the video show?**
2. Pick the engine. Read the notes under **Selected model** to see what it needs.
3. Choose the format and duration.
4. Add a start frame or other guide if the model asks for one.
5. Check **Request that will be sent** and the estimated cost.
6. Press **Generate Video**. If the button says to complete items, add what is missing first.
7. See the clip under **Latest results**.

## Good to know
- Generating video needs API keys connected in Settings. A model of your own endpoint needs only that endpoint's key, or no key if the server runs on your computer or network.
- Each generation can use credits or your provider account.
- Formats, lengths and guides differ between models.
- With a VEO Studio endpoint, you can enter an old job ID to fetch a result without generating again.
- The film look switch needs an open project.
