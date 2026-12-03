-- Chamber photos (phase 1): up to three photos per chamber (signboard, entrance, inside) that help a
-- patient recognise the place. Admin-only uploads through the service role; the public reads only
-- photos of active chambers of verified doctors. One photo per kind enforces the cap of three.

CREATE TABLE public.chamber_photos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chamber_id   uuid NOT NULL REFERENCES public.chambers(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('signboard', 'entrance', 'inside')),
  -- <doctor_id>/<chamber_id>/<photo_id>.webp inside the chamber-photos bucket
  storage_path text NOT NULL UNIQUE
               CHECK (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chamber_id, kind)
);

ALTER TABLE public.chamber_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY chamber_photos_public_read ON public.chamber_photos
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.chambers c
      JOIN public.doctors d ON d.id = c.doctor_id
      WHERE c.id = chamber_photos.chamber_id
        AND c.deleted_at IS NULL AND c.is_active
        AND d.deleted_at IS NULL AND d.verification_status = 'verified'
    )
  );

REVOKE ALL ON public.chamber_photos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.chamber_photos TO anon, authenticated;
GRANT ALL ON public.chamber_photos TO service_role;

-- Public bucket (objects are readable by URL, never listable), WebP only, 300 KB each. No storage
-- policies are added, so only the service role can write.
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('chamber-photos', 'chamber-photos', true, 307200, ARRAY['image/webp'])
    ON CONFLICT (id) DO UPDATE
      SET public = true, file_size_limit = 307200, allowed_mime_types = ARRAY['image/webp'];
  END IF;
END $$;
