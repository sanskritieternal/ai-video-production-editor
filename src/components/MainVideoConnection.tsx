import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { isCustomVideoAdapterReady, pingCustomVideoAdapter, type CustomVideoAdapterConfig } from '../services/customVideoAdapter';
import { createVeoStudioConfig } from '../services/veoStudioVideo';

type Props = {
    config: CustomVideoAdapterConfig;
    setConfig: React.Dispatch<React.SetStateAction<CustomVideoAdapterConfig>>;
    durationInput: string;
    setDurationInput: (value: string) => void;
    /** Saves this connection. Returns why it could not, or null. */
    onSave: () => string | null;
};

/**
 * The saved self-hosted video / VEO Studio connection. It keeps its own storage (`custom_video_adapter_v1`), which
 * Project Hub, Node Space, Make Video, the Bulk queue and VEO Studio images read, so nothing saved before moves.
 */
export const MainVideoConnection: React.FC<Props> = ({ config: customVideo, setConfig: setCustomVideo, durationInput: customVideoDurationInput, setDurationInput: setCustomVideoDurationInput, onSave }) => {
    const [customVideoPing, setCustomVideoPing] = useState<{ status: 'idle' | 'testing' | 'ok' | 'error'; message?: string }>({ status: 'idle' });
    const [revealed, setRevealed] = useState(false);
    const [saved, setSaved] = useState<{ ok: boolean; message: string } | null>(null);
    const ready = isCustomVideoAdapterReady();
    const veo = customVideo.protocol === 'veo-studio';

    return (
        <div className={`settings-provider ${ready ? 'settings-provider--on' : ''}`} data-testid="main-video-connection">
            <div className="settings-provider__head">
                <div className="settings-provider__name">
                    <span className={`settings-provider__dot ${ready ? 'settings-provider__dot--on' : ''}`} aria-hidden="true" />
                    <strong>Main video connection</strong>
                    <span className="pk-chip">Video</span>
                    <span className="pk-chip">{veo ? 'VEO Studio' : 'Custom JSON'}</span>
                    <span className={`pk-chip ${ready ? 'pk-chip--ok' : ''}`}>{ready ? 'set up' : 'not set up'}</span>
                </div>
            </div>
            <p className="pk-hint">The self-hosted video server or VEO Studio used by Project Hub, Node Space, Make Video and the Bulk queue.{customVideo.baseUrl.trim() ? ` ${customVideo.baseUrl.trim()}` : ''}</p>
            <details className="settings-endpoint-details">
                <summary>Set up or change this connection</summary>
                <div className="pk-stack">
                                        <label className="pk-field"><span>Request format</span><select value={customVideo.protocol || 'json'} onChange={(event) => {
                                            if (event.target.value === 'veo-studio') {
                                                setCustomVideo({ ...createVeoStudioConfig(), authValue: customVideo.authValue });
                                                setCustomVideoDurationInput('4, 6, 8');
                                            } else setCustomVideo((current) => ({ ...current, protocol: 'json' }));
                                        }}><option value="json">Custom JSON API</option><option value="veo-studio">VEO Studio</option></select></label>
                                        {customVideo.protocol === 'veo-studio' && <span className="pk-hint">Run VEO Studio's API Engine on this computer. Copy its base URL including /v1 and enter its API key below. Video supports 4, 6 or 8 seconds and 16:9 or 9:16. Downloads require the desktop app. For images, choose VEO Studio Nano Banana Pro in Concept, Storyboard or Marketing; it uses this same connection.</span>}
                                        {customVideo.protocol !== 'veo-studio' && <span className="pk-hint">Configure this from your API documentation. Requests stay on the configured loopback server. Supported placeholders: {'{{prompt}}'}, {'{{model}}'}, {'{{durationSeconds}}'}, {'{{aspectRatio}}'}, {'{{imageBase64}}'}, {'{{imageMimeType}}'}, and {'{{jobId}}'} in the status path.</span>}
                                        <label className="pk-field"><span>Base URL</span><input value={customVideo.baseUrl} placeholder="http://127.0.0.1:8000" onChange={(event) => { setCustomVideo((current) => ({ ...current, baseUrl: event.target.value })); setCustomVideoPing({ status: 'idle' }); }} /></label>
                                        <div className="settings-provider__test">
                                            <button
                                                type="button"
                                                className="edit-text-btn edit-text-btn--outline"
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
                                        <label className="pk-field"><span>{customVideo.protocol === 'veo-studio' ? 'VEO Studio API key' : 'Auth header value'}</span><span className="settings-provider__field"><input type={revealed ? 'text' : 'password'} value={customVideo.authValue || ''} placeholder={customVideo.protocol === 'veo-studio' ? 'veo_…' : 'Bearer …'} autoComplete="off" spellCheck={false} onChange={(event) => setCustomVideo((current) => ({ ...current, authValue: event.target.value }))} /><button type="button" className="settings-provider__eye" onClick={(event) => { event.preventDefault(); setRevealed((value) => !value); }} aria-label={revealed ? 'Hide the video key' : 'Show the video key'} aria-pressed={Boolean(revealed)} title={revealed ? 'Hide key' : 'Show key'} data-automation-id="settings.key.custom-video-auth.reveal">{revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</button></span></label>
                                        <label className="pk-field"><span>Polling interval (seconds)</span><input type="number" min="0" step="0.5" value={customVideo.pollIntervalMs === undefined ? '' : customVideo.pollIntervalMs / 1000} placeholder="3" onChange={(event) => setCustomVideo((current) => ({ ...current, pollIntervalMs: event.target.value === '' ? undefined : Number(event.target.value) * 1000 }))} /></label>
                                        <label className="pk-field"><span>Maximum status checks</span><input type="number" min="1" step="1" value={customVideo.maxPolls ?? ''} placeholder="120" onChange={(event) => setCustomVideo((current) => ({ ...current, maxPolls: event.target.value === '' ? undefined : Number(event.target.value) }))} /></label>
                                        <label className="pk-field"><span>Request timeout (seconds, 30 to 3600)</span><input type="number" min="30" max="3600" step="10" value={customVideo.requestTimeoutSec ?? ''} placeholder="300" onChange={(event) => setCustomVideo((current) => ({ ...current, requestTimeoutSec: event.target.value === '' ? undefined : Number(event.target.value) }))} /></label>
                    <div className="settings-provider__test">
                        <button type="button" className="edit-text-btn edit-text-btn--primary" onClick={() => { const problem = onSave(); setSaved(problem ? { ok: false, message: problem } : { ok: true, message: 'Connection saved.' }); }}>Save connection</button>
                        {saved && <span className={`settings-provider__test-result settings-provider__test-result--${saved.ok ? 'works' : 'rejected'}`} role="status">{saved.message}</span>}
                    </div>
                </div>
            </details>
        </div>
    );
};

export default MainVideoConnection;
