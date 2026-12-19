/**
 * ConfirmDialog — ADMIN-PANEL-SPEC.md § A01 "Core Component Additions".
 * "Every destructive action (delete, reject, suspend) routes through one
 * shared confirm component: shows what will happen in plain language,
 * requires explicit confirm click, never a silent one-tap delete."
 *
 * This is the primary safety net against admin mistakes alongside
 * soft-delete + audit log. Usage: render `<ConfirmDialog open=... />`
 * with `onConfirm`/`onCancel`; the parent keeps its own state.
 */
import { useId, useRef, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useDialogA11y } from '@/lib/use-dialog-a11y';

export type ConfirmVariant = 'danger' | 'warning' | 'info';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'নিশ্চিত করুন',
  cancelLabel = 'বাতিল',
  variant = 'danger',
  busy = false,
  busyLabel = 'প্রসেস হচ্ছে...',
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  busy?: boolean;
  /** Text shown on the confirm button while `busy`. */
  busyLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  // TODO.md Phase 9.4: optional extra content between the description
  // and the action buttons (e.g. an inline reject-reason textarea) —
  // widened rather than building a second dialog component, same
  // backward-compatible approach as DataTable's `columns` widening.
  // No existing caller passes this, so nothing else changes.
  children?: ReactNode;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, '');
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;

  // Focus trap, Escape, scroll lock and focus return come from the shared
  // dialog hook (#254). Initial focus stays on CANCEL — a destructive
  // dialog should never make it easy to confirm with a stray keypress.
  useDialogA11y(panelRef, open, onCancel, {
    initialFocus: () => cancelRef.current?.focus(),
  });

  if (!open) return null;

  const STYLES: Record<ConfirmVariant, { icon: string; button: string }> = {
    danger: { icon: 'text-emergency-600', button: 'bg-emergency-600 hover:bg-emergency-700' },
    warning: { icon: 'text-accent-600', button: 'bg-accent-500 hover:bg-accent-600' },
    info: { icon: 'text-brand-600', button: 'bg-brand-600 hover:bg-brand-700' },
  };
  const s = STYLES[variant];

  return (
    <div className="fixed inset-0 z-[800] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
        aria-hidden
        onClick={onCancel}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="relative w-full max-w-md rounded-xl border border-admin-border bg-white p-5 shadow-xl outline-none animate-scale-in"
      >
        <div className="flex items-start gap-3">
          <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-100`}>
            <AlertTriangle className={`h-5 w-5 ${s.icon}`} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-admin-h2 text-neutral-900">
              {title}
            </h2>
            <p id={descId} className="mt-1 text-admin-body text-neutral-600">{description}</p>
            {children}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            onClick={onCancel}
            disabled={busy}
            className="h-10 rounded-md border border-admin-border px-4 text-admin-body font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`h-10 rounded-md px-4 text-admin-body font-semibold text-white ${s.button} disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600`}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}