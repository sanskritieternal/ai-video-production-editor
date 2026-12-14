import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { filterPalette, type PaletteEntry } from '../config/commandPalette';
import { SearchIcon } from './icons';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface CommandPaletteProps {
  entries: PaletteEntry[];
  onChoose: (entry: PaletteEntry) => void;
  onClose: () => void;
}

/** The Ctrl K box: type to find a page or action, arrow keys to move, Enter to open, Esc to close. */
const CommandPalette: React.FC<CommandPaletteProps> = ({ entries, onChoose, onClose }) => {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef);
  const shown = useMemo(() => filterPalette(entries, query), [entries, query]);
  const current = Math.min(index, Math.max(0, shown.length - 1));

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { list.current?.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' }); }, [current, shown]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setIndex(shown.length ? (current + 1) % shown.length : 0); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setIndex(shown.length ? (current - 1 + shown.length) % shown.length : 0); }
    else if (event.key === 'Enter') { event.preventDefault(); const entry = shown[current]; if (entry) onChoose(entry); }
  };

  return createPortal(
    <div className="cmdk-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} className="cmdk" role="dialog" aria-modal="true" aria-label="Find a page or tool" onKeyDown={onKeyDown}>
        <div className="cmdk__field">
          <SearchIcon className="w-4 h-4" />
          <input
            ref={input}
            className="cmdk__input"
            type="text"
            placeholder="Find a page or tool…"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setIndex(0); }}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-list"
            aria-activedescendant={shown[current] ? `cmdk-opt-${current}` : undefined}
          />
          <kbd className="cmdk__kbd">Esc</kbd>
        </div>
        <ul id="cmdk-list" ref={list} className="cmdk__list" role="listbox">
          {shown.map((entry, position) => (
            <li
              key={entry.id}
              id={`cmdk-opt-${position}`}
              role="option"
              aria-selected={position === current}
              className={`cmdk__row${position === current ? ' is-current' : ''}`}
              onMouseMove={() => setIndex(position)}
              onClick={() => onChoose(entry)}
            >
              <span className="cmdk__label">{entry.label}</span>
              <span className="cmdk__desc">{entry.description}</span>
              <span className="cmdk__group">{entry.group}</span>
            </li>
          ))}
          {shown.length === 0 && <li className="cmdk__empty">Nothing matches "{query}".</li>}
        </ul>
        <div className="cmdk__foot"><span>Up and Down to move</span><span>Enter to open</span></div>
      </div>
    </div>,
    document.body,
  );
};

export default CommandPalette;
