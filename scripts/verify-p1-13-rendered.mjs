#!/usr/bin/env node
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const runKind = process.env.P1_13_RUN_KIND || 'development';
const outputDir = resolve(root, 'output/pdf');
const resultDir = resolve(root, 'docs/ui-audit/results/p1-13-storyboard-pdf');
mkdirSync(resultDir, { recursive: true });

const source = JSON.parse(readFileSync(resolve('F:/ai-video-production-editor-qa/pipeline-audit-2026-11-06/project.json'), 'utf8'));
const sourceShots = source.projectHub.shotPrompts;
const labelsFor = (count) => {
  const counters = new Map();
  return sourceShots.slice(0, count).map((shot) => {
    const scene = Number(shot.sceneNumber) || 1;
    const within = (counters.get(scene) || 0) + 1;
    counters.set(scene, within);
    return `S${String(scene).padStart(2, '0')}-${String(within).padStart(2, '0')}`;
  });
};

const cases = [
  { id: 'single-shot', shots: 1, maxPages: 2 },
  { id: 'twelve-shots', shots: 12, minPages: 13, maxPages: 15 },
  { id: 'large-uneven', shots: 24, minPages: 25, maxPages: 32 },
  { id: 'unicode-missing-media', shots: 3, maxPages: 4, unicode: true, missingMedia: true },
];

const results = [];
for (const testCase of cases) {
  const filePath = resolve(outputDir, `p1-13-${runKind === 'development' ? '' : `${runKind}-`}${testCase.id}.pdf`);
  const document = await getDocument({ data: new Uint8Array(readFileSync(filePath)) }).promise;
  const failures = [];
  const pages = [];
  const baseLabels = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim();
    const outOfBounds = content.items.filter((item) => {
      if (!item.str?.trim()) return false;
      const x = item.transform?.[4] || 0;
      const y = item.transform?.[5] || 0;
      return x < -1 || y < -1 || x + (item.width || 0) > viewport.width + 1 || y > viewport.height + 1;
    });
    if (viewport.width <= viewport.height) failures.push(`Page ${pageNumber} is not landscape.`);
    if (text.length < 100) failures.push(`Page ${pageNumber} is blank or suspiciously sparse (${text.length} characters).`);
    if (!text.includes(`Page ${pageNumber}`)) failures.push(`Page ${pageNumber} is missing its matching footer number.`);
    if (outOfBounds.length) failures.push(`Page ${pageNumber} has ${outOfBounds.length} text items outside the page bounds.`);
    const base = text.match(/Shot (S\d{2}-\d{2}) D I R E C/);
    if (base) baseLabels.push(base[1]);
    if (pageNumber > 1 && !base && !/Shot S\d{2}-\d{2} · continuation \d+/.test(text)) {
      failures.push(`Page ${pageNumber} is neither a shot page nor a labeled continuation.`);
    }
    pages.push({ pageNumber, textLength: text.length, width: viewport.width, height: viewport.height, baseShot: base?.[1] || null, continuation: /continuation \d+/.test(text) });
  }

  const expectedLabels = labelsFor(testCase.shots);
  if (JSON.stringify(baseLabels) !== JSON.stringify(expectedLabels)) {
    failures.push(`Shot order/uniqueness mismatch. Expected ${expectedLabels.join(', ')}, received ${baseLabels.join(', ')}.`);
  }
  if (document.numPages < (testCase.minPages || 1) || document.numPages > testCase.maxPages) {
    failures.push(`Unexpected page count ${document.numPages}; expected ${testCase.minPages || 1}-${testCase.maxPages}.`);
  }
  if (testCase.id === 'twelve-shots' && document.numPages >= 26) failures.push('The recorded 12-shot/26-page regression returned.');
  // Re-read text only for the semantic fixture assertions without storing private project copy in the report.
  let combinedText = '';
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const content = await (await document.getPage(pageNumber)).getTextContent();
    combinedText += ` ${content.items.map((item) => item.str).join(' ')}`;
  }
  if (testCase.unicode && !combinedText.includes('दृश्य')) failures.push('Devanagari text was not preserved in the PDF text layer.');
  if (testCase.unicode && !/[\u0600-\u06ff\ufb50-\ufdff\ufe70-\ufeff]/u.test(combinedText)) failures.push('Arabic glyphs were not preserved in the PDF text layer.');
  if (testCase.unicode && !combinedText.includes('東京')) failures.push('Japanese text was not preserved in the PDF text layer.');
  if (testCase.missingMedia && (combinedText.match(/NO STORYBOARD FRAME/g) || []).length !== testCase.shots) failures.push('Missing-media placeholders are incomplete.');

  results.push({ id: testCase.id, filePath, pages: document.numPages, expectedShots: testCase.shots, baseLabels, pageAudit: pages, failures });
}

const report = {
  generatedAt: new Date().toISOString(),
  runKind,
  summary: { checks: results.length, failedChecks: results.filter((entry) => entry.failures.length).length },
  results,
};
writeFileSync(resolve(resultDir, `rendered-pdf-audit-${runKind}.json`), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-13 ${runKind} rendered PDF audit: ${report.summary.checks} checks, ${report.summary.failedChecks} failures`);
if (report.summary.failedChecks) process.exitCode = 1;
