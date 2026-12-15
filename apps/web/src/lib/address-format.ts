/**
 * One display string for a chamber address.
 *
 * Doctors type the street line, and the saved area (e.g. "Cooch Behar") is
 * appended on screen. If the doctor already typed the area, or typed the same
 * place twice, the result used to read "Rajbari Road, Cooch Behar, Cooch Behar".
 * This trims, drops empty parts, removes repeats (case-insensitive) and only
 * adds the area when no part of the line already says it.
 */
export function formatAddress(addressLine: string | null | undefined, areaLabel?: string | null): string {
  const parts = String(addressLine ?? '')
    .split(/[,\n]+/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const area = String(areaLabel ?? '').replace(/\s+/g, ' ').trim();
  if (area && !parts.join(', ').toLocaleLowerCase('en').includes(area.toLocaleLowerCase('en'))) parts.push(area);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const key = part.toLocaleLowerCase('en');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }
  return out.join(', ');
}
