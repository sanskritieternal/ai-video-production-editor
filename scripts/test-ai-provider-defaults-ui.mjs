#!/usr/bin/env node
/** Optional browser smoke test. Requires a locally installed Google Chrome. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const port = 5178;
const baseUrl = process.env.AVPE_UI_TEST_URL || `http://127.0.0.1:${port}`;
const server = process.env.AVPE_UI_TEST_URL ? null : spawn(process.execPath, [
  'node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--logLevel', 'error',
], { stdio: 'ignore' });

const waitForServer = async () => {
  // The first Vite start after a config or dependency change bundles dependencies and took about 80 seconds here, so wait up to 3 minutes.
  for (let attempt = 0; attempt < 360; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/studio.html`);
      if (response.ok) return;
    } catch { /* Vite is still starting. */ }
    if (server && server.exitCode !== null) throw new Error(`Vite exited with code ${server.exitCode}.`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`The test server did not start at ${baseUrl}.`);
};

const openStudioSettings = async (browser) => {
  const page = await browser.newPage();
  await page.goto(`${baseUrl}/studio.html`, { timeout: 120000 });
  await page.getByRole('button', { name: 'Skip' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Default AI providers').waitFor();
  return { page, dialog };
};

// The "Video" row of Default AI providers. The App-wide preferred provider select also has a value="custom" option, so match on the row's label.
const videoProviderSelect = (dialog) => dialog.locator('label.pk-field:has(> span:text-is("Video")) > select');
const saveSettings = async (dialog) => dialog.getByRole('button', { name: 'Save', exact: true }).click();

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ channel: 'chrome', headless: true });

  const { page, dialog } = await openStudioSettings(browser);
  await videoProviderSelect(dialog).selectOption('fal');
  await dialog.locator('select:has(option[value="kling-v3-pro-t2v-fal"])').selectOption('kling-v3-pro-t2v-fal');
  await saveSettings(dialog);
  await page.getByRole('button', { name: 'Make Video' }).click();
  const engine = page.locator('select').first();
  for (const localModel of ['wan-22-5b-local', 'ltx-23-local', 'ltx-25-local', 'custom-video']) {
    assert.equal(await engine.locator(`option[value="${localModel}"]`).count(), 1, `${localModel} must be selectable`);
  }
  assert.equal(await engine.inputValue(), 'kling-v3-pro-t2v-fal');

  await page.getByRole('button', { name: 'Settings' }).first().click();
  await videoProviderSelect(page.getByRole('dialog')).selectOption('gemini');
  await saveSettings(page.getByRole('dialog'));
  assert.equal(await engine.inputValue(), 'gemini-omni', 'an unsaved model follows the changed default');

  await engine.selectOption('seedance-25-t2v-fal');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await videoProviderSelect(page.getByRole('dialog')).selectOption('fal');
  await saveSettings(page.getByRole('dialog'));
  assert.equal(await engine.inputValue(), 'seedance-25-t2v-fal', 'a manual model wins over the default');
  await page.getByRole('button', { name: 'Make Image' }).click();
  await page.getByRole('button', { name: 'Make Video' }).click();
  assert.equal(await page.locator('select').first().inputValue(), 'seedance-25-t2v-fal', 'the project model survives a remount');
  await page.close();

  const custom = await openStudioSettings(browser);
  await videoProviderSelect(custom.dialog).selectOption('custom');
  await custom.dialog.getByText('Custom self-hosted video API').click();
  const inputs = custom.dialog.locator('details').filter({ hasText: 'Custom self-hosted video API' });
  await inputs.locator('input[placeholder="http://127.0.0.1:8000"]').fill('http://127.0.0.1:8000');
  await inputs.locator('input[placeholder="/generate"]').fill('/generate');
  await inputs.locator('input[placeholder^="2, 3, 4"]').fill('7, 14, 60');
  await saveSettings(custom.dialog);
  await custom.page.getByRole('button', { name: 'Make Video' }).click();
  assert.equal(await custom.page.locator('select').first().inputValue(), 'custom-video');
  assert.deepEqual(await custom.page.locator('select').nth(1).locator('option').evaluateAll((options) => options.map((option) => Number(option.value))), [7, 14, 60]);
  await custom.page.getByRole('button', { name: 'My Project' }).first().click();
  await custom.page.getByRole('button', { name: /Filming/ }).click();
  assert.deepEqual(await custom.page.locator('.phase-bar__tools select').first().locator('option').evaluateAll((options) => options.map((option) => Number(option.value))), [7, 14, 60]);
  await custom.page.close();

  const veo = await openStudioSettings(browser);
  await videoProviderSelect(veo.dialog).selectOption('custom');
  await veo.dialog.getByText('Custom self-hosted video API', { exact: true }).click();
  const veoSettings = veo.dialog.locator('details').filter({ hasText: 'Custom self-hosted video API' });
  await veoSettings.locator('select:has(option[value="veo-studio"])').selectOption('veo-studio');
  assert.equal(await veoSettings.locator('input[placeholder="http://127.0.0.1:8000"]').inputValue(), 'http://127.0.0.1:38108/v1');
  await veoSettings.locator('input[type="password"]').fill('veo_test_only');
  await veoSettings.locator('select:has(option[value="1080"])').selectOption('1080');
  await saveSettings(veo.dialog);
  await veo.page.getByRole('button', { name: 'Make Video' }).click();
  assert.equal(await veo.page.locator('select').first().inputValue(), 'custom-video');
  assert.deepEqual(await veo.page.locator('select').nth(1).locator('option').evaluateAll((options) => options.map((option) => Number(option.value))), [4, 6, 8]);
  assert.equal(await veo.page.locator('select').nth(1).inputValue(), '8');
  assert.equal(await veo.page.getByRole('button', { name: '16:9', exact: true }).count(), 1);
  assert.equal(await veo.page.getByRole('button', { name: '9:16', exact: true }).count(), 1);
  assert.equal(await veo.page.getByRole('button', { name: '1:1', exact: true }).count(), 0);
  await veo.page.getByRole('button', { name: 'My Project' }).first().click();
  await veo.page.getByRole('button', { name: /Filming/ }).click();
  assert.equal(await veo.page.locator('.phase-bar__tools select').first().inputValue(), '8', 'Project Hub starts VEO at eight seconds');
  assert.deepEqual(await veo.page.locator('.phase-bar__tools select').first().locator('option').evaluateAll((options) => options.map((option) => Number(option.value))), [4, 6, 8]);
  await veo.page.getByRole('button', { name: 'Settings' }).first().click();
  await veo.page.getByRole('dialog').getByText('Custom self-hosted video API', { exact: true }).click();
  const savedVeo = veo.page.getByRole('dialog').locator('details').filter({ hasText: 'Custom self-hosted video API' });
  assert.equal(await savedVeo.locator('select:has(option[value="veo-studio"])').inputValue(), 'veo-studio');
  assert.equal(await savedVeo.locator('select:has(option[value="1080"])').inputValue(), '1080');
  await veo.page.close();

  const sound = await openStudioSettings(browser);
  await sound.dialog.locator('select:has(option[value="sonauto-v3"])').selectOption('sonauto-v3');
  await sound.dialog.locator('input[placeholder^="eleven_multilingual_v2"]').fill('eleven_turbo_v2');
  await saveSettings(sound.dialog);
  await sound.page.getByRole('button', { name: 'Music' }).click();
  const voiceProvider = sound.page.locator('.fl-gen select').first();
  const voiceModel = sound.page.locator('details.fl-form__advanced input').nth(1);
  assert.equal(await voiceProvider.inputValue(), 'elevenlabs');
  assert.equal(await voiceModel.inputValue(), 'eleven_turbo_v2');

  await sound.page.getByRole('button', { name: 'Settings' }).first().click();
  await sound.page.getByRole('dialog').locator('input[placeholder^="eleven_multilingual_v2"]').fill('eleven_flash_v2_5');
  await saveSettings(sound.page.getByRole('dialog'));
  assert.equal(await voiceModel.inputValue(), 'eleven_flash_v2_5', 'the unsaved voice model follows the changed default');

  await sound.page.locator('details.fl-form__advanced summary').click();
  await voiceModel.fill('project_voice_v1');
  await sound.page.getByRole('tab', { name: 'Music', exact: true }).click();
  const musicProvider = sound.page.locator('.fl-gen select').first();
  assert.equal(await musicProvider.inputValue(), 'sonauto-v3');
  await musicProvider.selectOption('lyria2');
  await sound.page.getByRole('button', { name: 'Settings' }).first().click();
  await sound.page.getByRole('dialog').locator('input[placeholder^="eleven_multilingual_v2"]').fill('eleven_turbo_v2');
  await saveSettings(sound.page.getByRole('dialog'));
  assert.equal(await musicProvider.inputValue(), 'lyria2', 'the manual music provider survives a default change');
  await sound.page.getByRole('button', { name: 'Make Video' }).click();
  await sound.page.getByRole('button', { name: 'Music' }).click();
  assert.equal(await sound.page.locator('details.fl-form__advanced input').nth(1).inputValue(), 'project_voice_v1');
  await sound.page.getByRole('tab', { name: 'Music', exact: true }).click();
  assert.equal(await sound.page.locator('.fl-gen select').first().inputValue(), 'lyria2');
  await sound.page.close();

  const image = await openStudioSettings(browser);
  await image.dialog.locator('select').nth(1).selectOption('replicate');
  await image.dialog.locator('select:has(option[value="z-image"])').selectOption('z-image');
  await saveSettings(image.dialog);
  await image.page.getByRole('button', { name: 'Make Image' }).click();
  const imageEngine = image.page.locator('label:has-text("Creative Engine") + div.app-input');
  assert.match(await imageEngine.innerText(), /Z-Image/);

  await image.page.getByRole('button', { name: 'Settings' }).first().click();
  await image.page.getByRole('dialog').locator('select').nth(1).selectOption('gemini');
  await saveSettings(image.page.getByRole('dialog'));
  assert.match(await imageEngine.innerText(), /Gemini 3 Pro/, 'an unsaved image model follows the changed default');

  await imageEngine.click();
  await image.page.getByText('Flux 1.1 Pro', { exact: true }).last().click();
  await image.page.getByRole('button', { name: 'Settings' }).first().click();
  await image.page.getByRole('dialog').locator('select').nth(1).selectOption('replicate');
  await image.page.getByRole('dialog').locator('select:has(option[value="z-image"])').selectOption('z-image');
  await saveSettings(image.page.getByRole('dialog'));
  assert.match(await imageEngine.innerText(), /Flux 1.1 Pro/, 'a manual image model wins over the default');
  await image.page.getByRole('button', { name: 'Make Video' }).click();
  await image.page.getByRole('button', { name: 'Make Image' }).click();
  assert.match(await image.page.locator('label:has-text("Creative Engine") + div.app-input').innerText(), /Flux 1.1 Pro/);
  await image.page.close();

  const hub = await openStudioSettings(browser);
  await videoProviderSelect(hub.dialog).selectOption('fal');
  await hub.dialog.locator('select:has(option[value="kling-v3-pro-t2v-fal"])').selectOption('kling-v3-pro-t2v-fal');
  await saveSettings(hub.dialog);
  // The app now opens on the dashboard; the phase buttons only exist once the project hub is open.
  await hub.page.getByRole('button', { name: 'My Project' }).first().click();
  await hub.page.getByRole('button', { name: /Filming/ }).click();
  const hubVideoEngine = hub.page.locator('.phase-bar__tools .app-input').first();
  assert.match(await hubVideoEngine.innerText(), /Kling v3 Pro/);

  await hub.page.getByRole('button', { name: 'Settings' }).first().click();
  await videoProviderSelect(hub.page.getByRole('dialog')).selectOption('gemini');
  await saveSettings(hub.page.getByRole('dialog'));
  assert.match(await hubVideoEngine.innerText(), /Gemini Omni Flash/, 'an unsaved Project Hub model follows the default');

  await hubVideoEngine.click();
  await hub.page.getByText('Seedance 2.5 T2V (FAL)', { exact: true }).last().click();
  await hub.page.getByRole('button', { name: 'Settings' }).first().click();
  await videoProviderSelect(hub.page.getByRole('dialog')).selectOption('fal');
  await hub.page.getByRole('dialog').locator('select:has(option[value="kling-v3-pro-t2v-fal"])').selectOption('kling-v3-pro-t2v-fal');
  await saveSettings(hub.page.getByRole('dialog'));
  assert.match(await hubVideoEngine.innerText(), /Seedance 2.5 T2V/, 'a manual Project Hub model wins over the default');
  await hub.page.getByRole('button', { name: 'Make Video' }).click();
  await hub.page.getByRole('button', { name: 'My Project' }).first().click();
  assert.match(await hub.page.locator('.phase-bar__tools .app-input').first().innerText(), /Seedance 2.5 T2V/);
  await hub.page.close();

  console.log('Provider-default UI smoke test passed.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (browser) await Promise.race([browser.close(), new Promise((resolve) => setTimeout(resolve, 5000))]);
  if (server) server.kill();
  process.exit(process.exitCode || 0);
}
