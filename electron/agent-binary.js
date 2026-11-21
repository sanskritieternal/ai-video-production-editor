// Shared CLI discovery for the embedded assistant and external MCP connection.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

function registryPath(key) {
  try {
    const output = execFileSync('reg.exe', ['query', key, '/v', 'Path'], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
    const value = output.match(/^\s*Path\s+REG_(?:EXPAND_)?SZ\s+(.+)$/im)?.[1] || '';
    return value.replace(/%([^%]+)%/g, (match, name) => {
      const key = Object.keys(process.env).find((key) => key.toLowerCase() === name.toLowerCase());
      return key ? process.env[key] : match;
    });
  } catch { return ''; }
}

function searchDirectories() {
  const home = os.homedir();
  const paths = process.platform === 'win32'
    ? [registryPath('HKCU\\Environment'), process.env.PATH || '', registryPath('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment'), path.join(home, 'AppData', 'Roaming', 'npm')]
    : [process.env.PATH || '', '/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.npm-global', 'bin')];
  return [...new Set([...paths.flatMap((value) => value.split(path.delimiter)), path.join(home, '.local', 'bin'), path.join(home, 'bin')]
    .map((value) => value.trim().replace(/^"|"$/g, '')).filter(Boolean))];
}

function executable(file) {
  try { fs.accessSync(file, fs.constants.X_OK); return fs.statSync(file).isFile(); } catch { return false; }
}

function findBinary(name, dirs = searchDirectories()) {
  for (const dir of dirs) {
    if (process.platform === 'win32') {
      const native = path.join(dir, `${name}.exe`);
      if (executable(native)) return native;
      if (name === 'claude') {
        const nativeNpm = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
        if (executable(nativeNpm)) return nativeNpm;
      }
      // npm's extensionless shim is a shell script, not a Windows executable.
      // Codex's optional platform package contains the native binary ACP needs.
      if (name === 'codex' && executable(path.join(dir, 'codex.cmd'))) {
        const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
        const platformPackage = `codex-win32-${process.arch}`;
        for (const base of [path.join(dir, 'node_modules', '@openai', 'codex', 'node_modules', '@openai', platformPackage), path.join(dir, 'node_modules', '@openai', platformPackage), path.join(dir, 'node_modules', '@openai', 'codex')]) {
          const binary = path.join(base, 'vendor', `${arch}-pc-windows-msvc`, 'bin', 'codex.exe');
          if (executable(binary)) return binary;
        }
      }
    } else {
      const candidate = path.join(dir, name);
      if (executable(candidate)) return candidate;
    }
  }
  return null;
}

const pathWithExtras = () => searchDirectories().join(path.delimiter);
module.exports = { findBinary, pathWithExtras };
