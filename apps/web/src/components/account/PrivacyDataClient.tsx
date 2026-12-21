'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, FileDown, ShieldCheck, Trash2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { BTN_OUTLINE, FIELD, Notice } from '@/components/auth/ui';

/** Account-owned privacy controls: request a data copy or permanently delete the account. */
export function PrivacyDataClient() {
  const t = useT('account');
  const tc = useT('common');
  const router = useRouter();

  const [exportState, setExportState] = useState<'idle' | 'sending' | 'sent' | 'pending'>('idle');
  const [exportError, setExportError] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const confirmWord = t('deleteConfirmWord');

  const closeDelete = () => {
    if (deleting) return;
    setDeleteOpen(false);
    setConfirmText('');
    setDeleteError(false);
  };

  useEffect(() => {
    if (!deleteOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        setDeleteOpen(false);
        setConfirmText('');
        setDeleteError(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [deleteOpen, deleting]);

  const handleDataExport = async () => {
    if (exportState !== 'idle') return;
    setExportState('sending');
    setExportError(false);
    try {
      const response = await fetch('/api/account/data-export-request', { method: 'POST' });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) throw new Error('data export request failed');
      setExportState(payload.alreadyRequested ? 'pending' : 'sent');
    } catch {
      setExportState('idle');
      setExportError(true);
    }
  };

  const handleDelete = async () => {
    if (confirmText !== confirmWord || deleting) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      const response = await fetch('/api/account/delete', { method: 'POST' });
      if (!response.ok) throw new Error('account deletion failed');
    } catch {
      setDeleting(false);
      setDeleteError(true);
      return;
    }
    router.replace('/');
    router.refresh();
  };

  return (
    <div className="bg-paper px-4 pb-10 pt-3">
      <p className="px-1 pt-2 text-[13px] leading-5 text-neutral-500">{t('privacy.description')}</p>

      <section className="mt-5">
        <div className="overflow-hidden rounded-2xl border border-neutral-200/80 bg-white">
          <div className="flex items-start gap-3 px-4 pt-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <FileDown className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="text-[15px] font-semibold text-neutral-900">{t('privacy.dataTitle')}</h2>
              <p className="mt-1 text-[13px] leading-5 text-neutral-500">{t('privacy.dataDescription')}</p>
            </div>
          </div>
          <div className="px-4 pb-4 pt-3">
            {exportState === 'idle' || exportState === 'sending' ? (
              <button
                type="button"
                onClick={() => void handleDataExport()}
                disabled={exportState === 'sending'}
                className="flex min-h-11 w-full items-center justify-between rounded-xl bg-brand-50 px-3.5 text-left text-[14px] font-semibold text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-60"
              >
                {exportState === 'sending' ? t('privacy.requestSending') : t('privacy.requestDataCopy')}
                <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <p role="status" className="rounded-xl bg-life-50 px-3.5 py-3 text-[13px] leading-5 text-life-700">
                {exportState === 'pending' ? t('privacy.requestAlreadyReceived') : t('privacy.requestSent')}
              </p>
            )}
            {exportError && <p role="alert" className="mt-2 text-[13px] text-emergency-600">{t('privacy.requestError')}</p>}
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="overflow-hidden rounded-2xl border border-emergency-200 bg-white">
          <div className="flex items-start gap-3 px-4 pt-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emergency-50 text-emergency-600">
              <ShieldCheck className="h-[19px] w-[19px]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="text-[15px] font-semibold text-neutral-900">{t('privacy.deletionTitle')}</h2>
              <p className="mt-1 text-[13px] leading-5 text-neutral-500">{t('privacy.deletionDescription')}</p>
            </div>
          </div>
          <div className="px-4 pb-4 pt-3">
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="flex min-h-11 w-full items-center justify-between rounded-xl bg-emergency-50 px-3.5 text-left text-[14px] font-semibold text-emergency-700 transition-colors hover:bg-emergency-100"
            >
              <span className="flex items-center gap-2">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t('privacy.deleteButton')}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-modal flex items-end justify-center bg-neutral-950/50"
          onClick={closeDelete}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[480px] rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6"
          >
            <h3 id="delete-title" className="text-[17px] font-bold text-emergency-600">{t('deleteConfirmTitle')}</h3>
            <p className="mt-2 text-[14px] leading-6 text-neutral-600">
              {t.rich('deleteConfirmBody', {
                word: confirmWord,
                b: (chunks) => <strong className="text-neutral-900">{chunks}</strong>,
              })}
            </p>
            <input
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder={confirmWord}
              aria-label={confirmWord}
              autoFocus
              className={FIELD + ' mt-4 text-center'}
            />
            {deleteError && <div className="mt-3"><Notice>{t('deleteAccountFailed')}</Notice></div>}
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={closeDelete} disabled={deleting} className={BTN_OUTLINE}>
                {tc('cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={confirmText !== confirmWord || deleting}
                className="flex h-12 w-full items-center justify-center rounded-lg bg-emergency-600 text-[15px] font-semibold text-white transition hover:bg-emergency-600/90 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emergency-600 focus-visible:ring-offset-2"
              >
                {deleting ? '…' : t('deleteConfirmButton')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
