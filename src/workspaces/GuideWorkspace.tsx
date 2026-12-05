import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { GUIDE_BUILT_IN, GUIDE_CHANGELOG, GUIDE_DOCS } from '../data/guideRegistry';
import { GUIDE_BUNDLE_URL } from '../config/guideSource';
import { guideFromBundle, isNewerGuide, parseGuideBundle, type GuideBundle } from '../services/guideBundle';
import { entriesSince, type ChangelogEntry, searchGuide, slugify, splitMarkdownBlocks, stripMarkdown, type GuideDoc, type GuideSection } from '../services/guideDocs';
import { GUIDE_DIAGRAMS } from '../components/GuideDiagrams';
import { guidePresetTables, presetTableMarkdown } from '../services/guidePresets';
import { WORKSPACE_NAV_GROUPS } from '../config/workspaceNav';

const LAST_SEEN_KEY = 'guide_last_seen_version_v1';

const readLastSeen = (): string | null => {
  try { return localStorage.getItem(LAST_SEEN_KEY); } catch { return null; }
};
const writeLastSeen = (version: string) => {
  try { localStorage.setItem(LAST_SEEN_KEY, version); } catch { /* private window: the badge just shows again */ }
};

const SECTIONS: Array<{ id: Exclude<GuideSection, 'pages'>; title: string; blurb: string }> = [
  { id: 'writers', title: 'Writing a package', blurb: 'For whoever writes the script, bible and shots: what to write and how the app reads it.' },
  { id: 'users', title: 'Using the app', blurb: 'For whoever runs the editor: how a package becomes pictures and clips.' },
  { id: 'tutorials', title: 'Tutorials', blurb: 'Step by step, with what you should see at the end.' },
];

/** The address of the published bundle. A browser-storage value overrides it so a test can point at a local file; empty means off. */
const guideBundleUrl = (): string => {
  try { return localStorage.getItem('guide_bundle_url_override') || GUIDE_BUNDLE_URL; } catch { return GUIDE_BUNDLE_URL; }
};

const copyText = async (text: string) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};

const CopyButton: React.FC<{ text: string; label?: string }> = ({ text, label = 'Copy' }) => {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="guide-copy"
      onClick={async () => { if (await copyText(text)) { setDone(true); window.setTimeout(() => setDone(false), 1400); } }}
    >
      {done ? 'Copied' : label}
    </button>
  );
};

const Inline: React.FC<{ text: string }> = ({ text }) => (
  <ReactMarkdown components={{ p: ({ children }) => <>{children}</> }}>{text}</ReactMarkdown>
);

const DocBody: React.FC<{ doc: GuideDoc }> = ({ doc }) => {
  const blocks = useMemo(() => splitMarkdownBlocks(doc.body), [doc.body]);
  const heading = (tag: 'h1' | 'h2' | 'h3' | 'h4') => ({ children }: { children?: React.ReactNode }) => {
    const text = React.Children.toArray(children).map((c) => (typeof c === 'string' ? c : '')).join('');
    return React.createElement(tag, { id: `${doc.id}--${slugify(text)}` }, children);
  };
  return (
    <div className="guide-doc">
      {blocks.map((block, i) => block.kind === 'diagram' ? (
        (() => { const Diagram = GUIDE_DIAGRAMS[block.name]; return Diagram ? <Diagram key={i} /> : null; })()
      ) : block.kind === 'table' ? (
        <div className="guide-table-wrap" key={i}>
          <table className="guide-table">
            <thead><tr>{block.header.map((h, k) => <th key={k}><Inline text={h} /></th>)}</tr></thead>
            <tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, k) => <td key={k}><Inline text={cell} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <ReactMarkdown key={i} components={{ h1: heading('h1'), h2: heading('h2'), h3: heading('h3'), h4: heading('h4') }}>{block.text}</ReactMarkdown>
      ))}
    </div>
  );
};

const PresetTables: React.FC = () => {
  const tables = useMemo(() => guidePresetTables(), []);
  return (
    <div className="guide-doc">
      <h2>Preset ids for shots</h2>
      <p className="guide-note">These lists are built from the app itself, so they are always the ids this version accepts. Copy a table into a prompt or a checklist.</p>
      {tables.map((t) => (
        <details key={t.field} className="guide-preset">
          <summary><strong>{t.title}</strong> <code>{t.field}</code> <span className="guide-note">{t.rows.length} ids</span></summary>
          <p className="guide-note">{t.note}</p>
          <div className="guide-table-wrap">
            <table className="guide-table">
              <thead><tr><th>Label in the app</th><th>Write this</th></tr></thead>
              <tbody>{t.rows.map((r) => <tr key={r.id}><td>{r.label}</td><td><code>{r.id}</code></td></tr>)}</tbody>
            </table>
          </div>
          <CopyButton text={presetTableMarkdown(t)} label="Copy table" />
        </details>
      ))}
    </div>
  );
};

const WhatsNew: React.FC<{ fresh: Set<string>; entries: ChangelogEntry[] }> = ({ fresh, entries }) => {
  const [shown, setShown] = useState(8);
  return (
    <div className="guide-doc">
      <h2>What is new</h2>
      <p className="guide-note">Taken from the release notes of this build. Newest first.</p>
      {entries.slice(0, shown).map((entry) => (
        <section key={entry.version} className="guide-release">
          <h3>
            {entry.version} <span className="guide-note">{entry.date}</span>
            {fresh.has(entry.version) && <span className="guide-badge">New since your last visit</span>}
          </h3>
          {entry.groups.map((g) => (
            <div key={g.heading}>
              <h4>{g.heading}</h4>
              <ul>{g.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}</ul>
            </div>
          ))}
        </section>
      ))}
      {shown < entries.length && <button type="button" className="guide-copy" onClick={() => setShown(shown + 8)}>Show older releases</button>}
    </div>
  );
};

type View = { kind: 'doc'; id: string } | { kind: 'presets' } | { kind: 'new' } | { kind: 'search' };

const GuideWorkspace: React.FC = () => {
  const [live, setLive] = useState<GuideBundle | null>(null);
  const [useLive, setUseLive] = useState(false);
  const [checkState, setCheckState] = useState<'off' | 'checking' | 'current' | 'offline'>(guideBundleUrl() ? 'checking' : 'off');
  const shownGuide = useMemo(() => (useLive && live ? guideFromBundle(live) : { docs: GUIDE_DOCS, changelog: GUIDE_CHANGELOG }), [useLive, live]);
  const docs = shownGuide.docs;
  const changelog = shownGuide.changelog;
  const latest = GUIDE_CHANGELOG[0]?.version ?? null;
  const [lastSeen] = useState<string | null>(readLastSeen);
  const fresh = useMemo(() => new Set(entriesSince(changelog, lastSeen).map((e) => e.version)), [changelog, lastSeen]);
  const [view, setView] = useState<View>(() => (GUIDE_DOCS[0] ? { kind: 'doc', id: GUIDE_DOCS[0].id } : { kind: 'new' }));
  const [query, setQuery] = useState('');
  const hits = useMemo(() => searchGuide(docs, query), [docs, query]);

  // Live check: one request when the page opens, only when a bundle address is set. Any failure leaves the built-in guide.
  useEffect(() => {
    const url = guideBundleUrl();
    if (!url) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    fetch(url, { signal: controller.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        const bundle = parseGuideBundle(json);
        if (bundle && isNewerGuide(bundle, GUIDE_BUILT_IN)) { setLive(bundle); setCheckState('current'); } else setCheckState('current');
      })
      .catch(() => setCheckState('offline'))
      .finally(() => window.clearTimeout(timer));
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);

  // The badge is shown for this visit; the next visit starts from the version that was current now.
  useEffect(() => { if (latest) writeLastSeen(latest); }, [latest]);

  const doc = view.kind === 'doc' ? docs.find((d) => d.id === view.id) : undefined;
  const open = (v: View) => { setView(v); setQuery(''); };
  const jump = (docId: string, heading: string) => {
    open({ kind: 'doc', id: docId });
    window.setTimeout(() => document.getElementById(`${docId}--${slugify(heading)}`)?.scrollIntoView({ block: 'start' }), 50);
  };

  return (
    <div className="app-page-scroll">
    <section className="guide-page">
      <header className="guide-head">
        <div>
          <h2>Guide</h2>
          <p className="guide-note">How a script package is written, how the app reads it, and what changed in this version.</p>
        </div>
        <input
          className="guide-search"
          type="search"
          placeholder="Search the guide (for example leaveOut, CARD, replaceShots)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search the guide"
        />
      </header>
      {live && (
        <div className="guide-update" role="status">
          {useLive
            ? <>Showing the guide published {live.generatedAt.slice(0, 10)} (version {live.version}). <button type="button" className="guide-copy" onClick={() => setUseLive(false)}>Show the guide built into this version</button></>
            : <>A newer guide was published {live.generatedAt.slice(0, 10)} (version {live.version}). <button type="button" className="guide-copy" onClick={() => setUseLive(true)}>Show the newer guide</button></>}
        </div>
      )}
      {checkState === 'offline' && <p className="guide-note">Could not reach the published guide. Showing the guide built into this version.</p>}
      <div className="guide-layout">
        <nav className="guide-nav" aria-label="Guide pages">
          {SECTIONS.map((s) => {
            const docs = shownGuide.docs.filter((d) => d.section === s.id);
            return (
              <div key={s.id} className="guide-nav__group">
                <h3>{s.title}</h3>
                <p className="guide-note">{s.blurb}</p>
                {docs.map((d) => (
                  <button key={d.id} type="button" className={`guide-nav__item${view.kind === 'doc' && view.id === d.id && !query ? ' is-active' : ''}`} onClick={() => open({ kind: 'doc', id: d.id })} title={d.summary}>{d.title}</button>
                ))}
                {s.id === 'writers' && (
                  <button type="button" className={`guide-nav__item${view.kind === 'presets' && !query ? ' is-active' : ''}`} onClick={() => open({ kind: 'presets' })}>Preset ids for shots</button>
                )}
                {docs.length === 0 && <p className="guide-note">Coming in the next update.</p>}
              </div>
            );
          })}
          {WORKSPACE_NAV_GROUPS.map((group) => {
            const pages = group.items.flatMap((item) => {
              const found = shownGuide.docs.find((d) => d.section === 'pages' && d.pages?.includes(item.id));
              return found ? [{ item, doc: found }] : [];
            });
            if (!pages.length) return null;
            return (
              <div key={group.id} className="guide-nav__group">
                <h3>Pages: {group.name}</h3>
                {pages.map(({ item, doc: page }) => (
                  <button key={item.id} type="button" className={`guide-nav__item${view.kind === 'doc' && view.id === page.id && !query ? ' is-active' : ''}`} onClick={() => open({ kind: 'doc', id: page.id })} title={page.summary}>{item.name}</button>
                ))}
              </div>
            );
          })}
          <div className="guide-nav__group">
            <h3>This version</h3>
            <button type="button" className={`guide-nav__item${view.kind === 'new' && !query ? ' is-active' : ''}`} onClick={() => open({ kind: 'new' })}>
              What is new {fresh.size > 0 && <span className="guide-badge">{fresh.size}</span>}
            </button>
          </div>
        </nav>
        <main className="guide-main">
          {query.trim() ? (
            <div className="guide-doc">
              <h2>Search: {query.trim()}</h2>
              {hits.length === 0 && <p className="guide-note">Nothing in the guide matches every word. Try fewer words.</p>}
              {hits.map((h, i) => (
                <button key={i} type="button" className="guide-hit" onClick={() => jump(h.docId, h.heading)}>
                  <strong>{stripMarkdown(h.heading)}</strong> <span className="guide-note">in {h.title}</span>
                  <span className="guide-hit__text">{stripMarkdown(h.snippet)}</span>
                </button>
              ))}
            </div>
          ) : view.kind === 'new' ? <WhatsNew fresh={fresh} entries={changelog} />
            : view.kind === 'presets' ? <PresetTables />
            : doc ? <DocBody doc={doc} />
            : <p className="guide-note">This page is not in this version of the guide.</p>}
        </main>
      </div>
    </section>
    </div>
  );
};

export default GuideWorkspace;
