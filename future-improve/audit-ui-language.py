"""Inventory likely non-English UI text in the captured studio and source files."""
import base64
import gzip
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
HTML = (ROOT / "future-improve/layout-playful-review.html").read_text(encoding="utf-8")
payload = re.search(r'<script id="payload" type="application/octet-stream">([^<]+)</script>', HTML).group(1)
data = json.loads(gzip.decompress(base64.b64decode(payload)))

# Exact UI vocabulary. Shared English words (video, audio, project, export) are excluded.
german = re.compile(r"\b(?:Importieren|Bearbeiten|Exportieren|Quelle|Quellmonitor|Programmmonitor|Schnitt|Schnittpunkte|Farbe|Effekte|Klassisch|Zurücksetzen|Fenster|Voll|Keine|Medien|Spur|Spuren|Datei|Dateien|Löschen|Einfügen|Auswahl|Werkzeuge|Verlauf|Eigenschaften|Pegel|Marken|Übergänge|Rasierklinge|Schließen|Speichern|Abbrechen|Öffnen|Hinzufügen|Entfernen|Bilder|Bereich|Ordner|Hilfe|Wählen|Alle|Vorher|Nachher|Einstellungen|Vorschau|Übernehmen|Anwenden|Neues|Wiedergabe|Laden|Leeren|Stumm|Bühne|Szene|Kamera|Gerät|Zurück|Weiter|Suchen|Verbinden|Trennen|Dauer|Breite|Höhe|Deckkraft|Winkel|Geschwindigkeit|Ausgabe|Ziel|Auflösung|Überprüfen|Erzeugen|Generieren|Erstellen|Aktualisieren|Ersetzen|Abspielen|Aufnehmen|Wiederholen|Sichtbar|Ausblenden|Einblenden)\b|[ÄÖÜäöüß]", re.I)
french = re.compile(r"\b(?:Importer|Exporter|Modifier|Supprimer|Ajouter|Annuler|Enregistrer|Ouvrir|Fermer|Paramètres|Aperçu|Fichier|Sélectionner|Rechercher|Créer|Générer|Précédent|Suivant|Aide|Édition|Couleur|Effets|Piste|Lecture|Télécharger|Connexion)\b", re.I)

examples = defaultdict(lambda: defaultdict(set))
hits = defaultdict(Counter)
for page in data["pages"]:
    markup = data["markup"][page.get("sameAs") or page["id"]]
    soup = BeautifulSoup(markup, "html.parser")
    snippets = [s.strip() for s in soup.stripped_strings]
    snippets += [node.get(attr, "").strip() for node in soup.find_all(True) for attr in ("title", "aria-label", "placeholder") if node.has_attr(attr)]
    for snippet in snippets:
        if not snippet or len(snippet) > 180:
            continue
        for lang, pattern in (("German", german), ("French", french)):
            if pattern.search(snippet):
                hits[page["workspace"]][lang] += 1
                examples[page["workspace"]][lang].add(snippet)

source = defaultdict(list)
confirmed_source = defaultdict(list)
excluded_source = defaultdict(list)

# Reviewed non-UI language data that must remain multilingual or machine-compatible.
# These exclusions are deliberately file-scoped so new UI copy in other files still fails the gate.
SOURCE_EXCLUSIONS = {
    "src/utils/modelAutoSelect.ts": "multilingual prompt-classification vocabulary",
    "src/utils/directorAgent.ts": "multilingual screenplay parser",
    "src/utils/directorScenes.ts": "multilingual scene-heading parser",
    "src/components/KnowledgeGraphPanel.tsx": "multilingual stop-word dictionary",
    "src/utils/autoCutLocal.ts": "multilingual filler-word dictionary",
    "src/utils/smartModelRouter.ts": "multilingual prompt-routing vocabulary",
    "src/workspaces/ProjectHubWorkspace.tsx": "multilingual prompt-classification vocabulary",
    "src/setdesign/cameraMath.ts": "explicit German locale output retained for localization",
    "src/workspaces/sound-pro/dev/soundLab.tsx": "development fixture names",
    "src/App.tsx": "legacy German command recognition regex",
    "src/workspaces/set-pro/SetProWorkspace.tsx": "legacy seeded object-name compatibility",
    "src/mcp/modules/timelineTools.ts": "legacy German enum aliases retained for API compatibility",
    "src/components/AutoCutPanel.tsx": "example filler word in otherwise English explanatory copy",
    "src/landing/LandingFooter.tsx": "proper-noun postal address",
}

roots = (ROOT / "src", ROOT / "electron")
for source_root in roots:
    for path in source_root.rglob("*"):
        if path.suffix not in (".tsx", ".ts", ".js", ".mjs", ".cjs") or ".test." in path.name or "i18n" in path.parts:
            continue
        relative = str(path.relative_to(ROOT)).replace("\\", "/")
        for number, line in enumerate(path.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            stripped = line.lstrip()
            if not (german.search(line) or french.search(line)) or stripped.startswith(("//", "*", "/*", "{/*")):
                continue
            source[relative].append(number)
            reason = SOURCE_EXCLUSIONS.get(relative)
            # Pure-English false positive: French "Modifier" matches the English noun "modifier".
            if relative == "src/components/LensSelection.tsx" and "prompt modifier" in line:
                reason = "English word modifier (French detector false positive)"
            if reason:
                excluded_source[relative].append({"line": number, "reason": reason})
            else:
                confirmed_source[relative].append(number)

report = {
    "capturedViews": len(data["pages"]),
    "capturedWorkspaces": len(data["workspaces"]),
    "workspacesWithLikelyGerman": sum(h["German"] > 0 for h in hits.values()),
    "workspacesWithLikelyFrench": sum(h["French"] > 0 for h in hits.values()),
    "workspaceHits": {w: {"counts": dict(hits[w]), "examples": {lang: sorted(values)[:35] for lang, values in examples[w].items()}} for w in sorted(hits)},
    "sourceFilesWithCandidateText": len(source),
    "sourceLineCandidates": sum(map(len, source.values())),
    "confirmedSourceFiles": len(confirmed_source),
    "confirmedSourceLines": sum(map(len, confirmed_source.values())),
    "excludedSourceLines": sum(map(len, excluded_source.values())),
    "sourceFiles": {path: lines[:30] for path, lines in sorted(source.items(), key=lambda entry: len(entry[1]), reverse=True)},
    "confirmedSource": dict(confirmed_source),
    "sourceExclusions": dict(excluded_source),
    "method": "Static vocabulary scan of the historical captured DOM plus current src and Electron source. Confirmed source counts exclude only reviewed multilingual parsers, compatibility aliases, localization output, fixtures, proper nouns, and detector false positives."
}
output = ROOT / "future-improve/language-audit.json"
output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({key: report[key] for key in ("capturedViews", "capturedWorkspaces", "workspacesWithLikelyGerman", "workspacesWithLikelyFrench", "sourceFilesWithCandidateText", "sourceLineCandidates", "confirmedSourceFiles", "confirmedSourceLines", "excludedSourceLines")}, ensure_ascii=False))
