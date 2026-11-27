import test from 'node:test';
import assert from 'node:assert/strict';
import { forObjectLook } from './referencePromptRules.ts';
import { buildObjectPicturePrompt } from './objectPicturePrompt.ts';

// The look line of the Agni package (style name, palette and the world look notes), as the app joined it.
const AGNI_LOOK = 'Cinematic Botanical Documentary; 16:9, 1080p; calm, unhurried observational performances; muted sage, earth and warm amber palette; soft natural light and steady lamp glow; pre-modern domestic and botanical settings, Muted sage, earth and warm amber palette; soft natural light, steady lamp and hearth glow; clay, brass, cotton and palm-leaf textures; calm unhurried compositions; no neon, no lens flare';

test('the look for an object keeps the style and palette, and drops places, light sources, plants and named materials', () => {
  const look = forObjectLook(AGNI_LOOK);
  assert.match(look, /Cinematic Documentary/);
  assert.match(look, /muted sage, earth and warm amber palette/i);
  assert.ok(!/lamp|hearth|domestic|settings|botanical|performances|neon|textures|palm-leaf|cotton/i.test(look), look);
});

test('the object itself may still be a lamp: only the look line is filtered', () => {
  const prompt = buildObjectPicturePrompt(
    { name: 'Brass Oil Lamp', prompt: 'small round brass oil lamp, shallow bowl, short wick, one steady yellow flame' },
    { look: forObjectLook(AGNI_LOOK) },
  );
  assert.match(prompt, /^small round brass oil lamp, shallow bowl, short wick, one steady yellow flame\. Rendered in Cinematic Documentary/);
  assert.ok(!/domestic|botanical|lamp glow/i.test(prompt));
  assert.match(prompt, /Only this one object is in the picture/);
});

test('a look line without scene words is left alone', () => {
  assert.equal(forObjectLook('3D animation look, soft light, warm palette'), '3D animation look, soft light, warm palette');
  assert.equal(forObjectLook(''), '');
});
