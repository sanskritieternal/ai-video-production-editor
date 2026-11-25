import React, { useMemo, useState } from 'react';
import {
  WORLD_CHIP_ROWS,
  addCustomChip,
  hasChip,
  removeCustomChip,
  renameCustomChip,
  searchChips,
  selectedFirst,
  splitChipText,
  unsavedChips,
  type WorldChipRowId,
} from '../data/worldChipLists';
import { EditIcon, XIcon } from './icons';

type Props = {
  row: WorldChipRowId;
  /** The saved text of the row: chips are comma-separated words in it. */
  value: string;
  onToggle: (chip: string) => void;
  /** Chips the user saved for this row (kept for the whole app). */
  custom: string[];
  onCustomChange: (next: string[]) => void;
};

const POPULAR_TAB = '__popular';
const MINE_TAB = '__mine';

/**
 * Suggestion chips for one World > Universe row: tabs by group, a search box, a count of what is picked,
 * and a "Mine" tab where typed words become chips of the user's own. Picking only edits the row's text.
 */
const NO_CHIPS: string[] = [];

export const WorldChipPicker: React.FC<Props> = ({ row: rowId, value, onToggle, custom = NO_CHIPS, onCustomChange }) => {
  const row = WORLD_CHIP_ROWS[rowId];
  const hasPopular = row.popular.length > 0;
  const [tab, setTab] = useState<string>(hasPopular ? POPULAR_TAB : row.groups[0].id);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<{ name: string; text: string } | null>(null);

  const selectedCount = splitChipText(value).length;
  const searching = query.trim().length > 0;
  const unsaved = useMemo(() => unsavedChips(row, custom, value), [row, custom, value]);

  const visible = useMemo(() => {
    if (searching) return searchChips(row, custom, query);
    if (tab === MINE_TAB) return custom;
    if (tab === POPULAR_TAB) return row.popular;
    return row.groups.find((entry) => entry.id === tab)?.items || [];
  }, [searching, row, custom, query, tab]);
  const ordered = useMemo(() => selectedFirst(visible, value), [visible, value]);

  const addDraft = () => {
    const result = addCustomChip(row, custom, draft);
    if (!result.ok) { setNotice(result.reason === 'duplicate' ? 'That chip already exists.' : 'Type a word or phrase first.'); return; }
    onCustomChange(result.list);
    setDraft('');
    setNotice('');
  };
  const saveTyped = () => {
    let list = custom;
    for (const item of unsaved) {
      const result = addCustomChip(row, list, item);
      if (result.ok) list = result.list;
    }
    if (list !== custom) onCustomChange(list);
    setNotice('');
  };
  const commitRename = () => {
    if (!editing) return;
    const result = renameCustomChip(row, custom, editing.name, editing.text);
    if (!result.ok) { setNotice(result.reason === 'duplicate' ? 'That chip already exists.' : 'A chip needs a name.'); return; }
    onCustomChange(result.list);
    setEditing(null);
    setNotice('');
  };

  const showTab = (id: string) => { setTab(id); setQuery(''); setNotice(''); setEditing(null); };
  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <div className="wb-picker" onClick={stop}>
      <div className="wb-picker__bar">
        <input
          type="search"
          className="wb-picker__search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={`Search ${row.plural}`}
          aria-label={`Search ${row.plural}`}
        />
        <span className="wb-picker__count" aria-live="polite">{selectedCount} selected</span>
      </div>
      <div className={`wb-picker__tabs ${searching ? 'wb-picker__tabs--dim' : ''}`} role="tablist" aria-label={`${row.plural} groups`}>
        {hasPopular && (
          <button type="button" role="tab" aria-selected={tab === POPULAR_TAB} className={`wb-picker__tab ${tab === POPULAR_TAB ? 'wb-picker__tab--on' : ''}`} onClick={() => showTab(POPULAR_TAB)}>Popular</button>
        )}
        <button type="button" role="tab" aria-selected={tab === MINE_TAB} className={`wb-picker__tab ${tab === MINE_TAB ? 'wb-picker__tab--on' : ''}`} onClick={() => showTab(MINE_TAB)}>
          {`My ${row.plural}`}{custom.length > 0 && <small>{custom.length}</small>}
        </button>
        {(row.groups.length > 1 || !hasPopular) && row.groups.map((entry) => (
          <button key={entry.id} type="button" role="tab" aria-selected={tab === entry.id} className={`wb-picker__tab ${tab === entry.id ? 'wb-picker__tab--on' : ''}`} onClick={() => showTab(entry.id)}>{entry.label}</button>
        ))}
      </div>

      {!searching && tab === MINE_TAB && (
        <div className="wb-picker__add">
          <input
            className="wb-picker__search"
            value={draft}
            onChange={(event) => { setDraft(event.target.value); setNotice(''); }}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addDraft(); } }}
            placeholder={`Add your own (${row.plural})`}
            aria-label={`Add your own ${row.plural}`}
            maxLength={60}
          />
          <button type="button" className="wb-btn" onClick={addDraft}>Add</button>
          {unsaved.length > 0 && (
            <button type="button" className="wb-btn wb-btn--quiet" onClick={saveTyped} title={unsaved.join(', ')}>
              {`Save typed (${unsaved.length})`}
            </button>
          )}
        </div>
      )}
      {notice && <p className="wb-picker__notice" role="status">{notice}</p>}
      {searching && <p className="wb-picker__note">{ordered.length === 0 ? `No ${row.plural} match "${query.trim()}".` : `${ordered.length} match${ordered.length === 1 ? '' : 'es'}`}</p>}
      {!searching && tab === MINE_TAB && custom.length === 0 && <p className="wb-picker__note">{`Words you add here become chips you can reuse in every project.`}</p>}

      <div className="wb-chips">
        {ordered.map((chip) => {
          const isCustom = custom.some((item) => item.toLowerCase() === chip.toLowerCase());
          if (editing && editing.name.toLowerCase() === chip.toLowerCase()) {
            return (
              <span key={chip} className="wb-chip wb-chip--edit">
                <input
                  autoFocus
                  value={editing.text}
                  onChange={(event) => setEditing({ name: editing.name, text: event.target.value })}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); commitRename(); } else if (event.key === 'Escape') setEditing(null); }}
                  onBlur={commitRename}
                  aria-label={`Rename ${chip}`}
                  maxLength={60}
                />
              </span>
            );
          }
          return (
            <span key={chip} className={`wb-chip-wrap ${isCustom ? 'wb-chip-wrap--mine' : ''}`}>
              <button type="button" className={`wb-chip ${hasChip(value, chip) ? 'wb-chip--on' : ''}`} aria-pressed={hasChip(value, chip)} onClick={() => onToggle(chip)}>
                {chip}
              </button>
              {isCustom && !searching && tab === MINE_TAB && (
                <>
                  <button type="button" className="wb-chip-tool" title={`Rename ${chip}`} aria-label={`Rename ${chip}`} onClick={() => setEditing({ name: chip, text: chip })}><EditIcon className="w-3 h-3" /></button>
                  <button type="button" className="wb-chip-tool" title={`Delete ${chip}`} aria-label={`Delete ${chip}`} onClick={() => onCustomChange(removeCustomChip(custom, chip))}><XIcon className="w-3 h-3" /></button>
                </>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
};
