import React from 'react';
import { readableProviderError } from '../services/providerErrorText';

/** An error from a provider as a short sentence, with the HTTP code and status in small type below and the full original text as the tooltip (APP-869). */
export const ProviderErrorText: React.FC<{ error: unknown; className?: string }> = ({ error, className }) => {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const { message, detail } = readableProviderError(raw);
  const same = message === raw.trim();
  return (
    <span className={className} title={same ? undefined : raw}>
      {message}
      {detail && <small className="perr__detail">{detail}</small>}
    </span>
  );
};
