import React, { useState, useEffect } from 'react';

export const NewProjectModal: React.FC<{
    isOpen: boolean;
    isCreating: boolean;
    error?: string | null;
    onCreate: (name: string) => Promise<void> | void;
    onClose: () => void;
}> = ({ isOpen, isCreating, error, onCreate, onClose }) => {
    const [name, setName] = useState('');
    useEffect(() => {
        if (isOpen) setName('');
    }, [isOpen]);
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6" onClick={isCreating ? undefined : onClose}>
            <div className="bg-panel border border-line-strong rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="p-4 border-b border-line flex items-center justify-between">
                    <div>
                        <div className="text-sm font-bold text-fg">New Project</div>
                        <div className="text-xs text-fg-muted">Name it, then choose where to save it.</div>
                    </div>
                    <button onClick={onClose} disabled={isCreating} className="text-fg-muted hover:text-fg text-xl font-bold disabled:opacity-40">&times;</button>
                </div>
                <div className="p-4 space-y-4">
                    <div className="space-y-1.5">
                        <label htmlFor="new-project-name" className="text-xs font-semibold text-fg-muted">Project name</label>
                        <input
                            id="new-project-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Untitled Project"
                            autoFocus
                            disabled={isCreating}
                            className="w-full bg-card border border-line rounded-lg p-2 text-sm text-fg disabled:opacity-60"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !isCreating) onCreate(name);
                            }}
                        />
                    </div>
                    <p className="text-xs text-fg-subtle">You'll be asked to pick or create a folder to save it in.</p>
                    {error && <div className="text-xs text-warn">{error}</div>}
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} disabled={isCreating} className="app-button app-tertiary text-sm disabled:opacity-60">Cancel</button>
                        <button
                            type="button"
                            onClick={() => onCreate(name)}
                            disabled={isCreating}
                            className="app-button app-primary text-sm disabled:opacity-60"
                        >
                            {isCreating ? 'Creating…' : 'Choose Folder & Create'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
