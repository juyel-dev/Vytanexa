import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * The generic i18n check only compares keys, so an untranslated copy of the English
 * file passes it. The doctor portal shipped that way (bn/hi were English). Guard it.
 */
type Tree = { [k: string]: string | Tree };
const load = (locale: string): Tree =>
  JSON.parse(readFileSync(new URL(`../../messages/${locale}/doctorPortal.json`, import.meta.url), 'utf8'));

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tree)) {
    if (typeof v === 'string') out[prefix + k] = v;
    else Object.assign(out, flatten(v, `${prefix}${k}.`));
  }
  return out;
}

const en = flatten(load('en'));
const placeholders = (s: string) => (s.match(/\{[A-Za-z_]+\}|<\/?[a-z]+>/g) ?? []).sort();
// This exact UI label is intentionally shared in English by product requirement.
// "WhatsApp" is a brand name and is written the same in every language.
const intentionallySharedEnglishKeys = new Set(['mode.comingSoon', 'requests.whatsapp', 'chambers.timeRange', 'schedule.manageSessions.onDay', 'chamberHome.eyebrow']);

for (const locale of ['bn', 'hi']) {
  const tr = flatten(load(locale));

  test(`${locale}: same keys as English`, () => {
    assert.deepEqual(Object.keys(tr).sort(), Object.keys(en).sort());
  });

  test(`${locale}: no string is still the English text`, () => {
    const untranslated = Object.keys(en).filter((k) => !intentionallySharedEnglishKeys.has(k) && /[A-Za-z]{3}/.test(en[k] ?? '') && tr[k] === en[k]);
    assert.deepEqual(untranslated, []);
  });

  test(`${locale}: ICU placeholders and rich-text tags match English`, () => {
    const bad = Object.keys(en).filter((k) => JSON.stringify(placeholders(en[k] ?? '')) !== JSON.stringify(placeholders(tr[k] ?? '')));
    assert.deepEqual(bad, []);
  });
}
