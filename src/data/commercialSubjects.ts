/**
 * Commercial subject (APP-191): an optional choice under the Commercial production format. Each subject adds one
 * short camera guide line to the Director's rules. The lines come from the camera grammar, the main principle and the
 * "avoid" list of the matching genre file in the genre cinematography library (product, fashion, food, sports,
 * automotive, real estate), cut to one sentence and written with the ids and words this editor knows.
 * Nothing changes for any other format, and "None" (the default) leaves Commercial as it was.
 */
export type CommercialSubjectId = 'product' | 'fashion' | 'food' | 'sports' | 'automotive' | 'real-estate';

export type CommercialSubject = {
  id: CommercialSubjectId;
  label: string;
  /** One short sentence for the picker. */
  hint: string;
  /** The line added to the Director's rules for this subject. */
  rule: string;
};

export const COMMERCIAL_SUBJECTS: CommercialSubject[] = [
  {
    id: 'product',
    label: 'Product',
    hint: 'Hero shots and macro detail of an object.',
    rule: 'Product film: clean surfaces, readable features and deliberate hero framing; use slow orbits and macro slides to show form and finish. Never change the logo, invent features or bend the product\'s shape.',
  },
  {
    id: 'fashion',
    label: 'Fashion and beauty',
    hint: 'Garments, models, skin and fabric.',
    rule: 'Fashion and beauty film: controlled glides and elegant body framing; keep the garment\'s silhouette and colour exactly as designed and the skin texture natural (no over-smoothing). Macro on fabric and weave, full-length shots for the silhouette in motion.',
  },
  {
    id: 'food',
    label: 'Food and drink',
    hint: 'Cooking, plating and pouring.',
    rule: 'Food film: tactile macro detail, readable preparation steps and appetising natural light; show realistic cooking steps only (no ingredient that changes by magic) and safe food handling. Wide to place the kitchen, macro to show freshness.',
  },
  {
    id: 'sports',
    label: 'Sports and fitness',
    hint: 'Athletes, movement and effort.',
    rule: 'Sports film: track the athlete with clear action and consistent screen direction; keep body mechanics real (no impossible limbs) and use slow motion only where the script asks for it. A wide opening to place the competitors, close shots for effort and focus.',
  },
  {
    id: 'automotive',
    label: 'Automotive',
    hint: 'Cars, bikes and racing.',
    rule: 'Automotive film: show the vehicle\'s true shape with low three-quarter hero shots and motivated tracking; keep the road geography and the direction of travel clear, wheels turning correctly, and never present an unsafe camera position as real.',
  },
  {
    id: 'real-estate',
    label: 'Real estate and interiors',
    hint: 'Properties, rooms and architecture.',
    rule: 'Property film: accurate room sizes and straight verticals; slow, steady moves that walk the viewer through the space on wide lenses (20 to 28 mm). Geometry before drama: no warped walls or rooms that do not connect.',
  },
];

export const getCommercialSubject = (id: string | undefined | null): CommercialSubject | undefined => COMMERCIAL_SUBJECTS.find((subject) => subject.id === id);

/** The Director's rules for a format: its own lines, plus the subject's line when the format is Commercial and a subject is chosen. */
export const directorRulesFor = (formatRules: Record<string, string[]>, format: string | undefined | null, subjectId?: string | null): string[] => {
  const base = formatRules[format || ''] || [];
  if (format !== 'commercial') return base;
  const subject = getCommercialSubject(subjectId);
  return subject ? [...base, subject.rule] : base;
};
