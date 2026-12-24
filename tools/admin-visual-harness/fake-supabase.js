// Minimal fake Supabase (auth + PostgREST) so the admin app renders locally
// for visual baselines. Local audit tooling only — serves mock rows, holds
// no secrets, and is driven by run.mjs (which also forges the session
// cookie for the fake user). Unknown tables return []; add rows to ROWS
// below to populate a page. PostgREST filters/embeds are ignored: rows are
// returned as stored, so put embedded shapes (e.g. subscription_plans:{})
// directly on the row.
const http = require('http');
const USER = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'juyel@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const ADMIN = { id: USER.id, name: 'Juyel', role: 'super_admin', permissions: {}, is_active: true };
const tx = (bn, en) => ({ bn, en, hi: en });
const pick = (arr, i) => arr[i % arr.length];
const dayKey = (d) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getUTCDay()];
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
// The four doctors get hand-written realistic profiles; everyone else keeps
// the generated rows further down. Chamber ids stay ch<i>/ch<i>-b so the
// weekly RPC rows below can point at them.
const realisticDoctors = [
  {
    id: 'd0', slug: 'doctor-0', full_name: 'Dr. Anindita Roy', name: 'Dr. Anindita Roy',
    name_translations: tx('ডাঃ অনিন্দিতা রায়', 'Dr. Anindita Roy'),
    degree: ['MBBS', 'MD (Cardiology)'], languages: ['bn', 'en', 'hi'],
    expertise_tags: ['Heart failure care', 'Blood pressure', 'ECG & echo'],
    treats_conditions: ['Hypertension', 'Chest pain', 'Heart disease'],
    photo_url: '/seed/doctors/dr-anindita-roy-cardiology.svg',
    categories: { id: 'c0', slug: 'cardiology', name_translations: tx('হৃদরোগ', 'Cardiology') },
    category_id: 'c0',
    chambers: [
      {
        id: 'ch0', chamber_name: 'Roy Cardiology Chamber', address_line: 'Sunity Road, Near Cooch Behar Station, Cooch Behar', latitude: 26.3259, longitude: 89.4467, map_link: null,
        phone: '9434012345', whatsapp_number: '9434012345',
        schedule: [{ day: 'mon', open: '10:00', close: '13:00' }, { day: 'tue', open: '10:00', close: '13:00' }, { day: 'wed', open: '17:00', close: '20:00' }],
        consultation_fee: 500, is_primary: true, display_order: 0, location_id: 'loc-cooch-town', updated_at: '2026-12-20T00:00:00Z',
        chamber_photos: [
          { id: 'php0s', kind: 'signboard', storage_path: 'seed/chambers/dr-anindita-roy-cardiology-signboard.svg' },
          { id: 'php0e', kind: 'entrance', storage_path: 'seed/chambers/dr-anindita-roy-cardiology-entrance.svg' },
          { id: 'php0i', kind: 'inside', storage_path: 'seed/chambers/dr-anindita-roy-cardiology-inside.svg' },
        ],
      },
      {
        id: 'ch0-b', chamber_name: 'Dinhata Satellite Chamber', address_line: 'College Road, Dinhata, Cooch Behar', latitude: 26.1336, longitude: 89.4712, map_link: 'https://maps.google.com/?q=Dinhata+Cooch+Behar',
        phone: '9434023456', whatsapp_number: '9434023456',
        schedule: [{ day: 'sat', open: '11:00', close: '14:00' }, { day: 'sun', open: '11:00', close: '14:00' }],
        consultation_fee: 400, is_primary: false, display_order: 1, location_id: 'loc-cooch', updated_at: '2026-12-18T00:00:00Z',
        chamber_photos: [],
      },
    ],
    doctor_hospital_links: [
      { id: 'link0', role: 'Consultant Cardiologist', hospitals: { id: 'h0', slug: 'hospital-0', name_translations: tx('সদর হাসপাতাল 1', 'Sadar Hospital 1'), cover_image_url: '/seed/hospitals/coochbehar-city-hospital.svg', address_line: 'Hospital Road, Cooch Behar', location_id: 'loc-cooch' } },
    ],
    primary_location_name: 'কোচবিহার', primary_chamber_name: 'Roy Cardiology Chamber',
    verification_status: 'verified', is_available: true, is_active: true, is_featured: true,
    rating_avg: 4.6, rating_count: 128, subscription_tier: 'pro', experience_years: 14,
    registration_no: 'WBMC-31245', registration_council: 'West Bengal Medical Council',
    whatsapp_number: '9434012345', consultation_fee_min: 400, consultation_fee_max: 500,
    created_at: '2024-03-10T00:00:00Z', deleted_at: null,
  },
  {
    id: 'd1', slug: 'doctor-1', full_name: 'Dr. Sourav Basak', name: 'Dr. Sourav Basak',
    name_translations: tx('ডাঃ সৌরভ বসাক', 'Dr. Sourav Basak'),
    degree: ['MBBS', 'MS (Ortho)'], languages: ['bn', 'en'],
    expertise_tags: ['Joint replacement', 'Sports injury'], treats_conditions: ['Fracture care', 'Back pain', 'Arthritis'],
    photo_url: '/seed/doctors/dr-sourav-basak-orthopedics.svg',
    categories: { id: 'c3', slug: 'orthopedics', name_translations: tx('অর্থোপেডিকস', 'Orthopedics') },
    category_id: 'c3',
    chambers: [
      {
        id: 'ch1', chamber_name: 'Basak Orthopaedics Chamber', address_line: 'Siliguri Junction Road, Siliguri', latitude: 26.7271, longitude: 88.3953, map_link: null,
        phone: '9435034567', whatsapp_number: '9435034567',
        schedule: [{ day: 'mon', open: '09:00', close: '12:00' }, { day: 'wed', open: '09:00', close: '12:00' }, { day: 'fri', open: '17:00', close: '20:00' }],
        consultation_fee: 600, is_primary: true, display_order: 0, location_id: 'loc-siliguri', updated_at: '2026-12-22T00:00:00Z',
        chamber_photos: [
          { id: 'php1s', kind: 'signboard', storage_path: 'seed/chambers/dr-sourav-basak-orthopedics-signboard.svg' },
          { id: 'php1e', kind: 'entrance', storage_path: 'seed/chambers/dr-sourav-basak-orthopedics-entrance.svg' },
          { id: 'php1i', kind: 'inside', storage_path: 'seed/chambers/dr-sourav-basak-orthopedics-inside.svg' },
        ],
      },
    ],
    doctor_hospital_links: [],
    primary_location_name: 'শিলিগুড়ি', primary_chamber_name: 'Basak Orthopaedics Chamber',
    verification_status: 'verified', is_available: true, is_active: true, is_featured: false,
    rating_avg: 4.4, rating_count: 86, subscription_tier: 'basic', experience_years: 11,
    registration_no: 'WBMC-29871', registration_council: 'West Bengal Medical Council',
    whatsapp_number: '9435034567', consultation_fee_min: 600, consultation_fee_max: 600,
    created_at: '2024-07-01T00:00:00Z', deleted_at: null,
  },
  {
    id: 'd2', slug: 'doctor-2', full_name: 'Dr. Rina Paul', name: 'Dr. Rina Paul',
    name_translations: tx('ডাঃ রিনা পল', 'Dr. Rina Paul'),
    degree: ['MBBS', 'MD (Dermatology)'], languages: ['bn', 'en', 'hi'],
    expertise_tags: ['Acne care', 'Hair fall solutions'], treats_conditions: ['Eczema', 'Psoriasis', 'Skin allergy'],
    photo_url: '/seed/doctors/dr-rina-paul-dermatology.svg',
    categories: { id: 'c6', slug: 'dermatology', name_translations: tx('চর্মরোগ', 'Dermatology') },
    category_id: 'c6',
    chambers: [
      {
        id: 'ch2', chamber_name: 'Paul Dermatology Chamber', address_line: 'Sevoke Road, Siliguri', latitude: 26.7106, longitude: 88.4281, map_link: null,
        phone: '9436045678', whatsapp_number: '9436045678',
        schedule: [{ day: 'tue', open: '17:00', close: '20:00' }, { day: 'thu', open: '17:00', close: '20:00' }, { day: 'sat', open: '10:00', close: '13:00' }],
        consultation_fee: 700, is_primary: true, display_order: 0, location_id: 'loc-siliguri', updated_at: '2026-12-15T00:00:00Z',
        chamber_photos: [
          { id: 'php2s', kind: 'signboard', storage_path: 'seed/chambers/dr-rina-paul-dermatology-signboard.svg' },
          { id: 'php2e', kind: 'entrance', storage_path: 'seed/chambers/dr-rina-paul-dermatology-entrance.svg' },
          { id: 'php2i', kind: 'inside', storage_path: 'seed/chambers/dr-rina-paul-dermatology-inside.svg' },
        ],
      },
    ],
    doctor_hospital_links: [],
    primary_location_name: 'শিলিগুড়ি', primary_chamber_name: 'Paul Dermatology Chamber',
    verification_status: 'verified', is_available: true, is_active: true, is_featured: true,
    rating_avg: 4.8, rating_count: 204, subscription_tier: 'premium', experience_years: 9,
    registration_no: 'WBMC-45120', registration_council: 'West Bengal Medical Council',
    whatsapp_number: '9436045678', consultation_fee_min: 700, consultation_fee_max: 700,
    created_at: '2025-01-15T00:00:00Z', deleted_at: null,
  },
  {
    id: 'd3', slug: 'doctor-3', full_name: 'Dr. Arindam Barman', name: 'Dr. Arindam Barman',
    name_translations: tx('ডাঃ অরিন্দম বর্মন', 'Dr. Arindam Barman'),
    degree: ['MBBS', 'MS (ENT)'], languages: ['bn', 'en'],
    expertise_tags: ['Ear surgery'], treats_conditions: ['Hearing loss'],
    photo_url: '/seed/doctors/dr-arindam-barman-ent.svg',
    categories: { id: 'c7', slug: 'ent', name_translations: tx('নাক-কান-গলা', 'ENT') },
    category_id: 'c7',
    chambers: [
      {
        id: 'ch3', chamber_name: 'Barman ENT Chamber', address_line: 'Station Road, Cooch Behar', latitude: 26.3259, longitude: 89.4467, map_link: null,
        phone: '9437056789', whatsapp_number: '9437056789',
        schedule: [{ day: 'thu', open: '10:00', close: '13:00' }],
        consultation_fee: 450, is_primary: true, display_order: 0, location_id: 'loc-cooch', updated_at: '2026-12-10T00:00:00Z',
        chamber_photos: [
          { id: 'php3s', kind: 'signboard', storage_path: 'seed/chambers/dr-arindam-barman-ent-signboard.svg' },
          { id: 'php3e', kind: 'entrance', storage_path: 'seed/chambers/dr-arindam-barman-ent-entrance.svg' },
          { id: 'php3i', kind: 'inside', storage_path: 'seed/chambers/dr-arindam-barman-ent-inside.svg' },
        ],
      },
    ],
    doctor_hospital_links: [],
    primary_location_name: 'কোচবিহার', primary_chamber_name: 'Barman ENT Chamber',
    verification_status: 'verified', is_available: false, is_active: true, is_featured: false,
    rating_avg: 4.1, rating_count: 37, subscription_tier: 'free', experience_years: 7,
    registration_no: 'WBMC-50231', registration_council: 'West Bengal Medical Council',
    whatsapp_number: '9437056789', consultation_fee_min: 450, consultation_fee_max: 450,
    created_at: '2025-06-01T00:00:00Z', deleted_at: null,
  },
];
const fakeChamber = (doctorIdx) => ({
  id: `ch${doctorIdx}`,
  chamber_name: 'Main Chamber',
  address_line: 'Main Road, Cooch Behar',
  latitude: null, longitude: null, map_link: null,
  phone: '9800000000', whatsapp_number: '9800000000',
  schedule: [{ day: 'mon', open: '10:00', close: '13:00' }, { day: 'tue', open: '10:00', close: '13:00' }, { day: 'wed', open: '17:00', close: '20:00' }],
  consultation_fee: 500, is_primary: true, display_order: 0, location_id: 'loc-cooch',
  updated_at: '2026-12-01T00:00:00Z', chamber_photos: [],
});
// Weekly sessions are derived from each doctor's chamber schedule so the
// Chambers tab's weekly rows and the patient day-view always agree.
const WEEKDAY_ISO = { sun: 7, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const DOCTORS = [
  ...realisticDoctors,
  ...[...Array(8)].map((_, k) => {
    const i = k + 4;
    return {
      id: `d${i}`, slug: `doctor-${i}`, full_name: `Dr. Name Surname ${i + 1}`, name: `Dr. Name Surname ${i + 1}`,
      name_translations: tx(`ডাঃ নাম ${i + 1}`, `Dr. Name ${i + 1}`),
      degree: ['MBBS'], languages: ['bn', 'en'], expertise_tags: [], treats_conditions: [],
      photo_url: null, category_id: `c${i % 9}`,
      categories: { id: `c${i % 9}`, slug: 'general', name_translations: tx('সাধারণ', 'General') },
      chambers: [fakeChamber(i)], doctor_hospital_links: [],
      primary_location_name: pick(['কোচবিহার', 'শিলিগুড়ি'], i), primary_chamber_name: 'Main Chamber',
      verification_status: ['verified', 'pending', 'rejected'][i % 3],
      is_available: i % 5 !== 0, is_active: true, is_featured: i % 4 === 0,
      rating_avg: 3.5 + (i % 3) * 0.4, rating_count: i * 11,
      subscription_tier: ['free', 'basic', 'pro', 'premium'][i % 4],
      experience_years: 5 + i, created_at: '2026-02-01T00:00:00Z', deleted_at: null,
    };
  }),
];
const SESSIONS = DOCTORS.flatMap((d) =>
  d.chambers.flatMap((c) =>
    (c.schedule ?? []).map((s, n) => ({
      id: `s-${d.id}-${c.id}-${n}`,
      doctor_id: d.id, chamber_id: c.id, weekday: WEEKDAY_ISO[s.day],
      start_min: toMin(s.open), end_min: toMin(s.close),
      effective_from: '1900-01-01', effective_to: '9999-12-31', is_active: true,
    }))
  )
);
// Dates relative to IST today so day-view always lands on real weekly days.
const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
const shiftDate = (key, days) => new Date(Date.parse(`${key}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
const isoWeekday = (key) => { const d = new Date(`${key}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };
const nextOnWeekday = (from, weekday, weeksAhead = 0) =>
  shiftDate(from, ((weekday - isoWeekday(from) + 7) % 7) + weeksAhead * 7);
const T0 = istToday();
const istMinutesNow = () => {
  const d = new Date(Date.now() + 330 * 60000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};
const todayStart = Math.min(istMinutesNow() + 30, 1320);
const EXCEPTIONS = [
  // A live extra sitting today so the "running late" badge and today's visit
  // card are visible no matter what time of day the harness is opened.
  { id: 'x-today', doctor_id: 'd0', on_date: T0, kind: 'add', session_id: null, chamber_id: 'ch0', start_min: todayStart, end_min: Math.min(todayStart + 60, 1410), note: 'Extra sitting today', created_at: `${T0}T05:30:00Z` },
  // d0: cancel Monday, shift Wednesday later, move Saturday to the main
  // chamber, add a Friday evening session — all five sources in one window.
  { id: 'x0', doctor_id: 'd0', on_date: nextOnWeekday(T0, 1), kind: 'cancel', session_id: 's-d0-ch0-0', chamber_id: null, start_min: null, end_min: null, note: 'Planned leave', created_at: `${T0}T06:00:00Z` },
  { id: 'x1', doctor_id: 'd0', on_date: nextOnWeekday(T0, 3), kind: 'change', session_id: 's-d0-ch0-2', chamber_id: 'ch0', start_min: 1080, end_min: 1260, note: 'Evening clinic extended', created_at: `${T0}T06:30:00Z` },
  { id: 'x2', doctor_id: 'd0', on_date: nextOnWeekday(T0, 6), kind: 'change', session_id: 's-d0-ch0-b-0', chamber_id: 'ch0', start_min: 720, end_min: 900, note: 'Saturday camp shifted to main chamber', created_at: `${T0}T07:00:00Z` },
  { id: 'x3', doctor_id: 'd0', on_date: nextOnWeekday(T0, 5), kind: 'add', session_id: null, chamber_id: 'ch0', start_min: 1080, end_min: 1200, note: 'Extra Friday evening sitting', created_at: `${T0}T07:30:00Z` },
  // d1 & d2: a couple of one-day changes for cross-doctor comparison.
  { id: 'x4', doctor_id: 'd1', on_date: nextOnWeekday(T0, 1), kind: 'cancel', session_id: 's-d1-ch1-0', chamber_id: null, start_min: null, end_min: null, note: 'Conference', created_at: `${T0}T08:00:00Z` },
  { id: 'x5', doctor_id: 'd1', on_date: nextOnWeekday(T0, 4), kind: 'add', session_id: null, chamber_id: 'ch1', start_min: 1020, end_min: 1140, note: 'Extra Thursday sitting', created_at: `${T0}T08:30:00Z` },
  { id: 'x6', doctor_id: 'd2', on_date: nextOnWeekday(T0, 3), kind: 'change', session_id: 's-d2-ch2-0', chamber_id: 'ch2', start_min: 1080, end_min: 1230, note: 'Room change', created_at: `${T0}T09:00:00Z` },
];
const REVIEWS = [
  { id: 'rev0', entity_type: 'doctor', entity_id: 'd0', reviewer_name: 'Sabita Das', rating: 5, review_text: 'খুব যত্ন নিয়ে দেখেছেন, সময়মতো চেম্বারে পেয়েছি।', admin_reply: 'ধন্যবাদ, আপনার মতামতের জন্য।', status: 'approved', created_at: '2026-12-18T11:20:00Z' },
  { id: 'rev1', entity_type: 'doctor', entity_id: 'd0', reviewer_name: 'Rahul Sarkar', rating: 4, review_text: 'সাইনাসের চিকিৎসা ভালো হয়েছে। অপেক্ষার সময় একটু বেশি ছিল।', admin_reply: null, status: 'approved', created_at: '2026-12-14T16:40:00Z' },
  { id: 'rev2', entity_type: 'doctor', entity_id: 'd0', reviewer_name: 'Moushumi Roy', rating: 5, review_text: 'কানের ব্যথা নিয়ে গিয়েছিলাম, খুব স্পষ্ট করে বুঝিয়ে দিয়েছেন।', admin_reply: null, status: 'approved', created_at: '2026-12-09T09:10:00Z' },
  { id: 'rev3', entity_type: 'doctor', entity_id: 'd0', reviewer_name: 'Anupam Dey', rating: 3, review_text: 'চেম্বারের সময় বদলানোর আগে জানানো হয়নি।', admin_reply: null, status: 'pending', created_at: '2026-12-22T13:05:00Z' },
  { id: 'rev4', entity_type: 'doctor', entity_id: 'd1', reviewer_name: 'Tapan Biswas', rating: 5, review_text: 'হাঁটুর ব্যথায় অনেক স্বস্তি পেয়েছি।', admin_reply: null, status: 'approved', created_at: '2026-12-20T15:30:00Z' },
  { id: 'rev5', entity_type: 'hospital', entity_id: 'h0', reviewer_name: 'Nila Bhattacharya', rating: 4, review_text: 'পরিষ্কার পরিচ্ছন্ন এবং সেবা ভালো।', admin_reply: null, status: 'pending', created_at: '2026-12-21T10:00:00Z' },
];
const ROWS = {
  admin_users: [ADMIN],
  app_settings: [{ id: 'settings-1', logo_url: null, favicon_url: null, homepage_settings: null, theme_colors: {} }],
  categories: [...Array(9)].map((_, i) => ({ id: `c${i}`, slug: ['cardiology','neurology','pediatrics','orthopedics','dermatology','gynecology','psychiatry','ent','general-medicine'][i], name_translations: tx(['হৃদরোগ','স্নায়ুরোগ','শিশুরোগ','অস্থিরোগ','চর্মরোগ','স্ত্রীরোগ','মনোরোগ','নাক-কান-গলা','সাধারণ চিকিৎসা'][i],['Cardiology','Neurology','Pediatrics','Orthopedics','Dermatology','Gynecology','Psychiatry','ENT','General Medicine'][i]), icon_key: 'heart', icon: '🩺', display_order: i, is_active: i !== 6, is_visible_home: i % 3 !== 2, search_keywords: [], doctor_count: 12 + i * 3, created_at: '2026-01-01T00:00:00Z', deleted_at: null })),
  locations: [
    { id: 'loc-wb', type: 'state', parent_id: null, slug: 'west-bengal', name_translations: tx('পশ্চিমবঙ্গ', 'West Bengal'), is_active: true, display_order: 0 },
    { id: 'loc-as', type: 'state', parent_id: null, slug: 'assam', name_translations: tx('আসাম', 'Assam'), is_active: true, display_order: 1 },
    { id: 'loc-cooch', type: 'district', parent_id: 'loc-wb', slug: 'cooch-behar', name_translations: tx('কোচবিহার', 'Cooch Behar'), is_active: true, display_order: 0 },
    { id: 'loc-siliguri', type: 'district', parent_id: 'loc-wb', slug: 'siliguri', name_translations: tx('শিলিগুড়ি', 'Siliguri'), is_active: true, display_order: 1 },
    { id: 'loc-guwahati', type: 'district', parent_id: 'loc-as', slug: 'kamrup', name_translations: tx('কামরূপ', 'Kamrup'), is_active: true, display_order: 0 },
    { id: 'loc-cooch-town', type: 'sub_district', parent_id: 'loc-cooch', slug: 'cooch-behar-town', name_translations: tx('কোচবিহার শহর', 'Cooch Behar Town'), is_active: true, display_order: 0 },
  ],
  hospitals: [...Array(12)].map((_, i) => ({ id: `h${i}`, slug: `hospital-${i}`, name_translations: tx(`সদর হাসপাতাল ${i + 1}`, `Sadar Hospital ${i + 1}`), name: `Sadar Hospital ${i + 1}`, type: pick(['hospital', 'clinic', 'diagnostic'], i), cover_image_url: null, location_name: pick(['কোচবিহার', 'শিলিগুড়ি', 'গুয়াহাটি'], i), location_id: pick(['loc-cooch', 'loc-siliguri', 'loc-guwahati'], i), has_emergency_dept: i % 3 === 0, verification_status: ['verified', 'pending', 'rejected'][i % 3], is_active: i % 4 !== 0, is_featured: i % 4 === 0, is_trending: i % 5 === 0, rating_avg: 3.5 + (i % 3) * 0.5, rating_count: i * 7, district: 'Siliguri', subscription_tier: ['free', 'basic', 'pro'][i % 3], phone: '9800000000', created_at: '2026-02-01T00:00:00Z', deleted_at: null })),
  doctors: DOCTORS,
  chamber_sessions: SESSIONS,
  chamber_session_exceptions: EXCEPTIONS,
  chamber_photos: DOCTORS.flatMap((d) => d.chambers.flatMap((c) => (c.chamber_photos ?? []).map((p) => ({ ...p, chamber_id: c.id, doctor_id: d.id, created_at: '2026-12-01T00:00:00Z' })))),
  doctor_day_status: [{ id: 'dds0', doctor_id: 'd0', on_date: T0, kind: 'late', late_minutes: 20, note: 'Running 20 minutes behind schedule', updated_at: `${T0}T09:00:00Z` }],
  doctor_schedule_confirmations: [{ id: 'dsc0', doctor_id: 'd0', confirmed_at: new Date(Date.now() - 3600000).toISOString(), created_at: `${T0}T06:00:00Z` }],
  symptoms: [...Array(8)].map((_, i) => ({ id: `s${i}`, slug: `symptom-${i}`, title_translations: tx(['জ্বর','মাথাব্যথা','কাশি','বুকে ব্যথা','পেটব্যথা','বমি','ক্লান্তি','শ্বাসকষ্ট'][i],['Fever','Headache','Cough','Chest pain','Stomach ache','Vomiting','Fatigue','Breathlessness'][i]), description_translations: {}, is_emergency: i === 3 || i === 7, is_active: i !== 5, display_order: i, common_causes_translations: [], when_to_see_doctor_translations: [], updated_at: '2026-03-01T00:00:00Z', symptom_categories: [{ category_id: 'c0', display_order: 0 }], deleted_at: null })),
  leads: [...Array(10)].map((_, i) => ({ id: `l${i}`, lead_type: ['doctor_listing','hospital_listing','support'][i % 3], full_name: `Visitor ${i + 1}`, phone: '980000000' + i, email: `visitor${i}@example.com`, message: 'Example lead message for visual baseline.', status: ['new','contacted','closed'][i % 3], created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z', deleted_at: null })),
  articles: [...Array(8)].map((_, i) => ({ id: `a${i}`, slug: `article-${i}`, title_translations: tx(['স্বাস্থ্য টিপস ' + (i + 1), 'ডায়াবেটিস নিয়ন্ত্রণ', 'হার্ট ভালো রাখার উপায়'][i % 3], 'Health article ' + (i + 1)), cover_image_url: null, category: pick(['general-health', 'heart', 'diabetes'], i), body_html: '<p>Example body</p>', tags: ['health'], is_published: i % 3 !== 2, view_count: i * 320, published_at: i % 3 !== 2 ? '2026-11-01T10:00:00Z' : null, created_at: '2026-10-0' + (1 + i % 9) + 'T10:00:00Z', deleted_at: null })),
  custom_pages: [...Array(5)].map((_, i) => ({ id: `p${i}`, slug: ['privacy-policy', 'terms', 'about-us', 'contact', 'faq'][i], title: ['Privacy Policy', 'Terms of Use', 'About Us', 'Contact', 'FAQ'][i], blocks: [], is_published: i % 3 !== 2, show_in_menu: i % 2 === 0, menu_order: i, menu_icon: null, meta_title: null, meta_description: null, og_image: null, submission_count: i * 2, updated_at: '2026-11-0' + (1 + i) + 'T10:00:00Z', created_at: '2026-10-01T10:00:00Z' })),
  polls: [...Array(6)].map((_, i) => ({ id: `pol${i}`, question: ['আপনি কি নিয়মিত স্বাস্থ্য পরীক্ষা করান?', 'সাধারণ চিকিৎসকের ফি কত হওয়া উচিত?', 'অনলাইন অ্যাপয়েন্টমেন্ট ব্যবহার করেন?'][i % 3], status: pick(['active', 'closed'], i), is_active: true, expires_at: i % 2 ? '2027-01-01T00:00:00Z' : null, total_votes: 40 + i * 37, poll_options: [{ id: `po${i}a`, option_text: 'হ্যাঁ' }, { id: `po${i}b`, option_text: 'না' }], created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
  ads: [...Array(6)].map((_, i) => ({ id: `ad${i}`, sponsor_name: `Sponsor ${i + 1}`, image_url: 'https://example.com/ad.jpg', placement: pick(['homepage_banner', 'native_feed'], i), is_active: i % 4 !== 3, impressions: 1000 + i * 500, clicks: 40 + i * 13, starts_at: '2026-11-01', ends_at: '2026-12-31', display_order: i })),
  subscription_plans: ['free', 'basic', 'pro', 'premium'].map((tier, i) => ({ id: `plan-${tier}`, tier, name_translations: tx(tier, tier), price_monthly: [0, 499, 1499, 3999][i], price_yearly: [0, 4999, 14999, 39999][i], benefits: { featured_listing: i > 0, analytics_access: i > 1 }, applies_to: ['doctor', 'hospital'], is_active: true })),
  subscriptions: [...Array(8)].map((_, i) => ({ id: `sub${i}`, entity_type: pick(['doctor', 'hospital'], i), entity_id: `d${i}`, entity_name: `Entity ${i + 1}`, plan_id: `plan-${pick(['basic', 'pro', 'premium'], i)}`, subscription_plans: { tier: pick(['basic', 'pro', 'premium'], i), name_translations: tx('Pro', 'Pro') }, status: pick(['active', 'active', 'expired'], i), expires_at: '2027-0' + (1 + (i % 9)) + '-15T00:00:00Z', created_at: '2026-01-15T00:00:00Z' })),
  blood_donors: [...Array(8)].map((_, i) => ({ id: `bd${i}`, name: `Donor ${i + 1}`, phone: '980000000' + i, blood_group: pick(['A+', 'B+', 'O+', 'AB+', 'O-'], i), location_id: 'loc-cooch', last_donated_at: '2026-09-01', verification_status: pick(['verified', 'pending', 'suspended'], i), is_active: true, created_at: '2026-10-01T00:00:00Z' })),
  blood_bank_inventory: [...Array(8)].map((_, i) => ({ id: `bbi${i}`, hospital_id: `h${i % 3}`, blood_group: pick(['A+', 'B+', 'O+', 'AB+'], i), stock_level: pick(['adequate', 'low', 'critical'], i), updated_at: '2026-11-01T00:00:00Z' })),
  ambulance_services: [...Array(6)].map((_, i) => ({ id: `amb${i}`, name_translations: tx(`সিটি অ্যাম্বুলেন্স ${i + 1}`, `City Ambulance ${i + 1}`), phone: '980000000' + i, whatsapp_number: '980000000' + i, location_id: 'loc-cooch', hospital_id: i % 2 ? `h${i}` : null, vehicle_count: 1 + (i % 3), rate_per_km: 30 + i * 5, coverage_km: 25 + i * 5, is_icu_equipped: i % 3 === 0, is_24x7: i % 2 === 0, verification_status: pick(['verified', 'pending'], i), is_active: true })),
  notifications: [...Array(6)].map((_, i) => ({ id: `n${i}`, title: `Notification ${i + 1}`, body: 'Example notification body for visual baseline.', type: 'broadcast', is_read: i % 3 === 0, created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  pushes: [],
  push_subscriptions: [],
  questions: [...Array(6)].map((_, i) => ({ id: `q${i}`, title: ['হঠাৎ মাথা ঘোরানোর কারণ কী?', 'জ্বরের জন্য কোন ওষুধ নিরাপদ?', 'বাচ্চার কাশি কমানোর উপায়?'][i % 3], body: 'Example question body.', status: pick(['pending', 'approved', 'pending'], i), answer_count: i * 2, upvote_count: i * 3, asked_by_name: 'Asker ' + (i + 1), created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
  answers: [...Array(6)].map((_, i) => ({ id: `ans${i}`, body: 'Example answer text for the moderation queue baseline.', answer_text: 'Example answer text for the moderation queue baseline.', content: 'Example answer text for the moderation queue baseline.', status: pick(['pending', 'approved'], i), question_title: 'হঠাৎ মাথা ঘোরানোর কারণ কী?', questions: { title: 'হঠাৎ মাথা ঘোরানোর কারণ কী?' }, question: { title: 'হঠাৎ মাথা ঘোরানোর কারণ কী?' }, author_name: 'Answerer ' + (i + 1), upvote_count: i, created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
  data_reports: [...Array(5)].map((_, i) => ({ id: `rep${i}`, entity_type: pick(['doctor', 'hospital'], i), entity_id: `d${i % 3}`, reason: pick(['wrong_phone', 'wrong_address', 'wrong_hours', 'closed'], i), detail: 'Example report details.', status: pick(['open', 'resolved', 'dismissed'], i), reporter_name: 'Reporter ' + (i + 1), created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  reviews: REVIEWS,
  doctor_reviews: REVIEWS,
  doctor_profile_revisions: [...Array(5)].map((_, i) => ({ id: `dpr${i}`, doctor_id: `d${i}`, status: pick(['pending', 'approved'], i), changes: {}, created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  doctor_claims: [...Array(6)].map((_, i) => ({ id: `dc${i}`, doctor_id: `d${i % 3}`, user_id: USER.id, doctor_name: `Claim Doctor ${i + 1}`, email: `claim${i}@example.com`, status: pick(['pending', 'pending', 'approved', 'rejected'], i), note: 'Example claim note.', decision_note: null, decided_at: null, registration_no_given: 'WBMC-' + (1000 + i), created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
  doctor_accounts: [],
  doctor_listings: [...Array(5)].map((_, i) => ({ id: `dl${i}`, doctor_name: `Listing Doctor ${i + 1}`, status: pick(['pending', 'approved'], i), created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  doctor_photo_submissions: [...Array(4)].map((_, i) => ({ id: `dps${i}`, doctor_id: `d${i}`, status: pick(['pending', 'approved'], i), created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  analytics_events: [...Array(60)].map((_, i) => ({ id: `ae${i}`, event_type: pick(['page_view', 'search', 'call_click'], i), created_at: `2026-11-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00Z` })),
  page_submissions: [...Array(4)].map((_, i) => ({ id: `ps${i}`, page_id: `p${i % 5}`, data: { name: 'Submitter ' + i }, created_at: '2026-11-0' + (1 + i) + 'T10:00:00Z' })),
  homepage_settings: [],
  feature_flags: [],
};
const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
};
const visibleDoctor = (id) => DOCTORS.find((d) =>
  d.id === id && !d.deleted_at && d.verification_status === 'verified' && !d.hidden_by_doctor
);
const chamberName = (doc, id) => doc.chambers.find((c) => c.id === id && c.is_active !== false)?.chamber_name ?? null;
const effectiveVisit = (doctor_id, on_date, chamber_id, chamber_name, start_min, end_min, source, is_available, related_chamber_name = null, related_start_min = null, related_end_min = null) =>
  ({ doctor_id, on_date, chamber_id, chamber_name, start_min, end_min, source, is_available, related_chamber_name, related_start_min, related_end_min });

/** Mirrors get_public_doctor_effective_schedule in supabase/migrations. */
const effectiveSchedule = (params) => {
  const ids = Array.isArray(params.p_doctor_ids) ? params.p_doctor_ids : [];
  const from = params.p_from;
  const to = params.p_to;
  if (!from || !to || to < from) return [];
  const days = [];
  for (let d = from; d <= to && days.length < 31; d = shiftDate(d, 1)) days.push(d);
  const out = [];
  for (const docId of ids) {
    const doc = visibleDoctor(docId);
    if (!doc) continue;
    const sessions = SESSIONS.filter((s) => s.doctor_id === docId && s.is_active && chamberName(doc, s.chamber_id));
    const exceptions = EXCEPTIONS.filter((x) => x.doctor_id === docId);
    for (const on_date of days) {
      const wd = isoWeekday(on_date);
      for (const s of sessions.filter((s) => s.weekday === wd && on_date >= s.effective_from && on_date <= s.effective_to)) {
        const origName = chamberName(doc, s.chamber_id);
        const ex = exceptions.find((x) => x.on_date === on_date && x.session_id === s.id && (x.kind === 'cancel' || x.kind === 'change'));
        if (ex?.kind === 'cancel') {
          out.push(effectiveVisit(docId, on_date, s.chamber_id, origName, s.start_min, s.end_min, 'cancelled', false));
          continue;
        }
        if (ex?.kind === 'change') {
          const newName = chamberName(doc, ex.chamber_id);
          if (ex.chamber_id !== s.chamber_id && newName) {
            out.push(effectiveVisit(docId, on_date, s.chamber_id, origName, s.start_min, s.end_min, 'moved', false, newName, ex.start_min, ex.end_min));
          }
          if (newName) {
            out.push(effectiveVisit(docId, on_date, ex.chamber_id, newName, ex.start_min, ex.end_min, 'changed', true, origName, s.start_min, s.end_min));
          }
          continue;
        }
        out.push(effectiveVisit(docId, on_date, s.chamber_id, origName, s.start_min, s.end_min, 'weekly', true));
      }
      for (const x of exceptions.filter((x) => x.on_date === on_date && x.kind === 'add')) {
        const name = chamberName(doc, x.chamber_id);
        if (name) out.push(effectiveVisit(docId, on_date, x.chamber_id, name, x.start_min, x.end_min, 'added', true));
      }
    }
  }
  return out.sort((a, b) => a.on_date.localeCompare(b.on_date) || a.start_min - b.start_min || a.end_min - b.end_min || a.chamber_id.localeCompare(b.chamber_id));
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); const p = u.pathname;
  const send = (code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(body)); };
  if (p === '/auth/v1/user') return send(200, USER);
  if (p.startsWith('/auth/v1/')) return send(200, {});
  if (p.startsWith('/rest/v1/')) {
    const t = p.replace('/rest/v1/', '');
    if (t.startsWith('rpc/')) {
      const params = req.method === 'POST' ? await readBody(req) : Object.fromEntries(u.searchParams);
      // analytics page parses this RPC strictly (zod, uuid ids) — return a
      // shaped summary with dates relative to today so the chart has data.
      if (t === 'rpc/admin_analytics_summary') {
        const uuid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
        const daily = [...Array(14)].map((_, i) => {
          const d = new Date(Date.now() - (13 - i) * 86400000);
          return { date: d.toISOString().slice(0, 10), count: 5 + ((i * 7) % 23) };
        });
        return send(200, {
          daily,
          top_doctors: [{ id: uuid(1), count: 42 }, { id: uuid(2), count: 31 }, { id: uuid(3), count: 18 }],
          top_searches: [{ query: 'জ্বর', count: 25 }, { query: 'doctor siliguri', count: 11 }],
          top_locations: [{ id: uuid(9), count: 17 }],
        });
      }
      if (t === 'rpc/get_public_chamber_regular_sessions') {
        const doc = visibleDoctor(params.p_doctor_id);
        if (!doc) return send(200, []);
        return send(200, SESSIONS
          .filter((s) => s.doctor_id === doc.id && s.is_active && T0 >= s.effective_from && T0 <= s.effective_to && chamberName(doc, s.chamber_id))
          .map((s) => ({ chamber_id: s.chamber_id, weekday: s.weekday, start_min: s.start_min, end_min: s.end_min, effective_from: s.effective_from, effective_to: s.effective_to })));
      }
      if (t === 'rpc/get_public_doctor_effective_schedule') return send(200, effectiveSchedule(params));
      return send(200, []);
    }
    let rows = ROWS[t] || [];
    const accept = req.headers['accept'] || '';
    const lim = parseInt(u.searchParams.get('limit') || '1000', 10);
    const off = parseInt(u.searchParams.get('offset') || '0', 10);
    const sliced = rows.slice(off, off + lim);
    const range = `${rows.length ? off : '*'}${rows.length ? '-' + (off + sliced.length - 1) : ''}/${rows.length}`;
    if (req.method === 'HEAD') { res.writeHead(200, { 'Content-Range': range }); return res.end(); }
    if (accept.includes('vnd.pgrst.object')) return sliced[0] ? send(200, sliced[0]) : send(406, { code: 'PGRST116', message: 'none' });
    return send(200, sliced, { 'Content-Range': range });
  }
  send(200, {});
});
server.listen(54321, '127.0.0.1', () => console.log('fake supabase up'));
