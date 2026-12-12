import { UserAvatar } from '@/components/shared/UserAvatar';
import { FRAME_RING, type PhotoFrame } from '@/lib/photo-frames';

/**
 * Round avatar with an optional colour ring chosen by the doctor. The ring is colour only
 * (no text or badge), so it can never be mistaken for a verification mark.
 */
export function FramedAvatar({ src, name, frame, size, textClass = 'text-[36px]' }: { src?: string | null; name?: string | null; frame: PhotoFrame; size: number; textClass?: string }) {
  const ring = frame === 'none';
  return (
    <span
      style={{ width: size, height: size, padding: 4 }}
      className={'inline-flex shrink-0 rounded-full shadow-[0_8px_24px_rgba(15,23,42,0.18)] ' + (ring ? 'bg-white' : FRAME_RING[frame])}
    >
      <span style={{ padding: ring ? 0 : 3 }} className="flex h-full w-full rounded-full bg-white">
        <UserAvatar src={src} name={name} className={'h-full w-full ' + textClass} />
      </span>
    </span>
  );
}
