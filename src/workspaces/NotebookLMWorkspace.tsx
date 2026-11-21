import React, { useState } from 'react';
import type { StoryBible } from '../types';
import ProjectResearchPanel from '../components/ProjectResearchPanel';
import KnowledgeGraphPanel from '../components/KnowledgeGraphPanel';
import NotebookLMPanel from '../components/NotebookLMPanel';
import { BrainCircuitIcon, SearchIcon, GridIcon } from '../components/icons';

type NotebookLMWorkspaceProps = {
    storyBible: StoryBible;
    setStoryBible: React.Dispatch<React.SetStateAction<StoryBible>>;
    onOpenMoodboard?: () => void;
    onOpenSettings?: () => void;
};

const NotebookLMWorkspace: React.FC<NotebookLMWorkspaceProps> = ({
    storyBible,
    setStoryBible,
    onOpenMoodboard,
    onOpenSettings,
}) => {
    const [tab, setTab] = useState<'internal' | 'graph' | 'notebooklm'>('internal');

    return (
        <div className="studio-workspace research-workspace w-full h-full bg-surface text-fg">
            <div className="border-b border-fg/10 px-4 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setTab('internal')}
                        className={`inline-flex items-center gap-2 rounded-t-xl border px-4 py-2 text-sm font-medium transition ${tab === 'internal'
                            ? 'border-accent/30 bg-accent/10 text-accent'
                            : 'border-fg/10 bg-fg/5 text-fg-muted hover:border-accent/20 hover:text-fg'
                            }`}
                    >
                        <SearchIcon className="h-4 w-4" />
                        Internal Research
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('graph')}
                        className={`inline-flex items-center gap-2 rounded-t-xl border px-4 py-2 text-sm font-medium transition ${tab === 'graph'
                            ? 'border-accent/30 bg-accent/10 text-accent'
                            : 'border-fg/10 bg-fg/5 text-fg-muted hover:border-accent/20 hover:text-fg'
                            }`}
                    >
                        <GridIcon className="h-4 w-4" />
                        Knowledge Graph
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('notebooklm')}
                        className={`inline-flex items-center gap-2 rounded-t-xl border px-4 py-2 text-sm font-medium transition ${tab === 'notebooklm'
                            ? 'border-accent/30 bg-accent/10 text-accent'
                            : 'border-fg/10 bg-fg/5 text-fg-muted hover:border-accent/20 hover:text-fg'
                            }`}
                    >
                        <BrainCircuitIcon className="h-4 w-4" />
                        NotebookLM MCP
                    </button>
                </div>
            </div>

            <div className="h-[calc(100%-65px)]">
                {tab === 'internal' ? (
                    <ProjectResearchPanel
                        storyBible={storyBible}
                        setStoryBible={setStoryBible}
                        onOpenMoodboard={onOpenMoodboard}
                        onOpenSettings={onOpenSettings}
                    />
                ) : tab === 'graph' ? (
                    <KnowledgeGraphPanel storyBible={storyBible} setStoryBible={setStoryBible} />
                ) : (
                    <NotebookLMPanel />
                )}
            </div>
        </div>
    );
};

export default NotebookLMWorkspace;
