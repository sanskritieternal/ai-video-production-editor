<!-- guide: pages | title: Images | page: IMAGE_GEN | summary: Create still images and references with AI models, and relight or check them. -->

# Images

Use the Images page to make stills and reference pictures with AI models. Results are shown beside the form and added to your media bin.

## What you can do here
- **Generate**: describe a picture, choose the engine, format and output size, and add reference images. A VEO Studio online model (your own endpoint) takes up to 5, another OpenAI-compatible endpoint one.
- **Moodboard**: upload style references for a consistent look.
- **Relight**: change the lighting of an uploaded or pasted image.
- **Photoreal Check**: ask how real an image looks and how to fix it.
- **Director Mode**: turn a script or scene description into a shot list with **Auto-Direct Scene**.
- Reuse library images as a reference, moodboard, relight source or check source.
- Send a result to video with **Animate in Video Gen**.

## Steps
1. Open the **Generate** tab.
2. Write in **What should the image show?** and, if needed, **What should it avoid?**
3. Pick the **Creative Engine**, **Format** and **Output Size**. **Apply Route** can suggest a setup from a goal.
4. The **Creative Engine** list can be searched and is grouped by maker. Each model shows whether it takes reference images. Under the prompt, drop, paste, upload or pick reference pictures from your project or library. If the model only makes pictures from text and has an edit version, the page switches to the edit version when you add a picture.
5. If the Format you chose is not available for a model, the page uses the closest one and tells you. A failed job shows the error text from the provider.
4. For more control, open **Creative Direction & Advanced Options**.
5. Check the estimated cost, then press **Create Image**.
6. Find the result under **Latest results**.

## Good to know
- Creating images needs API keys added in Settings.
- Generation uses credits or your provider account. The page shows an estimate and expected time.
- Director Mode needs a Gemini API key.
- Some engines are marked **Output not yet verified**.
- The **Soul** engines need a Higgsfield key, work from text only, and show no cost estimate because Higgsfield publishes no price.
- Imagen sets its own picture size, so **Output Size** is greyed out for it and only the aspect ratio can be chosen.
- Under each finished picture, **Upscale to 8K** opens the Upscale page with that picture and the 8K UHD size (7680 x 4320) set. No picture engine makes 8K itself. It runs on the Upscale page and has its own cost. The button is not shown in Simple mode, which has no Upscale page.
