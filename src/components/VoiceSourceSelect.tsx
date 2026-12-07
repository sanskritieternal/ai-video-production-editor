import React, { useSyncExternalStore } from 'react';
import { listEndpointChoices, subscribeCustomEndpoints } from '../services/customEndpoints';
import { endpointPickerSignature } from '../services/endpointPages';
import { loadVoiceEndpoint, saveVoiceEndpoint } from '../services/voiceEndpoint';
import { loadPageVoiceSource, savePageVoiceSource } from '../services/pageVoiceSource';

/**
 * Narration source of Reel Maker, Explainer Videos and Promo Templates (APP-463): the free Edge voices, or a voice endpoint saved in
 * Settings, AI providers. It shows nothing until the user has saved a voice endpoint. The choice is shared by the three pages, and the
 * endpoint is the one the Voice page's "Custom server" engine uses. `onChange` lets the page throw away a voice-over made with the other one.
 */
export const VoiceSourceSelect: React.FC<{ onChange: () => void; testId?: string }> = ({ onChange, testId }) => {
  useSyncExternalStore(subscribeCustomEndpoints, endpointPickerSignature, endpointPickerSignature);
  const choices = listEndpointChoices('audio');
  if (choices.length === 0) return null;
  const saved = loadVoiceEndpoint();
  const value = loadPageVoiceSource() === 'endpoint' && saved ? saved : 'edge';
  return (
    <label className="flex flex-col gap-1">Voice source
      <select
        className="app-select"
        value={value}
        data-testid={testId}
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'edge') {
            savePageVoiceSource('edge');
          } else {
            saveVoiceEndpoint(next);
            savePageVoiceSource('endpoint');
          }
          onChange();
        }}
      >
        <option value="edge">Free Edge voices</option>
        {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label} (your endpoint)</option>)}
      </select>
    </label>
  );
};
