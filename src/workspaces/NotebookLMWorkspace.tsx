import React, { useState } from 'react';
import type { StoryBible } from '../types';
import ProjectResearchPanel from '../components/ProjectResearchPanel';
import KnowledgeGraphPanel from '../components/KnowledgeGraphPanel';
import NotebookLMPanel from '../components/NotebookLMPanel';
import { BrainCircuitIcon, SearchIcon, GridIcon } from '../components/icons';
import { ActionBar } from '../components/calm/CalmParts';
import './calmPages.css';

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
        <div className="studio-workspace research-workspace ws-research w-full h-full bg-surface text-fg">
            <div className="ws-pad">
                <ActionBar title="Research" hint="Source notes, the knowledge graph and NotebookLM for this story.">
                    <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Research views">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'internal'}
                        onClick={() => setTab('internal')}
                        className={`ck-setup__chip${tab === 'internal' ? ' ck-setup__chip--on' : ''}`}
                    >
                        <SearchIcon className="h-4 w-4" />
                        Internal Research
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'graph'}
                        onClick={() => setTab('graph')}
                        className={`ck-setup__chip${tab === 'graph' ? ' ck-setup__chip--on' : ''}`}
                    >
                        <GridIcon className="h-4 w-4" />
                        Knowledge Graph
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={tab === 'notebooklm'}
                        onClick={() => setTab('notebooklm')}
                        className={`ck-setup__chip${tab === 'notebooklm' ? ' ck-setup__chip--on' : ''}`}
                    >
                        <BrainCircuitIcon className="h-4 w-4" />
                        NotebookLM MCP
                    </button>
                    </div>
                </ActionBar>
            </div>

            <div className="ws-research__body">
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
