import React, { useEffect, useMemo, useState } from 'react';
import type { AppSidebarProps } from './AppSidebar';
import CommandPalette from './CommandPalette';
import { ChevronRightIcon, ExportIcon, FolderIcon, SearchIcon, SettingsIcon } from './icons';
import { buildPaletteEntries, shouldOpenPalette, type PaletteEntry } from '../config/commandPalette';
import {
  SG_FOLDED_KEY, SG_MINI_KEY, SG_PINNED_KEY, buildSingleSidebar, readStringList, toggleFolded, togglePinned,
} from '../config/singleSidebarModel';

const load = (key: string): string | null => { try { return window.localStorage.getItem(key); } catch { return null; } };
const save = (key: string, value: string) => { try { window.localStorage.setItem(key, value); } catch { /* storage full or blocked: the choice lasts until the window closes */ } };

/**
 * The single sidebar of the calm style (plan 96, stage 3): the current project on top, a find box (Ctrl K), a Pinned group,
 * foldable groups, and Deliver, Folder and Settings at the bottom. The pages come from `nav`, so Simple, Standard and Pro
 * still decide what is in it. Every page button keeps its `data-studio-action`, even in a folded group (the list is only hidden).
 */
const SingleSidebar: React.FC<AppSidebarProps> = ({ nav, activeWorkspace, onSwitch, collapsed, projectName, projectStatus, onOpenProject, onOpenSettings, settingsOpen = false, onCloseSettings }) => {
  const [pinned, setPinned] = useState<string[]>(() => readStringList(load(SG_PINNED_KEY)));
  const [folded, setFolded] = useState<string[]>(() => readStringList(load(SG_FOLDED_KEY)));
  const [miniOwn, setMiniOwn] = useState<boolean>(() => load(SG_MINI_KEY) === 'true');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const mini = miniOwn || collapsed;

  const groups = useMemo(() => buildSingleSidebar(nav, String(activeWorkspace), pinned, folded), [nav, activeWorkspace, pinned, folded]);
  const entries = useMemo(() => buildPaletteEntries(nav), [nav]);
  // On the Edit page Ctrl K splits the clip (see shouldOpenPalette), so the hint is not shown there.
  const keyOpensPalette = shouldOpenPalette({ key: 'k', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false }, String(activeWorkspace));
  const hasDeliver = nav.items.some((item) => item.id === 'EXPORT');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!shouldOpenPalette(event, String(activeWorkspace))) return;
      event.preventDefault();
      setPaletteOpen((open) => !open);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeWorkspace]);

  const go = (id: string) => { if (settingsOpen) onCloseSettings?.(); onSwitch(id as AppSidebarProps['activeWorkspace']); };
  const choose = (entry: PaletteEntry) => {
    setPaletteOpen(false);
    if (entry.id === 'action:settings') onOpenSettings?.();
    else if (entry.id === 'action:project') onOpenProject?.();
    else go(entry.id);
  };
  const updatePinned = (id: string) => setPinned((current) => { const next = togglePinned(current, id); save(SG_PINNED_KEY, JSON.stringify(next)); return next; });
  const updateFolded = (id: string) => setFolded((current) => { const next = toggleFolded(current, id); save(SG_FOLDED_KEY, JSON.stringify(next)); return next; });
  const toggleMini = () => setMiniOwn((current) => { save(SG_MINI_KEY, String(!current)); return !current; });
  const exportActive = activeWorkspace === 'EXPORT' && !settingsOpen;

  return (
    <nav className={`sg${mini ? ' sg--mini' : ''}`} aria-label="Workspaces">
      <div className="sg__head">
        <button type="button" className="sg__project" onClick={onOpenProject} title={projectName ? `${projectName} · ${projectStatus.label}` : 'Choose a project folder'}>
          <span className="sg__project-icon"><FolderIcon className="w-4 h-4" /><i className={`sg__dot sg__dot--${projectStatus.tone}`} /></span>
          <span className="sg__project-text">
            <span className="sg__over">Current project</span>
            <span className="sg__project-name">{projectName || 'No project folder'}</span>
            <span className="sg__project-status">{projectStatus.label}</span>
          </span>
        </button>
        <button type="button" className="sg__find" onClick={() => setPaletteOpen(true)} title={keyOpensPalette ? 'Find a page or tool (Ctrl K)' : 'Find a page or tool (on the Edit page Ctrl K splits the clip)'}>
          <SearchIcon className="w-4 h-4" />
          <span className="sg__find-text">Find a page or tool…</span>
          {keyOpensPalette ? <kbd>Ctrl K</kbd> : null}
        </button>
      </div>

      <div className="sg__scroll">
        {groups.map((group) => (
          <section key={group.id} className={`sg__group${group.open ? ' is-open' : ''}`} aria-label={group.name}>
            <button type="button" className="sg__group-head" aria-expanded={group.open} onClick={() => updateFolded(group.id)} title={group.description}>
              <ChevronRightIcon className="sg__chev" />
              <span className="sg__group-name">{group.name}</span>
            </button>
            <ul className="sg__list" role="list" hidden={!group.open && !mini}>
              {group.items.map((item) => {
                const isActive = item.id === activeWorkspace && !settingsOpen;
                const isPinned = pinned.includes(item.id);
                const Icon = nav.items.find((entry) => entry.id === item.id)?.icon;
                return (
                  <li key={item.id} className="sg__row">
                    <button
                      type="button"
                      className={`sg__item${isActive ? ' is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      title={mini ? `${item.name} · ${item.description}` : item.description}
                      // The Pinned group repeats pages; only the real group carries the automation hook.
                      data-studio-action={group.pinned ? undefined : `workspace:${item.id.toLowerCase()}`}
                      onClick={() => go(item.id)}
                    >
                      {Icon ? <Icon className="sg__icon" /> : <span className="sg__icon" />}
                      <span className="sg__text">{item.name}</span>
                    </button>
                    <button
                      type="button"
                      className={`sg__pin${isPinned ? ' is-on' : ''}`}
                      aria-pressed={isPinned}
                      aria-label={isPinned ? `Unpin ${item.name}` : `Pin ${item.name}`}
                      title={isPinned ? 'Unpin' : 'Pin to the top'}
                      onClick={() => updatePinned(item.id)}
                    >
                      {isPinned ? '★' : '☆'}
                    </button>
                  </li>
                );
              })}
            </ul>
            {/* Group-level hook for the Studio Agent, as in the list sidebar. */}
            <button type="button" className="sg__hook" tabIndex={-1} aria-hidden="true" data-studio-action={`workspace-group:${group.id.toLowerCase()}`} onClick={() => go(group.items[0].id)} />
          </section>
        ))}
      </div>

      <div className="sg__foot">
        {hasDeliver && (
          <button type="button" className={`sg__item${exportActive ? ' is-active' : ''}`} aria-current={exportActive ? 'page' : undefined} onClick={() => go('EXPORT')} title="Deliver: export the finished film">
            <ExportIcon className="sg__icon" />
            <span className="sg__text">Deliver</span>
          </button>
        )}
        <button type="button" className="sg__item" onClick={onOpenProject} title="Project folder">
          <FolderIcon className="sg__icon" />
          <span className="sg__text">Folder</span>
        </button>
        <button type="button" className={`sg__item${settingsOpen ? ' is-active' : ''}`} aria-current={settingsOpen ? 'page' : undefined} onClick={onOpenSettings} title="Settings & API keys">
          <SettingsIcon className="sg__icon" />
          <span className="sg__text">Settings</span>
        </button>
        <button type="button" className="sg__item sg__shrink" onClick={toggleMini} aria-pressed={mini} title={mini ? 'Show names' : 'Shrink to icons'}>
          <ChevronRightIcon className="sg__icon sg__shrink-icon" />
          <span className="sg__text">Shrink</span>
        </button>
      </div>

      {paletteOpen && <CommandPalette entries={entries} onChoose={choose} onClose={() => setPaletteOpen(false)} />}
    </nav>
  );
};

export default SingleSidebar;
