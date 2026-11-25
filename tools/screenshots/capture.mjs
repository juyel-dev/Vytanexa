import { chromium, devices } from 'playwright';
import { mkdir, stat, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { makePlan, repoRoot } from './lib/plan.mjs';
import { VIEWPORTS } from './lib/selection.mjs';
import { runSteps } from './lib/states.mjs';
import { buildReport, renderMarkdown } from './lib/report.mjs';

const plan = await makePlan();
if (plan.disabled) { console.log('Screenshot generation is OFF. Nothing captured.'); process.exit(0); }
if (plan.errors.length) { console.error('Invalid selection:\n' + plan.errors.map((e) => `  - ${e}`).join('\n')); process.exit(2); }

const { sel, selected, matrix, catalog, states } = plan;
const stateResults = [];
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const runDir = path.join(repoRoot, 'artifacts/screenshots', runId);
await mkdir(runDir, { recursive: true });
const origin = new URL(sel.baseURL);
const normPath = (p) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

// Authenticated state comes from a secret, is written outside the artifact dir and removed afterwards; it is never logged.
let authFile = null;
if (matrix.some((m) => m.auth === 'authenticated')) {
  authFile = path.join(tmpdir(), `vtx-auth-${process.pid}.json`);
  await writeFile(authFile, Buffer.from(process.env.SCREENSHOT_AUTH_STATE, 'base64'), { mode: 0o600 });
}

const contextOptions = (viewport, theme, auth) => {
  const base = viewport === 'mobile' ? { ...devices['iPhone 13'] } : { viewport: VIEWPORTS.desktop.viewport, deviceScaleFactor: 1, isMobile: false, hasTouch: false };
  return { ...base, colorScheme: theme, reducedMotion: 'reduce', ...(auth === 'authenticated' ? { storageState: authFile } : {}) };
};

const results = [];
const hashes = new Map();
const groups = new Map();
for (const m of matrix) {
  const key = `${m.auth}|${m.viewport}|${m.theme}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(m);
}

const browser = await chromium.launch({ headless: true });
try {
  for (const [key, entries] of groups) {
    const [auth, viewport, theme] = key.split('|');
    const context = await browser.newContext(contextOptions(viewport, theme, auth));
    // Skip the first-run onboarding gate: the middleware reads the cookie, FirstRunGate reads localStorage.
    await context.addCookies([{ name: 'vytanexa_first_run', value: 'done', domain: origin.hostname, path: '/', secure: origin.protocol === 'https:', sameSite: 'Lax' }]);
    await context.addInitScript(() => { try { localStorage.setItem('vytanexa_first_run', 'done'); } catch {} });
    try {
      for (const m of entries) {
        const r = { id: m.id, route: m.route, auth, viewport, theme, status: 'failed', httpStatus: null, finalPath: null, file: null, viewportFile: null, errors: [], note: null };
        results.push(r);
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (e) => pageErrors.push(e.message));
        try {
          const response = await page.goto(`${sel.baseURL}${m.route}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
          await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
          // The app sets html{scroll-behavior:smooth}; force instant scrolling so the reset to top is not still animating.
          await page.addStyleTag({ content: 'html,body{scroll-behavior:auto !important}' });
          await page.evaluate(async () => {
            if (document.fonts?.ready) await document.fonts.ready;
            const step = Math.max(400, Math.floor(window.innerHeight * 0.75));
            for (let y = 0; y < document.body.scrollHeight; y += step) { window.scrollTo(0, y); await new Promise((res) => setTimeout(res, 100)); }
            window.scrollTo(0, 0);
            await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
          });
          await page.waitForTimeout(300);
          const scrollY = await page.evaluate(() => window.scrollY);
          if (scrollY !== 0) pageErrors.push(`capture not at top (scrollY=${scrollY})`);
          r.httpStatus = response?.status() ?? null;
          r.finalPath = normPath(new URL(page.url()).pathname);

          const full = path.join(runDir, m.file), vp = path.join(runDir, m.viewportFile);
          await mkdir(path.dirname(full), { recursive: true });
          await page.screenshot({ path: vp, fullPage: false, animations: 'disabled' });
          // Fixed chrome (bottom nav, FAB) would float mid-document in a full-page image: hide it for that shot only.
          const hidden = await page.evaluate(() => {
            const els = [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed');
            els.forEach((e) => { e.dataset.vtxPrev = e.style.visibility; e.style.visibility = 'hidden'; });
            return els.length;
          });
          const buf = await page.screenshot({ path: full, fullPage: true, animations: 'disabled' });
          if (hidden) await page.evaluate(() => document.querySelectorAll('[data-vtx-prev]').forEach((e) => { e.style.visibility = e.dataset.vtxPrev; delete e.dataset.vtxPrev; }));
          r.file = m.file; r.viewportFile = m.viewportFile;
          hashes.set(`${auth}|${viewport}|${theme}|${m.id}`, createHash('sha256').update(buf).digest('hex'));

          const errs = [];
          if (r.httpStatus && r.httpStatus >= 400) errs.push(`HTTP ${r.httpStatus}`);
          if (pageErrors.length) errs.push(...pageErrors.map((e) => `page error: ${e.slice(0, 160)}`));
          const toAuth = r.finalPath.startsWith('/auth/') && !m.route.startsWith('/auth/');
          if (r.finalPath !== normPath(m.route)) {
            if (auth === 'anonymous' && toAuth) { r.status = 'redirected'; r.note = 'requires sign-in; captured the login page'; }
            else errs.push(auth === 'authenticated' && toAuth ? 'authentication failed (session expired or invalid)' : `unexpected redirect to ${r.finalPath}`);
          }
          const sizes = await Promise.all([stat(full), stat(vp)]).catch(() => null);
          if (!sizes || sizes.some((s) => s.size === 0)) errs.push('screenshot file missing or empty');
          r.errors = errs;
          if (errs.length) r.status = 'failed'; else if (r.status !== 'redirected') r.status = 'captured';
        } catch (error) {
          r.errors = [String(error.message).split('\n')[0]];
          r.status = 'failed';
        } finally {
          await page.close();
        }
      }
      // Explicit interaction states: once per auth+viewport (first selected theme), and never mutating: non-GET requests are blocked.
      const firstTheme = [...new Set(matrix.map((m) => m.theme))][0];
      if (states.length && theme === firstTheme) {
        await context.route('**/*', (route) => (route.request().method() === 'GET' || route.request().method() === 'HEAD' ? route.continue() : route.abort('blockedbyclient')));
        for (const sc of states) {
          const file = path.join(auth === 'authenticated' && sel.auth === 'both' ? 'authenticated' : '', 'states', viewport, `${sc.id}.png`).replace(/^\//, '');
          const sr = { id: sc.id, route: sc.route, auth, viewport, theme, status: 'failed', file: null, errors: [] };
          stateResults.push(sr);
          const page = await context.newPage();
          const perr = [];
          page.on('pageerror', (e) => perr.push(`page error: ${e.message.slice(0, 160)}`));
          try {
            const resp = await page.goto(`${sel.baseURL}${sc.route}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
            await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
            if (resp && resp.status() >= 400) sr.errors.push(`HTTP ${resp.status()}`);
            await runSteps(page, sc.steps ?? []);
            await mkdir(path.dirname(path.join(runDir, file)), { recursive: true });
            await page.screenshot({ path: path.join(runDir, file), fullPage: false, animations: 'disabled' });
            sr.file = file;
            sr.errors.push(...perr);
          } catch (error) { sr.errors.push(String(error.message).split('\n')[0]); }
          finally { await page.close(); }
          sr.status = sr.errors.length ? 'failed' : 'captured';
        }
        await context.unroute('**/*');
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  if (authFile) await rm(authFile, { force: true });
}

// The app has no dark theme: a dark capture identical to its light twin says so instead of pretending to be a variant.
for (const r of results) {
  if (r.theme !== 'dark' || r.status === 'failed') continue;
  const light = hashes.get(`${r.auth}|${r.viewport}|light|${r.id}`);
  if (light && light === hashes.get(`${r.auth}|${r.viewport}|dark|${r.id}`)) r.note = [r.note, 'identical to the light capture (no dark theme in the app)'].filter(Boolean).join('; ');
}

const report = buildReport({ runId, baseURL: sel.baseURL, sel, selected, matrix, results, unresolvedDynamic: catalog.unresolvedDynamic });
report.states = stateResults;
report.summary.stateFailed = stateResults.filter((r) => r.status === 'failed').length;
await writeFile(path.join(runDir, 'report.json'), JSON.stringify(report, null, 2));
let md = renderMarkdown(report);
if (stateResults.length) md += `\n## Interaction states\n` + stateResults.map((r) => `- [${r.status}] ${r.auth}/${r.viewport} ${r.id} (${r.route})${r.errors.length ? ': ' + r.errors.join('; ') : ''}`).join('\n') + '\n';
await writeFile(path.join(runDir, 'README.md'), md);
console.log(md);
console.log(`\nSaved to ${path.relative(repoRoot, runDir)}`);
if (results.length !== matrix.length) { console.error('Internal error: result count differs from the capture matrix.'); process.exit(3); }
if (report.summary.failed > 0 || report.summary.stateFailed > 0) process.exitCode = 1;
