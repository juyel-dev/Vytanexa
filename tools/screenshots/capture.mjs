import { chromium, devices } from 'playwright';
import { readdir, mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const appRoot = path.join(repoRoot, 'apps/web/src/app');
const authFile = path.join(here, '.auth/user.json');
const configFile = path.join(here, 'routes.json');
const baseURL = (process.env.SCREENSHOT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const outputRoot = path.join(repoRoot, 'artifacts/screenshots');
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const runDir = path.join(outputRoot, runId);
const devicesToRun = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, isMobile: false },
  { name: 'mobile', ...devices['iPhone 13'] }
];
// SCREENSHOT_ANON=1: capture every route as an anonymous visitor (used in CI; no login state).
const anon = process.env.SCREENSHOT_ANON === '1';
const publicRoutes = new Set(['/onboarding', '/auth/login', '/auth/verify', '/offline']);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function fileToRoute(file) {
  let relative = path.relative(appRoot, path.dirname(file)).split(path.sep);
  relative = relative.filter(segment => !(segment.startsWith('(') && segment.endsWith(')')));
  if (relative.some(segment => segment === 'api')) return null;
  const route = '/' + relative.join('/');
  return route === '/' ? '/' : route.replace(/\/+$/, '');
}

function templateMatches(template, pathname) {
  const parts = template.split('/').filter(Boolean);
  const actual = pathname.split('/').filter(Boolean);
  if (parts.length !== actual.length) return false;
  return parts.every((part, i) => /^\[\[?\.\.\./.test(part) || /^\[.+\]$/.test(part) || part === actual[i]);
}

async function getSitemapRoutes(templates) {
  try {
    const response = await fetch(`${baseURL}/sitemap.xml`);
    if (!response.ok) return [];
    const xml = await response.text();
    const origin = new URL(baseURL).origin;
    return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
      .map(match => {
        try {
          const url = new URL(match[1].trim());
          return url.origin === origin ? url.pathname : null;
        } catch { return null; }
      })
      .filter(Boolean)
      .filter(route => templates.some(template => templateMatches(template, route)));
  } catch {
    return [];
  }
}

const config = JSON.parse(await readFile(configFile, 'utf8'));
const discoveredTemplates = (await walk(appRoot)).map(fileToRoute).filter(Boolean);
const templates = [...new Set(discoveredTemplates)].sort();
const staticRoutes = templates.filter(route => !route.includes('['));
const dynamicTemplates = templates.filter(route => route.includes('['));
const configuredRoutes = Object.entries(config.routes || {}).flatMap(([template, routes]) =>
  Array.isArray(routes) ? routes.filter(route => typeof route === 'string' && route.startsWith('/')) : []
);
const sitemapRoutes = await getSitemapRoutes(dynamicTemplates);
const routes = [...new Set([...staticRoutes, ...configuredRoutes, ...sitemapRoutes])].sort();
const unresolvedDynamic = dynamicTemplates.filter(template =>
  !(config.routes?.[template]?.length) && !sitemapRoutes.some(route => templateMatches(template, route))
);

if (routes.length === 0) throw new Error('No App Router pages were discovered.');
await rm(runDir, { recursive: true, force: true });
for (const device of devicesToRun) await mkdir(path.join(runDir, device.name), { recursive: true });

let authAvailable = false;
try { await access(authFile); authAvailable = true; } catch {}
const report = {
  baseURL,
  generatedAt: new Date().toISOString(),
  discoveredPageTemplates: templates,
  routes,
  unresolvedDynamicRoutes: unresolvedDynamic,
  devices: {},
  failures: [],
  skippedProtectedRoutes: []
};

for (const device of devicesToRun) {
  const browser = await chromium.launch({ headless: true });
  const deviceReport = { captured: [], failed: [], skipped: [] };
  report.devices[device.name] = deviceReport;
  try {
    for (const route of routes) {
      const isPublic = anon || publicRoutes.has(route);
      if (!isPublic && !authAvailable) {
        deviceReport.skipped.push({ route, reason: 'Run npm run screenshots:auth to create a local signed-in session.' });
        report.skippedProtectedRoutes.push(route);
        continue;
      }

      const contextOptions = {
        viewport: device.viewport,
        deviceScaleFactor: device.deviceScaleFactor,
        isMobile: device.isMobile,
        hasTouch: device.hasTouch ?? false
      };
      if (!isPublic) contextOptions.storageState = authFile;
      const context = await browser.newContext(contextOptions);
      try {
        const origin = new URL(baseURL);
        await context.addCookies([{
          name: 'vytanexa_first_run', value: 'done', domain: origin.hostname, path: '/',
          secure: origin.protocol === 'https:', sameSite: 'Lax'
        }]);
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', error => pageErrors.push(error.message));
        const response = await page.goto(`${baseURL}${route}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await page.evaluate(async () => {
          if (document.fonts?.ready) await document.fonts.ready;
          const step = Math.max(400, Math.floor(window.innerHeight * 0.75));
          for (let y = 0; y < document.body.scrollHeight; y += step) {
            window.scrollTo(0, y);
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(500);

        const safeName = route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '__').replace(/\[|\]/g, '').replace(/[^a-zA-Z0-9_-]/g, '_');
        const routeDir = path.join(runDir, device.name);
        await page.screenshot({ path: path.join(routeDir, `${safeName}.png`), fullPage: true, animations: 'disabled' });
        await page.screenshot({ path: path.join(routeDir, `${safeName}.viewport.png`), fullPage: false, animations: 'disabled' });
        const finalUrl = page.url();
        const status = response?.status() ?? null;
        const redirectedToAuth = !isPublic && !anon && new URL(finalUrl).pathname.startsWith('/auth/');
        const item = { route, status, finalUrl, pageErrors };
        if ((status && status >= 400) || redirectedToAuth || pageErrors.length) {
          deviceReport.failed.push({ ...item, reason: redirectedToAuth ? 'Protected route redirected to authentication; session may be expired or unauthorized.' : 'HTTP error or browser page error.' });
          report.failures.push({ device: device.name, ...deviceReport.failed.at(-1) });
        } else {
          deviceReport.captured.push(item);
        }
        await page.close();
      } catch (error) {
        const item = { route, error: error.message };
        deviceReport.failed.push(item);
        report.failures.push({ device: device.name, ...item });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

await writeFile(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
const summary = [
  '# Vytanexa screenshot run',
  '',
  `- Base URL: ${baseURL}`,
  `- Generated: ${report.generatedAt}`,
  `- Discovered page templates: ${templates.length}`,
  `- Concrete routes queued: ${routes.length}`,
  `- Unresolved dynamic templates: ${unresolvedDynamic.length}`,
  `- Failures: ${report.failures.length}`,
  '',
  '## Dynamic routes needing real URLs',
  ...(unresolvedDynamic.length ? unresolvedDynamic.map(route => `- ${route}`) : ['- None']),
  '',
  '## Device results',
  ...Object.entries(report.devices).flatMap(([name, result]) => [
    `### ${name}`,
    `- Captured: ${result.captured.length}`,
    `- Failed: ${result.failed.length}`,
    `- Skipped (auth unavailable): ${result.skipped.length}`
  ]),
  '',
  'See report.json for route-by-route details.'
].join('\n');
await writeFile(path.join(runDir, 'README.md'), summary);
console.log(summary);
console.log(`\nScreenshots saved to: ${path.relative(repoRoot, runDir)}`);
if (report.skippedProtectedRoutes.length) console.log('\nProtected routes were skipped because no local auth state was found. Run: npm run screenshots:auth');
if (unresolvedDynamic.length) console.log('\nAdd real dynamic URLs to tools/screenshots/routes.json or make them available in the sitemap.');
if (report.failures.length) process.exitCode = 1;
