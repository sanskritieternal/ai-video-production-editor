import { checkSiteUrl, extractSiteFacts, type SiteRead } from './siteFacts.ts';
import { buildAdScriptPrompt, unsupportedClaims, type AdScriptInput, type UnsupportedClaim } from './adScript.ts';
import { parseReelScriptReply } from './scriptPrompt.ts';
import type { ReelScriptLine } from './reelTypes.ts';

/** What the website-ad part of the Reel Maker screen does, apart from drawing. The app's network and model calls are passed in. */

const MAX_PAGE_CHARS = 1_500_000;

/** Fetches the page and reads its facts. Only public https addresses; a page that cannot be read gives a plain message. */
export const readSite = async (address: string, fetchText: (url: string) => Promise<string>): Promise<SiteRead> => {
  const checked = checkSiteUrl(address);
  if (checked.ok === false) throw new Error(checked.error);
  let html: string;
  try { html = await fetchText(checked.url); } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    // The desktop reader's own messages already say what happened ("The page could not be read (HTTP 403). Some sites block it."): do not wrap them twice.
    if (/^The page could not be read/.test(reason)) throw new Error(`${reason} You can type the facts yourself below.`);
    throw new Error(`The page could not be read (${reason}). Reading a website works in the desktop app; some sites block it. You can type the facts yourself below.`);
  }
  const read = extractSiteFacts(html.slice(0, MAX_PAGE_CHARS), checked.url);
  if (!read.facts.length) throw new Error('No readable text was found on that page. Try the product page, or type the facts yourself.');
  return read;
};

export type AdScriptResult = { lines: ReelScriptLine[]; claims: UnsupportedClaim[] };

/** Writes the ad script from the kept facts, then checks it: numbers and loaded words that no allowed text contains come back as claims. */
export const makeAdScript = async (input: AdScriptInput, askText: (prompt: string) => Promise<string>): Promise<AdScriptResult> => {
  if (!input.productName.trim()) throw new Error('Type the product name first.');
  const lines = parseReelScriptReply(await askText(buildAdScriptPrompt(input)));
  if (!lines.length) throw new Error('The model did not return a script that could be read. Try again.');
  const allowed = [...input.facts, input.offer ?? '', input.productName, input.audience ?? '', input.cta ?? ''].filter((text) => text.trim());
  return { lines, claims: unsupportedClaims(lines, allowed, input.language) };
};

/** One plain sentence per claim for the screen. */
export const describeClaim = (claim: UnsupportedClaim, lines: ReelScriptLine[]): string =>
  `Line ${claim.line + 1} (“${lines[claim.line]?.text ?? ''}”) says “${claim.token}”, which your facts and offer do not say.`;
