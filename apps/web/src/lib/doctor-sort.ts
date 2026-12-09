export type DoctorSort = 'rating' | 'reviews' | 'fee_asc' | 'experience';
export type OrderKey = { column: string; ascending: boolean; nullsFirst?: boolean };

/**
 * ORDER BY for the doctor list (#205). "Top rated" is purely rating-based: featured / PRO status
 * never outranks rating. `id` is always the final unique tiebreaker so pages never overlap or skip.
 * Fees are sorted on the numeric lower bound (`consultation_fee_min`), nulls last — never on the
 * formatted "₹500-₹1500" label.
 */
export function doctorOrder(sort: string | undefined): OrderKey[] {
  const tail: OrderKey = { column: 'id', ascending: true };
  switch (sort) {
    case 'reviews':
      return [{ column: 'rating_count', ascending: false }, tail];
    case 'fee_asc':
      return [{ column: 'consultation_fee_min', ascending: true, nullsFirst: false }, tail];
    case 'experience':
      return [{ column: 'experience_years', ascending: false }, tail];
    case 'rating':
    default:
      return [
        { column: 'rating_avg', ascending: false },
        { column: 'rating_count', ascending: false },
        { column: 'experience_years', ascending: false },
        tail,
      ];
  }
}
