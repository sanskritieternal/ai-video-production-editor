#!/usr/bin/env node
process.env.P1_13_EXECUTABLE = 'release/win-unpacked/AI Video Production Editor.exe';
process.env.P1_13_RUN_KIND = 'packaged';
await import('./verify-p1-13-pdf.mjs');
await import('./verify-p1-13-rendered.mjs');
