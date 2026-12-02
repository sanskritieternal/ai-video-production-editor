import React from 'react';
import { RIGHTS_NOTICE, STYLE_NOTICE } from './guards';
import type { ImageRoute } from './routes';

/** The two sentences every tool shows: the right to analyse, and that the result is a style description. */
export const GuardNotes: React.FC = () => (
  <div className="analysis-note" role="note" data-testid="analysis-guard-notes">
    <p>{RIGHTS_NOTICE}</p>
    <p className="mt-1">{STYLE_NOTICE}</p>
  </div>
);

/** Which route the pictures take, and what to do when none is set up. */
export const RouteNote: React.FC<{ route: ImageRoute; onOpenSettings?: () => void }> = ({ route, onOpenSettings }) => (
  <div className={`text-xs ${route.ready ? 'text-fg-muted' : 'analysis-route--blocked'}`} data-testid="analysis-route" role="status">
    {route.ready ? `Pictures are read by ${route.label}.` : route.reason}
    {route.warning ? ` ${route.warning}` : ''}
    {onOpenSettings ? <> <button type="button" className="underline text-accent" onClick={onOpenSettings}>Open Settings</button></> : null}
  </div>
);

export const toolButton = 'px-3 py-1.5 text-xs font-semibold rounded border border-line-strong text-fg hover:bg-raised disabled:opacity-50 disabled:cursor-not-allowed';
export const primaryButton = 'px-4 py-1.5 text-xs font-semibold rounded bg-action text-white hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed';
export const dangerButton = 'px-3 py-1.5 text-xs font-semibold rounded border border-danger/60 text-danger hover:bg-danger-fill/40 disabled:opacity-50 disabled:cursor-not-allowed';

export const StatusBadge: React.FC<{ status: 'queued' | 'running' | 'done' | 'error' | 'stopped' | string; attempts?: number }> = ({ status, attempts }) => {
  const tone = status === 'done' ? 'text-success' : status === 'error' ? 'text-danger' : status === 'running' ? 'text-accent' : 'text-fg-subtle';
  const text = status === 'running' && (attempts || 0) > 1 ? `running (try ${attempts})` : status === 'error' ? 'failed' : status;
  return <span className={`text-[11px] font-semibold uppercase tracking-wider ${tone}`} data-status={status}>{text}</span>;
};

export const ToolFrame: React.FC<{ title: string; intro: string; children: React.ReactNode; testId: string }> = ({ title, intro, children, testId }) => (
  <div className="h-full overflow-y-auto p-6 space-y-4" data-testid={testId}>
    <div>
      <h2 className="text-2xl font-bold bg-gradient-to-r from-sky-300 to-amber-300 bg-clip-text text-transparent">{title}</h2>
      <p className="mt-1 text-sm text-fg-muted max-w-3xl">{intro}</p>
    </div>
    {children}
  </div>
);
