// A short memory of what the voices already said: pressing Speak again after changing one line makes only that line
// again. Each entry is one piece of text in one voice with one set of settings (and one "take"); it lives until the
// editor is closed, and the oldest are dropped when the memory is full. Nothing here is saved to disk.

export type CacheKeyParts = {
  engine: string;
  voice: string;
  rate: number;
  pitch: number;
  volume: number;
  /** The text exactly as the voice receives it (pronunciation fixes included). */
  text: string;
  /** "New take" raises this to force a fresh recording of the same text. */
  take?: number;
  /** Tells servers apart that share voice names (the custom server's address and model). */
  server?: string;
  /** An ElevenLabs voice's changes of speed, stability and style for this line (a mood): another change is another recording. */
  expression?: string;
  /** The ElevenLabs model: the same words in another model are another recording. */
  model?: string;
  /** How Gemini was told to say the line, or the audio tags an Eleven v3 voice was sent (a mood): another instruction is another recording. */
  style?: string;
  /** What the user set for an ElevenLabs voice on the page (speed, stability, similarity, style, speaker boost): another setting is another recording. */
  tuning?: string;
};

export const partKey = (parts: CacheKeyParts): string =>
  JSON.stringify([parts.engine, parts.voice, parts.rate, parts.pitch, parts.volume, parts.take || 0, parts.server || '', parts.expression || '', parts.model || '', parts.style || '', parts.tuning || '', parts.text]);

/** Engines whose answer can differ each time, so a "new take" can sound different. The others repeat exactly. */
export const takesVary = (engine: string): boolean => engine !== 'edge' && engine !== 'azure' && engine !== 'windows' && engine !== 'local';

export class ClipCache<T extends { url: string }> {
  private entries = new Map<string, T>();
  private used = 0;
  private readonly maxSize: number;
  private readonly sizeOf: (item: T) => number;

  /** `maxSize` counts characters of the audio address (a data URL is about 1.4 times the audio). */
  constructor(maxSize = 96_000_000, sizeOf: (item: T) => number = (item) => item.url.length) {
    this.maxSize = maxSize;
    this.sizeOf = sizeOf;
  }

  get size() { return this.entries.size; }

  has(key: string): boolean { return this.entries.has(key); }

  /** The entry, now the newest. */
  get(key: string): T | undefined {
    const item = this.entries.get(key);
    if (item) { this.entries.delete(key); this.entries.set(key, item); }
    return item;
  }

  set(key: string, item: T): void {
    const size = this.sizeOf(item);
    if (size > this.maxSize) return;
    const old = this.entries.get(key);
    if (old) { this.used -= this.sizeOf(old); this.entries.delete(key); }
    this.entries.set(key, item);
    this.used += size;
    for (const [oldest, value] of this.entries) {
      if (this.used <= this.maxSize) break;
      if (oldest === key) continue;
      this.entries.delete(oldest);
      this.used -= this.sizeOf(value);
    }
  }

  clear(): void { this.entries.clear(); this.used = 0; }
}
