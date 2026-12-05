/**
 * Which saved voice endpoint (Settings, AI providers) the "Custom server" engine of the Voice page speaks with,
 * instead of the server address on that page. Pure of the browser's audio parts, so the agent tools can use it (APP-416).
 */
import { isEndpointModelId } from './customEndpoints.ts';

const VOICE_ENDPOINT_KEY = 'voice_studio_endpoint_model_v1';

const listeners = new Set<() => void>();
/** Told when the choice changes, so an open Voice page follows a change made by an agent tool. */
export const subscribeVoiceEndpoint = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

/** The chosen model, or '' for none (also when the saved one no longer exists). */
export const loadVoiceEndpoint = (): string => {
  try {
    const id = window.localStorage.getItem(VOICE_ENDPOINT_KEY) || '';
    return isEndpointModelId(id, 'audio') ? id : '';
  } catch { return ''; }
};

export const saveVoiceEndpoint = (id: string) => {
  try { if (id) window.localStorage.setItem(VOICE_ENDPOINT_KEY, id); else window.localStorage.removeItem(VOICE_ENDPOINT_KEY); } catch { /* storage blocked */ }
  listeners.forEach((listener) => listener());
};
