<!-- guide: pages | title: Export | page: EXPORT | summary: Choose a format and render your timeline to video, stills, audio or interchange files. -->

# Export

Use this page to turn your timeline into finished files. Simple mode calls it Download and the bottom bar calls it Deliver.

## What you can do here
- Switch between the **Premiere** and **DaVinci** layouts.
- Export a media file, project interchange file, still image, image sequence or audio only.
- Choose a preset, format, codec, frame size, frame rate and bitrate.
- Export the entire sequence or an In/Out range.
- Add overlays, timecode, brand kit logos, captions or an output LUT.
- Queue several jobs.

## Steps
1. Add clips to the timeline and save the project in a folder.
2. Open **Export** and choose what to export.
3. Enter a file name and pick a preset.
4. Adjust settings and set In and Out if you need only part of the video.
5. Press **Export**, or **Add to queue** (**Add to render queue** in DaVinci layout) to render later.
6. Open the output when the job finishes.

## Good to know
- FFmpeg rendering needs the desktop app. By default files go to the project's exports folder.
- A title or overlay with transparency (for example a lower third) keeps its see-through background in the export. The export uses the original file you imported when it sits next to the project copy. Baked effect frames are reused only when nothing in the film has changed since the last job in the same run.
- In a browser you can use **Fast (browser)** (WebM without audio), a PNG still or interchange files.
- Interchange formats include FCPXML 1.10, OpenTimelineIO, Nuke and Natron. Import into other tools is not verified for all of them, and FCPXML is not for Premiere Pro.
- Interchange files (FCPXML, EDL, OpenTimelineIO, Nuke, Natron, manifests) are saved in the project folder under **exports/interchange**, and the finished job shows the full path. If the project has no folder yet, or you are in a browser, the file is saved with Save as instead.
- Social and cloud uploads are not available here.
- Imported MOV, MKV and very large videos play from a smaller preview copy. The FFmpeg export always uses your original. **Fast (browser)** uses the original too where the computer can play it, and warns you when it can only record the preview copy.
- After an FFmpeg export the file is read back; a job that says **Saved, but check the file** tells you what looks wrong.
- **Check delivery**: every finished video job has a **Check delivery** block. After an FFmpeg export the video is read again for a picture that does not move, a black picture, silence, a sound that may clip, a loudness that misses the target you set, and a frame rate that differs from the project. Each problem names the time in the file and shows the proof when you hold the pointer over it. **Accept** marks a problem as meant (a long silence you wanted); the mark belongs to that one exported file, and **Undo** takes it back. **Check delivery** (or **Check again**) reads a file you exported earlier. In the **DaVinci** layout the finished job shows the whole block. In the **Premiere** layout it shows one line under the job ("Check: 2 to look at."); hold the pointer over it to read the problems, and switch to the DaVinci layout to accept them. If this computer's copy of FFmpeg cannot do one of the checks, the block says which check was skipped and still shows the others. It only warns: it never stops an export, and nothing in your project changes.
- Rendering does not use AI credits.
- In the **Premiere** layout the preview is first: it is the large part on the left, with Range, Scaling, In and Out, the summary and the preflight list under it. **Destinations** and the **Settings** of the chosen destination sit on the right, one above the other. In a narrow window they stack under the preview. The **DaVinci** layout keeps its three columns.
