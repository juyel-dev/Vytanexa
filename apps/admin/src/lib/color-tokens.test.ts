import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)); // apps/admin/src/lib
const repoRoot = join(here, '..', '..', '..', '..');
const requireHere = createRequire(join(repoRoot, 'packages/config/package.json'));
const tokens = requireHere('./design-tokens.js') as { colors: Record<string, Record<string, string>> };

const UTILITIES = ['bg', 'text', 'border', 'ring', 'fill', 'stroke', 'from', 'via', 'to', 'divide', 'outline', 'decoration', 'caret', 'placeholder', 'shadow'];
const COLOR_RE = new RegExp(`\\b(${UTILITIES.join('|')})-((?:brand|life|accent|emergency|neutral|tier)-[a-z0-9]+)`, 'g');

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('brand colour scales are complete from 50 to 950', () => {
  const expected = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
  for (const name of ['brand', 'life', 'accent', 'emergency', 'neutral']) {
    const scale = tokens.colors[name];
    assert.ok(scale, `${name} scale exists`);
    assert.deepEqual(Object.keys(scale).sort((a, b) => Number(a) - Number(b)), expected, `${name} scale`);
  }
});

test('no admin or web component uses an undefined colour shade', () => {
  const roots = [join(repoRoot, 'apps/admin/src'), join(repoRoot, 'apps/web/src')];
  const violations: string[] = [];
  for (const root of roots) {
    for (const file of sourceFiles(root)) {
      const src = readFileSync(file, 'utf8');
      for (const match of src.matchAll(COLOR_RE)) {
        const utilAndColor = match[2];
        if (!utilAndColor) continue;
        const color = utilAndColor.split('-')[0];
        if (!color) continue;
        const shade = utilAndColor.slice(color.length + 1);
        const scale = tokens.colors[color] as Record<string, string> | undefined;
        if (!scale || !(shade in scale)) {
          violations.push(`${relative(repoRoot, file)}: ${match[0]}`);
        }
      }
    }
  }
  assert.deepEqual(violations, []);
});
