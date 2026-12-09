# Reference

Implementation-level reference for the current repository (v0.6.0). Read
[Architecture](architecture.md) first for the mental model.

## HTTP routes

Access column: **public** = no session, **user** = valid session cookie, **token** =
the feed token in the query string.

| Route                                          | Method | Access                                            | Behaviour                                                 |
| ---------------------------------------------- | ------ | ------------------------------------------------- | --------------------------------------------------------- |
| `/`                                            | GET    | user (proxy sends anonymous visitors to `/about`) | Today board, next six days, day-sheet island              |
| `/?date=YYYY-MM-DD`                            | GET    | user                                              | Same page; the island opens the day sheet for that date   |
| `/month`                                       | GET    | user                                              | Month grid, totals, day sheet                             |
| `/month?m=YYYY-MM&date=YYYY-MM-DD`             | GET    | user                                              | Another month, optionally with a day open                 |
| `/start`                                       | GET    | user                                              | First-run wizard; redirects to `/` when a rotation exists |
| `/setup`                                       | GET    | user                                              | By-hand builder; redirects to `/` when a rotation exists  |
| `/settings`                                    | GET    | user                                              | Account, schedule summary, theme, reminders, feed, delete |
| `/settings/schedule`                           | GET    | user                                              | The loop editor                                           |
| `/login`                                       | GET    | public                                            | Google button, error messages, optional dev sign-in       |
| `/auth/google`                                 | GET    | public                                            | Starts the OAuth code flow                                |
| `/auth/google/callback`                        | GET    | public                                            | Exchanges the code, sets the session, redirects           |
| `/calendar.ics?token=…`                        | GET    | token                                             | The `.ics` feed                                           |
| `/about`                                       | GET    | public, indexable                                 | Marketing page                                            |
| `/privacy`                                     | GET    | public, indexable                                 | Privacy statement                                         |
| `/terms`                                       | GET    | public, indexable                                 | Terms                                                     |
| `/health`                                      | GET    | public                                            | `{"status":"ok"}`; never touches PocketBase               |
| `/manifest.webmanifest`                        | GET    | public                                            | PWA manifest (`app/manifest.ts`)                          |
| `/robots.txt`, `/sitemap.xml`                  | GET    | public                                            | `app/robots.ts`, `app/sitemap.ts`                         |
| `/icon.svg`, `/apple-icon.png`, `/favicon.ico` | GET    | public                                            | Icons generated from `app/` files                         |

### Headers and indexing

`next.config.ts` sets on every path:

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

`X-Robots-Tag: noindex, nofollow` is added to `/`, `/month/*`, `/settings/*`,
`/setup/*`, `/calendar.ics` and `/health`. The layout's default metadata is
`robots: { index: false }`; `/about`, `/privacy` and `/terms` override it with
`index: true`. `app/robots.ts` allows only those three pages and the static assets,
and `app/sitemap.ts` lists only the three pages.

## Server actions

All live in `app/actions.ts` (`'use server'`) except `signOut` and `devSignIn`
(`app/auth-actions.ts`). Every action calls `requireUser()` first, except the auth
actions.

The common contract:

- Input is validated at the trust boundary.
- Known errors come back as `{ error: string }`, never as a thrown 500.
- Success is `{}` (or extra fields for onboarding), after
  `updateTag('shifty')` and `revalidatePath(...)`.
- Unknown errors are rethrown.

| Action               | Signature                                       | Effect                                                                                |
| -------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| `saveSetup`          | `(prev: FormState, formData: FormData)`         | Parse `anchor`, `timezone`, `builder`; save the rotation; redirect `/?welcome=1`      |
| `saveSettings`       | `(prev, formData)`                              | Same, redirect `/settings/schedule?saved=1`                                           |
| `completeOnboarding` | `({ preset, anchor, timezone, enabled, lead })` | Save a preset rotation + reminder settings; return `{ feedUrl, webcalUrl }`           |
| `setDayOverride`     | `(day, value)`                                  | Save a type index or `'off'` for one day                                              |
| `setCustomDay`       | `(day, label, start, end)`                      | Save a one-off shift on that day                                                      |
| `clearDayOverride`   | `(day)`                                         | Remove the saved day; the loop answers again                                          |
| `rotateFeedToken`    | `()`                                            | New token, redirect `/settings?rotated=1`                                             |
| `deleteRotation`     | `()`                                            | Delete the rotation and every saved day; redirect `/setup?deleted=1`                  |
| `saveReminders`      | `(enabled, lead)`                               | Normalise and store the reminder settings                                             |
| `pushKey`            | `()`                                            | Return the account's VAPID public key, creating the pair if needed; `null` on failure |
| `sendTestPush`       | `()`                                            | Send a test notification to every device of the account; `{ error }` when none        |
| `subscribePush`      | `({ endpoint, p256dh, auth })`                  | Store or refresh this device's subscription                                           |
| `signOut`            | `()`                                            | Delete the session cookie; redirect `/login`                                          |
| `devSignIn`          | `()`                                            | Development only: sign in as `dev-local`                                              |

`FormState` is `{ error?: string }`. `OnboardingResult` adds `feedUrl` and
`webcalUrl`.

### Day validation

Both day actions:

- parse the date with `parseIsoDate` (rejects impossible dates),
- load the rotation and the existing override row in parallel,
- refuse a date more than three years from today,
- for a type-based override, require an integer index that exists in `types`,
- for a custom day, validate the label (non-empty, ≤24 characters) and the times
  (`HH:MM`, end ≠ start).

## Library modules

### `lib/schedule.ts` — the resolver

Pure. No I/O, no framework imports.

| Export                                             | Meaning                                                        |
| -------------------------------------------------- | -------------------------------------------------------------- |
| `ShiftType`                                        | `{ name, start, end, nextDay? }`                               |
| `Rotation`                                         | `{ types, cycle, anchor, timezone }`                           |
| `Override`                                         | `{ kind: 'off' \| 'shift', label?, start?, end? }`             |
| `Work`                                             | `{ label, start, end }` — epoch milliseconds                   |
| `shiftColor(index)`                                | A colour from `SHIFT_COLORS`, or null                          |
| `shiftHours(work)`                                 | Duration in hours, rounded to 2 decimals                       |
| `isOvernight(type)`                                | `end <= start`                                                 |
| `workFor(day, rotation, overrides)`                | The resolved shift for a date, or null                         |
| `nextShift(after, rotation, overrides)`            | First shift starting after an instant, scanning up to 400 days |
| `current(at, rotation, overrides)`                 | The shift containing an instant, checking yesterday and today  |
| `events(startDay, endDay, rotation, overrides)`    | Every resolved shift in a date range                           |
| `monthStats(year, month, rotation, overrides)`     | `{ shifts, hours, daysOff }`                                   |
| `weeksOf(year, month)`                             | Monday-first grid of dates                                     |
| `shiftIndex(day, rotation, overrides, work)`       | Type index for the colour                                      |
| `PRESETS`                                          | `3on2off`, `2on2off`, `4on4off`, `5on2off`                     |
| `ScheduleError`                                    | A validation error safe to show                                |
| `rotationFromInput(anchor, timezone, builder)`     | Parse the form payload into a `Rotation`                       |
| `makeType`, `parseTime`, `parseDate`, `parseMonth` | Field-level validation                                         |

Constants: `MAX_TYPE_NAME = 24`, `MAX_CYCLE = 60`, `SCAN_DAYS = 400`, six colours.

### `lib/dates.ts` — calendar math

| Export                                                                                   | Meaning                                    |
| ---------------------------------------------------------------------------------------- | ------------------------------------------ |
| `parseIsoDate`, `toIsoDate`                                                              | Strict `YYYY-MM-DD`                        |
| `addDays`, `dayDiff`                                                                     | UTC-midnight arithmetic                    |
| `weekdayIndex`                                                                           | Monday = 0                                 |
| `daysInMonth`, `monthGrid`                                                               | Calendar helpers                           |
| `zonedToUtc(day, time, zone)`                                                            | The instant of a wall-clock time in a zone |
| `isoDayIn(ms, zone)` / `todayIn(zone)`                                                   | The calendar date at an instant            |
| `isTimeZone(value)`                                                                      | Validates an IANA zone through `Intl`      |
| `clockIn`, `timeRange`, `dayLabel`, `longDate`, `weekdayName`, `monthName`, `monthLabel` | Display strings (`en-GB`)                  |
| `hoursLabel`, `remainingLabel`, `untilLabel`                                             | Duration strings                           |

### `lib/view.ts` — page view models

`cellFor`, `monthView`, `dayView`, `hero`. `hero` returns
`kind: 'on' | 'later' | 'off' | 'empty'`, the current/next work and its colour.
`dayView` also decides whether a saved day opens in the custom editor.

### `lib/store.ts` — the only PocketBase client

| Function                                                   | Notes                                                             |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `loadSchedule(userId)`                                     | One record by `user_id`                                           |
| `loadScheduleByToken(token)`                               | For the feed; validates token shape first                         |
| `schedulesWithReminders()`                                 | Every rotation with `enabled` and at least one subscription       |
| `saveSchedule(userId, rotation, existing, notifications?)` | PATCH when `existing`, POST otherwise; keeps or creates the token |
| `saveNotifications(id, settings)`                          | PATCH only the JSON field                                         |
| `rotateToken(userId)`                                      | 24 random bytes, base64url                                        |
| `deleteSchedule(userId)`                                   | Deletes the schedule row and every override row                   |
| `overridesFor(userId, start, end)`                         | Date-range filter, returns a map keyed by date                    |
| `overrideRecord(userId, day)`                              | The raw row, for read-then-write in one place                     |
| `setOverride(userId, existing, day, override)`             | PATCH or POST                                                     |
| `clearOverride(existing)`                                  | DELETE when a row exists                                          |
| `adoptLocalUser(userId)`                                   | v1 migration: move `user_id='local'` rows to the first account    |

`StoreError` carries a message safe to show. `key()` rejects a user id outside
`[A-Za-z0-9_-]{1,64}`. The superuser token is cached in memory for 30 minutes and
refreshed once on a 401.

Request details: `Accept: application/json`, `User-Agent: Shifty/<version>`,
`cache: 'no-store'`, `AbortSignal.timeout(POCKETBASE_TIMEOUT × 1000)`, and
`perPage=500` paging for list calls.

### `lib/ics.ts` — the feed builder

`calendar(rotation, overrides, now, start?, end?)` returns an RFC 5545 string.

- Default window: `today − 31` to `today + 365`, in the rotation's timezone.
- One `VEVENT` per resolved shift; off days are omitted.
- `UID:<YYYYMMDD>@shifty` — the shift's start date in the rotation zone.
- `DTSTART` / `DTEND` / `DTSTAMP` are UTC (`YYYYMMDDTHHMMSSZ`).
- `SUMMARY:<label> shift`.
- `STATUS:CONFIRMED`, `TRANSP:OPAQUE`; no `VTIMEZONE`, no alarms.
- Text escapes `\`, `;` and `,`; newlines collapse to spaces.
- Lines fold at 74 octets with a leading space on the continuation.
- Calendar name `X-WR-CALNAME:Shifty`, `PRODID:-//Shifty//EN`.

### `lib/notifications.ts` — the reminder rule

Pure. `DEFAULT_LEAD = 150`, `MIN_LEAD = 5`, `MAX_LEAD = 720`,
`LEAD_OPTIONS = [30, 60, 90, 120, 150, 180, 240, 360, 720]`.

`normalizeNotifications(raw)` treats stored JSON as untrusted: it clamps the lead,
drops malformed device entries and keeps a valid VAPID pair.
`reminderDue(now, rotation, overrides, lead, windowMs = 5 min)` returns the reminder
whose instant has just passed, or null.

### `lib/push.ts` — Web Push

`ensureVapid(userId)`, `sendTest(userId)`, `startReminders()`. The VAPID pair is
generated once and stored in `schedule.notifications.vapid`. The timer ticks every
60 seconds, plus one run 10 seconds after boot. Dead subscriptions (404/410/401/403)
are removed.

### `lib/session.ts` and `lib/auth.ts` — identity

`SESSION_COOKIE = 'shifty_session'`, lifetime 30 days. `seal()` signs
base64url(JSON) with HMAC-SHA256; `unseal()` checks shape, signature and expiry.
`requireUser()` redirects to `/login` when there is no valid session.

### Other modules

| Module                                                                                        | Role                                                                          |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `lib/data.ts`                                                                                 | Cached reads: `loadScheduleCached`, `loadScheduleByTokenCached`, `loadShifty` |
| `lib/types.ts`                                                                                | `ShiftyData` for client islands                                               |
| `lib/origin.ts`                                                                               | `baseUrl()` and `feedUrls(origin, token)`                                     |
| `lib/site.ts`                                                                                 | `SITE_URL` for metadata, robots and sitemap                                   |
| `lib/zones.ts`                                                                                | The 18 zones offered in pickers                                               |
| `lib/clipboard.ts`                                                                            | Copy with a fallback for older browsers                                       |
| `lib/utils.ts`                                                                                | `cn()` — a plain class join                                                   |
| `lib/hero.test.ts`, `lib/view.test.ts`                                                        | View-model tests                                                              |
| `lib/schedule.test.ts`, `lib/ics.test.ts`, `lib/notifications.test.ts`, `lib/session.test.ts` | Resolver, feed, reminder and session tests                                    |

## Types

```ts
type ShiftType = { name: string; start: string; end: string; nextDay?: boolean };
type Rotation = { types: ShiftType[]; cycle: (number | null)[]; anchor: string; timezone: string };
type Override = { kind: 'off' | 'shift'; label?: string; start?: string; end?: string };
type Work = { label: string; start: number; end: number };
type ShiftyData = {
    rotation: Rotation;
    overrides: Record<string, Override>;
    now: number;
    today: string;
};
```

`cycle` holds one entry per loop day: a type index or `null`. An empty array is
dates-only mode.

## Feed contract

```
GET /calendar.ics?token=<token>[&download=1]
```

| Case                              | Status | Body                                                                  |
| --------------------------------- | ------ | --------------------------------------------------------------------- |
| Valid token                       | 200    | `text/calendar; charset=utf-8`, `Cache-Control: private, max-age=900` |
| `download=1`                      | 200    | Same, plus `Content-Disposition: attachment; filename="shifty.ics"`   |
| Missing, malformed or wrong token | 404    | `Not found`                                                           |
| PocketBase unreachable            | 503    | The `StoreError` message, `text/plain`                                |

A token is 32 base64url characters (24 random bytes) and is compared with
`timingSafeEqual` after a length check. Rotating the token makes every old URL a 404.

See [Calendar feed](calendar-feed.md) for client instructions and
[Reminders](reminders.md) for push behaviour.

## Rendering contract

- Server components by default; `"use client"` only for state, events or a Radix
  primitive.
- Every page that may read runtime data exports `instant = false`.
- `?date`, `?m` and query-flag toasts are read in client islands, never by the page.
- Mutations go through server actions; a client island calls `router.refresh()` when
  it needs fresh server data.
- Feedback goes through `toast(message, 'success' | 'error')` from
  `components/Toaster.tsx`.
- `Date.now()` is never called during the render of a client component; pass the
  cached `now` and re-read the clock in an effect.
