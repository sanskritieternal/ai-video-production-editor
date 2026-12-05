
import React, { useState, useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { checkApiKey, keyCheckProviderForRow, type KeyCheckResult } from '../services/apiKeyCheck';
import { LockIcon, CheckCircleIcon, KeyboardIcon, SettingsIcon, FolderIcon, SparklesIcon, InfoIcon } from './icons';
import { ShortcutAction, ShortcutMap, StudioAgentApprovalMode, StudioAgentControlMode, Workspace } from '../types';
import { DEFAULT_SHORTCUTS, SHORTCUT_DEFINITIONS } from '../utils/shortcuts';
import { clearCloudAuth, getCloudAuth, getCloudClientId, setCloudClientId, startCloudOAuth } from '../services/cloudAuthService';
import { getGoogleModelProvider, setGoogleModelProvider, GoogleModelProvider } from '../services/googleModelProvider';
import { getAiProviderDefaults, getAiModelDefaults, setAiProviderDefaults, setAiModelDefaults, type AiProviderDefaults, type AiModelDefaults } from '../services/aiProviderDefaults';
import { getAppWideProviderPreference, PREFERRED_WORKFLOWS, resolveAppWideProvider, setAppWideProviderPreference, type AppWideProviderPreference, type PreferredWorkflow } from '../services/appWidePreferredProvider';
import { ModelsPanel } from './ModelsPanel';
import { ModelPicker } from './ModelPicker';
import { buildModelVerificationInventory, describeModelStatus, findModelCapability, summarizeModelVerificationInventory } from '../services/modelCapabilityRegistry';
import { getLocalLlmConfig, setLocalLlmConfig } from '../services/localLlmService';
import { getCustomVideoAdapterConfig, setCustomVideoAdapterConfig, validateCustomVideoAdapterConfig, pingCustomVideoAdapter } from '../services/customVideoAdapter';
import { createVeoStudioConfig } from '../services/veoStudioVideo';
import { UNSPLASH_ACCESS_KEY_STORAGE_KEY } from '../services/unsplashService';
import { connectMidjourney, disconnectMidjourney, getMidjourneyConcurrency, getMidjourneyStatus, isMidjourneyAgentAvailable, onMidjourneyEvent, setMidjourneyConcurrency, toggleMidjourneyWindow, type MidjourneyStatus } from '../services/midjourneyAgentService';
import { isLocalAgentConnected, isLocalAgentsAvailable, listLocalAgents, openLocalAgentLogin, stopLocalAgent, type LocalAgentInfo } from '../services/localAgentsService';
import {
    PIPELINE_TEXT_PROVIDERS,
    describePipelineTextSelection,
    getPipelineTextAvailability,
    getPipelineTextSelection,
    setPipelineTextSelection,
    type PipelineTextSelection,
} from '../services/pipelineTextService';
import { getPictureCheckProvider, PICTURE_CHECK_PROVIDERS, setPictureCheckProvider, type PictureCheckProvider } from '../services/pictureCheckProvider';
import StudioConnectPanel from './StudioConnectPanel';
import SplashSettingsSection from '../splash/SplashSettingsSection';
import { MACHGEN_API_KEY_STORAGE_KEY } from '../services/machgenService';
import { HIGGSFIELD_API_KEY_STORAGE_KEY, getVideoProviderPreference, setVideoProviderPreference, type VideoProviderPreference } from '../services/higgsfieldService';
import { getTranscriptionProvider, setTranscriptionProvider, type TranscriptionProvider } from '../services/transcriptionService';

type AutosaveSettings = {
    enabled: boolean;
    debounceMs: number;
    minIntervalMs: number;
    recoverOnCrash: boolean;
};

type StartupPreferences = {
    startupWorkspace: Workspace;
    autoOpenAssistant: boolean;
    studioAgentMode: StudioAgentControlMode;
    studioAgentApprovalMode: StudioAgentApprovalMode;
};

interface ApiKeyModalProps {
    onKeySelected: () => void;
    onClose?: () => void;
    /** Show Settings as a page in the main area instead of a popup. */
    page?: boolean;
    shortcuts?: ShortcutMap;
    onUpdateShortcuts?: (shortcuts: ShortcutMap) => void;
    autosaveSettings?: AutosaveSettings;
    onUpdateAutosaveSettings?: (settings: AutosaveSettings) => void;
    startupPreferences?: StartupPreferences;
    onUpdateStartupPreferences?: (settings: StartupPreferences) => void;
    onRestartOnboarding?: () => void;
}

/** Opt-in: keep provider keys out of the page. The page gets a placeholder and the desktop app adds the key to requests (needs a restart). */
const ManagedKeysToggle: React.FC = () => {
    const secrets = typeof window !== 'undefined' ? window.electron?.secrets : undefined;
    const [info, setInfo] = useState<{ enabled: boolean; requested: boolean } | null>(null);
    const [saved, setSaved] = useState(false);
    useEffect(() => { void secrets?.managedInfo?.().then(setInfo).catch(() => setInfo(null)); }, [secrets]);
    if (!secrets?.managedInfo || !secrets.setManaged || !info) return null;
    return (
        <label data-automation-id="settings.managedKeys" style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', textAlign: 'left', cursor: 'pointer' }}>
            <input
                type="checkbox"
                checked={info.requested}
                onChange={(event) => { const enabled = event.target.checked; void secrets.setManaged!(enabled).then((result) => { if (!result.ok) return; setInfo({ ...info, requested: enabled }); setSaved(true); }); }}
            />
            <span>
                Keep provider keys out of the page (experimental)
                <span className="pk-hint" style={{ display: 'block' }}>
                    The page only sees a placeholder; the desktop app adds the real key to requests for that provider's own addresses, so a script in the page cannot read it or send it elsewhere.
                    {info.requested !== info.enabled || saved ? ' Restart the editor to apply.' : info.enabled ? ' On.' : ''} If a provider stops working with this on, turn it off.
                </span>
            </span>
        </label>
    );
};

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
    onKeySelected,
    onClose,
    page = false,
    shortcuts,
    onUpdateShortcuts,
    autosaveSettings,
    onUpdateAutosaveSettings,
    startupPreferences,
    onUpdateStartupPreferences,
    onRestartOnboarding,
}) => {
    const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
    const toggleRevealed = (id: string) => setRevealedKeys((current) => ({ ...current, [id]: !current[id] }));
    const [keyChecks, setKeyChecks] = useState<Record<string, { busy?: boolean; result?: KeyCheckResult }>>({});
    const clearKeyCheck = (id: string) => setKeyChecks((current) => (current[id] ? { ...current, [id]: {} } : current));
    const runKeyCheck = async (id: string, value: string) => {
        const provider = keyCheckProviderForRow(id);
        if (!provider) return;
        setKeyChecks((current) => ({ ...current, [id]: { busy: true } }));
        const result = await checkApiKey(provider, value);
        setKeyChecks((current) => ({ ...current, [id]: { result } }));
    };
    const [googleKey, setGoogleKey] = useState('');
    const [googleProvider, setGoogleProvider] = useState<GoogleModelProvider>('gemini');
    const [aiDefaults, setAiDefaults] = useState<AiProviderDefaults>(() => ({ ...getAiProviderDefaults(), text: getLocalLlmConfig().textProvider }));
    const [aiModels, setAiModels] = useState<AiModelDefaults>(() => getAiModelDefaults());
    const [preferredProvider, setPreferredProvider] = useState<AppWideProviderPreference>(() => getAppWideProviderPreference());
    const [transcriptionProvider, setTranscriptionProviderState] = useState<TranscriptionProvider>(() => getTranscriptionProvider());
    const [pipelineTextSelection, setPipelineTextSelectionState] = useState<PipelineTextSelection>(() => getPipelineTextSelection());
    const [pictureCheckProvider, setPictureCheckProviderState] = useState<PictureCheckProvider>(() => getPictureCheckProvider());
    const [customVideo, setCustomVideo] = useState(() => getCustomVideoAdapterConfig());
    const [customVideoDurationInput, setCustomVideoDurationInput] = useState(() => getCustomVideoAdapterConfig().durationOptions?.join(', ') || '');
    const [customVideoPing, setCustomVideoPing] = useState<{ status: 'idle' | 'testing' | 'ok' | 'error'; message?: string }>({ status: 'idle' });
    const [replicateKey, setReplicateKey] = useState('');
    const [xaiKey, setXaiKey] = useState('');
    const [elevenLabsKey, setElevenLabsKey] = useState('');
    const [sonautoKey, setSonautoKey] = useState('');
    const [soniloKey, setSoniloKey] = useState('');
    const [falKey, setFalKey] = useState('');
    const [ltxKey, setLtxKey] = useState('');
    const [runwayKey, setRunwayKey] = useState('');
    const [worldLabsKey, setWorldLabsKey] = useState('');
    const [braveSearchKey, setBraveSearchKey] = useState('');
    const [unsplashKey, setUnsplashKey] = useState('');
    const [higgsfieldKey, setHiggsfieldKey] = useState('');
    const [higgsfieldSaved, setHiggsfieldSaved] = useState(false);
    const [machgenKey, setMachgenKey] = useState('');
    const [machgenSaved, setMachgenSaved] = useState(false);
    const [videoProvider, setVideoProvider] = useState<VideoProviderPreference>(() => getVideoProviderPreference());
    const [dropboxClientId, setDropboxClientId] = useState('');
    const [googleDriveClientId, setGoogleDriveClientId] = useState('');
    const [error, setError] = useState('');
    const [cloudError, setCloudError] = useState('');
    const [googleSaved, setGoogleSaved] = useState(false);
    const [replicateSaved, setReplicateSaved] = useState(false);
    const [xaiSaved, setXaiSaved] = useState(false);
    const [elevenLabsSaved, setElevenLabsSaved] = useState(false);
    const [sonautoSaved, setSonautoSaved] = useState(false);
    const [soniloSaved, setSoniloSaved] = useState(false);
    const [falSaved, setFalSaved] = useState(false);
    const [ltxSaved, setLtxSaved] = useState(false);
    const [runwaySaved, setRunwaySaved] = useState(false);
    const [worldLabsSaved, setWorldLabsSaved] = useState(false);
    const [braveSearchSaved, setBraveSearchSaved] = useState(false);
    const [unsplashSaved, setUnsplashSaved] = useState(false);
    const [dropboxSaved, setDropboxSaved] = useState(false);
    const [googleDriveSaved, setGoogleDriveSaved] = useState(false);
    const [dropboxConnected, setDropboxConnected] = useState(false);
    const [googleDriveConnected, setGoogleDriveConnected] = useState(false);

    useEffect(() => {
        const storedGoogle = localStorage.getItem('gemini_api_key');
        const storedReplicate = localStorage.getItem('replicate_api_key');
        const storedXai = localStorage.getItem('xai_api_key');
        const storedElevenLabs = localStorage.getItem('elevenlabs_api_key');
        const storedSonauto = localStorage.getItem('sonauto_api_key');
        const storedSonilo = localStorage.getItem('sonilo_api_key');
        const storedFal = localStorage.getItem('fal_api_key');
        const storedLtx = localStorage.getItem('ltx_api_key');
        const storedRunway = localStorage.getItem('runway_api_key');
        const storedWorldLabs = localStorage.getItem('worldlabs_api_key');
        const storedBraveSearch = localStorage.getItem('brave_search_api_key');
        const storedUnsplash = localStorage.getItem(UNSPLASH_ACCESS_KEY_STORAGE_KEY);
        const storedDropboxClient = getCloudClientId('dropbox');
        const storedGoogleDriveClient = getCloudClientId('google-drive');

        if (storedGoogle) {
            setGoogleKey(storedGoogle);
            setGoogleSaved(true);
        }
        setGoogleProvider(getGoogleModelProvider());
        if (storedReplicate) {
            setReplicateKey(storedReplicate);
            setReplicateSaved(true);
        }
        if (storedXai) {
            setXaiKey(storedXai);
            setXaiSaved(true);
        }
        if (storedElevenLabs) {
            setElevenLabsKey(storedElevenLabs);
            setElevenLabsSaved(true);
        }
        if (storedSonauto) {
            setSonautoKey(storedSonauto);
            setSonautoSaved(true);
        }
        if (storedSonilo) {
            setSoniloKey(storedSonilo);
            setSoniloSaved(true);
        }
        if (storedFal) {
            setFalKey(storedFal);
            setFalSaved(true);
        }
        if (storedLtx) {
            setLtxKey(storedLtx);
            setLtxSaved(true);
        }
        if (storedRunway) {
            setRunwayKey(storedRunway);
            setRunwaySaved(true);
        }
        if (storedWorldLabs) {
            setWorldLabsKey(storedWorldLabs);
            setWorldLabsSaved(true);
        }
        if (storedBraveSearch) {
            setBraveSearchKey(storedBraveSearch);
            setBraveSearchSaved(true);
        }
        if (storedUnsplash) {
            setUnsplashKey(storedUnsplash);
            setUnsplashSaved(true);
        }
        const storedHiggsfield = localStorage.getItem(HIGGSFIELD_API_KEY_STORAGE_KEY);
        if (storedHiggsfield) {
            setHiggsfieldKey(storedHiggsfield);
            setHiggsfieldSaved(true);
        }
        const storedMachgen = localStorage.getItem(MACHGEN_API_KEY_STORAGE_KEY);
        if (storedMachgen) {
            setMachgenKey(storedMachgen);
            setMachgenSaved(true);
        }
        if (storedDropboxClient) {
            setDropboxClientId(storedDropboxClient);
            setDropboxSaved(true);
        }
        if (storedGoogleDriveClient) {
            setGoogleDriveClientId(storedGoogleDriveClient);
            setGoogleDriveSaved(true);
        }

        setDropboxConnected(!!getCloudAuth('dropbox'));
        setGoogleDriveConnected(!!getCloudAuth('google-drive'));
    }, []);

    const shortcutValues = shortcuts || DEFAULT_SHORTCUTS;
    const autosaveValues = autosaveSettings || {
        enabled: true,
        debounceMs: 20000,
        minIntervalMs: 60000,
        recoverOnCrash: true,
    };
    const startupValues = startupPreferences || {
        startupWorkspace: 'PROJECT' as Workspace,
        autoOpenAssistant: false,
        studioAgentMode: 'agent' as StudioAgentControlMode,
        studioAgentApprovalMode: 'important_only' as StudioAgentApprovalMode,
    };

    const handleShortcutChange = (action: ShortcutAction, value: string) => {
        if (!onUpdateShortcuts) return;
        onUpdateShortcuts({
            ...shortcutValues,
            [action]: value.trim(),
        });
    };

    const handleResetShortcuts = () => {
        if (!onUpdateShortcuts) return;
        onUpdateShortcuts({ ...DEFAULT_SHORTCUTS });
    };

    const updateAutosaveSettings = (patch: Partial<AutosaveSettings>) => {
        if (!onUpdateAutosaveSettings) return;
        onUpdateAutosaveSettings({
            ...autosaveValues,
            ...patch,
        });
    };

    const updateStartupPreferences = (patch: Partial<StartupPreferences>) => {
        if (!onUpdateStartupPreferences) return;
        onUpdateStartupPreferences({
            ...startupValues,
            ...patch,
        });
    };

    const handleConnect = async (provider: 'dropbox' | 'google-drive') => {
        try {
            setCloudError('');
            if (provider === 'dropbox' && dropboxClientId.trim()) {
                setCloudClientId('dropbox', dropboxClientId.trim());
            }
            if (provider === 'google-drive' && googleDriveClientId.trim()) {
                setCloudClientId('google-drive', googleDriveClientId.trim());
            }
            await startCloudOAuth(provider);
        } catch (e) {
            const msg = e instanceof Error ? e.message : 'OAuth failed.';
            setCloudError(msg);
        }
    };

    const handleDisconnect = (provider: 'dropbox' | 'google-drive') => {
        clearCloudAuth(provider);
        if (provider === 'dropbox') {
            setDropboxConnected(false);
        } else {
            setGoogleDriveConnected(false);
        }
    };

    const handleSaveKey = () => {
        setError('');
        setCloudError('');

        try {
            const customVideoToSave = {
                ...customVideo,
                durationOptions: customVideoDurationInput.trim()
                    ? customVideoDurationInput.split(',').map((value) => Number(value.trim()))
                    : undefined,
            };
            validateCustomVideoAdapterConfig(customVideoToSave, aiDefaults.video === 'custom');
            setCustomVideoAdapterConfig(customVideoToSave);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Invalid custom video configuration.');
            return;
        }

        if (googleKey.trim()) {
            localStorage.setItem('gemini_api_key', googleKey.trim());
        } else {
            // Allow clearing if intended, but warn if main app features depend on it?
            // For now, assume if they empty it, they want to clear it.
            localStorage.removeItem('gemini_api_key');
        }

        if (replicateKey.trim()) {
            localStorage.setItem('replicate_api_key', replicateKey.trim());
        } else {
            localStorage.removeItem('replicate_api_key');
        }

        if (xaiKey.trim()) {
            localStorage.setItem('xai_api_key', xaiKey.trim());
        } else {
            localStorage.removeItem('xai_api_key');
        }

        setGoogleModelProvider(googleProvider);
        setAppWideProviderPreference(preferredProvider);
        setAiProviderDefaults(aiDefaults);
        setAiModelDefaults(aiModels);
        setTranscriptionProvider(transcriptionProvider);

        if (elevenLabsKey.trim()) {
            localStorage.setItem('elevenlabs_api_key', elevenLabsKey.trim());
        } else {
            localStorage.removeItem('elevenlabs_api_key');
        }

        if (sonautoKey.trim()) {
            localStorage.setItem('sonauto_api_key', sonautoKey.trim());
        } else {
            localStorage.removeItem('sonauto_api_key');
        }

        if (soniloKey.trim()) {
            localStorage.setItem('sonilo_api_key', soniloKey.trim());
        } else {
            localStorage.removeItem('sonilo_api_key');
        }

        if (falKey.trim()) {
            localStorage.setItem('fal_api_key', falKey.trim());
        } else {
            localStorage.removeItem('fal_api_key');
        }

        if (ltxKey.trim()) {
            localStorage.setItem('ltx_api_key', ltxKey.trim());
        } else {
            localStorage.removeItem('ltx_api_key');
        }

        if (runwayKey.trim()) {
            localStorage.setItem('runway_api_key', runwayKey.trim());
        } else {
            localStorage.removeItem('runway_api_key');
        }

        if (worldLabsKey.trim()) {
            localStorage.setItem('worldlabs_api_key', worldLabsKey.trim());
        } else {
            localStorage.removeItem('worldlabs_api_key');
        }

        if (braveSearchKey.trim()) {
            localStorage.setItem('brave_search_api_key', braveSearchKey.trim());
            setBraveSearchSaved(true);
        } else {
            localStorage.removeItem('brave_search_api_key');
            setBraveSearchSaved(false);
        }

        if (higgsfieldKey.trim()) {
            localStorage.setItem(HIGGSFIELD_API_KEY_STORAGE_KEY, higgsfieldKey.trim());
            setHiggsfieldSaved(true);
        } else {
            localStorage.removeItem(HIGGSFIELD_API_KEY_STORAGE_KEY);
            setHiggsfieldSaved(false);
        }
        setVideoProviderPreference(videoProvider);

        if (machgenKey.trim()) {
            localStorage.setItem(MACHGEN_API_KEY_STORAGE_KEY, machgenKey.trim());
            setMachgenSaved(true);
        } else {
            localStorage.removeItem(MACHGEN_API_KEY_STORAGE_KEY);
            setMachgenSaved(false);
        }

        if (unsplashKey.trim()) {
            localStorage.setItem(UNSPLASH_ACCESS_KEY_STORAGE_KEY, unsplashKey.trim());
            setUnsplashSaved(true);
        } else {
            localStorage.removeItem(UNSPLASH_ACCESS_KEY_STORAGE_KEY);
            setUnsplashSaved(false);
        }

        if (dropboxClientId.trim()) {
            setCloudClientId('dropbox', dropboxClientId.trim());
            setDropboxSaved(true);
        } else {
            setCloudClientId('dropbox', '');
            setDropboxSaved(false);
        }

        if (googleDriveClientId.trim()) {
            setCloudClientId('google-drive', googleDriveClientId.trim());
            setGoogleDriveSaved(true);
        } else {
            setCloudClientId('google-drive', '');
            setGoogleDriveSaved(false);
        }

        onKeySelected();
    };

    type SettingsSection = 'providers' | 'agents' | 'connect' | 'cloud' | 'shortcuts' | 'startup' | 'autosave';
    const [section, setSection] = useState<SettingsSection>('providers');
    const [showAllProviders, setShowAllProviders] = useState(false);
    const [mjStatus, setMjStatus] = useState<MidjourneyStatus>({ available: isMidjourneyAgentAvailable(), connected: false });
    const [mjConcurrency, setMjConcurrency] = useState<number>(() => getMidjourneyConcurrency());
    const [mjBusy, setMjBusy] = useState<'connect' | 'disconnect' | null>(null);
    const [mjWindowOpen, setMjWindowOpen] = useState(false);
    const [localAgents, setLocalAgents] = useState<LocalAgentInfo[]>([]);
    const refreshLocalAgents = () => { if (isLocalAgentsAvailable()) listLocalAgents().then(setLocalAgents); };
    useEffect(() => { refreshLocalAgents(); }, []);
    useEffect(() => {
        if (!isMidjourneyAgentAvailable()) return;
        let cancelled = false;
        getMidjourneyStatus().then((next) => { if (!cancelled) setMjStatus(next); });
        const off = onMidjourneyEvent((event) => {
            if (event.type === 'status') setMjStatus((prev) => ({ ...prev, available: true, connected: Boolean(event.connected) }));
            if (event.type === 'window') setMjWindowOpen(Boolean(event.visible));
        });
        return () => { cancelled = true; off(); };
    }, []);
    const handleMidjourneyConnect = async () => {
        setMjBusy('connect');
        try { setMjStatus(await connectMidjourney()); } finally { setMjBusy(null); }
    };
    const handleMidjourneyDisconnect = async () => {
        setMjBusy('disconnect');
        try { setMjStatus(await disconnectMidjourney()); } finally { setMjBusy(null); }
    };

    type ProviderRow = {
        id: string;
        label: string;
        value: string;
        setValue: (value: string) => void;
        saved: boolean;
        setSaved: (value: boolean) => void;
        placeholder: string;
        usedFor: string;
        href: string;
        hrefLabel: string;
        essential?: boolean;
    };
    const providers: ProviderRow[] = [
        { id: 'google', label: 'Google Gemini', value: googleKey, setValue: setGoogleKey, saved: googleSaved, setSaved: setGoogleSaved, placeholder: 'AIzaSy…', usedFor: 'Script, Imagen, TTS, subtitle transcription and the AI Writer.', href: 'https://aistudio.google.com/app/apikey', hrefLabel: 'aistudio.google.com', essential: true },
        { id: 'fal', label: 'fal.ai', value: falKey, setValue: setFalKey, saved: falSaved, setSaved: setFalSaved, placeholder: 'fal_…', usedFor: 'GPT Image, Seedream, Wan, Kling, Seedance and most video models.', href: 'https://fal.ai/dashboard/api-keys', hrefLabel: 'fal.ai', essential: true },
        { id: 'replicate', label: 'Replicate', value: replicateKey, setValue: setReplicateKey, saved: replicateSaved, setSaved: setReplicateSaved, placeholder: 'r8_…', usedFor: 'Flux, upscaling, Lyria music, Demucs stems.', href: 'https://replicate.com/account/api-tokens', hrefLabel: 'replicate.com', essential: true },
        { id: 'elevenlabs', label: 'ElevenLabs', value: elevenLabsKey, setValue: setElevenLabsKey, saved: elevenLabsSaved, setSaved: setElevenLabsSaved, placeholder: 'sk-…', usedFor: 'Voiceovers and Scribe subtitle transcription.', href: 'https://elevenlabs.io/app/settings/api-keys', hrefLabel: 'elevenlabs.io', essential: true },
        { id: 'xai', label: 'xAI Grok', value: xaiKey, setValue: setXaiKey, saved: xaiSaved, setSaved: setXaiSaved, placeholder: 'xai_…', usedFor: 'Grok image and video generation.', href: 'https://console.x.ai/', hrefLabel: 'console.x.ai' },
        { id: 'sonauto', label: 'Sonauto', value: sonautoKey, setValue: setSonautoKey, saved: sonautoSaved, setSaved: setSonautoSaved, placeholder: 'sa_…', usedFor: 'Full-song music generation.', href: 'https://sonauto.ai/developers', hrefLabel: 'sonauto.ai' },
        { id: 'sonilo', label: 'Sonilo', value: soniloKey, setValue: setSoniloKey, saved: soniloSaved, setSaved: setSoniloSaved, placeholder: 'sk-…', usedFor: 'Licensed music and SFX nodes in Node Space.', href: 'https://platform.sonilo.com/dashboard/api-keys', hrefLabel: 'platform.sonilo.com' },
        { id: 'ltx', label: 'LTX', value: ltxKey, setValue: setLtxKey, saved: ltxSaved, setSaved: setLtxSaved, placeholder: 'LTX API key', usedFor: 'Color Science upscale to ACES HDR EXR.', href: 'https://console.ltx.video', hrefLabel: 'console.ltx.video' },
        { id: 'runway', label: 'Runway', value: runwayKey, setValue: setRunwayKey, saved: runwaySaved, setSaved: setRunwaySaved, placeholder: 'Runway API key', usedFor: 'Ruby: SDR video to true HDR.', href: 'https://dev.runwayml.com', hrefLabel: 'dev.runwayml.com' },
        { id: 'worldlabs', label: 'World Labs', value: worldLabsKey, setValue: setWorldLabsKey, saved: worldLabsSaved, setSaved: setWorldLabsSaved, placeholder: 'WLT-…', usedFor: '3D world generation (Marble).', href: 'https://platform.worldlabs.ai/', hrefLabel: 'platform.worldlabs.ai' },
        { id: 'brave', label: 'Brave Search', value: braveSearchKey, setValue: setBraveSearchKey, saved: braveSearchSaved, setSaved: setBraveSearchSaved, placeholder: 'BSA_…', usedFor: 'Web, news and image research for the Studio Agent.', href: 'https://api-dashboard.search.brave.com/', hrefLabel: 'api-dashboard.search.brave.com' },
        { id: 'higgsfield', label: 'Higgsfield', value: higgsfieldKey, setValue: setHiggsfieldKey, saved: higgsfieldSaved, setSaved: setHiggsfieldSaved, placeholder: 'KEY_ID:KEY_SECRET', usedFor: 'Soul / Soul Cinema / DoP, and a second host for Kling 3, MiniMax, Wan 3, LTX 2.5, PixVerse.', href: 'https://console.higgsfield.ai', hrefLabel: 'console.higgsfield.ai' },
        { id: 'machgen', label: 'MachGen', value: machgenKey, setValue: setMachgenKey, saved: machgenSaved, setSaved: setMachgenSaved, placeholder: 'MGA_<key_id>:<secret>', usedFor: 'MiniMax H3 Turbo (fast, cheap video with audio), MiniMax H3, LTX-2.3 Pro, Vidu Q3 Turbo, Wan 2.2, FLUX.2 dev, HiDream O1.', href: 'https://www.machgen.ai/profile/api-keys', hrefLabel: 'machgen.ai' },
        { id: 'unsplash', label: 'Unsplash', value: unsplashKey, setValue: setUnsplashKey, saved: unsplashSaved, setSaved: setUnsplashSaved, placeholder: 'Unsplash Access Key', usedFor: 'Stock library search. Access Key only, never the Secret Key.', href: 'https://unsplash.com/developers', hrefLabel: 'unsplash.com/developers' },
    ];
    // Keys saved, plus Claude Code / Codex when their sign-in is found: both are ways to reach a model.
    const connectedCount = providers.filter((row) => row.value.trim()).length + localAgents.filter(isLocalAgentConnected).length;
    const providerTotal = providers.length + localAgents.length;
    const essentialMissing = providers.filter((row) => row.essential && !row.value.trim()).length;
    const configuredCapabilityProviders = new Set([
        googleSaved && 'gemini', replicateSaved && 'replicate', xaiSaved && 'xai', elevenLabsSaved && 'elevenlabs',
        sonautoSaved && 'sonauto', soniloSaved && 'sonilo', falSaved && 'fal', ltxSaved && 'ltx', runwaySaved && 'runway',
        worldLabsSaved && 'world labs', higgsfieldSaved && 'higgsfield', machgenSaved && 'machgen',
        customVideo.authValue?.trim() && customVideo.protocol === 'veo-studio' && 'veo studio',
        localAgents.some((agent) => agent.id === 'codex' && agent.installed) && 'codex',
        localAgents.some((agent) => agent.id === 'gemini-cli' && agent.installed) && 'gemini-cli',
    ].filter(Boolean) as string[]);
    const capabilityInventorySummary = summarizeModelVerificationInventory(buildModelVerificationInventory(configuredCapabilityProviders));
    const workflowFallback = (workflow: PreferredWorkflow): { provider: string; modelId: string } => {
        if (workflow === 'text') return { provider: aiDefaults.text, modelId: aiDefaults.text };
        if (workflow === 'image' || workflow === 'imageEdit') return { provider: aiDefaults.image, modelId: aiModels.image || aiDefaults.image };
        if (workflow === 'video') return { provider: aiDefaults.video, modelId: aiModels.video || aiDefaults.video };
        if (workflow === 'voice') return { provider: aiDefaults.voice === 'minimax' ? 'replicate' : aiDefaults.voice, modelId: aiModels.voice || aiDefaults.voice };
        if (workflow === 'music') return { provider: aiDefaults.music === 'lyria2' ? 'replicate' : 'sonauto', modelId: aiDefaults.music };
        return { provider: 'Not configured', modelId: 'No workflow default' };
    };
    const preferredProviderPreview = PREFERRED_WORKFLOWS.map((item) => {
        const fallback = workflowFallback(item.id);
        return resolveAppWideProvider({ workflow: item.id, fallbackProvider: fallback.provider, fallbackModelId: fallback.modelId, configuredProviders: configuredCapabilityProviders, preference: preferredProvider });
    });
    const visibleProviders = showAllProviders ? providers : providers.filter((row) => row.essential || row.value.trim());
    const hiddenCount = providers.length - visibleProviders.length;

    const renderProvider = (row: ProviderRow) => {
        const has = row.value.trim().length > 0;
        return (
            <div key={row.id} className={`settings-provider ${has ? 'settings-provider--on' : ''}`}>
                <div className="settings-provider__head">
                    <div className="settings-provider__name">
                        <span className={`settings-provider__dot ${has ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                        <strong>{row.label}</strong>
                        {row.essential && !has && <span className="pk-chip pk-chip--warn">recommended</span>}
                        {has && row.saved && <span className="pk-chip pk-chip--ok"><CheckCircleIcon className="w-3 h-3" />saved</span>}
                        {has && !row.saved && <span className="pk-chip pk-chip--accent">unsaved</span>}
                    </div>
                    <a className="settings-provider__link" href={row.href} target="_blank" rel="noreferrer">Get a key ↗</a>
                </div>
                <label className="settings-provider__field">
                    <LockIcon className="w-3.5 h-3.5" />
                    <input
                        type={revealedKeys[row.id] ? 'text' : 'password'}
                        value={row.value}
                        onChange={(e) => { row.setValue(e.target.value); row.setSaved(false); clearKeyCheck(row.id); }}
                        placeholder={row.placeholder}
                        aria-label={`${row.label} API key`}
                        autoComplete="off"
                        spellCheck={false}
                    />
                    <button
                        type="button"
                        className="settings-provider__eye"
                        onClick={(event) => { event.preventDefault(); toggleRevealed(row.id); }}
                        aria-label={revealedKeys[row.id] ? `Hide ${row.label} API key` : `Show ${row.label} API key`}
                        aria-pressed={Boolean(revealedKeys[row.id])}
                        title={revealedKeys[row.id] ? 'Hide key' : 'Show key'}
                        data-automation-id={`settings.key.${row.id}.reveal`}
                    >
                        {revealedKeys[row.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                </label>
                {keyCheckProviderForRow(row.id) && (
                    <div className="settings-provider__test">
                        <button
                            type="button"
                            className="edit-text-btn edit-text-btn--outline"
                            disabled={!has || Boolean(keyChecks[row.id]?.busy)}
                            onClick={() => { void runKeyCheck(row.id, row.value); }}
                            data-automation-id={`settings.key.${row.id}.test`}
                        >
                            {keyChecks[row.id]?.busy ? 'Testing…' : 'Test key'}
                        </button>
                        {keyChecks[row.id]?.result && (
                            <span
                                className={`settings-provider__test-result settings-provider__test-result--${keyChecks[row.id]!.result!.status}`}
                                role="status"
                                data-automation-id={`settings.key.${row.id}.test-result`}
                            >
                                {keyChecks[row.id]!.result!.message}
                            </span>
                        )}
                    </div>
                )}
                <p className="pk-hint">{row.usedFor}</p>
                {row.id === 'higgsfield' && (
                    <div className="pk-field settings-provider__extra">
                        <span>Video host for shared models</span>
                        <div className="pk-seg settings-seg" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                            {(['auto', 'fal', 'higgsfield'] as VideoProviderPreference[]).map((option) => (
                                <button key={option} type="button" aria-pressed={videoProvider === option} onClick={() => setVideoProvider(option)}>{option === 'auto' ? 'Auto' : option === 'fal' ? 'fal.ai' : 'Higgsfield'}</button>
                            ))}
                        </div>
                        <span className="pk-hint" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>Auto uses fal when a fal key is set, otherwise Higgsfield. Applies to Kling 3, MiniMax, Wan 3, LTX 2.5 and PixVerse.</span>
                    </div>
                )}
                {row.id === 'google' && (
                    <label className="pk-field settings-provider__extra">
                        <span>Run Google models via</span>
                        <select value={googleProvider} onChange={(e) => setGoogleProvider(e.target.value as GoogleModelProvider)}>
                            <option value="gemini">Gemini (AI Studio)</option>
                            <option value="replicate">Replicate</option>
                        </select>
                        <span className="pk-hint" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>Replicate makes Gemini 3 Pro + Veo work without a Gemini key.</span>
                    </label>
                )}
            </div>
        );
    };

    const renderCloud = (kind: 'dropbox' | 'google-drive', label: string, value: string, setValue: (v: string) => void, saved: boolean, setSaved: (v: boolean) => void, connected: boolean) => (
        <div className={`settings-provider ${connected ? 'settings-provider--on' : ''}`}>
            <div className="settings-provider__head">
                <div className="settings-provider__name">
                    <span className={`settings-provider__dot ${connected ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                    <strong>{label}</strong>
                    <span className={`pk-chip ${connected ? 'pk-chip--ok' : ''}`}>{connected ? 'connected' : 'not connected'}</span>
                    {saved && !connected && <span className="pk-chip"><CheckCircleIcon className="w-3 h-3" />client id saved</span>}
                </div>
                <span className="pk-actions">
                    {connected ? (
                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => handleDisconnect(kind)}>Disconnect</button>
                    ) : (
                        <button type="button" className="edit-text-btn edit-text-btn--primary" onClick={() => handleConnect(kind)} disabled={!value.trim()}>Connect</button>
                    )}
                </span>
            </div>
            <label className="settings-provider__field">
                <FolderIcon className="w-3.5 h-3.5" />
                <input type="text" value={value} onChange={(e) => { setValue(e.target.value); setSaved(false); }} placeholder={`${label} OAuth client ID`} aria-label={`${label} client ID`} spellCheck={false} />
            </label>
            <p className="pk-hint">Redirect URI: <code className="pk-mono">{typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'app://local'}</code></p>
        </div>
    );

    const nav: Array<{ id: SettingsSection; label: string; hint: string; icon: React.FC<{ className?: string }> }> = [
        { id: 'providers', label: 'AI providers', hint: `${connectedCount} of ${providerTotal} connected`, icon: SparklesIcon },
        { id: 'agents', label: 'Local agents', hint: localAgents.some((a) => a.installed) ? localAgents.filter((a) => a.installed).map((a) => a.label).join(', ') : 'Claude Code, Codex', icon: KeyboardIcon },
        { id: 'connect', label: 'Claude & Codex', hint: 'control this project from outside', icon: SparklesIcon },
        { id: 'cloud', label: 'Cloud', hint: dropboxConnected || googleDriveConnected ? 'connected' : 'Dropbox, Google Drive', icon: FolderIcon },
        { id: 'shortcuts', label: 'Shortcuts', hint: 'keyboard', icon: KeyboardIcon },
        { id: 'startup', label: 'Startup', hint: 'workspace, assistant', icon: SettingsIcon },
        { id: 'autosave', label: 'Autosave', hint: autosaveValues.enabled ? 'on' : 'off', icon: InfoIcon },
    ];

    return (
        <div className={page ? 'settings-page' : 'fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4'} role={page ? 'region' : 'dialog'} aria-modal={page ? undefined : true} aria-labelledby="settings-title">
            <div className={page ? 'settings settings--page' : 'settings'}>
                <aside className="settings__nav">
                    <div className="settings__brand">
                        <h2 id="settings-title">Settings</h2>
                        <p className="pk-hint">{onClose ? 'Keys stay on this machine.' : 'Add one key to start creating.'}</p>
                    </div>
                    <nav className="settings__list" aria-label="Settings sections">
                        {nav.map((item) => (
                            <button key={item.id} type="button" className={`settings__item ${section === item.id ? 'settings__item--active' : ''}`} onClick={() => setSection(item.id)} aria-current={section === item.id ? 'page' : undefined}>
                                <item.icon className="w-4 h-4" />
                                <span><strong>{item.label}</strong><small>{item.hint}</small></span>
                            </button>
                        ))}
                    </nav>
                    {onClose && <button type="button" className="edit-text-btn settings__close" onClick={onClose}>{page ? '← Back' : 'Close'}</button>}
                </aside>

                <div className="settings__main">
                    <div className="settings__scroll">
                        {section === 'providers' && (
                            <div className="pk-stack">
                                <ManagedKeysToggle />
                                <div className="settings__head">
                                    <h3>AI providers</h3>
                                    <p className="pk-hint">
                                        {essentialMissing === 0
                                            ? 'Everything essential is connected. Add more providers as you need their models.'
                                            : `Add ${essentialMissing === 4 ? 'a Gemini or fal.ai key' : 'the remaining recommended keys'} to unlock generation. Keys are stored locally and never sent anywhere but the provider.`}
                                    </p>
                                </div>
                                <div className="settings-provider">
                                    <div className="settings-provider__head"><div className="settings-provider__name"><strong>Default AI providers</strong></div></div>
                                    <div className="settings-defaults">
                                        <section className="settings-group">
                                        <h4 className="settings-group__title">Preferred provider</h4>
                                        <div className="pk-field" data-testid="preferred-provider-settings">
                                            <span>App-wide preferred provider</span>
                                            <select value={preferredProvider.provider} onChange={(event) => setPreferredProvider((current) => ({ ...current, provider: event.target.value as AppWideProviderPreference['provider'] }))}>
                                                <option value="custom">Custom per workflow</option>
                                                <option value="gemini">Google Gemini</option>
                                                <option value="fal">fal.ai</option>
                                                <option value="replicate">Replicate</option>
                                                <option value="xai">xAI</option>
                                                <option value="local">Local models</option>
                                            </select>
                                            <small className="pk-hint">This preference is resolved when a new job starts. It never rewrites saved project choices or changes an active job.</small>
                                            <label className="settings-check"><input type="checkbox" checked={preferredProvider.applyToNewProjects} onChange={(event) => setPreferredProvider((current) => ({ ...current, applyToNewProjects: event.target.checked }))} /> Apply to new projects</label>
                                        </div>
                                        {preferredProvider.provider !== 'custom' && <details className="pk-field model-capability-panel" open>
                                            <summary>Preferred-provider task map <small>{preferredProviderPreview.filter((item) => item.source === 'preferred-provider').length} preferred routes</small></summary>
                                            <p className="model-capability-panel__intro">Every fallback is shown before saving. Unsupported, unavailable and unconfigured tasks keep the workflow choice; provider failures never trigger an unannounced switch.</p>
                                            <div className="model-capability-panel__list" data-testid="preferred-provider-map">
                                                {PREFERRED_WORKFLOWS.map((workflow, index) => {
                                                    const resolution = preferredProviderPreview[index];
                                                    return <div className="model-capability-row" key={workflow.id} data-preferred-status={resolution.preferredStatus}>
                                                        <div className="model-capability-row__title"><strong>{workflow.label}</strong><span>{resolution.preferredStatus}</span></div>
                                                        <div className="model-capability-row__meta"><span>{resolution.source === 'preferred-provider' ? `${resolution.provider} · ${resolution.modelId}` : `Fallback: ${resolution.provider} · ${resolution.modelId}`}</span><span>{resolution.explanation}</span></div>
                                                        <label className="settings-check"><input type="checkbox" checked={preferredProvider.workflowOverrides[workflow.id] === true} onChange={(event) => setPreferredProvider((current) => ({ ...current, workflowOverrides: { ...current.workflowOverrides, [workflow.id]: event.target.checked } }))} /> Keep workflow override</label>
                                                    </div>;
                                                })}
                                            </div>
                                        </details>}
                                        </section>
                                        <section className="settings-group">
                                        <h4 className="settings-group__title">Text</h4>
                                        <div className="pk-field"><span>Production pipeline text</span><strong className="settings-value">{describePipelineTextSelection(pipelineTextSelection)}</strong><small className="pk-hint">Change this under Local agents. It is independent from image and video defaults.</small></div>
                                        </section>
                                        <section className="settings-group">
                                        <h4 className="settings-group__title">Images and video</h4>
                                        <div className="settings-grid">
                                        <label className="pk-field"><span>Images</span><select value={aiDefaults.image} onChange={(event) => { setAiDefaults((current) => ({ ...current, image: event.target.value as AiProviderDefaults['image'] })); setAiModels((current) => ({ ...current, image: '' })); }}><option value="gemini">Gemini</option><option value="fal">FAL</option><option value="replicate">Replicate</option><option value="xai">xAI</option><option value="local">Local ComfyUI</option><option value="auto">Auto</option></select></label>
                                        {aiDefaults.image !== 'auto' && <label className="pk-field"><span>Image model</span><ModelPicker entryPoint="settings" media="image" provider={aiDefaults.image} value={aiModels.image} emptyLabel="Provider preset" grouped={false} configuredProviders={configuredCapabilityProviders} onChange={(id) => setAiModels((current) => ({ ...current, image: id }))} />{aiModels.image && findModelCapability(aiModels.image, 'settings') && <small className="model-capability-status">{describeModelStatus(findModelCapability(aiModels.image, 'settings')!)}</small>}</label>}
                                        <label className="pk-field"><span>Video</span><select value={aiDefaults.video} onChange={(event) => { setAiDefaults((current) => ({ ...current, video: event.target.value as AiProviderDefaults['video'] })); setAiModels((current) => ({ ...current, video: '' })); }}><option value="gemini">Gemini Omni Flash</option><option value="fal">FAL</option><option value="replicate">Replicate</option><option value="xai">xAI</option><option value="local">Local ComfyUI</option><option value="custom">Custom self-hosted API</option><option value="auto">Auto</option></select></label>
                                        {aiDefaults.video !== 'auto' && <label className="pk-field"><span>Video model</span><ModelPicker entryPoint="settings" media="video" provider={aiDefaults.video} value={aiModels.video} emptyLabel="Provider preset" grouped={false} configuredProviders={configuredCapabilityProviders} onChange={(id) => setAiModels((current) => ({ ...current, video: id }))} />{aiModels.video && findModelCapability(aiModels.video, 'settings') && <small className="model-capability-status">{describeModelStatus(findModelCapability(aiModels.video, 'settings')!)}</small>}</label>}
                                        </div>
                                        </section>
                                        <section className="settings-group">
                                        <h4 className="settings-group__title">Voice, subtitles and music</h4>
                                        <div className="settings-grid">
                                        <label className="pk-field"><span>Voice</span><select value={aiDefaults.voice} onChange={(event) => { setAiDefaults((current) => ({ ...current, voice: event.target.value as AiProviderDefaults['voice'] })); setAiModels((current) => ({ ...current, voice: '' })); }}><option value="elevenlabs">ElevenLabs</option><option value="minimax">Minimax (Replicate)</option></select></label>
                                        {aiDefaults.voice === 'elevenlabs' && <label className="pk-field"><span>ElevenLabs voice model</span><input value={aiModels.voice} maxLength={100} placeholder="eleven_multilingual_v2 (provider preset)" onChange={(event) => setAiModels((current) => ({ ...current, voice: event.target.value }))} /></label>}
                                        <label className="pk-field settings-grid__wide" data-testid="transcription-provider-setting"><span>Subtitle transcription</span><select value={transcriptionProvider} onChange={(event) => setTranscriptionProviderState(event.target.value as TranscriptionProvider)}><option value="gemini">Gemini Flash (existing)</option><option value="elevenlabs-scribe-v3">ElevenLabs Scribe v3 (evaluation)</option><option value="deepgram">Deepgram Nova-3 (key in Models)</option><option value="local-whisper">Whisper on this computer (offline, free)</option></select><small className="model-capability-status">{transcriptionProvider === 'local-whisper' ? 'Needs the desktop app and the model: install it on the Voice page (Offline transcription). English is read well; Hindi is poor with this small model; word times are placed on the speech, not measured.' : transcriptionProvider === 'elevenlabs-scribe-v3' ? (elevenLabsKey.trim() ? 'Configured for release-gate evaluation · output not yet live verified' : 'Requires an ElevenLabs key · output not yet live verified') : (googleKey.trim() ? 'Configured / ready' : 'Requires a Gemini key')}</small></label>
                                        <label className="pk-field"><span>Music</span><select value={aiDefaults.music} onChange={(event) => setAiDefaults((current) => ({ ...current, music: event.target.value as AiProviderDefaults['music'] }))}><option value="lyria2">Lyria 2 (Replicate)</option><option value="sonauto-v3">Sonauto v3</option></select></label>
                                        </div>
                                        </section>
                                        <section className="settings-group">
                                        <h4 className="settings-group__title">Models and advanced</h4>
                                        <details className="pk-field model-capability-panel" data-testid="models-page">
                                            <summary>Models and providers <small>{capabilityInventorySummary.total} registered routes</small></summary>
                                            <p className="model-capability-panel__intro">Current session: {capabilityInventorySummary.byGate['live-output-verified']} live verified · {capabilityInventorySummary.byGate['fixture-tested']} fixture tested · {capabilityInventorySummary.byGate['integrated-unverified']} integrated, output unverified · {capabilityInventorySummary.byGate['blocked-provider-configuration']} need provider setup · {capabilityInventorySummary.byGate['blocked-local-setup']} need local setup.</p>
                                            <ModelsPanel configuredProviders={configuredCapabilityProviders} defaults={{ image: aiModels.image, video: aiModels.video }} canMakeDefault={(media, providerId) => media === 'image' ? ['gemini', 'fal', 'replicate', 'xai', 'local'].includes(providerId) : ['gemini', 'fal', 'replicate', 'xai', 'local', 'custom'].includes(providerId)} onMakeDefault={(media, settingsId, providerId) => { setAiDefaults((current) => ({ ...current, [media]: providerId as AiProviderDefaults['image'] })); setAiModels((current) => ({ ...current, [media]: settingsId })); }} />
                                        </details>
                                        <details className="pk-field"><summary>Custom self-hosted video API</summary>
                                            <label className="pk-field"><span>API type</span><select value={customVideo.protocol || 'json'} onChange={(event) => {
                                                if (event.target.value === 'veo-studio') {
                                                    setCustomVideo({ ...createVeoStudioConfig(), authValue: customVideo.authValue });
                                                    setCustomVideoDurationInput('4, 6, 8');
                                                } else setCustomVideo((current) => ({ ...current, protocol: 'json' }));
                                            }}><option value="json">Custom JSON API</option><option value="veo-studio">VEO Studio</option></select></label>
                                            {customVideo.protocol === 'veo-studio' && <span className="pk-hint">Run VEO Studio's API Engine on this computer. Copy its base URL including /v1 and enter its API key below. Video supports 4, 6 or 8 seconds and 16:9 or 9:16. Downloads require the desktop app. For images, choose VEO Studio Nano Banana Pro in Concept, Storyboard or Marketing; it uses this same connection.</span>}
                                            {customVideo.protocol !== 'veo-studio' && <span className="pk-hint">Configure this from your API documentation. Requests stay on the configured loopback server. Supported placeholders: {'{{prompt}}'}, {'{{model}}'}, {'{{durationSeconds}}'}, {'{{aspectRatio}}'}, {'{{imageBase64}}'}, {'{{imageMimeType}}'}, and {'{{jobId}}'} in the status path.</span>}
                                            <label className="pk-field"><span>Base URL</span><input value={customVideo.baseUrl} placeholder="http://127.0.0.1:8000" onChange={(event) => { setCustomVideo((current) => ({ ...current, baseUrl: event.target.value })); setCustomVideoPing({ status: 'idle' }); }} /></label>
                                            <div className="pk-field" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                <button
                                                    type="button"
                                                    className="app-button app-tertiary text-xs"
                                                    disabled={customVideoPing.status === 'testing' || !customVideo.baseUrl.trim()}
                                                    onClick={async () => {
                                                        setCustomVideoPing({ status: 'testing' });
                                                        const result = await pingCustomVideoAdapter(customVideo);
                                                        setCustomVideoPing({ status: result.ok ? 'ok' : 'error', message: result.message });
                                                    }}
                                                >
                                                    {customVideoPing.status === 'testing' ? 'Testing…' : 'Test connection'}
                                                </button>
                                                {customVideoPing.status === 'ok' && <span className="pk-hint" style={{ color: 'var(--app-success)', textTransform: 'none' }}>{customVideoPing.message}</span>}
                                                {customVideoPing.status === 'error' && <span className="pk-hint" style={{ color: 'var(--app-danger)', textTransform: 'none' }}>{customVideoPing.message}</span>}
                                            </div>
                                            {customVideo.protocol === 'veo-studio' ? <label className="pk-field"><span>Video quality</span><select value={customVideo.quality || '1080'} onChange={(event) => setCustomVideo((current) => ({ ...current, quality: event.target.value as '720' | '1080' }))}><option value="720">720p</option><option value="1080">1080p</option></select></label> : <>
                                            <label className="pk-field"><span>Model ID (optional)</span><input value={customVideo.model || ''} onChange={(event) => setCustomVideo((current) => ({ ...current, model: event.target.value }))} /></label>
                                            <label className="pk-field"><span>Supported durations in seconds (comma-separated)</span><input value={customVideoDurationInput} placeholder="2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30" onChange={(event) => setCustomVideoDurationInput(event.target.value)} /></label>
                                            <label className="pk-field"><span>Submit path</span><input value={customVideo.submitPath} placeholder="/generate" onChange={(event) => setCustomVideo((current) => ({ ...current, submitPath: event.target.value }))} /></label>
                                            <label className="pk-field"><span>JSON request body</span><textarea value={customVideo.requestBody} rows={3} onChange={(event) => setCustomVideo((current) => ({ ...current, requestBody: event.target.value }))} /></label>
                                            <label className="pk-field"><span>Status path (for queued jobs)</span><input value={customVideo.statusPath || ''} placeholder="/jobs/{{jobId}}" onChange={(event) => setCustomVideo((current) => ({ ...current, statusPath: event.target.value }))} /></label>
                                            <label className="pk-field"><span>Download path (when the response has no video URL)</span><input value={customVideo.downloadPath || ''} placeholder="/jobs/{{jobId}}/download" onChange={(event) => setCustomVideo((current) => ({ ...current, downloadPath: event.target.value }))} /></label>
                                            {(['jobIdField', 'statusField', 'videoUrlField', 'videoBase64Field', 'errorField'] as const).map((field) => <label className="pk-field" key={field}><span>{field}</span><input value={customVideo[field] || ''} placeholder={field === 'videoUrlField' ? 'data.output.url' : field === 'jobIdField' ? 'data.id' : ''} onChange={(event) => setCustomVideo((current) => ({ ...current, [field]: event.target.value }))} /></label>)}
                                            <label className="pk-field"><span>Complete statuses (comma-separated)</span><input value={customVideo.completeValues?.join(', ') || ''} placeholder="complete, completed, succeeded, success" onChange={(event) => setCustomVideo((current) => ({ ...current, completeValues: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) }))} /></label>
                                            <label className="pk-field"><span>Failed statuses (comma-separated)</span><input value={customVideo.failureValues?.join(', ') || ''} placeholder="failed, error, cancelled" onChange={(event) => setCustomVideo((current) => ({ ...current, failureValues: event.target.value.split(',').map((value) => value.trim()).filter(Boolean) }))} /></label>
                                            <label className="pk-field"><span>Auth header name</span><input value={customVideo.authHeader || ''} placeholder="Authorization" onChange={(event) => setCustomVideo((current) => ({ ...current, authHeader: event.target.value }))} /></label>
                                            </>}
                                            <label className="pk-field"><span>{customVideo.protocol === 'veo-studio' ? 'VEO Studio API key' : 'Auth header value'}</span><span className="settings-provider__field"><input type={revealedKeys['custom-video-auth'] ? 'text' : 'password'} value={customVideo.authValue || ''} placeholder={customVideo.protocol === 'veo-studio' ? 'veo_…' : 'Bearer …'} autoComplete="off" spellCheck={false} onChange={(event) => setCustomVideo((current) => ({ ...current, authValue: event.target.value }))} /><button type="button" className="settings-provider__eye" onClick={(event) => { event.preventDefault(); toggleRevealed('custom-video-auth'); }} aria-label={revealedKeys['custom-video-auth'] ? 'Hide the video key' : 'Show the video key'} aria-pressed={Boolean(revealedKeys['custom-video-auth'])} title={revealedKeys['custom-video-auth'] ? 'Hide key' : 'Show key'} data-automation-id="settings.key.custom-video-auth.reveal">{revealedKeys['custom-video-auth'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</button></span></label>
                                            <label className="pk-field"><span>Polling interval (seconds)</span><input type="number" min="0" step="0.5" value={customVideo.pollIntervalMs === undefined ? '' : customVideo.pollIntervalMs / 1000} placeholder="3" onChange={(event) => setCustomVideo((current) => ({ ...current, pollIntervalMs: event.target.value === '' ? undefined : Number(event.target.value) * 1000 }))} /></label>
                                            <label className="pk-field"><span>Maximum status checks</span><input type="number" min="1" step="1" value={customVideo.maxPolls ?? ''} placeholder="120" onChange={(event) => setCustomVideo((current) => ({ ...current, maxPolls: event.target.value === '' ? undefined : Number(event.target.value) }))} /></label>
                                            <label className="pk-field"><span>Request timeout (seconds, 30 to 3600)</span><input type="number" min="30" max="3600" step="10" value={customVideo.requestTimeoutSec ?? ''} placeholder="300" onChange={(event) => setCustomVideo((current) => ({ ...current, requestTimeoutSec: event.target.value === '' ? undefined : Number(event.target.value) }))} /></label>
                                        </details>
                                        <span className="pk-hint" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>Defaults apply where supported. Saved project choices and manual picks take priority. A provider must support the task; connecting a key alone does not add a model.</span>
                                        </section>
                                    </div>
                                </div>
                                <h4 className="settings-group__title settings-group__title--page">API keys and sign-ins <span className="pk-chip">{connectedCount} of {providerTotal} connected</span></h4>
                                <div className="settings__providers">
                                    <div className={`settings-provider ${mjStatus.connected ? 'settings-provider--on' : ''}`}>
                                        <div className="settings-provider__head">
                                            <div className="settings-provider__name">
                                                <span className={`settings-provider__dot ${mjStatus.connected ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                                                <strong>Midjourney · Jeff</strong>
                                                <span className={`pk-chip ${mjStatus.connected ? 'pk-chip--ok' : ''}`}>{!mjStatus.available ? 'desktop app only' : mjStatus.connected ? 'signed in' : 'not signed in'}</span>
                                                {mjStatus.busy && <span className="pk-chip pk-chip--accent">{mjStatus.running ? `${mjStatus.running} rendering` : 'working'}{mjStatus.waiting ? ` · ${mjStatus.waiting} waiting` : ''}</span>}
                                            </div>
                                            <span className="pk-actions">
                                                {mjStatus.available && mjStatus.connected && (
                                                    <button type="button" className="edit-text-btn" onClick={async () => setMjWindowOpen((await toggleMidjourneyWindow(!mjWindowOpen)).visible)}>{mjWindowOpen ? 'Hide window' : 'Show window'}</button>
                                                )}
                                                {mjStatus.available && (mjStatus.connected ? (
                                                    <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={handleMidjourneyDisconnect} disabled={mjBusy !== null}>{mjBusy === 'disconnect' ? 'Signing out…' : 'Sign out'}</button>
                                                ) : (
                                                    <button type="button" className="edit-text-btn edit-text-btn--primary" onClick={handleMidjourneyConnect} disabled={mjBusy !== null}>{mjBusy === 'connect' ? 'Waiting for sign-in…' : 'Sign in'}</button>
                                                ))}
                                            </span>
                                        </div>
                                        <p className="pk-hint">
                                            No API key — Jeff is a background browser that uses your own Midjourney account. Sign in once (Google or Discord) in the window that opens; after that Concept and Storyboard can pick “Midjourney · Jeff” as the image model and everything runs unattended. Automation is against Midjourney’s terms; use at your own risk.
                                        </p>
                                        {mjStatus.error && <p className="pk-hint" style={{ color: 'var(--app-danger)' }}>{mjStatus.error}</p>}
                                        {mjStatus.available && (
                                            <div className="pk-field settings-provider__extra">
                                                <span>Parallel jobs</span>
                                                <div className="pk-seg settings-seg" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
                                                    {[1, 2, 3, 4, 5, 6].map((count) => (
                                                        <button key={count} type="button" aria-pressed={mjConcurrency === count} onClick={() => setMjConcurrency(setMidjourneyConcurrency(count))}>{count}</button>
                                                    ))}
                                                </div>
                                                <span className="pk-hint" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>How many jobs Jeff keeps rendering at once. Basic and Standard plans allow 3 fast jobs, Pro 12; more than your plan allows just queues at Midjourney.</span>
                                            </div>
                                        )}
                                    </div>
                                    {visibleProviders.map(renderProvider)}
                                </div>
                                {hiddenCount > 0 && (
                                    <button type="button" className="edit-text-btn edit-text-btn--outline self-start" onClick={() => setShowAllProviders(true)}>Show {hiddenCount} more provider{hiddenCount === 1 ? '' : 's'}</button>
                                )}
                                {showAllProviders && hiddenCount === 0 && providers.some((row) => !row.essential && !row.value.trim()) && (
                                    <button type="button" className="edit-text-btn self-start" onClick={() => setShowAllProviders(false)}>Show fewer</button>
                                )}
                            </div>
                        )}

                        {section === 'agents' && (
                            <div className="pk-stack">
                                <div className="settings__head settings__head--row">
                                    <div>
                                        <h3>Local agents</h3>
                                        <p className="pk-hint">Claude Code and Codex run as agents inside the editor, signed in with their own CLI login — no API key, no token copied. They get the editor's tools and can operate the timeline, the project hub and generation for you.</p>
                                    </div>
                                    <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={refreshLocalAgents}>Refresh</button>
                                </div>
                                {!isLocalAgentsAvailable() && <div className="pk-alert pk-alert--info">Local agents are available in the desktop app only.</div>}
                                <label className="pk-stack">Pipeline text provider
                                    <select
                                        aria-label="Pipeline text provider"
                                        className="app-select"
                                        value={pipelineTextSelection.providerId}
                                        onChange={event => {
                                            const next = setPipelineTextSelection({ providerId: event.target.value as PipelineTextSelection['providerId'] });
                                            setPipelineTextSelectionState(next);
                                        }}
                                    >
                                        {PIPELINE_TEXT_PROVIDERS.map(provider => (
                                            <option key={provider.id} value={provider.id} disabled={(provider.id === 'codex-agent' && !localAgents.some(agent => agent.id === 'codex' && agent.installed)) || (provider.id === 'gemini-cli-agent' && !localAgents.some(agent => agent.id === 'gemini-cli' && agent.installed)) || (provider.id === 'claude-code-agent' && !localAgents.some(agent => agent.id === 'claude-code' && agent.installed))}>
                                                {provider.label} · {provider.connectionType}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="model-capability-status">{describePipelineTextSelection(pipelineTextSelection)}</span>
                                    <span className="pk-hint">{PIPELINE_TEXT_PROVIDERS.find(provider => provider.id === pipelineTextSelection.providerId)?.billingNote}</span>
                                    {!getPipelineTextAvailability(pipelineTextSelection).available && <span className="pk-alert pk-alert--info">{getPipelineTextAvailability(pipelineTextSelection).reason}</span>}
                                    {pipelineTextSelection.providerId === 'codex-agent' && localAgents.some(agent => agent.id === 'codex' && agent.installed && agent.login !== 'signed-in') && (
                                        <span className="pk-alert pk-alert--warn" role="alert">Codex is not signed in on this computer, so text steps that use it (shot lists, prompts, continuity checks) will fail. Press Sign in on the Codex row below, or choose another text provider.</span>
                                    )}
                                    {pipelineTextSelection.providerId === 'gemini-cli-agent' && localAgents.some(agent => agent.id === 'gemini-cli' && agent.installed && agent.login !== 'signed-in' && agent.login !== 'likely') && (
                                        <span className="pk-alert pk-alert--warn" role="alert">No Gemini API key or Vertex setting was found for Gemini CLI. Text steps that use it fail until you sign in in a terminal (run gemini once) or set GEMINI_API_KEY. Google One and free personal accounts moved to Antigravity CLI on 2026-06-18, so use an API key if you have no organisation login.</span>
                                    )}
                                    <span className="pk-hint">Applies immediately to eligible text-only pipeline actions. Images, audio, video, embeddings and tool-running Assistant sessions retain their own providers. The Studio never silently changes connection or billing mode.</span>
                                </label>
                                <label className="pk-stack">Picture checks
                                    <select
                                        aria-label="Picture checks provider"
                                        className="app-select"
                                        value={pictureCheckProvider}
                                        onChange={event => setPictureCheckProviderState(setPictureCheckProvider(event.target.value as PictureCheckProvider))}
                                    >
                                        {PICTURE_CHECK_PROVIDERS.map(provider => (
                                            <option key={provider.id} value={provider.id} disabled={provider.id === 'claude-code' && !localAgents.some(agent => agent.id === 'claude-code' && agent.installed)}>
                                                {provider.label}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="pk-hint">{PICTURE_CHECK_PROVIDERS.find(provider => provider.id === pictureCheckProvider)?.note}</span>
                                    {pictureCheckProvider === 'claude-code' && localAgents.some(agent => agent.id === 'claude-code' && agent.installed && agent.login !== 'signed-in' && agent.login !== 'likely') && (
                                        <span className="pk-alert pk-alert--warn" role="alert">Claude Code is not signed in on this computer, so picture checks that use it will fail. Run claude in a terminal once and sign in, or choose Gemini.</span>
                                    )}
                                    <span className="pk-hint">Applies to Check frames, the continuity review, the photoreal check, burst analysis and the picture questions in QA and the Assistant. There is no automatic fallback: if the chosen one fails, the check says so. Gemini stays the default.</span>
                                </label>
                                <div className="settings__providers">
                                    {localAgents.map((agent) => (
                                        <div key={agent.id} className={`settings-provider ${agent.installed ? 'settings-provider--on' : ''}`}>
                                            <div className="settings-provider__head">
                                                <div className="settings-provider__name">
                                                    <span className={`settings-provider__dot ${agent.installed ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                                                    <strong>{agent.label}</strong>
                                                    <span className={`pk-chip ${agent.installed ? 'pk-chip--ok' : 'pk-chip--warn'}`}>{agent.installed ? (agent.version || 'installed') : 'not installed'}</span>
                                                    {agent.installed && <span className="pk-chip">{agent.login === 'signed-in' ? 'signed in' : agent.login === 'likely' ? (agent.id === 'gemini-cli' ? 'key found' : 'login found') : agent.id === 'codex' ? 'not signed in' : 'sign-in unknown'}</span>}
                                                    {agent.running && <span className="pk-chip pk-chip--accent">running</span>}
                                                    {agent.installed && !agent.adapterAvailable && <span className="pk-chip pk-chip--warn">adapter missing</span>}
                                                </div>
                                                <span className="pk-actions">
                                                    {agent.installed && <button type="button" className="edit-text-btn edit-text-btn--outline" title="Opens a terminal window where you sign in with your own account" onClick={() => { void openLocalAgentLogin(agent.id); }}>{agent.login === 'unknown' ? 'Sign in' : 'Sign in again'}</button>}
                                                    {agent.running && <button type="button" className="edit-text-btn" onClick={() => { void stopLocalAgent(agent.id)?.then(refreshLocalAgents); }}>Stop</button>}
                                                </span>
                                            </div>
                                            <p className="pk-hint">{agent.installed ? `${agent.binary}` : agent.loginHint}</p>
                                            {agent.installed && agent.login !== 'signed-in' && <p className="pk-hint">{agent.loginHint}</p>}
                                        </div>
                                    ))}
                                </div>
                                <p className="pk-hint">Pick the agent at the top of the Assistant panel. The editor's tools are offered to it as an MCP server; anything else the agent wants to do (edit files, run commands) asks you first.</p>
                            </div>
                        )}

                        {section === 'connect' && <StudioConnectPanel />}

                        {section === 'cloud' && (
                            <div className="pk-stack">
                                <div className="settings__head">
                                    <h3>Cloud storage</h3>
                                    <p className="pk-hint">Paste an OAuth client ID, save, then connect. Files stay in your own account.</p>
                                </div>
                                <div className="settings__providers">
                                    {renderCloud('dropbox', 'Dropbox', dropboxClientId, setDropboxClientId, dropboxSaved, setDropboxSaved, dropboxConnected)}
                                    {renderCloud('google-drive', 'Google Drive', googleDriveClientId, setGoogleDriveClientId, googleDriveSaved, setGoogleDriveSaved, googleDriveConnected)}
                                </div>
                                {cloudError && <div className="pk-alert pk-alert--danger">{cloudError}</div>}
                            </div>
                        )}

                        {section === 'shortcuts' && (
                            <div className="pk-stack">
                                <div className="settings__head settings__head--row">
                                    <div>
                                        <h3>Keyboard shortcuts</h3>
                                        <p className="pk-hint">Format: mod+shift+p, ctrl+k, cmd+1. Leave a field empty to disable it.</p>
                                    </div>
                                    <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={handleResetShortcuts}>Reset to defaults</button>
                                </div>
                                <div className="pk-list">
                                    {SHORTCUT_DEFINITIONS.map((shortcut) => (
                                        <label key={shortcut.id} className="pk-row settings__shortcut">
                                            <span className="pk-row__body">
                                                <span className="pk-row__title">{shortcut.label}</span>
                                                <span className="pk-row__meta">{shortcut.description}</span>
                                            </span>
                                            <input className="pk-mono" value={shortcutValues[shortcut.id] || ''} onChange={(e) => handleShortcutChange(shortcut.id, e.target.value)} placeholder="disabled" aria-label={`${shortcut.label} shortcut`} spellCheck={false} />
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}

                        {section === 'startup' && (
                            <div className="pk-stack">
                                <div className="settings__head">
                                    <h3>Startup &amp; assistant</h3>
                                    <p className="pk-hint">What you see first, and how much the assistant does on its own.</p>
                                </div>
                                <div className="pk-card">
                                    <label className="pk-field">
                                        <span>Open on launch</span>
                                        <select value={startupValues.startupWorkspace} onChange={(e) => updateStartupPreferences({ startupWorkspace: e.target.value as Workspace })}>
                                            <option value="PROJECT">Project Hub</option>
                                            <option value="IMAGE_GEN">Images</option>
                                            <option value="VIDEO_GEN">Video</option>
                                            <option value="MOODBOARD">Moodboard</option>
                                            <option value="EDIT">Edit timeline</option>
                                        </select>
                                    </label>
                                    <label className="pk-switch">
                                        <span><span className="pk-card__title" style={{ display: 'block' }}>Open the assistant automatically</span><span className="pk-hint">Shows the assistant panel when the app starts.</span></span>
                                        <input type="checkbox" checked={startupValues.autoOpenAssistant} onChange={(e) => updateStartupPreferences({ autoOpenAssistant: e.target.checked })} />
                                    </label>
                                </div>
                                <div className="pk-card">
                                    <div className="pk-field">
                                        <span>Studio agent</span>
                                        <div className="pk-seg" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                            <button type="button" aria-pressed={startupValues.studioAgentMode === 'agent'} onClick={() => updateStartupPreferences({ studioAgentMode: 'agent' })}>Agent mode</button>
                                            <button type="button" aria-pressed={startupValues.studioAgentMode === 'manual'} onClick={() => updateStartupPreferences({ studioAgentMode: 'manual' })}>Manual only</button>
                                        </div>
                                    </div>
                                    <div className="pk-field">
                                        <span>Ask before acting</span>
                                        <div className="pk-seg" style={{ gridTemplateColumns: '1fr 1fr' }}>
                                            <button type="button" aria-pressed={startupValues.studioAgentApprovalMode === 'important_only'} onClick={() => updateStartupPreferences({ studioAgentApprovalMode: 'important_only' })}>Important decisions</button>
                                            <button type="button" aria-pressed={startupValues.studioAgentApprovalMode === 'every_action'} onClick={() => updateStartupPreferences({ studioAgentApprovalMode: 'every_action' })}>Every action</button>
                                        </div>
                                    </div>
                                </div>
                                <div className="pk-card pk-card--quiet">
                                    <div className="pk-card__head">
                                        <span><span className="pk-card__title" style={{ display: 'block' }}>Welcome walkthrough</span><span className="pk-hint">Replay the first-run tour any time.</span></span>
                                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onRestartOnboarding?.()}>Start again</button>
                                    </div>
                                </div>
                                <SplashSettingsSection />
                            </div>
                        )}

                        {section === 'autosave' && (
                            <div className="pk-stack">
                                <div className="settings__head">
                                    <h3>Autosave</h3>
                                    <p className="pk-hint">Saves the project folder in the background after you stop editing.</p>
                                </div>
                                <div className="pk-card">
                                    <label className="pk-switch">
                                        <span><span className="pk-card__title" style={{ display: 'block' }}>Autosave</span><span className="pk-hint">Write changes to the project folder automatically.</span></span>
                                        <input type="checkbox" checked={autosaveValues.enabled} onChange={(e) => updateAutosaveSettings({ enabled: e.target.checked })} />
                                    </label>
                                    <label className="pk-switch">
                                        <span><span className="pk-card__title" style={{ display: 'block' }}>Offer recovery after a crash</span><span className="pk-hint">Restores the last autosave after an unclean shutdown.</span></span>
                                        <input type="checkbox" checked={autosaveValues.recoverOnCrash} onChange={(e) => updateAutosaveSettings({ recoverOnCrash: e.target.checked })} />
                                    </label>
                                </div>
                                <div className="pk-card">
                                    <label className="pk-inline">Wait after the last edit
                                        <input type="number" min={3} max={180} value={Math.round(autosaveValues.debounceMs / 1000)} onChange={(e) => { const seconds = Math.max(3, Math.min(180, Number(e.target.value) || 20)); updateAutosaveSettings({ debounceMs: seconds * 1000 }); }} disabled={!autosaveValues.enabled} />s
                                    </label>
                                    <label className="pk-inline">At most one save every
                                        <input type="number" min={15} max={900} value={Math.round(autosaveValues.minIntervalMs / 1000)} onChange={(e) => { const seconds = Math.max(15, Math.min(900, Number(e.target.value) || 60)); updateAutosaveSettings({ minIntervalMs: seconds * 1000 }); }} disabled={!autosaveValues.enabled} />s
                                    </label>
                                </div>
                            </div>
                        )}
                    </div>

                    <footer className="settings__footer">
                        {error ? <span className="settings__error">{error}</span> : <span className="pk-hint">{connectedCount} provider{connectedCount === 1 ? '' : 's'} connected</span>}
                        <button type="button" onClick={handleSaveKey} className="app-button app-primary">
                            {onClose ? 'Save' : 'Save & start'}
                        </button>
                    </footer>
                </div>
            </div>
        </div>
    );
};

export default ApiKeyModal;
