import assert from 'node:assert/strict';
import test from 'node:test';
import { compactDoctorDegrees, hasLongNameWord } from './doctor-profile-presentation.ts';

test('shows compact degree abbreviations without parenthetical specialties', () => {
  assert.deepEqual(
    compactDoctorDegrees(['MBBS', 'MD (General Medicine)', 'DM (Neurology)']),
    ['MBBS', 'MD', 'DM'],
  );
});

test('splits a comma-separated degree entry into compact credentials', () => {
  assert.deepEqual(
    compactDoctorDegrees(['MBBS, MD (General Medicine), DM (Neurology)']),
    ['MBBS', 'MD', 'DM'],
  );
});

test('trims empty labels and removes duplicates without changing order', () => {
  assert.deepEqual(
    compactDoctorDegrees([' MBBS ', '', 'MD (Medicine)', 'MBBS']),
    ['MBBS', 'MD'],
  );
});

test('flags names with a word too wide for the side-by-side hero', () => {
  assert.equal(hasLongNameWord('Dr. Subhajit Chowdhury'), false);
  assert.equal(hasLongNameWord('Dr. Subrahmanyam Bandyopadhyaya'), true);
});
