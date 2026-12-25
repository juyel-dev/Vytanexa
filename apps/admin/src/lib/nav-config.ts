/**
 * Admin navigation model — reconciled master plan A1/S2 (from #317 split):
 * six primary areas, each with contextual groups of real routes (35 items).
 * The shell (AdminShell) renders the rail from areas and the context panel
 * from the active area's groups.
 *
 * `NAV_GROUPS` below is a derived compatibility view (one entry per area,
 * items flattened) kept for existing consumers — `lib/breadcrumb.ts` reads
 * group/item labelKeys from it. New code should prefer `ADMIN_AREAS`.
 *
 * Role visibility is preserved exactly as it was in the pre-shell
 * NAV_GROUPS (only /symptoms, /test-catalog, /agent are admin+super_admin;
 * /admins, /settings and /god-mode/* are super_admin-only; everything else
 * is visible to all roles). #317's draft model narrowed most items to
 * adminOnly — that capability-model change belongs to S1/#258, not the
 * shell base, so it is deliberately not carried over here.
 */
import type { AppRole } from '@/lib/supabase/auth-verify';

export type AdminNavItem = {
  href: string;
  labelKey: string;
  icon: string;
  roles?: readonly AppRole[];
  badgeKey?: string;
};

export type AdminNavGroup = {
  id: string;
  labelKey: string;
  items: readonly AdminNavItem[];
};

export type AdminArea = {
  id: string;
  labelKey: string;
  descriptionKey: string;
  icon: string;
  defaultHref: string;
  groups: readonly AdminNavGroup[];
};

const adminOnly = ['admin', 'super_admin'] as const;
const superOnly = ['super_admin'] as const;

export const ADMIN_AREAS: readonly AdminArea[] = [
  {
    id: 'overview',
    labelKey: 'nav.areaOverview',
    descriptionKey: 'nav.areaOverviewDescription',
    icon: 'layout-dashboard',
    defaultHref: '/',
    groups: [
      {
        id: 'overview',
        labelKey: 'nav.groupOverview',
        items: [
          { href: '/', labelKey: 'nav.dashboardHome', icon: 'house' },
          { href: '/data-health', labelKey: 'nav.dataHealth', icon: 'heart-pulse', roles: adminOnly },
        ],
      },
    ],
  },
  {
    id: 'directory',
    labelKey: 'nav.areaDirectory',
    descriptionKey: 'nav.areaDirectoryDescription',
    icon: 'stethoscope',
    defaultHref: '/doctors',
    groups: [
      {
        id: 'doctor-work',
        labelKey: 'nav.groupDoctorWork',
        items: [
          { href: '/doctors', labelKey: 'nav.doctors', icon: 'user-round' },
          { href: '/today', labelKey: 'nav.todayBoard', icon: 'calendar-days' },
          { href: '/doctor-claims', labelKey: 'nav.doctorClaims', icon: 'badge-check', badgeKey: '/doctor-claims' },
          { href: '/doctor-reviews', labelKey: 'nav.doctorReviews', icon: 'file-pen-line', badgeKey: '/doctor-reviews' },
          { href: '/doctor-photos', labelKey: 'nav.doctorPhotos', icon: 'images', badgeKey: '/doctor-photos' },
          { href: '/doctor-listings', labelKey: 'nav.doctorListings', icon: 'list-plus', badgeKey: '/doctor-listings' },
        ],
      },
      {
        id: 'facilities',
        labelKey: 'nav.groupFacilities',
        items: [
          { href: '/hospitals', labelKey: 'nav.hospitals', icon: 'hospital' },
          { href: '/locations', labelKey: 'nav.locations', icon: 'map-pin' },
          { href: '/categories', labelKey: 'nav.categories', icon: 'tags' },
        ],
      },
      {
        id: 'health-services',
        labelKey: 'nav.groupHealthServices',
        items: [
          { href: '/blood-donors', labelKey: 'nav.bloodDonors', icon: 'droplet' },
          { href: '/ambulance', labelKey: 'nav.ambulance', icon: 'ambulance' },
        ],
      },
    ],
  },
  {
    id: 'moderation',
    labelKey: 'nav.areaModeration',
    descriptionKey: 'nav.areaModerationDescription',
    icon: 'shield-check',
    defaultHref: '/moderation/reviews',
    groups: [
      {
        id: 'community-feedback',
        labelKey: 'nav.groupCommunityFeedback',
        items: [
          { href: '/moderation/reviews', labelKey: 'nav.reviews', icon: 'star', badgeKey: '/moderation/reviews' },
        ],
      },
      {
        id: 'questions',
        labelKey: 'nav.groupQuestions',
        items: [
          { href: '/moderation/qa', labelKey: 'nav.qa', icon: 'message-circle-question', badgeKey: '/moderation/qa' },
          { href: '/moderation/answers', labelKey: 'nav.answers', icon: 'messages-square', badgeKey: '/moderation/answers' },
        ],
      },
      {
        id: 'reports',
        labelKey: 'nav.groupReports',
        items: [
          { href: '/moderation/reports', labelKey: 'nav.reports', icon: 'flag', badgeKey: '/moderation/reports' },
        ],
      },
    ],
  },
  {
    id: 'content',
    labelKey: 'nav.areaContent',
    descriptionKey: 'nav.areaContentDescription',
    icon: 'files',
    defaultHref: '/articles',
    groups: [
      {
        id: 'editorial',
        labelKey: 'nav.groupEditorial',
        items: [
          { href: '/articles', labelKey: 'nav.articles', icon: 'newspaper' },
        ],
      },
      {
        id: 'health-reference',
        labelKey: 'nav.groupHealthReference',
        items: [
          { href: '/symptoms', labelKey: 'nav.symptoms', icon: 'heart-pulse', roles: adminOnly },
          { href: '/test-catalog', labelKey: 'nav.testCatalog', icon: 'test-tube', roles: adminOnly },
        ],
      },
      {
        id: 'community-content',
        labelKey: 'nav.groupCommunityContent',
        items: [
          { href: '/qa', labelKey: 'nav.qaManage', icon: 'stethoscope' },
          { href: '/polls', labelKey: 'nav.polls', icon: 'chart-no-axes-column' },
        ],
      },
      {
        id: 'publishing',
        labelKey: 'nav.groupPublishing',
        items: [
          { href: '/pages', labelKey: 'nav.pages', icon: 'panels-top-left' },
          { href: '/notifications', labelKey: 'nav.notifications', icon: 'bell-ring' },
        ],
      },
    ],
  },
  {
    id: 'business',
    labelKey: 'nav.areaBusiness',
    descriptionKey: 'nav.areaBusinessDescription',
    icon: 'briefcase-business',
    defaultHref: '/leads',
    groups: [
      {
        id: 'enquiries',
        labelKey: 'nav.groupEnquiries',
        items: [
          { href: '/leads', labelKey: 'nav.leads', icon: 'inbox', badgeKey: '/leads' },
        ],
      },
      {
        id: 'revenue-promotion',
        labelKey: 'nav.groupRevenuePromotion',
        items: [
          { href: '/subscriptions', labelKey: 'nav.subscriptions', icon: 'credit-card' },
          { href: '/ads', labelKey: 'nav.ads', icon: 'megaphone' },
        ],
      },
    ],
  },
  {
    id: 'control',
    labelKey: 'nav.areaControl',
    descriptionKey: 'nav.areaControlDescription',
    icon: 'sliders-horizontal',
    defaultHref: '/analytics',
    groups: [
      {
        id: 'platform',
        labelKey: 'nav.groupPlatform',
        items: [
          { href: '/analytics', labelKey: 'nav.analytics', icon: 'chart-no-axes-combined' },
          { href: '/audit-log', labelKey: 'nav.auditLog', icon: 'scroll-text' },
        ],
      },
      {
        id: 'access-automation',
        labelKey: 'nav.groupAccessAutomation',
        items: [
          { href: '/admins', labelKey: 'nav.admins', icon: 'users-round', roles: superOnly },
          { href: '/agent', labelKey: 'nav.agent', icon: 'bot', roles: adminOnly },
          { href: '/settings', labelKey: 'nav.settings', icon: 'settings', roles: superOnly },
        ],
      },
      {
        id: 'protected-controls',
        labelKey: 'nav.groupProtectedControls',
        items: [
          { href: '/god-mode/homepage', labelKey: 'nav.homepage', icon: 'panels-top-left', roles: superOnly },
          { href: '/god-mode/theme', labelKey: 'nav.theme', icon: 'palette', roles: superOnly },
          { href: '/god-mode/footer', labelKey: 'nav.footer', icon: 'panel-bottom', roles: superOnly },
          { href: '/god-mode/flags', labelKey: 'nav.flags', icon: 'flag-triangle-right', roles: superOnly },
          { href: '/god-mode/menu', labelKey: 'nav.menu', icon: 'menu', roles: superOnly },
        ],
      },
    ],
  },
] as const;

export type AdminAreaId = (typeof ADMIN_AREAS)[number]['id'];

/** Visibility check used by the shell — roles only (capability model is S1/#258). */
export function canSeeNavItem(role: AppRole, item: AdminNavItem): boolean {
  return !item.roles || item.roles.includes(role);
}

function matchesPath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(href + '/');
}

export function getActiveAdminArea(pathname: string): AdminArea {
  let best: { area: AdminArea; length: number } | null = null;
  for (const area of ADMIN_AREAS) {
    for (const group of area.groups) {
      for (const item of group.items) {
        if (matchesPath(pathname, item.href) && (!best || item.href.length > best.length)) {
          best = { area, length: item.href.length };
        }
      }
    }
  }
  return best?.area ?? ADMIN_AREAS[0]!;
}

export function getActiveAdminItem(pathname: string): AdminNavItem | null {
  let best: AdminNavItem | null = null;
  for (const area of ADMIN_AREAS) {
    for (const group of area.groups) {
      for (const item of group.items) {
        if (matchesPath(pathname, item.href) && (!best || item.href.length > best.href.length)) best = item;
      }
    }
  }
  return best;
}

/**
 * Compatibility view for existing consumers (breadcrumb derivation):
 * one group per area (labelled by the area), items flattened in area order.
 */
export type NavItem = {
  href: string;
  labelKey: string;
  icon: string;
  badgeCount?: number;
  roles?: AppRole[];
};

export type NavGroup = {
  labelKey: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = ADMIN_AREAS.map((area) => ({
  labelKey: area.labelKey,
  items: area.groups.flatMap((group) =>
    group.items.map((item) => ({
      href: item.href,
      labelKey: item.labelKey,
      icon: item.icon,
      roles: item.roles ? [...item.roles] : undefined,
    })),
  ),
}));

/**
 * Role & Permission Matrix — A02. Defaults per spec:
 *   super_admin: everything
 *   admin: CRUD + verify + moderate + publish + leads + ads + analytics
 *   moderator: moderate only
 *   editor: content CRUD, not publish (editor can DRAFT, not publish — a
 *       review step, matches the RichTextEditor safety philosophy)
 * `permissions` JSONB lets super_admin grant a one-off override
 * (e.g. "this specific admin CAN also touch god-mode") without
 * inventing a new role.
 */
export const ROLE_DEFAULTS: Record<AppRole, { canVerify: boolean; canModerate: boolean; canPublish: boolean; canGodMode: boolean; canManageAdmins: boolean; canPricing: boolean }> = {
  super_admin: { canVerify: true, canModerate: true, canPublish: true, canGodMode: true, canManageAdmins: true, canPricing: true },
  admin: { canVerify: true, canModerate: true, canPublish: true, canGodMode: false, canManageAdmins: false, canPricing: false },
  moderator: { canVerify: false, canModerate: true, canPublish: false, canGodMode: false, canManageAdmins: false, canPricing: false },
  editor: { canVerify: false, canModerate: false, canPublish: false, canGodMode: false, canManageAdmins: false, canPricing: false },
};

export function roleAllows(role: AppRole, permission: keyof typeof ROLE_DEFAULTS[AppRole]): boolean {
  return ROLE_DEFAULTS[role][permission];
}
