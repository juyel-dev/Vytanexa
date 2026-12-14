import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chamberPayload,
  changesRegistration,
  diffProfile,
  draftFromChamber,
  draftFromProfile,
  editErrorKey,
  emptyChamberDraft,
  parseList,
  validateChamber,
  validateDraft,
  type DoctorEditData,
} from './doctor-edit.ts';

const profile: DoctorEditData = {
  id: 'd1',
  slug: 'dr-one',
  name_translations: { en: 'Dr One', bn: 'ডা. ওয়ান' },
  bio_translations: { en: 'Hello' },
  photo_url: null,
  category_id: 'c1',
  degree: ['MBBS', 'MD'],
  expertise_tags: [],
  treats_conditions: [],
  languages: ['English'],
  experience_years: 10,
  whatsapp_number: null,
  registration_no: 'WB-111',
  registration_council: 'WBMC',
  verification_status: 'verified',
  registration_unverified: false,
  hidden_by_doctor: false,
};

test('parseList trims, drops empties and duplicates, accepts commas and new lines', () => {
  assert.deepEqual(parseList(' MBBS, MD ,, MBBS\nDNB '), ['MBBS', 'MD', 'DNB']);
  assert.deepEqual(parseList('   '), []);
});

test('an untouched draft produces no changes', () => {
  assert.deepEqual(diffProfile(profile, draftFromProfile(profile)), {});
});

test('only changed fields and languages are sent', () => {
  const d = draftFromProfile(profile);
  d.names.hi = 'डॉ. वन';
  d.experience = '12';
  d.degree = 'MBBS, MD, DM';
  assert.deepEqual(diffProfile(profile, d), {
    name_translations: { hi: 'डॉ. वन' },
    degree: ['MBBS', 'MD', 'DM'],
    experience_years: 12,
  });
});

test('clearing a language or a value is sent explicitly', () => {
  const d = draftFromProfile(profile);
  d.names.bn = '';
  d.experience = '';
  d.registrationCouncil = '';
  assert.deepEqual(diffProfile(profile, d), {
    name_translations: { bn: '' },
    experience_years: null,
    registration_council: null,
  });
});

test('registration change is detected', () => {
  const d = draftFromProfile(profile);
  d.registrationNo = 'WB-999';
  assert.equal(changesRegistration(diffProfile(profile, d)), true);
  assert.equal(changesRegistration({ degree: ['MBBS'] }), false);
});

test('validateDraft checks name, experience and registration', () => {
  const d = draftFromProfile(profile);
  assert.equal(validateDraft(d), null);
  assert.equal(validateDraft({ ...d, names: { ...d.names, en: ' ' } }), 'nameRequired');
  assert.equal(validateDraft({ ...d, experience: '81' }), 'experienceInvalid');
  assert.equal(validateDraft({ ...d, experience: '2.5' }), 'experienceInvalid');
  assert.equal(validateDraft({ ...d, registrationNo: 'ab' }), 'registrationInvalid');
});

test('chamber details validation and payload do not manage timing', () => {
  const d = emptyChamberDraft(true);
  assert.equal(validateChamber(d), 'missingRequired');
  d.name = ' Main ';
  d.locationId = 'l1';
  d.address = '1 Road';
  d.fee = '400';
  assert.equal(validateChamber(d), null);
  assert.deepEqual(chamberPayload(d), {
    chamber_name: 'Main', location_id: 'l1', address_line: '1 Road',
    phone: null, whatsapp_number: null, map_link: null, consultation_fee: 400,
    is_primary: true, is_active: true,
  });
  assert.deepEqual(chamberPayload(d, { initializeSchedule: true }), {
    chamber_name: 'Main', location_id: 'l1', address_line: '1 Road',
    phone: null, whatsapp_number: null, map_link: null, consultation_fee: 400,
    is_primary: true, is_active: true, schedule: [],
  });
  assert.equal(validateChamber({ ...d, fee: '-5' }), 'invalidFee');
});

test('editing a chamber with more than 14 legacy timing rows leaves timing untouched', () => {
  const legacySchedule = Array.from({ length: 21 }, (_, i) => ({
    day: (['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const)[i % 7]!,
    open: '09:00', close: '10:00',
  }));
  const draft = draftFromChamber({
    id: 'c', chamber_name: 'A', location_id: 'l', address_line: 'x', phone: '9876543210', whatsapp_number: null,
    map_link: null, consultation_fee: 500, schedule: legacySchedule, is_primary: false, is_active: true,
  });
  assert.equal(draft.fee, '500');
  assert.equal('slots' in draft, false);
  assert.equal('schedule' in chamberPayload(draft), false);
});

test('database errors map to keys, unknown ones to generic', () => {
  assert.equal(editErrorKey('invalid_schedule'), 'invalidSchedule');
  assert.equal(editErrorKey('too_many_chambers'), 'tooManyChambers');
  assert.equal(editErrorKey('boom'), 'generic');
  assert.equal(editErrorKey(undefined), 'generic');
});
