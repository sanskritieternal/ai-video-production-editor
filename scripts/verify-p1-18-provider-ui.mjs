#!/usr/bin/env node
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const baseUrl = process.env.STUDIO_URL || "http://127.0.0.1:5173/studio.html";
const resultDir = resolve("docs/ui-audit/results/p1-18-provider");
const screenshotDir = resolve("docs/ui-audit/screenshots/p1-18-provider");
mkdirSync(resultDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });
const cases = [
  {
    id: "desktop-light",
    theme: "light",
    viewport: { width: 1440, height: 900 },
  },
  { id: "desktop-dark", theme: "dark", viewport: { width: 1440, height: 900 } },
  {
    id: "minimum-light",
    theme: "light",
    viewport: { width: 1024, height: 700 },
  },
  {
    id: "compact-dark-150",
    theme: "dark",
    viewport: { width: 683, height: 467 },
  },
];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
try {
  for (const c of cases) {
    const context = await browser.newContext({
      viewport: c.viewport,
      colorScheme: c.theme,
    });
    const page = await context.newPage();
    await page.addInitScript(({ theme }) => {
      localStorage.setItem("ui_theme_v1", theme);
      localStorage.setItem("ui_mode_v1", "pro");
      localStorage.setItem("studio_onboarding_completed_v1", "true");
      localStorage.setItem("assistant_intro_v1", "true");
      localStorage.setItem("gemini_api_key", "qa-secret-not-visible");
      localStorage.setItem(
        "app_wide_provider_preference_v1",
        JSON.stringify({
          version: 1,
          provider: "gemini",
          applyToNewProjects: true,
          workflowOverrides: {},
        }),
      );
    }, c);
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    const failures = [];
    const settings = page.locator('button[title="Settings & API keys"]');
    if (!(await settings.count())) failures.push("Settings control missing");
    else await settings.evaluate((element) => element.click());
    await page.locator('[data-automation-id="settings.ai.tab.defaults"]').click({ timeout: 30000 });
    const panel = page.getByTestId("preferred-provider-settings");
    await panel
      .waitFor({ timeout: 30000 })
      .catch(() => failures.push("preferred provider settings missing"));
    if (await panel.count()) {
      const select = panel.locator("select");
      if ((await select.inputValue()) !== "gemini")
        failures.push("saved preference did not survive reload");
      await select.focus();
      await page.keyboard.press("End");
      await page.keyboard.press("Home");
      await select.selectOption("replicate");
    }
    const map = page.getByTestId("preferred-provider-map");
    if ((await map.count()) !== 1) failures.push("task fallback map missing");
    else {
      const rows = map.locator(".model-capability-row");
      if ((await rows.count()) !== 9)
        failures.push(`expected 9 task rows, found ${await rows.count()}`);
      const text = await map.innerText();
      for (const label of [
        "Text and planning",
        "Images",
        "Image edits",
        "Video",
        "Voice",
        "Music",
        "Transcription",
        "3D worlds",
        "3D objects",
      ])
        if (!text.includes(label)) failures.push(`missing workflow ${label}`);
      if (text.includes("qa-secret-not-visible"))
        failures.push("credential leaked into preview");
      if (
        !/supported|unsupported|unconfigured|overridden|unavailable/i.test(text)
      )
        failures.push("task states missing");
      const override = map
        .locator("label")
        .filter({ hasText: "Keep workflow override" })
        .first()
        .locator("input");
      await override.check();
      if (!(await override.isChecked()))
        failures.push("workflow override is not editable");
    }
    const apply = page.locator("label.settings-check input[type=checkbox]").first();
    if (!(await apply.count())) failures.push("apply to new projects control missing");
    else if (!(await apply.isChecked())) failures.push("apply to new projects not defaulted on");
    await page.screenshot({
      path: resolve(screenshotDir, `${c.id}.png`),
      fullPage: false,
    });
    const layout = await page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - innerWidth,
      dialogScroll:
        document.querySelector(".settings__scroll")?.scrollHeight || 0,
      dialogClient:
        document.querySelector(".settings__scroll")?.clientHeight || 0,
    }));
    if (layout.overflowX > 2)
      failures.push(`horizontal overflow ${layout.overflowX}px`);
    const scrolled = await page.evaluate(() => {
      const el = document.querySelector(".settings__scroll");
      if (!(el instanceof HTMLElement)) return false;
      el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
      return el.scrollHeight <= el.clientHeight + 2 || el.scrollTop > 0;
    });
    if (!scrolled) failures.push("settings cannot scroll");
    results.push({ ...c, layout, failures });
    await context.close();
  }
} finally {
  await browser.close();
}
const report = {
  generatedAt: new Date().toISOString(),
  summary: {
    checks: results.length,
    failures: results.filter((item) => item.failures.length).length,
  },
  results,
};
writeFileSync(
  resolve(resultDir, "provider-ui.json"),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(
  `P1-18 provider UI: ${results.length} layouts, ${report.summary.failures} failures.`,
);
if (report.summary.failures) {
  for (const result of results.filter((item) => item.failures.length))
    console.error(result.id, result.failures);
  process.exitCode = 1;
}
