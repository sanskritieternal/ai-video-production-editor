import React, { useState } from 'react';
import type { StoryBible } from '../types';
import { notify } from '../services/appDialogs';
import { PLATFORM_IDS, PLATFORM_PROFILES, platformProfile, type PlatformId, type VideoFacts } from '../services/socialPlatforms';
import { chosenPlatforms, entryFor, readinessFor, setChosen, updateEntry, type PlatformEntry } from '../services/publishPlan';
import { canWritePackages, writePackage } from '../services/publishPackageFiles';

type Props = {
  storyBible: StoryBible;
  setStoryBible: React.Dispatch<React.SetStateAction<StoryBible>>;
  /** The project folder on disk. Packages are written into it, so a project that is not saved yet cannot export. */
  projectPath?: string;
  projectName: string;
};

type ProbeBridge = {
  probeVideo?: (payload: { filePath: string }) => Promise<{ ok: boolean; duration?: number; width?: number; height?: number; error?: string }>;
};
type ElectronProbe = { window?: { electron?: { analysisTools?: ProbeBridge; publishFiles?: { pickVideo: () => Promise<{ path: string; name: string; bytes: number } | null> } } } };

const shapeOf = (width?: number, height?: number): VideoFacts['format'] => {
  if (!width || !height) return null;
  if (height > width) return 'vertical';
  if (width > height) return 'horizontal';
  return 'square';
};

const nameOf = (path: string) => path.split(/[\\/]/).pop() || path;

/** Makes the video's facts from ffmpeg's reading and the file size. Returns what could be read, and says what could not. */
const readVideo = async (filePath: string, bytes: number): Promise<{ facts: VideoFacts; error?: string }> => {
  const probe = (globalThis as ElectronProbe).window?.electron?.analysisTools?.probeVideo;
  const facts: VideoFacts = { megabytes: bytes / 1_000_000 };
  if (!probe) return { facts, error: 'The video could not be read here; length and shape are not checked.' };
  const result = await probe({ filePath });
  if (!result.ok) return { facts, error: result.error || 'The video could not be read; length and shape are not checked.' };
  return { facts: { ...facts, seconds: result.duration ?? null, format: shapeOf(result.width, result.height) } };
};

export const PublishPlanPanel: React.FC<Props> = ({ storyBible, setStoryBible, projectPath, projectName }) => {
  const [busy, setBusy] = useState<PlatformId | null>(null);
  const plan = storyBible.publishPlan;
  const details = storyBible.publishDetails;
  const caption = details?.description || '';
  const hashtags = details?.tags || [];
  const chosen = chosenPlatforms(plan);
  const canWrite = canWritePackages();

  const change = (id: PlatformId, next: Partial<PlatformEntry>) => {
    setStoryBible((prev) => ({ ...prev, publishPlan: updateEntry(prev.publishPlan, id, next) }));
  };

  const toggle = (id: PlatformId, on: boolean) => {
    setStoryBible((prev) => ({ ...prev, publishPlan: setChosen(prev.publishPlan, id, on) }));
  };

  const pickVideo = async (id: PlatformId) => {
    const picker = (globalThis as ElectronProbe).window?.electron?.publishFiles?.pickVideo;
    if (!picker) { notify('Choosing a video needs the desktop app.', { tone: 'warning' }); return; }
    try {
      const picked = await picker();
      if (!picked) return;
      const { facts, error } = await readVideo(picked.path, picked.bytes);
      change(id, { videoPath: picked.path, video: facts });
      if (error) notify(error, { tone: 'warning' });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The video could not be chosen.', { tone: 'warning' });
    }
  };

  const exportOne = async (id: PlatformId) => {
    setBusy(id);
    try {
      const entry = entryFor(plan, id);
      const written = await writePackage(projectPath, {
        projectName,
        platform: id,
        entry,
        details,
        videoName: entry.videoPath ? nameOf(entry.videoPath) : undefined,
        videoPath: entry.videoPath,
        madeAt: new Date().toLocaleString(),
      });
      change(id, { exportedAt: new Date().toISOString(), exportFolder: written.folder });
      notify(`${platformProfile(id).name} package written to ${written.folder}.`, { tone: 'success' });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'The package could not be written.', { tone: 'warning' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="pk-card mb-4" aria-label="Platforms and schedule" data-publish-plan>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-fg">Platforms and schedule</h3>
          <p className="text-xs text-fg-muted">
            Tick the platforms this film goes to, set a time, and choose the finished video. Export writes a folder per platform into the project (Export/…) with the caption, tags and a readme. Nothing is posted from here.
          </p>
        </div>
        <span className="text-xs text-fg-muted">{chosen.length} of {PLATFORM_IDS.length} chosen</span>
      </div>
      {!projectPath && (
        <p className="text-xs text-fg-subtle" style={{ marginTop: 8 }}>Save the project first: an export package is written into its folder.</p>
      )}
      {!details?.description && (
        <p className="text-xs text-fg-subtle" style={{ marginTop: 4 }}>No description yet. Write it on the Marketing step, then export.</p>
      )}
      <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
        {PLATFORM_PROFILES.map((profile) => {
          const entry = entryFor(plan, profile.id);
          const on = entry.chosen;
          const readiness = on ? readinessFor(profile.id, entry, { caption, hashtags }) : null;
          return (
            <div key={profile.id} className="text-xs bg-panel p-2 rounded border border-line-strong" data-platform={profile.id} style={{ display: 'grid', gap: 6 }}>
              <label className="flex items-center gap-2 text-fg">
                <input type="checkbox" checked={on} aria-label={`Post to ${profile.name}`} onChange={(event) => toggle(profile.id, event.target.checked)} />
                <span className="font-semibold">{profile.name}</span>
                {profile.directPost === 'export-only' && <span className="text-fg-subtle">export only</span>}
                {entry.uploadedAt && <span className="text-fg-muted">uploaded {new Date(entry.uploadedAt).toLocaleDateString()}</span>}
              </label>
              {on && (
                <div style={{ display: 'grid', gap: 6, paddingLeft: 22 }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-fg-muted">
                      When
                      <input type="datetime-local" className="app-input" aria-label={`${profile.name} time`} value={entry.scheduledAt || ''} onChange={(event) => change(profile.id, { scheduledAt: event.target.value || undefined })} />
                    </label>
                    <button type="button" className="app-button app-secondary" disabled={busy === profile.id} onClick={() => { void pickVideo(profile.id); }}>
                      {entry.videoPath ? 'Choose another video' : 'Choose video'}
                    </button>
                    {entry.videoPath && (
                      <span className="text-fg-muted">
                        {nameOf(entry.videoPath)}{entry.video?.seconds ? ` · ${Math.round(entry.video.seconds)} s` : ''}{entry.video?.format ? ` · ${entry.video.format}` : ''}
                      </span>
                    )}
                  </div>
                  {readiness && (
                    <ul className="flex flex-wrap gap-2" aria-label={`${profile.name} checklist`} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                      {readiness.checks.filter((check) => check.key !== 'uploaded').map((check) => (
                        <li key={check.key} className={check.done ? 'text-fg' : 'text-fg-subtle'} title={check.done ? undefined : check.reason}>
                          {check.done ? '✓' : '○'} {check.label}
                        </li>
                      ))}
                    </ul>
                  )}
                  {readiness && readiness.problems.length > 0 && (
                    <ul style={{ margin: '0 0 0 16px', listStyle: 'disc' }} className="text-fg-muted">
                      {readiness.problems.map((problem) => <li key={problem}>{problem}</li>)}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="app-button app-secondary"
                      disabled={!projectPath || !canWrite || busy === profile.id || !entry.videoPath}
                      onClick={() => { void exportOne(profile.id); }}
                    >
                      {busy === profile.id ? 'Writing…' : entry.exportedAt ? 'Export again' : 'Export package'}
                    </button>
                    {entry.exportFolder && <span className="text-fg-muted">in {entry.exportFolder}{entry.exportedAt ? ` · ${new Date(entry.exportedAt).toLocaleString()}` : ''}</span>}
                    {entry.uploadedAt ? (
                      <button type="button" className="app-button app-secondary" onClick={() => change(profile.id, { uploadedAt: undefined })}>Not uploaded yet</button>
                    ) : (
                      <button type="button" className="app-button app-secondary" onClick={() => change(profile.id, { uploadedAt: new Date().toISOString() })}>Mark uploaded</button>
                    )}
                  </div>
                  {readiness && !readiness.ready && (
                    <p className="text-fg-subtle">Not ready yet: {readiness.checks.find((check) => check.key !== 'uploaded' && !check.done)?.reason}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PublishPlanPanel;
