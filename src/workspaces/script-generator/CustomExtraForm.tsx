import React, { useMemo } from 'react';
import { choicesOf, customOf, customToText, formSections, limitText, optionCount, withCustom, type FormSection } from '../../scriptgen/extraBuilder.ts';
import { chapterLines } from '../../scriptgen/extras.ts';
import { extraFileName } from '../../scriptgen/extraIds.ts';
import type { CustomExtra, ExtraDefinition, Run } from '../../scriptgen/types.ts';
import { downloadText } from './ui';

type Props = {
  run: Run;
  definition: ExtraDefinition;
  locked: boolean;
  busy: boolean;
  aiDisabled: boolean;
  aiTitle: string;
  onDraft: () => void;
  commit: (next: Run, immediate?: boolean) => void;
  issues: Array<{ level: 'error' | 'warning'; text: string }>;
};

const characters = (text: string): number => Array.from(text).length;

/**
 * Step 6 for an extra made in the Library's builder (APP-247): the form is built from the extra's sections, one field for each kind. What is written is
 * kept in the run by the name of the section; the check of the extra and its file (Extras/<Name>.md) are shown under it.
 */
export const CustomExtraForm: React.FC<Props> = ({ run, definition, locked, busy, aiDisabled, aiTitle, onDraft, commit, issues }) => {
  const custom = customOf(run, definition.id);
  const sections = formSections(definition);
  const file = extraFileName(definition);
  const text = useMemo(() => customToText(run, definition), [run, definition]);
  const chapters = useMemo(() => chapterLines(run), [run]);
  const errors = issues.filter((issue) => issue.level === 'error');
  const warnings = issues.filter((issue) => issue.level === 'warning');

  const write = (next: CustomExtra) => commit(withCustom(run, definition.id, next));
  const setLines = (section: FormSection, lines: string[]) => write({ ...custom, values: { ...custom.values, [section.name]: lines } });
  const setPick = (section: FormSection, pick: number) => write({ ...custom, picks: { ...custom.picks, [section.name]: pick } });

  const field = (section: FormSection): React.ReactNode => {
    const lines = custom.values[section.name] ?? [];
    const label = `${section.name}${section.optional ? ' (optional)' : ''}`;
    const hint = <span className="sg-hint">{limitText(section)}{section.rules.trim() ? ` — ${section.rules.trim().split('\n')[0]}` : ''}</span>;
    if (section.kind === 'text') {
      const value = lines[0] ?? '';
      return (
        <label className="sg-field sg-field--wide"><span className="sg-field__label">{label}</span>
          <textarea className="sg-input sg-textarea" rows={3} aria-label={section.name} disabled={locked} value={value} onChange={(event) => setLines(section, [event.target.value])} />
          {hint}{section.max ? <span className="sg-hint">{characters(value.trim())} / {section.max}</span> : null}</label>
      );
    }
    if (section.kind === 'list') {
      return (
        <label className="sg-field sg-field--wide"><span className="sg-field__label">{label}</span>
          <textarea className="sg-input sg-textarea" rows={4} aria-label={section.name} disabled={locked} value={lines.join('\n')} onChange={(event) => setLines(section, event.target.value.split('\n'))} />
          {hint}<span className="sg-hint">{lines.filter((line) => line.trim()).length}{section.count ? ` / ${section.count}` : ''} lines</span></label>
      );
    }
    if (section.kind === 'options') {
      const wanted = optionCount(section);
      const options = Array.from({ length: wanted }, (_, index) => lines[index] ?? '');
      return (
        <fieldset className="sg-field sg-field--wide"><legend className="sg-field__label">{label}</legend>
          {options.map((option, index) => (
            <div key={index} className="sg-line">
              <label className="sg-chip"><input type="radio" name={`${definition.id}-${section.name}`} aria-label={`Pick ${section.name} option ${index + 1}`} disabled={locked} checked={custom.picks[section.name] === index + 1} onChange={() => setPick(section, index + 1)} /> {index + 1}</label>
              <input className="sg-input" aria-label={`${section.name} option ${index + 1}`} disabled={locked} value={option} onChange={(event) => setLines(section, options.map((entry, at) => (at === index ? event.target.value : entry)))} />
              {section.max ? <span className="sg-hint">{characters(option.trim())} / {section.max}</span> : null}
            </div>
          ))}
          {hint}
        </fieldset>
      );
    }
    if (section.kind === 'choice') {
      const value = lines[0] ?? '';
      const answers = choicesOf(section);
      return (
        <label className="sg-field"><span className="sg-field__label">{label}</span>
          <select className="sg-input" aria-label={section.name} disabled={locked} value={value} onChange={(event) => setLines(section, event.target.value ? [event.target.value] : [])}>
            <option value="">Choose…</option>
            {value && !answers.some((answer) => answer.toLowerCase() === value.toLowerCase()) && <option value={value}>{value} (not allowed)</option>}
            {answers.map((answer) => <option key={answer} value={answer}>{answer}</option>)}
          </select>{hint}</label>
      );
    }
    return (
      <div className="sg-field sg-field--wide"><span className="sg-field__label">{section.name}</span>
        <pre className="sg-pre" aria-label={`${section.name} (worked out from the shots)`}>{chapters.length ? chapters.map((chapter) => `${chapter.time} ${chapter.title}`).join('\n') : 'The film has no chapters yet.'}</pre>
        {hint}</div>
    );
  };

  return (
    <section className="sg-card" aria-label={definition.name} data-extra={definition.id}>
      <div className="sg-editor__head"><h3>{definition.name}</h3>
        <div className="sg-actions">
          <button type="button" className="app-button app-secondary" disabled={aiDisabled || locked || busy} title={aiTitle} onClick={onDraft}>{busy ? 'Asking…' : `Draft ${definition.name} with AI`}</button>
        </div>
      </div>
      {definition.purpose.trim() && <p className="sg-hint">{definition.purpose.trim()}</p>}
      {sections.map((section) => <React.Fragment key={section.name}>{field(section)}</React.Fragment>)}
      {errors.length === 0 ? <p className="sg-hint">No errors.</p> : <ul className="sg-warnings sg-errors" aria-label={`Errors of ${definition.name}`}>{errors.slice(0, 30).map((issue, index) => <li key={index}>{issue.text}</li>)}</ul>}
      {warnings.length > 0 && <ul className="sg-warnings" aria-label={`Warnings of ${definition.name}`}>{warnings.slice(0, 20).map((issue, index) => <li key={index}>{issue.text}</li>)}</ul>}
      <details>
        <summary>{file}</summary>
        <div className="sg-actions">
          <button type="button" className="app-button app-secondary" onClick={() => downloadText(file.replace(/^Extras\//, ''), text)}>Download</button>
        </div>
        <pre className="sg-pre" aria-label={`${file} text`}>{text.slice(0, 5000)}</pre>
      </details>
    </section>
  );
};

export default CustomExtraForm;
