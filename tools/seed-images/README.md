# Seed images

`node tools/seed-images/generate.mjs` regenerates the illustrated SVGs in `apps/web/public/seed/`
(doctor portraits, hospital buildings, banners, article and symptom covers). They are original,
text-free artwork for the preview/fake data; the DB references them as
`https://vytanexa-web.vercel.app/seed/<folder>/<slug>.svg`. Delete the folder (and the data) before launch.
