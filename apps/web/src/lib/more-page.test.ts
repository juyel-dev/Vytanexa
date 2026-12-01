import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_PAGE_SLUGS, excludeBuiltInPages } from './queries/more-page.ts';

const page = (slug: string) => ({ slug, title: slug, menu_icon: null });

test('built-in slugs are exactly the ones in the lead decision (#149)', () => {
  assert.deepEqual([...BUILT_IN_PAGE_SLUGS], ['support', 'terms', 'privacy', 'report-wrong-info', 'list-your-practice']);
});

test('custom pages that duplicate a built-in destination are removed from Info', () => {
  const pages = BUILT_IN_PAGE_SLUGS.map(page);
  assert.deepEqual(excludeBuiltInPages(pages), []);
});

test('other admin pages stay, in their original (menu_order) order', () => {
  const pages = [page('about-us'), page('terms'), page('health-camps'), page('support'), page('faq')];
  assert.deepEqual(excludeBuiltInPages(pages).map((p) => p.slug), ['about-us', 'health-camps', 'faq']);
});

test('slug matching ignores case and surrounding spaces but not partial matches', () => {
  const pages = [page('Terms'), page(' privacy '), page('terms-and-conditions'), page('support-us')];
  assert.deepEqual(excludeBuiltInPages(pages).map((p) => p.slug), ['terms-and-conditions', 'support-us']);
});

test('empty input and input that is not mutated', () => {
  assert.deepEqual(excludeBuiltInPages([]), []);
  const pages = [page('terms'), page('faq')];
  excludeBuiltInPages(pages);
  assert.equal(pages.length, 2);
});
