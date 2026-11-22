// Checks every voice a batch needs before anything is spoken (see future-improve/voice-repos-research.md, C6): a run
// should never fail on line 40 because one speaker's engine was never set up. The checks themselves (is the desktop app
// there, is the Azure key set, is the server reachable by its settings) are passed in; this only decides who is asked and how
// the problems are worded. Pure code, so it runs under node's test runner.

export type VoiceUse = {
  /** Whose line it is (null: the page's own voice, or a line with no name). */
  who: string | null;
  /** The voice a character has locked, or null for the page's voice. */
  own: { engine: string; voice: string } | null;
};

/**
 * One sentence per problem, each naming the speaker whose voice it is; the same problem for the same speaker and engine is
 * reported once, and the page's voice is checked once however many lines use it.
 */
export const voiceSetupProblems = (
  uses: VoiceUse[],
  checkVoice: (engine: string, voice: string) => string | null,
  checkPageVoice: () => string | null,
): string[] => {
  const found: string[] = [];
  const seen = new Set<string>();
  const add = (key: string, text: string) => { if (!seen.has(key)) { seen.add(key); found.push(text); } };
  for (const use of uses.length ? uses : [{ who: null, own: null }]) {
    if (use.own) {
      const problem = checkVoice(use.own.engine, use.own.voice);
      if (problem) add(`${use.who ?? ''}|${use.own.engine}`, `${use.who ? `${use.who}'s voice` : 'A character voice'}: ${problem}`);
    } else {
      const problem = checkPageVoice();
      if (problem) add('page', problem);
    }
  }
  return found;
};
