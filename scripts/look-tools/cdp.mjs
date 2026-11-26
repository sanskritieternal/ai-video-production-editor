// Tiny Chrome DevTools Protocol client for a packaged editor started with --remote-debugging-port.
//   import { connect } from './cdp.mjs'; const page = await connect(39517); await page.evaluate('document.title'); page.close();
// Start the editor in isolation first (see README): own STUDIO_USER_DATA_DIR and STUDIO_CONNECT_FILE, so your own data and
// connection file are untouched.
export const connect = async (port = 39517) => {
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const page = pages.find((p) => p.type === 'page' && /studio|index|localhost|file/.test(p.url)) || pages.find((p) => p.type === 'page');
  if (!page) throw new Error(`no page found: ${JSON.stringify(pages.map((p) => `${p.type} ${p.url}`))}`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && waiting.has(msg.id)) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { id += 1; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, evaluate, url: page.url, title: page.title, close: () => ws.close() };
};
