/** Route remote fetches through the Electron main process while retaining browser web security. */
export const installDesktopNetworkProxy = async (): Promise<void> => {
  if (typeof window === 'undefined') return;
  const inElectron = /Electron\//i.test(navigator.userAgent) || Boolean(window.electron);
  if (!inElectron) return;
  if (!window.electron?.networkProxy?.config) {
    throw new Error('The desktop request bridge is unavailable.');
  }
  const { origin, token } = await window.electron.networkProxy.config();
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) || !/^[0-9a-f]{64}$/.test(token)) {
    throw new Error('The desktop request bridge configuration is invalid.');
  }
  const nativeFetch = window.fetch.bind(window);

  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    if (!request.url.startsWith('https://')) return nativeFetch(input, init);

    const headers = new Headers(request.headers);
    headers.set('X-Studio-Proxy-Token', token);
    headers.set('X-Studio-Target', request.url);
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    const originalBody = init?.body;
    let body: BodyInit | undefined;
    if (hasBody && originalBody instanceof FormData) {
      // Let Chromium generate the multipart boundary for the forwarded form.
      headers.delete('content-type');
      body = originalBody;
    } else if (hasBody && originalBody && !(originalBody instanceof ReadableStream)) {
      body = originalBody;
    } else if (hasBody) {
      // Chromium's fetch upload streams require HTTP/2; the loopback bridge uses HTTP/1.1.
      body = await request.blob();
    }
    const proxiedInit = {
      method: request.method,
      headers,
      body,
      signal: request.signal,
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
    } as RequestInit;
    return nativeFetch(`${origin}/fetch`, proxiedInit);
  }) as typeof window.fetch;
};
