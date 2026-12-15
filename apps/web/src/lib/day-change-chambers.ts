/**
 * Chamber choices for one-day schedule changes (cancel / move / add extra).
 *
 * Doctor-side schedule management must see every saved, non-deleted chamber,
 * including chambers hidden from the public profile (#282). Hiding a chamber
 * only removes it from patient-facing views; it must never silently drop out
 * of the picker and cause a visit to be re-assigned to another chamber.
 */

export type ChamberInfoLike = { name: string; active: boolean };
export type DayChamberOption = { id: string; name: string; active: boolean };

/** All saved chambers as picker options. Active chambers first, then hidden ones; stable otherwise. */
export function dayEditChamberOptions(chambers: Record<string, ChamberInfoLike>): DayChamberOption[] {
  const all = Object.entries(chambers).map(([id, c]) => ({ id, name: c.name, active: c.active }));
  return [...all.filter((c) => c.active), ...all.filter((c) => !c.active)];
}

/**
 * The chamber preselected in the picker.
 * - Editing an existing visit: always its own chamber, whatever its visibility.
 * - Adding an extra visit: the first active chamber, falling back to any chamber.
 */
export function defaultDayChamberId(existingChamberId: string | null, options: DayChamberOption[]): string {
  if (existingChamberId) return existingChamberId;
  return (options.find((o) => o.active) ?? options[0])?.id ?? '';
}

/** Options to render: guarantees an existing visit's chamber is selectable even if it is missing from the list. */
export function withExistingChamber(options: DayChamberOption[], existingChamberId: string | null): DayChamberOption[] {
  if (!existingChamberId || options.some((o) => o.id === existingChamberId)) return options;
  return [...options, { id: existingChamberId, name: '—', active: false }];
}
