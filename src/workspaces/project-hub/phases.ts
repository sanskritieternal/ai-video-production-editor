// The production steps shown in the Project Hub navigation.

import type React from 'react';
import { ScriptIcon, UserCircleIcon, LandscapeIcon, FilmIcon, ListIcon, GridIcon, ClipboardCheckIcon, SparklesIcon, ClapperboardIcon, SettingsIcon } from '../../components/icons';

export type ProductionPhase = 'setup' | 'script' | 'worldbuilding' | 'director' | 'concept' | 'scene_wall' | 'storyboard' | 'filming' | 'review' | 'marketing' | 'publishing' | 'team';

/**
 * Steps are the production order shown in the navigation. Tools open from a step
 * (Director and Scene Wall from Storyboard, Projects and Team from the header)
 * and never count as their own step.
 */
export type PhaseKind = 'step' | 'tool';

export const ALL_PHASES: Array<{ id: ProductionPhase; label: string; icon: React.ComponentType<{ className?: string }>; kind: PhaseKind; parent?: ProductionPhase }> = [
    { id: 'setup', label: 'Setup', icon: SettingsIcon, kind: 'step' },
    { id: 'script', label: 'Script', icon: ScriptIcon, kind: 'step' },
    { id: 'worldbuilding', label: 'World', icon: LandscapeIcon, kind: 'step' },
    { id: 'concept', label: 'Concept', icon: UserCircleIcon, kind: 'step' },
    { id: 'storyboard', label: 'Storyboard', icon: GridIcon, kind: 'step' },
    { id: 'director', label: 'Director', icon: ClapperboardIcon, kind: 'tool', parent: 'storyboard' },
    { id: 'scene_wall', label: 'Scene Wall', icon: ListIcon, kind: 'tool', parent: 'storyboard' },
    { id: 'filming', label: 'Filming', icon: FilmIcon, kind: 'step' },
    { id: 'review', label: 'Review', icon: ClipboardCheckIcon, kind: 'step' },
    { id: 'marketing', label: 'Marketing', icon: SparklesIcon, kind: 'step' },
    { id: 'publishing', label: 'Publishing', icon: ClipboardCheckIcon, kind: 'step' },
    { id: 'team', label: 'Team', icon: UserCircleIcon, kind: 'tool', parent: 'script' },
];

export const getPhaseMeta = (phase: ProductionPhase) => ALL_PHASES.find((entry) => entry.id === phase);

export const PHASE_DESCRIPTIONS: Record<ProductionPhase, string> = {
    setup: 'Models, sizes, voice and music for the whole project',
    script: 'Write the story base',
    worldbuilding: 'World rules and lore · optional',
    director: 'Shot list with cinematic direction',
    concept: 'Cast, sets, props and style',
    scene_wall: 'Reels and scene cards for long scripts',
    storyboard: 'Shots and frames, scene by scene',
    filming: 'Film the frames, scene by scene',
    review: 'Continuity check and approval',
    marketing: 'Posters, thumbnails, promo',
    publishing: 'YouTube details and finished extras · copy out',
    team: 'Sync, chat and meetings',
};
