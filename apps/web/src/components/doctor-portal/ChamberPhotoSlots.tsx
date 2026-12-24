'use client';

import { useCallback, useEffect, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { useT } from '@vytanexa/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { fitWebp, photoErrorOf } from '@/lib/image-resize';
import { chamberPhotoUrl, type ChamberPhotoKind } from '@/lib/chamber-photos';

const KINDS: ChamberPhotoKind[] = ['signboard', 'entrance', 'inside'];
const BUCKET = 'chamber-photo-submissions';

type Slot = { url: string | null; status: string | null; note: string | null };

/** Three photo slots of one chamber. A new photo is shown to patients only after admin approval. */
export function ChamberPhotoSlots({ chamberId }: { chamberId: string }) {
  const t = useT('doctorPortal');
  const [slots, setSlots] = useState<Partial<Record<ChamberPhotoKind, Slot>> | null>(null);
  const [busy, setBusy] = useState<ChamberPhotoKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [subs, live] = await Promise.all([
      supabase.from('chamber_photo_submissions').select('kind, status, storage_path, decision_note')
        .eq('chamber_id', chamberId).neq('status', 'replaced').order('created_at', { ascending: false }),
      supabase.from('chamber_photos').select('kind, storage_path').eq('chamber_id', chamberId),
    ]);
    // Until the database migration is applied the section stays hidden instead of failing.
    if (subs.error) return;
    const next: Partial<Record<ChamberPhotoKind, Slot>> = {};
    for (const kind of KINDS) {
      const latest = subs.data.find((s) => s.kind === kind);
      const published = live.data?.find((p) => p.kind === kind);
      let url = published ? chamberPhotoUrl(published.storage_path) : null;
      if (latest?.status === 'pending') {
        const signed = await supabase.storage.from(BUCKET).createSignedUrl(latest.storage_path, 3600);
        url = signed.data?.signedUrl ?? url;
      }
      next[kind] = { url, status: latest?.status ?? (published ? 'approved' : null), note: latest?.decision_note ?? null };
    }
    setSlots(next);
  }, [chamberId]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (kind: ChamberPhotoKind, file: File) => {
    setBusy(kind);
    setError(null);
    try {
      const blob = await fitWebp(file);
      const supabase = createClient();
      const account = await supabase.from('doctor_accounts').select('doctor_id').limit(1).maybeSingle();
      if (!account.data) throw new Error('upload');
      const path = `${account.data.doctor_id}/${crypto.randomUUID()}.webp`;
      const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/webp', upsert: false });
      if (up.error) throw new Error('upload');
      const { error: rpcError } = await supabase.rpc('doctor_submit_chamber_photo', { p_chamber_id: chamberId, p_kind: kind, p_path: path });
      if (rpcError) throw new Error(rpcError.message.trim() === 'too_many_photos' ? 'tooMany' : 'saveFailed');
      await load();
    } catch (e) {
      const known = photoErrorOf(e) ?? (e instanceof Error && e.message === 'tooMany' ? 'tooMany' : e instanceof Error && e.message === 'saveFailed' ? 'saveFailed' : 'upload');
      setError(t(`photo.errors.${known}`));
    } finally {
      setBusy(null);
    }
  };

  if (!slots) return null;

  return (
    <div className="border-t border-dp-line p-4">
      <h3 className="text-[14px] font-bold text-dp-ink">{t('chamberPhotos.title')}</h3>
      <p className="mt-0.5 text-[12px] leading-5 text-dp-muted">{t('chamberPhotos.hint')}</p>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {KINDS.map((kind) => {
          const slot = slots[kind];
          const id = `photo-${chamberId}-${kind}`;
          return (
            <li key={kind} className="min-w-0">
              <input
                id={id}
                type="file"
                accept="image/*"
                className="peer sr-only"
                disabled={busy !== null}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void upload(kind, file);
                }}
              />
              <label htmlFor={id} className="flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-dp-md border border-dashed border-dp-line bg-dp-wash text-dp-muted peer-focus-visible:ring-2 peer-focus-visible:ring-dp-action peer-disabled:opacity-40">
                {busy === kind ? (
                  <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                ) : slot?.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={slot.url} alt={t(`chamberPhotos.kind.${kind}`)} className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-6 w-6" aria-hidden />
                )}
              </label>
              <p className="mt-1 text-[11px] font-semibold leading-4 text-dp-ink">{t(`chamberPhotos.kind.${kind}`)}</p>
              <p className="text-[11px] leading-4 text-dp-muted" aria-live="polite">
                {busy === kind ? t('photo.uploading') : slot?.status ? t(`chamberPhotos.status.${slot.status as 'pending' | 'approved' | 'rejected'}`) : t('chamberPhotos.add')}
              </p>
              {slot?.status === 'rejected' && slot.note && <p className="text-[11px] leading-4 text-rose-700">{slot.note}</p>}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 text-[12px] font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
