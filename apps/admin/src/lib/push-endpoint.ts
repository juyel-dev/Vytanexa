/**
 * Push endpoint policy (#207), mirrored from private.is_allowed_push_endpoint in
 * the database. Checked again immediately before every send so a stored row can
 * never make the server contact anything but a real browser push service.
 * (web-push uses https.request and does not follow redirects.)
 */
const RAW_SHAPE = /^https:\/\/[a-z0-9.-]+(:443)?\/[^\s#\\]*$/;
const HOSTS: RegExp[] = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^([a-z0-9-]+\.)?push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function isAllowedPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length < 20 || endpoint.length > 2048) return false;
  if (!RAW_SHAPE.test(endpoint)) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.port !== '' && url.port !== '443') return false;
  return HOSTS.some((re) => re.test(url.hostname));
}
