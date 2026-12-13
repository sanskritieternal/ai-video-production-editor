import { fitResolution, resolveWantedResolution } from '../config/videoResolutions';
import { videoResolutionSpecForEngine } from '../services/videoResolutionForEngine';
import type { FalFlux3VideoResolution, FalMinimaxH3Resolution } from '../services/falAiService';
import { generateVeoStudioImage, getVeoStudioJobSummary } from '../services/veoStudioImage';
import { useModelPrefs } from '../components/ModelPicker';
import { isModelOptionVisible } from '../services/modelPrefs';
import { storyboardFrameInstruction } from '../services/storyboardFrameInstruction';
import { baseImageForRegeneration, forObjectLook, forObjectPicture, withoutTextCues } from '../services/referencePromptRules';
import { buildObjectPicturePrompt } from '../services/objectPicturePrompt';
import { handAddedContext, matchesReferenceInText, mergeShotContext, normalizeSearchText, tokenize } from '../services/referenceTextMatch';

import React, { useState, useRef, useEffect, useMemo, useCallback, useSyncExternalStore } from 'react';
import BurstFrameShotModal, { shotStartFrame, type BurstSave } from '../components/BurstFrameShotModal';
import { conceptReferenceToBurst, sceneConceptReferences, type BurstReference } from '../services/burstReferences';
import WindowedGrid from '../components/WindowedGrid';
import ShotLookPanel from '../components/ShotLookPanel';
import CoverageReviewPanel from '../components/CoverageReviewPanel';
import AnimaticButton from './project-hub/AnimaticPlayer';
import { checkSpend, recordSpend } from '../services/spendGuard';
import { isStructuredShotPrompt } from '../utils/shotVideoPrompt';
import { isProtected } from '../services/referenceApproval';
import AudioPolicyPanel, { PolicySelect } from '../components/AudioPolicyPanel';
import { applyAudioPolicyToPrompt, audioPolicyEffects, getProjectAudioPolicies, resolveAudioPolicy } from '../services/audioPolicy';
import { applyMusicSourceToEffects, getProjectMusicSources, resolveMusicSource } from '../services/musicSource';
import { buildSoundtrackFromCues } from '../services/cueBuild';
import { shotSpans } from '../services/cueTimeline';
import { getSoundAudioServices } from './sound-pro/audioServices';
import { BURST_ASPECT_RATIOS, BURST_FRAME_SETTINGS, BURST_REFERENCE_VIDEO_MODELS, burstPromptFromArgs, checkBurstFramePrompt } from '../services/burstFrame';
import { registerLiveCommands } from '../mcp/liveCommands';
import {
    MediaItem,
    StoryBible,
    ProjectSyncConfig,
    ProjectCollaboratorRole,
    ReferenceItem,
    ShotPrompt,
    ShotContinuityReview,
    ReviewFeedback,
    ScriptLength,
    CinematographyCritique,
    ScriptQualityReport,
    ScriptDoctorImprovement,
    CharacterOutfit,
    OutfitGarmentPiece,
    GarmentCategory,
    ProjectChatAttachment,
    ProjectMeetingProvider,
    ProjectStorageProvider,
    DirectorTreatment,
    DirectorSceneSelectionScope,
    DirectorStoryboardSnapshot,
    ExtraAsset,
    AngleMetadata,
    AnglePresetSelection,
} from '../types';
import { PRODUCTION_FORMATS, getProductionFormat } from '../data/productionFormats';
import { formatSuggestionLines } from '../data/productionFormatHints';
import { COMMERCIAL_SUBJECTS, getCommercialSubject } from '../data/commercialSubjects';
import { CAMERA_MOVEMENT_PRESETS } from '../data/shotPresetIds';
import CinematicPresetPicker from '../components/CinematicPresetPicker';
import { establishingShotOf, nextInScreenOrder, previousInScreenOrder, screenOrder, shotsBeforeInScreenOrder } from '../utils/shotOrder';
import { buildVisualContinuityPrompt, cameraNoteForShot, toShotContinuityReview, type ContinuityImageRole } from '../utils/visualContinuity';
import { buildTakeComparisonPrompt, buildVideoReviewPrompt, extractDialogueLine, isPopulatedShot, mergeVideoReviews, pickBestTake, shotTakes, videoReviewFor, VIDEO_REVIEW_DIMENSIONS, VIDEO_REVIEW_DIMENSION_LABELS, type VideoReviewShotInput } from '../utils/videoReview';
import { analyzeImages, reviewShotVideoWithGemini, compareShotVideoTakesWithGemini } from '../services/geminiService';
import type { ShotVideoReview, ShotVideoTakeComparison } from '../types';
import {
    reviewShotVisualContinuity,
    generateProductionGuidelines,
    generateScriptWithMode,
    generateReferenceDetails,
    generateImageWithNano,
    GEMINI_NANO_BANANA_21_IMAGE_MODEL,
    generateShotImagePrompts,
    generateExtraShotPrompt,
    generateMotionPromptForShot,
    generateVideoWithVeo,
    analyzeScriptForReferences,
    generateImageWithImagen,
    generateImageWithReferences,
    generateImageWithGemini3Pro,
    analyzeProjectDraft,
    editScriptSelection,
    suggestNextPlotPoints,
    suggestVisualStyles,
    reviewCinematography,
    generateMoviePoster,
    analyzeScriptQuality,
    applyScriptDoctorImprovements,
    shouldUsePreviousShotContext,
    refineFilmingPromptForContinuity,
    refineStoryboardPromptForContinuity,
    generateCharacterProfile,
    generateCharacterOutfitPlan,
    generateEnvironmentCoveragePlan,
    relightImageWithGemini3Pro,
    matchConceptReferencesForShots,
    generateViMaxStoryboardSceneByScene,
    matchMoodboardImageToConcept,
    generateScriptFromImages,
    analyzeScriptForSceneWallChunk,
    transcribeAudio,
    transcribeVideo,
    generateTextWithGemini3Pro,
} from '../services/geminiService';
import { buildLoreSuggestionPrompt, parseLoreSuggestions } from '../data/loreGuide';
import { summarizeWorld } from '../data/worldbuildingPresets';
import { generateSpeechWithElevenLabs, fetchElevenLabsVoices, ElevenLabsVoice } from '../services/elevenLabsService';
import { describeResolved, resolveVoice } from '../services/resolveVoice';
import { describeNarratedClips, effectiveAudioPolicy } from '../services/narrationClipSound';
import { SOUND_NOTE_PREFIX, silenceClip, silenceNote } from '../services/silentClip';
import { currentHubVoiceEndpoint, settingsVoiceDefault, speakResolved } from '../services/speakResolved';
import { isNarratorVoice } from '../services/narratorVoice';
import { dialogueCapability, isOnScreenSpeaker } from '../services/dialogueRoute';
import { completeSpeakerFromVoice } from '../services/voiceTraits';
import { lockedVoiceFacts } from '../services/lockedVoiceFacts';
import {
    generateImageWithZTurbo,
    generateImageWithZImage,
    generateImageWithFlux,
    generateImageWithFluxKlein,
    generateImageWithFlux2Turbo,
    generateImageWithSeedream,
    generateImageWithSeedreamReferences,
    generateImageWithWan27ImagePro,
    generateImageWithQwenImage,
    generateImageWithGptImage15,
    generateOpenPose,
    generateVideoWithSeedance,
    generateVideoWithWanI2V,
    generateVideoWithKling,
    generateVideoWithKlingMotionControl,
    generateVideoWithLtx,
    generateVideoWithLtx23Fast,
    generateVideoWithLtx23Pro,
    generateVideoWithLtxAudioToVideo,
    generateVideoWithPVideo,
    editImageWithQwen,
    editImageWithQwenMultiAngle,
    editImageWithFireRed,
    relightImageWithReplicate,
    generateImageWithNanoBananaPro,
    generateImageWithGemini3ProReplicateOnly,
    generateImageWithRunwayGen4Turbo,
    generateImageWithZTurboImg2Img,
    generateVideoWithKling26,
} from '../services/replicateService';
import { generateImageWithGrok, generateVideoWithGrok } from '../services/xaiService';
import {
    editImageWithFalGptImage2,
    editImageWithFalNanoBanana2,
    editImageWithFalQwenMultiAngle,
    editImageWithFalWanV27Pro,
    generateImageWithFalGptImage2,
    generateImageWithFalGrokImagine,
    generateImageWithFalNanoBanana2,
    generateImageWithFalQwenImageMax,
    generateImageWithFalQwenImage21,
    editImageWithFalQwenImage21,
    generateImageWithFalSeedreamV5Lite,
    generateImageWithFalSeedreamV5Pro,
    editImageWithFalSeedreamV5Pro,
    generateImageWithFalKrea2,
    generateImageWithFalIdeogramV4,
    generateImageWithFalWanV27Pro,
    generateVideoWithFalKlingO3,
    generateVideoWithFalKlingV3Image,
    generateVideoWithFalKlingV3Text,
    generateVideoWithFalCreatifyAurora,
    generateVideoWithFalGrokImagineI2V,
    generateVideoWithFalPixverseC1Reference,
    generateVideoWithFalSeedanceImage,
    generateVideoWithFalSeedanceReference,
    generateVideoWithFalSeedance25Image,
    generateVideoWithFalSeedance25Reference,
    generateVideoWithFalSeedance25Text,
    generateVideoWithFalMinimaxH3Reference,
    type FalMinimaxH3AspectRatio,
    generateVideoWithFalWanV27Image,
    generateVideoWithFalWanV27Text,
    generateImageWithFalKrea3,
    editImageWithFalKrea3,
    generateImageWithFalFlux3,
    editImageWithFalFlux3,
    toFlux3Options,
    editImageWithFalGptImage25,
    generateImageWithFalGptImage25,
    generateImageWithFalFlux3Klein,
    editImageWithFalFlux3Klein,
    generateVideoWithFalHappyHorseText,
    generateVideoWithFalHappyHorseImage,
    generateVideoWithFalFlux3Text,
    generateVideoWithFalFlux3Image,
    generate3dWithFalHunyuan3dV3,
    generate3dWithFalRodinV25,
    generate3dWithFalTrellis2,
} from '../services/falAiService';
import { getMidjourneyConcurrency, generateImagesWithMidjourney, type MidjourneyReference } from '../services/midjourneyAgentService';
import { dropContextOfReference } from '../services/projectAgentTools';
import { confirmAction, getPendingConfirmations, notify } from '../services/appDialogs';
import { findNameCollision, renameReferenceInShots } from '../services/referenceRename';
import { directorMovementFields } from '../utils/directorAgent';
import { shotStaleness } from '../services/shotIdentity';
import { appendShotKnowledge, shotKnowledgePrompt, shotVideoLensWords } from '../knowledge/registry';
import type { CharacterAgeVariant } from '../types';
import { getLocalModel, runLocalModel, sizeForAspect } from '../services/localModelService';
import { generateImageWithDrawThings, isDrawThingsEditModel, probeDrawThings } from '../services/drawThingsService';
import { generateImageWithMachgen, generateVideoWithMachgen, MACHGEN_VIDEO_MODELS } from '../services/machgenService';
import { VEO_API_MODEL, isVeoModel, isVeoPageModel } from '../services/veoModelNames';
import { getPreferredImageModel } from '../services/localSetupService';
import { getDefaultHubImageModel, getDefaultHubVideoModel, subscribeAiProviderDefaults } from '../services/aiProviderDefaults';
import { describeModelStatus, findModelCapability, isModelTaskSupported } from '../services/modelCapabilityRegistry';
import { generateWithCustomVideoAdapter, getCustomVideoAdapterConfig, getCustomVideoDurationConfig } from '../services/customVideoAdapter';
import { adaptPromptForModel, lockVideoPrompt, promptStyleGuide } from '../services/promptStyle';
import { filmingLooksLine } from '../services/filmingLooks';
import { missingStartFrameMessage, unreadableStartFrameMessage } from '../services/filmingStartFrame';
import { applyCameraMovementToPrompt, applyCameraMovementsToPrompt, movementHintForWriter } from '../services/cameraMovementPrompt';
import { movementPairWarnings } from '../services/cameraLint';
import { planFindings, ruleShotOf, type RuleFinding } from '../services/cameraRuleChecks';
import { loadCustomMovements, mergedMovementPresets, resolveMovementPreset } from '../services/customMovements';
import MyMovementsControl from '../components/MyMovementsControl';
import CameraFeelControls from '../components/CameraFeelControls';
import CameraAdviceNotes from '../components/CameraAdviceNotes';
import MyLensesControl from '../components/MyLensesControl';
import { loadCustomLenses, mergedLensPresets } from '../services/customLenses';
import { importProjectCustomCamera, sameCustomCamera, usedCustomCamera } from '../services/projectCustomCamera';
import { applyCameraFeelToPrompt } from '../services/cameraFeelPrompt';
import {
    applyVoicePlan,
    modelSpeaksFromPrompt,
    planVoice,
    resolveVoiceSource,
    shouldAskWhoSpeaks,
    VOICE_SOURCES,
    VOICE_SOURCE_HINTS,
    VOICE_SOURCE_LABELS,
    type VoiceSource,
} from '../services/videoNarrationPrompt';
import type { BatchItem } from '../services/batchRun';
import { CuePlanPanel } from '../components/CuePlanPanel';
import { NarratorPanel } from '../components/NarratorPanel';
import { QaPanel } from '../components/QaPanel';
import { PublishPanel } from '../components/PublishPanel';
import { PublishingView } from '../components/PublishingView';
import { withoutExtraDocument } from '../services/extraDocuments';
import { PackageImportButton } from '../components/PackageImportButton';
import { ShotReviewButton } from '../components/ShotReviewGrid';
import { clipVersionsOf, relativeClipPath, savedClipFileUrl, stripClipAudio } from '../services/stripClipAudio';
import { reviewFilmedClip } from '../services/visionClipReview';
import { rankingBatchWarning, readRankingDefault, resolveRanking, type EffectiveRanking, type RankingSelection } from '../services/rankingChoice';
import { rankReferences } from '../services/referenceRanking';
import { readRankingConfig } from '../services/rankingConfig';
import { askRankingModel, textProviderKeyStorage, type TextProviderId } from '../services/referenceRankingProviders';
import { createVisionReviewHistory } from '../services/visionReviewHistory';
import type { VisionProviderId, VisionReference } from '../services/visionReview';
import type { VisionTransport } from '../services/visionReviewProviders';
import { stabilizeClip } from '../services/stabilizeClip';
import { buildExpressionPrompt, buildPosePrompt, buildScaleReferencePrompt, buildSwatchPrompt, buildTurnaroundPrompt } from '../services/characterSheetPrompts';
import { CARD_PLATE_CLEAN_PROMPT, cardTextOf, framePromptForShot, usesAppTextCard } from '../services/textCard';
import { filmingGeminiWarning, geminiNoticeTone, geminiQuotaActive, geminiStepAnnouncer, isGeminiLimitError, localRankReferences, markGeminiQuotaHit } from '../services/filmingRefine';
import { CHAIN_NOTE_PREFIX, chainSourceOf, chainStatuses, chainedPatch, ownStartFramePatch, planStartFrame, unchainedPatch, type ChainPatch } from '../services/frameChain';
import { pickChainFrame } from '../services/chainFrameRead';
import { VISION_REVIEW_MODELS, describeVisionReviewSelection, optionValueToSelection, readVisionReviewDefault, resolveVisionReview, selectionToOptionValue, writeVisionReviewDefault, type VisionReviewSelection } from '../services/visionReviewChoice';
import { continuityAnchorSentence, stripContinuityAnchors } from '../services/filmingAnchors';
import { clearAudioFlags } from '../services/shotChecks';
import { useBatchRun } from '../hooks/useBatchRun';
import { BatchControls } from '../components/BatchControls';
import { ConceptAreaHelp } from '../components/ConceptAreaHelp';
import { ConceptBrandKitPanel } from '../components/ConceptBrandKitPanel';
import { buildWorldLook, joinStyleParts, MOODBOARD_LOOK_ONLY_CATEGORIES, moodboardLook, resolveStyleLock, styleLockWriterNote } from '../services/styleLock';
import { asQuotaErrorIfExhausted, isGeminiQuotaError } from '../services/geminiRetry';
import PromptPreview from '../components/PromptPreview';
import { getFalVideoCatalogEntry, isFalCatalogVideoModel, pickCatalogAspect } from '../services/falVideoCatalog';
import { generateCatalogVideo } from '../services/videoCatalogRouter';
import { startTask } from '../services/taskCenter';
import { calculateProjectProgress, type ProjectProgressMetric } from '../services/projectProgress';
import { getExportState, subscribeExportState } from './export-pro/exportStore';
import { DOP_ENTRY, generateImageWithHiggsfield, higgsfieldHostsVideoModel, isHiggsfieldImageModel } from '../services/higgsfieldService';
import { pickImageModel, pickVideoModel } from '../utils/modelAutoSelect';
import { generateWorldFromImageUrl, generateWorldFromImageViews, generateWorldFromText, getWorldAssetUrls, hasWorldLabsApiKey, MarbleModel } from '../services/worldLabsService';
import { DEFAULT_WORLD_MODEL_ID, getWorldModelGeneratedBy, getWorldModelLabel, getWorldModelOptionsForProvider, normalizeWorldModelId } from '../services/worldModelProviderRegistry';
import { collectMediaIntoProject, loadProjectFromFolder, selectProjectFolder } from '../services/projectService';
import { isReplicateGoogleProvider } from '../services/googleModelProvider';
import {
    ScriptIcon, MagicWandIcon, PdfIcon, UserCircleIcon, LandscapeIcon,
    FilmIcon, CameraIcon, ListIcon, GridIcon, EditIcon, PaletteIcon, BrushIcon, ClipboardCheckIcon, SparklesIcon, BrainIcon, ApertureIcon, BoxIcon, PlayIcon, FolderIcon, ChevronLeftIcon, ChevronRightIcon, UploadIcon, TrashIcon, DownloadIcon, ClapperboardIcon, AudioIcon, ExportIcon
} from '../components/icons';
// Camera images
// Lens images
import { parsePdfScript, extractPdfPageImages } from '../services/pdfParsingService';
import { parseScriptDocument } from '../services/documentParsingService';
import { getBase64FromUrl, fileToBase64, getVideoDuration } from '../utils/helpers';
import { mergeShotsIntoScenes, shotsReplacedByMerge, splitScriptIntoScenes as splitScriptIntoSceneBlocks } from '../utils/directorScenes';
import { preserveShotProductionData, validateDirectorTreatment } from '../utils/directorPlanValidation';
import { applyGeneratedWorldToEnvironmentReference, buildEnvironmentWorldPrompt, buildSetDesignAssetForEnvironmentBlockout, buildSetDesignAssetForEnvironmentWorld, MARBLE_VIEW_AZIMUTH, describeLocationView, environmentPeopleClause, pickEnvironmentViews, pickReferenceAngleForYaw, pickReferenceImageForYaw, yawDistance } from '../utils/environmentWorldModel';
import type { EnvironmentViewSlot } from '../utils/environmentWorldModel';
import { appendConceptReferenceToShotContext } from '../utils/shotContextComposer';
import { RELIGHT_DIRECTIONS, RELIGHT_PRESETS, buildRelightPrompt } from '../utils/relight';
import type { RelightSettings } from '../utils/relight';
import { buildFcpxmlFromShotPrompts, downloadTextFile } from '../utils/fcpxmlExport';
import { STYLE_PRESETS } from '../constants';
import { STYLE_PRESETS as RICH_STYLE_PRESETS } from '../data/styleData';
import { MusicCueField } from '../components/MusicCueField';
import { SHOT_TYPE_PRESETS } from '../data/shotTypeData';
import { LIGHTING_PRESETS } from '../data/lightingData';
import { FilmLookPanel } from '../components/FilmLookPanel';
import { FilmLookDriftCheck } from '../components/FilmLookDriftCheck';
import { characterMotionLinesForShot, characterRuleLinesForShot } from '../services/characterPromptNotes';
import { leaveOutLine } from '../services/shotLeaveOut';
import { relationshipLinesForShot } from '../services/characterRelationships';
import { buildFilmLookPrompt, describeFilmLook, isFilmLookEmpty, normalizeFilmLook } from '../services/filmLook';
import { buildShotFilmLookPrompt, describeFilmLookOverride, normalizeFilmLookOverride, projectFilmLookStrength } from '../services/shotFilmLook';
import SketchCanvas from '../components/SketchCanvas';
import LiveConversation from '../components/LiveConversation';
import { STORY_PROJECT_FEATURES, type StoryProjectFeature } from '../sdk/storyProjectDefaults';
import ExtraAssetsSection from '../components/ExtraAssetsSection';
import ProjectWorldbuildingPanel from '../components/ProjectWorldbuildingPanel';
import { buildExtraAssetPrompt } from '../data/extraAssetTypes';
import SceneWallWorkspace from './SceneWallWorkspace';
import { buildSceneWallFromProjectContext, type SceneWallContextEntry, parseSluglinesFromScript } from '../data/sceneWallTypes';
import BurstScenePanel from '../components/BurstScenePanel';
import { listBurstScenes } from '../services/burstStoryboard';
import { isGeminiEmbedding2Configured, reviewGeminiContinuityForRenderedShots, suggestGeminiContextForShot, suggestGeminiFilmingContextForShot } from '../services/geminiEmbeddingService';
import { getLocalLlmConfig } from '../services/localLlmService';
import { planStoryboardPdfDetailPages } from '../services/storyboardPdfLayout';
import {
    PIPELINE_TEXT_PROVIDERS,
    cancelActivePipelineTextRequests,
    describePipelineTextSelection,
    getPipelineTextAvailability,
    getPipelineTextSelection,
    getResolvedPipelineTextSelection,
    type PipelineTextProviderId,
} from '../services/pipelineTextService';
import type {
    ProjectHubWorkspaceProps,
    ConceptEntityTab,
    ConceptCharacterSubtab,
    ConceptEnvironmentSubtab,
    ConceptPropSubtab,
    ConceptBrandingSubtab,
    ReferenceSuggestion,
    MoodboardImage,
    MoodboardLinkRollback,
    MoodboardLinkReportEntry,
    LibraryAsset,
    LibraryTarget,
    RelightTarget,
    RelightModel,
} from './project-hub/types';
import { type ProductionPhase, ALL_PHASES, getPhaseMeta, PHASE_DESCRIPTIONS } from './project-hub/phases';
import { buildStepPanelSteps, EXPORT_STEP_ID } from './project-hub/stepPanel';
import {
    type AspectRatioOption,
    ASPECT_RATIO_VALUES,
    type ModelAspectRatio,
    isCinemascopeRatio,
    aspectRatioToCss,
    isPortraitAspect,
    buildAspectRatioPromptHint,
    buildStylePrompt,
    resolveModelAspectRatio,
    cropImageToAspectRatio,
    applyCinemascopeCrop,
} from './project-hub/aspectRatio';
import { COMMON_MODEL_RATIOS, isOffShape, marketingShape } from '../services/marketingShape';
import { veoStudioAspectRatios } from '../services/veoStudioOnline';
import { resolveShotTypePresetId, resolveLightingPresetId } from './project-hub/shotPresetAliases';
import { type LensPreset, CAMERA_PRESETS, LENS_PRESETS_BUILT_IN } from './project-hub/cameraPresets';
import {
    PROP_VIEW_PRESETS,
    type AnglePreset,
    STORYBOARD_ANGLE_PRESETS,
    CHARACTER_ANGLE_PRESETS,
    DEFAULT_CHARACTER_ANGLE_IDS,
    ENVIRONMENT_COVERAGE_PRESETS,
    ENVIRONMENT_ZONE_SUGGESTIONS,
    buildAngleMetaFromUrls,
    buildAngleMetaFromPresets,
    getReferenceAngleMeta,
    formatCameraAngleHintFromAngles,
} from './project-hub/anglePresets';
import {
    type OutfitImageModel,
    OUTFIT_MODEL_OPTIONS,
    OUTFIT_MODEL_STORAGE_KEY,
    outfitModelForImageModel,
    outfitModelLabel,
    type AngleImageModel,
    ANGLE_MODEL_OPTIONS,
    ANGLE_MODEL_STORAGE_KEY,
    angleModelForImageModel,
    angleModelLabel,
    isQwenAngleModel,
} from './project-hub/outfitAngleModels';
import {
    isLocalImageModel,
    STYLE_FRAME_CONCEPT_MODELS,
    STORYBOARD_FIRST_IMAGE_IS_BASE,
    STORYBOARD_TEXT_ONLY_MODELS,
    type Environment3dEngine,
    ENVIRONMENT_3D_ENGINES,
    ENVIRONMENT_3D_STORAGE_KEY,
    type ReferenceImageModel,
    type MarketingImageModel,
    type FilmingVideoModel,
    REFERENCE_MODEL_LABELS,
    referenceModelOptions,
    filmingModelOptions,
    referenceModelName,
    marketingModelName,
    MARKETING_MODEL_LABELS,
    REFERENCE_MODEL_OPTIONS,
    FILMING_VIDEO_MODELS,
    FILMING_VIDEO_MODEL_OPTIONS,
    ADDED_IMAGE_MODELS,
    ADDED_IMAGE_MODELS_WITH_REFERENCES,
    MACHGEN_HUB_VIDEO_IDS,
    pickAddedVideoAspect,
} from './project-hub/modelCatalogs';
import {
    type DirectorPersona,
    type DirectorSceneTargetMode,
    BASE_DIRECTOR_PERSONAS,
    buildDirectorPersonaPrompt,
    normalizeCustomPersonas,
    parseSceneListInput,
    formatSceneNumberRanges,
} from './project-hub/directorPersonas';
import {
    DIRECTOR_SNAPSHOT_LIMIT,
    STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS,
    FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS,
    isReferenceImageModel,
    readProjectHubUiPrefs,
    writeProjectHubUiPrefs,
} from './project-hub/hubPrefs';
import { formatTimestamp, isPathWithinRoot } from './project-hub/formatting';
import {
    type PosePreset,
    POSE_PRESETS,
    CHARACTER_BACKGROUND_OPTIONS,
    CHARACTER_PERSPECTIVE_OPTIONS,
    ENVIRONMENT_TIME_OPTIONS,
    CONTEXT_TAG_OPTIONS,
    GARMENT_CATEGORY_OPTIONS,
    getGarmentCategoryLabel,
} from './project-hub/referenceOptions';
import { composeReferencePrompt, resolveBaseReferenceMode, composeCharacterBaseReferencePrompt, isLikelyChildReference, stabilizeReferenceImageUrl } from './project-hub/referencePrompts';
import { OutfitModelSelect, AngleModelSelect } from './project-hub/ModelSelects';
import { CUSTOM_ENDPOINT_PREFIX, subscribeCustomEndpoints } from '../services/customEndpoints';
import { generateWithEndpoint } from '../services/endpointGenerate';
import { endpointPickerSignature, endpointDurations, endpointFrames, endpointImageInput, endpointOptions, endpointReferenceLimit, endpointSpeakingModel, endpointVideoInput, loadHubVoiceEndpoint, saveHubVoiceEndpoint } from '../services/endpointPages';
import { CameraAngleControl } from './project-hub/CameraAngleControl';
import { ReferenceCard } from './project-hub/ReferenceCard';
import { AspectRatioPicker } from './project-hub/AspectRatioPicker';
import { FullResModal } from './project-hub/FullResModal';
import { LibraryPickerModal } from './project-hub/LibraryPickerModal';
import { type SheetPictureSpec, CharacterSheetModal, DEFAULT_CLAY_MODEL, DEFAULT_SHEET_MODEL } from './project-hub/CharacterSheetModal';
import type { CreatureStep } from '../components/CharacterSheetTabs';
import { buildCharacterSheetPrompt, buildClaySculptPrompt, buildClaySheetPrompt, buildCreatureCombinePrompt, buildCreatureFacePrompt, buildMaterialSwatchPrompt } from '../utils/characterSheet';
import { hasHiggsfieldApiKey } from '../services/higgsfieldService';
import { ShotInpaintModal } from './project-hub/ShotInpaintModal';
import { DEFAULT_RELIGHT_SETTINGS, RelightModal } from './project-hub/RelightModal';
import { ShotTile } from './project-hub/ShotTile';
import { StyleReferencePicker } from './project-hub/StyleReferencePicker';
import MarketingPhase from './project-hub/MarketingPhase';
import ReviewPhase from './project-hub/ReviewPhase';
import WorldbuildingPhase from './project-hub/WorldbuildingPhase';
import TeamPhase from './project-hub/TeamPhase';
import DirectorPhase from './project-hub/DirectorPhase';
import FilmingPhase from './project-hub/FilmingPhase';
import ScriptPhase from './project-hub/ScriptPhase';
import ConceptPhase from './project-hub/ConceptPhase';
import SceneWallPhase from './project-hub/SceneWallPhase';
import StoryboardPhase from './project-hub/StoryboardPhase';

export type { ProjectHubStudioAutomationBindings, ProjectHubModelOption, ProjectHubModelCatalog } from './project-hub/types';

const ProjectHubWorkspace: React.FC<ProjectHubWorkspaceProps> = ({
    storyBible,
    setStoryBible,
    projectPath,
    projectSync,
    setProjectSync,
    projectCollaboration,
    setProjectCollaboration,
    syncStatus,
    activeProfileName,
    onReloadProject,
    onPushToCloud,
    onPullFromCloud,
    shotPrompts,
    timelineClipCount = 0,
    setShotPrompts,
    onRoughCutReady,
    studioContext,
    setMediaItems,
    references,
    setReferences,
    apiKeyReady,
    setApiKeyReady,
    recentProjects,
    onOpenProjectPicker,
    onCreateNewProject,
    onOpenSettings,
    onOpenWorkspace,
    canUseSceneWall = false,
    sceneWallEnabled = false,
    sceneWallState = null,
    onChangeSceneWallState,
    onToggleSceneWallFeature,
    onBuildSceneWallFromContext,
    allowedPhases,
    initialPhase,
    requestedPhase = null,
    collaborativeLocks = [],
    onActivityChange,
    onBindStudioAutomation,
    allowedFeatures,
    disabledFeatures,
    onSendWorldMeshToSetDesign,
    onAskAssistant,
    teamMode = false,
    chatPanel,
}) => {
    useModelPrefs();
    useSyncExternalStore(subscribeCustomEndpoints, endpointPickerSignature, endpointPickerSignature);
    const phaseCatalog = useMemo(
        () => ALL_PHASES.filter((phase) => (teamMode ? phase.id === 'team' : phase.id !== 'team' && (phase.id !== 'scene_wall' || canUseSceneWall))),
        [canUseSceneWall, teamMode],
    );
    const getPhaseLabel = useCallback(
        (phase: ProductionPhase) => phaseCatalog.find((entry) => entry.id === phase)?.label || phase,
        [phaseCatalog],
    );

    const allowedPhaseIds = useMemo(() => {
        if (!allowedPhases || allowedPhases.length === 0) {
            return phaseCatalog.map((phase) => phase.id);
        }
        const allowedSet = new Set(allowedPhases);
        const filtered = phaseCatalog.map((phase) => phase.id).filter((id) => allowedSet.has(id));
        return filtered.length > 0 ? filtered : phaseCatalog.map((phase) => phase.id);
    }, [allowedPhases, phaseCatalog]);

    // The breakdown just created cast, sets and props, so land on Concept; World stays one click away and optional.
    const postScriptPhase = useMemo<ProductionPhase>(() => {
        if (allowedPhaseIds.includes('concept')) return 'concept';
        if (allowedPhaseIds.includes('worldbuilding')) return 'worldbuilding';
        if (allowedPhaseIds.includes('storyboard')) return 'storyboard';
        return allowedPhaseIds[0] || 'script';
    }, [allowedPhaseIds]);
    const backFromWorldbuildingPhase = useMemo<ProductionPhase>(() => {
        if (allowedPhaseIds.includes('script')) return 'script';
        return allowedPhaseIds[0] || 'script';
    }, [allowedPhaseIds]);
    const nextFromWorldbuildingPhase = useMemo<ProductionPhase>(() => {
        if (allowedPhaseIds.includes('concept')) return 'concept';
        if (allowedPhaseIds.includes('storyboard')) return 'storyboard';
        return allowedPhaseIds[0] || 'script';
    }, [allowedPhaseIds]);
    const conceptLandingPhase: ProductionPhase = allowedPhaseIds.includes('concept')
        ? 'concept'
        : nextFromWorldbuildingPhase;

    const initialPhaseValue = useMemo<ProductionPhase>(() => {
        const preferred = initialPhase || 'script';
        if (allowedPhaseIds.includes(preferred)) return preferred;
        return allowedPhaseIds[0] || 'script';
    }, [allowedPhaseIds, initialPhase]);

    const enabledFeatures = useMemo(() => {
        if (!allowedFeatures || allowedFeatures.length === 0) {
            const all = new Set(STORY_PROJECT_FEATURES);
            (disabledFeatures || []).forEach((feature) => all.delete(feature));
            return all;
        }
        const allowedSet = new Set(allowedFeatures);
        (disabledFeatures || []).forEach((feature) => allowedSet.delete(feature));
        return allowedSet;
    }, [allowedFeatures, disabledFeatures]);

    const isFeatureEnabled = useCallback(
        (feature: StoryProjectFeature) => enabledFeatures.has(feature),
        [enabledFeatures],
    );

    const canGenerateScript = isFeatureEnabled('script-generation');
    const canAnalyzeScript = isFeatureEnabled('script-analysis');
    const canRunDirector = isFeatureEnabled('director-mode');
    const canGenerateConcepts = isFeatureEnabled('concept-generation');
    const canGenerateStoryboard = isFeatureEnabled('storyboard-generation');
    const canGenerateFilming = isFeatureEnabled('filming-generation');
    const canAnalyzeReview = isFeatureEnabled('review-analysis');
    const uiPrefsScope = useMemo(
        () => (projectPath || storyBible.title || 'default').trim().toLowerCase(),
        [projectPath, storyBible.title],
    );
    const storedUiPrefs = useMemo(() => readProjectHubUiPrefs(uiPrefsScope), [uiPrefsScope]);
    const lastSavedPrefsScope = useRef(uiPrefsScope);

    const [activePhase, setActivePhase] = useState<ProductionPhase>(() => {
        if (teamMode) return 'team';
        const preferred = storedUiPrefs.activePhase;
        return preferred && allowedPhaseIds.includes(preferred) ? preferred : initialPhaseValue;
    });
    // The project's AI chat is not a production step: it opens over the current step and closes
    // again as soon as any step is opened, from the list or by an agent.
    const [chatOpen, setChatOpen] = useState(false);
    // The step panel can be folded to a strip of numbers by hand; below 1280 px it does that by itself (CSS).
    const [stepPanelFolded, setStepPanelFolded] = useState(() => {
        try { return window.localStorage.getItem('project_hub_step_panel_folded') === '1'; } catch { return false; }
    });
    const toggleStepPanel = () => setStepPanelFolded((folded) => {
        const next = !folded;
        try { window.localStorage.setItem('project_hub_step_panel_folded', next ? '1' : '0'); } catch { /* not saved */ }
        return next;
    });
    useEffect(() => { setChatOpen(false); }, [activePhase]);
    const lastAppliedRequestedPhaseRef = useRef<ProductionPhase | null>(null);
    const [storyboardFocusShot, setStoryboardFocusShot] = useState<number | null>(null);
    /** Shot shown in the Burst Frame dialog (Storyboard → "Burst Frame"). */
    const [burstShotNumber, setBurstShotNumber] = useState<number | null>(null);
    /** Scene whose "Fill scene with Burst Frame" panel is open. */
    const [burstSceneNumber, setBurstSceneNumber] = useState<number | null>(null);
    const [hubSceneNumber, setHubSceneNumber] = useState<number | null>(() => (typeof storedUiPrefs.selectedSceneNumber === 'number' ? storedUiPrefs.selectedSceneNumber : null));
    const phaseScrollRef = useRef<HTMLDivElement>(null);
    const [styleRefsOpen, setStyleRefsOpen] = useState(false);
    const styleFrameCacheRef = useRef<{ url: string; image: { base64: string; mimeType: string } } | null>(null);
    const [filmingFocusShot, setFilmingFocusShot] = useState<number | null>(null);
    const [conceptEntityTab, setConceptEntityTab] = useState<ConceptEntityTab>(() => storedUiPrefs.conceptEntityTab || 'characters');
    const [conceptCharacterSubtab, setConceptCharacterSubtab] = useState<ConceptCharacterSubtab>(() => storedUiPrefs.conceptCharacterSubtab || 'base_ref');
    const [conceptEnvironmentSubtab, setConceptEnvironmentSubtab] = useState<ConceptEnvironmentSubtab>(() => storedUiPrefs.conceptEnvironmentSubtab || 'base_ref');
    const [conceptPropSubtab, setConceptPropSubtab] = useState<ConceptPropSubtab>(() => storedUiPrefs.conceptPropSubtab || 'base_ref');
    const [conceptBrandingSubtab, setConceptBrandingSubtab] = useState<ConceptBrandingSubtab>(() => storedUiPrefs.conceptBrandingSubtab || 'base_ref');
    // While references render one after another the page used to stay on its tab, so it looked stuck.
    // Follow the work: if nothing on the open tab is rendering but something on another tab is, open that tab.
    useEffect(() => {
        const tabFor = (type: string): ConceptEntityTab | null => (type === 'character' ? 'characters' : type === 'environment' ? 'environments' : type === 'prop' ? 'props' : type === 'product' ? 'branding' : null);
        const busy = references.filter((ref) => ref.isGenerating).map((ref) => tabFor(ref.type)).filter((tab): tab is ConceptEntityTab => Boolean(tab));
        if (busy.length === 0 || busy.includes(conceptEntityTab)) return;
        setConceptEntityTab(busy[0]);
    }, [references, conceptEntityTab]);
    const [isLoading, setIsLoading] = useState<string | boolean>(false);
    const [error, setErrorState] = useState<string | null>(null);
    // The latest error, readable right away: agent bindings report it instead of a silent "done".
    const lastErrorRef = useRef<string | null>(null);
    const pendingReverseRendersRef = useRef<Set<number>>(new Set());
    const setError = useCallback((value: string | null) => {
        lastErrorRef.current = value;
        setErrorState(value);
        // The error banner is at the top of the page; scrolled down, a failure was invisible.
        if (value) requestAnimationFrame(() => phaseScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }));
    }, []);
    // An error belongs to the project it happened in.
    useEffect(() => { setError(null); }, [projectPath, setError]);
    const [scriptInputMode, setScriptInputMode] = useState<'paste' | 'generate'>('paste');
    const [scriptGenerationPrompt, setScriptGenerationPrompt] = useState('');

    useEffect(() => {
        if (!canGenerateScript && scriptInputMode === 'generate') {
            setScriptInputMode('paste');
        }
    }, [canGenerateScript, scriptInputMode]);

    // Initialize with persisted type or default to trailer
    const [scriptLength, setScriptLength] = useState<ScriptLength>(storyBible.projectType || 'trailer');
    const [scriptWritingMode, setScriptWritingMode] = useState<'fast' | 'slow'>('fast');

    const [referenceImageModel, setReferenceImageModel] = useState<ReferenceImageModel>(() => {
        if (storedUiPrefs.referenceImageModel) return storedUiPrefs.referenceImageModel;
        const preferred = getPreferredImageModel();
        return preferred && isReferenceImageModel(preferred) ? preferred : getDefaultHubImageModel();
    });
    const [environmentWorldModel, setEnvironmentWorldModel] = useState<MarbleModel>(DEFAULT_WORLD_MODEL_ID);
    const environmentWorldModelOptions = useMemo(() => getWorldModelOptionsForProvider('worldlabs'), []);
    const [isReferenceModelDropdownOpen, setIsReferenceModelDropdownOpen] = useState(false);
    const [isStoryboardModelDropdownOpen, setIsStoryboardModelDropdownOpen] = useState(false);
    const [isFilmingModelDropdownOpen, setIsFilmingModelDropdownOpen] = useState(false);
    const [marketingImageModel, setMarketingImageModel] = useState<MarketingImageModel>(() => storedUiPrefs.marketingImageModel || getDefaultHubImageModel());
    const [videoModel, setVideoModel] = useState<FilmingVideoModel>(() => storedUiPrefs.videoModel || getDefaultHubVideoModel());
    const [videoDurationSeconds, setVideoDurationSeconds] = useState<number>(() => videoModel === 'custom-video' && getCustomVideoAdapterConfig().protocol === 'veo-studio' ? 8 : 5);
    useEffect(() => {
        if (videoModel === 'custom-video' && getCustomVideoAdapterConfig().protocol === 'veo-studio') setVideoDurationSeconds(8);
    }, [videoModel]);
    const [ltxAspectRatio, setLtxAspectRatio] = useState<'16:9' | '9:16'>('16:9');
    const [ltxFps, setLtxFps] = useState<24 | 25 | 48 | 50>(24);
    const [ltxCameraMotion, setLtxCameraMotion] = useState<'none' | 'low' | 'medium' | 'high'>('medium');
    const [ltxGenerateAudio, setLtxGenerateAudio] = useState<boolean>(true);
    const [pVideoAspectRatio, setPVideoAspectRatio] = useState<'16:9' | '9:16' | '4:3' | '3:4' | '3:2' | '2:3' | '1:1'>('16:9');
    const [pVideoFps, setPVideoFps] = useState<24 | 48>(24);
    const [pVideoDraftMode, setPVideoDraftMode] = useState<boolean>(false);
    const [pVideoPromptUpsampling, setPVideoPromptUpsampling] = useState<boolean>(true);
    const [klingAspectRatio, setKlingAspectRatio] = useState<'16:9' | '9:16' | '1:1'>('16:9');
    const [klingGenerateAudio, setKlingGenerateAudio] = useState<boolean>(true);
    const [klingShotType, setKlingShotType] = useState<'static' | 'dynamic' | 'customize' | 'intelligent'>('dynamic');
    const [klingNegativePrompt, setKlingNegativePrompt] = useState<string>('');
    const [klingCfgScale, setKlingCfgScale] = useState<number>(0.5);
    const [klingVoiceIdsText, setKlingVoiceIdsText] = useState<string>('');
    const [klingMultiPromptText, setKlingMultiPromptText] = useState<string>('');
    const [klingBindConceptElements, setKlingBindConceptElements] = useState<boolean>(true);
    const [klingUseReferenceVideoForO3, setKlingUseReferenceVideoForO3] = useState<boolean>(false);
    const [veoElementsText, setVeoElementsText] = useState<string>('');
    const [veoBindConceptElements, setVeoBindConceptElements] = useState<boolean>(true);
    const [referenceLoraUrl, setReferenceLoraUrl] = useState<string>('');
    const [referenceLoraScale, setReferenceLoraScale] = useState<number>(0.75);
    const [customCoverageZoneDrafts, setCustomCoverageZoneDrafts] = useState<Record<string, string>>({});
    const isKlingFalVideoModel = videoModel === 'kling-o3-pro-fal' || videoModel === 'kling-v3-pro-i2v-fal' || videoModel === 'kling-v3-pro-t2v-fal';
    const isKlingFalV3Model = videoModel === 'kling-v3-pro-i2v-fal' || videoModel === 'kling-v3-pro-t2v-fal';
    const isTextOnlyVideoModel = videoModel === 'grok-video' || videoModel === 'seedance-25-t2v-fal' || videoModel === 'kling-v3-pro-t2v-fal' || videoModel === 'wan-v27-t2v-fal' || videoModel === 'flux-3-t2v-fal' || videoModel === 'happy-horse-t2v-fal' || videoModel === 'p-video' || (videoModel.startsWith(CUSTOM_ENDPOINT_PREFIX) && !endpointFrames(videoModel).start);
    const supportsAudioDrivenFilmingModel = videoModel === 'aurora-fal' || videoModel === 'ltx-audio' || videoModel === 'p-video' || videoModel === 'ltx-23-pro' || videoModel === 'wan-v27-t2v-fal' || videoModel === 'wan-v27-i2v-fal' || (videoModel === 'seedance-2-omni-fal' || videoModel === 'seedance-25-ref-fal');
    const requiresShotAudio = videoModel === 'aurora-fal' || videoModel === 'ltx-audio';
    const isSeedanceStoryboardPanelModel = videoModel === 'seedance' || videoModel === 'seedance-2-fal' || videoModel === 'seedance-25-i2v-fal';
    const [referenceAspectRatio, setReferenceAspectRatio] = useState<AspectRatioOption>('16:9');
    // A production format brings its frame: Microdrama storyboards in 9:16, a feature in 16:9.
    useEffect(() => {
        if (!storyBible.productionFormat) return;
        const formatAspect = getProductionFormat(storyBible.productionFormat).aspectRatio as AspectRatioOption | undefined;
        if (formatAspect) setReferenceAspectRatio(formatAspect);
    }, [storyBible.productionFormat]);
    const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
    const seedreamSize = imageSize === '4K' ? '4K' : '2K';
    const [useGeminiContextMemory, setUseGeminiContextMemory] = useState<boolean>(() => storedUiPrefs.useGeminiContextMemory ?? true);
    // Which model does the vision review (APP-502). 'inherit' follows the default saved for all projects.
    const [visionReviewSelection, setVisionReviewSelection] = useState<VisionReviewSelection>(() => storedUiPrefs.visionReviewSelection ?? 'inherit');
    const [visionReviewDefault, setVisionReviewDefault] = useState<VisionReviewSelection>(() => readVisionReviewDefault());
    // Which model ranks a shot's references (APP-502 phase 2). 'inherit' follows the default saved for all projects.
    const [rankingSelection, setRankingSelection] = useState<RankingSelection>(() => storedUiPrefs.rankingSelection ?? 'inherit');
    const [rankingDefault, setRankingDefault] = useState<RankingSelection>(() => readRankingDefault());
    const [useStoryboardContinuityAutoRefine, setUseStoryboardContinuityAutoRefine] = useState<boolean>(() => storedUiPrefs.useStoryboardContinuityAutoRefine ?? true);
    const [useFilmingContinuityAutoRefine, setUseFilmingContinuityAutoRefine] = useState<boolean>(() => storedUiPrefs.useFilmingContinuityAutoRefine ?? true);
    const [geminiContextShotId, setGeminiContextShotId] = useState<number | null>(null);
    const [geminiFilmingContextShotId, setGeminiFilmingContextShotId] = useState<number | null>(null);
    const [geminiContinuityReviewRunning, setGeminiContinuityReviewRunning] = useState(false);
    const [videoReviewRunningShots, setVideoReviewRunningShots] = useState<number[]>([]);
    const [visualStyle, setVisualStyle] = useState(storyBible.selectedStyle || '');
    const [directorPersona, setDirectorPersona] = useState(storyBible.directorPersona || 'none');
    const [directorPersonaPromptOverride, setDirectorPersonaPromptOverride] = useState(storyBible.directorPersonaPrompt || '');
    const [shotPersonaFilter, setShotPersonaFilter] = useState<string>('all');
    const [storyboardSceneView, setStoryboardSceneView] = useState<'selected' | 'all'>('selected');
    const [directorSceneTargetMode, setDirectorSceneTargetMode] = useState<DirectorSceneTargetMode>(() => storedUiPrefs.directorSceneTargetMode || 'all');
    const [directorSceneRangeStart, setDirectorSceneRangeStart] = useState(() => storedUiPrefs.directorSceneRangeStart || '1');
    const [directorSceneRangeEnd, setDirectorSceneRangeEnd] = useState(() => storedUiPrefs.directorSceneRangeEnd || '1');
    const [directorSceneListInput, setDirectorSceneListInput] = useState(() => storedUiPrefs.directorSceneListInput || '');
    const [personaImportOpen, setPersonaImportOpen] = useState(false);
    const [personaImportText, setPersonaImportText] = useState('');
    const [personaImportError, setPersonaImportError] = useState<string | null>(null);
    const [showPresets, setShowPresets] = useState(false);
    const [reviewFeedback, setReviewFeedback] = useState<ReviewFeedback | null>(null);
    const [cameraPresetId, setCameraPresetId] = useState('auto');
    const [lensPresetId, setLensPresetId] = useState('auto');
    const [personaPresetName, setPersonaPresetName] = useState('');
    const [personaPresetPersonaId, setPersonaPresetPersonaId] = useState(directorPersona || 'none');
    const [personaPresetCameraId, setPersonaPresetCameraId] = useState(cameraPresetId);
    const [personaPresetLensId, setPersonaPresetLensId] = useState(lensPresetId);
    // "My lenses" (APP-195): the built-in lenses plus the ones saved on this computer; a project also keeps the ones its shots use.
    const [customLensList, setCustomLensList] = useState(() => loadCustomLenses());
    const LENS_PRESETS = useMemo(() => mergedLensPresets(LENS_PRESETS_BUILT_IN, customLensList) as LensPreset[], [customLensList]);
    useEffect(() => {
        if (importProjectCustomCamera(storyBible.customCamera)) setCustomLensList(loadCustomLenses());
    }, [storyBible.customCamera]);
    useEffect(() => {
        const used = usedCustomCamera(shotPrompts, loadCustomMovements(), loadCustomLenses());
        const kept = used.movements.length || used.lenses.length ? used : undefined;
        if (!sameCustomCamera(kept, storyBible.customCamera)) setStoryBible(prev => ({ ...prev, customCamera: kept }));
    }, [shotPrompts, storyBible.customCamera, customLensList, setStoryBible]);
    const [personaPresetLightingId, setPersonaPresetLightingId] = useState(LIGHTING_PRESETS[0]?.id || 'golden');
    const [activeInpaintShotId, setActiveInpaintShotId] = useState<number | null>(null);
    const [activeKlingPanelShotId, setActiveKlingPanelShotId] = useState<number | null>(null);
    const [buildingKlingPanelShotIds, setBuildingKlingPanelShotIds] = useState<number[]>([]);

    useEffect(() => {
        if (!allowedPhaseIds.includes(activePhase)) {
            setActivePhase(initialPhaseValue);
        }
    }, [activePhase, allowedPhaseIds, initialPhaseValue]);

    useEffect(() => {
        if (teamMode) return;
        if (!requestedPhase) {
            lastAppliedRequestedPhaseRef.current = null;
            return;
        }
        if (!allowedPhaseIds.includes(requestedPhase)) {
            return;
        }
        if (lastAppliedRequestedPhaseRef.current === requestedPhase) {
            return;
        }
        lastAppliedRequestedPhaseRef.current = requestedPhase;
        if (requestedPhase !== activePhase) {
            setActivePhase(requestedPhase);
        }
    }, [activePhase, allowedPhaseIds, requestedPhase]);

    useEffect(() => {
        const prefs = readProjectHubUiPrefs(uiPrefsScope);
        // Explicit navigation (including Studio Connect / MCP) takes precedence over
        // the page remembered for an ordinary project reopen.
        if (!requestedPhase && prefs.activePhase && allowedPhaseIds.includes(prefs.activePhase)) {
            setActivePhase(prefs.activePhase);
        }
        if (prefs.conceptEntityTab) {
            setConceptEntityTab(prefs.conceptEntityTab);
        }
        if (prefs.conceptCharacterSubtab) {
            setConceptCharacterSubtab(prefs.conceptCharacterSubtab);
        }
        if (prefs.conceptEnvironmentSubtab) {
            setConceptEnvironmentSubtab(prefs.conceptEnvironmentSubtab);
        }
        if (prefs.conceptPropSubtab) {
            setConceptPropSubtab(prefs.conceptPropSubtab);
        }
        if (prefs.conceptBrandingSubtab) {
            setConceptBrandingSubtab(prefs.conceptBrandingSubtab);
        }
        const preferredImageModel = getPreferredImageModel();
        setReferenceImageModel(prefs.referenceImageModel || (preferredImageModel && isReferenceImageModel(preferredImageModel) ? preferredImageModel : getDefaultHubImageModel()));
        setMarketingImageModel(prefs.marketingImageModel || getDefaultHubImageModel());
        setVideoModel(prefs.videoModel || getDefaultHubVideoModel());
        if (prefs.directorSceneTargetMode) {
            setDirectorSceneTargetMode(prefs.directorSceneTargetMode);
        }
        if (typeof prefs.directorSceneRangeStart === 'string') {
            setDirectorSceneRangeStart(prefs.directorSceneRangeStart);
        }
        if (typeof prefs.directorSceneRangeEnd === 'string') {
            setDirectorSceneRangeEnd(prefs.directorSceneRangeEnd);
        }
        if (typeof prefs.directorSceneListInput === 'string') {
            setDirectorSceneListInput(prefs.directorSceneListInput);
        }
        if (prefs.visionReviewSelection) {
            setVisionReviewSelection(prefs.visionReviewSelection);
        }
        if (prefs.rankingSelection) {
            setRankingSelection(prefs.rankingSelection);
        }
        if (typeof prefs.useGeminiContextMemory === 'boolean') {
            setUseGeminiContextMemory(prefs.useGeminiContextMemory);
        }
        if (typeof prefs.useStoryboardContinuityAutoRefine === 'boolean') {
            setUseStoryboardContinuityAutoRefine(prefs.useStoryboardContinuityAutoRefine);
        }
        if (typeof prefs.useFilmingContinuityAutoRefine === 'boolean') {
            setUseFilmingContinuityAutoRefine(prefs.useFilmingContinuityAutoRefine);
        }
    }, [allowedPhaseIds, uiPrefsScope]);

    useEffect(() => subscribeAiProviderDefaults(() => {
        const savedModels = readProjectHubUiPrefs(uiPrefsScope);
        const preferredImageModel = getPreferredImageModel();
        if (!savedModels.referenceImageModel) {
            setReferenceImageModel(preferredImageModel && isReferenceImageModel(preferredImageModel) ? preferredImageModel : getDefaultHubImageModel());
        }
        if (!savedModels.marketingImageModel) setMarketingImageModel(getDefaultHubImageModel());
        if (!savedModels.videoModel) setVideoModel(getDefaultHubVideoModel());
    }), [uiPrefsScope]);

    useEffect(() => {
        if (teamMode) return;
        if (lastSavedPrefsScope.current !== uiPrefsScope) {
            lastSavedPrefsScope.current = uiPrefsScope;
            return;
        }
        const savedModels = readProjectHubUiPrefs(uiPrefsScope);
        const preferredImageModel = getPreferredImageModel();
        const initialReferenceModel = preferredImageModel && isReferenceImageModel(preferredImageModel) ? preferredImageModel : getDefaultHubImageModel();
        writeProjectHubUiPrefs(uiPrefsScope, {
            activePhase,
            conceptEntityTab,
            conceptCharacterSubtab,
            conceptEnvironmentSubtab,
            conceptPropSubtab,
            conceptBrandingSubtab,
            ...((savedModels.referenceImageModel || referenceImageModel !== initialReferenceModel) ? { referenceImageModel } : {}),
            ...((savedModels.marketingImageModel || marketingImageModel !== getDefaultHubImageModel()) ? { marketingImageModel } : {}),
            ...((savedModels.videoModel || videoModel !== getDefaultHubVideoModel()) ? { videoModel } : {}),
            directorSceneTargetMode,
            directorSceneRangeStart,
            directorSceneRangeEnd,
            directorSceneListInput,
            useGeminiContextMemory,
            useStoryboardContinuityAutoRefine,
            useFilmingContinuityAutoRefine,
            visionReviewSelection,
            rankingSelection,
            selectedSceneNumber: hubSceneNumber,
        });
    }, [
        hubSceneNumber,
        activePhase,
        conceptBrandingSubtab,
        conceptCharacterSubtab,
        conceptEntityTab,
        conceptEnvironmentSubtab,
        conceptPropSubtab,
        marketingImageModel,
        referenceImageModel,
        uiPrefsScope,
        videoModel,
        directorSceneTargetMode,
        directorSceneRangeStart,
        directorSceneRangeEnd,
        directorSceneListInput,
        useGeminiContextMemory,
        useStoryboardContinuityAutoRefine,
        useFilmingContinuityAutoRefine,
        visionReviewSelection,
        rankingSelection,
    ]);
    const [activeRelight, setActiveRelight] = useState<{ target: RelightTarget; imageUrl: string; title: string } | null>(null);
    const [relightModel, setRelightModel] = useState<RelightModel>('gemini');
    const [veoJobStatus, setVeoJobStatus] = useState('');
    const [relightPresetId, setRelightPresetId] = useState(RELIGHT_PRESETS[0]?.id || 'neutral');
    const [relightDirectionId, setRelightDirectionId] = useState(RELIGHT_DIRECTIONS[0]?.id || 'front');
    const [relightIntensity, setRelightIntensity] = useState(0.7);
    const [relightSoftness, setRelightSoftness] = useState(0.6);
    const [relightColor, setRelightColor] = useState('#ffffff');
    const [relightEnvironment, setRelightEnvironment] = useState('');
    const [relightNotes, setRelightNotes] = useState('');
    const [relightStatus, setRelightStatus] = useState<string | null>(null);
    const [relightIsRunning, setRelightIsRunning] = useState(false);
    const [activeAngleShotId, setActiveAngleShotId] = useState<number | null>(null);
    const [extraShotIdea, setExtraShotIdea] = useState('');
    const [extraShotInsertAfter, setExtraShotInsertAfter] = useState<number>(1);
    const [extraShotSuggestions, setExtraShotSuggestions] = useState<ReferenceSuggestion[]>([]);
    const [isGeneratingExtraShot, setIsGeneratingExtraShot] = useState(false);
    const [fullResView, setFullResView] = useState<{ url: string; title?: string } | null>(null);
    const [compareState, setCompareState] = useState<{ shotId: number; leftIndex: number; rightIndex: number } | null>(null);
    const [elevenLabsVoices, setElevenLabsVoices] = useState<ElevenLabsVoice[]>([]);
    const [hubVoiceEndpoint, setHubVoiceEndpoint] = useState(() => loadHubVoiceEndpoint());
    const [voiceListStatus, setVoiceListStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
    const [voiceListError, setVoiceListError] = useState<string | null>(null);
    const [activeCharacterSheetId, setActiveCharacterSheetId] = useState<string | null>(null);
    const activeShotActivity = useMemo<number | null>(() => {
        if (typeof activeAngleShotId === 'number') return activeAngleShotId;
        if (typeof activeKlingPanelShotId === 'number') return activeKlingPanelShotId;
        if (typeof activeInpaintShotId === 'number') return activeInpaintShotId;
        if (activeRelight?.target.kind === 'shot') return activeRelight.target.shot;
        return null;
    }, [activeAngleShotId, activeInpaintShotId, activeKlingPanelShotId, activeRelight]);

    useEffect(() => {
        onActivityChange?.({
            activePhase,
            activeShotNumber: activeShotActivity,
        });
    }, [activePhase, activeShotActivity, onActivityChange]);

    const scriptSceneBlocks = useMemo(() => splitScriptIntoSceneBlocks(storyBible.script || ''), [storyBible.script]);
    const burstScenes = useMemo(() => listBurstScenes(shotPrompts, scriptSceneBlocks).filter((scene) => scene.shotCount > 0), [shotPrompts, scriptSceneBlocks]);
    const detectedScriptSceneCount = scriptSceneBlocks.length;
    const directorSceneSelectionEnabled = detectedScriptSceneCount > 1;
    const directorSceneScope = useMemo(() => {
        const fullScript = (storyBible.script || '').trim();
        const allSummary = detectedScriptSceneCount > 0
            ? `All scenes (${detectedScriptSceneCount})`
            : 'All scenes';

        if (!directorSceneSelectionEnabled || directorSceneTargetMode === 'all') {
            return {
                isScoped: false,
                scopedScript: fullScript,
                selectedSceneNumbers: scriptSceneBlocks.map((scene) => scene.sceneNumber),
                localToGlobalSceneMap: new Map<number, number>(),
                summary: allSummary,
                parseError: null as string | null,
            };
        }

        if (detectedScriptSceneCount === 0) {
            return {
                isScoped: false,
                scopedScript: fullScript,
                selectedSceneNumbers: [] as number[],
                localToGlobalSceneMap: new Map<number, number>(),
                summary: allSummary,
                parseError: 'No scenes detected in the script. Use "All scenes" or add scene headings.',
            };
        }

        let sceneNumbers: number[] = [];
        if (directorSceneTargetMode === 'range') {
            const start = Number.parseInt(directorSceneRangeStart, 10);
            const end = Number.parseInt(directorSceneRangeEnd, 10);
            if (!Number.isFinite(start) || !Number.isFinite(end)) {
                return {
                    isScoped: false,
                    scopedScript: fullScript,
                    selectedSceneNumbers: [] as number[],
                    localToGlobalSceneMap: new Map<number, number>(),
                    summary: allSummary,
                    parseError: 'Scene range is invalid. Example: 12 to 34.',
                };
            }
            const min = Math.min(start, end);
            const max = Math.max(start, end);
            if (min <= 0 || max > detectedScriptSceneCount) {
                return {
                    isScoped: false,
                    scopedScript: fullScript,
                    selectedSceneNumbers: [] as number[],
                    localToGlobalSceneMap: new Map<number, number>(),
                    summary: allSummary,
                    parseError: `Scene range must stay between 1 and ${detectedScriptSceneCount}.`,
                };
            }
            sceneNumbers = Array.from({ length: max - min + 1 }, (_, i) => min + i);
        } else {
            const parsedList = parseSceneListInput(directorSceneListInput, detectedScriptSceneCount);
            if (parsedList.invalidTokens.length > 0) {
                return {
                    isScoped: false,
                    scopedScript: fullScript,
                    selectedSceneNumbers: [] as number[],
                    localToGlobalSceneMap: new Map<number, number>(),
                    summary: allSummary,
                    parseError: `Invalid scene list tokens: ${parsedList.invalidTokens.join(', ')}`,
                };
            }
            if (parsedList.outOfRange.length > 0) {
                return {
                    isScoped: false,
                    scopedScript: fullScript,
                    selectedSceneNumbers: [] as number[],
                    localToGlobalSceneMap: new Map<number, number>(),
                    summary: allSummary,
                    parseError: `Some scenes are out of range (max ${detectedScriptSceneCount}).`,
                };
            }
            sceneNumbers = parsedList.sceneNumbers;
        }

        if (sceneNumbers.length === 0) {
            return {
                isScoped: false,
                scopedScript: fullScript,
                selectedSceneNumbers: [] as number[],
                localToGlobalSceneMap: new Map<number, number>(),
                summary: allSummary,
                parseError: 'Select at least one scene.',
            };
        }

        const selectedSet = new Set(sceneNumbers);
        const selectedBlocks = scriptSceneBlocks.filter((scene) => selectedSet.has(scene.sceneNumber));
        const orderedSceneNumbers = selectedBlocks.map((scene) => scene.sceneNumber);
        const scopedScript = selectedBlocks
            .map((scene) => scene.text.trim())
            .filter(Boolean)
            .join('\n\n')
            .trim();
        if (!scopedScript) {
            return {
                isScoped: false,
                scopedScript: fullScript,
                selectedSceneNumbers: [] as number[],
                localToGlobalSceneMap: new Map<number, number>(),
                summary: allSummary,
                parseError: 'Could not build a scoped script from the selected scenes.',
            };
        }

        const localToGlobalSceneMap = new Map<number, number>();
        orderedSceneNumbers.forEach((sceneNumber, index) => {
            localToGlobalSceneMap.set(index + 1, sceneNumber);
        });

        return {
            isScoped: true,
            scopedScript,
            selectedSceneNumbers: orderedSceneNumbers,
            localToGlobalSceneMap,
            summary: `Scenes ${formatSceneNumberRanges(orderedSceneNumbers)} (${orderedSceneNumbers.length}/${detectedScriptSceneCount})`,
            parseError: null as string | null,
        };
    }, [
        detectedScriptSceneCount,
        directorSceneListInput,
        directorSceneRangeEnd,
        directorSceneRangeStart,
        directorSceneSelectionEnabled,
        directorSceneTargetMode,
        scriptSceneBlocks,
        storyBible.script,
    ]);
    const mapDirectorScopedSceneNumber = useCallback((sceneNumber?: number) => {
        if (!Number.isFinite(sceneNumber)) return undefined;
        const normalized = Number(sceneNumber);
        if (!directorSceneScope.isScoped) return normalized;
        return directorSceneScope.localToGlobalSceneMap.get(normalized) || normalized;
    }, [directorSceneScope]);

    useEffect(() => {
        if (detectedScriptSceneCount <= 0) return;
        setDirectorSceneRangeStart((prev) => {
            const parsed = Number.parseInt(prev, 10);
            if (!Number.isFinite(parsed) || parsed <= 0 || parsed > detectedScriptSceneCount) return '1';
            return prev;
        });
        setDirectorSceneRangeEnd((prev) => {
            const parsed = Number.parseInt(prev, 10);
            if (!Number.isFinite(parsed) || parsed <= 0 || parsed > detectedScriptSceneCount) {
                return String(detectedScriptSceneCount);
            }
            return prev;
        });
    }, [detectedScriptSceneCount]);

    useEffect(() => {
        if (directorSceneTargetMode !== 'range') return;
        if (detectedScriptSceneCount <= 1) return;
        if (directorSceneRangeStart === '1' && directorSceneRangeEnd === '1') {
            setDirectorSceneRangeEnd(String(detectedScriptSceneCount));
        }
    }, [detectedScriptSceneCount, directorSceneRangeEnd, directorSceneRangeStart, directorSceneTargetMode]);

    useEffect(() => {
        if (!directorSceneSelectionEnabled && directorSceneTargetMode !== 'all') {
            setDirectorSceneTargetMode('all');
        }
    }, [directorSceneSelectionEnabled, directorSceneTargetMode]);

    const directorPersonas = useMemo(() => {
        const custom = normalizeCustomPersonas(storyBible.directorPersonas || []);
        const byId = new Map<string, DirectorPersona>();
        BASE_DIRECTOR_PERSONAS.forEach((persona) => byId.set(persona.id, persona));
        custom.forEach((persona) => {
            if (!byId.has(persona.id)) {
                byId.set(persona.id, persona);
            }
        });
        return Array.from(byId.values());
    }, [storyBible.directorPersonas]);
    const personaPresets = storyBible.directorPersonaPresets || [];
    const previousShotMap = useMemo(() => {
        const sorted = screenOrder(shotPrompts);
        const map = new Map<number, ShotPrompt | undefined>();
        let prev: ShotPrompt | undefined;
        sorted.forEach((shot) => {
            map.set(shot.shot, prev);
            prev = shot;
        });
        return map;
    }, [shotPrompts]);
    const directorPersonaMeta = directorPersonas.find((item) => item.id === directorPersona) || directorPersonas[0];
    const directorPersonaPrompt = buildDirectorPersonaPrompt(directorPersonas, directorPersona, directorPersonaPromptOverride);
    // World → Look (style presets + art direction notes) is part of the project's style, not a separate note.
    const worldLook = useMemo(() => {
        const base = buildWorldLook(storyBible.worldbuilding, RICH_STYLE_PRESETS);
        // The Moodboard's palette, lighting and composition notes are part of the look too.
        const mood = moodboardLook(storyBible.categorizedMoodboard);
        if (mood.direction.length === 0 && mood.never.length === 0) return base;
        return { style: joinStyleParts(base.style, mood.direction.join(', ')), never: Array.from(new Set([...base.never, ...mood.never])) };
    }, [storyBible.worldbuilding, storyBible.categorizedMoodboard]);
    // The film look sits between the art style and the world look: how the picture is rendered, never what it shows.
    const filmLookPrompt = useMemo(() => buildFilmLookPrompt(storyBible.filmLook), [storyBible.filmLook]);
    // A film look locked before its text was stored is frozen the first time the project is open (APP-206).
    useEffect(() => {
        const stored = storyBible.filmLook;
        if (stored?.locked && !stored.lockedPrompt) {
            const frozen = normalizeFilmLook(stored);
            if (frozen.lockedPrompt) updateBible({ filmLook: frozen });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storyBible.filmLook]);
    const projectStyle = joinStyleParts(buildStylePrompt(visualStyle), filmLookPrompt, worldLook.style);
    const styleLock = useMemo(() => resolveStyleLock(visualStyle, worldLook.style), [visualStyle, worldLook.style]);
    const [styleTab, setStyleTab] = useState<'art' | 'film'>('art');
    const stylePrompt = [projectStyle, directorPersonaPrompt].filter(Boolean).join(', ');
    // A shot can leave the project film look or change its strength (APP-150): its style is built with its own film look text.
    // With the project's scene switch on (APP-150, part 2) every shot gets its own film look text, with a sentence for its kind of scene.
    const shotFilmLookDiffers = (shot: ShotPrompt) => Boolean(shot.filmLookOverride) || Boolean(storyBible.filmLook?.sceneAdapt);
    const projectStyleForShot = (shot: ShotPrompt) => shotFilmLookDiffers(shot)
        ? joinStyleParts(buildStylePrompt(visualStyle), buildShotFilmLookPrompt(storyBible.filmLook, shot.filmLookOverride, shot), worldLook.style)
        : projectStyle;
    const stylePromptForShot = (shot: ShotPrompt) => shotFilmLookDiffers(shot)
        ? [projectStyleForShot(shot), directorPersonaPrompt].filter(Boolean).join(', ')
        : stylePrompt;
    /**
     * The style sentence for a picture of one character or one object: the look and the palette, without the Moodboard's
     * lighting and composition notes. Those describe a scene ("close cosy details in the bell room"), and with them a
     * picture of a bell or a handbell came back dressed as that room, with people and birds in it.
     */
    const referenceStylePrompt = (type: ReferenceItem['type']): string => {
        // A place picture gets the look without the words that make the model add people ("family animation", "characters with large expressive eyes").
        if (type === 'environment') return forObjectPicture(stylePrompt) || stylePrompt;
        const lookOnly = moodboardLook(storyBible.categorizedMoodboard, MOODBOARD_LOOK_ONLY_CATEGORIES).direction;
        const world = buildWorldLook(storyBible.worldbuilding, RICH_STYLE_PRESETS);
        const style = joinStyleParts(buildStylePrompt(visualStyle), filmLookPrompt, lookOnly.length ? joinStyleParts(world.style, lookOnly.join(', ')) : world.style);
        // A picture of an object also leaves out the parts of the style line that talk about characters.
        return [type === 'character' ? withoutTextCues(style) : forObjectLook(style), directorPersonaPrompt].filter(Boolean).join(', ');
    };
    /** The text a prop or product picture is made from; undefined for other references. */
    const finalReferencePrompt = (reference: ReferenceItem): string | undefined =>
        reference.type === 'prop' || reference.type === 'product' ? buildObjectPicturePrompt(reference, { look: referenceStylePrompt(reference.type) }) : undefined;
    /** What the LLMs that write image prompts get as "Visual Style": the look, how the model reads prompts, what to keep out. */
    const neverShowLine = worldLook.never.length > 0 ? `Never show: ${worldLook.never.join('; ')}.` : '';
    const imagePromptBrief = (model: string) => [stylePrompt, promptStyleGuide(model, 'image', styleLock), neverShowLine].filter(Boolean).join('\n');
    /** The same for writers that are not tied to one image model (shot lists, the Director). The lock travels as the writer note. */
    const styleForWriters = (style: string) => [style, styleLock ? styleLockWriterNote(styleLock) : '', neverShowLine].filter(Boolean).join('\n');
    const getShotPersonaId = useCallback(
        (shot: ShotPrompt) => shot.directorPersonaOverride || directorPersona,
        [directorPersona],
    );
    const filteredPersonaShots = useMemo(() => {
        if (shotPersonaFilter === 'all') return shotPrompts;
        return shotPrompts.filter((shot) => getShotPersonaId(shot) === shotPersonaFilter);
    }, [shotPersonaFilter, shotPrompts, getShotPersonaId]);
    const continuityReviewedShots = useMemo(
        () => shotPrompts.filter((shot) => Boolean(shot.continuityReview)),
        [shotPrompts],
    );
    const continuityPriorityQueue = useMemo(
        () => [...shotPrompts]
            .filter((shot) => shot.continuityReview && shot.continuityReview.status !== 'aligned')
            .sort((a, b) => {
                const priorityDelta = (b.continuityReview?.priority || 0) - (a.continuityReview?.priority || 0);
                if (priorityDelta !== 0) return priorityDelta;
                return a.shot - b.shot;
            }),
        [shotPrompts],
    );
    const continuityPriorityRankMap = useMemo(
        () => new Map(continuityPriorityQueue.map((shot, index) => [shot.shot, index + 1])),
        [continuityPriorityQueue],
    );
    const continuityReviewStats = useMemo(() => {
        const aligned = continuityReviewedShots.filter((shot) => shot.continuityReview?.status === 'aligned').length;
        const watch = continuityReviewedShots.filter((shot) => shot.continuityReview?.status === 'watch').length;
        const drift = continuityReviewedShots.filter((shot) => shot.continuityReview?.status === 'drift').length;
        const averageScore = continuityReviewedShots.length > 0
            ? Math.round(
                continuityReviewedShots.reduce((sum, shot) => sum + (shot.continuityReview?.score || 0), 0) / continuityReviewedShots.length,
            )
            : null;
        const latestReviewedAt = continuityReviewedShots
            .map((shot) => shot.continuityReview?.reviewedAt || '')
            .filter(Boolean)
            .sort()
            .pop() || null;
        return {
            aligned,
            watch,
            drift,
            averageScore,
            latestReviewedAt,
        };
    }, [continuityReviewedShots]);
    const selectedSceneWallScene = useMemo(() => {
        if (!canUseSceneWall || !sceneWallEnabled || !sceneWallState?.scenes?.length) return null;
        const selected = sceneWallState.scenes.find((scene) => scene.id === sceneWallState.selectedSceneId);
        if (selected) return selected;
        return sceneWallState.scenes.find((scene) => !scene.parked) || sceneWallState.scenes[0] || null;
    }, [canUseSceneWall, sceneWallEnabled, sceneWallState]);
    const sceneWallShotSceneMap = useMemo(() => {
        const map = new Map<number, { sceneNumber: number; sceneShotNumber: number }>();
        if (!canUseSceneWall || !sceneWallEnabled || !sceneWallState?.scenes?.length) return map;
        const orderedScenes = [...sceneWallState.scenes]
            .filter((scene) => !scene.parked)
            .sort((a, b) => {
                if (a.order !== b.order) return a.order - b.order;
                return a.sceneNumber - b.sceneNumber;
            });
        orderedScenes.forEach((scene) => {
            const linked = new Set<number>();
            (scene.linkedShotNumbers || []).forEach((value) => {
                if (Number.isFinite(value)) linked.add(Number(value));
            });
            (scene.shotCards || []).forEach((card) => {
                if (Number.isFinite(card.linkedShotNumber)) linked.add(Number(card.linkedShotNumber));
            });
            const orderedLinked = Array.from(linked).sort((a, b) => a - b);
            orderedLinked.forEach((shotNumber, index) => {
                if (!map.has(shotNumber)) {
                    map.set(shotNumber, {
                        sceneNumber: scene.sceneNumber,
                        sceneShotNumber: index + 1,
                    });
                }
            });
        });
        return map;
    }, [canUseSceneWall, sceneWallEnabled, sceneWallState]);
    const storyboardCoveredSceneNumbers = useMemo(() => {
        const covered = new Set<number>();
        shotPrompts.forEach((shot) => {
            if (Number.isFinite(shot.sceneNumber)) {
                covered.add(Number(shot.sceneNumber));
                return;
            }
            const linked = sceneWallShotSceneMap.get(shot.shot);
            if (linked?.sceneNumber) covered.add(Number(linked.sceneNumber));
        });
        return covered;
    }, [sceneWallShotSceneMap, shotPrompts]);
    const missingStoryboardSceneNumbers = useMemo(() => {
        if (detectedScriptSceneCount <= 0) return [] as number[];
        const allSceneNumbers = scriptSceneBlocks.length > 0
            ? scriptSceneBlocks.map((scene) => scene.sceneNumber)
            : Array.from({ length: detectedScriptSceneCount }, (_, index) => index + 1);
        return allSceneNumbers.filter((sceneNumber) => !storyboardCoveredSceneNumbers.has(sceneNumber));
    }, [detectedScriptSceneCount, scriptSceneBlocks, storyboardCoveredSceneNumbers]);
    const selectedSceneNumber = Number.isFinite(selectedSceneWallScene?.sceneNumber)
        ? Number(selectedSceneWallScene?.sceneNumber)
        : null;
    const selectedSceneShotNumbers = useMemo(() => {
        if (!selectedSceneWallScene) return [];
        const linked = new Set<number>();
        (selectedSceneWallScene.linkedShotNumbers || []).forEach((value) => {
            if (Number.isFinite(value)) linked.add(value);
        });
        (selectedSceneWallScene.shotCards || []).forEach((card) => {
            if (Number.isFinite(card.linkedShotNumber)) linked.add(Number(card.linkedShotNumber));
        });
        return Array.from(linked).sort((a, b) => a - b);
    }, [selectedSceneWallScene]);
    const inferredSceneShotIndexByShotNumber = useMemo(() => {
        const map = new Map<number, { sceneNumber: number; sceneShotNumber: number }>();
        const byScene = new Map<number, ShotPrompt[]>();

        shotPrompts.forEach((shot) => {
            if (!Number.isFinite(shot.sceneNumber)) return;
            const sceneNumber = Number(shot.sceneNumber);
            const list = byScene.get(sceneNumber) || [];
            list.push(shot);
            byScene.set(sceneNumber, list);
        });

        byScene.forEach((sceneShots, sceneNumber) => {
            const ordered = [...sceneShots].sort((a, b) => a.shot - b.shot);
            ordered.forEach((shot, index) => {
                const sceneShotNumber = Number.isFinite(shot.sceneShotNumber)
                    ? Number(shot.sceneShotNumber)
                    : index + 1;
                map.set(shot.shot, { sceneNumber, sceneShotNumber });
            });
        });

        sceneWallShotSceneMap.forEach((value, shotNumber) => {
            if (!map.has(shotNumber)) map.set(shotNumber, value);
        });

        return map;
    }, [sceneWallShotSceneMap, shotPrompts]);
    const formatShotLabel = useCallback((shot: {
        shot: number;
        sceneNumber?: number;
        sceneShotNumber?: number;
        shotLabel?: string;
    }) => {
        if (shot.shotLabel && shot.shotLabel.trim()) return shot.shotLabel.trim();
        if (Number.isFinite(shot.sceneNumber) && Number.isFinite(shot.sceneShotNumber)) {
            return `${Number(shot.sceneNumber)}.${Number(shot.sceneShotNumber)}`;
        }
        const inferred = inferredSceneShotIndexByShotNumber.get(shot.shot);
        if (inferred) {
            return `${inferred.sceneNumber}.${inferred.sceneShotNumber}`;
        }
        return String(shot.shot);
    }, [inferredSceneShotIndexByShotNumber]);
    /** Scenes for the chapter strip: Scene Wall cards when active, otherwise the script's scene headings, plus whatever the shots reference. */
    const projectScenes = useMemo(() => {
        type SceneEntry = { sceneNumber: number; slugline: string; sceneId?: string; shotCount: number; frameCount: number; videoCount: number };
        const map = new Map<number, SceneEntry>();
        const add = (sceneNumber: number, slugline: string, sceneId?: string) => {
            if (!Number.isFinite(sceneNumber)) return;
            if (!map.has(sceneNumber)) map.set(sceneNumber, { sceneNumber, slugline, sceneId, shotCount: 0, frameCount: 0, videoCount: 0 });
        };
        const usingWall = Boolean(canUseSceneWall && sceneWallEnabled && sceneWallState?.scenes?.length);
        if (usingWall) {
            [...(sceneWallState?.scenes || [])]
                .filter((scene) => !scene.parked)
                .sort((a, b) => (a.order !== b.order ? a.order - b.order : a.sceneNumber - b.sceneNumber))
                .forEach((scene) => add(scene.sceneNumber, scene.slugline || scene.sceneCode || `Scene ${scene.sceneNumber}`, scene.id));
        } else {
            scriptSceneBlocks.forEach((block) => add(block.sceneNumber, block.slugline));
        }
        shotPrompts.forEach((shot) => {
            const sceneNumber = Number.isFinite(shot.sceneNumber) ? Number(shot.sceneNumber) : sceneWallShotSceneMap.get(shot.shot)?.sceneNumber;
            if (!Number.isFinite(sceneNumber)) return;
            add(Number(sceneNumber), shot.sceneSlugline || `Scene ${sceneNumber}`);
            const entry = map.get(Number(sceneNumber))!;
            entry.shotCount += 1;
            if (shot.imageUrl) entry.frameCount += 1;
            if (shot.videoUrl) entry.videoCount += 1;
        });
        const list = Array.from(map.values());
        return usingWall ? list : list.sort((a, b) => a.sceneNumber - b.sceneNumber);
    }, [canUseSceneWall, sceneWallEnabled, sceneWallState, scriptSceneBlocks, shotPrompts, sceneWallShotSceneMap]);
    const sceneNavigationAvailable = projectScenes.length > 1;
    const unassignedShotCount = useMemo(
        () => shotPrompts.filter((shot) => !Number.isFinite(shot.sceneNumber) && !sceneWallShotSceneMap.has(shot.shot)).length,
        [shotPrompts, sceneWallShotSceneMap],
    );
    /** null = whole script. Storyboard, Filming, Director and "Generate from Script" all follow this. */
    const effectiveSceneNumber: number | null = !sceneNavigationAvailable || storyboardSceneView === 'all'
        ? null
        : (hubSceneNumber ?? selectedSceneNumber ?? null);
    const selectScene = useCallback((sceneNumber: number | null) => {
        // Switching scenes (not least "All", whose shot grid is many times taller than a
        // single scene's) kept whatever scroll position the previous view was at - scrolled
        // down browsing shots, then picking a different tab left "Generate All Shots" and
        // the rest of the toolbar off-screen above instead of landing back at the top.
        phaseScrollRef.current?.scrollTo({ top: 0 });
        if (sceneNumber === null) {
            setStoryboardSceneView('all');
            setHubSceneNumber(null);
            setDirectorSceneTargetMode('all');
            return;
        }
        setHubSceneNumber(sceneNumber);
        setStoryboardSceneView('selected');
        const wallSceneId = projectScenes.find((scene) => scene.sceneNumber === sceneNumber)?.sceneId;
        if (wallSceneId && onChangeSceneWallState && sceneWallState && sceneWallState.selectedSceneId !== wallSceneId) {
            onChangeSceneWallState({ ...sceneWallState, selectedSceneId: wallSceneId, updatedAt: new Date().toISOString() });
        }
        if (scriptSceneBlocks.some((block) => block.sceneNumber === sceneNumber)) {
            setDirectorSceneTargetMode('list');
            setDirectorSceneListInput(String(sceneNumber));
        }
    }, [onChangeSceneWallState, projectScenes, sceneWallState, scriptSceneBlocks]);
    const filterShotsToScene = useCallback((shots: ShotPrompt[]) => {
        if (effectiveSceneNumber === null) return shots;
        const wallSelected = selectedSceneWallScene && selectedSceneWallScene.sceneNumber === effectiveSceneNumber && selectedSceneShotNumbers.length > 0;
        if (wallSelected) {
            const linkedSet = new Set<number>(selectedSceneShotNumbers);
            return shots.filter((shot) => linkedSet.has(shot.shot) || (Number.isFinite(shot.sceneNumber) && Number(shot.sceneNumber) === effectiveSceneNumber));
        }
        return shots.filter((shot) => {
            if (Number.isFinite(shot.sceneNumber)) return Number(shot.sceneNumber) === effectiveSceneNumber;
            return sceneWallShotSceneMap.get(shot.shot)?.sceneNumber === effectiveSceneNumber;
        });
    }, [effectiveSceneNumber, selectedSceneWallScene, selectedSceneShotNumbers, sceneWallShotSceneMap]);
    const storyboardSceneFilteringAvailable = sceneNavigationAvailable;
    const storyboardVisibleShots = useMemo(() => filterShotsToScene(filteredPersonaShots), [filterShotsToScene, filteredPersonaShots]);
    const filmingVisibleShots = storyboardVisibleShots;
    const focusedFilmingShot = filmingVisibleShots.find((entry) => entry.shot === filmingFocusShot) || filmingVisibleShots[0] || null;
    const focusedStoryboardShot = storyboardVisibleShots.find((entry) => entry.shot === storyboardFocusShot) || storyboardVisibleShots[0] || null;
    const storyboardSceneHasNoLinkedShots = storyboardSceneFilteringAvailable
        && storyboardSceneView === 'selected'
        && storyboardVisibleShots.length === 0;
    const selectedLensPreset = LENS_PRESETS.find(preset => preset.id === lensPresetId);
    const isMultiAngleModel = referenceImageModel === 'qwen-multiangle' || referenceImageModel === 'qwen-max-fal-edit';
    const styleReferences = storyBible.styleReferences || [];
    const styleRefsButton = (
        <button type="button" className="style-refs-btn" onClick={() => setStyleRefsOpen(true)} title="Style references: the first one is the style frame sent with every image (Midjourney: --sref)">
            <span className="style-refs-btn__thumbs">
                {styleReferences.slice(0, 4).map((ref) => <img key={ref.id} src={ref.url} alt="" />)}
                {styleReferences.length === 0 && <span className="style-refs-btn__empty">+</span>}
            </span>
            <span>Style{styleReferences.length ? ` · ${styleReferences.length}` : ''}</span>
        </button>
    );
    const midjourneyStyleRefs = (): MidjourneyReference[] => {
        const picked = styleReferences.map((ref) => ({ url: ref.url, name: `${ref.label || ref.source}.png`, role: 'style' as const }));
        if (picked.length > 0) return picked;
        const fallback = (storyBible.categorizedMoodboard?.items || []).find((item) => item.url)?.url || (storyBible.moodboard || []).find((item) => item.url)?.url;
        return fallback ? [{ url: fallback, name: 'moodboard.png', role: 'style' }] : [];
    };
    // The first style reference is the project's style frame: it rides along with every image a
    // reference-capable model renders, because models follow an image far more than a style sentence.
    const styleFrameUrl = styleReferences[0]?.url || '';
    const loadStyleFrame = async (): Promise<{ base64: string; mimeType: string } | null> => {
        if (!styleFrameUrl) return null;
        if (styleFrameCacheRef.current?.url === styleFrameUrl) return styleFrameCacheRef.current.image;
        try {
            const image = await getBase64FromUrl(styleFrameUrl);
            styleFrameCacheRef.current = { url: styleFrameUrl, image };
            return image;
        } catch (error) {
            console.warn('The style frame could not be loaded; rendering without it.', error);
            return null;
        }
    };
    const useFalMultiAngle = referenceImageModel === 'qwen-max-fal-edit';
    const referenceModelLabel = referenceModelName(referenceImageModel);
    const isReferenceModelMultiAngleMode = useCallback((model: ReferenceImageModel) => (
        model === 'qwen-multiangle' || model === 'qwen-max-fal-edit'
    ), []);
    const isReferenceModelBaseImageOnly = useCallback((model: ReferenceImageModel) => (
        model === 'qwen-2511' || isReferenceModelMultiAngleMode(model)
    ), [isReferenceModelMultiAngleMode]);
    const getAgentConceptFallbackModel = useCallback((): ReferenceImageModel => 'gemini-flash', []);
    const KLING_MULTI_FRAME_SLOT_COUNT = 4;
    const getShotFrameGuideSourceUrl = useCallback((shot?: Pick<ShotPrompt, 'imageUrl' | 'startFrameUrl' | 'sketchUrl'> | null) => {
        if (!shot) return undefined;
        return shot.imageUrl || shot.startFrameUrl || shot.sketchUrl || undefined;
    }, []);
    const klingMultiFrameSourceShots = useMemo(() => {
        return [...shotPrompts]
            .sort((a, b) => a.shot - b.shot)
            .filter((shot) => Boolean(getShotFrameGuideSourceUrl(shot)));
    }, [getShotFrameGuideSourceUrl, shotPrompts]);
    const klingMultiFrameSourceMap = useMemo(() => {
        return new Map(klingMultiFrameSourceShots.map((shot) => [shot.shot, shot]));
    }, [klingMultiFrameSourceShots]);

    // Interactive Script Editing States
    const [selectedScriptText, setSelectedScriptText] = useState('');
    const [editInstruction, setEditInstruction] = useState('');
    const [showEditPopup, setShowEditPopup] = useState(false);
    const [plotSuggestions, setPlotSuggestions] = useState<string[]>([]);
    const [styleSuggestions, setStyleSuggestions] = useState<string[]>([]);
    const [scriptReport, setScriptReport] = useState<ScriptQualityReport | null>(null);
    const [scriptDoctorPreview, setScriptDoctorPreview] = useState<ScriptDoctorImprovement | null>(null);
    const [scriptDoctorStatus, setScriptDoctorStatus] = useState<string | null>(null);
    const [isApplyingScriptDoctor, setIsApplyingScriptDoctor] = useState(false);
    const [showMoodboard, setShowMoodboard] = useState(false);
    const [moodboardLinkSummary, setMoodboardLinkSummary] = useState<string | null>(null);
    const [moodboardLinkProgress, setMoodboardLinkProgress] = useState<{ phase: 'analyzing' | 'mapping'; processed: number; total: number } | null>(null);
    const [moodboardLinkReport, setMoodboardLinkReport] = useState<MoodboardLinkReportEntry[]>([]);
    const [newCollaboratorName, setNewCollaboratorName] = useState('');
    const [newCollaboratorRole, setNewCollaboratorRole] = useState<ProjectCollaboratorRole>('editor');
    const [activeChatThreadId, setActiveChatThreadId] = useState('project');
    const [chatMessage, setChatMessage] = useState('');
    const [chatAttachments, setChatAttachments] = useState<ProjectChatAttachment[]>([]);
    const [meetingProvider, setMeetingProvider] = useState<ProjectMeetingProvider>('google-meet');
    const [meetingLabel, setMeetingLabel] = useState('');
    const [meetingUrl, setMeetingUrl] = useState('');
    const [storageProvider, setStorageProvider] = useState<ProjectStorageProvider>('one-drive');
    const [storageLabel, setStorageLabel] = useState('');
    const [storageUrl, setStorageUrl] = useState('');
    const [libraryPicker, setLibraryPicker] = useState<{ isOpen: boolean; target: LibraryTarget | null }>({ isOpen: false, target: null });
    const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([]);
    const [libraryStatus, setLibraryStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
    const [libraryError, setLibraryError] = useState<string | null>(null);
    const [librarySearch, setLibrarySearch] = useState('');
    const [directorTreatment, setDirectorTreatment] = useState<DirectorTreatment | null>(null);
    const [pendingDirectorApply, setPendingDirectorApply] = useState<{
        shots: ShotPrompt[];
        merged: ShotPrompt[];
        treatmentScenes: number[];
        replacedCount: number;
        replacedWithMedia: number;
        preservedCount: number;
        scoped: boolean;
        /** Camera-rule notes on the proposed shots (data/cameraRules.ts); warnings only, they never stop the apply. */
        ruleFindings: RuleFinding[];
    } | null>(null);
    const [activeDirectorSnapshotId, setActiveDirectorSnapshotId] = useState<string | null>(null);
    const [directorSnapshotName, setDirectorSnapshotName] = useState('');
    const [isDirecting, setIsDirecting] = useState(false);
    const [isDirectorVoiceOpen, setIsDirectorVoiceOpen] = useState(false);
    const [isDirectorAudioTranscribing, setIsDirectorAudioTranscribing] = useState(false);
    const [directorAudioTranscript, setDirectorAudioTranscript] = useState('');
    const [directorAudioSourceName, setDirectorAudioSourceName] = useState('');
    const [directorAudioStatus, setDirectorAudioStatus] = useState<string | null>(null);
    const directorStoryboardSnapshots = storyBible.directorStoryboardSnapshots || [];

    useEffect(() => {
        setVisualStyle((prev) => {
            const next = storyBible.selectedStyle || '';
            return prev === next ? prev : next;
        });
    }, [storyBible.selectedStyle]);

    useEffect(() => {
        setDirectorPersona((prev) => {
            const next = storyBible.directorPersona || 'none';
            return prev === next ? prev : next;
        });
    }, [storyBible.directorPersona]);

    useEffect(() => {
        setDirectorPersonaPromptOverride((prev) => {
            const next = storyBible.directorPersonaPrompt || '';
            return prev === next ? prev : next;
        });
    }, [storyBible.directorPersonaPrompt]);

    useEffect(() => {
        if (!directorPersonas.some((persona) => persona.id === directorPersona)) {
            setDirectorPersona('none');
            updateBible({ directorPersona: 'none' });
        }
    }, [directorPersonas, directorPersona]);

    useEffect(() => {
        if (shotPersonaFilter !== 'all' && !directorPersonas.some((persona) => persona.id === shotPersonaFilter)) {
            setShotPersonaFilter('all');
        }
    }, [directorPersonas, shotPersonaFilter]);

    useEffect(() => {
        if (!storyboardSceneFilteringAvailable) {
            setStoryboardSceneView('all');
            return;
        }
        setStoryboardSceneView('selected');
    }, [sceneWallState?.selectedSceneId, storyboardSceneFilteringAvailable]);

    useEffect(() => {
        if (!activeDirectorSnapshotId) return;
        const exists = directorStoryboardSnapshots.some((entry) => entry.id === activeDirectorSnapshotId);
        if (!exists) setActiveDirectorSnapshotId(null);
    }, [activeDirectorSnapshotId, directorStoryboardSnapshots]);

    const scriptFileInputRef = useRef<HTMLInputElement>(null);
    const scriptSceneWallPdfInputRef = useRef<HTMLInputElement>(null);
    const scriptImageInputRef = useRef<HTMLInputElement>(null);
    const directorAudioInputRef = useRef<HTMLInputElement>(null);
    const directorPlanInputRef = useRef<HTMLInputElement>(null);
    const scriptTextAreaRef = useRef<HTMLTextAreaElement>(null);
    const moodboardFileInputRef = useRef<HTMLInputElement>(null);
    const pdfMoodboardInputRef = useRef<HTMLInputElement>(null);
    const chatFileInputRef = useRef<HTMLInputElement>(null);
    const moodboardItems = storyBible.moodboard || [];
    const categorizedMoodboardItems = storyBible.categorizedMoodboard?.items || [];
    const moodboardCount = Math.max(moodboardItems.length, categorizedMoodboardItems.length);
    const collaborators = projectCollaboration?.collaborators || [];
    const chatThreads = projectCollaboration?.chatThreads || [];
    const meetingLinks = projectCollaboration?.meetingLinks || [];
    const storageLinks = projectCollaboration?.storageLinks || [];
    const activeChatThread = useMemo(() => {
        const current = chatThreads.find(thread => thread.id === activeChatThreadId);
        if (current) return current;
        return {
            id: 'project',
            title: 'Project',
            scope: 'project' as const,
            messages: [],
        };
    }, [chatThreads, activeChatThreadId]);
    const chatMessages = activeChatThread.messages || [];
    const canSelectSyncFolder = typeof window !== 'undefined' && !!window.electron?.project;
    const isSyncConfigured = !!projectSync.provider;
    const isInSyncRoot = isPathWithinRoot(projectSync.rootPath, projectPath);
    const syncProviderLabel = projectSync.provider === 'dropbox'
        ? 'Dropbox'
        : projectSync.provider === 'google-drive'
            ? 'Google Drive'
            : 'Not configured';

    const exportState = useSyncExternalStore(subscribeExportState, getExportState, getExportState);
    const timelineName = useMemo(() => {
        const base = projectPath ? projectPath.replace(/[/\\]+$/, '').split(/[/\\]/).pop() : '';
        return base || 'Sequence 01';
    }, [projectPath]);
    const projectProgress = useMemo(() => calculateProjectProgress({
        hasProvider: apiKeyReady,
        referenceCount: Math.max(moodboardCount, references.filter((reference) => Boolean(reference.imageUrl)).length),
        referencesWithoutImage: references.filter((reference) => !reference.voiceOnly && !reference.imageUrl).length,
        shots: shotPrompts,
        timelineClipCount,
        deliveryJobs: exportState.queue,
        timelineName,
    }), [apiKeyReady, exportState.queue, moodboardCount, references, shotPrompts, timelineClipCount, timelineName]);
    const sceneWallCharacterRefs = useMemo(
        () => references.filter((ref) => ref.type === 'character'),
        [references],
    );
    const sceneWallCharactersWithBaseImage = useMemo(
        () => sceneWallCharacterRefs.filter((ref) => Boolean(ref.imageUrl)).length,
        [sceneWallCharacterRefs],
    );
    const sceneWallCharactersWithOutfits = useMemo(
        () => sceneWallCharacterRefs.filter((ref) => (ref.outfits || []).length > 0).length,
        [sceneWallCharacterRefs],
    );

    const normalizeRefName = (value?: string) => value?.trim().toLowerCase() || '';
    const matchesRefName = (a?: string, b?: string) => {
        const left = normalizeRefName(a);
        const right = normalizeRefName(b);
        if (!left || !right) return false;
        return left === right || left.includes(right) || right.includes(left);
    };
    const alignShotToConcept = (shot: ShotPrompt, refs: ReferenceItem[]) => {
        const shotText = [
            shot.description,
            shot.prompt,
            shot.environment,
            ...(shot.characters || []),
            ...(shot.products || []),
        ].filter(Boolean).join(' ');
        const findTextMatches = (type: ReferenceItem['type'] | ReferenceItem['type'][]) =>
            refs.filter(ref => (Array.isArray(type) ? type.includes(ref.type) : ref.type === type) && matchesReferenceInText(shotText, ref));
        const resolveMatches = (names: string[], type: ReferenceItem['type'] | ReferenceItem['type'][]) => {
            const matched: string[] = [];
            const seen = new Set<string>();
            for (const name of names) {
                const ref = refs.find(r => (Array.isArray(type) ? type.includes(r.type) : r.type === type) && matchesRefName(r.name, name));
                if (!ref?.name) continue;
                const key = normalizeRefName(ref.name);
                if (seen.has(key)) continue;
                seen.add(key);
                matched.push(ref.name.trim());
            }
            return matched;
        };
        const resolvedCharacters = resolveMatches(shot.characters || [], 'character');
        const resolvedProducts = resolveMatches(shot.products || [], ['product', 'prop']);
        const textCharacters = resolvedCharacters.length > 0 ? [] : findTextMatches('character').map(ref => ref.name.trim());
        const textProducts = resolvedProducts.length > 0 ? [] : findTextMatches(['product', 'prop']).map(ref => ref.name.trim());
        let resolvedEnvironment: string | null = null;
        if (shot.environment) {
            const env = refs.find(r => r.type === 'environment' && matchesRefName(r.name, shot.environment || ''));
            resolvedEnvironment = env?.name?.trim() || null;
        }
        if (!resolvedEnvironment) {
            resolvedEnvironment = findTextMatches('environment')[0]?.name?.trim() || null;
        }
        return {
            ...shot,
            characters: resolvedCharacters.length > 0 ? resolvedCharacters : textCharacters,
            products: resolvedProducts.length > 0 ? resolvedProducts : textProducts,
            environment: resolvedEnvironment,
        };
    };
    const buildContextReferencesFromConcept = (shot: ShotPrompt, refs: ReferenceItem[]) => {
        const shotText = [
            shot.description,
            shot.prompt,
            shot.environment,
            ...(shot.characters || []),
            ...(shot.products || []),
        ].filter(Boolean).join(' ');
        const inConcept = (ctx: { name: string }) =>
            refs.some(ref => matchesRefName(ref.name, ctx.name));
        // The app's own entries are worked out again below; only what was added by hand is kept from before.
        const existing = handAddedContext(shot.contextReferences).filter(inConcept);
        const merged = [...existing];
        const seen = new Set(existing.map(ref => `${normalizeRefName(ref.name)}|${ref.tag || 'other'}`));
        const addReference = (
            reference: ReferenceItem,
            tag: 'lighting' | 'wardrobe' | 'props' | 'other',
            purpose: string,
            // 'listed' = the shot explicitly names this character/environment/product.
            // 'text' = nothing was listed for that slot, so this came from matching the
            // reference's name against the shot's free text instead - a real catch when the
            // shot mentions something by name but forgot to list it, but also the source of
            // false positives (a prop mentioned conceptually, not actually in frame).
            matchedBy: 'listed' | 'text'
        ) => {
            const name = reference.name?.trim() || 'Reference';
            const key = `${normalizeRefName(name)}|${tag}`;
            if (seen.has(key)) return;
            seen.add(key);
            merged.push({
                id: `ctx-${shot.shot}-${reference.id}-${tag}`,
                name,
                purpose,
                tag,
                imageUrl: reference.imageUrl || undefined,
                matchedBy,
            });
        };

        const characterNames = shot.characters || [];
        // A voice-only character (narrator or similar, heard but never shown) has no base-ref
        // image to attach - without this, an empty `characters: []` shot fell back to fuzzy
        // text matching and could pick them up just for being named in the shot's description.
        const visualCharacterRefs = refs.filter(ref => ref.type === 'character' && !ref.voiceOnly);
        const listedCharacterMatches = visualCharacterRefs.filter(ref => characterNames.some(name => matchesRefName(ref.name, name)));
        // Only use text matching fallback if NO explicit characters are defined (trust the AI)
        const textCharacterMatches = characterNames.length === 0 ? visualCharacterRefs.filter(ref => matchesReferenceInText(shotText, ref)) : [];
        listedCharacterMatches.forEach(ref => addReference(ref, 'wardrobe', 'Match character identity/wardrobe.', 'listed'));
        textCharacterMatches.forEach(ref => addReference(ref, 'wardrobe', 'Match character identity/wardrobe.', 'text'));

        const listedEnvironmentMatches = refs.filter(ref => ref.type === 'environment' && matchesRefName(ref.name, shot.environment || ''));
        // Only use text matching fallback if NO explicit environment is set
        const textEnvironmentMatches = !shot.environment ? refs.filter(ref => ref.type === 'environment' && matchesReferenceInText(shotText, ref)) : [];
        listedEnvironmentMatches.forEach(ref => addReference(ref, 'lighting', 'Match location, mood, and lighting.', 'listed'));
        textEnvironmentMatches.forEach(ref => addReference(ref, 'lighting', 'Match location, mood, and lighting.', 'text'));

        const productNames = shot.products || [];
        const listedProductMatches = refs.filter(ref => (ref.type === 'product' || ref.type === 'prop') && productNames.some(name => matchesRefName(ref.name, name)));
        // Only use text matching fallback if NO explicit products are defined
        // A title or chapter card (exact words in quotes) is text over a place: a prop that is only named
        // in its free text must not be pulled into it.
        const isTextCard = /\b(?:words?|reads?|says?|title|banner|caption)\b[^"“\n]{0,40}["“][^"”\n]{1,60}["”]/i.test(shot.prompt || '');
        const textProductMatches = productNames.length === 0 && !isTextCard ? refs.filter(ref => (ref.type === 'product' || ref.type === 'prop') && matchesReferenceInText(shotText, ref)) : [];
        listedProductMatches.forEach(ref => addReference(ref, 'props', ref.type === 'prop' ? 'Match this prop exactly.' : 'Match product/branding details.', 'listed'));
        textProductMatches.forEach(ref => addReference(ref, 'props', ref.type === 'prop' ? 'Match this prop exactly.' : 'Match product/branding details.', 'text'));

        return merged;
    };

    useEffect(() => {
        if (shotPrompts.length === 0) return;
        setExtraShotInsertAfter(prev => {
            if (!prev || prev < 1) return shotPrompts.length;
            if (prev > shotPrompts.length) return shotPrompts.length;
            return prev;
        });
    }, [shotPrompts.length]);

    const activeCharacter = activeCharacterSheetId
        ? references.find(ref => ref.id === activeCharacterSheetId && ref.type === 'character')
        : undefined;

    useEffect(() => {
        if (activeCharacterSheetId && !activeCharacter) {
            setActiveCharacterSheetId(null);
        }
    }, [activeCharacter, activeCharacterSheetId]);

    const handleMoodboardUpload = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const additions: MoodboardImage[] = await Promise.all(
            Array.from(files).map(async (file, index) => {
                const base64 = await fileToBase64(file);
                const mime = file.type || 'image/png';
                return {
                    id: `mood-${Date.now()}-${index}`,
                    url: `data:${mime};base64,${base64}`,
                };
            })
        );
        setStoryBible(prev => ({
            ...prev,
            moodboard: [...(prev.moodboard || []), ...additions],
        }));
    };

    const handleMoodboardRemove = (id: string) => {
        setStoryBible(prev => ({
            ...prev,
            moodboard: (prev.moodboard || []).filter(item => item.id !== id),
        }));
        setMoodboardLinkReport(prev => prev.filter(entry => entry.itemId !== id));
    };

    const handleMoodboardClear = () => {
        setStoryBible(prev => ({ ...prev, moodboard: [] }));
        setMoodboardLinkSummary(null);
        setMoodboardLinkProgress(null);
        setMoodboardLinkReport([]);
    };

    const buildMoodboardLinkSummary = (entries: MoodboardLinkReportEntry[]) => {
        const linked = entries.filter(entry => entry.action === 'linked').length;
        const created = entries.filter(entry => entry.action === 'created').length;
        const skipped = entries.filter(entry => entry.action === 'skipped').length;
        const pending = entries.filter(entry =>
            (entry.action === 'linked' || entry.action === 'created') && entry.decision === 'pending'
        ).length;
        return `Auto-link finished: ${linked} linked, ${created} created, ${skipped} skipped. Pending review: ${pending}.`;
    };

    const updateMoodboardReport = (updater: (prev: MoodboardLinkReportEntry[]) => MoodboardLinkReportEntry[]) => {
        setMoodboardLinkReport(prev => {
            const next = updater(prev);
            setMoodboardLinkSummary(next.length > 0 ? buildMoodboardLinkSummary(next) : null);
            return next;
        });
    };

    const syncShotsWithConceptReferences = (nextReferences: ReferenceItem[]) => {
        if (shotPrompts.length === 0) return;
        setShotPrompts(prev => prev.map((shot) => {
            const aligned = alignShotToConcept(shot, nextReferences);
            return {
                ...shot,
                characters: aligned.characters,
                products: aligned.products,
                environment: aligned.environment,
                contextReferences: buildContextReferencesFromConcept({ ...aligned, contextReferences: [] }, nextReferences),
            };
        }));
    };

    const optimizeMoodboardImageForVision = async (url: string): Promise<{ base64: string; mimeType: string }> => {
        const image = await getBase64FromUrl(url);
        if (typeof document === 'undefined') return image;

        const src = `data:${image.mimeType};base64,${image.base64}`;
        const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Failed to decode moodboard image.'));
            img.src = src;
        });

        const maxSide = 1152;
        const largestSide = Math.max(loaded.width, loaded.height);
        if (!largestSide || largestSide <= maxSide) return image;

        const scale = maxSide / largestSide;
        const targetWidth = Math.max(1, Math.round(loaded.width * scale));
        const targetHeight = Math.max(1, Math.round(loaded.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const context = canvas.getContext('2d');
        if (!context) return image;
        context.drawImage(loaded, 0, 0, targetWidth, targetHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
        const parts = dataUrl.split(',');
        if (parts.length !== 2) return image;
        return { mimeType: 'image/jpeg', base64: parts[1] };
    };

    const handleApproveMoodboardLink = (itemId: string) => {
        updateMoodboardReport(prev => prev.map(entry =>
            entry.itemId === itemId && entry.decision === 'pending'
                ? { ...entry, decision: 'approved' }
                : entry
        ));
    };

    const handleRejectMoodboardLink = (itemId: string) => {
        let rollback: MoodboardLinkRollback | null = null;
        updateMoodboardReport(prev => prev.map(entry => {
            if (entry.itemId !== itemId || entry.decision !== 'pending') return entry;
            rollback = entry.rollback;
            return { ...entry, decision: 'rejected' };
        }));

        const rollbackValue = rollback;
        if (!rollbackValue || rollbackValue.kind === 'none') return;

        setReferences(prev => {
            let next = prev;
            if (rollbackValue.kind === 'created') {
                next = prev.filter(ref => ref.id !== rollbackValue.referenceId);
            } else {
                next = prev.map(ref => ref.id === rollbackValue.referenceBefore.id ? rollbackValue.referenceBefore : ref);
            }
            syncShotsWithConceptReferences(next);
            return next;
        });
    };

    const autoLinkMoodboardToConcept = async (items?: Array<{ id: string; url: string; label?: string }>) => {
        const sourceItems = (items && items.length > 0 ? items : moodboardItems).filter(item => !!item.url);
        if (sourceItems.length === 0) {
            setError('Upload moodboard images first.');
            return;
        }
        if (!apiKeyReady) {
            setError('Add your API key first to run auto-link.');
            return;
        }

        setIsLoading('Auto-linking moodboard to concept references...');
        setError(null);
        setMoodboardLinkSummary(null);
        setMoodboardLinkProgress(null);
        setMoodboardLinkReport([]);

        try {
            const normalized = (value?: string) => (value || '').trim().toLowerCase();
            const mergeTags = (left?: string[], right?: string[]) =>
                Array.from(new Set([...(left || []), ...(right || [])].map(tag => tag.trim()).filter(Boolean)));
            const analyzeConcurrency = 3;
            const baseReferences = [...references];
            type AnalyzedMoodboardItem = {
                item: { id: string; url: string; label?: string };
                label: string;
                match?: Awaited<ReturnType<typeof matchMoodboardImageToConcept>>;
                errorReason?: string;
            };

            let nextReferences = [...references];
            let linkedCount = 0;
            let createdCount = 0;
            let skippedCount = 0;
            const reportEntries: MoodboardLinkReportEntry[] = [];

            const cappedItems = sourceItems.slice(0, 12);
            const analyzedItems: AnalyzedMoodboardItem[] = [];
            let analyzedCount = 0;
            for (let start = 0; start < cappedItems.length; start += analyzeConcurrency) {
                const chunk = cappedItems.slice(start, start + analyzeConcurrency);
                const chunkResults = await Promise.all(chunk.map(async (item, offset) => {
                    const index = start + offset;
                    const label = item.label || `Moodboard ${index + 1}`;
                    try {
                        const image = await optimizeMoodboardImageForVision(item.url);
                        const match = await matchMoodboardImageToConcept({
                            image,
                            references: baseReferences,
                            script: storyBible.script,
                        });
                        return { item, label, match } as AnalyzedMoodboardItem;
                    } catch (error) {
                        console.error('Moodboard auto-link analysis failed for item', item.id, error);
                        return { item, label, errorReason: 'analysis failed for this image' } as AnalyzedMoodboardItem;
                    }
                }));
                analyzedItems.push(...chunkResults);
                analyzedCount += chunk.length;
                setMoodboardLinkProgress({ phase: 'analyzing', processed: analyzedCount, total: cappedItems.length });
                setIsLoading(`Auto-link: analyzing ${analyzedCount}/${cappedItems.length} images...`);
            }

            for (let index = 0; index < analyzedItems.length; index += 1) {
                const analyzed = analyzedItems[index];
                const { item, label } = analyzed;
                setMoodboardLinkProgress({ phase: 'mapping', processed: index + 1, total: analyzedItems.length });
                setIsLoading(`Auto-link: mapping ${index + 1}/${analyzedItems.length} images...`);

                if (!analyzed.match) {
                    skippedCount += 1;
                    reportEntries.push({
                        itemId: item.id,
                        label,
                        type: 'environment',
                        confidence: 0,
                        action: 'skipped',
                        reason: analyzed.errorReason || 'analysis failed for this image',
                        decision: 'approved',
                        rollback: { kind: 'none' },
                    });
                    continue;
                }

                const match = analyzed.match;
                const confidence = Math.max(0, Math.min(1, match.confidence || 0));
                const minLinkConfidence = match.type === 'character' ? 0.74 : 0.66;
                const minCreateConfidence = match.type === 'character' ? 0.7 : 0.55;

                let targetIndex = -1;
                let targetReason = '';
                if (match.referenceId) {
                    const byIdIndex = nextReferences.findIndex(ref => ref.id === match.referenceId);
                    if (byIdIndex >= 0 && nextReferences[byIdIndex].type === match.type && confidence >= Math.max(0.55, minLinkConfidence - 0.18)) {
                        targetIndex = byIdIndex;
                        targetReason = 'matched by reference id';
                    }
                }
                if (targetIndex === -1 && confidence >= minLinkConfidence) {
                    targetIndex = nextReferences.findIndex(
                        ref => ref.type === match.type && normalized(ref.name) === normalized(match.name)
                    );
                    if (targetIndex >= 0) targetReason = 'matched by exact type+name';
                }
                if (targetIndex === -1 && confidence >= minLinkConfidence + 0.12) {
                    targetIndex = nextReferences.findIndex((ref) => {
                        if (ref.type !== match.type) return false;
                        const a = normalized(ref.name);
                        const b = normalized(match.name);
                        return a.includes(b) || b.includes(a);
                    });
                    if (targetIndex >= 0) targetReason = 'matched by fuzzy type+name';
                }

                if (targetIndex >= 0) {
                    const target = nextReferences[targetIndex];
                    const referenceBefore: ReferenceItem = JSON.parse(JSON.stringify(target));
                    nextReferences[targetIndex] = {
                        ...target,
                        ...applyReferenceVersion(target, item.url, undefined, 'Moodboard import'),
                        description: target.description || match.description || '',
                        tags: mergeTags(target.tags, match.tags),
                    };
                    linkedCount += 1;
                    reportEntries.push({
                        itemId: item.id,
                        label,
                        type: match.type,
                        confidence,
                        action: 'linked',
                        targetName: target.name,
                        reason: targetReason || 'linked to existing reference',
                        decision: 'pending',
                        rollback: { kind: 'linked', referenceBefore },
                    });
                } else if (confidence >= minCreateConfidence) {
                    const id = `${match.type}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
                    const newName = (match.name || item.label || `${match.type} reference`).trim();
                    nextReferences.push({
                        id,
                        type: match.type,
                        name: newName,
                        description: (match.description || '').trim(),
                        prompt: '',
                        imageUrl: item.url,
                        imageVersions: [item.url],
                        selectedVersionIndex: 0,
                        imageVersionNotes: ['Imported from moodboard'],
                        isGenerating: false,
                        tags: mergeTags([], match.tags),
                        generatedBy: 'Moodboard import',
                    });
                    createdCount += 1;
                    reportEntries.push({
                        itemId: item.id,
                        label,
                        type: match.type,
                        confidence,
                        action: 'created',
                        targetName: newName,
                        reason: 'no reliable existing match',
                        decision: 'pending',
                        rollback: { kind: 'created', referenceId: id },
                    });
                } else {
                    skippedCount += 1;
                    reportEntries.push({
                        itemId: item.id,
                        label,
                        type: match.type,
                        confidence,
                        action: 'skipped',
                        reason: `low confidence (${Math.round(confidence * 100)}%)`,
                        decision: 'approved',
                        rollback: { kind: 'none' },
                    });
                }
            }

            setReferences(nextReferences);
            setMoodboardLinkReport(reportEntries);
            setMoodboardLinkSummary(reportEntries.length > 0 ? buildMoodboardLinkSummary(reportEntries) : null);
            syncShotsWithConceptReferences(nextReferences);
            setActivePhase('concept');
            if (linkedCount === 0 && createdCount === 0 && skippedCount > 0) {
                setError('No reliable mappings found. Check Auto-Link report and adjust references manually.');
            } else {
                setError(null);
            }
        } catch (error) {
            handleError(error);
        } finally {
            setMoodboardLinkProgress(null);
            setIsLoading(false);
        }
    };

    const handlePdfMoodboardExtract = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const isLargePdf = file.size > 25 * 1024 * 1024;
        const maxPages = isLargePdf ? 8 : 12;
        setIsLoading('Extracting PDF text and images...');
        try {
            const [scriptContent, pageImages] = await Promise.all([
                parsePdfScript(file, { maxPages: isLargePdf ? 12 : undefined }),
                extractPdfPageImages(file, {
                    scale: 0.95,
                    imageOnly: true,
                    maxPages,
                    concurrency: isLargePdf ? 4 : 3,
                    maxDimension: 1280,
                    outputFormat: 'image/jpeg',
                    quality: 0.68,
                    forcePortrait: true,
                    onProgress: (processed, total) => {
                        setIsLoading(`Extracting PDF images ${processed}/${total}...`);
                    },
                }),
            ]);

            const cleanedScript = scriptContent?.trim() || '';
            if (cleanedScript) {
                updateBible({
                    script: cleanedScript,
                    title: storyBible.title || file.name.replace(/\.[^/.]+$/, ""),
                });
                setScriptInputMode('paste');
                fetchStyleSuggestions(cleanedScript);
                if (canAnalyzeScript && !isLargePdf) {
                    setIsLoading('Analyzing PDF content...');
                    await runScriptBreakdown(cleanedScript, {
                        syncSceneWall: canUseSceneWall && sceneWallEnabled,
                        sceneWallSourceName: file.name,
                    });
                }
            }

            if (pageImages.length > 0) {
                const stamp = Date.now();
                const additions = pageImages.map((item, index) => ({
                    id: `pdf-mood-${stamp}-${index}`,
                    url: item.dataUrl,
                    label: `PDF Page ${item.page}`,
                }));
                setStoryBible(prev => ({
                    ...prev,
                    moodboard: [...(prev.moodboard || []), ...additions],
                }));
                setShowMoodboard(true);
                await autoLinkMoodboardToConcept(additions.slice(0, maxPages));
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to extract PDF content.');
        } finally {
            setIsLoading(false);
            if (e.currentTarget) e.currentTarget.value = '';
        }
    };

    const addCollaborator = () => {
        const name = newCollaboratorName.trim();
        if (!name) return;
        setProjectCollaboration(prev => ({
            ...prev,
            collaborators: [
                ...(prev.collaborators || []),
                {
                    id: `collab-${Date.now()}`,
                    name,
                    role: newCollaboratorRole,
                },
            ],
        }));
        setNewCollaboratorName('');
    };

    const updateCollaborator = (id: string, updates: Partial<{ name: string; role: ProjectCollaboratorRole }>) => {
        setProjectCollaboration(prev => ({
            ...prev,
            collaborators: (prev.collaborators || []).map(collab =>
                collab.id === id ? { ...collab, ...updates } : collab
            ),
        }));
    };

    const removeCollaborator = (id: string) => {
        setProjectCollaboration(prev => ({
            ...prev,
            collaborators: (prev.collaborators || []).filter(collab => collab.id !== id),
        }));
    };

    const toMentionKey = (value: string) => {
        return value.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
    };

    const mentionLookup = useMemo(() => {
        const map = new Map<string, string>();
        collaborators.forEach(collab => {
            if (!collab.name) return;
            const key = toMentionKey(collab.name);
            if (key) {
                map.set(key, collab.name);
            }
        });
        return map;
    }, [collaborators]);

    const resolveMentionMatch = (token: string) => {
        if (!token.startsWith('@')) return null;
        const key = toMentionKey(token.replace(/^@/, ''));
        if (!key) return null;
        if (mentionLookup.has(key)) return mentionLookup.get(key) || null;
        for (const [mentionKey, name] of mentionLookup.entries()) {
            if (mentionKey.startsWith(key)) return name;
        }
        return null;
    };

    const renderChatMessageBody = (body: string) => {
        const tokens = body.split(/(\s+)/);
        return tokens.map((token, index) => {
            const match = resolveMentionMatch(token);
            if (match) {
                return (
                    <span key={`${token}-${index}`} className="text-accent font-semibold" title={match}>
                        {token}
                    </span>
                );
            }
            return <span key={`${token}-${index}`}>{token}</span>;
        });
    };

    const mentionSuggestions = useMemo(() => {
        const parts = chatMessage.split(/\s+/);
        const lastToken = parts[parts.length - 1] || '';
        if (!lastToken.startsWith('@')) return [];
        const key = toMentionKey(lastToken.replace(/^@/, ''));
        if (!key) return [];
        const matches: string[] = [];
        mentionLookup.forEach((name, mentionKey) => {
            if (mentionKey.startsWith(key)) {
                matches.push(name);
            }
        });
        return matches.slice(0, 5);
    }, [chatMessage, mentionLookup]);

    const insertMention = (name: string) => {
        const parts = chatMessage.split(/\s+/);
        parts[parts.length - 1] = `@${toMentionKey(name)}`;
        setChatMessage(`${parts.join(' ')} `);
    };

    const ensureChatThread = (threadId: string, scope: 'project' | 'shot', shot?: number) => {
        setProjectCollaboration(prev => {
            const threads = prev.chatThreads || [];
            if (threads.find(thread => thread.id === threadId)) {
                return prev;
            }
            const title = scope === 'project' ? 'Project' : `Shot ${shot || ''}`.trim();
            return {
                ...prev,
                chatThreads: [
                    ...threads,
                    {
                        id: threadId,
                        title,
                        scope,
                        shot,
                        messages: [],
                    },
                ],
            };
        });
    };

    const handleSelectChatThread = (value: string) => {
        if (value === 'project') {
            ensureChatThread('project', 'project');
            setActiveChatThreadId('project');
            return;
        }
        if (value.startsWith('shot-')) {
            const shotNumber = Number(value.replace('shot-', ''));
            if (Number.isFinite(shotNumber)) {
                ensureChatThread(value, 'shot', shotNumber);
                setActiveChatThreadId(value);
                return;
            }
        }
        setActiveChatThreadId(value);
    };

    const handleChatAttachmentUpload = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const additions = await Promise.all(
            Array.from(files).map(async (file, index) => {
                const base64 = await fileToBase64(file);
                const mime = file.type || 'application/octet-stream';
                return {
                    id: `chat-attach-${Date.now()}-${index}`,
                    name: file.name,
                    mime,
                    size: file.size,
                    url: `data:${mime};base64,${base64}`,
                } as ProjectChatAttachment;
            })
        );
        setChatAttachments(prev => [...prev, ...additions]);
    };

    const removeChatAttachment = (id: string) => {
        setChatAttachments(prev => prev.filter(item => item.id !== id));
    };

    const extractMentions = (body: string) => {
        const mentions = new Set<string>();
        body.split(/\s+/).forEach(token => {
            if (!token.startsWith('@')) return;
            const match = resolveMentionMatch(token);
            if (match) mentions.add(match);
        });
        return Array.from(mentions);
    };

    const handleSendChatMessage = () => {
        const trimmed = chatMessage.trim();
        if (!trimmed && chatAttachments.length === 0) return;
        const authorName = activeProfileName?.trim() || 'Unknown';
        const message = {
            id: `chat-msg-${Date.now()}`,
            authorName,
            body: trimmed,
            createdAt: new Date().toISOString(),
            attachments: chatAttachments.length > 0 ? chatAttachments : undefined,
            mentions: trimmed ? extractMentions(trimmed) : [],
        };
        setProjectCollaboration(prev => {
            const threads = prev.chatThreads || [];
            const targetId = activeChatThreadId || 'project';
            const threadIndex = threads.findIndex(thread => thread.id === targetId);
            if (threadIndex === -1) {
                const scope = (targetId === 'project' ? 'project' : 'shot') as 'project' | 'shot';
                const shot = scope === 'shot' ? Number(targetId.replace('shot-', '')) : undefined;
                const nextThread = {
                    id: targetId,
                    title: scope === 'project' ? 'Project' : `Shot ${shot || ''}`.trim(),
                    scope,
                    shot,
                    messages: [message],
                };
                return { ...prev, chatThreads: [...threads, nextThread] };
            }
            const nextThreads = threads.map((thread, index) => index === threadIndex
                ? { ...thread, messages: [...(thread.messages || []), message] }
                : thread
            );
            return { ...prev, chatThreads: nextThreads };
        });
        setChatMessage('');
        setChatAttachments([]);
    };

    const addMeetingLink = () => {
        const url = meetingUrl.trim();
        if (!url) return;
        const label = meetingLabel.trim();
        setProjectCollaboration(prev => ({
            ...prev,
            meetingLinks: [
                ...(prev.meetingLinks || []),
                {
                    id: `meeting-${Date.now()}`,
                    provider: meetingProvider,
                    url,
                    label: label || undefined,
                    createdAt: new Date().toISOString(),
                },
            ],
        }));
        setMeetingUrl('');
        setMeetingLabel('');
    };

    const removeMeetingLink = (id: string) => {
        setProjectCollaboration(prev => ({
            ...prev,
            meetingLinks: (prev.meetingLinks || []).filter(link => link.id !== id),
        }));
    };

    const addStorageLink = () => {
        const url = storageUrl.trim();
        if (!url) return;
        const label = storageLabel.trim();
        setProjectCollaboration(prev => ({
            ...prev,
            storageLinks: [
                ...(prev.storageLinks || []),
                {
                    id: `storage-${Date.now()}`,
                    provider: storageProvider,
                    url,
                    label: label || undefined,
                    createdAt: new Date().toISOString(),
                },
            ],
        }));
        setStorageUrl('');
        setStorageLabel('');
    };

    const removeStorageLink = (id: string) => {
        setProjectCollaboration(prev => ({
            ...prev,
            storageLinks: (prev.storageLinks || []).filter(link => link.id !== id),
        }));
    };

    const formatMeetingProvider = (provider: ProjectMeetingProvider) => {
        if (provider === 'google-meet') return 'Google Meet';
        if (provider === 'microsoft-teams') return 'Microsoft Teams';
        return 'Zoom';
    };

    const formatStorageProvider = (provider: ProjectStorageProvider) => {
        if (provider === 'google-drive') return 'Google Drive';
        if (provider === 'one-drive') return 'OneDrive';
        if (provider === 'dropbox') return 'Dropbox';
        return 'Shared Link';
    };

    useEffect(() => {
        setActiveChatThreadId('project');
        ensureChatThread('project', 'project');
        setChatMessage('');
        setChatAttachments([]);
    }, [projectPath]);

    const handleSyncProviderChange = (value: string) => {
        setProjectSync(prev => ({
            ...prev,
            provider: value ? (value as ProjectSyncConfig['provider']) : undefined,
        }));
    };

    const handlePickSyncFolder = async () => {
        if (!canSelectSyncFolder) return;
        const folder = await selectProjectFolder();
        if (!folder) return;
        setProjectSync(prev => ({ ...prev, rootPath: folder }));
    };

    const openLibraryPicker = (target: LibraryTarget) => {
        setLibrarySearch('');
        setLibraryError(null);
        setLibraryPicker({ isOpen: true, target });
    };

    const closeLibraryPicker = () => {
        setLibraryPicker({ isOpen: false, target: null });
    };

    const handleReferenceUpload = async (id: string, file: File) => {
        const base64 = await fileToBase64(file);
        const mime = file.type || 'image/png';
        const dataUrl = `data:${mime};base64,${base64}`;
        setReferences(prev => prev.map(ref => ref.id === id
            ? { ...ref, ...applyReferenceVersion(ref, dataUrl, [], null) }
            : ref
        ));
    };

    const handleLibrarySelect = (asset: LibraryAsset) => {
        const target = libraryPicker.target;
        if (!target) return;
        if (target.kind === 'reference') {
            setReferences(prev => prev.map(ref => ref.id === target.id
                ? { ...ref, ...applyReferenceVersion(ref, asset.url, [], null) }
                : ref
            ));
        } else {
            setShotPrompts(prev => prev.map(shot => shot.shot === target.shot
                ? { ...shot, ...applyShotVersion(shot, asset.url, null) }
                : shot
            ));
        }
        closeLibraryPicker();
    };

    useEffect(() => {
        if (!libraryPicker.isOpen) return;
        let isActive = true;

        const loadLibraryAssets = async () => {
            if (recentProjects.length === 0) {
                setLibraryAssets([]);
                setLibraryStatus('ready');
                setLibraryError(null);
                return;
            }
            if (typeof window !== 'undefined' && !window.electron?.project) {
                setLibraryAssets([]);
                setLibraryStatus('error');
                setLibraryError('Asset library is available in the desktop app.');
                return;
            }

            setLibraryStatus('loading');
            setLibraryError(null);

            const candidates = recentProjects.filter(project => project.path);
            const results = await Promise.allSettled(
                candidates.map(async project => {
                    const loaded = await loadProjectFromFolder(project.path);
                    const projectName = loaded.name || project.name || 'Untitled Project';
                    const assets: LibraryAsset[] = [];

                    (loaded.mediaItems || [])
                        .filter(item => item.type === 'image' && item.url)
                        .forEach((item, index) => {
                            assets.push({
                                id: `media-${project.path}-${item.id || index}`,
                                name: item.name || 'image',
                                url: item.url,
                                projectName,
                                source: item.source,
                            });
                        });

                    (loaded.references || [])
                        .filter(ref => ref.imageUrl)
                        .forEach((ref, index) => {
                            assets.push({
                                id: `ref-${project.path}-${ref.id || index}`,
                                name: ref.name || 'reference',
                                url: ref.imageUrl!,
                                projectName,
                                detail: ref.type,
                            });
                        });

                    (loaded.projectHub?.shotPrompts || [])
                        .filter(shot => shot.imageUrl || shot.sketchUrl || shot.startFrameUrl)
                        .forEach((shot, index) => {
                            const url = shot.imageUrl || shot.sketchUrl || shot.startFrameUrl;
                            if (!url) return;
                            assets.push({
                                id: `shot-${project.path}-${shot.shot}-${index}`,
                                name: `Shot ${shot.shot}`,
                                url,
                                projectName,
                                detail: 'storyboard',
                            });
                        });

                    return assets;
                })
            );

            if (!isActive) return;

            const nextAssets: LibraryAsset[] = [];
            let failures = 0;
            results.forEach(result => {
                if (result.status === 'fulfilled') {
                    nextAssets.push(...result.value);
                } else {
                    failures += 1;
                }
            });

            if (failures > 0 && nextAssets.length === 0) {
                setLibraryError('Could not load assets from recent projects.');
                setLibraryStatus('error');
            } else {
                setLibraryStatus('ready');
            }
            setLibraryAssets(nextAssets);
        };

        loadLibraryAssets().catch(error => {
            if (!isActive) return;
            setLibraryAssets([]);
            setLibraryStatus('error');
            setLibraryError(error instanceof Error ? error.message : 'Failed to load assets.');
        });

        return () => {
            isActive = false;
        };
    }, [libraryPicker.isOpen, recentProjects]);

    const generatedVideos: MediaItem[] = shotPrompts
        .filter(s => s.videoUrl)
        .map(s => ({
            id: `video-shot-${s.shot}-${Date.now()}`,
            name: `Shot ${s.shot}: ${s.description.slice(0, 30)}...`,
            type: 'video',
            url: s.videoUrl!,
            source: 'generated',
            duration: 5
        }));
    const filteredLibraryAssets = libraryAssets.filter(asset => {
        const query = librarySearch.trim().toLowerCase();
        if (!query) return true;
        return (
            asset.name.toLowerCase().includes(query) ||
            asset.projectName.toLowerCase().includes(query) ||
            (asset.detail || '').toLowerCase().includes(query)
        );
    });
    const activeInpaintShot = activeInpaintShotId
        ? shotPrompts.find(s => s.shot === activeInpaintShotId) || null
        : null;

    // Helpers
    const updateBible = (updates: Partial<StoryBible>) =>
        setStoryBible(prev => ({ ...prev, ...updates }));
    // A status line ("auto-refined to 85%", "Saved storyboard") shows in the same banner as an error but is not one: the agent tools read
    // lastErrorRef, and a status must not turn a finished render into ok:false (APP-213). It also clears only itself, never a real error.
    const pushUiStatus = (message: string) => {
        setErrorState(message);
        requestAnimationFrame(() => phaseScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }));
        window.setTimeout(() => setErrorState((current) => (current === message ? '' : current)), 2600);
    };
    const buildDirectorSceneSelectionScope = (): DirectorSceneSelectionScope => {
        const rangeStart = Number.parseInt(directorSceneRangeStart, 10);
        const rangeEnd = Number.parseInt(directorSceneRangeEnd, 10);
        return {
            mode: directorSceneSelectionEnabled ? directorSceneTargetMode : 'all',
            rangeStart: Number.isFinite(rangeStart) ? rangeStart : undefined,
            rangeEnd: Number.isFinite(rangeEnd) ? rangeEnd : undefined,
            listInput: directorSceneListInput.trim() || undefined,
            summary: directorSceneScope.summary,
            selectedSceneNumbers: directorSceneScope.selectedSceneNumbers,
        };
    };
    const persistDirectorStoryboardSnapshot = ({
        treatment,
        source,
        nameOverride,
    }: {
        treatment: DirectorTreatment;
        source: 'auto' | 'manual' | 'import';
        nameOverride?: string;
    }) => {
        const timestamp = new Date().toISOString();
        const sceneScope = buildDirectorSceneSelectionScope();
        const defaultName = source === 'auto'
            ? `Director ${sceneScope.summary || 'All scenes'} · ${new Date(timestamp).toLocaleString()}`
            : source === 'import'
                ? `Imported plan ${sceneScope.summary || 'All scenes'} · ${new Date(timestamp).toLocaleString()}`
                : `Storyboard ${sceneScope.summary || 'All scenes'}`;
        const snapshot: DirectorStoryboardSnapshot = {
            id: `dir-snap-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
            name: (nameOverride || '').trim() || defaultName,
            createdAt: timestamp,
            source,
            directorPersonaId: directorPersona,
            visualStyle: stylePrompt || visualStyle || storyBible.selectedStyle || '',
            sceneSelection: sceneScope,
            treatment: {
                analysis: {
                    mood: treatment.analysis?.mood || '',
                    visualTheme: treatment.analysis?.visualTheme || '',
                    pacing: treatment.analysis?.pacing || '',
                    keySymbols: [...(treatment.analysis?.keySymbols || [])],
                },
                shots: (treatment.shots || []).map((shot) => ({
                    ...shot,
                    visualTriggers: [...(shot.visualTriggers || [])],
                    characters: [...(shot.characters || [])],
                })),
            },
        };

        setStoryBible((prev) => {
            const existing = prev.directorStoryboardSnapshots || [];
            return {
                ...prev,
                directorStoryboardSnapshots: [snapshot, ...existing].slice(0, DIRECTOR_SNAPSHOT_LIMIT),
            };
        });
        setActiveDirectorSnapshotId(snapshot.id);
        return snapshot;
    };
    const handleSaveCurrentDirectorSnapshot = () => {
        if (!directorTreatment) return;
        const saved = persistDirectorStoryboardSnapshot({
            treatment: directorTreatment,
            source: 'manual',
            nameOverride: directorSnapshotName,
        });
        setDirectorSnapshotName('');
        pushUiStatus(`Saved storyboard "${saved.name}".`);
    };
    const handleLoadDirectorSnapshot = (snapshotId: string) => {
        const snapshot = directorStoryboardSnapshots.find((entry) => entry.id === snapshotId);
        if (!snapshot) return;
        setDirectorTreatment(snapshot.treatment);
        setActiveDirectorSnapshotId(snapshot.id);
        if (snapshot.directorPersonaId && directorPersonas.some((persona) => persona.id === snapshot.directorPersonaId)) {
            setDirectorPersona(snapshot.directorPersonaId);
            updateBible({ directorPersona: snapshot.directorPersonaId });
        }
        const scope = snapshot.sceneSelection;
        if (scope?.mode) {
            setDirectorSceneTargetMode(scope.mode);
            if (Number.isFinite(scope.rangeStart)) setDirectorSceneRangeStart(String(scope.rangeStart));
            if (Number.isFinite(scope.rangeEnd)) setDirectorSceneRangeEnd(String(scope.rangeEnd));
            if (scope.mode === 'list') {
                if (scope.listInput && scope.listInput.trim()) {
                    setDirectorSceneListInput(scope.listInput.trim());
                } else if (Array.isArray(scope.selectedSceneNumbers) && scope.selectedSceneNumbers.length > 0) {
                    setDirectorSceneListInput(formatSceneNumberRanges(scope.selectedSceneNumbers));
                }
            }
        }
        pushUiStatus(`Loaded storyboard "${snapshot.name}".`);
    };
    const handleDeleteDirectorSnapshot = (snapshotId: string) => {
        setStoryBible((prev) => ({
            ...prev,
            directorStoryboardSnapshots: (prev.directorStoryboardSnapshots || []).filter((entry) => entry.id !== snapshotId),
        }));
        if (activeDirectorSnapshotId === snapshotId) {
            setActiveDirectorSnapshotId(null);
        }
    };
    const handleUseMissingShotSceneScope = () => {
        if (missingStoryboardSceneNumbers.length === 0) {
            setDirectorSceneTargetMode('all');
            setDirectorSceneListInput('');
            pushUiStatus('All detected scenes already have storyboard shots.');
            return;
        }
        setDirectorSceneTargetMode('list');
        setDirectorSceneListInput(formatSceneNumberRanges(missingStoryboardSceneNumbers));
        pushUiStatus(`Scene scope set to missing shots (${missingStoryboardSceneNumbers.length} scenes).`);
    };
    // Built-in movements plus the user's own ("My movements", APP-189), read from storage on each call so a new one is found at once.
    const getCameraMovementPreset = (presetId?: string) => resolveMovementPreset(presetId, mergedMovementPresets(CAMERA_MOVEMENT_PRESETS, loadCustomMovements()));
    const WARDROBE_KEYWORDS = [
        'wedding', 'funeral', 'gala', 'party', 'formal', 'casual', 'uniform', 'suit', 'dress',
        'armor', 'battle', 'school', 'office', 'court', 'hospital', 'lab', 'police', 'military',
        'beach', 'swim', 'rain', 'snow', 'winter', 'summer', 'night', 'day', 'desert', 'forest',
        'space', 'sci-fi', 'street', 'city', 'luxury', 'poor', 'rich', 'sport', 'training',
    ];
    const WARDROBE_GARMENT_NOUNS = [
        'uniform', 'suit', 'dress', 'gown', 'armor', 'armour', 'hoodie', 'jacket', 'coat', 'robe',
        'swimsuit', 'bikini', 'beachwear', 'streetwear', 'tuxedo', 'scrubs', 'apron', 'jersey',
        'kimono', 'cloak', 'mask', 'helmet', 'outfit', 'costume',
    ];
    const WARDROBE_CHANGE_HINT_RE = /\b(change(?:s|d)? into|changed into|puts on|putting on|now wear(?:ing|s)|switch(?:es|ed)? to|new outfit|wardrobe change|costume change|quick change|wearing a different|changes clothes)\b/i;
    const SCENE_TIME_SHIFT_HINT_RE = /\b(later that day|later that night|next morning|next night|next day|the following day|hours later)\b/i;
    const WARDROBE_ACTION_RE = /\b(?:wearing|wears|wore|dressed in|changes into|changed into|switches to|puts on|putting on|now in)\s+([^.;,\n]{3,120})/ig;
    const WARDROBE_LOOK_RE = new RegExp(`\\b((?:[a-z-]+\\s+){0,4}(?:${WARDROBE_GARMENT_NOUNS.join('|')}))\\b`, 'ig');
    const normalizeWardrobeLabel = (value: string) =>
        value
            .replace(/\b(?:a|an|the|his|her|their)\b/gi, ' ')
            .replace(/\b(?:very|still|just|now|then)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .replace(/[.,;:!?]+$/g, '');
    const extractWardrobeLabelsFromText = (text: string) => {
        const labels = new Map<string, string>();
        const pushLabel = (raw: string) => {
            const cleaned = normalizeWardrobeLabel(raw);
            if (!cleaned) return;
            const normalized = normalizeSearchText(cleaned);
            if (!normalized) return;
            const tokenCount = normalized.split(' ').filter(Boolean).length;
            if (tokenCount === 0 || tokenCount > 6) return;
            labels.set(normalized, cleaned);
        };

        for (const match of text.matchAll(WARDROBE_ACTION_RE)) {
            const fragment = String(match[1] || '').split(/\b(?:while|as|when|before|after|and)\b/i)[0] || '';
            const nounMatch = fragment.match(new RegExp(`((?:[a-z-]+\\s+){0,4}(?:${WARDROBE_GARMENT_NOUNS.join('|')}))`, 'i'));
            pushLabel(nounMatch?.[1] || fragment);
        }

        for (const match of text.matchAll(WARDROBE_LOOK_RE)) {
            pushLabel(String(match[1] || ''));
        }

        return Array.from(labels.values());
    };
    const extractCharacterWardrobeMomentsFromScript = useCallback((character: ReferenceItem) => {
        const script = (storyBible.script || '').trim();
        if (!script) return [] as string[];

        const normalizedName = normalizeSearchText(character.name || '');
        if (!normalizedName) return [] as string[];

        const aliasSet = new Set<string>([normalizedName]);
        normalizedName.split(/\s+/).forEach((part) => {
            if (part.length >= 3) aliasSet.add(part);
        });
        const aliases = Array.from(aliasSet);
        const sceneBlocks = splitScriptIntoSceneBlocks(script);
        const searchableBlocks = sceneBlocks.length > 0 ? sceneBlocks : [{ sceneNumber: 1, slugline: '', text: script }];
        const looks = new Map<string, string>();

        searchableBlocks.forEach((block) => {
            const blockText = block.text || '';
            const normalizedBlock = normalizeSearchText(blockText);
            const mentionsCharacter = aliases.some((alias) => normalizedBlock.includes(alias));
            if (!mentionsCharacter) return;

            const extractedLooks = extractWardrobeLabelsFromText(blockText);
            extractedLooks.forEach((look) => {
                const normalizedLook = normalizeSearchText(look);
                if (!normalizedLook) return;
                if (!looks.has(normalizedLook)) {
                    const scope = block.slugline ? `${look} - ${block.slugline}` : look;
                    looks.set(normalizedLook, scope);
                }
            });
        });

        return Array.from(looks.values()).slice(0, 8);
    }, [storyBible.script]);
    const extractSceneScriptContextForShot = (shot: ShotPrompt) => {
        const script = storyBible.script || '';
        if (!script.trim()) return '';
        const slugline = shot.sceneSlugline?.trim();
        if (slugline) {
            const normalizedScript = script.toLowerCase();
            const normalizedSlug = slugline.toLowerCase();
            const start = normalizedScript.indexOf(normalizedSlug);
            if (start >= 0) {
                const afterStart = script.slice(start + slugline.length);
                const nextSceneMatch = afterStart.match(/\n\s*(?:int\.|ext\.|i\/e\.|interior|exterior)\b/i);
                const end = nextSceneMatch?.index !== undefined
                    ? start + slugline.length + nextSceneMatch.index
                    : Math.min(script.length, start + 1800);
                return script.slice(start, end).trim();
            }
        }
        const fallbackNeedle = [shot.description, shot.prompt]
            .map((value) => (value || '').trim())
            .find((value) => value.length >= 24);
        if (fallbackNeedle) {
            const excerpt = fallbackNeedle.slice(0, 60).toLowerCase();
            const start = script.toLowerCase().indexOf(excerpt);
            if (start >= 0) {
                return script.slice(Math.max(0, start - 180), Math.min(script.length, start + 900)).trim();
            }
        }
        return '';
    };
    const buildShotWardrobeContext = (shot: ShotPrompt, scriptContext = '') => [
        shot.sceneSlugline,
        shot.description,
        shot.prompt,
        shot.environment,
        shot.cameraAngle,
        (shot.visualTriggers || []).join(' '),
        scriptContext,
    ].filter(Boolean).join(' ');
    const scoreOutfitForShot = (shotText: string, scriptText: string, outfit: CharacterOutfit) => {
        const shotTokens = new Set(tokenize(shotText));
        const scriptTokens = new Set(tokenize(scriptText));
        const outfitText = `${outfit.name} ${outfit.description || ''} ${outfit.prompt || ''}`;
        const outfitTokens = tokenize(outfitText);
        let score = outfitTokens.filter(token => shotTokens.has(token)).length * 2;
        score += outfitTokens.filter(token => scriptTokens.has(token)).length;
        const shotLower = normalizeSearchText(shotText);
        const scriptLower = normalizeSearchText(scriptText);
        const outfitLower = normalizeSearchText(outfitText);
        WARDROBE_KEYWORDS.forEach((keyword) => {
            if (shotLower.includes(keyword) && outfitLower.includes(keyword)) {
                score += 2;
            }
            if (scriptLower.includes(keyword) && outfitLower.includes(keyword)) {
                score += 1;
            }
        });
        return score;
    };
    const pickContextOnlyOutfitForShot = (shot: ShotPrompt, character: ReferenceItem) => {
        const outfits = (character.outfits || []).filter(outfit => outfit.name || outfit.prompt || outfit.description);
        if (outfits.length === 0) return null;
        const scriptContext = extractSceneScriptContextForShot(shot);
        const shotText = buildShotWardrobeContext(shot, scriptContext);
        let best = outfits[0];
        let bestScore = -1;
        outfits.forEach((outfit) => {
            const score = scoreOutfitForShot(shotText, scriptContext, outfit);
            if (score > bestScore) {
                bestScore = score;
                best = outfit;
            }
        });
        return best;
    };
    const getPreviousCharacterShotForContinuity = (shot: ShotPrompt, character: ReferenceItem) => {
        const orderedShots = shotsBeforeInScreenOrder(shotPrompts, shot.shot);
        return orderedShots.find((entry) => (
            entry.characters || []
        ).some((name) => matchesRefName(name, character.name))) || null;
    };
    const getAutoOutfitDecisionForShot = (shot: ShotPrompt, character: ReferenceItem) => {
        const outfits = (character.outfits || []).filter(outfit => outfit.name || outfit.prompt || outfit.description);
        if (outfits.length === 0) {
            return { outfit: null as CharacterOutfit | null, reason: '', previousShot: null as ShotPrompt | null };
        }

        const scriptContext = extractSceneScriptContextForShot(shot);
        const shotText = buildShotWardrobeContext(shot, scriptContext);
        const previousCharacterShot = getPreviousCharacterShotForContinuity(shot, character);
        const previousExplicitOutfitId = previousCharacterShot?.outfitSelections?.[character.id];
        const previousOutfit = previousExplicitOutfitId
            ? outfits.find((outfit) => outfit.id === previousExplicitOutfitId) || null
            : previousCharacterShot
                ? pickContextOnlyOutfitForShot(previousCharacterShot, character)
                : null;
        const sameScene = Boolean(
            previousCharacterShot
            && Number.isFinite(previousCharacterShot.sceneNumber)
            && Number.isFinite(shot.sceneNumber)
            && Number(previousCharacterShot.sceneNumber) === Number(shot.sceneNumber)
        );
        const sameEnvironment = Boolean(
            previousCharacterShot?.environment
            && shot.environment
            && matchesRefName(previousCharacterShot.environment, shot.environment)
        );
        const adjacentShot = previousCharacterShot?.shot === shot.shot - 1;
        const hasWardrobeChangeCue = WARDROBE_CHANGE_HINT_RE.test(shotText)
            || (!sameScene && SCENE_TIME_SHIFT_HINT_RE.test(shotText) && !sameEnvironment);
        const shouldCarryForward = Boolean(previousOutfit && !hasWardrobeChangeCue && (sameScene || sameEnvironment || adjacentShot));

        let best = outfits[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        outfits.forEach((outfit) => {
            let score = scoreOutfitForShot(shotText, scriptContext, outfit);
            if (previousOutfit?.id === outfit.id) {
                score += shouldCarryForward ? 12 : 4;
            } else if (shouldCarryForward) {
                score -= 2;
            }
            if (hasWardrobeChangeCue && previousOutfit?.id === outfit.id) {
                score -= 8;
            }
            if (score > bestScore) {
                bestScore = score;
                best = outfit;
            }
        });

        const matchedKeywords = WARDROBE_KEYWORDS.filter((keyword) => {
            const normalizedKeyword = keyword.toLowerCase();
            const outfitText = normalizeSearchText(`${best.name} ${best.description || ''} ${best.prompt || ''}`);
            return (normalizeSearchText(shotText).includes(normalizedKeyword) || normalizeSearchText(scriptContext).includes(normalizedKeyword))
                && outfitText.includes(normalizedKeyword);
        }).slice(0, 3);

        let reason = 'Best fit for the current shot context.';
        if (previousOutfit?.id === best.id && shouldCarryForward && previousCharacterShot) {
            reason = `Carries over ${best.name} from Shot ${formatShotLabel(previousCharacterShot)} for continuity.`;
        } else if (matchedKeywords.length > 0) {
            reason = `Matches ${matchedKeywords.join(', ')} cues from the shot and scene context.`;
        } else if (previousCharacterShot) {
            reason = `Balances current scene cues against Shot ${formatShotLabel(previousCharacterShot)} continuity.`;
        }

        return { outfit: best, reason, previousShot: previousCharacterShot };
    };
    const pickOutfitForShot = (shot: ShotPrompt, character: ReferenceItem) =>
        getAutoOutfitDecisionForShot(shot, character).outfit;
    /**
     * The concept images a shot is generated with, most important first: each character, then their
     * chosen outfit, the location (the angle nearest the shot's camera yaw), then props and products.
     */
    const resolveShotReferenceImages = (
        shot: ShotPrompt,
        alignedShot: ShotPrompt,
        outfitSelections?: Record<string, string>,
    ) => {
        const items: Array<{ url: string; label: string; kind: 'character' | 'outfit' | 'environment' | 'prop' }> = [];
        const add = (url: string | null | undefined, label: string, kind: 'character' | 'outfit' | 'environment' | 'prop') => {
            if (url && !items.some((item) => item.url === url)) items.push({ url, label, kind });
        };
        (alignedShot.characters || []).forEach((name) => {
            const ref = references.find((r) => r.type === 'character' && r.imageUrl && matchesRefName(r.name, name));
            if (!ref) return;
            add(ref.characterSheetUrl || ref.imageUrl, ref.characterSheetUrl ? `${ref.name} reference sheet` : ref.name, 'character');
            const outfit = ref.outfits?.find((item) => item.id === outfitSelections?.[ref.id]);
            if (outfit?.imageUrl) add(outfit.imageUrl, `${ref.name} · ${outfit.name}`, 'outfit');
        });
        if (alignedShot.environment) {
            const env = references.find((r) => r.type === 'environment' && r.imageUrl && matchesRefName(r.name, alignedShot.environment || ''));
            if (env) add(pickReferenceImageForYaw(env, shot.cameraYaw), env.name, 'environment');
        }
        (alignedShot.products || []).forEach((name) => {
            const ref = references.find((r) => (r.type === 'product' || r.type === 'prop') && r.imageUrl && matchesRefName(r.name, name));
            if (ref) add(ref.imageUrl, ref.name, 'prop');
        });
        return items;
    };

    const resolveOutfitSelectionsForShot = (shot: ShotPrompt, alignedShot: ShotPrompt) => {
        const shotForSelection = {
            ...shot,
            characters: alignedShot.characters,
            products: alignedShot.products,
            environment: alignedShot.environment,
            sceneSlugline: alignedShot.sceneSlugline || shot.sceneSlugline,
        };
        const existing = shot.outfitSelections || {};
        const selections: Record<string, string> = { ...existing };
        let changed = false;
        alignedShot.characters.forEach((charName) => {
            const characterRef = references.find(ref => ref.type === 'character' && matchesRefName(ref.name, charName));
            if (!characterRef || !characterRef.outfits || characterRef.outfits.length === 0) return;
            const currentId = selections[characterRef.id];
            const currentOutfit = currentId ? characterRef.outfits.find(outfit => outfit.id === currentId) : null;
            if (currentOutfit) return;
            const picked = pickOutfitForShot(shotForSelection, characterRef);
            if (picked) {
                selections[characterRef.id] = picked.id;
                changed = true;
            }
        });
        if (!changed) {
            const existingKeys = Object.keys(existing);
            if (existingKeys.length !== Object.keys(selections).length) {
                changed = true;
            } else if (existingKeys.some((key) => existing[key] !== selections[key])) {
                changed = true;
            }
        }
        return { selections, changed };
    };
    const getWardrobeCandidatesForShot = (shot: ShotPrompt) => {
        const byCharacterId = new Map<string, {
            character: ReferenceItem;
            outfits: CharacterOutfit[];
            selectedOutfitId?: string;
            autoOutfitId?: string;
            autoReason?: string;
        }>();
        (shot.characters || []).forEach((charName) => {
            const character = references.find(ref => ref.type === 'character' && matchesRefName(ref.name, charName));
            if (!character) return;
            const outfits = (character.outfits || []).filter(outfit => outfit.name || outfit.prompt || outfit.description);
            if (outfits.length === 0) return;
            const explicitId = shot.outfitSelections?.[character.id];
            const explicitOutfit = explicitId ? outfits.find(outfit => outfit.id === explicitId) : null;
            const autoDecision = getAutoOutfitDecisionForShot(shot, character);
            const autoOutfit = autoDecision.outfit;
            byCharacterId.set(character.id, {
                character,
                outfits,
                selectedOutfitId: explicitOutfit?.id,
                autoOutfitId: autoOutfit?.id,
                autoReason: autoDecision.reason,
            });
        });
        return Array.from(byCharacterId.values());
    };
    const updateShotWardrobeSelection = (shotNumber: number, characterId: string, outfitId?: string) => {
        setShotPrompts(prev => prev.map((shot) => {
            if (shot.shot !== shotNumber) return shot;
            const nextSelections = { ...(shot.outfitSelections || {}) };
            if (outfitId) {
                nextSelections[characterId] = outfitId;
            } else {
                delete nextSelections[characterId];
            }
            const hasAnySelection = Object.keys(nextSelections).length > 0;
            return {
                ...shot,
                outfitSelections: hasAnySelection ? nextSelections : undefined,
            };
        }));
    };
    const getOutfitLabelsForShot = (shot: ShotPrompt) => {
        const labels: string[] = [];
        const seenCharacters = new Set<string>();
        (shot.characters || []).forEach((charName) => {
            const character = references.find(ref => ref.type === 'character' && matchesRefName(ref.name, charName));
            if (!character || seenCharacters.has(character.id)) return;
            seenCharacters.add(character.id);
            const outfits = (character.outfits || []).filter(outfit => outfit.name || outfit.prompt || outfit.description);
            if (outfits.length === 0) return;
            const selectedOutfitId = shot.outfitSelections?.[character.id];
            const selectedOutfit = selectedOutfitId ? outfits.find(item => item.id === selectedOutfitId) : null;
            const autoOutfit = getAutoOutfitDecisionForShot(shot, character).outfit;
            const effectiveOutfit = selectedOutfit || autoOutfit;
            if (!effectiveOutfit) return;
            labels.push(`${character.name}: ${effectiveOutfit.name}${selectedOutfit ? '' : ' (auto)'}`);
        });
        return labels;
    };
    const getContinuitySuggestion = (shot: ShotPrompt, previousShot?: ShotPrompt) => {
        if (!previousShot) {
            return { canApply: false, shouldUse: false, reason: 'No previous shot found.' };
        }
        if (!previousShot.imageUrl) {
            return { canApply: false, shouldUse: false, reason: 'Previous shot has no frame yet.' };
        }
        const currentCharacters = shot.characters || [];
        const previousCharacters = previousShot.characters || [];
        const sharedCharacters = currentCharacters.filter((name) =>
            previousCharacters.some((prev) => matchesRefName(prev, name))
        );
        const environmentMatch = Boolean(
            shot.environment && previousShot.environment && matchesRefName(shot.environment, previousShot.environment)
        );
        if (sharedCharacters.length === 0 && !environmentMatch) {
            return {
                canApply: true,
                shouldUse: false,
                reason: 'No shared characters or environment detected.',
            };
        }
        const reasons: string[] = [];
        if (sharedCharacters.length > 0) {
            reasons.push(`Shared characters: ${sharedCharacters.join(', ')}`);
        }
        if (environmentMatch) {
            reasons.push('Same environment');
        }
        return {
            canApply: true,
            shouldUse: true,
            reason: reasons.join('. '),
        };
    };
    const getContinuityReviewTone = (status?: ShotContinuityReview['status']) => {
        switch (status) {
            case 'drift':
                return {
                    pill: 'border-danger/30 bg-danger/10 text-danger',
                    text: 'text-danger',
                    accent: 'text-danger',
                };
            case 'watch':
                return {
                    pill: 'border-warn/30 bg-warn/10 text-warn',
                    text: 'text-warn',
                    accent: 'text-warn',
                };
            default:
                return {
                    pill: 'border-success/30 bg-success/10 text-success',
                    text: 'text-success',
                    accent: 'text-success',
                };
        }
    };
    const formatContinuityStatusLabel = (status?: ShotContinuityReview['status']) => {
        if (status === 'drift') return 'Drift';
        if (status === 'watch') return 'Watch';
        return 'Aligned';
    };
    const appendPromptClause = (prompt: string, clause?: string) => {
        const cleanPrompt = (prompt || '').trim();
        const cleanClause = (clause || '').trim();
        if (!cleanClause) return cleanPrompt;
        if (cleanPrompt.toLowerCase().includes(cleanClause.toLowerCase())) {
            return cleanPrompt;
        }
        const normalizedPrompt = cleanPrompt.replace(/[.\s]+$/, '');
        return normalizedPrompt ? `${normalizedPrompt}. ${cleanClause}` : cleanClause;
    };
    const resolveShotLensPreset = (shot: ShotPrompt) =>
        LENS_PRESETS.find((preset) => preset.id === (shot.lensPresetId || lensPresetId));
    // The camera, lens, shot-type and lighting words of one shot, read the same way by every path that builds a prompt (L-18): a choice on the shot
    // wins over the project's default, a wording is snapped to the library id, and a painted project leaves the camera body out.
    const shotLookWords = (shot: ShotPrompt, options?: { omitCameraBody?: boolean }) => {
        const cameraPreset = CAMERA_PRESETS.find((preset) => preset.id === (shot.cameraPresetId || cameraPresetId));
        const lensPreset = resolveShotLensPreset(shot);
        const shotTypeId = resolveShotTypePresetId(shot.shotTypePresetId) || shot.shotTypePresetId;
        const lightingId = resolveLightingPresetId(shot.lightingPresetId) || shot.lightingPresetId;
        return {
            cameraPreset,
            lensPreset,
            shotTypePrompt: SHOT_TYPE_PRESETS.find((preset) => preset.id === shotTypeId)?.prompt || '',
            lightingPrompt: LIGHTING_PRESETS.find((preset) => preset.id === lightingId)?.prompt || '',
            cameraLensPrompt: [options?.omitCameraBody ? '' : cameraPreset?.prompt, lensPreset?.prompt].filter(Boolean).join(', '),
        };
    };
    const resolveShotEffectiveAspectRatio = (shot: ShotPrompt): AspectRatioOption =>
        resolveShotLensPreset(shot)?.aspectRatioOverride || referenceAspectRatio;
    const resolveFilmingDeliveryAspectRatio = () => {
        if (isKlingFalVideoModel) return klingAspectRatio;
        if (videoModel === 'ltx-23-fast' || videoModel === 'ltx-23-pro') return ltxAspectRatio;
        if (videoModel === 'p-video') return pVideoAspectRatio;
        return undefined;
    };
    const buildFilmingAspectRatioGuidance = (shot: ShotPrompt) => {
        const lensPreset = resolveShotLensPreset(shot);
        const effectiveAspectRatio = lensPreset?.aspectRatioOverride || referenceAspectRatio;
        const deliveryAspectRatio = resolveFilmingDeliveryAspectRatio();
        if (deliveryAspectRatio === '9:16') {
            return 'deliver as native 9:16 vertical cinema, keep the subject centered on the X-axis with disciplined headroom, favor top-to-bottom motion or centered push-ins, avoid lateral drift that clips faces or limbs, and keep critical action inside the centered safe zone';
        }
        if (isCinemascopeRatio(effectiveAspectRatio)) {
            return `${buildAspectRatioPromptHint(effectiveAspectRatio, lensPreset?.aspectRatioHint)}, preserve widescreen blocking, panoramic staging, side negative space, and horizontal travel even if the render container is standard 16:9`;
        }
        return '';
    };
    const applyFilmingAspectRatioToPrompt = (prompt: string, shot: ShotPrompt) =>
        appendPromptClause(prompt, buildFilmingAspectRatioGuidance(shot));
    const getShotPersonaPrompt = (shot: ShotPrompt) => {
        const personaId = getShotPersonaId(shot);
        return buildDirectorPersonaPrompt(directorPersonas, personaId, directorPersonaPromptOverride);
    };
    const buildShotStylePrompt = (shot: ShotPrompt) =>
        [projectStyleForShot(shot), getShotPersonaPrompt(shot)].filter(Boolean).join(', ');
    const applyPersonaToPrompt = (prompt: string, shot: ShotPrompt) => {
        const personaPrompt = getShotPersonaPrompt(shot);
        if (!personaPrompt) return prompt;
        const lowerPrompt = prompt.toLowerCase();
        const lowerPersona = personaPrompt.toLowerCase();
        if (lowerPrompt.includes(lowerPersona)) return prompt;
        return `${prompt}. Style notes: ${personaPrompt}.`;
    };
    const buildShotMotionPromptContext = (shot: ShotPrompt) => {
        const refinedPrompt = shot.continuityRefinedPrompt?.trim();
        const relationshipLines = relationshipLinesForShot(shot.characters || [], references);
        const relationshipText = relationshipLines.length ? `Relationships between the characters in this shot (let their movement and distance show it): ${relationshipLines.join('; ')}` : '';
        // How the characters in frame play it and move, for the characters whose notes are switched on (APP-205).
        const performanceLines = characterMotionLinesForShot(shot.characters || [], references);
        const performanceText = performanceLines.length ? `Character performance (let the movement show it): ${performanceLines.join('; ')}` : '';
        return refinedPrompt
            ? [shot.description, `Refined storyboard continuity prompt: ${refinedPrompt}`, relationshipText, performanceText].filter(Boolean).join('\n')
            : [shot.description, relationshipText, performanceText].filter(Boolean).join('\n');
    };
    const handleSavePersonaPreset = () => {
        const label = personaPresetName.trim();
        if (!label) {
            setError('Name your persona stack before saving.');
            return;
        }
        const preset = {
            id: `persona-preset-${Date.now()}`,
            label,
            directorPersonaId: personaPresetPersonaId || directorPersona,
            cameraPresetId: personaPresetCameraId || cameraPresetId,
            lensPresetId: personaPresetLensId || lensPresetId,
            lightingPresetId: personaPresetLightingId || (LIGHTING_PRESETS[0]?.id || 'golden'),
        };
        updateBible({ directorPersonaPresets: [...personaPresets, preset] });
        setPersonaPresetName('');
    };
    const handleApplyPersonaPreset = (preset: {
        directorPersonaId: string;
        cameraPresetId: string;
        lensPresetId: string;
        lightingPresetId: string;
    }) => {
        setDirectorPersona(preset.directorPersonaId);
        updateBible({ directorPersona: preset.directorPersonaId });
        setCameraPresetId(preset.cameraPresetId);
        setLensPresetId(preset.lensPresetId);
        if (shotPrompts.length > 0) {
            setShotPrompts(prev => prev.map(shot => ({
                ...shot,
                cameraPresetId: preset.cameraPresetId,
                lensPresetId: preset.lensPresetId,
                lightingPresetId: preset.lightingPresetId,
            })));
        }
    };
    const handleLoadPersonaPreset = (preset: {
        directorPersonaId: string;
        cameraPresetId: string;
        lensPresetId: string;
        lightingPresetId: string;
        label: string;
    }) => {
        setPersonaPresetName(preset.label);
        setPersonaPresetPersonaId(preset.directorPersonaId);
        setPersonaPresetCameraId(preset.cameraPresetId);
        setPersonaPresetLensId(preset.lensPresetId);
        setPersonaPresetLightingId(preset.lightingPresetId);
    };
    const handleDeletePersonaPreset = (id: string) => {
        updateBible({ directorPersonaPresets: personaPresets.filter((preset) => preset.id !== id) });
    };
    const renderPosePreset = (preset: PosePreset, size: number = 512) => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, size, size);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(2, Math.round(size * 0.012));
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        preset.links.forEach(([from, to]) => {
            const start = preset.joints[from];
            const end = preset.joints[to];
            if (!start || !end) return;
            ctx.beginPath();
            ctx.moveTo(start.x * size, start.y * size);
            ctx.lineTo(end.x * size, end.y * size);
            ctx.stroke();
        });
        ctx.fillStyle = '#38bdf8';
        const radius = Math.max(3, Math.round(size * 0.015));
        Object.values(preset.joints).forEach(({ x, y }) => {
            ctx.beginPath();
            ctx.arc(x * size, y * size, radius, 0, Math.PI * 2);
            ctx.fill();
        });
        return canvas.toDataURL('image/png');
    };
    const getReferenceKey = (ref: { type: string; name: string }) => `${ref.type}:${ref.name.toLowerCase()}`;

    const addReferenceSuggestions = (items: ReferenceSuggestion[]) => {
        if (items.length === 0) return;
        const now = Date.now();
        setReferences(prev => {
            const existing = new Set(prev.map(ref => getReferenceKey(ref)));
            const additions = items
                .filter(item => !existing.has(getReferenceKey(item)))
                .map((item, index) => ({
                    id: `${item.type}-${now}-${index}`,
                    type: item.type,
                    name: item.name,
                    description: item.description,
                    prompt: '',
                    imageUrl: null,
                    isGenerating: false,
                    tags: []
                }));
            return additions.length > 0 ? [...prev, ...additions] : prev;
        });
        const addedKeys = new Set(items.map(item => getReferenceKey(item)));
        setExtraShotSuggestions(prev => prev.filter(item => !addedKeys.has(getReferenceKey(item))));
    };

    const handleError = (e: unknown) => {
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('permission')) {
            setApiKeyReady(false);
        }
        setIsLoading(false);
    };

    const handleLoadElevenLabsVoices = async () => {
        setVoiceListStatus('loading');
        setVoiceListError(null);
        try {
            const voices = await fetchElevenLabsVoices();
            setElevenLabsVoices(voices);
            setVoiceListStatus('ready');
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            setVoiceListStatus('error');
            setVoiceListError(msg);
        }
    };

    const getShotVoiceMatches = (shot: ShotPrompt) => {
        if (!shot.characters?.length) return [];
        const normalized = shot.characters.map(name => name.toLowerCase());
        return references.filter(ref => ref.type === 'character' && normalized.some(name => name.includes(ref.name.toLowerCase()) || ref.name.toLowerCase().includes(name)));
    };

    const resolveShotVoiceCharacter = (shot: ShotPrompt) => {
        if (shot.voiceCharacterId) {
            return references.find(ref => ref.id === shot.voiceCharacterId);
        }
        const matches = getShotVoiceMatches(shot);
        if (matches.length > 0) return matches[0];
        return references.find(ref => ref.type === 'character');
    };

    const handleGenerateShotVoiceover = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot) return false;
        const voiceText = shot.voiceoverText?.trim();
        if (!voiceText) {
            setError('Add voiceover text before generating audio.');
            return false;
        }
        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, voiceoverIsGenerating: true } : s));
        try {
            const character = (shot.voiceChangerEnabled || shot.voiceCharacterId)
                ? resolveShotVoiceCharacter(shot)
                : undefined;
            // One rule picks the voice (plan 55): a picked voice endpoint, the shot's character, the narrator, then the Settings default.
            const resolved = resolveVoice({
                character,
                characters: references.filter(ref => ref.type === 'character'),
                narrator: isNarratorVoice(storyBible.narratorVoice) ? storyBible.narratorVoice : undefined,
                hubEndpoint: currentHubVoiceEndpoint(),
                defaults: settingsVoiceDefault(),
            });
            const audioItem = await speakResolved(voiceText, resolved);
            const spokenBy = resolved.via === 'engine' ? resolved.characterName : undefined;
            const voiceLabel = spokenBy ? `${spokenBy} Voiceover` : resolved.source === 'narrator' ? 'Narrator Voiceover' : 'Voiceover';
            // When a choice was passed over (a character with no voice chosen, say) the shot says which voice was used instead.
            if (resolved.notes.length > 0) {
                const voiceNote = `Voice: ${describeResolved(resolved)}`;
                setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, analysisNotes: [...(s.analysisNotes || []).filter((note) => !note.startsWith('Voice: ')), voiceNote] } : s));
            }
            const namedItem = { ...audioItem, name: `Shot ${shotNumber} ${voiceLabel}` };
            setMediaItems(prev => [...prev, namedItem]);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                ...s,
                voiceoverUrl: namedItem.url,
                voiceoverIsGenerating: false,
            } : s));
        } catch (e) {
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, voiceoverIsGenerating: false } : s));
            handleError(e);
        }
    };

    const editMultiAngleImages = async (
        prompt: string,
        baseImage: { base64: string; mimeType: string } | Array<{ base64: string; mimeType: string }>,
        opts?: { numOutputs?: number }
    ) => {
        if (useFalMultiAngle) {
            return editImageWithFalQwenMultiAngle(prompt, baseImage, opts);
        }
        const [firstImage] = Array.isArray(baseImage) ? baseImage : [baseImage];
        if (!firstImage) {
            throw new Error('Qwen Multi-Angle requires at least one reference image.');
        }
        return editImageWithQwenMultiAngle(prompt, firstImage, opts);
    };

    const buildMoodboardReferences = async (baseImageUrl?: string) => {
        const refs: { base64: string; mimeType: string }[] = [];
        if (baseImageUrl) {
            refs.push(await getBase64FromUrl(baseImageUrl));
        }
        // Right after the subject's own image, so models with only a few image slots still get it.
        const styleFrame = styleFrameUrl && styleFrameUrl !== baseImageUrl ? await loadStyleFrame() : null;
        if (styleFrame) refs.push(styleFrame);
        if (moodboardItems.length === 0) return refs;
        const moodboardRefs = await Promise.all(
            moodboardItems.map(item => getBase64FromUrl(item.url))
        );
        return [...refs, ...moodboardRefs];
    };

    const getMoodboardFallback = async () => {
        if (moodboardItems.length === 0) return undefined;
        return getBase64FromUrl(moodboardItems[0].url);
    };

    const generateReferenceImage = async (
        prompt: string,
        aspectRatio: AspectRatioOption,
        baseImageUrl?: string,
        modelOverride?: ReferenceImageModel,
        opts?: { keepBaseAsIdentity?: boolean; objectPicture?: boolean },
    ): Promise<MediaItem> => {
        const modelAspectRatio = resolveModelAspectRatio(aspectRatio);
        const requestedReferenceModel = modelOverride || referenceImageModel;
        // Auto picks a model per prompt, like the Storyboard render. With a style frame set it only
        // considers models that can be shown that frame.
        const autoCandidates = REFERENCE_MODEL_OPTIONS.map((option) => option.id).filter((id) => id !== 'auto');
        const styleFrameCandidates = styleFrameUrl ? autoCandidates.filter((id) => STYLE_FRAME_CONCEPT_MODELS.has(id)) : [];
        const selectedReferenceModel = requestedReferenceModel === 'auto'
            ? pickImageModel({ prompt, hasReferences: Boolean(baseImageUrl) || styleFrameCandidates.length > 0 }, styleFrameCandidates.length > 0 ? styleFrameCandidates : autoCandidates, 'seedream-v5-pro-fal', (id, task) => isModelTaskSupported(id, task, 'auto-routing')).model
            : requestedReferenceModel;
        if (requestedReferenceModel === 'auto') console.info(`Auto model: ${selectedReferenceModel}`);
        const selectedIsMultiAngleModel = isReferenceModelMultiAngleMode(selectedReferenceModel);
        const sendsStyleFrame = STYLE_FRAME_CONCEPT_MODELS.has(selectedReferenceModel) && styleFrameUrl !== baseImageUrl && Boolean(await loadStyleFrame());
        // Every model reads prompts differently (Midjourney params vs. Gemini prose vs. Seedream directives…).
        prompt = adaptPromptForModel(selectedReferenceModel, prompt, { kind: 'image', aspectRatio, hasReferences: Boolean(baseImageUrl) || sendsStyleFrame, styleLock: opts?.objectPicture ? null : styleLock, asWritten: Boolean(opts?.objectPicture), negatives: opts?.objectPicture ? [] : worldLook.never, styleAnchor: sendsStyleFrame });
        const loraOptions = referenceLoraUrl.trim()
            ? { loraUrl: referenceLoraUrl.trim(), loraScale: Number.isFinite(referenceLoraScale) ? referenceLoraScale : 0.75 }
            : undefined;
        let image: MediaItem;
        if (selectedReferenceModel.startsWith(CUSTOM_ENDPOINT_PREFIX)) {
            const references = endpointReferenceLimit(selectedReferenceModel) ? await buildMoodboardReferences(baseImageUrl) : [];
            image = await generateWithEndpoint(selectedReferenceModel, 'image', endpointImageInput(selectedReferenceModel, { prompt, aspectRatio: modelAspectRatio, references }));
        } else if (selectedReferenceModel === 'veo-studio-image') {
            image = await generateVeoStudioImage({ prompt, aspectRatio: modelAspectRatio, images: await buildMoodboardReferences(baseImageUrl) });
        } else if (selectedReferenceModel === 'midjourney') {
            // Concept renders are fresh takes: only the style references go along — unless the caller derives from the base (ages, outfits).
            const mjRefs: MidjourneyReference[] = [
                ...(opts?.keepBaseAsIdentity && baseImageUrl ? [{ url: baseImageUrl, name: 'identity.png', role: 'character' as const }] : []),
                ...midjourneyStyleRefs(),
            ];
            const images = await generateImagesWithMidjourney(prompt, { aspectRatio, references: mjRefs, folderPath: projectPath, styleWeight: storyBible.styleWeight, defaultParams: storyBible.midjourneyParams });
            if (!images.length) throw new Error('Midjourney returned no images.');
            image = images[0];
        } else if (isHiggsfieldImageModel(selectedReferenceModel)) {
            image = await generateImageWithHiggsfield(selectedReferenceModel, prompt, { aspectRatio });
        } else if (selectedReferenceModel === 'imagen') {
            image = await generateImageWithImagen(prompt, modelAspectRatio);
        } else if (selectedReferenceModel === 'gemini-pro') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            image = refs.length > 0
                ? await generateImageWithReferences(
                    prompt,
                    refs,
                    undefined,
                    'gemini-3-pro-image-preview',
                    { aspectRatio: modelAspectRatio, imageSize }
                )
                : await generateImageWithGemini3Pro(prompt, modelAspectRatio, imageSize);
        } else if (selectedReferenceModel === 'grok-image') {
            image = await generateImageWithGrok(prompt);
        } else if (selectedReferenceModel === 'grok-image-fal') {
            image = await generateImageWithFalGrokImagine(prompt, { aspectRatio: modelAspectRatio });
        } else if (selectedReferenceModel === 'wan-v27-image-pro-replicate') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            image = await generateImageWithWan27ImagePro(
                prompt,
                modelAspectRatio,
                imageSize,
                refs.length > 0 ? refs : undefined
            );
        } else if (selectedReferenceModel === 'wan-v27-pro-fal') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            if (refs.length > 0) {
                const edited = await editImageWithFalWanV27Pro(prompt, refs.slice(0, 4), {
                    aspectRatio: modelAspectRatio,
                    numOutputs: 1,
                });
                if (!edited.length) {
                    throw new Error('FAL WAN 2.7 Pro Edit returned no images.');
                }
                image = edited[0];
            } else {
                image = await generateImageWithFalWanV27Pro(prompt, { aspectRatio: modelAspectRatio });
            }
        } else if (selectedReferenceModel === 'nano-banana-2-fal' || selectedReferenceModel === 'nano-banana-21-fal') {
            const version = selectedReferenceModel === 'nano-banana-21-fal' ? '2.1' : '2';
            const refs = await buildMoodboardReferences(baseImageUrl);
            if (refs.length > 0) {
                const edited = await editImageWithFalNanoBanana2(prompt, refs, {
                    aspectRatio: modelAspectRatio,
                    resolution: imageSize,
                    numOutputs: 1,
                    version,
                });
                if (!edited.length) {
                    throw new Error(`FAL Nano Banana ${version} Edit returned no images.`);
                }
                image = edited[0];
            } else {
                image = await generateImageWithFalNanoBanana2(prompt, {
                    aspectRatio: modelAspectRatio,
                    resolution: imageSize,
                    version,
                });
            }
        } else if (selectedReferenceModel === 'firered') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            if (refs.length === 0) {
                throw new Error('FireRed Edit requires a base image or at least one moodboard reference.');
            }
            image = await editImageWithFireRed(prompt, refs, { aspectRatio: modelAspectRatio });
        } else if (selectedReferenceModel === 'z-image') {
            image = await generateImageWithZImage(prompt, modelAspectRatio, loraOptions);
        } else if (selectedReferenceModel === 'qwen-21-fal') {
            image = await renderQwenImage21(prompt, await buildMoodboardReferences(baseImageUrl), modelAspectRatio);
        } else if (selectedReferenceModel === 'machgen-flux2-dev' || selectedReferenceModel === 'machgen-hidream-o1') {
            image = await renderMachgenImage(selectedReferenceModel, prompt, await buildMoodboardReferences(baseImageUrl), modelAspectRatio);
        } else if (isLocalImageModel(selectedReferenceModel)) {
            const baseRef = baseImageUrl ? [await getBase64FromUrl(baseImageUrl)] : [];
            image = await generateWithLocalImageModel(selectedReferenceModel, prompt, modelAspectRatio, baseRef);
        } else if (selectedReferenceModel === 'gemini-flash' || selectedReferenceModel === 'nano-21') {
            const nanoModel = selectedReferenceModel === 'nano-21' ? GEMINI_NANO_BANANA_21_IMAGE_MODEL : 'gemini-3.1-flash-image-preview';
            const refs = await buildMoodboardReferences(baseImageUrl);
            image = refs.length > 0
                ? await generateImageWithReferences(
                    prompt,
                    refs,
                    undefined,
                    nanoModel,
                    { aspectRatio: modelAspectRatio, imageSize }
                )
                : await generateImageWithNano(prompt, { aspectRatio: modelAspectRatio, imageSize, model: nanoModel });
        } else if (selectedReferenceModel === 'qwen-2512') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : await getMoodboardFallback();
            image = await generateImageWithQwenImage(prompt, modelAspectRatio, baseImage);
        } else if (selectedReferenceModel === 'qwen-max-fal-t2i') {
            image = await generateImageWithFalQwenImageMax(prompt, { aspectRatio: modelAspectRatio });
        } else if (selectedIsMultiAngleModel) {
            if (!baseImageUrl) {
                throw new Error('Qwen Multi-Angle requires a base image. Upload or generate an image first.');
            }
            const baseImage = await getBase64FromUrl(baseImageUrl);
            const images = await editMultiAngleImages(prompt, baseImage);
            image = images[0];
        } else if (selectedReferenceModel === 'qwen-2511') {
            if (!baseImageUrl) {
                throw new Error('Qwen 2511 requires a base image. Upload or generate an image first.');
            }
            const baseImage = await getBase64FromUrl(baseImageUrl);
            image = await editImageWithQwen(prompt, baseImage, { aspectRatio: modelAspectRatio });
        } else if (selectedReferenceModel === 'z-turbo') {
            image = await generateImageWithZTurbo(prompt, modelAspectRatio, loraOptions);
        } else if (selectedReferenceModel === 'flux-pro') {
            image = await generateImageWithFlux(prompt, modelAspectRatio, loraOptions);
        } else if (selectedReferenceModel === 'flux-2-klein') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : await getMoodboardFallback();
            image = await generateImageWithFluxKlein(prompt, modelAspectRatio, baseImage, loraOptions);
        } else if (selectedReferenceModel === 'flux-2-turbo') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : await getMoodboardFallback();
            image = await generateImageWithFlux2Turbo(prompt, modelAspectRatio, baseImage, loraOptions);
        } else if (selectedReferenceModel === 'gpt-image-2-fal-edit') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            if (refs.length === 0) {
                throw new Error('GPT Image 2 needs a base image or at least one moodboard reference for concept generation.');
            }
            const edited = await editImageWithFalGptImage2(prompt, refs.slice(0, 4), {
                aspectRatio: modelAspectRatio,
                numOutputs: 1,
                quality: 'high',
                outputFormat: 'png',
            });
            if (!edited.length) {
                throw new Error('FAL GPT Image 2 returned no concept images.');
            }
            image = edited[0];
        } else if (selectedReferenceModel === 'gpt-image-1-5') {
            image = await generateImageWithGptImage15(prompt, modelAspectRatio);
        } else if (selectedReferenceModel === 'seedream-v5-lite-fal') {
            image = await generateImageWithFalSeedreamV5Lite(prompt, { aspectRatio: modelAspectRatio });
        } else if (selectedReferenceModel === 'seedream') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            image = refs.length > 0
                ? await generateImageWithSeedreamReferences(prompt, refs, modelAspectRatio, seedreamSize)
                : await generateImageWithSeedream(prompt, modelAspectRatio, seedreamSize);
        } else if (selectedReferenceModel === 'gpt-image-2-fal') {
            image = await generateImageWithFalGptImage2(prompt, {
                aspectRatio: modelAspectRatio,
                numOutputs: 1,
                quality: 'high',
                outputFormat: 'png',
            });
        } else if (selectedReferenceModel === 'seedream-v5-pro-fal') {
            image = await generateImageWithFalSeedreamV5Pro(prompt, { aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
        } else if (selectedReferenceModel === 'seedream-v5-pro-fal-edit') {
            const refs = await buildMoodboardReferences(baseImageUrl);
            if (refs.length > 0) {
                const edited = await editImageWithFalSeedreamV5Pro(prompt, refs.slice(0, 10), { aspectRatio: modelAspectRatio, numOutputs: 1, outputFormat: 'png' });
                if (!edited.length) {
                    throw new Error('FAL Seedream 5.0 Pro Edit returned no images.');
                }
                image = edited[0];
            } else {
                image = await generateImageWithFalSeedreamV5Pro(prompt, { aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
            }
        } else if (selectedReferenceModel === 'krea-2-large-fal' || selectedReferenceModel === 'krea-2-turbo-fal') {
            const kreaAspect = modelAspectRatio === '3:4' ? '4:5' : modelAspectRatio;
            const styleRefs = selectedReferenceModel === 'krea-2-large-fal' ? (await buildMoodboardReferences(baseImageUrl)).slice(0, 3) : [];
            image = await generateImageWithFalKrea2(prompt, {
                variant: selectedReferenceModel === 'krea-2-large-fal' ? 'large' : 'turbo',
                aspectRatio: kreaAspect,
                styleReferences: styleRefs.length > 0 ? styleRefs : undefined,
            });
        } else if (selectedReferenceModel === 'ideogram-v4-fal') {
            image = await generateImageWithFalIdeogramV4(prompt, { aspectRatio: modelAspectRatio, renderingSpeed: imageSize === '1K' ? 'TURBO' : 'QUALITY' });
        } else if (selectedReferenceModel === 'krea-3-fal' || selectedReferenceModel === 'krea-3-fal-edit') {
            const krea3Options = { aspectRatio: modelAspectRatio, variant: imageSize === '1K' ? 'jam' as const : 'berry' as const };
            const refs = selectedReferenceModel === 'krea-3-fal-edit' ? await buildMoodboardReferences(baseImageUrl) : [];
            if (refs.length > 0) {
                const edited = await editImageWithFalKrea3(prompt, refs.slice(0, 8), krea3Options);
                if (!edited.length) {
                    throw new Error('FAL Krea 3 Edit returned no images.');
                }
                image = edited[0];
            } else {
                image = await generateImageWithFalKrea3(prompt, krea3Options);
            }
        } else if (selectedReferenceModel === 'flux-3-fal' || selectedReferenceModel === 'flux-3-fal-edit') {
            const refs = selectedReferenceModel === 'flux-3-fal-edit' ? await buildMoodboardReferences(baseImageUrl) : [];
            if (refs.length > 0) {
                const edited = await editImageWithFalFlux3(prompt, refs.slice(0, 10), toFlux3Options(aspectRatio, imageSize));
                if (!edited.length) {
                    throw new Error('FAL FLUX.3 Edit returned no images.');
                }
                image = edited[0];
            } else {
                image = await generateImageWithFalFlux3(prompt, toFlux3Options(aspectRatio, imageSize));
            }
        } else if (ADDED_IMAGE_MODELS.has(selectedReferenceModel)) {
            const refs = ADDED_IMAGE_MODELS_WITH_REFERENCES.has(selectedReferenceModel) ? await buildMoodboardReferences(baseImageUrl) : [];
            image = await renderAddedImageModel(selectedReferenceModel, prompt, refs, modelAspectRatio, loraOptions);
        } else {
            image = await generateImageWithNano(prompt, { aspectRatio: modelAspectRatio, imageSize });
        }
        return await applyCinemascopeCrop(image, aspectRatio);
    };

    const gatherMarketingReferences = async (asset: ExtraAsset) => {
        const maxCharacterRefs = 3;
        const maxEnvironmentRefs = 1;
        const maxStoryboardRefs = 1;
        const refs: { base64: string; mimeType: string }[] = [];

        const linkedRefs = asset.linkedConceptIds?.length
            ? references.filter(ref => asset.linkedConceptIds?.includes(ref.id))
            : references;

        const characterRefs = linkedRefs.filter(ref => ref.type === 'character' && ref.imageUrl).slice(0, maxCharacterRefs);
        const environmentRefs = linkedRefs.filter(ref => ref.type === 'environment' && ref.imageUrl).slice(0, maxEnvironmentRefs);

        const linkedShots = asset.linkedShotNumbers?.length
            ? shotPrompts.filter(shot => asset.linkedShotNumbers?.includes(shot.shot))
            : shotPrompts;
        const storyboardRefs = linkedShots
            .filter(shot => shot.imageUrl)
            .slice(0, maxStoryboardRefs);

        for (const ref of [...characterRefs, ...environmentRefs]) {
            if (!ref.imageUrl) continue;
            refs.push(await getBase64FromUrl(ref.imageUrl));
        }
        for (const shot of storyboardRefs) {
            if (!shot.imageUrl) continue;
            refs.push(await getBase64FromUrl(shot.imageUrl));
        }

        const characterNames = characterRefs.map(ref => ref.name);
        const environmentNames = environmentRefs.map(ref => ref.name);
        const storyboardNotes = storyboardRefs.map(shot => `Shot ${shot.shot}${shot.description ? `: ${shot.description}` : ''}`);

        return {
            refs,
            characterNames,
            environmentNames,
            storyboardNotes,
        };
    };

    /** Makes the picture, then trims it to the exact shape picked when the model could only give a near one (APP-734). */
    const generateMarketingImage = async (asset: ExtraAsset): Promise<MediaItem> => {
        const image = await generateMarketingImageRaw(asset);
        const target = marketingShape(asset.aspectRatio).number;
        try {
            const bitmap = await createImageBitmap(await (await fetch(image.url)).blob());
            const off = isOffShape(bitmap.width, bitmap.height, target);
            bitmap.close();
            return off ? { ...image, url: await cropImageToAspectRatio(image.url, target) } : image;
        } catch {
            return image;
        }
    };

    const generateMarketingImageRaw = async (asset: ExtraAsset): Promise<MediaItem> => {
        const { refs, characterNames, environmentNames, storyboardNotes } = await gatherMarketingReferences(asset);
        const contextLines: string[] = [];
        if (characterNames.length > 0) {
            contextLines.push(`Primary characters: ${characterNames.join(', ')}`);
        }
        if (environmentNames.length > 0) {
            contextLines.push(`Primary environment: ${environmentNames.join(', ')}`);
        }
        if (storyboardNotes.length > 0) {
            contextLines.push(`Storyboard reference: ${storyboardNotes.join(' | ')}`);
        }

        const prompt = buildExtraAssetPrompt(asset, {
            projectTitle: storyBible.title,
            logline: storyBible.logline,
            style: storyBible.selectedStyle,
            linkedCharacterNames: references
                .filter(r => asset.linkedConceptIds?.includes(r.id))
                .map(r => r.name),
        });
        const enrichedPrompt = contextLines.length > 0
            ? `${prompt}\n\nContext:\n${contextLines.map(line => `- ${line}`).join('\n')}\n\nUse the reference images to match characters, wardrobe, environment, and mood.`
            : prompt;
        // APP-734: the asset keeps its shape as a preset id ("square-1x1") or a ratio; ask the model for a ratio it offers.
        const shape = marketingShape(asset.aspectRatio, marketingImageModel === 'veo-studio-image' ? veoStudioAspectRatios('image') : COMMON_MODEL_RATIOS);
        const aspectRatio = shape.ratio as AspectRatioOption;
        const modelAspectRatio = shape.model as ModelAspectRatio;
        const baseImageUrl = asset.imageUrl || undefined;

        if (marketingImageModel.startsWith(CUSTOM_ENDPOINT_PREFIX)) {
            return applyCinemascopeCrop(await generateWithEndpoint(marketingImageModel, 'image', endpointImageInput(marketingImageModel, { prompt: enrichedPrompt, aspectRatio: modelAspectRatio, references: refs })), aspectRatio);
        }
        if (marketingImageModel === 'veo-studio-image') {
            const portraitPoster = String(aspectRatio) === '2:3';
            const image = await generateVeoStudioImage({ prompt: enrichedPrompt, aspectRatio: portraitPoster ? '3:4' : modelAspectRatio, images: refs });
            if (portraitPoster) return { ...image, url: await cropImageToAspectRatio(image.url, 2 / 3) };
            return applyCinemascopeCrop(image, aspectRatio);
        }
        if (marketingImageModel === 'nano-banana-pro') {
            return generateImageWithNanoBananaPro(enrichedPrompt, modelAspectRatio, imageSize, refs);
        }

        if (marketingImageModel === 'imagen') {
            return generateImageWithImagen(enrichedPrompt, modelAspectRatio);
        }

        if (marketingImageModel === 'gemini-pro') {
            if (isReplicateGoogleProvider()) {
                return generateImageWithGemini3ProReplicateOnly(enrichedPrompt, modelAspectRatio, imageSize, refs);
            }
            if (refs.length > 0) {
                return generateImageWithReferences(
                    enrichedPrompt,
                    refs,
                    undefined,
                    'gemini-3-pro-image-preview',
                    { aspectRatio: modelAspectRatio, imageSize }
                );
            }
            return generateImageWithGemini3Pro(enrichedPrompt, modelAspectRatio, imageSize);
        }

        if (marketingImageModel === 'grok-image') {
            return generateImageWithGrok(enrichedPrompt);
        }

        if (marketingImageModel === 'grok-image-fal') {
            return generateImageWithFalGrokImagine(enrichedPrompt, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'wan-v27-image-pro-replicate') {
            return generateImageWithWan27ImagePro(
                enrichedPrompt,
                modelAspectRatio,
                imageSize,
                refs.length > 0 ? refs : undefined
            );
        }

        if (marketingImageModel === 'wan-v27-pro-fal') {
            if (refs.length > 0) {
                const edited = await editImageWithFalWanV27Pro(enrichedPrompt, refs.slice(0, 4), {
                    aspectRatio: modelAspectRatio,
                    numOutputs: 1,
                });
                if (!edited.length) {
                    throw new Error('FAL WAN 2.7 Pro Edit returned no images.');
                }
                return edited[0];
            }
            return generateImageWithFalWanV27Pro(enrichedPrompt, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'nano-banana-2-fal' || marketingImageModel === 'nano-banana-21-fal') {
            const version = marketingImageModel === 'nano-banana-21-fal' ? '2.1' : '2';
            if (refs.length > 0) {
                const edited = await editImageWithFalNanoBanana2(enrichedPrompt, refs, {
                    aspectRatio: modelAspectRatio,
                    resolution: imageSize,
                    numOutputs: 1,
                    version,
                });
                if (!edited.length) {
                    throw new Error(`FAL Nano Banana ${version} Edit returned no images.`);
                }
                return edited[0];
            }
            return generateImageWithFalNanoBanana2(enrichedPrompt, {
                aspectRatio: modelAspectRatio,
                resolution: imageSize,
                version,
            });
        }

        if (marketingImageModel === 'firered') {
            const fireRedInputs = baseImageUrl
                ? [await getBase64FromUrl(baseImageUrl), ...refs]
                : refs;
            if (fireRedInputs.length === 0) {
                throw new Error('FireRed Edit requires a base image or at least one linked reference image.');
            }
            return editImageWithFireRed(enrichedPrompt, fireRedInputs, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'z-image') {
            return generateImageWithZImage(enrichedPrompt, modelAspectRatio);
        }

        if (marketingImageModel === 'qwen-21-fal') {
            return renderQwenImage21(enrichedPrompt, refs, modelAspectRatio);
        }

        if (marketingImageModel === 'machgen-flux2-dev' || marketingImageModel === 'machgen-hidream-o1') {
            return renderMachgenImage(marketingImageModel, enrichedPrompt, refs, modelAspectRatio);
        }

        if (isLocalImageModel(marketingImageModel)) {
            const baseRef = baseImageUrl ? [await getBase64FromUrl(baseImageUrl)] : [];
            return generateWithLocalImageModel(marketingImageModel, enrichedPrompt, modelAspectRatio, baseRef);
        }

        if (marketingImageModel === 'gemini-flash' || marketingImageModel === 'nano-21') {
            const nanoModel = marketingImageModel === 'nano-21' ? GEMINI_NANO_BANANA_21_IMAGE_MODEL : 'gemini-3.1-flash-image-preview';
            if (refs.length > 0) {
                return generateImageWithReferences(
                    enrichedPrompt,
                    refs,
                    undefined,
                    nanoModel,
                    { aspectRatio: modelAspectRatio, imageSize }
                );
            }
            return generateImageWithNano(enrichedPrompt, { aspectRatio: modelAspectRatio, imageSize, model: nanoModel });
        }

        if (marketingImageModel === 'qwen-2512') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : undefined;
            return generateImageWithQwenImage(enrichedPrompt, modelAspectRatio, baseImage);
        }

        if (marketingImageModel === 'qwen-max-fal-t2i') {
            return generateImageWithFalQwenImageMax(enrichedPrompt, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'qwen-multiangle') {
            if (!baseImageUrl) {
                throw new Error('Qwen Multi-Angle requires a base image. Upload an image first.');
            }
            const baseImage = await getBase64FromUrl(baseImageUrl);
            const images = await editMultiAngleImages(prompt, baseImage);
            return images[0];
        }

        if (marketingImageModel === 'qwen-max-fal-edit') {
            if (!baseImageUrl) {
                throw new Error('Qwen Image Max Edit (FAL) requires a base image. Upload an image first.');
            }
            const baseImage = await getBase64FromUrl(baseImageUrl);
            const images = await editMultiAngleImages(prompt, baseImage);
            return images[0];
        }

        if (marketingImageModel === 'qwen-2511') {
            if (!baseImageUrl) {
                throw new Error('Qwen 2511 requires a base image. Upload an image first.');
            }
            const baseImage = await getBase64FromUrl(baseImageUrl);
            return editImageWithQwen(enrichedPrompt, baseImage, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'z-turbo') {
            return generateImageWithZTurbo(enrichedPrompt, modelAspectRatio);
        }

        if (marketingImageModel === 'flux-pro') {
            return generateImageWithFlux(enrichedPrompt, modelAspectRatio);
        }

        if (marketingImageModel === 'flux-2-klein') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : undefined;
            return generateImageWithFluxKlein(enrichedPrompt, modelAspectRatio, baseImage);
        }

        if (marketingImageModel === 'flux-2-turbo') {
            const baseImage = baseImageUrl ? await getBase64FromUrl(baseImageUrl) : undefined;
            return generateImageWithFlux2Turbo(enrichedPrompt, modelAspectRatio, baseImage);
        }

        if (marketingImageModel === 'gpt-image-1-5') {
            return generateImageWithGptImage15(enrichedPrompt, modelAspectRatio);
        }

        if (marketingImageModel === 'seedream-v5-lite-fal') {
            return generateImageWithFalSeedreamV5Lite(enrichedPrompt, { aspectRatio: modelAspectRatio });
        }

        if (marketingImageModel === 'seedream') {
            if (refs.length > 0) {
                return generateImageWithSeedreamReferences(enrichedPrompt, refs, modelAspectRatio, seedreamSize);
            }
            return generateImageWithSeedream(enrichedPrompt, modelAspectRatio, seedreamSize);
        }

        if (marketingImageModel === 'gpt-image-2-fal-edit' || marketingImageModel === 'gpt-image-2-fal') {
            if (marketingImageModel === 'gpt-image-2-fal-edit' && refs.length > 0) {
                const edited = await editImageWithFalGptImage2(enrichedPrompt, refs.slice(0, 4), {
                    aspectRatio: modelAspectRatio,
                    numOutputs: 1,
                    quality: 'high',
                    outputFormat: 'png',
                });
                if (!edited.length) {
                    throw new Error('FAL GPT Image 2 Edit returned no images.');
                }
                return edited[0];
            }
            return generateImageWithFalGptImage2(enrichedPrompt, {
                aspectRatio: modelAspectRatio,
                numOutputs: 1,
                quality: 'high',
                outputFormat: 'png',
            });
        }

        if (marketingImageModel === 'seedream-v5-pro-fal' || marketingImageModel === 'seedream-v5-pro-fal-edit') {
            if (marketingImageModel === 'seedream-v5-pro-fal-edit' && refs.length > 0) {
                const edited = await editImageWithFalSeedreamV5Pro(enrichedPrompt, refs.slice(0, 10), { aspectRatio: modelAspectRatio, numOutputs: 1, outputFormat: 'png' });
                if (!edited.length) {
                    throw new Error('FAL Seedream 5.0 Pro Edit returned no images.');
                }
                return edited[0];
            }
            return generateImageWithFalSeedreamV5Pro(enrichedPrompt, { aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
        }

        if (marketingImageModel === 'krea-2-large-fal' || marketingImageModel === 'krea-2-turbo-fal') {
            return generateImageWithFalKrea2(enrichedPrompt, {
                variant: marketingImageModel === 'krea-2-large-fal' ? 'large' : 'turbo',
                aspectRatio: modelAspectRatio === '3:4' ? '4:5' : modelAspectRatio,
                styleReferences: marketingImageModel === 'krea-2-large-fal' && refs.length > 0 ? refs.slice(0, 3) : undefined,
            });
        }

        if (marketingImageModel === 'ideogram-v4-fal') {
            return generateImageWithFalIdeogramV4(enrichedPrompt, { aspectRatio: modelAspectRatio, renderingSpeed: imageSize === '1K' ? 'TURBO' : 'QUALITY' });
        }

        if (marketingImageModel === 'krea-3-fal' || marketingImageModel === 'krea-3-fal-edit') {
            const krea3Options = { aspectRatio: modelAspectRatio, variant: imageSize === '1K' ? 'jam' as const : 'berry' as const };
            if (marketingImageModel === 'krea-3-fal-edit' && refs.length > 0) {
                const edited = await editImageWithFalKrea3(enrichedPrompt, refs.slice(0, 8), krea3Options);
                if (!edited.length) {
                    throw new Error('FAL Krea 3 Edit returned no images.');
                }
                return edited[0];
            }
            return generateImageWithFalKrea3(enrichedPrompt, krea3Options);
        }

        if (marketingImageModel === 'flux-3-fal' || marketingImageModel === 'flux-3-fal-edit') {
            if (marketingImageModel === 'flux-3-fal-edit' && refs.length > 0) {
                const edited = await editImageWithFalFlux3(enrichedPrompt, refs.slice(0, 10), toFlux3Options(aspectRatio, imageSize));
                if (!edited.length) {
                    throw new Error('FAL FLUX.3 Edit returned no images.');
                }
                return edited[0];
            }
            return generateImageWithFalFlux3(enrichedPrompt, toFlux3Options(aspectRatio, imageSize));
        }

        if (ADDED_IMAGE_MODELS.has(marketingImageModel)) {
            const addedRefs = baseImageUrl && marketingImageModel === 'z-turbo-img2img' ? [await getBase64FromUrl(baseImageUrl), ...refs] : refs;
            return renderAddedImageModel(marketingImageModel, enrichedPrompt, addedRefs, modelAspectRatio);
        }

        return generateImageWithNano(enrichedPrompt, { aspectRatio: modelAspectRatio, imageSize });
    };

    const finalizeReferenceImage = async (
        reference: ReferenceItem,
        image: MediaItem,
        angleUrls?: string[]
    ): Promise<Pick<ReferenceItem, 'imageUrl' | 'multiAngleUrls'> & { extraVersions?: string[] }> => {
        const stableUrl = await stabilizeReferenceImageUrl(reference, image.url);
        const stableAngles = angleUrls
            ? await Promise.all(angleUrls.map(url => stabilizeReferenceImageUrl(reference, url)))
            : undefined;
        // Models that return a grid (Midjourney) hand the remaining images over as versions.
        const extras = (image.imageVersions || []).filter((url) => url && url !== image.url);
        const extraVersions = extras.length
            ? await Promise.all(extras.map((url) => stabilizeReferenceImageUrl(reference, url)))
            : undefined;
        return {
            imageUrl: stableUrl,
            multiAngleUrls: stableAngles,
            extraVersions,
        };
    };

    const generateReferenceImageWithAngles = async (
        reference: ReferenceItem,
        prompt: string,
        aspectRatio: AspectRatioOption,
        baseImageUrl?: string,
        modelOverride?: ReferenceImageModel,
    ): Promise<{ image: MediaItem; angleUrls?: string[] }> => {
        const selectedReferenceModel = modelOverride || referenceImageModel;
        const selectedIsMultiAngleModel = isReferenceModelMultiAngleMode(selectedReferenceModel);
        if (!selectedIsMultiAngleModel) {
            // The world's "never show" rules name things ("danger to the birds"); on a picture of one object, naming them draws them.
            const image = await generateReferenceImage(prompt, aspectRatio, baseImageUrl, selectedReferenceModel, { objectPicture: reference.type === 'prop' || reference.type === 'product' });
            return { image };
        }
        if (!baseImageUrl) {
            throw new Error('Qwen Multi-Angle requires a base image. Upload or generate an image first.');
        }

        const baseImage = await getBase64FromUrl(baseImageUrl);
        const images = await editMultiAngleImages(prompt, baseImage);
        if (images.length === 0) {
            throw new Error('Qwen multi-angle returned no images.');
        }
        if (!isCinemascopeRatio(aspectRatio)) {
            return { image: images[0], angleUrls: images.map(img => img.url) };
        }
        const croppedAngles = await Promise.all(
            images.map(img => applyCinemascopeCrop(img, aspectRatio))
        );
        return {
            image: croppedAngles[0],
            angleUrls: croppedAngles.map(img => img.url)
        };
    };

    const applyCinemascopeCropToImages = async (images: MediaItem[], aspectRatio: AspectRatioOption) => {
        if (!isCinemascopeRatio(aspectRatio)) return images;
        return Promise.all(images.map(img => applyCinemascopeCrop(img, aspectRatio)));
    };

    const buildVersionList = (versions: string[] | undefined, currentUrl?: string | null) => {
        const list = (versions || []).filter(Boolean);
        if (currentUrl && !list.includes(currentUrl)) {
            list.push(currentUrl);
        }
        return list;
    };

    const buildVersionNotes = (notes: string[] | undefined, versions: string[]) => {
        return versions.map((_, index) => notes?.[index] ?? '');
    };

    const applyReferenceVersion = (
        reference: ReferenceItem,
        nextUrl: string | null,
        nextAngles?: string[],
        modelLabel?: string | null,
        nextAngleMeta?: AngleMetadata[],
        extraVersions?: string[]
    ): Pick<ReferenceItem, 'imageUrl' | 'imageVersions' | 'selectedVersionIndex' | 'multiAngleUrls' | 'multiAngleMeta' | 'generatedBy' | 'imageVersionNotes'> => {
        const generatedBy = modelLabel === null ? undefined : modelLabel ?? reference.generatedBy;
        const resolvedAngleMeta = nextAngleMeta
            ? nextAngleMeta
            : nextAngles
                ? reference.multiAngleMeta && reference.multiAngleMeta.length > 0
                    ? reference.multiAngleMeta.map((meta, index) => ({
                        ...meta,
                        url: nextAngles[index] || meta.url,
                    }))
                    : buildAngleMetaFromUrls(nextAngles)
                : reference.multiAngleMeta;
        const resolvedAngleUrls = nextAngleMeta
            ? nextAngleMeta.map((meta) => meta.url)
            : nextAngles ?? reference.multiAngleUrls;
        if (!nextUrl) {
            const list = buildVersionList(reference.imageVersions, reference.imageUrl);
            return {
                imageUrl: null,
                imageVersions: reference.imageVersions,
                selectedVersionIndex: reference.selectedVersionIndex,
                multiAngleUrls: resolvedAngleUrls,
                multiAngleMeta: resolvedAngleMeta,
                generatedBy,
                imageVersionNotes: buildVersionNotes(reference.imageVersionNotes, list),
            };
        }
        const list = buildVersionList(reference.imageVersions, reference.imageUrl);
        const withMain = list.includes(nextUrl) ? list : [...list, nextUrl];
        const nextList = (extraVersions || []).reduce((acc, url) => (url && !acc.includes(url) ? [...acc, url] : acc), withMain);
        return {
            imageUrl: nextUrl,
            imageVersions: nextList,
            selectedVersionIndex: nextList.indexOf(nextUrl),
            multiAngleUrls: resolvedAngleUrls,
            multiAngleMeta: resolvedAngleMeta,
            generatedBy,
            imageVersionNotes: buildVersionNotes(reference.imageVersionNotes, nextList),
        };
    };

    const applyShotVersion = (
        shot: ShotPrompt,
        nextUrl: string,
        modelLabel?: string | null
    ): Pick<ShotPrompt, 'imageUrl' | 'imageVersions' | 'selectedVersionIndex' | 'generatedBy'> => {
        const generatedBy = modelLabel === null ? undefined : modelLabel ?? shot.generatedBy;
        const list = buildVersionList(shot.imageVersions, shot.imageUrl);
        const nextList = list.includes(nextUrl) ? list : [...list, nextUrl];
        return {
            imageUrl: nextUrl,
            imageVersions: nextList,
            selectedVersionIndex: nextList.indexOf(nextUrl),
            generatedBy,
        };
    };
    const buildShotVersionList = (shot: ShotPrompt) => buildVersionList(shot.imageVersions, shot.imageUrl);
    const openShotCompare = (shot: ShotPrompt) => {
        const versions = buildShotVersionList(shot);
        if (versions.length < 2) return;
        const currentIndex = typeof shot.selectedVersionIndex === 'number'
            ? shot.selectedVersionIndex
            : Math.max(0, versions.indexOf(shot.imageUrl || versions[versions.length - 1]));
        const leftIndex = Math.max(0, Math.min(currentIndex, versions.length - 1));
        const rightIndex = leftIndex === versions.length - 1 ? Math.max(0, leftIndex - 1) : leftIndex + 1;
        setCompareState({ shotId: shot.shot, leftIndex, rightIndex });
    };
    const compareShot = compareState
        ? shotPrompts.find((shot) => shot.shot === compareState.shotId) || null
        : null;
    const compareVersions = compareShot ? buildShotVersionList(compareShot) : [];
    const compareLeftIndex = compareState
        ? Math.max(0, Math.min(compareState.leftIndex, compareVersions.length - 1))
        : 0;
    const compareRightIndex = compareState
        ? Math.max(0, Math.min(compareState.rightIndex, compareVersions.length - 1))
        : 0;
    const compareLeftUrl = compareVersions[compareLeftIndex];
    const compareRightUrl = compareVersions[compareRightIndex];

    const buildRelightSettings = (): RelightSettings => ({
        presetId: relightPresetId,
        directionId: relightDirectionId,
        intensity: relightIntensity,
        softness: relightSoftness,
        color: relightColor,
        environment: relightEnvironment,
        notes: relightNotes,
    });

    const applyRelightSettingsToState = (settings?: RelightSettings, model?: RelightModel) => {
        const next = settings || DEFAULT_RELIGHT_SETTINGS;
        setRelightPresetId(next.presetId || DEFAULT_RELIGHT_SETTINGS.presetId);
        setRelightDirectionId(next.directionId || DEFAULT_RELIGHT_SETTINGS.directionId);
        setRelightIntensity(typeof next.intensity === 'number' ? next.intensity : DEFAULT_RELIGHT_SETTINGS.intensity);
        setRelightSoftness(typeof next.softness === 'number' ? next.softness : DEFAULT_RELIGHT_SETTINGS.softness);
        setRelightColor(next.color || DEFAULT_RELIGHT_SETTINGS.color);
        setRelightEnvironment(next.environment || DEFAULT_RELIGHT_SETTINGS.environment);
        setRelightNotes(next.notes || DEFAULT_RELIGHT_SETTINGS.notes);
        if (model) {
            setRelightModel(model);
        }
    };

    const openRelightForReference = (id: string) => {
        const ref = references.find(item => item.id === id);
        if (!ref?.imageUrl) {
            setError('Generate or upload a reference image before relighting.');
            return false;
        }
        if (referenceImageModel === 'veo-studio-image') setRelightModel('veo-studio');
        setRelightStatus(null);
        setActiveRelight({ target: { kind: 'reference', id }, imageUrl: ref.imageUrl, title: `Relight: ${ref.name || 'Reference'}` });
    };

    const openRelightForShot = (shotNumber: number) => {
        const shot = shotPrompts.find(item => item.shot === shotNumber);
        if (!shot?.imageUrl) {
            setError('Generate or upload a storyboard frame before relighting.');
            return;
        }
        applyRelightSettingsToState(shot.relightSettings, shot.relightModel || (referenceImageModel === 'veo-studio-image' ? 'veo-studio' : undefined));
        setRelightStatus(null);
        setActiveRelight({ target: { kind: 'shot', shot: shotNumber }, imageUrl: shot.imageUrl, title: `Relight: Shot ${shotNumber}` });
    };

    const handleRelightApply = async () => {
        if (!activeRelight) return;
        setRelightIsRunning(true);
        setRelightStatus('Relighting...');
        try {
            const baseImage = await getBase64FromUrl(activeRelight.imageUrl);
            const relightPrompt = buildRelightPrompt(buildRelightSettings());
            const modelLabel = relightModel === 'veo-studio' ? 'VEO Studio Nano Banana Pro' : relightModel === 'gemini' ? 'Gemini 3 Pro' : 'Replicate (Qwen Edit)';
            const item = relightModel === 'veo-studio'
                ? await applyCinemascopeCrop(await generateVeoStudioImage({ prompt: relightPrompt, aspectRatio: resolveModelAspectRatio(referenceAspectRatio), images: [baseImage] }), referenceAspectRatio)
                : relightModel === 'gemini'
                ? await relightImageWithGemini3Pro(relightPrompt, baseImage, referenceAspectRatio, imageSize)
                : await relightImageWithReplicate(relightPrompt, baseImage, { aspectRatio: referenceAspectRatio });
            if (activeRelight.target.kind === 'reference') {
                const targetId = (activeRelight.target as { id: string }).id;
                setReferences(prev => prev.map(ref => ref.id === targetId
                    ? { ...ref, ...applyReferenceVersion(ref, item.url, undefined, `Relight (${modelLabel})`) }
                    : ref));
            } else {
                const targetShot = (activeRelight.target as { shot: number }).shot;
                const nextSettings = buildRelightSettings();
                setShotPrompts(prev => prev.map(shot => shot.shot === targetShot
                    ? { ...shot, ...applyShotVersion(shot, item.url, `Relight (${modelLabel})`), relightSettings: nextSettings, relightModel }
                    : shot));
            }
            setRelightStatus('Relight complete.');
        } catch (e) {
            handleError(e);
            setRelightStatus(e instanceof Error ? e.message : 'Relight failed.');
        } finally {
            setRelightIsRunning(false);
        }
    };

    const fetchStyleSuggestions = async (scriptText: string) => {
        try {
            const styles = await suggestVisualStyles(scriptText);
            setStyleSuggestions(styles);
        } catch (e) { console.error("Style suggestion failed", e); }
    };

    // --- Script Phase Logic ---
    const runWriteProjectScript = useCallback(async ({
        prompt,
        length,
        mode,
    }: {
        prompt: string;
        length?: ScriptLength;
        mode?: 'fast' | 'slow';
    }) => {
        const trimmedPrompt = prompt.trim();
        if (!trimmedPrompt) {
            throw new Error('Please enter an idea.');
        }

        const resolvedLength = length || scriptLength;
        const resolvedMode = mode || scriptWritingMode;
        setIsLoading(
            resolvedMode === 'fast'
                ? 'Writing Script (Fast Mode)...'
                : 'Writing Script (Slow Quality Mode)...'
        );
        try {
            const generatedScript = await generateScriptWithMode(trimmedPrompt, resolvedLength, resolvedMode);
            updateBible({ script: generatedScript, title: trimmedPrompt.slice(0, 30) });
            setScriptInputMode('paste');
            fetchStyleSuggestions(generatedScript);
            return {
                detail: `Script draft written to the script panel with ${generatedScript.length} characters.`,
                script: generatedScript,
            };
        } catch (e) {
            handleError(e);
            throw e;
        } finally {
            setIsLoading(false);
        }
    }, [fetchStyleSuggestions, scriptLength, scriptWritingMode, updateBible]);

    const handleGenerateScript = async () => {
        try {
            await runWriteProjectScript({
                prompt: scriptGenerationPrompt,
                length: scriptLength,
                mode: scriptWritingMode,
            });
        } catch {
            // Error is already surfaced via handleError.
        }
    };

    const commitScriptRevision = useCallback((
        originalScript: string,
        revisedScript: string,
        options?: {
            diff?: string;
            summary?: string[];
        },
    ) => {
        const createdAt = new Date().toISOString();
        const existingRevisions = storyBible.scriptRevisions || [];
        const hasOriginal = existingRevisions.some((rev) => rev.label === 'Original');
        const baseRevisions = hasOriginal
            ? existingRevisions
            : [
                ...existingRevisions,
                {
                    id: `rev-${Date.now()}-original`,
                    label: 'Original',
                    createdAt,
                    script: originalScript,
                },
            ];
        const revisionCount = baseRevisions.filter((rev) => rev.label.startsWith('Revision ')).length;
        const nextRevisionLabel = `Revision ${revisionCount + 1}`;
        updateBible({
            script: revisedScript,
            scriptRevisions: [
                ...baseRevisions,
                {
                    id: `rev-${Date.now()}`,
                    label: nextRevisionLabel,
                    createdAt,
                    script: revisedScript,
                    diff: options?.diff,
                    summary: options?.summary,
                },
            ],
        });
        return nextRevisionLabel;
    }, [storyBible.scriptRevisions, updateBible]);

    const runImproveProjectScript = useCallback(async (payload?: {
        instruction?: string;
        targetScore?: number;
        maxPasses?: number;
    }) => {
        const initialScript = (storyBible.script || '').trim();
        if (!initialScript) {
            throw new Error('Write or generate a script first.');
        }

        const rewriteInstruction = payload?.instruction?.trim() || '';
        const targetScore = Math.max(50, Math.min(100, Math.round(payload?.targetScore || 82)));
        const maxPasses = Math.max(1, Math.min(3, Math.round(payload?.maxPasses || 2)));
        let workingScript = initialScript;
        let latestReport: ScriptQualityReport | null = null;
        let latestImprovement: ScriptDoctorImprovement | null = null;
        let passesApplied = 0;
        const extraSummary: string[] = [];

        setIsLoading('Studio Agent is refining the script...');
        setScriptDoctorStatus('Analyzing script quality...');
        try {
            if (rewriteInstruction) {
                const rewrittenScript = await editScriptSelection(workingScript, workingScript, rewriteInstruction);
                if (rewrittenScript.trim()) {
                    workingScript = rewrittenScript.trim();
                    extraSummary.push(`Assistant rewrite: ${rewriteInstruction}`);
                }
            }

            while (passesApplied < maxPasses) {
                latestReport = await analyzeScriptQuality(workingScript);
                setScriptReport(latestReport);
                if (latestReport.score >= targetScore) {
                    break;
                }
                setScriptDoctorStatus(`Applying Script Doctor pass ${passesApplied + 1}/${maxPasses}...`);
                latestImprovement = await applyScriptDoctorImprovements(workingScript, latestReport);
                workingScript = latestImprovement.revisedScript;
                passesApplied += 1;
            }

            const revisionSummary = [
                ...extraSummary,
                ...(latestImprovement?.summary || []),
                latestReport ? `Final score: ${latestReport.score}/100` : null,
            ].filter(Boolean) as string[];

            if (workingScript !== initialScript) {
                const revisionLabel = commitScriptRevision(initialScript, workingScript, {
                    diff: latestImprovement?.diff,
                    summary: revisionSummary.length > 0 ? revisionSummary : undefined,
                });
                fetchStyleSuggestions(workingScript);
                setScriptDoctorStatus(`${revisionLabel} created.`);
            } else {
                updateBible({ script: workingScript });
                fetchStyleSuggestions(workingScript);
                setScriptDoctorStatus(latestReport ? `Script already meets the target score (${latestReport.score}/100).` : 'Script checked.');
            }

            setScriptDoctorPreview(latestImprovement);
            return {
                detail: latestReport
                    ? `Script refined. Final quality score ${latestReport.score}/100 after ${passesApplied} Script Doctor pass${passesApplied === 1 ? '' : 'es'}.`
                    : 'Script refined.',
                score: latestReport?.score,
                passesApplied,
            };
        } catch (e) {
            handleError(e);
            setScriptDoctorStatus(e instanceof Error ? e.message : 'Failed to improve script.');
            throw e;
        } finally {
            setIsLoading(false);
        }
    }, [commitScriptRevision, fetchStyleSuggestions, storyBible.script, updateBible]);

    const prepareScriptImagePayload = async (file: File): Promise<{ base64: string; mimeType: string }> => {
        const base64 = await fileToBase64(file);
        const mimeType = file.type || 'image/jpeg';
        if (typeof document === 'undefined') return { base64, mimeType };

        const src = `data:${mimeType};base64,${base64}`;
        const loaded = await new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to read image "${file.name}".`));
            img.src = src;
        });

        const maxSide = 1600;
        const largestSide = Math.max(loaded.width, loaded.height);
        if (!largestSide || largestSide <= maxSide) {
            return { base64, mimeType };
        }

        const ratio = maxSide / largestSide;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(loaded.width * ratio));
        canvas.height = Math.max(1, Math.round(loaded.height * ratio));
        const context = canvas.getContext('2d');
        if (!context) return { base64, mimeType };
        context.drawImage(loaded, 0, 0, canvas.width, canvas.height);

        const outMimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(outMimeType, 0.78);
        const [, outBase64 = base64] = dataUrl.split(',');
        return { base64: outBase64, mimeType: outMimeType };
    };

    const handleScriptImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []).filter(file => file.type.startsWith('image/'));
        if (files.length === 0) return;
        if (!apiKeyReady) {
            setError('Add your API key first to generate a script from images.');
            e.target.value = '';
            return;
        }

        setError(null);
        setIsLoading(`Analyzing ${Math.min(files.length, 6)} image(s) and writing script...`);
        try {
            const payload = await Promise.all(files.slice(0, 6).map(prepareScriptImagePayload));
            const generatedScript = await generateScriptFromImages({
                images: payload,
                length: scriptLength,
                prompt: scriptGenerationPrompt,
            });
            const titleBase = scriptGenerationPrompt.trim() || files[0]?.name.replace(/\.[^/.]+$/, '') || 'Image-based Script';
            updateBible({ script: generatedScript, title: titleBase.slice(0, 60) });
            setScriptInputMode('paste');
            fetchStyleSuggestions(generatedScript);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to generate script from images.');
        } finally {
            setIsLoading(false);
            e.target.value = '';
        }
    };

    const resolveAudioMimeType = (file: File) => {
        if (file.type) return file.type;
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.mp3')) return 'audio/mpeg';
        if (lower.endsWith('.m4a')) return 'audio/mp4';
        if (lower.endsWith('.aac')) return 'audio/aac';
        if (lower.endsWith('.ogg')) return 'audio/ogg';
        if (lower.endsWith('.flac')) return 'audio/flac';
        if (lower.endsWith('.wav')) return 'audio/wav';
        return 'audio/mpeg';
    };

    const focusScriptEditorSoon = () => {
        window.setTimeout(() => {
            scriptTextAreaRef.current?.focus();
        }, 0);
    };

    const applyDirectorTranscriptToScript = (mode: 'replace' | 'append') => {
        const transcript = directorAudioTranscript.trim();
        if (!transcript) {
            setDirectorAudioStatus('No transcript available yet.');
            return;
        }

        const existingScript = (storyBible.script || '').trim();
        const nextScript = mode === 'append' && existingScript
            ? `${existingScript}\n\n${transcript}`
            : transcript;
        const fallbackTitle = directorAudioSourceName
            ? directorAudioSourceName.replace(/\.[^/.]+$/, '')
            : storyBible.title;

        updateBible({
            script: nextScript,
            title: storyBible.title || fallbackTitle,
        });
        setDirectorTreatment(null);
        setActiveDirectorSnapshotId(null);
        setScriptInputMode('paste');
        setActivePhase('script');
        setDirectorAudioStatus(mode === 'append'
            ? 'Transcript appended to Script.'
            : 'Transcript imported into Script.');
        fetchStyleSuggestions(nextScript);
        focusScriptEditorSoon();
    };

    const isVideoTranscriptFile = (file: File) => {
        if (file.type.startsWith('video/')) return true;
        const lower = file.name.toLowerCase();
        return ['.mp4', '.mov', '.m4v', '.webm', '.avi', '.mkv'].some((ext) => lower.endsWith(ext));
    };

    const handleDirectorAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        if (!apiKeyReady) {
            setError('Add your API key first to transcribe audio in Director Mode.');
            return;
        }

        setError(null);
        const isVideoFile = isVideoTranscriptFile(file);
        setDirectorAudioStatus(`${isVideoFile ? 'Transcribing video' : 'Transcribing audio'} ${file.name}...`);
        setIsDirectorAudioTranscribing(true);
        setIsLoading(`${isVideoFile ? 'Transcribing video' : 'Transcribing audio'} ${file.name}...`);

        try {
            const transcript = (isVideoFile
                ? await transcribeVideo(file)
                : await transcribeAudio({
                    base64: await fileToBase64(file),
                    mimeType: resolveAudioMimeType(file),
                })).trim();

            if (!transcript) {
                throw new Error(`No transcript was returned for this ${isVideoFile ? 'video' : 'audio'} file.`);
            }

            setDirectorAudioTranscript(transcript);
            setDirectorAudioSourceName(file.name);
            setDirectorAudioStatus(`Transcript ready from ${file.name}.`);
        } catch (e) {
            const msg = e instanceof Error ? e.message : 'Failed to transcribe audio.';
            setDirectorAudioStatus(`Transcription failed: ${msg}`);
            handleError(e);
        } finally {
            setIsDirectorAudioTranscribing(false);
            setIsLoading(false);
        }
    };

    const directorLiveSystemInstruction = useMemo(() => {
        const trimmedScript = (storyBible.script || '').trim();
        const scriptExcerpt = trimmedScript
            ? trimmedScript.slice(0, 8000)
            : 'No script has been written yet.';
        const shotPreview = directorTreatment?.shots?.slice(0, 10).map((shot) => {
            const label = shot.shotLabel || shot.shotNumber;
            return `Shot ${label}: ${shot.description}`;
        }).join('\n') || 'No shot treatment exists yet.';
        const personaSummary = directorPersonaMeta?.summary || 'No persona selected.';
        const styleSummary = (stylePrompt || visualStyle || storyBible.selectedStyle || 'No explicit style set.').trim();

        return [
            'You are the live Director Mode assistant inside an AI video production app.',
            'Speak naturally, keep answers concise, and help the user shape scenes, pacing, shot ideas, and cinematic intent.',
            'If the user dictates scene ideas or story beats, help turn them into clean script language they can paste into the project.',
            `Project title: ${storyBible.title || 'Untitled Project'}.`,
            `Director persona: ${directorPersonaMeta?.label || 'Default'} - ${personaSummary}`,
            `Visual style: ${styleSummary}`,
            `Current script:\n${scriptExcerpt}`,
            `Current director treatment preview:\n${shotPreview}`,
        ].join('\n\n');
    }, [
        directorPersonaMeta,
        directorTreatment,
        storyBible.script,
        storyBible.selectedStyle,
        storyBible.title,
        stylePrompt,
        visualStyle,
    ]);

    const handleScriptSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
        const target = e.target as HTMLTextAreaElement;
        const start = target.selectionStart;
        const end = target.selectionEnd;
        if (start !== end) {
            setSelectedScriptText(target.value.substring(start, end));
            setShowEditPopup(true);
        } else {
            setShowEditPopup(false);
        }
    };

    const handleEditScriptSelection = async () => {
        if (!selectedScriptText || !editInstruction) return;
        setIsLoading("Rewriting selection...");
        try {
            const rewritten = await editScriptSelection(storyBible.script, selectedScriptText, editInstruction);
            const newScript = storyBible.script.replace(selectedScriptText, rewritten);
            updateBible({ script: newScript });
            setShowEditPopup(false);
            setEditInstruction('');
            setSelectedScriptText('');
        } catch (e) { handleError(e); } finally { setIsLoading(false); }
    };

    const handleSuggestNextBeats = async () => {
        setIsLoading("Brainstorming plot twists...");
        try {
            const suggestions = await suggestNextPlotPoints(storyBible.script);
            setPlotSuggestions(suggestions);
        } catch (e) { handleError(e); } finally { setIsLoading(false); }
    };

    const handleAppendBeat = (beat: string) => {
        const newScript = `${storyBible.script}\n\n[SUGGESTED BEAT]\n${beat}\n`;
        updateBible({ script: newScript });
        setPlotSuggestions([]);
    };

    const handleAnalyzeScriptQuality = async () => {
        if (!storyBible.script) return setError("No script to analyze.");
        setIsLoading("AI Script Doctor is analyzing...");
        try {
            const report = await analyzeScriptQuality(storyBible.script);
            setScriptReport(report);
            setScriptDoctorPreview(null);
            setScriptDoctorStatus(null);
        } catch (e) { handleError(e); } finally { setIsLoading(false); }
    };

    const handleApplyScriptDoctor = async () => {
        if (!storyBible.script || !scriptReport) return;
        setIsApplyingScriptDoctor(true);
        setScriptDoctorStatus('Applying Script Doctor improvements...');
        try {
            const originalScript = storyBible.script;
            const result = await applyScriptDoctorImprovements(originalScript, scriptReport);
            const createdAt = new Date().toISOString();
            const existingRevisions = storyBible.scriptRevisions || [];
            const hasOriginal = existingRevisions.some((rev) => rev.label === 'Original');
            const baseRevisions = hasOriginal
                ? existingRevisions
                : [
                    ...existingRevisions,
                    {
                        id: `rev-${Date.now()}-original`,
                        label: 'Original',
                        createdAt,
                        script: originalScript,
                    },
                ];
            const revisionCount = baseRevisions.filter((rev) => rev.label.startsWith('Revision ')).length;
            const nextRevisionLabel = `Revision ${revisionCount + 1}`;
            updateBible({
                script: result.revisedScript,
                scriptRevisions: [
                    ...baseRevisions,
                    {
                        id: `rev-${Date.now()}`,
                        label: nextRevisionLabel,
                        createdAt,
                        script: result.revisedScript,
                        diff: result.diff,
                        summary: result.summary,
                    },
                ],
            });
            setScriptDoctorPreview(result);
            setScriptDoctorStatus(`${nextRevisionLabel} created.`);
        } catch (e) {
            handleError(e);
            setScriptDoctorStatus(e instanceof Error ? e.message : 'Failed to apply improvements.');
        } finally {
            setIsApplyingScriptDoctor(false);
        }
    };

    const handleScriptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsLoading('Reading Script...');
        try {
            const lowerName = file.name.toLowerCase();
            if (lowerName.endsWith('.pdf')) setIsLoading('Parsing PDF...');
            else if (lowerName.endsWith('.docx')) setIsLoading('Parsing DOCX...');
            else if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) setIsLoading('Parsing spreadsheet...');
            else setIsLoading('Reading document...');

            const scriptContent = await parseScriptDocument(file);
            updateBible({ script: scriptContent, title: file.name.replace(/\.[^/.]+$/, "") });
            fetchStyleSuggestions(scriptContent);
        } catch (err) { setError((err as Error).message); } finally { setIsLoading(false); }
    };

    const handleOneClickSceneWallPdfImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';

        if (!file.name.toLowerCase().endsWith('.pdf')) {
            setError('Please select a PDF file for Scene Wall one-click import.');
            return;
        }

        setError(null);
        setIsLoading('Importing PDF, analyzing script and building Scene Wall...');
        try {
            const scriptContent = await parsePdfScript(file);
            const sourceName = file.name;
            updateBible({
                script: scriptContent,
                title: file.name.replace(/\.[^/.]+$/, ''),
            });
            fetchStyleSuggestions(scriptContent);

            await runScriptBreakdown(scriptContent, {
                syncSceneWall: true,
                forceEnableSceneWall: true,
                sceneWallSourceName: sourceName,
            });

            onToggleSceneWallFeature?.(true);
            setActivePhase('scene_wall');
        } catch (err) {
            handleError(err);
        } finally {
            setIsLoading(false);
        }
    };

    type ScriptBreakdownOptions = {
        syncSceneWall?: boolean;
        forceEnableSceneWall?: boolean;
        sceneWallSourceName?: string;
        chunkConcurrency?: number;
    };

    const runScriptBreakdown = async (scriptText: string, options?: ScriptBreakdownOptions) => {
        const guidelines = await generateProductionGuidelines({ ...storyBible, script: scriptText });
        updateBible({ productionGuidelines: guidelines });

        const OUTFIT_VARIANT_HINT_RE = /(outfit|wardrobe|look|clothes|clothing|costume|dress|jacket|casual|formal|date night|uniform|swimsuit|beachwear|business|evening|streetwear|athleisure|armor|suit)/i;
        const normalizeLabel = (value: string) => value.replace(/\s+/g, ' ').trim();
        const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const mergeTags = (left?: string[], right?: string[]) =>
            Array.from(new Set([...(left || []), ...(right || [])].map((tag) => normalizeLabel(tag || '')).filter(Boolean)));
        const mergeDescriptions = (left?: string, right?: string) => {
            const a = normalizeLabel(left || '');
            const b = normalizeLabel(right || '');
            if (!a) return b;
            if (!b) return a;
            const lowerA = a.toLowerCase();
            const lowerB = b.toLowerCase();
            if (lowerA.includes(lowerB)) return a;
            if (lowerB.includes(lowerA)) return b;
            return `${a}; ${b}`;
        };
        const normalizeEnvironmentKey = (value: string) => {
            const normalized = normalizeLabel(value || '')
                .replace(/^(?:INT\.?|EXT\.?|INT\/EXT\.?|EST\.?|I\/E\.?)\s*/i, '')
                .replace(/\s*[-:–—]\s*(?:day|night|dawn|dusk|morning|evening|sunset|sunrise|noon)\b.*$/i, '')
                .trim()
                .toLowerCase();
            return normalized || normalizeLabel(value || '').toLowerCase();
        };
        const getReferenceKey = (type: ReferenceItem['type'], name: string) => {
            if (type === 'environment') return normalizeEnvironmentKey(name);
            return normalizeLabel(name || '').toLowerCase();
        };
        const parseCharacterIdentity = (rawName: string) => {
            const name = normalizeLabel(rawName || '');
            const trailingParentheses = name.match(/^(.*?)(?:\s*\(([^)]+)\))$/);
            if (trailingParentheses) {
                const baseName = normalizeLabel(trailingParentheses[1] || '');
                const variantLabel = normalizeLabel(trailingParentheses[2] || '');
                if (baseName && variantLabel && OUTFIT_VARIANT_HINT_RE.test(variantLabel)) {
                    return { baseName, variantLabel };
                }
            }
            const separated = name.match(/^(.*?)(?:\s*[-:–—]\s*)(.+)$/);
            if (separated) {
                const baseName = normalizeLabel(separated[1] || '');
                const variantLabel = normalizeLabel(separated[2] || '');
                if (baseName && variantLabel && OUTFIT_VARIANT_HINT_RE.test(variantLabel)) {
                    return { baseName, variantLabel };
                }
            }
            return { baseName: name, variantLabel: '' };
        };
        const stripVariantFromDescription = (description: string, variantLabel: string) => {
            const cleaned = normalizeLabel(description || '');
            if (!cleaned || !variantLabel) return cleaned;
            return normalizeLabel(cleaned.replace(new RegExp(escapeRegExp(variantLabel), 'ig'), ''));
        };
        const buildOutfitFromVariant = (variantLabel: string, sourceDescription: string, index: number): CharacterOutfit => ({
            id: `outfit-auto-${Date.now()}-${index}-${Math.random().toString(16).slice(2, 6)}`,
            name: variantLabel,
            description: 'Auto-extracted from script breakdown',
            prompt: [`Outfit: ${variantLabel}`, normalizeLabel(sourceDescription || '')].filter(Boolean).join('. '),
            isGenerating: false,
            isGeneratingAngles: false,
        });
        const mergeOutfitLists = (existing?: CharacterOutfit[], incoming?: CharacterOutfit[]) => {
            const merged = new Map<string, CharacterOutfit>();
            [...(existing || []), ...(incoming || [])].forEach((outfit) => {
                if (!outfit) return;
                const keyName = normalizeLabel(outfit.name || '').toLowerCase();
                const keyPrompt = normalizeLabel(outfit.prompt || '').toLowerCase();
                const key = keyName || keyPrompt;
                if (!key) return;
                const current = merged.get(key);
                if (!current) {
                    merged.set(key, outfit);
                    return;
                }
                merged.set(key, {
                    ...current,
                    ...outfit,
                    name: current.name || outfit.name,
                    prompt: current.prompt || outfit.prompt,
                    description: current.description || outfit.description,
                    imageUrl: current.imageUrl || outfit.imageUrl,
                });
            });
            return Array.from(merged.values());
        };
        const characterKey = (name: string) => parseCharacterIdentity(name).baseName.toLowerCase();

        const splitScriptForBreakdown = (text: string, maxChunkChars = 9000) => {
            if (text.length <= maxChunkChars) return [text];
            const sceneHeader = /^\s*(?:\[SCENE\]\s*)?(?:\d{1,4}[A-Z]?(?:[.)-])?\s+)?(INT\.?|EXT\.?|INT\/EXT\.?|EST\.?|I\/E\.?)/i;
            const lines = text.split(/\r?\n/);
            const scenes: string[] = [];
            let current: string[] = [];
            let hasSceneHeaders = false;

            lines.forEach((line) => {
                if (sceneHeader.test(line.trim())) {
                    hasSceneHeaders = true;
                    if (current.length) scenes.push(current.join('\n'));
                    current = [line];
                } else {
                    current.push(line);
                }
            });
            if (current.length) scenes.push(current.join('\n'));

            const chunks: string[] = [];
            const source = hasSceneHeaders ? scenes : text.split(/\n{2,}/);
            let buffer = '';

            const flush = () => {
                if (buffer.trim()) chunks.push(buffer.trim());
                buffer = '';
            };

            source.forEach((block) => {
                if (!block.trim()) return;
                if (!buffer) {
                    buffer = block;
                    return;
                }
                if ((buffer.length + block.length + 2) <= maxChunkChars) {
                    buffer = `${buffer}\n\n${block}`;
                    return;
                }
                flush();
                if (block.length > maxChunkChars) {
                    for (let i = 0; i < block.length; i += maxChunkChars) {
                        chunks.push(block.slice(i, i + maxChunkChars));
                    }
                    buffer = '';
                } else {
                    buffer = block;
                }
            });
            flush();
            return chunks.length ? chunks : [text.slice(0, maxChunkChars)];
        };

        const mergeAnalysisResult = (
            base: { characters: Array<{ name: string; description: string }>; environments: Array<{ name: string; description: string }>; products?: Array<{ name: string; description: string }> },
            part: { characters: Array<{ name: string; description: string }>; environments: Array<{ name: string; description: string }>; products?: Array<{ name: string; description: string }> },
        ) => ({
            characters: [...(base.characters || []), ...(part.characters || [])],
            environments: [...(base.environments || []), ...(part.environments || [])],
            products: [...(base.products || []), ...(part.products || [])],
        });

        const extractEnvironmentFromSlugline = (slugline: string) =>
            normalizeLabel(
                (slugline || '')
                    .replace(/^\s*(INT\.|EXT\.|INT\/EXT\.|EXT\/INT\.|I\/E\.|E\/I\.)\s*/i, '')
                    .replace(/\s*[-:–—]\s*(DAY|NIGHT|DAWN|DUSK|MORNING|EVENING|SUNSET|SUNRISE|NOON)\b.*$/i, '')
                    .replace(/\s+/g, ' ')
                    .trim(),
            );

        const extractCharacterSignalsFromChunk = (chunkText: string) => {
            const names = new Set<string>();
            chunkText
                .replace(/\r/g, '\n')
                .split('\n')
                .forEach((line) => {
                    const match = line.match(/^\s*\[CHARACTER\]\s+(.+)$/i);
                    if (!match) return;
                    const cleaned = normalizeLabel(match[1] || '')
                        .replace(/\([^)]*\)/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    if (!cleaned) return;
                    names.add(cleaned);
                });
            return Array.from(names);
        };

        const buildDeterministicReferenceFallback = (chunkText: string) => {
            const characterSignals = extractCharacterSignalsFromChunk(chunkText).map((name) => ({
                name,
                description: 'Extracted from screenplay character cue.',
            }));
            const environmentSignals = parseSluglinesFromScript(chunkText)
                .map((slugline) => extractEnvironmentFromSlugline(slugline))
                .filter(Boolean)
                .map((name) => ({
                    name,
                    description: 'Extracted from screenplay slugline.',
                }));
            return {
                characters: characterSignals,
                environments: environmentSignals,
                products: [] as Array<{ name: string; description: string }>,
            };
        };

        const analyzeChunkWithFallback = async (chunkText: string, chunkLabel: string) => {
            try {
                const result = await analyzeScriptForReferences(chunkText);
                return mergeAnalysisResult(result, buildDeterministicReferenceFallback(chunkText));
            } catch (error) {
                if (chunkText.length < 1800) {
                    return buildDeterministicReferenceFallback(chunkText);
                }
                const fallbackChunks = splitScriptForBreakdown(chunkText, Math.max(2000, Math.floor(chunkText.length / 2)));
                if (fallbackChunks.length <= 1) {
                    return buildDeterministicReferenceFallback(chunkText);
                }
                let merged = { characters: [], environments: [], products: [] as Array<{ name: string; description: string }> };
                for (let i = 0; i < fallbackChunks.length; i += 1) {
                    try {
                        const partial = await analyzeScriptForReferences(fallbackChunks[i]);
                        merged = mergeAnalysisResult(merged, partial);
                    } catch (chunkError) {
                        console.warn(`Script reference sub-chunk failed (${chunkLabel} · ${i + 1}/${fallbackChunks.length})`, chunkError);
                    }
                    merged = mergeAnalysisResult(merged, buildDeterministicReferenceFallback(fallbackChunks[i]));
                }
                return merged;
            }
        };

        const normalizeSceneWallSlugline = (value: string) =>
            value
                .replace(/\s+/g, ' ')
                .replace(/^\s+|\s+$/g, '')
                .toUpperCase();

        const mergeSceneWallEntries = (
            current: SceneWallContextEntry[],
            incoming: SceneWallContextEntry[],
        ) => {
            const next = [...current];
            incoming.forEach((entry) => {
                const slugline = normalizeSceneWallSlugline(entry.slugline || '');
                if (!slugline) return;
                const cleaned: SceneWallContextEntry = {
                    slugline,
                    summary: (entry.summary || '').trim(),
                    characters: Array.from(new Set((entry.characters || []).map((name) => (name || '').trim()).filter(Boolean))).slice(0, 12),
                    environments: Array.from(new Set((entry.environments || []).map((name) => (name || '').trim()).filter(Boolean))).slice(0, 8),
                    shotHints: Array.from(new Set((entry.shotHints || []).map((hint) => (hint || '').trim()).filter(Boolean))).slice(0, 10),
                };

                const previous = next[next.length - 1];
                if (previous && normalizeSceneWallSlugline(previous.slugline) === slugline) {
                    const mergedCharacters = Array.from(new Set([...(previous.characters || []), ...(cleaned.characters || [])]));
                    const mergedEnvironments = Array.from(new Set([...(previous.environments || []), ...(cleaned.environments || [])]));
                    const mergedHints = Array.from(new Set([...(previous.shotHints || []), ...(cleaned.shotHints || [])]));
                    next[next.length - 1] = {
                        slugline: previous.slugline,
                        summary: previous.summary || cleaned.summary,
                        characters: mergedCharacters,
                        environments: mergedEnvironments,
                        shotHints: mergedHints,
                    };
                    return;
                }

                next.push(cleaned);
            });
            return next;
        };

        const ensureSceneWallSluglineCoverage = (
            extracted: SceneWallContextEntry[],
            parserSluglines: string[],
        ): SceneWallContextEntry[] => {
            if (parserSluglines.length === 0) return extracted;

            const extractedBySlug = new Map<string, SceneWallContextEntry[]>();
            extracted.forEach((entry) => {
                const key = normalizeSceneWallSlugline(entry.slugline || '');
                if (!key) return;
                const list = extractedBySlug.get(key) || [];
                list.push(entry);
                extractedBySlug.set(key, list);
            });

            const used = new Set<SceneWallContextEntry>();
            const aligned: SceneWallContextEntry[] = [];

            parserSluglines.forEach((slugline, index) => {
                const normalizedSlugline = normalizeSceneWallSlugline(slugline);
                const slugMatches = extractedBySlug.get(normalizedSlugline) || [];
                const bySlug = slugMatches.find((entry) => !used.has(entry));
                if (bySlug) {
                    used.add(bySlug);
                    aligned.push({ ...bySlug, slugline: normalizedSlugline });
                    return;
                }

                const byIndex = extracted[index];
                if (byIndex && !used.has(byIndex)) {
                    used.add(byIndex);
                    aligned.push({ ...byIndex, slugline: normalizedSlugline });
                    return;
                }

                aligned.push({ slugline: normalizedSlugline });
            });

            extracted.forEach((entry) => {
                if (!used.has(entry)) aligned.push(entry);
            });

            return aligned;
        };

        const analyzeSceneWallChunkWithFallback = async (chunkText: string, chunkLabel: string, depth = 0): Promise<SceneWallContextEntry[]> => {
            const sluglineFallback = parseSluglinesFromScript(chunkText).map((slugline) => ({ slugline }));
            try {
                const result = await analyzeScriptForSceneWallChunk(chunkText);
                const scenes = Array.isArray(result?.scenes) ? result.scenes : [];
                if (scenes.length > 0) return scenes;
                if (sluglineFallback.length > 0) return sluglineFallback;
                if (chunkText.length < 1800 || depth >= 2) return [];
            } catch (error) {
                if (chunkText.length < 1800 || depth >= 2) {
                    if (sluglineFallback.length > 0) return sluglineFallback;
                    throw error;
                }
            }

            const fallbackChunks = splitScriptForBreakdown(chunkText, Math.max(2000, Math.floor(chunkText.length / 2)));
            if (fallbackChunks.length <= 1) {
                return sluglineFallback;
            }
            let merged: SceneWallContextEntry[] = [];
            for (let i = 0; i < fallbackChunks.length; i += 1) {
                try {
                    const partial = await analyzeSceneWallChunkWithFallback(
                        fallbackChunks[i],
                        `${chunkLabel}.${i + 1}`,
                        depth + 1,
                    );
                    merged = mergeSceneWallEntries(merged, partial);
                } catch (chunkError) {
                    console.warn(`Scene wall sub-chunk failed (${chunkLabel} · ${i + 1}/${fallbackChunks.length})`, chunkError);
                    const fallback = parseSluglinesFromScript(fallbackChunks[i]).map((slugline) => ({ slugline }));
                    merged = mergeSceneWallEntries(merged, fallback);
                }
            }
            if (merged.length > 0) return merged;
            return sluglineFallback;
        };

        const analyzeSceneWallChunkSafe = async (chunkText: string, chunkLabel: string): Promise<SceneWallContextEntry[]> => {
            try {
                const analyzed = await analyzeSceneWallChunkWithFallback(chunkText, chunkLabel);
                if (analyzed.length > 0) return analyzed;
            } catch (sceneError) {
                console.warn(`Scene wall chunk analysis failed (${chunkLabel})`, sceneError);
            }
            return parseSluglinesFromScript(chunkText).map((slugline) => ({ slugline }));
        };

        const mergeChunkResultIntoReferences = (
            currentRefs: ReferenceItem[],
            chunkResult: { characters: Array<{ name: string; description: string }>; environments: Array<{ name: string; description: string }>; products?: Array<{ name: string; description: string }> },
            chunkIndex: number,
        ) => {
            const incomingCharacters = new Map<string, ReferenceItem>();
            chunkResult.characters.forEach((character, index) => {
                const parsed = parseCharacterIdentity(character.name || '');
                const baseName = parsed.baseName || normalizeLabel(character.name || '') || `Character ${index + 1}`;
                const description = stripVariantFromDescription(character.description || '', parsed.variantLabel) || normalizeLabel(character.description || '');
                const outfitVariant = parsed.variantLabel
                    ? [buildOutfitFromVariant(parsed.variantLabel, character.description || '', index)]
                    : [];
                const candidate: ReferenceItem = {
                    id: `char-breakdown-${chunkIndex}-${Date.now()}-${index}`,
                    type: 'character',
                    name: baseName,
                    description,
                    prompt: '',
                    imageUrl: null,
                    isGenerating: false,
                    tags: [],
                    characterBackground: 'white',
                    characterPerspective: 'full_body',
                    outfits: outfitVariant.length > 0 ? outfitVariant : undefined,
                };
                const key = characterKey(baseName);
                const current = incomingCharacters.get(key);
                if (!current) {
                    incomingCharacters.set(key, candidate);
                    return;
                }
                const mergedOutfits = mergeOutfitLists(current.outfits, candidate.outfits);
                incomingCharacters.set(key, {
                    ...current,
                    description: mergeDescriptions(current.description, candidate.description),
                    outfits: mergedOutfits.length > 0 ? mergedOutfits : current.outfits,
                });
            });

            const incomingOtherRefs: ReferenceItem[] = [
                ...chunkResult.environments.map((env, i) => ({
                    id: `env-breakdown-${chunkIndex}-${Date.now()}-${i}`,
                    type: 'environment' as const,
                    name: normalizeLabel(env.name || '') || `Environment ${i + 1}`,
                    description: normalizeLabel(env.description || ''),
                    prompt: '',
                    imageUrl: null,
                    isGenerating: false,
                    tags: [],
                })),
                ...(chunkResult.products || []).map((prod, i) => ({
                    id: `prod-breakdown-${chunkIndex}-${Date.now()}-${i}`,
                    type: 'product' as const,
                    name: normalizeLabel(prod.name || '') || `Product ${i + 1}`,
                    description: normalizeLabel(prod.description || ''),
                    prompt: '',
                    imageUrl: null,
                    isGenerating: false,
                    tags: [],
                })),
            ];

            const combined = [...currentRefs, ...Array.from(incomingCharacters.values()), ...incomingOtherRefs];
            const deduped: ReferenceItem[] = [];
            const dedupIndex = new Map<string, number>();

            combined.forEach((ref) => {
                const key = ref.type === 'character'
                    ? `character:${characterKey(ref.name || '')}`
                    : `${ref.type}:${getReferenceKey(ref.type, ref.name || '')}`;
                const existingIndex = dedupIndex.get(key);
                if (typeof existingIndex !== 'number') {
                    dedupIndex.set(key, deduped.length);
                    if (ref.type === 'character') {
                        deduped.push({ ...ref, name: parseCharacterIdentity(ref.name || '').baseName || ref.name });
                    } else {
                        deduped.push(ref);
                    }
                    return;
                }

                const existing = deduped[existingIndex];
                if (existing.type === 'character' && ref.type === 'character') {
                    const mergedOutfits = mergeOutfitLists(existing.outfits, ref.outfits);
                    deduped[existingIndex] = {
                        ...existing,
                        name: parseCharacterIdentity(existing.name || ref.name).baseName || ref.name,
                        description: mergeDescriptions(existing.description, ref.description),
                        outfits: mergedOutfits.length > 0 ? mergedOutfits : existing.outfits,
                        tags: mergeTags(existing.tags, ref.tags),
                    };
                    return;
                }

                deduped[existingIndex] = {
                    ...existing,
                    description: mergeDescriptions(existing.description, ref.description),
                    tags: mergeTags(existing.tags, ref.tags),
                    prompt: existing.prompt || ref.prompt,
                    imageUrl: existing.imageUrl || ref.imageUrl,
                };
            });

            return deduped;
        };

        const chunks = splitScriptForBreakdown(scriptText, 9000);
        const syncSceneWall = !!(options?.syncSceneWall && onChangeSceneWallState);
        const requestedConcurrency = Number(options?.chunkConcurrency);
        const chunkConcurrency = Math.max(
            1,
            Math.min(
                Number.isFinite(requestedConcurrency)
                    ? Math.floor(requestedConcurrency)
                    : (syncSceneWall ? 2 : 3),
                4,
            ),
        );
        let mergedReferences = [...references];
        let sceneWallEntries: SceneWallContextEntry[] = [];
        let completedReferenceChunks = 0;
        let completedSceneChunks = 0;
        const updateBreakdownProgress = () => {
            if (syncSceneWall) {
                setIsLoading(
                    `Analyzing script chunks (parallel x${chunkConcurrency}) · references ${completedReferenceChunks}/${chunks.length} · scene wall ${completedSceneChunks}/${chunks.length}...`
                );
                return;
            }
            setIsLoading(`Analyzing script chunks (parallel x${chunkConcurrency}) · references ${completedReferenceChunks}/${chunks.length}...`);
        };

        updateBreakdownProgress();
        for (let start = 0; start < chunks.length; start += chunkConcurrency) {
            const batchEnd = Math.min(start + chunkConcurrency, chunks.length);
            const indices = Array.from({ length: batchEnd - start }, (_, offset) => start + offset);
            const batchResults = await Promise.all(indices.map(async (chunkIndex) => {
                const chunkText = chunks[chunkIndex];
                const chunkLabel = `${chunkIndex + 1}/${chunks.length}`;

                const referencePromise = analyzeChunkWithFallback(chunkText, chunkLabel).then((result) => {
                    completedReferenceChunks += 1;
                    updateBreakdownProgress();
                    return result;
                });

                const scenePromise = syncSceneWall
                    ? analyzeSceneWallChunkSafe(chunkText, chunkLabel).then((result) => {
                        completedSceneChunks += 1;
                        updateBreakdownProgress();
                        return result;
                    })
                    : Promise.resolve([] as SceneWallContextEntry[]);

                const [chunkResult, sceneChunk] = await Promise.all([referencePromise, scenePromise]);
                return { chunkIndex, chunkResult, sceneChunk };
            }));

            batchResults
                .sort((a, b) => a.chunkIndex - b.chunkIndex)
                .forEach(({ chunkIndex, chunkResult, sceneChunk }) => {
                    mergedReferences = mergeChunkResultIntoReferences(mergedReferences, chunkResult, chunkIndex);
                    if (syncSceneWall) {
                        sceneWallEntries = mergeSceneWallEntries(sceneWallEntries, sceneChunk);
                    }
                });

            setReferences(mergedReferences);
        }

        if (shotPrompts.length > 0 && mergedReferences.length > 0) {
            setShotPrompts(prev => prev.map(shot => ({
                ...shot,
                description: shot.description || shot.prompt || '',
                contextReferences: buildContextReferencesFromConcept(shot, mergedReferences),
            })));
        }

        if (syncSceneWall) {
            const parserSluglines = parseSluglinesFromScript(scriptText);
            const coveredEntries = ensureSceneWallSluglineCoverage(sceneWallEntries, parserSluglines);
            const hasExtractedEntries = coveredEntries.length > 0;
            const fallbackSluglines = hasExtractedEntries
                ? []
                : parserSluglines.map((slugline) => ({ slugline }));
            const nextSceneWall = buildSceneWallFromProjectContext({
                scriptText,
                shotPrompts,
                references: mergedReferences,
                sceneEntries: hasExtractedEntries ? coveredEntries : fallbackSluglines,
                existing: sceneWallState || null,
                enabled: options.forceEnableSceneWall ? true : (sceneWallState?.enabled !== false),
                vfxPrefix: sceneWallState?.vfxPrefix,
                autoLinkStoryboard: sceneWallState?.autoLinkStoryboard,
                autoLinkConcept: sceneWallState?.autoLinkConcept,
                autoSyncFromScriptContext: sceneWallState?.autoSyncFromScriptContext,
                scriptSourceName: options.sceneWallSourceName || sceneWallState?.scriptSourceName || 'Script Analysis',
            });
            onChangeSceneWallState(nextSceneWall);
        }
        return mergedReferences;
    };

    const handleAnalyzeScript = async () => {
        if (!storyBible.script) return setError("No script to analyze.");
        setIsLoading("Analyzing Script for Breakdown...");
        try {
            await runScriptBreakdown(storyBible.script, {
                syncSceneWall: canUseSceneWall && sceneWallEnabled,
                sceneWallSourceName: sceneWallState?.scriptSourceName || 'Script Analysis',
            });
            setActivePhase(postScriptPhase);
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeepSyncSceneWallFromScript = async (sourceName?: string) => {
        if (!storyBible.script?.trim()) {
            setError('Add or upload a script in Script phase first.');
            return;
        }
        setIsLoading('Running deep Scene Wall sync (chunked LLM analysis)...');
        try {
            await runScriptBreakdown(storyBible.script, {
                syncSceneWall: true,
                forceEnableSceneWall: true,
                sceneWallSourceName: sourceName || sceneWallState?.scriptSourceName || 'Script Analysis',
            });
            onToggleSceneWallFeature?.(true);
            setActivePhase('scene_wall');
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenSceneInStoryboard = useCallback((sceneId: string) => {
        if (sceneId && onChangeSceneWallState && sceneWallState) {
            onChangeSceneWallState({
                ...sceneWallState,
                selectedSceneId: sceneId,
                updatedAt: new Date().toISOString(),
            });
        }
        const wallScene = sceneWallState?.scenes?.find((scene) => scene.id === sceneId);
        setHubSceneNumber(Number.isFinite(wallScene?.sceneNumber) ? Number(wallScene?.sceneNumber) : null);
        setStoryboardSceneView('selected');
        setActivePhase('storyboard');
    }, [onChangeSceneWallState, sceneWallState]);

    const addPreset = (preset: string) => {
        const cleanPreset = preset.replace(/,/g, ';');
        setVisualStyle(prev => {
            const next = prev ? `${prev}; ${cleanPreset}` : cleanPreset;
            updateBible({ selectedStyle: next });
            return next;
        });
    };

    // --- Concept Phase Logic ---
    const generateAllConceptsInternal = async (
        sourceReferences?: ReferenceItem[],
        options?: { allowModelFallback?: boolean }
    ) => {
        // A voice-only character (narrator or similar, heard but never shown) has nothing to
        // generate a base-ref image for - without this, "Generate All" gave them a generated
        // body anyway, which then got attached as unrelated visual context to other shots.
        const referencesToProcess = (sourceReferences || references).filter((ref) => !ref.voiceOnly);
        if (referencesToProcess.length === 0) {
            return { generatedCount: 0, error: 'No concept references available.' };
        }
        const pendingReferences = referencesToProcess.filter((ref) => !ref.imageUrl);
        if (pendingReferences.length === 0) {
            return {
                generatedCount: 0,
                reusedCount: referencesToProcess.length,
                alreadyComplete: true,
            };
        }
        const totalToGenerate = pendingReferences.length;
        let processedCount = 0;
        setIsLoading(`Generating Concept Art… (0/${totalToGenerate})`);
        let generatedCount = 0;
        let fallbackCount = 0;
        let blockedError: string | null = null;
        for (const ref of referencesToProcess) {
            if (ref.imageUrl) continue;
            processedCount += 1;
            setIsLoading(`Generating Concept Art… (${processedCount}/${totalToGenerate}) — ${ref.name || ref.type}`);
            try {
                let currentRef = ref;
                if (!currentRef.prompt) {
                    const { prompt, tags } = await generateReferenceDetails(
                        ref.type,
                        ref.name,
                        ref.description,
                        storyBible.script,
                        imagePromptBrief(referenceImageModel)
                    );
                    currentRef = { ...currentRef, prompt: stylePrompt ? `${stylePrompt}. ${prompt}` : prompt, tags };
                    setReferences(prev => prev.map(r => r.id === ref.id ? currentRef : r));
                }
                const needsBaseImage = isReferenceModelBaseImageOnly(referenceImageModel) && !currentRef.imageUrl;
                const effectiveModel = needsBaseImage && options?.allowModelFallback
                    ? getAgentConceptFallbackModel()
                    : referenceImageModel;
                const usedFallbackModel = effectiveModel !== referenceImageModel;
                if (needsBaseImage && !options?.allowModelFallback) {
                    blockedError = `${referenceModelLabel} needs a base image for concept generation. Upload a reference image or switch to ${REFERENCE_MODEL_LABELS[getAgentConceptFallbackModel()]}.`;
                    setError(blockedError);
                    continue;
                }
                setReferences(prev => prev.map(r => r.id === ref.id ? { ...r, isGenerating: true } : r));
                const useCameraPrompt = isReferenceModelMultiAngleMode(effectiveModel);
                const imagePrompt = currentRef.type === 'character'
                    ? composeCharacterBaseReferencePrompt(currentRef, { includeCamera: useCameraPrompt, stylePrompt: referenceStylePrompt('character') })
                    : currentRef.type === 'prop' || currentRef.type === 'product'
                        ? buildObjectPicturePrompt(currentRef, { look: referenceStylePrompt(currentRef.type) })
                        : composeReferencePrompt(currentRef, { includeCamera: useCameraPrompt });
                const { image, angleUrls } = await generateReferenceImageWithAngles(
                    currentRef,
                    imagePrompt,
                    referenceAspectRatio,
                    currentRef.imageUrl || undefined,
                    effectiveModel,
                );
                const finalImage = await finalizeReferenceImage(currentRef, image, angleUrls);
                const effectiveModelLabel = referenceModelName(effectiveModel);
                setReferences(prev => prev.map(r => r.id === ref.id ? { ...r, ...applyReferenceVersion(r, finalImage.imageUrl, finalImage.multiAngleUrls, effectiveModelLabel, undefined, finalImage.extraVersions), isGenerating: false } : r));
                if (usedFallbackModel) {
                    fallbackCount += 1;
                }
                generatedCount += 1;
            } catch (e) {
                console.error(e);
                setReferences(prev => prev.map(r => r.id === ref.id ? { ...r, isGenerating: false } : r));
                const msg = e instanceof Error ? e.message : String(e);
                blockedError = blockedError || msg;
                if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
                    handleError(e);
                    break;
                }
            }
        }
        setIsLoading(false);
        return { generatedCount, fallbackCount, error: generatedCount === 0 ? blockedError || 'No concept images were generated.' : undefined };
    };

    const handleGenerateAllConcepts = async () => generateAllConceptsInternal();

    const runGenerateProjectConcepts = useCallback(async (payload?: { limit?: number }) => {
        const scriptText = (storyBible.script || '').trim();
        if (!scriptText) {
            throw new Error('Write or generate a script first.');
        }

        setActivePhase('concept');

        let sourceReferences = references;
        if (sourceReferences.length === 0) {
            setIsLoading('Creating concept references from the script...');
            sourceReferences = await runScriptBreakdown(scriptText, {
                syncSceneWall: canUseSceneWall && sceneWallEnabled,
                sceneWallSourceName: sceneWallState?.scriptSourceName || 'Script Analysis',
            });
        }

        const limit = typeof payload?.limit === 'number' && payload.limit > 0
            ? Math.max(1, Math.floor(payload.limit))
            : null;
        const scopedReferences = limit ? sourceReferences.slice(0, limit) : sourceReferences;
        const result = await generateAllConceptsInternal(scopedReferences, { allowModelFallback: true });
        if (result.alreadyComplete) {
            const reusedCount = result.reusedCount || scopedReferences.length;
            return {
                detail: `Concept phase already has ${reusedCount} reference image${reusedCount === 1 ? '' : 's'}.`,
                generatedCount: reusedCount,
            };
        }
        if (!result.generatedCount) {
            throw new Error(result.error || 'No concept images were generated.');
        }
        const fallbackCount = result.fallbackCount || 0;
        const fallbackDetail = fallbackCount > 0
            ? ` Used ${REFERENCE_MODEL_LABELS[getAgentConceptFallbackModel()]} as a fallback for ${fallbackCount} reference${fallbackCount === 1 ? '' : 's'} because ${referenceModelLabel} requires a base image first.`
            : '';
        return {
            detail: `Concept phase generated ${result.generatedCount} reference image${result.generatedCount === 1 ? '' : 's'}.${fallbackDetail}`,
            generatedCount: result.generatedCount,
        };
    }, [
        canUseSceneWall,
        generateAllConceptsInternal,
        getAgentConceptFallbackModel,
        referenceModelLabel,
        references,
        runScriptBreakdown,
        sceneWallEnabled,
        sceneWallState?.scriptSourceName,
        storyBible.script,
    ]);

    const handleGenerateAllPrompts = async () => {
        setIsLoading("Writing prompts for all assets...");
        for (const ref of references) {
            if (!ref.prompt || ref.prompt === ref.description) {
                try {
                    const { prompt, tags } = await generateReferenceDetails(
                        ref.type,
                        ref.name,
                        ref.description,
                        storyBible.script,
                        imagePromptBrief(referenceImageModel)
                    );
                    setReferences(prev => prev.map(r => r.id === ref.id ? { ...r, prompt, tags } : r));
                } catch (e) { console.error(e); }
            }
        }
        setIsLoading(false);
    };

    const updateCharacterOutfit = (characterId: string, outfitId: string, updates: Partial<CharacterOutfit>) => {
        setReferences(prev => prev.map(ref => {
            if (ref.id !== characterId) return ref;
            const outfits = (ref.outfits || []).map(outfit => (
                outfit.id === outfitId ? { ...outfit, ...updates } : outfit
            ));
            return { ...ref, outfits };
        }));
    };

    const updateCharacterReference = (characterId: string, updates: Partial<ReferenceItem>) => {
        setReferences(prev => prev.map(ref => (
            ref.id === characterId ? { ...ref, ...updates } : ref
        )));
    };

    const updateReferenceItem = (referenceId: string, updates: Partial<ReferenceItem>) => {
        setReferences(prev => prev.map(ref => (
            ref.id === referenceId ? { ...ref, ...updates } : ref
        )));
    };

    const AGE_PRESETS: Array<{ label: string; age: number }> = [
        { label: 'Child', age: 8 }, { label: 'Teen', age: 15 }, { label: 'Young adult', age: 24 }, { label: 'Adult', age: 40 }, { label: 'Middle-aged', age: 55 }, { label: 'Senior', age: 72 },
    ];
    const addAgeVariant = (referenceId: string, age: number, label?: string) => {
        const safeAge = Math.max(1, Math.min(110, Math.round(age)));
        const preset = AGE_PRESETS.find((entry) => entry.age === safeAge);
        const variant: CharacterAgeVariant = { id: `age-${Date.now()}-${safeAge}`, label: label || preset?.label || `Age ${safeAge}`, age: safeAge, imageUrl: null };
        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, ageVariants: [...(ref.ageVariants || []), variant].sort((a, b) => a.age - b.age) } : ref));
        return variant.id;
    };
    const removeAgeVariant = (referenceId: string, variantId: string) => {
        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, ageVariants: (ref.ageVariants || []).filter((v) => v.id !== variantId) } : ref));
    };
    const setAgeVariantState = (referenceId: string, variantId: string, updates: Partial<CharacterAgeVariant>) => {
        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, ageVariants: (ref.ageVariants || []).map((v) => v.id === variantId ? { ...v, ...updates } : v) } : ref));
    };
    /** Renders the character at another age from the base reference: same identity, same studio setup, age-appropriate everything else. */
    const generateAgeVariant = async (referenceId: string, variantId: string) => {
        const reference = references.find(ref => ref.id === referenceId);
        const variant = reference?.ageVariants?.find((v) => v.id === variantId);
        if (!reference || !variant) return;
        if (!reference.imageUrl) { setError(`Generate a base reference for ${reference.name} first — ages are derived from it.`); return; }
        setAgeVariantState(referenceId, variantId, { isGenerating: true });
        try {
            const baseAge = reference.baseAge ? ` (the reference shows them at about ${reference.baseAge})` : '';
            const minor = variant.age < 18;
            const wardrobe = minor
                ? 'fully dressed in simple age-appropriate everyday clothing'
                : resolveBaseReferenceMode(reference) === 'outfit' ? 'wearing the same outfit as the reference, adjusted to fit' : 'wearing the same plain neutral base layer as the reference';
            const agePrompt = [
                referenceStylePrompt('character'),
                composeReferencePrompt(reference),
                `The exact same person as in the reference image${baseAge}, now ${variant.age} years old`,
                'Identical identity: same eye colour, bone structure, skin tone, distinctive marks and hair colour, aged naturally — face, hair, skin texture, build and posture appropriate for that age',
                wardrobe,
                'same neutral studio setup, same seamless backdrop, same framing and full-body T-pose as the reference',
            ].filter(Boolean).join('. ');
            const image = await generateReferenceImage(agePrompt, referenceAspectRatio, reference.imageUrl, undefined, { keepBaseAsIdentity: true });
            const stableUrl = await stabilizeReferenceImageUrl(reference, image.url);
            const extra = (image.imageVersions || []).filter((url) => url && url !== image.url);
            setAgeVariantState(referenceId, variantId, { imageUrl: stableUrl, imageVersions: [stableUrl, ...extra], isGenerating: false, generatedBy: referenceModelLabel });
        } catch (error) {
            setAgeVariantState(referenceId, variantId, { isGenerating: false });
            handleError(error);
        }
    };
    const generateAllAgeVariants = async (referenceId: string) => {
        const reference = references.find(ref => ref.id === referenceId);
        for (const variant of reference?.ageVariants || []) {
            if (!variant.imageUrl) await generateAgeVariant(referenceId, variant.id);
        }
    };

    /**
     * "Generate" writes the prompt with AI first when the card has none — the step
     * behind ⋯ → "Write prompt with AI", done automatically and in the voice of the
     * selected image model. A written prompt on the card is respected as is.
     */
    const ensureReferencePrompt = async (referenceId: string): Promise<ReferenceItem | undefined> => {
        const reference = references.find((ref) => ref.id === referenceId);
        if (!reference) return undefined;
        if (reference.prompt?.trim() || !apiKeyReady) return reference;
        setReferences((prev) => prev.map((ref) => ref.id === referenceId ? { ...ref, isGenerating: true } : ref));
        try {
            const { prompt, tags } = await generateReferenceDetails(
                reference.type,
                reference.name,
                reference.description,
                storyBible.script,
                imagePromptBrief(referenceImageModel),
            );
            const nextTags = tags && tags.length ? tags : reference.tags;
            setReferences((prev) => prev.map((ref) => ref.id === referenceId ? { ...ref, prompt, tags: nextTags } : ref));
            return { ...reference, prompt, tags: nextTags };
        } catch (error) {
            console.warn('AI prompt pre-step failed; generating from the description instead.', error);
            return reference;
        }
    };

    // Shots find their references by name. A name typed into a card is applied to the shots once typing pauses,
    // so every keystroke does not rewrite them (APP-297).
    const latestReferencesRef = useRef(references);
    latestReferencesRef.current = references;
    const pendingRenamesRef = useRef(new Map<string, { type: ReferenceItem['type']; original: string; timer: number }>());
    const scheduleShotRename = (id: string) => {
        const pending = pendingRenamesRef.current.get(id);
        const current = latestReferencesRef.current.find(ref => ref.id === id);
        if (!pending && !current) return;
        const original = pending?.original ?? current!.name;
        const type = pending?.type ?? current!.type;
        if (pending) window.clearTimeout(pending.timer);
        const timer = window.setTimeout(() => {
            pendingRenamesRef.current.delete(id);
            const latest = latestReferencesRef.current;
            const target = latest.find(ref => ref.id === id);
            if (!target) return;
            const clash = findNameCollision(latest, id, type, target.name);
            if (clash) {
                notify(`"${target.name.trim()}" is already the name of another ${clash.type}. Shots that use "${original.trim()}" were left as they are; give the two different names.`, { tone: 'warning' });
                return;
            }
            setShotPrompts(prev => renameReferenceInShots(prev, { type, oldName: original, newName: target.name }).shots);
        }, 700);
        pendingRenamesRef.current.set(id, { type, original, timer });
    };

    /** Edits from a reference card. Ticking "Voice only" also takes the character out of the context saved on shots. */
    const updateReferenceFields = (id: string, updates: Partial<ReferenceItem>) => {
        if (typeof updates.name === 'string') scheduleShotRename(id);
        setReferences(prev => prev.map(ref => ref.id === id ? { ...ref, ...updates } : ref));
        if (updates.voiceOnly === true) {
            const target = references.find(ref => ref.id === id);
            if (target?.type === 'character') setShotPrompts(prev => dropContextOfReference(prev, target));
        }
    };

    const regenerateReferenceImage = async (
        referenceId: string,
        options?: { promptSuffix?: string; includeCamera?: boolean; fromText?: boolean }
    ) => {
        const target = references.find((ref) => ref.id === referenceId);
        if (target?.type === 'character' && target.voiceOnly) {
            throw new Error(`"${target.name || 'This character'}" is marked voice only - turn that off first if you want a base reference image for them.`);
        }
        // A locked reference is the one the person signed off: it is not regenerated until it is unlocked.
        if (target && isProtected(target)) {
            throw new Error(`"${target.name || 'This reference'}" is locked. Unlock it (Approval on its card) before making a new picture.`);
        }
        const reference = await ensureReferencePrompt(referenceId);
        if (!reference) return;
        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, isGenerating: true } : ref));
        try {
            const basePrompt = composeReferencePrompt(reference, { includeCamera: options?.includeCamera ?? isMultiAngleModel });
            // Subject first: Midjourney and most image models weight the opening words most.
            // A prop or product picture is built like the character picture: the object, the look, a plain background, the framing.
            const imagePrompt = reference.type === 'prop' || reference.type === 'product'
                ? buildObjectPicturePrompt(reference, { look: referenceStylePrompt(reference.type), suffix: options?.promptSuffix })
                : [basePrompt, options?.promptSuffix, referenceStylePrompt(reference.type)].filter(Boolean).join('. ');
            const { image, angleUrls } = await generateReferenceImageWithAngles(
                reference,
                imagePrompt,
                referenceAspectRatio,
                // "Start over from the text" leaves the old picture out, so what is wrong in it cannot come back.
                baseImageForRegeneration(reference.imageUrl, options?.fromText)
            );
            const finalImage = await finalizeReferenceImage(reference, image, angleUrls);
            setReferences(prev => prev.map(ref => ref.id === referenceId ? {
                ...ref,
                ...applyReferenceVersion(ref, finalImage.imageUrl, finalImage.multiAngleUrls, referenceModelLabel, undefined, finalImage.extraVersions),
                isGenerating: false
            } : ref));
        } catch (error) {
            setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, isGenerating: false } : ref));
            handleError(error);
        }
    };

    const addWorldAssetsToLibrary = (reference: ReferenceItem, assets: ReturnType<typeof getWorldAssetUrls>, model: string) => {
        const generatedBy = getWorldModelGeneratedBy(model);
        const stamp = Date.now();
        const nextItems: MediaItem[] = [
            assets.thumbnail ? {
                id: `world-thumb-${reference.id}-${stamp}`,
                name: `${reference.name || 'environment'}_world_thumbnail.jpg`,
                type: 'image',
                url: assets.thumbnail,
                source: 'generated',
                generatedBy,
            } : null,
            assets.panorama ? {
                id: `world-pano-${reference.id}-${stamp}`,
                name: `${reference.name || 'environment'}_world_panorama.jpg`,
                type: 'image',
                url: assets.panorama,
                source: 'generated',
                generatedBy,
            } : null,
            assets.colliderMesh ? {
                id: `world-mesh-${reference.id}-${stamp}`,
                name: `${reference.name || 'environment'}_world_mesh.glb`,
                type: 'image',
                url: assets.colliderMesh,
                source: 'generated',
                generatedBy,
            } : null,
        ].filter(Boolean) as MediaItem[];
        if (nextItems.length > 0) {
            setMediaItems(prev => [...prev, ...nextItems]);
        }
    };

    const storeWorldOnEnvironment = (
        reference: ReferenceItem,
        world: Awaited<ReturnType<typeof generateWorldFromText>>,
        modelId: MarbleModel,
    ) => {
        const assets = getWorldAssetUrls(world);
        const resolvedModel = normalizeWorldModelId(world.model || modelId);
        setReferences(prev => prev.map(ref => (
            ref.id === reference.id
                ? applyGeneratedWorldToEnvironmentReference(ref, {
                    worldId: world.id,
                    modelId: resolvedModel,
                    assets: {
                        viewUrl: assets.viewUrl,
                        thumbnailUrl: assets.thumbnail,
                        panoramaUrl: assets.panorama,
                        meshUrl: assets.colliderMesh,
                        splat100kUrl: assets.splat100k,
                        splat500kUrl: assets.splat500k,
                        splatFullResUrl: assets.splatFullRes,
                    },
                })
                : ref
        )));
        addWorldAssetsToLibrary(reference, assets, resolvedModel);
    };

    /** Builds a blockout mesh or a Marble world from the base image and the nearest front/right/back/left angles. */
    const buildEnvironment3d = async (reference: ReferenceItem, engine: Environment3dEngine): Promise<string> => {
        if (reference.type !== 'environment') throw new Error('Only environments can be built in 3D.');
        const name = reference.name?.trim() || 'Environment';
        const views = pickEnvironmentViews(reference);
        if (!views.front) throw new Error(`Add a base image for ${name} before building it in 3D.`);
        const slots = (['front', 'right', 'back', 'left'] as EnvironmentViewSlot[]).filter((slot) => views[slot]);
        const loaded = await Promise.all(slots.map(async (slot) => [slot, await getBase64FromUrl(views[slot]!)] as const));
        const images = Object.fromEntries(loaded) as Partial<Record<EnvironmentViewSlot, { base64: string; mimeType: string }>>;
        const viewNote = `${slots.length} view${slots.length === 1 ? '' : 's'} (${slots.join(', ')})`;

        if (engine === 'marble-views') {
            if (!hasWorldLabsApiKey()) throw new Error('Add your World Labs API key in Settings to build explorable worlds.');
            const modelId = normalizeWorldModelId(environmentWorldModel);
            const world = await generateWorldFromImageViews(
                name,
                slots.map((slot) => ({ azimuth: MARBLE_VIEW_AZIMUTH[slot], image: images[slot]! })),
                buildEnvironmentWorldPrompt(reference, stylePrompt),
                modelId,
                (message) => setError(message),
            );
            storeWorldOnEnvironment(reference, world, modelId);
            setError(null);
            return `${name}: ${getWorldModelLabel(modelId)} world built from ${viewNote}.`;
        }

        const engineInfo = ENVIRONMENT_3D_ENGINES.find((item) => item.id === engine) || ENVIRONMENT_3D_ENGINES[0];
        const front = images.front!;
        const result = engine === 'hunyuan3d-v3'
            ? await generate3dWithFalHunyuan3dV3(front, { name, backImage: images.back, leftImage: images.left, rightImage: images.right })
            : engine === 'rodin-v2.5'
                ? await generate3dWithFalRodinV25(slots.map((slot) => images[slot]!).slice(0, 5), {
                    name,
                    prompt: composeReferencePrompt(reference, { includeCamera: false }),
                })
                : await generate3dWithFalTrellis2(front, { name });
        setReferences(prev => prev.map(ref => ref.id === reference.id ? {
            ...ref,
            blockoutMeshUrl: result.meshUrl,
            blockoutEngine: engineInfo.short,
            blockoutGeneratedAt: new Date().toISOString(),
        } : ref));
        setMediaItems(prev => [...prev, { ...result, name: `${name}_blockout_${engine}.glb` }]);
        const usedViews = engine === 'trellis-2' ? 'the base image' : viewNote;
        return `${name}: ${engineInfo.short} blockout built from ${usedViews}.`;
    };

    const handleBuildEnvironment3d = async (referenceId: string) => {
        const reference = references.find(ref => ref.id === referenceId);
        if (!reference) return;
        const flag = environment3dEngine === 'marble-views' ? 'isGeneratingWorld' : 'isGeneratingBlockout';
        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, [flag]: true } : ref));
        try {
            pushUiStatus(await buildEnvironment3d(reference, environment3dEngine));
        } catch (error) {
            handleError(error);
        } finally {
            setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, [flag]: false } : ref));
        }
    };

    const askAgentToBuildEnvironment = (reference: ReferenceItem) => {
        if (!onAskAssistant) return;
        const engine = ENVIRONMENT_3D_ENGINES.find((item) => item.id === environment3dEngine) || ENVIRONMENT_3D_ENGINES[0];
        const angleCount = reference.multiAngleMeta?.length || 0;
        onAskAssistant([
            `Use the Studio Agent to build the environment "${reference.name || 'Environment'}" in 3D.`,
            angleCount > 0
                ? `It already has ${angleCount} coverage angles; regenerate them only if left, right or reverse views are missing (studioAgentGenerateEnvironmentAngles).`
                : 'First generate its coverage angles (studioAgentGenerateEnvironmentAngles).',
            `Then build it with studioAgentBuildEnvironment3d using engine "${engine.id}" (${engine.short}), and tell me which views were used.`,
        ].join(' '));
    };

    const handleGenerateEnvironmentWorld = async (referenceId: string) => {
        const reference = references.find(ref => ref.id === referenceId);
        if (!reference || reference.type !== 'environment') return;
        if (!hasWorldLabsApiKey()) {
            setError('Add your World Labs API key in Settings to generate explorable environment worlds.');
            onOpenSettings?.();
            return;
        }

        const modelId = normalizeWorldModelId(environmentWorldModel);
        const worldPrompt = buildEnvironmentWorldPrompt(reference, stylePrompt);
        const name = reference.name?.trim() || 'Environment World';
        const publicImageUrl = reference.imageUrl && /^https?:\/\//i.test(reference.imageUrl)
            ? reference.imageUrl
            : null;

        setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, isGeneratingWorld: true } : ref));
        setError(`Generating ${name} with ${getWorldModelLabel(modelId)}...`);

        try {
            const world = publicImageUrl
                ? await generateWorldFromImageUrl(
                    name,
                    publicImageUrl,
                    worldPrompt,
                    false,
                    modelId,
                    (message) => setError(message),
                )
                : reference.imageUrl
                    ? await generateWorldFromImageViews(
                        name,
                        [{ azimuth: 0, image: await getBase64FromUrl(reference.imageUrl) }],
                        worldPrompt,
                        modelId,
                        (message) => setError(message),
                    )
                    : await generateWorldFromText(
                        name,
                        worldPrompt,
                        modelId,
                        (message) => setError(message),
                    );

            storeWorldOnEnvironment(reference, world, modelId);
            setError(null);
            pushUiStatus(`World generated for ${name}.`);
        } catch (error) {
            setReferences(prev => prev.map(ref => ref.id === referenceId ? { ...ref, isGeneratingWorld: false } : ref));
            handleError(error);
        }
    };

    const normalizeCoverageZoneLabel = (value: string) => value.trim().replace(/\s+/g, ' ');

    const toggleEnvironmentCoverageZone = (referenceId: string, zone: string) => {
        const normalized = normalizeCoverageZoneLabel(zone);
        if (!normalized) return;
        setReferences(prev => prev.map(ref => {
            if (ref.id !== referenceId) return ref;
            const current = (ref.environmentCoverageZones || []).map(normalizeCoverageZoneLabel).filter(Boolean);
            const exists = current.some((item) => item.toLowerCase() === normalized.toLowerCase());
            const nextZones = exists
                ? current.filter((item) => item.toLowerCase() !== normalized.toLowerCase())
                : [...current, normalized];
            return { ...ref, environmentCoverageZones: nextZones };
        }));
    };

    const addCustomEnvironmentCoverageZone = (referenceId: string) => {
        const raw = customCoverageZoneDrafts[referenceId] || '';
        const normalized = normalizeCoverageZoneLabel(raw);
        if (!normalized) return;
        setReferences(prev => prev.map(ref => {
            if (ref.id !== referenceId) return ref;
            const current = (ref.environmentCoverageZones || []).map(normalizeCoverageZoneLabel).filter(Boolean);
            if (current.some((item) => item.toLowerCase() === normalized.toLowerCase())) return ref;
            return { ...ref, environmentCoverageZones: [...current, normalized] };
        }));
        setCustomCoverageZoneDrafts(prev => ({ ...prev, [referenceId]: '' }));
    };

    const inferEnvironmentFocusZonesFallback = (reference: ReferenceItem) => {
        const manualZones = (reference.environmentCoverageZones || [])
            .map(normalizeCoverageZoneLabel)
            .filter(Boolean);
        if (manualZones.length > 0) {
            return Array.from(new Set(manualZones));
        }
        const text = `${reference.name || ''} ${reference.description || ''} ${reference.prompt || ''}`.toLowerCase();
        if (/(bar|pub|cocktail|tavern|lounge)/.test(text)) {
            return ['bar counter and bottle wall', 'main seating and stool area', 'window and entrance zone'];
        }
        if (/(restaurant|cafe|bistro|dining)/.test(text)) {
            return ['service counter or pass', 'main dining seating area', 'window side tables'];
        }
        if (/(office|workspace|studio office|coworking)/.test(text)) {
            return ['workstation desk zone', 'meeting or collaboration zone', 'window and circulation zone'];
        }
        if (/(bedroom|living room|apartment|house|home|interior)/.test(text)) {
            return ['main seating or bed zone', 'secondary functional zone', 'window or balcony side'];
        }
        return ['primary functional zone', 'secondary seating or work zone', 'window and lighting zone'];
    };

    const buildFallbackEnvironmentCoveragePrompts = (reference: ReferenceItem): Array<{
        id: string;
        label: string;
        prompt: string;
        yaw?: number;
        pitch?: number;
    }> => {
        const zoneFocus = inferEnvironmentFocusZonesFallback(reference).slice(0, 5);
        const zonePrompts: Array<{ id: string; label: string; prompt: string; yaw?: number; pitch?: number }> = zoneFocus.map((zone, index) => {
            const safeId = zone.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40) || `zone-${index + 1}`;
            return {
                id: `env-zone-${safeId}-${index + 1}`,
                label: `Detail: ${zone}`,
                prompt: `detailed coverage of ${zone}, keep spatial continuity with the base reference`,
            }
        });
        return [...ENVIRONMENT_COVERAGE_PRESETS, ...zonePrompts];
    };

    const normalizeCoverageAngle = (value: unknown, min: number, max: number) => {
        if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
        return Math.max(min, Math.min(max, value));
    };

    const buildEnvironmentCoveragePrompts = async (reference: ReferenceItem): Promise<Array<{
        id: string;
        label: string;
        prompt: string;
        yaw?: number;
        pitch?: number;
    }>> => {
        const fallback = buildFallbackEnvironmentCoveragePrompts(reference);
        const manualZones = (reference.environmentCoverageZones || [])
            .map(normalizeCoverageZoneLabel)
            .filter(Boolean);
        try {
            const plan = await generateEnvironmentCoveragePlan({
                name: reference.name || 'Environment',
                description: reference.description || '',
                prompt: reference.prompt || '',
                script: storyBible.script || '',
                requiredZones: manualZones,
                maxShots: 8,
            });
            const rawShots = Array.isArray(plan?.shots) ? plan.shots : [];
            const normalized: Array<{ id: string; label: string; prompt: string; yaw?: number; pitch?: number }> = [];
            rawShots.forEach((shot, index) => {
                const prompt = (shot.prompt || '').trim();
                if (!prompt) return;
                const label = (shot.label || '').trim() || `Angle ${index + 1}`;
                const rawId = (shot.id || '').trim().toLowerCase();
                const safeId = (rawId || `env-ai-shot-${index + 1}`)
                    .replace(/[^a-z0-9-]+/g, '-')
                    .replace(/-{2,}/g, '-')
                    .replace(/(^-|-$)/g, '')
                    .slice(0, 48) || `env-ai-shot-${index + 1}`;
                const yaw = normalizeCoverageAngle(shot.yaw, -180, 180);
                const pitch = normalizeCoverageAngle(shot.pitch, -60, 60);
                const entry: { id: string; label: string; prompt: string; yaw?: number; pitch?: number } = {
                    id: `env-ai-${safeId}`,
                    label,
                    prompt,
                };
                if (typeof yaw === 'number') entry.yaw = yaw;
                if (typeof pitch === 'number') entry.pitch = pitch;
                normalized.push(entry);
            });

            const withManualCoverage = [...normalized];
            for (const zone of manualZones) {
                const zoneLower = zone.toLowerCase();
                const exists = withManualCoverage.some((item) =>
                    `${item.label} ${item.prompt}`.toLowerCase().includes(zoneLower)
                );
                if (!exists) {
                    const safeId = zoneLower.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 36) || 'custom-zone';
                    withManualCoverage.push({
                        id: `env-zone-${safeId}-${withManualCoverage.length + 1}`,
                        label: `Detail: ${zone}`,
                        prompt: `detailed coverage of ${zone}, keep spatial continuity with the base reference`,
                    });
                }
            }

            const deduped: Array<{ id: string; label: string; prompt: string; yaw?: number; pitch?: number }> = [];
            const seen = new Set<string>();
            for (const item of withManualCoverage) {
                const key = `${item.id}|${item.label}|${item.prompt}`.toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                deduped.push(item);
            }
            if (deduped.length >= 3) {
                return deduped.slice(0, 10);
            }
        } catch (error) {
            console.warn(`Environment coverage plan fallback for ${reference.name}`, error);
        }
        return fallback;
    };

    const generateEnvironmentCoverageAngles = async (reference: ReferenceItem) => {
        if (!reference.imageUrl) {
            throw new Error(`Add a base image before generating coverage angles for ${reference.name}.`);
        }
        const baseImage = await getBase64FromUrl(reference.imageUrl);
        const coveragePrompts = await buildEnvironmentCoveragePrompts(reference);
        const generated: Array<{
            preset: { id: string; label: string; prompt: string; yaw?: number; pitch?: number };
            image: MediaItem;
        }> = [];

        for (const preset of coveragePrompts) {
            const prompt = [
                stylePrompt,
                composeReferencePrompt(reference, { includeCamera: false }),
                typeof preset.yaw === 'number' && typeof preset.pitch === 'number'
                    ? formatCameraAngleHintFromAngles(preset.yaw, preset.pitch)
                    : '',
                preset.prompt,
                'same exact environment identity and layout as base reference',
                'preserve architecture, furniture placement, materials, and lighting logic',
                'cinematic still, only change camera position or focus zone'
            ].filter(Boolean).join('. ');
            try {
                const images = await editAngleImages(prompt, baseImage, { numOutputs: 1 });
                if (images[0]) {
                    generated.push({ preset, image: images[0] });
                }
            } catch (error) {
                console.error(`Environment angle generation failed for ${reference.name} (${preset.label})`, error);
            }
        }

        if (generated.length === 0) {
            throw new Error('No environment coverage angles were generated. Try again or adjust the base reference.');
        }

        const cropped = await applyCinemascopeCropToImages(generated.map((item) => item.image), referenceAspectRatio);
        const rawMeta: AngleMetadata[] = generated.flatMap((item, index) => {
            const url = cropped[index]?.url;
            if (!url) return [];
            return [{
                id: item.preset.id,
                angleId: item.preset.id,
                label: item.preset.label,
                yaw: item.preset.yaw,
                pitch: item.preset.pitch,
                url,
            }];
        });
        const finalImage = await finalizeReferenceImage(reference, cropped[0], rawMeta.map((item) => item.url));
        const resolvedUrls = finalImage.multiAngleUrls || rawMeta.map((item) => item.url);
        const angleMeta = rawMeta.map((item, index) => ({ ...item, url: resolvedUrls[index] || item.url }));
        return { finalImage, angleMeta };
    };

    const generateAnglesForReference = async (reference: ReferenceItem) => {
        if (reference.type === 'environment') {
            return generateEnvironmentCoverageAngles(reference);
        }
        if (!reference.imageUrl) {
            throw new Error(`Add a base image before generating angles for ${reference.name}.`);
        }
        const baseImage = await getBase64FromUrl(reference.imageUrl);
        if (!isQwenAngleModel(resolveAngleModel())) {
            const generatedViews: Array<{ preset: AnglePresetSelection; image: MediaItem }> = [];
            for (const preset of PROP_VIEW_PRESETS) {
                const viewPrompt = [
                    stylePrompt,
                    composeReferencePrompt(reference, { includeCamera: false }),
                    formatCameraAngleHintFromAngles(preset.yaw, preset.pitch),
                    `${preset.label.toLowerCase()} view of the same object`,
                    'keep the exact same subject identity, proportions, materials, and lighting as the reference',
                    'clean product-style framing, only the camera position changes'
                ].filter(Boolean).join('. ');
                try {
                    const [image] = await editAngleImages(viewPrompt, baseImage, { numOutputs: 1 });
                    if (image) generatedViews.push({ preset, image });
                } catch (error) {
                    console.error(`Prop angle generation failed for ${reference.name} (${preset.label})`, error);
                }
            }
            if (generatedViews.length === 0) {
                throw new Error('No prop angles were generated. Try another angle model.');
            }
            const croppedViews = await applyCinemascopeCropToImages(generatedViews.map((item) => item.image), referenceAspectRatio);
            const finalViewImage = await finalizeReferenceImage(reference, croppedViews[0], croppedViews.map(img => img.url));
            const viewUrls = finalViewImage.multiAngleUrls || croppedViews.map(img => img.url);
            return { finalImage: finalViewImage, angleMeta: buildAngleMetaFromPresets(generatedViews.map((item) => item.preset), viewUrls) };
        }
        const prompt = [
            stylePrompt,
            composeReferencePrompt(reference, { includeCamera: true }),
            'multi-angle turntable, keep same subject identity, materials, and lighting'
        ].filter(Boolean).join('. ');
        const images = await editAngleImages(prompt, baseImage);
        const cropped = await applyCinemascopeCropToImages(images, referenceAspectRatio);
        const finalImage = await finalizeReferenceImage(reference, cropped[0], cropped.map(img => img.url));
        const angleUrls = finalImage.multiAngleUrls || cropped.map(img => img.url);
        const angleMeta = buildAngleMetaFromUrls(angleUrls);
        return { finalImage, angleMeta };
    };

    /** Generates and stores angles for one reference; returns how many angles it now has. */
    const generateAndStoreReferenceAngles = async (reference: ReferenceItem) => {
        setReferences(prev => prev.map(ref => ref.id === reference.id ? { ...ref, isGeneratingAngles: true } : ref));
        try {
            const { finalImage, angleMeta } = await generateAnglesForReference(reference);
            setReferences(prev => prev.map(ref => ref.id === reference.id ? {
                ...ref,
                ...applyReferenceVersion(ref, finalImage.imageUrl, finalImage.multiAngleUrls, angleModelLabel(resolveAngleModel()), angleMeta),
                isGeneratingAngles: false
            } : ref));
            return angleMeta.length;
        } catch (error) {
            setReferences(prev => prev.map(ref => ref.id === reference.id ? { ...ref, isGeneratingAngles: false } : ref));
            throw error;
        }
    };

    const handleGenerateReferenceAngles = async (referenceId: string) => {
        const reference = references.find(ref => ref.id === referenceId);
        if (!reference) return;
        try {
            await generateAndStoreReferenceAngles(reference);
        } catch (error) {
            handleError(error);
        }
    };

    const handleGenerateAllReferenceAngles = async (referenceType: ReferenceItem['type']) => {
        const refsOfType = references.filter(ref => ref.type === referenceType);
        if (refsOfType.length === 0) {
            setError(`No ${referenceType} references available to generate angles.`);
            return;
        }
        setIsLoading(`Generating angles for all ${referenceType} references with ${angleModelLabel(resolveAngleModel())}...`);
        for (const reference of refsOfType) {
            if (!reference.imageUrl) continue;
            try {
                await generateAndStoreReferenceAngles(reference);
            } catch (error) {
                console.error(`Angle generation failed for ${reference.name}`, error);
            }
        }
        setIsLoading(false);
    };

    const fileToDataUrl = async (file: File) => {
        const base64 = await fileToBase64(file);
        const mime = file.type || 'image/png';
        return `data:${mime};base64,${base64}`;
    };

    const appendOutfitReferenceFiles = async (characterId: string, outfit: CharacterOutfit, files: FileList | null) => {
        if (!files || files.length === 0) return;
        const uploaded = await Promise.all(Array.from(files).map((file) => fileToDataUrl(file)));
        const nextUrls = Array.from(new Set([...(outfit.clothingReferenceUrls || []), ...uploaded]));
        updateCharacterOutfit(characterId, outfit.id, { clothingReferenceUrls: nextUrls });
    };

    const removeOutfitReference = (characterId: string, outfit: CharacterOutfit, url: string) => {
        const nextUrls = (outfit.clothingReferenceUrls || []).filter((item) => item !== url);
        updateCharacterOutfit(characterId, outfit.id, { clothingReferenceUrls: nextUrls });
    };

    const upsertOutfitGarmentPiece = (
        characterId: string,
        outfitId: string,
        category: GarmentCategory,
        updates: Partial<OutfitGarmentPiece>
    ) => {
        setReferences(prev => prev.map(ref => {
            if (ref.id !== characterId) return ref;
            const outfits = (ref.outfits || []).map(outfit => {
                if (outfit.id !== outfitId) return outfit;
                const pieces = [...(outfit.garmentPieces || [])];
                const existingIndex = pieces.findIndex(piece => piece.category === category);
                if (existingIndex >= 0) {
                    const merged = { ...pieces[existingIndex], ...updates, category };
                    const refs = (merged.referenceUrls || []).filter(Boolean);
                    if (refs.length === 0) {
                        merged.selectedReferenceIndex = undefined;
                    } else {
                        const currentIndex = merged.selectedReferenceIndex ?? 0;
                        merged.selectedReferenceIndex = Math.max(0, Math.min(currentIndex, refs.length - 1));
                    }
                    pieces[existingIndex] = merged;
                } else {
                    pieces.push({
                        id: `garment-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
                        category,
                        referenceUrls: [],
                        selectedReferenceIndex: 0,
                        ...updates,
                    });
                }
                return { ...outfit, garmentPieces: pieces };
            });
            return { ...ref, outfits };
        }));
    };

    const appendGarmentPieceReferenceFiles = async (
        characterId: string,
        outfit: CharacterOutfit,
        category: GarmentCategory,
        files: FileList | null
    ) => {
        if (!files || files.length === 0) return;
        const piece = (outfit.garmentPieces || []).find(item => item.category === category);
        const uploaded = await Promise.all(Array.from(files).map((file) => fileToDataUrl(file)));
        const nextUrls = Array.from(new Set([...(piece?.referenceUrls || []), ...uploaded]));
        const selectedReferenceIndex = typeof piece?.selectedReferenceIndex === 'number'
            ? Math.max(0, Math.min(piece.selectedReferenceIndex, nextUrls.length - 1))
            : 0;
        upsertOutfitGarmentPiece(characterId, outfit.id, category, {
            referenceUrls: nextUrls,
            selectedReferenceIndex,
        });
    };

    const removeGarmentPieceReference = (
        characterId: string,
        outfit: CharacterOutfit,
        category: GarmentCategory,
        url: string
    ) => {
        const piece = (outfit.garmentPieces || []).find(item => item.category === category);
        const currentRefs = piece?.referenceUrls || [];
        const nextUrls = currentRefs.filter((item) => item !== url);
        const prevIndex = piece?.selectedReferenceIndex ?? 0;
        const selectedReferenceIndex = nextUrls.length > 0
            ? Math.max(0, Math.min(prevIndex, nextUrls.length - 1))
            : undefined;
        upsertOutfitGarmentPiece(characterId, outfit.id, category, {
            referenceUrls: nextUrls,
            selectedReferenceIndex,
        });
    };

    const setGarmentPieceSelectedReference = (
        characterId: string,
        outfit: CharacterOutfit,
        category: GarmentCategory,
        index: number
    ) => {
        const piece = (outfit.garmentPieces || []).find(item => item.category === category);
        const refs = (piece?.referenceUrls || []).filter(Boolean);
        if (refs.length === 0) return;
        upsertOutfitGarmentPiece(characterId, outfit.id, category, {
            selectedReferenceIndex: Math.max(0, Math.min(index, refs.length - 1)),
        });
    };

    const getGarmentPieceSelectedReference = (piece?: OutfitGarmentPiece) => {
        if (!piece) return undefined;
        const refs = (piece.referenceUrls || []).filter(Boolean);
        if (refs.length === 0) return undefined;
        const index = typeof piece.selectedReferenceIndex === 'number'
            ? Math.max(0, Math.min(piece.selectedReferenceIndex, refs.length - 1))
            : 0;
        return refs[index];
    };

    const collectOutfitReferenceUrls = (character: ReferenceItem, outfit: CharacterOutfit) => {
        const clothingRefs = (outfit.clothingReferenceUrls || [])
            .map((url) => (typeof url === 'string' ? url.trim() : ''))
            .filter(Boolean);
        const garmentPieces = (outfit.garmentPieces || []).filter(Boolean);
        const garmentPieceRefs = garmentPieces
            .map((piece) => getGarmentPieceSelectedReference(piece))
            .filter((url): url is string => Boolean(url));
        const shouldUseSwimsuitBase = clothingRefs.length > 0 || garmentPieceRefs.length > 0;
        const urls = [
            character.imageUrl || '',
            ...(shouldUseSwimsuitBase ? [character.swimsuitBaseUrl || ''] : []),
            ...garmentPieceRefs,
            ...clothingRefs,
        ]
            .map((url) => (typeof url === 'string' ? url.trim() : ''))
            .filter(Boolean);
        return Array.from(new Set(urls)).slice(0, 8);
    };

    const resolveImageReferencePayloads = async (urls: string[]) => {
        const payloads: Array<{ base64: string; mimeType: string }> = [];
        for (const url of urls) {
            try {
                payloads.push(await getBase64FromUrl(url));
            } catch (error) {
                console.warn('Skipping invalid outfit reference image:', url, error);
            }
        }
        return payloads;
    };

    const buildOutfitRenderPrompt = (
        character: ReferenceItem,
        outfit: CharacterOutfit,
        basePrompt: string,
        contextNotes: string
    ) => {
        const clothingRefCount = (outfit.clothingReferenceUrls || []).filter(Boolean).length;
        const garmentPieces = (outfit.garmentPieces || []).filter(piece =>
            Boolean(piece?.prompt?.trim()) || Boolean((piece?.referenceUrls || []).some(Boolean))
        );
        const garmentRefCount = garmentPieces.reduce((sum, piece) => sum + (piece.referenceUrls || []).filter(Boolean).length, 0);
        const totalOutfitRefCount = clothingRefCount + garmentRefCount;
        const garmentPromptSummary = garmentPieces
            .map((piece) => {
                const label = getGarmentCategoryLabel(piece.category);
                const prompt = (piece.prompt || piece.name || '').trim();
                return prompt ? `${label}: ${prompt}` : `${label}: reference-driven`;
            })
            .filter(Boolean)
            .join('; ');
        const garmentSlotCount = garmentPieces.length;
        const hasSwimsuitBase = Boolean(character.swimsuitBaseUrl);
        return [
            outfit.prompt,
            garmentPromptSummary ? `garment slots: ${garmentPromptSummary}` : '',
            'single character only, no other people',
            'reference sheet style, plain seamless white or neutral studio background, no scene environment',
            `identity from the base reference: ${basePrompt}`,
            'replace the clothing shown in the base reference image with the target outfit',
            contextNotes,
            'full body shot to show outfit',
            'same character identity and face, consistent hair, proportions, skin tone, and body type',
            hasSwimsuitBase
                ? 'use swimsuit base reference as base body guide, then dress the same character with the target outfit'
                : 'keep body silhouette consistent and dress the same character with the target outfit',
            garmentSlotCount > 0
                ? `apply all selected garment slots and accessory props consistently (${garmentSlotCount} slot${garmentSlotCount === 1 ? '' : 's'})`
                : '',
            totalOutfitRefCount > 0
                ? `strictly use the outfit reference images for garments, fabrics, and accessories (${totalOutfitRefCount} reference image${totalOutfitRefCount === 1 ? '' : 's'})`
                : 'generate the requested outfit from text while preserving character identity',
            totalOutfitRefCount > 0
                ? 'outfit references must be garment-only product references; do not transfer any human identity from these refs'
                : '',
            totalOutfitRefCount > 0
                ? 'if any outfit reference contains a person or mannequin, ignore body, face, pose, and skin; extract only garment shape, fabric, color, print, and details'
                : '',
            'never replace the base character identity with any person from outfit references',
            'straight standing full-body t-pose, arms extended horizontally, neutral expression',
            'no camera tilt or dramatic perspective, centered subject framing',
            'final image must show the character wearing the complete outfit, not only swimwear',
            stylePrompt ? `rendering look (lighting and colour only): ${stylePrompt}` : '',
        ].filter(Boolean).join('. ');
    };

    const [outfitImageModel, setOutfitImageModelState] = useState<OutfitImageModel>(() => {
        try {
            const stored = localStorage.getItem(OUTFIT_MODEL_STORAGE_KEY);
            return OUTFIT_MODEL_OPTIONS.some((option) => option.id === stored) ? stored as OutfitImageModel : 'same';
        } catch {
            return 'same';
        }
    });
    const setOutfitImageModel = (model: OutfitImageModel) => {
        setOutfitImageModelState(model);
        try {
            localStorage.setItem(OUTFIT_MODEL_STORAGE_KEY, model);
        } catch {
            /* storage unavailable */
        }
    };

    const resolveOutfitModel = (): Exclude<OutfitImageModel, 'same'> =>
        outfitImageModel === 'same' ? outfitModelForImageModel(referenceImageModel) : outfitImageModel;

    const [angleImageModel, setAngleImageModelState] = useState<AngleImageModel>(() => {
        try {
            const stored = localStorage.getItem(ANGLE_MODEL_STORAGE_KEY);
            return ANGLE_MODEL_OPTIONS.some((option) => option.id === stored) || stored === 'same' ? (stored as AngleImageModel) : 'same';
        } catch {
            return 'same';
        }
    });
    const setAngleImageModel = (model: AngleImageModel) => {
        setAngleImageModelState(model);
        try {
            localStorage.setItem(ANGLE_MODEL_STORAGE_KEY, model);
        } catch {
            /* storage unavailable */
        }
    };
    const resolveAngleModel = (): Exclude<AngleImageModel, 'same'> =>
        angleImageModel === 'same' ? angleModelForImageModel(referenceImageModel) : angleImageModel;
    const angleSameLabel = `Same as image model (${angleModelLabel(angleModelForImageModel(referenceImageModel))})`;

    const [environment3dEngine, setEnvironment3dEngineState] = useState<Environment3dEngine>(() => {
        try {
            const stored = localStorage.getItem(ENVIRONMENT_3D_STORAGE_KEY);
            return ENVIRONMENT_3D_ENGINES.some((engine) => engine.id === stored) ? (stored as Environment3dEngine) : 'hunyuan3d-v3';
        } catch {
            return 'hunyuan3d-v3';
        }
    });
    const setEnvironment3dEngine = (engine: Environment3dEngine) => {
        setEnvironment3dEngineState(engine);
        try {
            localStorage.setItem(ENVIRONMENT_3D_STORAGE_KEY, engine);
        } catch {
            /* storage unavailable */
        }
    };
    const sameAsImageModelLabel = `Same as image model (${outfitModelLabel(outfitModelForImageModel(referenceImageModel))})`;

    /** One image from reference images with a given edit model (outfits, garments, angles). */
    const renderWithEditModel = async (
        model: Exclude<AngleImageModel, 'same'>,
        prompt: string,
        refs: Array<{ base64: string; mimeType: string }>,
        modelAspectRatio: ModelAspectRatio,
    ): Promise<MediaItem> => {
        const firstEdit = (items: MediaItem[], label: string) => {
            if (!items.length) throw new Error(`${label} returned no images.`);
            return items[0];
        };
        switch (model) {
            case 'qwen-multiangle':
                return firstEdit(await editImageWithQwenMultiAngle(prompt, refs[0], { numOutputs: 1 }), 'Qwen Multi-Angle');
            case 'seedream':
                return generateImageWithSeedreamReferences(prompt, refs, modelAspectRatio, seedreamSize);
            case 'nano-banana-2-fal':
                return firstEdit(await editImageWithFalNanoBanana2(prompt, refs, { aspectRatio: modelAspectRatio, resolution: imageSize, numOutputs: 1 }), 'FAL Nano Banana 2 Edit');
            case 'nano-banana-21-fal':
                return firstEdit(await editImageWithFalNanoBanana2(prompt, refs, { aspectRatio: modelAspectRatio, resolution: imageSize, numOutputs: 1, version: '2.1' }), 'FAL Nano Banana 2.1 Edit');
            case 'firered':
                return editImageWithFireRed(prompt, refs, { aspectRatio: modelAspectRatio });
            case 'qwen-max-fal-edit':
                return firstEdit(await editImageWithFalQwenMultiAngle(prompt, refs, { numOutputs: 1 }), 'FAL Qwen Image Max Edit');
            case 'qwen-21-fal':
                return renderQwenImage21(prompt, refs, modelAspectRatio);
            case 'machgen-flux2-dev':
                return renderMachgenImage(model, prompt, refs, modelAspectRatio);
            case 'seedream-v5-pro-fal-edit':
                return firstEdit(await editImageWithFalSeedreamV5Pro(prompt, refs.slice(0, 10), { aspectRatio: modelAspectRatio, numOutputs: 1, outputFormat: 'png' }), 'FAL Seedream 5.0 Pro Edit');
            case 'gpt-image-2-fal-edit':
                return firstEdit(await editImageWithFalGptImage2(prompt, refs.slice(0, 8), { aspectRatio: modelAspectRatio, numOutputs: 1 }), 'FAL GPT Image 2 Edit');
            case 'gpt-image-25-flare-fal-edit':
            case 'gpt-image-25-sunburst-fal-edit':
            case 'seedream-v55-fal-edit':
            case 'gpt-image-26-flare-fal-edit':
            case 'gpt-image-26-sunburst-fal-edit':
            case 'flux-3-klein-fal-edit':
            case 'wan-v27-pro-edit-fal':
            case 'nano-banana-2-fal-edit':
            case 'qwen-21-fal-edit':
                return renderAddedImageModel(model, prompt, refs, modelAspectRatio);
            case 'flux-3-fal-edit':
                return firstEdit(await editImageWithFalFlux3(prompt, refs.slice(0, 10), toFlux3Options(modelAspectRatio, imageSize)), 'FAL FLUX.3 Edit');
            case 'krea-3-fal-edit':
                return firstEdit(await editImageWithFalKrea3(prompt, refs.slice(0, 8), { aspectRatio: modelAspectRatio, variant: imageSize === '1K' ? 'jam' : 'berry' }), 'FAL Krea 3 Edit');
            case 'wan-v27-image-pro-replicate':
                return generateImageWithWan27ImagePro(prompt, modelAspectRatio, imageSize, refs);
            case 'wan-v27-pro-fal':
                return firstEdit(await editImageWithFalWanV27Pro(prompt, refs.slice(0, 4), { aspectRatio: modelAspectRatio, numOutputs: 1 }), 'FAL WAN 2.7 Pro Edit');
            case 'draw-things': {
                const [width, height] = sizeForAspect(modelAspectRatio, imageSize);
                return generateImageWithDrawThings({ prompt, width, height, image: refs[0], strength: 0.55 });
            }
            case 'flux-3-klein-local':
            case 'qwen-image-21-local':
            case 'qwen-image-21-turbo-local':
            case 'flux-2-klein-4b-local': {
                const [width, height] = sizeForAspect(modelAspectRatio, imageSize);
                return runLocalModel(model, 'edit', { prompt, width, height, images: refs, enhance: true });
            }
            case 'veo-studio-image':
                return generateVeoStudioImage({ prompt, aspectRatio: modelAspectRatio, images: refs });
            case 'gemini-flash':
            case 'nano-21':
            case 'gemini-pro':
            default:
                return generateImageWithReferences(
                    prompt,
                    refs,
                    undefined,
                    model === 'gemini-pro' ? 'gemini-3-pro-image-preview' : model === 'nano-21' ? GEMINI_NANO_BANANA_21_IMAGE_MODEL : 'gemini-3.1-flash-image-preview',
                    { aspectRatio: modelAspectRatio, imageSize }
                );
        }
    };

    const renderWithOutfitModel = (
        prompt: string,
        refs: Array<{ base64: string; mimeType: string }>,
        modelAspectRatio: ModelAspectRatio,
    ) => renderWithEditModel(resolveOutfitModel(), prompt, refs, modelAspectRatio);

    /** Qwen Image 2.1 on FAL: edits from up to 10 refs, text-to-image without any. */
    const renderQwenImage21 = async (
        prompt: string,
        refs: Array<{ base64: string; mimeType: string }>,
        modelAspectRatio: ModelAspectRatio,
    ): Promise<MediaItem> => {
        const opts = { aspectRatio: modelAspectRatio, imageSize, numOutputs: 1 };
        if (refs.length === 0) return generateImageWithFalQwenImage21(prompt, opts);
        const edited = await editImageWithFalQwenImage21(prompt, refs.slice(0, 10), opts);
        if (!edited.length) throw new Error('FAL Qwen Image 2.1 Edit returned no images.');
        return edited[0];
    };

    /**
     * The image models added from the Make Image page (APP-458), with the calls the page makes. One place for the concept, marketing,
     * storyboard and outfit renders. The edit models and Z-Image Turbo Img2Img need at least one picture.
     */
    const renderAddedImageModel = async (
        model: string,
        prompt: string,
        refs: Array<{ base64: string; mimeType: string }>,
        modelAspectRatio: ModelAspectRatio,
        loraOptions?: { loraUrl?: string; loraScale?: number },
    ): Promise<MediaItem> => {
        const label = referenceModelName(model);
        if (ADDED_IMAGE_MODELS_WITH_REFERENCES.has(model) && refs.length === 0) {
            throw new Error(`${label} needs a base image or at least one reference image.`);
        }
        const firstOf = (items: MediaItem[]) => {
            if (!items.length) throw new Error(`${label} returned no images.`);
            return items[0];
        };
        const gptVariant = model.includes('sunburst') ? 'sunburst' as const : 'flare' as const;
        const gptVersion = model.startsWith('gpt-image-26-') ? '2.6' as const : '2.5' as const;
        switch (model) {
            case 'gen4-turbo':
                return generateImageWithRunwayGen4Turbo(prompt, modelAspectRatio);
            case 'flux-3-klein-fal':
                return generateImageWithFalFlux3Klein(prompt, { aspectRatio: modelAspectRatio });
            case 'flux-3-klein-fal-edit':
                return firstOf(await editImageWithFalFlux3Klein(prompt, refs.slice(0, 10), { aspectRatio: modelAspectRatio }));
            case 'wan-v27-pro-edit-fal':
                return firstOf(await editImageWithFalWanV27Pro(prompt, refs.slice(0, 4), { aspectRatio: modelAspectRatio, numOutputs: 1 }));
            case 'nano-banana-2-fal-edit':
                return firstOf(await editImageWithFalNanoBanana2(prompt, refs, { aspectRatio: modelAspectRatio, resolution: imageSize, numOutputs: 1 }));
            case 'qwen-21-fal-edit':
                return firstOf(await editImageWithFalQwenImage21(prompt, refs.slice(0, 10), { aspectRatio: modelAspectRatio, imageSize: imageSize === '1K' ? '1K' : '2K', numOutputs: 1 }));
            case 'gpt-image-25-flare-fal':
            case 'gpt-image-25-sunburst-fal':
            case 'gpt-image-26-flare-fal':
            case 'gpt-image-26-sunburst-fal':
                return generateImageWithFalGptImage25(prompt, { version: gptVersion, variant: gptVariant, aspectRatio: modelAspectRatio, numOutputs: 1, quality: 'high', outputFormat: 'png' });
            case 'gpt-image-25-flare-fal-edit':
            case 'gpt-image-25-sunburst-fal-edit':
            case 'gpt-image-26-flare-fal-edit':
            case 'gpt-image-26-sunburst-fal-edit':
                return firstOf(await editImageWithFalGptImage25(prompt, refs.slice(0, 16), { version: gptVersion, variant: gptVariant, aspectRatio: modelAspectRatio, numOutputs: 1, quality: 'high', outputFormat: 'png' }));
            case 'seedream-v55-fal':
                return generateImageWithFalSeedreamV5Pro(prompt, { version: '5.5', aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
            case 'seedream-v55-fal-edit':
                return firstOf(await editImageWithFalSeedreamV5Pro(prompt, refs.slice(0, 10), { version: '5.5', aspectRatio: modelAspectRatio, numOutputs: 1, outputFormat: 'png' }));
            case 'z-turbo-img2img':
                return generateImageWithZTurboImg2Img(prompt, modelAspectRatio, refs[0], loraOptions);
            default:
                throw new Error(`${label} is not one of the models added from the Make Image page.`);
        }
    };

    /** MachGen on the user's key: FLUX.2 dev edits from up to 4 refs, HiDream O1 is text-to-image only. */
    const renderMachgenImage = (
        model: 'machgen-flux2-dev' | 'machgen-hidream-o1',
        prompt: string,
        refs: Array<{ base64: string; mimeType: string }>,
        modelAspectRatio: ModelAspectRatio,
    ): Promise<MediaItem> => generateImageWithMachgen(model === 'machgen-flux2-dev' ? 'FLUX.2-dev' : 'HiDream-O1-Image', prompt, {
        aspectRatio: modelAspectRatio,
        imageSize,
        references: model === 'machgen-flux2-dev' && refs.length > 0 ? refs.slice(0, 4) : undefined,
    });

    /** Draw Things (img2img from the first ref) or a ComfyUI catalog model (edit when refs exist and it can edit). */
    const generateWithLocalImageModel = async (
        model: string,
        prompt: string,
        modelAspectRatio: ModelAspectRatio,
        refs: Array<{ base64: string; mimeType: string }>,
        opts?: { asReference?: boolean },
    ): Promise<MediaItem> => {
        const [width, height] = sizeForAspect(modelAspectRatio, imageSize);
        if (model === 'draw-things') {
            return generateImageWithDrawThings({ prompt, width, height, image: refs[0], strength: refs[0] ? (opts?.asReference ? 1 : 0.55) : undefined });
        }
        const canEdit = Boolean(getLocalModel(model)?.workflows.edit);
        return runLocalModel(model, refs.length > 0 && canEdit ? 'edit' : 't2i', { prompt, width, height, images: canEdit ? refs : undefined, enhance: true });
    };

    /** Angles with the chosen angle model; models without a camera parameter run once per output. */
    const editAngleImages = async (
        prompt: string,
        images: { base64: string; mimeType: string } | Array<{ base64: string; mimeType: string }>,
        opts?: { numOutputs?: number; aspectRatio?: AspectRatioOption }
    ): Promise<MediaItem[]> => {
        const refs = (Array.isArray(images) ? images : [images]).filter((item) => !!item?.base64);
        if (refs.length === 0) throw new Error('Angle generation needs at least one reference image.');
        const model = resolveAngleModel();
        if (model === 'qwen-multiangle') return editImageWithQwenMultiAngle(prompt, refs[0], opts);
        if (model === 'qwen-max-fal-edit') return editImageWithFalQwenMultiAngle(prompt, refs, opts);
        const modelAspectRatio = resolveModelAspectRatio(opts?.aspectRatio || referenceAspectRatio);
        const results: MediaItem[] = [];
        for (let index = 0; index < Math.max(1, opts?.numOutputs ?? 1); index++) {
            results.push(await renderWithEditModel(model, prompt, refs, modelAspectRatio));
        }
        return results;
    };

    const handleGenerateOutfitGarmentPiece = async (
        characterId: string,
        outfitId: string,
        category: GarmentCategory
    ) => {
        const character = references.find(ref => ref.id === characterId);
        const outfit = character?.outfits?.find(item => item.id === outfitId);
        if (!character || !outfit) return;
        const piece = (outfit.garmentPieces || []).find(item => item.category === category);
        const categoryLabel = getGarmentCategoryLabel(category);
        upsertOutfitGarmentPiece(characterId, outfitId, category, { isGenerating: true });
        try {
            const textPrompt = (piece?.prompt || '').trim();
            const imagePrompt = [
                stylePrompt,
                `Garment category: ${categoryLabel}`,
                textPrompt || `${categoryLabel} for ${character.name}, matching outfit style`,
                outfit.prompt,
                'single garment product shot, full item visible, clear textile details',
                'no human, no model, no mannequin, no body parts, no face, and not worn by a person',
                'isolated garment only, plain white or neutral studio background'
            ].filter(Boolean).join('. ');
            const refs = await resolveImageReferencePayloads(((piece?.referenceUrls || []).filter(Boolean)).slice(0, 4));
            const modelAspectRatio = resolveModelAspectRatio(referenceAspectRatio);
            let pieceImage: MediaItem;
            if (refs.length > 0) {
                pieceImage = await renderWithOutfitModel(imagePrompt, refs, modelAspectRatio);
            } else {
                pieceImage = await generateReferenceImage(imagePrompt, referenceAspectRatio);
            }
            const finalPieceImage = refs.length > 0
                ? await applyCinemascopeCrop(pieceImage, referenceAspectRatio)
                : pieceImage;
            const nextUrls = Array.from(new Set([...(piece?.referenceUrls || []), finalPieceImage.url]));
            upsertOutfitGarmentPiece(characterId, outfitId, category, {
                imageUrl: finalPieceImage.url,
                referenceUrls: nextUrls,
                selectedReferenceIndex: Math.max(0, nextUrls.length - 1),
                isGenerating: false,
            });
        } catch (error) {
            upsertOutfitGarmentPiece(characterId, outfitId, category, { isGenerating: false });
            handleError(error);
        }
    };

    const generateOutfitImage = async (character: ReferenceItem, outfit: CharacterOutfit, outfitPrompt: string) => {
        const referenceUrls = collectOutfitReferenceUrls(character, outfit);
        if (referenceUrls.length === 0) throw new Error('At least one character reference image is required.');
        const referencePayloads = await resolveImageReferencePayloads(referenceUrls);
        if (referencePayloads.length === 0) throw new Error('Could not load character/outfit reference images.');
        const modelAspectRatio = resolveModelAspectRatio(referenceAspectRatio);
        const imageMedia = await renderWithOutfitModel(outfitPrompt, referencePayloads, modelAspectRatio);
        return applyCinemascopeCrop(imageMedia, referenceAspectRatio);
    };

    const handleGenerateCharacterProfile = async (characterId: string) => {
        const character = references.find(ref => ref.id === characterId);
        if (!character) return;
        setIsLoading(`Building profile for ${character.name}...`);
        try {
            const profile = await generateCharacterProfile({
                name: character.name,
                description: character.description || character.prompt,
                script: storyBible.script
            });
            setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, ...profile } : ref));
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerateCharacterSwimsuitBase = async (characterId: string) => {
        const character = references.find(ref => ref.id === characterId);
        if (!character) return;
        if (!character.imageUrl) {
            setError('Upload or generate a character image before generating a swimsuit base.');
            return;
        }

        updateCharacterReference(characterId, { isGeneratingSwimsuitBase: true });
        try {
            const modelAspectRatio = resolveModelAspectRatio(referenceAspectRatio);
            const childReference = isLikelyChildReference(character);
            const basePrompt = composeCharacterBaseReferencePrompt(character, { includeCamera: false });
            const safetyPrompt = childReference
                ? 'age-appropriate child-safe swimwear only (simple one-piece or rash guard with swim shorts), fully non-sexualized, modest coverage'
                : 'plain studio swimsuit reference outfit, neutral and non-sexualized';
            const finalPrompt = [
                referenceStylePrompt('character'),
                basePrompt,
                safetyPrompt,
                'single character only, no additional people, no props, no scene background elements'
            ].filter(Boolean).join('. ');

            let imageMedia: MediaItem;
            if (childReference) {
                imageMedia = await generateImageWithFalSeedreamV5Lite(finalPrompt, { aspectRatio: modelAspectRatio });
            } else {
                const baseImage = await getBase64FromUrl(character.imageUrl);
                const edited = await editImageWithFalNanoBanana2(finalPrompt, baseImage, {
                    aspectRatio: modelAspectRatio,
                    resolution: imageSize,
                    numOutputs: 1,
                });
                if (!edited.length) {
                    throw new Error('FAL Nano Banana 2 edit returned no images.');
                }
                imageMedia = edited[0];
            }

            const finalImage = await applyCinemascopeCrop(imageMedia, referenceAspectRatio);
            updateCharacterReference(characterId, {
                swimsuitBaseUrl: finalImage.url,
                isGeneratingSwimsuitBase: false,
            });
        } catch (error) {
            updateCharacterReference(characterId, { isGeneratingSwimsuitBase: false });
            handleError(error);
        }
    };

    const inferCharacterOutfitCountFromScript = useCallback((character: ReferenceItem) => {
        const looks = extractCharacterWardrobeMomentsFromScript(character);
        return looks.length > 0 ? looks.length : 1;
    }, [extractCharacterWardrobeMomentsFromScript]);

    const handleGenerateCharacterOutfits = async (characterId: string, options?: { count?: number }) => {
        const character = references.find(ref => ref.id === characterId);
        if (!character) return;
        if (!character.imageUrl) {
            setError('Generate a base character image before creating outfits.');
            return;
        }
        const requestedCount = Math.max(1, Math.min(options?.count ?? 4, 8));
        const wardrobeMoments = extractCharacterWardrobeMomentsFromScript(character);
        const inferredCount = inferCharacterOutfitCountFromScript(character);
        const desiredCount = inferredCount
            ? Math.max(1, Math.min(Math.min(requestedCount, inferredCount), 8))
            : requestedCount;
        setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, isGeneratingOutfits: true } : ref));
        try {
            const basePrompt = composeReferencePrompt({ ...character, characterPerspective: 'full_body' }, { includeCamera: false });
            const outfitPlan = await generateCharacterOutfitPlan({
                name: character.name,
                description: character.description || character.prompt,
                basePrompt,
                script: storyBible.script,
                count: desiredCount,
                wardrobeMoments,
            });

            const outfits = outfitPlan.slice(0, desiredCount).map((outfit) => ({
                id: `outfit-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
                name: outfit.name,
                description: outfit.description,
                prompt: outfit.prompt,
                imageUrl: undefined,
                clothingReferenceUrls: [],
                isGenerating: true,
                multiAngleUrls: undefined,
                cameraYaw: 0,
                cameraPitch: 0,
                isGeneratingAngles: false
            }));

            setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, outfits } : ref));

            for (const outfit of outfits) {
                try {
                    const contextNotes = [
                        character.designNotes ? `Design notes: ${character.designNotes}` : '',
                    ].filter(Boolean).join('. ');
                    const outfitPrompt = buildOutfitRenderPrompt(character, outfit, basePrompt, contextNotes);
                    const imageMedia = await generateOutfitImage(character, outfit, outfitPrompt);
                    updateCharacterOutfit(characterId, outfit.id, { imageUrl: imageMedia.url, isGenerating: false, multiAngleUrls: undefined, multiAngleMeta: undefined });
                } catch (error) {
                    updateCharacterOutfit(characterId, outfit.id, { isGenerating: false });
                    console.error('Outfit generation failed:', error);
                    handleError(error);
                }
            }
        } catch (e) {
            handleError(e);
        } finally {
            setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, isGeneratingOutfits: false } : ref));
        }
    };

    const handleRegenerateOutfitImage = async (characterId: string, outfitId: string) => {
        const character = references.find(ref => ref.id === characterId);
        const outfit = character?.outfits?.find(item => item.id === outfitId);
        if (!character || !outfit) return;
        updateCharacterOutfit(characterId, outfitId, { isGenerating: true });
        try {
            const basePrompt = composeReferencePrompt({ ...character, characterPerspective: 'full_body' }, { includeCamera: false });
            const contextNotes = [
                character.designNotes ? `Design notes: ${character.designNotes}` : '',
            ].filter(Boolean).join('. ');
            const outfitPrompt = buildOutfitRenderPrompt(character, outfit, basePrompt, contextNotes);
            const imageMedia = await generateOutfitImage(character, outfit, outfitPrompt);
            updateCharacterOutfit(characterId, outfitId, { imageUrl: imageMedia.url, isGenerating: false, multiAngleUrls: undefined, multiAngleMeta: undefined });
        } catch (error) {
            updateCharacterOutfit(characterId, outfitId, { isGenerating: false });
            console.error('Outfit regeneration failed:', error);
            handleError(error);
        }
    };

    const buildCharacterAnglePrompt = (character: ReferenceItem, angle?: AnglePreset) => {
        if (angle) {
            // Narrative reference prompts may contain co-stars and story events.
            // Turnarounds need the requested subject's appearance, not that scene.
            const appearance = (character.description || '').split(/[.;\n]/)[0].trim();
            const basePrompt = `Subject: ${character.name}. Appearance: ${appearance}. Neutral studio reference on a plain background; no story action or other subjects.`;
            const angleHint = formatCameraAngleHintFromAngles(angle.yaw, angle.pitch);
            const isFaceCloseup = angle.id === 'face-closeup';
            return [
                stylePrompt,
                basePrompt,
                'use the base reference image as strict identity anchor',
                angleHint,
                isFaceCloseup
                    ? 'tight close-up portrait of the face (head and shoulders only), neutral expression, keep facial structure exact'
                    : 'full-body framing, keep full silhouette visible',
                'single still image, keep identity and wardrobe from the input image, same lighting and materials',
                `Isolate only this subject: ${character.name}. Preserve this subject's species and anatomy. Other people or animals in the reference are context only and must not replace the requested subject.`
            ].filter(Boolean).join('. ');
        }
        const basePrompt = composeReferencePrompt(character, { includeCamera: true });
        return [
            stylePrompt,
            basePrompt,
            'multi-angle turntable, consistent character identity, same lighting and materials'
        ].filter(Boolean).join('. ');
    };

    const buildOutfitAnglePrompt = (character: ReferenceItem, outfit: CharacterOutfit) => {
        const basePrompt = composeReferencePrompt(character, { includeCamera: false });
        const yaw = outfit.cameraYaw ?? 0;
        const pitch = outfit.cameraPitch ?? 0;
        const cameraHint = formatCameraAngleHintFromAngles(yaw, pitch);
        return [
            stylePrompt,
            outfit.prompt,
            basePrompt,
            cameraHint,
            'multi-angle turntable, same outfit and character identity, consistent lighting'
        ].filter(Boolean).join('. ');
    };

    const generateAnglesForCharacter = async (character: ReferenceItem, angles?: AnglePreset[]) => {
        if (!character.imageUrl) {
            throw new Error(`Add a base image before generating angles for ${character.name}.`);
        }
        const baseImage = await getBase64FromUrl(character.imageUrl);
        const selectedAngles = (angles && angles.length > 0)
            ? angles
            : CHARACTER_ANGLE_PRESETS.filter((preset) => DEFAULT_CHARACTER_ANGLE_IDS.has(preset.id));
        if (selectedAngles.length > 0) {
            const results: MediaItem[] = [];
            const successfulAngles: AnglePreset[] = [];
            for (const angle of selectedAngles) {
                try {
                    const prompt = buildCharacterAnglePrompt(character, angle);
                    const images = await editAngleImages(prompt, baseImage, { numOutputs: 1, aspectRatio: '3:4' });
                    if (images[0]) {
                        results.push(images[0]);
                        successfulAngles.push(angle);
                    }
                } catch (error) {
                    console.error(`Angle generation failed for ${character.name} (${angle.label})`, error);
                }
            }
            if (results.length === 0) {
                throw new Error('No angles were generated. Try a different selection.');
            }
            const cropped = results;
            const finalImage = await finalizeReferenceImage(character, cropped[0], cropped.map(img => img.url));
            const angleUrls = finalImage.multiAngleUrls || cropped.map(img => img.url);
            const angleMeta = buildAngleMetaFromPresets(successfulAngles, angleUrls);
            return { finalImage, angleUrls, angleMeta };
        }
        const prompt = buildCharacterAnglePrompt(character);
        const images = await editAngleImages(prompt, baseImage);
        const cropped = await applyCinemascopeCropToImages(images, referenceAspectRatio);
        const finalImage = await finalizeReferenceImage(character, cropped[0], cropped.map(img => img.url));
        const angleUrls = finalImage.multiAngleUrls || cropped.map(img => img.url);
        const angleMeta = buildAngleMetaFromUrls(angleUrls);
        return { finalImage, angleUrls, angleMeta };
    };

    const [sheetImageModel, setSheetImageModel] = useState<string>(() => localStorage.getItem('character_sheet_model_v1') || DEFAULT_SHEET_MODEL);
    const [clayImageModel, setClayImageModel] = useState<string>(() => localStorage.getItem('creature_clay_model_v1') || DEFAULT_CLAY_MODEL);
    useEffect(() => { try { localStorage.setItem('character_sheet_model_v1', sheetImageModel); } catch { /* ignore */ } }, [sheetImageModel]);
    useEffect(() => { try { localStorage.setItem('creature_clay_model_v1', clayImageModel); } catch { /* ignore */ } }, [clayImageModel]);

    const patchReference = (id: string, updates: Partial<ReferenceItem> | ((ref: ReferenceItem) => Partial<ReferenceItem>)) =>
        setReferences((prev) => prev.map((ref) => (ref.id === id ? { ...ref, ...(typeof updates === 'function' ? updates(ref) : updates) } : ref)));

    /** A paid picture of the sheet or the creature workshop is held to the same spending limits as every other render. */
    const gateSheetSpend = (provider: string) => {
        const gate = checkSpend({ provider });
        if (!gate.ok) throw new Error(gate.reason || 'The spending limit stops this render.');
        recordSpend({ provider });
    };

    /** Three-view sheet: full-body front (face hidden), full-body back, front close-up. Returns the stored URL. */
    const renderCharacterSheet = async (reference: ReferenceItem, modelChoice: string = sheetImageModel): Promise<string> => {
        const firstOutfit = reference.outfits?.[0];
        const prompt = buildCharacterSheetPrompt({
            name: reference.name,
            identity: [reference.prompt || reference.description, reference.consistencyNotes].filter(Boolean).join('. '),
            outfit: resolveBaseReferenceMode(reference) === 'outfit' ? (firstOutfit?.description || firstOutfit?.prompt || '') : '',
            locks: reference.consistencyLocks,
            hasBaseImage: Boolean(reference.imageUrl),
        });
        const chosen = modelChoice === 'project' ? referenceImageModel : modelChoice;
        // An edit model needs a picture to edit; without a base image the sheet is drawn from the description.
        const model = (!reference.imageUrl && chosen === DEFAULT_SHEET_MODEL ? DEFAULT_CLAY_MODEL : chosen) as ReferenceImageModel;
        gateSheetSpend(model);
        const image = await generateReferenceImage(prompt, '16:9', reference.imageUrl || undefined, model, { keepBaseAsIdentity: true });
        return stabilizeReferenceImageUrl(reference, image.url);
    };

    const handleGenerateCharacterSheet = async (characterId: string) => {
        const reference = references.find((ref) => ref.id === characterId);
        if (!reference) return;
        patchReference(characterId, { isGeneratingSheet: true });
        try {
            const url = await renderCharacterSheet(reference);
            patchReference(characterId, (ref) => ({ isGeneratingSheet: false, characterSheetUrl: url, characterSheetVersions: [...(ref.characterSheetVersions || []), url] }));
        } catch (error) {
            patchReference(characterId, { isGeneratingSheet: false });
            handleError(error);
        }
    };

    /**
     * One creature-workshop step on an explicit creature state (so an agent can chain
     * steps without waiting for React state). Returns the fields that changed.
     */
    const runCreatureStep = async (
        reference: ReferenceItem,
        creature: NonNullable<ReferenceItem['creature']>,
        step: CreatureStep,
        opts?: { materialId?: string },
    ): Promise<Partial<NonNullable<ReferenceItem['creature']>>> => {
        const concept = (creature.concept || reference.prompt || reference.description || reference.name).trim();
        // Soul 2 is the real-photo model; without a Higgsfield key Seedream 5.0 Pro stands in.
        const photoModel = (hasHiggsfieldApiKey() ? 'soul-2-hf' : DEFAULT_CLAY_MODEL) as ReferenceImageModel;
        const clayModel = (clayImageModel === 'project'
            ? referenceImageModel
            : clayImageModel === 'soul-2-hf' && !hasHiggsfieldApiKey() ? DEFAULT_CLAY_MODEL : clayImageModel) as ReferenceImageModel;
        if (step === 'clay' || step === 'claySheet') {
            const prompt = step === 'clay' ? buildClaySculptPrompt(concept, creature.shapeDetails) : buildClaySheetPrompt(concept, creature.shapeDetails);
            gateSheetSpend(clayModel);
            const image = await generateReferenceImage(prompt, step === 'clay' ? '3:4' : '16:9', undefined, clayModel);
            const url = await stabilizeReferenceImageUrl(reference, image.url);
            return step === 'clay' ? { clayUrl: url } : { claySheetUrl: url };
        }
        if (step === 'face') {
            const prompt = buildCreatureFacePrompt(creature.faceSource || `a real animal whose face suits ${concept}`, concept);
            gateSheetSpend(photoModel);
            const image = await generateReferenceImage(prompt, '1:1', undefined, photoModel);
            return { faceUrl: await stabilizeReferenceImageUrl(reference, image.url) };
        }
        if (step === 'material') {
            const material = (creature.materials || []).find((item) => item.id === opts?.materialId);
            if (!material) throw new Error('No such material on this creature.');
            gateSheetSpend(photoModel);
            const image = await generateReferenceImage(buildMaterialSwatchPrompt(material.material || material.part), '1:1', undefined, photoModel);
            const url = await stabilizeReferenceImageUrl(reference, image.url);
            return { materials: (creature.materials || []).map((item) => (item.id === material.id ? { ...item, url } : item)) };
        }
        const shapeUrl = creature.claySheetUrl || creature.clayUrl;
        if (!shapeUrl) throw new Error(`Sculpt or upload the clay for ${reference.name} first.`);
        const hasFace = Boolean(creature.faceUrl);
        // Seedream takes at most 10 images: clay, face, then as many swatches as fit.
        const materials = (creature.materials || []).filter((item) => item.url).slice(0, hasFace ? 8 : 9);
        const urls = [shapeUrl, ...(hasFace ? [creature.faceUrl!] : []), ...materials.map((item) => item.url!)];
        const refs = await Promise.all(urls.map((url) => getBase64FromUrl(url)));
        const prompt = buildCreatureCombinePrompt({
            concept,
            shapeDetails: creature.shapeDetails,
            claySheet: Boolean(creature.claySheetUrl),
            hasFace,
            faceSource: creature.faceSource,
            bodyCovering: creature.bodyCovering,
            materials,
            extraParts: creature.extraParts,
            photoStyle: creature.photoStyle,
        });
        gateSheetSpend('seedream-v5-pro-fal-edit');
        const [image] = await editImageWithFalSeedreamV5Pro(prompt, refs, { aspectRatio: creature.claySheetUrl ? '16:9' : '3:4', numOutputs: 1, outputFormat: 'png' });
        if (!image) throw new Error('Seedream 5.0 Pro returned no image.');
        return { finalUrl: await stabilizeReferenceImageUrl(reference, image.url) };
    };

    const handleCreatureStep = async (characterId: string, step: CreatureStep, opts?: { materialId?: string }) => {
        const reference = references.find((ref) => ref.id === characterId);
        if (!reference) return;
        patchReference(characterId, { creatureBusyStep: step === 'material' ? `material:${opts?.materialId}` : step });
        try {
            const updates = await runCreatureStep(reference, reference.creature || {}, step, opts);
            patchReference(characterId, (ref) => ({
                creature: {
                    ...(ref.creature || {}),
                    ...updates,
                    // Keep text edits made while the step ran; take only the new swatch URL.
                    ...(updates.materials ? { materials: (ref.creature?.materials || []).map((item) => ({ ...item, url: updates.materials!.find((m) => m.id === item.id)?.url ?? item.url })) } : {}),
                },
            }));
        } catch (error) {
            handleError(error);
        } finally {
            patchReference(characterId, { creatureBusyStep: null });
        }
    };

    const handleGenerateCharacterAngles = async (
        characterId: string,
        options?: { angles?: AnglePreset[]; replaceAngleIds?: string[] }
    ) => {
        const character = references.find(ref => ref.id === characterId);
        if (!character) return;
        setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, isGeneratingAngles: true } : ref));
        try {
            const replaceIds = options?.replaceAngleIds?.filter(Boolean) || [];
            if (replaceIds.length > 0) {
                const existingMeta = getReferenceAngleMeta(character);
                if (existingMeta.length === 0) {
                    const { finalImage, angleMeta } = await generateAnglesForCharacter(character, options?.angles);
                    setReferences(prev => prev.map(ref => ref.id === characterId ? {
                        ...ref,
                        ...applyReferenceVersion(ref, finalImage.imageUrl, finalImage.multiAngleUrls, referenceModelLabel, angleMeta),
                        isGeneratingAngles: false
                    } : ref));
                    return;
                }
                const fallbackAngles = existingMeta
                    .filter((meta) => replaceIds.includes(meta.id))
                    .map((meta) => ({
                        id: meta.angleId || meta.id,
                        label: meta.label || 'Angle',
                        yaw: typeof meta.yaw === 'number' ? meta.yaw : 0,
                        pitch: typeof meta.pitch === 'number' ? meta.pitch : 0,
                    }));
                const { angleMeta } = await generateAnglesForCharacter(character, options?.angles || fallbackAngles);
                const existingById = new Map(existingMeta.map((meta) => [meta.id, meta]));
                const replacementMap = new Map<string, AngleMetadata>();
                angleMeta.forEach((replacement) => {
                    const id = replacement.id;
                    if (!replaceIds.includes(id)) return;
                    const existing = existingById.get(id);
                    replacementMap.set(id, {
                        ...replacement,
                        id,
                        label: existing?.label ?? replacement.label,
                    });
                });
                const mergedMeta = existingMeta.map((meta) => replacementMap.get(meta.id) || meta);
                const mergedUrls = mergedMeta.map((meta) => meta.url);
                let nextImageUrl = character.imageUrl || null;
                if (character.imageUrl) {
                    const replacedId = replaceIds.find((id) => existingById.get(id)?.url === character.imageUrl);
                    const replacement = replacedId ? replacementMap.get(replacedId) : undefined;
                    if (replacement?.url) {
                        nextImageUrl = replacement.url;
                    }
                }
                setReferences(prev => prev.map(ref => ref.id === characterId ? {
                    ...ref,
                    ...applyReferenceVersion(ref, nextImageUrl, mergedUrls, referenceModelLabel, mergedMeta),
                    isGeneratingAngles: false
                } : ref));
                return;
            }
            const { finalImage, angleMeta } = await generateAnglesForCharacter(character, options?.angles);
            setReferences(prev => prev.map(ref => ref.id === characterId ? {
                ...ref,
                ...applyReferenceVersion(ref, finalImage.imageUrl, finalImage.multiAngleUrls, referenceModelLabel, angleMeta),
                isGeneratingAngles: false
            } : ref));
        } catch (error) {
            setReferences(prev => prev.map(ref => ref.id === characterId ? { ...ref, isGeneratingAngles: false } : ref));
            handleError(error);
        }
    };

    /** One picture for a character sheet's Look tab. Returns its url; the sheet stores it. Throws a plain message when it cannot. */
    const handleMakeSheetPicture = async (characterId: string, spec: SheetPictureSpec): Promise<string> => {
        const character = references.find(ref => ref.id === characterId);
        if (!character) throw new Error('This character is no longer in the project.');
        if (spec.kind === 'swatch') {
            const prompt = buildSwatchPrompt({ material: spec.label, style: stylePrompt });
            const image = await generateReferenceImage(prompt, '1:1', undefined, undefined, { objectPicture: true });
            return image.url;
        }
        if (!character.imageUrl) throw new Error('Make the base picture first: this sheet works from it.');
        const base = { name: character.name, description: character.description, style: stylePrompt };
        const prompt = spec.kind === 'turnaround' ? buildTurnaroundPrompt({ ...base, view: spec.view })
            : spec.kind === 'expression' ? buildExpressionPrompt({ ...base, expression: spec.label })
                : spec.kind === 'pose' ? buildPosePrompt({ ...base, pose: spec.label })
                : buildScaleReferencePrompt({ ...base, note: character.scaleReferenceNote });
        const baseImage = await getBase64FromUrl(character.imageUrl);
        const images = await editAngleImages(prompt, baseImage, { numOutputs: 1, aspectRatio: spec.kind === 'expression' ? '1:1' : '3:4' });
        if (!images[0]?.url) throw new Error('The model returned no picture. Try again.');
        return images[0].url;
    };

    const handleGenerateOutfitAngles = async (characterId: string, outfitId: string) => {
        const character = references.find(ref => ref.id === characterId);
        const outfit = character?.outfits?.find(item => item.id === outfitId);
        if (!character || !outfit) return;
        if (!outfit.imageUrl) {
            setError('Generate an outfit image before creating angles.');
            return;
        }
        updateCharacterOutfit(characterId, outfitId, { isGeneratingAngles: true });
        try {
            const baseImage = await getBase64FromUrl(outfit.imageUrl);
            const prompt = buildOutfitAnglePrompt(character, outfit);
            const images = await editAngleImages(prompt, baseImage);
            const cropped = await applyCinemascopeCropToImages(images, referenceAspectRatio);
            updateCharacterOutfit(characterId, outfitId, {
                imageUrl: cropped[0].url,
                multiAngleUrls: cropped.map(img => img.url),
                multiAngleMeta: buildAngleMetaFromUrls(cropped.map(img => img.url)),
                isGeneratingAngles: false
            });
        } catch (error) {
            updateCharacterOutfit(characterId, outfitId, { isGeneratingAngles: false });
            handleError(error);
        }
    };

    const handleGenerateSceneWallOutfits = async () => {
        const characters = references.filter((ref) => ref.type === 'character');
        const withBaseImages = characters.filter((ref) => Boolean(ref.imageUrl));
        if (withBaseImages.length === 0) {
            setError('Generate at least one character base image before running outfit generation.');
            return;
        }
        setIsLoading(`Generating outfits for ${withBaseImages.length} character(s)...`);
        try {
            for (const character of withBaseImages) {
                await handleGenerateCharacterOutfits(character.id);
            }
            onBuildSceneWallFromContext?.();
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerateAllCharacterAngles = async () => {
        const characters = references.filter(ref => ref.type === 'character');
        if (characters.length === 0) {
            setError('No characters available to generate angles.');
            return;
        }
        const requiredAngles = CHARACTER_ANGLE_PRESETS.filter((preset) => DEFAULT_CHARACTER_ANGLE_IDS.has(preset.id));
        setIsLoading('Generating required character angles (left/right/back/face close-up)...');
        for (const character of characters) {
            if (!character.imageUrl) continue;
            try {
                setReferences(prev => prev.map(ref => ref.id === character.id ? { ...ref, isGeneratingAngles: true } : ref));
                const { finalImage, angleMeta } = await generateAnglesForCharacter(character, requiredAngles);
                setReferences(prev => prev.map(ref => ref.id === character.id ? {
                    ...ref,
                    ...applyReferenceVersion(ref, finalImage.imageUrl, finalImage.multiAngleUrls, referenceModelLabel, angleMeta),
                    isGeneratingAngles: false
                } : ref));
            } catch (error) {
                setReferences(prev => prev.map(ref => ref.id === character.id ? { ...ref, isGeneratingAngles: false } : ref));
                console.error(`Angle generation failed for ${character.name}`, error);
            }
        }
        setIsLoading(false);
    };

    // "Generate All" for the other character tabs. Each one only fills what is missing, so a second
    // click never replaces work that is already there.
    const characterReferences = references.filter((ref) => ref.type === 'character' && !ref.voiceOnly);
    const charactersMissingBase = characterReferences.filter((ref) => !ref.imageUrl);
    const charactersMissingOutfits = characterReferences.filter((ref) => ref.imageUrl && !(ref.outfits && ref.outfits.length > 0));
    const charactersMissingAges = characterReferences.filter((ref) => ref.imageUrl && (ref.ageVariants || []).some((variant) => !variant.imageUrl && !variant.isGenerating));
    const missingAgeCount = charactersMissingAges.reduce((sum, ref) => sum + (ref.ageVariants || []).filter((variant) => !variant.imageUrl && !variant.isGenerating).length, 0);

    const handleGenerateAllCharacterBases = async () => {
        if (charactersMissingBase.length === 0) return;
        const result = await generateAllConceptsInternal(characterReferences);
        if (result?.error) setError(result.error);
    };

    const handleGenerateAllCharacterOutfits = async () => {
        if (charactersMissingOutfits.length === 0) return;
        setIsLoading(`Generating outfits for ${charactersMissingOutfits.length} character(s)...`);
        try {
            for (const character of charactersMissingOutfits) {
                await handleGenerateCharacterOutfits(character.id);
            }
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerateAllCharacterAges = async () => {
        if (charactersMissingAges.length === 0) return;
        setIsLoading(`Generating ${missingAgeCount} age variant(s)...`);
        try {
            for (const character of charactersMissingAges) {
                await generateAllAgeVariants(character.id);
            }
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    // --- Storyboard Phase Logic ---
    const handleGenerateExtraShot = async () => {
        if (!storyBible.script) {
            setError("No script available for context.");
            return;
        }
        const idea = extraShotIdea.trim();
        if (!idea) {
            setError("Add a short idea or shot type first.");
            return;
        }
        if (isGeneratingExtraShot) return;

        const orderedShots = [...shotPrompts].sort((a, b) => a.shot - b.shot);
        const afterShot = orderedShots.find(s => s.shot === extraShotInsertAfter);
        const beforeShot = orderedShots.find(s => s.shot === extraShotInsertAfter + 1);
        const inferredSceneNumber = Number.isFinite(afterShot?.sceneNumber)
            ? Number(afterShot?.sceneNumber)
            : (Number.isFinite(selectedSceneNumber) ? Number(selectedSceneNumber) : undefined);
        const inferredSceneShotNumber = Number.isFinite(afterShot?.sceneShotNumber)
            ? Number(afterShot?.sceneShotNumber) + 1
            : undefined;

        setIsGeneratingExtraShot(true);
        setIsLoading("Generating extra shot...");
        try {
            const result = await generateExtraShotPrompt({
                script: storyBible.script,
                productionGuidelines: storyBible.productionGuidelines,
                stylePrompt: styleForWriters(stylePrompt),
                aspectRatio: referenceAspectRatio,
                idea,
                afterShot: afterShot ? { shot: afterShot.shot, description: afterShot.description, prompt: afterShot.prompt } : undefined,
                beforeShot: beforeShot ? { shot: beforeShot.shot, description: beforeShot.description, prompt: beforeShot.prompt } : undefined,
            });

            const newShot: ShotPrompt = {
                shot: 0,
                sceneNumber: inferredSceneNumber,
                sceneShotNumber: inferredSceneShotNumber,
                shotLabel: Number.isFinite(inferredSceneNumber) && Number.isFinite(inferredSceneShotNumber)
                    ? `${Number(inferredSceneNumber)}.${Number(inferredSceneShotNumber)}`
                    : undefined,
                description: result.shot.description,
                prompt: result.shot.prompt,
                characters: result.shot.characters || [],
                environment: result.shot.environment ?? null,
                products: result.shot.products || [],
                cameraPresetId,
                lensPresetId,
                cameraYaw: 0,
                cameraPitch: 0,
                angleKeepEverything: true,
                isAngleGenerating: false,
                cameraMovementPreset: 'none',
                contextReferences: [],
                motionPrompt: '',
                motionPromptIsGenerating: false,
                motionReferenceUrl: undefined,
                motionControlMode: 'std',
                motionControlOrientation: 'image',
                motionControlKeepSound: false,
                openPoseSourceUrl: undefined,
                openPoseReferenceUrl: undefined,
                openPoseIsGenerating: false,
                voiceoverText: '',
                voiceCharacterId: undefined,
                voiceChangerEnabled: true,
                voiceoverUrl: undefined,
                voiceoverIsGenerating: false,
            };
            const alignedShot = alignShotToConcept(newShot, references);
            const finalShot = {
                ...alignedShot,
                contextReferences: buildContextReferencesFromConcept(alignedShot, references),
            };

            const insertIndex = afterShot
                ? orderedShots.findIndex(s => s.shot === afterShot.shot)
                : orderedShots.length - 1;
            const updatedShots = [...orderedShots];
            if (updatedShots.length === 0) {
                updatedShots.push(finalShot);
            } else if (insertIndex >= 0) {
                updatedShots.splice(insertIndex + 1, 0, finalShot);
            } else {
                updatedShots.push(finalShot);
            }
            const renumbered = updatedShots.map((shot, index) => ({ ...shot, shot: index + 1 }));
            const sceneCounters = new Map<number, number>();
            const renumberedWithSceneLabels = renumbered.map((shot) => {
                if (!Number.isFinite(shot.sceneNumber)) return { ...shot, shotLabel: undefined };
                const sceneNumber = Number(shot.sceneNumber);
                const nextSceneShot = (sceneCounters.get(sceneNumber) || 0) + 1;
                sceneCounters.set(sceneNumber, nextSceneShot);
                return {
                    ...shot,
                    sceneShotNumber: nextSceneShot,
                    shotLabel: `${sceneNumber}.${nextSceneShot}`,
                };
            });

            setShotPrompts(renumberedWithSceneLabels);
            setActiveInpaintShotId(null);
            setExtraShotIdea('');
            if (result.references?.length) {
                setExtraShotSuggestions(result.references);
            } else {
                setExtraShotSuggestions([]);
            }

            const insertedShotNumber = insertIndex >= 0 ? insertIndex + 2 : renumberedWithSceneLabels.length;
            setExtraShotInsertAfter(Math.min(insertedShotNumber, renumberedWithSceneLabels.length));
        } catch (e) {
            handleError(e);
        } finally {
            setIsGeneratingExtraShot(false);
            setIsLoading(false);
        }
    };

    const handleGenerateStoryboard = async () => {
        const scopedForFeature = directorSceneSelectionEnabled && directorSceneScope.isScoped;
        if (directorSceneSelectionEnabled && directorSceneScope.parseError) {
            setError(directorSceneScope.parseError);
            return;
        }
        const scriptForStoryboard = scopedForFeature
            ? directorSceneScope.scopedScript
            : (storyBible.script || '').trim();
        if (!scriptForStoryboard) {
            setError('Please write or generate a script first.');
            return;
        }

        if (!scopedForFeature && shotPrompts.some((shot) => shot.imageUrl || shot.videoUrl)) {
            const question = 'Regenerate the whole shot list? Existing frames and videos will be dropped. Select a scene in the strip first to redo only that scene.';
            // A second click while the question is open must not queue a second regeneration.
            if (getPendingConfirmations().some((pending) => pending.message === question)) return;
            if (!(await confirmAction(question, { confirmLabel: 'Regenerate shot list', danger: true }))) return;
        }
        setIsLoading(scopedForFeature
            ? `Generating Context-Aware Shot List for ${directorSceneScope.summary}...`
            : 'Generating Context-Aware Shot List...');
        try {
            const prompts = await generateShotImagePrompts(
                scriptForStoryboard,
                storyBible.productionGuidelines,
                styleForWriters(stylePrompt),
                referenceAspectRatio
            );
            const normalized = prompts.map((p, index) => ({
                ...p,
                shot: Number.isFinite(p.shot) ? p.shot : index + 1,
            }));
            let aiMatches: Map<number, { characterIds: string[]; environmentId: string | null; productIds: string[]; propIds: string[] }> | null = null;
            if (apiKeyReady && references.length > 0) {
                try {
                    const aiResult = await matchConceptReferencesForShots({
                        shots: normalized.map((shot) => ({
                            shot: shot.shot,
                            description: shot.description || '',
                            prompt: shot.prompt || '',
                        })),
                        // A voice-only character has no base reference image to attach as
                        // context, so never offer it to the AI matcher as a candidate.
                        references: references.filter((ref) => !ref.voiceOnly),
                    });
                    aiMatches = new Map(aiResult.shots.map(entry => [entry.shot, entry]));
                } catch (e) {
                    console.warn('AI concept matching failed, falling back to local matching.', e);
                }
            }
            const refById = new Map(references.map(ref => [ref.id, ref]));
            const uniqueNames = (ids: string[]) => {
                const names = ids
                    .map(id => refById.get(id)?.name || '')
                    .map(name => name.trim())
                    .filter(Boolean);
                return Array.from(new Set(names));
            };
            const used = new Set<number>();
            const hasDuplicates = normalized.some((p) => {
                if (used.has(p.shot)) return true;
                used.add(p.shot);
                return false;
            });
            const finalized = hasDuplicates
                ? normalized.map((p, index) => ({ ...p, shot: index + 1 }))
                : normalized;
            const nextShotPrompts: ShotPrompt[] = finalized.map((p): ShotPrompt => {
                const mappedFromModel = mapDirectorScopedSceneNumber(
                    Number.isFinite(p.sceneNumber) ? Number(p.sceneNumber) : undefined,
                );
                const mappedSceneNumber = Number.isFinite(mappedFromModel)
                    ? mappedFromModel
                    : (scopedForFeature ? directorSceneScope.selectedSceneNumbers[0] : undefined);
                const mappedSceneShotNumber = Number.isFinite(p.sceneShotNumber)
                    ? Number(p.sceneShotNumber)
                    : undefined;
                const normalizedShot = {
                    ...p,
                    sceneNumber: mappedSceneNumber,
                    sceneShotNumber: mappedSceneShotNumber,
                    characters: p.characters || [],
                    environment: p.environment ?? null,
                    products: p.products || [],
                    description: p.description || p.prompt || '',
                };
                const inferredSceneMeta = sceneWallShotSceneMap.get(normalizedShot.shot);
                const aiMatch = aiMatches?.get(normalizedShot.shot);
                const aiCharacters = aiMatch ? uniqueNames(aiMatch.characterIds || []) : [];
                const aiProducts = aiMatch ? uniqueNames([...(aiMatch.productIds || []), ...(aiMatch.propIds || [])]) : [];
                const aiEnvironment = aiMatch?.environmentId ? (refById.get(aiMatch.environmentId)?.name?.trim() || null) : null;
                const alignedShot = alignShotToConcept(normalizedShot, references);
                const resolvedCharacters = aiMatch ? aiCharacters : alignedShot.characters;
                const resolvedProducts = aiMatch ? aiProducts : alignedShot.products;
                const resolvedEnvironment = aiMatch ? aiEnvironment : alignedShot.environment;
                return {
                    ...normalizedShot,
                    sceneNumber: Number.isFinite(normalizedShot.sceneNumber)
                        ? Number(normalizedShot.sceneNumber)
                        : inferredSceneMeta?.sceneNumber,
                    sceneShotNumber: Number.isFinite(normalizedShot.sceneShotNumber)
                        ? Number(normalizedShot.sceneShotNumber)
                        : inferredSceneMeta?.sceneShotNumber,
                    shotLabel: normalizedShot.shotLabel || (
                        Number.isFinite(normalizedShot.sceneNumber) && Number.isFinite(normalizedShot.sceneShotNumber)
                            ? `${Number(normalizedShot.sceneNumber)}.${Number(normalizedShot.sceneShotNumber)}`
                            : inferredSceneMeta
                                ? `${inferredSceneMeta.sceneNumber}.${inferredSceneMeta.sceneShotNumber}`
                                : undefined
                    ),
                    characters: resolvedCharacters,
                    environment: resolvedEnvironment,
                    products: resolvedProducts,
                    cameraPresetId,
                    lensPresetId,
                    cameraYaw: 0,
                    cameraPitch: 0,
                    angleKeepEverything: true,
                    isAngleGenerating: false,
                    cameraMovementPreset: 'none',
                    // Initialize empty contextReferences (manual list starts empty)
                    // Auto-matches are handled via characters/products/environment fields
                    contextReferences: [],
                    motionPrompt: '',
                    motionPromptIsGenerating: false,
                    motionReferenceUrl: undefined,
                    motionControlMode: 'std' as const,
                    motionControlOrientation: 'image' as const,
                    motionControlKeepSound: false,
                    openPoseSourceUrl: undefined,
                    openPoseReferenceUrl: undefined,
                    openPoseIsGenerating: false,
                    voiceoverText: p.voiceoverText || '',
                    voiceCharacterId: undefined,
                    voiceChangerEnabled: true,
                    voiceoverUrl: undefined,
                    voiceoverIsGenerating: false,
                };
            });
            setShotPrompts(scopedForFeature ? mergeShotsIntoScenes(shotPrompts, nextShotPrompts, directorSceneScope.selectedSceneNumbers) : nextShotPrompts);
            if (canUseSceneWall && sceneWallEnabled && onChangeSceneWallState) {
                const nextSceneWall = buildSceneWallFromProjectContext({
                    scriptText: storyBible.script || '',
                    shotPrompts: nextShotPrompts,
                    references,
                    existing: sceneWallState || null,
                    enabled: true,
                    vfxPrefix: sceneWallState?.vfxPrefix,
                    autoLinkStoryboard: sceneWallState?.autoLinkStoryboard,
                    autoLinkConcept: sceneWallState?.autoLinkConcept,
                    autoSyncFromScriptContext: sceneWallState?.autoSyncFromScriptContext,
                    scriptSourceName: sceneWallState?.scriptSourceName || 'Storyboard Generation',
                });
                onChangeSceneWallState(nextSceneWall);
            }
            if (storyboardSceneFilteringAvailable) {
                setStoryboardSceneView('selected');
            }
            setIsLoading(false);
        } catch (e) { handleError(e); }
    };

    const handleSyncContextWithConcept = () => {
        setShotPrompts(prev => prev.map((shot) => {
            const alignedShot = alignShotToConcept(shot, references);
            return {
                ...shot,
                characters: alignedShot.characters,
                environment: alignedShot.environment,
                products: alignedShot.products,
                contextReferences: buildContextReferencesFromConcept(alignedShot, references),
            };
        }));
        setError('Context references synced with Concept.');
        window.setTimeout(() => setError(''), 2500);
    };

    const handleSyncContextWithConceptAI = async () => {
        if (!apiKeyReady) {
            setError('Add API keys in Settings to use AI matching.');
            return;
        }
        if (references.length === 0 || shotPrompts.length === 0) {
            setError('Add concept references and storyboard shots first.');
            return;
        }
        setIsLoading('AI matching concept references...');
        try {
            const response = await matchConceptReferencesForShots({
                shots: shotPrompts.map((shot) => ({
                    shot: shot.shot,
                    description: shot.description || '',
                    prompt: shot.prompt || '',
                })),
                references: references.filter((ref) => !ref.voiceOnly),
            });
            const refById = new Map(references.map(ref => [ref.id, ref]));
            const matchesByShot = new Map(response.shots.map(entry => [entry.shot, entry]));

            setShotPrompts(prev => prev.map((shot) => {
                const match = matchesByShot.get(shot.shot);
                if (!match) return shot;
                const uniqueNames = (ids: string[]) => {
                    const names = ids
                        .map(id => refById.get(id)?.name || '')
                        .map(name => name.trim())
                        .filter(Boolean);
                    return Array.from(new Set(names));
                };
                const matchedCharacters = uniqueNames(match.characterIds || []);
                const matchedProducts = uniqueNames([...(match.productIds || []), ...(match.propIds || [])]);
                const characters = matchedCharacters.length > 0 ? matchedCharacters : shot.characters;
                const products = matchedProducts.length > 0 ? matchedProducts : (shot.products || []);
                const environment = match.environmentId ? (refById.get(match.environmentId)?.name?.trim() || shot.environment || null) : shot.environment;
                const alignedShot = {
                    ...shot,
                    characters,
                    products,
                    environment,
                };
                return {
                    ...shot,
                    characters,
                    products,
                    environment,
                    contextReferences: buildContextReferencesFromConcept(alignedShot, references),
                };
            }));
            setError('AI context sync complete.');
            window.setTimeout(() => setError(''), 2500);
        } catch (e) {
            const msg = e instanceof Error ? e.message : 'AI context matching failed.';
            setError(msg);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAddConceptReferenceToShot = (
        shotNumber: number,
        referenceId: string,
        mode: 'auto' | 'world' = 'auto',
    ) => {
        const reference = references.find(ref => ref.id === referenceId);
        if (!reference) return;
        setShotPrompts(prev => prev.map(shot => (
            shot.shot === shotNumber
                ? appendConceptReferenceToShotContext(shot, reference, mode)
                : shot
        )));
        pushUiStatus(`Added ${reference.name || 'reference'} to Shot ${formatShotLabel({ shot: shotNumber } as ShotPrompt)} context.`);
    };

    const handleGenerateOpenPose = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot?.openPoseSourceUrl) {
            setError('Upload a pose source image first.');
            return;
        }
        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, openPoseIsGenerating: true } : s));
        try {
            const source = await getBase64FromUrl(shot.openPoseSourceUrl);
            const pose = await generateOpenPose(source);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                ...s,
                openPoseReferenceUrl: pose.url,
                openPoseIsGenerating: false
            } : s));
        } catch (e) {
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, openPoseIsGenerating: false } : s));
            handleError(e);
        }
    };

    const mergeShotContextReferences = useCallback((existing: ShotPrompt['contextReferences'], additions: ShotPrompt['contextReferences']) => {
        const next = [...(existing || [])];
        const seen = new Set(
            next.map((ref) => `${(ref.imageUrl || '').trim()}|${(ref.name || '').trim().toLowerCase()}`),
        );

        (additions || []).forEach((ref, index) => {
            const key = `${(ref.imageUrl || '').trim()}|${(ref.name || '').trim().toLowerCase()}`;
            if (seen.has(key)) return;
            seen.add(key);
            next.push({
                ...ref,
                id: ref.id || `ctx-${Date.now()}-${index}`,
            });
        });

        return next;
    }, []);

    const upsertGeminiContextNote = useCallback((notes: string[] | undefined, note: string) => {
        const cleaned = (notes || []).filter((entry) => !entry.startsWith('Gemini Context'));
        return [note, ...cleaned].slice(0, 6);
    }, []);

    const upsertGeminiFilmingContextNote = useCallback((notes: string[] | undefined, note: string) => {
        const cleaned = (notes || []).filter((entry) => !entry.startsWith('Gemini Filming Context'));
        return [note, ...cleaned].slice(0, 6);
    }, []);

    const upsertGeminiContinuityReviewNote = useCallback((notes: string[] | undefined, note: string) => {
        const cleaned = (notes || []).filter((entry) => !entry.startsWith('Gemini Continuity Review'));
        return [note, ...cleaned].slice(0, 7);
    }, []);

    const upsertContinuityAutoRefineNote = useCallback((notes: string[] | undefined, note: string) => {
        const cleaned = (notes || []).filter((entry) => !entry.startsWith('Continuity Auto-Refine'));
        return [note, ...cleaned].slice(0, 7);
    }, []);

    const upsertFilmingContinuityAutoRefineNote = useCallback((notes: string[] | undefined, note: string) => {
        const cleaned = (notes || []).filter((entry) => !entry.startsWith('Filming Continuity Auto-Refine'));
        return [note, ...cleaned].slice(0, 7);
    }, []);

    const applyGeminiContinuityReviewToShots = useCallback((
        shots: ShotPrompt[],
        reviews: Array<{ shot: number; review: ShotContinuityReview }>,
        targetShots?: number[],
    ) => {
        const reviewMap = new Map(reviews.map((entry) => [entry.shot, entry.review]));
        const targetSet = targetShots?.length ? new Set(targetShots) : null;

        return shots.map((entry) => {
            if (targetSet && !targetSet.has(entry.shot)) {
                return entry;
            }

            const review = reviewMap.get(entry.shot);
            const cleanedNotes = (entry.analysisNotes || []).filter((item) => !item.startsWith('Gemini Continuity Review'));

            if (!review) {
                return {
                    ...entry,
                    continuityReview: undefined,
                    analysisNotes: cleanedNotes,
                };
            }

            return {
                ...entry,
                continuityReview: review,
                analysisNotes: upsertGeminiContinuityReviewNote(
                    cleanedNotes,
                    `Gemini Continuity Review (${review.model || 'gemini'}): ${review.summary}`,
                ),
            };
        });
    }, [upsertGeminiContinuityReviewNote]);

    const handleSuggestGeminiContextForShot = useCallback(async (shotNumber: number) => {
        const shot = shotPrompts.find((entry) => entry.shot === shotNumber);
        if (!shot) {
            throw new Error(`Shot ${shotNumber} was not found.`);
        }

        if (!isGeminiEmbedding2Configured()) {
            throw new Error('Add a Gemini API key in Settings to enable Gemini Context Memory.');
        }

        const previousShot = previousInScreenOrder(shotPrompts, shotNumber);

        setGeminiContextShotId(shotNumber);
        try {
            const result = await suggestGeminiContextForShot({
                storyBible,
                references,
                shotPrompts,
                shot,
                previousShot,
            });

            if (!result.ok) {
                throw new Error(result.error || 'Gemini Context Memory failed.');
            }

            const mergedReferences = mergeShotContextReferences(shot.contextReferences, result.suggestions);
            const addedCount = Math.max(0, mergedReferences.length - (shot.contextReferences || []).length);
            const analysisNote = `Gemini Context (${result.model}): ${result.summary}`;

            setShotPrompts((prev) => prev.map((entry) => {
                if (entry.shot !== shotNumber) return entry;
                return {
                    ...entry,
                    contextReferences: mergeShotContextReferences(entry.contextReferences, result.suggestions),
                    analysisNotes: upsertGeminiContextNote(entry.analysisNotes, analysisNote),
                };
            }));

            return {
                addedCount,
                summary: result.summary,
                model: result.model,
                suggestions: result.suggestions,
            };
        } finally {
            setGeminiContextShotId(null);
        }
    }, [mergeShotContextReferences, references, setShotPrompts, shotPrompts, storyBible, upsertGeminiContextNote]);

    const canAutoResolveFilmingMotionReference = useCallback((shot: ShotPrompt) => {
        if (!useGeminiContextMemory || !isGeminiEmbedding2Configured()) return false;
        return shotsBeforeInScreenOrder(shotPrompts, shot.shot).some((entry) => Boolean(entry.motionReferenceUrl || entry.videoUrl));
    }, [shotPrompts, useGeminiContextMemory]);

    const handleSuggestGeminiFilmingContextForShot = useCallback(async (shotNumber: number) => {
        const shot = shotPrompts.find((entry) => entry.shot === shotNumber);
        if (!shot) {
            throw new Error(`Shot ${shotNumber} was not found.`);
        }

        if (!isGeminiEmbedding2Configured()) {
            throw new Error('Add a Gemini API key in Settings to enable Gemini Filming Context.');
        }

        const previousShot = previousShotMap.get(shotNumber) || null;
        setGeminiFilmingContextShotId(shotNumber);
        try {
            const result = await suggestGeminiFilmingContextForShot({
                storyBible,
                references,
                shotPrompts,
                shot,
                previousShot,
            });

            if (!result.ok) {
                throw new Error(result.error || 'Gemini Filming Context failed.');
            }

            const mergedReferences = mergeShotContextReferences(shot.contextReferences, result.imageSuggestions);
            const addedCount = Math.max(0, mergedReferences.length - (shot.contextReferences || []).length);
            const analysisNote = `Gemini Filming Context (${result.model}): ${result.summary}`;

            setShotPrompts((prev) => prev.map((entry) => {
                if (entry.shot !== shotNumber) return entry;
                return {
                    ...entry,
                    contextReferences: mergeShotContextReferences(entry.contextReferences, result.imageSuggestions),
                    analysisNotes: upsertGeminiFilmingContextNote(entry.analysisNotes, analysisNote),
                };
            }));

            return {
                ...result,
                addedCount,
            };
        } finally {
            setGeminiFilmingContextShotId(null);
        }
    }, [mergeShotContextReferences, previousShotMap, references, setShotPrompts, shotPrompts, storyBible, upsertGeminiFilmingContextNote]);

    /**
     * Visual continuity review of one frame (the shot's own or a candidate): Gemini looks at it next to
     * the frames before and after it ON SCREEN and the cast / outfit / location references.
     */
    /**
     * Rank a shot's references with the chosen text model (APP-502 phase 2). A large library is narrowed by Gemini embeddings first
     * when a Gemini key is set and Gemini is not over its limit. If the model cannot answer, the references are matched by name and a note says so.
     */
    const rankFilmingReferencesWithModel = async (
        shot: ShotPrompt,
        previousShot: ShotPrompt | null,
        choice: { provider: TextProviderId; model: string },
    ): Promise<NonNullable<ShotPrompt['contextReferences']>> => {
        const aligned = alignShotToConcept(shot, references);
        const transport: VisionTransport = async (url, init) => {
            const response = await fetch(url, init);
            return { status: response.status, text: () => response.text() };
        };
        const outcome = await rankReferences(
            references.map((ref) => ({ id: ref.id, name: ref.name, type: ref.type, description: ref.description, imageUrl: ref.imageUrl, approval: ref.approval, priority: ref.priority })),
            { description: shot.description, prompt: shot.prompt, characters: aligned.characters || [], environment: aligned.environment, products: aligned.products || [] },
            {
                askModel: (prompt) => askRankingModel(choice.provider, choice.model, readTextProviderKey(choice.provider), prompt, { transport }),
                retrieveCandidates: isGeminiEmbedding2Configured() && !geminiQuotaActive()
                    ? async (_rankShot, candidateRefs) => {
                        const ids = new Set(candidateRefs.map((entry) => entry.id));
                        const result = await suggestGeminiContextForShot({ storyBible, references: references.filter((ref) => ids.has(ref.id)), shotPrompts, shot, previousShot });
                        if (!result.ok) throw new Error(result.error || 'Gemini context search failed.');
                        return result.suggestions.filter((entry) => entry.sourceKind === 'reference').map((entry) => entry.id);
                    }
                    : undefined,
            },
            readRankingConfig(),
        );
        if (outcome.source === 'local-fallback') {
            notify(`Shot ${shot.shot}: the ranking model did not answer (${outcome.fallbackReason || 'no reason given'}), so references were matched by name.`, { tone: 'info' });
        }
        const byId = new Map(references.map((ref) => [ref.id, ref]));
        return outcome.ranked.map((entry) => ({
            id: entry.id,
            name: entry.name,
            purpose: entry.reasons.length ? entry.reasons.join('; ') : `Ranked ${entry.score} of 100 for this shot`,
            imageUrl: byId.get(entry.id)?.imageUrl || undefined,
            sourceKind: 'reference' as const,
            similarityScore: entry.score / 100,
            generatedBy: outcome.source === 'model' ? `${choice.provider}:${choice.model}` : 'name match',
        }));
    };

    /** The key for one vision provider, from the same storage the Settings key cards write to. */
    const readTextProviderKey = (provider: TextProviderId): string => {
        try { return localStorage.getItem(textProviderKeyStorage(provider)) || ''; } catch { return ''; }
    };
    const readVisionProviderKey = (provider: VisionProviderId): string => readTextProviderKey(provider);
    const visionHistoryStorage = {
        read: () => { try { return localStorage.getItem('vision-review-history'); } catch { return null; } },
        write: (value: string) => { try { localStorage.setItem('vision-review-history', value); } catch { /* storage full: the review still runs, it is just not reused */ } },
    };

    /** Judge a saved clip by its own frames with the chosen vision model (APP-502). Null when it does not apply, so the still-picture review runs instead. */
    const tryClipFrameReview = async (
        shot: ShotPrompt,
        references: Array<{ base64: string; mimeType: string; label: string; role: ContinuityImageRole }>,
        shotLabel: string,
    ): Promise<ShotContinuityReview | null> => {
        const effective = resolveVisionReview(visionReviewSelection, visionReviewDefault);
        if (effective.mode !== 'vision') return null;
        const analysis = window.electron?.analysisTools;
        // A clip not yet saved in the project folder has no file to read frames from.
        const relative = projectPath ? relativeClipPath(projectPath, shot.videoUrl, shot.shot) : null;
        if (!projectPath || !relative || !analysis?.extractFrames) return null;
        const root = String(projectPath).replace(/[\\/]+$/, '');
        const transport: VisionTransport = async (url, init) => {
            const response = await fetch(url, init);
            return { status: response.status, text: () => response.text() };
        };
        try {
            const outcome = await reviewFilmedClip({
                filePath: `${root}/${relative}`,
                // The app does not store the real clip length; six seconds is safe for every filming model and frames past the end are skipped.
                durationSec: 6,
                shotDescription: shot.description || shot.prompt || shotLabel,
                references: references
                    .filter((entry) => entry.role !== 'current')
                    .map((entry) => ({ name: entry.label, mimeType: entry.mimeType as VisionReference['mimeType'], base64: entry.base64 })),
                provider: effective.provider,
                model: effective.model,
            }, {
                extractFrames: analysis.extractFrames,
                transport,
                readKey: readVisionProviderKey,
                history: createVisionReviewHistory(visionHistoryStorage),
            });
            return toShotContinuityReview(outcome.verdict, { model: `${effective.provider}:${effective.model} (clip frames${outcome.cached ? ', reused' : ''})` });
        } catch (error) {
            console.warn(`Clip frame review did not run for shot ${shot.shot}; the still picture is reviewed instead.`, error);
            return null;
        }
    };

    const reviewShotFrameVisually = async (shotNumber: number, options?: { candidateUrl?: string; shots?: ShotPrompt[]; clipFrames?: boolean }): Promise<ShotContinuityReview> => {
        const list = options?.shots || shotPrompts;
        const shot = list.find((entry) => entry.shot === shotNumber);
        const frameUrl = options?.candidateUrl || shot?.imageUrl;
        if (!shot || !frameUrl) throw new Error(`Shot ${shotNumber} has no frame to review.`);
        const label = (entry: ShotPrompt) => entry.shotLabel || (Number.isFinite(entry.sceneNumber) ? `${entry.sceneNumber}.${entry.sceneShotNumber ?? entry.shot}` : String(entry.shot));
        const hasFrame = (entry: ShotPrompt) => Boolean(entry.imageUrl) && entry.shot !== shotNumber;
        const previous = previousInScreenOrder(list, shotNumber, { where: hasFrame });
        const next = nextInScreenOrder(list, shotNumber, { where: hasFrame, sameScene: true });
        const aligned = alignShotToConcept(shot, references);
        const sources: Array<{ role: ContinuityImageRole; url: string; label: string }> = [{ role: 'current', url: frameUrl, label: `current frame — shot ${label(shot)}` }];
        if (previous?.imageUrl) sources.push({ role: 'previous', url: previous.imageUrl, label: `previous shot on screen — ${label(previous)}` });
        if (next?.imageUrl) sources.push({ role: 'next', url: next.imageUrl, label: `next shot on screen — ${label(next)}` });
        const establishing = establishingShotOf(list, shotNumber, hasFrame);
        if (establishing?.imageUrl && establishing.shot !== previous?.shot && establishing.shot !== next?.shot) {
            sources.push({ role: 'establishing', url: establishing.imageUrl, label: `establishing wide shot of this scene — ${label(establishing)}: the geography every shot must match` });
        }
        resolveShotReferenceImages(shot, aligned, shot.outfitSelections).slice(0, 6).forEach((item) => {
            sources.push({ role: item.kind === 'environment' ? 'location' : item.kind, url: item.url, label: `${item.kind} reference — ${item.label}` });
        });
        const loaded = (await Promise.all(sources.map(async (source) => {
            try {
                const image = await getBase64FromUrl(source.url);
                return { ...source, base64: image.base64, mimeType: image.mimeType };
            } catch {
                return null;
            }
        }))).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
        if (!loaded.some((entry) => entry.role === 'current')) throw new Error('Could not load the frame for review.');
        if (options?.clipFrames) {
            const clipReview = await tryClipFrameReview(shot, loaded, label(shot));
            if (clipReview) return clipReview;
        }
        const scene = splitScriptIntoSceneBlocks(storyBible.script || '').find((block) => block.sceneNumber === shot.sceneNumber);
        const prompt = buildVisualContinuityPrompt({
            shot: {
                label: label(shot),
                description: shot.description,
                prompt: shot.prompt,
                shotType: shot.shotTypePresetId,
                cameraAngle: shot.cameraAngle,
                cameraYaw: shot.cameraYaw,
                characters: aligned.characters || [],
                environment: aligned.environment,
                props: aligned.products,
                wardrobe: getOutfitLabelsForShot(shot),
                ...cameraNoteForShot(shot),
            },
            previous: previous ? { label: label(previous), description: previous.description, sameScene: previous.sceneNumber === shot.sceneNumber, shotType: previous.shotTypePresetId, characters: previous.characters, ...cameraNoteForShot(previous) } : null,
            next: next ? { label: label(next), description: next.description, sameScene: true, ...cameraNoteForShot(next) } : null,
            sceneText: scene?.text,
            relationships: relationshipLinesForShot(aligned.characters || [], references),
            aspectRatio: referenceAspectRatio,
            images: loaded.map(({ role, label: imageLabel }) => ({ role, label: imageLabel })),
        });
        const { verdict, model } = await reviewShotVisualContinuity(prompt, loaded.map(({ base64, mimeType, label: imageLabel }) => ({ base64, mimeType, label: imageLabel })));
        return toShotContinuityReview(verdict, { comparedShot: previous?.shot, model: `${model} (visual)` });
    };

    /** One new view of a reference from a camera yaw (e.g. 180° = the reverse side of a room), stored with its angles. */
    const generateReferenceAngleForYaw = async (reference: ReferenceItem, yaw: number, note?: string) => {
        if (!reference.imageUrl) throw new Error(`${reference.name} has no base image yet.`);
        const baseImage = await getBase64FromUrl(reference.imageUrl);
        const reverse = Math.abs(yaw) >= 135;
        const prompt = [
            composeReferencePrompt(reference, { includeCamera: false }),
            formatCameraAngleHintFromAngles(yaw, 0),
            reverse
                ? 'reverse angle: the camera has turned around to show the opposite side of the same space — what was behind the camera in the reference'
                : 'the camera has moved around the same space to this new direction',
            note || '',
            reference.type === 'environment'
                ? environmentPeopleClause([reference.description, reference.prompt, note].filter(Boolean).join(' '))
                : 'same character, same outfit',
            'same exact identity, architecture, materials, colours and lighting as the reference',
            stylePrompt,
        ].filter(Boolean).join('. ');
        const images = await editAngleImages(prompt, baseImage, { numOutputs: 1 });
        const url = images[0]?.url;
        if (!url) throw new Error(`No ${yaw}° view came back for ${reference.name}.`);
        const meta: AngleMetadata = {
            id: `angle-${Date.now()}`, url, yaw, pitch: 0,
            label: reverse ? `Reverse (${yaw}°)` : `${yaw}°`,
            description: note?.trim() || undefined,
        };
        // A new view for (nearly) the same angle replaces the old one instead of piling up beside it.
        setReferences((prev) => prev.map((ref) => {
            if (ref.id !== reference.id) return ref;
            const replaced = (ref.multiAngleMeta || []).filter((angle) => typeof angle.yaw === 'number' && Math.abs(angle.pitch ?? 0) <= 25 && yawDistance(angle.yaw, yaw) <= 10);
            const replacedUrls = new Set(replaced.map((angle) => angle.url));
            return {
                ...ref,
                multiAngleUrls: [...(ref.multiAngleUrls || []).filter((entry) => !replacedUrls.has(entry)), url],
                multiAngleMeta: [...(ref.multiAngleMeta || []).filter((angle) => !replaced.includes(angle)), meta],
            };
        }));
        return url;
    };

    const handleRunGeminiContinuityReview = useCallback(async (
        targetShots?: number[],
        options?: { silent?: boolean; nextShots?: ShotPrompt[]; mode?: 'rendered' | 'storyboard' },
    ) => {
        // A chosen vision model can review without a Gemini key; the Gemini check still needs one (as the fallback).
        if (!isGeminiEmbedding2Configured() && resolveVisionReview(visionReviewSelection, visionReviewDefault).mode !== 'vision') {
            throw new Error('Add a Gemini API key in Settings to enable Gemini Continuity Review.');
        }

        const sourceShots = options?.nextShots || shotPrompts;
        const reviewableShots = sourceShots.filter((shot) =>
            (targetShots?.length ? targetShots.includes(shot.shot) : true) && Boolean(shot.videoUrl || shot.imageUrl || shot.startFrameUrl),
        );

        if (reviewableShots.length === 0) {
            return {
                reviewedCount: 0,
                summary: 'No rendered shots available for Gemini Continuity Review.',
                shotReviews: [],
                model: 'gemini-embedding-2-preview',
            };
        }

        setGeminiContinuityReviewRunning(true);
        if (!options?.silent) {
            setIsLoading('Running Gemini Continuity Review...');
        }
        // A review of a whole film is a task of its own in the Activity panel, with its progress and a way to stop it (APP-112).
        let reviewStopped = false;
        const reviewTask = options?.silent ? null : startTask({
            label: 'Gemini Continuity Review',
            kind: 'analysis',
            provider: 'gemini',
            message: 'Starting...',
            progress: 0,
            cancel: () => { reviewStopped = true; },
            cancelLabel: 'Stop review',
            cancelMessage: 'Stopped',
        });

        try {
            // Visual review (looks at the frames); the embedding similarity review is only the fallback.
            let result: Awaited<ReturnType<typeof reviewGeminiContinuityForRenderedShots>>;
            try {
                const shotReviews: Array<{ shot: number; review: ShotContinuityReview }> = [];
                const withFrame = reviewableShots.filter((entry) => entry.imageUrl);
                for (const [position, entry] of withFrame.entries()) {
                    if (reviewStopped) break;
                    reviewTask?.update({ progress: position / withFrame.length, message: `Shot ${position + 1} of ${withFrame.length}` });
                    if (!options?.silent) setIsLoading(`Running Gemini Continuity Review... shot ${position + 1} of ${withFrame.length}`);
                    try {
                        shotReviews.push({ shot: entry.shot, review: await reviewShotFrameVisually(entry.shot, { shots: sourceShots, clipFrames: options?.mode !== 'storyboard' }) });
                    } catch (shotError) {
                        // A key whose quota has run out fails every shot the same way: stop now and say so (APP-109).
                        if (isGeminiQuotaError(shotError)) throw shotError;
                        console.warn(`Visual continuity review failed for shot ${entry.shot}`, shotError);
                    }
                }
                if (shotReviews.length === 0) throw new Error(reviewStopped ? 'The review was stopped.' : 'No frames for the visual review.');
                const drifting = shotReviews.filter((entry) => entry.review.status !== 'aligned').length;
                result = {
                    ok: true,
                    model: shotReviews[0].review.model || 'gemini (visual)',
                    reviewedCount: shotReviews.length,
                    summary: drifting ? `${drifting} of ${shotReviews.length} shot(s) need attention.` : `All ${shotReviews.length} shot(s) cut cleanly.`,
                    shotReviews,
                };
            } catch (visualError) {
                // The embedding review uses the same key, so it would run into the same wall.
                if (isGeminiQuotaError(visualError) || reviewStopped) throw visualError;
                console.warn('Visual continuity review unavailable, using embedding similarity.', visualError);
                try {
                    result = await reviewGeminiContinuityForRenderedShots({
                        storyBible,
                        references,
                        shotPrompts: sourceShots,
                        targetShots,
                        mode: options?.mode,
                    });
                } catch (fallbackError) {
                    throw asQuotaErrorIfExhausted(fallbackError);
                }
            }

            if (!result.ok) {
                throw new Error(result.error || 'Gemini Continuity Review failed.');
            }

            if (!options?.nextShots) {
                setShotPrompts((prev) => applyGeminiContinuityReviewToShots(prev, result.shotReviews, targetShots));
            }

            if (!reviewStopped) reviewTask?.complete(result.summary);
            return result;
        } catch (reviewError) {
            if (!reviewStopped) reviewTask?.fail(reviewError);
            throw reviewError;
        } finally {
            setGeminiContinuityReviewRunning(false);
            if (!options?.silent) {
                setIsLoading(false);
            }
        }
    }, [applyGeminiContinuityReviewToShots, references, setShotPrompts, shotPrompts, storyBible]);

    const handleGenerateShotImage = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot) return false;

        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isGenerating: true, isEditing: false } : s));

        try {
            // The shot before this one on screen (not the next-lower shot number).
            const previousShot = previousInScreenOrder(shotPrompts, shotNumber) || undefined;
            let usePreviousShotContext = shot.usePreviousShotContext;
            let previousShotReason = shot.previousShotContextReason;

            if (previousShot?.imageUrl && usePreviousShotContext === undefined) {
                try {
                    const decision = await shouldUsePreviousShotContext({
                        script: storyBible.script,
                        previousShot: {
                            description: previousShot.description,
                            prompt: previousShot.prompt,
                            environment: previousShot.environment
                        },
                        currentShot: {
                            description: shot.description,
                            prompt: shot.prompt,
                            environment: shot.environment
                        }
                    });
                    usePreviousShotContext = decision.usePreviousShot;
                    previousShotReason = decision.reason;
                    setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                        ...s,
                        usePreviousShotContext,
                        previousShotContextReason: previousShotReason
                    } : s));
                } catch (error) {
                    console.warn('Continuity check failed, skipping previous shot context.', error);
                }
            }

            // A shot is drawn anchored on the picture of the shot before it, and that picture carries the film look it was made with. When this
            // shot's film look differs (its own setting, or the scene sentence), the previous picture would pull the old look into it, so it is
            // not used as a reference for this render, unless the person forced it on (APP-150).
            if (previousShot && shot.usePreviousShotContext !== true && usePreviousShotContext !== false) {
                const filmLookOf = (candidate: ShotPrompt) => buildShotFilmLookPrompt(storyBible.filmLook, candidate.filmLookOverride, candidate);
                if (filmLookOf(previousShot) !== filmLookOf(shot)) {
                    usePreviousShotContext = false;
                    previousShotReason = 'The film look of this shot differs from the shot before it, so the previous picture is not used as a reference (it carries the old look).';
                }
            }

            let geminiContextReferences: NonNullable<ShotPrompt['contextReferences']> = [];
            if (useGeminiContextMemory && isGeminiEmbedding2Configured()) {
                try {
                    const contextResult = await handleSuggestGeminiContextForShot(shotNumber);
                    geminiContextReferences = contextResult.suggestions || [];
                } catch (contextError) {
                    console.warn(`Gemini Context Memory failed for shot ${shotNumber}.`, contextError);
                }
            }

            const effectiveShot = {
                ...shot,
                usePreviousShotContext,
                previousShotContextReason: previousShotReason,
                contextReferences: mergeShotContextReferences(shot.contextReferences, geminiContextReferences),
            };

            const alignedShot = alignShotToConcept(effectiveShot, references);
            const outfitSelectionResult = resolveOutfitSelectionsForShot(shot, alignedShot);
            const outfitSelections = outfitSelectionResult.selections;
            if (outfitSelectionResult.changed) {
                setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                    ...s,
                    outfitSelections
                } : s));
            }
            const autoContextReferences = buildContextReferencesFromConcept(alignedShot, references);

            // What was added by hand, then what the app works out now. Entries the app saved on the shot earlier
            // (a wrong match from before a fix) are not carried over.
            const contextReferences = mergeShotContext(effectiveShot.contextReferences, autoContextReferences);

            // We do NOT update setShotPrompts here to avoid populating the manual list automatically
            const activeRefs: ReferenceItem[] = [];
            const findRefByName = (type: ReferenceItem['type'], name: string) =>
                references.find(r => r.imageUrl && r.type === type && matchesRefName(r.name, name));
            const wardrobeLabels: string[] = [];

            // Match Characters
            alignedShot.characters.forEach(charName => {
                const ref = findRefByName('character', charName);
                if (ref && !activeRefs.some(r => r.id === ref.id)) activeRefs.push(ref);
                if (ref?.outfits?.length) {
                    const selectedOutfitId = outfitSelections?.[ref.id];
                    const selectedOutfit = selectedOutfitId ? ref.outfits.find(outfit => outfit.id === selectedOutfitId) : null;
                    if (selectedOutfit) {
                        const description = selectedOutfit.description ? ` - ${selectedOutfit.description}` : '';
                        wardrobeLabels.push(`${ref.name}: ${selectedOutfit.name}${description}`);
                    }
                }
            });

            // Match Environment
            if (alignedShot.environment) {
                const envRef = findRefByName('environment', alignedShot.environment);
                if (envRef && !activeRefs.some(r => r.id === envRef.id)) activeRefs.push(envRef);
            }

            // Match Products and Props
            if (alignedShot.products) {
                alignedShot.products.forEach(prodName => {
                    const prodRef = findRefByName('product', prodName) || findRefByName('prop', prodName);
                    if (prodRef && !activeRefs.some(r => r.id === prodRef.id)) activeRefs.push(prodRef);
                });
            }

            // Identity references go first so models that take only a few images keep the cast and the location.
            const orderedReferenceUrls = resolveShotReferenceImages(shot, alignedShot, outfitSelections).map((item) => item.url);
            const pushReferenceUrl = (url?: string | null) => {
                if (url && !orderedReferenceUrls.includes(url)) orderedReferenceUrls.push(url);
            };
            const contextPromptBits: string[] = [];

            // A reverse angle (camera turned ≥90° from the previous shot) must not copy the previous
            // frame's camera placement or background — that is what flipped reverse shots across the line.
            const isReverseOfPrevious = Boolean(previousShot && alignedShot.environment
                && previousShot.environment === alignedShot.environment
                && yawDistance(shot.cameraYaw ?? 0, previousShot.cameraYaw ?? 0) >= 90);
            if (isReverseOfPrevious) {
                contextPromptBits.push('Reverse angle: the camera faces the opposite way from the previous shot. Use the location image for this camera direction as the background, keep wardrobe, lighting and where everyone stands in the room, and follow this prompt for who is on the left and right of frame');
            } else if (usePreviousShotContext && previousShot?.imageUrl) {
                pushReferenceUrl(previousShot.imageUrl);
                contextPromptBits.push('Maintain continuity with the previous shot: match lighting, time of day, and camera placement.');
            }
            // Close shots need the scene's geography: who kneels where, where the crowd stands.
            const establishingForRender = establishingShotOf(shotPrompts, shotNumber, (entry) => Boolean(entry.imageUrl));
            if (establishingForRender?.imageUrl && establishingForRender.shot !== previousShot?.shot) {
                pushReferenceUrl(establishingForRender.imageUrl);
                contextPromptBits.push('One reference image is the establishing wide shot of this scene: keep where everyone stands, sits or kneels, their postures, the crowd and the light consistent with it, but frame this shot as described');
            }
            const shotEnvironmentRef = alignedShot.environment
                ? references.find((r) => r.type === 'environment' && r.imageUrl && matchesRefName(r.name, alignedShot.environment || ''))
                : undefined;
            // Image models follow the text over the image: say what the turned view shows.
            const locationViewText = shotEnvironmentRef ? describeLocationView(shotEnvironmentRef.name, pickReferenceAngleForYaw(shotEnvironmentRef, shot.cameraYaw)) : '';
            if (locationViewText) contextPromptBits.push(locationViewText);

            const tagBuckets: Record<string, string[]> = {
                lighting: [],
                wardrobe: [],
                props: [],
                other: [],
            };
            if (wardrobeLabels.length > 0) {
                tagBuckets.wardrobe.push(...wardrobeLabels);
            }

            const formatContextLabel = (ref: { name: string; purpose: string }) => {
                const name = ref.name?.trim() || 'Reference';
                const purpose = ref.purpose?.trim();
                return purpose ? `${name} - ${purpose}` : name;
            };

            for (const ref of contextReferences) {
                const tag = ref.tag || 'other';
                if (!tagBuckets[tag]) tagBuckets.other = tagBuckets.other || [];
                tagBuckets[tag]?.push(formatContextLabel(ref));
                // The shot's own location always comes in as the view for its camera yaw, never its default view again.
                const isShotEnvironment = shotEnvironmentRef && (matchesRefName(shotEnvironmentRef.name, ref.name || '') || ref.imageUrl === shotEnvironmentRef.imageUrl);
                if (isShotEnvironment) {
                    pushReferenceUrl(pickReferenceImageForYaw(shotEnvironmentRef, shot.cameraYaw));
                } else if (ref.imageUrl) {
                    pushReferenceUrl(ref.imageUrl);
                } else if (ref.name) {
                    pushReferenceUrl(references.find(r => r.imageUrl && matchesRefName(r.name, ref.name))?.imageUrl);
                }
            }
            const contextImages = (await Promise.all(orderedReferenceUrls.map(async (url) => {
                try {
                    return await getBase64FromUrl(url);
                } catch {
                    return null;
                }
            }))).filter(Boolean) as { base64: string; mimeType: string }[];

            const tagOrder: Array<'lighting' | 'wardrobe' | 'props' | 'other'> = ['lighting', 'wardrobe', 'props', 'other'];
            const tagLabels: Record<'lighting' | 'wardrobe' | 'props' | 'other', string> = {
                lighting: 'Lighting references',
                wardrobe: 'Wardrobe references',
                props: 'Props references',
                other: 'Additional references',
            };
            for (const tag of tagOrder) {
                const items = tagBuckets[tag];
                if (items && items.length > 0) {
                    contextPromptBits.push(`${tagLabels[tag]}: ${items.join('; ')}.`);
                }
            }

            // What each character in frame must never do or look like, for the characters whose notes are switched on (APP-205).
            contextPromptBits.push(...characterRuleLinesForShot(alignedShot.characters || [], references));

            // What this shot's picture must not show, from the shot's own Leave out (APP-248).
            const shotLeaveOut = leaveOutLine(shot.leaveOut);
            if (shotLeaveOut) contextPromptBits.push(shotLeaveOut);

            let poseData: { base64: string; mimeType: string } | undefined;
            if (shot.openPoseReferenceUrl) {
                poseData = await getBase64FromUrl(shot.openPoseReferenceUrl);
                contextPromptBits.push('Match the pose from the provided OpenPose map for body position and limb angles.');
            }

            let sketchData: { base64: string; mimeType: string } | undefined;
            if (shot.sketchUrl) {
                const res = await fetch(shot.sketchUrl);
                const blob = await res.blob();
                const base64 = await fileToBase64(new File([blob], 'sketch.png', { type: 'image/png' }));
                sketchData = { base64, mimeType: 'image/png' };
            }

            // A painted or illustrated project has no camera body; the lens preset keeps only its framing words (see stripPhotoWording).
            const { cameraPreset, lensPreset, shotTypePrompt, lightingPrompt, cameraLensPrompt } = shotLookWords(shot, { omitCameraBody: Boolean(styleLock) });
            const effectiveAspectRatio = lensPreset?.aspectRatioOverride || referenceAspectRatio;
            const modelAspectRatio = resolveModelAspectRatio(effectiveAspectRatio);
            const aspectRatioHint = buildAspectRatioPromptHint(effectiveAspectRatio, lensPreset?.aspectRatioHint);
            const shotYaw = shot.cameraYaw ?? 0;
            const shotPitch = shot.cameraPitch ?? 0;
            const angleHint = (shotYaw !== 0 || shotPitch !== 0)
                ? formatCameraAngleHintFromAngles(shotYaw, shotPitch)
                : '';
            const resolvedLighting = resolveLightingPresetId(shot.lightingPresetId) || shot.lightingPresetId;
            const directorAngleHint = shot.cameraAngle ? `camera angle: ${shot.cameraAngle}` : '';
            const visualTriggerHint = shot.visualTriggers && shot.visualTriggers.length > 0
                ? `visual triggers: ${shot.visualTriggers.join(', ')}`
                : '';
            // A title or chapter card is painted as an empty background; the app draws its words afterwards.
            const basePrompt = framePromptForShot(shot, shot.continuityRefinedPrompt?.trim() || shot.prompt || shot.description || '');
            const modelToUse = referenceImageModel === 'gemini-pro' ? 'gemini-3-pro-image-preview' : 'gemini-3.1-flash-image-preview';
            // The style frame takes the second slot: the first identity image stays first (several models
            // rework or weight it most), and models with only a few slots still receive the frame.
            const styleFrame = styleFrameUrl
                && !orderedReferenceUrls.includes(styleFrameUrl)
                && !isLocalImageModel(referenceImageModel)
                && !STORYBOARD_FIRST_IMAGE_IS_BASE.has(referenceImageModel)
                ? await loadStyleFrame()
                : null;
            const referenceImages = styleFrame ? [...contextImages.slice(0, 1), styleFrame, ...contextImages.slice(1)] : contextImages;
            const compositionData = poseData || sketchData;
            const supplementalReferences = poseData && sketchData
                ? [sketchData, ...referenceImages]
                : referenceImages;
            const qwenInputs = compositionData ? [compositionData, ...supplementalReferences] : supplementalReferences;
            const gptInputs = compositionData ? [compositionData, ...supplementalReferences] : supplementalReferences;
            const loraOptions = referenceLoraUrl.trim()
                ? { loraUrl: referenceLoraUrl.trim(), loraScale: Number.isFinite(referenceLoraScale) ? referenceLoraScale : 0.75 }
                : undefined;
            const currentWardrobeLabels = getOutfitLabelsForShot({ ...alignedShot, outfitSelections });
            const previousWardrobeLabels = previousShot ? getOutfitLabelsForShot(previousShot) : [];
            const shouldAutoRefineStoryboardContinuity = useStoryboardContinuityAutoRefine
                && useGeminiContextMemory
                && isGeminiEmbedding2Configured();

            // Composition, weather and a typed focal length or f-stop (Release 2): the words the cinematic library adds for this shot.
            const knowledgePromptBits = shotKnowledgePrompt(shot);
            const buildStoryboardPrompt = (promptCore: string) => [
                stylePromptForShot(shot),
                promptCore,
                shotTypePrompt,
                lightingPrompt,
                ...knowledgePromptBits,
                directorAngleHint,
                cameraLensPrompt,
                aspectRatioHint,
                angleHint,
                visualTriggerHint,
                ...contextPromptBits,
            ].filter(Boolean).join('. ');
            const originalStoryboardPrompt = buildStoryboardPrompt(shot.prompt || shot.description || '');

            const renderStoryboardAttempt = async (rawPrompt: string) => {
                const activeReferenceModel = referenceImageModel === 'auto'
                    ? pickImageModel({ prompt: rawPrompt, hasReferences: gptInputs.length > 0 }, REFERENCE_MODEL_OPTIONS.map((option) => option.id).filter((id) => id !== 'auto'), 'seedream-v5-pro-fal', (id, task) => isModelTaskSupported(id, task, 'auto-routing')).model
                    : referenceImageModel;
                if (referenceImageModel === 'auto') console.info(`Auto model: ${activeReferenceModel}`);
                const ownEndpoint = activeReferenceModel.startsWith(CUSTOM_ENDPOINT_PREFIX);
                const sendsStyleFrame = Boolean(styleFrame) && !STORYBOARD_TEXT_ONLY_MODELS.has(activeReferenceModel) && !isHiggsfieldImageModel(activeReferenceModel)
                    && (!ownEndpoint || gptInputs.slice(0, endpointReferenceLimit(activeReferenceModel)).includes(styleFrame!));
                const fullPrompt = adaptPromptForModel(activeReferenceModel, rawPrompt, { kind: 'image', aspectRatio: effectiveAspectRatio, hasReferences: supplementalReferences.length > 0, styleLock, negatives: worldLook.never, styleAnchor: sendsStyleFrame });
                const seedreamInputs = compositionData ? [compositionData, ...supplementalReferences] : supplementalReferences;
                const seedreamPrompt = compositionData
                    ? `${fullPrompt}\n\nUse the first input image as a strict composition reference${poseData ? ' (OpenPose pose map)' : ''}. Use remaining images as style/character/environment references.`
                    : supplementalReferences.length
                        ? `${fullPrompt}\n\nUse the input images as style/character/environment references.`
                        : fullPrompt;
                const qwenCompositionHint = compositionData
                    ? `Use the first input image as a strict composition reference${poseData ? ' (OpenPose pose map)' : ''}. `
                    : '';
                const wanInputs = qwenInputs.slice(0, 4);
                const wanPrompt = wanInputs.length
                    ? `${fullPrompt}\n\n${qwenCompositionHint}Use the input images as references for composition, identity, wardrobe, and environment continuity.`
                    : fullPrompt;
                const qwenPrompt = qwenInputs.length
                    ? `${fullPrompt}\n\n${qwenCompositionHint}Use the input images as context references.`
                    : fullPrompt;
                const fireRedPrompt = qwenInputs.length
                    ? `${fullPrompt}\n\n${qwenCompositionHint}Use the input images as references and preserve character identity, wardrobe, environment, and scene continuity.`
                    : fullPrompt;
                const qwen2512Prompt = qwenInputs.length
                    ? `${fullPrompt}\n\n${qwenCompositionHint}Use the input image as a reference.`
                    : fullPrompt;
                const gptImage2Prompt = qwenInputs.length
                    ? `${fullPrompt}\n\n${qwenCompositionHint}Use the input images as references for composition, identity, wardrobe, environment, and scene continuity.`
                    : fullPrompt;

                let imageMedia: MediaItem;
                if (ownEndpoint) {
                    const sendsPictures = endpointReferenceLimit(activeReferenceModel) > 0 && gptInputs.length > 0;
                    imageMedia = await generateWithEndpoint(activeReferenceModel, 'image', endpointImageInput(activeReferenceModel, { prompt: sendsPictures ? gptImage2Prompt : fullPrompt, aspectRatio: modelAspectRatio, references: gptInputs }));
                } else if (activeReferenceModel === 'veo-studio-image') {
                    imageMedia = await generateVeoStudioImage({ prompt: [gptImage2Prompt, storyboardFrameInstruction(shot.description || '')].filter(Boolean).join('\n\n'), aspectRatio: modelAspectRatio, images: gptInputs });
                } else if (activeReferenceModel === 'midjourney') {
                    // Characters become the omni reference, environments/products image prompts, the moodboard a style ref.
                    const mjRefs: MidjourneyReference[] = [];
                    activeRefs.forEach((ref) => {
                        if (!ref.imageUrl) return;
                        mjRefs.push({ url: ref.imageUrl, name: `${ref.name}.png`, role: ref.type === 'character' ? 'character' : 'image' });
                    });
                    mjRefs.push(...midjourneyStyleRefs());
                    if (compositionData) mjRefs.unshift({ url: `data:${compositionData.mimeType};base64,${compositionData.base64}`, name: 'composition.png', role: 'image' });
                    const images = await generateImagesWithMidjourney(fullPrompt, { aspectRatio: effectiveAspectRatio, references: mjRefs, folderPath: projectPath, styleWeight: storyBible.styleWeight, defaultParams: storyBible.midjourneyParams });
                    if (!images.length) throw new Error('Midjourney returned no images.');
                    imageMedia = images[0];
                } else if (activeReferenceModel === 'qwen-2512') {
                    const baseImage = qwenInputs[0];
                    imageMedia = await generateImageWithQwenImage(qwen2512Prompt, modelAspectRatio, baseImage);
                } else if (activeReferenceModel === 'qwen-max-fal-t2i') {
                    imageMedia = await generateImageWithFalQwenImageMax(fullPrompt, { aspectRatio: modelAspectRatio });
                } else if (activeReferenceModel === 'seedream-v5-lite-fal') {
                    imageMedia = await generateImageWithFalSeedreamV5Lite(fullPrompt, { aspectRatio: modelAspectRatio });
                } else if (activeReferenceModel === 'seedream-v5-pro-fal') {
                    imageMedia = await generateImageWithFalSeedreamV5Pro(fullPrompt, { aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
                } else if (activeReferenceModel === 'seedream-v5-pro-fal-edit') {
                    if (gptInputs.length === 0) {
                        imageMedia = await generateImageWithFalSeedreamV5Pro(fullPrompt, { aspectRatio: modelAspectRatio, resolution: imageSize === '1K' ? '1K' : '2K', outputFormat: 'png' });
                    } else {
                        const edited = await editImageWithFalSeedreamV5Pro(gptImage2Prompt, gptInputs.slice(0, 10), { aspectRatio: modelAspectRatio, numOutputs: 1, outputFormat: 'png' });
                        if (!edited.length) {
                            throw new Error('FAL Seedream 5.0 Pro Edit returned no images.');
                        }
                        imageMedia = edited[0];
                    }
                } else if (isHiggsfieldImageModel(activeReferenceModel)) {
                    imageMedia = await generateImageWithHiggsfield(activeReferenceModel, fullPrompt, { aspectRatio: effectiveAspectRatio });
                } else if (activeReferenceModel === 'krea-2-large-fal' || activeReferenceModel === 'krea-2-turbo-fal') {
                    const kreaAspect = modelAspectRatio === '3:4' ? '4:5' : modelAspectRatio;
                    imageMedia = await generateImageWithFalKrea2(fullPrompt, {
                        variant: activeReferenceModel === 'krea-2-large-fal' ? 'large' : 'turbo',
                        aspectRatio: kreaAspect,
                        styleReferences: activeReferenceModel === 'krea-2-large-fal' && gptInputs.length > 0 ? gptInputs.slice(0, 3) : undefined,
                    });
                } else if (activeReferenceModel === 'ideogram-v4-fal') {
                    imageMedia = await generateImageWithFalIdeogramV4(fullPrompt, { aspectRatio: modelAspectRatio, renderingSpeed: imageSize === '1K' ? 'TURBO' : 'QUALITY' });
                } else if (activeReferenceModel === 'krea-3-fal' || (activeReferenceModel === 'krea-3-fal-edit' && gptInputs.length === 0)) {
                    imageMedia = await generateImageWithFalKrea3(fullPrompt, { aspectRatio: modelAspectRatio, variant: imageSize === '1K' ? 'jam' : 'berry' });
                } else if (activeReferenceModel === 'krea-3-fal-edit') {
                    imageMedia = (await editImageWithFalKrea3(gptImage2Prompt, gptInputs.slice(0, 8), { aspectRatio: modelAspectRatio, variant: imageSize === '1K' ? 'jam' : 'berry' }))[0];
                } else if (activeReferenceModel === 'flux-3-fal' || (activeReferenceModel === 'flux-3-fal-edit' && gptInputs.length === 0)) {
                    imageMedia = await generateImageWithFalFlux3(fullPrompt, toFlux3Options(effectiveAspectRatio, imageSize));
                } else if (activeReferenceModel === 'flux-3-fal-edit') {
                    imageMedia = (await editImageWithFalFlux3(gptImage2Prompt, gptInputs.slice(0, 10), toFlux3Options(effectiveAspectRatio, imageSize)))[0];
                } else if (isMultiAngleModel) {
                    if (qwenInputs.length === 0) {
                        throw new Error('Qwen Multi-Angle requires at least one reference or sketch image for storyboards.');
                    }
                    const falInputs = qwenInputs.slice(0, 4);
                    const images = await editMultiAngleImages(
                        qwenPrompt,
                        useFalMultiAngle ? falInputs : falInputs[0],
                        { numOutputs: 1 }
                    );
                    imageMedia = images[0];
                } else if (activeReferenceModel === 'qwen-2511') {
                    if (qwenInputs.length === 0) {
                        throw new Error('Qwen 2511 requires at least one reference or sketch image for storyboards.');
                    }
                    const [baseImage, ...extraImages] = qwenInputs;
                    imageMedia = await editImageWithQwen(qwenPrompt, baseImage, {
                        aspectRatio: modelAspectRatio,
                        extraImages,
                    });
                } else if (activeReferenceModel === 'gpt-image-2-fal') {
                    imageMedia = await generateImageWithFalGptImage2(fullPrompt, {
                        aspectRatio: modelAspectRatio,
                        numOutputs: 1,
                        quality: 'high',
                        outputFormat: 'png',
                    });
                } else if (activeReferenceModel === 'gpt-image-2-fal-edit') {
                    if (gptInputs.length === 0) {
                        throw new Error('GPT Image 2 needs at least one reference, sketch, pose, or previous-shot image for storyboard generation.');
                    }
                    const edited = await editImageWithFalGptImage2(gptImage2Prompt, gptInputs.slice(0, 4), {
                        aspectRatio: modelAspectRatio,
                        numOutputs: 1,
                        quality: 'high',
                        outputFormat: 'png',
                    });
                    if (!edited.length) {
                        throw new Error('FAL GPT Image 2 returned no storyboard images.');
                    }
                    imageMedia = edited[0];
                } else if (activeReferenceModel === 'gpt-image-1-5') {
                    imageMedia = await generateImageWithGptImage15(fullPrompt, modelAspectRatio, gptInputs);
                } else if (activeReferenceModel === 'grok-image') {
                    imageMedia = await generateImageWithGrok(fullPrompt);
                } else if (activeReferenceModel === 'grok-image-fal') {
                    imageMedia = await generateImageWithFalGrokImagine(fullPrompt, { aspectRatio: modelAspectRatio });
                } else if (activeReferenceModel === 'wan-v27-image-pro-replicate') {
                    imageMedia = await generateImageWithWan27ImagePro(
                        fullPrompt,
                        modelAspectRatio,
                        imageSize,
                        qwenInputs.length > 0 ? qwenInputs.slice(0, 9) : undefined
                    );
                } else if (activeReferenceModel === 'wan-v27-pro-fal') {
                    if (wanInputs.length > 0) {
                        const edited = await editImageWithFalWanV27Pro(wanPrompt, wanInputs, {
                            aspectRatio: modelAspectRatio,
                            numOutputs: 1,
                        });
                        if (!edited.length) {
                            throw new Error('FAL WAN 2.7 Pro Edit returned no images.');
                        }
                        imageMedia = edited[0];
                    } else {
                        imageMedia = await generateImageWithFalWanV27Pro(fullPrompt, { aspectRatio: modelAspectRatio });
                    }
                } else if (activeReferenceModel === 'nano-banana-2-fal' || activeReferenceModel === 'nano-banana-21-fal') {
                    const version = activeReferenceModel === 'nano-banana-21-fal' ? '2.1' : '2';
                    const falInputs = compositionData ? [compositionData, ...supplementalReferences] : supplementalReferences;
                    if (falInputs.length > 0) {
                        const edited = await editImageWithFalNanoBanana2(fullPrompt, falInputs, {
                            aspectRatio: modelAspectRatio,
                            resolution: imageSize,
                            numOutputs: 1,
                            version,
                        });
                        if (!edited.length) {
                            throw new Error(`FAL Nano Banana ${version} Edit returned no images.`);
                        }
                        imageMedia = edited[0];
                    } else {
                        imageMedia = await generateImageWithFalNanoBanana2(fullPrompt, {
                            aspectRatio: modelAspectRatio,
                            resolution: imageSize,
                            version,
                        });
                    }
                } else if (activeReferenceModel === 'qwen-21-fal') {
                    // Sketch/pose first, then the shot's concept refs.
                    imageMedia = await renderQwenImage21(gptImage2Prompt, gptInputs, modelAspectRatio);
                } else if (activeReferenceModel === 'machgen-flux2-dev' || activeReferenceModel === 'machgen-hidream-o1') {
                    imageMedia = await renderMachgenImage(activeReferenceModel, activeReferenceModel === 'machgen-flux2-dev' ? gptImage2Prompt : fullPrompt, gptInputs, modelAspectRatio);
                } else if (isLocalImageModel(activeReferenceModel)) {
                    // Draw Things' HTTP API takes one start image: the sketch/pose, or — when an edit model
                    // (Kontext, Klein, Qwen Edit) is loaded and the shot has no sketch — its first concept ref.
                    // ComfyUI edit models get the sketch plus every concept ref.
                    let localInputs = compositionData ? [compositionData, ...supplementalReferences] : supplementalReferences;
                    let asReference = false;
                    if (activeReferenceModel === 'draw-things') {
                        const loaded = compositionData ? undefined : (await probeDrawThings()).model;
                        asReference = !compositionData && supplementalReferences.length > 0 && isDrawThingsEditModel(loaded);
                        localInputs = compositionData ? [compositionData] : asReference ? supplementalReferences.slice(0, 1) : [];
                    }
                    imageMedia = await generateWithLocalImageModel(activeReferenceModel, asReference ? gptImage2Prompt : fullPrompt, modelAspectRatio, localInputs, { asReference });
                } else if (activeReferenceModel === 'firered') {
                    if (qwenInputs.length === 0) {
                        throw new Error('FireRed Edit requires at least one reference, sketch, pose, or previous-shot image for storyboards.');
                    }
                    imageMedia = await editImageWithFireRed(fireRedPrompt, qwenInputs, { aspectRatio: modelAspectRatio });
                } else if (activeReferenceModel === 'z-image') {
                    imageMedia = await generateImageWithZImage(fullPrompt, modelAspectRatio, loraOptions);
                } else if (activeReferenceModel === 'flux-2-klein') {
                    const baseImage = supplementalReferences[0];
                    imageMedia = await generateImageWithFluxKlein(fullPrompt, modelAspectRatio, baseImage, loraOptions);
                } else if (activeReferenceModel === 'flux-2-turbo') {
                    const baseImage = supplementalReferences[0];
                    imageMedia = await generateImageWithFlux2Turbo(fullPrompt, modelAspectRatio, baseImage, loraOptions);
                } else if (activeReferenceModel === 'seedream') {
                    if (seedreamInputs.length > 0) {
                        imageMedia = await generateImageWithSeedreamReferences(
                            seedreamPrompt,
                            seedreamInputs,
                            modelAspectRatio,
                            seedreamSize
                        );
                    } else {
                        imageMedia = await generateImageWithSeedream(
                            fullPrompt,
                            modelAspectRatio,
                            seedreamSize
                        );
                    }
                } else if (ADDED_IMAGE_MODELS.has(activeReferenceModel)) {
                    imageMedia = await renderAddedImageModel(activeReferenceModel, ADDED_IMAGE_MODELS_WITH_REFERENCES.has(activeReferenceModel) ? gptImage2Prompt : fullPrompt, gptInputs, modelAspectRatio, loraOptions);
                } else {
                    imageMedia = await generateImageWithReferences(
                        fullPrompt,
                        supplementalReferences,
                        compositionData,
                        activeReferenceModel === 'nano-21' ? GEMINI_NANO_BANANA_21_IMAGE_MODEL : modelToUse,
                        { aspectRatio: modelAspectRatio, imageSize: imageSize }
                    );
                }

                return {
                    promptText: fullPrompt,
                    image: await applyCinemascopeCrop(imageMedia, effectiveAspectRatio),
                };
            };

            const reviewStoryboardAttempt = async (candidateUrl: string, candidatePrompt: string) => {
                if (!shouldAutoRefineStoryboardContinuity) return null;
                try {
                    const nextShots = shotPrompts.map((entry) => (
                        entry.shot === shotNumber
                            ? {
                                ...entry,
                                ...alignedShot,
                                outfitSelections,
                                contextReferences,
                                usePreviousShotContext,
                                previousShotContextReason: previousShotReason,
                                prompt: candidatePrompt,
                                continuityRefinedPrompt: candidatePrompt !== (shot.prompt || shot.description || '') ? candidatePrompt : undefined,
                                imageUrl: candidateUrl,
                            }
                            : entry
                    ));
                    const result = await handleRunGeminiContinuityReview([shotNumber], {
                        silent: true,
                        nextShots,
                        mode: 'storyboard',
                    });
                    return result.shotReviews?.[0]?.review || null;
                } catch (reviewError) {
                    console.warn(`Storyboard continuity review failed for shot ${shotNumber}.`, reviewError);
                    return null;
                }
            };

            const attemptResults: Array<{
                promptText: string;
                image: MediaItem;
                review: ShotContinuityReview | null;
                refinementSummary?: string;
            }> = [];

            let promptText = shot.continuityRefinedPrompt?.trim() || buildStoryboardPrompt(basePrompt);
            let bestAttemptIndex = -1;
            const totalAttempts = shouldAutoRefineStoryboardContinuity ? STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS : 1;

            for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
                // A refine pass is another paid render: it is held to the same spending limits as the first one (the batch counted that one).
                if (attempt > 1) {
                    const gate = checkSpend({ provider: referenceImageModel });
                    if (!gate.ok) {
                        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, analysisNotes: [...(s.analysisNotes || []).filter((note) => !note.startsWith('Refinement stopped')), `Refinement stopped after ${attempt - 1} render${attempt === 2 ? '' : 's'}: ${gate.reason || 'the spending limit was reached.'} The best render so far is kept.`] } : s));
                        break;
                    }
                    recordSpend({ provider: referenceImageModel });
                }
                const rendered = await renderStoryboardAttempt(promptText);
                const review = await reviewStoryboardAttempt(rendered.image.url, rendered.promptText);
                attemptResults.push({ ...rendered, review });

                const currentIndex = attemptResults.length - 1;
                const currentScore = review?.score ?? -1;
                const bestScore = bestAttemptIndex >= 0 ? (attemptResults[bestAttemptIndex].review?.score ?? -1) : -1;
                if (bestAttemptIndex === -1 || currentScore >= bestScore) {
                    bestAttemptIndex = currentIndex;
                }

                if (!shouldAutoRefineStoryboardContinuity || !review || review.status === 'aligned' || attempt >= totalAttempts) {
                    break;
                }

                // The review wants the reverse side of the location (180° rule): make sure that view
                // exists, point the shot at it and re-render once this render has finished.
                if (review.reverseAngle && alignedShot.environment && shot.cameraYaw !== review.reverseAngle.yaw) {
                    const environmentRef = references.find((ref) => ref.type === 'environment' && matchesRefName(ref.name, alignedShot.environment || ''));
                    if (environmentRef?.imageUrl) {
                        const yaw = review.reverseAngle.yaw;
                        try {
                            const hasView = (environmentRef.multiAngleMeta || []).some((angle) => angle.url && typeof angle.yaw === 'number' && yawDistance(angle.yaw, yaw) <= 45);
                            if (!hasView) await generateReferenceAngleForYaw(environmentRef, yaw, review.reverseAngle.reason);
                            setShotPrompts((prev) => prev.map((entry) => (entry.shot === shotNumber ? { ...entry, cameraYaw: yaw } : entry)));
                            pendingReverseRendersRef.current.add(shotNumber);
                            attemptResults[currentIndex].refinementSummary = `Reverse angle (${yaw}°) of ${environmentRef.name}${hasView ? '' : ' generated'}; re-rendering.`;
                            break;
                        } catch (angleError) {
                            console.warn(`Reverse angle for shot ${shotNumber} failed.`, angleError);
                        }
                    }
                }

                try {
                    const refinement = await refineStoryboardPromptForContinuity({
                        script: storyBible.script,
                        projectTitle: storyBible.title,
                        projectStyle: storyBible.selectedStyle,
                        currentPrompt: rendered.promptText,
                        shot: {
                            shot: alignedShot.shot,
                            description: alignedShot.description,
                            prompt: shot.prompt,
                            environment: alignedShot.environment,
                            characters: alignedShot.characters,
                            products: alignedShot.products,
                            wardrobe: currentWardrobeLabels,
                            contextReferences: contextReferences.map((ref) => ({
                                name: ref.name,
                                purpose: ref.purpose,
                                tag: ref.tag,
                            })),
                            usePreviousShotContext,
                        },
                        previousShot: previousShot
                            ? {
                                shot: previousShot.shot,
                                description: previousShot.description,
                                prompt: previousShot.prompt,
                                environment: previousShot.environment,
                                characters: previousShot.characters,
                                wardrobe: previousWardrobeLabels,
                            }
                            : null,
                        review,
                    });

                    attemptResults[currentIndex].refinementSummary = refinement.summary;
                    const nextPrompt = refinement.refinedPrompt?.trim();
                    if (!refinement.shouldRetry || !nextPrompt || nextPrompt === rendered.promptText.trim()) {
                        break;
                    }
                    promptText = nextPrompt;
                } catch (refinementError) {
                    console.warn(`Continuity auto-refine failed for shot ${shotNumber}.`, refinementError);
                    break;
                }
            }

            const bestAttempt = attemptResults[Math.max(0, bestAttemptIndex)];
            const attemptedUrls = attemptResults.map((entry) => entry.image.url);
            // A card plate often comes back with a title the model made up: a second pass takes the writing out.
            let plateImage = bestAttempt.image;
            if (usesAppTextCard(shot)) {
                try {
                    pushUiStatus(`Shot ${formatShotLabel(shot)}: taking any writing out of the card background…`);
                    plateImage = await generateReferenceImage(CARD_PLATE_CLEAN_PROMPT, effectiveAspectRatio, bestAttempt.image.url, referenceImageModel);
                    attemptedUrls.push(plateImage.url);
                } catch (cleanError) {
                    console.warn(`Taking the writing out of the card plate of shot ${shotNumber} failed; the first picture is kept.`, cleanError);
                    plateImage = bestAttempt.image;
                }
            }
            const refinementSummary = bestAttempt.review
                ? `Continuity Auto-Refine: ${bestAttempt.review.status} ${bestAttempt.review.score}% after ${attemptResults.length} pass${attemptResults.length === 1 ? '' : 'es'}. ${bestAttempt.refinementSummary || bestAttempt.review.summary}`
                : attemptResults.length > 1
                    ? `Continuity Auto-Refine: completed ${attemptResults.length} passes without a review score.`
                    : '';

            setShotPrompts(prev => prev.map(s => {
                if (s.shot !== shotNumber) return s;
                const nextVersions = buildVersionList(s.imageVersions, s.imageUrl);
                attemptedUrls.forEach((url) => {
                    if (!nextVersions.includes(url)) {
                        nextVersions.push(url);
                    }
                });
                const nextPrompt = bestAttempt.promptText !== originalStoryboardPrompt
                    ? bestAttempt.promptText
                    : undefined;
                const nextNotes = bestAttempt.review
                    ? upsertGeminiContinuityReviewNote(
                        s.analysisNotes,
                        `Gemini Continuity Review (${bestAttempt.review.model || 'gemini'}): ${bestAttempt.review.summary}`,
                    )
                    : (s.analysisNotes || []).filter((entry) => !entry.startsWith('Gemini Continuity Review'));
                return {
                    ...s,
                    imageUrl: plateImage.url,
                    imageVersions: nextVersions,
                    selectedVersionIndex: nextVersions.indexOf(plateImage.url),
                    generatedBy: referenceModelLabel,
                    isGenerating: false,
                    contextReferences,
                    cardPlate: usesAppTextCard(shot),
                    continuityRefinedPrompt: nextPrompt,
                    continuityRefinementSummary: refinementSummary || undefined,
                    continuityRefinementPasses: attemptResults.length,
                    continuityReview: bestAttempt.review || undefined,
                    analysisNotes: refinementSummary
                        ? upsertContinuityAutoRefineNote(nextNotes, refinementSummary)
                        : nextNotes,
                };
            }));

            if (attemptResults.length > 1) {
                if (bestAttempt.review) {
                    pushUiStatus(`Shot ${formatShotLabel(shot)} auto-refined to ${bestAttempt.review.score}% continuity after ${attemptResults.length} passes.`);
                } else {
                    pushUiStatus(`Shot ${formatShotLabel(shot)} ran ${attemptResults.length} continuity refinement passes.`);
                }
            }
            return true;
        } catch (e) {
            console.error(e);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isGenerating: false } : s));
            const msg = e instanceof Error ? e.message : String(e);
            if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
                handleError(e);
            } else if (msg.includes('Qwen 2511') || msg.includes('Qwen Multi-Angle') || msg.includes('Qwen Image Max') || msg.includes('FireRed')) {
                setError(msg);
            } else {
                setError(`Failed to generate shot: ${msg}. Try removing complex references or sketching simpler composition.`);
            }
            return false;
        }
    };

    const handleRegenerateShotAngle = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot?.imageUrl) {
            setError('Generate or upload a storyboard frame before adjusting the angle.');
            return;
        }
        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isAngleGenerating: true } : s));
        try {
            const baseImage = await getBase64FromUrl(shot.imageUrl);
            const { cameraPreset, lensPreset, cameraLensPrompt } = shotLookWords(shot);
            const effectiveAspectRatio = lensPreset?.aspectRatioOverride || referenceAspectRatio;
            const aspectRatioHint = buildAspectRatioPromptHint(effectiveAspectRatio, lensPreset?.aspectRatioHint);
            const yaw = shot.cameraYaw ?? 0;
            const pitch = shot.cameraPitch ?? 0;
            const angleHint = formatCameraAngleHintFromAngles(yaw, pitch);
            const keepEverything = shot.angleKeepEverything ?? true;
            const preservationHint = keepEverything
                ? 'Use the input image as the base. Preserve subject identity, wardrobe, lighting, background, and props. Only change the camera angle and framing.'
                : 'Use the input image as the base. Match the new camera angle while keeping the main subject recognizable. You may adapt background and framing as needed.';
            const anglePrompt = [
                stylePromptForShot(shot),
                shot.prompt,
                cameraLensPrompt,
                aspectRatioHint,
                angleHint,
                preservationHint
            ].filter(Boolean).join('. ');

            const images = await editImageWithFalQwenMultiAngle(anglePrompt, baseImage, { numOutputs: 1 });
            const updated = await applyCinemascopeCrop(images[0], effectiveAspectRatio);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                ...s,
                ...applyShotVersion(s, updated.url, referenceModelLabel),
                isAngleGenerating: false
            } : s));
        } catch (e) {
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isAngleGenerating: false } : s));
            handleError(e);
        }
    };

    const handleGenerateAllShotImages = async (shots?: ShotPrompt[]) => {
        const sourceShots = shots ?? shotPrompts;
        if (sourceShots.length === 0) {
            const message = 'No shots match the selected director persona.';
            setError(message);
            return { generatedCount: 0, error: message };
        }
        const shotsToGenerate = sourceShots.filter(s => !s.imageUrl && !s.isGenerating);
        if (shotsToGenerate.length === 0) {
            const message = "No pending shots to generate.";
            setError(message);
            return { generatedCount: 0, error: message };
        }

        // Cards show their own spinners; no hub-wide overlay, so the rest of the app stays usable.
        // Midjourney renders several jobs at once (Settings → Midjourney → parallel jobs); API models get two lanes.
        const parallel = referenceImageModel === 'midjourney' ? getMidjourneyConcurrency() : 2;
        let generatedCount = 0;
        let failedCount = 0;
        const pending = [...shotsToGenerate];
        const batchKey = `project:${projectPath || storyBible.title || 'unsaved'}:storyboard-images`;
        let cancelled = false;
        const batchTask = startTask({
            key: batchKey,
            label: `Storyboard · ${shotsToGenerate.length} frames`,
            kind: 'image',
            provider: referenceImageModel,
            projectId: projectPath || storyBible.title || 'unsaved',
            workspaceId: 'project.storyboard',
            originLabel: 'Project · Storyboard',
            progress: 0,
            message: `0 of ${shotsToGenerate.length} frames ready`,
            cancel: () => { cancelled = true; },
            cancelLabel: 'Stop batch',
            cancelMessage: 'Storyboard batch stopped. Provider jobs already submitted may still finish.',
            retry: () => handleGenerateAllShotImages(shotsToGenerate),
            open: () => setActivePhase('storyboard'),
        });
        const reportBatch = () => batchTask.update({
            progress: (generatedCount + failedCount) / shotsToGenerate.length,
            message: `${generatedCount} ready · ${failedCount} failed · ${Math.max(0, shotsToGenerate.length - generatedCount - failedCount)} remaining`,
        });
        const worker = async () => {
            while (!cancelled && pending.length > 0) {
                const shot = pending.shift();
                if (!shot) return;
                try {
                    const generated = await handleGenerateShotImage(shot.shot);
                    if (generated) generatedCount += 1;
                    else failedCount += 1;
                } catch (e) {
                    failedCount += 1;
                    console.error(`Failed to generate shot ${shot.shot}`, e);
                } finally {
                    reportBatch();
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(parallel, pending.length) }, () => worker()));
        if (cancelled) batchTask.cancel();
        else if (failedCount > 0) batchTask.fail(`${failedCount} storyboard frame${failedCount === 1 ? '' : 's'} failed; ${generatedCount} completed.`);
        else batchTask.complete(`${generatedCount} storyboard frame${generatedCount === 1 ? '' : 's'} ready`);
        return { generatedCount, failedCount, cancelled };
    };

    const applyCameraLensToAllShots = () => {
        setShotPrompts(prev => prev.map(shot => ({
            ...shot,
            cameraPresetId,
            lensPresetId
        })));
    };

    const handleReviewShotCinematography = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot || !shot.imageUrl) return;

        setIsLoading(`Analyzing Shot ${shotNumber} cinematography...`);
        try {
            const res = await fetch(shot.imageUrl);
            const blob = await res.blob();
            const base64 = await fileToBase64(new File([blob], 'shot.png', { type: blob.type }));

            const critique = await reviewCinematography({ base64, mimeType: blob.type }, storyBible.script, shot.description, {
                shotPrompt: shot.prompt,
                shotTypeId: shot.shotTypePresetId,
                shotTypeLabel: SHOT_TYPE_PRESETS.find((preset) => preset.id === (resolveShotTypePresetId(shot.shotTypePresetId) || shot.shotTypePresetId))?.label,
            });
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, cinematographyCritique: critique } : s));
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    // --- Filming Phase Logic ---

    const handleGenerateMotionPrompt = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        if (!shot) return false;
        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, motionPromptIsGenerating: true } : s));
        try {
            const movementPreset = getCameraMovementPreset(shot.cameraMovementPreset);
            // The writer is told the movement already chosen, so its text agrees with the preset line added below (APP-184).
            const motionPrompt = await generateMotionPromptForShot(
                storyBible.script,
                shot.shot,
                [buildShotMotionPromptContext(shot), movementHintForWriter(movementPreset, getCameraMovementPreset(shot.cameraMovementPreset2)), promptStyleGuide(videoModel, 'video', styleLock)].filter(Boolean).join('\n\n'),
                buildShotStylePrompt(shot),
                buildFilmingAspectRatioGuidance(shot)
            );
            let finalPrompt = applyCameraMovementsToPrompt(motionPrompt.trim(), movementPreset?.prompt || '', getCameraMovementPreset(shot.cameraMovementPreset2)?.prompt || '');
            finalPrompt = applyCameraFeelToPrompt(finalPrompt, shot);
            finalPrompt = applyFilmingAspectRatioToPrompt(finalPrompt, shot);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? {
                ...s,
                motionPrompt: finalPrompt,
                motionPromptIsGenerating: false,
                filmingContinuityRefinedPrompt: undefined,
                filmingContinuityRefinementSummary: undefined,
                filmingContinuityRefinementPasses: undefined,
                continuityReview: undefined,
            } : s));
        } catch (e) {
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, motionPromptIsGenerating: false } : s));
            handleError(e);
        }
    };

    const normalizeKlingMultiFrameShotNumbers = useCallback((values?: Array<number | null>) => {
        return Array.from({ length: KLING_MULTI_FRAME_SLOT_COUNT }, (_, index) => {
            const value = values?.[index];
            return typeof value === 'number' && Number.isFinite(value) ? value : null;
        });
    }, [KLING_MULTI_FRAME_SLOT_COUNT]);

    const buildDefaultKlingMultiFrameShotNumbers = useCallback((shotNumber: number) => {
        const available = klingMultiFrameSourceShots.map((shot) => shot.shot);
        const picks: number[] = [];
        const append = (value?: number | null) => {
            if (typeof value !== 'number' || !Number.isFinite(value)) return;
            if (!picks.includes(value)) picks.push(value);
        };

        if (available.length === 0) {
            return normalizeKlingMultiFrameShotNumbers();
        }

        const currentIndex = available.indexOf(shotNumber);
        if (currentIndex >= 0) {
            append(available[currentIndex]);
            for (let offset = 1; picks.length < KLING_MULTI_FRAME_SLOT_COUNT; offset += 1) {
                const forward = available[currentIndex + offset];
                const backward = available[currentIndex - offset];
                if (typeof forward === 'undefined' && typeof backward === 'undefined') break;
                append(forward);
                if (picks.length >= KLING_MULTI_FRAME_SLOT_COUNT) break;
                append(backward);
            }
        }

        available.forEach((value) => append(value));
        return Array.from({ length: KLING_MULTI_FRAME_SLOT_COUNT }, (_, index) => picks[index] ?? null);
    }, [KLING_MULTI_FRAME_SLOT_COUNT, klingMultiFrameSourceShots, normalizeKlingMultiFrameShotNumbers]);

    const updateShotKlingMultiFrameSlot = (shotNumber: number, slotIndex: number, selectedShotNumber: number | null) => {
        setShotPrompts((prev) => prev.map((shot) => {
            if (shot.shot !== shotNumber) return shot;
            const nextSlots = normalizeKlingMultiFrameShotNumbers(shot.multiFrameShotNumbers);
            nextSlots[slotIndex] = selectedShotNumber;
            return {
                ...shot,
                multiFrameShotNumbers: nextSlots,
            };
        }));
    };

    const handleOpenKlingMultiFramePanel = (shotNumber: number) => {
        setShotPrompts((prev) => prev.map((shot) => {
            if (shot.shot !== shotNumber) return shot;
            const current = normalizeKlingMultiFrameShotNumbers(shot.multiFrameShotNumbers);
            const hasAny = current.some((value) => typeof value === 'number' && Number.isFinite(value));
            return hasAny
                ? shot
                : {
                    ...shot,
                    multiFrameShotNumbers: buildDefaultKlingMultiFrameShotNumbers(shotNumber),
                };
        }));
        setActiveKlingPanelShotId((prev) => prev === shotNumber ? null : shotNumber);
    };

    const handleAutofillKlingMultiFramePanel = (shotNumber: number) => {
        setShotPrompts((prev) => prev.map((shot) => (
            shot.shot === shotNumber
                ? {
                    ...shot,
                    multiFrameShotNumbers: buildDefaultKlingMultiFrameShotNumbers(shotNumber),
                }
                : shot
        )));
    };

    const loadImageElementFromUrl = async (url: string): Promise<HTMLImageElement> => {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Could not load panel source image (${response.status}).`);
        }
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);

        return new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => {
                URL.revokeObjectURL(objectUrl);
                resolve(image);
            };
            image.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('Could not decode panel source image.'));
            };
            image.src = objectUrl;
        });
    };

    const drawCoverImage = (
        ctx: CanvasRenderingContext2D,
        image: HTMLImageElement,
        x: number,
        y: number,
        width: number,
        height: number
    ) => {
        const scale = Math.max(width / image.width, height / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        const drawX = x + (width - drawWidth) / 2;
        const drawY = y + (height - drawHeight) / 2;
        ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight);
    };

    const getKlingMultiFramePanelDimensions = () => {
        switch (klingAspectRatio) {
            case '9:16':
                return { width: 1152, height: 2048 };
            case '1:1':
                return { width: 1600, height: 1600 };
            case '16:9':
            default:
                return { width: 2048, height: 1152 };
        }
    };

    const handleBuildKlingMultiFramePanel = async (shotNumber: number) => {
        const shot = shotPrompts.find((entry) => entry.shot === shotNumber);
        if (!shot) return;

        const selectedShotNumbers = normalizeKlingMultiFrameShotNumbers(shot.multiFrameShotNumbers);
        const filledShotNumbers = selectedShotNumbers.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
        if (filledShotNumbers.length < KLING_MULTI_FRAME_SLOT_COUNT) {
            setError('Select 4 source shots for the 2x2 Kling panel.');
            return;
        }

        setBuildingKlingPanelShotIds((prev) => prev.includes(shotNumber) ? prev : [...prev, shotNumber]);

        try {
            const slotSources = await Promise.all(selectedShotNumbers.map(async (sourceShotNumber, index) => {
                if (typeof sourceShotNumber !== 'number' || !Number.isFinite(sourceShotNumber)) {
                    throw new Error(`Slot ${index + 1} is empty.`);
                }
                const sourceShot = klingMultiFrameSourceMap.get(sourceShotNumber);
                if (!sourceShot) {
                    throw new Error(`Shot ${sourceShotNumber} is no longer available for the panel.`);
                }
                const sourceUrl = getShotFrameGuideSourceUrl(sourceShot);
                if (!sourceUrl) {
                    throw new Error(`Shot ${formatShotLabel(sourceShot)} has no storyboard/start/sketch frame.`);
                }
                const image = await loadImageElementFromUrl(sourceUrl);
                return { sourceShot, image };
            }));

            const { width, height } = getKlingMultiFramePanelDimensions();
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                throw new Error('Canvas 2D context is not available for the Kling panel.');
            }

            const outerPadding = Math.round(Math.min(width, height) * 0.035);
            const gap = Math.round(Math.min(width, height) * 0.02);
            const cellWidth = Math.floor((width - (outerPadding * 2) - gap) / 2);
            const cellHeight = Math.floor((height - (outerPadding * 2) - gap) / 2);

            ctx.fillStyle = '#020617';
            ctx.fillRect(0, 0, width, height);

            ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            ctx.fillRect(outerPadding - gap / 2, outerPadding - gap / 2, width - (outerPadding * 2) + gap, height - (outerPadding * 2) + gap);

            slotSources.forEach(({ sourceShot, image }, index) => {
                const col = index % 2;
                const row = Math.floor(index / 2);
                const x = outerPadding + (col * (cellWidth + gap));
                const y = outerPadding + (row * (cellHeight + gap));

                ctx.save();
                ctx.beginPath();
                ctx.rect(x, y, cellWidth, cellHeight);
                ctx.clip();
                drawCoverImage(ctx, image, x, y, cellWidth, cellHeight);
                ctx.restore();

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
                ctx.lineWidth = Math.max(2, Math.round(Math.min(width, height) * 0.003));
                ctx.strokeRect(x, y, cellWidth, cellHeight);

                const label = `Shot ${formatShotLabel(sourceShot)}`;
                ctx.font = `700 ${Math.max(18, Math.round(Math.min(width, height) * 0.022))}px Arial`;
                const textWidth = ctx.measureText(label).width;
                const badgeHeight = Math.max(34, Math.round(Math.min(width, height) * 0.05));
                const badgeWidth = textWidth + 28;
                ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
                ctx.fillRect(x + 14, y + 14, badgeWidth, badgeHeight);
                ctx.fillStyle = '#f8fafc';
                ctx.fillText(label, x + 28, y + 14 + Math.round(badgeHeight * 0.68));
            });

            const panelUrl = canvas.toDataURL('image/jpeg', 0.92);
            setShotPrompts((prev) => prev.map((entry) => (
                entry.shot === shotNumber
                    ? {
                        ...entry,
                        ...ownStartFramePatch(entry, panelUrl, storyBible.frameMode),
                        multiFrameShotNumbers: selectedShotNumbers,
                    }
                    : entry
            )));
            pushUiStatus(`Kling 2x2 panel created for Shot ${formatShotLabel(shot)}.`);
        } catch (e) {
            handleError(e);
        } finally {
            setBuildingKlingPanelShotIds((prev) => prev.filter((value) => value !== shotNumber));
        }
    };

    const parseKlingMultiPrompt = (value: string): Array<{ prompt: string; duration?: number }> => {
        const lines = (value || '')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);
        return lines
            .map((line) => {
                const durationMatch = line.match(/^(\d+(?:\.\d+)?)\s*[\|:]\s*(.+)$/);
                if (durationMatch) {
                    const duration = Number(durationMatch[1]);
                    const prompt = durationMatch[2].trim();
                    return {
                        prompt,
                        duration: Number.isFinite(duration) && duration > 0 ? duration : undefined,
                    };
                }
                return { prompt: line };
            })
            .filter((entry) => !!entry.prompt);
    };

    const parseCsvList = (value: string): string[] => {
        return (value || '')
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
    };

    const parseElementList = (value: string): string[] => {
        return (value || '')
            .split(/\n|,/g)
            .map((item) => item.trim())
            .filter(Boolean);
    };

    const getVideoDurationConfig = (model: typeof videoModel) => {
        const catalogEntry = getFalVideoCatalogEntry(model) || (model === 'higgsfield-dop-lite' ? DOP_ENTRY : null);
        if (catalogEntry) return { supported: !catalogEntry.noDuration, options: catalogEntry.durations, fallback: catalogEntry.defaultDuration };
        const ownEndpoint = endpointDurations(model);
        if (ownEndpoint) return ownEndpoint;
        switch (model) {
            case 'custom-video':
                return getCustomVideoDurationConfig();
            case 'grok-video':
                return { supported: true, options: [3, 5, 8, 10, 12, 15], fallback: 5 };
            case 'wan-i2v':
                return { supported: true, options: [3, 5, 8, 10, 12], fallback: 5 };
            case 'wan-v27-t2v-fal':
            case 'wan-v27-i2v-fal':
                return { supported: true, options: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], fallback: 5 };
            case 'kling-25':
                return { supported: false, options: [5], fallback: 5 };
            case 'flux-3-t2v-fal':
            case 'flux-3-i2v-fal':
                return { supported: true, options: [5, 6, 8, 10, 12, 15, 20], fallback: 8 };
            case 'happy-horse-t2v-fal':
            case 'happy-horse-i2v-fal':
                return { supported: true, options: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], fallback: 5 };
            case 'kling-26':
                return { supported: true, options: [5, 10], fallback: 5 };
            case 'machgen-minimax-h3-turbo':
            case 'machgen-minimax-h3':
            case 'machgen-ltx-23-pro':
            case 'machgen-vidu-q3-turbo':
            case 'machgen-wan22-a14b': {
                const durations = MACHGEN_VIDEO_MODELS[MACHGEN_HUB_VIDEO_IDS[model]!].durations;
                return { supported: model !== 'machgen-wan22-a14b', options: durations, fallback: durations[0] };
            }
            case 'kling-motion':
                return { supported: false, options: [5], fallback: 5 };
            case 'kling-o3-pro-fal':
            case 'kling-v3-pro-i2v-fal':
            case 'kling-v3-pro-t2v-fal':
                return { supported: true, options: [3, 5, 8, 10, 12, 15], fallback: 5 };
            case 'grok-imagine-i2v-fal':
                return { supported: true, options: [3, 5, 6, 8, 10, 12, 15], fallback: 6 };
            case 'ltx':
                return { supported: true, options: [6, 8, 10, 12, 14, 16, 18, 20], fallback: 6 };
            case 'ltx-23-fast':
                return { supported: true, options: [6, 8, 10, 12, 14, 16, 18, 20], fallback: 6 };
            case 'ltx-23-pro':
            case 'ltx-audio':
                return { supported: true, options: [6, 8, 10], fallback: 6 };
            case 'p-video':
                return { supported: true, options: [1, 2, 3, 4, 5, 6, 8, 10], fallback: 5 };
            case 'aurora-fal':
                return { supported: false, options: [8], fallback: 8 };
            case 'ltx-23-local':
                return { supported: true, options: [4, 5, 6, 8, 10, 12, 15, 20], fallback: 6 };
            case 'veo-fast':
            case 'veo':
                return { supported: false, options: [8], fallback: 8 };
            case 'gemini-omni':
            case 'seedance':
                return { supported: false, options: [5], fallback: 5 };
            case 'seedance-2-fal':
            case 'seedance-2-omni-fal':
                return { supported: true, options: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], fallback: 10 };
            case 'seedance-25-t2v-fal':
            case 'seedance-25-i2v-fal':
            case 'seedance-25-ref-fal':
                return { supported: true, options: Array.from({ length: 27 }, (_, index) => index + 4), fallback: 10 };
            case 'pixverse-c1-ref-fal':
                return { supported: true, options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], fallback: 5 };
            case 'minimax-h3-reference-fal':
                return { supported: true, options: [5, 6, 8, 10], fallback: 5 };
            default:
                return { supported: false, options: [5], fallback: 5 };
        }
    };

    const resolveVideoDurationSeconds = (model: typeof videoModel, requested: number) => {
        const config = getVideoDurationConfig(model);
        if (!config.supported) return config.fallback;
        return config.options.reduce((closest, value) => (
            Math.abs(value - requested) < Math.abs(closest - requested) ? value : closest
        ), config.options[0]);
    };

    const buildKlingBindingsForShot = async (shot: ShotPrompt) => {
        if (!klingBindConceptElements) {
            return { referenceImages: undefined, elements: undefined };
        }
        const targetNames = new Set(
            [
                ...(shot.characters || []),
                ...((shot.products || []) as string[]),
                shot.environment || '',
            ]
                .map((name) => (name || '').trim().toLowerCase())
                .filter(Boolean)
        );
        const matched = references
            .filter((ref) => ref.imageUrl && targetNames.has(ref.name.trim().toLowerCase()))
            .slice(0, 4);
        if (matched.length === 0) {
            return { referenceImages: undefined, elements: undefined };
        }
        const payloads = await Promise.all(matched.map((ref) => getBase64FromUrl(ref.imageUrl!)));
        return {
            referenceImages: payloads,
            elements: payloads.map((payload, index) => ({
                type: 'image' as const,
                prompt: `Bind ${matched[index]?.name || `Reference ${index + 1}`}`,
                image: payload,
            })),
        };
    };

    const buildVeoElementsHintForShot = (shot: ShotPrompt) => {
        const manual = parseElementList(veoElementsText);
        const conceptBound = veoBindConceptElements
            ? references
                .filter((ref) => ref.imageUrl)
                .filter((ref) => {
                    const refName = ref.name.trim().toLowerCase();
                    return [
                        ...(shot.characters || []).map((name) => name.toLowerCase()),
                        ...((shot.products || []) as string[]).map((name) => name.toLowerCase()),
                        (shot.environment || '').toLowerCase(),
                    ].some((name) => name && (name.includes(refName) || refName.includes(name)));
                })
                .slice(0, 3)
                .map((ref) => ref.name.trim())
            : [];
        const all = Array.from(new Set([...manual, ...conceptBound].filter(Boolean))).slice(0, 6);
        if (all.length === 0) return '';
        return `Element guidance: integrate these visual anchors consistently: ${all.join(', ')}.`;
    };

    /** Store (or clear) the Burst Frame prompt of a shot; Filming uses it verbatim. */
    const saveShotBurstFrame = useCallback((shotNumber: number, burst: BurstSave | null) => {
        setShotPrompts((prev) => prev.map((entry) => (entry.shot === shotNumber
            ? { ...entry, burstFrame: burst ? { prompt: burst.prompt, aspectRatio: burst.aspectRatio, source: burst.source, references: burst.references, updatedAt: new Date().toISOString() } : undefined }
            : entry)));
    }, [setShotPrompts]);

    // The three steps below build the text a video model is sent. Filming and the "final prompt" preview both call them, so the two cannot differ.
    const shapeFilmingPrompt = (shot: ShotPrompt, prompt: string, options: { burstPrompt: string; anchorText: string; hasReferences: boolean }) => {
        // A Burst Frame prompt gets no persona, aspect, continuity or per-model reshaping.
        if (options.burstPrompt) return options.burstPrompt;
        let text = prompt;
        // A movement line left by an earlier preset choice (older projects) is replaced by the one chosen now; No Movement removes it (APP-183).
        const movementPreset = getCameraMovementPreset(shot.cameraMovementPreset);
        if (movementPreset) {
            text = applyCameraMovementsToPrompt(text, movementPreset.prompt || '', getCameraMovementPreset(shot.cameraMovementPreset2)?.prompt || '');
        }
        text = applyCameraFeelToPrompt(text, shot);
        if (shot.endFrameUrl) text = appendPromptClause(text, 'End frame reference provided; match the final frame composition.');
        text = applyPersonaToPrompt(text, shot);
        text = applyFilmingAspectRatioToPrompt(text, shot);
        if (options.anchorText) text = `${text}. ${options.anchorText}`;
        // Without a word about sound the video model invents speech or music (seen on clips with no narration).
        if (!/\b(?:audio|sound|music|ambience|ambient)\b/i.test(text)) {
            text = shot.voiceoverText?.trim()
                ? `${text}. No background music`
                : `${text}. Audio: quiet natural ambience only. No speech, no music`;
        }
        // Kling wants short action + separate camera sentences, Veo cinematography-first with audio, Seedance numbered shots…
        // A painted or drawn project (style lock): the medium at both ends, the looks after it, no photo words (plan 52).
        return adaptPromptForModel(videoModel, text, {
            kind: 'video',
            aspectRatio: resolveFilmingDeliveryAspectRatio() || resolveShotEffectiveAspectRatio(shot),
            hasReferences: options.hasReferences,
            durationSeconds: resolveVideoDurationSeconds(videoModel, Number(videoDurationSeconds) || 5),
            styleLock,
            looks: styleLock ? filmingLooksLine(shot, references) : undefined,
        });
    };
    /** The last step of every filmed prompt: with a style lock, the medium is put back at both ends after lens, sound and element words were added. */
    const lockFilmingPrompt = (shot: ShotPrompt, prompt: string, burstPrompt: string) => (
        styleLock && !burstPrompt ? lockVideoPrompt(prompt, styleLock, { looks: filmingLooksLine(shot, references) }) : prompt
    );
    const filmingVoiceFor = (shot: ShotPrompt, model: typeof videoModel, options: { burstPrompt: string; audioFx: ReturnType<typeof audioPolicyEffects>; recordedOnScreenSpeaker: boolean; hasRecording: boolean }) => {
        const modelSpeaks = options.audioFx.allowModelAudio && modelSpeaksFromPrompt(endpointSpeakingModel(model), {
            customProtocol: model === 'custom-video' ? getCustomVideoAdapterConfig().protocol : undefined,
            klingAudio: klingGenerateAudio,
            ltxAudio: ltxGenerateAudio,
            catalogAudio: Boolean(getFalVideoCatalogEntry(model)?.audioField),
        });
        const voicePlan = options.burstPrompt
            ? { mode: 'unchanged' as const }
            : planVoice({
                // "Recorded voiceover" would tell the model nobody speaks; a recorded on-screen speaker is the opposite (plan 57), so it is filmed as Automatic.
                source: options.recordedOnScreenSpeaker && resolveVoiceSource(shot.voiceSource, storyBible.voiceSource) !== 'none' ? 'auto' : resolveVoiceSource(shot.voiceSource, storyBible.voiceSource),
                modelSpeaks,
                hasLine: Boolean(shot.voiceoverText?.trim()),
                hasRecording: options.hasRecording,
            });
        const narrationSpeaker = voicePlan.mode === 'line' ? resolveShotVoiceCharacter(shot) : undefined;
        const speakerWords = {
            type: shot.speakerType || (narrationSpeaker?.voiceOnly ? 'narrator' : shot.characters?.length ? 'character' : 'narrator'),
            name: narrationSpeaker?.name,
            voiceNotes: narrationSpeaker?.voiceNotes || narrationSpeaker?.speechStyle,
            voiceType: narrationSpeaker?.voiceType,
            about: narrationSpeaker?.description,
            voiceOnly: narrationSpeaker?.voiceOnly,
        } as const;
        return { voicePlan, narrationSpeaker, speakerWords };
    };
    const finishFilmingPrompt = (shot: ShotPrompt, prompt: string, options: { burstPrompt: string; voicePlan: Parameters<typeof applyVoicePlan>[1]; speaker: Parameters<typeof applyVoicePlan>[3]; audioFx: ReturnType<typeof audioPolicyEffects> }) => {
        const { burstPrompt, voicePlan, speaker, audioFx } = options;
        // A Burst Frame prompt and a structured shot prompt carry their own lens and framing.
        // A style-locked project gets no lens words: a lens asks for a photograph (plan 52).
        const framed = burstPrompt || isStructuredShotPrompt(prompt)
            ? prompt
            : appendShotKnowledge(prompt, shot, styleLock ? '' : shotVideoLensWords(shot, lensPresetId, (id) => LENS_PRESETS.find((preset) => preset.id === id)?.prompt));
        return lockFilmingPrompt(shot, applyAudioPolicyToPrompt(
            applyVoicePlan(framed, voicePlan, shot.voiceoverText, speaker, { music: audioFx.music }),
            burstPrompt ? { allowModelAudio: true, music: true, promptSuffix: '' } : audioFx,
        ), burstPrompt);
    };

    // A narrator recorded once and laid over the clip: with no Sound policy set anywhere, the film's "Clip sound under the narration" decides what the model may still make (plan 56).
    // A character who speaks on screen to a model that takes the recording moves their mouth to it, so the clip is not told to be voiceless (plan 57).
    const filmingAudioFor = (shot: ShotPrompt, hasRecording: boolean) => {
        const recordedOnScreenSpeaker = hasRecording && isOnScreenSpeaker(shot) && ['recording-required', 'recording-optional'].includes(dialogueCapability(endpointSpeakingModel(videoModel)));
        // Music from my cues or none: the model is asked for no music (plan 70).
        const audioFx = applyMusicSourceToEffects(audioPolicyEffects(effectiveAudioPolicy(resolveAudioPolicy(shot, getProjectAudioPolicies()), { voiceSource: resolveVoiceSource(shot.voiceSource, storyBible.voiceSource), hasRecording, choice: storyBible.narrationClipSound, onScreenSpeaker: recordedOnScreenSpeaker }).policy), resolveMusicSource(shot, getProjectMusicSources()).source);
        return { recordedOnScreenSpeaker, audioFx };
    };

    // Auto-chain (plan 58): a batch films the next shot before the page has drawn the last clip, so the chain reads the shots from here.
    const chainShotsRef = useRef(shotPrompts);
    const chainShotsSeenRef = useRef(shotPrompts);
    if (chainShotsSeenRef.current !== shotPrompts) {
        chainShotsSeenRef.current = shotPrompts;
        chainShotsRef.current = shotPrompts;
    }

    /** Which picture this filming starts from: a frame of the clip before (Auto-chain), or the shot's own. */
    const resolveFilmingStart = async (shot: ShotPrompt, takesStartFrame: boolean): Promise<{ patch: ChainPatch; note: string }> => {
        const shots = chainShotsRef.current;
        const current = shots.find((entry) => entry.shot === shot.shot) || shot;
        const plan = planStartFrame(shots, shot.shot, storyBible.frameMode);
        if (plan.kind === 'own') {
            const patch = plan.restore ? unchainedPatch(current) : {};
            const note = plan.reason === 'no-clip' && plan.from && takesStartFrame
                ? `${CHAIN_NOTE_PREFIX} shot ${formatShotLabel(plan.from)} has no clip, so this shot started from its own frame.` : '';
            return { patch, note };
        }
        if (!takesStartFrame) {
            return { patch: unchainedPatch(current), note: `${CHAIN_NOTE_PREFIX} this model takes no start frame, so the shot was filmed from its prompt.` };
        }
        const choose = useGeminiContextMemory && isGeminiEmbedding2Configured() && !geminiQuotaActive() ? analyzeImages : undefined;
        let problem = 'it had no clean frame';
        try {
            const picked = await pickChainFrame(plan.from.videoUrl!, choose);
            if (picked.frame) {
                let kept = current;
                if (current.chainedFromShotId === undefined && current.startFrameUrl && !/^data:/i.test(current.startFrameUrl)) {
                    // The next save writes the chained frame under the same file name, so the user's frame is held as bytes, not as that address.
                    const original = await getBase64FromUrl(current.startFrameUrl);
                    kept = { ...current, startFrameUrl: `data:${original.mimeType};base64,${original.base64}` };
                }
                return { patch: chainedPatch(kept, picked.frame, plan.from), note: `${CHAIN_NOTE_PREFIX} started from the end of shot ${formatShotLabel(plan.from)}.` };
            }
        } catch (chainError) {
            console.warn(`Could not read a frame from shot ${plan.from.shot}.`, chainError);
            problem = chainError instanceof Error ? chainError.message : String(chainError);
        }
        const note = `${CHAIN_NOTE_PREFIX} the end of shot ${formatShotLabel(plan.from)} could not be used (${problem.replace(/\.$/, '')}), so this shot started from its own frame.`;
        notify(`Shot ${formatShotLabel(shot)}: ${note.slice(CHAIN_NOTE_PREFIX.length).trim()}`, { tone: 'warning' });
        return { patch: unchainedPatch(current), note };
    };

    const handleGenerateShotVideo = async (shotNumber: number) => {
        const shot = shotPrompts.find(s => s.shot === shotNumber);
        const burstReferences = shot?.burstFrame?.prompt?.trim() ? (shot.burstFrame.references || []).filter((ref) => ref.imageUrl) : [];
        // A references-only burst has no start frame: the reference images carry the scene.
        let referenceImageUrl = shot?.burstFrame?.source === 'references' && burstReferences.length ? undefined : (shot?.startFrameUrl || shot?.imageUrl);
        const burstFromReferences = !referenceImageUrl && burstReferences.length > 0;
        const needsStoryboardFrame = !(isTextOnlyVideoModel || videoModel === 'ltx-audio');
        if (!shot) return false;
        if (shot.burstFrame?.prompt?.trim() && resolveVideoDurationSeconds(videoModel, 5) !== 5) {
            setError('Burst Frame requires exactly 5 seconds. Choose a video model that supports 5 seconds, or remove Burst Frame to film a normal shot.');
            return false;
        }
        if (burstFromReferences && !BURST_REFERENCE_VIDEO_MODELS.includes(videoModel)) {
            const message = `Burst Frame for shot ${shot.shot} has no start frame: pick a model that films from references (Seedance 2.5 Omni, MiniMax H3 Reference, PixVerse C1 Reference).`;
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, analysisNotes: [...(s.analysisNotes || []).filter((note) => !note.startsWith('Burst Frame')), message] } : s));
            setError(message);
            return false;
        }
        const chainsByDefault = !shot.burstFrame?.prompt?.trim() && Boolean(chainSourceOf(chainShotsRef.current, shotNumber, storyBible.frameMode)?.videoUrl);
        // No frame and no clip to chain from: say so and send nothing (plan 52, P0-4). A batch shows this message for the shot.
        const noFrame = missingStartFrameMessage(formatShotLabel(shot), { needsStartFrame: needsStoryboardFrame, hasStartFrame: Boolean(referenceImageUrl) || chainsByDefault, filmsFromReferences: burstFromReferences });
        if (noFrame) {
            setError(noFrame);
            return false;
        }

        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isFilming: true } : s));
        const chainStartShot = chainShotsRef.current.find((entry) => entry.shot === shotNumber) || shot;
        const chain = shot.burstFrame?.prompt?.trim() ? { patch: unchainedPatch(chainStartShot), note: '' } : await resolveFilmingStart(shot, needsStoryboardFrame);
        if ('startFrameUrl' in chain.patch && !burstFromReferences) referenceImageUrl = chain.patch.startFrameUrl || shot.imageUrl;
        const noStartFrame = missingStartFrameMessage(formatShotLabel(shot), { needsStartFrame: needsStoryboardFrame, hasStartFrame: Boolean(referenceImageUrl), filmsFromReferences: burstFromReferences });
        if (noStartFrame) {
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isFilming: false } : s));
            setError(noStartFrame);
            return false;
        }
        // Burst Frame (Storyboard button): the prompt carries its own 20-shot list and is used verbatim, 5 s, no audio.
        const burstPrompt = shot.burstFrame?.prompt?.trim() || '';
        // Audio policy (project, scene, shot): may the model make sound, and what does the prompt say about music.
        let audioFx = applyMusicSourceToEffects(audioPolicyEffects(resolveAudioPolicy(shot, getProjectAudioPolicies()).policy), resolveMusicSource(shot, getProjectMusicSources()).source);
        try {
            // After a Gemini limit (429) Gemini is skipped for an hour: no ranking call, no review, no self-refine; references are matched by name instead.
            const geminiOnForShot = !burstPrompt && useGeminiContextMemory && isGeminiEmbedding2Configured();
            const shouldReviewFilmingContinuity = geminiOnForShot && !geminiQuotaActive();
            const localFallbackReferences = () => localRankReferences(references, shot).map((ref) => ({
                id: ref.id, name: ref.name, purpose: 'Matched by name (Gemini over its limit)', imageUrl: ref.imageUrl,
            })) as NonNullable<ShotPrompt['contextReferences']>;
            const shouldAutoRefineFilmingContinuity = shouldReviewFilmingContinuity && useFilmingContinuityAutoRefine;
            const previousShot = previousShotMap.get(shotNumber) || null;

            let motionPrompt = stripContinuityAnchors(burstPrompt || shot.filmingContinuityRefinedPrompt?.trim() || shot.motionPrompt?.trim());
            const movementPreset = getCameraMovementPreset(shot.cameraMovementPreset);
            if (!motionPrompt) {
                motionPrompt = await generateMotionPromptForShot(
                    storyBible.script,
                    shot.shot,
                    [buildShotMotionPromptContext(shot), movementHintForWriter(movementPreset, getCameraMovementPreset(shot.cameraMovementPreset2)), promptStyleGuide(videoModel, 'video', styleLock)].filter(Boolean).join('\n\n'),
                    buildShotStylePrompt(shot),
                    buildFilmingAspectRatioGuidance(shot)
                );
                motionPrompt = motionPrompt.trim();
                const autoMotionPrompt = motionPrompt;
                setShotPrompts((prev) => prev.map((s) => s.shot === shotNumber ? { ...s, motionPrompt: autoMotionPrompt } : s));
            }
            const klingMultiPrompt = parseKlingMultiPrompt(klingMultiPromptText);
            const klingVoiceIds = parseCsvList(klingVoiceIdsText);
            const klingBindings = isKlingFalVideoModel
                ? await buildKlingBindingsForShot(shot)
                : { referenceImages: undefined, elements: undefined };
            const normalizedDurationSeconds = resolveVideoDurationSeconds(videoModel, burstPrompt ? 5 : Number(videoDurationSeconds) || 5);
            const klingNegative = klingNegativePrompt.trim();
            const normalizedKlingCfg = Number.isFinite(klingCfgScale) ? klingCfgScale : 0.5;
            const veoElementsHint = isVeoModel(videoModel) ? buildVeoElementsHintForShot(shot) : '';
            let filmingContextImageSuggestions: NonNullable<ShotPrompt['contextReferences']> = [];
            let filmingContextVideoSuggestions: Array<{ videoUrl: string; name: string; similarityScore?: number }> = [];
            if (shouldReviewFilmingContinuity) {
                try {
                    const contextResult = await handleSuggestGeminiFilmingContextForShot(shotNumber);
                    filmingContextImageSuggestions = contextResult.imageSuggestions || [];
                    filmingContextVideoSuggestions = (contextResult.videoSuggestions || []).map((entry) => ({
                        videoUrl: entry.videoUrl,
                        name: entry.name,
                        similarityScore: entry.similarityScore,
                    }));
                } catch (contextError) {
                    console.warn(`Gemini Filming Context failed for shot ${shotNumber}.`, contextError);
                    const contextNotice = geminiStepAnnouncer('context', contextError);
                    if (contextNotice) notify(contextNotice, { tone: geminiNoticeTone(contextError) });
                    if (isGeminiLimitError(contextError)) {
                        markGeminiQuotaHit();
                        filmingContextImageSuggestions = localFallbackReferences();
                    }
                }
            } else if (geminiOnForShot) {
                filmingContextImageSuggestions = localFallbackReferences();
            }
            // A chosen ranking model picks the references; moodboard, research and earlier-shot suggestions from Gemini are kept (APP-502).
            const rankingEffective = resolveRanking(rankingSelection, rankingDefault);
            if (rankingEffective.mode === 'model' && useGeminiContextMemory && !burstPrompt) {
                try {
                    const modelRanked = await rankFilmingReferencesWithModel(shot, previousShot, rankingEffective);
                    if (modelRanked.length > 0) {
                        filmingContextImageSuggestions = [...modelRanked, ...filmingContextImageSuggestions.filter((entry) => entry.sourceKind !== 'reference')];
                    }
                } catch (rankingError) {
                    console.warn(`Reference ranking model failed for shot ${shotNumber}; the earlier ranking is used.`, rankingError);
                }
            }
            const filmingContinuityAnchors = Array.from(new Set([
                ...filmingContextImageSuggestions.map((ref) => ref.name).filter(Boolean),
                ...filmingContextVideoSuggestions.map((ref) => ref.name).filter(Boolean),
            ])).slice(0, 4);
            // The sentence points at the pictures sent with the request; a text-only model gets none, so it gets no such sentence (plan 52, P0-3).
            const picturesSent = (needsStoryboardFrame && Boolean(referenceImageUrl)) || burstReferences.length > 0;
            const continuityAnchorText = continuityAnchorSentence(filmingContinuityAnchors.length, shot, { picturesSent });
            motionPrompt = shapeFilmingPrompt(shot, motionPrompt, { burstPrompt, anchorText: continuityAnchorText, hasReferences: Boolean(referenceImageUrl) });
            const originalMotionPrompt = motionPrompt;
            if (!burstPrompt) setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, motionPrompt } : s));

            const burstContextReferences: NonNullable<ShotPrompt["contextReferences"]> = burstReferences.map((ref) => ({ id: ref.id, name: ref.kind ? `${ref.name} (${ref.kind})` : ref.name, purpose: 'Burst Frame reference', imageUrl: ref.imageUrl }));
            const runtimeContextReferences = Array.from(
                new Map(
                    [...burstContextReferences, ...(shot.contextReferences || []), ...filmingContextImageSuggestions]
                        .filter((ref) => Boolean(ref.imageUrl))
                        .map((ref) => [`${ref.imageUrl}|${ref.name}`, ref])
                ).values()
            );
            let resolvedKlingBindings = klingBindings;
            if (isKlingFalVideoModel && runtimeContextReferences.length > 0) {
                const runtimeKlingRefs = runtimeContextReferences.slice(0, 2);
                const runtimeKlingPayloads = await Promise.all(
                    runtimeKlingRefs.map((ref) => getBase64FromUrl(ref.imageUrl!))
                );
                resolvedKlingBindings = {
                    referenceImages: [...(klingBindings.referenceImages || []), ...runtimeKlingPayloads].slice(0, 4),
                    elements: [
                        ...(klingBindings.elements || []),
                        ...runtimeKlingRefs.slice(0, runtimeKlingPayloads.length).map((ref) => ({
                            type: 'image' as const,
                            prompt: `Maintain continuity with ${ref.name || 'reference'}`,
                            image: runtimeKlingPayloads[runtimeKlingRefs.indexOf(ref)],
                        })),
                    ].slice(0, 4),
                };
            }
            const resolvedMotionReferenceUrl = shot.motionReferenceUrl || filmingContextVideoSuggestions[0]?.videoUrl;
            const resolvedMotionReferenceCandidates = Array.from(
                new Map(
                    [
                        ...(resolvedMotionReferenceUrl ? [{
                            videoUrl: resolvedMotionReferenceUrl,
                            name: shot.motionReferenceUrl ? 'Manual motion reference' : 'Gemini-ranked motion reference',
                        }] : []),
                        ...filmingContextVideoSuggestions,
                    ].map((entry) => [entry.videoUrl, entry])
                ).values()
            );
            const referencePayload = referenceImageUrl ? await getBase64FromUrl(referenceImageUrl) : undefined;
            // A frame file that could not be read must not turn into a text-only clip (plan 52, P0-4): stop before any video request.
            const unreadableFrame = unreadableStartFrameMessage(formatShotLabel(shot), { needsStartFrame: needsStoryboardFrame, filmsFromReferences: burstFromReferences, payload: referencePayload });
            if (unreadableFrame) throw new Error(unreadableFrame);
            const endFramePayload = shot.endFrameUrl ? await getBase64FromUrl(shot.endFrameUrl) : undefined;
            const voiceoverPayload = !burstPrompt && shot.voiceoverUrl ? await getBase64FromUrl(shot.voiceoverUrl) : undefined;
            const filmingAudio = filmingAudioFor(shot, Boolean(voiceoverPayload));
            const { recordedOnScreenSpeaker } = filmingAudio;
            audioFx = filmingAudio.audioFx;
            const contextReferenceImages = (videoModel === 'seedance-2-omni-fal' || videoModel === 'seedance-25-ref-fal') || videoModel === 'pixverse-c1-ref-fal' || videoModel === 'minimax-h3-reference-fal'
                ? Array.from(
                    new Map(
                        runtimeContextReferences
                            .filter((ref) => !!ref.imageUrl)
                            .map((ref) => [ref.imageUrl!, ref])
                    ).values()
                )
                : [];
            const seedanceOmniImagePayloads = (videoModel === 'seedance-2-omni-fal' || videoModel === 'seedance-25-ref-fal' || videoModel === 'minimax-h3-reference-fal')
                ? await Promise.all(
                    [
                        ...(referenceImageUrl ? [{ url: referenceImageUrl, name: 'Start frame' }] : []),
                        ...contextReferenceImages.map((ref, index) => ({
                            url: ref.imageUrl!,
                            name: ref.name || `Reference ${index + 1}`,
                        })),
                    ]
                        .slice(0, 9)
                        .map(async (entry) => (
                            referencePayload && entry.url === referenceImageUrl
                                ? referencePayload
                                : getBase64FromUrl(entry.url)
                        ))
                )
                : [];
            const seedanceOmniVideoPayloads = (videoModel === 'seedance-2-omni-fal' || videoModel === 'seedance-25-ref-fal')
                ? await Promise.all(
                    resolvedMotionReferenceCandidates
                        .slice(0, 3)
                        .map(async (entry) => getBase64FromUrl(entry.videoUrl))
                )
                : [];
            const pixverseReferencePayloads = videoModel === 'pixverse-c1-ref-fal'
                ? await Promise.all(
                    [
                        ...(referenceImageUrl ? [{ url: referenceImageUrl, name: 'subject' }] : []),
                        ...contextReferenceImages.map((ref, index) => ({
                            url: ref.imageUrl!,
                            name: ref.name || `Reference ${index + 1}`,
                        })),
                    ]
                        .slice(0, 4)
                        .map(async (entry, index) => ({
                            refName: index === 0 ? 'subject' : `background_${index}`,
                            type: index === 0 ? 'subject' as const : 'background' as const,
                            image: referencePayload && entry.url === referenceImageUrl
                                ? referencePayload
                                : await getBase64FromUrl(entry.url),
                        }))
                )
                : [];

            const renderVideoAttempt = async (baseMotionPrompt: string) => {
                const activeVideoModel = videoModel === 'auto'
                    ? pickVideoModel({
                        prompt: baseMotionPrompt,
                        description: shot.description,
                        characters: shot.characters,
                        environment: shot.environment,
                        products: (shot.products || []) as string[],
                        hasStartFrame: Boolean(referencePayload),
                        referenceCount: seedanceOmniImagePayloads.length,
                        durationSeconds: normalizedDurationSeconds,
                    }, FILMING_VIDEO_MODELS.filter((id) => id !== 'auto' && id !== 'custom-video'), 'seedance-25-i2v-fal', (id, task) => isModelTaskSupported(id, task, 'auto-routing')).model
                    : videoModel;
                if (videoModel === 'auto') console.info(`Auto video model for shot ${shot.shot}: ${activeVideoModel}`);
                // The size for the engine that will really run: the shot's own choice, else the project's, else the engine's default.
                const shotResolutionSpec = videoResolutionSpecForEngine(activeVideoModel);
                const shotFit = shotResolutionSpec ? fitResolution(shotResolutionSpec, resolveWantedResolution(shot, storyBible)) : null;
                const resolutionApi = shotFit?.api;
                if (shotFit?.changed && shotFit.note) console.info(`Filming Shot ${shot.shot}: ${shotFit.note}`);
                // Models that make their own sound voice only what the prompt says. The shot's line
                // lives in voiceoverText, so the voice source decides what is added to the prompt
                // that is sent (the saved motion prompt is never changed): the line, an instruction
                // not to speak, or nothing. A Burst Frame prompt is always sent as written.
                const { voicePlan, narrationSpeaker, speakerWords } = filmingVoiceFor(shot, activeVideoModel, {
                    burstPrompt, audioFx, recordedOnScreenSpeaker, hasRecording: Boolean(voiceoverPayload),
                });
                // A character the model voices from the prompt: what their own notes leave out (man or woman, accent) is read from the voice locked for them (plan 57).
                const promptSpeaker = narrationSpeaker && !narrationSpeaker.voiceOnly && speakerWords.type === 'character'
                    ? completeSpeakerFromVoice({ ...speakerWords }, await lockedVoiceFacts(narrationSpeaker))
                    : speakerWords;
                const candidateMotionPrompt = finishFilmingPrompt(shot, baseMotionPrompt, { burstPrompt, voicePlan, speaker: promptSpeaker, audioFx });
                if (voicePlan.note) {
                    const voiceNote = `Voice: ${voicePlan.note}`;
                    setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, analysisNotes: [...(s.analysisNotes || []).filter((note) => !note.startsWith('Voice: ')), voiceNote] } : s));
                }
                if (activeVideoModel.startsWith(CUSTOM_ENDPOINT_PREFIX)) {
                    return generateWithEndpoint(activeVideoModel, 'video', { ...endpointVideoInput(activeVideoModel, {
                        prompt: candidateMotionPrompt,
                        aspectRatio: referenceAspectRatio,
                        durationSeconds: normalizedDurationSeconds,
                        startFrame: referencePayload,
                        endFrame: endFramePayload,
                    }), ...(shotFit && resolutionApi ? { quality: resolutionApi as '720p' | '1080p' } : {}) }, { onProgress: (message) => console.log(`Filming Shot ${shot.shot}: ${message}`) });
                }
                if (activeVideoModel === 'custom-video') {
                    return generateWithCustomVideoAdapter(getCustomVideoAdapterConfig(), {
                        prompt: candidateMotionPrompt,
                        durationSeconds: normalizedDurationSeconds,
                        aspectRatio: referenceAspectRatio,
                        imageBase64: referencePayload?.base64,
                        imageMimeType: referencePayload?.mimeType,
                        ...(shotFit && resolutionApi ? { quality: resolutionApi === '720p' ? '720' as const : '1080' as const } : {}),
                    }, { onProgress: (message) => console.log(`Filming Shot ${shot.shot}: ${message}`) });
                }
                if (activeVideoModel === 'grok-video') {
                    const publicImageUrl = referenceImageUrl && /^https?:\/\//.test(referenceImageUrl) ? referenceImageUrl : undefined;
                    return generateVideoWithGrok({
                        prompt: lockFilmingPrompt(shot, [candidateMotionPrompt, veoElementsHint].filter(Boolean).join(' '), burstPrompt),
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p',
                        imageUrl: publicImageUrl,
                        onProgress: (msg) => console.log(`Filming Shot ${shot.shot}: ${msg}`),
                    });
                }
                if (activeVideoModel === 'ltx-audio') {
                    if (!voiceoverPayload) {
                        throw new Error('LTX Audio-to-Video requires a voiceover audio track.');
                    }
                    return generateVideoWithLtxAudioToVideo(voiceoverPayload, {
                        prompt: candidateMotionPrompt,
                        image: referencePayload,
                        duration: normalizedDurationSeconds as 6 | 8 | 10,
                        resolution: resolutionApi as '720p' | '1080p' | '1440p' | '2160p',
                    });
                }
                if (activeVideoModel === 'wan-v27-t2v-fal') {
                    return generateVideoWithFalWanV27Text(candidateMotionPrompt, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '720p' | '1080p',
                        audio: voiceoverPayload,
                    });
                }
                if (activeVideoModel === 'kling-v3-pro-t2v-fal') {
                    return generateVideoWithFalKlingV3Text(candidateMotionPrompt, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: klingAspectRatio,
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (klingGenerateAudio),
                        negativePrompt: klingNegative || undefined,
                        cfgScale: normalizedKlingCfg,
                        voiceIds: klingVoiceIds.length > 0 ? klingVoiceIds : undefined,
                        multiPrompt: klingMultiPrompt.length > 0 ? klingMultiPrompt : undefined,
                        shotType: klingShotType,
                        elements: resolvedKlingBindings.elements,
                        referenceImages: resolvedKlingBindings.referenceImages,
                    });
                }
                if (activeVideoModel === 'ltx-23-local') {
                    return runLocalModel('ltx-23-local', referencePayload ? 'i2v' : 't2v', {
                        prompt: candidateMotionPrompt,
                        width: 1280,
                        height: 720,
                        durationSeconds: normalizedDurationSeconds,
                        fps: 24,
                        images: referencePayload ? [referencePayload] : undefined,
                    }, (message) => console.log(`Filming Shot ${shot.shot}: ${message}`));
                }
                if (isVeoPageModel(activeVideoModel)) {
                    return generateVideoWithVeo(
                        lockFilmingPrompt(shot, [candidateMotionPrompt, veoElementsHint].filter(Boolean).join(' '), burstPrompt),
                        (msg) => console.log(`Filming Shot ${shot.shot}: ${msg}`),
                        // Veo makes 16:9 or 9:16 only: a tall project or shot gets 9:16, anything else 16:9.
                        (resolveFilmingDeliveryAspectRatio() || resolveShotEffectiveAspectRatio(shot)) === '9:16' ? '9:16' : '16:9',
                        referencePayload,
                        VEO_API_MODEL[activeVideoModel],
                        resolutionApi as '720p' | '1080p' | undefined,
                        // Veo on Replicate has an off switch for its sound; a Sound policy that allows none turns it off (plan 56).
                        audioFx.allowModelAudio ? undefined : false
                    );
                }
                if (activeVideoModel === 'seedance') {
                    return generateVideoWithSeedance(candidateMotionPrompt, referencePayload);
                }
                if (activeVideoModel === 'seedance-2-fal') {
                    if (!referencePayload) {
                        throw new Error('Seedance 2.0 requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalSeedanceImage(candidateMotionPrompt, referencePayload, {
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (true),
                    });
                }
                if (activeVideoModel === 'seedance-2-omni-fal') {
                    if (seedanceOmniImagePayloads.length === 0 && seedanceOmniVideoPayloads.length === 0) {
                        throw new Error('Seedance 2.0 Omni requires a storyboard/start frame or context references.');
                    }
                    return generateVideoWithFalSeedanceReference(candidateMotionPrompt, {
                        images: seedanceOmniImagePayloads.length > 0 ? seedanceOmniImagePayloads : undefined,
                        videos: seedanceOmniVideoPayloads.length > 0 ? seedanceOmniVideoPayloads : undefined,
                        audios: voiceoverPayload ? [voiceoverPayload] : undefined,
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (Boolean(voiceoverPayload)),
                    });
                }
                if (activeVideoModel === 'seedance-25-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('Seedance 2.5 requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalSeedance25Image(candidateMotionPrompt, referencePayload, {
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        resolution: resolutionApi as '480p' | '720p' | '1080p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (true),
                    });
                }
                if (activeVideoModel === 'minimax-h3-reference-fal') {
                    // H3 names references "Image 1", "Image 2" … in the order they are sent.
                    const imageNames = [
                        ...(referenceImageUrl ? ['start frame (pose, framing, moment)'] : []),
                        ...contextReferenceImages.map((ref, index) => ref.name || `Reference ${index + 1}`),
                    ].slice(0, 9);
                    const imageMap = imageNames.map((name, index) => `Image ${index + 1} = ${name}`).join('; ');
                    return generateVideoWithFalMinimaxH3Reference(`${candidateMotionPrompt}\n\nREFERENCE IMAGES: ${imageMap}.`, {
                        images: seedanceOmniImagePayloads.slice(0, 9),
                        duration: normalizedDurationSeconds,
                        aspectRatio: (shot.burstFrame?.aspectRatio as FalMinimaxH3AspectRatio | undefined) || 'adaptive',
                        resolution: resolutionApi as FalMinimaxH3Resolution,
                        promptExpansion: burstPrompt ? 'disabled' : 'balanced',
                    });
                }
                if (activeVideoModel === 'seedance-25-ref-fal') {
                    if (seedanceOmniImagePayloads.length === 0 && seedanceOmniVideoPayloads.length === 0) {
                        throw new Error('Seedance 2.5 Omni requires a storyboard/start frame or context references.');
                    }
                    return generateVideoWithFalSeedance25Reference(candidateMotionPrompt, {
                        images: seedanceOmniImagePayloads.length > 0 ? seedanceOmniImagePayloads : undefined,
                        videos: seedanceOmniVideoPayloads.length > 0 ? seedanceOmniVideoPayloads : undefined,
                        audios: voiceoverPayload ? [voiceoverPayload] : undefined,
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p' | '1080p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (Boolean(voiceoverPayload)),
                    });
                }
                if (activeVideoModel === 'seedance-25-t2v-fal') {
                    return generateVideoWithFalSeedance25Text(candidateMotionPrompt, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p' | '1080p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (true),
                    });
                }
                if (activeVideoModel === 'pixverse-c1-ref-fal') {
                    if (pixverseReferencePayloads.length === 0) {
                        throw new Error('PixVerse C1 Reference requires a storyboard/start frame or context references.');
                    }
                    return generateVideoWithFalPixverseC1Reference(candidateMotionPrompt, pixverseReferencePayloads, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '720p' | '1080p',
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (false),
                    });
                }
                if (activeVideoModel === 'wan-i2v') {
                    if (!referencePayload) {
                        throw new Error('Wan 2.2 I2V Fast requires a storyboard or start frame.');
                    }
                    return generateVideoWithWanI2V(candidateMotionPrompt, referencePayload, {
                        fps: 16,
                        numFrames: Math.max(33, Math.round(normalizedDurationSeconds * 16) + 1),
                    });
                }
                if (activeVideoModel === 'wan-v27-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('WAN 2.7 I2V requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalWanV27Image(candidateMotionPrompt, referencePayload, {
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '720p' | '1080p',
                        audio: voiceoverPayload,
                    });
                }
                if (activeVideoModel === 'ltx-23-fast') {
                    return generateVideoWithLtx23Fast(candidateMotionPrompt, {
                        image: referencePayload,
                        lastFrameImage: endFramePayload,
                        aspectRatio: ltxAspectRatio,
                        duration: normalizedDurationSeconds as 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20,
                        resolution: resolutionApi as '1080p' | '2k' | '4k',
                        fps: ltxFps,
                    });
                }
                if (activeVideoModel === 'ltx-23-pro') {
                    return generateVideoWithLtx23Pro(candidateMotionPrompt, {
                        image: referencePayload,
                        lastFrameImage: endFramePayload,
                        audio: voiceoverPayload,
                        task: voiceoverPayload ? 'audio_to_video' : referencePayload ? 'image_to_video' : 'text_to_video',
                        aspectRatio: ltxAspectRatio,
                        duration: normalizedDurationSeconds as 6 | 8 | 10,
                        resolution: resolutionApi as '1080p' | '2k' | '4k',
                        fps: ltxFps,
                        cameraMotion: ltxCameraMotion,
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (ltxGenerateAudio),
                    });
                }
                if (activeVideoModel === 'p-video') {
                    return generateVideoWithPVideo(candidateMotionPrompt, {
                        image: referencePayload,
                        audio: voiceoverPayload,
                        duration: normalizedDurationSeconds,
                        aspectRatio: pVideoAspectRatio,
                        resolution: resolutionApi as '720p' | '1080p',
                        fps: pVideoFps,
                        draftMode: pVideoDraftMode,
                        promptUpsampling: pVideoPromptUpsampling,
                    });
                }
                if (activeVideoModel === 'kling-motion') {
                    if (!referencePayload) {
                        throw new Error('Kling Motion Control requires a storyboard or start frame.');
                    }
                    if (!resolvedMotionReferenceUrl) {
                        throw new Error('Kling Motion Control requires a reference video.');
                    }
                    const refResponse = await fetch(resolvedMotionReferenceUrl);
                    const refBlob = await refResponse.blob();
                    const refMimeType = refBlob.type || 'video/mp4';
                    const refBase64 = await fileToBase64(new File([refBlob], 'motion_ref.mp4', { type: refMimeType }));
                    return generateVideoWithKlingMotionControl(
                        candidateMotionPrompt,
                        referencePayload,
                        { base64: refBase64, mimeType: refMimeType },
                        {
                            mode: shot.motionControlMode || 'std',
                            characterOrientation: shot.motionControlOrientation || 'image',
                            keepOriginalSound: shot.motionControlKeepSound ?? false
                        }
                    );
                }
                if (activeVideoModel === 'kling-25') {
                    if (!referencePayload) {
                        throw new Error('Kling 2.5 Turbo requires a storyboard or start frame.');
                    }
                    return generateVideoWithKling(candidateMotionPrompt, referencePayload);
                }
                if (activeVideoModel === 'kling-o3-pro-fal') {
                    const referenceVideo = resolvedMotionReferenceUrl
                        ? await getBase64FromUrl(resolvedMotionReferenceUrl)
                        : undefined;
                    if (klingUseReferenceVideoForO3 && !referenceVideo) {
                        throw new Error('Kling O3 Pro reference mode requires a reference video.');
                    }
                    if (!referencePayload) {
                        throw new Error('Kling O3 Pro requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalKlingO3(candidateMotionPrompt, referencePayload, {
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (klingGenerateAudio),
                        aspectRatio: klingAspectRatio,
                        multiPrompt: klingMultiPrompt.length > 0 ? klingMultiPrompt : undefined,
                        shotType: klingShotType === 'static' ? 'static' : 'dynamic',
                        referenceImages: resolvedKlingBindings.referenceImages,
                        elements: resolvedKlingBindings.elements,
                        referenceVideo: klingUseReferenceVideoForO3 ? referenceVideo : undefined,
                    });
                }
                if (activeVideoModel === 'kling-v3-pro-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('Kling v3 Pro I2V requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalKlingV3Image(candidateMotionPrompt, referencePayload, {
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        aspectRatio: klingAspectRatio,
                        generateAudio: !burstPrompt && audioFx.allowModelAudio && (klingGenerateAudio),
                        negativePrompt: klingNegative || undefined,
                        cfgScale: normalizedKlingCfg,
                        voiceIds: klingVoiceIds.length > 0 ? klingVoiceIds : undefined,
                        multiPrompt: klingMultiPrompt.length > 0 ? klingMultiPrompt : undefined,
                        shotType: klingShotType,
                        elements: resolvedKlingBindings.elements,
                        referenceImages: resolvedKlingBindings.referenceImages,
                    });
                }
                // Models added from the Make Video page (APP-458), called the way that page calls them.
                const addedVideoAspect = pickAddedVideoAspect(activeVideoModel, resolveFilmingDeliveryAspectRatio() || resolveShotEffectiveAspectRatio(shot));
                const addedVideoAudio = !burstPrompt && audioFx.allowModelAudio;
                const fiveAspects = addedVideoAspect as '16:9' | '9:16' | '1:1' | '4:3' | '3:4';
                if (activeVideoModel === 'flux-3-t2v-fal') {
                    return generateVideoWithFalFlux3Text(candidateMotionPrompt, { duration: normalizedDurationSeconds, aspectRatio: fiveAspects, resolution: resolutionApi as FalFlux3VideoResolution, audio: addedVideoAudio });
                }
                if (activeVideoModel === 'flux-3-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('FLUX.3 Video (Image-to-Video) requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalFlux3Image(candidateMotionPrompt, referencePayload, { duration: normalizedDurationSeconds, aspectRatio: fiveAspects, resolution: resolutionApi as FalFlux3VideoResolution, audio: addedVideoAudio });
                }
                if (activeVideoModel === 'happy-horse-t2v-fal') {
                    return generateVideoWithFalHappyHorseText(candidateMotionPrompt, { duration: normalizedDurationSeconds, aspectRatio: fiveAspects, resolution: resolutionApi as '720p' | '1080p' });
                }
                if (activeVideoModel === 'happy-horse-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('Happy Horse 1.0 (Image-to-Video) requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalHappyHorseImage(candidateMotionPrompt, referencePayload, { duration: normalizedDurationSeconds, resolution: resolutionApi as '720p' | '1080p' });
                }
                if (activeVideoModel === 'kling-26') {
                    return generateVideoWithKling26(candidateMotionPrompt, {
                        startImage: referencePayload,
                        aspectRatio: addedVideoAspect as '16:9' | '9:16' | '1:1',
                        duration: normalizedDurationSeconds >= 8 ? 10 : 5,
                        generateAudio: addedVideoAudio,
                    });
                }
                const addedMachgenModel = MACHGEN_HUB_VIDEO_IDS[activeVideoModel];
                if (addedMachgenModel) {
                    return generateVideoWithMachgen(addedMachgenModel, candidateMotionPrompt, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: addedVideoAspect,
                        startImage: referencePayload,
                        endImage: referencePayload && MACHGEN_VIDEO_MODELS[addedMachgenModel].endFrame ? endFramePayload : undefined,
                    });
                }
                if (isFalCatalogVideoModel(activeVideoModel) || higgsfieldHostsVideoModel(activeVideoModel)) {
                    const catalogEntry = getFalVideoCatalogEntry(activeVideoModel) || DOP_ENTRY;
                    if (!referencePayload && !catalogEntry.paths.text && activeVideoModel !== 'higgsfield-dop-lite') {
                        throw new Error(`${catalogEntry.label} requires a storyboard or start frame.`);
                    }
                    if (!referencePayload && activeVideoModel === 'higgsfield-dop-lite') {
                        throw new Error('Higgsfield DoP needs a storyboard or start frame.');
                    }
                    return generateCatalogVideo(activeVideoModel, candidateMotionPrompt, {
                        image: referencePayload,
                        endImage: endFramePayload,
                        duration: normalizedDurationSeconds,
                        aspectRatio: pickCatalogAspect(catalogEntry, resolveFilmingDeliveryAspectRatio() || resolveShotEffectiveAspectRatio(shot)),
                        resolution: resolutionApi,
                        audio: !burstPrompt,
                        negativePrompt: klingNegative || undefined,
                    });
                }
                if (activeVideoModel === 'grok-imagine-i2v-fal') {
                    if (!referencePayload) {
                        throw new Error('Grok Imagine I2V requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalGrokImagineI2V(candidateMotionPrompt, referencePayload, {
                        duration: normalizedDurationSeconds,
                        aspectRatio: '16:9',
                        resolution: resolutionApi as '480p' | '720p',
                    });
                }
                if (activeVideoModel === 'aurora-fal') {
                    if (!voiceoverPayload) {
                        throw new Error('Creatify Aurora requires a voiceover audio track.');
                    }
                    if (!referencePayload) {
                        throw new Error('Creatify Aurora requires a storyboard or start frame.');
                    }
                    return generateVideoWithFalCreatifyAurora(
                        referencePayload,
                        voiceoverPayload,
                        { prompt: candidateMotionPrompt, resolution: resolutionApi as '480p' | '720p' }
                    );
                }
                return generateVideoWithLtx(candidateMotionPrompt, {
                    image: referencePayload,
                    duration: normalizedDurationSeconds as 6 | 8 | 10 | 12 | 14 | 16 | 18 | 20,
                    resolution: resolutionApi as '1080p' | '2k' | '4k' | undefined,
                });
            };

            const reviewVideoAttempt = async (candidateUrl: string, candidatePrompt: string) => {
                if (!shouldReviewFilmingContinuity) return null;
                try {
                    const nextShots = shotPrompts.map((entry) => (
                        entry.shot === shotNumber
                            ? {
                                ...entry,
                                motionPrompt: candidatePrompt,
                                filmingContinuityRefinedPrompt: candidatePrompt !== originalMotionPrompt ? candidatePrompt : undefined,
                                videoUrl: candidateUrl,
                                isFilming: false,
                            }
                            : entry
                    ));
                    const result = await handleRunGeminiContinuityReview([shotNumber], {
                        silent: true,
                        nextShots,
                        mode: 'rendered',
                    });
                    return result.shotReviews?.[0]?.review || null;
                } catch (reviewError) {
                    console.warn(`Gemini Continuity Review failed for shot ${shotNumber}.`, reviewError);
                    const reviewNotice = geminiStepAnnouncer('review', reviewError);
                    if (reviewNotice) notify(reviewNotice, { tone: geminiNoticeTone(reviewError) });
                    if (isGeminiLimitError(reviewError)) markGeminiQuotaHit();
                    return null;
                }
            };

            const attemptResults: Array<{
                promptText: string;
                video: MediaItem;
                review: ShotContinuityReview | null;
                refinementSummary?: string;
            }> = [];

            let promptText = shot.filmingContinuityRefinedPrompt?.trim() || originalMotionPrompt;
            let bestAttemptIndex = -1;
            const totalAttempts = shouldAutoRefineFilmingContinuity ? FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS : 1;

            for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
                // A refine pass is another paid clip: it is held to the same spending limits as the first one (the batch counted that one).
                if (attempt > 1) {
                    const gate = checkSpend({ provider: videoModel });
                    if (!gate.ok) {
                        setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, analysisNotes: [...(s.analysisNotes || []).filter((note) => !note.startsWith('Refinement stopped')), `Refinement stopped after ${attempt - 1} clip${attempt === 2 ? '' : 's'}: ${gate.reason || 'the spending limit was reached.'} The best clip so far is kept.`] } : s));
                        break;
                    }
                    recordSpend({ provider: videoModel });
                }
                const ratioAwarePrompt = applyFilmingAspectRatioToPrompt(promptText, shot);
                const renderedVideo = await renderVideoAttempt(ratioAwarePrompt);
                const review = await reviewVideoAttempt(renderedVideo.url, ratioAwarePrompt);
                attemptResults.push({
                    promptText: ratioAwarePrompt,
                    video: renderedVideo,
                    review,
                });

                const currentIndex = attemptResults.length - 1;
                const currentScore = review?.score ?? -1;
                const bestScore = bestAttemptIndex >= 0 ? (attemptResults[bestAttemptIndex].review?.score ?? -1) : -1;
                if (bestAttemptIndex === -1 || currentScore >= bestScore) {
                    bestAttemptIndex = currentIndex;
                }

                if (!shouldAutoRefineFilmingContinuity || !review || review.status === 'aligned' || attempt >= totalAttempts) {
                    break;
                }

                try {
                    const refinement = await refineFilmingPromptForContinuity({
                        script: storyBible.script,
                        projectTitle: storyBible.title,
                        projectStyle: storyBible.selectedStyle,
                        currentPrompt: promptText,
                        shot: {
                            shot: shot.shot,
                            description: shot.description,
                            prompt: shot.prompt,
                            environment: shot.environment,
                            characters: shot.characters,
                            products: shot.products,
                            wardrobe: getOutfitLabelsForShot(shot),
                            contextReferences: runtimeContextReferences.map((ref) => ({
                                name: ref.name,
                                purpose: ref.purpose,
                                tag: ref.tag,
                            })),
                            usePreviousShotContext: shot.usePreviousShotContext,
                            hasStartFrame: Boolean(referenceImageUrl),
                            hasEndFrame: Boolean(shot.endFrameUrl),
                            hasMotionReference: Boolean(resolvedMotionReferenceCandidates[0]?.videoUrl),
                        },
                        previousShot: previousShot
                            ? {
                                shot: previousShot.shot,
                                description: previousShot.description,
                                prompt: previousShot.prompt,
                                environment: previousShot.environment,
                                characters: previousShot.characters,
                                wardrobe: getOutfitLabelsForShot(previousShot),
                            }
                            : null,
                        review,
                    });

                    attemptResults[currentIndex].refinementSummary = refinement.summary;
                    const nextPrompt = refinement.refinedPrompt?.trim();
                    if (!refinement.shouldRetry || !nextPrompt || nextPrompt === promptText.trim()) {
                        break;
                    }
                    promptText = nextPrompt;
                } catch (refinementError) {
                    console.warn(`Filming continuity auto-refine failed for shot ${shotNumber}.`, refinementError);
                    break;
                }
            }

            const bestAttempt = attemptResults[Math.max(0, bestAttemptIndex)];
            const attemptedUrls = attemptResults.map((entry) => entry.video.url);
            // The sound policy allows no model sound, and not every model has a switch for it: a clip that still has some is cleared (APP-558).
            const silenced = audioFx.allowModelAudio ? null : await silenceClip(bestAttempt.video.url, getBase64FromUrl, window.electron?.media?.stripAudioData);
            const chosenUrl = silenced ? silenced.url : bestAttempt.video.url;
            if (silenced?.removed) {
                attemptedUrls[attemptedUrls.indexOf(bestAttempt.video.url)] = silenced.kept ?? bestAttempt.video.url;
                attemptedUrls.push(silenced.url);
            }
            const soundNote = silenced ? silenceNote(silenced) : '';
            const refinementSummary = bestAttempt.review
                ? `Filming Continuity Auto-Refine: ${bestAttempt.review.status} ${bestAttempt.review.score}% after ${attemptResults.length} pass${attemptResults.length === 1 ? '' : 'es'}. ${bestAttempt.refinementSummary || bestAttempt.review.summary}`
                : attemptResults.length > 1
                    ? `Filming Continuity Auto-Refine: completed ${attemptResults.length} passes without a review score.`
                    : '';

            const withNewClip = (entry: ShotPrompt): ShotPrompt => {
                    if (entry.shot !== shotNumber) return entry;
                    const nextVersions = [...(entry.videoVersions || [])];
                    attemptedUrls.forEach((url) => {
                        if (!nextVersions.includes(url)) {
                            nextVersions.push(url);
                        }
                    });
                    const cleanedNotes = (entry.analysisNotes || []).filter((item) => !item.startsWith('Filming Continuity Auto-Refine') && !item.startsWith(CHAIN_NOTE_PREFIX));
                    // A start frame or choice the user changed while the clip was filming stays as they left it.
                    const untouched = entry.startFrameUrl === chainStartShot.startFrameUrl && entry.frameChain === chainStartShot.frameChain;
                    return {
                        ...entry,
                        ...(untouched ? chain.patch : {}),
                        videoUrl: chosenUrl,
                        videoVersions: nextVersions,
                        selectedVideoIndex: nextVersions.indexOf(chosenUrl),
                        // A new clip: what was removed from an earlier one says nothing about this one.
                        audioRemoved: silenced?.removed || undefined,
                        // The prompt asked the model for no music (Music: Build from my cues or No music, or a Sound policy without music).
                        filmedNoMusic: audioFx.allowModelAudio && !audioFx.music ? true : undefined,
                        motionPrompt: bestAttempt.promptText,
                        isFilming: false,
                        filmingContinuityRefinedPrompt: bestAttempt.promptText !== originalMotionPrompt ? bestAttempt.promptText : undefined,
                        filmingContinuityRefinementSummary: refinementSummary || undefined,
                        filmingContinuityRefinementPasses: attemptResults.length,
                        analysisNotes: [
                            ...(refinementSummary ? upsertFilmingContinuityAutoRefineNote(cleanedNotes, refinementSummary) : cleanedNotes).filter((item) => !item.startsWith(SOUND_NOTE_PREFIX)),
                            ...(soundNote ? [soundNote] : []),
                            ...(chain.note ? [chain.note] : []),
                        ],
                    };
            };
            chainShotsRef.current = chainShotsRef.current.map(withNewClip);
            setShotPrompts((prev) => {
                return applyGeminiContinuityReviewToShots(
                    prev.map(withNewClip),
                    bestAttempt.review ? [{ shot: shotNumber, review: bestAttempt.review }] : [],
                    [shotNumber],
                );
            });

            if (attemptResults.length > 1) {
                if (bestAttempt.review) {
                    pushUiStatus(`Shot ${formatShotLabel(shot)} auto-refined to ${bestAttempt.review.score}% filmed continuity after ${attemptResults.length} passes.`);
                } else {
                    pushUiStatus(`Shot ${formatShotLabel(shot)} ran ${attemptResults.length} filmed continuity passes.`);
                }
            }
            return true;
        } catch (e) {
            console.error(e);
            setShotPrompts(prev => prev.map(s => s.shot === shotNumber ? { ...s, isFilming: false } : s));
            const msg = e instanceof Error ? e.message : String(e);
            if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
                handleError(e);
            } else {
                setError(`Failed to film Shot ${shotNumber}: ${msg}`);
            }
            return false;
        }
    };

    // Director Mode Handlers
    // MCP (project_burst_frame_* tools): read / set / clear a shot's Burst Frame while the Project Space is open.
    const burstLiveRef = useRef({ shotPrompts, references, save: saveShotBurstFrame, film: handleGenerateShotVideo, open: setBurstShotNumber });
    burstLiveRef.current = { shotPrompts, references, save: saveShotBurstFrame, film: handleGenerateShotVideo, open: setBurstShotNumber };
    useEffect(() => registerLiveCommands({
        'project.burst.get': (args) => {
            const list = burstLiveRef.current.shotPrompts;
            const wanted = typeof args.shot === 'number' ? list.filter((entry) => entry.shot === args.shot) : list;
            return {
                shots: wanted.map((entry) => ({
                    shot: entry.shot,
                    label: entry.shotLabel || `Shot ${entry.shot}`,
                    hasFrame: Boolean(shotStartFrame(entry)),
                    sceneReferences: sceneConceptReferences(entry, list, burstLiveRef.current.references).map((ref) => ref.name),
                    burst: entry.burstFrame ? { source: entry.burstFrame.source ?? 'start-frame', references: (entry.burstFrame.references || []).map((ref) => ref.name), aspectRatio: entry.burstFrame.aspectRatio ?? null, updatedAt: entry.burstFrame.updatedAt ?? null, promptChars: entry.burstFrame.prompt.length, check: checkBurstFramePrompt(entry.burstFrame.prompt) } : null,
                })),
            };
        },
        'project.burst.set': (args) => {
            const shotNumber = Number(args.shot);
            const target = burstLiveRef.current.shotPrompts.find((entry) => entry.shot === shotNumber);
            if (!target) throw new Error(`Shot ${String(args.shot)} not found (see project_list_shots).`);
            if (args.clear === true) {
                burstLiveRef.current.save(shotNumber, null);
                return { shot: shotNumber, burst: null };
            }
            const projectRefs = burstLiveRef.current.references;
            let refs: BurstReference[];
            if (Array.isArray(args.references)) {
                refs = (args.references as unknown[]).map((key) => {
                    const wanted = String(key).trim().toLowerCase();
                    const ref = projectRefs.find((entry) => entry.id === key || entry.name.trim().toLowerCase() === wanted);
                    const burst = ref ? conceptReferenceToBurst(ref) : null;
                    if (!burst) throw new Error(`Reference "${String(key)}" not found or has no image (see project_list_references).`);
                    return burst;
                });
            } else {
                refs = sceneConceptReferences(target, burstLiveRef.current.shotPrompts, projectRefs);
            }
            const source = args.source === 'references' ? 'references' as const : 'start-frame' as const;
            if (source === 'references' && refs.length === 0) throw new Error('source "references" needs at least one reference image.');
            if (source === 'start-frame' && !shotStartFrame(target) && refs.length === 0) throw new Error(`Shot ${shotNumber} has no frame: pass source "references" with references.`);
            const { prompt, aspectRatio } = burstPromptFromArgs({ ...args, referenceNames: undefined, references: undefined });
            const finalPrompt = typeof args.prompt === 'string' && args.prompt.trim()
                ? prompt
                : burstPromptFromArgs({ ...args, source, referenceRefs: refs }).prompt;
            burstLiveRef.current.save(shotNumber, { prompt: finalPrompt, aspectRatio, references: refs, source });
            if (args.showDialog === true) burstLiveRef.current.open(shotNumber);
            return { shot: shotNumber, source, hasFrame: Boolean(shotStartFrame(target)), references: refs.map((ref) => ref.name), promptChars: finalPrompt.length, check: checkBurstFramePrompt(finalPrompt), aspectRatio: aspectRatio ?? null };
        },
        'project.burst.dialog': (args) => {
            burstLiveRef.current.open(typeof args.shot === 'number' ? args.shot : burstLiveRef.current.shotPrompts[0]?.shot ?? null);
            return { open: true };
        },
    }), []);

    const handleRunDirector = async (runOptions?: { background?: boolean; onProgress?: (message: string) => void }) => {
        const background = Boolean(runOptions && typeof runOptions === 'object' && 'background' in runOptions && runOptions.background);
        const report = (message: string | false) => {
            if (background) { if (message && runOptions?.onProgress) runOptions.onProgress(message); return; }
            setIsLoading(message);
        };
        if (!storyBible.script) {
            const message = "Please write or generate a script first.";
            setError(message);
            return null;
        }
        if (directorSceneSelectionEnabled && directorSceneScope.parseError) {
            setError(directorSceneScope.parseError);
            return null;
        }

        const scopedForFeature = directorSceneSelectionEnabled && directorSceneScope.isScoped;
        const scriptForDirector = scopedForFeature
            ? directorSceneScope.scopedScript
            : storyBible.script;
        if (!scriptForDirector || !scriptForDirector.trim()) {
            const message = "Please write or generate a script first.";
            setError(message);
            return null;
        }

        report(scopedForFeature
            ? `Director Agent is analyzing ${directorSceneScope.summary}... (This may take a moment)`
            : "Director Agent is analyzing script... (This may take a moment)");
        setIsDirecting(true);
        try {
            const style = styleForWriters(stylePrompt.trim() || (visualStyle || storyBible.selectedStyle || '').trim());
            const moodboardRefs = Array.from(new Set((storyBible.moodboard || []).map((m) => (m.label || '').trim()).filter(Boolean))).slice(0, 12);
            const namedRefs = (types: ReferenceItem['type'][]) => references
                .filter((ref) => types.includes(ref.type) && ref.name?.trim())
                .map((ref) => ({ name: ref.name.trim(), description: (ref.description || ref.prompt || '').trim() || undefined }));
            const conceptCharacters = namedRefs(['character']);
            const knownCharacters = new Set(conceptCharacters.map((item) => item.name.toLowerCase()));
            const bibleCharacters = (storyBible.characters || [])
                .filter((c) => c.name?.trim() && !knownCharacters.has(c.name.trim().toLowerCase()))
                .map((c) => ({ name: c.name.trim(), description: c.description?.trim() || undefined }));

            const context = {
                style: style || undefined,
                characters: [...conceptCharacters, ...bibleCharacters],
                environments: namedRefs(['environment']),
                props: namedRefs(['prop', 'product']),
                references: moodboardRefs.length ? moodboardRefs : undefined,
                aspectRatio: referenceAspectRatio,
                productionFormat: storyBible.productionFormat,
                commercialSubject: storyBible.commercialSubject,
            };
            const treatment = await generateViMaxStoryboardSceneByScene(
                scriptForDirector,
                context,
                (msg) => report(msg),
            );
            const remappedTreatment = scopedForFeature
                ? {
                    ...treatment,
                    shots: (() => {
                        // The single-pass director returns no scene numbers; scoped shots still belong to the scoped scene(s).
                        const fallbackScene = directorSceneScope.selectedSceneNumbers[0];
                        const perScene = new Map<number, number>();
                        return (treatment.shots || []).map((shot, index) => {
                        const mapped = mapDirectorScopedSceneNumber(
                            Number.isFinite(shot.sceneNumber) ? Number(shot.sceneNumber) : undefined,
                        );
                        const mappedSceneNumber = Number.isFinite(mapped) ? mapped : fallbackScene;
                        const nextInScene = (perScene.get(Number(mappedSceneNumber)) || 0) + 1;
                        perScene.set(Number(mappedSceneNumber), nextInScene);
                        const sceneShotNumber = Number.isFinite(shot.sceneShotNumber)
                            ? Number(shot.sceneShotNumber)
                            : nextInScene;
                        return {
                            ...shot,
                            shotNumber: Number.isFinite(shot.shotNumber) ? Number(shot.shotNumber) : index + 1,
                            sceneNumber: mappedSceneNumber,
                            sceneShotNumber,
                            shotLabel: Number.isFinite(mappedSceneNumber) && Number.isFinite(sceneShotNumber)
                                ? `${Number(mappedSceneNumber)}.${Number(sceneShotNumber)}`
                                : shot.shotLabel,
                        };
                        });
                    })(),
                }
                : treatment;
            const coveredScenes = Array.from(new Set((remappedTreatment.shots || [])
                .map((shot) => Number(shot.sceneNumber))
                .filter((value) => Number.isFinite(value))));
            remappedTreatment.coverage = { scope: scopedForFeature ? 'scenes' : 'all', sceneNumbers: coveredScenes };
            const validation = validateDirectorTreatment(remappedTreatment);
            if (!validation.ok || !validation.treatment) {
                throw new Error(`The Director returned an invalid plan. Nothing was changed. ${validation.errors.join(' ')}`);
            }
            const validatedTreatment = validation.treatment;
            if (validatedTreatment.warnings?.length) {
                setError(validatedTreatment.warnings.join(' '));
            }
            setDirectorTreatment(validatedTreatment);
            persistDirectorStoryboardSnapshot({
                treatment: validatedTreatment,
                source: 'auto',
            });
            return validatedTreatment;
        } catch (e) {
            handleError(e);
            return null;
        } finally {
            report(false);
            setIsDirecting(false);
        }
    };

    const handleApplyDirectorToStoryboard = (explicitTreatment?: DirectorTreatment | unknown) => {
        const explicit = explicitTreatment && typeof explicitTreatment === 'object' && Array.isArray((explicitTreatment as DirectorTreatment).shots)
            ? (explicitTreatment as DirectorTreatment)
            : null;
        const fallbackSnapshot = activeDirectorSnapshotId
            ? directorStoryboardSnapshots.find((entry) => entry.id === activeDirectorSnapshotId) || directorStoryboardSnapshots[0]
            : directorStoryboardSnapshots[0];
        const treatmentToApply = explicit || directorTreatment || fallbackSnapshot?.treatment || null;

        if (!treatmentToApply) {
            setError('Run the Director Pass first to create a treatment.');
            return { shotCount: 0 };
        }

        const validation = validateDirectorTreatment(treatmentToApply);
        if (!validation.ok || !validation.treatment) {
            setError(`This shot plan is invalid and was not applied. ${validation.errors.join(' ')}`);
            return { shotCount: 0 };
        }
        const validatedTreatment = validation.treatment;

        if (!directorTreatment && fallbackSnapshot) {
            setDirectorTreatment(fallbackSnapshot.treatment);
            setActiveDirectorSnapshotId(fallbackSnapshot.id);
        }

        // Map director shots to project ShotPrompt structure
        const mappedShots: ShotPrompt[] = validatedTreatment.shots.map((shot) => ({
            shot: shot.shotNumber,
            sceneNumber: shot.sceneNumber,
            sceneShotNumber: shot.sceneShotNumber,
            shotLabel: shot.shotLabel || (Number.isFinite(shot.sceneNumber) && Number.isFinite(shot.sceneShotNumber)
                ? `${shot.sceneNumber}.${shot.sceneShotNumber}`
                : undefined),
            sceneSlugline: shot.sceneSlugline,
            prompt: shot.prompt,
            description: shot.description,
            characters: shot.characters || [],
            environment: shot.environment?.trim() || null,
            // The same words-to-fields rule the agent tools use (APP-193): "dolly in" sets the movement dropdown, not only text.
            ...directorMovementFields(shot.cameraMovement),
            shotTypePresetId: resolveShotTypePresetId(shot.shotTypePresetId) || shot.shotTypePresetId,
            lightingPresetId: resolveLightingPresetId(shot.lightingPresetId) || shot.lightingPresetId,
            cameraAngle: shot.cameraAngle,
            visualTriggers: shot.visualTriggers || [],
            imageUrl: undefined,
            videoUrl: undefined,
            isGenerating: false,
            isFilming: false,
            cameraPresetId: undefined,
            lensPresetId: undefined,
        }));

        const alignedShots = mappedShots.map((shot) => {
            const aligned = alignShotToConcept(shot, references);
            return {
                ...aligned,
                contextReferences: buildContextReferencesFromConcept(aligned, references),
            };
        });

        // Replace exactly the scenes this treatment covers (not the current selection); a whole-script run also replaces unnumbered shots.
        const treatmentScenes = Array.from(new Set(alignedShots.map((shot) => shot.sceneNumber).filter((value): value is number => Number.isFinite(value)))).sort((a, b) => a - b);
        const replaceOptions = { replaceUnnumbered: validatedTreatment.coverage?.scope === 'all' };
        const replacedShots = treatmentScenes.length > 0 ? shotsReplacedByMerge(shotPrompts, treatmentScenes, replaceOptions) : shotPrompts;
        const replacedWithMedia = replacedShots.filter((shot) => shot.imageUrl || shot.videoUrl).length;
        const preserved = preserveShotProductionData(replacedShots, alignedShots);
        const merged = mergeShotsIntoScenes(shotPrompts, preserved.shots, treatmentScenes, replaceOptions);
        setPendingDirectorApply({
            shots: preserved.shots,
            merged,
            treatmentScenes,
            replacedCount: replacedShots.length,
            replacedWithMedia,
            preservedCount: preserved.preserved,
            scoped: validatedTreatment.coverage?.scope === 'scenes',
            ruleFindings: planFindings(preserved.shots.map(ruleShotOf)),
        });
        return { shotCount: alignedShots.length, pending: true };
    };

    const handleDirectorPlanImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
            const parsed = JSON.parse(await file.text());
            const validation = validateDirectorTreatment(parsed);
            if (!validation.ok || !validation.treatment) throw new Error(validation.errors.join(' '));
            setDirectorTreatment(validation.treatment);
            persistDirectorStoryboardSnapshot({ treatment: validation.treatment, source: 'import' });
            setError(validation.warnings.length ? `Imported with warnings: ${validation.warnings.join(' ')}` : null);
        } catch (error) {
            setError(`Shot-plan import failed. The current plan was not changed. ${error instanceof Error ? error.message : String(error)}`);
        }
    };


    const [directingScene, setDirectingScene] = useState<number | null>(null);
    /** Storyboard bar: direct only the selected scene, in the background, then merge the shots. Without a matching scene block the Director page opens instead. */
    const handleDirectScene = async () => {
        if (effectiveSceneNumber === null || !directorSceneScope.isScoped || !directorSceneScope.selectedSceneNumbers.includes(effectiveSceneNumber)) {
            setActivePhase('director');
            return;
        }
        if (directingScene !== null) return;
        setDirectingScene(effectiveSceneNumber);
        const task = startTask({ label: `Director · scene ${effectiveSceneNumber}`, kind: 'agent', provider: getResolvedPipelineTextSelection().selection.providerId, estimatedMs: 90_000, message: 'Reading the scene…' });
        try {
            const treatment = await handleRunDirector({ background: true, onProgress: (message) => task.update({ message }) });
            if (!treatment) { task.fail('The Director returned no treatment.'); return; }
            const applied = handleApplyDirectorToStoryboard(treatment);
            task.complete(`${applied.shotCount} validated shots ready for review`);
        } catch (error) {
            task.fail(error instanceof Error ? error.message : String(error));
        } finally {
            setDirectingScene(null);
        }
    };

    const handleGenerateAllVideos = async (shots?: ShotPrompt[]) => {
        const requiresStoryboardFrame = !(isTextOnlyVideoModel || videoModel === 'ltx-audio');
        const sourceShots = shots ?? shotPrompts;
        if (sourceShots.length === 0) {
            const message = 'No shots match the selected director persona.';
            setError(message);
            return { generatedCount: 0, error: message };
        }
        const unfilmed = requiresStoryboardFrame
            ? sourceShots.filter(s => (s.imageUrl || s.startFrameUrl || chainSourceOf(shotPrompts, s.shot, storyBible.frameMode)) && !s.videoUrl)
            : sourceShots.filter(s => !s.videoUrl);
        const readyShots = storyBible.frameMode === 'auto-chain' ? screenOrder(unfilmed) : unfilmed;
        if (readyShots.length === 0) {
            const hasVideos = sourceShots.some(s => s.videoUrl);
            const message = hasVideos
                ? "All ready shots have already been filmed."
                : (requiresStoryboardFrame ? "No storyboard or start frames to film." : "No shots available to film.");
            setError(message);
            return { generatedCount: 0, error: message };
        }
        if (videoModel === 'kling-motion' && readyShots.some(s => !s.motionReferenceUrl && !canAutoResolveFilmingMotionReference(s))) {
            const message = "Kling Motion Control requires a reference video for each shot.";
            setError(message);
            return { generatedCount: 0, error: message };
        }
        if (videoModel === 'kling-o3-pro-fal' && klingUseReferenceVideoForO3 && readyShots.some(s => !s.motionReferenceUrl && !canAutoResolveFilmingMotionReference(s))) {
            const message = "Kling O3 reference mode requires a reference video for each shot.";
            setError(message);
            return { generatedCount: 0, error: message };
        }
        if (requiresShotAudio && readyShots.some(s => !s.voiceoverUrl)) {
            const message = `${filmingModelOptions().find(option => option.id === videoModel)?.label || 'This model'} requires a voiceover audio track for each shot.`;
            setError(message);
            return { generatedCount: 0, error: message };
        }

        setIsLoading("Production in progress... Filming scenes sequentially.");

        // We iterate and wait to avoid overwhelming the API if rate limits exist,
        // but also to provide progress updates.
        let generatedCount = 0;
        let failedCount = 0;
        let cancelled = false;
        const batchTask = startTask({
            key: `project:${projectPath || storyBible.title || 'unsaved'}:filming`,
            label: `Filming · ${readyShots.length} shots`,
            kind: 'video',
            provider: videoModel,
            projectId: projectPath || storyBible.title || 'unsaved',
            workspaceId: 'project.filming',
            originLabel: 'Project · Filming',
            progress: 0,
            message: `0 of ${readyShots.length} shots filmed`,
            cancel: () => { cancelled = true; },
            cancelLabel: 'Stop batch',
            cancelMessage: 'Filming batch stopped. The active provider job may still finish.',
            retry: () => handleGenerateAllVideos(readyShots),
            open: () => setActivePhase('filming'),
        });
        for (const shot of readyShots) {
            if (cancelled) break;
            try {
                batchTask.update({ message: `Filming ${formatShotLabel(shot)} · ${generatedCount + failedCount + 1} of ${readyShots.length}` });
                const generated = await handleGenerateShotVideo(shot.shot);
                if (generated) generatedCount += 1;
                else failedCount += 1;
            } catch (e) {
                failedCount += 1;
                console.error("Shot filming failed", e);
            } finally {
                batchTask.update({
                    progress: (generatedCount + failedCount) / readyShots.length,
                    message: `${generatedCount} filmed · ${failedCount} failed · ${Math.max(0, readyShots.length - generatedCount - failedCount)} remaining`,
                });
            }
        }
        setIsLoading(false);
        if (cancelled) batchTask.cancel();
        else if (failedCount > 0) batchTask.fail(`${failedCount} shot${failedCount === 1 ? '' : 's'} failed; ${generatedCount} filmed.`);
        else batchTask.complete(`${generatedCount} shot${generatedCount === 1 ? '' : 's'} filmed`);
        return { generatedCount, failedCount, cancelled };
    };

    const handleAttachExistingClip = async (shotNumber: number, file: File) => {
        if (!projectPath) {
            setError('Save the project to a folder before attaching a clip so the file can be preserved on disk.');
            return;
        }
        if (!file.type.startsWith('video/')) {
            setError('Choose a video file to attach to this shot.');
            return;
        }
        const objectUrl = URL.createObjectURL(file);
        try {
            const saved = await collectMediaIntoProject({
                folderPath: projectPath,
                item: { id: `shot-${shotNumber}-existing-${Date.now()}`, name: file.name, type: 'video', url: objectUrl, source: 'upload' },
            });
            setShotPrompts((current) => current.map((shot) => {
                if (shot.shot !== shotNumber) return shot;
                const versions = Array.from(new Set([...(shot.videoVersions || []), saved.url]));
                return { ...shot, ...unchainedPatch(shot), videoUrl: saved.url, videoVersions: versions, selectedVideoIndex: versions.length - 1 };
            }));
            pushUiStatus(`Attached ${file.name} to shot ${shotNumber}. Other shots were not changed.`);
            setError(null);
        } catch (error) {
            setError(`Could not attach the clip. ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            URL.revokeObjectURL(objectUrl);
        }
    };

    const handleRefilmContinuityPriorityShots = async (shots?: ShotPrompt[]) => {
        const sourceShots = shots ?? continuityPriorityQueue;
        const requiresStoryboardFrame = !(isTextOnlyVideoModel || videoModel === 'ltx-audio');
        const readyShots = sourceShots.filter((shot) => {
            if (!shot.continuityReview || shot.continuityReview.status === 'aligned') return false;
            const hasAudio = !requiresShotAudio || Boolean(shot.voiceoverUrl);
            const hasMotionRef = videoModel !== 'kling-motion'
                && !(videoModel === 'kling-o3-pro-fal' && klingUseReferenceVideoForO3)
                ? true
                : Boolean(shot.motionReferenceUrl) || canAutoResolveFilmingMotionReference(shot);
            const hasFrame = requiresStoryboardFrame ? Boolean(shot.imageUrl || shot.startFrameUrl || chainSourceOf(shotPrompts, shot.shot, storyBible.frameMode)) : true;
            return hasFrame && hasAudio && hasMotionRef;
        });

        if (readyShots.length === 0) {
            const message = 'No continuity-priority shots are ready for re-filming.';
            setError(message);
            return { generatedCount: 0, error: message };
        }

        setIsLoading(`Re-filming ${readyShots.length} continuity-priority shots...`);
        let generatedCount = 0;
        for (const shot of readyShots) {
            try {
                await handleGenerateShotVideo(shot.shot);
                generatedCount += 1;
            } catch (error) {
                console.error('Continuity re-film queue interrupted', error);
                break;
            }
        }
        setIsLoading(false);
        return { generatedCount };
    };

    // The list is a parameter so a step that runs after filming can export the shots as they are then, not as they were when the step began.
    const exportRoughCutFrom = async (shotList: ShotPrompt[]) => {
        try {
            const videos = await Promise.all(shotList
                .filter(s => s.videoUrl)
                .map(async s => ({
                    id: `video-shot-${s.shot}-${Date.now()}`,
                    name: `Shot ${s.shot}: ${s.description.slice(0, 20)}...`,
                    type: 'video' as const,
                    url: s.videoUrl!,
                    // A clip that was just filmed is still held as video data; the exporter reads the saved file instead.
                    ...(/^data:/i.test(s.videoUrl!) ? { sourceUrl: savedClipFileUrl(projectPath, s.shot, clipVersionsOf(s)) } : {}),
                    source: 'generated' as const,
                    duration: await getVideoDuration(s.videoUrl!)
                })));

            if (videos.length === 0) return setError("No filmed content to export.");
            if (videos.some(video => !Number.isFinite(video.duration) || video.duration <= 0)) {
                throw new Error('A filmed shot has no usable duration. Check its video before exporting.');
            }
            onRoughCutReady(videos);
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Could not export filmed shots to the timeline.');
        }
    };
    const handleExportRoughCut = () => exportRoughCutFrom(shotPrompts);

    const findEnvironmentTargets = (environmentName?: string) => {
        const environments = references.filter((ref) => ref.type === 'environment' && ref.imageUrl);
        const query = environmentName?.trim().toLowerCase();
        const targets = query
            ? environments.filter((ref) => (ref.name || '').toLowerCase().includes(query))
            : environments;
        if (targets.length === 0) {
            const available = environments.map((ref) => ref.name).filter(Boolean).join(', ');
            throw new Error(query
                ? `No environment with a base image matches "${environmentName}". Available: ${available || 'none'}.`
                : 'No environment has a base image yet. Generate the environment concepts first.');
        }
        return targets;
    };

    // --- Batch controls (Concept, Storyboard, Filming): start, pause, stop, regenerate ---
    // A batch can outlive this render by hours, so each item is run through the handlers and
    // state of the render that is current when its turn comes.
    // Takes the video model's own sound off one clip (used by the Review grid's compare view).
    const removeShotClipSound = async (shotNumber: number) => {
        const shot = shotPrompts.find((entry) => entry.shot === shotNumber);
        if (!shot?.videoUrl) return;
        const result = await stripClipAudio(projectPath, shot.videoUrl);
        if (result.ok) {
            setShotPrompts(prev => prev.map(entry => entry.shot === shotNumber ? { ...entry, audioRemoved: true, qa: clearAudioFlags(entry.qa) } : entry));
            notify(`Shot ${shotNumber}: sound removed. The original is kept next to the clip as .with-audio.`, { tone: 'success' });
        } else notify(`Shot ${shotNumber}: ${result.error}`, { tone: 'warning' });
    };
    const contextMemoryOn = useGeminiContextMemory && isGeminiEmbedding2Configured();
    const selfRefineOn = useFilmingContinuityAutoRefine && contextMemoryOn;
    const rankingEffectiveForBatch: EffectiveRanking = useGeminiContextMemory ? resolveRanking(rankingSelection, rankingDefault) : { mode: 'embeddings' };
    const batchLiveRef = useRef({ references, handleGenerateShotImage, handleGenerateShotVideo, regenerateReferenceImage, storyBible, shotPrompts, setStoryBible, selfRefineOn, contextMemoryOn, rankingEffectiveForBatch });
    batchLiveRef.current = { references, handleGenerateShotImage, handleGenerateShotVideo, regenerateReferenceImage, storyBible, shotPrompts, setStoryBible, selfRefineOn, contextMemoryOn, rankingEffectiveForBatch };
    const batchProjectKey = projectPath || '';
    // The per-item handlers report a failure on the page (setError) and return false. The batch
    // keeps that message with the item, so the list of failures says why each one failed.
    const batchOutcome = (ok: unknown) => {
        if (ok) { return true; }
        return { ok: false, error: lastErrorRef.current || 'The provider gave no reason.' };
    };
    const batchSceneScope = effectiveSceneNumber !== null ? `in scene ${effectiveSceneNumber}` : undefined;
    const batchVideoModelLabel = filmingModelOptions().find((option) => option.id === videoModel)?.label || videoModel;
    const storyboardBatchItems = useMemo<BatchItem[]>(() => storyboardVisibleShots.map((shot) => ({
        id: String(shot.shot),
        label: formatShotLabel(shot),
        group: shot.sceneNumber ? `Scene ${shot.sceneNumber}` : undefined,
        done: Boolean(shot.imageUrl),
        stale: shotStaleness(shot).image,
    })), [storyboardVisibleShots, formatShotLabel]);
    // Auto-chain films a scene in screen order, and a clip whose start frame came from a replaced clip counts as out of date.
    const filmingChain = useMemo(() => chainStatuses(shotPrompts), [shotPrompts]);
    const filmingBatchItems = useMemo<BatchItem[]>(() => (storyBible.frameMode === 'auto-chain' ? screenOrder(filmingVisibleShots) : filmingVisibleShots).map((shot) => {
        const needsFrame = !(isTextOnlyVideoModel || videoModel === 'ltx-audio');
        const needsMotionRef = videoModel === 'kling-motion' || (videoModel === 'kling-o3-pro-fal' && klingUseReferenceVideoForO3);
        const blocked = needsFrame && !(shot.imageUrl || shot.startFrameUrl || chainSourceOf(shotPrompts, shot.shot, storyBible.frameMode)) ? 'No storyboard frame yet'
            : requiresShotAudio && !shot.voiceoverUrl ? 'Needs a recorded voiceover for this model'
            : needsMotionRef && !shot.motionReferenceUrl && !canAutoResolveFilmingMotionReference(shot) ? 'Needs a reference video for this model'
            : undefined;
        return {
            id: String(shot.shot),
            label: formatShotLabel(shot),
            group: shot.sceneNumber ? `Scene ${shot.sceneNumber}` : undefined,
            done: Boolean(shot.videoUrl),
            stale: shotStaleness(shot).video || Boolean(shot.videoUrl && filmingChain.get(shot.shot)?.outOfDate),
            blocked,
        };
    }), [filmingVisibleShots, shotPrompts, filmingChain, storyBible.frameMode, formatShotLabel, isTextOnlyVideoModel, videoModel, klingUseReferenceVideoForO3, requiresShotAudio, canAutoResolveFilmingMotionReference]);
    const conceptBatchItems = useMemo<BatchItem[]>(() => {
        const groupOf: Record<string, string> = { character: 'Characters', environment: 'Environments', product: 'Products', prop: 'Props' };
        return references.filter((reference) => !reference.voiceOnly).map((reference) => ({
            id: reference.id,
            label: reference.name || reference.type,
            group: groupOf[reference.type] || 'Other',
            done: Boolean(reference.imageUrl),
            blocked: !reference.imageUrl && isReferenceModelBaseImageOnly(referenceImageModel) ? `${referenceModelLabel} needs an uploaded base image` : undefined,
        }));
    }, [references, referenceImageModel, referenceModelLabel, isReferenceModelBaseImageOnly]);
    const storyboardBatch = useBatchRun({
        page: 'storyboard', projectKey: batchProjectKey, folderPath: projectPath, items: storyboardBatchItems,
        // Same lanes as before: Midjourney renders several jobs at once, API models get two.
        parallel: referenceImageModel === 'midjourney' ? getMidjourneyConcurrency() : 2,
        nouns: { one: 'frame', many: 'frames' }, title: 'Storyboard', kind: 'image', provider: referenceModelLabel,
        workspaceId: 'project.storyboard', open: () => setActivePhase('storyboard'),
        runItem: async (id) => { lastErrorRef.current = null; return batchOutcome(await batchLiveRef.current.handleGenerateShotImage(Number(id))); },
        // Frames take their look from the reference images. Without them every frame invents its
        // own version of a character or place, so say so before credits are spent.
        beforeStart: () => {
            const missing = batchLiveRef.current.references.filter((reference) => !reference.voiceOnly && !reference.imageUrl);
            if (missing.length === 0) return null;
            const names = missing.slice(0, 5).map((reference) => reference.name || reference.type).join(', ');
            return `${missing.length} ${missing.length === 1 ? 'reference has' : 'references have'} no image yet (${names}${missing.length > 5 ? ', …' : ''}). Frames made now cannot use ${missing.length === 1 ? 'it' : 'them'}, so ${missing.length === 1 ? 'it' : 'they'} may look different from shot to shot. Generate the images in Concept first, or continue without ${missing.length === 1 ? 'it' : 'them'}.`;
        },
    });
    // When filming ends and a shot's Music is "Build from my cues": put the clips on the Timeline (if the person ticked that), then build the soundtrack (plan 70).
    const afterFilmingRef = useRef<() => Promise<void>>(async () => {});
    const soundtrackCancelRef = useRef(false);
    afterFilmingRef.current = async () => {
        // The last clip's state lands a moment after the batch reports it.
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const sources = getProjectMusicSources();
        const wantsCues = (list: ShotPrompt[]) => list.filter((shot) => resolveMusicSource(shot, sources).source === 'cues' && (shot.musicCue?.trim() || shot.sfxCue?.trim()) && shot.videoUrl);
        const first = batchLiveRef.current.shotPrompts as ShotPrompt[];
        if (wantsCues(first).length === 0 || !studioContext) return;
        if (!sources.approved) {
            notify('Filming finished. Music is set to Build from my cues, but the soundtrack was not approved to build by itself. Press "Build soundtrack from cues" on this page to build it.', { tone: 'info' });
            return;
        }
        const missingClips = () => wantsCues(batchLiveRef.current.shotPrompts as ShotPrompt[]).some((shot) => !shotSpans(studioContext.getState(), [shot]).has(shot.shot));
        if (missingClips()) {
            if (!sources.placeClips) {
                notify('Filming finished. Put the clips on the Timeline to build the soundtrack.', {
                    tone: 'info', sticky: true,
                    actions: [{ label: 'Put the clips on the Timeline, then build', onSelect: () => { void (async () => { await exportRoughCutFrom(batchLiveRef.current.shotPrompts as ShotPrompt[]); for (let i = 0; i < 40 && missingClips(); i += 1) await new Promise((resolve) => setTimeout(resolve, 500)); soundtrackCancelRef.current = false; await buildSoundtrackFromCues({ shots: batchLiveRef.current.shotPrompts as ShotPrompt[], context: studioContext, projectPath, setShotPrompts, mode: 'auto', cancel: soundtrackCancelRef, makeSound: (prompt, _kind, seconds) => getSoundAudioServices().lyriaMusic(prompt, { duration: seconds }) }); })(); } }],
                });
                return;
            }
            await exportRoughCutFrom(batchLiveRef.current.shotPrompts as ShotPrompt[]);
            // The export answers a "replace or add" question and then places the clips; wait for them to appear.
            for (let i = 0; i < 60 && missingClips(); i += 1) await new Promise((resolve) => setTimeout(resolve, 500));
            if (missingClips()) { notify('The clips are not on the Timeline yet, so the soundtrack was not built. Put them there and press "Build soundtrack from cues".', { tone: 'warning' }); return; }
        }
        soundtrackCancelRef.current = false;
        await buildSoundtrackFromCues({
            shots: batchLiveRef.current.shotPrompts as ShotPrompt[], context: studioContext, projectPath, setShotPrompts, mode: 'auto', cancel: soundtrackCancelRef,
            makeSound: (prompt, _kind, seconds) => getSoundAudioServices().lyriaMusic(prompt, { duration: seconds }),
        });
    };
    const filmingBatch = useBatchRun({
        onFinished: () => { void afterFilmingRef.current().catch((error) => notify(`The soundtrack step stopped: ${error instanceof Error ? error.message : String(error)}`, { tone: 'warning' })); },
        page: 'filming', projectKey: batchProjectKey, folderPath: projectPath, items: filmingBatchItems, parallel: 1,
        // A timeout or a busy video server gets 5 more tries per shot; if it still fails the batch pauses at once instead of burning through the shots.
        retries: 5, pauseAfterFailures: 1,
        nouns: { one: 'clip', many: 'clips' }, title: 'Filming', kind: 'video', provider: batchVideoModelLabel,
        // A new project may have asked to be asked who speaks the narration; the first filming batch asks.
        beforeStartAsk: async () => {
            const live = batchLiveRef.current;
            // A voice chosen on this page (such as "No voice") already answers the question.
            if (!shouldAskWhoSpeaks(live.storyBible, live.shotPrompts.some((shot: ShotPrompt) => shot.voiceoverText?.trim()))) {
                if (live.storyBible?.voiceChoicePending && live.storyBible?.voiceSource) live.setStoryBible((previous: StoryBible) => ({ ...previous, voiceChoicePending: false }));
                return true;
            }
            const narratedClips = describeNarratedClips(live.storyBible?.narrationClipSound);
            const record = await confirmAction(
                `Some shots have narration. Who should speak it?\n\nRecord it once: one voice in every shot. ${narratedClips}. It needs a voice provider key and uses voice credits.\n\nVideo model speaks: free with each clip, but each clip is made on its own, so the voice can change from clip to clip.\n\nClosing this window picks "Video model speaks". You can change it later on this page.`,
                { title: 'Who speaks the narration?', confirmLabel: 'Record it once', cancelLabel: 'Video model speaks' },
            );
            live.setStoryBible((previous: StoryBible) => ({ ...previous, voiceSource: record ? 'provider' : 'model', voiceChoicePending: false }));
            if (record) notify(`${narratedClips}. When they are done, use "Record narrator" on this page to add the one voice.`, { tone: 'info' });
            return true;
        },
        // The context memory (ranking and review) and self-refine call Gemini, and self-refine can film a clip up to three times: say so before the batch starts.
        beforeStart: (queue: unknown[]) => [filmingGeminiWarning(batchLiveRef.current.contextMemoryOn, batchLiveRef.current.selfRefineOn, queue.length), rankingBatchWarning(batchLiveRef.current.rankingEffectiveForBatch, queue.length), batchLiveRef.current.storyBible?.frameMode === 'auto-chain' && batchLiveRef.current.contextMemoryOn ? 'Auto-chain also asks Gemini to choose each starting frame: one more call for each chained shot.' : ''].filter(Boolean).join('\n\n'),
        workspaceId: 'project.filming', open: () => setActivePhase('filming'),
        runItem: async (id) => { lastErrorRef.current = null; return batchOutcome(await batchLiveRef.current.handleGenerateShotVideo(Number(id))); },
    });
    const conceptBatch = useBatchRun({
        page: 'concept', projectKey: batchProjectKey, folderPath: projectPath, items: conceptBatchItems, parallel: 1,
        nouns: { one: 'reference', many: 'references' }, title: 'Concept', kind: 'image', provider: referenceModelLabel,
        workspaceId: 'project.concept', open: () => setActivePhase('concept'),
        runItem: async (id) => {
            const imageBefore = batchLiveRef.current.references.find((reference) => reference.id === id)?.imageUrl;
            lastErrorRef.current = null;
            await batchLiveRef.current.regenerateReferenceImage(id);
            // The handler reports a failure on the page instead of throwing, so success is read
            // from the reference itself once the new state has rendered.
            for (let attempt = 0; attempt < 20; attempt += 1) {
                await new Promise((resolve) => setTimeout(resolve, 50));
                const imageNow = batchLiveRef.current.references.find((reference) => reference.id === id)?.imageUrl;
                if (imageNow && imageNow !== imageBefore) return true;
            }
            return { ok: false, error: lastErrorRef.current || 'No image came back and the provider gave no reason.' };
        },
    });

    // Shots whose review asked for a reverse angle re-render once their current render is done.
    useEffect(() => {
        for (const shotNumber of [...pendingReverseRendersRef.current]) {
            const entry = shotPrompts.find((item) => item.shot === shotNumber);
            if (!entry) { pendingReverseRendersRef.current.delete(shotNumber); continue; }
            if (entry.isGenerating) continue;
            pendingReverseRendersRef.current.delete(shotNumber);
            void handleGenerateShotImage(shotNumber);
        }
    }, [shotPrompts]);
    const storyboardOptionsRef = useRef({ autoRefine: useStoryboardContinuityAutoRefine });
    storyboardOptionsRef.current = { autoRefine: useStoryboardContinuityAutoRefine };
    const filmingOptionsRef = useRef({ autoRefine: useFilmingContinuityAutoRefine });
    filmingOptionsRef.current = { autoRefine: useFilmingContinuityAutoRefine };
    /**
     * Gemini watches a shot's takes (video + sound) and reviews them against the concept references and
     * the dialogue line; with compareVersions every take (up to the last six) is reviewed and compared
     * side by side. Reviews are stored per take on the shot; already reviewed takes are reused unless forced.
     */
    const reviewShotVideoTakes = async (
        shotNumber: number,
        options: { compareVersions?: boolean; selectBest?: boolean; force?: boolean; isCancelled?: () => boolean } = {},
    ): Promise<{ shot: number; error?: string; takes: string[]; reviews: ShotVideoReview[]; comparison: ShotVideoTakeComparison | null; selectedVideoUrl?: string }> => {
        const shot = shotPrompts.find((entry) => entry.shot === shotNumber);
        if (!shot) throw new Error(`No shot ${shotNumber}.`);
        const takes = shotTakes(shot);
        if (!takes.length) throw new Error(`Shot ${shotNumber} has no video yet; film it first.`);
        const targets = options.compareVersions ? takes.slice(-6) : [shot.videoUrl || takes[takes.length - 1]];
        const aligned = alignShotToConcept(shot, references);
        const referenceSources = resolveShotReferenceImages(shot, aligned, shot.outfitSelections)
            .filter((item) => item.kind === 'character' || item.kind === 'outfit')
            .slice(0, 4);
        const referenceImages = (await Promise.all(referenceSources.map(async (item) => {
            try {
                const image = await getBase64FromUrl(item.url);
                return { base64: image.base64, mimeType: image.mimeType, label: `${item.kind} reference — ${item.label}` };
            } catch {
                return null;
            }
        }))).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
        const input: VideoReviewShotInput = {
            label: formatShotLabel(shot),
            description: shot.description,
            videoPrompt: shot.filmingContinuityRefinedPrompt || shot.motionPrompt || shot.prompt,
            cameraMove: shot.cameraMovementPreset,
            characters: aligned.characters || shot.characters || [],
            environment: aligned.environment ?? shot.environment,
            dialogue: extractDialogueLine(shot),
            populated: isPopulatedShot(shot),
            aspectRatio: resolveShotEffectiveAspectRatio(shot),
        };
        const referenceLabels = referenceImages.map(({ label }) => ({ label }));
        const prompt = buildVideoReviewPrompt(input, referenceLabels);
        const version = (url: string) => takes.indexOf(url) + 1;
        setVideoReviewRunningShots((prev) => (prev.includes(shotNumber) ? prev : [...prev, shotNumber]));
        try {
            const reviews: ShotVideoReview[] = [];
            const errors: string[] = [];
            for (const url of targets) {
                if (options.isCancelled?.()) break;
                const existing = options.force ? null : videoReviewFor(shot, url);
                if (existing) { reviews.push(existing); continue; }
                try {
                    reviews.push(await reviewShotVideoWithGemini({ video: url, videoUrl: url, prompt, references: referenceImages }));
                } catch (reviewError) {
                    errors.push(`v${version(url)}: ${reviewError instanceof Error ? reviewError.message : String(reviewError)}`);
                }
            }
            let comparison: ShotVideoTakeComparison | null = null;
            const reviewed = targets.filter((url) => reviews.some((review) => review.videoUrl === url));
            if (options.compareVersions && reviewed.length > 1 && !options.isCancelled?.()) {
                let parsed: Awaited<ReturnType<typeof compareShotVideoTakesWithGemini>> | null = null;
                try {
                    parsed = await compareShotVideoTakesWithGemini({
                        takes: reviewed,
                        prompt: buildTakeComparisonPrompt(input, reviewed.map((url) => `take v${version(url)}${url === shot.videoUrl ? ' (currently selected)' : ''}`), referenceLabels),
                        references: referenceImages,
                    });
                } catch (compareError) {
                    errors.push(`comparison: ${compareError instanceof Error ? compareError.message : String(compareError)}`);
                }
                // A failed comparison call keeps an earlier side-by-side verdict over the same takes.
                const earlier = shot.videoTakeComparison;
                comparison = !parsed && earlier?.decidedBy === 'comparison' && earlier.ranking.every((entry) => reviewed.includes(entry.videoUrl)) && earlier.ranking.length === reviewed.length
                    ? earlier
                    : pickBestTake(reviewed, reviews, parsed?.comparison ?? null, { model: parsed?.model });
            }
            if (!reviews.length) throw new Error(errors.join(' · ') || 'No take was reviewed.');
            const selectBest = Boolean(options.selectBest && comparison);
            setShotPrompts((prev) => prev.map((entry) => {
                if (entry.shot !== shotNumber) return entry;
                const entryTakes = shotTakes(entry);
                const next: ShotPrompt = { ...entry, videoReviews: mergeVideoReviews(entry.videoReviews, reviews, entryTakes) };
                if (comparison) next.videoTakeComparison = comparison;
                if (selectBest && comparison && entryTakes.includes(comparison.bestVideoUrl)) {
                    const index = (entry.videoVersions || []).indexOf(comparison.bestVideoUrl);
                    next.videoUrl = comparison.bestVideoUrl;
                    if (index >= 0) next.selectedVideoIndex = index;
                }
                return next;
            }));
            return { shot: shotNumber, takes, reviews, comparison, selectedVideoUrl: selectBest && comparison ? comparison.bestVideoUrl : shot.videoUrl, error: errors.length ? errors.join(' · ') : undefined };
        } finally {
            setVideoReviewRunningShots((prev) => prev.filter((entry) => entry !== shotNumber));
        }
    };

    /** Filming UI: review takes of one or more shots, errors go to the error banner. */
    const handleReviewShotVideos = async (shotNumbers: number[], options: { compareVersions?: boolean; force?: boolean } = {}) => {
        setError(null);
        const failures: string[] = [];
        for (const shotNumber of shotNumbers) {
            const entry = shotPrompts.find((item) => item.shot === shotNumber);
            try {
                const result = await videoReviewAgentRef.current.reviewShotVideoTakes(shotNumber, {
                    compareVersions: options.compareVersions ?? (entry ? shotTakes(entry).length > 1 : false),
                    force: options.force,
                });
                if (result.error) failures.push(`Shot ${shotNumber} — ${result.error}`);
            } catch (reviewError) {
                failures.push(`Shot ${shotNumber} — ${reviewError instanceof Error ? reviewError.message : String(reviewError)}`);
            }
        }
        if (failures.length) setError(`Take review: ${failures.join(' · ')}`);
    };

    const selectShotTake = (shotNumber: number, videoUrl: string) => setShotPrompts((prev) => prev.map((entry) => {
        if (entry.shot !== shotNumber) return entry;
        const index = (entry.videoVersions || []).indexOf(videoUrl);
        return { ...entry, videoUrl, ...(index >= 0 ? { selectedVideoIndex: index } : {}) };
    }));

    const appendToMotionPrompt = (shotNumber: number, fix: string) => setShotPrompts((prev) => prev.map((entry) => {
        if (entry.shot !== shotNumber) return entry;
        const base = (entry.motionPrompt || '').trim();
        if (base.includes(fix.trim())) return entry;
        // The must-have leads: models tend to ignore sentences appended at the end of a prompt.
        return { ...entry, motionPrompt: base ? `${fix.trim()} ${base}` : fix.trim(), filmingContinuityRefinedPrompt: undefined };
    }));

    const continuityAgentRef = useRef({ reviewShotFrameVisually, generateReferenceAngleForYaw, references });
    const sheetAgentRef = useRef({ references, renderCharacterSheet, runCreatureStep });
    sheetAgentRef.current = { references, renderCharacterSheet, runCreatureStep };
    continuityAgentRef.current = { reviewShotFrameVisually, generateReferenceAngleForYaw, references };
    const videoReviewAgentRef = useRef({ reviewShotVideoTakes });
    videoReviewAgentRef.current = { reviewShotVideoTakes };
    const agentHandlersRef = useRef({ handleGenerateShotImage, handleGenerateShotVideo, regenerateReferenceImage, referenceImageModel, videoModel, referenceAspectRatio, outfitImageModel, resolveOutfitModel, references, generateOutfitImage, buildOutfitRenderPrompt, updateCharacterOutfit, handleGenerateCharacterOutfits, logline: storyBible.logline });
    agentHandlersRef.current = { handleGenerateShotImage, handleGenerateShotVideo, regenerateReferenceImage, referenceImageModel, videoModel, referenceAspectRatio, outfitImageModel, resolveOutfitModel, references, generateOutfitImage, buildOutfitRenderPrompt, updateCharacterOutfit, handleGenerateCharacterOutfits, logline: storyBible.logline };

    /** Run a hub action and turn the error it would only show in the UI into a thrown error. */
    const runReportingErrors = async (action: () => Promise<unknown>) => {
        lastErrorRef.current = null;
        await action();
        if (lastErrorRef.current) throw new Error(lastErrorRef.current);
    };

    useEffect(() => {
        if (!onBindStudioAutomation) return undefined;

        const toOption = (option: { id: string; label: string; provider: string; goodFor?: string }) => {
            const capability = findModelCapability(option.id, 'project-hub');
            return {
                id: option.id,
                label: option.label,
                provider: option.provider,
                goodFor: option.goodFor,
                tasks: capability?.tasks || [],
                availability: capability?.availability.kind,
                verification: capability ? describeModelStatus(capability) : 'Capability not recorded',
            };
        };
        onBindStudioAutomation({
            getModels: () => ({
                image: { current: agentHandlersRef.current.referenceImageModel, options: referenceModelOptions().map(toOption) },
                video: { current: agentHandlersRef.current.videoModel, options: filmingModelOptions().map(toOption) },
                aspectRatio: { current: agentHandlersRef.current.referenceAspectRatio, options: ASPECT_RATIO_VALUES },
            }),
            setModels: ({ imageModel, videoModel: nextVideoModel, aspectRatio }) => {
                if (aspectRatio !== undefined) {
                    if (!ASPECT_RATIO_VALUES.includes(aspectRatio as AspectRatioOption)) throw new Error(`Unknown aspect ratio: ${aspectRatio}. Use one of ${ASPECT_RATIO_VALUES.join(', ')}.`);
                    setReferenceAspectRatio(aspectRatio as AspectRatioOption);
                }
                if (imageModel !== undefined) {
                    if (!referenceModelOptions().some((option) => option.id === imageModel)) throw new Error(`Unknown image model: ${imageModel}. Use project_list_models.`);
                    setReferenceImageModel(imageModel as ReferenceImageModel);
                }
                if (nextVideoModel !== undefined) {
                    if (!filmingModelOptions().some((option) => option.id === nextVideoModel)) throw new Error(`Unknown video model: ${nextVideoModel}. Use project_list_models.`);
                    setVideoModel(nextVideoModel as FilmingVideoModel);
                }
                return {
                    imageModel: imageModel ?? agentHandlersRef.current.referenceImageModel,
                    videoModel: nextVideoModel ?? agentHandlersRef.current.videoModel,
                    aspectRatio: aspectRatio ?? agentHandlersRef.current.referenceAspectRatio,
                };
            },
            generateShotImage: async ({ shot }) => {
                await runReportingErrors(() => agentHandlersRef.current.handleGenerateShotImage(shot));
                return { detail: `Shot ${shot} rendered with ${referenceModelName(agentHandlersRef.current.referenceImageModel)}.` };
            },
            generateShotVideo: async ({ shot }) => {
                await runReportingErrors(() => agentHandlersRef.current.handleGenerateShotVideo(shot));
                return { detail: `Shot ${shot} filmed with ${filmingModelOptions().find((option) => option.id === agentHandlersRef.current.videoModel)?.label || agentHandlersRef.current.videoModel}.` };
            },
            reviewVideos: async ({ shots, compareVersions, selectBest, force, isCancelled }) => {
                const results: Array<{ shot: number; error?: string; takes?: string[]; reviews?: ShotVideoReview[]; comparison?: ShotVideoTakeComparison | null; selectedVideoUrl?: string }> = [];
                for (const shotNumber of shots) {
                    if (isCancelled?.()) break;
                    try {
                        results.push(await videoReviewAgentRef.current.reviewShotVideoTakes(shotNumber, { compareVersions, selectBest, force, isCancelled }));
                    } catch (reviewError) {
                        results.push({ shot: shotNumber, error: reviewError instanceof Error ? reviewError.message : String(reviewError) });
                    }
                    // Let React commit the stored review before the next shot reads shotPrompts.
                    await new Promise((resolve) => setTimeout(resolve, 0));
                }
                return results;
            },
            reviewContinuity: async ({ shots }) => {
                const results: Array<{ shot: number; review?: ShotContinuityReview; error?: string }> = [];
                for (const shotNumber of shots) {
                    let review: ShotContinuityReview;
                    try {
                        review = await continuityAgentRef.current.reviewShotFrameVisually(shotNumber);
                    } catch (reviewError) {
                        results.push({ shot: shotNumber, error: reviewError instanceof Error ? reviewError.message : String(reviewError) });
                        continue;
                    }
                    results.push({ shot: shotNumber, review });
                    setShotPrompts((prev) => prev.map((entry) => (entry.shot === shotNumber ? { ...entry, continuityReview: review } : entry)));
                }
                return results;
            },
            generateCharacterSheet: async ({ referenceId, model }) => {
                const reference = sheetAgentRef.current.references.find((ref) => ref.id === referenceId);
                if (!reference) throw new Error('Unknown reference.');
                const url = await sheetAgentRef.current.renderCharacterSheet(reference, model);
                setReferences((prev) => prev.map((ref) => (ref.id === referenceId
                    ? { ...ref, characterSheetUrl: url, characterSheetVersions: [...(ref.characterSheetVersions || []), url] }
                    : ref)));
                return { url };
            },
            runCreatureStep: async ({ referenceId, creature, step, materialId }) => {
                const reference = sheetAgentRef.current.references.find((ref) => ref.id === referenceId);
                if (!reference) throw new Error('Unknown reference.');
                return sheetAgentRef.current.runCreatureStep(reference, creature, step, { materialId });
            },
            generateReferenceAngle: async ({ referenceId, yaw, note }) => {
                const reference = continuityAgentRef.current.references.find((ref) => ref.id === referenceId);
                if (!reference) throw new Error('Unknown reference.');
                return { url: await continuityAgentRef.current.generateReferenceAngleForYaw(reference, yaw, note) };
            },
            getStoryboardOptions: () => ({ ...storyboardOptionsRef.current }),
            setStoryboardOptions: ({ autoRefine }) => {
                if (typeof autoRefine === 'boolean') setUseStoryboardContinuityAutoRefine(autoRefine);
            },
            getFilmingOptions: () => ({ ...filmingOptionsRef.current }),
            setFilmingOptions: ({ autoRefine }) => {
                if (typeof autoRefine === 'boolean') setUseFilmingContinuityAutoRefine(autoRefine);
            },
            getOutfitModels: () => ({
                current: agentHandlersRef.current.outfitImageModel,
                resolved: agentHandlersRef.current.resolveOutfitModel(),
                options: OUTFIT_MODEL_OPTIONS.map((option) => ({ id: option.id, label: option.label, group: option.group || 'auto' })),
            }),
            setOutfitModel: (model) => {
                if (!OUTFIT_MODEL_OPTIONS.some((option) => option.id === model)) throw new Error(`Unknown outfit model: ${model}. Use project_list_outfit_models.`);
                setOutfitImageModel(model as OutfitImageModel);
            },
            renderOutfit: async ({ characterId, outfitId }) => {
                const handlers = agentHandlersRef.current;
                const character = handlers.references.find((ref) => ref.id === characterId);
                const outfit = character?.outfits?.find((item) => item.id === outfitId);
                if (!character || !outfit) throw new Error('Unknown character or outfit.');
                if (!character.imageUrl) throw new Error(`${character.name} has no base reference image yet; render it first.`);
                handlers.updateCharacterOutfit(characterId, outfitId, { isGenerating: true });
                try {
                    const basePrompt = composeReferencePrompt({ ...character, characterPerspective: 'full_body' }, { includeCamera: false });
                    const contextNotes = [
                        character.designNotes ? `Design notes: ${character.designNotes}` : '',
                    ].filter(Boolean).join('. ');
                    const outfitPrompt = handlers.buildOutfitRenderPrompt(character, outfit, basePrompt, contextNotes);
                    const imageMedia = await handlers.generateOutfitImage(character, outfit, outfitPrompt);
                    handlers.updateCharacterOutfit(characterId, outfitId, { imageUrl: imageMedia.url, isGenerating: false, multiAngleUrls: undefined, multiAngleMeta: undefined });
                } catch (error) {
                    handlers.updateCharacterOutfit(characterId, outfitId, { isGenerating: false });
                    throw error;
                }
                return { detail: `${outfit.name} rendered from ${character.name}'s base reference with ${outfitModelLabel(handlers.resolveOutfitModel())}.` };
            },
            planOutfits: async ({ characterId, count }) => {
                await runReportingErrors(() => agentHandlersRef.current.handleGenerateCharacterOutfits(characterId, { count }));
                return { detail: 'Outfits planned from the script and rendered.' };
            },
            generateReferenceImage: async ({ referenceId, instruction }) => {
                await runReportingErrors(() => agentHandlersRef.current.regenerateReferenceImage(referenceId, instruction ? { promptSuffix: instruction } : undefined));
                return { detail: `Reference image rendered with ${referenceModelName(agentHandlersRef.current.referenceImageModel)}.` };
            },
            writeProjectScript: async ({ prompt, length, mode }) => {
                const result = await runWriteProjectScript({ prompt, length, mode });
                return result;
            },
            improveProjectScript: async (payload) => {
                return runImproveProjectScript(payload);
            },
            generateProjectConcepts: async (payload) => {
                return runGenerateProjectConcepts(payload);
            },
            generateEnvironmentAngles: async (payload) => {
                const targets = findEnvironmentTargets(payload?.environmentName);
                let generatedCount = 0;
                const failures: string[] = [];
                for (const reference of targets) {
                    try {
                        generatedCount += await generateAndStoreReferenceAngles(reference);
                    } catch (error) {
                        failures.push(`${reference.name}: ${error instanceof Error ? error.message : String(error)}`);
                    }
                }
                if (generatedCount === 0) throw new Error(failures.join('; ') || 'No environment angles were generated.');
                return {
                    detail: `Generated ${generatedCount} angles for ${targets.length - failures.length} environment(s) with ${angleModelLabel(resolveAngleModel())}.${failures.length ? ` Failed: ${failures.join('; ')}` : ''}`,
                    generatedCount,
                };
            },
            buildEnvironment3d: async (payload) => {
                const engine = ENVIRONMENT_3D_ENGINES.find((item) => item.id === payload?.engine)?.id || environment3dEngine;
                const targets = findEnvironmentTargets(payload?.environmentName);
                const details: string[] = [];
                const failures: string[] = [];
                for (const reference of targets) {
                    const flag = engine === 'marble-views' ? 'isGeneratingWorld' : 'isGeneratingBlockout';
                    setReferences(prev => prev.map(ref => ref.id === reference.id ? { ...ref, [flag]: true } : ref));
                    try {
                        details.push(await buildEnvironment3d(reference, engine));
                    } catch (error) {
                        failures.push(`${reference.name}: ${error instanceof Error ? error.message : String(error)}`);
                    } finally {
                        setReferences(prev => prev.map(ref => ref.id === reference.id ? { ...ref, [flag]: false } : ref));
                    }
                }
                if (details.length === 0) throw new Error(failures.join('; ') || 'No environment was built.');
                return {
                    detail: [...details, failures.length ? `Failed: ${failures.join('; ')}` : ''].filter(Boolean).join(' '),
                    builtCount: details.length,
                };
            },
            runDirectorPass: async () => {
                const treatment = await handleRunDirector();
                if (!treatment) {
                    throw new Error('Director pass did not produce a treatment.');
                }
                return {
                    detail: `Director treatment prepared with ${treatment.shots.length || 0} shots.`,
                    shotCount: treatment.shots.length || 0,
                };
            },
            applyDirectorTreatment: async () => {
                const result = handleApplyDirectorToStoryboard();
                if (!result.shotCount) {
                    throw new Error('Director treatment could not be applied.');
                }
                return {
                    detail: `Prepared a validated ${result.shotCount}-shot preview. The user must choose Apply validated plan before the storyboard changes.`,
                    shotCount: result.shotCount,
                    requiresUserReview: true,
                };
            },
            generateStoryboardImages: async (payload) => {
                const limit = typeof payload?.limit === 'number' && payload.limit > 0
                    ? Math.max(1, Math.floor(payload.limit))
                    : null;
                const sourceShots = limit
                    ? shotPrompts.filter((shot) => !shot.imageUrl && !shot.isGenerating).slice(0, limit)
                    : undefined;
                const result = await handleGenerateAllShotImages(sourceShots);
                if (!result.generatedCount) {
                    if (result.error === 'No pending shots to generate.') {
                        setError(null);
                        return {
                            detail: 'Storyboard images are already generated for all pending shots.',
                            generatedCount: 0,
                        };
                    }
                    throw new Error(result.error || 'No storyboard shots were generated.');
                }
                return {
                    detail: `Queued storyboard generation for ${result.generatedCount} shots.`,
                    generatedCount: result.generatedCount,
                };
            },
            generateStoryboardVideos: async (payload) => {
                const limit = typeof payload?.limit === 'number' && payload.limit > 0
                    ? Math.max(1, Math.floor(payload.limit))
                    : null;
                const sourceShots = limit
                    ? shotPrompts
                        .filter((shot) => (shot.imageUrl || shot.startFrameUrl) && !shot.videoUrl)
                        .slice(0, limit)
                    : undefined;
                const result = await handleGenerateAllVideos(sourceShots);
                if (!result.generatedCount) {
                    if (result.error === 'All ready shots have already been filmed.') {
                        setError(null);
                        return {
                            detail: 'Storyboard videos already exist for all ready shots.',
                            generatedCount: 0,
                        };
                    }
                    throw new Error(result.error || 'No storyboard videos were generated.');
                }
                return {
                    detail: `Queued video generation for ${result.generatedCount} storyboard shots.`,
                    generatedCount: result.generatedCount,
                };
            },
        });

        return () => {
            onBindStudioAutomation(null);
        };
    }, [
        handleGenerateAllShotImages,
        handleGenerateAllVideos,
        handleRunDirector,
        onBindStudioAutomation,
        references,
        angleImageModel,
        environment3dEngine,
        runGenerateProjectConcepts,
        runImproveProjectScript,
        runWriteProjectScript,
        shotPrompts,
        handleApplyDirectorToStoryboard,
    ]);

    const escapeHtml = (value: string) => {
        return value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const sanitizeFileSegment = (value: string) => {
        const cleaned = value
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 64);
        return cleaned || 'storyboard';
    };

    const toDataUrl = async (blob: Blob) => {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                if (typeof reader.result === 'string') {
                    resolve(reader.result);
                    return;
                }
                reject(new Error('Failed to read blob.'));
            };
            reader.onerror = () => reject(reader.error || new Error('Failed to read blob.'));
            reader.readAsDataURL(blob);
        });
    };

    const resolveStoryboardExportImage = async (url?: string) => {
        if (!url) return '';
        if (url.startsWith('data:')) return url;
        if (!url.startsWith('blob:')) return url;

        try {
            const response = await fetch(url);
            if (!response.ok) return url;
            const blob = await response.blob();
            return await toDataUrl(blob);
        } catch {
            return url;
        }
    };

    const buildStoryboardExportHtml = async () => {
        const exportShots = [...storyboardVisibleShots].sort((a, b) => a.shot - b.shot);
        if (exportShots.length === 0) {
            throw new Error('No storyboard shots available to export.');
        }

        const exportedAt = new Date();
        const projectTitle = storyBible.title?.trim() || 'Untitled Project';
        const scopeLabel = storyboardSceneFilteringAvailable && storyboardSceneView === 'selected'
            ? `Selected Scene${selectedSceneWallScene?.sceneNumber ? ` ${selectedSceneWallScene.sceneNumber}` : ''}`
            : 'All Visible Shots';
        const logline = storyBible.logline?.trim();
        const styleLabel = visualStyle?.trim() || 'Not set';

        const shotCardGroups = await Promise.all(exportShots.map(async (shot) => {
            const cameraPreset = CAMERA_PRESETS.find((preset) => preset.id === (shot.cameraPresetId || cameraPresetId));
            const lensPreset = LENS_PRESETS.find((preset) => preset.id === (shot.lensPresetId || lensPresetId));
            const personaLabel = (directorPersonas.find((persona) => persona.id === getShotPersonaId(shot)) || directorPersonaMeta)?.label || 'Default';
            const imageSrc = await resolveStoryboardExportImage(shot.imageUrl || shot.sketchUrl);
            const tags = [
                ...shot.characters.map((name) => ({ label: name, type: 'character' })),
                ...(shot.environment ? [{ label: shot.environment, type: 'environment' as const }] : []),
                ...((shot.products || []).map((name) => ({ label: name, type: 'product' }))),
            ];
            const tagMarkup = tags.length > 0
                ? `<div class="tag-row">${tags.map((tag) => `<span class="tag tag-${tag.type}">${escapeHtml(tag.label)}</span>`).join('')}</div>`
                : '';
            const voiceText = shot.voiceoverText?.trim();
            const motionPrompt = shot.motionPrompt?.trim();
            const contextLines = (shot.contextReferences || [])
                .filter((ref) => (ref.name || '').trim() || (ref.purpose || '').trim())
                .slice(0, 4)
                .map((ref) => `${(ref.name || ref.tag || 'Reference').trim()}${ref.purpose?.trim() ? `: ${ref.purpose.trim()}` : ''}`);

            const description = (shot.description || '').trim();
            const prompt = (shot.prompt || '').trim();
            const duplicateDescription = Boolean(description && prompt && description === prompt);
            const detailEntries = [
                { label: duplicateDescription ? 'Description and Prompt' : 'Prompt', copy: prompt || 'No prompt', mono: true },
                ...(motionPrompt ? [{ label: 'Motion Prompt', copy: motionPrompt }] : []),
                ...(voiceText ? [{ label: 'Voiceover', copy: voiceText }] : []),
                ...(contextLines.length > 0 ? [{ label: 'Context References', copy: contextLines.join('\n') }] : []),
            ];
            const detailPages = planStoryboardPdfDetailPages(detailEntries);
            const renderDetails = (page: typeof detailPages[number]) => page.map((entry) => `
                <div class="detail-block">
                    <div class="detail-label">${escapeHtml(entry.label)}${entry.continued ? ' (continued)' : ''}</div>
                    <div class="detail-copy${entry.mono ? ' mono' : ''}">${escapeHtml(entry.copy)}</div>
                </div>
            `).join('');
            const shotHeader = `
                <div class="shot-topline">
                    <div>
                        <div class="shot-label">Shot ${escapeHtml(formatShotLabel(shot))}</div>
                        <div class="shot-meta-line">Director: ${escapeHtml(personaLabel)}</div>
                    </div>
                    <div class="shot-meta">
                        <span>Camera: ${escapeHtml(cameraPreset?.label || 'Auto')}</span>
                        <span>Lens: ${escapeHtml(lensPreset?.label || 'Auto')}</span>
                    </div>
                </div>`;

            const pageFooter = (label: string) => `<footer class="page-footer"><span>${escapeHtml(projectTitle)} Storyboard</span><span>${escapeHtml(label)} · Page {{PAGE_NUMBER}}</span></footer>`;
            const firstPage = `
                <article class="shot-card shot-page" data-shot="${escapeHtml(formatShotLabel(shot))}" data-page-kind="shot">
                    <div class="shot-media ${imageSrc ? '' : 'shot-media-empty'}">
                        ${imageSrc
                            ? `<img src="${escapeHtml(imageSrc)}" alt="Shot ${escapeHtml(formatShotLabel(shot))}" />`
                            : `<div class="shot-placeholder">No storyboard frame</div>`}
                    </div>
                    <div class="shot-body">
                        ${shotHeader}
                        ${!duplicateDescription ? `<p class="shot-description">${escapeHtml(description || prompt || 'No description')}</p>` : ''}
                        ${tagMarkup}
                        ${renderDetails(detailPages[0] || [])}
                    </div>
                    ${pageFooter(`Shot ${formatShotLabel(shot)}`)}
                </article>
            `;
            const continuationPages = detailPages.slice(1).map((page, index) => `
                <article class="shot-card shot-page shot-continuation" data-shot="${escapeHtml(formatShotLabel(shot))}" data-page-kind="continuation">
                    <div class="shot-body">
                        <div class="continuation-label">Shot ${escapeHtml(formatShotLabel(shot))} · continuation ${index + 1}</div>
                        ${renderDetails(page)}
                    </div>
                    ${pageFooter(`Shot ${formatShotLabel(shot)} continuation ${index + 1}`)}
                </article>
            `);
            return [firstPage, ...continuationPages];
        }));
        const shotPages = shotCardGroups.flat().map((page, index) => page.replace('{{PAGE_NUMBER}}', String(index + 2)));

        return `
            <!doctype html>
            <html lang="en">
                <head>
                    <meta charset="utf-8" />
                    <title>${escapeHtml(projectTitle)} Storyboard</title>
                    <style>
                        @page {
                            size: A4 landscape;
                            margin: 12mm;
                        }
                        * {
                            box-sizing: border-box;
                        }
                        html, body {
                            margin: 0;
                            padding: 0;
                            font-family: Arial, Helvetica, sans-serif;
                            color: #0f172a;
                            background: #f8fafc;
                        }
                        body {
                            padding: 0;
                        }
                        .report {
                            display: flex;
                            flex-direction: column;
                            gap: 12px;
                        }
                        .summary {
                            background: linear-gradient(135deg, #0f172a, #1e293b 60%, #334155);
                            color: #f8fafc;
                            border-radius: 18px;
                            padding: 18px 22px;
                            break-inside: avoid;
                            position: relative;
                        }
                        .eyebrow {
                            font-size: 11px;
                            letter-spacing: 0.18em;
                            text-transform: uppercase;
                            opacity: 0.72;
                            margin-bottom: 10px;
                        }
                        h1 {
                            margin: 0;
                            font-size: 28px;
                            line-height: 1.1;
                        }
                        .logline {
                            margin: 10px 0 0;
                            font-size: 13px;
                            line-height: 1.5;
                            color: rgba(248, 250, 252, 0.88);
                            max-width: 900px;
                        }
                        .summary-grid {
                            display: grid;
                            grid-template-columns: repeat(4, minmax(0, 1fr));
                            gap: 10px;
                            margin-top: 16px;
                        }
                        .summary-card {
                            background: rgba(255, 255, 255, 0.08);
                            border: 1px solid rgba(255, 255, 255, 0.14);
                            border-radius: 12px;
                            padding: 10px 12px;
                        }
                        .summary-label {
                            font-size: 10px;
                            text-transform: uppercase;
                            letter-spacing: 0.14em;
                            opacity: 0.68;
                            margin-bottom: 6px;
                        }
                        .summary-value {
                            font-size: 13px;
                            font-weight: 700;
                        }
                        .shot-card {
                            background: #ffffff;
                            border: 1px solid #dbe4f0;
                            border-radius: 18px;
                            overflow: hidden;
                            display: grid;
                            grid-template-columns: 40% 60%;
                            min-height: 250px;
                            break-inside: avoid;
                            page-break-inside: avoid;
                            box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
                        }
                        .continuation-label {
                            font-size: 18px;
                            font-weight: 800;
                            padding-bottom: 10px;
                            border-bottom: 2px solid #cbd5e1;
                        }
                        .page-footer {
                            position: absolute;
                            left: 0;
                            right: 0;
                            bottom: 0;
                            display: flex;
                            justify-content: space-between;
                            gap: 12px;
                            border-top: 1px solid #cbd5e1;
                            padding-top: 5px;
                            color: #64748b;
                            font-size: 8px;
                            letter-spacing: 0.04em;
                        }
                        .summary .page-footer {
                            left: 22px;
                            right: 22px;
                            bottom: 14px;
                            border-color: rgba(255, 255, 255, 0.22);
                            color: rgba(248, 250, 252, 0.72);
                        }
                        .shot-media {
                            background: #0f172a;
                            min-height: 250px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            overflow: hidden;
                        }
                        .shot-media img {
                            width: 100%;
                            height: 100%;
                            object-fit: cover;
                            display: block;
                        }
                        .shot-media-empty {
                            background: linear-gradient(135deg, #1f2937, #111827);
                        }
                        .shot-placeholder {
                            color: rgba(255, 255, 255, 0.7);
                            font-size: 14px;
                            letter-spacing: 0.08em;
                            text-transform: uppercase;
                        }
                        .shot-body {
                            padding: 16px 18px;
                            display: flex;
                            flex-direction: column;
                            gap: 10px;
                        }
                        .shot-topline {
                            display: flex;
                            align-items: flex-start;
                            justify-content: space-between;
                            gap: 12px;
                        }
                        .shot-label {
                            font-size: 22px;
                            font-weight: 800;
                            line-height: 1.1;
                            margin-bottom: 4px;
                        }
                        .shot-meta-line {
                            font-size: 11px;
                            color: #475569;
                            text-transform: uppercase;
                            letter-spacing: 0.12em;
                        }
                        .shot-meta {
                            display: flex;
                            flex-direction: column;
                            gap: 4px;
                            align-items: flex-end;
                            font-size: 11px;
                            color: #334155;
                            text-align: right;
                        }
                        .shot-description {
                            margin: 0;
                            font-size: 13px;
                            line-height: 1.5;
                            color: #1e293b;
                        }
                        .tag-row {
                            display: flex;
                            flex-wrap: wrap;
                            gap: 6px;
                        }
                        .tag {
                            display: inline-flex;
                            align-items: center;
                            border-radius: 999px;
                            padding: 4px 8px;
                            font-size: 10px;
                            font-weight: 700;
                            letter-spacing: 0.04em;
                        }
                        .tag-character {
                            background: #ede9fe;
                            color: #6d28d9;
                        }
                        .tag-environment {
                            background: #ccfbf1;
                            color: #0f766e;
                        }
                        .tag-product {
                            background: #fce7f3;
                            color: #be185d;
                        }
                        .detail-block {
                            border-top: 1px solid #e2e8f0;
                            padding-top: 8px;
                        }
                        .detail-label {
                            font-size: 10px;
                            font-weight: 800;
                            letter-spacing: 0.14em;
                            text-transform: uppercase;
                            color: #64748b;
                            margin-bottom: 5px;
                        }
                        .detail-copy {
                            font-size: 11px;
                            line-height: 1.45;
                            color: #334155;
                            white-space: pre-wrap;
                            word-break: break-word;
                        }
                        .mono {
                            font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
                            font-size: 10.5px;
                        }
                        .context-list {
                            margin: 0;
                            padding-left: 18px;
                            font-size: 11px;
                            line-height: 1.45;
                            color: #334155;
                        }
                        @media print {
                            html, body { background: #fff; }
                            .report { display: block; }
                            .summary { break-after: page; min-height: 186mm; }
                            .shot-card { display: block; min-height: 186mm; position: relative; padding-bottom: 8mm; overflow: visible; border: 0; border-radius: 0; box-shadow: none; break-before: auto; break-after: page; break-inside: avoid; page-break-inside: avoid; }
                            .shot-media { float: left; width: 34%; height: 150px; min-height: 0; margin: 0 16px 10px 0; }
                            .shot-media img { object-fit: contain; }
                            .shot-body { display: block; padding: 0; }
                            .shot-topline { margin-bottom: 8px; }
                            .shot-description, .detail-copy, .mono { font-size: 8.5px; line-height: 1.24; }
                            .detail-block { margin-top: 6px; padding-top: 6px; }
                            .detail-label { break-after: avoid; }
                            .shot-card::after { content: ''; display: block; clear: both; }
                            .shot-continuation .shot-body { padding: 0; }
                        }
                    </style>
                </head>
                <body>
                    <main class="report">
                        <section class="summary">
                            <div class="eyebrow">AI Video Production Editor</div>
                            <h1>${escapeHtml(projectTitle)} Storyboard</h1>
                            ${logline ? `<p class="logline">${escapeHtml(logline)}</p>` : ''}
                            <div class="summary-grid">
                                <div class="summary-card">
                                    <div class="summary-label">Shots</div>
                                    <div class="summary-value">${exportShots.length}</div>
                                </div>
                                <div class="summary-card">
                                    <div class="summary-label">Scope</div>
                                    <div class="summary-value">${escapeHtml(scopeLabel)}</div>
                                </div>
                                <div class="summary-card">
                                    <div class="summary-label">Style</div>
                                    <div class="summary-value">${escapeHtml(styleLabel)}</div>
                                </div>
                                <div class="summary-card">
                                    <div class="summary-label">Exported</div>
                                    <div class="summary-value">${escapeHtml(exportedAt.toLocaleString())}</div>
                                </div>
                            </div>
                            <footer class="page-footer"><span>${escapeHtml(projectTitle)} Storyboard</span><span>Overview · Page 1</span></footer>
                        </section>
                        ${shotPages.join('')}
                    </main>
                </body>
            </html>
        `;
    };

    const openStoryboardPdfPrintWindow = (html: string) => {
        const blob = new Blob([html], { type: 'text/html' });
        const iframeUrl = URL.createObjectURL(blob);
        const iframe = document.createElement('iframe');
        // Defense in depth: this HTML is escaped above, but an unsandboxed iframe would still
        // run any script that got through with this Electron window's full privileges.
        iframe.sandbox.add('allow-same-origin');
        iframe.style.position = 'fixed';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.opacity = '0';
        iframe.style.pointerEvents = 'none';
        iframe.style.border = '0';

        const cleanup = () => {
            window.setTimeout(() => {
                URL.revokeObjectURL(iframeUrl);
                iframe.remove();
            }, 1000);
        };

        iframe.onload = () => {
            const frameWindow = iframe.contentWindow;
            if (!frameWindow) {
                cleanup();
                return;
            }

            const handleAfterPrint = () => {
                frameWindow.removeEventListener('afterprint', handleAfterPrint);
                cleanup();
            };

            frameWindow.addEventListener('afterprint', handleAfterPrint);
            window.setTimeout(() => {
                try {
                    frameWindow.focus();
                    frameWindow.print();
                } catch {
                    cleanup();
                }
            }, 300);
        };

        iframe.src = iframeUrl;
        document.body.appendChild(iframe);
    };

    const buildFcpxml = async () => {
        return buildFcpxmlFromShotPrompts({
            projectName: storyBible.title || 'Rough Cut',
            fps: 30,
            width: 1920,
            height: 1080,
            shots: shotPrompts,
            getDuration: getVideoDuration,
        });
    };

    const handleExportXml = async (target: 'premiere' | 'resolve') => {
        try {
            const xml = await buildFcpxml();
            const projectSegment = sanitizeFileSegment(storyBible.title || 'ai_video_studio');
            downloadTextFile(`${projectSegment}_${target}.fcpxml`, xml, 'application/xml');
        } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            setError(msg);
        }
    };

    const handleExportStoryboardPdf = async () => {
        try {
            setIsLoading('Exporting Storyboard PDF...');
            const html = await buildStoryboardExportHtml();
            const defaultFileName = `${sanitizeFileSegment(storyBible.title || 'storyboard')}-storyboard.pdf`;
            const exportApi = window.electron?.project?.exportStoryboardPdf;

            if (exportApi) {
                const result = await exportApi({
                    folderPath: projectPath,
                    defaultFileName,
                    html,
                });
                if (result.canceled) return;
                if (!result.ok) {
                    throw new Error(result.error || 'Storyboard PDF export failed.');
                }
                pushUiStatus(result.outputPath ? `Storyboard PDF exported to ${result.outputPath}` : 'Storyboard PDF exported.');
                return;
            }

            openStoryboardPdfPrintWindow(html);
            pushUiStatus('Print dialog opened. Choose "Save as PDF" to export.');
        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    // --- Review Phase Logic ---
    const handleAnalyzeDraft = async () => {
        setIsLoading("Analyzing Project Draft for Consistency...");
        try {
            const draftData = shotPrompts.map(s => ({
                shot: s.shot,
                description: s.description,
                prompt: s.prompt,
                imageUrl: s.imageUrl
            }));

            const feedback = await analyzeProjectDraft(storyBible.script, storyBible.productionGuidelines, draftData);
            setReviewFeedback(feedback);

            if (feedback.shotSpecificFeedback) {
                setShotPrompts(prev => prev.map(shot => {
                    const specific = feedback.shotSpecificFeedback.find(f => f.shot === shot.shot);
                    return specific ? { ...shot, aiFeedback: specific.feedback } : shot;
                }));
            }

        } catch (e) {
            handleError(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreatePoster = async () => {
        setIsLoading("Designing Movie Poster...");
        try {
            const poster = await generateMoviePoster(storyBible, references, stylePrompt);
            updateBible({ posterUrl: poster.url });
        } catch (e) { handleError(e); } finally { setIsLoading(false); }
    };

    const phases = phaseCatalog.filter((phase) => allowedPhaseIds.includes(phase.id) && (teamMode || phase.kind === 'step'));
    const activePhaseMeta = getPhaseMeta(activePhase);
    const isToolPhase = !teamMode && activePhaseMeta?.kind === 'tool';
    const activeToolParent: ProductionPhase | null = isToolPhase
        ? (activePhaseMeta?.parent && allowedPhaseIds.includes(activePhaseMeta.parent) ? activePhaseMeta.parent : (phases[0]?.id ?? null))
        : null;
    const activePhaseLabel = getPhaseLabel(activePhase);
    const hasWorldbuildingContent = (() => {
        const value = storyBible.worldbuilding as unknown;
        if (!value || typeof value !== 'object') return false;
        return Object.values(value as Record<string, unknown>).some((entry) => {
            if (typeof entry === 'string') return entry.trim().length > 0;
            if (Array.isArray(entry)) return entry.length > 0;
            if (entry && typeof entry === 'object') return Object.keys(entry as object).length > 0;
            return false;
        });
    })();
    /** Content-based, not positional: a step is done when it produced something. */
    const phaseDone: Partial<Record<ProductionPhase, boolean>> = {
        script: Boolean(storyBible.script?.trim()),
        worldbuilding: hasWorldbuildingContent,
        concept: references.some((ref) => Boolean(ref.imageUrl)),
        storyboard: shotPrompts.some((shot) => Boolean(shot.imageUrl)),
        filming: shotPrompts.some((shot) => Boolean(shot.videoUrl)),
        review: Boolean(reviewFeedback),
        marketing: (storyBible.extraAssets?.assets || []).some((asset) => Boolean(asset.imageUrl)),
        publishing: Boolean(storyBible.publishDetails?.titles.length || storyBible.publishDetails?.description?.trim() || storyBible.extraDocuments?.length),
    };
    const canOpenExportStep = !teamMode && Boolean(onOpenWorkspace);
    const stepPanelSteps = buildStepPanelSteps({ phases, phaseDone, deliveryState: projectProgress.delivery.state, canOpenExport: canOpenExportStep });
    const stepTotal = stepPanelSteps.length;
    const projectLabel = (storyBible.title || projectPath?.split(/[\\/]/).pop() || 'Untitled Project').trim();
    const readinessItems: Array<{
        id: string;
        label: string;
        detail: string;
        complete: boolean;
        actionLabel?: string;
        onAction?: () => void;
    }> = [
        {
            id: 'provider',
            label: projectProgress.setup.checks[0].label,
            detail: projectProgress.setup.checks[0].detail,
            complete: projectProgress.setup.checks[0].complete,
            actionLabel: 'Open Settings',
            onAction: () => onOpenSettings?.(),
        },
        {
            id: 'references',
            label: projectProgress.setup.checks[1].label,
            detail: projectProgress.setup.checks[1].detail,
            complete: projectProgress.setup.checks[1].complete,
            actionLabel: 'Add References',
            onAction: () => setActivePhase('concept'),
        },
        {
            id: 'shot-plan',
            label: projectProgress.setup.checks[2].label,
            detail: projectProgress.setup.checks[2].detail,
            complete: projectProgress.setup.checks[2].complete,
            actionLabel: 'Open Storyboard',
            onAction: () => setActivePhase('storyboard'),
        },
        {
            id: 'storyboard',
            label: projectProgress.setup.checks[3].label,
            detail: projectProgress.setup.checks[3].detail,
            complete: projectProgress.setup.checks[3].complete,
            actionLabel: 'Complete Storyboard',
            onAction: () => setActivePhase('storyboard'),
        },
    ];
    const nextReadinessItem = readinessItems.find((item) => !item.complete);
    const currentPhaseIndex = Math.max(0, phases.findIndex((phase) => phase.id === (activeToolParent || activePhase)));
    const nextPhase = phases[currentPhaseIndex + 1] || null;

    /** Same parts as the storyboard generation prompt, for the inspector preview. */
    const previewStoryboardPrompt = (shot: ShotPrompt) => {
        const { lensPreset, shotTypePrompt, lightingPrompt, cameraLensPrompt } = shotLookWords(shot);
        return [
            stylePrompt,
            shot.continuityRefinedPrompt?.trim() || shot.prompt || shot.description || '',
            shotTypePrompt,
            lightingPrompt,
            shot.cameraAngle ? `camera angle: ${shot.cameraAngle}` : '',
            cameraLensPrompt,
            buildAspectRatioPromptHint(referenceAspectRatio, lensPreset?.aspectRatioHint),
            shot.visualTriggers && shot.visualTriggers.length > 0 ? `visual triggers: ${shot.visualTriggers.join(', ')}` : '',
            leaveOutLine(shot.leaveOut),
        ].filter(Boolean).join('. ');
    };

    /** The text Film would send for this shot now, built by the same steps. `later` lists what is only known while filming. */
    const previewFilmingPrompt = (shot: ShotPrompt): { prompt: string; later: string[] } => {
        const burstPrompt = shot.burstFrame?.prompt?.trim() || '';
        const base = stripContinuityAnchors(burstPrompt || shot.filmingContinuityRefinedPrompt?.trim() || shot.motionPrompt?.trim());
        if (!base) return { prompt: '', later: [] };
        const hasRecording = !burstPrompt && Boolean(shot.voiceoverUrl);
        const { recordedOnScreenSpeaker, audioFx } = filmingAudioFor(shot, hasRecording);
        const shaped = shapeFilmingPrompt(shot, base, { burstPrompt, anchorText: '', hasReferences: Boolean(shot.startFrameUrl || shot.imageUrl) });
        const { voicePlan, narrationSpeaker, speakerWords } = filmingVoiceFor(shot, videoModel, { burstPrompt, audioFx, recordedOnScreenSpeaker, hasRecording });
        const prompt = lockFilmingPrompt(shot, [
            finishFilmingPrompt(shot, shaped, { burstPrompt, voicePlan, speaker: speakerWords, audioFx }),
            isVeoModel(videoModel) ? buildVeoElementsHintForShot(shot) : '',
        ].filter(Boolean).join(' '), burstPrompt);
        const later = [
            !burstPrompt && useGeminiContextMemory ? 'a line about matching references, when any are found' : '',
            narrationSpeaker && !narrationSpeaker.voiceOnly && speakerWords.type === 'character' ? 'details of the locked voice' : '',
            videoModel === 'auto' ? 'changes for the model that Auto picks' : '',
            videoModel === 'minimax-h3-reference-fal' ? 'the list of reference pictures' : '',
        ].filter(Boolean);
        return { prompt, later };
    };

    const renderSceneStrip = (mode: 'storyboard' | 'filming') => {
        if (!sceneNavigationAvailable) return null;
        const all = effectiveSceneNumber === null;
        return (
            <nav className="scene-strip" aria-label="Scenes">
                <button type="button" className={`scene-strip__chip ${all ? 'scene-strip__chip--active' : ''}`} onClick={() => selectScene(null)}>
                    <span>All</span>
                    <small>{mode === 'storyboard' ? projectProgress.production.framed : projectProgress.production.rendered}/{shotPrompts.length} {mode === 'storyboard' ? 'framed' : 'rendered'}</small>
                </button>
                {projectScenes.map((scene) => {
                    const active = !all && scene.sceneNumber === effectiveSceneNumber;
                    const progress = mode === 'storyboard' ? scene.frameCount : scene.videoCount;
                    const done = scene.shotCount > 0 && progress >= scene.shotCount;
                    return (
                        <button
                            key={scene.sceneNumber}
                            type="button"
                            className={`scene-strip__chip ${active ? 'scene-strip__chip--active' : ''} ${done ? 'scene-strip__chip--done' : ''}`}
                            title={scene.slugline}
                            onClick={() => selectScene(scene.sceneNumber)}
                        >
                            <span>Sc {scene.sceneNumber}</span>
                            <small>{scene.shotCount === 0 ? 'no shots' : `${progress}/${scene.shotCount}`}</small>
                        </button>
                    );
                })}
                {unassignedShotCount > 0 && <span className="scene-strip__note">{unassignedShotCount} without scene</span>}
                {(() => {
                    if (all) return null;
                    const index = projectScenes.findIndex((scene) => scene.sceneNumber === effectiveSceneNumber);
                    const current = projectScenes[index];
                    const next = projectScenes[index + 1];
                    if (!current || !next) return null;
                    const progress = mode === 'storyboard' ? current.frameCount : current.videoCount;
                    if (current.shotCount === 0 || progress < current.shotCount) return null;
                    return (
                        <button type="button" className="scene-strip__chip scene-strip__chip--next" onClick={() => selectScene(next.sceneNumber)}>
                            <span>Next: Sc {next.sceneNumber} ›</span>
                            <small>scene {current.sceneNumber} is done</small>
                        </button>
                    );
                })()}
            </nav>
        );
    };


    return (
        <div className={`project-hub h-full flex flex-col ${teamMode ? 'project-hub--team' : ''}`}>
            {/* Main Workspace Area */}
            <div className="flex-grow overflow-hidden relative">
                <StyleReferencePicker open={styleRefsOpen} onClose={() => setStyleRefsOpen(false)} storyBible={storyBible} setStoryBible={setStoryBible} libraryAssets={libraryAssets} references={references} shotPrompts={shotPrompts} />
                {isLoading && (
                    <div className="project-hub__loading" role="status" aria-live="polite">
                        <span className="pk-spinner" />
                        <span>{typeof isLoading === 'string' ? isLoading : 'Working…'}</span>
                        {typeof isLoading === 'string' && isLoading.startsWith('Generating required character angles') && (
                            <button type="button" className="app-button" onClick={() => setIsLoading(false)}>Run in background</button>
                        )}
                    </div>
                )}

                <div key={activePhase} ref={phaseScrollRef} className="h-full overflow-y-auto project-hub__scroll custom-scrollbar">
                    <div className={`project-hub__inner pw-inner ${stepPanelFolded ? 'pw-inner--folded' : ''} ${chatOpen && chatPanel ? 'project-hub__inner--chat' : ''}`}>
                        {error && (
                            <div className="pk-alert pk-alert--danger mb-4 flex justify-between items-start gap-3" role="alert">
                                <span className="min-w-0 break-words">{error.length > 400 ? `${error.slice(0, 400)}…` : error}</span>
                                <button type="button" onClick={() => setError(null)} className="edit-icon-btn" aria-label="Dismiss">&times;</button>
                            </div>
                        )}

                        <aside className="project-hub__nav pw-panel" aria-label="Project navigation">
                            <div className="pw-head">
                                <span className="pw-head__label">Project work</span>
                                <button type="button" className="pw-fold-btn" onClick={toggleStepPanel} aria-pressed={stepPanelFolded} title={stepPanelFolded ? 'Open the step panel' : 'Fold the step panel to numbers'}>{stepPanelFolded ? '»' : '«'}</button>
                            </div>
                            <div className="project-hub__nav-head pw-x">
                                <div className="project-hub-kicker">Project</div>
                                <h2 className="project-hub__title">{projectLabel}</h2>
                                {!teamMode && onOpenWorkspace && (
                                    <button type="button" className="project-hub__switch" onClick={() => onOpenWorkspace('PROJECTS')}>Switch project ›</button>
                                )}
                            </div>
                            <details className="pw-fold pw-x">
                                <summary>Progress &amp; format <span className="pw-fold__meta">{getProductionFormat(storyBible.productionFormat).label}</span></summary>
                                <div className="pw-fold__body">
                                <div className="project-hub__progress-grid" aria-label="Project progress">
                                    {([
                                        ['Setup', projectProgress.setup, () => setActivePhase('concept')],
                                        ['Production', projectProgress.production, () => setActivePhase('filming')],
                                        ['Delivery', projectProgress.delivery, onOpenWorkspace ? () => onOpenWorkspace('EXPORT') : undefined],
                                    ] as Array<[string, ProjectProgressMetric, (() => void) | undefined]>).map(([label, metric, action]) => (
                                        <button key={label} type="button" className={`project-hub__progress-card project-hub__progress-card--${metric.state}`} onClick={action} disabled={!action} title={metric.detail}>
                                            <span className="project-hub__progress-card-head"><strong>{label}</strong><span>{metric.percent === null ? '—' : `${metric.percent}%`}</span></span>
                                            <span className="project-hub__progress" aria-hidden="true"><span style={{ width: `${metric.percent ?? 0}%` }} /></span>
                                            <span className="project-hub__progress-label">{metric.label}{metric.total > 0 && label !== 'Setup' ? ` · ${metric.completed}/${metric.total}` : ''}</span>
                                        </button>
                                    ))}
                                </div>

                            <label className="project-hub__format">
                                <span className="project-hub-kicker">Format</span>
                                <select
                                    className="app-select app-select--compact"
                                    value={storyBible.productionFormat || 'feature'}
                                    onChange={(event) => {
                                        const nextId = event.target.value as typeof PRODUCTION_FORMATS[number]['id'];
                                        setStoryBible((prev) => ({ ...prev, productionFormat: nextId }));
                                    }}
                                >
                                    {PRODUCTION_FORMATS.map((format) => (
                                        <option key={format.id} value={format.id}>{format.label}</option>
                                    ))}
                                </select>
                                <span className="project-hub__format-hint">{getProductionFormat(storyBible.productionFormat).tagline} — {getProductionFormat(storyBible.productionFormat).description} Typical shot: about {getProductionFormat(storyBible.productionFormat).shotDuration} s.</span>
                            </label>

                            {storyBible.productionFormat === 'commercial' && (
                                <label className="project-hub__format">
                                    <span className="project-hub-kicker">Commercial subject</span>
                                    <select
                                        className="app-select app-select--compact"
                                        value={storyBible.commercialSubject || ''}
                                        aria-label="Commercial subject"
                                        onChange={(event) => {
                                            const next = event.target.value as typeof COMMERCIAL_SUBJECTS[number]['id'] | '';
                                            setStoryBible((prev) => ({ ...prev, commercialSubject: next || undefined }));
                                        }}
                                    >
                                        <option value="">None (general commercial)</option>
                                        {COMMERCIAL_SUBJECTS.map((subject) => (
                                            <option key={subject.id} value={subject.id}>{subject.label}</option>
                                        ))}
                                    </select>
                                    <span className="project-hub__format-hint">{getCommercialSubject(storyBible.commercialSubject)?.hint || 'Optional: adds a camera guide line for product, fashion, food, sports, car or property films.'}</span>
                                </label>
                            )}
                                </div>
                            </details>

                            {chatPanel && !teamMode && (
                                <button
                                    type="button"
                                    onClick={() => setChatOpen((open) => !open)}
                                    data-studio-action="project-chat"
                                    aria-pressed={chatOpen}
                                    className={`project-hub__phase project-hub__phase--chat pw-step pw-step--chat ${chatOpen ? 'project-hub__phase--active' : ''}`}
                                    title="Chat with the AI about this project. Optional."
                                >
                                    <span className="project-hub__phase-step" aria-hidden="true">·</span>
                                    <SparklesIcon className="project-hub__phase-icon" />
                                    <span className="project-hub__phase-text">
                                        <span className="project-hub__phase-label">AI Chat</span>
                                        <span className="project-hub__phase-hint">This project's conversations · optional</span>
                                    </span>
                                </button>
                            )}

                            <ol className="project-hub__phases pw-steps" role="list">
                                {phases.map((phase, index) => {
                                    const isActive = !chatOpen && (activePhase === phase.id || activeToolParent === phase.id);
                                    const isPast = Boolean(phaseDone[phase.id]);
                                    const emphasised = getProductionFormat(storyBible.productionFormat).emphasisPhases.includes(phase.id);
                                    return (
                                        <li key={phase.id}>
                                            <button
                                                type="button"
                                                onClick={() => { setChatOpen(false); setActivePhase(phase.id as ProductionPhase); }}
                                                data-studio-action={`project-phase:${phase.id}`}
                                                className={`project-hub__phase pw-step ${isActive ? 'project-hub__phase--active' : ''} ${isPast && !isActive ? 'project-hub__phase--done' : ''}`}
                                                title={`${phase.label}: ${PHASE_DESCRIPTIONS[phase.id]}`}
                                                aria-label={`Step ${index + 1}: ${phase.label}${isPast ? ' (done)' : ''}`}
                                            >
                                                <span className="project-hub__phase-step">{isPast && !isActive ? '✓' : index + 1}</span>
                                                <phase.icon className="project-hub__phase-icon" />
                                                <span className="project-hub__phase-text">
                                                    <span className="project-hub__phase-label">{phase.label}</span>
                                                    <span className="project-hub__phase-hint">{PHASE_DESCRIPTIONS[phase.id]}</span>
                                                </span>
                                                {emphasised && <span className="project-hub__phase-dot" title="Key phase for this format" />}
                                            </button>
                                        </li>
                                    );
                                })}
                                {canOpenExportStep && (() => {
                                    const exportStep = stepPanelSteps.find((step) => step.id === EXPORT_STEP_ID);
                                    if (!exportStep) return null;
                                    return (
                                        <li key={EXPORT_STEP_ID}>
                                            <button
                                                type="button"
                                                onClick={() => { setChatOpen(false); onOpenWorkspace?.('EXPORT'); }}
                                                data-studio-action="project-phase:export"
                                                className={`project-hub__phase pw-step ${exportStep.done ? 'project-hub__phase--done' : ''}`}
                                                title={`Export: ${projectProgress.delivery.label}. Opens the Export page.`}
                                                aria-label={`Step ${exportStep.number}: Export${exportStep.done ? ' (done)' : ''}`}
                                            >
                                                <span className="project-hub__phase-step">{exportStep.done ? '✓' : exportStep.number}</span>
                                                <ExportIcon className="project-hub__phase-icon" />
                                                <span className="project-hub__phase-text">
                                                    <span className="project-hub__phase-label">Export</span>
                                                    <span className="project-hub__phase-hint">{projectProgress.delivery.label} · opens Export</span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })()}
                            </ol>

                            <div className={`pw-x project-hub__next ${nextReadinessItem ? 'project-hub__next--attention' : 'project-hub__next--ready'}`}>
                                <div className="project-hub-kicker">{nextReadinessItem ? 'Next step' : 'Ready to produce'}</div>
                                <div className="project-hub__next-title">{nextReadinessItem ? nextReadinessItem.label : 'Foundation is ready'}</div>
                                <p className="project-hub__next-text">
                                    {nextReadinessItem
                                        ? nextReadinessItem.detail
                                        : nextPhase
                                            ? `Continue with ${nextPhase.label}.`
                                            : 'Review the final pass or export when the cut is ready.'}
                                </p>
                                <div className="project-hub__next-actions">
                                    {nextReadinessItem?.onAction && (
                                        <button type="button" className="app-button app-primary text-xs" onClick={nextReadinessItem.onAction}>
                                            {nextReadinessItem.actionLabel}
                                        </button>
                                    )}
                                    {nextPhase && (
                                        <button type="button" className="app-button app-tertiary text-xs" onClick={() => setActivePhase(nextPhase.id)}>
                                            Open {nextPhase.label}
                                        </button>
                                    )}
                                </div>
                            </div>

                            <details className="project-hub__checklist pw-x">
                                <summary>Setup checklist · {readinessItems.filter((item) => item.complete).length}/{readinessItems.length}</summary>
                                <ul role="list">
                                    {readinessItems.map((item) => (
                                        <li key={item.id}>
                                            <button type="button" className={`project-hub__check ${item.complete ? 'project-hub__check--done' : ''}`} onClick={item.onAction} disabled={!item.onAction}>
                                                <span className="project-hub__check-state">{item.complete ? '✓' : '○'}</span>
                                                <span className="project-hub__check-text">
                                                    <span>{item.label}</span>
                                                    <small>{item.complete && !/no image yet/.test(item.detail) ? 'Ready' : item.detail}</small>
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </details>

                            {(getProductionFormat(storyBible.productionFormat).tips.length > 0 || formatSuggestionLines(getProductionFormat(storyBible.productionFormat)).length > 0) && (
                                <details className="project-hub__tips pw-x">
                                    <summary>Tips for {getProductionFormat(storyBible.productionFormat).label}</summary>
                                    <ul>
                                        {[...getProductionFormat(storyBible.productionFormat).tips, ...formatSuggestionLines(getProductionFormat(storyBible.productionFormat))].map((tip) => <li key={tip}>{tip}</li>)}
                                    </ul>
                                </details>
                            )}

                            {!teamMode && allowedPhaseIds.includes('team') && (
                                <div className="project-hub__tools pw-x">
                                    <button type="button" className={`app-button app-tertiary text-xs ${activePhase === 'team' ? 'is-active' : ''}`} onClick={() => setActivePhase('team')}>Team &amp; sync</button>
                                </div>
                            )}
                        </aside>

                        {chatOpen && chatPanel && (
                            <section className="project-hub__chat" aria-label="Project AI chat">{chatPanel}</section>
                        )}

                        <header className="project-hub__phase-head">
                            <div>
                                <div className="project-hub-kicker">{isToolPhase && activeToolParent ? `${getPhaseLabel(activeToolParent)} · tool` : `Step ${currentPhaseIndex + 1} of ${stepTotal}`}</div>
                                <h3>{activePhaseLabel}</h3>
                                <p>{PHASE_DESCRIPTIONS[activePhase]}</p>
                            </div>
                            <div className="project-hub__phase-nav">
                                {isToolPhase && activeToolParent ? (
                                    <button type="button" className="toolbar-button" onClick={() => setActivePhase(activeToolParent)}>‹ Back to {getPhaseLabel(activeToolParent)}</button>
                                ) : (
                                    <>
                                        {currentPhaseIndex > 0 && (
                                            <button type="button" className="toolbar-button" onClick={() => setActivePhase(phases[currentPhaseIndex - 1].id as ProductionPhase)}>‹ {phases[currentPhaseIndex - 1].label}</button>
                                        )}
                                        {nextPhase && (
                                            <button type="button" className="toolbar-button toolbar-button--text" onClick={() => setActivePhase(nextPhase.id)}>{nextPhase.label} ›</button>
                                        )}
                                        {!nextPhase && canOpenExportStep && (
                                            <button type="button" className="toolbar-button toolbar-button--text" onClick={() => onOpenWorkspace?.('EXPORT')}>Export ›</button>
                                        )}
                                    </>
                                )}
                            </div>
                        </header>


                        {/* Library Phase */}
                        {/* Script Phase */}
                        {activePhase === 'script' && (
                            <ScriptPhase {...{ addPreset, apiKeyReady, autoLinkMoodboardToConcept, cameraPresetId, canAnalyzeScript, canGenerateScript, canUseSceneWall, directorPersona, directorPersonaMeta, directorPersonaPromptOverride, directorPersonas, editInstruction, handleAnalyzeScript, handleAnalyzeScriptQuality, handleAppendBeat, handleApplyPersonaPreset, handleApplyScriptDoctor, handleApproveMoodboardLink, handleDeletePersonaPreset, handleEditScriptSelection, handleGenerateScript, handleLoadPersonaPreset, handleMoodboardClear, handleMoodboardRemove, handleMoodboardUpload, handleOneClickSceneWallPdfImport, handlePdfMoodboardExtract, handleRejectMoodboardLink, handleSavePersonaPreset, handleScriptImageUpload, handleScriptSelect, handleScriptUpload, handleSuggestNextBeats, isApplyingScriptDoctor, LENS_PRESETS, lensPresetId, moodboardFileInputRef, moodboardItems, moodboardLinkProgress, moodboardLinkReport, moodboardLinkSummary, onChangeSceneWallState, pdfMoodboardInputRef, personaImportError, personaImportOpen, personaImportText, personaPresetCameraId, personaPresetLensId, personaPresetLightingId, personaPresetName, personaPresetPersonaId, personaPresets, plotSuggestions, references, sceneWallState, scriptDoctorPreview, scriptDoctorStatus, scriptFileInputRef, scriptGenerationPrompt, scriptImageInputRef, scriptInputMode, scriptLength, scriptReport, scriptSceneWallPdfInputRef, scriptTextAreaRef, scriptWritingMode, selectedScriptText, setDirectorPersona, setDirectorPersonaPromptOverride, setEditInstruction, setPersonaImportError, setPersonaImportOpen, setPersonaImportText, setPersonaPresetCameraId, setPersonaPresetLensId, setPersonaPresetLightingId, setPersonaPresetName, setPersonaPresetPersonaId, setPlotSuggestions, setReferences, setScriptGenerationPrompt, setScriptInputMode, setScriptLength, setScriptReport, setScriptWritingMode, setShotPrompts, setShowEditPopup, setShowMoodboard, setShowPresets, setStoryBible, setStyleTab, setVisualStyle, shotPrompts, showEditPopup, showMoodboard, showPresets, storyBible, styleLock, styleSuggestions, styleTab, updateBible, visualStyle, worldLook }} />
                        )}

                        {activePhase === 'team' && (
                            <TeamPhase {...{ activeChatThreadId, activeProfileName, addCollaborator, addMeetingLink, addStorageLink, canSelectSyncFolder, chatAttachments, chatFileInputRef, chatMessage, chatMessages, collaborators, formatMeetingProvider, formatStorageProvider, handleChatAttachmentUpload, handlePickSyncFolder, handleSelectChatThread, handleSendChatMessage, handleSyncProviderChange, insertMention, isInSyncRoot, isSyncConfigured, meetingLabel, meetingLinks, meetingProvider, meetingUrl, mentionSuggestions, newCollaboratorName, newCollaboratorRole, onPullFromCloud, onPushToCloud, onReloadProject, projectCollaboration, projectPath, projectSync, removeChatAttachment, removeCollaborator, removeMeetingLink, removeStorageLink, renderChatMessageBody, setChatMessage, setMeetingLabel, setMeetingProvider, setMeetingUrl, setNewCollaboratorName, setNewCollaboratorRole, setProjectSync, setStorageLabel, setStorageProvider, setStorageUrl, shotPrompts, storageLabel, storageLinks, storageProvider, storageUrl, syncProviderLabel, syncStatus, updateCollaborator }} />
                        )}

                        {/* Worldbuilding Phase */}
                        {activePhase === 'worldbuilding' && (
                            <WorldbuildingPhase {...{ backFromWorldbuildingPhase, conceptLandingPhase, getPhaseLabel, nextFromWorldbuildingPhase, references, setActivePhase, storyBible, updateBible }} />
                        )}


                        {/* Director Phase */}
                        {activePhase === 'director' && (
                            <DirectorPhase {...{ activeDirectorSnapshotId, apiKeyReady, applyDirectorTranscriptToScript, canRunDirector, detectedScriptSceneCount, directorAudioInputRef, directorAudioSourceName, directorAudioStatus, directorAudioTranscript, directorPersona, directorPersonas, directorPlanInputRef, directorSceneListInput, directorSceneRangeEnd, directorSceneRangeStart, directorSceneScope, directorSceneSelectionEnabled, directorSceneTargetMode, directorSnapshotName, directorStoryboardSnapshots, directorTreatment, handleApplyDirectorToStoryboard, handleDeleteDirectorSnapshot, handleDirectorAudioUpload, handleDirectorPlanImport, handleLoadDirectorSnapshot, handleRunDirector, handleSaveCurrentDirectorSnapshot, handleUseMissingShotSceneScope, isDirecting, isDirectorAudioTranscribing, missingStoryboardSceneNumbers, setActiveDirectorSnapshotId, setDirectorAudioSourceName, setDirectorAudioStatus, setDirectorAudioTranscript, setDirectorPersona, setDirectorSceneListInput, setDirectorSceneRangeEnd, setDirectorSceneRangeStart, setDirectorSceneTargetMode, setDirectorSnapshotName, setDirectorTreatment, setIsDirectorVoiceOpen, updateBible }} />
                        )}

                        {/* Concept Phase */}
                        {activePhase === 'concept' && (
                            <ConceptPhase {...{ addAgeVariant, addCustomEnvironmentCoverageZone, AGE_PRESETS, angleImageModel, angleSameLabel, appendGarmentPieceReferenceFiles, appendOutfitReferenceFiles, applyReferenceVersion, askAgentToBuildEnvironment, canGenerateConcepts, canGenerateStoryboard, charactersMissingBase, charactersMissingOutfits, conceptBatch, conceptBatchItems, conceptBrandingSubtab, conceptCharacterSubtab, conceptEntityTab, conceptEnvironmentSubtab, conceptPropSubtab, customCoverageZoneDrafts, elevenLabsVoices, ensureReferencePrompt, environment3dEngine, environmentWorldModel, environmentWorldModelOptions, fileToDataUrl, finalizeReferenceImage, finalReferencePrompt, generateAgeVariant, generateAllAgeVariants, generateReferenceImageWithAngles, handleBuildEnvironment3d, handleError, handleGenerateAllCharacterAges, handleGenerateAllCharacterAngles, handleGenerateAllCharacterBases, handleGenerateAllCharacterOutfits, handleGenerateAllPrompts, handleGenerateAllReferenceAngles, handleGenerateCharacterOutfits, handleGenerateCharacterProfile, handleGenerateCharacterSwimsuitBase, handleGenerateEnvironmentWorld, handleGenerateOutfitAngles, handleGenerateOutfitGarmentPiece, handleGenerateReferenceAngles, handleGenerateStoryboard, handleLoadElevenLabsVoices, handleReferenceUpload, handleRegenerateOutfitImage, imagePromptBrief, imageSize, isLoading, isMultiAngleModel, isReferenceModelDropdownOpen, missingAgeCount, normalizeCoverageZoneLabel, onAskAssistant, onOpenWorkspace, onSendWorldMeshToSetDesign, openLibraryPicker, openRelightForReference, outfitImageModel, referenceAspectRatio, referenceImageModel, referenceLoraScale, referenceLoraUrl, referenceModelLabel, references, referenceStylePrompt, regenerateReferenceImage, removeAgeVariant, removeGarmentPieceReference, removeOutfitReference, sameAsImageModelLabel, setActiveCharacterSheetId, setActivePhase, setAngleImageModel, setConceptBrandingSubtab, setConceptCharacterSubtab, setConceptEntityTab, setConceptEnvironmentSubtab, setConceptPropSubtab, setCustomCoverageZoneDrafts, setEnvironment3dEngine, setEnvironmentWorldModel, setFullResView, setGarmentPieceSelectedReference, setImageSize, setIsReferenceModelDropdownOpen, setOutfitImageModel, setReferenceAspectRatio, setReferenceImageModel, setReferenceLoraScale, setReferenceLoraUrl, setReferences, setVeoJobStatus, setVisualStyle, shotPrompts, storyBible, styleRefsButton, styleSuggestions, toggleEnvironmentCoverageZone, updateBible, updateCharacterOutfit, updateCharacterReference, updateReferenceFields, updateReferenceItem, upsertOutfitGarmentPiece, veoJobStatus, voiceListError, voiceListStatus }} />
                        )}

                        {/* Scene Wall Phase (Pro) */}
                        {activePhase === 'scene_wall' && canUseSceneWall && (
                            <SceneWallPhase {...{ handleDeepSyncSceneWallFromScript, handleGenerateSceneWallOutfits, handleOpenSceneInStoryboard, onChangeSceneWallState, onToggleSceneWallFeature, references, sceneWallCharacterRefs, sceneWallCharactersWithBaseImage, sceneWallEnabled, sceneWallState, setActivePhase, shotPrompts, storyBible }} />
                        )}

                        {/* Storyboard Phase */}
                        {activePhase === 'storyboard' && (
                            <StoryboardPhase {...{ activeAngleShotId, addReferenceSuggestions, alignShotToConcept, allowedPhaseIds, apiKeyReady, applyCameraLensToAllShots, applyShotVersion, batchSceneScope, buildShotVersionList, burstSceneNumber, burstScenes, burstShotNumber, cameraPresetId, canGenerateFilming, canGenerateStoryboard, canRunDirector, canUseSceneWall, collaborativeLocks, directingScene, directorPersona, directorPersonaMeta, directorPersonas, directorSceneScope, effectiveSceneNumber, extraShotIdea, extraShotInsertAfter, extraShotSuggestions, focusedStoryboardShot, formatShotLabel, geminiContextShotId, getContinuitySuggestion, getOutfitLabelsForShot, getShotVoiceMatches, getWardrobeCandidatesForShot, handleAddConceptReferenceToShot, handleDirectScene, handleExportStoryboardPdf, handleGenerateExtraShot, handleGenerateOpenPose, handleGenerateShotImage, handleGenerateShotVideo, handleGenerateShotVoiceover, handleGenerateStoryboard, handleRegenerateShotAngle, handleSuggestGeminiContextForShot, handleSyncContextWithConceptAI, hubVoiceEndpoint, imageSize, isGeneratingExtraShot, isStoryboardModelDropdownOpen, isTextOnlyVideoModel, LENS_PRESETS, lensPresetId, openLibraryPicker, openRelightForShot, openShotCompare, previewStoryboardPrompt, previousShotMap, projectPath, pushUiStatus, referenceAspectRatio, referenceImageModel, referenceLoraScale, referenceLoraUrl, references, removeShotClipSound, renderPosePreset, renderSceneStrip, resolveOutfitSelectionsForShot, resolveShotEffectiveAspectRatio, resolveShotReferenceImages, resolveShotVoiceCharacter, saveShotBurstFrame, scriptSceneBlocks, selectedLensPreset, setActiveAngleShotId, setActiveInpaintShotId, setActivePhase, setBurstSceneNumber, setBurstShotNumber, setCameraPresetId, setCustomLensList, setError, setExtraShotIdea, setExtraShotInsertAfter, setFullResView, setHubVoiceEndpoint, setImageSize, setIsStoryboardModelDropdownOpen, setLensPresetId, setMediaItems, setReferenceAspectRatio, setReferenceImageModel, setReferenceLoraScale, setReferenceLoraUrl, setShotPersonaFilter, setShotPrompts, setStoryboardFocusShot, setUseGeminiContextMemory, setUseStoryboardContinuityAutoRefine, setVideoModel, shotPersonaFilter, shotPrompts, storyBible, storyboardBatch, storyboardBatchItems, storyboardSceneHasNoLinkedShots, storyboardVisibleShots, styleRefsButton, updateShotWardrobeSelection, useGeminiContextMemory, useStoryboardContinuityAutoRefine, videoModel }} />
                        )}

                        {/* Filming Phase */}
                        {activePhase === 'filming' && (
                            <FilmingPhase {...{ LENS_PRESETS, lensPresetId, previewFilmingPrompt, activeKlingPanelShotId, batchSceneScope, buildingKlingPanelShotIds, canAutoResolveFilmingMotionReference, canGenerateFilming, continuityPriorityRankMap, directorPersonaMeta, directorPersonas, filmingBatch, filmingBatchItems, filmingChain, filmingVisibleShots, focusedFilmingShot, formatContinuityStatusLabel, formatShotLabel, geminiContinuityReviewRunning, videoReviewRunningShots, handleReviewShotVideos, selectShotTake, appendToMotionPrompt, geminiFilmingContextShotId, getCameraMovementPreset, getContinuityReviewTone, getShotFrameGuideSourceUrl, getVideoDurationConfig, handleAttachExistingClip, handleAutofillKlingMultiFramePanel, handleBuildKlingMultiFramePanel, handleGenerateMotionPrompt, handleGenerateShotVideo, handleOpenKlingMultiFramePanel, handleRefilmContinuityPriorityShots, handleRunGeminiContinuityReview, handleSuggestGeminiFilmingContextForShot, isFilmingModelDropdownOpen, isKlingFalV3Model, isKlingFalVideoModel, isSeedanceStoryboardPanelModel, isTextOnlyVideoModel, klingAspectRatio, klingBindConceptElements, klingCfgScale, klingGenerateAudio, klingMultiFrameSourceMap, klingMultiFrameSourceShots, klingMultiPromptText, klingNegativePrompt, klingShotType, klingUseReferenceVideoForO3, klingVoiceIdsText, ltxAspectRatio, ltxCameraMotion, ltxFps, ltxGenerateAudio, normalizeKlingMultiFrameShotNumbers, projectPath, pushUiStatus, pVideoAspectRatio, pVideoDraftMode, pVideoFps, pVideoPromptUpsampling, referenceAspectRatio, references, removeShotClipSound, renderSceneStrip, requiresShotAudio, resolveShotEffectiveAspectRatio, resolveVideoDurationSeconds, setActivePhase, setError, setFilmingFocusShot, setFullResView, setIsFilmingModelDropdownOpen, setKlingAspectRatio, setKlingBindConceptElements, setKlingCfgScale, setKlingGenerateAudio, setKlingMultiPromptText, setKlingNegativePrompt, setKlingShotType, setKlingUseReferenceVideoForO3, setKlingVoiceIdsText, setLtxAspectRatio, setLtxCameraMotion, setLtxFps, setLtxGenerateAudio, setMediaItems, setPVideoAspectRatio, setPVideoDraftMode, setPVideoFps, setPVideoPromptUpsampling, setShotPersonaFilter, setShotPrompts, setStoryBible, setStoryboardFocusShot, setUseFilmingContinuityAutoRefine, setUseGeminiContextMemory, setVeoBindConceptElements, setVeoElementsText, setVideoDurationSeconds, setVideoModel, shotPersonaFilter, shotPrompts, storyBible, studioContext, updateBible, updateShotKlingMultiFrameSlot, useFilmingContinuityAutoRefine, useGeminiContextMemory, veoBindConceptElements, veoElementsText, videoDurationSeconds, videoModel, visionReviewDefault, visionReviewSelection, setVisionReviewDefault, setVisionReviewSelection, rankingDefault, rankingSelection, setRankingDefault, setRankingSelection }} />
                        )}



                        {activePhase === 'publishing' && (
                            <PublishingView storyBible={storyBible} setStoryBible={setStoryBible} projectPath={projectPath || undefined} projectName={storyBible.title || undefined} onEdit={() => setActivePhase('marketing')} onRemoveExtra={(id) => setStoryBible((prev) => ({ ...prev, extraDocuments: withoutExtraDocument(prev.extraDocuments, id) }))} />
                        )}

                        {activePhase === 'marketing' && (
                            <MarketingPhase {...{ apiKeyReady, generateMarketingImage, handleError, imageSize, marketingImageModel, references, sceneWallState, setImageSize, setMarketingImageModel, setStoryBible, shotPrompts, storyBible }} />
                        )}
                        {activePhase === 'review' && (
                            <ReviewPhase {...{ canAnalyzeReview, canGenerateFilming, continuityPriorityQueue, continuityPriorityRankMap, continuityReviewedShots, continuityReviewStats, formatContinuityStatusLabel, formatShotLabel, geminiContinuityReviewRunning, getContinuityReviewTone, handleAnalyzeDraft, handleExportRoughCut, handleExportXml, handleRefilmContinuityPriorityShots, handleRunGeminiContinuityReview, reviewFeedback, setError, shotPrompts }} />
                        )}
                    </div>
                </div>
            </div>
            {pendingDirectorApply && (
                <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="director-plan-preview-title">
                    <div className="app-dialog w-full max-w-4xl max-h-[min(46rem,calc(100vh-2rem))] flex flex-col overflow-hidden">
                        <div className="app-dialog__header">
                            <div>
                                <h3 id="director-plan-preview-title">Review shot-plan changes</h3>
                                <p>Nothing changes until you apply this validated preview.</p>
                            </div>
                            <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => setPendingDirectorApply(null)}>Close</button>
                        </div>
                        <div className="app-dialog__body overflow-y-auto">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
                                <div className="project-stat"><strong>{pendingDirectorApply.shots.length}</strong><span>proposed shots</span></div>
                                <div className="project-stat"><strong>{pendingDirectorApply.replacedCount}</strong><span>existing affected</span></div>
                                <div className="project-stat"><strong>{pendingDirectorApply.preservedCount}</strong><span>media records preserved</span></div>
                                <div className="project-stat"><strong>{pendingDirectorApply.treatmentScenes.length || 'All'}</strong><span>scene coverage</span></div>
                            </div>
                            {pendingDirectorApply.replacedWithMedia > 0 && (
                                <div className="pk-alert pk-alert--info mb-3">{pendingDirectorApply.replacedWithMedia} affected existing shot{pendingDirectorApply.replacedWithMedia === 1 ? '' : 's'} contain frames or videos. Matching stable scene/shot slots keep their production media; unmatched items remain unchanged outside this coverage.</div>
                            )}
                            {pendingDirectorApply.ruleFindings.length > 0 && (
                                <div className="pk-alert pk-alert--info mb-3" data-automation-id="director.apply.rule-findings">
                                    <strong>{pendingDirectorApply.ruleFindings.length} camera note{pendingDirectorApply.ruleFindings.length === 1 ? '' : 's'} on this plan.</strong> They are warnings; you can still apply.
                                    <ul className="list-disc pl-5">{pendingDirectorApply.ruleFindings.map((finding) => <li key={`${finding.code}:${finding.text}`}>{finding.text} <span className="pk-chip">{finding.code}</span></li>)}</ul>
                                </div>
                            )}
                            <div className="space-y-2">
                                {pendingDirectorApply.shots.map((shot) => (
                                    <article key={`${shot.sceneNumber || 0}:${shot.sceneShotNumber || shot.shot}`} className="settings-provider">
                                        <div className="settings-provider__head">
                                            <div className="settings-provider__name"><strong>{shot.shotLabel || `Shot ${shot.shot}`}</strong><span className="pk-chip">{shot.shotTypePresetId || 'shot'}</span></div>
                                        </div>
                                        <p>{shot.description}</p>
                                        <p className="pk-hint">{shot.prompt}</p>
                                        {(shot.imageUrl || shot.videoUrl) && <span className="model-capability-status">Existing {shot.videoUrl ? 'video' : 'frame'} retained</span>}
                                    </article>
                                ))}
                            </div>
                        </div>
                        <div className="app-dialog__footer">
                            <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => setPendingDirectorApply(null)}>Keep current plan</button>
                            <button type="button" className="app-button app-primary" onClick={() => {
                                setShotPrompts(pendingDirectorApply.merged);
                                if (pendingDirectorApply.scoped && pendingDirectorApply.treatmentScenes.length > 0) selectScene(pendingDirectorApply.treatmentScenes[0]);
                                setPendingDirectorApply(null);
                                setActivePhase('storyboard');
                            }}>Apply validated plan</button>
                        </div>
                    </div>
                </div>
            )}
            <ShotInpaintModal
                shot={activeInpaintShot}
                onClose={() => setActiveInpaintShotId(null)}
                onApply={(url, shotId) => setShotPrompts(prev => prev.map(s => s.shot === shotId ? { ...s, imageUrl: url } : s))}
            />
            {activeRelight && (
                <RelightModal
                    isOpen={!!activeRelight}
                    imageUrl={activeRelight.imageUrl}
                    title={activeRelight.title}
                    model={relightModel}
                    presetId={relightPresetId}
                    directionId={relightDirectionId}
                    intensity={relightIntensity}
                    softness={relightSoftness}
                    color={relightColor}
                    environment={relightEnvironment}
                    notes={relightNotes}
                    status={relightStatus}
                    isRunning={relightIsRunning}
                    onModelChange={setRelightModel}
                    onPresetChange={setRelightPresetId}
                    onDirectionChange={setRelightDirectionId}
                    onIntensityChange={setRelightIntensity}
                    onSoftnessChange={setRelightSoftness}
                    onColorChange={setRelightColor}
                    onEnvironmentChange={setRelightEnvironment}
                    onNotesChange={setRelightNotes}
                    onClose={() => {
                        setActiveRelight(null);
                        setRelightStatus(null);
                    }}
                    onApply={handleRelightApply}
                    onViewFull={(url, title) => setFullResView({ url, title })}
                />
            )}
            {compareState && compareShot && compareVersions.length > 1 && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6">
                    <div className="w-full max-w-6xl bg-panel border border-line-strong rounded-2xl shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                            <div>
                                <h3 className="text-lg font-bold text-fg">Compare Versions — Shot {compareShot.shot}</h3>
                                <p className="text-xs text-fg-muted">Pick two versions to compare side by side.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setCompareState(prev => prev ? {
                                        ...prev,
                                        leftIndex: prev.rightIndex,
                                        rightIndex: prev.leftIndex,
                                    } : prev)}
                                    className="text-xs text-fg bg-card hover:bg-raised px-3 py-1 rounded"
                                >
                                    Swap
                                </button>
                                <button
                                    onClick={() => setCompareState(null)}
                                    className="text-xl text-fg-muted hover:text-fg"
                                >
                                    &times;
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
                            <div className="p-4 border-b md:border-b-0 md:border-r border-line space-y-3">
                                <div className="flex items-center justify-between">
                                    <select
                                        value={compareLeftIndex}
                                        onChange={(e) => setCompareState(prev => prev ? { ...prev, leftIndex: Number(e.target.value) } : prev)}
                                        className="bg-card text-fg text-xs font-semibold py-1 px-2 rounded"
                                    >
                                        {compareVersions.map((_, index) => (
                                            <option key={`left-${index}`} value={index}>
                                                Version {index + 1}{compareShot.selectedVersionIndex === index ? ' (current)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                if (!compareLeftUrl) return;
                                                setShotPrompts(prev => prev.map(s => s.shot === compareShot.shot ? {
                                                    ...s,
                                                    ...applyShotVersion(s, compareLeftUrl),
                                                } : s));
                                            }}
                                            className="text-[10px] text-success hover:text-success font-semibold"
                                        >
                                            Set Current
                                        </button>
                                        {compareLeftUrl && (
                                            <button
                                                onClick={() => setFullResView({ url: compareLeftUrl, title: `Shot ${compareShot.shot} v${compareLeftIndex + 1}` })}
                                                className="text-[10px] text-accent hover:text-accent font-semibold"
                                            >
                                                Full View
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-black rounded-lg overflow-hidden border border-line">
                                    {compareLeftUrl ? (
                                        <img src={compareLeftUrl} className="w-full h-full object-contain" />
                                    ) : (
                                        <div className="h-64 flex items-center justify-center text-fg-subtle">No image</div>
                                    )}
                                </div>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                    <select
                                        value={compareRightIndex}
                                        onChange={(e) => setCompareState(prev => prev ? { ...prev, rightIndex: Number(e.target.value) } : prev)}
                                        className="bg-card text-fg text-xs font-semibold py-1 px-2 rounded"
                                    >
                                        {compareVersions.map((_, index) => (
                                            <option key={`right-${index}`} value={index}>
                                                Version {index + 1}{compareShot.selectedVersionIndex === index ? ' (current)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => {
                                                if (!compareRightUrl) return;
                                                setShotPrompts(prev => prev.map(s => s.shot === compareShot.shot ? {
                                                    ...s,
                                                    ...applyShotVersion(s, compareRightUrl),
                                                } : s));
                                            }}
                                            className="text-[10px] text-success hover:text-success font-semibold"
                                        >
                                            Set Current
                                        </button>
                                        {compareRightUrl && (
                                            <button
                                                onClick={() => setFullResView({ url: compareRightUrl, title: `Shot ${compareShot.shot} v${compareRightIndex + 1}` })}
                                                className="text-[10px] text-accent hover:text-accent font-semibold"
                                            >
                                                Full View
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="bg-black rounded-lg overflow-hidden border border-line">
                                    {compareRightUrl ? (
                                        <img src={compareRightUrl} className="w-full h-full object-contain" />
                                    ) : (
                                        <div className="h-64 flex items-center justify-center text-fg-subtle">No image</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
            {activeCharacter && (
                <CharacterSheetModal
                    character={activeCharacter}
                    onMakeSheetPicture={handleMakeSheetPicture}
                    onClose={() => setActiveCharacterSheetId(null)}
                    onUpdate={updateReferenceFields}
                    onUpdateOutfit={updateCharacterOutfit}
                    onGenerateOutfits={handleGenerateCharacterOutfits}
                    onGenerateSwimsuitBase={handleGenerateCharacterSwimsuitBase}
                    onRegenerateOutfit={handleRegenerateOutfitImage}
                    onGenerateCharacterAngles={handleGenerateCharacterAngles}
                    onGenerateOutfitAngles={handleGenerateOutfitAngles}
                    onViewFull={(url, title) => setFullResView({ url, title })}
                    showCameraControls={isMultiAngleModel}
                    outfitModel={outfitImageModel}
                    onOutfitModelChange={setOutfitImageModel}
                    outfitSameLabel={sameAsImageModelLabel}
                    angleModel={angleImageModel}
                    onAngleModelChange={setAngleImageModel}
                    angleSameLabel={angleSameLabel}
                    sheetModel={sheetImageModel}
                    onSheetModelChange={setSheetImageModel}
                    onGenerateSheet={handleGenerateCharacterSheet}
                    clayModel={clayImageModel}
                    onClayModelChange={setClayImageModel}
                    onCreatureStep={handleCreatureStep}
                    otherCharacterNames={references.filter((ref) => ref.type === 'character' && ref.id !== activeCharacter.id && ref.name.trim()).map((ref) => ref.name)}
                />
            )}
            {fullResView && (
                <FullResModal
                    url={fullResView.url}
                    title={fullResView.title}
                    onClose={() => setFullResView(null)}
                />
            )}
            <LibraryPickerModal
                isOpen={libraryPicker.isOpen}
                assets={filteredLibraryAssets}
                isLoading={libraryStatus === 'loading'}
                error={libraryStatus === 'error' ? libraryError : null}
                search={librarySearch}
                onSearch={setLibrarySearch}
                onSelect={handleLibrarySelect}
                onClose={closeLibraryPicker}
            />
            {isDirectorVoiceOpen && (
                <LiveConversation
                    apiKeyReady={apiKeyReady}
                    onClose={() => setIsDirectorVoiceOpen(false)}
                    systemInstruction={directorLiveSystemInstruction}
                />
            )}
        </div>
    );
};

export default ProjectHubWorkspace;
