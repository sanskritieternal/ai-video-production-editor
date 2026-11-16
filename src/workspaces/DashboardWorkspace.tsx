import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { ReferenceItem, ShotPrompt, RecentProject, Workspace } from '../types';
import { calculateProjectProgress, ProjectProgressMetric } from '../services/projectProgress';
import { getExportState, subscribeExportState } from './export-pro/exportStore';
import { useTaskCenter } from '../hooks/useTaskCenter';
import { TaskRecord } from '../services/taskCenter';
import {
    FolderIcon,
    AddIcon,
    CheckCircleIcon,
    XIcon,
    VideoIcon,
    ImageIcon,
    MusicNoteIcon,
    BoxIcon,
    ClapperboardIcon,
} from '../components/icons';

interface DashboardWorkspaceProps {
    projectName: string;
    projectPath: string | null;
    currentPhase: string | null;
    shotPrompts: ShotPrompt[];
    references: ReferenceItem[];
    timelineClipCount: number;
    apiKeyReady: boolean;
    recentProjects: RecentProject[];
    onOpenRecentProject: (path: string) => void;
    onOpenProjectPicker: () => void;
    onNavigateToProjects: () => void;
    onOpenWorkspace: (workspace: Workspace) => void;
    onOpenSettings: () => void;
}

// A curated subset of the provider keys ApiKeyModal reads from localStorage -
// enough to give a useful at-a-glance health check without duplicating its
// full provider list here.
const PROVIDER_CHECKS: { key: string; label: string }[] = [
    { key: 'gemini_api_key', label: 'Gemini' },
    { key: 'replicate_api_key', label: 'Replicate' },
    { key: 'elevenlabs_api_key', label: 'ElevenLabs' },
    { key: 'fal_api_key', label: 'Fal' },
    { key: 'runway_api_key', label: 'Runway' },
];

const TASK_ICON: Record<string, React.FC<{ className?: string }>> = {
    image: ImageIcon,
    video: VideoIcon,
    audio: MusicNoteIcon,
    export: FolderIcon,
};

const timeAgo = (iso?: string | null): string | null => {
    if (!iso) return null;
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return null;
    const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
};

const basename = (path: string) => path.replace(/[/\\]+$/, '').split(/[/\\]/).pop() || path;

const formatPhase = (phase: string | null) => {
    if (!phase) return null;
    const words = phase.replace(/_/g, ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
};

const metricColor = (metric: ProjectProgressMetric) => {
    if (metric.state === 'complete') return 'bg-emerald-500';
    if (metric.state === 'blocked') return 'bg-red-500';
    if (metric.state === 'in-progress') return 'bg-sky-500';
    return 'bg-gray-700';
};

const useConnectedProviders = () => {
    const [connected, setConnected] = useState<Set<string>>(() => new Set());
    useEffect(() => {
        const check = () => {
            const next = new Set<string>();
            for (const provider of PROVIDER_CHECKS) {
                if (localStorage.getItem(provider.key)) next.add(provider.key);
            }
            setConnected(next);
        };
        check();
        window.addEventListener('storage', check);
        window.addEventListener('focus', check);
        return () => {
            window.removeEventListener('storage', check);
            window.removeEventListener('focus', check);
        };
    }, []);
    return connected;
};

const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
    projectName,
    projectPath,
    currentPhase,
    shotPrompts,
    references,
    timelineClipCount,
    apiKeyReady,
    recentProjects,
    onOpenRecentProject,
    onOpenProjectPicker,
    onNavigateToProjects,
    onOpenWorkspace,
    onOpenSettings,
}) => {
    const tasks = useTaskCenter();
    const exportState = useSyncExternalStore(subscribeExportState, getExportState, getExportState);
    const connectedProviders = useConnectedProviders();

    const progress = useMemo(() => calculateProjectProgress({
        hasProvider: apiKeyReady,
        referenceCount: references.filter((reference) => Boolean(reference.imageUrl)).length,
        shots: shotPrompts,
        timelineClipCount,
        deliveryJobs: exportState.queue,
    }), [apiKeyReady, references, shotPrompts, timelineClipCount, exportState.queue]);

    const shotsFilmed = shotPrompts.filter((shot) => Boolean(shot.videoUrl)).length;
    const activeJobs = tasks.filter((task: TaskRecord) => task.status === 'running' || task.status === 'queued');
    const recentTasks = useMemo(
        () => [...tasks].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6),
        [tasks],
    );
    const otherProjects = recentProjects.filter((project) => project.path !== projectPath).slice(0, 6);

    return (
        <div className="h-full overflow-y-auto custom-scrollbar p-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-white">Dashboard</h2>
                <div className="flex gap-2">
                    <button type="button" onClick={onOpenProjectPicker} className="app-button app-tertiary text-sm">
                        <FolderIcon className="w-4 h-4" />
                        Open project folder
                    </button>
                    <button type="button" onClick={onNavigateToProjects} className="app-button app-primary text-sm">
                        <AddIcon className="w-4 h-4" />
                        New project
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-4">
                    <div className="text-xs text-gray-500 mb-1">Recent projects</div>
                    <div className="text-2xl font-bold text-white">{recentProjects.length}</div>
                </div>
                <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-4">
                    <div className="text-xs text-gray-500 mb-1">Shots filmed</div>
                    <div className="text-2xl font-bold text-white">{shotsFilmed}<span className="text-sm text-gray-500 font-normal"> / {shotPrompts.length}</span></div>
                </div>
                <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-4">
                    <div className="text-xs text-gray-500 mb-1">Active jobs</div>
                    <div className="text-2xl font-bold text-white">{activeJobs.length}</div>
                </div>
                <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-4">
                    <div className="text-xs text-gray-500 mb-1">Providers connected</div>
                    <div className="text-2xl font-bold text-white">{connectedProviders.size}<span className="text-sm text-gray-500 font-normal"> / {PROVIDER_CHECKS.length}</span></div>
                </div>
            </div>

            <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-4 mb-6">
                <div className="text-xs text-gray-500 mb-2">Continue working on</div>
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <ClapperboardIcon className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            <div className="font-bold text-white truncate">{projectName}</div>
                        </div>
                        <div className="text-xs text-gray-500 mb-3">
                            {formatPhase(currentPhase) ? `${formatPhase(currentPhase)} · ` : ''}
                            {projectPath ? basename(projectPath) : 'Not saved to a folder yet'}
                        </div>
                        <div className="flex items-center gap-4">
                            {([['Setup', progress.setup], ['Production', progress.production], ['Delivery', progress.delivery]] as const).map(([label, metric]) => (
                                <div key={label} className="w-28">
                                    <div className="flex items-center justify-between text-[11px] text-gray-500 mb-1">
                                        <span>{label}</span>
                                        <span>{metric.percent === null ? '—' : `${metric.percent}%`}</span>
                                    </div>
                                    <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full ${metricColor(metric)}`} style={{ width: `${metric.percent ?? 0}%` }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <button type="button" onClick={() => onOpenWorkspace('PROJECT')} className="app-button app-primary text-sm flex-shrink-0">Resume</button>
                </div>
            </div>

            <div className="mb-6">
                <div className="text-xs text-gray-500 mb-2">Recent projects</div>
                {otherProjects.length === 0 ? (
                    <p className="text-sm text-gray-500">Projects you open appear here.</p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {otherProjects.map((project) => (
                            <div key={project.path} className="bg-gray-900/60 border border-gray-800 rounded-xl p-3">
                                <div className="font-bold text-sm text-white truncate mb-1">{project.name || basename(project.path)}</div>
                                <div className="text-xs text-gray-500 truncate mb-3" title={project.path}>{basename(project.path)}</div>
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] text-gray-600">{timeAgo(project.lastSavedAt || project.lastOpened) || 'Never opened'}</span>
                                    <button type="button" onClick={() => onOpenRecentProject(project.path)} className="app-button app-tertiary text-xs">Open</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <div className="text-xs text-gray-500 mb-2">Provider health</div>
                    <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-3">
                        <button type="button" onClick={onOpenSettings} className="w-full flex flex-col gap-2 text-left">
                            {PROVIDER_CHECKS.map((provider) => {
                                const ok = connectedProviders.has(provider.key);
                                return (
                                    <div key={provider.key} className="flex items-center justify-between text-sm">
                                        <span className="text-gray-300">{provider.label}</span>
                                        {ok ? (
                                            <span className="flex items-center gap-1 text-[11px] text-emerald-400"><CheckCircleIcon className="w-3.5 h-3.5" />Connected</span>
                                        ) : (
                                            <span className="flex items-center gap-1 text-[11px] text-gray-500"><XIcon className="w-3.5 h-3.5" />Not set</span>
                                        )}
                                    </div>
                                );
                            })}
                        </button>
                    </div>
                </div>
                <div>
                    <div className="text-xs text-gray-500 mb-2">Recent activity</div>
                    <div className="bg-gray-900/60 border border-gray-800 rounded-xl p-3">
                        {recentTasks.length === 0 ? (
                            <p className="text-sm text-gray-500">Generations and exports appear here.</p>
                        ) : (
                            <div className="flex flex-col gap-2.5">
                                {recentTasks.map((task) => {
                                    const Icon = TASK_ICON[task.kind] || BoxIcon;
                                    return (
                                        <div key={task.id} className="flex items-start gap-2 text-sm">
                                            <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${task.status === 'failed' ? 'text-red-400' : 'text-gray-500'}`} />
                                            <span className="text-gray-300 truncate">{task.label}</span>
                                            <span className="text-[11px] text-gray-600 flex-shrink-0 ml-auto">{timeAgo(new Date(task.updatedAt).toISOString())}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardWorkspace;
