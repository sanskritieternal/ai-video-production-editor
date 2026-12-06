import React, { useState } from 'react';
import {
    attentionLines,
    searchSettings,
    type ReadinessEndpoint,
    type ReadinessStatus,
    type SearchableCard,
    type SettingsTab,
    type TaskReadiness,
} from '../services/aiReadiness';

type Props = {
    tasks: readonly TaskReadiness[];
    cards: readonly SearchableCard[];
    endpoints: readonly ReadinessEndpoint[];
    configured: ReadonlySet<string>;
    keysLabel: string;
    modelCount: number;
    onOpenTab: (tab: SettingsTab) => void;
};

const STATUS_WORDS: Record<ReadinessStatus, string> = { ready: 'Ready', partly: 'Needs a choice', missing: 'Not set up' };

/** The first tab of Settings > AI providers: what can be made now, what needs attention, and a search (APP-429). */
export const AiProvidersOverview: React.FC<Props> = ({ tasks, cards, endpoints, configured, keysLabel, modelCount, onOpenTab }) => {
    const [query, setQuery] = useState('');
    const [openId, setOpenId] = useState<string | null>(null);
    const attention = attentionLines(tasks);
    const hits = searchSettings(query, tasks, cards, endpoints, configured);
    const open = tasks.find((task) => task.id === openId) || null;

    const jump = (tab: SettingsTab, taskId?: string) => {
        if (tab === 'overview') { setQuery(''); setOpenId(taskId || null); return; }
        onOpenTab(tab);
    };

    return (
        <div className="ai-ov" data-testid="ai-overview">
            <div className="ai-ov__search">
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search providers, models and endpoints" aria-label="Search providers, models and endpoints" data-automation-id="settings.ai.search" />
            </div>

            {query.trim() ? (
                <div className="ai-ov__results" role="list" data-testid="ai-overview-results">
                    {hits.length === 0 && <p className="pk-hint">Nothing matches “{query.trim()}”. Try a provider name, or a word like “video” or “voice”.</p>}
                    {hits.map((hit) => (
                        <button key={`${hit.kind}-${hit.id}`} type="button" role="listitem" className="ai-ov__row" onClick={() => jump(hit.tab, hit.kind === 'task' ? hit.id : undefined)}>
                            <span><strong>{hit.title}</strong> <small>{hit.kind === 'task' ? 'task' : hit.kind === 'endpoint' ? 'your endpoint' : 'provider'}</small><small className="ai-ov__detail">{hit.detail}</small></span>
                            {hit.status && <span className={`pk-chip ${hit.status === 'connected' || hit.status === 'ready' ? 'pk-chip--ok' : ''}`}>{hit.status === 'partly' ? 'needs a choice' : hit.status}</span>}
                        </button>
                    ))}
                </div>
            ) : open ? (
                <div className="ai-ov__detailview" data-testid="ai-overview-detail">
                    <button type="button" className="ai-ov__back" onClick={() => setOpenId(null)}>← Overview</button>
                    <h5 className="ai-ov__title"><i className={`ai-ov__dot ai-ov__dot--${open.status}`} aria-hidden="true" />{open.label}<span className="pk-chip">{STATUS_WORDS[open.status]}</span></h5>
                    <section className="ai-ov__card">
                        <h6>Default</h6>
                        <div className="ai-ov__line"><span>{open.defaultLabel}</span><button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('defaults')}>Change default</button></div>
                    </section>
                    <section className="ai-ov__card">
                        <h6>Providers that can do this</h6>
                        {open.connected.map((provider) => <div key={provider.id} className="ai-ov__line"><span>{provider.label}</span><span className="pk-chip pk-chip--ok">connected</span></div>)}
                        {open.notConnected.map((provider) => <div key={provider.id} className="ai-ov__line"><span>{provider.label}</span><button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('connect')}>Add key</button></div>)}
                    </section>
                    {open.id !== 'music' && open.id !== 'subtitles' && (
                        <section className="ai-ov__card">
                            <h6>Your endpoints</h6>
                            {open.endpoints.map((endpoint) => <div key={endpoint.id} className="ai-ov__line"><span>{endpoint.label}</span><button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('endpoints')}>Manage</button></div>)}
                            {open.endpoints.length === 0 && <div className="ai-ov__line"><span className="pk-hint">None added for this task.</span><button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('endpoints')}>Add endpoint</button></div>}
                        </section>
                    )}
                </div>
            ) : (
                <>
                    <div className="ai-ov__tiles" data-testid="ai-overview-tiles">
                        {tasks.map((task) => (
                            <button key={task.id} type="button" className="ai-ov__tile" onClick={() => setOpenId(task.id)} data-automation-id={`settings.ai.task.${task.id}`}>
                                <span className="ai-ov__tiletitle"><i className={`ai-ov__dot ai-ov__dot--${task.status}`} aria-hidden="true" />{task.label}<span className="sr-only"> {STATUS_WORDS[task.status]}</span></span>
                                <small>{task.headline}</small>
                            </button>
                        ))}
                    </div>
                    {attention.length > 0 && (
                        <div className="ai-ov__attention" role="status" data-testid="ai-overview-attention">
                            <strong>Needs attention</strong>
                            {attention.map((line) => (
                                <div key={line.task} className="ai-ov__line">
                                    <span>{line.text}</span>
                                    <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab(line.fixTab)}>{line.fixTab === 'connect' ? 'Add a key' : 'Choose'}</button>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="ai-ov__manage">
                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('connect')}>All keys ({keysLabel})</button>
                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('endpoints')}>Custom endpoints ({endpoints.length})</button>
                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => onOpenTab('models')}>Model list ({modelCount})</button>
                    </div>
                    <p className="pk-hint">Only saved keys count here. A key you have typed but not saved yet shows as not connected.</p>
                </>
            )}
        </div>
    );
};

export default AiProvidersOverview;
