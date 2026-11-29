import assert from 'node:assert/strict';
import test from 'node:test';
import { isLikelyFrench, isLikelyGerman } from './language-detect.mjs';

test('the German texts the old word list missed (APP-164) are flagged', () => {
  for (const text of [
    'auf -23 LUFS normalisieren', // Sound workspace, Output panel, before APP-163
    'Mixdown als WAV',
    'Stimmeinstellungen', // Sound workspace, voice settings, before APP-162
    'Rendere…',
  ]) {
    assert.equal(isLikelyGerman(text), true, text);
  }
});

test('German found by the old list is still flagged', () => {
  for (const text of ['Alle rendern', 'Ausgabe-LUT anwenden', 'Bilder im Bereich', 'Zurücksetzen', 'Größe', 'Quellmonitor', 'Wiederherstellen (`)', 'Drehen']) {
    assert.equal(isLikelyGerman(text), true, text);
  }
});

test('the six German texts the improved audit found in the live app (APP-166) are flagged', () => {
  for (const text of ['Bitratencodierung', 'Color-Seite', 'Maximieren (`)', 'Programm In/Out', 'Skalieren (S)', 'Sortierung']) {
    assert.equal(isLikelyGerman(text), true, text);
  }
});

test('a function word makes a short phrase German, a word ending makes a long word German', () => {
  assert.equal(isLikelyGerman('Speichern und schließen'), true);
  assert.equal(isLikelyGerman('Nicht verfügbar'), true);
  assert.equal(isLikelyGerman('Bei Fehler abbrechen'), true);
  assert.equal(isLikelyGerman('Vergrößerung'), true);
  assert.equal(isLikelyGerman('Synchronisieren'), true);
  assert.equal(isLikelyGerman('Geschwindigkeitseinstellungen'), true);
  assert.equal(isLikelyGerman('Freiheit'), true);
});

test('English interface text from the app is not flagged', () => {
  for (const text of [
    'Normalize to -23 LUFS',
    'Mixdown as WAV',
    'Voice settings',
    'Rendering…',
    'Include stems (dialogue, music, effects, ambience)',
    'Duck Music Under Dialog −10 dB',
    'Measure Mix',
    'Generate voice',
    'Default AI providers',
    'App-wide preferred provider',
    'Production pipeline text',
    'Custom per workflow',
    'Subtitle transcription',
    'Whisper on this computer (offline, free)',
    'Requires a Gemini key',
    'Apply to new projects',
    'Place result at the playhead in the timeline',
    'Add References',
    'Open project folder',
    'Switch project ›',
    'Dashboard',
    'Settings',
    'Temperature 72 Fahrenheit',
    'Friendly name',
    'Timeline',
    'MIT license',
    'Rolling shutter',
  ]) {
    assert.equal(isLikelyGerman(text), false, text);
  }
});

test('French is flagged and German is not counted as French', () => {
  assert.equal(isLikelyFrench('Paramètres'), true);
  assert.equal(isLikelyFrench('Enregistrer sous'), true);
  assert.equal(isLikelyFrench('Größe'), false);
  assert.equal(isLikelyFrench('Zurücksetzen'), false);
  assert.equal(isLikelyFrench('Voice settings'), false);
});

test('empty and missing text is not flagged', () => {
  for (const value of ['', null, undefined]) {
    assert.equal(isLikelyGerman(value), false);
    assert.equal(isLikelyFrench(value), false);
  }
});
