/**
 * The request function the Models page uses to ask an endpoint for its model list.
 *
 * An address on the internet (https) goes through the page's fetch, which the desktop request bridge routes (and
 * checks against the allowed hosts). A local or LAN address (http) goes through the desktop's local bridge in the main
 * process, like every other call to a local server, so a server without CORS headers still answers.
 */
import { localHttp } from './localLlmService.ts';

export const endpointFetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!/^http:\/\//i.test(url)) return fetch(input, init);
  const headers: Record<string, string> = {};
  new Headers(init.headers).forEach((value, key) => { headers[key] = value; });
  const result = await localHttp(url, { method: init.method || 'GET', headers, timeoutMs: 15000 });
  return new Response(result.text, { status: result.status || 502, headers: result.contentType ? { 'content-type': result.contentType } : undefined });
};
