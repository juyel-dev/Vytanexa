import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { getSymptomBySlug, getSpecialtyDoctorCounts } from '@/lib/queries/symptom-detail';
import { getLocalizer } from '@/lib/i18n';
import { getT } from '@vytanexa/i18n/server';
import { SymptomDetailClient } from '@/components/symptoms/SymptomDetailClient';
import { safeJsonLd } from '@/lib/json-ld';

// SSG at build time, ISR revalidate 6hr per S09 spec.
export const revalidate = 21600;

async function loadSymptom(slug: string) {
  const supabase = await createClient();
  return getSymptomBySlug(supabase, slug);
}

export async function generateMetadata(
  props: {
    params: Promise<{ slug: string }>;
  }
): Promise<Metadata> {
  const { getLocalizedField } = await getLocalizer();
  const params = await props.params;
  const [symptom, t] = await Promise.all([loadSymptom(params.slug), getT('symptoms')]);
  if (!symptom) return { title: t('notFoundTitle') };

  const title = getLocalizedField(symptom.title_translations);
  const description =
    getLocalizedField(symptom.description_translations) ||
    t('metaDescriptionFallback', { title });

  return {
    title: `${title} | Vytanexa`,
    description,
    openGraph: {
      title: `${title} | Vytanexa`,
      description,
      images: symptom.cover_image_url ? [symptom.cover_image_url] : undefined,
      type: 'article',
    },
  };
}

export default async function SymptomDetailPage(props: { params: Promise<{ slug: string }> }) {
  const { getLocalizedField } = await getLocalizer();
  const params = await props.params;
  const symptom = await loadSymptom(params.slug);
  if (!symptom) notFound();

  const supabase = await createClient();
  const categoryIds = symptom.symptom_categories
    .map((l) => l.categories?.id)
    .filter((id): id is string => Boolean(id));
  const doctorCounts = await getSpecialtyDoctorCounts(supabase, categoryIds);

  const title = getLocalizedField(symptom.title_translations);
  const description = getLocalizedField(symptom.description_translations);
  const pageUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/symptoms/${symptom.slug}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalSymptom',
    name: title,
    ...(description && { description }),
  };

  return (
    <>
      {/* eslint-disable-next-line react/no-danger -- static JSON-LD we constructed ourselves, not user input */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <SymptomDetailClient symptom={symptom} doctorCounts={doctorCounts} pageUrl={pageUrl} />
    </>
  );
}
