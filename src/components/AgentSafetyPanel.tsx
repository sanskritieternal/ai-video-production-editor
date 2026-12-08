import React, { useCallback, useEffect, useState } from 'react';
import {
    addLocalAgentRoot,
    getLocalAgentActivity,
    getLocalAgentActivityText,
    getLocalAgentRoots,
    removeLocalAgentRoot,
    setLocalAgentPolicy,
    type AgentActivityEntry,
    type AgentRootsInfo,
    type LocalAgentInfo,
} from '../services/localAgentsService';
import { downloadTextFile } from '../utils/fcpxmlExport';
import { confirmAction } from '../services/appDialogs';

/** The one-line description of an activity entry, shared by the list and the tests. */
export const describeAgentActivity = (entry: AgentActivityEntry): string => {
    const what = entry.event === 'permission'
        ? `${entry.decision || 'decision'}${entry.tool ? `: ${entry.tool}` : ''}`
        : entry.event === 'policy-changed'
            ? `permission policy set to ${entry.policy}`
            : entry.event === 'fs-refused'
                ? `refused ${entry.tool || 'file access'} outside approved folders: ${entry.cwd || ''}`
                : entry.event === 'cwd-refused'
                ? `refused working folder ${entry.cwd || ''}`
                : entry.event === 'session-start'
                    ? `session started in ${entry.cwd || ''} (policy ${entry.policy || 'ask'})`
                    : entry.event;
    return `${entry.time.replace('T', ' ').slice(0, 19)}  ${entry.agent}  ${what}`;
};

type Props = { agents: LocalAgentInfo[]; onChanged: () => void };

/** Settings, Agents: the permission policy of each running session, the folders agents may work in, and the activity log. */
export const AgentSafetyPanel: React.FC<Props> = ({ agents, onChanged }) => {
    const [roots, setRoots] = useState<AgentRootsInfo | null>(null);
    const [entries, setEntries] = useState<AgentActivityEntry[]>([]);
    const [logPath, setLogPath] = useState('');
    const [note, setNote] = useState('');

    const refresh = useCallback(() => {
        void getLocalAgentRoots().then(setRoots);
        void getLocalAgentActivity(30).then((activity) => { if (activity) { setEntries(activity.entries); setLogPath(activity.filePath); } });
    }, []);
    useEffect(() => { refresh(); }, [refresh, agents]);

    const sessions = agents.flatMap((agent) => (agent.sessions || []).map((session) => ({ agent, session })));

    const switchPolicy = async (agent: LocalAgentInfo, contextId: string, policy: 'ask' | 'allow') => {
        if (policy === 'allow' && !(await confirmAction(`Let ${agent.label} run tools and change files in this session without asking you first? A web page or script the agent reads could then steer it. This lasts until the agent stops.`, { title: 'Allow without asking?', confirmLabel: 'Allow', danger: true }))) return;
        await setLocalAgentPolicy(agent.id, policy, contextId);
        onChanged();
        refresh();
    };
    const addFolder = async () => {
        const result = await addLocalAgentRoot();
        if (result && !result.ok && !result.canceled) setNote(result.error || 'That folder could not be approved.');
        else setNote('');
        refresh();
    };
    const exportLog = async () => {
        const text = await getLocalAgentActivityText();
        if (!text) { setNote('The activity log is empty.'); return; }
        downloadTextFile('agent-activity.jsonl', text, 'application/x-ndjson');
    };

    return (
        <div className="pk-stack" data-testid="agent-safety-panel">
            <h4>Permissions and folders</h4>
            {sessions.length === 0
                ? <p className="pk-hint">No agent is running. Every session starts on <strong>Ask</strong>: the agent asks before it edits a file or runs a command. You can switch one running session to Allow here; it goes back to Ask when the agent stops.</p>
                : sessions.map(({ agent, session }) => (
                    <div key={`${agent.id}:${session.contextId}`} className="settings-provider__head" data-testid="agent-session-policy">
                        <span><strong>{agent.label}</strong> <span className="pk-hint">({session.contextId})</span>{' '}
                            <span className={`pk-chip ${session.policy === 'allow' ? 'pk-chip--warn' : 'pk-chip--ok'}`}>{session.policy === 'allow' ? 'Allows without asking' : 'Asks first'}</span></span>
                        <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void switchPolicy(agent, session.contextId, session.policy === 'allow' ? 'ask' : 'allow'); }}>
                            {session.policy === 'allow' ? 'Ask first again' : 'Allow without asking'}
                        </button>
                    </div>
                ))}
            <p className="pk-hint">Agents may only work inside an approved folder. A different folder is refused and the reason is written to the log.</p>
            <ul className="pk-hint" data-testid="agent-approved-folders">
                <li>Open project: {roots?.project || 'none open'}</li>
                <li>Editor workspace: {roots?.workspace || '…'}</li>
                {(roots?.added || []).map((folder) => (
                    <li key={folder}>{folder} <button type="button" className="edit-text-btn" onClick={() => { void removeLocalAgentRoot(folder)?.then(refresh); }}>Remove</button></li>
                ))}
            </ul>
            <span className="pk-actions">
                <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void addFolder(); }}>Add folder</button>
                <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={refresh}>Refresh log</button>
                <button type="button" className="edit-text-btn edit-text-btn--outline" onClick={() => { void exportLog(); }}>Export log</button>
            </span>
            {note && <p className="pk-alert pk-alert--warn" role="alert">{note}</p>}
            <details>
                <summary>Activity log ({entries.length} latest)</summary>
                {logPath && <p className="pk-hint">Saved at {logPath}</p>}
                {entries.length === 0
                    ? <p className="pk-hint">Nothing yet. Permission answers, policy changes and refused folders appear here.</p>
                    : <pre className="pk-hint" style={{ whiteSpace: 'pre-wrap' }} data-testid="agent-activity-log">{entries.slice().reverse().map(describeAgentActivity).join('\n')}</pre>}
            </details>
        </div>
    );
};
