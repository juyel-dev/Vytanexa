/** Pure helpers for the Doctor Requests inbox (no I/O). */

const PENDING_KEY = 'vytanexa.doctor.pendingCall';
const PENDING_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/** Digits only; a bare 10-digit Indian number gets the 91 country code. Null when it is not a usable number. */
export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

/** wa.me link; an optional text opens WhatsApp with that message ready to edit and send. */
export function whatsappHref(phone: string, text?: string): string | null {
  const number = whatsappNumber(phone);
  if (!number) return null;
  const message = text?.trim();
  return 'https://wa.me/' + number + (message ? '?text=' + encodeURIComponent(message) : '');
}

/** Doctor names are stored without a title; add "Dr" once, never twice. */
export function doctorDisplayName(name: string, doctorPrefix: string): string {
  const clean = name.trim();
  if (!clean) return '';
  return /^(dr\.?|ডা\.?|डॉ\.?)\s/i.test(clean) ? clean : doctorPrefix + ' ' + clean;
}

export function telHref(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '');
}

/** Groups a 10-digit number as "98765 43210"; anything else is shown as stored. */
export function displayPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? digits.slice(0, 5) + ' ' + digits.slice(5) : phone;
}

export type PendingCall = { id: string; at: number };

export function parsePendingCall(raw: string | null, now: number): PendingCall | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingCall>;
    if (typeof value.id !== 'string' || typeof value.at !== 'number') return null;
    if (now - value.at > PENDING_MAX_AGE_MS || value.at > now + 60_000) return null;
    return { id: value.id, at: value.at };
  } catch {
    return null;
  }
}

/** The doctor tapped Call on this request; ask how it went when they come back. Storage may be unavailable. */
export function rememberCall(id: string): void {
  try {
    window.localStorage.setItem(PENDING_KEY, JSON.stringify({ id, at: Date.now() }));
  } catch {
    /* private mode or blocked storage: the follow-up prompt simply does not appear */
  }
}

export function readPendingCall(): PendingCall | null {
  try {
    return parsePendingCall(window.localStorage.getItem(PENDING_KEY), Date.now());
  } catch {
    return null;
  }
}

export function clearPendingCall(): void {
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}
