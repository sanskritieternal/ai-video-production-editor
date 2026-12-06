import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// The AI providers page of Settings is split into four tabs (APP-427). The panels all stay mounted and are only
// hidden, so a key typed on one tab is not lost on another and the single Save button still saves everything.
const modal = readFileSync(join(process.cwd(), 'src/components/ApiKeyModal.tsx'), 'utf8').replace(/\r\n/g, '\n');
const css = readFileSync(join(process.cwd(), 'index.css'), 'utf8').replace(/\r\n/g, '\n');

test('AI providers has the five tabs in order, the Overview first', () => {
  const ids = [...modal.matchAll(/\{ id: '(overview|connect|endpoints|defaults|models)', label: '([^']+)', count:/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(ids, ['overview:Overview', 'connect:Connect', 'endpoints:Custom endpoints', 'defaults:Defaults', 'models:Models']);
  assert.match(modal, /type AiProvidersTab = SettingsTab;/);
});

test('every tab has a panel that is hidden, not unmounted, when another tab is chosen', () => {
  for (const id of ['overview', 'connect', 'endpoints', 'defaults', 'models']) {
    assert.match(modal, new RegExp(`id="ai-panel-${id}"[^>]*hidden=\\{aiTab !== '${id}'\\}`), `panel ${id} is not hidden by the tab`);
  }
  assert.doesNotMatch(modal, /aiTab === '[a-z]+' && \(/, 'a panel is rendered only while its tab is open');
  assert.match(css, /\.settings__tabpanel\[hidden\] \{ display: none; \}/);
});

test('the controls the checks and the guide point at sit in the right tab', () => {
  const panel = (id: string) => {
    const start = modal.indexOf(`id="ai-panel-${id}"`);
    assert.ok(start > 0, `panel ${id} missing`);
    const next = modal.indexOf('settings__tabpanel', start + 20);
    return modal.slice(start, next === -1 ? modal.length : next);
  };
  assert.match(panel('overview'), /<AiProvidersOverview/);
  assert.match(modal, /useState<AiProvidersTab>\('overview'\)/, 'the page should open on the Overview');
  assert.match(panel('defaults'), /data-testid="preferred-provider-settings"/);
  assert.match(panel('defaults'), /data-testid="transcription-provider-setting"/);
  assert.match(panel('models'), /data-testid="models-page"/);
  assert.match(panel('connect'), /data-testid="providers-without-card"/);
  assert.match(panel('connect'), /KEY_GROUPS\.map/);
  assert.match(panel('endpoints'), /<CustomEndpointsSection/);
});

test('the tab bar is reachable by an automation id for each tab', () => {
  assert.match(modal, /data-automation-id=\{`settings\.ai\.tab\.\$\{tab\.id\}`\}/);
});
