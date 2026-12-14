/**
 * Check delivery (plan 97, stage 2): what the finished video's file check found, and what the person has accepted.
 * A finding is a warning only; nothing here blocks an export. Accepted marks belong to one job, which is one output file, so they
 * stay with that file revision: a new render (Reset, or a new job) starts with none.
 */
export type DeliveryFinding = {
    code: string;
    severity: 'warning' | 'info';
    /** Seconds into the file; null for a finding about the whole file (frame rate, loudness). */
    start: number | null;
    end: number | null;
    /** Stable: the same finding in the same file has the same key, so an accepted mark keeps applying after a re-check. */
    key: string;
    message: string;
    evidence: string;
};

const isNumberOrNull = (value: unknown): value is number | null => value === null || (typeof value === 'number' && Number.isFinite(value));

/** What came over the bridge, kept only where it has the shape of a finding. */
export const sanitizeFindings = (raw: unknown): DeliveryFinding[] => {
    if (!Array.isArray(raw)) return [];
    const out: DeliveryFinding[] = [];
    for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const f = item as Record<string, unknown>;
        if (typeof f.key !== 'string' || typeof f.code !== 'string' || typeof f.message !== 'string') continue;
        const start = f.start === undefined ? null : f.start;
        const end = f.end === undefined ? null : f.end;
        if (!isNumberOrNull(start) || !isNumberOrNull(end)) continue;
        out.push({ code: f.code, severity: f.severity === 'info' ? 'info' : 'warning', start, end, key: f.key, message: f.message, evidence: typeof f.evidence === 'string' ? f.evidence : '' });
    }
    return out;
};

export const sanitizeSkipped = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : []);

/** Problems first, accepted second. Both keep the order of the file. */
export const splitFindings = (findings: DeliveryFinding[] | undefined, accepted: string[] | undefined): { open: DeliveryFinding[]; accepted: DeliveryFinding[] } => {
    const marked = new Set(accepted || []);
    const list = findings || [];
    return { open: list.filter((f) => !marked.has(f.key)), accepted: list.filter((f) => marked.has(f.key)) };
};

/** Marks a finding as intended (or takes the mark back). Returns a new list; a key twice is kept once. */
export const setAccepted = (accepted: string[] | undefined, key: string, on: boolean): string[] => {
    const rest = (accepted || []).filter((entry) => entry !== key);
    return on ? [...rest, key] : rest;
};

/** After a new check of the same file: keep the marks whose finding is still there, drop the others. */
export const keepMarksFor = (accepted: string[] | undefined, findings: DeliveryFinding[]): string[] => {
    const keys = new Set(findings.map((f) => f.key));
    return (accepted || []).filter((key) => keys.has(key));
};

export const findingsSummary = (job: { findings?: DeliveryFinding[]; checkedAt?: number }, accepted: string[] | undefined): string => {
    if (!job.checkedAt) return 'Not checked yet.';
    const { open, accepted: done } = splitFindings(job.findings, accepted);
    if (!open.length && !done.length) return 'Nothing found.';
    const parts: string[] = [];
    if (open.length) parts.push(`${open.length} to look at`);
    if (done.length) parts.push(`${done.length} accepted`);
    return parts.join(', ') + '.';
};

/** The video checks apply to a video file the desktop app wrote. */
export const canCheckDelivery = (job: { kind: string; status: string; outputPath: string | null }): boolean => job.kind === 'media' && job.status === 'done' && Boolean(job.outputPath);
