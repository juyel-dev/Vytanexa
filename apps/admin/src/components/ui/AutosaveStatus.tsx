'use client';

import { useFormatter, useT } from '@vytanexa/i18n/client';
import type { AutosaveState } from '@/lib/autosave-state';

export function AutosaveStatus({
  state,
  onRetry,
}: {
  state: AutosaveState;
  onRetry: () => void;
}) {
  const t = useT('common');
  const format = useFormatter();

  const label =
    state.status === 'idle'
      ? t('autosave.idle')
      : state.status === 'unsaved'
        ? t('autosave.unsaved')
        : state.status === 'saving'
          ? t('autosave.saving')
          : state.status === 'saved'
            ? t('autosave.saved', {
                time:
                  state.savedAt !== null
                    ? format.dateTime(state.savedAt, { hour: '2-digit', minute: '2-digit' })
                    : '',
              })
            : t('autosave.failed');

  return (
    <span
      role="status"
      aria-live="polite"
      data-autosave-status={state.status}
      className="inline-flex items-center gap-2"
    >
      <span className={state.status === 'failed' ? 'text-emergency-600' : undefined}>{label}</span>
      {state.status === 'failed' && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-admin-border bg-white px-2 py-0.5 text-admin-small font-medium text-neutral-700 hover:bg-neutral-50"
        >
          {t('retry')}
        </button>
      )}
    </span>
  );
}
