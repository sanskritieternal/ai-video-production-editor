import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { GUIDE_CHANGELOG } from '../data/guideRegistry';
import { CHANGE_KINDS, filterChangelog, type ChangeKind } from '../services/changelogView';
import { APP_VERSION } from '../config/appVersion';

const PAGE = 15;

/** Every release of the app, read from CHANGELOG.md at build time, so it cannot drift from the notes. */
const ChangelogWorkspace: React.FC = () => {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<ChangeKind | 'All'>('All');
  const [shown, setShown] = useState(PAGE);
  const entries = useMemo(() => filterChangelog(GUIDE_CHANGELOG, query, kind), [query, kind]);

  return (
    <div className="app-page-scroll">
      <section className="app-page">
        <header className="app-page__head">
          <div>
            <h2>Changelog</h2>
            <p className="app-page__note">
              Version history of the app. You are on version {APP_VERSION}. {GUIDE_CHANGELOG.length} releases recorded.
            </p>
          </div>
          <input
            className="app-page__search"
            type="search"
            placeholder="Search releases (for example voice, export, 3.2.1)"
            aria-label="Search the changelog"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }}
          />
        </header>
        <div className="app-filter-row" role="group" aria-label="Kind of change">
          {(['All', ...CHANGE_KINDS] as const).map((option) => (
            <button
              key={option}
              type="button"
              className={`app-filter${kind === option ? ' is-active' : ''}`}
              aria-pressed={kind === option}
              onClick={() => { setKind(option); setShown(PAGE); }}
            >
              {option}
            </button>
          ))}
        </div>
        {entries.length === 0 && <p className="app-page__note">No release matches. Try fewer words.</p>}
        {entries.slice(0, shown).map((entry) => (
          <article key={entry.version} className="app-card p-4 guide-doc">
            <h3>
              {entry.version} <span className="app-page__note">{entry.date}</span>
              {entry.version === APP_VERSION && <span className="guide-badge">This version</span>}
            </h3>
            {entry.groups.map((group, index) => (
              <div key={`${group.heading}-${index}`}>
                <h4>{group.heading}</h4>
                <ul>
                  {group.items.map((item, i) => (
                    <li key={i}><ReactMarkdown components={{ p: ({ children }) => <>{children}</> }}>{item}</ReactMarkdown></li>
                  ))}
                </ul>
              </div>
            ))}
          </article>
        ))}
        {shown < entries.length && (
          <button type="button" className="app-button app-secondary self-start" onClick={() => setShown(shown + PAGE)}>
            Show older releases ({entries.length - shown} more)
          </button>
        )}
      </section>
    </div>
  );
};

export default ChangelogWorkspace;
