import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSelection, validateSelection, buildMatrix, normaliseRoute } from './selection.mjs';
import { pageId, templateMatches } from './discovery.mjs';

const catalog = {
  templates: ['/', '/doctors', '/doctors/[slug]', '/account'],
  pages: [
    { id: 'home', route: '/', source: 'static', template: '/' },
    { id: 'doctors', route: '/doctors', source: 'static', template: '/doctors' },
    { id: 'doctors__dr-a', route: '/doctors/dr-a', source: 'sitemap', template: '/doctors/[slug]' },
    { id: 'account', route: '/account', source: 'static', template: '/account' },
  ],
};
const sel = (env) => parseSelection({ SCREENSHOT_ENABLE: 'true', SCREENSHOT_BASE_URL: 'https://x.test', ...env });

test('disabled by default and when explicitly off', () => {
  assert.equal(validateSelection(parseSelection({}), catalog).disabled, true);
  assert.equal(validateSelection(sel({ SCREENSHOT_ENABLE: 'false', SCREENSHOT_PAGES: 'all' }), catalog).disabled, true);
});
test('nothing selected is an error, never "all"', () => {
  const r = validateSelection(sel({}), catalog);
  assert.match(r.errors[0], /Nothing selected/);
  assert.equal(r.selected.length, 0);
});
test('all, single and multiple page selection', () => {
  assert.equal(validateSelection(sel({ SCREENSHOT_PAGES: 'all' }), catalog).selected.length, 4);
  assert.deepEqual(validateSelection(sel({ SCREENSHOT_PAGES: 'home' }), catalog).selected.map((p) => p.id), ['home']);
  assert.deepEqual(validateSelection(sel({ SCREENSHOT_PAGES: 'home, doctors' }), catalog).selected.map((p) => p.id), ['home', 'doctors']);
});
test('invalid page ids and routes fail validation', () => {
  assert.match(validateSelection(sel({ SCREENSHOT_PAGES: 'home,nope' }), catalog).errors.join(), /Unknown page id "nope"/);
  assert.match(validateSelection(sel({ SCREENSHOT_ROUTES: 'doctors' }), catalog).errors.join(), /must start with/);
  assert.match(validateSelection(sel({ SCREENSHOT_ROUTES: '/nope/x/y' }), catalog).errors.join(), /does not match any page/);
  assert.match(validateSelection(sel({ SCREENSHOT_ROUTES: 'https://evil.test/doctors' }), catalog).errors.join(), /outside the configured origin/);
  assert.match(validateSelection(sel({ SCREENSHOT_ROUTES: '/doctors/../account' }), catalog).errors.join(), /plain path/);
});
test('explicit real dynamic routes are accepted, same-origin URLs are normalised, duplicates removed', () => {
  const r = validateSelection(sel({ SCREENSHOT_PAGES: 'doctors', SCREENSHOT_ROUTES: '/doctors/dr-new,https://x.test/doctors/,/doctors' }), catalog);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.selected.map((p) => p.route), ['/doctors', '/doctors/dr-new']);
});
test('invalid theme / viewport / auth values are rejected', () => {
  const e = validateSelection(sel({ SCREENSHOT_PAGES: 'all', SCREENSHOT_THEMES: 'neon', SCREENSHOT_VIEWPORTS: 'tv', SCREENSHOT_AUTH: 'root' }), catalog).errors.join();
  assert.match(e, /Invalid themes/); assert.match(e, /Invalid viewports/); assert.match(e, /Invalid auth/);
});
test('authenticated capture needs the secret; anonymous never does', () => {
  assert.match(validateSelection(sel({ SCREENSHOT_PAGES: 'home', SCREENSHOT_AUTH: 'both' }), catalog).errors.join(), /SCREENSHOT_AUTH_STATE/);
  assert.deepEqual(validateSelection(sel({ SCREENSHOT_PAGES: 'home', SCREENSHOT_AUTH: 'both', SCREENSHOT_AUTH_STATE: 'x' }), catalog).errors, []);
  assert.deepEqual(validateSelection(sel({ SCREENSHOT_PAGES: 'home' }), catalog).errors, []);
});
test('matrix is exactly pages x themes x viewports x auth', () => {
  const s = sel({ SCREENSHOT_PAGES: 'home,doctors,account', SCREENSHOT_THEMES: 'both', SCREENSHOT_VIEWPORTS: 'both' });
  const m = buildMatrix(validateSelection(s, catalog).selected, s);
  assert.equal(m.length, 12);
  assert.equal(new Set(m.map((x) => x.file)).size, 12);
  assert.ok(m.some((x) => x.file === 'desktop/dark/home.png'));
});
test('themes and viewports are independent', () => {
  const one = (env) => { const s = sel({ SCREENSHOT_PAGES: 'home', ...env }); return buildMatrix(validateSelection(s, catalog).selected, s).map((x) => x.dir); };
  assert.deepEqual(one({ SCREENSHOT_THEMES: 'dark', SCREENSHOT_VIEWPORTS: 'mobile' }), ['mobile/dark']);
  assert.deepEqual(one({ SCREENSHOT_THEMES: 'light', SCREENSHOT_VIEWPORTS: 'desktop' }), ['desktop/light']);
});
test('both auth modes get separate directories', () => {
  const s = sel({ SCREENSHOT_PAGES: 'home', SCREENSHOT_AUTH: 'both', SCREENSHOT_AUTH_STATE: 'x', SCREENSHOT_VIEWPORTS: 'desktop' });
  assert.deepEqual(buildMatrix(validateSelection(s, catalog).selected, s).map((x) => x.dir), ['anonymous/desktop/light', 'authenticated/desktop/light']);
});
test('helpers', () => {
  assert.equal(pageId('/'), 'home');
  assert.equal(pageId('/doctors/dr-a'), 'doctors__dr-a');
  assert.ok(templateMatches('/doctors/[slug]', '/doctors/x'));
  assert.ok(!templateMatches('/doctors/[slug]', '/doctors'));
  assert.deepEqual(normaliseRoute('/a/', 'https://x.test'), { route: '/a' });
});
