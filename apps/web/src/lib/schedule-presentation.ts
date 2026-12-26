export type ScheduleChangeSource = 'weekly' | 'added' | 'changed' | 'cancelled' | 'moved';

export type ScheduleChangeRow = {
  source: ScheduleChangeSource;
  chamber_name: string;
  related_chamber_name: string | null;
  related_start_min: number | null;
  related_end_min: number | null;
};

export type ScheduleChangeKind = Exclude<ScheduleChangeSource, 'weekly'>;

export type RelatedScheduleChange = {
  kind: 'moved-to' | 'moved-from' | 'time-changed-from';
  chamber: string | null;
  start_min: number;
  end_min: number;
};

export type AvailableVisitRow = {
  on_date: string;
  chamber_id: string;
  start_min: number;
  end_min: number;
  is_available: boolean;
};

/** Normalize the RPC's two-row cross-chamber representation for patient copy. */
export function scheduleChangeKind(row: ScheduleChangeRow): ScheduleChangeKind | null {
  if (row.source === 'weekly') return null;
  if (row.source === 'changed' && row.related_chamber_name && row.related_chamber_name !== row.chamber_name) {
    return 'moved';
  }
  return row.source;
}

/**
 * The old chamber row says where the session moved to; the new chamber row
 * says where it moved from. A same-chamber change only mentions the old time.
 */
export function relatedScheduleChange(row: ScheduleChangeRow): RelatedScheduleChange | null {
  if (row.related_start_min == null || row.related_end_min == null) return null;

  if (row.source === 'moved' && row.related_chamber_name) {
    return {
      kind: 'moved-to',
      chamber: row.related_chamber_name,
      start_min: row.related_start_min,
      end_min: row.related_end_min,
    };
  }

  if (row.source === 'changed' && row.related_chamber_name && row.related_chamber_name !== row.chamber_name) {
    return {
      kind: 'moved-from',
      chamber: row.related_chamber_name,
      start_min: row.related_start_min,
      end_min: row.related_end_min,
    };
  }

  if (row.source === 'changed') {
    return {
      kind: 'time-changed-from',
      chamber: null,
      start_min: row.related_start_min,
      end_min: row.related_end_min,
    };
  }

  return null;
}

/** Return the next listed sitting after the selected date/time, within loaded rows. */
export function findNextAvailableVisit<T extends AvailableVisitRow>(
  rows: T[],
  selectedDay: string,
  today: string,
  currentMinutes: number,
  chamberId: string | null,
): T | null {
  return rows
    .filter((row) => row.is_available
      && (chamberId === null || row.chamber_id === chamberId)
      && (row.on_date > selectedDay || (selectedDay === today && row.on_date === today && row.start_min > currentMinutes)))
    .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min || a.end_min - b.end_min)[0] ?? null;
}

/** Return the sitting that is happening now, or the next available sitting. */
export function findCurrentOrNextAvailableVisit<T extends AvailableVisitRow>(
  rows: T[],
  today: string,
  currentMinutes: number,
): T | null {
  return rows
    .filter((row) => row.is_available
      && (row.on_date > today || (row.on_date === today && row.end_min > currentMinutes)))
    .sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min || a.end_min - b.end_min)[0] ?? null;
}
