/**
 * The voices of a saved voice endpoint, for "Load voices" on a Custom server voice (APP-595). Only VEO Studio publishes a
 * list the app can read; any other endpoint is typed by hand. Pure code (the HTTP call is passed in), so node can test it.
 */
import type { CustomEndpoint } from './customEndpoints.ts';
import { readVeoVoices, type VeoHttp } from './veoStudioAccount.ts';
import { isVeoStudioOnline, isVeoStudioVoiceId } from './veoStudioOnline.ts';
import type { ServerVoice } from './voiceServer.ts';

export const endpointVoiceList = async (endpoint: CustomEndpoint, apiKey: string, http: VeoHttp): Promise<ServerVoice[]> => {
  if (!isVeoStudioOnline(endpoint)) throw new Error(`The voice endpoint "${endpoint.label}" speaks this voice and gives no voice list. Type the voice name or id.`);
  const answer = await http(`${endpoint.baseUrl.replace(/\/+$/, '')}/voices`, { method: 'GET', headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {}, timeoutMs: 15000 });
  if (!answer.ok) throw new Error(`${endpoint.label} refused the voice list (HTTP ${answer.status}). Type the voice id.`);
  let json: unknown;
  try { json = JSON.parse(answer.text); } catch { json = undefined; }
  // Only ids the app sends as written: any other name would be replaced by the endpoint's own voice without a word.
  const voices = readVeoVoices(json).types.flatMap((type) => type.voices)
    .filter((voice) => isVeoStudioVoiceId(voice.id))
    .map((voice) => ({ id: voice.id, label: [voice.name, voice.language, voice.gender].filter(Boolean).join(' · ') }));
  if (!voices.length) throw new Error(`${endpoint.label} answered, but its list holds no voice this app can read. Type the voice id.`);
  return voices;
};
