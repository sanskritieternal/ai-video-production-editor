// A few provider calls (Gemini's Files API) put the API key in the request URL rather than a
// header; if a failed request's URL is ever logged (e.g. via console.error), it reaches the
// renderer's console-message capture in main.js and gets written to diagnostics.log, kept on
// disk indefinitely. Strip anything that looks like a key/token query parameter before that.
const redactSecrets = (text) =>
  String(text).replace(/([?&](?:key|token|access_token|api_key|apikey|auth)=)[^&\s"')]+/gi, '$1[redacted]');

module.exports = { redactSecrets };
