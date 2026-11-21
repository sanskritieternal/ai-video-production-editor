#!/usr/bin/env node
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.STUDIO_URL || 'http://127.0.0.1:5173/studio.html';
const OUT_DIR = resolve(process.cwd(), process.env.P1_04_OUT || 'docs/ui-audit/results/p1-04-language');
const SHOT_DIR = resolve(process.cwd(), process.env.P1_04_SHOTS || 'docs/ui-audit/screenshots/p1-04-language/before');
const ROLE = process.env.P1_04_ROLE || 'artist';
const CAPTURE_ALL = process.env.P1_04_CAPTURE_ALL === '1';
const WORKSPACES = (process.env.P1_04_ONLY || [
  'project', 'microdrama', 'asset_library', 'moodboard', 'notebooklm', 'team', 'plugins', 'local_ai',
  'import', 'design', 'image_gen', 'video_gen', 'nodes', 'set_design', 'scene_map', 'world_gen', 'avatar', 'sound',
  'edit', 'photo', 'upscale', 'compositing', 'trim', 'post', 'analysis', 'review', 'requests', 'export',
].join(',')).split(',').map((value) => value.trim()).filter(Boolean);

const german = /[ÄÖÜäöüß]|\b(?:Abbrechen|Alle|Anhängen|Ansicht|Auflösung|Ausblenden|Ausgabe|Auswahl|Bearbeiten|Bereich|Bilder|Brennweite|Breite|Datei|Dateien|Deckkraft|Drittel|Ebene|Effekte|Eigenschaften|Einblenden|Einfügen|Einstellungen|Entfernen|Erstellen|Exportieren|Farbe|Fertig|Fenster|Galerie|Gerät|Geschwindigkeit|Höhe|Hinzufügen|Importieren|Kamera|Keine|Klassisch|Klicken|Komposition|Laden|Leeren|Löschen|Medien|Nachher|Ordner|Pegel|Programm|Programmmonitor|Quelle|Quellmonitor|Rendere|Rollen|Rückgängig|Schnitt|Schließen|Schnelldurchsicht|Speichern|Spur|Spuren|Stumm|Übernehmen|Übergänge|Viertel|Voll|Vollbild|Vorher|Vorschau|Wählen|Werkzeuge|Wiedergabe|Wiederholen|Zurück|Zurücksetzen)\b/i;
const french = /[ÀÂÇÉÈÊËÎÏÔÙÛŸŒÆàâçéèêëîïôùûÿœæ]|\b(?:Ajouter|Annuler|Aperçu|Couleur|Créer|Enregistrer|Exporter|Fermer|Fichier|Générer|Importer|Modifier|Ouvrir|Paramètres|Précédent|Rechercher|Sélectionner|Suivant|Supprimer|Télécharger)\b/i;

mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(SHOT_DIR, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const report = { generatedAt: new Date().toISOString(), baseUrl: BASE_URL, role: ROLE, workspaces: [] };

for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript(({ selectedTheme, role }) => {
    localStorage.setItem('ui_theme_v1', selectedTheme);
    localStorage.setItem('studio_onboarding_completed_v1', 'true');
    localStorage.setItem('ui_mode_v1', 'pro');
    localStorage.setItem('studio_sidebar_collapsed_v1', 'false');
    localStorage.setItem('recent_projects_v1', '[]');
    if (role === 'director') {
      localStorage.setItem('user_profiles_v1', JSON.stringify([{ id: 'p1-04-director', name: 'P1-04 Director', role: 'director' }]));
      localStorage.setItem('active_profile_id_v1', 'p1-04-director');
    }
  }, { selectedTheme: theme, role: ROLE });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.locator('[data-studio-action^="workspace:"]').first().waitFor({ timeout: 20_000 });

  for (const workspace of WORKSPACES) {
    const action = page.locator(`[data-studio-action="workspace:${workspace}"]`).first();
    if (await action.count() === 0) {
      report.workspaces.push({ theme, workspace, available: false, german: [], french: [] });
      continue;
    }
    await action.evaluate((element) => element.click());
    await page.waitForTimeout(450);
    const strings = await page.evaluate(() => {
      const visible = (element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
      };
      const values = [];
      for (const element of document.querySelectorAll('body *')) {
        if (!visible(element)) continue;
        const ownText = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent || '').join(' ');
        values.push(ownText, element.getAttribute('title'), element.getAttribute('aria-label'), element.getAttribute('placeholder'));
      }
      return [...new Set(values.map((value) => String(value || '').replace(/\s+/g, ' ').trim()).filter((value) => value && value.length <= 240))].sort();
    });
    const germanHits = strings.filter((value) => german.test(value));
    const frenchHits = strings.filter((value) => french.test(value));
    const entry = { theme, workspace, available: true, german: germanHits, french: frenchHits };
    if (CAPTURE_ALL || germanHits.length || frenchHits.length) {
      const themeDir = resolve(SHOT_DIR, theme);
      mkdirSync(themeDir, { recursive: true });
      const screenshot = `${theme}/${workspace}.png`;
      await page.screenshot({ path: resolve(SHOT_DIR, screenshot), fullPage: false });
      entry.screenshot = screenshot;
    }
    report.workspaces.push(entry);
    console.log(`${theme}/${workspace}: ${germanHits.length} German, ${frenchHits.length} French`);
  }
  await context.close();
}

await browser.close();
const available = report.workspaces.filter((entry) => entry.available);
report.summary = {
  checks: available.length,
  entriesWithGerman: available.filter((entry) => entry.german.length).length,
  entriesWithFrench: available.filter((entry) => entry.french.length).length,
  uniqueGermanStrings: [...new Set(available.flatMap((entry) => entry.german))].length,
  uniqueFrenchStrings: [...new Set(available.flatMap((entry) => entry.french))].length,
};
writeFileSync(resolve(OUT_DIR, 'live-language-audit.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`P1-04 live audit: ${JSON.stringify(report.summary)}`);
