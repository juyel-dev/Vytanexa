CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

BEGIN;
SELECT plan(3);

SELECT has_column('public', 'doctors', 'registration_no', 'doctors.registration_no exists');
SELECT has_column('public', 'doctors', 'registration_council', 'doctors.registration_council exists');
SELECT hasnt_column('public', 'doctors', 'bmdc_registration_no', 'Bangladesh-specific BMDC column is gone');

SELECT * FROM finish();
ROLLBACK;
