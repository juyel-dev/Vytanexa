-- The doctors table inherited a Bangladesh-specific field (BMDC = Bangladesh
-- Medical & Dental Council). Vytanexa is an Indian app: practitioners are
-- registered with the NMC or a State Medical Council.
ALTER TABLE doctors RENAME COLUMN bmdc_registration_no TO registration_no;
ALTER TABLE doctors ADD COLUMN registration_council TEXT;

COMMENT ON COLUMN doctors.registration_no IS 'Medical registration number (NMC / State Medical Council).';
COMMENT ON COLUMN doctors.registration_council IS 'Issuing council, e.g. NMC, WBMC (West Bengal Medical Council).';
