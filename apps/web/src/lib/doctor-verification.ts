/**
 * One rule for the green ✓ on every doctor surface (cards, profile, lists).
 *
 * The ✓ means: Vytanexa's team has reviewed this listing (verification_status
 * = 'verified') AND the registration details have not changed since that
 * review (registration_unverified = false). It is NOT, by itself, proof of a
 * WBMC/NMC registry check, and it is separate from the PRO (featured) tag.
 *
 * Fails closed: a missing or unknown field never shows the badge.
 */
export type VerificationFields = {
  verification_status?: string | null;
  registration_unverified?: boolean | null;
};

export function showsVerifiedBadge(d: VerificationFields): boolean {
  return d.verification_status === 'verified' && d.registration_unverified === false;
}
