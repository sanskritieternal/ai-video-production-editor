import React, { useState } from 'react';
import { modelMatches } from './searchSelectModel';

type ModelLike = { id: string; label: string; provider?: string; goodFor?: string; badge?: string };

/**
 * The inside of a model dropdown of the pipeline pages: a search box on top and the list below it.
 * With 20 to 30 models and more, typing a few letters is quicker than scrolling. The page keeps its own look for each row.
 */
export function ModelDropdownBody<T extends ModelLike>({ options, render }: { options: T[]; render: (option: T) => React.ReactNode }): React.ReactElement {
  const [query, setQuery] = useState('');
  const shown = options.filter((option) => modelMatches(option, query));
  return (
    <>
      <div className="sticky top-0 z-10 bg-panel p-1.5 border-b border-line/80">
        <input
          type="text"
          className="app-input w-full text-xs"
          placeholder="Search models..."
          aria-label="Search models"
          value={query}
          autoFocus
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {shown.length === 0 && <div className="p-3 text-xs text-fg-muted">Nothing matches "{query}".</div>}
      {shown.map((option) => <React.Fragment key={option.id}>{render(option)}</React.Fragment>)}
    </>
  );
}
