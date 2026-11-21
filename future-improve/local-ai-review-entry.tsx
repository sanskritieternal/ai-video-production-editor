// Review-only: render the production components without mounting the app or running effects.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Header from '../src/components/Header';
import AppSidebar from '../src/components/AppSidebar';
import LocalAiWorkspace from '../src/workspaces/LocalAiWorkspace';
import FloatingActionButton from '../src/components/FloatingActionButton';
import { resolveWorkspaceNav } from '../src/config/workspaceNav';

const noop = () => {};
export function renderPage() {
  return renderToStaticMarkup(<div className="app-shell app-frame">
    <Header onUndo={noop} onRedo={noop} canUndo={false} canRedo={false}
      projectName="Untitled Project" theme="light" uiMode="pro" onSelectUIMode={noop}
      onToggleSidebar={noop} onOpenSettings={noop}
      breadcrumb={{ group: 'Project', workspace: 'Local AI', description: 'Run open-weights models and LLMs on your computer' }}
      activity={{ open: false, onToggle: noop, label: 'Activity', tone: 'idle' }} />
    <div className="app-frame__body">
      <AppSidebar nav={resolveWorkspaceNav({activeWorkspace:'LOCAL_AI',uiMode:'pro'})}
        activeWorkspace="LOCAL_AI" onSwitch={noop} uiMode="pro" collapsed={false}
        projectName="Untitled Project" projectStatus={{label:'Saved',tone:'ready'}} onOpenSettings={noop} />
      <div className="app-frame__content"><main className="app-main-surface"><LocalAiWorkspace /></main></div>
    </div>
    <FloatingActionButton onAssistantClick={noop} onLiveClick={noop} />
  </div>);
}
