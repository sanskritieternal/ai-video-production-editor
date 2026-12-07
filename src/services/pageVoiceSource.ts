/**
 * Where the narration of Reel Maker, Explainer Videos and Promo Templates comes from (APP-463): the free Edge voices, or the voice
 * endpoint the user saved in Settings, AI providers (the same endpoint the Voice page's "Custom server" engine speaks with).
 * Pure of the page, so the choice and what it means for a request can be tested.
 */
import type { VoiceSettings } from './voiceStudio.ts';
import { loadVoiceEndpoint } from './voiceEndpoint.ts';

export type PageVoiceSource = 'edge' | 'endpoint';

const STORAGE_KEY = 'page_voice_source_v1';

/** The saved source; "endpoint" only while a voice endpoint is saved and still exists, otherwise the free voices. */
export const loadPageVoiceSource = (): PageVoiceSource => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'endpoint' && loadVoiceEndpoint() ? 'endpoint' : 'edge';
  } catch { return 'edge'; }
};

export const savePageVoiceSource = (source: PageVoiceSource): void => {
  try {
    if (source === 'endpoint') window.localStorage.setItem(STORAGE_KEY, 'endpoint');
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch { /* storage blocked */ }
};

/** What speaking a line needs: the Edge voice by name, or the saved endpoint (it brings its own voice). */
export const pageVoiceSettings = (edgeVoice: string, source: PageVoiceSource = loadPageVoiceSource()): VoiceSettings =>
  source === 'endpoint'
    ? { engine: 'custom', voice: '', rate: 0, pitch: 0, volume: 0 }
    : { engine: 'edge', voice: edgeVoice, rate: 0, pitch: 0, volume: 0 };

/** True when a voice is chosen: an Edge voice by name, or the endpoint (which needs no name). */
export const pageVoiceReady = (edgeVoice: string, source: PageVoiceSource = loadPageVoiceSource()): boolean =>
  source === 'endpoint' || Boolean(edgeVoice);
