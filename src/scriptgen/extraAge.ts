/** Whole days since a YYYY-MM-DD date, or null when the date is empty or unreadable. Never negative. */
export const limitsAgeDays = (checkedOn: string, today: Date): number | null => {
  const match = checkedOn.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const then = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(then)) return null;
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((now - then) / 86_400_000));
};
