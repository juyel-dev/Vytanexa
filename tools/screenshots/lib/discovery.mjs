// Route discovery: finds App Router pages and resolves dynamic templates to real URLs.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

export function pageId(route) {
  return route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '__').replace(/\[|\]/g, '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

export function fileToRoute(appRoot, file) {
  const segs = path
    .relative(appRoot, path.dirname(file))
    .split(path.sep)
    .filter((s) => s && !(s.startsWith('(') && s.endsWith(')')) && !s.startsWith('@'));
  if (segs.includes('api')) return null;
  return '/' + segs.join('/');
}

export function templateMatches(template, pathname) {
  const a = template.split('/').filter(Boolean);
  const b = pathname.split('/').filter(Boolean);
  if (a.length !== b.length) return false;
  return a.every((seg, i) => /^\[\[?\.\.\./.test(seg) || /^\[.+\]$/.test(seg) || seg === b[i]);
}

async function sitemapRoutes(baseURL, templates) {
  try {
    const res = await fetch(`${baseURL}/sitemap.xml`, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const origin = new URL(baseURL).origin;
    return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
      .map((m) => {
        try {
          const u = new URL(m[1].trim());
          return u.origin === origin ? u.pathname : null;
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .filter((r) => templates.some((t) => templateMatches(t, r)));
  } catch {
    return [];
  }
}

/** @returns catalog: every capturable page (id, route, template, source) + unresolved dynamic templates. */
export async function discover({ appRoot, baseURL, configFile }) {
  const config = JSON.parse(await readFile(configFile, 'utf8'));
  const templates = [...new Set((await walk(appRoot)).map((f) => fileToRoute(appRoot, f)).filter(Boolean))].sort();
  const staticRoutes = templates.filter((r) => !r.includes('['));
  const dynamicTemplates = templates.filter((r) => r.includes('['));
  const configured = Object.values(config.routes ?? {}).flatMap((v) => (Array.isArray(v) ? v.filter((r) => typeof r === 'string' && r.startsWith('/')) : []));
  const fromSitemap = await sitemapRoutes(baseURL, dynamicTemplates);

  const pages = new Map();
  const add = (route, source) => {
    if (!pages.has(route)) pages.set(route, { id: pageId(route), route, source, template: templates.find((t) => templateMatches(t, route)) ?? null });
  };
  staticRoutes.forEach((r) => add(r, 'static'));
  configured.forEach((r) => add(r, 'routes.json'));
  fromSitemap.forEach((r) => add(r, 'sitemap'));

  const resolvedTemplates = new Set([...pages.values()].map((p) => p.template));
  const unresolvedDynamic = dynamicTemplates.filter((t) => !resolvedTemplates.has(t));
  return { templates, pages: [...pages.values()].sort((a, b) => a.route.localeCompare(b.route)), unresolvedDynamic, config };
}
