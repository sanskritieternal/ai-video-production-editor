// Loose shot-type and lighting names mapped to preset ids. No picture imports, so plain Node can load it.

export const normalizePresetId = (value?: string) =>
    value?.trim().toLowerCase().replace(/\s+/g, '_').replace(/-+/g, '_') || '';

export const SHOT_TYPE_ALIASES: Record<string, string> = {
    portrait: 'closeup',
    close_up: 'closeup',
    closeup_shot: 'closeup',
    close_up_shot: 'closeup',
    extreme_close_up: 'extreme_closeup',
    extreme_closeup_shot: 'extreme_closeup',
    extreme_close_up_shot: 'extreme_closeup',
    medium_shot: 'medium',
    wide_shot: 'wide',
    extreme_wide_shot: 'extreme_wide',
    full_body_shot: 'full_body',
    over_the_shoulder: 'ots',
    over_the_shoulder_shot: 'ots',
    broll: 'b_roll',
    medium_close_up: 'medium_closeup',
    medium_close_up_shot: 'medium_closeup',
    mcu: 'medium_closeup',
    big_close_up: 'big_closeup',
    big_close_up_shot: 'big_closeup',
    bcu: 'big_closeup',
    medium_long_shot: 'medium_long',
    twoshot: 'two_shot',
    group_shot: 'group',
    profile_shot: 'profile',
    insert_shot: 'insert',
    reaction_shot: 'reaction',
    dirty_single_shot: 'dirty_single',
    frame_in_frame: 'frame_within_frame',
};

export const LIGHTING_ALIASES: Record<string, string> = {
    golden_hour: 'golden',
    low_key: 'dramatic',
    low_key_shadows: 'dramatic',
    neon_cyberpunk: 'neon',
};
