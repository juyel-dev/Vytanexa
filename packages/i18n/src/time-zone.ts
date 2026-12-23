/**
 * Both apps serve one region. Server (UTC on Vercel) and browser must format
 * dates in the same zone, or they disagree around midnight and next-intl logs
 * ENVIRONMENT_FALLBACK on every render.
 */
export const APP_TIME_ZONE = 'Asia/Kolkata';
