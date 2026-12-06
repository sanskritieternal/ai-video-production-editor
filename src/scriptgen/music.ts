// Music styles: a list the user edits in Library > Music styles. A style holds the words that go into a shot's music cue.
// The old generator folder has no such list, so the app starts with a short set of its own that can be changed or deleted.
import type { ScriptGenStore } from './store.ts';
import type { MusicStyle } from './types.ts';

type Starter = { id: string; name: string; group: string; words: string; moods: string[]; suitsNiches: string[] };

// Written for a background bed under a voice: instrumental, steady, no singing (the same rule the reel music assistant uses).
export const STARTER_MUSIC: Starter[] = [
  { id: 'soft-flute', name: 'Soft flute', group: 'Calm and warm', words: 'soft bamboo flute, slow, warm, no vocals', moods: ['calm', 'warm', 'reverent'], suitsNiches: ['Sanatan', 'Ayurveda', 'Nature_Earth_Environment', 'Travel_Geography'] },
  { id: 'warm-piano', name: 'Warm piano', group: 'Calm and warm', words: 'gentle solo piano, slow, intimate, no vocals', moods: ['calm', 'reflective', 'tender'], suitsNiches: ['Psychology_Society', 'Health_Medicine', 'Education_Careers', 'Arts_Culture'] },
  { id: 'ambient-pad', name: 'Ambient pad', group: 'Calm and warm', words: 'slow ambient synth pad, wide and quiet, no beat, no vocals', moods: ['calm', 'dreamy', 'quiet'], suitsNiches: ['Future_Speculative', 'Science_Math_Space', 'AI_Software_Tech', 'Ayurveda'] },
  { id: 'epic-orchestral', name: 'Epic orchestral', group: 'Big and dramatic', words: 'rising orchestral strings and low drums, slow build, grand, no vocals', moods: ['epic', 'heroic', 'tense'], suitsNiches: ['History_Archaeology', 'Sports_Games', 'Film_Media', 'Sanatan', 'Security_Crime'] },
  { id: 'dark-drone', name: 'Dark drone', group: 'Big and dramatic', words: 'low dark drone, sparse pulses, uneasy, no melody, no vocals', moods: ['dark', 'tense', 'mystery'], suitsNiches: ['Security_Crime', 'Future_Speculative', 'Government_Law', 'History_Archaeology'] },
  { id: 'lofi-beat', name: 'Lo-fi beat', group: 'Light and modern', words: 'soft lo-fi beat, mellow keys, steady, relaxed, no vocals', moods: ['relaxed', 'modern', 'steady'], suitsNiches: ['AI_Software_Tech', 'Business_Finance', 'Design_Crafts', 'Education_Careers'] },
  { id: 'light-acoustic', name: 'Light acoustic guitar', group: 'Light and modern', words: 'light acoustic guitar, steady and friendly, medium tempo, no vocals', moods: ['friendly', 'bright', 'hopeful'], suitsNiches: ['Food_Agriculture', 'Home_Lifestyle', 'Pets', 'Cartoon', 'Travel_Geography'] },
  { id: 'sitar-tabla', name: 'Sitar and tabla', group: 'Indian traditional', words: 'slow sitar with soft tabla, warm, unhurried, no vocals', moods: ['warm', 'reverent', 'earthy'], suitsNiches: ['Sanatan', 'Arts_Culture', 'Food_Agriculture', 'Travel_Geography'] },
];

/** The starter styles as items made in the app. */
export const starterMusicItems = (now: string): MusicStyle[] => STARTER_MUSIC.map((entry) => ({
  id: entry.id, name: entry.name, origin: 'user', edited: false, createdAt: now, updatedAt: now,
  group: entry.group, words: entry.words, moods: entry.moods, suitsNiches: [...entry.suitsNiches],
}));

/** Writes the starter styles once (when the music list was never filled). Returns true when it wrote anything. */
export const seedMusicIfNeeded = async (store: ScriptGenStore, now: string = new Date().toISOString()): Promise<boolean> => {
  const settings = await store.getSettings();
  if (settings.musicSeeded) return false;
  if ((await store.music.list()).length === 0) for (const item of starterMusicItems(now)) await store.music.put(item);
  await store.saveSettings({ ...(await store.getSettings()), musicSeeded: true });
  return true;
};

/** The text a shot's music cue gets when this style is chosen. */
export const musicCueFor = (style: Pick<MusicStyle, 'words' | 'name'>): string => (style.words.trim() || style.name).replace(/\s+/g, ' ').trim();

/** The style whose cue words the field holds now, or null when the text is the user's own (or empty). */
export const musicStyleOfCue = (styles: Array<Pick<MusicStyle, 'id' | 'words' | 'name'>>, cue: string): string | null => {
  const text = cue.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return styles.find((style) => musicCueFor(style) === text)?.id ?? null;
};

/** The cue the field gets when a style is picked; null (Write my own) leaves the text as it is for the user to edit. */
export const cueAfterPicking = (styles: Array<Pick<MusicStyle, 'id' | 'words' | 'name'>>, pickedId: string, current: string): string => {
  const style = styles.find((entry) => entry.id === pickedId);
  return style ? musicCueFor(style) : current;
};

/** Styles suggested for a niche first, then the rest. */
export const musicForNiche = (styles: MusicStyle[], nicheId: string): { suggested: MusicStyle[]; others: MusicStyle[] } => ({
  suggested: styles.filter((style) => style.suitsNiches.includes(nicheId)),
  others: styles.filter((style) => !style.suitsNiches.includes(nicheId)),
});

/** Splits a comma or line separated text into clean tags (no empty ones, no repeats). */
export const tagsOf = (text: string): string[] => [...new Set(text.split(/[,\n]/).map((tag) => tag.trim()).filter(Boolean))];

/** Plain sentences about what is wrong with a style, or an empty list. */
export const musicProblems = (style: Pick<MusicStyle, 'name' | 'words'>): string[] => [
  ...(style.name.trim() ? [] : ['Give the style a name.']),
  ...(style.words.trim() ? [] : ['Write the words for the music cue.']),
];

export const newMusicStyle = (id: string, name: string, now: string): MusicStyle => ({
  id, name, origin: 'user', edited: false, createdAt: now, updatedAt: now, group: '', words: '', moods: [], suitsNiches: [],
});
