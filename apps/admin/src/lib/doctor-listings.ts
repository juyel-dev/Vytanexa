/** "Name not listed" requests (admin side). Pure helpers, no I/O. */

export const LISTING_DECISIONS = ['approve', 'reject'] as const;
export type ListingDecision = (typeof LISTING_DECISIONS)[number];
export const LISTING_NOTE_MAX = 500;
const SLUG_RE = /^[a-z0-9-]{1,120}$/;

export type ListingDecisionInput = { decision: ListingDecision; doctorSlug: string | null; note: string | null };

export function parseListingDecision(body: unknown): ListingDecisionInput | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid request' };
  const b = body as Record<string, unknown>;
  if (!(LISTING_DECISIONS as readonly unknown[]).includes(b.decision)) return { error: 'Decision must be approve or reject' };
  const note = typeof b.note === 'string' ? b.note.trim() : '';
  if (note.length > LISTING_NOTE_MAX) return { error: `Note must be at most ${LISTING_NOTE_MAX} characters` };
  const slug = typeof b.doctorSlug === 'string' ? b.doctorSlug.trim().toLowerCase() : '';
  if (b.decision === 'approve' && !SLUG_RE.test(slug)) return { error: 'Enter the slug of the doctor profile to link' };
  return { decision: b.decision as ListingDecision, doctorSlug: b.decision === 'approve' ? slug : null, note: note || null };
}

export function listingErrorFor(message: string | undefined): { status: number; message: string } | null {
  switch ((message ?? '').trim()) {
    case 'request_not_found':
      return { status: 404, message: 'Request not found' };
    case 'request_not_pending':
      return { status: 409, message: 'This request was already decided' };
    case 'doctor_not_found':
      return { status: 404, message: 'Doctor profile not found' };
    case 'doctor_already_claimed':
      return { status: 409, message: 'That profile already has an owner' };
    case 'user_already_has_profile':
      return { status: 409, message: 'This user already manages a profile' };
    default:
      return null;
  }
}
