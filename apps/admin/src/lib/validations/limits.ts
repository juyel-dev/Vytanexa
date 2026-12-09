import { z } from 'zod';

/**
 * Request-size limits for admin/agent mutation schemas (#213, GHSA-mrhx-c7xc-m3w5).
 * Every collection in a request-facing schema has a maximum; these are deliberately
 * generous for real editorial work and tiny next to what an attacker could send.
 */
export const LIMITS = {
  /** Whole request body (enforced in middleware before parsing). */
  bodyBytes: 1_000_000,
  tags: 30, // article/doctor/category tag-like lists
  tagLen: 100,
  chambers: 10,
  scheduleEntries: 21, // 7 days x up to 3 sessions
  hospitalServices: 60,
  customPageBlocks: 200,
  blockBytes: 100_000,
  blockDepth: 8,
  recordKeys: 200, // flags, permissions, plan benefits, menu visibility
  jsonBytes: 20_000, // free-form JSON objects (plan benefits)
} as const;

export const tagList = (max: number = LIMITS.tags, itemMax: number = LIMITS.tagLen) =>
  z.array(z.string().trim().max(itemMax, `সর্বোচ্চ ${itemMax} অক্ষর`)).max(max, `সর্বোচ্চ ${max}টি`);

/** Record with a bounded number of keys (and bounded key length). */
export const boundedRecord = <T extends z.ZodTypeAny>(value: T, maxKeys: number = LIMITS.recordKeys) =>
  z
    .record(z.string().max(100), value)
    .refine((r) => Object.keys(r).length <= maxKeys, { message: `সর্বোচ্চ ${maxKeys}টি এন্ট্রি` });

/** true when `v` nests deeper than maxDepth or has more than maxNodes values. Iterative: no stack blowup. */
export function exceedsShape(v: unknown, maxDepth: number, maxNodes = 5_000): boolean {
  const stack: [unknown, number][] = [[v, 1]];
  let nodes = 0;
  while (stack.length) {
    const [cur, depth] = stack.pop()!;
    if (++nodes > maxNodes || depth > maxDepth) return true;
    if (cur && typeof cur === 'object') {
      for (const child of Array.isArray(cur) ? cur : Object.values(cur)) stack.push([child, depth + 1]);
    }
  }
  return false;
}

/** Free-form JSON object with bounded depth, node count and serialized size. */
export const boundedJsonObject = (maxBytes: number = LIMITS.jsonBytes, maxDepth: number = LIMITS.blockDepth) =>
  z
    .record(z.string().max(100), z.unknown())
    .refine((o) => !exceedsShape(o, maxDepth), { message: 'অতিরিক্ত নেস্টেড বা বড় ডেটা' })
    .refine((o) => JSON.stringify(o).length <= maxBytes, { message: 'ডেটা অতিরিক্ত বড়' });
