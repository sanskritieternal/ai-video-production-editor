#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(file, 'utf8');
const checks = [];
const add = (area, label, ok) => checks.push({ area, label, ok: Boolean(ok) });
const service = read('src/services/transcriptionService.ts');
const settings = read('src/components/ApiKeyModal.tsx');
const titles = read('src/components/TitlesPanel.tsx');
const app = read('src/App.tsx');
const types = read('src/types.ts');
const registry = read('src/services/modelCapabilityRegistry.ts');
const tests = read('src/services/transcriptionService.test.ts');

add('identity', 'exact Scribe v3 model ID', service.includes("ELEVENLABS_SCRIBE_MODEL_ID = 'scribe_v3'"));
add('contract', 'official batch speech-to-text endpoint', service.includes("https://api.elevenlabs.io/v1/speech-to-text"));
for (const field of ["'model_id'", "'timestamps_granularity'", "'diarize'", "'tag_audio_events'"]) add('contract', field, service.includes(field));
add('credentials', 'reuses local ElevenLabs credential', service.includes("localStorage.getItem('elevenlabs_api_key')"));
add('credentials', 'key never stored in project schema', !types.includes('elevenlabs_api_key'));
add('selection', 'Gemini remains the default', service.includes("return 'gemini'"));
add('selection', 'explicit Settings choice', settings.includes('transcription-provider-setting') && settings.includes('ElevenLabs Scribe v3'));
add('safety', 'provider error retained', service.includes('describeScribeFailure(response.status, body, response.statusText)'));
add('safety', 'no hidden Scribe-to-Gemini fallback', !service.includes('catch (error) { return transcribeWithGemini'));
add('lifecycle', 'Activity identity and cancellation', service.includes("provider: 'elevenlabs'") && service.includes('modelId: ELEVENLABS_SCRIBE_MODEL_ID') && service.includes('controller.abort()'));
add('usage', 'duration-based usage record', service.includes("unitLabel: 'minute'"));
add('output', 'word timings and speakers normalize', service.includes("speakerId: entry.speaker_id"));
add('persistence', 'subtitle provenance schema', types.includes('transcriptionProvider?: string') && types.includes('transcriptionModelId?: string'));
add('persistence', 'timeline stores provider result', app.includes('transcriptMetadata?.provider') && app.includes('timedTranscript.provider'));
add('ui', 'selected provider and no-fallback policy visible', titles.includes('Transcribes with {transcriptionLabel}') && titles.includes('never switches providers silently'));
add('registry', 'capability record declares intended entry points', registry.includes("key: 'elevenlabs:scribe_v3'") && registry.includes("entryPoints: ['settings', 'edit-workspace']"));
for (const scenario of ['missing credentials', 'provider failures', 'word timing and speaker identity', 'one multipart job']) add('tests', scenario, tests.includes(scenario));

const failures = checks.filter((check) => !check.ok);
console.log(`P1-19 Scribe contract: ${checks.length} assertions, ${failures.length} failures.`);
for (const failure of failures) console.error(`${failure.area}: ${failure.label}`);
if (failures.length) process.exitCode = 1;
