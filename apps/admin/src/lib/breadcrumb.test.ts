import test from 'node:test';
import assert from 'node:assert/strict';
import { breadcrumbForPath } from './breadcrumb.ts';

test('root path is just the current Dashboard crumb', () => {
  assert.deepEqual(breadcrumbForPath('/'), [
    { labelKey: 'nav.dashboardHome', text: null, href: null },
  ]);
});

test('a top-level section resolves to group + current item', () => {
  assert.deepEqual(breadcrumbForPath('/hospitals'), [
    { labelKey: 'nav.areaDirectory', text: null, href: null },
    { labelKey: 'nav.hospitals', text: null, href: null },
  ]);
});

test('a nested moderation route resolves to its group + item', () => {
  assert.deepEqual(breadcrumbForPath('/moderation/reviews'), [
    { labelKey: 'nav.areaModeration', text: null, href: null },
    { labelKey: 'nav.reviews', text: null, href: null },
  ]);
});

test('a god-mode route resolves to the god-mode group', () => {
  assert.deepEqual(breadcrumbForPath('/god-mode/flags'), [
    { labelKey: 'nav.areaControl', text: null, href: null },
    { labelKey: 'nav.flags', text: null, href: null },
  ]);
});

test('a detail route links back to the section and shows the last segment', () => {
  assert.deepEqual(breadcrumbForPath('/doctors/doctor-1'), [
    { labelKey: 'nav.areaDirectory', text: null, href: null },
    { labelKey: 'nav.doctors', text: null, href: '/doctors' },
    { labelKey: null, text: 'doctor-1', href: null },
  ]);
});

test('the longest matching nav item wins for deeper paths', () => {
  const crumbs = breadcrumbForPath('/pages/abc123/submissions');
  assert.equal(crumbs[1]?.labelKey, 'nav.pages');
  assert.equal(crumbs[1]?.href, '/pages');
  assert.equal(crumbs[2]?.text, 'submissions');
});

test('unknown routes fall back safely to a Dashboard link', () => {
  assert.deepEqual(breadcrumbForPath('/no-such-screen'), [
    { labelKey: 'nav.dashboardHome', text: null, href: '/' },
  ]);
  assert.deepEqual(breadcrumbForPath('/login'), [
    { labelKey: 'nav.dashboardHome', text: null, href: '/' },
  ]);
});

test('trailing slashes and query strings are normalized away', () => {
  assert.deepEqual(breadcrumbForPath('/hospitals/'), breadcrumbForPath('/hospitals'));
  assert.deepEqual(breadcrumbForPath('/hospitals?q=clinic'), breadcrumbForPath('/hospitals'));
});

test('a path that merely shares a prefix string does not match', () => {
  // "/doctor" must not be treated as nested under "/doctors".
  assert.deepEqual(breadcrumbForPath('/doctor'), [
    { labelKey: 'nav.dashboardHome', text: null, href: '/' },
  ]);
});
