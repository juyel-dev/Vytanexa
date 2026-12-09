import type { RichTextBlock } from './custom-page-blocks.ts';

/** Body for the reader's locale: translation first, then the block's default `content_html`. */
export function richTextForLocale(block: Pick<RichTextBlock, 'content_html' | 'content_html_translations'>, locale: string): string {
  const t = block.content_html_translations?.[locale];
  if (typeof t === 'string' && t.trim()) return t;
  return block.content_html ?? '';
}
