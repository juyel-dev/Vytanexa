// Generates the illustrated preview images (SVG) used by the fake/seed data.
// All artwork is original, deterministic and contains no real people or logos.
// Run: node tools/seed-images/generate.mjs   → apps/web/public/seed/**
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../apps/web/public/seed');
const write = (p, svg) => { mkdirSync(dirname(join(OUT, p)), { recursive: true }); writeFileSync(join(OUT, p), svg.trim() + '\n'); };
const svg = (w, h, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>`;
const grad = (id, a, b, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

// ---------- doctors: bust portraits ----------
const SKIN = ['#F1C9A5', '#E2AC82', '#C98B63', '#A96B46', '#8A5233'];
const HAIR = ['#1F1A17', '#2E2420', '#3B2B22', '#5A4636', '#8C8C8C'];
const BG = [['#DCE8FF', '#B8D0FA'], ['#D9F5EA', '#B4E8D2'], ['#FFF1D6', '#FBDFA6'], ['#EADFFB', '#D3C1F5'], ['#FFE0E0', '#F8C2C2']];
const BEARD = new Set(['dr-sk-imran-hossain-ortho', 'dr-arindam-barman-ent', 'dr-subhajit-chowdhury-medicine', 'dr-sourav-basak-orthopedics']);
const GLASSES = new Set(['drtanmoysengupta', 'dr-nandini-sen-ophthalmology', 'dr-kaushik-pal-gastro', 'dr-madhumita-nag-endocrinology', 'dr-debojyoti-mitra-neuro']);
export const DOCTORS = [
  ['drtanmoysengupta', 'm', 1, 0, 2], ['dr-piyali-ghosh-dermatology', 'f', 1, 0, 1], ['dr-sourav-basak-orthopedics', 'm', 2, 1, 0],
  ['dr-mousumi-das-gynae', 'f', 1, 1, 3], ['dr-rajat-sarkar-pediatrics', 'm', 0, 1, 4], ['dr-anindita-roy-cardiology', 'f', 0, 0, 2],
  ['dr-debojyoti-mitra-neuro', 'm', 1, 4, 3], ['dr-subhajit-chowdhury-medicine', 'm', 2, 1, 0], ['dr-farhana-khatun-gynae', 'f', 1, 0, 1],
  ['dr-arindam-barman-ent', 'm', 3, 0, 4], ['dr-nandini-sen-ophthalmology', 'f', 0, 2, 3], ['dr-kaushik-pal-gastro', 'm', 1, 3, 0],
  ['dr-rina-paul-dermatology', 'f', 2, 0, 1], ['dr-sk-imran-hossain-ortho', 'm', 3, 0, 2], ['dr-tapas-dey-psychiatry', 'm', 0, 4, 3],
  ['dr-sharmistha-biswas-pediatrics', 'f', 1, 1, 4], ['dr-prasenjit-roy-urology', 'm', 2, 2, 0], ['dr-madhumita-nag-endocrinology', 'f', 1, 0, 2],
];
function doctor([slug, sex, skin, hair, bgI]) {
  const s = SKIN[skin], h = HAIR[hair], [b1, b2] = BG[bgI];
  const coat = '#FFFFFF', tie = sex === 'm' ? '#1756C8' : '#0CAF74';
  const hairBack = sex === 'f' ? `<path d="M118 190c-10 70 6 112 30 126l104 0c24-14 40-56 30-126-4-52-36-84-82-84s-78 32-82 84z" fill="${h}"/>` : '';
  const hairTop = sex === 'm'
    ? `<path d="M143 196c-8-58 20-92 57-92s65 34 57 92c-6-22-12-40-26-50-20 12-42 12-62 0-14 10-20 28-26 50z" fill="${h}"/>`
    : `<path d="M134 176c-2-46 24-74 66-74s68 28 66 74c-14-26-36-40-66-40s-52 14-66 40z" fill="${h}"/>`;
  const body = `
  <rect width="400" height="400" fill="url(#bg)"/>
  <circle cx="330" cy="70" r="90" fill="#fff" opacity=".25"/>
  ${hairBack}
  <path d="M60 400c0-70 52-104 140-104s140 34 140 104z" fill="${coat}"/>
  <path d="M170 296l30 60 30-60z" fill="${s}"/>
  <path d="M200 356l-30-60-46 22 34 82zm0 0l30-60 46 22-34 82z" fill="#E8EEF7"/>
  <path d="M188 300l12 70 12-70z" fill="${tie}" opacity="${sex === 'm' ? 1 : 0}"/>
  <path d="M150 300c0 56 22 74 50 74s50-18 50-74" fill="none" stroke="#475569" stroke-width="5" stroke-linecap="round"/>
  <circle cx="250" cy="372" r="11" fill="#94A3B8" stroke="#475569" stroke-width="4"/>
  <rect x="180" y="262" width="40" height="44" rx="14" fill="${s}"/>
  <ellipse cx="200" cy="214" rx="56" ry="66" fill="${s}"/>
  <ellipse cx="144" cy="220" rx="9" ry="14" fill="${s}"/><ellipse cx="256" cy="220" rx="9" ry="14" fill="${s}"/>
  ${hairTop}
  ${sex === 'm' && BEARD.has(slug) ? `<path d="M146 226c2 46 26 70 54 70s52-24 54-70c-8 22-22 30-54 30s-46-8-54-30z" fill="${h}"/>` : ''}
  <ellipse cx="178" cy="214" rx="5" ry="6.5" fill="#2B2220"/><ellipse cx="222" cy="214" rx="5" ry="6.5" fill="#2B2220"/>
  ${GLASSES.has(slug) ? '<g fill="none" stroke="#334155" stroke-width="4"><rect x="160" y="200" width="36" height="28" rx="10"/><rect x="204" y="200" width="36" height="28" rx="10"/><path d="M196 212h8"/></g>' : ''}
  <path d="M168 200q10-7 20-2M212 198q10-5 20 2" stroke="${h}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M200 222v22q-6 4-12 0" stroke="#00000022" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M180 256q20 16 40 0" stroke="#7A3B2E" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  write(`doctors/${slug}.svg`, svg(400, 400, body, grad('bg', b1, b2)));
}

// ---------- hospitals: building illustrations ----------
export const HOSPITALS = [
  ['coochbehar-city-hospital', 'hospital', '#1756C8'], ['dinhata-clinic', 'clinic', '#0CAF74'], ['sadar-diagnostic-center', 'diagnostic', '#7C3AED'],
  ['tufanganj-nursing-home', 'nursing_home', '#F59E0B'], ['mathabhanga-sub-divisional-hospital', 'hospital', '#1756C8'], ['mekhliganj-health-centre', 'clinic', '#0CAF74'],
  ['kolkata-heart-and-research-institute', 'hospital', '#DC2626'], ['salt-lake-diagnostics', 'diagnostic', '#7C3AED'], ['rangia-community-hospital', 'hospital', '#1756C8'],
  ['dinhata-eye-care-centre', 'clinic', '#0EA5E9'], ['cooch-behar-mother-and-child-care', 'nursing_home', '#EC4899'], ['north-bengal-trauma-centre', 'hospital', '#DC2626'],
];
function hospital([slug, kind, accent]) {
  const floors = kind === 'hospital' ? 5 : kind === 'nursing_home' ? 3 : 2;
  const w = kind === 'hospital' ? 330 : 260, x0 = 400 - w / 2, fh = 44, top = 330 - floors * fh;
  let win = '';
  for (let f = 0; f < floors; f++) for (let c = 0; c < (w > 300 ? 7 : 5); c++) {
    const cw = (w - 40) / (w > 300 ? 7 : 5);
    win += `<rect x="${x0 + 20 + c * cw + 4}" y="${top + f * fh + 10}" width="${cw - 12}" height="22" rx="3" fill="${(f + c) % 3 === 0 ? '#FFF3C4' : '#CFE0FF'}"/>`;
  }
  const body = `
  <rect width="800" height="450" fill="url(#sky)"/>
  <circle cx="650" cy="90" r="42" fill="#FFE9A8" opacity=".9"/>
  <ellipse cx="170" cy="100" rx="70" ry="20" fill="#fff" opacity=".8"/><ellipse cx="220" cy="88" rx="50" ry="16" fill="#fff" opacity=".8"/>
  <rect x="0" y="330" width="800" height="120" fill="#7BC389"/><rect x="0" y="372" width="800" height="78" fill="#4B5563"/>
  <path d="M0 411h800" stroke="#fff" stroke-width="4" stroke-dasharray="26 22" opacity=".7"/>
  <rect x="${x0}" y="${top}" width="${w}" height="${330 - top}" rx="6" fill="#F8FAFC"/>
  <rect x="${x0}" y="${top - 14}" width="${w}" height="16" rx="4" fill="${accent}"/>
  ${win}
  <rect x="380" y="290" width="40" height="40" rx="4" fill="${accent}"/><rect x="396" y="290" width="8" height="40" fill="#fff" opacity=".6"/>
  <circle cx="400" cy="${top - 40}" r="26" fill="#fff" stroke="${accent}" stroke-width="5"/>
  <path d="M400 ${top - 54}v28M386 ${top - 40}h28" stroke="${accent}" stroke-width="8" stroke-linecap="round"/>
  <g fill="#2E7D4F"><circle cx="${x0 - 50}" cy="318" r="30"/><rect x="${x0 - 54}" y="318" width="8" height="30" fill="#7A5230"/><circle cx="${x0 + w + 50}" cy="318" r="30"/><rect x="${x0 + w + 46}" y="318" width="8" height="30" fill="#7A5230"/></g>`;
  write(`hospitals/${slug}.svg`, svg(800, 450, body, grad('sky', '#BFDDFB', '#EAF4FF', 0, 1)));
}

// ---------- banners (3:1) & native ad (16:6) : abstract, text-free ----------
const pulse = (y, c) => `<path d="M0 ${y}h260l24-46 36 92 30-70 24 24h826" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
const heart = (x, y, s, c, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -20c-14-24-52-10-52 22 0 30 36 52 52 66 16-14 52-36 52-66 0-32-38-46-52-22z" fill="${c}" opacity="${o}"/>`;
const drop = (x, y, s, c, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-70C-34-26-48-4-48 20a48 48 0 0 0 96 0C48-4 34-26 0-70z" fill="${c}" opacity="${o}"/>`;
const cross = (x, y, s, c, o = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-14-48h28v34h34v28h-34v34h-28v-34h-34v-28h34z" fill="${c}" opacity="${o}"/>`;
const circles = (c) => `<circle cx="1080" cy="60" r="190" fill="${c}" opacity=".16"/><circle cx="1000" cy="330" r="120" fill="${c}" opacity=".12"/><circle cx="90" cy="320" r="150" fill="${c}" opacity=".1"/>`;
const BANNERS = {
  'care-near-you': [['#0F3D91', '#2D6FD9'], cross(930, 150, 2.4, '#fff', .95) + heart(1090, 80, .8, '#fff', .25) + pulse(250, '#9FC3FF')],
  'blood-donation': [['#9B1C1C', '#E04848'], drop(940, 150, 1.9, '#fff', .95) + drop(1090, 90, .8, '#fff', .3) + drop(790, 230, .6, '#fff', .25) + pulse(262, '#FFC9C9')],
  'free-health-camp': [['#065F46', '#10B981'], cross(920, 150, 2.2, '#fff', .95) + circles('#fff') + pulse(250, '#B6F3D8')],
  'women-health': [['#9D174D', '#EC4899'], heart(930, 150, 1.9, '#fff', .95) + heart(1090, 70, .7, '#fff', .3) + pulse(258, '#FFD0E6')],
  'ambulance-24x7': [['#7F1D1D', '#DC2626'], cross(930, 150, 2.4, '#fff', .95) + pulse(256, '#FFC9C9') + heart(1090, 80, .6, '#fff', .25)],
  'lab-tests': [['#0F766E', '#14B8A6'], drop(940, 150, 1.7, '#fff', .95) + cross(1090, 90, .7, '#fff', .3) + pulse(258, '#B5F0E8')],
  'ask-a-doctor': [['#3730A3', '#6366F1'], heart(930, 150, 1.8, '#fff', .95) + cross(1090, 90, .7, '#fff', .3) + pulse(256, '#C7CBFF')],
  'child-vaccination': [['#B45309', '#F59E0B'], cross(930, 150, 2, '#fff', .95) + heart(1080, 80, .7, '#fff', .3) + pulse(256, '#FFE5A8')],
};
function banner(name, [[a, b], art], w = 1200, h = 400) {
  write(`banners/${name}.svg`, svg(w, h, `<rect width="${w}" height="${h}" fill="url(#g)"/>${circles('#fff')}${art}`, grad('g', a, b)));
}
function nativeAd() {
  write('banners/native-lab-tests.svg', svg(1200, 450, `<rect width="1200" height="450" fill="url(#g)"/>${circles('#fff')}
  <g transform="translate(930 220)"><path d="M-30-90h60v60l50 100c8 16-2 30-18 30h-124c-16 0-26-14-18-30l50-100z" fill="#fff" opacity=".95"/><path d="M-60 40h120l22 40h-164z" fill="#7C3AED" opacity=".55"/></g>${pulse(380, '#D9C8FF')}`, grad('g', '#4C1D95', '#8B5CF6')));
}

// ---------- articles (16:9) ----------
const ARTICLES = {
  'child-vaccination-schedule-bn': ['#FDE68A', '#F59E0B', 'shield'], 'diabetes-management-bn': ['#BFDBFE', '#3B82F6', 'drop'], 'heart-health-tips-bn': ['#FECACA', '#EF4444', 'heart'],
  'monsoon-fever-dengue-guide': ['#BBF7D0', '#16A34A', 'bug'], 'high-blood-pressure-at-home': ['#FBCFE8', '#DB2777', 'heart'], 'healthy-pregnancy-first-trimester': ['#DDD6FE', '#7C3AED', 'flower'],
  'eye-care-for-screen-time': ['#BAE6FD', '#0284C7', 'eye'], 'first-aid-for-burns-and-cuts': ['#FED7AA', '#EA580C', 'cross'], 'balanced-diet-for-bengali-families': ['#D9F99D', '#65A30D', 'leaf'],
};
function icon(kind, c) {
  const f = `fill="${c}"`;
  switch (kind) {
    case 'heart': return heart(400, 235, 1.9, c);
    case 'drop': return drop(400, 250, 1.8, c);
    case 'cross': return cross(400, 225, 2.2, c);
    case 'shield': return `<path d="M400 120l110 40v80c0 70-50 110-110 140-60-30-110-70-110-140v-80z" ${f}/><path d="M350 245l38 38 70-76" stroke="#fff" stroke-width="18" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'bug': return `<ellipse cx="400" cy="250" rx="62" ry="80" ${f}/><circle cx="400" cy="160" r="34" ${f}/><path d="M338 220l-60-30M338 260l-66 6M342 300l-56 40M462 220l60-30M462 260l66 6M458 300l56 40" stroke="${c}" stroke-width="14" stroke-linecap="round"/>`;
    case 'flower': return [0, 72, 144, 216, 288].map((a) => `<ellipse cx="400" cy="170" rx="38" ry="70" transform="rotate(${a} 400 240)" ${f} opacity=".85"/>`).join('') + `<circle cx="400" cy="240" r="34" fill="#FDE68A"/>`;
    case 'eye': return `<path d="M200 235q200-170 400 0-200 170-400 0z" ${f}/><circle cx="400" cy="235" r="62" fill="#fff"/><circle cx="400" cy="235" r="30" fill="#1F2937"/>`;
    case 'leaf': return `<path d="M290 330C270 190 380 110 520 130c10 130-70 220-200 220" ${f}/><path d="M300 330c60-70 120-110 200-170" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".7"/>`;
    default: return '';
  }
}
function article(slug, [a, c, kind]) {
  write(`articles/${slug}.svg`, svg(800, 450, `<rect width="800" height="450" fill="url(#g)"/><circle cx="650" cy="80" r="150" fill="#fff" opacity=".35"/><circle cx="110" cy="400" r="130" fill="#fff" opacity=".3"/>${icon(kind, c)}`, grad('g', a, '#FFFFFF', 1, 1)));
}

// ---------- symptoms (4:3) ----------
export const SYMPTOMS = {
  'chest-pain': ['#FECACA', '#DC2626', 'heart'], fever: ['#FED7AA', '#EA580C', 'thermo'], headache: ['#DDD6FE', '#7C3AED', 'head'], 'joint-pain': ['#BFDBFE', '#2563EB', 'joint'],
  'skin-rash': ['#FBCFE8', '#DB2777', 'dots'], 'pregnancy-checkup': ['#E9D5FF', '#9333EA', 'flower'], cough: ['#BAE6FD', '#0284C7', 'wind'], 'stomach-ache': ['#FDE68A', '#D97706', 'stomach'],
  'high-blood-sugar': ['#BBF7D0', '#16A34A', 'drop'], 'back-pain': ['#FDBA74', '#C2410C', 'spine'], 'eye-irritation': ['#A5F3FC', '#0891B2', 'eye'], 'breathing-difficulty': ['#E2E8F0', '#334155', 'wind'],
};
function symIcon(kind, c) {
  switch (kind) {
    case 'thermo': return `<rect x="368" y="90" width="64" height="190" rx="32" fill="${c}"/><circle cx="400" cy="300" r="52" fill="${c}"/><rect x="390" y="130" width="20" height="150" rx="10" fill="#fff" opacity=".8"/>`;
    case 'head': return `<path d="M300 300c-30-40-30-110 0-150 40-52 150-56 190 8 24 38 14 78-12 100l-6 70h-110v-40z" fill="${c}"/><path d="M420 150l-36 60h50l-34 64" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'joint': return `<rect x="355" y="70" width="90" height="120" rx="40" fill="${c}"/><circle cx="400" cy="210" r="46" fill="${c}" opacity=".8"/><rect x="355" y="230" width="90" height="120" rx="40" fill="${c}"/>`;
    case 'dots': return [[330, 170], [420, 150], [470, 230], [360, 250], [420, 310], [320, 320]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${16 + (i % 3) * 5}" fill="${c}"/>`).join('');
    case 'wind': return `<path d="M280 190h200a40 40 0 1 0-40-40M280 250h260a44 44 0 1 1-44 44M280 310h140" stroke="${c}" stroke-width="18" fill="none" stroke-linecap="round"/>`;
    case 'stomach': return `<path d="M340 120c0 60 40 70 40 110s-40 50-40 90c0 34 40 50 80 40 60-16 90-70 60-130-24-46-60-40-60-90z" fill="${c}"/>`;
    case 'spine': return [100, 160, 220, 280, 340].map((y, i) => `<rect x="${365 - i % 2 * 6}" y="${y}" width="70" height="42" rx="16" fill="${c}"/>`).join('');
    default: return icon(kind, c).replace(/400, ?2\d\d/, '400,230');
  }
}
function symptom(slug, [a, c, kind]) {
  write(`symptoms/${slug}.svg`, svg(800, 600, `<rect width="800" height="600" fill="url(#g)"/><circle cx="660" cy="110" r="170" fill="#fff" opacity=".35"/><g transform="${['heart', 'drop', 'flower', 'eye', 'wind'].includes(kind) ? 'translate(400 300) scale(1.45) translate(-400 -300)' : 'translate(400 300) scale(1.3) translate(-400 -225)'}">${kind === 'heart' ? heart(400, 300, 2.2, c) : kind === 'drop' ? drop(400, 320, 2, c) : kind === 'flower' ? icon('flower', c).replace(/170/g, '215').replace(/240/g, '300') : kind === 'eye' ? `<g transform="translate(0 70)">${icon('eye', c)}</g>` : symIcon(kind, c)}</g>`, grad('g', a, '#FFFFFF', 1, 1)));
}

DOCTORS.forEach(doctor);
HOSPITALS.forEach(hospital);
Object.entries(BANNERS).forEach(([n, v]) => banner(n, v));
nativeAd();
Object.entries(ARTICLES).forEach(([s, v]) => article(s, v));
Object.entries(SYMPTOMS).forEach(([s, v]) => symptom(s, v));
console.log('seed images written to', OUT);
