/**
 * Compact degree labels for the public doctor-profile hero.
 * Keep the full degree strings for the Info tab; this only shortens the hero.
 */
export function compactDoctorDegrees(degrees: readonly string[]): string[] {
  return [...new Set(
    degrees
      .flatMap((entry) => entry.split(','))
      .map((degree) => degree.replace(/\s*\([^)]*\)/g, '').trim())
      .filter(Boolean),
  )];
}
