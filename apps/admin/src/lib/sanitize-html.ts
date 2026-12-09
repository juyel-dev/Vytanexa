import 'server-only';
import { sanitizeContentHtml } from './sanitize-core.ts';

export { sanitizeContentHtml };

/**
 * `custom_pages.blocks` is a loosely-typed JSONB array
 * (`z.record(z.unknown())[]` in validations/custom-pages.ts) — only
 * the `rich_text` block type carries raw HTML (`content_html`,
 * confirmed against `PageBuilder.tsx` / `StaticBlocks.tsx`). Every
 * other block type (hero, image, cta_banner, faq_accordion,
 * doctor_grid, hospital_grid, poll, qa_embed, report_form, spacer)
 * stores structured fields, not HTML — left untouched.
 */
export function sanitizeCustomPageBlocks(blocks: unknown[]): unknown[] {
  return blocks.map((block) => {
    if (block && typeof block === 'object' && (block as Record<string, unknown>).type === 'rich_text') {
      const b = block as Record<string, unknown>;
      const out: Record<string, unknown> = { ...b };
      if (typeof b.content_html === 'string') out.content_html = sanitizeContentHtml(b.content_html);
      // Per-locale bodies are HTML too: sanitize each one, drop anything that is not a string.
      if (b.content_html_translations && typeof b.content_html_translations === 'object') {
        out.content_html_translations = Object.fromEntries(
          Object.entries(b.content_html_translations as Record<string, unknown>)
            .filter(([, v]) => typeof v === 'string')
            .map(([k, v]) => [k, sanitizeContentHtml(v as string)])
        );
      }
      return out;
    }
    return block;
  });
}
