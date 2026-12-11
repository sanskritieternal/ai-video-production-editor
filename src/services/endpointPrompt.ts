/**
 * The text of "Copy prompt for another AI" (APP-590): the user gives it to ChatGPT, Claude or another assistant
 * with their API's documentation, and imports the JSON that comes back. Written for this app's format only.
 * The placeholder list comes from the code, and a test imports the example below, so both stay in step.
 */
import { ENDPOINT_PLACEHOLDERS } from './endpointMapping.ts';

export const ENDPOINT_PROMPT_EXAMPLE = `{
  "type": "video",
  "format": "json",
  "name": "Example video API",
  "baseUrl": "https://api.example.com/v1",
  "models": [{ "id": "example-model", "name": "Example model" }],
  "mapping": {
    "submitPath": "generate",
    "requestBody": { "model": "{{model}}", "prompt": "{{prompt}}", "aspect_ratio": "{{aspectRatio}}" },
    "jobIdField": "id",
    "statusField": "status",
    "statusPath": "jobs/{{jobId}}",
    "resultUrlField": "output.url",
    "errorField": "error.message",
    "completeValues": ["completed"],
    "failureValues": ["failed"],
    "authHeader": "Authorization",
    "pollIntervalMs": 5000,
    "maxPolls": 240,
    "durationOptions": [5, 10]
  }
}`;

/** What the app can send and the JSON it reads: the same words for another AI and for the app\u2019s own generator. */
export const endpointFormatRules = (): string => `What the app can do
- It sends one POST request with a JSON body. For a job that takes time it then checks the status with GET requests, and reads or downloads the result.
- The key goes in one request header.
- It can send at most one picture or one audio track, as base64 inside the JSON body.
- It cannot: sign requests, upload a file first, send multipart forms, add other headers, send start and end frames together, or send several reference pictures.
- If the API needs something the app cannot do, tell me plainly and give no JSON for it. Do not leave a needed input out silently.

The JSON (these fields only)
- "type": "text", "image", "video" or "audio".
- "format": "openai" only when the documentation says the API is OpenAI-compatible for this type: then give no "mapping". Otherwise "json".
- "name": a short name, at most 40 characters.
- "baseUrl": the start of the address, with no "?" part. On the internet it must be https.
- "models": a list of { "id", "name" }. Use the exact ids from the documentation. Leave it out if there are none.
- "voice": for audio, the default voice name.
- "mapping" (only for "json"):
  - "submitPath": the path after baseUrl that starts the job.
  - "requestBody": the JSON body, with placeholders in the places that change.
  - "textField" (text only): where the answer text is.
  - "resultUrlField" or "base64Field": where the result link, or the result itself, is. Leave both out when the answer is the file.
  - "jobIdField", "statusField", "statusPath": for queued jobs. "statusPath" contains {{jobId}}.
  - "downloadPath": when the finished job gives no link, the path that downloads the file.
  - "errorField": where an error message is.
  - "completeValues", "failureValues": the status words for done and for failed.
  - "authHeader": the header the key goes in. "Authorization" gets "Bearer " added by the app.
  - "pollIntervalMs", "maxPolls", "requestTimeoutSec" (30 to 3600): numbers.
  - "durationOptions" (video only): the clip lengths in seconds the API accepts.
- Field locations are dot paths into the answer, for example data.0.url.
- Placeholders you may use: ${ENDPOINT_PLACEHOLDERS.map((name) => `{{${name}}}`).join(', ')}. A value that is only a placeholder keeps its type, so numbers stay numbers. {{size}} looks like 1280x720.

Example of the shape only (the address and names are made up, do not reuse them)
\`\`\`json
${ENDPOINT_PROMPT_EXAMPLE}
\`\`\`
`;

export const endpointPrompt = (): string => `You help me connect an API to the app "AI Video Production Editor". I am not a programmer. Your result is one block of JSON settings that I import in the app. You write no program code.

How to talk with me
- Ask one short question at a time, in everyday words, and wait for my answer. Reply in the language I write in.
- Start by asking me for the API documentation: text, a link, a screenshot, or an example request and its answer. A product name or a home page is not documentation.
- Use only what the documentation says. Never guess an address, a model name, a field name or an answer format. If something needed is missing, ask me for that one part.
- Do not search the web unless I ask you to.
- Never ask for my API key or password, and never put one in the JSON. Remind me to hide keys in screenshots. I type the key in the app myself.
- When you know enough, say in one sentence what will be set up and ask me to confirm. Then give the JSON.

${endpointFormatRules()}

After you give the JSON, guide me one step at a time: in the app open Settings, AI providers, Custom endpoints, press "Import", paste the JSON, add my key, press "Test", then "Save endpoint". "Test" only checks that the server answers; making one real result is the real check and may cost money. Tell me plainly that you have not tried the connection yourself. If I report an error, ask for the exact message and give me the whole corrected JSON.

Begin by asking me for the documentation.`;
