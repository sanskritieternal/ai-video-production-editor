// Small timestamp and path helpers.

export const formatTimestamp = (value?: string) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString();
};

export const normalizePath = (value: string) => value.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export const isPathWithinRoot = (root?: string, target?: string | null) => {
    if (!root || !target) return false;
    const normalizedRoot = normalizePath(root);
    const normalizedTarget = normalizePath(target);
    return normalizedTarget === normalizedRoot || normalizedTarget.startsWith(`${normalizedRoot}/`);
};
