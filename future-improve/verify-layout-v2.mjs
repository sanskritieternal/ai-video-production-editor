import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
const base = new URL('./', import.meta.url);
const html = readFileSync(new URL('layout-same-pattern-v2.html', base), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1, 'Self-contained HTML has one intact top-level script.');
assert(!/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i.test(html), 'No external runtime assets.');
const elements = new Map();
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.contentWindow = {}; this.listeners = {}; }
  append(...children) { this.children.push(...children); }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  setAttribute() {}
  set innerHTML(value) { this.text = value; this.children = []; }
  get innerHTML() { return this.text || ''; }
}
const get = id => { if (!elements.has(id)) elements.set(id, new Element(id)); return elements.get(id); };
const listeners = {};
const context = vm.createContext({
  document: { getElementById: get, createElement: tag => new Element(tag), querySelectorAll: query => query === 'iframe' ? get('frames').children.flatMap(x => x.children.filter(y => y.tag === 'iframe')) : [] },
  window: { addEventListener: (name, fn) => { listeners[name] = fn; } },
  setTimeout: () => 1, clearTimeout: () => {}, console,
});
vm.runInContext(scripts[0][1], context);
const summary = vm.runInContext(`(() => {
 let rendered = 0;
 for (const [,names] of groups) for (const name of names) {
  state.workspace = name;
  for (const tab of allTabs[name] || ['']) {
   state.tab = tab;
   for (const mode of ['baseline','proposed']) {
    const doc = frameDoc(mode);
    if (!doc.startsWith('<!doctype html>') || !doc.endsWith('</html>') || !doc.includes('</script>')) throw Error('Invalid frame: '+name+'/'+tab);
    rendered++;
   }
  }
 }
 state.workspace = 'Project';
 for (const phase of stages) { state.phase = phase; frameDoc('proposed'); rendered++; }
 state.settings = true;
 for (const section of ['AI providers','Local agents','Connections','Cloud','Shortcuts','Startup','Autosave']) { state.setting=section; frameDoc('proposed'); rendered++; }
 state.settings = false; state.drawer = 'Selection'; frameDoc('proposed');
 state.drawer = ''; state.mode='compare'; render();
 return { workspaceCount: groups.flatMap(x=>x[1]).length, renderedStates: rendered, compareFrames: document.getElementById('frames').children.length };
})()`, context);
assert.equal(summary.workspaceCount, 27);
assert.equal(summary.compareFrames, 2);
vm.runInContext("state.workspace='Nodes';state.settings=false;state.drawer='';if(/Retry failed scene|Regenerate selected|Rewrite dialogue/.test(frameDoc('proposed')))throw Error('V2 must not add recovery features');",context);
const frame = get('frames').children[0].children.find(x => x.tag === 'iframe');
listeners.message({ source: {}, data: { layoutReview: true, action: 'simulate', value: 'Untrusted frame' } });
assert.equal(vm.runInContext('state.notice', context), '');
listeners.message({ source: frame.contentWindow, data: { layoutReview: true, action: 'simulate', value: 'Retry' } });
assert.match(vm.runInContext('state.notice', context), /^Simulated: Retry/);
assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\b/.test(scripts[0][1]), 'Prototype has no network or app-storage calls.');
const baseline = JSON.parse(readFileSync(new URL('layout-production-baseline.json', base), 'utf8'));
for (const [path, expected] of Object.entries(baseline)) {
 const actual = createHash('sha256').update(readFileSync(new URL('../' + path, base))).digest('hex');
 assert.equal(actual, expected, `Production file changed after restoration: ${path}`);
}
const result = { ...summary, isolatedActions: 'pass', productionFilesUnchanged: 'pass', scope: 'Syntax and pure rendering checks, not browser geometry or production feature verification.' };
writeFileSync(new URL('layout-v2-verification.json', base), JSON.stringify(result, null, 2));
console.log(result);
