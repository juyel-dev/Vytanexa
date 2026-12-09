type LegalKey = 'privacyPolicy' | 'privacyMetaDescription' | 'termsOfUse';

/** Message keys (namespace `more`) for built-in legal pages, so title and description follow the reader's locale. */
const LEGAL: Record<string, { title: LegalKey; description?: LegalKey }> = {
  privacy: { title: 'privacyPolicy', description: 'privacyMetaDescription' },
  terms: { title: 'termsOfUse' },
};

export function legalPageText(
  slug: string,
  t: (key: LegalKey) => string
): { title: string; description?: string } | null {
  const keys = LEGAL[slug];
  if (!keys) return null;
  return { title: t(keys.title), description: keys.description ? t(keys.description) : undefined };
}
