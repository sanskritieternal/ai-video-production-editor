// Direct provider calls (APP-720).
//
// Some providers do not allow a call straight from a web page (no CORS). The
// desktop app makes these calls from its own process, so nothing is in the way.
// In a plain browser there used to be a route through the third-party service
// a public CORS proxy. That service could read the API key, so the route is removed:
// in a plain browser these calls now fail at once, before anything is sent.

export const isDesktopRuntime = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes(' electron/');

export const browserNeedsDesktopMessage = (providerName: string): string =>
  `${providerName} needs the desktop app. A plain web browser is not allowed to call it directly, ` +
  'and your key is never sent through a third-party service. Open the AI Video Production Editor desktop app, ' +
  'or use a server of your own that allows the call.';

/**
 * Returns the provider's own URL unchanged in the desktop app.
 * In a plain browser it throws before any request is made.
 */
export const directProviderUrl = (url: string, providerName: string): string => {
  if (!isDesktopRuntime()) {
    throw new Error(browserNeedsDesktopMessage(providerName));
  }
  return url;
};
