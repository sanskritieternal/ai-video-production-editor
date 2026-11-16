import React, { useEffect, useMemo, useState } from 'react';
import { RecentProject } from '../types';
import { statProjectSummary } from '../services/projectService';
import { FolderIcon, AddIcon, SearchIcon, TrashIcon } from '../components/icons';

interface ProjectsTableViewProps {
    recentProjects: RecentProject[];
    currentProjectPath: string | null;
    onOpenRecentProject: (path: string) => void;
    onDeleteProject?: (path: string) => Promise<void>;
    onOpenProjectPicker: () => void;
    onNewProject: () => void;
}

type ProjectSummary = {
    shotsTotal: number;
    shotsFramed: number;
    shotsFilmed: number;
    referencesTotal: number;
    referencesWithImage: number;
    timelineClipsCount: number;
    savedAt: string | null;
};

type ProjectStatus = 'pending' | 'active' | 'paused' | 'completed';

const STATUS_META: Record<ProjectStatus, { label: string; color: string }> = {
    pending: { label: 'Pending', color: 'var(--app-muted)' },
    active: { label: 'Active', color: 'var(--app-accent)' },
    paused: { label: 'Paused', color: 'var(--app-warm)' },
    completed: { label: 'Completed', color: 'var(--app-success)' },
};

const PAUSED_AFTER_DAYS = 14;

// There's no stored "status" field for a project - this derives one from the
// same progress signals the Dashboard already shows, plus a last-touched
// heuristic for "paused" (nothing else distinguishes a deliberately stopped
// project from one just not opened in a while).
const deriveStatus = (summary: ProjectSummary | null, lastTouched: string): ProjectStatus => {
    if (!summary || summary.referencesTotal === 0 || summary.shotsTotal === 0) return 'pending';
    if (summary.shotsFilmed === summary.shotsTotal) return 'completed';
    const daysSince = (Date.now() - new Date(lastTouched).getTime()) / 86_400_000;
    return daysSince >= PAUSED_AFTER_DAYS ? 'paused' : 'active';
};

const timeAgo = (iso?: string | null): string => {
    if (!iso) return 'never';
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return 'never';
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

const cellStyle: React.CSSProperties = { color: 'var(--app-text)' };
const mutedStyle: React.CSSProperties = { color: 'var(--app-muted)' };

const ProjectsTableView: React.FC<ProjectsTableViewProps> = ({
    recentProjects,
    currentProjectPath,
    onOpenRecentProject,
    onDeleteProject,
    onOpenProjectPicker,
    onNewProject,
}) => {
    const [summaries, setSummaries] = useState<Record<string, ProjectSummary | null>>({});
    const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
    const [search, setSearch] = useState('');
    const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<string | null>(null);
    const [deleteError, setDeleteError] = useState<{ path: string; message: string } | null>(null);

    useEffect(() => {
        let cancelled = false;
        Promise.all(
            recentProjects.map(async (project) => {
                try {
                    const summary = await statProjectSummary(project.path);
                    return [project.path, summary] as const;
                } catch {
                    return [project.path, null] as const;
                }
            }),
        ).then((entries) => {
            if (cancelled) return;
            setSummaries(Object.fromEntries(entries));
        });
        return () => {
            cancelled = true;
        };
    }, [recentProjects]);

    const rows = useMemo(() => {
        return recentProjects.map((project) => {
            const summary = summaries[project.path] ?? null;
            const lastTouched = project.lastSavedAt || project.lastOpened;
            return { project, summary, status: deriveStatus(summary, lastTouched), lastTouched };
        });
    }, [recentProjects, summaries]);

    const counts = useMemo(() => {
        const base: Record<ProjectStatus, number> = { pending: 0, active: 0, paused: 0, completed: 0 };
        rows.forEach((row) => { base[row.status] += 1; });
        return base;
    }, [rows]);

    const filteredRows = useMemo(() => {
        const query = search.trim().toLowerCase();
        return rows.filter((row) => {
            if (statusFilter !== 'all' && row.status !== statusFilter) return false;
            if (!query) return true;
            const name = (row.project.name || basename(row.project.path)).toLowerCase();
            return name.includes(query) || row.project.path.toLowerCase().includes(query);
        });
    }, [rows, statusFilter, search]);

    const handleDeleteClick = async (path: string) => {
        if (!onDeleteProject) return;
        if (confirmingDelete !== path) {
            setConfirmingDelete(path);
            setDeleteError(null);
            return;
        }
        setDeleting(path);
        try {
            await onDeleteProject(path);
        } catch (error) {
            setDeleteError({ path, message: error instanceof Error ? error.message : 'Could not delete this project.' });
        } finally {
            setDeleting(null);
            setConfirmingDelete(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="phase-bar phase-bar__row">
                <div>
                    <h2 className="text-2xl font-semibold" style={cellStyle}>Projects</h2>
                    <p className="text-sm" style={mutedStyle}>Open a saved workspace or switch to a different project folder.</p>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={onNewProject} className="app-button app-secondary">
                        <AddIcon className="w-4 h-4" /> New Project
                    </button>
                    <button onClick={onOpenProjectPicker} className="app-button app-primary">
                        <FolderIcon className="w-4 h-4" /> Open Project Folder
                    </button>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'pending', 'active', 'paused', 'completed'] as const).map((key) => {
                        const active = statusFilter === key;
                        const label = key === 'all' ? 'All' : STATUS_META[key].label;
                        const count = key === 'all' ? rows.length : counts[key];
                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setStatusFilter(key)}
                                className="app-button text-xs"
                                style={active ? { background: 'var(--app-accent)', color: 'var(--app-bg)', borderColor: 'var(--app-accent)' } : undefined}
                            >
                                {label} <span style={active ? undefined : mutedStyle}>{count}</span>
                            </button>
                        );
                    })}
                </div>
                <div className="flex items-center gap-2 border rounded-lg px-2.5 py-1.5" style={{ borderColor: 'var(--app-border)' }}>
                    <span style={mutedStyle}><SearchIcon className="w-3.5 h-3.5" /></span>
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search projects"
                        className="bg-transparent text-sm outline-none"
                        style={cellStyle}
                    />
                </div>
            </div>

            {rows.length === 0 ? (
                <div className="app-panel flex flex-col items-center justify-center py-20 border-2 border-dashed" style={{ borderColor: 'var(--app-border)' }}>
                    <span className="mb-4" style={mutedStyle}><FolderIcon className="w-12 h-12" /></span>
                    <p className="text-sm" style={mutedStyle}>No recent projects yet. Save a project to see it here.</p>
                </div>
            ) : filteredRows.length === 0 ? (
                <p className="text-sm py-8 text-center" style={mutedStyle}>No projects match this filter.</p>
            ) : (
                <div className="overflow-x-auto border rounded-xl" style={{ borderColor: 'var(--app-border)' }}>
                    <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
                        <thead>
                            <tr className="text-left text-xs" style={mutedStyle}>
                                <th className="px-4 py-2.5 font-normal">Project</th>
                                <th className="px-4 py-2.5 font-normal">Status</th>
                                <th className="px-4 py-2.5 font-normal">Shots</th>
                                <th className="px-4 py-2.5 font-normal">Last saved</th>
                                <th className="px-4 py-2.5 font-normal">Folder</th>
                                <th className="px-4 py-2.5 font-normal text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRows.map(({ project, summary, status }) => {
                                const isCurrent = project.path === currentProjectPath;
                                return (
                                    <tr key={project.path} className="border-t" style={{ borderColor: 'var(--app-border)' }}>
                                        <td className="px-4 py-3">
                                            <div className="font-semibold truncate max-w-[220px]" style={cellStyle}>
                                                {project.name || basename(project.path)}
                                                {isCurrent && <span className="ml-2 text-[10px]" style={{ color: 'var(--app-accent)' }}>(current)</span>}
                                            </div>
                                            {(project.projectGroup || project.projectSubgroup) && (
                                                <div className="text-[10px] uppercase tracking-wide mt-0.5" style={{ color: 'var(--app-accent)' }}>
                                                    {project.projectGroup || 'Project'}{project.projectSubgroup ? ` · ${project.projectSubgroup}` : ''}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: STATUS_META[status].color }}>
                                                <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_META[status].color }} />
                                                {STATUS_META[status].label}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3" style={mutedStyle}>
                                            {summary ? `${summary.shotsFilmed} / ${summary.shotsTotal} filmed` : '—'}
                                        </td>
                                        <td className="px-4 py-3" style={mutedStyle}>{timeAgo(project.lastSavedAt || project.lastOpened)}</td>
                                        <td className="px-4 py-3 truncate max-w-[220px]" style={mutedStyle} title={project.path}>{project.path}</td>
                                        <td className="px-4 py-3">
                                            {deleteError?.path === project.path && (
                                                <div className="text-[11px] mb-1 text-right" style={{ color: 'var(--app-danger)' }}>{deleteError.message}</div>
                                            )}
                                            <div className="flex items-center justify-end gap-1.5">
                                                {confirmingDelete === project.path ? (
                                                    <>
                                                        <span className="text-[11px]" style={{ color: 'var(--app-danger)' }}>Delete?</span>
                                                        <button type="button" onClick={() => setConfirmingDelete(null)} className="app-button app-tertiary text-xs">Cancel</button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteClick(project.path)}
                                                            disabled={deleting === project.path}
                                                            className="app-button app-tertiary text-xs disabled:opacity-60"
                                                            style={{ color: 'var(--app-danger)' }}
                                                        >
                                                            {deleting === project.path ? 'Deleting…' : 'Confirm'}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        {onDeleteProject && !isCurrent && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteClick(project.path)}
                                                                className="app-icon-button"
                                                                aria-label={`Delete ${project.name || basename(project.path)}`}
                                                                title="Delete project"
                                                            >
                                                                <TrashIcon className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        <button type="button" onClick={() => onOpenRecentProject(project.path)} className="app-button app-secondary text-xs">
                                                            Open
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default ProjectsTableView;
