'use strict';

// Does the Midjourney browser session hold a sign-in? Used so that asking for the Midjourney status does not open a hidden
// browser window (about 1 GB in two extra processes: the page and its Cloudflare check) for a person who never signed in
// to Midjourney (APP-952). Cookies that only the site's bot check leaves behind (cf_clearance, __cf_bm) do not count.
const looksSignedIn = (cookies) => Array.isArray(cookies) && cookies.some((cookie) => {
  const name = String((cookie && cookie.name) || '');
  return /auth|token|session/i.test(name) && !/^(cf_|__cf|_cf)/i.test(name) && String((cookie && cookie.value) || '').length > 8;
});

module.exports = { looksSignedIn };
