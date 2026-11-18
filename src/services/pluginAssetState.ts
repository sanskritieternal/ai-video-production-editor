/**
 * What a plugin file row should say and offer. Kept free of browser and
 * storage code so it can be tested on its own.
 */

export type PluginAssetRowKind = 'lut' | 'dctl' | 'ofx' | 'installer' | 'preset' | 'script' | 'doc' | 'other';

export type PluginAssetRow = {
  /** Text on the save/download link. */
  saveLabel: string;
  /** A short state chip, when there is something to say. */
  state?: string;
  /** What the in-app button does, if the editor can use the file itself. */
  colorAction?: 'add' | 'remove';
};

/** LUTs fetched automatically when a plugin is installed. The rest are added one at a time. */
export const MAX_INSTALL_LUTS = 24;

export const pluginLutId = (pluginId: string, assetId: string) => `${pluginId}:${assetId}`;

export const describePluginAsset = (
  asset: { id: string; kind: PluginAssetRowKind },
  context: { pluginId: string; installed: boolean; addedLutIds: ReadonlySet<string>; lutIndex?: number },
): PluginAssetRow => {
  if (asset.kind === 'lut') {
    if (!context.installed) {
      const auto = (context.lutIndex ?? 0) < MAX_INSTALL_LUTS;
      return { saveLabel: 'Save file', state: auto ? 'Added to Color on install' : 'Add to Color after install' };
    }
    return context.addedLutIds.has(pluginLutId(context.pluginId, asset.id))
      ? { saveLabel: 'Save file', state: 'In Color', colorAction: 'remove' }
      : { saveLabel: 'Save file', colorAction: 'add' };
  }
  // The editor does not run DCTL or OpenFX code. Never suggest these work in Color.
  if (asset.kind === 'dctl') return { saveLabel: 'Save for DaVinci Resolve' };
  if (asset.kind === 'ofx') return { saveLabel: 'Save for the host app' };
  if (asset.kind === 'installer') return { saveLabel: 'Download' };
  return { saveLabel: 'Save file' };
};

/** One line under a group title, for kinds the editor cannot use itself. */
export const pluginGroupNote = (kind: PluginAssetRowKind): string | null => {
  if (kind === 'dctl') return 'This editor does not run DCTL files. Save them and install them in DaVinci Resolve (LUT folder, DCTL subfolder).';
  if (kind === 'ofx') return 'OpenFX plugins run inside a host such as DaVinci Resolve or Nuke, not in this editor.';
  if (kind === 'installer') return 'Installers are for the host apps named on each row.';
  return null;
};
