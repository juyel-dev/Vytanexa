/**
 * Pure maths for the circular photo cropper. The image is shown "cover"-fitted inside a square
 * viewport of `view` px; `zoom` (>= 1) scales it further and (x, y) pans it from the centred position.
 */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

export type CropState = { zoom: number; x: number; y: number };

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Pixels per source pixel at the given zoom. */
export function cropScale(imgW: number, imgH: number, view: number, zoom: number): number {
  return (view / Math.min(imgW, imgH)) * clampZoom(zoom);
}

/** Keeps the image covering the whole viewport so no empty corner can be saved. */
export function clampPan(imgW: number, imgH: number, view: number, state: CropState): CropState {
  const zoom = clampZoom(state.zoom);
  const scale = cropScale(imgW, imgH, view, zoom);
  const maxX = Math.max(0, (imgW * scale - view) / 2);
  const maxY = Math.max(0, (imgH * scale - view) / 2);
  // `+ 0` turns a -0 result into 0 so callers and tests can compare plainly.
  return { zoom, x: Math.min(maxX, Math.max(-maxX, state.x)) + 0, y: Math.min(maxY, Math.max(-maxY, state.y)) + 0 };
}

/** The square of the source image that is visible in the viewport. */
export function sourceRect(imgW: number, imgH: number, view: number, state: CropState): { sx: number; sy: number; side: number } {
  const s = clampPan(imgW, imgH, view, state);
  const scale = cropScale(imgW, imgH, view, s.zoom);
  const side = view / scale;
  return { sx: imgW / 2 - (view / 2 + s.x) / scale, sy: imgH / 2 - (view / 2 + s.y) / scale, side };
}
