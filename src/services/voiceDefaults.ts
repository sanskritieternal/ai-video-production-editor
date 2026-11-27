// The voice each engine starts with on the Voice page (an ElevenLabs, MiniMax or custom voice has no default: it is the user's own id).
// Pure data, so the agent tools can read it without the browser; voiceStudio.ts builds its table from it.
export const DEFAULT_VOICES = {
  edge: 'en-US-AriaNeural', azure: 'en-US-AriaNeural', windows: 'Microsoft Zira Desktop', local: 'af_heart', gemini: 'Kore', elevenlabs: '', minimax: '', custom: '',
} as const;
