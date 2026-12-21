import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { richTextForLocale } from './rich-text-locale.ts';
import { legalPageText } from './legal-pages.ts';

const sql = readFileSync(new URL('../../../../supabase/migrations/20261209120000_privacy_policy_v1_1.sql', import.meta.url), 'utf8');
const accountPrivacyPathSql = readFileSync(new URL('../../../../supabase/migrations/20261221180000_privacy_policy_account_data_path.sql', import.meta.url), 'utf8');
const blocks = JSON.parse(sql.split('$pp$')[1]!) as { type: string; content_html: string; content_html_translations: Record<string, string> }[];
const html = blocks[0]!.content_html_translations;
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

test('rich text: reader locale wins, then default, empty translation falls back', () => {
  const b = { content_html: '<p>en</p>', content_html_translations: { bn: '<p>bn</p>', hi: '  ' } };
  assert.equal(richTextForLocale(b, 'bn'), '<p>bn</p>');
  assert.equal(richTextForLocale(b, 'hi'), '<p>en</p>');
  assert.equal(richTextForLocale(b, 'fr'), '<p>en</p>');
  assert.equal(richTextForLocale({}, 'en'), '');
});

test('legal pages take title/description from messages; other slugs are untouched', () => {
  const t = (k: string) => `T:${k}`;
  assert.deepEqual(legalPageText('privacy', t), { title: 'T:privacyPolicy', description: 'T:privacyMetaDescription' });
  assert.deepEqual(legalPageText('terms', t), { title: 'T:termsOfUse', description: undefined });
  assert.equal(legalPageText('support', t), null);
});

test('policy v1.1: three locales, same structure, default body is the English one', () => {
  assert.equal(blocks[0]!.content_html, html.en);
  for (const l of ['en', 'bn', 'hi']) assert.ok(html[l] && html[l]!.length > 3000, `${l} present`);
  for (const l of ['bn', 'hi']) {
    assert.equal(count(html[l]!, /<h3>/g), count(html.en!, /<h3>/g), `${l} section count`);
    assert.equal(count(html[l]!, /<li>/g), count(html.en!, /<li>/g), `${l} list item count`);
  }
  assert.equal(count(html.en!, /<h2>/g), 0, 'no duplicate page heading (the title bar already shows it)');
});

test('policy v1.1: retention numbers match the database jobs, in every locale', () => {
  for (const l of ['en', 'hi']) for (const n of ['400', '180', '90']) assert.ok(html[l]!.includes(n), `${l} mentions ${n}`);
  for (const n of ['৪০০', '১৮০', '৯০']) assert.ok(html.bn!.includes(n), `bn mentions ${n}`);
});

test('policy v1.1: the false photo claim is gone and replaced by the true one', () => {
  assert.ok(!/not copied to our database/i.test(html.en!));
  assert.ok(/link to the Google-hosted picture/.test(html.en!));
  assert.ok(html.bn!.includes('ছবির শুধু লিংকটি') && html.hi!.includes('फ़ोटो का सिर्फ़ लिंक'));
});

test('policy v1.1: names the processors and the real in-app paths', () => {
  for (const l of ['en', 'bn', 'hi']) {
    for (const p of ['Supabase', 'Vercel', 'Google']) assert.ok(html[l]!.includes(p), `${l} names ${p}`);
  }
  assert.ok(html.en!.includes('Account &gt; Edit profile'));
  assert.ok(html.bn!.includes('অ্যাকাউন্ট &gt; প্রোফাইল সম্পাদনা'));
});

test('policy v1.1: only simple HTML (no scripts, links, or event handlers)', () => {
  for (const l of Object.keys(html)) assert.ok(!/<script|<a |on\w+=|javascript:/i.test(html[l]!), l);
});

test('privacy policy directs data copy and deletion to Account > Privacy & data', () => {
  for (const text of [
    'Settings &gt; Privacy &gt; Download my data',
    'Account &gt; Privacy &amp; data &gt; Request a copy of my data',
    'Account &gt; Privacy &amp; data &gt; Delete my account',
    'সেটিংস &gt; প্রাইভেসি &gt; আমার ডেটা ডাউনলোড করুন',
    'অ্যাকাউন্ট &gt; প্রাইভেসি ও ডেটা &gt; আমার ডেটার কপি চাই',
    'অ্যাকাউন্ট &gt; প্রাইভেসি ও ডেটা &gt; আমার অ্যাকাউন্ট মুছে ফেলুন',
    'सेटिंग्स &gt; प्राइवेसी &gt; मेरा डेटा डाउनलोड करें',
    'अकाउंट &gt; प्राइवेसी और डेटा &gt; मेरे डेटा की कॉपी का अनुरोध करें',
    'अकाउंट &gt; प्राइवेसी और डेटा &gt; मेरा अकाउंट हटाएं',
  ]) assert.ok(accountPrivacyPathSql.includes(text), `migration includes ${text}`);
});
