import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

// Repo-wide guard (audit P2 on #322/#253): every icon-only <button>/<a> in
// the admin app must have an accessible name (aria-label/title/labelledby)
// and a hit area of at least 32px. Icon-only = inner text contains no
// letter or digit (icons render as SVG, glyphs like ✕/↑/🗑️ are not names).

const here = dirname(fileURLToPath(import.meta.url)); // apps/admin/src/lib
const srcRoot = join(here, '..');

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name)) out.push(full);
  }
  return out;
}

// End of an opening tag starting at `start`, skipping {...} expressions and
// quoted strings (which may contain '>' like arrow functions).
function findTagEnd(src: string, start: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = start; i < src.length; i++) {
    const c = src[i] as string;
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return i;
  }
  return -1;
}

function innerText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&amp;|&lt;|&gt;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const hasNameText = (s: string) => /[\p{L}\p{N}]/u.test(s);

// Fixed sub-32px dimensions, or tight padding without an explicit >=32px
// height/min-height to compensate.
function hasSmallHitArea(openTag: string): boolean {
  if (/\b(?:h-[67]|w-[67])\b/.test(openTag)) return true;
  const hasMinHeight32 = /\b(?:h-8|h-9|h-10|h-11|min-h-8|min-h-\[44px\])\b/.test(openTag);
  if (!hasMinHeight32 && (/\bpy-1\b/.test(openTag) || /\bp-1\b/.test(openTag))) return true;
  return false;
}

test('no icon-only control in the admin app is unnamed or under 32px', () => {
  const violations: string[] = [];
  for (const file of sourceFiles(srcRoot)) {
    const src = readFileSync(file, 'utf8');
    let i = 0;
    while (i < src.length) {
      const bIdx = src.indexOf('<button', i);
      const aIdx = src.indexOf('<a ', i);
      const candidates = [bIdx, aIdx].filter((x) => x >= 0);
      if (candidates.length === 0) break;
      const start = Math.min(...candidates);
      const tag = src.startsWith('<button', start) ? 'button' : 'a';
      const openEnd = findTagEnd(src, start);
      if (openEnd < 0) break;
      const openTag = src.slice(start, openEnd + 1);
      const closeTag = `</${tag}>`;
      const closeIdx = src.indexOf(closeTag, openEnd);
      if (closeIdx < 0) break;
      const inner = src.slice(openEnd + 1, closeIdx);
      i = closeIdx + closeTag.length;
      if (openTag.length + inner.length > 2500) continue;
      if (hasNameText(innerText(inner))) continue; // text controls are fine
      const rel = `${relative(srcRoot, file)}:${src.slice(0, start).split('\n').length}`;
      const named = /aria-label\s*=/.test(openTag) || /title\s*=/.test(openTag) || /aria-labelledby\s*=/.test(openTag);
      if (!named) violations.push(`${rel}: <${tag}> has no accessible name`);
      else if (hasSmallHitArea(openTag)) violations.push(`${rel}: <${tag}> hit area under 32px`);
    }
  }
  assert.deepEqual(violations, []);
});
