'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Check, Crop, Eye, EyeOff, Image as ImageIcon, Trash2, X } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { FramedAvatar } from '@/components/shared/FramedAvatar';
import { PhotoCropper } from '@/components/doctor-portal/PhotoCropper';
import { photoErrorOf, regionToWebp } from '@/lib/image-resize';
import { deleteProfilePhoto, saveFrame, submitPhotoBlob } from '@/lib/photo-actions';
import { FRAME_RING, PHOTO_FRAMES, type PhotoFrame } from '@/lib/photo-frames';
import { useFocusTrap } from '@/lib/use-focus-trap';
import type { PhotoSubmission } from '@/lib/queries/doctor-edit';

type Mode = 'view' | 'update' | 'crop' | 'frames' | 'delete';

type Props = {
  open: boolean;
  onClose: () => void;
  doctorId: string;
  name: string;
  photoUrl: string | null;
  frame: PhotoFrame;
  latest: PhotoSubmission | null;
  publicVisible: boolean;
};

function ToolButton({ Icon, label, onClick, disabled, danger }: { Icon: typeof Crop; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        'flex min-h-[64px] min-w-16 flex-col items-center justify-center gap-1.5 rounded-xl px-2 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-35 ' +
        (danger ? 'text-rose-300' : 'text-white')
      }
    >
      <Icon className="h-7 w-7" strokeWidth={1.7} aria-hidden />
      <span className="text-[13px] font-medium">{label}</span>
    </button>
  );
}

/** Full-screen photo sheet for the doctor profile: view, update (pick then crop), crop the current photo, frames, delete. */
export function ProfilePhotoSheet({ open, onClose, doctorId, name, photoUrl, frame, latest, publicVisible }: Props) {
  const t = useT('doctorPortal');
  const router = useRouter();
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [source, setSource] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [shownFrame, setShownFrame] = useState<PhotoFrame>(frame);

  const pending = latest?.status === 'pending' ? latest : null;
  const rejected = latest?.status === 'rejected' ? latest : null;

  useEffect(() => setShownFrame(frame), [frame]);
  useFocusTrap(panel, open);

  const back = () => {
    setMode('view');
    setSource(null);
    setMessage(null);
  };
  const close = () => {
    back();
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (mode === 'view') close();
      else back();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
    // close/back only touch state setters and the stable onClose prop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, busy]);

  if (!open) return null;

  const errorFor = (e: unknown) => {
    const known = photoErrorOf(e);
    return known ? t(`photo.errors.${known}`) : t('photo.errors.upload');
  };

  const pickFile = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ kind: 'error', text: t('photo.errors.notImage') });
      return;
    }
    setMessage(null);
    setSource(file);
    setMode('crop');
  };

  const startCropCurrent = async () => {
    if (!photoUrl) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(photoUrl);
      if (!res.ok) throw new Error('load');
      setSource(await res.blob());
      setMode('crop');
    } catch {
      setMessage({ kind: 'error', text: t('photo.loadFailed') });
    } finally {
      setBusy(false);
    }
  };

  const submitCrop = async (rect: { sx: number; sy: number; side: number }) => {
    if (!source) return;
    setBusy(true);
    setMessage(null);
    try {
      const blob = await regionToWebp(source, rect);
      const result = await submitPhotoBlob(doctorId, blob);
      if (!result.ok) {
        setMessage({ kind: 'error', text: t(result.error === 'tooMany' ? 'photo.errors.tooMany' : 'photo.errors.upload') });
        return;
      }
      setSource(null);
      setMode('view');
      setMessage({ kind: 'ok', text: t('photo.sentForApproval') });
      router.refresh();
    } catch (e) {
      setMessage({ kind: 'error', text: errorFor(e) });
    } finally {
      setBusy(false);
    }
  };

  const chooseFrame = async (next: PhotoFrame) => {
    if (busy || next === shownFrame) return;
    const previous = shownFrame;
    setShownFrame(next);
    setBusy(true);
    setMessage(null);
    const result = await saveFrame(next);
    setBusy(false);
    if (!result.ok) {
      setShownFrame(previous);
      setMessage({ kind: 'error', text: t('photo.frameFailed') });
      return;
    }
    setMessage({ kind: 'ok', text: t('photo.frameSaved') });
    router.refresh();
  };

  const confirmDelete = async () => {
    setBusy(true);
    setMessage(null);
    const result = await deleteProfilePhoto(pending?.storage_path ?? null);
    setBusy(false);
    if (!result.ok) {
      setMessage({ kind: 'error', text: t('photo.deleteFailed') });
      return;
    }
    setMode('view');
    setMessage({ kind: 'ok', text: t('photo.deleteDone') });
    router.refresh();
  };

  const canDelete = Boolean(photoUrl || pending);
  const title = mode === 'crop' ? t('photo.cropTitle') : mode === 'frames' ? t('photo.framesTitle') : mode === 'delete' ? t('photo.deleteTitle') : t('photo.title');
  const banner = message && (
    <p
      role={message.kind === 'error' ? 'alert' : 'status'}
      className={'mx-5 mb-3 rounded-xl px-3.5 py-2.5 text-[13.5px] leading-5 ' + (message.kind === 'error' ? 'bg-rose-500/15 text-rose-200' : 'bg-emerald-500/15 text-emerald-200')}
    >
      {message.text}
    </p>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-modal flex justify-center">
      <button type="button" aria-label={t('photo.close')} tabIndex={-1} onClick={() => !busy && close()} className="absolute inset-0 cursor-default bg-neutral-950/70" />
      <div ref={panel} tabIndex={-1} className="relative flex h-full w-full max-w-[480px] flex-col bg-neutral-950 text-white shadow-2xl outline-none">
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-2 py-2 pl-4">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <button
            type="button"
            aria-label={t('photo.close')}
            onClick={close}
            disabled={busy}
            className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>

        {mode === 'view' && (
          <>
            <div className="flex min-h-0 flex-1 items-center justify-center px-6 py-8">
              <div className="aspect-square w-[min(320px,80vw)]">
                <FramedAvatar src={photoUrl} name={name} frame={shownFrame} size={320} textClass="text-[110px]" />
              </div>
            </div>
            {banner}
            <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3 py-1.5 text-[13px] font-medium text-white/90">
                  {publicVisible ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />}
                  {publicVisible ? t('photo.visibleToPatients') : t('photo.onlyYou')}
                </span>
                {pending && <span className="rounded-full bg-amber-400/15 px-3 py-1.5 text-[13px] font-medium text-amber-200">{t('photo.pendingShort')}</span>}
              </div>
              {rejected && (
                <p className="mt-3 text-[13px] leading-5 text-rose-200">
                  {t('photo.rejected')}
                  {rejected.decision_note ? ` ${rejected.decision_note}` : ''}
                </p>
              )}
              <div className="mt-4 flex items-end justify-between">
                <div className="flex items-end gap-2">
                  <ToolButton Icon={Crop} label={t('photo.crop')} onClick={startCropCurrent} disabled={!photoUrl || busy} />
                  <ToolButton Icon={Camera} label={t('photo.update')} onClick={() => { setMessage(null); setMode('update'); }} disabled={busy} />
                  <ToolButton Icon={ImageIcon} label={t('photo.frames')} onClick={() => { setMessage(null); setMode('frames'); }} disabled={busy} />
                </div>
                <ToolButton Icon={Trash2} label={t('chambers.delete')} onClick={() => { setMessage(null); setMode('delete'); }} disabled={!canDelete || busy} danger />
              </div>
            </div>
          </>
        )}

        {mode === 'update' && (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <button
              type="button"
              onClick={back}
              className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[14px] font-semibold text-white/85 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {t('ref.back')}
            </button>
            <p className="text-[14.5px] leading-6 text-white/75">{pending ? t('photo.pending') : t('photo.chooseHint')}</p>
            {message && <div className="-mx-5 mt-3">{banner}</div>}
            <input ref={input} type="file" accept="image/*" id="doctor-photo-pick" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
            <label
              htmlFor="doctor-photo-pick"
              className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-neutral-200 focus-within:ring-2 focus-within:ring-white"
            >
              <Camera className="h-5 w-5" aria-hidden />
              {t('photo.choose')}
            </label>
          </div>
        )}

        {mode === 'crop' && source && <PhotoCropper source={source} busy={busy} onCancel={back} onConfirm={submitCrop} />}

        {mode === 'frames' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <button
                type="button"
                onClick={back}
                className="mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-full text-[14px] font-semibold text-white/85 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                {t('ref.back')}
              </button>
              <div className="flex justify-center py-4">
                <FramedAvatar src={photoUrl} name={name} frame={shownFrame} size={176} textClass="text-[64px]" />
              </div>
              <p className="text-center text-[13.5px] leading-5 text-white/65">{t('photo.framesHint')}</p>
              <div role="radiogroup" aria-label={t('photo.framesTitle')} className="mt-5 grid grid-cols-5 gap-2">
                {PHOTO_FRAMES.map((f) => {
                  const selected = f === shownFrame;
                  return (
                    <button
                      key={f}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={t(`photo.frame.${f}`)}
                      onClick={() => chooseFrame(f)}
                      disabled={busy}
                      className="flex min-h-[76px] flex-col items-center gap-1.5 rounded-xl py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
                    >
                      <span
                        className={
                          'relative flex h-12 w-12 items-center justify-center rounded-full p-[3px] ' +
                          (f === 'none' ? 'border-2 border-dashed border-white/40' : FRAME_RING[f]) +
                          (selected ? ' ring-2 ring-white ring-offset-2 ring-offset-neutral-950' : '')
                        }
                      >
                        {f !== 'none' && <span className="h-full w-full rounded-full bg-neutral-950" />}
                        {selected && <Check className="absolute h-5 w-5 text-white" strokeWidth={3} aria-hidden />}
                      </span>
                      <span className="text-[11.5px] font-medium leading-4 text-white/80">{t(`photo.frame.${f}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="pb-[max(0.5rem,env(safe-area-inset-bottom))]">{banner}</div>
          </div>
        )}

        {mode === 'delete' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
            <div>
              <div className="flex justify-center py-4">
                <FramedAvatar src={photoUrl} name={name} frame={shownFrame} size={144} textClass="text-[52px]" />
              </div>
              <p className="text-center text-[15px] leading-6 text-white/80">{t('photo.deleteBody')}</p>
              {message && <div className="-mx-5 mt-4">{banner}</div>}
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={back}
                disabled={busy}
                className="flex h-12 flex-1 items-center justify-center rounded-full border border-white/30 text-[15px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
              >
                {t('photo.cancel')}
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={busy}
                className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-full bg-rose-500 text-[15px] font-semibold text-white transition-colors hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 disabled:opacity-60"
              >
                <Trash2 className="h-[18px] w-[18px]" aria-hidden />
                {busy ? t('photo.saving') : t('photo.deleteConfirm')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
