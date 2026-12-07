# Hard-coded colours in the app source (2026-12-07)

Counted by a script over `src/**/*.ts(x)` and `src/**/*.css` and `index.css`, tests and type files left out. "Hex" is `#rgb`, `#rrggbb` and `#rrggbbaa`; "functions" is `rgb()`, `rgba()`, `hsl()`, `hsla()` with a number inside (not `rgb(var(--token))`); "Tailwind" is a fixed palette class such as `bg-amber-50` or `text-white`.

Risk classes (a guess from the file name, to be confirmed file by file):

- **interface**: pages and panels that should use tokens. Low to medium risk to change; look at light and dark.
- **drawing-or-data**: canvas, preview, export, looks, swatches, captions, 3D. The colour is often the point (user-chosen or computed); do not replace blindly. Needs care and visual checks.
- **data-or-logic**: configuration and services that name colours (presets, defaults). Changing them can change saved projects or exports.
- **stylesheet**: CSS files; token definitions themselves are expected to hold colour values.

## Totals

| Class | Files | Hex | Functions | Tailwind palette | !important |
|---|---|---|---|---|---|
| interface | 113 | 552 | 81 | 371 | 0 |
| drawing-or-data | 44 | 514 | 83 | 63 | 3 |
| data-or-logic | 25 | 961 | 2 | 1 | 0 |
| stylesheet | 15 | 1068 | 660 | 15 | 170 |
| **all** | 197 | 3095 | 826 | 450 | 173 |

## interface (top 40 of 113 files)

| File | Hex | Functions | Tailwind | !important |
|---|---|---|---|---|
| `src/workspaces/ProjectHubWorkspace.tsx` | 34 | 10 | 152 | 0 |
| `src/components/ExtraAssetsSection.tsx` | 37 | 4 | 0 | 0 |
| `src/workspaces/SceneMapWorkspace.tsx` | 36 | 5 | 0 | 0 |
| `src/workspaces/photo-pro/panels.tsx` | 36 | 0 | 0 | 0 |
| `src/workspaces/PhotoWorkspace.tsx` | 26 | 8 | 0 | 0 |
| `src/App.tsx` | 10 | 0 | 16 | 0 |
| `src/shotdesigner/planModel.ts` | 25 | 0 | 0 | 0 |
| `src/shotdesigner/planScene.ts` | 25 | 0 | 0 | 0 |
| `src/workspaces/project-hub/CharacterSheetModal.tsx` | 0 | 0 | 23 | 0 |
| `src/shotdesigner/exporters.ts` | 22 | 0 | 0 | 0 |
| `src/workspaces/ReviewWorkspace.tsx` | 16 | 0 | 4 | 0 |
| `src/workspaces/ImageGenerationWorkspace.tsx` | 1 | 0 | 18 | 0 |
| `src/scene/stageModel.ts` | 16 | 0 | 0 | 0 |
| `src/shotdesigner/cameraView.ts` | 15 | 0 | 0 | 0 |
| `src/workspaces/fusion-ae/aeOps.ts` | 14 | 1 | 0 | 0 |
| `src/workspaces/fusion-pro/FusionView.tsx` | 15 | 0 | 0 | 0 |
| `src/workspaces/SetDesignWorkspace.tsx` | 12 | 0 | 3 | 0 |
| `src/brand/brandTokens.ts` | 14 | 0 | 0 | 0 |
| `src/workspaces/DesignWorkspace.tsx` | 13 | 0 | 1 | 0 |
| `src/workspaces/set-pro/ui.tsx` | 14 | 0 | 0 | 0 |
| `src/components/EffectsPanel.tsx` | 1 | 12 | 0 | 0 |
| `src/components/MediaBin.tsx` | 0 | 0 | 13 | 0 |
| `src/components/TitlesPanel.tsx` | 10 | 2 | 0 | 0 |
| `src/components/AIAssistant.tsx` | 0 | 0 | 11 | 0 |
| `src/workspaces/color-pro/ScopesPanel.tsx` | 1 | 10 | 0 | 0 |
| `src/workspaces/fusion-nuke/nukeModel.ts` | 11 | 0 | 0 | 0 |
| `src/components/LiveConversation.tsx` | 0 | 0 | 10 | 0 |
| `src/components/TransitionsPanel.tsx` | 4 | 6 | 0 | 0 |
| `src/components/ShotReviewGrid.tsx` | 9 | 0 | 0 | 0 |
| `src/workspaces/fusion-ae/AeViewer.tsx` | 5 | 4 | 0 | 0 |
| `src/workspaces/MicrodramaWorkspace.tsx` | 1 | 0 | 8 | 0 |
| `src/workspaces/NodeWorkspace.tsx` | 4 | 2 | 3 | 0 |
| `src/workspaces/SceneWallWorkspace.tsx` | 7 | 0 | 2 | 0 |
| `src/workspaces/VideoGenerationWorkspace.tsx` | 2 | 2 | 5 | 0 |
| `src/components/AnnotationModal.tsx` | 5 | 0 | 3 | 0 |
| `src/workspaces/color-pro/ColorViewer.tsx` | 4 | 4 | 0 | 0 |
| `src/workspaces/edit-pro/markers.ts` | 8 | 0 | 0 | 0 |
| `src/components/NatronCompositorPanel.tsx` | 7 | 0 | 0 | 0 |
| `src/components/SelectionModal.tsx` | 0 | 0 | 7 | 0 |
| `src/components/Timeline.tsx` | 7 | 0 | 0 | 0 |

## drawing-or-data (top 40 of 44 files)

| File | Hex | Functions | Tailwind | !important |
|---|---|---|---|---|
| `src/data/filmLookData.ts` | 158 | 0 | 0 | 0 |
| `src/captionStyles/captionStyles.ts` | 116 | 0 | 0 | 0 |
| `src/explainer/styles.ts` | 43 | 0 | 0 | 0 |
| `src/components/PreviewPlayer.tsx` | 7 | 29 | 6 | 0 |
| `src/reel/looks/dataLooks.ts` | 39 | 2 | 0 | 0 |
| `src/components/CompositingNodeStudioView.tsx` | 11 | 20 | 4 | 0 |
| `src/components/SceneMap3DView.tsx` | 26 | 1 | 0 | 0 |
| `src/fx/ui/keyframes.css` | 15 | 4 | 0 | 0 |
| `src/reel/ReelMakerWorkspace.tsx` | 1 | 0 | 17 | 0 |
| `src/workspaces/color-pro/palettes.tsx` | 10 | 4 | 0 | 0 |
| `src/fx/ui/fxPanel.css` | 6 | 4 | 0 | 3 |
| `src/reel/looks/paperNotes.ts` | 6 | 4 | 0 | 0 |
| `src/workspaces/CompositingWorkspace.tsx` | 0 | 0 | 10 | 0 |
| `src/explainer/ExplainerWorkspace.tsx` | 0 | 0 | 8 | 0 |
| `src/setdesign/commands.ts` | 7 | 0 | 0 | 0 |
| `src/captionStyles/captionStylesAss.ts` | 6 | 0 | 0 | 0 |
| `src/reel/looks/boldType.ts` | 5 | 1 | 0 | 0 |
| `src/reel/PicturesPanel.tsx` | 0 | 0 | 6 | 0 |
| `src/setdesign/sceneBuilder.ts` | 6 | 0 | 0 | 0 |
| `src/workspaces/photo-pro/canvasOps.ts` | 5 | 1 | 0 | 0 |
| `src/explainer/drawOn.ts` | 3 | 2 | 0 | 0 |
| `src/fx/dev/fxLab.ts` | 5 | 0 | 0 | 0 |
| `src/promo/PromoWorkspace.tsx` | 1 | 0 | 4 | 0 |
| `src/utils/compositingNodeStudio.ts` | 5 | 0 | 0 | 0 |
| `src/components/BrandClipPreview.tsx` | 2 | 2 | 0 | 0 |
| `src/components/FilmLookPanel.tsx` | 0 | 0 | 4 | 0 |
| `src/reel/looks/stage.ts` | 3 | 1 | 0 | 0 |
| `src/splash/renderSplashFrame.ts` | 0 | 4 | 0 | 0 |
| `src/utils/designCanvas.ts` | 4 | 0 | 0 | 0 |
| `src/workspaces/fusion-shared/renderComp.ts` | 4 | 0 | 0 | 0 |
| `src/captionStyles/CaptionStylePicker.tsx` | 2 | 1 | 0 | 0 |
| `src/explainer/compose.ts` | 0 | 3 | 0 | 0 |
| `src/promo/promoRender.ts` | 3 | 0 | 0 | 0 |
| `src/setdesign/sceneModel.ts` | 3 | 0 | 0 | 0 |
| `src/components/SketchCanvas.tsx` | 2 | 0 | 0 | 0 |
| `src/explainer/StickmanPanels.tsx` | 0 | 0 | 2 | 0 |
| `src/promo/PromoGalleryView.tsx` | 0 | 0 | 2 | 0 |
| `src/reel/looks/drawReelFrame.ts` | 2 | 0 | 0 | 0 |
| `src/scriptgen/styleLooks.ts` | 2 | 0 | 0 | 0 |
| `src/setdesign/blenderExport.ts` | 2 | 0 | 0 | 0 |

## data-or-logic (top 25 of 25 files)

| File | Hex | Functions | Tailwind | !important |
|---|---|---|---|---|
| `src/data/worldTemplatesExtra.ts` | 251 | 0 | 0 | 0 |
| `src/config/designStyles.ts` | 247 | 2 | 0 | 0 |
| `src/data/styleDataExtra.ts` | 198 | 0 | 0 | 0 |
| `src/data/worldbuildingPresets.ts` | 139 | 0 | 0 | 0 |
| `src/data/worldPresetsExtra.ts` | 45 | 0 | 0 | 0 |
| `src/services/projectAgentTools.ts` | 17 | 0 | 0 | 0 |
| `src/data/moodboardTypes.ts` | 15 | 0 | 0 | 0 |
| `src/data/sceneMapTypes.ts` | 7 | 0 | 0 | 0 |
| `src/data/sceneWallTypes.ts` | 6 | 0 | 0 | 0 |
| `src/data/extraAssetTypes.ts` | 5 | 0 | 0 | 0 |
| `src/services/projectPackage.ts` | 5 | 0 | 0 | 0 |
| `src/data/nodeCapabilityAudit.ts` | 4 | 0 | 0 | 0 |
| `src/mcp/modules/photoTools.ts` | 4 | 0 | 0 | 0 |
| `src/services/setDesignAIMutationService.ts` | 3 | 0 | 0 | 0 |
| `src/data/worldbuildingTypes.ts` | 2 | 0 | 0 | 0 |
| `src/mcp/modules/designTools.ts` | 2 | 0 | 0 | 0 |
| `src/services/reviewLogic.ts` | 2 | 0 | 0 | 0 |
| `src/services/roughCut.ts` | 2 | 0 | 0 | 0 |
| `src/utils/natronCompositorGraph.ts` | 2 | 0 | 0 | 0 |
| `src/data/assetPacks.ts` | 1 | 0 | 0 | 0 |
| `src/data/cinematicPresets.ts` | 0 | 0 | 1 | 0 |
| `src/mcp/modules/nodesTools.ts` | 1 | 0 | 0 | 0 |
| `src/services/editorAgentService.ts` | 1 | 0 | 0 | 0 |
| `src/services/textCard.ts` | 1 | 0 | 0 | 0 |
| `src/utils/relight.ts` | 1 | 0 | 0 | 0 |

## stylesheet (top 15 of 15 files)

| File | Hex | Functions | Tailwind | !important |
|---|---|---|---|---|
| `index.css` | 230 | 282 | 14 | 86 |
| `src/landing.css` | 36 | 144 | 0 | 3 |
| `src/workspaces/edit-pro/proEditor.css` | 95 | 32 | 0 | 7 |
| `src/workspaces/photo-pro/photoPro.css` | 70 | 16 | 0 | 43 |
| `src/workspaces/color-pro/colorPro.css` | 78 | 23 | 0 | 3 |
| `src/workspaces/fusion-pro/fusionPro.css` | 75 | 16 | 0 | 1 |
| `src/workspaces/fusion-ae/aeView.css` | 70 | 18 | 0 | 2 |
| `src/workspaces/media-pro/mediaPro.css` | 59 | 14 | 0 | 15 |
| `src/workspaces/sound-pro/sound.css` | 72 | 15 | 0 | 1 |
| `src/workspaces/cut-pro/cutPage.css` | 59 | 21 | 1 | 3 |
| `src/workspaces/set-pro/setPro.css` | 51 | 20 | 0 | 2 |
| `src/workspaces/export-pro/exportPro.css` | 60 | 10 | 0 | 2 |
| `src/workspaces/upscale-pro/upscalePro.css` | 50 | 15 | 0 | 2 |
| `src/shotdesigner/ui/scenePlan.css` | 46 | 9 | 0 | 0 |
| `src/portal/portal.css` | 17 | 25 | 0 | 0 |
