'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@vytanexa/i18n/client';
import { MAX_ZOOM, MIN_ZOOM, clampPan, clampZoom, cropScale, sourceRect, type CropState } from '@/lib/photo-crop';

type Rect = { sx: number; sy: number; side: number };

/**
 * Circular crop: drag to move, pinch / wheel / slider to zoom, arrow keys and +/- from the keyboard.
 * It only reports the chosen square (in the image's own pixels); the caller encodes and uploads it.
 */
export function PhotoCropper({ source, busy, onCancel, onConfirm }: { source: Blob; busy: boolean; onCancel: () => void; onConfirm: (rect: Rect) => void }) {
  const t = useT('doctorPortal');
  const url = useMemo(() => URL.createObjectURL(source), [source]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState(280);
  const [state, setState] = useState<CropState>({ zoom: MIN_ZOOM, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    setView(Math.max(200, Math.min(300, window.innerWidth - 72)));
  }, []);

  const update = useCallback(
    (next: (prev: CropState) => CropState) => {
      setState((prev) => (natural ? clampPan(natural.w, natural.h, view, next(prev)) : prev));
    },
    [natural, view],
  );

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: state.zoom };
    }
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const ratio = (Math.hypot(a.x - b.x, a.y - b.y) || 1) / pinch.current.dist;
      const base = pinch.current.zoom;
      update((s) => ({ ...s, zoom: clampZoom(base * ratio) }));
    } else if (pointers.current.size === 1) {
      update((s) => ({ ...s, x: s.x + (now.x - last.x), y: s.y + (now.y - last.y) }));
    }
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 12;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      update((s) => ({ ...s, x: s.x + move[0], y: s.y + move[1] }));
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      update((s) => ({ ...s, zoom: clampZoom(s.zoom + 0.2) }));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      update((s) => ({ ...s, zoom: clampZoom(s.zoom - 0.2) }));
    }
  };
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    update((s) => ({ ...s, zoom: clampZoom(s.zoom - e.deltaY * 0.002) }));
  };

  const scale = natural ? cropScale(natural.w, natural.h, view, state.zoom) : 1;
  const w = natural ? natural.w * scale : view;
  const h = natural ? natural.h * scale : view;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 px-6 py-4">
        <p className="text-center text-[13.5px] leading-5 text-white/70">{t('photo.cropHint')}</p>
        <div
          role="group"
          tabIndex={0}
          aria-label={t('photo.cropArea')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          onWheel={onWheel}
          style={{ width: view, height: view, touchAction: 'none' }}
          className="relative cursor-grab select-none overflow-hidden rounded-xl bg-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-white active:cursor-grabbing"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt=""
            draggable={false}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={{ width: w, height: h, left: view / 2 - w / 2 + state.x, top: view / 2 - h / 2 + state.y }}
            className="pointer-events-none absolute max-w-none"
          />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_999px_rgba(10,10,12,0.62)] ring-2 ring-white/80" />
        </div>
        <label className="flex w-full max-w-[300px] items-center gap-3 text-[13px] font-medium text-white/80">
          <span className="shrink-0">{t('photo.zoom')}</span>
          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={state.zoom}
            disabled={!natural}
            onChange={(e) => update((s) => ({ ...s, zoom: clampZoom(Number(e.target.value)) }))}
            className="h-11 w-full accent-white"
          />
        </label>
      </div>
      <div className="shrink-0 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="mb-3 text-center text-[12.5px] leading-5 text-white/55">{t('photo.cropSubmitNote')}</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex h-12 flex-1 items-center justify-center rounded-full border border-white/30 text-[15px] font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
          >
            {t('photo.cancel')}
          </button>
          <button
            type="button"
            disabled={busy || !natural}
            onClick={() => natural && onConfirm(sourceRect(natural.w, natural.h, view, state))}
            className="flex h-12 flex-[1.6] items-center justify-center rounded-full bg-white text-[15px] font-semibold text-neutral-950 transition-colors hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 disabled:opacity-40"
          >
            {busy ? t('photo.saving') : t('photo.cropSave')}
          </button>
        </div>
      </div>
    </div>
  );
}
