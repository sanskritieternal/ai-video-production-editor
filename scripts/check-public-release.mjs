#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const strictArtifacts = process.argv.includes('--strict-artifacts');
const ignoredDirs = new Set([
  '.git',
  '.playwright-cli',
  'build',
  'dist',
  'dist-electron',
  'node_modules',
  'release',
]);
const ignoredFiles = new Set([
  'package-lock.json',
]);
const blockedArtifactNames = new Set([
  '.env',
  '.env.local',
  '.gemini',
  '.venv',
  'certificate.txt',
  'dist-electron',
]);
const blockedArtifactPatterns = [
  /^\.env(?:\.(?!example$).+)?$/u,
  /^\.venv-/u,
  /^.+\.(?:p12|pfx|pem|key)$/iu,
  /^.+\.tgz$/u,
  /^.+\.pyc$/u,
  /^__pycache__$/u,
  /^certificate(?:\..*)?$/iu,
];
const brandPattern = new RegExp('bucks' + 'wood', 'iu');
const brandDomainPattern = new RegExp('bucks' + 'wood' + 'studios\\.com', 'iu');
// The app logo is the brand mark (Ludwig's decision): the brand name may appear only in these folders.
const brandMarkDirs = ['src/brand/', 'scripts/brand/'];
const forbiddenPatterns = [
  new RegExp('/' + 'Users/', 'u'),
  new RegExp('Downloads/' + 'claude' + '-code-main', 'iu'),
  brandPattern,
  brandDomainPattern,
  new RegExp('nov' + 'ella', 'iu'),
  new RegExp('\\b' + 'li' + 'dl' + '\\b', 'iu'),
  new RegExp('star\\s*' + 'wars|' + 'star' + 'wars|' + 'dar' + 'th|' + 'ma' + 'lak|' + 're' + 'van', 'iu'),
  new RegExp('studio\\s*' + 'ghib' + 'li|' + 'pix' + 'ar|' + 'dis' + 'ney', 'iu'),
  new RegExp('blade\\s*' + 'runner|' + 'the\\s*mat' + 'rix|\\b' + 'du' + 'ne' + '\\b|' + 'tron\\s*legacy', 'iu'),
  new RegExp('her' + 'editary|' + 'mid' + 'sommar|' + 'sin\\s*' + 'city', 'iu'),
  new RegExp('christopher\\s*' + 'nolan|' + 'quentin\\s*' + 'tarantino|' + 'steven\\s*' + 'spielberg', 'iu'),
  new RegExp('wes\\s*' + 'anderson|' + 'alfred\\s*' + 'hitchcock|' + 'edward\\s*' + 'hopper', 'iu'),
  new RegExp('charit' + '[eé]|' + 'dali' + '-esque|' + 'la' + 'ika', 'iu'),
];

// Ludwig's own public open-source plugin repo may be named; the brand rule still catches every other mention.
const allowedPhrases = [
  new RegExp('bucks' + 'wood-post-plugins', 'giu'),
  new RegExp('Bucks' + 'wood Post Plugins', 'gu'),
  // Technical identifiers of those plugins, needed by the OFX host and the FX ports:
  // OFX plugin ids, bundle/source file and folder names, C++ namespaces.
  new RegExp('com\\.' + 'bucks' + 'wood\\.[a-z.]*', 'gu'),
  new RegExp('\\b' + 'Bucks' + 'wood(?:_[A-Za-z]\\w*|[A-Z]\\w*)', 'gu'),
  new RegExp('\\b' + 'bucks' + 'wood(?:_\\w+|(?=::|;))', 'gu'),
];
// Example home folders in documentation and tests ("/Users/me/...") are not a leak of anyone's real folder.
allowedPhrases.push(new RegExp('/' + 'Users/(?:me|ana|u|x|you|name|user|username|example)\\b', 'giu'));
// Tests state third-party names on purpose (to check that a prompt filter removes them), so test files are not scanned for
// the name patterns. They are still scanned for local paths and the brand name.
const testFilePattern = /\.test\.(?:ts|tsx|js|mjs)$/u;
// Descriptive style names (a studio's look named in a style list), world-template names and the written history of this project state
// third-party names as plain description, not as branding. They are allowed by path, and ONLY for the name patterns: these files are
// still scanned for local paths and the brand name. Add a path here only with the owner's agreement (tracker/OWNER_TODO.md, O-06).
const nameAllowedPaths = [
  'CHANGELOG.md',
  'future-improve/',
  'qa-reports/reference-coverage/',
  'src/analysisTools/guards.ts',
  'src/services/styleLock.ts',
  'src/data/worldTemplatesExtra.ts',
  'src/scriptgen/seed/librarySeed.json',
];
const withoutAllowed = (line) => allowedPhrases.reduce((text, pattern) => text.replace(pattern, ''), line);

const findings = [];
const artifactFindings = [];

const isBlockedArtifact = (relPath, name) => {
  if (blockedArtifactNames.has(relPath) || blockedArtifactNames.has(name)) return true;
  return blockedArtifactPatterns.some((pattern) => pattern.test(relPath) || pattern.test(name));
};

const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const relPath = relative(root, fullPath);
    if (strictArtifacts && isBlockedArtifact(relPath, entry)) {
      artifactFindings.push(relPath);
      continue;
    }
    if (ignoredDirs.has(entry)) continue;
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (!stats.isFile() || ignoredFiles.has(relPath)) continue;
    if (stats.size > 2_000_000) continue;

    let text;
    try {
      text = readFileSync(fullPath, 'utf8');
    } catch {
      continue;
    }

    const lines = text.split(/\r?\n/);
    const normalizedPath = relPath.split('\\').join('/');
    const alwaysApplied = new Set(forbiddenPatterns.slice(0, 4));
    let patterns = brandMarkDirs.some((dir) => normalizedPath.startsWith(dir))
      ? forbiddenPatterns.filter((pattern) => pattern !== brandPattern)
      : forbiddenPatterns;
    if (testFilePattern.test(normalizedPath) || nameAllowedPaths.some((allowed) => normalizedPath === allowed || (allowed.endsWith('/') && normalizedPath.startsWith(allowed)))) patterns = patterns.filter((pattern) => alwaysApplied.has(pattern));
    lines.forEach((line, index) => {
      if (patterns.some((pattern) => pattern.test(withoutAllowed(line)))) {
        findings.push(`${relPath}:${index + 1}: ${line.trim()}`);
      }
    });
  }
};

walk(root);

if (artifactFindings.length > 0) {
  console.error('Public release local artifacts found:');
  artifactFindings.forEach((finding) => console.error(`- ${finding}`));
  process.exit(1);
}

if (findings.length > 0) {
  console.error('Public release branding leaks found:');
  findings.forEach((finding) => console.error(`- ${finding}`));
  process.exit(1);
}

console.log('Public release branding check passed.');
