import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { keyCheckProviderForRow } from './apiKeyCheck.ts';
import { customEndpointKeyStorage } from './customEndpoints.ts';
import { BUILTIN_PROVIDERS } from './modelProviderRegistry.ts';
import { isSecretKey } from './secretStorage.ts';
import { KEY_CARDS, KEY_GROUPS, providersWithoutCard, SIGN_IN_CARD_PROVIDERS } from './providerKeyCards.ts';

test('every registry provider has a card or says why it has none', () => {
  const noted = providersWithoutCard();
  for (const entry of noted) assert.ok(entry.note.length > 10, `${entry.id} has neither a card nor a note`);
  const covered = new Set([...KEY_CARDS.map((card) => card.providerId), ...SIGN_IN_CARD_PROVIDERS, ...noted.map((entry) => entry.id)]);
  for (const provider of BUILTIN_PROVIDERS) assert.ok(covered.has(provider.id), provider.id);
});

test('every provider that keeps its own key has a card, saved under the registry\'s key', () => {
  for (const provider of BUILTIN_PROVIDERS) {
    if (!provider.keyStorage) continue;
    // A provider served through an aggregator (MiniMax voice, Mirelo) shares that card's key and is explained in the list instead.
    if (KEY_CARDS.some((item) => item.storageKey === provider.keyStorage && item.providerId !== provider.id)) {
      assert.ok(providersWithoutCard().some((entry) => entry.id === provider.id && entry.note), provider.id);
      continue;
    }
    const card = KEY_CARDS.find((item) => item.providerId === provider.id);
    assert.ok(card, provider.id);
    assert.equal(card.storageKey, provider.keyStorage, provider.id);
  }
});

test('cards have their own row id and storage key, a known group and an https link', () => {
  assert.equal(new Set(KEY_CARDS.map((card) => card.id)).size, KEY_CARDS.length);
  assert.equal(new Set(KEY_CARDS.map((card) => card.storageKey)).size, KEY_CARDS.length);
  for (const card of KEY_CARDS) {
    assert.ok(KEY_GROUPS.some((group) => group.id === card.group), card.id);
    assert.ok(card.href.startsWith('https://'), card.id);
  }
});

// These services cannot be imported under node, so the constant is read from their source.
const declaredKey = (file: string, name: string) => new RegExp(`${name} = '([^']+)'`).exec(readFileSync(new URL(file, import.meta.url), 'utf8'))?.[1];

test('every key card and endpoint key is one the desktop app keeps in its encrypted store', () => {
  for (const card of KEY_CARDS) assert.ok(isSecretKey(card.storageKey), card.storageKey);
  assert.ok(isSecretKey(customEndpointKeyStorage('ep-my-server-2')));
});

test('keys keep the names other parts of the app read, and the tested rows keep their Test key', () => {
  const storageOf = (id: string) => KEY_CARDS.find((card) => card.id === id)?.storageKey;
  assert.equal(storageOf('higgsfield'), declaredKey('./higgsfieldService.ts', 'HIGGSFIELD_API_KEY_STORAGE_KEY'));
  assert.equal(storageOf('machgen'), declaredKey('./machgenService.ts', 'MACHGEN_API_KEY_STORAGE_KEY'));
  assert.equal(storageOf('unsplash'), declaredKey('./unsplashService.ts', 'UNSPLASH_ACCESS_KEY_STORAGE_KEY'));
  assert.equal(storageOf('brave'), 'brave_search_api_key');
  assert.deepEqual(KEY_CARDS.filter((card) => keyCheckProviderForRow(card.id)).map((card) => card.id).sort(), ['elevenlabs', 'google', 'replicate', 'xai']);
});
