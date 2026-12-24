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
  doctors: [...Array(12)].map((_, i) => ({ id: `d${i}`, slug: `doctor-${i}`, full_name: `Dr. Name Surname ${i + 1}`, name: `Dr. Name Surname ${i + 1}`, name_translations: tx(`ডাঃ নাম ${i + 1}`, `Dr. Name ${i + 1}`), degree: ['MBBS'], languages: ['bn', 'en'], expertise_tags: [], treats_conditions: [], photo_url: null, category_id: `c${i % 9}`, categories: { id: `c${i % 9}`, slug: 'general', name_translations: tx('সাধারণ', 'General') }, chambers: [fakeChamber(i)], doctor_hospital_links: [], primary_location_name: pick(['কোচবিহার', 'শিলিগুড়ি'], i), primary_chamber_name: 'Main Chamber', verification_status: ['verified', 'pending', 'rejected'][i % 3], is_available: i % 5 !== 0, is_active: true, is_featured: i % 4 === 0, rating_avg: 3.5 + (i % 3) * 0.4, rating_count: i * 11, subscription_tier: ['free', 'basic', 'pro', 'premium'][i % 4], experience_years: 5 + i, created_at: '2026-02-01T00:00:00Z', deleted_at: null })),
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
  reviews: [...Array(6)].map((_, i) => ({ id: `rev${i}`, doctor_id: `d${i}`, patient_name: 'Patient ' + (i + 1), rating: 3 + (i % 3), comment: 'খুব ভালো সেবা পেয়েছি।', status: pick(['pending', 'approved'], i), created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
  doctor_reviews: [...Array(6)].map((_, i) => ({ id: `rev${i}`, doctor_id: `d${i}`, patient_name: 'Patient ' + (i + 1), rating: 3 + (i % 3), comment: 'খুব ভালো সেবা পেয়েছি।', status: pick(['pending', 'approved'], i), created_at: '2026-11-0' + (1 + i % 9) + 'T10:00:00Z' })),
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
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const p = u.pathname;
  const send = (code, body, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(body)); };
  if (p === '/auth/v1/user') return send(200, USER);
  if (p.startsWith('/auth/v1/')) return send(200, {});
  if (p.startsWith('/rest/v1/')) {
    const t = p.replace('/rest/v1/', '');
    if (t.startsWith('rpc/')) {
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
