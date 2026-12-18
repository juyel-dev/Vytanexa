import { NAV_GROUPS, type NavGroup } from './nav-config.ts';

export type BreadcrumbCrumb = {
  /** i18n key from nav-config (e.g. "nav.doctors"), or null for raw text. */
  labelKey: string | null;
  /** Raw fallback text (the last URL segment) when no nav item matches it. */
  text: string | null;
  /** Link target, or null for the current page / a plain group label. */
  href: string | null;
};

function normalize(pathname: string): string {
  const clean = pathname.split('?')[0]?.split('#')[0] ?? '';
  if (clean.length > 1 && clean.endsWith('/')) return clean.slice(0, -1);
  return clean === '' ? '/' : clean;
}

/**
 * Derive TopBar breadcrumbs from the nav model (issue #255).
 * - Exact nav match: [group, item(current)] — root collapses to just [home].
 * - Nested route under a nav item: [group, item(link), last segment as text].
 * - Unknown route: safe fallback to a single Dashboard link.
 */
export function breadcrumbForPath(pathname: string, groups: NavGroup[] = NAV_GROUPS): BreadcrumbCrumb[] {
  const path = normalize(pathname);
  const home: BreadcrumbCrumb = { labelKey: 'nav.dashboardHome', text: null, href: '/' };

  if (path === '/') {
    return [{ ...home, href: null }];
  }

  const matches: { group: NavGroup; itemHref: string; itemLabelKey: string; exact: boolean }[] = [];
  for (const group of groups) {
    for (const item of group.items) {
      if (item.href === '/') continue;
      if (item.href === path) {
        matches.push({ group, itemHref: item.href, itemLabelKey: item.labelKey, exact: true });
      } else if (path.startsWith(item.href + '/')) {
        matches.push({ group, itemHref: item.href, itemLabelKey: item.labelKey, exact: false });
      }
    }
  }
  if (matches.length === 0) return [home];

  // Longest matching href wins; an exact match always beats a prefix match.
  matches.sort((a, b) => Number(b.exact) - Number(a.exact) || b.itemHref.length - a.itemHref.length);
  const best = matches[0] as (typeof matches)[number];

  const crumbs: BreadcrumbCrumb[] = [
    { labelKey: best.group.labelKey, text: null, href: null },
  ];
  if (best.exact) {
    crumbs.push({ labelKey: best.itemLabelKey, text: null, href: null });
  } else {
    crumbs.push({ labelKey: best.itemLabelKey, text: null, href: best.itemHref });
    const lastSegment = path.slice(path.lastIndexOf('/') + 1);
    crumbs.push({ labelKey: null, text: lastSegment, href: null });
  }
  return crumbs;
}
