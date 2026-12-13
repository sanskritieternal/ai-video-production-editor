import React, { useEffect, useState } from 'react';
import type { Theme } from '../types';
import { CLASSIC_DESIGN_STYLE, DEFAULT_DESIGN_STYLE, DESIGN_STYLES, type DesignStyleId } from '../config/designStyles';
import { ActionBar } from '../components/calm/CalmParts';
import { applyDesignStyle, readDesignStyle, saveDesignStyle } from '../services/designStyle';

interface DesignSystemWorkspaceProps {
  theme: Theme;
  onSelectTheme: (theme: Theme) => void;
}

const COLOURS: Array<{ token: string; use: string }> = [
  { token: '--app-bg', use: 'Page background' },
  { token: '--app-panel', use: 'Toolbar, sidebar, panels' },
  { token: '--app-card', use: 'Cards' },
  { token: '--app-inset', use: 'Fields and wells' },
  { token: '--app-border', use: 'Borders' },
  { token: '--app-text', use: 'Main text' },
  { token: '--app-muted', use: 'Secondary text' },
  { token: '--app-accent', use: 'Selection, links, icons' },
  { token: '--app-action-bg', use: 'Primary button fill (white text)' },
  { token: '--app-success', use: 'Done, connected' },
  { token: '--app-warm', use: 'Warning, costs credits' },
  { token: '--app-danger', use: 'Delete, failed' },
];

const STYLE_CHOICES: Array<{ id: DesignStyleId; name: string; summary: string }> = [
  ...DESIGN_STYLES.map(({ id, name, summary }) => ({ id, name: id === DEFAULT_DESIGN_STYLE ? `${name} (default)` : name, summary })),
  { id: CLASSIC_DESIGN_STYLE, name: 'Classic', summary: 'The look from before Vivid, with the list sidebar.' },
];

const TYPE = ['--fs-2xs', '--fs-xs', '--fs-sm', '--fs-md', '--fs-lg', '--fs-xl', '--fs-2xl'];
const SPACE = ['--space-1', '--space-2', '--space-3', '--space-4', '--space-6'];
const RADII = ['--radius-sm', '--radius-md', '--radius-lg'];

const BUTTONS: Array<{ className: string; label: string; rule: string }> = [
  { className: 'app-button app-primary', label: 'Primary', rule: 'The one main action of a view. At most one per panel.' },
  { className: 'app-button app-secondary', label: 'Secondary', rule: 'Every other action.' },
  { className: 'app-button app-quiet', label: 'Quiet', rule: 'Low-weight actions inside rows and toolbars.' },
  { className: 'app-button app-danger', label: 'Delete', rule: 'Removes or overwrites work. Ask first.' },
];

const RULES: Array<{ title: string; text: string }> = [
  { title: 'Colour', text: 'Use a token (CSS variable or the matching Tailwind name such as bg-card, text-fg, border-line). Do not type a hex colour into a component.' },
  { title: 'Buttons', text: 'Start from app-button and add one variant. White text sits only on the action, success, warning and danger fills.' },
  { title: 'Scrolling', text: 'The app frame never scrolls. A document-like page is wrapped in app-page-scroll; a tool page gives each panel its own scroll box.' },
  { title: 'Both themes', text: 'Every change is looked at in dark and in light before it is called done.' },
];

/** Reads the live value of each token, so this page always shows what the app really uses. */
const useTokens = (names: string[], theme: Theme, style: DesignStyleId) => {
  const [values, setValues] = useState<Record<string, string>>({});
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const style = getComputedStyle(document.body);
      setValues(Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()])));
    });
    return () => cancelAnimationFrame(frame);
    // The name list is constant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, style]);
  return values;
};

const ALL_TOKENS = [...COLOURS.map((c) => c.token), ...TYPE, ...SPACE, ...RADII];

const Section: React.FC<{ title: string; note?: string; children: React.ReactNode }> = ({ title, note, children }) => (
  <section className="app-card p-4 ds-section">
    <h3 className="app-page__subtitle">{title}</h3>
    {note && <p className="app-page__note">{note}</p>}
    {children}
  </section>
);

const DesignSystemWorkspace: React.FC<DesignSystemWorkspaceProps> = ({ theme, onSelectTheme }) => {
  const [style, setStyle] = useState<DesignStyleId>(readDesignStyle);
  const values = useTokens(ALL_TOKENS, theme, style);
  const pickStyle = (id: DesignStyleId) => { saveDesignStyle(id); applyDesignStyle(id); setStyle(id); };
  return (
    <div className="app-page-scroll">
      <div className="app-page">
        <ActionBar title="Design system" hint="The colours, type and controls the app is built from. Values are read from the running app, so they match this version.">
          <div className="app-filter-row" role="group" aria-label="Theme">
            {(['dark', 'light'] as const).map((option) => (
              <button key={option} type="button" className={`app-filter${theme === option ? ' is-active' : ''}`} aria-pressed={theme === option} onClick={() => onSelectTheme(option)}>
                {option === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
        </ActionBar>

        <Section title="Style" note="Try a style on the whole app. It is saved on this computer; the style marked default is the look the app ships with. Calm single sidebar is the new look (plan 96): one sidebar for the whole app. The big editing pages follow every style through their own colour variables.">
          <div className="ds-styles">
            {STYLE_CHOICES.map((choice) => (
              <button key={choice.id} type="button" className={`ds-style${style === choice.id ? ' is-active' : ''}`} aria-pressed={style === choice.id} onClick={() => pickStyle(choice.id)}>
                <strong>{choice.name}</strong>
                <span className="app-page__note">{choice.summary}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Rules">
          <ul className="ds-rules">
            {RULES.map((rule) => <li key={rule.title}><strong>{rule.title}.</strong> {rule.text}</li>)}
          </ul>
        </Section>

        <Section title="Colour">
          <div className="ds-swatches">
            {COLOURS.map((colour) => (
              <div key={colour.token} className="ds-swatch">
                <span className="ds-swatch__chip" style={{ background: `var(${colour.token})` }} />
                <code>{colour.token}</code>
                <span className="app-page__note">{colour.use}</span>
                <span className="app-page__note">{values[colour.token]}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <div className="ds-rows">
            {BUTTONS.map((button) => (
              <div key={button.label} className="ds-row">
                <button type="button" className={button.className}>{button.label}</button>
                <button type="button" className={button.className} disabled>{button.label}, off</button>
                <span className="app-page__note"><code>{button.className}</code> {button.rule}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Fields and chips">
          <div className="ds-row">
            <input className="app-input" placeholder="Text field" aria-label="Sample text field" />
            <select className="app-input" aria-label="Sample list"><option>List</option></select>
          </div>
          <textarea className="app-input w-full" rows={2} placeholder="Longer text" aria-label="Sample longer text" />
          <div className="pk-chips">
            <span className="pk-chip">plain</span>
            <span className="pk-chip pk-chip--accent">accent</span>
            <span className="pk-chip pk-chip--ok">done</span>
            <span className="pk-chip pk-chip--warn">warning</span>
            <span className="pk-chip pk-chip--danger">failed</span>
          </div>
        </Section>

        <Section title="Type" note="Rem-based scale. Use these in place of px sizes.">
          {TYPE.map((token) => (
            <p key={token} className="ds-type" style={{ fontSize: `var(${token})` }}>The quick brown fox <code>{token} {values[token]}</code></p>
          ))}
        </Section>

        <Section title="Spacing and corners">
          <div className="ds-row">
            {SPACE.map((token) => (
              <div key={token} className="ds-measure"><span style={{ width: `var(${token})` }} /><code>{token}</code></div>
            ))}
          </div>
          <div className="ds-row">
            {RADII.map((token) => (
              <div key={token} className="ds-corner" style={{ borderRadius: `var(${token})` }}><code>{token}</code></div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
};

export default DesignSystemWorkspace;
