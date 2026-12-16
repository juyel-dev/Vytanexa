# ABDM HPR: can "Verified" become a real registry check?

Research only (issue #302). Written 16 Dec 2026. No code or schema changes.

## Bottom line

1. **There is no confirmed way, today, for Vytanexa to check a doctor against HPR by API.** ABDM's own API reference lists "Registry search and verification" under its registry module, but I could not open any endpoint page, so I cannot say whether a doctor-directory app can call it, what it returns, or under what consent. Marked **unconfirmed**.
2. **HPR is probably not the best first source for West Bengal doctors.** HPR is voluntary, the doctor controls what is public, and ABDM itself says council registration is the legal requirement. For a West Bengal doctor the authoritative record is the **West Bengal Medical Council (WBMC)** register; the National Medical Commission's Indian Medical Register (IMR) is a national compilation of the state registers.
3. **The smallest honest path needs no integration:** an admin checks the council's public search by hand and we store a small, auditable record (who, when, which source, outcome). Only then may a separate "registration checked" mark exist. Until then the public copy must stay at "listing reviewed", exactly as `docs/doctor-verification-standard.md` already says.
4. Do not scrape any register. None of the sources I opened offers a documented, third-party machine interface for the council registers.

## How to read the evidence

Every claim carries a source tag. I only list URLs I actually opened in this research session.

- **[F]** opened in full (fetched).
- **[X]** seen only as an excerpt in a search result; the page itself was blocked or failed to fetch. Treat as partly confirmed.
- **[S]** secondary source (blog, aggregator, copy on a third-party host). Used for context only, never as the basis of a recommendation.

Anything I could not confirm is written **unconfirmed**.

Note on the main official page used: `doctorsbx.abdm.gov.in` is an ABDM-hosted domain whose host name suggests a sandbox/test site. Its FAQ is signed "National Health Authority" and matches the production HPR FAQ wording seen in search excerpts, but I could not open the production `hpr.abdm.gov.in` FAQ to compare. Treat its statements as ABDM's, with that caveat.

## 1. Is there an API a third party can use to confirm an HPR registration?

What is established from official ABDM material:

| Claim | Source |
|---|---|
| HPR is a repository of healthcare professionals; the data is entered by the professionals and verified by their councils; NHA only provides the technology platform. | [F] https://doctorsbx.abdm.gov.in/faq |
| A doctor's application is verified by the State Medical Council. | [F] https://doctorsbx.abdm.gov.in/faq |
| "Only publicly visible information can be accessed by third parties." Professionals choose whether their profile is public and which fields are visible. | [F] https://doctorsbx.abdm.gov.in/faq |
| HPR does not replace council registration; it is voluntary; no fee for registration or for generating an HP ID. | [F] https://doctorsbx.abdm.gov.in/faq |
| The same page has a "Know Your Doctor" entry in its top navigation (name only; what it searches and returns is not shown on that page). | [F] https://doctorsbx.abdm.gov.in/faq |
| ABDM's API reference has an "M4 Registry Integration" module covering HPR, HFR, "Registry search and verification" and professional onboarding, "87 endpoints across 4 use cases: HPID, HPR, HFR, HRP bridge services". | [X] https://docs.abdm.gov.in/docs/hiecm/v3/api (direct fetch failed with a client error) |
| Documented HPR APIs I could see are for a professional to register or update their **own** record, using an HPR token from Aadhaar/mobile OTP or password login, plus a client ID issued "post internal approval". That is not a lookup of someone else. | [X] https://sandboxcms.abdm.gov.in/uploads/Update_Professionals_Details_Prod_2_76a58c78f5_fb454b2e8e.pdf and https://sandboxcms.abdm.gov.in/uploads/Register_Professional_HPR_V2_15012023_sbx_2_70c48e7e6b_aa9370c468.pdf |
| Older ABDM guidance says HPR offers APIs for stakeholders, including "Search Doctors". | [X] copy on a third-party host: https://www.studocu.com/in/document/shri-krishna-university/bachelor-of-ayurveda-medicine-and-surgery/hip-hiu-guidelines-f85df336ec/111105640 |
| A sandbox document titled "Fetch Professional Details API" exists and describes fetching professional details "based on consent". | [X] copy on Scribd (not openable): https://www.scribd.com/document/1016596512/2-Fetch-Professional-Details-API |

**Unconfirmed, and decisive:**

- Whether a doctor-directory app (our category) may use a search/fetch endpoint at all, and in which integration category.
- Whether such a fetch needs the **doctor's** consent in the flow (the "based on consent" wording suggests yes) or can read public data on its own.
- What the response contains (registration number, council, status) and whether it shows a current status such as suspended or removed.
- Which fields are returned when a doctor has made only part of the profile public.

I did not find a way to settle these from official pages alone. They need to be asked of ABDM (see open questions).

## 2. Onboarding, cost, timeline, data we may store, consent

| Topic | What I could establish | Source |
|---|---|---|
| Who can join the sandbox | "Digital health solution providers or developers of any type can participate in the ABDM Sandbox." | [X] https://abdm.gov.in/faq/1000 |
| Fee | Registration in ABDM systems is free; ABDM "allows integration with its building blocks such as registry of healthcare providers free of cost." | [X] https://abdm.gov.in/faq/1000 |
| Exit from sandbox | There is a defined exit process, starting with demonstrating the implemented functions to the ABDM integration team. Full steps not seen. | [X] https://abdm.gov.in/faq/1000 |
| Credentials | After internal approval an integrator receives a client ID. | [X] the two sandboxcms PDFs above |
| Entity type / "HIP, HIU, health app" status | Not established from official pages. A secondary source says you declare an entity type and use case and that approval is by a committee. Which category a doctor directory falls under is **unconfirmed**. | [S] https://productgrowth.in/insights/healthtech/abha-integration-guide/ , https://www.garunacdx.com/guides/abdm-sandbox-and-abha-integration/register-for-the-sandbox |
| Approval timeline | **Unconfirmed.** One secondary source says 1 to 3 weeks for sandbox access; I do not rely on it. | [S] https://codingclave.com/guides/abdm-m1-m2-m3-certification-guide-india-2026 |
| Certification cost | A secondary source quotes a large range for full ABDM certification of hospital software. That concerns HMS vendors, not obviously us. **Unconfirmed**, not relied on. | [S] same codingclave page |
| Data we may store | **Unconfirmed.** I did not open ABDM's Health Data Management Policy or the sandbox terms of use. The only official statement seen: third parties may access only what the professional made publicly visible. | [F] https://doctorsbx.abdm.gov.in/faq |
| Consent | For patient health records, ABDM requires patient consent. For professional data, the FAQ above is the only statement seen. Whether our use needs the doctor's consent is **unconfirmed**. | [X] https://old.abdm.gov.in/home/faq/phr , [F] https://doctorsbx.abdm.gov.in/faq |
| Suspended doctors | Official FAQ text says a doctor suspended or removed from the council registry cannot be part of ABDM. Whether HPR shows that status to third parties is **unconfirmed**. | [X] https://abdm.gov.in/faq/1000 |

## 3. Is HPR the right source for West Bengal doctors?

| Register | What it covers | Machine interface found? | Source |
|---|---|---|---|
| **WBMC** (West Bengal Medical Council) | Statutory body under the Bengal Medical Act 1914; registers qualified practitioners in West Bengal. Public "Doctor Search" by 3+ letters of the name or the exact registration number, behind a captcha. | **No documented API found.** Treat as manual only. | [F] https://wbmc.wb.gov.in/index.php/doctor_search , [X] https://wbmc.wb.gov.in/ |
| An older WBMC page says "Records updated till 13 January 2023". Whether that site is still live or superseded is **unconfirmed**. | | | [X] https://wbmc.in/docsearch.aspx |
| **NMC Indian Medical Register (IMR)** | Publishes registered doctors of the various State Medical Councils; search by name, year, registration number, council. The page itself says "This data is being updated". A secondary copy says the data runs to 2021 with some states excepted, so freshness for new registrations is **unconfirmed**. It also has a "Black List Doctor" search. | **No documented API found.** | [X] https://nmc.org.in/information-desk/indian-medical-register , [X] https://www.nmc.org.in/information-desk/indian-medical-register/1000/ , [S] https://www.scribd.com/document/901525838/All-32145-Register-No |
| **HPR** | Voluntary registry; council-verified; public only to the extent the doctor allows. West Bengal's participation in HPR verification is **unconfirmed** (the FAQ speaks of "all States participating in ABDM"). | Unconfirmed (section 1). | [F] https://doctorsbx.abdm.gov.in/faq |
| **NMC National Medical Register (NMR)** | A national register for allopathic (MBBS) doctors, built on state registrations. Scope and public access **unconfirmed** from official pages. | Unconfirmed. | [S] https://www.clinemo.com/health-portals/nmc-portal |

**Do not use:** a third-party scraper page claims NMC's IMR has a "public REST API at nmc.org.in/MCIRest". I found no official documentation for it, it is described by a scraper vendor, and it would be scraping an undocumented endpoint. [S] https://orbtop.com/actors/india-nmc-doctor-registry-scraper/ . Out of scope under this issue's rules.

**Reading:** for "is this person registered to practise in West Bengal", WBMC is the authority and HPR is a secondary, voluntary, doctor-controlled copy. A check that depends on a doctor having an HPR ID would exclude doctors who never enrolled.

## 4. Smallest honest path

### Path A: keep today's behaviour (no work)

The ✓ means a Vytanexa admin reviewed the listing. Nothing about the council is claimed. This is the current state in `docs/doctor-verification-standard.md`.

### Path B: manual council check, recorded (recommended first step)

1. The doctor already enters registration number and council (`doctors.registration_no`, `doctors.registration_council`). HPR ID would be an **optional** extra field.
2. An admin looks the doctor up by hand in the WBMC Doctor Search (or the NMC IMR for other states), compares name and number, and records the outcome.
3. Store only: source (WBMC / NMC IMR / HPR public search), council, registration number as entered, outcome (matched / no match / could not check), admin id, date, and a short private note. Do not copy the register's page or any other personal data.
4. The record is invalidated automatically when registration number or council changes (the existing `registration_unverified` mechanism already does this for the ✓).
5. A separate "registration checked" mark is shown only while a valid record exists.

### Path C: HPR as an additional manual source

If the doctor supplies an HPR ID, the admin may also use ABDM's public "Know Your Doctor" search and store the same small record with source "HPR public search". Which fields that search shows, and whether it is open without login, is **unconfirmed** (only the name was seen on an official page).

### Path D: API integration

Only after ABDM confirms in writing the points listed as unconfirmed in sections 1 and 2. Expect sandbox signup, approval, and a client ID before any real call. Not recommended to start.

## 5. What the Verified explainer page must say in each case

- **Path A (today):** "The green tick means a Vytanexa reviewer checked this listing. It does not mean we checked the doctor's medical registration with the council."
- **Path B/C (manual check recorded):** "Our team checked this doctor's registration number against the public register of [West Bengal Medical Council / National Medical Commission / ABDM HPR] on [date]. This confirms that a record with that number and name existed on that date. It does not tell you about the doctor's skill, whether anything has changed since, or their current standing with the council. Doctors can still have their registration suspended after a check."
- **Path D (automated):** only after the unconfirmed points are settled. It must state the source, that the check is automated, the date of the last check, and what happens when the source is unavailable (the mark disappears rather than staying on).

Never write "verified by the Medical Council", "NMC verified" or "ABDM verified". We verify nothing on the council's behalf. Never imply endorsement by ABDM, NHA, NMC or WBMC.

## 6. Open questions for the owner

1. Who will do manual checks, how many doctors per week, and is a daily/weekly slot realistic for one person?
2. Is it acceptable that the mark means "registration existed on the check date", given that a later suspension would not be seen until a re-check? How often should we re-check?
3. Do we want a doctor-supplied HPR ID at all, given HPR use is voluntary and many small-town doctors may not have one?
4. Should the check source for West Bengal doctors be WBMC only, or WBMC plus NMC IMR as a cross-check?
5. For doctors registered outside West Bengal, do we accept NMC IMR (freshness unconfirmed) or the other state's council site?
6. Do you want to ask ABDM (sandbox support / integration team) these questions in writing: which integration category fits a doctor directory; whether a search or fetch API on HPR is available to us; whether the doctor's consent is required; which fields are returned; whether suspension is visible; allowed storage and display terms?
7. Who owns the ABDM relationship and any signed terms on behalf of Vytanexa (legal entity, contact, accountable person)?
8. Is a legal/privacy review needed before we store anything from a register, and should the doctor see and accept that we check their registration in public records? (I did not review India's data protection law for this.)
9. Should an admin record be visible to the doctor ("checked on 12 Dec by Vytanexa")? That is a transparency and trust choice, not a technical one.
10. West Bengal-specific: is WBMC's online register current, and is there a reason to prefer a call/email to the council for doubtful cases?

## 7. Sources opened (complete list)

Fetched in full [F]:
- https://doctorsbx.abdm.gov.in/faq
- https://wbmc.wb.gov.in/index.php/doctor_search

Read as search-result excerpts only [X]:
- https://docs.abdm.gov.in/docs/hiecm/v3/api (fetch failed)
- https://abdm.gov.in/faq/1000 (fetch blocked by bot detection)
- https://old.abdm.gov.in/home/faq/phr
- https://sandboxcms.abdm.gov.in/uploads/Update_Professionals_Details_Prod_2_76a58c78f5_fb454b2e8e.pdf
- https://sandboxcms.abdm.gov.in/uploads/Register_Professional_HPR_V2_15012023_sbx_2_70c48e7e6b_aa9370c468.pdf
- https://sandboxcms.abdm.gov.in/uploads/Update_Professionals_Details_Sbx_3153ec54f5.pdf
- https://abdm.gov.in/strapicms/uploads/Consultation_Paper_on_Healthcare_Professionals_Registry_8498179238.pdf
- https://abdm.gov.in/strapicms/uploads/ABDM_Building_Blocks_v8_3_External_Version_eabbc5c0f3_4_a96f40c645_5716a684de_b344369144.pdf
- https://nmc.org.in/information-desk/indian-medical-register
- https://www.nmc.org.in/information-desk/indian-medical-register/1000/ (fetch failed)
- https://wbmc.wb.gov.in/
- https://wbmc.in/docsearch.aspx
- https://www.studocu.com/in/document/shri-krishna-university/bachelor-of-ayurveda-medicine-and-surgery/hip-hiu-guidelines-f85df336ec/111105640
- https://www.scribd.com/document/1016596512/2-Fetch-Professional-Details-API (page blocked)

Secondary, context only [S]:
- https://productgrowth.in/insights/healthtech/abha-integration-guide/
- https://www.garunacdx.com/guides/abdm-sandbox-and-abha-integration/register-for-the-sandbox
- https://codingclave.com/guides/abdm-m1-m2-m3-certification-guide-india-2026
- https://www.clinemo.com/health-portals/nmc-portal
- https://www.scribd.com/document/901525838/All-32145-Register-No
- https://orbtop.com/actors/india-nmc-doctor-registry-scraper/

Not confirmed anywhere above: an official ABDM page describing a third-party HPR lookup; an official machine interface for WBMC or NMC; ABDM's data-storage and consent terms for registry data; West Bengal's HPR verification status.
