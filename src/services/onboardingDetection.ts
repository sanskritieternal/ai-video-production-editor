/**
 * First-run setup: what is already usable on this computer, and which
 * defaults to start with when the user adds no API key. Pure logic; the
 * probing and the saving are done by the caller (OnboardingModal).
 *
 * Rule: this only fills in choices the user has not made, and only for
 * areas that no connected cloud key covers. It never replaces a key.
 */

export type SetupArea = 'text' | 'images' | 'video' | 'assistant';

export type DetectedTextServer = {
  provider: 'ollama' | 'lmstudio';
  baseUrl: string;
  models: Array<{ id: string; vision?: boolean }>;
};

export type DetectedSetup = {
  cloudKeys: { gemini: boolean; fal: boolean; replicate: boolean; xai: boolean };
  /** Local apps answering on their default ports. */
  online: { comfyui: boolean; drawThings: boolean };
  /** Text servers that answered, with their model lists (empty when none are installed). */
  textServers: DetectedTextServer[];
  /** `configured`: base URL and key saved in Settings. `running`: the default port answered. */
  veoStudio: { configured: boolean; running: boolean };
  agents: Array<{ id: string; label: string; connected: boolean }>;
  current: {
    /** Local text model already chosen in Local AI, or ''. */
    localTextModel: string;
    /** True once the user has saved default providers in Settings. */
    providerDefaultsSaved: boolean;
    preferredImageModel: string | null;
  };
};

export type ReadyItem = { id: string; label: string; detail: string; covers: SetupArea[] };

export type SetupPlan = {
  /** Local text model to select, when none is chosen and there is no Gemini key. */
  text?: { provider: 'ollama' | 'lmstudio'; baseUrl: string; model: string };
  /** Default image and video provider to save. VEO Studio needs nothing saved. */
  imageVideoDefault?: 'local';
  useDrawThings?: boolean;
  /** One line per area, saying what will be used. */
  lines: string[];
  /** Areas nothing on this computer covers. These still need a key. */
  uncovered: SetupArea[];
  /** True when the plan would save anything. */
  hasChanges: boolean;
};

const TEXT_SERVER_LABELS = { ollama: 'Ollama', lmstudio: 'LM Studio' } as const;

const usableModels = (server: DetectedTextServer) => server.models.filter((model) => model.id && !/embed/i.test(model.id));

/** Prefer a model that also reads images, so Quick Scan in Analysis works too. */
export const pickTextModel = (server: DetectedTextServer): string | null => {
  const models = usableModels(server);
  return (models.find((model) => model.vision) || models[0])?.id ?? null;
};

export const listReadyItems = (detected: DetectedSetup): ReadyItem[] => {
  const items: ReadyItem[] = [];
  if (detected.veoStudio.configured) {
    items.push({ id: 'veo-studio', label: 'VEO Studio', detail: 'Connected. Makes images and video.', covers: ['images', 'video'] });
  }
  if (detected.online.comfyui) {
    items.push({ id: 'comfyui', label: 'ComfyUI', detail: 'Running. Runs the Local AI image and video models.', covers: ['images', 'video'] });
  }
  if (detected.online.drawThings) {
    items.push({ id: 'draw-things', label: 'Draw Things', detail: 'Running. Makes images.', covers: ['images'] });
  }
  for (const server of detected.textServers) {
    const count = usableModels(server).length;
    if (count === 0) continue;
    items.push({
      id: server.provider,
      label: TEXT_SERVER_LABELS[server.provider],
      detail: `Running with ${count} ${count === 1 ? 'model' : 'models'}. Writes scripts and answers the assistant.`,
      covers: ['text'],
    });
  }
  for (const agent of detected.agents) {
    if (agent.connected) items.push({ id: agent.id, label: agent.label, detail: 'Installed and signed in. Can run the assistant.', covers: ['assistant'] });
  }
  return items;
};

/** Things that were found but need one more step before they can be used. */
export const listSetupHints = (detected: DetectedSetup): Array<{ id: string; text: string; opensSettings?: boolean }> => {
  const hints: Array<{ id: string; text: string; opensSettings?: boolean }> = [];
  if (detected.veoStudio.running && !detected.veoStudio.configured) {
    hints.push({ id: 'veo-studio-key', text: 'VEO Studio is running on this computer. Add its API key in Settings, under Providers, to use it for images and video.', opensSettings: true });
  }
  for (const server of detected.textServers) {
    if (usableModels(server).length > 0) continue;
    hints.push({
      id: `${server.provider}-models`,
      text: server.provider === 'ollama'
        ? 'Ollama is running but has no models yet. Pull one, for example: ollama pull qwen3'
        : 'LM Studio is running but no model is loaded. Download one in LM Studio and start its server.',
    });
  }
  return hints;
};

export const planSetupFromDetection = (detected: DetectedSetup): SetupPlan => {
  const plan: SetupPlan = { lines: [], uncovered: [], hasChanges: false };
  const { cloudKeys, current } = detected;

  // Text
  if (cloudKeys.gemini) {
    plan.lines.push('Text: Google Gemini (your key).');
  } else if (current.localTextModel) {
    plan.lines.push(`Text: local model ${current.localTextModel} (already chosen).`);
  } else {
    const server = detected.textServers.find((entry) => pickTextModel(entry));
    const model = server ? pickTextModel(server) : null;
    if (server && model) {
      plan.text = { provider: server.provider, baseUrl: server.baseUrl, model };
      plan.lines.push(`Text: ${TEXT_SERVER_LABELS[server.provider]}, model ${model}.`);
    } else {
      plan.uncovered.push('text');
    }
  }

  // Images and video
  const cloudMedia = cloudKeys.gemini || cloudKeys.fal || cloudKeys.replicate || cloudKeys.xai;
  if (cloudMedia) {
    plan.lines.push('Images and video: your connected cloud provider.');
  } else if (detected.veoStudio.configured) {
    plan.lines.push('Images and video: VEO Studio.');
  } else if (detected.online.comfyui) {
    if (!current.providerDefaultsSaved) plan.imageVideoDefault = 'local';
    plan.lines.push('Images and video: ComfyUI with the Local AI models. Download a model in Local AI before the first generation.');
  } else if (detected.online.drawThings) {
    if (current.preferredImageModel !== 'draw-things') plan.useDrawThings = true;
    plan.lines.push('Images: Draw Things.');
    plan.uncovered.push('video');
  } else {
    plan.uncovered.push('images', 'video');
  }

  plan.hasChanges = Boolean(plan.text || plan.imageVideoDefault || plan.useDrawThings);
  return plan;
};

const AREA_LABELS: Record<SetupArea, string> = { text: 'text', images: 'images', video: 'video', assistant: 'the assistant' };

/** The sentence shown above the key list: what a key is still needed for, if anything. */
export const describeKeyNeed = (plan: SetupPlan, detected: DetectedSetup): { required: boolean; text: string } => {
  const anyKey = Object.values(detected.cloudKeys).some(Boolean);
  if (anyKey) return { required: false, text: 'You already have a key connected. More keys are optional and add more models.' };
  if (plan.uncovered.length === 0) {
    return { required: false, text: 'You can start without any key. What is already on this computer covers text, images and video. Keys are optional and add cloud models.' };
  }
  if (plan.uncovered.length === 3) {
    return { required: true, text: 'Nothing was found on this computer yet, so you need one key to start. Google Gemini covers text, images and video, and has a free tier.' };
  }
  const list = plan.uncovered.map((area) => AREA_LABELS[area]);
  const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  return { required: false, text: `You can start without a key, but nothing on this computer covers ${joined} yet. A Google Gemini key covers all of it and has a free tier.` };
};
