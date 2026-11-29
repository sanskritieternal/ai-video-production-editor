/**
 * Decides whether a piece of on-screen text is likely German or French.
 * Used by scripts/audit-p1-04-language.mjs.
 *
 * This is a heuristic, not a language detector. German is flagged when the text has
 *   1. a German letter (umlaut or sharp s),
 *   2. a word from the list of German interface words below,
 *   3. a common German function word in lower case or capitalised ("auf", "als", "und", ...), or
 *   4. a typical German word ending on a longer word ("normalisieren", "Einstellungen", "Freiheit").
 * Rules 3 and 4 exist because a fixed word list alone misses every word nobody put on it
 * (APP-164: "auf -23 LUFS normalisieren", "Mixdown als WAV" and "Stimmeinstellungen" all passed).
 * It can still miss German made only of words that look English, and it can flag English that happens
 * to match; both show up in the audit's output, which lists every flagged string.
 */

const GERMAN_UI_WORDS = [
  'Abbrechen', 'Abspielen', 'Alle', 'Anhängen', 'Ansicht', 'Anwenden', 'Anzeige', 'Auflösung', 'Ausblenden', 'Ausgabe',
  'Auswahl', 'Auswählen', 'Bearbeiten', 'Bereich', 'Bilder', 'Brennweite', 'Breite', 'Dauer', 'Datei', 'Dateien',
  'Deckkraft', 'Drittel', 'Ebene', 'Effekte', 'Eigenschaften', 'Einblenden', 'Einfügen', 'Einstellungen', 'Entfernen',
  'Entwurf', 'Ergebnis', 'Erstellen', 'Exportieren', 'Farbe', 'Fehler', 'Fenster', 'Fertig', 'Fortschritt', 'Galerie',
  'Gerät', 'Geschwindigkeit', 'Hilfe', 'Höhe', 'Hinweis', 'Hinzufügen', 'Importieren', 'Kamera', 'Kanal', 'Keine',
  'Klassisch', 'Klicken', 'Komposition', 'Laden', 'Leeren', 'Löschen', 'Medien', 'Musik', 'Nachher', 'Ordner', 'Pegel',
  'Programm', 'Programmmonitor', 'Quelle', 'Quellmonitor', 'Rendere', 'Rendern', 'Rollen', 'Rückgängig', 'Schnitt',
  'Schließen', 'Schnelldurchsicht', 'Seite', 'Speichern', 'Sprache', 'Spur', 'Spuren', 'Stimme', 'Stimmen',
  'Stimmeinstellungen', 'Stumm', 'Übernehmen', 'Übergänge', 'Verlauf', 'Viertel', 'Voll', 'Vollbild', 'Vorher',
  'Vorschau', 'Wählen', 'Warnung', 'Werkzeuge', 'Wiedergabe', 'Wiederherstellen', 'Wiederholen', 'Zeitleiste', 'Zurück',
  'Zurücksetzen',
  // Seen in the source of the Edit, Set Design and Export workspaces while fixing APP-164 and APP-166.
  // Not included on purpose: "Links" (the English plural of "link").
  'Alles', 'Bedienfeld', 'Bedienfelder', 'Bodenraster', 'Drahtgitter', 'Drehen', 'Duplizieren', 'Durchgang', 'Gehen',
  'Hilfslinien', 'Hinten', 'Kameradaten', 'Kameraperspektive', 'Kamerasymbole', 'konstant', 'Lichtdaten', 'Lokal',
  'Maximale', 'Minimale', 'Nichts', 'Oben', 'Orthografisch', 'Perspektive', 'Praktikable', 'Rechts', 'Referenz',
  'Referenzframe', 'Sicherheit', 'Sicherheitsbereiche', 'Skalieren', 'Strg', 'Stufenlinse', 'Tageslicht', 'Umbenennen',
  'Umgebung', 'Unten', 'Verschieben', 'Vorne', 'Weniger', 'Welt', 'Ziffern',
  // Seen in the source of the Fusion, Effects, Color, Photo, Export, Sound, Upscale, Media and Edit pages while fixing APP-168.
  // A fixed list cannot find German nobody has seen yet; scripts/find-unknown-words.mjs lists words that are in no English text.
  // Not included on purpose: "Rot" (also English), "Raster", "Rand".
  'Abschnitt', 'Abspielposition', 'Abtastrate', 'Aktionssicher', 'Ankerpunkt', 'anlegen', 'Aufnahmebereit', 'Ausgang',
  'ausklappen', 'einklappen', 'Austausch', 'Automationsmodus', 'Automationspunkt', 'Beschriftung', 'Bildformat', 'Bildrate',
  'Dateisystem', 'Dokumente', 'durchleiten', 'durchreichen', 'Dynamik', 'Ebenenmodus', 'Effekt', 'Effektmaske', 'Eigenes',
  'Einblendung', 'Eingabe', 'Eingang', 'eingeben', 'eingebettet', 'einstellen', 'Einzelansicht', 'Einzelbild', 'Entf',
  'Entfernt', 'Farbkorrektur', 'Farbtags', 'Farbtiefe', 'festlegen', 'Frequenz', 'Gelb', 'Halbbildreihenfolge',
  'Hintergrundfarbe', 'Inspektor', 'Kameraplan', 'Knoten', 'Knoteneditor', 'Kompressor', 'Korn', 'Korrektur', 'Kosten',
  'Letztes', 'Maskenpfad', 'Medienpool', 'Mischung', 'Modus', 'Nebeneinander', 'Neueste', 'Objekt', 'Objektiv', 'Pfad',
  'Profil', 'Projektordner', 'Quelltext', 'Reparatur', 'Schachbrett', 'Schleife', 'Schrift', 'schrittweise', 'Schwarz',
  'Sekunden', 'setzen', 'Sitzungsbeginn', 'spiegeln', 'Standardfarben', 'Stimmung', 'Summe', 'Tastatur', 'Testmodus',
  'Titelsicher', 'umgehen', 'Umgekehrt', 'unkomprimiert', 'Unterbrochen', 'Vergleichsteiler', 'verlustfrei', 'verschoben',
  'Vertikal', 'Violett', 'Vollformat', 'Vordergrundfarbe', 'Vorheriger', 'Vorheriges', 'Vorige', 'Weichzeichner',
  'wiedergeben', 'Zeitpunkt', 'Zoomstufe', 'zuerst', 'zuweisen',
  'Assistent', 'Bild', 'Elemente', 'Erstes', 'Hoch', 'Mittel', 'Niedrig', 'Typfilter', 'Umkehren',
  // Found in template strings and JSX text next to expressions ("Kanal ${name}", "Bild {n} / {total}").
  'aktiv', 'Aufnahme', 'Doppelklick', 'einlesen', 'Farbrad', 'importiert', 'Importiere', 'Marke', 'neu', 'Punkte', 'Rechteck',
  'rendert', 'Schritt', 'Schritte', 'Sperren', 'wartend',
];

// Common German function words. Not included on purpose: words that are also English or French
// ("die", "den", "am", "im", "des", "dem", "bis").
const GERMAN_FUNCTION_WORDS = [
  'und', 'oder', 'nicht', 'mit', 'auf', 'als', 'nach', 'von', 'zum', 'zur', 'zu', 'wird', 'werden', 'sind', 'ist',
  'eine', 'einen', 'einer', 'einem', 'der', 'das', 'bei', 'aus', 'noch', 'auch', 'nur', 'wenn', 'dass', 'kein',
  'keine', 'ohne', 'durch', 'zwischen', 'unter', 'mehr',
];

// "Mit" or "mit" counts, "MIT" (an acronym) and "mIT" do not.
const capitalOrLower = (word) => `[${word[0]}${word[0].toUpperCase()}]${word.slice(1)}`;

const GERMAN_ENDINGS = 'ieren|ierung|ungen|einstellung|einstellungen|keit|heit|schaft|lichen|licher|liches|lich|iert';

// "-ung" only on a longer word: "Namenseinblendung" is German, "young" and "unhung" are not.
const germanUng = /\b[A-Za-zÄÖÜäöüß]{6,}ung\b/;

// English words that end like a German word.
const ENGLISH_LOOKALIKES = /\b(?:Fahrenheit)\b/;

const germanLetters = /[ÄÖÜäöüß]/;
const germanWordList = new RegExp(`\\b(?:${GERMAN_UI_WORDS.join('|')})\\b`, 'i');
const germanFunctionWord = new RegExp(`\\b(?:${GERMAN_FUNCTION_WORDS.map(capitalOrLower).join('|')})\\b`);
const germanEnding = new RegExp(`\\b[A-Za-zÄÖÜäöüß]{3,}(?:${GERMAN_ENDINGS})\\b`, 'i');

const frenchLetters = /[ÀÂÇÉÈÊËÎÏÔÙÛŸŒÆàâçéèêëîïôùûÿœæ]/;
const frenchWordList = /\b(?:Ajouter|Annuler|Aperçu|Couleur|Créer|Enregistrer|Exporter|Fermer|Fichier|Générer|Importer|Modifier|Ouvrir|Paramètres|Précédent|Rechercher|Sélectionner|Suivant|Supprimer|Télécharger)\b/i;

export const isLikelyGerman = (text) => {
  const value = String(text ?? '');
  if (germanLetters.test(value) || germanWordList.test(value) || germanFunctionWord.test(value)) return true;
  const plain = value.replace(ENGLISH_LOOKALIKES, '');
  return germanEnding.test(plain) || germanUng.test(plain);
};

// The French letters above leave out ä, ö, ü and ß, so German text is not counted as French.
export const isLikelyFrench = (text) => {
  const value = String(text ?? '');
  return frenchLetters.test(value) || frenchWordList.test(value);
};
