import React from 'react';
import { BIBLE_RULE_SECTIONS, ruleText, splitBibleRules, withGeneralRules, withSectionRules, type BiblePart } from '../../scriptgen/nicheRules.ts';
import { LinesBox } from './ui';

const PART_NAME: Record<BiblePart, string> = {
  world: 'the world and direction',
  places: 'the places',
  characters: 'the characters',
  props: 'the props',
};

/**
 * A niche's bible rules, one box per section of the production bible (mockup 10a). The niche keeps them as one list of lines, each
 * starting with its section ("§4 Universe: ..."); the bible step tells each AI part only the rules about its own sections.
 */
export const BibleRulesBox: React.FC<{ value: string[]; onChange: (next: string[]) => void }> = ({ value, onChange }) => {
  const groups = splitBibleRules(value);
  return (
    <div className="sg-rules" role="group" aria-label="Bible rules">
      <h3>Bible rules, by section of the bible</h3>
      <p className="sg-hint">One rule per line. Each box is sent to the AI that writes that part of the bible; the box at the end is sent to every part. A rule for two sections (&ldquo;§7 Characters and §8 Props: ...&rdquo;) sits under the lower one and is sent to both.</p>
      {BIBLE_RULE_SECTIONS.map((section) => (
        <LinesBox
          key={section.number}
          label={`§${section.number} ${section.label}`}
          hint={`Sent when ${PART_NAME[section.part]} is written.`}
          value={groups.bySection[section.number].map((line) => ruleText(line, section.number))}
          rows={2}
          addLabel="Add a rule"
          onChange={(next) => onChange(withSectionRules(value, section.number, next))}
        />
      ))}
      <LinesBox
        label="Every part of the bible"
        hint="Rules that are not about one section. Sent when any part is written."
        value={groups.general}
        rows={2}
        addLabel="Add a rule"
        onChange={(next) => onChange(withGeneralRules(value, next))}
      />
    </div>
  );
};

export default BibleRulesBox;
