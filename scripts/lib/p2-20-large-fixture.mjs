import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const P2_20_FIXTURE_PROFILE = Object.freeze({
  id: 'p2-20-large-interactions-v1',
  timelineClips: 600,
  moodboardItems: 600,
});

export const expandP220Fixture = (projectFolder) => {
  const filePath = join(projectFolder, 'project.json');
  const project = JSON.parse(readFileSync(filePath, 'utf8'));
  const mediaIds = (project.mediaItems || []).map((item) => item.id).filter(Boolean);
  if (mediaIds.length === 0) throw new Error('P2-20 fixture needs at least one media item.');
  project.timelineTracks = Array.isArray(project.timelineTracks) && project.timelineTracks.length
    ? project.timelineTracks
    : [{ id: 'video-1', type: 'video', isLocked: false, isMuted: false }];
  const trackId = project.timelineTracks.find((track) => track.type === 'video')?.id || project.timelineTracks[0].id;
  project.timelineClips = Array.from({ length: P2_20_FIXTURE_PROFILE.timelineClips }, (_, index) => ({
    id: `p2-20-clip-${String(index).padStart(4, '0')}`,
    mediaId: mediaIds[index % mediaIds.length],
    trackId,
    start: index * 2,
    end: (index + 1) * 2,
    duration: 2,
    speed: 1,
    sourceIn: 0,
    sourceOut: 2,
    effect: null,
    effects: [],
    updatedAt: '2026-11-12T00:00:00.000Z',
  }));
  project.storyBible ||= {};
  project.storyBible.categorizedMoodboard = {
    categories: [{ id: 'p2-20-board', label: 'P2-20 performance board', icon: '🧪', description: 'Deterministic performance fixture' }],
    connectors: [],
    items: Array.from({ length: P2_20_FIXTURE_PROFILE.moodboardItems }, (_, index) => ({
      id: `p2-20-note-${String(index).padStart(4, '0')}`,
      kind: 'note',
      categoryId: 'p2-20-board',
      text: `Performance note ${index + 1}`,
      color: ['#fff3a3', '#ffd6a5', '#caffbf', '#bde0fe'][index % 4],
      layout: { x: (index % 30) * 230, y: Math.floor(index / 30) * 170, width: 200, height: 130, zIndex: index + 1 },
    })),
  };
  writeFileSync(filePath, `${JSON.stringify(project)}\n`);
  return { ...P2_20_FIXTURE_PROFILE, projectBytes: readFileSync(filePath).byteLength };
};
