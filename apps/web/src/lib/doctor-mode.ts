/**
 * Doctor mode routing and the signed-in user's preferred starting mode.
 * The preference cookie is bound to the auth user ID so it cannot carry over
 * when a different person signs in on the same device.
 */
export const DOCTOR_CONSOLE_PATHS = [/^\/doctor$/, /^\/doctor\/requests(?:\/.*)?$/, /^\/doctor\/notifications$/, /^\/doctor\/chambers$/, /^\/doctor\/schedule(?:\/manage)?$/, /^\/doctor\/profile(?:\/.*)?$/];
export const ACTIVE_MODE_COOKIE = 'vytanexa-active-mode';

export type AppMode = 'user' | 'doctor';

export function modeCookieValue(userId: string, mode: AppMode): string {
  return `${userId}:${mode}`;
}

/** A doctor's own public profile (`/doctors/<slug>`) stays reachable in Doctor Mode so "Preview Public" works; every other patient page still sends doctors to the console. */
export function isPublicDoctorProfilePath(pathname: string | null | undefined): boolean {
  return /^\/doctors\/[^/]+$/.test(pathname ?? '');
}

export function shouldDefaultToDoctorMode(
  isDoctor: boolean,
  userId: string,
  cookieValue: string | null | undefined,
  pathname?: string | null,
): boolean {
  if (isPublicDoctorProfilePath(pathname)) return false;
  return isDoctor && cookieValue !== modeCookieValue(userId, 'user');
}

export function isDoctorConsolePath(pathname: string): boolean {
  return DOCTOR_CONSOLE_PATHS.some((p) => p.test(pathname));
}

/** Tab highlighting: the dashboard tab is exact, the others match their own path. */
export function isDoctorTabActive(pathname: string, href: string): boolean {
  if (href === '/doctor') return pathname === '/doctor';
  // The schedule is part of the chamber area, so it keeps the Chambers tab lit.
  if (href === '/doctor/chambers' && (pathname === '/doctor/schedule' || pathname.startsWith('/doctor/schedule/'))) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}
