export type ProviderOutputPreflightId = 'elevenlabs' | 'fal' | 'worldlabs';

const labels: Record<ProviderOutputPreflightId, string> = {
  elevenlabs: 'ElevenLabs API Key is missing. Please add it in settings.',
  fal: 'FAL API key is missing. Add it in Settings.',
  worldlabs: 'World Labs API key not set. Please configure it in Settings.',
};

/** Stops an unconfigured billable provider before any submission. A managed
 * team proxy is an explicit configured route, not a fallback. */
export const assertProviderOutputReady = (
  provider: ProviderOutputPreflightId,
  hasLocalCredential: boolean,
  hasExplicitManagedProxy: boolean,
) => {
  if (!hasLocalCredential && !hasExplicitManagedProxy) throw new Error(labels[provider]);
};
