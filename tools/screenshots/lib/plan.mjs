// Single entry point shared by `plan.mjs` (CI validate job) and `capture.mjs`: discovery -> selection -> matrix.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discover } from './discovery.mjs';
import { loadScenarios, selectScenarios } from './states.mjs';
import { parseSelection, validateSelection, buildMatrix } from './selection.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '../../..');

export async function makePlan(env = process.env) {
  const sel = parseSelection(env);
  if (!sel.enabled) return { sel, disabled: true, errors: [], selected: [], matrix: [], catalog: null, states: [] };
  const catalog = await discover({ appRoot: path.join(repoRoot, 'apps/web/src/app'), baseURL: sel.baseURL, configFile: path.join(here, '../routes.json') });
  const { errors, selected } = validateSelection(sel, catalog);
  const st = selectScenarios(await loadScenarios(path.join(here, '../states.json')), env.SCREENSHOT_STATES);
  errors.push(...st.errors);
  return { sel, disabled: false, errors, selected, matrix: errors.length ? [] : buildMatrix(selected, sel), catalog, states: st.selected };
}
