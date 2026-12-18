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
        items: [{ href: '/', labelKey: 'nav.dashboardHome', icon: 'house' }],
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
          { href: '/doctors', labelKey: 'nav.doctors', icon: 'user-round', roles: adminOnly },
          { href: '/doctor-claims', labelKey: 'nav.doctorClaims', icon: 'badge-check', roles: adminOnly, badgeKey: '/doctor-claims' },
          { href: '/doctor-reviews', labelKey: 'nav.doctorReviews', icon: 'file-pen-line', roles: adminOnly, badgeKey: '/doctor-reviews' },
          { href: '/doctor-photos', labelKey: 'nav.doctorPhotos', icon: 'images', roles: adminOnly, badgeKey: '/doctor-photos' },
          { href: '/doctor-listings', labelKey: 'nav.doctorListings', icon: 'list-plus', roles: adminOnly, badgeKey: '/doctor-listings' },
        ],
      },
      {
        id: 'facilities',
        labelKey: 'nav.groupFacilities',
        items: [
          { href: '/hospitals', labelKey: 'nav.hospitals', icon: 'hospital', roles: adminOnly },
          { href: '/locations', labelKey: 'nav.locations', icon: 'map-pin', roles: adminOnly },
          { href: '/categories', labelKey: 'nav.categories', icon: 'tags', roles: adminOnly },
        ],
      },
      {
        id: 'health-services',
        labelKey: 'nav.groupHealthServices',
        items: [
          { href: '/blood-donors', labelKey: 'nav.bloodDonors', icon: 'droplet', roles: adminOnly },
          { href: '/ambulance', labelKey: 'nav.ambulance', icon: 'ambulance', roles: adminOnly },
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
          { href: '/moderation/reviews', labelKey: 'nav.reviews', icon: 'star', roles: adminOnly, badgeKey: '/moderation/reviews' },
        ],
      },
      {
        id: 'questions',
        labelKey: 'nav.groupQuestions',
        items: [
          { href: '/moderation/qa', labelKey: 'nav.qa', icon: 'message-circle-question', roles: adminOnly, badgeKey: '/moderation/qa' },
          { href: '/moderation/answers', labelKey: 'nav.answers', icon: 'messages-square', roles: adminOnly, badgeKey: '/moderation/answers' },
        ],
      },
      {
        id: 'reports',
        labelKey: 'nav.groupReports',
        items: [
          { href: '/moderation/reports', labelKey: 'nav.reports', icon: 'flag', roles: adminOnly, badgeKey: '/moderation/reports' },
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
          { href: '/articles', labelKey: 'nav.articles', icon: 'newspaper', roles: adminOnly },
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
          { href: '/qa', labelKey: 'nav.qaManage', icon: 'stethoscope', roles: adminOnly },
          { href: '/polls', labelKey: 'nav.polls', icon: 'chart-no-axes-column', roles: adminOnly },
        ],
      },
      {
        id: 'publishing',
        labelKey: 'nav.groupPublishing',
        items: [
          { href: '/pages', labelKey: 'nav.pages', icon: 'panels-top-left', roles: adminOnly },
          { href: '/notifications', labelKey: 'nav.notifications', icon: 'bell-ring', roles: adminOnly },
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
          { href: '/leads', labelKey: 'nav.leads', icon: 'inbox', roles: adminOnly, badgeKey: '/leads' },
        ],
      },
      {
        id: 'revenue-promotion',
        labelKey: 'nav.groupRevenuePromotion',
        items: [
          { href: '/subscriptions', labelKey: 'nav.subscriptions', icon: 'credit-card', roles: superOnly },
          { href: '/ads', labelKey: 'nav.ads', icon: 'megaphone', roles: adminOnly },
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
          { href: '/analytics', labelKey: 'nav.analytics', icon: 'chart-no-axes-combined', roles: adminOnly },
          { href: '/audit-log', labelKey: 'nav.auditLog', icon: 'scroll-text', roles: adminOnly },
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

export function canSeeAdminNavItem(
  role: AppRole,
  permissions: Record<string, unknown> | undefined,
  item: AdminNavItem
): boolean {
  if (!item.roles) return item.href === '/';
  if (item.roles.includes(role)) return true;
  const required = item.roles.includes('super_admin') ? 'super_admin' : 'admin';
  return permissions?.[required + '_access'] === true || permissions?.all_access === true;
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

export const ROLE_DEFAULTS: Record<
  AppRole,
  {
    canVerify: boolean;
    canModerate: boolean;
    canPublish: boolean;
    canGodMode: boolean;
    canManageAdmins: boolean;
    canPricing: boolean;
  }
> = {
  super_admin: { canVerify: true, canModerate: true, canPublish: true, canGodMode: true, canManageAdmins: true, canPricing: true },
  admin: { canVerify: true, canModerate: true, canPublish: true, canGodMode: false, canManageAdmins: false, canPricing: false },
  moderator: { canVerify: false, canModerate: true, canPublish: false, canGodMode: false, canManageAdmins: false, canPricing: false },
  editor: { canVerify: false, canModerate: false, canPublish: false, canGodMode: false, canManageAdmins: false, canPricing: false },
};

export function roleAllows(role: AppRole, permission: keyof (typeof ROLE_DEFAULTS)[AppRole]): boolean {
  return ROLE_DEFAULTS[role][permission];
}
