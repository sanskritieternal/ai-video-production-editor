const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { findBinary } = require('./agent-binary');

test('ignores directories masquerading as executables', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-discovery-'));
  try {
    fs.mkdirSync(path.join(root, process.platform === 'win32' ? 'codex.exe' : 'codex'));
    assert.equal(findBinary('codex', [root]), null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('Windows resolves npm Codex to a launchable native binary, not its shell shim', { skip: process.platform !== 'win32' }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-discovery-'));
  try {
    fs.writeFileSync(path.join(root, 'codex'), '#!/bin/sh');
    fs.writeFileSync(path.join(root, 'codex.cmd'), '@echo off');
    const arch = process.arch === 'arm64' ? 'aarch64' : 'x86_64';
    const binary = path.join(root, 'node_modules', '@openai', 'codex', 'node_modules', '@openai', `codex-win32-${process.arch}`, 'vendor', `${arch}-pc-windows-msvc`, 'bin', 'codex.exe');
    fs.mkdirSync(path.dirname(binary), { recursive: true });
    fs.writeFileSync(binary, 'fixture');
    assert.equal(findBinary('codex', [root]), binary);
    fs.unlinkSync(binary);
    assert.equal(findBinary('codex', [root]), null);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('Windows resolves native executable and Claude npm native distribution', { skip: process.platform !== 'win32' }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-discovery-'));
  try {
    const binary = path.join(root, 'codex.exe');
    fs.writeFileSync(binary, 'fixture');
    assert.equal(findBinary('codex', [root]), binary);
    const claude = path.join(root, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    fs.mkdirSync(path.dirname(claude), { recursive: true });
    fs.writeFileSync(claude, 'fixture');
    assert.equal(findBinary('claude', [root]), claude);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
