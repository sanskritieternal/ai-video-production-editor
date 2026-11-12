/** Keep editorial metadata and offscreen audio from adding subjects to a still. */
export function storyboardFrameInstruction(description: string): string {
  const action = description.match(/^ACTION:\s*(.+)$/im)?.[1]?.trim();
  if (!action) return '';
  return `Authoritative visual action for this frame: ${action}\nDepict only the subjects described as visible in that action. Character references establish identity only; do not add their subjects to an insert or empty landscape. Audio cues may be offscreen and must not add visible subjects. Do not reproduce reference composition or production notes.`;
}
