// Plain-language help for the four Concept areas: what belongs in each, what the editor does
// with it, and when it can stay empty. Shown under each area's heading.

export type ConceptAreaId = 'characters' | 'environments' | 'props' | 'branding';

export type ConceptAreaHelp = {
  /** One line, always visible. */
  summary: string;
  /** What to add. */
  add: string[];
  /** What the editor does with it. */
  used: string[];
  /** When to leave it empty or use another area. */
  skip: string;
};

export const CONCEPT_AREA_HELP: Record<ConceptAreaId, ConceptAreaHelp> = {
  characters: {
    summary: 'Everyone who appears on screen or speaks, so they look and sound the same in every shot.',
    add: [
      'One card per person, creature or narrator, with a name and a short description of how they look.',
      'A base image in the Base Ref tab: upload a photo or generate one. The Angles, Outfits and Ages tabs make their views from it.',
      'For a narrator who is only heard, tick "Voice only (no image)". No image is made and they are kept out of the frames.',
    ],
    used: [
      'When a shot names the character, their image is sent with the prompt so the face and clothes match.',
      'Voice notes and the chosen voice are used for the shot\'s narration or dialogue.',
    ],
    skip: 'A film with no people on screen and no narrator can leave this empty.',
  },
  environments: {
    summary: 'The places the story happens in, so a location looks the same each time you return to it.',
    add: [
      'One card per location, such as "Kitchen shelf" or "Forest floor", with the time of day and mood.',
      'A base image in the Base Ref tab. The Angles tab shows the same place from other sides, and Time of Day shows it in other light.',
    ],
    used: [
      'When a shot is set in the location, its image is sent with the prompt so the walls, light and colours match.',
      'The location name appears on the shot card.',
    ],
    skip: 'A place that appears in only one shot does not need a card; the shot\'s own prompt is enough.',
  },
  props: {
    summary: 'Objects that come back in more than one shot and must stay the same, such as a book, a tool or a symbol.',
    add: [
      'One card per object with a name the shots can refer to and a description of its shape, material and colour.',
      'A base image in the Base Ref tab. The Angles tab shows it from other sides, and State shows it changed, such as open, broken or worn.',
    ],
    used: [
      'When a shot names the object, or its text mentions it, the image is sent with the prompt so it is not reinvented.',
    ],
    skip: 'Background items that are seen once do not need a card. A real product belongs in Products.',
  },
  branding: {
    summary: 'Real products and packaging that appear inside the shots and must match the real thing.',
    add: [
      'One card per product or pack. Upload a photo of the real thing: a generated one will not match yours.',
      'A logo that is part of the scene, on a pack or a sign, also goes here. The channel logo stamped over the finished video goes in Brand Kit.',
      'Other views or colourways of the same product in the Variations tab.',
    ],
    used: [
      'When a shot names the product, or its text mentions it, the image is sent with the prompt so that exact item appears.',
      'The product shows as a tag on the shot card, so you can see which shots feature it.',
    ],
    skip: 'Leave this empty unless the film shows a real product, as in an advert or a product demo. An invented object that recurs belongs in Props.',
  },
};
