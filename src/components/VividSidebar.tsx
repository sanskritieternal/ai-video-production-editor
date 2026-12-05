import React, { useEffect, useState } from 'react';
import type { AppSidebarProps } from './AppSidebar';
import { ClipboardCheckIcon, EditIcon, ExportIcon, FolderIcon, HomeIcon, InfoIcon, ScriptIcon, SettingsIcon, SparklesIcon, WandSparklesIcon } from './icons';
import { hueOfGroup, hueOfPage } from '../config/pageHues';

/** The list sidebar's group icons repeat; on a rail, where the icon carries the meaning, each group has its own. */
const RAIL_ICONS: Record<string, React.FC<{ className?: string }>> = {
  PROJECTS: ScriptIcon, SCRIPT_GENERATOR: WandSparklesIcon, CREATE: SparklesIcon, EDITING: EditIcon, REVIEW: ClipboardCheckIcon, DELIVERY: ExportIcon, HELP: InfoIcon,
};

/**
 * The rail layout of the Vivid style: one icon per sidebar group, and beside it the pages of the
 * group being looked at. Every page button stays in the document (only hidden), so the Studio Agent's
 * `workspace:` actions work as with the list sidebar. Collapsing hides the page panel.
 */
const VividSidebar: React.FC<AppSidebarProps> = ({ nav, activeWorkspace, onSwitch, collapsed, projectName, projectStatus, onOpenProject, onOpenSettings }) => {
  const activeGroupId = nav.groups.find((group) => group.items.some((item) => item.id === activeWorkspace))?.id;
  const [shownId, setShownId] = useState(activeGroupId);
  useEffect(() => setShownId(activeGroupId), [activeGroupId, activeWorkspace]);
  const shown = nav.groups.find((group) => group.id === shownId) ?? nav.groups[0];
  const hasHome = nav.items.some((item) => item.id === 'DASHBOARD');

  return (
    <nav className="vside" aria-label="Workspaces">
      <div className="vrail">
        {hasHome && (
          <button type="button" className={`vrail__item${activeWorkspace === 'DASHBOARD' ? ' is-active' : ''}`} onClick={() => onSwitch('DASHBOARD')} title="Home: the dashboard">
            <span className="vrail__icon"><HomeIcon className="w-5 h-5" /></span>
            <span>Home</span>
          </button>
        )}
        {nav.groups.map((group) => {
          const Icon = RAIL_ICONS[group.id] ?? group.icon;
          const active = group.id === shown?.id && activeWorkspace !== 'DASHBOARD';
          return (
            <button
              key={group.id}
              type="button"
              className={`vrail__item h-${hueOfGroup(group.id)}${active ? ' is-active' : ''}`}
              title={`${group.name}: ${group.description}`}
              data-studio-action={`workspace-group:${group.id.toLowerCase()}`}
              onClick={() => {
                setShownId(group.id);
                const first = group.items.find((item) => item.id !== 'DASHBOARD') ?? group.items[0];
                if (collapsed || activeWorkspace === 'DASHBOARD') onSwitch(first.id);
              }}
            >
              <span className="vrail__icon"><Icon className="w-5 h-5" /></span>
              <span className="vrail__label">{group.name}</span>
            </button>
          );
        })}
        <span className="vrail__grow" />
        <button type="button" className="vrail__item" onClick={onOpenProject} title={projectName ? `${projectName} · ${projectStatus.label}` : 'Choose a project folder'}>
          <span className="vrail__icon"><FolderIcon className="w-5 h-5" /><i className={`vrail__dot vrail__dot--${projectStatus.tone}`} /></span>
          <span>Folder</span>
        </button>
        <button type="button" className="vrail__item" onClick={onOpenSettings} title="Settings & API keys">
          <span className="vrail__icon"><SettingsIcon className="w-5 h-5" /></span>
          <span>Settings</span>
        </button>
      </div>
      <div className="vpanel" hidden={collapsed}>
        {nav.groups.map((group) => (
          <section key={group.id} className="vpanel__group" aria-label={group.name} hidden={group.id !== shown?.id}>
            <h3>{group.name}</h3>
            <ul role="list">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeWorkspace;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`vpanel__item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      title={item.description}
                      data-studio-action={`workspace:${String(item.id).toLowerCase()}`}
                      onClick={() => onSwitch(item.id)}
                    >
                      <span className={`vtile vtile--sm h-${hueOfPage(item.id, group.id)}`}><Icon className="w-4 h-4" /></span>
                      <span>{item.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
};

export default VividSidebar;
