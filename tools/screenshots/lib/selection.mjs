// Pure selection + validation + capture-matrix logic (no I/O, unit-tested).
import { templateMatches, pageId } from './discovery.mjs';

export const VIEWPORTS = {
  desktop: { name: 'desktop', viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  mobile: { name: 'mobile', device: 'iPhone 13' },
};
const CHOICES = {
  themes: { light: ['light'], dark: ['dark'], both: ['light', 'dark'] },
  viewports: { desktop: ['desktop'], mobile: ['mobile'], both: ['desktop', 'mobile'] },
  auth: { anonymous: ['anonymous'], authenticated: ['authenticated'], both: ['anonymous', 'authenticated'] },
};

const csv = (v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const truthy = (v) => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').trim().toLowerCase());

export function parseSelection(env) {
  return {
    enabled: truthy(env.SCREENSHOT_ENABLE),
    baseURL: (env.SCREENSHOT_BASE_URL || 'http://localhost:3000').trim().replace(/\/+$/, ''),
    pagesRaw: (env.SCREENSHOT_PAGES ?? '').trim(),
    routesRaw: csv(env.SCREENSHOT_ROUTES),
    themesRaw: (env.SCREENSHOT_THEMES || 'light').trim().toLowerCase(),
    viewportsRaw: (env.SCREENSHOT_VIEWPORTS || 'both').trim().toLowerCase(),
    authRaw: (env.SCREENSHOT_AUTH || 'anonymous').trim().toLowerCase(),
    hasAuthState: Boolean(env.SCREENSHOT_AUTH_STATE),
  };
}

/** Normalise an explicit route; returns { route } or { error }. Absolute URLs must be same-origin. */
export function normaliseRoute(input, baseURL) {
  let value = input;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//')) {
    let url;
    try { url = new URL(value, baseURL); } catch { return { error: `"${input}" is not a valid URL` }; }
    if (url.origin !== new URL(baseURL).origin) return { error: `"${input}" is outside the configured origin ${new URL(baseURL).origin}` };
    value = url.pathname;
  }
  if (!value.startsWith('/')) return { error: `"${input}" must start with "/"` };
  if (/[\s?#\\]|\.\./.test(value)) return { error: `"${input}" must be a plain path (no spaces, query, fragment or "..")` };
  return { route: value.length > 1 ? value.replace(/\/+$/, '') : value };
}

/** @returns { errors, selected: [{id, route}] }  — never falls back to "all" on bad input. */
export function validateSelection(sel, catalog) {
  const errors = [];
  if (!sel.enabled) return { errors: ['Screenshot generation is disabled (enable it explicitly).'], selected: [], disabled: true };

  if (!CHOICES.themes[sel.themesRaw]) errors.push(`Invalid themes "${sel.themesRaw}" (light | dark | both).`);
  if (!CHOICES.viewports[sel.viewportsRaw]) errors.push(`Invalid viewports "${sel.viewportsRaw}" (desktop | mobile | both).`);
  if (!CHOICES.auth[sel.authRaw]) errors.push(`Invalid auth "${sel.authRaw}" (anonymous | authenticated | both).`);
  if (CHOICES.auth[sel.authRaw]?.includes('authenticated') && !sel.hasAuthState) {
    errors.push('Authenticated capture requested but the SCREENSHOT_AUTH_STATE secret is not configured.');
  }
  try { new URL(sel.baseURL); } catch { errors.push(`Invalid base URL "${sel.baseURL}".`); }

  const byId = new Map(catalog.pages.map((p) => [p.id, p]));
  const chosen = new Map();
  if (sel.pagesRaw.toLowerCase() === 'all') {
    catalog.pages.forEach((p) => chosen.set(p.route, p));
  } else {
    for (const id of csv(sel.pagesRaw)) {
      const page = byId.get(id);
      if (!page) errors.push(`Unknown page id "${id}". Known ids come from the discovery list (see the validate job output).`);
      else chosen.set(page.route, page);
    }
  }
  for (const raw of sel.routesRaw) {
    const r = normaliseRoute(raw, sel.baseURL);
    if (r.error) { errors.push(r.error); continue; }
    const template = catalog.templates.find((t) => templateMatches(t, r.route));
    if (!template) { errors.push(`Route "${r.route}" does not match any page in the app.`); continue; }
    if (!chosen.has(r.route)) chosen.set(r.route, { id: pageId(r.route), route: r.route, source: 'explicit', template });
  }
  if (chosen.size === 0 && errors.length === 0) errors.push('Nothing selected: set pages ("all" or page ids) and/or routes.');
  return { errors, selected: [...chosen.values()].sort((a, b) => a.route.localeCompare(b.route)) };
}

/** Every requested capture, exactly once. */
export function buildMatrix(selected, sel) {
  const themes = CHOICES.themes[sel.themesRaw], viewports = CHOICES.viewports[sel.viewportsRaw], auths = CHOICES.auth[sel.authRaw];
  const matrix = [];
  for (const auth of auths) for (const viewport of viewports) for (const theme of themes) for (const page of selected) {
    const dir = [auths.length > 1 ? auth : null, viewport, theme].filter(Boolean).join('/');
    matrix.push({ id: page.id, route: page.route, auth, viewport, theme, dir, file: `${dir}/${page.id}.png`, viewportFile: `${dir}/${page.id}.viewport.png` });
  }
  return matrix;
}
