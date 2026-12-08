/** The sizes of the video resolution picker, with no imports, so the Script Generator and its checker can use the same list (plan 54). */
export const VIDEO_RESOLUTION_LADDER = ['480p', '720p', '1080p', '1440p', '2160p'] as const;
export type VideoResolution = (typeof VIDEO_RESOLUTION_LADDER)[number];

export const isVideoResolution = (value: unknown): value is VideoResolution => typeof value === 'string' && (VIDEO_RESOLUTION_LADDER as readonly string[]).includes(value);
