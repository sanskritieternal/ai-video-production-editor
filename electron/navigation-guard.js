const { isIP } = require('node:net');

const safeExternalUrl = (raw) => {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || isIP(url.hostname)) return null;
    if (!url.hostname.includes('.') || /[\x00-\x1f\x7f]/.test(raw)) return null;
    return url.toString();
  } catch { return null; }
};

const isStudioNavigation = (target, current) => {
  try {
    const next = new URL(target);
    const page = new URL(current);
    return next.origin === page.origin && next.pathname === page.pathname;
  } catch { return false; }
};

module.exports = { safeExternalUrl, isStudioNavigation };
