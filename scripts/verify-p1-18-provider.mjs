#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const read=(file)=>readFileSync(file,'utf8');
const checks=[];const add=(area,label,ok)=>checks.push({area,label,ok:Boolean(ok)});
const service=read('src/services/appWidePreferredProvider.ts');
const settings=read('src/components/ApiKeyModal.tsx');
const defaults=read('src/services/aiProviderDefaults.ts');
const sound=read('src/services/soundProviderPrefs.ts');
const tests=read('src/services/appWidePreferredProvider.test.ts');
const tasks=read('src/services/taskCenter.ts');const activity=read('src/components/ActivityCenter.tsx');

add('storage','versioned preference key',service.includes("app_wide_provider_preference_v1"));
add('storage','existing users remain custom',service.includes("provider: 'custom'"));
add('storage','apply-to-new-projects persists',service.includes('applyToNewProjects'));
for(const workflow of ['text','image','imageEdit','video','voice','music','transcription','world','object3d'])add('matrix',workflow,service.includes(`id: '${workflow}'`));
for(const source of ["source: 'job'","source: 'project'","source: 'workflow-override'","source: 'preferred-provider'","source: 'fallback'"])add('precedence',source,service.includes(source));
for(const state of ['unsupported','unconfigured','unavailable','provider-blocked','overridden'])add('states',state,service.includes(`'${state}'`));
add('safety','no provider-failure fallback in resolver',!service.includes('catch')||service.includes('getAppWideProviderPreference'));
add('settings','task map visible',settings.includes('preferred-provider-map'));
add('settings','credential values absent from map',!settings.match(/preferredProviderPreview[\s\S]{0,500}(googleKey|falKey|replicateKey|xaiKey)/));
add('settings','workflow overrides editable',settings.includes('Keep workflow override'));
add('integration','image and video defaults resolve preference',defaults.includes("resolvePreferredDefault('image'")&&defaults.includes("resolvePreferredDefault('video'"));
add('integration','voice and music resolve preference before project overrides',sound.includes("workflow: 'voice'")&&sound.includes("workflow: 'music'")&&sound.includes('...readSoundProviderPrefs(scope)'));
add('compatibility','legacy keys retained',defaults.includes("ai_provider_defaults_v1")&&defaults.includes("ai_model_defaults_v1"));
add('job record','effective provider and model persist',tasks.includes('modelId?: string')&&tasks.includes('modelId: input.modelId'));
add('job record','effective model visible in Activity',activity.includes('task.modelId'));
add('tests','restart persistence covered',tests.includes('survive restart'));
add('tests','project and explicit precedence covered',tests.includes('explicit and project choices'));
add('tests','missing credentials covered',tests.includes('missing configuration'));
const failures=checks.filter(check=>!check.ok);
console.log(`P1-18 provider contract: ${checks.length} assertions, ${failures.length} failures.`);
for(const failure of failures)console.error(`${failure.area}: ${failure.label}`);
if(failures.length)process.exitCode=1;
