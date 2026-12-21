-- Keep the published privacy policy aligned with the Account → Privacy & data UI.
-- The prior policy text pointed users to the old App Settings location.
UPDATE public.custom_pages
SET blocks = jsonb_set(
  jsonb_set(
    jsonb_set(
      jsonb_set(
        blocks,
        '{0,content_html}',
        to_jsonb(replace(
          replace(
            blocks->0->>'content_html',
            'Settings &gt; Privacy &gt; Download my data',
            'Account &gt; Privacy &amp; data &gt; Request a copy of my data'
          ),
          'Account &gt; Delete account.',
          'Account &gt; Privacy &amp; data &gt; Delete my account.'
        ))
      ),
      '{0,content_html_translations,en}',
      to_jsonb(replace(
        replace(
          blocks->0->'content_html_translations'->>'en',
          'Settings &gt; Privacy &gt; Download my data',
          'Account &gt; Privacy &amp; data &gt; Request a copy of my data'
        ),
        'Account &gt; Delete account.',
        'Account &gt; Privacy &amp; data &gt; Delete my account.'
      ))
    ),
    '{0,content_html_translations,bn}',
    to_jsonb(replace(
      replace(
        blocks->0->'content_html_translations'->>'bn',
        'সেটিংস &gt; প্রাইভেসি &gt; আমার ডেটা ডাউনলোড করুন',
        'অ্যাকাউন্ট &gt; প্রাইভেসি ও ডেটা &gt; আমার ডেটার কপি চাই'
      ),
      'অ্যাকাউন্ট &gt; অ্যাকাউন্ট মুছে ফেলুন।',
      'অ্যাকাউন্ট &gt; প্রাইভেসি ও ডেটা &gt; আমার অ্যাকাউন্ট মুছে ফেলুন।'
    ))
  ),
  '{0,content_html_translations,hi}',
  to_jsonb(replace(
    replace(
      blocks->0->'content_html_translations'->>'hi',
      'सेटिंग्स &gt; प्राइवेसी &gt; मेरा डेटा डाउनलोड करें',
      'अकाउंट &gt; प्राइवेसी और डेटा &gt; मेरे डेटा की कॉपी का अनुरोध करें'
    ),
    'खाता &gt; खाता हटाएं।',
    'खाता &gt; प्राइवेसी और डेटा &gt; मेरा अकाउंट हटाएं।'
  ))
),
updated_at = now()
WHERE slug = 'privacy'
  AND jsonb_typeof(blocks) = 'array'
  AND jsonb_array_length(blocks) > 0
  AND blocks->0 ? 'content_html_translations';
