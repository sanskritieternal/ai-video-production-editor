/**
 * Tools panel definition: tool ids, German labels, groups (flyouts) and the
 * single-key shortcuts. Shift+key cycles through a group like Photoshop.
 */

export type ToolId =
  | 'move'
  | 'marquee-rect' | 'marquee-ellipse'
  | 'lasso' | 'lasso-poly'
  | 'object-select' | 'magic-wand' | 'select-brush'
  | 'crop'
  | 'eyedropper'
  | 'spot-heal'
  | 'brush'
  | 'clone-stamp'
  | 'eraser'
  | 'gradient'
  | 'dodge' | 'burn'
  | 'text'
  | 'hand'
  | 'zoom';

export type ToolInfo = { id: ToolId; label: string; hint: string; cursor: string };

export const TOOL_INFO: Record<ToolId, ToolInfo> = {
  move: { id: 'move', label: 'Move tool', hint: 'Drag the active layer; arrow keys move by 1 px (Shift: 10 px).', cursor: 'move' },
  'marquee-rect': { id: 'marquee-rect', label: 'Rectangular Marquee tool', hint: 'Drag to select. Shift constrains to a square or adds; Alt draws from center or subtracts.', cursor: 'crosshair' },
  'marquee-ellipse': { id: 'marquee-ellipse', label: 'Elliptical Marquee tool', hint: 'Drag to select an ellipse. Shift constrains to a circle; Alt draws from center.', cursor: 'crosshair' },
  lasso: { id: 'lasso', label: 'Lasso tool', hint: 'Draw freehand around an area.', cursor: 'crosshair' },
  'lasso-poly': { id: 'lasso-poly', label: 'Polygonal Lasso tool', hint: 'Place points; double-click or press Enter to close the selection.', cursor: 'crosshair' },
  'object-select': { id: 'object-select', label: 'Object Selection tool (AI)', hint: 'Select the subject with AI background removal (Replicate).', cursor: 'crosshair' },
  'select-brush': { id: 'select-brush', label: 'Selection Brush tool', hint: 'Paint the selection over the picture; Alt paints it away. Then describe the change and press Generate: only the painted area changes.', cursor: 'crosshair' },
  'magic-wand': { id: 'magic-wand', label: 'Magic Wand tool', hint: 'Click selects similar colors. Shift adds, Alt subtracts.', cursor: 'crosshair' },
  crop: { id: 'crop', label: 'Crop tool', hint: 'Drag handles, press Enter to apply, or Esc to cancel.', cursor: 'crosshair' },
  eyedropper: { id: 'eyedropper', label: 'Eyedropper tool', hint: 'Click picks up the foreground color; Alt+click picks up the background color.', cursor: 'crosshair' },
  'spot-heal': { id: 'spot-heal', label: 'Spot Healing Brush (AI)', hint: 'Paint over an unwanted area, then choose Repair to reconstruct it with AI.', cursor: 'none' },
  brush: { id: 'brush', label: 'Brush tool', hint: 'Paints the foreground color on the active layer. [ and ] change size.', cursor: 'none' },
  'clone-stamp': { id: 'clone-stamp', label: 'Clone Stamp tool', hint: 'Alt-click to set the source, then paint.', cursor: 'none' },
  eraser: { id: 'eraser', label: 'Eraser tool', hint: 'Erases pixels from the active layer to transparency.', cursor: 'none' },
  gradient: { id: 'gradient', label: 'Gradient tool', hint: 'Drag a foreground-to-background gradient within the selection.', cursor: 'crosshair' },
  dodge: { id: 'dodge', label: 'Dodge tool', hint: 'Lightens areas.', cursor: 'none' },
  burn: { id: 'burn', label: 'Burn tool', hint: 'Darkens areas.', cursor: 'none' },
  text: { id: 'text', label: 'Horizontal Type tool', hint: 'Click to create a text layer; click on text to edit it. Esc exits.', cursor: 'text' },
  hand: { id: 'hand', label: 'Hand tool', hint: 'Pan the view; you can also hold Space.', cursor: 'grab' },
  zoom: { id: 'zoom', label: 'Zoom tool', hint: 'Click to zoom in; Alt+click to zoom out.', cursor: 'zoom-in' },
};

export type ToolGroup = { id: string; key: string; tools: ToolId[] };

/** Order of the single-column tools panel; `gap` draws a divider before the group. */
export const TOOL_GROUPS: Array<ToolGroup & { gap?: boolean }> = [
  { id: 'move', key: 'V', tools: ['move'] },
  { id: 'marquee', key: 'M', tools: ['marquee-rect', 'marquee-ellipse'] },
  { id: 'lasso', key: 'L', tools: ['lasso', 'lasso-poly'] },
  { id: 'select', key: 'W', tools: ['object-select', 'magic-wand', 'select-brush'] },
  { id: 'crop', key: 'C', tools: ['crop'] },
  { id: 'eyedropper', key: 'I', tools: ['eyedropper'], gap: true },
  { id: 'heal', key: 'J', tools: ['spot-heal'] },
  { id: 'brush', key: 'B', tools: ['brush'] },
  { id: 'stamp', key: 'S', tools: ['clone-stamp'] },
  { id: 'eraser', key: 'E', tools: ['eraser'] },
  { id: 'gradient', key: 'G', tools: ['gradient'] },
  { id: 'dodge', key: 'O', tools: ['dodge', 'burn'] },
  { id: 'type', key: 'T', tools: ['text'], gap: true },
  { id: 'hand', key: 'H', tools: ['hand'], gap: true },
  { id: 'zoom', key: 'Z', tools: ['zoom'] },
];

export const groupOfTool = (tool: ToolId) => TOOL_GROUPS.find((group) => group.tools.includes(tool))!;

/**
 * Resolve a key press to a tool. Same group + Shift cycles; otherwise the
 * last-used tool of that group is selected (like Photoshop's flyouts).
 */
export function toolForShortcut(
  key: string,
  shift: boolean,
  current: ToolId,
  lastUsed: Partial<Record<string, ToolId>> = {},
): ToolId | null {
  const group = TOOL_GROUPS.find((g) => g.key === key.toUpperCase());
  if (!group) return null;
  const inGroup = group.tools.includes(current);
  if (inGroup && shift && group.tools.length > 1) {
    const next = (group.tools.indexOf(current) + 1) % group.tools.length;
    return group.tools[next];
  }
  if (inGroup) return current;
  const remembered = lastUsed[group.id];
  return remembered && group.tools.includes(remembered) ? remembered : group.tools[0];
}

export const PAINT_TOOLS: ToolId[] = ['brush', 'eraser', 'clone-stamp', 'dodge', 'burn', 'spot-heal', 'select-brush'];
export const SELECTION_TOOLS: ToolId[] = ['marquee-rect', 'marquee-ellipse', 'lasso', 'lasso-poly', 'object-select', 'magic-wand'];
export const isPaintTool = (tool: ToolId) => PAINT_TOOLS.includes(tool);
export const isSelectionTool = (tool: ToolId) => SELECTION_TOOLS.includes(tool);
/** Tools that write pixels into the active raster layer. */
export const writesPixels = (tool: ToolId) => ['brush', 'eraser', 'clone-stamp', 'dodge', 'burn', 'gradient'].includes(tool);
