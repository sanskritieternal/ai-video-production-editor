/**
 * Agent tools for the custom endpoints saved in Settings > AI providers (APP-416): list them, and choose which saved
 * voice endpoint the Voice page speaks with. No tool here adds, edits or removes an endpoint, so an agent can only
 * choose among addresses the user typed and allowed.
 *
 * A key never leaves the editor through these tools. Only the fields listed below are returned (a custom JSON mapping,
 * whose body or headers could hold a secret, is left out), addresses lose any sign-in, query or fragment, and every
 * saved key is struck out of the whole answer in case one was pasted into a name or a model id.
 */
import { registerStudioToolModule, type StudioTool } from '../toolModules.ts';
import {
  endpointFormat, endpointMedia, endpointModels, hostedTextAlias, isLocalHostName, listEndpointChoices, readEndpointKey, readEndpoints,
  type CustomEndpoint,
} from '../../services/customEndpoints.ts';
import { ENDPOINT_MEDIA } from '../../services/endpointMapping.ts';
import { loadVoiceEndpoint, saveVoiceEndpoint } from '../../services/voiceEndpoint.ts';
import { requireConfirm } from '../paidGuard.ts';

const KINDS = ENDPOINT_MEDIA.map((media) => (media === 'audio' ? 'voice' : media));
const kindOf = (endpoint: CustomEndpoint) => (endpointMedia(endpoint) === 'audio' ? 'voice' : endpointMedia(endpoint));

const addressOf = (raw: string): { address: string; local: boolean } => {
  try {
    const url = new URL(raw);
    return { address: `${url.origin}${url.pathname}`.replace(/\/+$/, ''), local: isLocalHostName(url.hostname) };
  } catch {
    return { address: '(not a valid address)', local: false };
  }
};

const savedKeys = (): string[] => {
  const keys = readEndpoints().map((endpoint) => readEndpointKey(endpoint.id));
  try {
    // The custom server of the Voice page keeps its key apart (see voiceStudio.ts).
    const server = JSON.parse(window.localStorage.getItem('voice_studio_server_key_v1') || 'null');
    if (typeof server?.key === 'string') keys.push(server.key.trim());
  } catch { /* none saved */ }
  // Longest first, so a key that contains another one goes whole.
  return keys.filter((key) => key.length >= 4).sort((a, b) => b.length - a.length);
};

export const withoutSavedKeys = <T>(value: T): T => {
  const keys = savedKeys();
  const clean = (entry: unknown): unknown => {
    if (typeof entry === 'string') return keys.reduce((text, key) => text.split(key).join('[key]').split(encodeURIComponent(key)).join('[key]'), entry);
    if (Array.isArray(entry)) return entry.map(clean);
    if (entry && typeof entry === 'object') return Object.fromEntries(Object.entries(entry).map(([name, inner]) => [name, clean(inner)]));
    return entry;
  };
  return clean(value) as T;
};

const describe = (endpoint: CustomEndpoint) => {
  const { address, local } = addressOf(endpoint.baseUrl);
  return {
    id: endpoint.id,
    name: endpoint.label,
    kind: kindOf(endpoint),
    format: endpointFormat(endpoint) === 'json' ? 'custom JSON' : 'OpenAI-compatible',
    address,
    onThisComputerOrNetwork: local,
    hasKey: Boolean(readEndpointKey(endpoint.id)),
    ...(endpoint.voice ? { defaultVoice: endpoint.voice } : {}),
    models: endpointModels(endpoint).map((model) => ({ modelId: hostedTextAlias(endpoint.id, model.id), name: model.label })),
  };
};

export const ENDPOINT_TOOLS: StudioTool[] = [
  {
    name: 'endpoints_list',
    description: 'Lists the custom endpoints saved in Settings > AI providers: name, kind (text, image, video or voice), request format, address, whether it is on this computer or network, whether a key is saved (never the key) and its models. Also says which saved voice endpoint the Voice page uses. Read-only; only the user can add, change or remove an endpoint.',
    parameters: { type: 'object', properties: { kind: { type: 'string', enum: KINDS, description: 'Only this kind.' } } },
    handler: async (args) => {
      const endpoints = readEndpoints().filter((endpoint) => !args.kind || kindOf(endpoint) === args.kind);
      return withoutSavedKeys({ count: endpoints.length, endpoints: endpoints.map(describe), selectedVoiceEndpointModel: loadVoiceEndpoint() || null });
    },
  },
  {
    name: 'voice_endpoint_select',
    description: 'Chooses which saved voice endpoint the "Custom server" engine of the Voice page speaks with (voice_speak with engine "custom" and the Voice page itself). Pass a modelId of a voice endpoint from endpoints_list, or an empty string to go back to the server set up on the Voice page. An endpoint outside this computer and network needs confirm: true, because later speech is sent there and may cost money; ask the user first. It speaks nothing by itself.',
    writes: true,
    parameters: {
      type: 'object',
      properties: {
        modelId: { type: 'string', description: 'A voice modelId from endpoints_list, or "" for none.' },
        confirm: { type: 'boolean', description: 'Needed (true) for an endpoint outside this computer and network.' },
      },
      required: ['modelId'],
    },
    handler: async (args) => {
      if (typeof args.modelId !== 'string') throw new Error('Pass "modelId": a voice modelId from endpoints_list, or "" for none.');
      const wanted = args.modelId.trim();
      const choices = listEndpointChoices('audio');
      const choice = choices.find((entry) => entry.id === wanted);
      if (wanted && !choice) throw new Error(withoutSavedKeys(`There is no saved voice endpoint model "${wanted}". ${choices.length ? `Saved: ${choices.map((entry) => entry.id).join(', ')}.` : 'None is saved; the user adds one in Settings > AI providers.'}`));
      const target = choice ? addressOf(choice.endpoint.baseUrl) : undefined;
      if (target && !target.local) requireConfirm(args, withoutSavedKeys(`Speaking with ${choice!.label}`), `sends the text of later speech to ${new URL(target.address).host} and may cost money`);
      const previous = loadVoiceEndpoint();
      saveVoiceEndpoint(wanted);
      return withoutSavedKeys({
        selectedVoiceEndpointModel: loadVoiceEndpoint() || null,
        previousVoiceEndpointModel: previous || null,
        ...(choice ? { name: choice.label, address: target!.address, onThisComputerOrNetwork: target!.local } : { note: 'The "Custom server" engine uses the server set up on the Voice page again.' }),
      });
    },
  },
];

registerStudioToolModule({ id: 'endpoints', label: 'Custom endpoints', tools: ENDPOINT_TOOLS });
