/**
 * The video sizes one engine takes, for the engine as the app has it set up (plan 54).
 *
 * The shared table (config/videoResolutions.ts) holds the fixed engines. VEO Studio is different: Veo 3.1 Lite online follows the quality
 * saved on its endpoint, and the desktop API Engine follows the Video quality saved in Settings, so they are read here.
 * Create Videos and the Project Hub both ask this one function.
 */
import { getVideoResolutionSpec, veoStudioEngineResolutionSpec, veoStudioOnlineResolutionSpec, type VideoResolutionSpec } from '../config/videoResolutions';
import { findEndpointChoice } from './customEndpoints';
import { getCustomVideoAdapterConfig } from './customVideoAdapter';
import { isVeoStudioOnline } from './veoStudioOnline';

/** null: the engine's size is fixed and the app has no say. */
export const videoResolutionSpecForEngine = (id: string): VideoResolutionSpec | null => {
  const endpoint = findEndpointChoice(id, 'video');
  if (endpoint) return isVeoStudioOnline(endpoint.endpoint) ? veoStudioOnlineResolutionSpec(endpoint.modelId, endpoint.endpoint.veo?.quality) : null;
  if (id === 'custom-video') {
    const connection = getCustomVideoAdapterConfig();
    return connection.protocol === 'veo-studio' ? veoStudioEngineResolutionSpec(connection.quality) : null;
  }
  return getVideoResolutionSpec(id);
};
