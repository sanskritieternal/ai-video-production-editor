import React, { Suspense, useMemo } from 'react';
import type { StudioToolEntry, StudioToolProps } from './studioToolsRegistry';

/**
 * Renders any screen registered in studioToolsRegistry.ts. App.tsx has one generic
 * case for all of them, so a new Studio Tool never edits App.tsx.
 */

const lazyByTool = new Map<StudioToolEntry['load'], React.LazyExoticComponent<React.ComponentType<StudioToolProps>>>();

const lazyFor = (tool: StudioToolEntry) => {
  let component = lazyByTool.get(tool.load);
  if (!component) {
    component = React.lazy(tool.load);
    lazyByTool.set(tool.load, component);
  }
  return component;
};

type BoundaryState = { error: Error | null };

class StudioToolBoundary extends React.Component<{ name: string; children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="pk-empty" role="alert">
          <p>{this.props.name} could not open.</p>
          <p className="text-xs">{this.state.error.message}</p>
          <button type="button" className="app-button" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const StudioToolHost: React.FC<{ tool: StudioToolEntry } & StudioToolProps> = ({ tool, ...props }) => {
  const Screen = useMemo(() => lazyFor(tool), [tool]);
  return (
    <StudioToolBoundary name={tool.name} key={tool.id}>
      <Suspense fallback={<div className="pk-empty">Opening {tool.name}…</div>}>
        <Screen {...props} />
      </Suspense>
    </StudioToolBoundary>
  );
};

export default StudioToolHost;
