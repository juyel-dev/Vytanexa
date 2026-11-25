import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const here = path.dirname(fileURLToPath(import.meta.url));
const baseURL = (process.env.SCREENSHOT_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const authDir = path.join(here, '.auth');
const authFile = path.join(authDir, 'user.json');
const origin = new URL(baseURL);

await mkdir(authDir, { recursive: true });
const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.addCookies([{
  name: 'vytanexa_first_run',
  value: 'done',
  domain: origin.hostname,
  path: '/',
  httpOnly: false,
  secure: origin.protocol === 'https:',
  sameSite: 'Lax'
}]);

const page = await context.newPage();
try {
  await page.goto(`${baseURL}/auth/login`, { waitUntil: 'domcontentloaded' });
  console.log('\nA browser window has opened at the Vytanexa login page.');
  console.log('Complete the normal sign-in flow (including OTP/Google verification).');
  console.log('When you are fully signed in and can see the user app, return here.');
  const rl = readline.createInterface({ input: stdin, output: stdout });
  await rl.question('Press ENTER to save the authenticated browser session... ');
  rl.close();

  const current = new URL(page.url());
  if (current.origin !== origin.origin || current.pathname.startsWith('/auth/')) {
    throw new Error(`Sign-in does not appear complete. Current page: ${page.url()}`);
  }
  await context.storageState({ path: authFile, indexedDB: true });
  console.log(`\nSaved local auth state: ${authFile}`);
  console.log('This file contains sensitive session credentials and is git-ignored.');
} finally {
  await browser.close();
}
