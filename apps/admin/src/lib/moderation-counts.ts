import 'server-only';
import { cache } from 'react';
import { createServiceRoleClient } from './supabase/service-role';
import { toBadgeCount } from './admin-badge-count';

/**
 * Single source of truth for the live attention counts used by the shell
 * navigation, the top-bar attention panel and the dashboard (master plan
 * A12 split step d, ported from draft #317).
 *
 * Read failures remain unavailable (`null`) rather than being
 * misrepresented as an empty queue — see `toBadgeCount`.
 */
export const getAdminAttentionCounts = cache(
  async (): Promise<Record<string, number | null>> => {
    const supabase = createServiceRoleClient();
    const [
      claims,
      profileChanges,
      photos,
      chamberPhotos,
      listings,
      reviews,
      questions,
      answers,
      reports,
      leads,
    ] = await Promise.all([
      supabase.from('doctor_claims').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('doctor_profile_revisions').select('id', { count: 'exact', head: true }).eq('needs_review', true).is('reviewed_at', null),
      supabase.from('doctor_photo_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('chamber_photo_submissions').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('doctor_listing_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending').is('deleted_at', null),
      supabase.from('questions').select('id', { count: 'exact', head: true }).eq('status', 'pending').is('deleted_at', null),
      supabase.from('answers').select('id', { count: 'exact', head: true }).eq('status', 'pending').is('deleted_at', null),
      supabase.from('data_reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
      supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    ]);

    return {
      '/doctor-claims': toBadgeCount(claims.count, claims.error),
      '/doctor-reviews': toBadgeCount(profileChanges.count, profileChanges.error),
      // A failed chamber-photo read (migration not applied yet) must not hide the profile-photo count.
      '/doctor-photos': toBadgeCount((photos.count ?? 0) + (chamberPhotos.count ?? 0), photos.error),
      '/doctor-listings': toBadgeCount(listings.count, listings.error),
      '/moderation/reviews': toBadgeCount(reviews.count, reviews.error),
      '/moderation/qa': toBadgeCount(questions.count, questions.error),
      '/moderation/answers': toBadgeCount(answers.count, answers.error),
      '/moderation/reports': toBadgeCount(reports.count, reports.error),
      '/leads': toBadgeCount(leads.count, leads.error),
    };
  }
);
