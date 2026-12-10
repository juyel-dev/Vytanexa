/**
 * Doctor mode routing and the signed-in user's preferred starting mode.
 * The preference cookie is bound to the auth user ID so it cannot carry over
 * when a different person signs in on the same device.
 */
export const DOCTOR_CONSOLE_PATHS = [/^\/doctor$/, /^\/doctor\/requests(?:\/.*)?$/, /^\/doctor\/notifications$/, /^\/doctor\/chambers$/, /^\/doctor\/profile(?:\/.*)?$/];
export const ACTIVE_MODE_COOKIE = 'vytanexa-active-mode';

export type AppMode = 'user' | 'doctor';

export function modeCookieValue(userId: string, mode: AppMode): string {
  return `${userId}:${mode}`;
}

export function shouldDefaultToDoctorMode(
  isDoctor: boolean,
  userId: string,
  cookieValue: string | null | undefined,
): boolean {
  return isDoctor && cookieValue !== modeCookieValue(userId, 'user');
}

export function isDoctorConsolePath(pathname: string): boolean {
  return DOCTOR_CONSOLE_PATHS.some((p) => p.test(pathname));
}

/** Tab highlighting: the dashboard tab is exact, the others match their own path. */
export function isDoctorTabActive(pathname: string, href: string): boolean {
  return href === '/doctor' ? pathname === '/doctor' : pathname === href || pathname.startsWith(`${href}/`);
}
