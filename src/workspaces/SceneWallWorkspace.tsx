import React, { useMemo, useRef, useState } from 'react';
import { confirmAction } from '../services/appDialogs';
import {
  ReferenceItem,
  SceneWallSceneCard,
  SceneWallShotCard,
  SceneWallState,
  ShotPrompt,
  StoryBible,
} from '../types';
import {
  createDefaultSceneWallState,
  createSceneWallSceneCard,
  createSceneWallShotCard,
  generateSceneWallVfxCodes,
  moveSceneWallScene,
  normalizeSceneWallState,
  sanitizeVfxPrefix,
  syncSceneWallWithProjectContext,
} from '../data/sceneWallTypes';

// Thousands of scene cards: the browser skips layout and paint of the cards that are off screen (audit C-022).
const SCENE_CARD_STYLE: React.CSSProperties = { contentVisibility: 'auto', containIntrinsicSize: 'auto 7rem' };

interface SceneWallWorkspaceProps {
  sceneWall: SceneWallState | null;
  onChange: (next: SceneWallState) => void;
  storyBible: StoryBible;
  shotPrompts?: ShotPrompt[];
  references?: ReferenceItem[];
  onOpenSceneInStoryboard?: (sceneId: string) => void;
}

const PARKED_KEY = '__parked__';

const SceneWallWorkspace: React.FC<SceneWallWorkspaceProps> = ({
  sceneWall,
  onChange,
  storyBible,
  shotPrompts = [],
  references = [],
  onOpenSceneInStoryboard,
}) => {
  const state = useMemo(() => normalizeSceneWallState(sceneWall), [sceneWall]);
  const referenceById = useMemo(
    () => new Map(references.map((reference) => [reference.id, reference])),
    [references],
  );
  const selectedScene =
    state.scenes.find((scene) => scene.id === state.selectedSceneId) ||
    state.scenes.find((scene) => !scene.parked) ||
    state.scenes[0] ||
    null;

  const [draggedSceneId, setDraggedSceneId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sceneScope, setSceneScope] = useState<'all' | 'active' | 'parked'>('all');
  const [scriptStatus, setScriptStatus] = useState<string>('');
  const sceneImageInputRef = useRef<HTMLInputElement>(null);
  const shotImageInputRef = useRef<HTMLInputElement>(null);
  const [pendingShotImageTargetId, setPendingShotImageTargetId] = useState<string | null>(null);

  const normalizeAndUpdate = (patch: Partial<SceneWallState>) => {
    onChange({
      ...state,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const reelOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    [...state.reels]
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .forEach((reel, index) => {
        map.set(reel.id, Number.isFinite(reel.index) ? reel.index : index + 1);
      });
    return map;
  }, [state.reels]);

  const sortedScenes = useMemo(() => {
    return [...state.scenes].sort((a, b) => {
      if (a.parked !== b.parked) return a.parked ? 1 : -1;
      if ((a.reelId || '') !== (b.reelId || '')) {
        const aReelOrder = reelOrderMap.get(a.reelId || '') ?? Number.MAX_SAFE_INTEGER;
        const bReelOrder = reelOrderMap.get(b.reelId || '') ?? Number.MAX_SAFE_INTEGER;
        if (aReelOrder !== bReelOrder) return aReelOrder - bReelOrder;
        return (a.reelId || '').localeCompare(b.reelId || '');
      }
      if (a.order !== b.order) return a.order - b.order;
      return a.sceneNumber - b.sceneNumber;
    });
  }, [reelOrderMap, state.scenes]);

  const filteredSceneIds = useMemo(() => {
    const query = search.trim().toLowerCase();
    return new Set(
      state.scenes
        .filter((scene) => {
          const matchesScope = sceneScope === 'all' || (sceneScope === 'parked' ? scene.parked : !scene.parked);
          if (!matchesScope) return false;
          if (!query) return true;
          return (
            scene.slugline.toLowerCase().includes(query) ||
            scene.sceneCode.toLowerCase().includes(query) ||
            String(scene.sceneNumber).includes(query) ||
            (scene.vfxLabel || '').toLowerCase().includes(query)
          );
        })
        .map((scene) => scene.id),
    );
  }, [sceneScope, search, state.scenes]);

  const activeScenesByReel = useMemo(() => {
    const map = new Map<string, SceneWallSceneCard[]>();
    state.reels.forEach((reel) => map.set(reel.id, []));
    sortedScenes.forEach((scene) => {
      if (scene.parked || !scene.reelId || !map.has(scene.reelId)) return;
      if (!filteredSceneIds.has(scene.id)) return;
      map.get(scene.reelId)?.push(scene);
    });
    return map;
  }, [filteredSceneIds, sortedScenes, state.reels]);

  const orderedReels = useMemo(
    () => [...state.reels].sort((a, b) => (a.index || 0) - (b.index || 0)),
    [state.reels],
  );

  const parkedScenes = useMemo(() => {
    return sortedScenes.filter((scene) => scene.parked && filteredSceneIds.has(scene.id));
  }, [filteredSceneIds, sortedScenes]);

  const rebalanceOrders = (scenes: SceneWallSceneCard[]) => {
    const groups = new Map<string, SceneWallSceneCard[]>();

    scenes.forEach((scene) => {
      const key = scene.parked ? PARKED_KEY : scene.reelId || '__unassigned__';
      const list = groups.get(key) || [];
      list.push({ ...scene });
      groups.set(key, list);
    });

    const next: SceneWallSceneCard[] = [];
    groups.forEach((groupScenes) => {
      groupScenes
        .sort((a, b) => {
          if (a.order !== b.order) return a.order - b.order;
          return a.sceneNumber - b.sceneNumber;
        })
        .forEach((scene, index) => {
          next.push({ ...scene, order: index + 1 });
        });
    });

    return next;
  };

  const updateScene = (sceneId: string, patch: Partial<SceneWallSceneCard>) => {
    const nextScenes = state.scenes.map((scene) =>
      scene.id === sceneId
        ? {
            ...scene,
            ...patch,
          }
        : scene,
    );
    normalizeAndUpdate({ scenes: rebalanceOrders(nextScenes) });
  };

  const removeScene = (sceneId: string) => {
    const nextScenes = state.scenes.filter((scene) => scene.id !== sceneId);
    const nextSelected = selectedScene?.id === sceneId ? nextScenes[0]?.id : state.selectedSceneId;
    normalizeAndUpdate({
      scenes: rebalanceOrders(nextScenes),
      selectedSceneId: nextSelected,
    });
  };

  const duplicateScene = (sceneId: string) => {
    const source = state.scenes.find((scene) => scene.id === sceneId);
    if (!source) return;
    const nextSceneNumber = state.scenes.reduce((max, scene) => Math.max(max, scene.sceneNumber), 0) + 1;
    const siblings = state.scenes
      .filter((scene) => scene.reelId === source.reelId && scene.parked === source.parked)
      .sort((a, b) => a.order - b.order);
    const sourceIndex = siblings.findIndex((scene) => scene.id === source.id);
    const order = sourceIndex >= 0 ? siblings[sourceIndex].order + 0.5 : siblings.length + 1;

    const clone = createSceneWallSceneCard(nextSceneNumber, source.reelId, {
      order,
      slugline: source.slugline,
      imageUrl: source.imageUrl,
      notes: source.notes,
      vfxLabel: source.vfxLabel,
      linkedShotNumbers: [...(source.linkedShotNumbers || [])],
      shotCards: source.shotCards.map((shot) => ({ ...shot, id: `${shot.id}-copy-${Date.now()}` })),
      parked: source.parked,
      originalReelId: source.originalReelId,
    });

    const nextScenes = rebalanceOrders([...state.scenes, clone]);
    normalizeAndUpdate({ scenes: nextScenes, selectedSceneId: clone.id });
  };

  const addScene = (reelId?: string) => {
    const nextSceneNumber = state.scenes.reduce((max, scene) => Math.max(max, scene.sceneNumber), 0) + 1;
    const targetReelId = reelId || orderedReels[0]?.id;
    const order =
      state.scenes
        .filter((scene) => !scene.parked && scene.reelId === targetReelId)
        .reduce((max, scene) => Math.max(max, scene.order), 0) + 1;

    const nextScene = createSceneWallSceneCard(nextSceneNumber, targetReelId, {
      order,
      slugline: `INT. NEW SCENE ${nextSceneNumber} - DAY`,
    });

    const nextScenes = rebalanceOrders([...state.scenes, nextScene]);
    normalizeAndUpdate({ scenes: nextScenes, selectedSceneId: nextScene.id });
  };

  const addReel = () => {
    const orderedReels = [...state.reels].sort((a, b) => (a.index || 0) - (b.index || 0));
    const nextIndex = orderedReels.length + 1;
    const lastRangeEnd = orderedReels.reduce((max, reel) => Math.max(max, reel.sceneRange?.end || 0), 0);
    const start = lastRangeEnd + 1;
    const end = start + 19;
    const nextReel = {
      id: `reel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Reel ${nextIndex}`,
      index: nextIndex,
      sceneRange: { start, end },
      color: ['#1d4ed8', '#0f766e', '#6d28d9', '#9f1239', '#854d0e', '#155e75'][(nextIndex - 1) % 6],
    };
    normalizeAndUpdate({ reels: [...orderedReels, nextReel] });
    setScriptStatus(`${nextReel.name} added.`);
  };

  const updateReel = (reelId: string, patch: Partial<SceneWallState['reels'][number]>) => {
    const nextReels = state.reels.map((reel) => (reel.id === reelId ? { ...reel, ...patch } : reel));
    normalizeAndUpdate({ reels: nextReels });
  };

  const renumberByBoardOrder = () => {
    const active = sortedScenes.filter((scene) => !scene.parked);
    const parked = sortedScenes.filter((scene) => scene.parked);
    let counter = 1;

    const reassigned = [...active, ...parked].map((scene) => {
      const nextNumber = counter;
      counter += 1;
      return {
        ...scene,
        sceneNumber: nextNumber,
        sceneCode: `SC${String(nextNumber).padStart(3, '0')}`,
      };
    });

    normalizeAndUpdate({ scenes: rebalanceOrders(reassigned) });
  };

  const getDraggedId = (event: React.DragEvent) => {
    return event.dataTransfer.getData('application/x-scene-wall-id') || draggedSceneId;
  };

  const moveSceneToBucket = (
    sceneId: string,
    destination: { reelId?: string; parked: boolean; targetSceneId?: string | null },
  ) => {
    onChange(moveSceneWallScene(state, sceneId, destination));
  };

  const handleDropOnReel = (event: React.DragEvent, reelId: string, targetSceneId?: string) => {
    event.preventDefault();
    event.stopPropagation();
    const sceneId = getDraggedId(event);
    if (!sceneId) return;
    moveSceneToBucket(sceneId, { reelId, parked: false, targetSceneId: targetSceneId || null });
    setDraggedSceneId(null);
  };

  const handleDropOnParked = (event: React.DragEvent, targetSceneId?: string) => {
    event.preventDefault();
    event.stopPropagation();
    const sceneId = getDraggedId(event);
    if (!sceneId) return;
    moveSceneToBucket(sceneId, { parked: true, targetSceneId: targetSceneId || null });
    setDraggedSceneId(null);
  };

  const moveSelectedBy = (offset: -1 | 1) => {
    if (!selectedScene) return;
    const siblings = sortedScenes.filter((scene) => scene.parked === selectedScene.parked && scene.reelId === selectedScene.reelId);
    const index = siblings.findIndex((scene) => scene.id === selectedScene.id);
    const target = siblings[index + offset];
    if (!target) return;
    moveSceneToBucket(selectedScene.id, {
      parked: selectedScene.parked === true,
      reelId: selectedScene.reelId,
      targetSceneId: offset < 0 ? target.id : siblings[index + 2]?.id || null,
    });
    setScriptStatus(`Moved ${selectedScene.sceneCode} ${offset < 0 ? 'earlier' : 'later'} in its section.`);
  };

  const setSceneImageFromFile = (sceneId: string, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const imageUrl = String(reader.result || '');
      if (!imageUrl) return;
      updateScene(sceneId, { imageUrl });
    };
    reader.readAsDataURL(file);
  };

  const setShotImageFromFile = (sceneId: string, shotId: string, file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const imageUrl = String(reader.result || '');
      if (!imageUrl) return;
      const scene = state.scenes.find((entry) => entry.id === sceneId);
      if (!scene) return;
      const shotCards = scene.shotCards.map((shot) => (shot.id === shotId ? { ...shot, imageUrl } : shot));
      updateScene(sceneId, { shotCards });
    };
    reader.readAsDataURL(file);
  };

  const handleApplyFromStoryBible = () => {
    const next = syncSceneWallWithProjectContext(state, {
      scriptText: storyBible.script || '',
      shotPrompts,
      references,
      vfxPrefix: state.vfxPrefix,
      linkStoryboard: state.autoLinkStoryboard !== false,
      linkConcept: state.autoLinkConcept !== false,
      autoSyncFromScriptContext: state.autoSyncFromScriptContext !== false,
      scriptSourceName: state.scriptSourceName || 'Story Bible',
    });
    onChange(next);
    setScriptStatus('Scene Wall synchronized with Story Bible, Storyboard and Concept.');
  };

  const handleSyncFromProjectContext = () => {
    const next = syncSceneWallWithProjectContext(state, {
      scriptText: storyBible.script || '',
      shotPrompts,
      references,
      vfxPrefix: state.vfxPrefix,
      linkStoryboard: state.autoLinkStoryboard !== false,
      linkConcept: state.autoLinkConcept !== false,
      autoSyncFromScriptContext: state.autoSyncFromScriptContext !== false,
      scriptSourceName: state.scriptSourceName || 'Project Context',
    });
    onChange(next);
    setScriptStatus('Scene Wall synchronized with project context.');
  };

  const linkShotNumber = (sceneId: string, shotNumber: number) => {
    const scene = state.scenes.find((entry) => entry.id === sceneId);
    if (!scene) return;
    const current = new Set(scene.linkedShotNumbers || []);
    if (current.has(shotNumber)) current.delete(shotNumber);
    else current.add(shotNumber);
    updateScene(sceneId, { linkedShotNumbers: Array.from(current).sort((a, b) => a - b) });
  };

  const addShotCard = (sceneId: string) => {
    const scene = state.scenes.find((entry) => entry.id === sceneId);
    if (!scene) return;
    const nextShotNumber = scene.shotCards.length > 0 ? scene.shotCards.length + 1 : 1;
    const shotCard = createSceneWallShotCard(scene.sceneNumber, nextShotNumber, {
      title: `Shot ${String(nextShotNumber).padStart(2, '0')}`,
    }, { vfxPrefix: state.vfxPrefix });
    updateScene(sceneId, { shotCards: [...scene.shotCards, shotCard] });
  };

  const updateShotCard = (sceneId: string, shotId: string, patch: Partial<SceneWallShotCard>) => {
    const scene = state.scenes.find((entry) => entry.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      shotCards: scene.shotCards.map((shot) => (shot.id === shotId ? { ...shot, ...patch } : shot)),
    });
  };

  const removeShotCard = (sceneId: string, shotId: string) => {
    const scene = state.scenes.find((entry) => entry.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      shotCards: scene.shotCards.filter((shot) => shot.id !== shotId),
    });
  };

  const toggleReferenceLink = (sceneId: string, referenceId: string) => {
    const scene = state.scenes.find((entry) => entry.id === sceneId);
    if (!scene) return;
    const nextIds = new Set(scene.linkedReferenceIds || []);
    if (nextIds.has(referenceId)) nextIds.delete(referenceId);
    else nextIds.add(referenceId);
    updateScene(sceneId, { linkedReferenceIds: Array.from(nextIds) });
  };

  const handleGenerateVfxCodes = () => {
    const next = generateSceneWallVfxCodes(state, state.vfxPrefix);
    onChange(next);
    setScriptStatus('VFX shot codes regenerated.');
  };

  const resetBoard = async () => {
    if (!(await confirmAction('Reset Scene Wall to 6 reels / 120 scenes?', { confirmLabel: 'Reset Scene Wall', danger: true }))) return;
    onChange(createDefaultSceneWallState());
    setScriptStatus('Scene Wall reset.');
  };

  return (
    <div className="h-full bg-surface text-fg flex flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-lg font-semibold tracking-wide">Scene Wall Pro</h2>
          <p className="text-xs text-fg-muted">Organize reels, plan story flow and discuss the edit.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleApplyFromStoryBible}
            className="rounded border border-accent/40 bg-accent/20 px-3 py-1.5 text-xs text-accent hover:bg-accent/30"
          >
            Sluglines from Story Bible
          </button>
          <button
            onClick={handleSyncFromProjectContext}
            className="rounded border border-success/40 bg-success/20 px-3 py-1.5 text-xs text-success hover:bg-success/35"
          >
            Sync Storyboard + Concept
          </button>
          <button
            onClick={renumberByBoardOrder}
            className="rounded border border-line bg-panel px-3 py-1.5 text-xs text-fg hover:border-line-strong"
          >
            Renumber
          </button>
          <button
            onClick={addReel}
            className="rounded border border-accent/40 bg-accent/20 px-3 py-1.5 text-xs text-accent hover:bg-accent/35"
          >
            + Reel
          </button>
          <button
            onClick={() => { void resetBoard(); }}
            className="rounded border border-danger/40 bg-danger/20 px-3 py-1.5 text-xs text-danger hover:bg-danger/35"
          >
            Reset 6x20
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 border-b border-line px-4 py-2">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search scenes (slugline, code, number, VFX label)"
          className="w-[420px] max-w-full rounded border border-line bg-panel px-3 py-1.5 text-xs text-fg outline-none focus:border-accent"
        />
        <select
          aria-label="Filter scenes by status"
          value={sceneScope}
          onChange={(event) => setSceneScope(event.target.value as 'all' | 'active' | 'parked')}
          className="rounded border border-line bg-panel px-2 py-1.5 text-xs text-fg"
        >
          <option value="all">All scenes</option>
          <option value="active">Active only</option>
          <option value="parked">Parked only</option>
        </select>
        <span className="text-xs text-fg-subtle">
          {state.scenes.filter((scene) => !scene.parked).length} active scenes · {state.scenes.filter((scene) => scene.parked).length} parked
        </span>
        <label className="text-xs text-fg-subtle flex items-center gap-2">
          VFX Prefix
          <input
            value={state.vfxPrefix || ''}
            onChange={(event) =>
              normalizeAndUpdate({ vfxPrefix: sanitizeVfxPrefix(event.target.value) })
            }
            className="w-20 rounded border border-line bg-panel px-2 py-1 text-xs text-accent"
          />
        </label>
        <button
          onClick={handleGenerateVfxCodes}
          className="rounded border border-accent/40 bg-accent/20 px-2 py-1 text-[11px] text-accent hover:bg-accent/35"
        >
          Generate VFX IDs
        </button>
        <label className="text-[11px] text-fg-subtle flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={state.autoLinkStoryboard !== false}
            onChange={(event) => normalizeAndUpdate({ autoLinkStoryboard: event.target.checked })}
          />
          Auto Storyboard Link
        </label>
        <label className="text-[11px] text-fg-subtle flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={state.autoLinkConcept !== false}
            onChange={(event) => normalizeAndUpdate({ autoLinkConcept: event.target.checked })}
          />
          Auto Concept Link
        </label>
        <label className="text-[11px] text-fg-subtle flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={state.autoSyncFromScriptContext !== false}
            onChange={(event) => normalizeAndUpdate({ autoSyncFromScriptContext: event.target.checked })}
          />
          Auto Sync
        </label>
        {scriptStatus && <span className="text-xs text-success">{scriptStatus}</span>}
      </div>

      {state.syncReport && (
        <div
          role="status"
          className={`border-b px-4 py-2 text-xs ${state.syncReport.status === 'attention' ? 'border-amber-800 bg-warn-fill/40 text-warn' : 'border-emerald-900 bg-success/30 text-success'}`}
        >
          {state.syncReport.message}
          {state.syncReport.parkedSceneCount > 0 && ` ${state.syncReport.parkedSceneCount} scene${state.syncReport.parkedSceneCount === 1 ? '' : 's'} preserved in Parked / Omitted.`}
          {state.syncReport.duplicateSluglines.length > 0 && ` Duplicate headings are tracked by occurrence: ${state.syncReport.duplicateSluglines.join(', ')}.`}
          {state.syncReport.unmatchedShotNumbers.length > 0 && ` Unmatched shots: ${state.syncReport.unmatchedShotNumbers.join(', ')}.`}
        </div>
      )}

      <div className="flex-1 min-h-0 flex">
        <div className="flex-1 min-w-0 overflow-x-auto overflow-y-auto p-3">
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${orderedReels.length + 1}, minmax(260px, 1fr))` }}>
            {orderedReels.map((reel) => {
              const reelScenes = activeScenesByReel.get(reel.id) || [];
              return (
                <div
                  key={reel.id}
                  className="rounded-lg border border-line bg-panel/60 flex flex-col min-h-[260px]"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => handleDropOnReel(event, reel.id)}
                >
                  <div className="border-b border-line px-3 py-2" style={{ borderTop: `2px solid ${reel.color || '#334155'}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <input
                          value={reel.name}
                          onChange={(event) => updateReel(reel.id, { name: event.target.value })}
                          className="w-full bg-transparent text-xs uppercase tracking-widest text-fg-muted outline-none focus:text-fg"
                        />
                        <p className="text-[11px] text-fg-subtle">Sc {String(reel.sceneRange.start).padStart(3, '0')} - {String(reel.sceneRange.end).padStart(3, '0')}</p>
                      </div>
                      <button
                        onClick={() => addScene(reel.id)}
                        className="rounded border border-line bg-panel px-2 py-0.5 text-[11px] text-fg-muted hover:border-accent"
                      >
                        + Scene
                      </button>
                    </div>
                  </div>

                  <div className="p-2 space-y-2">
                    {reelScenes.length === 0 && (
                      <div className="rounded border border-dashed border-line bg-panel/30 p-3 text-center text-xs text-fg-subtle">
                        Drop scene here
                      </div>
                    )}
                    {reelScenes.map((scene) => (
                      <div
                        style={SCENE_CARD_STYLE}
                        key={scene.id}
                        draggable
                        onDragStart={(event) => {
                          setDraggedSceneId(scene.id);
                          event.dataTransfer.setData('application/x-scene-wall-id', scene.id);
                          event.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => setDraggedSceneId(null)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => handleDropOnReel(event, reel.id, scene.id)}
                        onClick={() => normalizeAndUpdate({ selectedSceneId: scene.id })}
                        onDoubleClick={() => onOpenSceneInStoryboard?.(scene.id)}
                        className={`rounded border bg-surface/90 p-2 cursor-grab active:cursor-grabbing ${selectedScene?.id === scene.id ? 'border-accent' : 'border-line hover:border-line-strong'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-accent">{scene.sceneCode} · {String(scene.sceneNumber).padStart(3, '0')}</p>
                            <p className="text-[11px] text-fg-muted truncate max-w-[190px]">{scene.slugline}</p>
                          </div>
                          {scene.vfxLabel && <span className="rounded bg-warn/20 px-1.5 py-0.5 text-[10px] text-warn">{scene.vfxLabel}</span>}
                        </div>
                        <div className="mt-2 h-16 rounded border border-line bg-panel overflow-hidden">
                          {scene.imageUrl ? (
                            <img src={scene.imageUrl} className="h-full w-full object-cover" alt={scene.slugline} />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-[11px] text-fg-subtle">Still Placeholder</div>
                          )}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-fg-subtle">
                          <span>{scene.shotCards.length} Shots</span>
                          <span>{(scene.linkedShotNumbers || []).length} Links</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            <div
              className="rounded-lg border border-line bg-panel/40 flex flex-col min-h-[260px]"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleDropOnParked(event)}
            >
              <div className="border-b border-line px-3 py-2">
                <p className="text-xs uppercase tracking-widest text-fg-muted">Parked / Omitted</p>
                <p className="text-[11px] text-fg-subtle">Scenes parked outside the structure</p>
              </div>
              <div className="p-2 space-y-2">
                {parkedScenes.length === 0 && (
                  <div className="rounded border border-dashed border-line bg-panel/30 p-3 text-center text-xs text-fg-subtle">
                    Park removed scenes here
                  </div>
                )}
                {parkedScenes.map((scene) => (
                  <div
                    style={SCENE_CARD_STYLE}
                        key={scene.id}
                    draggable
                    onDragStart={(event) => {
                      setDraggedSceneId(scene.id);
                      event.dataTransfer.setData('application/x-scene-wall-id', scene.id);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => setDraggedSceneId(null)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => handleDropOnParked(event, scene.id)}
                    onClick={() => normalizeAndUpdate({ selectedSceneId: scene.id })}
                    onDoubleClick={() => onOpenSceneInStoryboard?.(scene.id)}
                    className={`rounded border bg-surface/90 p-2 cursor-grab ${selectedScene?.id === scene.id ? 'border-accent' : 'border-line hover:border-line-strong'}`}
                  >
                    <p className="text-[11px] font-semibold text-accent">{scene.sceneCode} · {String(scene.sceneNumber).padStart(3, '0')}</p>
                    <p className="text-[11px] text-fg-muted truncate">{scene.slugline}</p>
                    {scene.parkedReason && <p className="text-[10px] text-fg-subtle mt-1">Reason: {scene.parkedReason}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="w-[380px] max-w-[42vw] border-l border-line bg-panel/70 p-3 overflow-y-auto">
          {!selectedScene ? (
            <div className="text-xs text-fg-subtle">No scene selected.</div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-fg">Scene Inspector</h3>
                  {onOpenSceneInStoryboard && (
                    <button
                      onClick={() => onOpenSceneInStoryboard(selectedScene.id)}
                      className="rounded border border-accent/40 bg-accent/30 px-2 py-1 text-[10px] font-semibold text-accent hover:border-accent"
                    >
                      Open in Storyboard
                    </button>
                  )}
                </div>
                <p className="text-xs text-fg-subtle">Storyboards, shots and metadata for each scene.</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-fg-muted">Scene #
                  <input
                    type="number"
                    min={1}
                    value={selectedScene.sceneNumber}
                    onChange={(event) => {
                      const sceneNumber = Math.max(1, Number(event.target.value) || 1);
                      updateScene(selectedScene.id, {
                        sceneNumber,
                        sceneCode: `SC${String(sceneNumber).padStart(3, '0')}`,
                      });
                    }}
                    className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 text-xs text-fg"
                  />
                </label>
                <label className="text-xs text-fg-muted">Scene Code
                  <input
                    value={selectedScene.sceneCode}
                    onChange={(event) => updateScene(selectedScene.id, { sceneCode: event.target.value })}
                    className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 text-xs text-fg"
                  />
                </label>
              </div>

              <label className="block text-xs text-fg-muted">Move to reel
                <select aria-label="Move scene to reel" className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 text-xs text-fg"
                  value={selectedScene.parked ? PARKED_KEY : selectedScene.reelId || ''}
                  onChange={event => moveSceneToBucket(selectedScene.id, { parked: event.target.value === PARKED_KEY, reelId: event.target.value === PARKED_KEY ? undefined : event.target.value })}>
                  {orderedReels.map(reel => <option key={reel.id} value={reel.id}>{reel.name}</option>)}
                  <option value={PARKED_KEY}>Parked / Omitted</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2" aria-label="Keyboard scene ordering controls">
                <button
                  type="button"
                  onClick={() => moveSelectedBy(-1)}
                  className="rounded border border-line bg-surface px-2 py-1 text-xs text-fg hover:border-accent disabled:opacity-40"
                  disabled={!sortedScenes.some((scene) => scene.parked === selectedScene.parked && scene.reelId === selectedScene.reelId && scene.order < selectedScene.order)}
                >
                  Move earlier
                </button>
                <button
                  type="button"
                  onClick={() => moveSelectedBy(1)}
                  className="rounded border border-line bg-surface px-2 py-1 text-xs text-fg hover:border-accent disabled:opacity-40"
                  disabled={!sortedScenes.some((scene) => scene.parked === selectedScene.parked && scene.reelId === selectedScene.reelId && scene.order > selectedScene.order)}
                >
                  Move later
                </button>
              </div>
              <label className="block text-xs text-fg-muted">Slugline
                <textarea
                  rows={3}
                  value={selectedScene.slugline}
                  onChange={(event) => updateScene(selectedScene.id, { slugline: event.target.value })}
                  className="mt-1 w-full rounded border border-line bg-surface px-2 py-1.5 text-xs text-fg"
                />
              </label>

              <label className="block text-xs text-fg-muted">VFX Label (e.g. CAF)
                <input
                  value={selectedScene.vfxLabel || ''}
                  onChange={(event) => updateScene(selectedScene.id, { vfxLabel: event.target.value })}
                  className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 text-xs text-fg"
                />
              </label>

              <label className="block text-xs text-fg-muted">Scene Notes
                <textarea
                  rows={2}
                  value={selectedScene.notes || ''}
                  onChange={(event) => updateScene(selectedScene.id, { notes: event.target.value })}
                  className="mt-1 w-full rounded border border-line bg-surface px-2 py-1.5 text-xs text-fg"
                />
              </label>

              <div className="space-y-2">
                <p className="text-xs text-fg-muted">Scene Still</p>
                <div className="h-28 rounded border border-line bg-surface overflow-hidden">
                  {selectedScene.imageUrl ? (
                    <img src={selectedScene.imageUrl} className="h-full w-full object-cover" alt={selectedScene.slugline} />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-xs text-fg-subtle">Placeholder</div>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => sceneImageInputRef.current?.click()}
                    className="rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg hover:border-accent"
                  >
                    Upload Still
                  </button>
                  <button
                    onClick={() => updateScene(selectedScene.id, { imageUrl: undefined })}
                    className="rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg-muted hover:text-fg"
                  >
                    Clear
                  </button>
                  <input
                    ref={sceneImageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      setSceneImageFromFile(selectedScene.id, event.target.files?.[0] || null);
                      event.currentTarget.value = '';
                    }}
                  />
                </div>
              </div>

              <div className="rounded border border-line bg-surface/60 p-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-fg-muted">Linked Project Shots</p>
                  <span className="text-[10px] text-fg-subtle">{(selectedScene.linkedShotNumbers || []).length}</span>
                </div>
                <div className="mt-2 max-h-24 overflow-auto flex flex-wrap gap-1">
                  {shotPrompts.length === 0 && <span className="text-[10px] text-fg-subtle">No ShotPrompts in the project.</span>}
                  {shotPrompts.map((shot) => {
                    const linked = (selectedScene.linkedShotNumbers || []).includes(shot.shot);
                    return (
                      <button
                        key={shot.shot}
                        onClick={() => linkShotNumber(selectedScene.id, shot.shot)}
                        className={`rounded border px-1.5 py-0.5 text-[10px] ${linked ? 'border-success/50 bg-success/20 text-success' : 'border-line text-fg-muted hover:text-fg'}`}
                        title={shot.description}
                      >
                        {shot.shot}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded border border-line bg-surface/60 p-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-fg-muted">Linked Concept References</p>
                  <span className="text-[10px] text-fg-subtle">{(selectedScene.linkedReferenceIds || []).length}</span>
                </div>
                <div className="mt-2 max-h-28 overflow-auto flex flex-wrap gap-1">
                  {references.length === 0 && <span className="text-[10px] text-fg-subtle">No concept references in the project.</span>}
                  {references.map((reference) => {
                    const linked = (selectedScene.linkedReferenceIds || []).includes(reference.id);
                    return (
                      <button
                        key={reference.id}
                        onClick={() => toggleReferenceLink(selectedScene.id, reference.id)}
                        className={`rounded border px-1.5 py-0.5 text-[10px] ${linked ? 'border-accent/50 bg-accent/20 text-accent' : 'border-line text-fg-muted hover:text-fg'}`}
                        title={reference.description || reference.name}
                      >
                        {reference.type.slice(0, 3).toUpperCase()} · {reference.name}
                      </button>
                    );
                  })}
                </div>
                {(selectedScene.linkedReferenceIds || []).length > 0 && (
                  <div className="mt-2 text-[10px] text-fg-subtle">
                    {selectedScene.linkedReferenceIds
                      ?.map((id) => referenceById.get(id)?.name)
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </div>

              <div className="rounded border border-line bg-surface/60 p-2 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-fg-muted">Storyboard / Shot Cards</p>
                  <button
                    onClick={() => addShotCard(selectedScene.id)}
                    className="rounded border border-line bg-surface px-2 py-0.5 text-[10px] text-fg-muted hover:border-accent"
                  >
                    + Shot
                  </button>
                </div>

                {selectedScene.shotCards.length === 0 && (
                  <p className="text-[10px] text-fg-subtle">No shot cards yet.</p>
                )}

                {selectedScene.shotCards.map((shot) => (
                  <div key={shot.id} className="rounded border border-line bg-surface p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={shot.code}
                        onChange={(event) => updateShotCard(selectedScene.id, shot.id, { code: event.target.value })}
                        className="w-[150px] rounded border border-line bg-panel px-1.5 py-0.5 text-[10px] text-accent"
                      />
                      <button
                        onClick={() => removeShotCard(selectedScene.id, shot.id)}
                        className="rounded border border-danger/40 bg-danger/20 px-1.5 py-0.5 text-[10px] text-danger"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      value={shot.title}
                      onChange={(event) => updateShotCard(selectedScene.id, shot.id, { title: event.target.value })}
                      placeholder="Shot title"
                      className="w-full rounded border border-line bg-panel px-1.5 py-1 text-[11px] text-fg"
                    />
                    <textarea
                      rows={2}
                      value={shot.notes || ''}
                      onChange={(event) => updateShotCard(selectedScene.id, shot.id, { notes: event.target.value })}
                      placeholder="Shot notes"
                      className="w-full rounded border border-line bg-panel px-1.5 py-1 text-[11px] text-fg-muted"
                    />
                    <div className="h-20 rounded border border-line bg-panel overflow-hidden">
                      {shot.imageUrl ? (
                        <img src={shot.imageUrl} className="h-full w-full object-cover" alt={shot.title} />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-[10px] text-fg-subtle">Shot Placeholder</div>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          setPendingShotImageTargetId(shot.id);
                          shotImageInputRef.current?.click();
                        }}
                        className="rounded border border-line bg-panel px-1.5 py-0.5 text-[10px] text-fg-muted"
                      >
                        Upload
                      </button>
                      <button
                        onClick={() => updateShotCard(selectedScene.id, shot.id, { imageUrl: undefined })}
                        className="rounded border border-line bg-panel px-1.5 py-0.5 text-[10px] text-fg-subtle"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                ))}

                <input
                  ref={shotImageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    const targetShotId = pendingShotImageTargetId;
                    if (targetShotId) {
                      setShotImageFromFile(selectedScene.id, targetShotId, event.target.files?.[0] || null);
                    }
                    setPendingShotImageTargetId(null);
                    event.currentTarget.value = '';
                  }}
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                {!selectedScene.parked ? (
                  <button
                    onClick={() => moveSceneToBucket(selectedScene.id, { parked: true })}
                    className="rounded border border-warn/40 bg-warn/20 px-3 py-1 text-xs text-warn"
                  >
                    Park Scene
                  </button>
                ) : (
                  <button
                    onClick={() => moveSceneToBucket(selectedScene.id, { parked: false, reelId: selectedScene.originalReelId || orderedReels[0]?.id })}
                    className="rounded border border-success/40 bg-success/20 px-3 py-1 text-xs text-success"
                  >
                    Restore to Reel
                  </button>
                )}
                <button
                  onClick={() => duplicateScene(selectedScene.id)}
                  className="rounded border border-line bg-surface px-3 py-1 text-xs text-fg"
                >
                  Duplicate
                </button>
                <button
                  onClick={() => removeScene(selectedScene.id)}
                  className="rounded border border-danger/40 bg-danger/20 px-3 py-1 text-xs text-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SceneWallWorkspace;
