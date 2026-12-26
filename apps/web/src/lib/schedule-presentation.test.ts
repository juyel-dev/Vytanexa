import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findCurrentOrNextAvailableVisit,
  findNextAvailableVisit,
  relatedScheduleChange,
  scheduleChangeKind,
  type ScheduleChangeRow,
} from './schedule-presentation.ts';

const row = (overrides: Partial<ScheduleChangeRow> = {}): ScheduleChangeRow => ({
  source: 'weekly',
  chamber_name: 'Roy Cardiology Chamber',
  related_chamber_name: null,
  related_start_min: null,
  related_end_min: null,
  ...overrides,
});

test('weekly rows have no exception marker', () => {
  assert.equal(scheduleChangeKind(row()), null);
});

test('added and cancelled rows keep their source labels', () => {
  assert.equal(scheduleChangeKind(row({ source: 'added' })), 'added');
  assert.equal(scheduleChangeKind(row({ source: 'cancelled' })), 'cancelled');
});

test('cross-chamber destination changed row is normalized to moved', () => {
  assert.equal(scheduleChangeKind(row({
    source: 'changed',
    related_chamber_name: 'Dinhata Satellite Chamber',
    related_start_min: 660,
    related_end_min: 840,
  })), 'moved');
});

test('old chamber moved row points to the destination and its new time', () => {
  assert.deepEqual(relatedScheduleChange(row({
    source: 'moved',
    chamber_name: 'Dinhata Satellite Chamber',
    related_chamber_name: 'Roy Cardiology Chamber',
    related_start_min: 720,
    related_end_min: 900,
  })), {
    kind: 'moved-to',
    chamber: 'Roy Cardiology Chamber',
    start_min: 720,
    end_min: 900,
  });
});

test('new chamber row points back to the old chamber and old time', () => {
  assert.deepEqual(relatedScheduleChange(row({
    source: 'changed',
    related_chamber_name: 'Dinhata Satellite Chamber',
    related_start_min: 660,
    related_end_min: 840,
  })), {
    kind: 'moved-from',
    chamber: 'Dinhata Satellite Chamber',
    start_min: 660,
    end_min: 840,
  });
});

test('same-chamber time change mentions only the previous time', () => {
  const source = row({
    source: 'changed',
    related_chamber_name: 'Roy Cardiology Chamber',
    related_start_min: 1020,
    related_end_min: 1200,
  });
  assert.equal(scheduleChangeKind(source), 'changed');
  assert.deepEqual(relatedScheduleChange(source), {
    kind: 'time-changed-from',
    chamber: null,
    start_min: 1020,
    end_min: 1200,
  });
});

test('related copy is omitted if the old time is unavailable', () => {
  assert.equal(relatedScheduleChange(row({
    source: 'changed',
    related_chamber_name: 'Roy Cardiology Chamber',
  })), null);
});

test('next visit skips past and cancelled rows and finds the next date', () => {
  const rows = [
    { on_date: '2026-12-24', chamber_id: 'roy', start_min: 360, end_min: 480, is_available: true },
    { on_date: '2026-12-24', chamber_id: 'roy', start_min: 1320, end_min: 1380, is_available: false },
    { on_date: '2026-12-25', chamber_id: 'roy', start_min: 1080, end_min: 1200, is_available: true },
    { on_date: '2026-12-25', chamber_id: 'dinhata', start_min: 960, end_min: 1080, is_available: true },
  ];
  assert.deepEqual(findNextAvailableVisit(rows, '2026-12-24', '2026-12-24', 1380, 'roy'), rows[2]);
});

test('next visit respects selected day and chamber filter', () => {
  const rows = [
    { on_date: '2026-12-25', chamber_id: 'roy', start_min: 1080, end_min: 1200, is_available: true },
    { on_date: '2026-12-26', chamber_id: 'dinhata', start_min: 660, end_min: 840, is_available: true },
    { on_date: '2026-12-26', chamber_id: 'roy', start_min: 720, end_min: 900, is_available: true },
  ];
  assert.deepEqual(findNextAvailableVisit(rows, '2026-12-25', '2026-12-24', 1200, 'roy'), rows[2]);
  assert.equal(findNextAvailableVisit(rows, '2026-12-26', '2026-12-24', 1200, 'roy'), null);
});

test('profile preview keeps an active sitting instead of skipping to a later date', () => {
  const rows = [
    { on_date: '2026-12-25', chamber_id: 'roy', start_min: 540, end_min: 660, is_available: true },
    { on_date: '2026-12-25', chamber_id: 'dinhata', start_min: 720, end_min: 840, is_available: true },
  ];
  assert.deepEqual(findCurrentOrNextAvailableVisit(rows, '2026-12-25', 600), rows[0]);
});

test('profile preview skips ended and cancelled sittings', () => {
  const rows = [
    { on_date: '2026-12-25', chamber_id: 'roy', start_min: 540, end_min: 600, is_available: true },
    { on_date: '2026-12-25', chamber_id: 'dinhata', start_min: 720, end_min: 840, is_available: false },
    { on_date: '2026-12-26', chamber_id: 'roy', start_min: 600, end_min: 720, is_available: true },
  ];
  assert.deepEqual(findCurrentOrNextAvailableVisit(rows, '2026-12-25', 600), rows[2]);
});

test('profile preview returns null when no upcoming or active sitting exists', () => {
  const rows = [
    { on_date: '2026-12-25', chamber_id: 'roy', start_min: 540, end_min: 600, is_available: true },
    { on_date: '2026-12-26', chamber_id: 'dinhata', start_min: 720, end_min: 840, is_available: false },
  ];
  assert.equal(findCurrentOrNextAvailableVisit(rows, '2026-12-25', 600), null);
});
