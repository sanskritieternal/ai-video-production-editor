// Which formula (BT.601 or BT.709) turns a video's stored numbers back into colours, and the filter that moves a picture from one to the
// other as it enters the export (APP-724). The export used to copy the numbers as they were, so a standard-definition clip or a still picture
// in an HD export was read with the HD formula and its colours shifted (pure red came out 255,23,0).

/** How players read a video that says nothing: by its size. */
const matrixBySize = (width, height) => (width >= 1280 || height > 576 ? 'bt709' : 'bt601');

const fromTag = (tag) => {
    const value = String(tag || '').toLowerCase();
    if (value === 'bt709') return 'bt709';
    if (value === 'smpte170m' || value === 'bt470bg' || value === 'fcc') return 'bt601';
    return value ? 'other' : '';
};

/** The formula a player will use for the export, or null for wide-gamut (BT.2020) output, which is left alone. */
const outputMatrix = (colorMetadata, width, height) => {
    const tagged = fromTag(colorMetadata && colorMetadata.colorspace);
    if (tagged === 'other') return null;
    return tagged || matrixBySize(width, height);
};

/** The filter that follows a video clip's own scaling, or '' when it already reads the same way (or nothing is known about it). */
const videoConversion = (info, target) => {
    if (!info || !target) return '';
    // An RGB video has no formula of its own: it is converted like a still picture.
    if (/^(rgb|bgr|gbr|argb|abgr|pal8)/i.test(String(info.pixelFormat || ''))) return imageConversion(target);
    const tagged = fromTag(info.colorspace);
    if (tagged === 'other') return '';
    const source = tagged || (info.width && info.height ? matrixBySize(info.width, info.height) : '');
    if (!source || source === target) return '';
    const deep = Number(info.bitDepth) > 8;
    return `scale=in_color_matrix=${source},format=${deep ? 'gbrap10le' : 'gbrap'},scale=out_color_matrix=${target}:out_range=tv,format=${deep ? 'yuva444p10le' : 'yuva444p'}`;
};

/** The filter that follows a still picture's own scaling. ffmpeg's own conversion uses BT.601, so only an HD export needs one. */
const imageConversion = (target) => (target === 'bt709' ? 'format=rgba,scale=out_color_matrix=bt709:out_range=tv,format=yuva444p' : '');

module.exports = { matrixBySize, outputMatrix, videoConversion, imageConversion };
