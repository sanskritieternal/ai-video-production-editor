<!-- guide: pages | title: Set Design | page: SET_DESIGN | summary: Arrange props, cameras and lights in a 3D set and capture reference frames. -->

# Set Design

Set Design is a 3D space for planning a set. Place objects, cameras and lights, then save a camera view as a reference picture.

## What you can do here
- Use the **Layout**, **Camera**, **Lighting**, **Assets** and **Classic** tabs.
- Add shapes, cameras and lights from the **Add** menu or with Shift+A.
- Import GLB, glTF, OBJ or FBX models from a file, or add a model by web address.
- Move, rotate and scale objects with G, R and S.
- Manage objects in the **Outliner**.
- Under **Assets**, **3D libraries** finds free models and sky lighting (HDRI) from Poly Haven, ambientCG, Sketchfab and the Smithsonian. Each one shows its licence, and the licence is saved with the object. Sketchfab needs a token to download, and the Smithsonian needs a free key.
- Pick the picture size under **Format**.
- Export the set as a Blender script from the **View** menu.
- Group objects so they move, turn and scale together. Select some objects and press **Group selection** in the Outliner. A group can sit inside another group: pick the outer group in the small list on the group's row. The Outliner then shows a tree, and moving the outer group moves everything below it. **Ungroup** puts the objects back as they were.
- Animate with the **Timeline** button above the viewport. Pick an object, move the playhead to a time, place the object, and press **Set key**. Do it again at another time. Play, step or drag the playhead to see the motion. Drag a key to move it in time, change its easing (smooth, linear or step), or delete it. You can also set the length, the frames per second and loop.
- Give a shape a simple pattern under **Material** > **Pattern**: checker, stripes, bricks, planks, dots, grid or noise. The pattern is drawn from the base color and a second color, so it needs no picture file and costs nothing.

## Steps
1. Press Shift+A, or open **Assets**, and add objects to the set.
2. Select an object and move, rotate or scale it.
3. Open **Camera** and set up the shot. **Add Camera from View** makes a camera from what you see.
4. Open **Lighting** and add lights.
5. Press **Reference Frame** to save the active camera view to Media.

## Good to know
- Drag with the middle button or Alt to orbit. Use the wheel to zoom.
- The **Classic** tab holds AI blockout from a reference image, World Labs worlds, Sketchfab search, HDRI and render presets. Things made there appear in the same set.
- AI features need the matching API keys in Settings and can use provider credits.
- The set is shared with the camera plan on the Scene Map page.
- An AI agent connected through MCP can also build in the set: rooms with doors and windows, stairs, furniture, groups, copies in a line or circle, patterns on shapes, and keyframe animation of objects, cameras and lights. It can check what touches or cuts into what, and what a camera sees. What an agent builds shows up here like anything else, and keys you set in the Timeline are seen by the agent.
- Moving the playhead puts every animated object where its keys say. That replaces the place you moved it to, so set a key first if you want to keep it. Moving the playhead is not an undo step.
- A pattern shows in **Material Preview** and **Rendered** and in reference frames. It does not show in **Solid** or in the clay and depth passes.
- Not here yet: a graph editor for the curves, patterns from a picture file, and animation from Mixamo.
