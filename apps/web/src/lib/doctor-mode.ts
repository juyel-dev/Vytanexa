/**
 * Doctor mode (#doctor-shell). A doctor uses the same app and login; the doctor console pages
 * get their own bottom navigation instead of the patient one. Only these exact paths are the
 * console: /doctor/join, /doctor/claim and /doctor/request happen *before* someone is a doctor
 * and keep the patient navigation.
 */
export const DOCTOR_CONSOLE_PATHS = [/^\/doctor$/, /^\/doctor\/chambers$/, /^\/doctor\/profile$/];

export function isDoctorConsolePath(pathname: string): boolean {
  return DOCTOR_CONSOLE_PATHS.some((p) => p.test(pathname));
}

/** Tab highlighting: the dashboard tab is exact, the others match their own path. */
export function isDoctorTabActive(pathname: string, href: string): boolean {
  return href === '/doctor' ? pathname === '/doctor' : pathname === href || pathname.startsWith(`${href}/`);
}
