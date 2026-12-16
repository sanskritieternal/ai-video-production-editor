// "Generate All Angles" runs one character after another and used to log a failure to the console only, so a character
// with no angles looked like a character the button had skipped (APP-934). This turns the per-character results into one
// plain message for the page. The page's error banner shortens any text to about 200 characters, so characters that
// failed for the same reason are named together and the reason is said once.

export type AngleRunReport = {
  /** The character's name. */
  name: string;
  /** How many angles were asked for. */
  asked: number;
  /** The angles that did not come back, each with the reason. */
  failed: ReadonlyArray<{ label: string; message: string }>;
  /** Set when the whole character stopped with an error (nothing was made). */
  error?: string;
};

const clip = (text: string, limit = 100) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
};

// generateAnglesForCharacter wraps the first reason in this prefix; the message already says no angles were made.
const plainReason = (text: string) => clip(String(text || '').replace(/^No angles were generated:?\s*/i, ''));
const endSentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** Names for one group; a long list is cut after four so the message stays short. */
const nameList = (names: string[]) => (names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', '));

/**
 * One short message for the page, or an empty string when every angle was made. A character that lost every angle is
 * named plainly; one that lost only some is named with the count and the angles ("Pip (1 of 4: Back)").
 */
export const describeAngleFailures = (reports: ReadonlyArray<AngleRunReport>): string => {
  const groups = new Map<string, string[]>();
  for (const report of reports) {
    const failedAll = Boolean(report.error) || (report.asked > 0 && report.failed.length >= report.asked);
    if (!failedAll && report.failed.length === 0) continue;
    const reason = plainReason(report.error || report.failed[0]?.message || '');
    const label = failedAll ? report.name : `${report.name} (${report.failed.length} of ${report.asked}: ${report.failed.map((item) => item.label).join(', ')})`;
    groups.set(reason, [...(groups.get(reason) || []), label]);
  }
  if (groups.size === 0) return '';
  const parts = [...groups.entries()].map(([reason, names]) => (reason ? `${nameList(names)}: ${endSentence(reason)}` : endSentence(nameList(names))));
  return `Some angles could not be made. ${parts.join(' ')}`;
};
