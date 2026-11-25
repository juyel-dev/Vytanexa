import { readFile } from 'node:fs/promises';

const KINDS = new Set(['click', 'hover', 'fill', 'press', 'waitFor', 'wait']);

export async function loadScenarios(file) {
  return JSON.parse(await readFile(file, 'utf8')).scenarios ?? [];
}

/** Pure: validate scenario definitions and the SCREENSHOT_STATES selection. Returns {errors, selected}. */
export function selectScenarios(scenarios, spec) {
  const errors = [];
  const text = (spec ?? '').trim();
  if (!text || text === 'none') return { errors, selected: [] };
  const byId = new Map(scenarios.map((s) => [s.id, s]));
  for (const s of scenarios) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(s.id ?? '')) errors.push(`scenario id "${s.id}" is invalid`);
    if (!String(s.route ?? '').startsWith('/')) errors.push(`scenario ${s.id}: route must start with /`);
    for (const step of s.steps ?? []) {
      const kind = Object.keys(step)[0];
      if (Object.keys(step).length !== 1 || !KINDS.has(kind)) errors.push(`scenario ${s.id}: unsupported step ${JSON.stringify(step)}`);
    }
  }
  if (text === 'all') return { errors, selected: scenarios };
  const selected = [];
  for (const id of text.split(',').map((x) => x.trim()).filter(Boolean)) {
    if (!byId.has(id)) errors.push(`unknown state "${id}". Known: ${[...byId.keys()].join(', ')}`);
    else selected.push(byId.get(id));
  }
  return { errors, selected };
}

export async function runSteps(page, steps) {
  for (const step of steps) {
    const [kind, arg] = Object.entries(step)[0];
    if (kind === 'click') await page.locator(arg).first().click({ timeout: 8000 });
    else if (kind === 'hover') await page.locator(arg).first().hover({ timeout: 8000 });
    else if (kind === 'fill') await page.locator(arg[0]).first().fill(String(arg[1]), { timeout: 8000 });
    else if (kind === 'press') await page.keyboard.press(arg);
    else if (kind === 'waitFor') await page.locator(arg).first().waitFor({ timeout: 8000 });
    else if (kind === 'wait') await page.waitForTimeout(Math.min(Number(arg) || 0, 5000));
  }
}
