#!/usr/bin/env node
/**
 * Admin visual harness runner (audit tooling, local only).
 *
 * One command: builds the admin app against the fake Supabase, starts both
 * servers on free ports, captures every dashboard screen at the requested
 * widths, writes PNGs + a manifest.json, then shuts everything down.
 *
 *   node tools/admin-visual-harness/run.mjs [--skip-build] [--routes=/,/doctors] [--widths=1440,820] [--out=dir]
 *
 * Reliability notes (the failures this exists to prevent):
 * - Refuses to start if ports 3001/54321 are already taken — a stale
 *   `next start` serving an old build from memory is how earlier captures
 *   silently screenshot the wrong code.
 * - Always builds with the fake Supabase env unless --skip-build: NEXT_PUBLIC_*
 *   values are baked in at build time, so a build made against the real
 *   project can never be reused against the fake one.
 * - Never runs `next build` while a dev server shares the same .next dir;
 *   production `next start` only, and children are killed on exit.
 * - Chromium is auto-detected (system Chrome/Edge) because the Playwright
 *   browser download for the pinned version may not be present locally.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)); // tools/admin-visual-harness
const repoRoot = resolve(here, '..', '..');
const adminDir = join(repoRoot, 'apps', 'admin');
const FAKE_URL = 'http://127.0.0.1:54321';
const APP_URL = 'http://127.0.0.1:3001';

const DEFAULT_ROUTES = [
  '/', '/doctors', '/doctors/new', '/hospitals', '/categories', '/locations',
  '/blood-donors', '/ambulance', '/doctor-claims', '/doctor-reviews',
  '/moderation/reviews', '/moderation/qa', '/moderation/answers', '/moderation/reports',
  '/articles', '/symptoms', '/test-catalog', '/qa', '/polls', '/pages',
  '/notifications', '/leads', '/subscriptions', '/ads', '/analytics',
  '/admins', '/agent', '/audit-log', '/settings',
  '/god-mode/homepage', '/god-mode/theme', '/god-mode/footer', '/god-mode/flags', '/god-mode/menu',
  '/login',
];

function parseArgs(argv) {
  const args = { routes: DEFAULT_ROUTES, widths: [1440, 820], out: join(here, 'baseline'), skipBuild: false, list: false };
  for (const a of argv) {
    if (a === '--skip-build') args.skipBuild = true;
    else if (a === '--list') args.list = true;
    else if (a.startsWith('--routes=')) args.routes = a.slice('--routes='.length).split(',').map((s) => s.trim()).filter(Boolean);
    else if (a.startsWith('--widths=')) args.widths = a.slice('--widths='.length).split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isFinite(n) && n > 0);
    else if (a.startsWith('--out=')) args.out = resolve(a.slice('--out='.length));
    else throw new Error(`unknown arg: ${a}`);
  }
  return args;
}

function portOccupied(port) {
  return new Promise((res) => {
    const sock = createConnection({ host: '127.0.0.1', port });
    sock.once('connect', () => { sock.destroy(); res(true); });
    sock.once('error', () => res(false));
    sock.setTimeout(600, () => { sock.destroy(); res(false); });
  });
}

async function waitForHttp(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url, { redirect: 'manual' });
      if (r.status < 500) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

function chromeExecutable() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return candidates.find((p) => existsSync(p));
}

function slugFor(route) {
  return (route.replace(/^\//, '').replace(/\//g, '_') || 'home');
}

function killChild(child) {
  if (!child || child.killed) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.list) {
    console.log(`routes (${args.routes.length}): ${args.routes.join(' ')}`);
    console.log(`widths: ${args.widths.join(', ')}  out: ${args.out}`);
    return;
  }

  for (const port of [3001, 54321]) {
    if (await portOccupied(port)) {
      console.error(`port ${port} is already in use — a stale server is likely running. Stop it first (e.g. find the listener on :${port} and kill that PID), then re-run.`);
      process.exit(2);
    }
  }

  const fakeEnv = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: FAKE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'service',
  };

  if (!args.skipBuild || !existsSync(join(adminDir, '.next', 'BUILD_ID'))) {
    console.log('building admin app against fake supabase…');
    const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const build = spawnSync(npm, ['run', 'build', '--workspace=apps/admin'], { cwd: repoRoot, env: fakeEnv, stdio: 'inherit', shell: process.platform === 'win32' });
    if (build.status !== 0) { console.error('build failed'); process.exit(1); }
  } else {
    console.log('skipping build (--skip-build)');
  }

  console.log('starting fake supabase + admin (production)…');
  const fake = spawn(process.execPath, [join(here, 'fake-supabase.js')], { stdio: 'pipe' });
  fake.stdout.on('data', (d) => process.stdout.write(`[fake] ${d}`));
  fake.stderr.on('data', (d) => process.stderr.write(`[fake] ${d}`));
  const nextBin = join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');
  const server = spawn(process.execPath, [nextBin, 'start', '-p', '3001'], { cwd: adminDir, env: fakeEnv, stdio: 'pipe' });
  server.stdout.on('data', (d) => process.stdout.write(`[next] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`[next] ${d}`));

  const cleanup = () => { killChild(server); killChild(fake); };
  process.on('SIGINT', () => { cleanup(); process.exit(130); });

  try {
    if (!(await waitForHttp(`${FAKE_URL}/auth/v1/user`, 30000))) throw new Error('fake supabase did not come up on 54321');
    if (!(await waitForHttp(`${APP_URL}/login`, 90000))) throw new Error('admin app did not come up on 3001');

    const { chromium } = await import('playwright');
    const executablePath = chromeExecutable();
    console.log(`launching chromium${executablePath ? ` (${executablePath})` : ' (playwright default)'}…`);
    const browser = await chromium.launch(executablePath ? { executablePath } : {});
    const sess = {
      access_token: 'fake.jwt.token', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600,
      token_type: 'bearer',
      user: { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'juyel@example.com' },
    };
    const cookieValue = 'base64-' + Buffer.from(JSON.stringify(sess)).toString('base64url');
    const manifest = [];

    for (const width of args.widths) {
      const outDir = join(args.out, String(width));
      mkdirSync(outDir, { recursive: true });
      const context = await browser.newContext({ viewport: { width, height: width >= 1200 ? 900 : 1180 } });
      await context.addCookies([{ name: 'sb-127-auth-token', value: cookieValue, url: APP_URL }]);
      const page = await context.newPage();
      const consoleErrors = [];
      page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 160)); });
      page.on('pageerror', (e) => consoleErrors.push(String(e).slice(0, 160)));

      for (const route of args.routes) {
        const file = join(outDir, `${slugFor(route)}.png`);
        const errorsBefore = consoleErrors.length;
        try {
          await page.goto(APP_URL + route, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await page.waitForSelector('aside', { timeout: 8000 }).catch(() => null);
          await page.waitForTimeout(900);
          await page.screenshot({ path: file });

          // Shell account-menu interaction probe (#317 split c): open the
          // menu on the dashboard route, screenshot it, verify the
          // Coming-soon rows exist, then close via Escape and verify.
          if (route === '/' && width >= 1200) {
            const accountDir = join(args.out, String(width));
            try {
              const btn = page.getByRole('button', { name: 'অ্যাকাউন্ট মেনু' }).first();
              await btn.click({ timeout: 5000 });
              await page.waitForTimeout(400);
              await page.screenshot({ path: join(accountDir, 'account-menu.png') });
              const disabledCount = await page.locator('[role="menuitemradio"][aria-disabled="true"]').count();
              const comingSoonTags = await page.getByText('শীঘ্রই আসছে').count();
              manifest.push({
                route: '/account-menu-probe', width, file: `${width}/account-menu.png`,
                status: disabledCount >= 3 && comingSoonTags >= 3 ? 'ok' : 'error',
                error: `disabledRadios=${disabledCount} comingSoonTags=${comingSoonTags}`,
              });
              await page.keyboard.press('Escape');
              await page.waitForTimeout(300);
              const closed = (await page.locator('[role="menuitemradio"]').count()) === 0;
              manifest.push({
                route: '/account-menu-escape', width, file: '',
                status: closed ? 'ok' : 'error', error: closed ? undefined : 'menu still open after Escape',
              });

              // Command palette (split d): Ctrl+K opens, typing filters,
              // Enter navigates, Escape restores the page.
              await page.keyboard.press('Control+k');
              await page.waitForTimeout(400);
              await page.screenshot({ path: join(accountDir, 'command-palette.png') });
              const paletteOpen = await page.locator('[role="dialog"][aria-modal="true"]').count();
              const totalResults = await page.locator('[class*="commandResult"]').count();
              await page.keyboard.type('ডাক্তার');
              await page.waitForTimeout(400);
              const filtered = await page.locator('[class*="commandResult"]').count();
              const filteredLabels = await page.locator('[class*="commandResult"]').allInnerTexts();
              await page.keyboard.press('Enter');
              await page.waitForTimeout(1500);
              const navigatedTo = page.url().replace(APP_URL, '');
              manifest.push({
                route: '/command-palette', width, file: `${width}/command-palette.png`,
                status: paletteOpen === 1 && totalResults > 5 && filtered >= 1 && navigatedTo.startsWith('/doctors') ? 'ok' : 'error',
                error: `open=${paletteOpen} results=${totalResults} filtered=${filtered} url=${navigatedTo} labels=${filteredLabels.slice(0, 3).join('|')}`,
              });

              // Attention panel (split d): open the bell, verify counted rows.
              await page.goto(APP_URL + '/', { waitUntil: 'domcontentloaded' });
              await page.waitForTimeout(1200);
              await page.getByRole('button', { name: 'মনোযোগ দরকার' }).first().click({ timeout: 5000 });
              await page.waitForTimeout(400);
              await page.screenshot({ path: join(accountDir, 'attention-panel.png') });
              const attentionRows = await page.locator('[class*="attentionItem"]').count();
              const unavailableRows = await page.getByText('পাওয়া যায়নি').count();
              manifest.push({
                route: '/attention-panel', width, file: `${width}/attention-panel.png`,
                status: attentionRows >= 5 ? 'ok' : 'error',
                error: `rows=${attentionRows} unavailable=${unavailableRows}`,
              });
              await page.keyboard.press('Escape');
            } catch (probeErr) {
              manifest.push({ route: '/account-menu-probe', width, file: '', status: 'error', error: String(probeErr).slice(0, 300) });
            }
          }
          manifest.push({
            route, width, file: `${width}/${slugFor(route)}.png`, status: 'ok',
            finalUrl: page.url().replace(APP_URL, ''), title: await page.title(),
            consoleErrors: consoleErrors.slice(errorsBefore, errorsBefore + 5),
          });
          console.log(`ok      ${width} ${route}`);
        } catch (err) {
          manifest.push({ route, width, file: `${width}/${slugFor(route)}.png`, status: 'error', error: String(err).slice(0, 300), consoleErrors: consoleErrors.slice(errorsBefore, errorsBefore + 5) });
          console.log(`ERROR   ${width} ${route} — ${String(err).slice(0, 120)}`);
        }
      }
      await context.close();
    }
    await browser.close();

    mkdirSync(args.out, { recursive: true });
    writeFileSync(join(args.out, 'manifest.json'), JSON.stringify({ generatedAt: new Date().toISOString(), routes: args.routes, widths: args.widths, results: manifest }, null, 2));
    const failed = manifest.filter((m) => m.status !== 'ok');
    console.log(`done: ${manifest.length - failed.length}/${manifest.length} ok → ${args.out}`);
    if (failed.length) process.exitCode = 1;
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
