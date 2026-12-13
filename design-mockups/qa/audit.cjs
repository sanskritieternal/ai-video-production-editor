// Completeness audit: visible strings in the real source vs text present in each mockup page.
const fs = require('fs'), path = require('path');
const { chromium } = require('F:/ai-video-production-editor/node_modules/playwright-core');
const R = 'F:/ai-video-production-editor/src/';
const W = R + 'workspaces/', C = R + 'components/', PH = W + 'project-hub/';
const MAP = {
  script: [PH + 'ScriptPhase.tsx', C + 'PackageImportButton.tsx', C + 'FilmLookPanel.tsx', C + 'FilmLookDriftCheck.tsx'],
  world: [PH + 'WorldbuildingPhase.tsx', C + 'ProjectWorldbuildingPanel.tsx', C + 'WorldChipPicker.tsx'],
  concept: [PH + 'ConceptPhase.tsx', PH + 'CharacterSheetModal.tsx', PH + 'ReferenceCard.tsx'],
  storyboard: [PH + 'StoryboardPhase.tsx', PH + 'ShotTile.tsx', PH + 'SceneWallPhase.tsx'],
  filming: [PH + 'FilmingPhase.tsx', C + 'BatchControls.tsx', C + 'AudioPolicyPanel.tsx', C + 'MusicSourcePanel.tsx', C + 'CuePlanPanel.tsx', C + 'QaPanel.tsx', C + 'DialogueRoutePanel.tsx', C + 'NarratorPanel.tsx', C + 'ShotReviewGrid.tsx', PH + 'ShotTakeReviewPanel.tsx', PH + 'FrameChainControls.tsx'],
  'pipeline-review': [PH + 'ReviewPhase.tsx'],
  marketing: [PH + 'MarketingPhase.tsx'],
  publishing: [C + 'PublishingView.tsx', C + 'PublishPlanPanel.tsx'],
  'pipeline-director': [PH + 'DirectorPhase.tsx'],
  export: [W + 'ExportWorkspace.tsx', W + 'export-pro/'],
  dashboard: [W + 'DashboardWorkspace.tsx', W + 'VividHome.tsx'],
  projects: [W + 'ProjectsTableView.tsx'],
  distribution: [W + 'DistributionWorkspace.tsx'],
  team: [W + 'TeamWorkspace.tsx', PH + 'TeamPhase.tsx'],
  library: [W + 'AssetLibraryWorkspace.tsx'],
  moodboard: [W + 'MoodboardWorkspace.tsx'],
  'brand-kit': [W + 'BrandKitWorkspace.tsx'],
  research: [W + 'NotebookLMWorkspace.tsx'],
  plugins: [W + 'PluginsWorkspace.tsx'],
  microdrama: [W + 'MicrodramaWorkspace.tsx'],
  'sg-runs': [W + 'script-generator/'], 'sg-wizard': [W + 'script-generator/'], 'sg-library': [W + 'script-generator/'], 'sg-settings': [W + 'script-generator/'],
  scriptflow: [W + 'ScriptFlowWorkspace.tsx'], 'bulk-queue': [W + 'BulkQueueWorkspace.tsx'], import: [W + 'ImportWorkspace.tsx'], design: [W + 'DesignWorkspace.tsx'],
  images: [W + 'ImageGenerationWorkspace.tsx', W + 'imageGen/'], video: [W + 'VideoGenerationWorkspace.tsx'], nodes: [W + 'NodeWorkspace.tsx'],
  'set-design': [W + 'SetDesignWorkspace.tsx', W + 'set-pro/'], 'scene-map': [W + 'SceneMapWorkspace.tsx'], previs: [W + 'PrevisWorkspace.tsx'],
  'world-gen': [W + 'WorldGenerationWorkspace.tsx'], avatar: [W + 'AvatarWorkspace.tsx'], voice: [W + 'VoiceStudioWorkspace.tsx'], sound: [W + 'SoundWorkspace.tsx', W + 'sound-pro/'],
  timeline: [W + 'EditWorkspace.tsx', W + 'edit-pro/'], photo: [W + 'PhotoWorkspace.tsx', W + 'photo-pro/'], upscale: [W + 'UpscaleWorkspace.tsx'],
  composite: [W + 'CompositingWorkspace.tsx', W + 'fusion-pro/', W + 'fusion-ae/', W + 'fusion-nuke/'], trim: [W + 'TrimWorkspace.tsx'], color: [W + 'GradingWorkspace.tsx', W + 'color-pro/'],
  analysis: [W + 'AnalysisWorkspace.tsx'], 'review-director': [W + 'ReviewWorkspace.tsx'], requests: [W + 'RequestsWorkspace.tsx'],
  guide: [W + 'GuideWorkspace.tsx'], changelog: [W + 'ChangelogWorkspace.tsx'], mcp: [W + 'McpWorkspace.tsx'], 'design-system': [W + 'DesignSystemWorkspace.tsx'],
};
function listFiles(p) {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).filter(f => /\.tsx$/.test(f) && !/\.test\./.test(f)).map(f => p + f);
  return [p];
}
const norm = s => s.toLowerCase().replace(/&amp;/g, '&').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^a-z0-9&%$ ]+/g, ' ').replace(/\s+/g, ' ').trim();
function strings(src) {
  src = src.replace(/^import[\s\S]*?from\s+['"][^'"]+['"];?/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const out = new Set();
  const add = s => {
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length < 4 || s.length > 90) return;
    if (!/[A-Za-z]{3}/.test(s)) return;
    if (/^[A-Z0-9_]+,?$/.test(s) || /[,(]$/.test(s) || s.endsWith('&&') || s.endsWith('||') || /^Promise([^A-Za-z]|$)/.test(s) || /Icon([^A-Za-z]|$)/.test(s) || /^(void|null|true|false|undefined|return)([^A-Za-z]|$)/.test(s)) return;
    if (/[{}<>=;]|=>|\$\{|^\.|\/\/|\bpx\b|\brem\b|var\(|\.tsx?\b|^https?:/.test(s)) return;
    if (!/\s/.test(s) && !/^[A-Z]/.test(s)) return;          // lowercase single tokens are identifiers
    if (!/\s/.test(s) && /[a-z][A-Z]/.test(s)) return;       // camelCase
    if (/^[a-z]+([-_:][a-z0-9]+)+$/.test(s)) return;         // kebab/snake ids
    if (/^(app-|pk-|project-hub|text-|bg-|flex|grid|border)/.test(s)) return;
    out.add(s);
  };
  let m;
  const jsx = />\s*([^<>{}\n][^<>{}]{2,100}?)\s*</g; while ((m = jsx.exec(src))) add(m[1]);
  const jsxLine = /^\s+([A-Z][^<>{}=;\n]{3,80})\s*$/gm; while ((m = jsxLine.exec(src))) add(m[1]);
  const attr = /\b(?:label|title|placeholder|aria-label|alt|hint|description|helpText|tooltip|text|summary|caption|emptyText)\s*[=:]\s*(?:\{\s*)?(["'`])((?:(?!\1)[^\\\n])+)\1/g; while ((m = attr.exec(src))) add(m[2]);
  const jstr = /\{\s*(["'])((?:(?!\1)[^\\\n])+)\1\s*\}/g; while ((m = jstr.exec(src))) add(m[2]);
  return [...out];
}
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const res = {};
  const ONLY = process.argv.slice(2);
  for (const [slug, srcs] of Object.entries(MAP)) {
    if (ONLY.length && !ONLY.includes(slug)) continue;
    const files = [...new Set(srcs.flatMap(listFiles))];
    let all = new Set();
    for (const f of files) { try { strings(fs.readFileSync(f, 'utf8')).forEach(s => all.add(s)); } catch (e) { } }
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto('http://127.0.0.1:'+(process.env.PORT||5306)+'/pages/' + slug + '.html');
    await p.waitForTimeout(500);
    const text = await p.evaluate(() => {
      const root = document.getElementById('content');
      let t = root.textContent + ' ';
      root.querySelectorAll('*').forEach(e => { for (const a of ['title', 'placeholder', 'aria-label', 'alt', 'value']) { const v = e.getAttribute && e.getAttribute(a); if (v) t += ' ' + v; } });
      root.querySelectorAll('option').forEach(o => { t += ' ' + o.textContent; });
      return t;
    });
    const hay = ' ' + norm(text) + ' ';
    const missing = [];
    for (const s of all) { const n = norm(s); if (n.length < 4) continue; if (!hay.includes(n)) missing.push(s); }
    res[slug] = { files: files.length, strings: all.size, missing };
    await p.close();
    console.log(slug.padEnd(18), 'files', String(files.length).padStart(3), 'strings', String(all.size).padStart(4), 'missing', String(missing.length).padStart(4));
  }
  await b.close();
  fs.writeFileSync('F:/ai-video-production-editor/design-mockups/qa/audit-' + (ONLY.join('_') || 'all') + '.json', JSON.stringify(res, null, 1));
})();
