// Where the speaker tools start when the speech is not English (APP-481). The speaker model (wespeaker, trained on English voices) splits one
// person into several labels on other languages: on 265 s with one Gujarati woman, threshold 0.5 gave 5 labels for her and 0.7 gave 3 with no
// label shared with the English part; 0.85 merged different people. So 0.7 is the better start; the speaker count box still wins when it is filled.
export const SPEAKER_THRESHOLD_DEFAULT = 0.5;
export const SPEAKER_THRESHOLD_NON_ENGLISH = 0.7;

/** The threshold to start at for the language chosen for the offline transcription ('' means it is detected, so nothing is known). */
export const speakerThresholdFor = (language: string | undefined): number | undefined => (language && language !== 'en' ? SPEAKER_THRESHOLD_NON_ENGLISH : undefined);

export const NON_ENGLISH_SPEAKER_NOTE = 'The speaker model was made for English voices. On other languages it can split one person into several speakers: say how many people speak, or merge the labels by hand.';
