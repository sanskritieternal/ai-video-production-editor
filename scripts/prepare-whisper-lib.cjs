// The offline transcription reads on sherpa-onnx 2.x (@whisper/sherpa-onnx-node); the voices and the speaker models read on 1.12.40 (see electron/local-voice-worker.js).
// npm installs the native files of the 2.x package as a nested package named sherpa-onnx-win-x64 (or -darwin-arm64 ...), the same name as the native package of the
// 1.x build. electron-builder lists packages by name, so with two of them it shipped the 2.x native files for BOTH builds, and the voices lost their Hindi (the 2.x
// native ignores the espeak data the Hindi voices need). This script moves the 2.x native files into the package's own folder ("./sherpa-onnx.node" is the last place
// its loader looks) and removes the nested copy, so the app has exactly one package of that name. It is safe to run again: with no nested copy it does nothing.
const fs = require('node:fs');
const path = require('node:path');

const NATIVE_PACKAGE = /^sherpa-onnx-(win|darwin|linux)-/;
/** What a native package holds besides the native files themselves. */
const SKIPPED = /^(package\.json|index\.js|readme(\.md)?|license.*)$/i;

/** Moves the native files of the nested packages into `packageDir`; returns the file names moved (none when there was nothing to do). */
const prepareWhisperLib = (packageDir) => {
  const nestedRoot = path.join(packageDir, 'node_modules');
  if (!fs.existsSync(packageDir) || !fs.existsSync(nestedRoot)) return [];
  const moved = [];
  for (const name of fs.readdirSync(nestedRoot)) {
    if (!NATIVE_PACKAGE.test(name)) continue;
    const dir = path.join(nestedRoot, name);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const file of fs.readdirSync(dir)) {
      if (SKIPPED.test(file)) continue;
      fs.copyFileSync(path.join(dir, file), path.join(packageDir, file));
      moved.push(file);
    }
  }
  fs.rmSync(nestedRoot, { recursive: true, force: true });
  return moved;
};

if (require.main === module) {
  const packageDir = path.join(__dirname, '..', 'node_modules', '@whisper', 'sherpa-onnx-node');
  const moved = prepareWhisperLib(packageDir);
  console.log(moved.length ? `prepare-whisper-lib: moved ${moved.length} native files into ${path.relative(process.cwd(), packageDir) || packageDir}` : 'prepare-whisper-lib: nothing to do');
}

module.exports = { prepareWhisperLib };
