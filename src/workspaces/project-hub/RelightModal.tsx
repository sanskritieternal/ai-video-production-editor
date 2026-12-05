import type React from 'react';
import { RELIGHT_DIRECTIONS, RELIGHT_PRESETS, buildRelightPrompt, type RelightSettings } from '../../utils/relight';
import type { RelightModel } from './types';

export const DEFAULT_RELIGHT_SETTINGS: RelightSettings = {
    presetId: RELIGHT_PRESETS[0]?.id || 'neutral',
    directionId: RELIGHT_DIRECTIONS[0]?.id || 'front',
    intensity: 0.7,
    softness: 0.6,
    color: '#ffffff',
    environment: '',
    notes: '',
};

export const RelightModal: React.FC<{
    isOpen: boolean;
    imageUrl: string;
    title: string;
    model: RelightModel;
    presetId: string;
    directionId: string;
    intensity: number;
    softness: number;
    color: string;
    environment: string;
    notes: string;
    status?: string | null;
    isRunning?: boolean;
    onModelChange: (value: RelightModel) => void;
    onPresetChange: (value: string) => void;
    onDirectionChange: (value: string) => void;
    onIntensityChange: (value: number) => void;
    onSoftnessChange: (value: number) => void;
    onColorChange: (value: string) => void;
    onEnvironmentChange: (value: string) => void;
    onNotesChange: (value: string) => void;
    onClose: () => void;
    onApply: () => void;
    onViewFull: (url: string, title?: string) => void;
}> = ({
    isOpen,
    imageUrl,
    title,
    model,
    presetId,
    directionId,
    intensity,
    softness,
    color,
    environment,
    notes,
    status,
    isRunning,
    onModelChange,
    onPresetChange,
    onDirectionChange,
    onIntensityChange,
    onSoftnessChange,
    onColorChange,
    onEnvironmentChange,
    onNotesChange,
    onClose,
    onApply,
    onViewFull,
}) => {
        if (!isOpen) return null;
        const promptPreview = buildRelightPrompt({
            presetId,
            directionId,
            intensity,
            softness,
            color,
            environment,
            notes,
        });
        return (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6">
                <div className="relight-workspace bg-panel border border-line rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-line flex items-center justify-between">
                        <div>
                            <div className="text-lg font-bold text-fg">{title}</div>
                            <div className="text-xs text-fg-muted">Relight the scene while preserving composition.</div>
                        </div>
                        <button onClick={onClose} className="text-fg-muted hover:text-fg text-xl font-bold">&times;</button>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-4 p-5 overflow-y-auto">
                        <div className="space-y-3">
                            <div className="text-[10px] uppercase tracking-wide text-fg-subtle">Source Image</div>
                            <div className="aspect-video bg-black/60 rounded-lg overflow-hidden">
                                <img src={imageUrl} alt="Relight source" className="w-full h-full object-cover" />
                            </div>
                            <button
                                onClick={() => onViewFull(imageUrl, title)}
                                className="w-full text-xs font-semibold bg-card hover:bg-raised text-fg py-2 rounded-lg"
                            >
                                Full View
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Model</label>
                                    <select
                                        value={model}
                                        onChange={(event) => onModelChange(event.target.value as RelightModel)}
                                        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                    >
                                        <option value="veo-studio">VEO Studio Nano Banana Pro</option>
                                        <option value="gemini">Gemini 3 Pro</option>
                                        <option value="replicate">Replicate (Qwen Edit)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Preset</label>
                                    <select
                                        value={presetId}
                                        onChange={(event) => onPresetChange(event.target.value)}
                                        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                    >
                                        {RELIGHT_PRESETS.map((preset) => (
                                            <option key={preset.id} value={preset.id}>{preset.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Direction</label>
                                    <select
                                        value={directionId}
                                        onChange={(event) => onDirectionChange(event.target.value)}
                                        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                    >
                                        {RELIGHT_DIRECTIONS.map((direction) => (
                                            <option key={direction.id} value={direction.id}>{direction.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Light Color</label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            value={color}
                                            onChange={(event) => onColorChange(event.target.value)}
                                            className="h-9 w-12 rounded border border-line bg-panel"
                                        />
                                        <input
                                            value={color}
                                            onChange={(event) => onColorChange(event.target.value)}
                                            className="flex-1 bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Intensity</label>
                                    <div className="flex items-center gap-2 text-[10px] text-fg-muted">
                                        <input
                                            type="range"
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={intensity}
                                            onChange={(event) => onIntensityChange(Number(event.target.value))}
                                            className="flex-1"
                                        />
                                        <span className="text-fg-muted">{intensity.toFixed(2)}</span>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Softness</label>
                                    <div className="flex items-center gap-2 text-[10px] text-fg-muted">
                                        <input
                                            type="range"
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={softness}
                                            onChange={(event) => onSoftnessChange(Number(event.target.value))}
                                            className="flex-1"
                                        />
                                        <span className="text-fg-muted">{softness.toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Environment</label>
                                    <input
                                        value={environment}
                                        onChange={(event) => onEnvironmentChange(event.target.value)}
                                        placeholder="e.g., rainy alley, studio haze"
                                        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] uppercase tracking-wide text-fg-subtle">Notes</label>
                                    <input
                                        value={notes}
                                        onChange={(event) => onNotesChange(event.target.value)}
                                        placeholder="e.g., keep skin tones natural"
                                        className="w-full bg-panel text-fg text-xs p-2 rounded border border-line focus:border-accent"
                                    />
                                </div>
                            </div>
                            <div className="text-[10px] text-fg-subtle">
                                {promptPreview.slice(0, 160)}{promptPreview.length > 160 ? '...' : ''}
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <button
                                    onClick={onApply}
                                    disabled={isRunning}
                                    className="bg-action hover:brightness-110 disabled:bg-raised text-white font-bold py-2 px-6 rounded-lg text-sm"
                                >
                                    {isRunning ? 'Relighting...' : 'Relight Image'}
                                </button>
                                {status && <span className="text-xs text-fg-muted">{status}</span>}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    };
