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

test('German found in the Export, Edit and Set Design workspaces (APP-166) is flagged; its English replacement is not', () => {
  const german = ['VBR, 1 Durchgang', 'CBR (konstant)', 'Maximale Bitrate', 'Hilfslinien', 'Sicherheitsbereiche', 'Tageslicht (Sonne)',
    'Stufenlinse 1 kW', 'Strg+Num1', 'Vorne', 'Hinten', 'Alles zeigen', 'Gehen (Walk)', 'Kameraperspektive', 'Orthografisch',
    'Brennweite', 'Referenzframe', 'kein Shot', 'Ziffern als Numpad', 'Weniger', 'Kameradaten', 'Bodenraster', 'Drahtgitter'];
  const english = ['VBR, single pass', 'CBR (constant)', 'Maximum bitrate', 'Bitrate mode', 'Guides', 'Safe areas', 'Thirds + safe areas',
    'Daylight (sun)', 'Fresnel 1 kW', 'Ctrl+Num1', 'Front', 'Back', 'Left', 'Top', 'Bottom', 'Frame all', 'Walk', 'Camera perspective',
    'Perspective / Orthographic', 'Focal length', 'Reference frame', 'No shot', 'Number row as Numpad', 'Decrease', 'Camera data',
    'Floor grid', 'Wireframe', 'Move', 'Rotate', 'Scale', 'Duplicate', 'Environment HDRI', 'Switch workspace', 'Render job', 'Sort by',
    'Restore (`)', 'Maximize panel', 'Program In/Out', 'Color page', 'Links'];
  for (const text of german) assert.equal(isLikelyGerman(text), true, text);
  for (const text of english) assert.equal(isLikelyGerman(text), false, text);
});

test('German found in Fusion, Effects, Color, Photo, Export, Sound, Upscale and Media (APP-168) is flagged; its English replacement is not', () => {
  const german = ['Keyframes verschieben', 'Effekt aktivieren', 'Helligkeit', 'Frame analysieren', 'Key invertieren', 'Rand je Seite', 'Reparieren (KI)',
    'Abtastrate', 'Halbbildreihenfolge', 'Farbtiefe', 'Unkomprimiert (PCM 16-bit)', 'FLAC (verlustfrei)', 'Projektordner / exports',
    'Hintergrundfarbe', 'Vordergrundfarbe festlegen', 'Kameraplan', 'Namenseinblendung', 'Niedrig', 'Mittel', 'Hoch', 'Umkehren',
    'Aufnahmebereit', 'Insert umgehen', 'Fader setzen', 'Panorama setzen', 'Ton durchreichen', 'Testmodus', 'Einzelansicht (1)',
    'Nebeneinander (2)', 'Erstes Bild (Pos1)', 'Arbeitsbereich in Schleife wiedergeben', 'Knoteneditor', 'Durchleiten (Ctrl/⌘+P)',
    'Neueste zuerst', 'Im Medienpool abgelegt.', 'Clip verschoben', 'Keyframe-Assistent › Easy Ease', 'Set-Elemente', 'Typfilter', 'X / Entf',
    'Stil, Tempo, Stimmung, Instrumente…', 'Vollformat (36 × 24 mm)', 'Unterbrochen (App neu geladen).', 'Dateien ablegen, um sie zur Auswahl hinzuzufügen'];
  const english = ['Move keyframes', 'Enable effect', 'Brightness', 'Analyze frame', 'Invert key', 'Padding per side', 'Heal (AI)', 'Sample rate',
    'Field order', 'Color depth', 'Uncompressed (PCM 16-bit)', 'FLAC (lossless)', 'Project folder / exports', 'Background color',
    'Set foreground color', 'Camera plan', 'Name overlay', 'Low', 'Medium', 'High', 'Invert', 'Record arm', 'Bypass insert', 'Set fader',
    'Set pan', 'Pass audio through', 'Test mode', 'Single view (1)', 'Side by side (2)', 'First frame (Home)', 'Loop the work area',
    'Node editor', 'Bypass (Ctrl/⌘+P)', 'Newest first', 'Placed in the media pool.', 'Clip moved', 'Keyframe Assistant › Easy Ease',
    'Set elements', 'Type filter', 'X / Del', 'Style, tempo, mood, instruments…', 'Full frame (36 × 24 mm)', 'Interrupted (app reloaded).',
    'Drop files to add them to the selection', 'Master', 'Mid 1', 'Profile', 'Mask path', 'Input', 'Inspector', 'Composition 1', 'Lock', 'Label',
    'Flip horizontal', 'Playhead position', 'Zoom level', 'Action safe', 'Title safe', 'Custom…', 'Red', 'Violet', 'Yellow', 'Blue'];
  for (const text of german) assert.equal(isLikelyGerman(text), true, text);
  for (const text of english) assert.equal(isLikelyGerman(text), false, text);
});

test('German written in template strings and JSX text (Kanal RGB, Bild 3 / 10, Marke gesetzt) is flagged; the English is not', () => {
  const german = ['Kanal RGB', 'Bild 3 / 10', 'Marke gesetzt ·', 'Importiere clip.mov…', 'clip.mov importiert.', 'Seite 1/3', 'Schritt 2 (shot.add):',
    '3 Punkte', 'Aufnahme 4 / 10 s', 'Rechteck', 'OFX-Plugins neu einlesen', 'Farbrad', 'rendert (40 %)', '2 wartend', 'aktiv'];
  const english = ['Channel RGB', 'Frame 3 / 10', 'Marker set ·', 'Importing clip.mov…', 'clip.mov imported.', 'Page 1/3', 'Step 2 (shot.add):', '3 points',
    'Recording 4 / 10 s', 'Rectangle', 'Rescan OFX plugins', 'Color wheel', 'rendering (40 %)', '2 waiting', 'active', 'Still image PNG', 'Image sequence PNG'];
  for (const text of german) assert.equal(isLikelyGerman(text), true, text);
  for (const text of english) assert.equal(isLikelyGerman(text), false, text);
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
