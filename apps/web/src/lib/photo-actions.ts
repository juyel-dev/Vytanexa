import { createClient } from '@/lib/supabase/client';
import type { PhotoFrame } from '@/lib/photo-frames';

export type PhotoActionError = 'tooMany' | 'upload';
export type PhotoActionResult = { ok: true } | { ok: false; error: PhotoActionError };

const PUBLIC_MARKER = '/object/public/doctor-photos/';

/** Storage path inside the public `doctor-photos` bucket for a stored public URL, or null if it is not one of ours. */
export function publicPhotoPath(url: string | null): string | null {
  if (!url) return null;
  const at = url.indexOf(PUBLIC_MARKER);
  if (at < 0) return null;
  const path = decodeURIComponent(url.slice(at + PUBLIC_MARKER.length).split('?')[0] ?? '');
  return path || null;
}

/** Uploads a prepared WebP to the private bucket and registers it for admin approval. */
export async function submitPhotoBlob(doctorId: string, blob: Blob): Promise<PhotoActionResult> {
  const supabase = createClient();
  const path = `${doctorId}/${crypto.randomUUID()}.webp`;
  const up = await supabase.storage.from('doctor-photo-submissions').upload(path, blob, { contentType: 'image/webp', upsert: false });
  if (up.error) return { ok: false, error: 'upload' };
  const { error } = await supabase.rpc('doctor_submit_photo', { p_path: path });
  if (error) return { ok: false, error: error.message.trim() === 'too_many_photos' ? 'tooMany' : 'upload' };
  return { ok: true };
}

/**
 * Removes the current public photo and withdraws any photo waiting for approval.
 * The database call is what counts; deleting the stored files afterwards is best effort.
 */
export async function deleteProfilePhoto(pendingPath: string | null): Promise<PhotoActionResult> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('doctor_delete_photo');
  if (error) return { ok: false, error: 'upload' };
  const oldPath = publicPhotoPath(data);
  if (oldPath) await supabase.storage.from('doctor-photos').remove([oldPath]).catch(() => undefined);
  if (pendingPath) await supabase.storage.from('doctor-photo-submissions').remove([pendingPath]).catch(() => undefined);
  return { ok: true };
}

export async function saveFrame(frame: PhotoFrame): Promise<PhotoActionResult> {
  const { error } = await createClient().rpc('doctor_set_photo_frame', { p_frame: frame });
  return error ? { ok: false, error: 'upload' } : { ok: true };
}
