/**
 * Access presets for agent tokens (pure, unit-tested).
 * A preset expands to explicit per-operation grants. `approve` is the default
 * and is therefore never stored. Critical operations can never be `allow`.
 */
export type PresetId = 'reset' | 'read_only' | 'content_editor' | 'moderator';

export type PresetOp = { id: string; tier: 'standard' | 'high' | 'critical' };
export type GrantSpec = { operation: string; mode: 'allow' | 'deny'; daily_limit: number | null };

export const PRESET_LABEL: Record<PresetId, string> = {
  reset: 'সব অনুমোদনসাপেক্ষ (ডিফল্ট)',
  read_only: 'শুধু পড়া (সব নিষিদ্ধ)',
  content_editor: 'কনটেন্ট এডিটর',
  moderator: 'মডারেটর',
};

export const PRESET_HELP: Record<PresetId, string> = {
  reset: 'সব গ্র্যান্ট মুছে ডিফল্টে ফেরে: যা-ই propose করুক, আপনার অনুমোদন লাগবে।',
  read_only: 'কোনো কাজ propose করা যাবে না।',
  content_editor: 'আর্টিকেল/পোল/কাস্টম পেজ তৈরি ও এডিট নিজে নিজে চলে (দিনে ৩০টি পর্যন্ত); মুছে ফেলা নিষিদ্ধ; বাকি সব অনুমোদন লাগবে।',
  moderator: 'লিড স্ট্যাটাস, অফিসিয়াল উত্তর ও পোল বন্ধ নিজে নিজে চলে (দিনে ৫০টি পর্যন্ত); মুছে ফেলা নিষিদ্ধ; বাকি সব অনুমোদন লাগবে।',
};

const CONTENT_ALLOW = ['articles.create', 'articles.update', 'polls.create', 'polls.update', 'custom_pages.create', 'custom_pages.update'];
const MODERATOR_ALLOW = ['leads.set_status', 'qa.answer', 'polls.close'];

export function presetGrants(preset: PresetId, ops: PresetOp[]): GrantSpec[] {
  const out: GrantSpec[] = [];
  for (const op of ops) {
    const isDelete = op.id.endsWith('.delete');
    if (preset === 'read_only') {
      out.push({ operation: op.id, mode: 'deny', daily_limit: null });
    } else if (preset === 'content_editor' || preset === 'moderator') {
      const allowList = preset === 'content_editor' ? CONTENT_ALLOW : MODERATOR_ALLOW;
      if (allowList.includes(op.id) && op.tier !== 'critical') {
        out.push({ operation: op.id, mode: 'allow', daily_limit: preset === 'content_editor' ? 30 : 50 });
      } else if (isDelete) {
        out.push({ operation: op.id, mode: 'deny', daily_limit: null });
      }
    }
  }
  return out;
}

/** True when an `allow` grant has used up today's allowance and must go to a human. */
export function limitReached(limit: number | null | undefined, usedToday: number): boolean {
  return limit != null && usedToday >= limit;
}

export function utcDayStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}
