/** What the Vivid Home page counts, from the open project and the job history. Pure, tested in Node. */
import type { ShotPrompt, Workspace } from '../types';
import type { TaskKind, TaskRecord } from './taskCenter';

export type FilmStep = { id: 'pictures' | 'video' | 'timeline'; label: string; done: number; total: number; percent: number };

const percent = (done: number, total: number) => (total ? Math.round((Math.min(done, total) / total) * 100) : 0);

export function filmSteps(shots: Pick<ShotPrompt, 'imageUrl' | 'videoUrl'>[], timelineClipCount: number): FilmStep[] {
  const total = shots.length;
  const pictures = shots.filter((shot) => shot.imageUrl).length;
  const video = shots.filter((shot) => shot.videoUrl).length;
  return [
    { id: 'pictures', label: 'Pictures', done: pictures, total, percent: percent(pictures, total) },
    { id: 'video', label: 'Video', done: video, total, percent: percent(video, total) },
    { id: 'timeline', label: 'Timeline', done: Math.min(timelineClipCount, total), total, percent: percent(timelineClipCount, total) },
  ];
}

export type WaitingItem = {
  id: string;
  kind: TaskKind | 'key';
  title: string;
  detail: string;
  action: string;
  /** Where the button goes; 'settings' opens Settings, 'retry' retries the task. */
  target: Workspace | 'settings' | 'retry';
  taskId?: string;
};

export function waitingItems(input: {
  shots: Pick<ShotPrompt, 'imageUrl' | 'videoUrl'>[];
  tasks: TaskRecord[];
  apiKeyReady: boolean;
}): WaitingItem[] {
  const items: WaitingItem[] = [];
  if (!input.apiKeyReady) {
    items.push({ id: 'key', kind: 'key', title: 'Add a provider key', detail: 'Nothing can be generated with a hosted model until one is set.', action: 'Open Settings', target: 'settings' });
  }
  for (const task of input.tasks.filter((t) => t.status === 'failed').slice(0, 3)) {
    items.push({
      id: task.id, taskId: task.id, kind: task.kind, title: task.label, detail: task.error || task.message || 'The job failed.',
      action: task.retry ? 'Retry' : 'Open', target: task.retry ? 'retry' : ((task.workspaceId as Workspace | undefined) ?? 'PROJECT'),
    });
  }
  const noPicture = input.shots.filter((shot) => !shot.imageUrl && !shot.videoUrl).length;
  const noVideo = input.shots.filter((shot) => shot.imageUrl && !shot.videoUrl).length;
  const plural = (n: number) => (n === 1 ? 'shot' : 'shots');
  if (noPicture) items.push({ id: 'pictures', kind: 'image', title: `${noPicture} ${plural(noPicture)} without a picture`, detail: 'In the open project', action: 'Open shots', target: 'PROJECT' });
  if (noVideo) items.push({ id: 'video', kind: 'video', title: `${noVideo} ${plural(noVideo)} ready to film`, detail: 'They have a picture and no clip yet', action: 'Open shots', target: 'PROJECT' });
  return items;
}

export const greeting = (hour: number): string => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

/** Where a time sits on a 24 hour dial, in degrees clockwise from midnight. */
export const dialAngle = (time: number): number => {
  const date = new Date(time);
  return ((date.getHours() * 60 + date.getMinutes()) / 1440) * 360;
};
