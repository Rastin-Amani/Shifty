# Architecture

Shifty is a single Next.js application backed by one PocketBase instance. There are
no workers, queues, cron jobs or third-party APIs at runtime, apart from Google's
OAuth endpoints and the browser push services.

This page explains how the parts fit and why. For file-level detail, see
[Reference](reference.md).

## System context

```mermaid
flowchart LR
    user[Phone or desktop browser]
    cal[Calendar app<br/>Apple · Google · Outlook]
    app[Shifty<br/>Next.js server]
    pb[(PocketBase)]
    google[Google OAuth 2.0]
    push[Browser push service<br/>FCM · Mozilla · Apple]

    user -->|HTTPS, session cookie| app
    cal -->|HTTPS, feed token| app
    app -->|superuser REST| pb
    app -->|code exchange + userinfo| google
    app -->|Web Push| push
    push -->|push message| user
```

Trust boundaries:

- The browser never talks to PocketBase. Collections are locked to superusers and
  the app only uses server-side credentials.
- A calendar app never has a session. The feed token is the only credential on
  `/calendar.ics`, and a wrong or missing token is a 404.

## Processes

| Process        | Runs                           | Responsibility                                                |
| -------------- | ------------------------------ | ------------------------------------------------------------- |
| Next.js server | `npm start` / the Docker image | Pages, server actions, OAuth routes, feed, one reminder timer |
| PocketBase     | separate service               | `schedule` and `day_override` storage                         |
| Browser        | user device                    | Islands, service worker (`public/sw.js`), push subscription   |

The Docker image is `output: "standalone"`: only the traced server modules ship. The
app runs as a non-root user and exposes port 3000. `/health` answers without touching
PocketBase, so an upstream database outage does not mark the container unhealthy.

## Request flows

### Rendering Today

```text
GET /
  → proxy.ts: no shifty_session cookie? redirect /about
  → app/page.tsx: instant = false, await io()
  → requireUser(): read + verify the signed cookie, else redirect /login
  → loadShifty(user.sub)
      → 'use cache', cacheTag('shifty'), cacheLife(30/30/300)
      → loadScheduleCached(user.sub) → one PocketBase read
      → overridesFor(user.sub, today−1100d, today+1100d) → one PocketBase read
  → lib/view.ts hero() / cellFor() → lib/schedule.ts workFor()
  → HTML: hero, countdown island, next six days, day-sheet island
```

`now` and `today` are computed inside the cached function, so the page can render a
countdown without calling `Date.now()` in a client component during render. The
countdown island re-reads the clock in an effect after hydration.

### Saving a day

```text
DaySheet island
  → server action setDayOverride(day, value) / setCustomDay(...)
  → requireUser()
  → parse the date; Promise.all([loadSchedule(), overrideRecord()])
  → validate the ±3-year window
  → setOverride(): one POST or PATCH to day_override
  → updateTag('shifty')
  → revalidatePath('/')
  → router.refresh() in the island
```

`updateTag` runs before `revalidatePath` everywhere, so the next read cannot serve
the pre-save cache entry.

### Serving the feed

```text
GET /calendar.ics?token=…
  → loadScheduleByTokenCached(token)
      → 'use cache' (per token), same 'shifty' tag
      → loadScheduleByToken(): PocketBase filter ics_token='…'
  → timingSafeEqual(token, stored.token): length equal + constant time
  → loadShifty(stored.userId) for overrides
  → calendar(rotation, overrides, now) in lib/ics.ts
  → text/calendar, Cache-Control: private, max-age=900
  → ?download=1 adds Content-Disposition: attachment
```

No session, no cookie, no write. The feed is rebuilt from the resolver on every
request, so it can never be stale relative to the stored rotation.

### Google sign-in

```text
GET /auth/google
  → googleConfigured()? else /login?error=config
  → random state → httpOnly shifty_oauth cookie (10 min)
  → redirect to accounts.google.com (scope: openid email profile)

GET /auth/google/callback?code&state
  → state must equal the cookie value, cookie is deleted
  → exchange code at oauth2.googleapis.com/token
  → GET openidconnect.googleapis.com/v1/userinfo
  → require sub, email; reject email_verified === false
  → invited(email)? else /login?error=invited
  → if ALLOWED_EMAILS is set: adoptLocalUser(sub) (best effort)
  → set shifty_session: HMAC-SHA256 over base64url JSON, 30 days,
    httpOnly, SameSite=Lax, Secure in production
  → redirect /
```

There is no user table and no PocketBase auth collection involved. Google's stable
`sub` is the `user_id` on every row; the cookie carries the display name and email.

## Data model

```mermaid
erDiagram
    schedule ||--o{ day_override : "same user_id"
    schedule {
        text user_id UK
        text anchor_date
        text timezone
        json types
        json cycle
        text ics_token
        json notifications
        text updated_at
    }
    day_override {
        text user_id
        text date
        text kind
        text label
        text start
        text end_time
    }
```

Both collections have `listRule`, `viewRule`, `createRule`, `updateRule` and
`deleteRule` set to `null`, which means "superuser only". See
[Data model](data-model.md) for field limits, indexes and the import file.

## Rendering and caching

`next.config.ts` enables **Cache Components** and **Partial Prefetching**.

- Today (`/`) and Month (`/month`) are per account, so they read the session cookie
  and are dynamic. They still cache the rotation + overrides per account.
- `lib/data.ts` is the only cached read: `loadScheduleCached` and `loadShifty` run
  behind `cacheLife({ stale: 30, revalidate: 30, expire: 300 })` and
  `cacheTag('shifty')`. Arguments are part of the key, so each account gets its own
  entry; the shared tag means one save drops every entry, which is cheap at this
  size.
- URL-only state — `?date`, `?m`, `?welcome=1` — is read in client islands under
  `<Suspense>`, not by reading `searchParams` in the page. That is what lets the
  shell render without blocking on the query string.
- Settings, Setup, `/start`, `/login` and `/settings/schedule` are dynamic: they read
  the cookie and some also read search params.
- Pages that may read runtime data declare `export const instant = false`, Next's
  supported way to let them block instead of failing the instant-shell check.
- `?date` and `?m` change through native history (`components/QueryLink.tsx`), so
  opening a day sheet does not cause a server round trip.

The invalidation rule is deliberately simple: every mutation calls
`updateTag('shifty')` then `revalidatePath(...)`.

## Dates and times

Calendar dates are plain `YYYY-MM-DD` strings. All day arithmetic happens at UTC
midnight (`lib/dates.ts`), so a daylight-saving change can never slide a date.

Real instants are produced only when a shift needs a wall-clock time in the user's
zone: `zonedToUtc(day, "HH:MM", timezone)` uses `Intl.DateTimeFormat` twice to
recover the zone offset around the guessed instant, which handles both directions of
a DST transition. Formatters are memoised by locale, zone and options because a
month grid asks for roughly 150 of them.

A shift whose end is at or before its start crosses midnight; the end moves to the
next day. A type with `nextDay` builds its block on the day _after_ its loop label,
which matches a 00:00 night printed on the previous date.

No date library is used, on purpose. The surface is small enough to own, and the two
edge cases — UTC day math and zone-aware instants — are explicit in one file.

## Reminders

```mermaid
sequenceDiagram
    participant T as Timer (instrumentation.ts)
    participant S as lib/push.ts
    participant P as PocketBase
    participant B as Push service
    participant U as Service worker

    T->>S: every 60 s
    S->>P: schedules with enabled + subscriptions
    loop each account
        S->>P: overrides for today
        S->>S: reminderDue(now, rotation, overrides, lead)
        alt due and not already sent
            S->>B: sendNotification(subscription, payload, VAPID)
            B->>U: push message
            U->>U: showNotification, click opens /
        end
    end
```

- The VAPID key pair is generated on first use and stored in
  `schedule.notifications.vapid`, beside the device subscriptions. There is no key
  in `.env` and no key rotation UI.
- `reminderDue` fires when `now` is inside the five-minute window that starts at the
  reminder instant, which is wider than the one-minute tick so a delayed tick still
  fires. The timer remembers what it sent in an in-memory set.
- Reminders are due only for a shift start minus the lead time; off days and
  dates-only rotations produce nothing.
- Dead subscriptions (404/410, or 401/403 after a VAPID mismatch) are removed from
  the JSON. Other errors are logged and retried on the next tick.

## Security model

- Sign-in is Google OAuth with a `state` cookie; no password is ever handled.
- The session cookie is HMAC-SHA256 signed and `httpOnly`; it is _not_ encrypted.
- The feed is a bearer token compared with `timingSafeEqual`; a wrong token is a 404
  rather than a 403, so the route does not confirm that a token exists.
- PocketBase collections are superuser-only. The public API returns 403.
- Actions validate at the trust boundary and return `{ error }` instead of throwing.
- User ids are restricted to `[A-Za-z0-9_-]{1,64}` before they enter a PocketBase
  filter.
- The app sets `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy: same-origin` and a restrictive `Permissions-Policy`. There is no
  CSP.

See [Security](../SECURITY.md) for the full model and known limits.

## Decisions and trade-offs

| Decision                             | Why                                                                | Cost                                                                           |
| ------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| One loop + anchor, resolved on read  | No materialised calendar to keep in sync; any loop length for free | Every view recomputes, so the resolver must be fast (it is: a modulo per day)  |
| Overrides are snapshots              | A saved day cannot be silently changed by editing a type           | Renaming a type does not rename days already saved                             |
| One PocketBase record per user       | Simple, no join, one PATCH per save                                | No history; a lost record is a lost rota                                       |
| Signed cookie, no session table      | No auth collection, no extra read per request                      | No server-side sign-out; rotating `AUTH_SECRET` is the only global kill switch |
| In-process reminder timer            | No cron, no queue, no external scheduler                           | Exactly one process per database; a restart can repeat one reminder            |
| Cache the whole rotation per account | Warm pages cost zero PocketBase reads                              | Any save invalidates every account's entry (cheap at this scale)               |
| Google as the only identity          | No password reset, no email delivery, no account enumeration       | Requires a Google client and Google availability                               |
| Resolver is pure TypeScript          | Tests, pages and the feed share one rule                           | TypeScript-only consumers; no cross-language reuse                             |

## Failure modes

| Failure                                 | Behaviour                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------- |
| PocketBase unreachable at page load     | Outage card with the `StoreError` message; the rest of the app stays up               |
| PocketBase unreachable during an action | Action returns `{ error }`; the island shows it; no partial write                     |
| Google unavailable                      | Sign-in fails with a readable message; existing sessions keep working                 |
| Push service rejects a subscription     | It is removed from the JSON; other devices still get the reminder                     |
| Server restarts                         | Reminder dedupe memory is lost; one reminder may repeat inside the five-minute window |
| Two server processes                    | Reminders can be delivered twice; run one process per PocketBase instance             |
| Feed token rotated                      | Old URLs 404; calendars need the new URL                                              |

## Known limits

- One rota per Google account; no teams, no sharing, no roles.
- Saved days are limited to ±3 years from today in the UI.
- At most 6 shift types, 60 loop days, 24-character type names.
- The reminder timer is per process and dedupes in memory.
- No migration system; schema changes are manual.
- No CSP header, no rate limiting on the feed (the token is the control).
- The public pages are English only. The app UI is English (en-GB) and dates use
  `en-GB` formatting.
