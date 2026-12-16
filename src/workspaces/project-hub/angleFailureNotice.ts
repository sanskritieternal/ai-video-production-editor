// "Generate All Angles" runs one character after another and used to log a failure to the console only, so a character
// with no angles looked like a character the button had skipped (APP-934). This turns the per-character results into one
// plain message for the page.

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

const clip = (text: string, limit = 140) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean;
};

/** One sentence per character that had a problem, or an empty string when every angle was made. */
export const describeAngleFailures = (reports: ReadonlyArray<AngleRunReport>): string => {
  const lines: string[] = [];
  for (const report of reports) {
    const failedAll = Boolean(report.error) || (report.asked > 0 && report.failed.length >= report.asked);
    if (failedAll) {
      const reason = report.error || report.failed[0]?.message || '';
      lines.push(`${report.name}: no angles were made${reason ? ` (${clip(reason)})` : ''}.`);
    } else if (report.failed.length > 0) {
      const labels = report.failed.map((item) => item.label).join(', ');
      const reason = report.failed[0]?.message;
      lines.push(`${report.name}: ${report.failed.length} of ${report.asked} angles failed (${labels})${reason ? `: ${clip(reason)}` : ''}.`);
    }
  }
  return lines.length > 0 ? `Some angles could not be made. ${lines.join(' ')}` : '';
};
