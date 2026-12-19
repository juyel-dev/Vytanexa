# Doctor nudges: Google Apps Script scheduler

Vercel's free plan runs a cron at most once a day, so the doctor reminders (issue #297) are triggered by a
Google Apps Script instead. The script only knocks on a URL. All the rules (who is reminded, how often,
quiet hours, opt-out) live in the database, so calling too often is harmless.

## What it does

| Call | When | What a doctor gets |
|---|---|---|
| `mode=nudge` | every 30 minutes | one push when a patient request has waited 2+ hours with no reply. A request is nudged once, a doctor at most once per IST day, only between 08:00 and 21:00 IST, never for requests older than 7 days. |
| `mode=personal` | every minute | pushes notifications that so far only appear in the bell: a new patient request (doctor), an approved answer, a request status change. Only ones created in the last 3 hours, at most 50 per call, each pushed once. |
| `mode=digest` | once, around 08:00 IST | one push summarising how many requests are waiting. At most once per doctor per day, only between 06:00 and 12:00 IST, and only if something is waiting. |

Doctors can switch both off in Preferences (the "Patient request reminders" switch, shown only to doctors).
Notification text never contains a patient name or phone number.

## One-time setup (you)

1. Open the admin app's Vercel project, then Settings, Environment Variables. Check that `CRON_SECRET` exists.
   If it does not, add one: a long random value (40+ characters), then redeploy the admin app.
   Keep this value private. Do not paste it into chat, the repo or the script text.
2. Go to script.google.com and create a new project named "Vytanexa doctor nudges".
3. Project Settings (gear icon): set the time zone to `(GMT+05:30) India Standard Time - Kolkata`.
4. In Project Settings, under Script Properties, add two properties:
   - `ADMIN_URL`: the address of your admin app, with no trailing slash (for example `https://your-admin-domain`)
   - `CRON_SECRET`: the same value as in step 1
5. Replace the contents of `Code.gs` with the script below and save.
6. Run `nudge` once from the editor and accept the permission prompt (it only needs to call an external URL).
   Check Executions: you should see `nudge 200 {...}`.
7. Triggers (clock icon), Add Trigger:
   - function `nudge`, event source Time-driven, Minutes timer, every 30 minutes
   - function `digest`, event source Time-driven, Day timer, 7am to 8am
   - function `personal`, event source Time-driven, Minutes timer, every minute
   - for both, failure notification settings: Notify me immediately
8. Optional safety net: repeat the same steps in a second Google account. It is safe because the
   database refuses duplicates, so two schedulers never double-notify.

## The script

```js
// Vytanexa doctor nudges. Secrets live in Script Properties, never in this file.
function call_(mode) {
  var props = PropertiesService.getScriptProperties();
  var base = props.getProperty('ADMIN_URL');
  var secret = props.getProperty('CRON_SECRET');
  if (!base || !secret) throw new Error('Set ADMIN_URL and CRON_SECRET in Script Properties');
  var res = UrlFetchApp.fetch(base + '/api/cron/doctor-nudges?mode=' + mode, {
    method: 'get',
    headers: { Authorization: 'Bearer ' + secret },
    muteHttpExceptions: true,
  });
  var code = res.getResponseCode();
  console.log(mode + ' ' + code + ' ' + res.getContentText());
  // A failure throws, so Apps Script emails you through the trigger's failure notification.
  if (code !== 200) throw new Error(mode + ' failed with HTTP ' + code);
}

function personal() { call_('personal'); }
function nudge() { call_('nudge'); }
function digest() { call_('digest'); }
```

## Reading the result

A good response looks like `{"mode":"nudge","created":2,"pushed":2,"pushNotConfigured":0,"failed":0}`.

| Field | Meaning |
|---|---|
| `created` | notifications the database made this round (one per doctor) |
| `pushed` | pushes that reached at least one of the doctor's devices |
| `pushNotConfigured` | the admin app has no web-push keys, so the reminders exist in the app only |
| `failed` | a push errored, or the doctor has no registered device. The in-app notification still exists. |

`created: 0` is normal most of the time. HTTP 401 means the secret differs between the script and Vercel.
HTTP 503 `cron_not_configured` means `CRON_SECRET` is not set in the admin Vercel project.

## Honest limits

- Real push delivery to a phone has not been tested end to end. The first live check: with a test
  doctor who has a registered device, leave a request unanswered for 2 hours inside 08:00 to 21:00 IST.
- A doctor with no registered device still gets the in-app notification, but no push.
- Apps Script triggers can run a few minutes late. The 2-hour wait is a minimum, not an exact time.
