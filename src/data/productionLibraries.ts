/**
 * Costume, prop, sound and cut-grammar libraries (Release 2, L-07). Plain data with no asset imports, like composition and weather: each entry has a
 * stable id, a name, words people also use (aliases) and a phrase. Costume and prop phrases describe what is worn or held, for a character or
 * prop sheet; sound phrases are cue text for the music and sound-effect lines of a shot; a cut is an editing move with the rule of thumb for it.
 */
export type Phrase = { id: string; label: string; aliases: string[]; prompt: string };
export type CutMove = Phrase & { /** When it works and when it does not, in one sentence. */ rule: string; /** The transition the editor offers for it, when there is one. */ transition?: string };

export const COSTUME_PRESETS: Phrase[] = [
  { id: 'trench_coat', label: 'Trench Coat', aliases: ['detective coat', 'raincoat', 'mac'], prompt: 'a belted trench coat, collar turned up, worn over a plain shirt' },
  { id: 'business_suit', label: 'Business Suit', aliases: ['suit', 'office wear', 'corporate'], prompt: 'a tailored dark business suit, crisp white shirt, no tie' },
  { id: 'work_overalls', label: 'Work Overalls', aliases: ['coveralls', 'mechanic', 'boiler suit', 'dungarees'], prompt: 'faded work overalls with oil stains, rolled sleeves, heavy boots' },
  { id: 'evening_gown', label: 'Evening Gown', aliases: ['gown', 'formal dress', 'ball gown'], prompt: 'a floor-length evening gown in dark satin, bare shoulders, simple jewellery' },
  { id: 'leather_jacket', label: 'Leather Jacket', aliases: ['biker jacket', 'bomber'], prompt: 'a worn black leather jacket over a grey t-shirt, scuffed boots' },
  { id: 'hospital_scrubs', label: 'Hospital Scrubs', aliases: ['scrubs', 'medical', 'nurse'], prompt: 'pale green hospital scrubs, a lanyard badge, soft-soled shoes' },
  { id: 'military_uniform', label: 'Military Uniform', aliases: ['uniform', 'soldier', 'army'], prompt: 'a pressed military uniform with rank insignia and polished boots' },
  { id: 'period_victorian', label: 'Victorian Dress', aliases: ['victorian', '1880s', 'bustle dress'], prompt: 'a high-collared Victorian dress with a fitted bodice and long skirt' },
  { id: 'period_1920s', label: '1920s Fashion', aliases: ['flapper', 'roaring twenties', 'art deco'], prompt: 'a 1920s outfit: drop-waist beaded dress or a three-piece suit with a pocket watch' },
  { id: 'period_1970s', label: '1970s Fashion', aliases: ['seventies', 'disco', 'bell bottoms'], prompt: 'a 1970s outfit: wide collars, bell-bottom trousers, earth tones' },
  { id: 'streetwear', label: 'Streetwear', aliases: ['hoodie', 'urban', 'sneakers'], prompt: 'an oversized hoodie, loose trousers and clean sneakers' },
  { id: 'winter_layers', label: 'Winter Layers', aliases: ['heavy coat', 'parka', 'cold weather'], prompt: 'layered winter clothing: a padded coat, scarf, gloves and a wool hat' },
  { id: 'summer_linen', label: 'Summer Linen', aliases: ['linen', 'beachwear', 'light clothes'], prompt: 'light linen shirt and trousers in sand colours, sandals' },
  { id: 'robes_ceremonial', label: 'Ceremonial Robes', aliases: ['robes', 'priest', 'monk'], prompt: 'long ceremonial robes with a simple rope belt and wide sleeves' },
  { id: 'armour_plate', label: 'Plate Armour', aliases: ['knight', 'armor', 'medieval armour'], prompt: 'scratched steel plate armour over a padded gambeson' },
  { id: 'sci_fi_jumpsuit', label: 'Sci-Fi Jumpsuit', aliases: ['spacesuit', 'flight suit', 'futuristic'], prompt: 'a fitted sci-fi jumpsuit with panel seams, patches and a utility belt' },
];

export const PROP_PRESETS: Phrase[] = [
  { id: 'pocket_watch', label: 'Pocket Watch', aliases: ['watch', 'timepiece'], prompt: 'a brass pocket watch on a chain, glass slightly cracked' },
  { id: 'old_letter', label: 'Old Letter', aliases: ['letter', 'envelope', 'note'], prompt: 'a folded handwritten letter, paper yellowed at the edges' },
  { id: 'revolver', label: 'Revolver', aliases: ['pistol', 'gun', 'handgun'], prompt: 'a worn six-shot revolver with a wooden grip' },
  { id: 'lantern', label: 'Lantern', aliases: ['oil lamp', 'storm lantern'], prompt: 'a battered metal storm lantern with a warm flame' },
  { id: 'smartphone', label: 'Smartphone', aliases: ['phone', 'mobile'], prompt: 'a smartphone with a cracked corner, screen glowing' },
  { id: 'briefcase', label: 'Briefcase', aliases: ['case', 'attache'], prompt: 'a leather briefcase with brass clasps, scuffed corners' },
  { id: 'map_scroll', label: 'Map', aliases: ['treasure map', 'chart', 'scroll'], prompt: 'a hand-drawn map on aged paper, creases and ink stains' },
  { id: 'teacup', label: 'Teacup', aliases: ['cup', 'tea', 'mug'], prompt: 'a china teacup with a thin gold rim, steam rising' },
  { id: 'camera_vintage', label: 'Vintage Camera', aliases: ['film camera', 'photo camera'], prompt: 'a vintage 35mm film camera with a leather strap' },
  { id: 'key_ring', label: 'Key', aliases: ['keys', 'old key', 'skeleton key'], prompt: 'an old iron key on a loop of string' },
  { id: 'photograph', label: 'Photograph', aliases: ['photo', 'picture frame', 'portrait'], prompt: 'a small framed photograph, glass reflecting the room' },
  { id: 'sword', label: 'Sword', aliases: ['blade', 'sabre', 'katana'], prompt: 'a long sword with a plain hilt and a nicked edge' },
  { id: 'book_ledger', label: 'Ledger Book', aliases: ['book', 'diary', 'journal'], prompt: 'a thick ledger book with a cloth spine and loose pages' },
  { id: 'radio', label: 'Radio', aliases: ['transistor', 'walkie talkie'], prompt: 'a portable radio with a telescopic antenna and a glowing dial' },
];

export const SOUND_PRESETS: Phrase[] = [
  { id: 'room_tone_quiet', label: 'Quiet Room Tone', aliases: ['silence', 'quiet room', 'hush'], prompt: 'quiet room tone, a faint hum, distant muffled traffic' },
  { id: 'city_traffic', label: 'City Traffic', aliases: ['street', 'urban ambience', 'busy road'], prompt: 'steady city traffic, horns, passing footsteps and distant voices' },
  { id: 'rain_window', label: 'Rain on a Window', aliases: ['rain', 'drizzle sound', 'storm'], prompt: 'rain tapping on glass, a low rumble of thunder far away' },
  { id: 'forest_birds', label: 'Forest Birds', aliases: ['nature', 'woods', 'birdsong'], prompt: 'birdsong and rustling leaves, a light breeze in the trees' },
  { id: 'crowd_murmur', label: 'Crowd Murmur', aliases: ['restaurant', 'party', 'walla'], prompt: 'a low murmur of a crowd, clinking glasses, occasional laughter' },
  { id: 'heartbeat_tension', label: 'Heartbeat Tension', aliases: ['suspense', 'thriller pulse', 'tension drone'], prompt: 'a slow heartbeat under a low rising drone, sparse high strings' },
  { id: 'footsteps_hall', label: 'Footsteps in a Hall', aliases: ['footsteps', 'echo steps', 'corridor'], prompt: 'slow footsteps echoing in a long stone corridor' },
  { id: 'machinery_hum', label: 'Machinery Hum', aliases: ['factory', 'engine room', 'industrial'], prompt: 'a steady industrial hum, rhythmic mechanical clanks' },
  { id: 'ocean_waves', label: 'Ocean Waves', aliases: ['sea', 'beach', 'surf'], prompt: 'waves rolling onto a shore, seagulls far off' },
  { id: 'wind_open', label: 'Open Wind', aliases: ['wind', 'desert wind', 'plains'], prompt: 'wind across an open space, a low whistle, fabric flapping' },
  { id: 'score_warm_piano', label: 'Warm Piano Score', aliases: ['piano', 'tender music', 'sentimental'], prompt: 'a soft solo piano with a warm string pad, slow and tender' },
  { id: 'score_epic_orchestra', label: 'Epic Orchestral Score', aliases: ['epic', 'orchestra', 'heroic'], prompt: 'a swelling orchestral score, brass and timpani building to a peak' },
  { id: 'score_minimal_synth', label: 'Minimal Synth Score', aliases: ['synth', 'electronic', 'ambient pulse'], prompt: 'a minimal synth pulse with slow evolving pads' },
  { id: 'silence_sudden', label: 'Sudden Silence', aliases: ['cut to silence', 'dead air'], prompt: 'all sound drops out at once, leaving only a faint ringing' },
];

/** Editing moves. `rule` says when to use it; `transition` is the editor's own transition id when one exists. */
export const CUT_MOVES: CutMove[] = [
  { id: 'hard_cut', label: 'Hard Cut', aliases: ['cut', 'straight cut'], prompt: 'a straight cut', rule: 'The default. Cut on action or on a look, and change the size or the angle by enough that the cut is not noticed.' },
  { id: 'match_cut', label: 'Match Cut', aliases: ['graphic match', 'shape match'], prompt: 'a match cut on shape, position or movement', rule: 'Needs the two shots to share a shape, a position in the frame or a movement; without that it just looks like a jump.' },
  { id: 'jump_cut', label: 'Jump Cut', aliases: ['jumpcut'], prompt: 'a jump cut in the same framing', rule: 'Two shots of the same subject in nearly the same framing. Deliberate for time passing or unease; otherwise change the size or the angle.' },
  { id: 'j_cut', label: 'J-Cut', aliases: ['j cut', 'audio leads'], prompt: 'the sound of the next shot starts before its picture', rule: 'The next shot\'s sound comes in over the end of this one. Good for a calm hand-over; needs an audio overlap, so it is set in the edit.' },
  { id: 'l_cut', label: 'L-Cut', aliases: ['l cut', 'audio trails'], prompt: 'the sound of this shot continues over the next picture', rule: 'The speaker is still heard while the picture moves to the listener. Keeps a conversation flowing; set in the edit.' },
  { id: 'cutaway', label: 'Cutaway', aliases: ['insert', 'cut away'], prompt: 'a cutaway to a related detail', rule: 'A short shot of something related (an object, a reaction) that covers a problem or adds information. Return to the main action after.' },
  { id: 'cross_cut', label: 'Cross-Cut', aliases: ['parallel editing', 'intercut'], prompt: 'cross-cutting between two places at the same time', rule: 'Alternates two actions that happen at once. Needs at least two cuts each way to read, and a reason to be compared.' },
  { id: 'smash_cut', label: 'Smash Cut', aliases: ['smash'], prompt: 'a sudden cut to a sharply different mood or volume', rule: 'A shock: calm to loud, quiet to chaos. Use rarely; it loses force when repeated.' },
  { id: 'montage', label: 'Montage', aliases: ['sequence', 'time passing'], prompt: 'a montage of short shots', rule: 'Short shots over music to show time or progress. Keep each shot readable and the logic (time, place or theme) clear.' },
  { id: 'dissolve', label: 'Dissolve', aliases: ['cross fade', 'crossfade', 'mix'], prompt: 'a slow dissolve', rule: 'Suggests time passing or a thought. Slow dissolves in a fast scene feel out of place.', transition: 'CROSS_FADE' },
  { id: 'fade_black', label: 'Fade to Black', aliases: ['fade out', 'dip to black'], prompt: 'a fade to black', rule: 'An ending: of a scene, a chapter or the film. Using it every scene turns every scene into an ending.', transition: 'FADE_TO_BLACK' },
  { id: 'whip_pan', label: 'Whip Pan Transition', aliases: ['whip', 'swish pan'], prompt: 'a whip pan hiding the cut', rule: 'The fast pan hides the cut. Works for energy and for jumps in place; end the pan in the direction the next shot starts.', transition: 'WHIP_PAN' },
];
