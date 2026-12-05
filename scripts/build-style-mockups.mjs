#!/usr/bin/env node
/**
 * Writes mockups/design-styles.html: the five proposed styles on real screens, drawn from
 * src/config/designStyles.ts (the same values the app applies).
 *
 *   node scripts/build-style-mockups.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DESIGN_STYLES, styleSheet } from '../src/config/designStyles.ts';

const NAV = [
  ['Project', ['Dashboard', 'Projects', 'Project work', 'Moodboard']],
  ['Script Generator', ['Runs', 'Wizard']],
  ['Create', ['Images', 'Video', 'Voice']],
  ['Edit', ['Timeline', 'Color']],
  ['Review', ['Analysis', 'Director']],
  ['Deliver', ['Export']],
  ['Help', ['Guide', 'Changelog', 'MCP']],
];
const SCREEN_OF = { Dashboard: 'dashboard', Timeline: 'timeline', Guide: 'guide' };

const sidebar = NAV.map(([group, items]) => `<section class="app-sidebar__group"><div class="app-sidebar__label">${group}</div>${
  items.map((item) => `<button class="nav" ${SCREEN_OF[item] ? `data-go="${SCREEN_OF[item]}"` : ''}><span class="app-sidebar__icon">●</span>${item}</button>`).join('')
}</section>`).join('') + '<section><button class="nav" data-go="settings"><span>⚙</span>Settings</button></section>';

const card = (title, text, extra = '') => `<div class="app-card"><h3>${title}</h3><p class="muted">${text}</p>${extra}</div>`;
const field = (label, control) => `<label class="field"><span>${label}</span>${control}</label>`;

const screens = {
  dashboard: `<header class="head"><div><h1>Good evening</h1><p class="muted">3 projects, 1 render running</p></div><button class="btn primary">New project</button></header>
    <div class="grid">${card('The Iron Pillar', '38 shots · 14 pictures missing', '<div class="bar"><span style="width:62%"></span></div><div class="row"><button class="btn">Open</button><span class="chip warn">needs pictures</span></div>')}
    ${card('Juno, a short film', '15 clips · exported', '<div class="bar"><span style="width:100%"></span></div><div class="row"><button class="btn">Open</button><span class="chip ok">done</span></div>')}
    ${card('Great Stupa at Sanchi', '24 shots · render failed on shot 9', '<div class="bar"><span style="width:35%"></span></div><div class="row"><button class="btn">Open</button><span class="chip bad">failed</span></div>')}</div>
    <div class="app-card"><h3>Recent activity</h3><table><tr><th>Job</th><th>Model</th><th>State</th></tr><tr><td>Shot 12 video</td><td>Veo</td><td><span class="chip accent">running</span></td></tr><tr><td>Narration, scene 2</td><td>Local voice</td><td><span class="chip ok">done</span></td></tr></table></div>`,
  timeline: `<header class="head"><div><h1>Timeline</h1><p class="muted">The Iron Pillar · 00:00:42:10</p></div><div class="row"><button class="btn quiet">Undo</button><button class="btn">Add marker</button><button class="btn primary">Export</button></div></header>
    <div class="edit"><div class="app-card bin"><h3>Media</h3>${['shot_01.mp4', 'shot_02.mp4', 'narration.wav', 'music.mp3'].map((n) => `<div class="media"><span></span>${n}</div>`).join('')}</div>
    <div class="viewer"><div class="screen">▶</div><div class="row center"><button class="btn quiet">⏮</button><button class="btn primary">Play</button><button class="btn quiet">⏭</button></div></div>
    <div class="app-card inspector"><h3>Inspector</h3>${field('Scale', '<input type="range">')}${field('Opacity', '<input type="range">')}${field('Look', '<select><option>Warm film</option></select>')}<button class="btn danger">Remove clip</button></div></div>
    <div class="app-card tracks">${['V2', 'V1', 'A1'].map((t, i) => `<div class="track"><b>${t}</b><div class="lane">${[22, 31, 18].map((w, k) => `<span class="clip c${i}" style="width:${w - i * 3 + k}%"></span>`).join('')}</div></div>`).join('')}</div>`,
  settings: `<header class="head"><div><h1>Settings</h1><p class="muted">AI providers</p></div></header>
    <div class="tabs"><button class="tab on">AI providers</button><button class="tab">Editing</button><button class="tab">Storage</button><button class="tab">Claude &amp; Codex</button></div>
    <div class="grid two">${card('Default providers', 'Used by new projects.', field('Images', '<select><option>Gemini image</option></select>') + field('Video', '<select><option>Veo</option></select>') + field('Voice', '<select><option>Local voice</option></select>') + '<div class="row"><button class="btn primary">Save</button><button class="btn quiet">Reset</button></div>')}
    ${card('API key', 'Stored on this computer only.', field('Key', '<input value="••••••••••••" readonly>') + '<div class="row"><button class="btn">Test key</button><span class="chip ok">connected</span></div>')}</div>`,
  guide: `<header class="head"><div><h1>Guide</h1><p class="muted">How to use each page</p></div><input class="search" placeholder="Search the guide"></header>
    <div class="doc"><nav class="app-card"><button class="nav on">Dashboard</button><button class="nav">Timeline</button><button class="nav">Voice</button><button class="nav">Export</button></nav>
    <article class="app-card"><h2>Timeline</h2><p>The timeline is where clips become a film. Drag a file from the media list onto a track, then trim its ends.</p><h3>Steps</h3><ol><li>Add your clips to <code>V1</code>.</li><li>Put narration on <code>A1</code>.</li><li>Press <b>Export</b> when it looks right.</li></ol><p class="muted">What you should see: one continuous picture with sound.</p><p><a href="#">Next: Export</a></p></article></div>`,
  parts: `<header class="head"><div><h1>Controls</h1><p class="muted">Buttons, fields, chips and cards</p></div></header>
    <div class="app-card"><h3>Buttons</h3><div class="row"><button class="btn primary">Primary</button><button class="btn">Secondary</button><button class="btn quiet">Quiet</button><button class="btn danger">Delete</button><button class="btn primary" disabled>Off</button></div></div>
    <div class="app-card"><h3>Fields</h3>${field('Title', '<input placeholder="Name this film">')}${field('Notes', '<textarea rows="3" placeholder="What is it about?"></textarea>')}<div class="row"><label><input type="checkbox" checked> Narration</label><label><input type="radio" checked> 16:9</label><label><input type="radio"> 9:16</label></div></div>
    <div class="app-card"><h3>Chips and messages</h3><div class="row"><span class="chip">plain</span><span class="chip accent">accent</span><span class="chip ok">done</span><span class="chip warn">costs credits</span><span class="chip bad">failed</span></div><p class="note ok">Saved to the project folder.</p><p class="note bad">The model refused this prompt. Change the wording and try again.</p></div>`,
};

const base = `
* { box-sizing: border-box; }
:root { --pick-bg: #111; }
body { margin: 0; background: var(--app-bg); color: var(--app-text); font-size: 14px; line-height: 1.45; }
.picker { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; padding: .6rem 1rem; background: #101010; color: #fff; font: 13px system-ui, sans-serif; }
.picker button { font: inherit; padding: .35rem .75rem; border-radius: 6px; border: 1px solid #555; background: #1d1d1d; color: #fff; cursor: pointer; }
.picker button.on { background: #fff; color: #000; border-color: #fff; }
.picker .gap { flex: 1; }
.summary { flex-basis: 100%; color: #ccc; }
.shell { display: grid; grid-template-columns: 13.5rem minmax(0,1fr); min-height: calc(100vh - 6rem); }
.side { background: var(--app-panel); border-right: 1px solid var(--app-border); padding: .75rem .5rem; }
.brand { padding: .25rem .6rem .75rem; font-weight: 700; }
.app-sidebar__label { font-size: .68rem; text-transform: uppercase; letter-spacing: .08em; color: var(--app-muted); padding: .6rem .6rem .2rem; font-weight: 700; }
.nav { display: flex; gap: .55rem; align-items: center; width: 100%; padding: .38rem .6rem; border: 0; background: transparent; color: var(--app-text); font: inherit; text-align: left; border-radius: var(--radius-md); cursor: pointer; }
.nav:hover { background: rgb(var(--app-muted-rgb) / .12); }
.nav.on { background: var(--app-action-bg); color: #fff; }
.nav.on .app-sidebar__icon { color: #fff !important; filter: none !important; }
.app-sidebar__icon { font-size: .6rem; color: var(--app-accent); }
.main { padding: 1.25rem; display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
h1 { margin: 0; font-size: 1.5rem; } h2 { margin: 0 0 .5rem; font-size: 1.25rem; } h3 { margin: 0 0 .4rem; font-size: 1rem; }
p { margin: 0 0 .5rem; } a { color: var(--app-accent); }
.muted { color: var(--app-muted); }
.head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem,1fr)); gap: 1rem; }
.grid.two { grid-template-columns: repeat(auto-fit, minmax(20rem,1fr)); }
.app-card { background: var(--app-card); border: 1px solid var(--app-border); border-radius: var(--radius-lg); padding: 1rem; }
.row { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; } .row.center { justify-content: center; }
.btn { font: inherit; font-weight: 600; padding: .45rem .95rem; border-radius: var(--radius-md); border: 1px solid var(--app-border-strong); background: rgb(var(--app-muted-rgb) / .1); color: var(--app-text); cursor: pointer; }
.btn.primary { background: var(--app-action-bg); border-color: transparent; color: #fff; }
.btn.primary:hover { background: var(--app-action-hover); }
.btn.quiet { background: transparent; border-color: transparent; color: var(--app-muted); }
.btn.danger { background: #b42318; border-color: transparent; color: #fff; }
.btn:disabled { opacity: .45; cursor: default; }
.chip { display: inline-block; padding: .12rem .55rem; border-radius: 999px; font-size: .75rem; font-weight: 600; background: var(--app-inset); color: var(--app-muted); border: 1px solid currentColor; }
.chip.accent { color: var(--app-accent); } .chip.ok { color: var(--app-success); } .chip.warn { color: var(--app-warm); } .chip.bad { color: var(--app-danger); }
.note { padding: .6rem .8rem; border-radius: var(--radius-sm); background: var(--app-inset); border-left: 3px solid currentColor; }
.note.ok { color: var(--app-success); } .note.bad { color: var(--app-danger); }
.bar { height: .4rem; background: var(--app-inset); border-radius: 99px; margin: .25rem 0 .75rem; overflow: hidden; } .bar span { display: block; height: 100%; background: var(--app-accent); }
table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: .45rem .3rem; border-bottom: 1px solid var(--app-border-subtle); } th { color: var(--app-muted); font-size: .75rem; }
.field { display: grid; gap: .25rem; margin-bottom: .65rem; font-size: .8rem; color: var(--app-muted); }
input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea { font: inherit; width: 100%; padding: .5rem .7rem; border-radius: var(--radius-sm); border: 1px solid var(--app-border-strong); background: var(--app-inset); color: var(--app-text); }
input[type=checkbox], input[type=radio], input[type=range] { accent-color: var(--app-action-bg); }
.search { max-width: 20rem; }
.tabs { display: flex; gap: .25rem; border-bottom: 1px solid var(--app-border); flex-wrap: wrap; }
.tab { font: inherit; background: transparent; border: 0; border-bottom: 3px solid transparent; color: var(--app-muted); padding: .5rem .75rem; cursor: pointer; } .tab.on { color: var(--app-text); border-bottom-color: var(--app-accent); font-weight: 700; }
.edit { display: grid; grid-template-columns: 12rem minmax(0,1fr) 14rem; gap: 1rem; }
.media { display: flex; gap: .5rem; align-items: center; padding: .35rem 0; font-size: .8rem; } .media span { width: 2.4rem; height: 1.5rem; border-radius: var(--radius-sm); background: var(--app-border-strong); }
.viewer { display: grid; gap: .6rem; align-content: start; } .screen { aspect-ratio: 16/9; display: grid; place-items: center; background: #000; color: #fff; font-size: 2.5rem; border-radius: var(--radius-sm); }
.track { display: grid; grid-template-columns: 2.5rem 1fr; align-items: center; margin-bottom: .35rem; } .lane { display: flex; gap: .25rem; background: var(--app-inset); padding: .25rem; border-radius: var(--radius-sm); } .clip { height: 1.9rem; border-radius: var(--radius-sm); background: var(--app-action-bg); } .clip.c0 { background: var(--app-accent); } .clip.c2 { background: var(--app-success); }
.doc { display: grid; grid-template-columns: 12rem minmax(0,1fr); gap: 1rem; align-items: start; } .doc article { max-width: 46rem; }
code { background: var(--app-inset); padding: .05rem .3rem; border-radius: 4px; }
[hidden] { display: none !important; }
@media (max-width: 900px) { .shell { grid-template-columns: 1fr; } .side { display: flex; flex-wrap: wrap; } .edit, .doc { grid-template-columns: 1fr; } }
`;

const fonts = [...new Set(DESIGN_STYLES.map((s) => s.fontQuery).filter(Boolean))].join('&');
const meta = DESIGN_STYLES.map(({ id, name, summary }) => ({ id, name, summary }));
const sheets = DESIGN_STYLES.map(styleSheet).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Style Samples</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&family=Instrument+Sans:wght@400;500;600;700&display=swap">
<style>${base}\n${sheets}</style>
</head>
<body data-style="${meta[0].id}" data-theme="dark">
<div class="picker"><strong>Style</strong>${meta.map((s, i) => `<button data-style-pick="${s.id}" class="${i ? '' : 'on'}">${i + 1}. ${s.name}</button>`).join('')}
<span class="gap"></span><button data-theme-pick="dark" class="on">Dark</button><button data-theme-pick="light">Light</button>
<span class="gap"></span>${['dashboard', 'timeline', 'settings', 'guide', 'parts'].map((s, i) => `<button data-go="${s}" class="${i ? '' : 'on'}">${s === 'parts' ? 'Controls' : s[0].toUpperCase() + s.slice(1)}</button>`).join('')}
<div class="summary" id="summary">${meta[0].summary}</div></div>
<div class="shell"><aside class="side"><div class="brand">AI Video Editor</div>${sidebar}</aside>
<main class="main">${Object.entries(screens).map(([id, body], i) => `<div class="main screenbody" style="padding:0" data-screen="${id}"${i ? ' hidden' : ''}>${body}</div>`).join('')}</main></div>
<script>
const META = ${JSON.stringify(meta)};
const q = new URLSearchParams(location.search);
const mark = (attr, value) => document.querySelectorAll('.picker [' + attr + ']').forEach((b) => b.classList.toggle('on', b.getAttribute(attr) === value));
function setStyle(id) { const s = META.find((m) => m.id === id); if (!s) return; document.body.dataset.style = id; document.getElementById('summary').textContent = s.summary; mark('data-style-pick', id); }
function setTheme(t) { document.body.dataset.theme = t; mark('data-theme-pick', t); }
function go(screen) { document.querySelectorAll('[data-screen]').forEach((el) => { el.hidden = el.dataset.screen !== screen; }); mark('data-go', screen); document.querySelectorAll('.side [data-go]').forEach((b) => b.classList.toggle('on', b.dataset.go === screen)); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.stylePick) setStyle(b.dataset.stylePick); if (b.dataset.themePick) setTheme(b.dataset.themePick); if (b.dataset.go) go(b.dataset.go); });
setStyle(q.get('style') || META[0].id); setTheme(q.get('theme') || 'dark'); go(q.get('screen') || 'dashboard');
</script>
</body>
</html>
`;

const out = resolve(process.cwd(), 'mockups/design-styles.html');
mkdirSync(resolve(process.cwd(), 'mockups'), { recursive: true });
writeFileSync(out, html);
console.log(`Wrote ${out}`);
