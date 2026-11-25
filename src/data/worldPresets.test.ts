import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  WORLD_ENVIRONMENT_PRESETS,
  WORLD_FACTION_PRESETS,
  WORLD_GLOSSARY_PACKS,
  WORLD_REGION_PRESETS,
  WORLD_TEMPLATES,
  WORLD_TEMPLATE_CATEGORIES,
  buildWorldFromTemplate,
} from './worldbuildingPresets.ts';
import { FACTION_GROUPS, PLACE_GROUPS } from './worldPresetsExtra.ts';
import { WORLD_CHIP_ROWS, allBuiltInChips, splitChipText } from './worldChipLists.ts';

const norm = (value: string) => value.trim().toLowerCase();
const unique = (values: string[]) => new Set(values).size === values.length;
const REGION_KINDS = ['continent', 'kingdom', 'city', 'wildlands', 'landmark', 'sea', 'route'];
const CONTAINERS = ['region', 'city', 'dungeon', 'settlement', 'frontier', 'sanctuary'];
const HEX = /^#[0-9a-f]{6}$/i;

const countBy = <T,>(items: T[], key: (item: T) => string) => {
  const out: Record<string, number> = {};
  for (const item of items) out[key(item)] = (out[key(item)] || 0) + 1;
  return out;
};

test('region presets: 78 in total, every kind used, all fields filled', () => {
  assert.equal(WORLD_REGION_PRESETS.length, 78);
  assert.ok(unique(WORLD_REGION_PRESETS.map((item) => item.id)), 'duplicate region id');
  assert.ok(unique(WORLD_REGION_PRESETS.map((item) => norm(item.name))), 'duplicate region name');
  const byKind = countBy(WORLD_REGION_PRESETS, (item) => item.kind);
  assert.deepEqual(Object.keys(byKind).sort(), [...REGION_KINDS].sort());
  assert.equal(byKind.city, 20);
  assert.equal(byKind.kingdom, 10);
  assert.equal(byKind.wildlands, 13);
  assert.equal(byKind.sea, 8);
  assert.equal(byKind.landmark, 12);
  assert.equal(byKind.route, 9);
  assert.equal(byKind.continent, 6);
  for (const item of WORLD_REGION_PRESETS) {
    assert.ok(REGION_KINDS.includes(item.kind), item.name);
    assert.ok(item.name && item.climate && item.terrain && item.summary, `${item.name} has an empty field`);
    assert.match(item.color, HEX, item.name);
    assert.ok(item.tags.length > 0, item.name);
  }
});

test('faction presets: 62 in total in 9 groups, all fields filled', () => {
  assert.equal(WORLD_FACTION_PRESETS.length, 62);
  assert.ok(unique(WORLD_FACTION_PRESETS.map((item) => item.id)), 'duplicate faction id');
  assert.ok(unique(WORLD_FACTION_PRESETS.map((item) => norm(item.name))), 'duplicate faction name');
  const byGroup = countBy(WORLD_FACTION_PRESETS, (item) => item.group || '');
  assert.deepEqual(byGroup, {
    'State and rule': 7, 'Military and law': 8, 'Rebels and underground': 5, 'Faith and secrets': 7, 'Trade and crime': 9,
    'Knowledge and craft': 6, 'Tribe and community': 7, 'Tech and machine': 7, 'Modern and real-world': 6,
  });
  for (const item of WORLD_FACTION_PRESETS) {
    assert.ok((FACTION_GROUPS as readonly string[]).includes(item.group || ''), `${item.name} has no group`);
    assert.ok(item.archetype && item.influence && item.leader && item.agenda && item.beliefs, `${item.name} has an empty field`);
    assert.match(item.color, HEX, item.name);
    assert.ok(item.tags.length > 0, item.name);
  }
});

test('place presets: 68 in total in 6 groups, every container type used', () => {
  assert.equal(WORLD_ENVIRONMENT_PRESETS.length, 68);
  assert.ok(unique(WORLD_ENVIRONMENT_PRESETS.map((item) => item.id)), 'duplicate place id');
  assert.ok(unique(WORLD_ENVIRONMENT_PRESETS.map((item) => norm(item.name))), 'duplicate place name');
  assert.deepEqual(countBy(WORLD_ENVIRONMENT_PRESETS, (item) => item.group || ''), {
    'Fantasy and historical': 24, 'Sci-fi': 13, 'Horror and mystery': 6, 'Modern and urban': 12, 'Nature and outdoors': 8, 'Work and documentary': 5,
  });
  assert.deepEqual(countBy(WORLD_ENVIRONMENT_PRESETS, (item) => item.containerType), { region: 6, city: 14, dungeon: 9, settlement: 17, frontier: 10, sanctuary: 12 });
  for (const item of WORLD_ENVIRONMENT_PRESETS) {
    assert.ok(CONTAINERS.includes(item.containerType), item.name);
    assert.ok((PLACE_GROUPS as readonly string[]).includes(item.group || ''), `${item.name} has no group`);
    assert.ok(item.biome && item.mood && item.purpose && item.description && item.hazards, `${item.name} has an empty field`);
    assert.ok(item.tags.length > 0, item.name);
  }
});

test('glossary packs: 10 packs with terms and meanings', () => {
  assert.equal(WORLD_GLOSSARY_PACKS.length, 10);
  assert.ok(unique(WORLD_GLOSSARY_PACKS.map((item) => item.id)));
  for (const pack of WORLD_GLOSSARY_PACKS) {
    assert.ok(pack.entries.length >= 4, pack.name);
    assert.ok(unique(pack.entries.map((entry) => norm(entry.term))), `${pack.name} repeats a term`);
    for (const entry of pack.entries) assert.ok(entry.term && entry.meaning, pack.name);
  }
});

const styleIds = new Set(
  ['./styleData.ts', './styleDataExtra.ts'].flatMap((file) => [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/\bid: '([^']+)',\s*label:/g)].map((match) => match[1])),
);

test('templates: 42 in 8 categories with the planned counts', () => {
  assert.equal(WORLD_TEMPLATES.length, 42);
  assert.ok(unique(WORLD_TEMPLATES.map((item) => item.id)), 'duplicate template id');
  assert.ok(unique(WORLD_TEMPLATES.map((item) => norm(item.name))), 'duplicate template name');
  assert.deepEqual(countBy(WORLD_TEMPLATES, (item) => item.category || ''), {
    Fantasy: 8, 'Sci-fi': 9, 'Horror and thriller': 3, 'Crime, spy and heist': 4, 'Historical and period': 5, Drama: 4,
    'Real-world and documentary': 6, 'Comedy and family': 3,
  });
  for (const template of WORLD_TEMPLATES) assert.ok((WORLD_TEMPLATE_CATEGORIES as readonly string[]).includes(template.category || ''), template.name);
});

test('every template links its regions, factions and places correctly', () => {
  for (const template of WORLD_TEMPLATES) {
    const label = template.name;
    assert.ok(template.core.universeName && template.core.genre && template.core.tone && template.core.coreConflict, `${label}: core is incomplete`);
    assert.ok(template.tagline && template.gradient.startsWith('linear-gradient'), label);
    const regionNames = template.regions.map((region) => region.name);
    const factionNames = template.factions.map((faction) => faction.name);
    assert.ok(unique(regionNames) && unique(factionNames) && unique(template.environments.map((place) => place.name)), `${label} repeats a name`);
    for (const region of template.regions) {
      assert.ok(REGION_KINDS.includes(region.kind), `${label}: ${region.name} has invalid kind "${region.kind}"`);
      assert.ok(region.x >= 4 && region.x <= 96 && region.y >= 4 && region.y <= 96, `${label}: ${region.name} is off the map`);
      assert.match(region.color, HEX, `${label}: ${region.name}`);
      for (const name of region.factions || []) assert.ok(factionNames.includes(name), `${label}: region ${region.name} names unknown faction "${name}"`);
    }
    for (let a = 0; a < template.regions.length; a += 1) {
      for (let b = a + 1; b < template.regions.length; b += 1) {
        const distance = Math.hypot(template.regions[a].x - template.regions[b].x, template.regions[a].y - template.regions[b].y);
        assert.ok(distance >= 12, `${label}: ${template.regions[a].name} and ${template.regions[b].name} sit on top of each other`);
      }
    }
    for (const faction of template.factions) {
      assert.match(faction.color, HEX, `${label}: ${faction.name}`);
      if (faction.baseRegion) assert.ok(regionNames.includes(faction.baseRegion), `${label}: faction ${faction.name} has unknown base "${faction.baseRegion}"`);
      for (const field of [faction.allies, faction.rivals]) {
        for (const name of splitChipText(field || '')) assert.ok(factionNames.includes(name), `${label}: faction ${faction.name} names unknown ally or rival "${name}"`);
      }
    }
    for (const place of template.environments) {
      assert.ok(CONTAINERS.includes(place.containerType), `${label}: ${place.name}`);
      if (place.region) assert.ok(regionNames.includes(place.region), `${label}: place ${place.name} has unknown region "${place.region}"`);
    }
    assert.ok(unique(template.glossary.map((entry) => norm(entry.term))), `${label} repeats a term`);
    assert.ok(template.lookStyleIds.length <= 4, `${label} has more than 4 looks`);
    for (const id of template.lookStyleIds) assert.ok(styleIds.has(id), `${label}: unknown look "${id}"`);
  }
});

test('documentary templates have places only, and story templates have a map', () => {
  for (const template of WORLD_TEMPLATES.filter((item) => item.category === 'Real-world and documentary')) {
    assert.equal(template.regions.length, 0, template.name);
    assert.equal(template.factions.length, 0, template.name);
    assert.ok(template.environments.length >= 2, template.name);
  }
  for (const template of WORLD_TEMPLATES.filter((item) => item.category !== 'Real-world and documentary')) {
    assert.ok(template.regions.length >= 1 && template.factions.length >= 2 && template.environments.length >= 3, template.name);
  }
});

test('new templates use the exact chip names so the chips light up', () => {
  const chips = (row: keyof typeof WORLD_CHIP_ROWS) => new Set(allBuiltInChips(WORLD_CHIP_ROWS[row]).map(norm));
  const lists = { genre: chips('genre'), tone: chips('tone'), era: chips('era'), technologyLevel: chips('technology') };
  const originals = new Set(['ashen-realms', 'helix-city', 'long-drift', 'after-the-fall', 'verdant-accord', 'brass-empire', 'tidewater', 'hearthwood', 'lantern-city', 'ember-age', 'real-world-documentary']);
  for (const template of WORLD_TEMPLATES) {
    for (const key of ['genre', 'tone', 'era', 'technologyLevel'] as const) {
      const items = splitChipText(template.core[key]);
      const lit = items.filter((item) => lists[key].has(norm(item)));
      if (originals.has(template.id)) {
        assert.ok(lit.length >= 1 || key === 'era', `${template.name}: no ${key} chip lights up`);
      } else {
        assert.equal(lit.length, items.length, `${template.name}: ${key} has a word that is not a chip (${items.filter((item) => !lists[key].has(norm(item))).join(', ')})`);
      }
    }
  }
});

test('loading any template builds a world whose links resolve', () => {
  for (const template of WORLD_TEMPLATES) {
    const world = buildWorldFromTemplate(template);
    const regionIds = new Set(world.mapRegions.map((region) => region.id));
    const factionIds = new Set(world.factions.map((faction) => faction.id));
    assert.equal(world.mapRegions.length, template.regions.length);
    assert.equal(world.factions.length, template.factions.length);
    assert.equal(world.environments.length, template.environments.length);
    assert.equal(world.templateId, template.id);
    for (const region of world.mapRegions) for (const id of region.factionIds) assert.ok(factionIds.has(id), template.name);
    for (const faction of world.factions) if (faction.baseRegionId) assert.ok(regionIds.has(faction.baseRegionId), template.name);
    for (const place of world.environments) if (place.linkedRegionId) assert.ok(regionIds.has(place.linkedRegionId), template.name);
    const linked = world.mapRegions.reduce((sum, region) => sum + region.factionIds.length, 0);
    assert.equal(linked, template.regions.reduce((sum, region) => sum + (region.factions || []).length, 0), `${template.name}: a faction link was lost`);
  }
});
