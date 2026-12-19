// Saved Project Hub view settings and fixed limits.

import { isEndpointModelId } from '../../services/customEndpoints';
import { type ProductionPhase, ALL_PHASES } from './phases';
import type { ConceptEntityTab, ConceptCharacterSubtab, ConceptEnvironmentSubtab, ConceptPropSubtab, ConceptBrandingSubtab } from './types';
import { type ReferenceImageModel, type MarketingImageModel, type FilmingVideoModel, REFERENCE_MODEL_LABELS, MARKETING_MODEL_LABELS, FILMING_VIDEO_MODELS } from './modelCatalogs';
import type { DirectorSceneTargetMode } from './directorPersonas';
import { type VisionReviewSelection, parseVisionReviewSelection } from '../../services/visionReviewChoice';
import { type RankingSelection, parseRankingSelection } from '../../services/rankingChoice';
import { type ProjectSetupPrefs, sanitizeSetupPrefs } from '../../services/projectSetup';
import { ASPECT_RATIO_VALUES } from './aspectRatio';

export const PROJECT_HUB_UI_PREFS_KEY = 'project_hub_ui_prefs_v1';
export const DIRECTOR_SNAPSHOT_LIMIT = 60;
// APP-926 option (b): at most two renders per Storyboard frame (the first, and one rewrite). Filming keeps three.
export const STORYBOARD_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 2;
export const FILMING_CONTINUITY_AUTO_REFINE_MAX_ATTEMPTS = 3;
// The Storyboard, Concept and Filming batches make as many at a time as the "generations at the same time" setting says (generationLanes.ts).

export type ProjectHubUiPrefs = {
    activePhase?: ProductionPhase;
    conceptEntityTab?: ConceptEntityTab;
    conceptCharacterSubtab?: ConceptCharacterSubtab;
    conceptEnvironmentSubtab?: ConceptEnvironmentSubtab;
    conceptPropSubtab?: ConceptPropSubtab;
    conceptBrandingSubtab?: ConceptBrandingSubtab;
    referenceImageModel?: ReferenceImageModel;
    marketingImageModel?: MarketingImageModel;
    videoModel?: FilmingVideoModel;
    directorSceneTargetMode?: DirectorSceneTargetMode;
    directorSceneRangeStart?: string;
    directorSceneRangeEnd?: string;
    directorSceneListInput?: string;
    useGeminiContextMemory?: boolean;
    useStoryboardContinuityAutoRefine?: boolean;
    useFilmingContinuityAutoRefine?: boolean;
    /** This project's vision review choice (APP-502). Absent means it follows the default. */
    visionReviewSelection?: VisionReviewSelection;
    /** This project's reference ranking choice (APP-502 phase 2). Absent means it follows the default. */
    rankingSelection?: RankingSelection;
    selectedSceneNumber?: number | null;
    /** Project Setup page: quality preset, export target, run mode, pause rule and the last import (plan 100). */
    setup?: ProjectSetupPrefs;
    /** Picture size, clip seconds and frame shape of this project (the Setup page shows them; they used to reset when the project was reopened). */
    imageSize?: '1K' | '2K' | '4K';
    videoSeconds?: number;
    aspectRatio?: string;
};

export const isProductionPhase = (value: string): value is ProductionPhase =>
    ALL_PHASES.some((phase) => phase.id === value);

export const isConceptEntityTab = (value: string): value is ConceptEntityTab =>
    value === 'characters' || value === 'environments' || value === 'props' || value === 'branding' || value === 'brand_kit';

export const isConceptCharacterSubtab = (value: string): value is ConceptCharacterSubtab =>
    value === 'base_ref' || value === 'angles' || value === 'outfits' || value === 'ages';

export const isConceptEnvironmentSubtab = (value: string): value is ConceptEnvironmentSubtab =>
    value === 'base_ref' || value === 'angles' || value === 'time_of_day';

export const isConceptPropSubtab = (value: string): value is ConceptPropSubtab =>
    value === 'base_ref' || value === 'angles' || value === 'state';

export const isConceptBrandingSubtab = (value: string): value is ConceptBrandingSubtab =>
    value === 'base_ref' || value === 'variations';

export const isReferenceImageModel = (value: string): value is ReferenceImageModel =>
    Object.prototype.hasOwnProperty.call(REFERENCE_MODEL_LABELS, value) || isEndpointModelId(value, 'image');

export const isMarketingImageModel = (value: string): value is MarketingImageModel =>
    Object.prototype.hasOwnProperty.call(MARKETING_MODEL_LABELS, value) || isEndpointModelId(value, 'image');

export const isFilmingVideoModel = (value: string): value is FilmingVideoModel =>
    FILMING_VIDEO_MODELS.includes(value as FilmingVideoModel) || isEndpointModelId(value, 'video');

export const isDirectorSceneTargetMode = (value: string): value is DirectorSceneTargetMode =>
    value === 'all' || value === 'range' || value === 'list';

export const readProjectHubUiPrefs = (scope: string): ProjectHubUiPrefs => {
    if (typeof window === 'undefined') return {};
    try {
        const raw = localStorage.getItem(PROJECT_HUB_UI_PREFS_KEY);
        if (!raw) return {};
        const all = JSON.parse(raw) as Record<string, ProjectHubUiPrefs>;
        const scoped = all?.[scope];
        if (!scoped || typeof scoped !== 'object') return {};
        const safe: ProjectHubUiPrefs = {};
        if (typeof scoped.activePhase === 'string' && isProductionPhase(scoped.activePhase)) {
            safe.activePhase = scoped.activePhase;
        }
        if (typeof scoped.conceptEntityTab === 'string' && isConceptEntityTab(scoped.conceptEntityTab)) {
            safe.conceptEntityTab = scoped.conceptEntityTab;
        }
        if (typeof scoped.conceptCharacterSubtab === 'string' && isConceptCharacterSubtab(scoped.conceptCharacterSubtab)) {
            safe.conceptCharacterSubtab = scoped.conceptCharacterSubtab;
        }
        if (typeof scoped.conceptEnvironmentSubtab === 'string' && isConceptEnvironmentSubtab(scoped.conceptEnvironmentSubtab)) {
            safe.conceptEnvironmentSubtab = scoped.conceptEnvironmentSubtab;
        }
        if (typeof scoped.conceptPropSubtab === 'string' && isConceptPropSubtab(scoped.conceptPropSubtab)) {
            safe.conceptPropSubtab = scoped.conceptPropSubtab;
        }
        if (typeof scoped.conceptBrandingSubtab === 'string' && isConceptBrandingSubtab(scoped.conceptBrandingSubtab)) {
            safe.conceptBrandingSubtab = scoped.conceptBrandingSubtab;
        }
        if (typeof scoped.referenceImageModel === 'string' && isReferenceImageModel(scoped.referenceImageModel)) {
            safe.referenceImageModel = scoped.referenceImageModel;
        }
        if (typeof scoped.marketingImageModel === 'string' && isMarketingImageModel(scoped.marketingImageModel)) {
            safe.marketingImageModel = scoped.marketingImageModel;
        }
        if (typeof scoped.videoModel === 'string' && isFilmingVideoModel(scoped.videoModel)) {
            safe.videoModel = scoped.videoModel;
        }
        if (typeof scoped.directorSceneTargetMode === 'string' && isDirectorSceneTargetMode(scoped.directorSceneTargetMode)) {
            safe.directorSceneTargetMode = scoped.directorSceneTargetMode;
        }
        if (typeof scoped.directorSceneRangeStart === 'string') {
            safe.directorSceneRangeStart = scoped.directorSceneRangeStart;
        }
        if (typeof scoped.directorSceneRangeEnd === 'string') {
            safe.directorSceneRangeEnd = scoped.directorSceneRangeEnd;
        }
        if (typeof scoped.directorSceneListInput === 'string') {
            safe.directorSceneListInput = scoped.directorSceneListInput;
        }
        const setup = sanitizeSetupPrefs(scoped.setup);
        if (Object.keys(setup).length > 0) safe.setup = setup;
        if (scoped.imageSize === '1K' || scoped.imageSize === '2K' || scoped.imageSize === '4K') safe.imageSize = scoped.imageSize;
        if (typeof scoped.videoSeconds === 'number' && Number.isFinite(scoped.videoSeconds) && scoped.videoSeconds > 0) safe.videoSeconds = Math.round(scoped.videoSeconds);
        if (typeof scoped.aspectRatio === 'string' && (ASPECT_RATIO_VALUES as string[]).includes(scoped.aspectRatio)) safe.aspectRatio = scoped.aspectRatio;
        if (typeof scoped.useGeminiContextMemory === 'boolean') {
            safe.useGeminiContextMemory = scoped.useGeminiContextMemory;
        }
        if (typeof scoped.useStoryboardContinuityAutoRefine === 'boolean') {
            safe.useStoryboardContinuityAutoRefine = scoped.useStoryboardContinuityAutoRefine;
        }
        if (scoped.rankingSelection !== undefined) {
            safe.rankingSelection = parseRankingSelection(scoped.rankingSelection);
        }
        if (scoped.visionReviewSelection !== undefined) {
            safe.visionReviewSelection = parseVisionReviewSelection(scoped.visionReviewSelection);
        }
        if (typeof scoped.useFilmingContinuityAutoRefine === 'boolean') {
            safe.useFilmingContinuityAutoRefine = scoped.useFilmingContinuityAutoRefine;
        }
        if (scoped.selectedSceneNumber === null || (typeof scoped.selectedSceneNumber === 'number' && Number.isFinite(scoped.selectedSceneNumber))) {
            safe.selectedSceneNumber = scoped.selectedSceneNumber;
        }
        return safe;
    } catch {
        return {};
    }
};

export const writeProjectHubUiPrefs = (scope: string, patch: ProjectHubUiPrefs) => {
    if (typeof window === 'undefined') return;
    try {
        const raw = localStorage.getItem(PROJECT_HUB_UI_PREFS_KEY);
        const all = raw ? JSON.parse(raw) as Record<string, ProjectHubUiPrefs> : {};
        all[scope] = { ...(all[scope] || {}), ...patch };
        localStorage.setItem(PROJECT_HUB_UI_PREFS_KEY, JSON.stringify(all));
    } catch {
        // ignore storage errors
    }
};

/** The projects that have saved hub choices (scope keys), for "Copy from another project" on the Setup page. */
export const listProjectHubUiPrefScopes = (): Array<{ scope: string; prefs: Record<string, unknown> }> => {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(PROJECT_HUB_UI_PREFS_KEY);
        if (!raw) return [];
        const all = JSON.parse(raw) as Record<string, Record<string, unknown>>;
        return Object.entries(all).filter(([, prefs]) => prefs && typeof prefs === 'object').map(([scope, prefs]) => ({ scope, prefs }));
    } catch {
        return [];
    }
};

/** Merges a patch into the Setup prefs of one project (the rest of the saved choices stay as they are). */
export const writeProjectSetupPrefs = (scope: string, patch: ProjectSetupPrefs) => {
    const current = readProjectHubUiPrefs(scope).setup || {};
    writeProjectHubUiPrefs(scope, { setup: sanitizeSetupPrefs({ ...current, ...patch }) });
};
