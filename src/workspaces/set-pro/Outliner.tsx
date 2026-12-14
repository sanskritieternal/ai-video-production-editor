/** Outliner: every object of the set with selection, rename, visibility, lock and active camera. */
import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, EyeOff, Folder, Group, Layers, Lock, LockOpen, Search, Ungroup, Video } from 'lucide-react';
import type { SetDesignState } from '../../types';
import type { SetDesignUiState } from '../../setdesign/commands.ts';
import { outlinerItems, type OutlinerItem } from '../../setdesign/sceneModel.ts';
import { allMemberIds, getGroups, groupAndDescendants, groupTree, type GroupNode } from '../../setdesign/sceneGroups.ts';
import { ObjectIcon, runCommand } from './ui.tsx';

type Props = {
  scene: SetDesignState;
  ui: SetDesignUiState;
  onError: (message: string) => void;
  renamingId: string | null;
  setRenamingId: (id: string | null) => void;
};

const Outliner: React.FC<Props> = ({ scene, ui, onError, renamingId, setRenamingId }) => {
  const [filter, setFilter] = useState('');
  const items = useMemo(() => outlinerItems(scene).filter((item) => !filter.trim() || item.name.toLowerCase().includes(filter.trim().toLowerCase())), [scene, filter]);
  const [draft, setDraft] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const groups = useMemo(() => getGroups(scene), [scene]);
  const tree = useMemo(() => groupTree(scene), [scene]);
  const allItems = useMemo(() => outlinerItems(scene), [scene]);
  const inGroup = useMemo(() => new Set(groups.flatMap((g) => g.memberIds)), [groups]);
  const toggle = (id: string) => setCollapsed((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const commitRename = (id: string) => {
    if (draft.trim()) {
      if (groups.some((g) => g.id === id)) runCommand('group.rename', { group: id, name: draft.trim() }, onError);
      else runCommand('object.update', { object: id, name: draft.trim() }, onError);
    }
    setRenamingId(null);
  };

  const renderItem = (item: OutlinerItem, depth: number) => {
    const selected = ui.selectedIds.includes(item.id);
    const active = ui.activeId === item.id;
    return (
      <div
        key={item.id}
        className={`sdx-row${selected ? ' is-selected' : ''}${active ? ' is-active' : ''}${item.hidden ? ' is-hidden' : ''}`}
        style={depth ? { paddingLeft: 22 + depth * 14 } : undefined}
        data-automation-id={`setdesign-outliner-row-${item.id}`}
        onClick={(event) => runCommand('select.set', { objects: [item.id], mode: event.shiftKey || event.metaKey || event.ctrlKey ? 'toggle' : 'replace' }, onError)}
        onDoubleClick={() => { setDraft(item.name); setRenamingId(item.id); }}
      >
        <ObjectIcon type={item.type} />
        <span className="sdx-row__name">
          {renamingId === item.id ? (
            <input aria-label="Object name"
              className="sdx-input"
              autoFocus
              value={draft}
              onFocus={(event) => { if (!draft) setDraft(item.name); event.currentTarget.select(); }}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => commitRename(item.id)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') commitRename(item.id);
                if (event.key === 'Escape') setRenamingId(null);
              }}
              onClick={(event) => event.stopPropagation()}
            />
          ) : item.name}
        </span>
        {item.kind === 'camera' && (
          <button
            type="button"
            className={`sdx-row__toggle${item.active ? ' is-on' : ''}`}
            title={item.active ? 'Active camera' : 'Set as active camera'}
            data-automation-id={`setdesign-outliner-active-${item.id}`}
            onClick={(event) => { event.stopPropagation(); runCommand('camera.set_active', { object: item.id }, onError); }}
          >
            <Video size={13} />
          </button>
        )}
        {item.kind !== 'light' && (
          <button
            type="button"
            className="sdx-row__toggle"
            title={item.locked ? 'Unlock' : 'Lock (not selectable)'}
            data-automation-id={`setdesign-outliner-lock-${item.id}`}
            onClick={(event) => { event.stopPropagation(); runCommand('object.update', { object: item.id, locked: !item.locked }, onError); }}
          >
            {item.locked ? <Lock size={13} /> : <LockOpen size={13} style={{ opacity: 0.45 }} />}
          </button>
        )}
        <button
          type="button"
          className="sdx-row__toggle"
          title={item.hidden ? 'Show' : 'Hide (H)'}
          data-automation-id={`setdesign-outliner-eye-${item.id}`}
          onClick={(event) => { event.stopPropagation(); runCommand('object.update', { object: item.id, hidden: !item.hidden }, onError); }}
        >
          {item.hidden ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      </div>
    );
  };

  const renderGroup = (node: GroupNode): React.ReactNode => {
    const { group, depth } = node;
    const ids = allMemberIds(scene, group);
    const selected = ids.length > 0 && ids.every((id) => ui.selectedIds.includes(id));
    const isCollapsed = collapsed.has(group.id);
    const below = new Set(groupAndDescendants(scene, group).map((g) => g.id));
    const parents = groups.filter((g) => !below.has(g.id));
    const members = allItems.filter((item) => group.memberIds.includes(item.id));
    return (
      <React.Fragment key={group.id}>
        <div
          className={`sdx-group-row${selected ? ' is-selected' : ''}`}
          style={{ paddingLeft: 6 + depth * 14 }}
          data-automation-id={`setdesign-outliner-group-${group.id}`}
          onClick={(event) => runCommand('select.set', { objects: ids, mode: event.shiftKey || event.metaKey || event.ctrlKey ? 'toggle' : 'replace' }, onError)}
          title="Click to select everything in this group"
        >
          <button type="button" className="sdx-row__toggle" aria-label={isCollapsed ? 'Open group' : 'Close group'} onClick={(event) => { event.stopPropagation(); toggle(group.id); }}>
            {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
          <Folder size={13} color="currentColor" />
          <span className="sdx-row__name" onDoubleClick={(event) => { event.stopPropagation(); setDraft(group.name); setRenamingId(group.id); }} title="Double-click to rename the group">
            {renamingId === group.id ? (
              <input aria-label="Group name"
                className="sdx-input"
                autoFocus
                value={draft}
                data-automation-id={`setdesign-outliner-group-name-${group.id}`}
                onFocus={(event) => event.currentTarget.select()}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={() => commitRename(group.id)}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === 'Enter') commitRename(group.id);
                  if (event.key === 'Escape') setRenamingId(null);
                }}
                onClick={(event) => event.stopPropagation()}
              />
            ) : group.name}
          </span>
          <span className="sdx-group-row__count">{ids.length}</span>
          <select
            aria-label={`Put ${group.name} inside another group`}
            className="sdx-select"
            value={group.parentId || ''}
            title="Put this group inside another group"
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => runCommand('group.set_parent', { group: group.id, parent: event.target.value || 'none' }, onError)}
            data-automation-id={`setdesign-outliner-group-parent-${group.id}`}
          >
            <option value="">No parent</option>
            {parents.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button type="button" className="sdx-row__toggle" title="Ungroup (the objects stay where they are)" aria-label={`Ungroup ${group.name}`} data-automation-id={`setdesign-outliner-ungroup-${group.id}`} onClick={(event) => { event.stopPropagation(); runCommand('group.ungroup', { group: group.id }, onError); }}>
            <Ungroup size={13} />
          </button>
        </div>
        {!isCollapsed && members.map((item) => renderItem(item, depth + 1))}
        {!isCollapsed && node.children.map((child) => renderGroup(child))}
      </React.Fragment>
    );
  };

  return (
    <div className="sdx-outliner" data-automation-id="setdesign-outliner">
      <div className="sdx-areahead">
        <Layers size={14} color="#9b9ba1" />
        <span style={{ fontWeight: 600, marginRight: 'auto' }}>Outliner</span>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={12} style={{ position: 'absolute', left: 6, color: '#8b8b90' }} />
          <input className="sdx-input" style={{ width: 130, paddingLeft: 22 }} placeholder="Search" value={filter} onChange={(event) => setFilter(event.target.value)} data-automation-id="setdesign-outliner-filter" />
        </div>
      </div>
      <div className="sdx-outliner__bar">
        <button type="button" className="sdx-btn" disabled={!ui.selectedIds.length} onClick={() => runCommand('group.create', {}, onError)} title="Group the selected objects so they move, turn and scale together" data-automation-id="setdesign-outliner-group-selected"><Group size={13} /> Group selection</button>
      </div>
      <div className="sdx-outliner__list" onClick={(event) => { if (event.target === event.currentTarget) runCommand('select.set', { objects: [] }); }}>
        <div className="sdx-outliner__collection"><Layers size={13} /> Scene Collection</div>
        {items.length === 0 && <div className="sdx-empty">{filter ? 'Nothing found.' : 'Empty set. Press Shift+A in the viewport to add objects.'}</div>}
        {filter.trim() ? items.map((item) => renderItem(item, 0)) : (
          <>
            {allItems.filter((item) => !inGroup.has(item.id)).map((item) => renderItem(item, 0))}
            {tree.map((node) => renderGroup(node))}
          </>
        )}
      </div>
    </div>
  );
};

export default Outliner;
