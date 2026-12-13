/** The three beats of a 90-second microdrama screenplay, as a bar (plan 96 stage 6). Pure, so a test can check it. */
export type BeatId = 'hook' | 'escalation' | 'freeze';

export interface BeatSegment {
  id: BeatId;
  label: string;
  /** Start and end second of the beat. */
  from: number;
  to: number;
  /** Share of the whole 90 seconds, in percent. */
  widthPercent: number;
  /** True when the beat's checklist item passes. */
  done: boolean;
}

export const MICRODRAMA_LENGTH_SECONDS = 90;
/** The climax reversal the screenplay must reach, in seconds. */
export const REVERSAL_SECOND = 40;

export function buildBeatSegments(pass: { hook: boolean; escalation: boolean; freeze: boolean }): BeatSegment[] {
  const parts: Array<Omit<BeatSegment, 'widthPercent' | 'done'>> = [
    { id: 'hook', label: 'Hook', from: 0, to: 15 },
    { id: 'escalation', label: 'Escalation', from: 15, to: 60 },
    { id: 'freeze', label: 'Freeze', from: 60, to: 90 },
  ];
  return parts.map((part) => ({
    ...part,
    widthPercent: ((part.to - part.from) / MICRODRAMA_LENGTH_SECONDS) * 100,
    done: pass[part.id],
  }));
}

export const reversalPositionPercent = (): number => (REVERSAL_SECOND / MICRODRAMA_LENGTH_SECONDS) * 100;
