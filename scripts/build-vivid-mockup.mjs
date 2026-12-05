#!/usr/bin/env node
/**
 * Writes mockups/design-vivid.html: a colourful, card-based direction asked for by the owner on
 * 2026-12-05 (icon rail, rounded cards with soft shadows, charts, coloured icon tiles), drawn on this
 * app's own screens. A sample only: nothing in the app changes. All figures in it are invented.
 *
 *   node scripts/build-vivid-mockup.mjs
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as L from 'lucide-react';

const icon = (name, size = 18, stroke = 2) => {
  if (!L[name]) throw new Error(`No icon ${name}`);
  return renderToStaticMarkup(React.createElement(L[name], { size, strokeWidth: stroke, 'aria-hidden': true }));
};
const tile = (name, hue, size = 'md') => `<span class="tile tile--${size} h-${hue}">${icon(name, size === 'sm' ? 15 : 18)}</span>`;
const chip = (text, hue) => `<span class="chip h-${hue}">${text}</span>`;
const btn = (text, kind = '', iconName = '') => `<button class="btn ${kind}">${iconName ? icon(iconName, 15) : ''}${text}</button>`;
const card = (cls, title, sub, tag, body) => `<section class="card ${cls}"><header class="card__head"><div><h3>${title}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${tag ? `<span class="tag">${tag}</span>` : ''}</header>${body}</section>`;

const RAIL = [
  ['LayoutGrid', 'Home', 'home', ''], ['FolderOpen', 'Project', 'project', ''], ['ScrollText', 'Script', 'script', ''],
  ['Sparkles', 'Create', 'create', '2'], ['Scissors', 'Edit', 'edit', ''], ['ScanEye', 'Review', 'review', '3'],
  ['Upload', 'Deliver', 'deliver', ''], ['CircleHelp', 'Help', 'help', ''],
];
const PAGES = {
  create: [['ScrollText', 'ScriptFlow', 'violet'], ['Image', 'Images', 'pink'], ['Video', 'Video', 'blue'], ['Mic', 'Voice', 'teal'], ['Music', 'Sound', 'amber'], ['Workflow', 'Nodes', 'violet'], ['Clapperboard', 'Reel Maker', 'pink'], ['Megaphone', 'Promo Templates', 'amber']],
};

const rail = `<nav class="rail"><div class="logo">${icon('Clapperboard', 22)}</div>
${RAIL.map(([i, label, id, badge]) => `<button class="rail__item" data-go="${id === 'create' ? 'create' : id === 'home' ? 'home' : id === 'review' ? 'controls' : ''}"><span class="rail__icon">${icon(i, 19)}${badge ? `<b>${badge}</b>` : ''}</span><span>${label}</span></button>`).join('')}
<span class="grow"></span><button class="rail__item" data-go=""><span class="rail__icon">${icon('Settings', 19)}</span><span>Settings</span></button><span class="avatar">C</span></nav>`;

const top = (title, sub, action) => `<header class="top"><div><h1>${title}</h1><p class="sub">${sub}</p></div><span class="grow"></span>
<label class="search">${icon('Search', 16)}<input placeholder="Search pages, shots, projects" aria-label="Search"><kbd>/</kbd></label>
<button class="round" aria-label="Notifications">${icon('Bell', 17)}<b>3</b></button>${btn('Ask assistant', 'ghost', 'WandSparkles')}${action}</header>`;

// ---------------------------------------------------------------- charts (plain SVG)
const spark = (values, hue) => `<svg class="spark h-${hue}" viewBox="0 0 96 34" aria-hidden="true">${values.map((v, i) => `<rect x="${i * 12}" y="${34 - v}" width="7" height="${v}" rx="2.5" fill="${i % 3 === 2 ? 'var(--amber)' : 'var(--ink)'}"/>`).join('')}</svg>`;
const lines = (rows) => `<div class="mini">${rows.map(([hue, w]) => `<span class="h-${hue}"><i></i><em style="width:${w}%"></em></span>`).join('')}</div>`;
const split = (parts) => `<div class="split">${parts.map(([hue, w]) => `<span class="h-${hue}" style="flex:${w}"></span>`).join('')}</div>`;

const dial = () => {
  const c = 130;
  const point = (r, deg) => [c + r * Math.sin((deg * Math.PI) / 180), c - r * Math.cos((deg * Math.PI) / 180)];
  const arc = (r, from, to, hue, width = 6) => {
    const [x1, y1] = point(r, from); const [x2, y2] = point(r, to);
    return `<path d="M${x1} ${y1} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}" stroke="var(--${hue})" stroke-width="${width}" fill="none" stroke-linecap="round"/>`;
  };
  const dot = (r, deg, hue, s = 4.5) => { const [x, y] = point(r, deg); return `<circle cx="${x}" cy="${y}" r="${s}" fill="var(--${hue})" stroke="var(--card)" stroke-width="2"/>`; };
  const rings = [104, 82, 60];
  const [hx, hy] = point(112, 127.5);
  return `<svg class="dial" viewBox="-18 -6 296 272" role="img" aria-label="Today's jobs on a clock">
<circle cx="${c}" cy="${c}" r="118" fill="var(--soft)"/>
${rings.map((r) => `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`).join('')}
${arc(104, 0, 150, 'blue')}${arc(82, 20, 110, 'pink')}${arc(60, 40, 205, 'amber', 5)}${arc(104, 190, 246, 'teal')}
${[[104, 22, 'blue'], [104, 78, 'green'], [104, 131, 'blue'], [82, 38, 'pink'], [82, 96, 'pink'], [60, 66, 'amber'], [60, 142, 'red'], [60, 190, 'amber'], [104, 214, 'teal'], [82, 236, 'violet'], [104, 304, 'violet'], [82, 322, 'teal']].map(([r, d, h]) => dot(r, d, h)).join('')}
<line x1="${c}" y1="${c}" x2="${hx}" y2="${hy}" stroke="var(--ink)" stroke-width="2"/>
<circle cx="${c}" cy="${c}" r="34" fill="var(--card)" filter="drop-shadow(0 4px 10px rgb(0 0 0 / .14))"/>
<text x="${c}" y="${c + 1}" text-anchor="middle" class="dial__big">08:30</text><text x="${c}" y="${c + 15}" text-anchor="middle" class="dial__small">Now</text>
${[['00:00', 0], ['06:00', 90], ['12:00', 180], ['18:00', 270]].map(([t, d]) => { const [x, y] = point(125, d); return `<text x="${x}" y="${y + 3}" text-anchor="middle" class="dial__small">${t}</text>`; }).join('')}
</svg>`;
};

const feed = [
  ['08:18', 'Video', 'Video', 'blue', 'Shot 12 failed: the model refused the prompt', 'Failed', 'red'],
  ['07:42', 'Mic', 'Voice', 'teal', 'recorded narration for scene 2', 'Done', 'green'],
  ['07:30', 'Image', 'Images', 'pink', '6 frames are ready for your approval', 'Waiting', 'amber'],
  ['05:58', 'ScrollText', 'Script', 'violet', 'shots were written for “Iron Pillar”', 'Done', 'green'],
  ['04:10', 'Upload', 'Export', 'amber', 'Juno, 1080p, saved to the project folder', 'Done', 'green'],
];

const waiting = [
  ['Image', 'pink', 'Approve 6 frames', 'Iron Pillar · scene 3', 'needs you', '6 shots', ['Review', 'ghost'], ['Approve', 'dark', 'Check']],
  ['Video', 'blue', 'Retry shot 12', 'Great Stupa · prompt refused', '1 failed', 'Veo · 8 s clip', ['Edit prompt', 'ghost'], ['Retry', 'dark', 'RotateCcw']],
  ['Mic', 'teal', 'Pick a narrator voice', 'Juno · 4 characters', '4 open', 'Local voices ready', ['Later', 'ghost'], ['Choose', 'dark', 'ArrowRight']],
];

const stages = [['ScrollText', 'violet', 'Script', 100], ['ListVideo', 'blue', 'Shots', 100], ['Image', 'pink', 'Pictures', 72], ['Video', 'amber', 'Video', 38], ['Mic', 'teal', 'Voice', 25], ['Upload', 'green', 'Export', 0]];
const closest = [['pink', 'Juno, a short film', 'ready to export', 96], ['violet', 'Iron Pillar', '14 pictures left', 63], ['blue', 'Great Stupa', '15 clips left', 41], ['amber', 'Ayurveda beyond herbs', 'voice not recorded', 28], ['teal', 'Promo, spring sale', 'script only', 12]];
const week = [['Mon', 18, 'blue'], ['Tue', 34, 'violet'], ['Wed', 22, 'pink'], ['Thu', 51, 'teal'], ['Fri', 44, 'amber'], ['Sat', 12, 'green']];

const home = `${top('Good morning', 'Saturday, 5 December · 14 jobs ran since midnight', btn('New project', 'dark', 'Plus'))}
<div class="stats">
${[['Zap', 'violet', 'Jobs today', '14', '11 finished, 3 for you', spark([22, 26, 14, 20, 10, 24, 30, 16], 'violet')],
  ['Hourglass', 'amber', 'Waiting for you', '3', 'Oldest waiting 4 h 20 m', lines([['violet', 92], ['amber', 62], ['teal', 28]])],
  ['TriangleAlert', 'red', 'Needs attention', '5', '1 failed · 2 missing keys · 2 warnings', split([['red', 1], ['amber', 2], ['grey', 2]])],
  ['Clapperboard', 'teal', 'Shots filmed', '27 <small>/ 38</small>', '71% of the open film', `<div class="split">${'<span class="h-teal"></span>'.repeat(7)}${'<span class="h-grey"></span>'.repeat(3)}</div>`],
].map(([i, h, label, value, note, chart]) => `<section class="card stat">${tile(i, h)}<span class="stat__label">${label}</span><strong>${value}</strong><span class="sub">${note}</span><div class="stat__chart">${chart}</div></section>`).join('')}
</div>
<div class="row row--main">
${card('today', 'Production today', 'Your morning on one clock. Each ring is one engine.', 'Today', `<div class="today__body">${dial()}<div class="feed"><div class="legend"><span><i class="h-green"></i>Done</span><span><i class="h-amber"></i>Waiting for you</span><span><i class="h-red"></i>Failed</span><span><i class="h-grey"></i>Queued</span></div>
${feed.map(([time, i, who, h, what, state, sh]) => `<div class="feed__row"><time>${time}</time>${tile(i, h, 'sm')}<span class="feed__text"><b>${who}</b> ${what}</span>${chip(state, sh)}</div>`).join('')}</div></div>`)}
${card('waiting', 'Waiting for you', '', '3 open', waiting.map(([i, h, title, sub, state, detail, a, b]) => `<article class="todo">${tile(i, h)}<div class="todo__main"><div class="todo__title"><b>${title}</b>${chip(state, 'amber')}</div><p class="sub">${sub}</p><div class="todo__foot"><span class="pill">${detail}</span><span class="grow"></span>${btn(a[0], 'small ' + a[1])}${btn(b[0], 'small ' + b[1], b[2])}</div></div></article>`).join(''))}
</div>
<div class="row row--three">
${card('', 'Film progress', 'How far the open film is, step by step', 'Iron Pillar', `<div class="stages">${stages.map(([i, h, name, pct]) => `<div class="stage">${tile(i, h, 'sm')}<b>${name}</b><div class="track"><em class="h-${h}" style="width:${pct}%"></em></div><span class="pill">${pct}%</span></div>`).join('')}</div><button class="more">Open Project work ${icon('ChevronRight', 15)}</button>`)}
${card('', 'Closest to done', 'Fuller bar means closer to export', '5 films', closest.map(([h, name, note, pct]) => `<div class="near">${tile('Film', h, 'sm')}<div><div class="near__title"><b>${name}</b><span class="sub">${note}</span></div><div class="track"><em class="h-${h}" style="width:${pct}%"></em></div></div></div>`).join(''))}
${card('', 'Made this week', 'Pictures, clips and recordings', '7 days', `<div class="big">181 <small>items</small></div><p class="sub">24 more than last week</p><div class="bars">${week.map(([d, v, h]) => `<div><span class="bars__value h-${h}">${v}</span><em class="h-${h}" style="height:${v * 1.9}px"></em><span class="sub">${d}</span></div>`).join('')}</div>`)}
</div>`;

const create = `${top('Images', 'Create stills and references', btn('Generate 4', 'dark', 'Sparkles'))}
<div class="studio"><aside class="card pages"><h3>Create</h3>${PAGES.create.map(([i, name, h]) => `<button class="page ${name === 'Images' ? 'is-on' : ''}">${tile(i, h, 'sm')}${name}</button>`).join('')}</aside>
<div class="col">${card('', 'What should the image show?', '', '', `<textarea rows="4" aria-label="Prompt">A weathered iron pillar in a courtyard at sunrise, long shadows, visitors for scale</textarea>
<div class="chips">${[['Cinematic', 'violet', 'Film'], ['Golden hour', 'amber', 'Sun'], ['35 mm lens', 'blue', 'Aperture'], ['Documentary', 'teal', 'Camera']].map(([t, h, i]) => `<span class="choice h-${h}">${icon(i, 14)}${t}</span>`).join('')}<span class="choice">${icon('Plus', 14)}Add look</span></div>`)}
<div class="gallery">${['violet,pink', 'amber,red', 'blue,teal', 'teal,green'].map((g, i) => { const [a, b] = g.split(','); return `<figure class="card shot"><div style="background:linear-gradient(140deg,var(--${a}),var(--${b}))">${icon('Image', 34, 1.5)}</div><figcaption><b>Take ${i + 1}</b><span class="grow"></span>${btn('', 'small ghost', 'Heart')}${btn('Use', 'small dark', 'Check')}</figcaption></figure>`; }).join('')}</div></div>
<aside class="col">${card('', 'Setup', '', '', `<label class="field">Model<select><option>Gemini image</option></select></label><label class="field">Shape<span class="seg"><button class="is-on">16:9</button><button>9:16</button><button>1:1</button></span></label><label class="field">Detail<input type="range" value="70"></label>`)}
${card('', 'This run', '', '', `<div class="ring"><span><b>4</b>images</span></div><p class="sub center">Uses your own provider key</p>`)}</aside></div>`;

const controls = `${top('Controls', 'The parts every page is built from', btn('Primary', 'dark', 'Plus'))}
<div class="row row--two">
${card('', 'Buttons', '', '', `<div class="chips">${btn('Primary', 'dark', 'Check')}${btn('Accent', 'accent', 'Sparkles')}${btn('Secondary', 'ghost', 'Pencil')}${btn('Delete', 'danger', 'Trash2')}</div>`)}
${card('', 'Status', '', '', `<div class="chips">${chip('Done', 'green')}${chip('Waiting', 'amber')}${chip('Failed', 'red')}${chip('Running', 'blue')}${chip('Queued', 'grey')}</div>`)}
${card('', 'Engine colours and icons', 'The same colour means the same thing on every page', '', `<div class="chips">${[['Image', 'pink', 'Images'], ['Video', 'blue', 'Video'], ['Mic', 'teal', 'Voice'], ['Music', 'amber', 'Sound'], ['ScrollText', 'violet', 'Script'], ['Upload', 'green', 'Export']].map(([i, h, t]) => `<span class="named">${tile(i, h)}${t}</span>`).join('')}</div>`)}
${card('', 'Fields', '', '', `<label class="field">Title<input placeholder="Name this film"></label><label class="field">Voice<select><option>Local voice</option></select></label>`)}
</div>`;

const css = `
:root{--bg:#e9eaee;--shell:#f4f5f7;--card:#fff;--soft:#f5f6f9;--line:#e7e9ee;--ink:#15161a;--muted:#626773;--on-ink:#fff;--shadow:0 1px 2px rgb(18 22 40/.05),0 10px 28px rgb(18 22 40/.07);
--violet:#7c5cfc;--blue:#3b9dea;--teal:#12b5a0;--green:#2fb866;--amber:#f2a31b;--pink:#e8579c;--red:#ee5253;--grey:#b9bec9}
[data-theme=dark]{--bg:#08090c;--shell:#101116;--card:#191b22;--soft:#21242d;--line:#2b2f3a;--ink:#f3f4f7;--muted:#a6acba;--on-ink:#15161a;--shadow:0 1px 2px rgb(0 0 0/.4),0 12px 30px rgb(0 0 0/.32);--grey:#4b5262}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 "Plus Jakarta Sans","Segoe UI",system-ui,sans-serif}
h1,h3,p,figure{margin:0}h1{font-size:23px;font-weight:800;letter-spacing:-.02em}h3{font-size:15px;font-weight:700}button,input,select,textarea{font:inherit;color:inherit}button{cursor:pointer}
.bar-top{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:12px}.bar-top button{border:0;border-radius:99px;padding:7px 16px;background:var(--card);box-shadow:var(--shadow);font-weight:600}.bar-top button.is-on{background:var(--ink);color:var(--on-ink)}
.app{display:grid;grid-template-columns:86px minmax(0,1fr);gap:4px;margin:0 16px 16px;background:var(--shell);border-radius:28px;box-shadow:var(--shadow);overflow:hidden}
.rail{display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 6px;background:var(--card)}
.logo{display:grid;place-items:center;width:46px;height:46px;border-radius:15px;background:var(--ink);color:var(--on-ink);margin-bottom:8px}
.rail__item{display:grid;justify-items:center;gap:2px;border:0;background:none;color:var(--muted);font-size:11px;font-weight:600;width:100%;padding:3px 0}
.rail__icon{position:relative;display:grid;place-items:center;width:44px;height:32px;border-radius:12px;transition:background .15s}.rail__item:hover .rail__icon{background:var(--soft)}
.rail__item.is-on{color:var(--ink)}.rail__item.is-on .rail__icon{background:var(--ink);color:var(--on-ink)}
.rail__icon b,.round b{position:absolute;top:-3px;right:3px;min-width:15px;height:15px;border-radius:99px;background:var(--red);color:#fff;font-size:9px;display:grid;place-items:center}
.avatar{display:grid;place-items:center;width:40px;height:40px;border-radius:99px;background:linear-gradient(135deg,var(--violet),var(--pink));color:#fff;font-weight:800;margin-top:6px}
.grow{flex:1}.main{padding:18px;display:flex;flex-direction:column;gap:14px;min-width:0}
.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.search{display:flex;align-items:center;gap:8px;background:var(--card);border-radius:13px;padding:8px 12px;box-shadow:var(--shadow);color:var(--muted);width:280px}.search input{border:0;background:none;outline:0;flex:1;min-width:0}kbd{border:1px solid var(--line);border-radius:6px;padding:0 6px;font-size:11px}
.round{position:relative;width:40px;height:40px;border:0;border-radius:13px;background:var(--card);box-shadow:var(--shadow);display:grid;place-items:center}
.btn{display:inline-flex;align-items:center;gap:7px;border:0;border-radius:13px;padding:9px 16px;font-weight:700;background:var(--soft)}.btn.small{padding:6px 11px;font-size:12px;border-radius:10px}
.btn.dark{background:var(--ink);color:var(--on-ink)}.btn.ghost{background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}.btn.accent{background:linear-gradient(135deg,#6d46f0,#c4327d);color:#fff}.btn.danger{background:#c62f33;color:#fff}.btn:hover{filter:brightness(1.07)}
.card{background:var(--card);border-radius:20px;padding:16px;box-shadow:var(--shadow);min-width:0}.card__head{display:flex;justify-content:space-between;gap:10px;margin-bottom:12px}
.sub{color:var(--muted);font-size:12px}.center{text-align:center}.tag,.pill{align-self:flex-start;background:var(--soft);border-radius:9px;padding:3px 10px;font-size:11px;font-weight:700;white-space:nowrap}
.h-violet{--h:var(--violet)}.h-blue{--h:var(--blue)}.h-teal{--h:var(--teal)}.h-green{--h:var(--green)}.h-amber{--h:var(--amber)}.h-pink{--h:var(--pink)}.h-red{--h:var(--red)}.h-grey{--h:var(--grey)}
.tile{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:13px;background:color-mix(in srgb,var(--h) 17%,var(--card));color:color-mix(in srgb,var(--h) 78%,var(--ink));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--h) 28%,transparent)}.tile--sm{width:30px;height:30px;border-radius:10px}
.chip{display:inline-block;border-radius:8px;padding:2px 9px;font-size:11px;font-weight:800;background:color-mix(in srgb,var(--h) 16%,var(--card));color:color-mix(in srgb,var(--h) 55%,var(--ink));white-space:nowrap}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:14px}
.stat{display:grid;grid-template-columns:auto 1fr;column-gap:10px;align-items:center}.stat__label{font-weight:600;color:var(--muted)}.stat strong{grid-column:1/-1;font-size:30px;font-weight:800;letter-spacing:-.02em;margin-top:6px}.stat strong small,.big small{font-size:14px;color:var(--muted);font-weight:600}.stat>.sub{grid-column:1/-1}.stat__chart{grid-column:1/-1;height:36px;display:flex;align-items:flex-end;margin-top:6px}
.spark{height:34px}.mini{display:grid;gap:5px;width:100%}.mini span{display:flex;align-items:center;gap:6px}.mini i{width:7px;height:7px;border-radius:9px;background:var(--h)}.mini em{height:5px;border-radius:9px;background:var(--h)}
.split{display:flex;gap:4px;width:100%}.split span{flex:1;height:8px;border-radius:9px;background:var(--h)}
.row{display:grid;gap:14px}.row--main{grid-template-columns:minmax(0,1.85fr) minmax(320px,1fr)}.row--three{grid-template-columns:repeat(3,minmax(0,1fr))}.row--two{grid-template-columns:repeat(2,minmax(0,1fr))}
.today__body{display:flex;gap:18px;align-items:center}.dial{width:280px;flex:none}.dial__big{font-size:16px;font-weight:800;fill:var(--ink)}.dial__small{font-size:9px;fill:var(--muted)}
.feed{flex:1;min-width:0}.legend{display:flex;flex-wrap:wrap;gap:12px;font-size:11px;font-weight:600;color:var(--muted);margin-bottom:8px}.legend i{display:inline-block;width:8px;height:8px;border-radius:9px;background:var(--h);margin-right:5px}
.feed__row{display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--line);font-size:12.5px}.feed__row time{color:var(--muted);font-variant-numeric:tabular-nums;font-size:11px}.feed__text{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.todo{display:flex;gap:11px;background:var(--soft);border-radius:15px;padding:11px;margin-bottom:9px}.todo__main{flex:1;min-width:0}.todo__title{display:flex;justify-content:space-between;gap:8px}.todo__foot{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}.todo .pill{background:var(--card);align-self:center}
.track{height:7px;background:var(--soft);border-radius:9px;overflow:hidden}.track em{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,color-mix(in srgb,var(--h) 55%,var(--card)),var(--h))}
.stage{display:grid;grid-template-columns:auto 64px 1fr 44px;gap:10px;align-items:center;margin-bottom:9px}.stage .pill{text-align:center;align-self:center;padding:2px 0}
.more{display:flex;align-items:center;gap:4px;margin-left:auto;border:0;background:none;font-weight:700;font-size:12px}
.near{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;margin-bottom:10px}.near__title{display:flex;justify-content:space-between;gap:8px;margin-bottom:5px;font-size:12.5px}.near__title b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.big{font-size:30px;font-weight:800;letter-spacing:-.02em}.bars{display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px}.bars div{display:grid;justify-items:center;gap:5px}.bars em{width:26px;border-radius:9px;background:linear-gradient(180deg,var(--h),color-mix(in srgb,var(--h) 55%,var(--card)));box-shadow:0 6px 14px color-mix(in srgb,var(--h) 35%,transparent)}.bars__value{font-size:11px;font-weight:800;color:color-mix(in srgb,var(--h) 60%,var(--ink))}
.studio{display:grid;grid-template-columns:200px minmax(0,1fr) 270px;gap:14px;align-items:start}.col{display:flex;flex-direction:column;gap:14px;min-width:0}
.pages{display:grid;gap:3px}.pages h3{margin-bottom:8px}.page{display:flex;gap:9px;align-items:center;border:0;background:none;padding:5px;border-radius:13px;font-weight:600;text-align:left}.page:hover,.page.is-on{background:var(--soft)}
textarea,select,.field input:not([type=range]){width:100%;border:1px solid var(--line);background:var(--soft);border-radius:13px;padding:10px 12px;outline-color:var(--violet)}textarea{resize:vertical}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;align-items:center}.choice{display:inline-flex;align-items:center;gap:6px;border-radius:99px;padding:6px 12px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--h,var(--grey)) 15%,var(--card))}
.gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.shot{padding:8px}.shot>div{aspect-ratio:16/9;border-radius:14px;display:grid;place-items:center;color:#fff}.shot figcaption{display:flex;align-items:center;gap:6px;padding:8px 4px 0}
.field{display:grid;gap:5px;font-size:12px;font-weight:700;color:var(--muted);margin-bottom:11px}.field input,.field select{color:var(--ink)}input[type=range]{accent-color:var(--violet);width:100%}
.seg{display:flex;background:var(--soft);border-radius:12px;padding:3px}.seg button{flex:1;border:0;background:none;border-radius:9px;padding:6px;font-weight:700}.seg button.is-on{background:var(--card);color:var(--ink);box-shadow:var(--shadow)}
.ring{width:120px;height:120px;margin:0 auto 8px;border-radius:99px;display:grid;place-items:center;background:conic-gradient(var(--violet) 0 25%,var(--pink) 0 50%,var(--amber) 0 75%,var(--teal) 0)}.ring span{display:grid;place-content:center;text-align:center;width:88px;height:88px;border-radius:99px;background:var(--card);font-size:11px;color:var(--muted)}.ring b{font-size:24px;color:var(--ink)}
.named{display:inline-flex;align-items:center;gap:8px;font-weight:700;margin-right:8px}
.note{margin:0 16px 20px;text-align:center}
[hidden]{display:none!important}
@media(max-width:1180px){.row--main,.row--three{grid-template-columns:minmax(0,1fr)}.studio{grid-template-columns:minmax(0,1fr)}.today__body{flex-direction:row}}
@media(max-width:720px){.app{grid-template-columns:minmax(0,1fr)}.rail{flex-direction:row;overflow-x:auto}.today__body{flex-direction:column}.row--two,.gallery{grid-template-columns:minmax(0,1fr)}.search{width:100%}}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Vivid Design Sample</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<style>${css}</style></head><body data-theme="light">
<div class="bar-top"><button data-screen-pick="home" class="is-on">Home dashboard</button><button data-screen-pick="create">Create: Images</button><button data-screen-pick="controls">Controls</button><button data-theme-pick="light" class="is-on">Light</button><button data-theme-pick="dark">Dark</button></div>
<div class="app">${rail}<div><main class="main" data-screen="home">${home}</main><main class="main" data-screen="create" hidden>${create}</main><main class="main" data-screen="controls" hidden>${controls}</main></div></div>
<p class="note sub">Sample only. Every name and number here is made up.</p>
<script>
const q = new URLSearchParams(location.search);
function mark(sel, attr, value) { document.querySelectorAll(sel).forEach((b) => b.classList.toggle('is-on', b.getAttribute(attr) === value)); }
function screen(id) { document.querySelectorAll('[data-screen]').forEach((el) => { el.hidden = el.dataset.screen !== id; }); mark('[data-screen-pick]', 'data-screen-pick', id); mark('.rail__item', 'data-go', id); }
function theme(t) { document.body.dataset.theme = t; mark('[data-theme-pick]', 'data-theme-pick', t); }
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.screenPick) screen(b.dataset.screenPick); if (b.dataset.go) screen(b.dataset.go); if (b.dataset.themePick) theme(b.dataset.themePick); });
screen(q.get('screen') || 'home'); theme(q.get('theme') || 'light');
</script></body></html>
`;

const out = resolve(process.cwd(), 'mockups/design-vivid.html');
writeFileSync(out, html);
console.log(`Wrote ${out}`);
