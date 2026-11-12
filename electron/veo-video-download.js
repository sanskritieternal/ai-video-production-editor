const https = require('node:https');

// Separate from the local AI transport: no API keys, cookies or arbitrary headers.
const validateVeoDownloadUrl = (value) => {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  const allowed = ['googleusercontent.com', 'googlevideo.com', 'storage.googleapis.com'];
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || (url.port && url.port !== '443') ||
      !(host === 'flow-content.google' || allowed.some((domain) => host === domain || host.endsWith(`.${domain}`)))) {
    throw new Error(`VEO video download host ${host} is not an approved Google media HTTPS host.`);
  }
  return url;
};

const downloadVeoVideo = async ({ url, kind = 'video' } = {}) => {
  if (!['video', 'image'].includes(kind)) return { ok: false, status: 0, error: 'Unsupported VEO media kind.' };
  const deadline = Date.now() + 300000;
  const open = (value, redirects = 0) => new Promise((resolve, reject) => {
    let target;
    try { target = validateVeoDownloadUrl(value); } catch (error) { reject(error); return; }
    const remaining = deadline - Date.now();
    if (remaining <= 0) { reject(new Error('VEO video download timed out.')); return; }
    const req = https.get(target, { timeout: remaining }, (res) => {
      res.on('error', reject);
      if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
        res.resume();
        if (redirects >= 5 || !res.headers.location) { reject(new Error('Invalid VEO download redirect.')); return; }
        try { open(new URL(res.headers.location, target).href, redirects + 1).then(resolve, reject); }
        catch (error) { reject(error); }
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error(`VEO download returned HTTP ${res.statusCode}.`)); return; }
      const contentType = String(res.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!(kind === 'image' ? /^image\/(png|jpeg|webp)$/.test(contentType) : /^(video\/[a-z0-9.+-]+|application\/(octet-stream|mp4|x-mp4))$/.test(contentType))) {
        res.resume(); reject(new Error(`VEO download did not return ${kind} data.`)); return;
      }
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > 256 * 1024 * 1024) { res.destroy(new Error('VEO video exceeds the 256 MB download limit.')); return; }
        chunks.push(chunk);
      });
      res.on('end', () => size ? resolve({ ok: true, status: 200, base64: Buffer.concat(chunks).toString('base64'), contentType }) : reject(new Error('VEO returned an empty video.')));
    });
    const timer = setTimeout(() => req.destroy(new Error('VEO video download timed out.')), remaining);
    req.on('close', () => clearTimeout(timer));
    req.on('timeout', () => req.destroy(new Error('VEO video download timed out.')));
    req.on('error', reject);
  });
  try { return await open(url); }
  catch (error) { return { ok: false, status: 0, error: error.message }; }
};

module.exports = { validateVeoDownloadUrl, downloadVeoVideo };
