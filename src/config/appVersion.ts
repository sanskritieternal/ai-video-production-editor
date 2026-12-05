/** The version in package.json, written into the build by vite.config.ts. Never type a version by hand. */
declare const __APP_VERSION__: string | undefined;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const APP_REPOSITORY_URL = 'https://github.com/sanskritieternal/ai-video-production-editor';
export const APP_RELEASES_URL = `${APP_REPOSITORY_URL}/releases`;
