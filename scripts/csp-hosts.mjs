// Audit F-015: collaboration reaches a Supabase project and a Hocuspocus server whose addresses are fixed when the app is built
// (VITE_SUPABASE_URL, VITE_HOCUSPOCUS_URL). The editor page's connect-src allows only itself and this computer, so those two hosts
// are added to it at build time, exactly and nothing else: no wildcard, no other scheme, no address with a password in it.

const parse = (value) => {
  try {
    const url = new URL(String(value || '').trim());
    if (url.username || url.password || !url.hostname || url.hostname.includes('*')) return null;
    return url;
  } catch {
    return null;
  }
};

/** The extra connect-src sources for the configured collaboration hosts, in a fixed order, without duplicates. */
export const extraConnectSources = ({ supabaseUrl, hocuspocusUrl } = {}) => {
  const sources = [];
  const supabase = parse(supabaseUrl);
  // a hosted Supabase project: its web address and its realtime socket on the same host
  if (supabase && supabase.protocol === 'https:') sources.push(`https://${supabase.host}`, `wss://${supabase.host}`);
  const hocuspocus = parse(hocuspocusUrl);
  if (hocuspocus && (hocuspocus.protocol === 'wss:' || hocuspocus.protocol === 'ws:')) sources.push(`${hocuspocus.protocol}//${hocuspocus.host}`);
  return [...new Set(sources)];
};

/** Adds sources to the connect-src of the page's content security policy; with none, the page is returned as it was. */
export const applyConnectSources = (html, sources) => {
  if (!sources.length) return html;
  const pattern = /(connect-src [^;"]*)/;
  if (!pattern.test(html)) throw new Error('studio.html has no connect-src directive to extend');
  return html.replace(pattern, (directive) => `${directive.trimEnd()} ${sources.join(' ')}`);
};
