/** Decorative avatar rings a doctor can choose. Colour only: no text and no badge, so a frame can never imitate verification. */
export const PHOTO_FRAMES = ['none', 'sky', 'mint', 'sunrise', 'aurora'] as const;
export type PhotoFrame = (typeof PHOTO_FRAMES)[number];

/** Full class strings (kept literal so Tailwind can see them). */
export const FRAME_RING: Record<PhotoFrame, string> = {
  none: '',
  sky: 'bg-gradient-to-br from-sky-400 via-blue-500 to-cyan-400',
  mint: 'bg-gradient-to-br from-emerald-400 via-teal-400 to-lime-300',
  sunrise: 'bg-gradient-to-br from-amber-400 via-orange-400 to-rose-400',
  aurora: 'bg-gradient-to-br from-violet-500 via-blue-500 to-emerald-400',
};

export function asPhotoFrame(value: unknown): PhotoFrame {
  return (PHOTO_FRAMES as readonly string[]).includes(value as string) ? (value as PhotoFrame) : 'none';
}
