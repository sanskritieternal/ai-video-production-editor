import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const file = name => new URL(name, import.meta.url);
const bundle = file('.local-ai-review-render.mjs');
await build({entryPoints:[file('local-ai-review-entry.tsx').pathname.replace(/^\/([A-Za-z]:)/,'$1')],outfile:bundle.pathname.replace(/^\/([A-Za-z]:)/,'$1'),bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',logLevel:'silent'});
const {renderPage} = await import(bundle.href+'?t='+Date.now());
let markup = renderPage();
await unlink(bundle);
// Explicit illustrative state, rather than an endless spinner or a claim about this PC.
markup = markup.replace('Checking…','Not connected.');
const utilities = (await postcss([tailwind({content:[{raw:markup,extension:'html'}],corePlugins:{preflight:true},theme:{extend:{}}})]).process('@tailwind base;@tailwind components;@tailwind utilities;',{from:undefined})).css;
const sourceCss = await readFile(new URL('index.css',root),'utf8');
const corrections = `
html,body,#root{height:100%;min-height:0;overflow:hidden}
.app-frame{height:100%;min-height:0}
.app-frame__body,.app-frame__content,.app-main-surface,.plugins-workspace{min-width:0;min-height:0}
.app-main-surface{display:flex;flex-direction:column}
.plugins-workspace{flex:1 1 auto;overflow:hidden}
.plugins-sidebar{overscroll-behavior:contain;scrollbar-gutter:stable}
.plugins-main{min-height:0;overscroll-behavior:contain;scrollbar-gutter:stable;padding-bottom:6rem}
.local-ai-section{width:100%;min-width:0}
.local-ai-field{min-width:0;max-width:100%}
.local-ai-field .app-input{min-width:0;width:100%}
.local-ai-item__text,.local-ai-status,.plugin-install__hero p{overflow-wrap:anywhere}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--app-accent);outline-offset:3px}
@media(max-width:1100px){.plugins-sidebar{flex-basis:13rem}.plugins-main{padding:1rem 1rem 6rem}}
@media(max-width:700px){.plugins-sidebar{flex-basis:10rem}.plugins-main{padding:.75rem .75rem 6rem}.local-ai-row>*{max-width:100%}.local-ai-row>.local-ai-field{flex:1 1 100%}.local-ai-item{grid-template-columns:minmax(0,1fr)}.app-toolbar__center{min-width:0}.app-toolbar__crumb-hint{display:none}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
`;
const runtime = `
const state=document.querySelector('.local-ai-status');
const original=state.textContent;
document.querySelectorAll('input[type=radio]').forEach(x=>x.name='review-text-provider');
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
if(b.title==='Toggle sidebar'||b.getAttribute('aria-label')?.toLowerCase().includes('sidebar')){document.querySelector('.app-sidebar').classList.toggle('app-sidebar--collapsed');return;}
state.textContent=b.textContent.trim()==='Check'?'Review only: connection checks are not run in this HTML.': 'Review only: this first preview contains Local AI → Text models. Other pages await your confirmation.';
state.setAttribute('role','status');
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){state.textContent=original;}});
`;
const html=`<!doctype html><html lang="en" data-platform="windows" data-runtime="electron"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local AI — same UI layout review</title><style>${utilities}\n${sourceCss}\n${corrections}</style></head><body class="app-shell" data-theme="light"><div id="root">${markup}</div><script>${runtime}</script></body></html>`;
await writeFile(file('local-ai-text-models-review.html'),html);
await writeFile(file('local-ai-review-verification.json'),JSON.stringify({page:'Local AI → Text models',rendering:'Production React components rendered to static HTML; effects are not run',productionCssSha256:createHash('sha256').update(sourceCss).digest('hex'),scope:'One page only; no production files modified',checks:{actualHeader:markup.includes('app-toolbar'),actualSidebar:markup.includes('app-sidebar'),actualWorkspace:markup.includes('plugins-workspace'),actualModelCards:markup.includes('Qwen 3.5 4B'),noReactClientBundle:!html.includes('hydrateRoot'),layoutCorrectionsSeparate:true},snapshot:'Default empty setup, illustrative disconnected status, sample project name; not a live provider test'},null,2));
console.log('Created future-improve/local-ai-text-models-review.html');
