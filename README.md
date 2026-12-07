# Shifty

Answers "what am I working on `<date>`?" for any repeating shift loop, and publishes the same
schedule as one `.ics` feed for Google, Apple and Outlook calendars.

Next.js 16 (App Router, Turbopack), React 19, TypeScript, shadcn/ui on Radix, Tailwind CSS 4,
PocketBase. Mobile first: one centred column, a fixed bottom bar and a day bottom sheet.

## Setup

```bash
npm install
cp .env.example .env   # then fill in the PocketBase URL and superuser credentials
npm run dev            # http://localhost:3000
```

Production:

```bash
npm run build
npm start
```

## How it works: loop + anchor + overrides

- **Shift types** are named start/end pairs. An end earlier than the start runs overnight and
  belongs to the day it starts (22:00–06:00 on the 12th is the 12th's shift). A type marked
  **starts the next day** begins after its label day: a 00:00 night listed on the 3rd runs
  00:00–08:00 on the 4th.
- **The rotation** is a list of types plus a **cycle** — one entry per loop day, either an index
  into the types or `null` for a day off — and an **anchor date**, which is Day 1 of the loop.
  Resolution is one modulo, so any loop length works and nothing is materialised.
- **An override** is stored per date: a day off, or a shift snapshot with its own label and times.
  The day sheet's **Custom shift** saves a one-off with any name and times on that date. Overrides
  win over the loop and never change when the types are edited.
- A rotation with an empty cycle runs in **dates-only mode**: nothing repeats, days are added from
  the day panel.

`lib/schedule.ts` is the single source of truth for resolution; the month grid, the day answer,
the stats line and the calendar feed all call it.

## Accounts

Google is the only sign-in. The app runs the OAuth 2.0 code flow itself (`app/auth/google`), reads
the profile from Google's `userinfo` endpoint, and writes an HMAC-signed session cookie
(`lib/session.ts`, 30 days, `httpOnly`). There is no user table: Google's stable `sub` is the
`user_id` on every schedule and saved day, and the cookie carries the name and email for display.

- `ALLOWED_EMAILS` is an optional comma-separated guest list. Empty means any verified Google
  account. When it is set, the first account also claims the rows the single-user build stored at
  `user_id='local'`, so an existing rota and its calendar link survive the move.
- The calendar feed is still token-only and needs no session; the token now finds its owner's rows.
- Reminders run for every account with a subscribed device, one timer for the process.
- `next dev` can show a "Continue as local dev" button on `/login` when `ALLOW_DEV_LOGIN=1`; a
  production build ignores it.

A new account with no rotation lands on `/start`, the first-run wizard: preset loop, day 1, timezone
and the reminder choice, then the live feed link. Onboarding is derived from "has a rotation", so
there is no extra flag. `/setup` stays as the by-hand form for custom shifts.

## Screens

| Route                   | What it does                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `/`                     | Today's answer, a live countdown and the next six days.                             |
| `/?date=…`              | The day bottom sheet for that date (opened from Today or Month).                    |
| `/month`                | The month grid, tinted by shift, with month totals.                                 |
| `/month?m=…&date=…`     | Another month, or that month with one day open in the sheet.                        |
| `/setup`                | The first-run builder; redirects to `/` once a rotation exists.                     |
| `/settings`             | Edit the loop, pick a theme, set reminders, copy or rotate the feed, delete it all. |
| `/calendar.ics?token=…` | The feed (`?download=1` for a file instead).                                        |
| `/health`               | Plain `{"status":"ok"}` for uptime checks.                                          |

## Calendar feed

`/calendar.ics?token=…` returns `text/calendar` covering `today - 31 days … today + 365 days`,
built from the resolver on each request. Off days are omitted.

- **Apple Calendar**: open the `webcal://…` link from Settings, or subscribe to the feed URL.
- **Google Calendar**: Other calendars → + → From this URL → paste the feed URL.
- **Outlook**: Add calendar → Subscribe from web → paste the feed URL.
- **Rotate link** in Settings invalidates the old URL. `?download=1` downloads the file instead.

The token is compared with `timingSafeEqual`; missing or wrong tokens return 404.

## Reminders

Shifty pushes a notification before a shift starts. It is **on by default, 2 h 30 m ahead**; the
lead time is picked in Settings on the same device that will receive them. The browser asks for
notification permission once, and nothing is sent until it is allowed.

- iOS needs Shifty added to the Home Screen first; Android and desktop work from the tab.
- `lib/push.ts` makes the VAPID pair on first use and keeps it, with the device subscriptions, in
  `schedule.notifications`; no push key goes in `.env`. `instrumentation.ts` starts its one-minute
  timer when the server boots.
- `public/sw.js` is the only service worker: it shows the pushed reminder and opens `/` on tap.
- **Send test notification** in Settings proves the device end to end; it subscribes this device
  first when needed.
- The timer lives in the server process, so a Docker deploy on Dokploy needs no cron.

## Storage

PocketBase, server-side only, fetched from `lib/store.ts` with a cached superuser token. Collections
are **locked to superusers**: the app authenticates on the server, so the public API returns 403.

| Collection     | Fields                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `schedule`     | `user_id` (unique), `anchor_date`, `timezone`, `types`, `cycle` (JSON), `ics_token`, `notifications` (JSON), `updated_at` |
| `day_override` | `user_id` + `date` (unique together), `kind`, `label`, `start`, `end_time`                                                |

`user_id` is always `"local"` in v1; it is on every row so auth can be added without a schema
migration. `lib/store.ts` owns every call: `loadSchedule`, `saveSchedule`, `overridesFor`,
`setOverride`, `clearOverride`, `rotateToken`, `deleteSchedule`.

## Rendering

`next.config.ts` enables Cache Components and Partial Prefetching. Today and Month are prerendered:
`lib/data.ts` caches the rotation and overrides behind the `shifty` tag, and the URL-only parts
(`?date`, `?m`, `?welcome=1`) are read by small client islands. Settings, `/settings/schedule` and
Setup stay dynamic.
Every action calls `updateTag('shifty')` before revalidating a path, so a save is visible on the
next read.

## Checks

```bash
npm test           # node --test "lib/*.test.ts" — resolver and feed
npm run typecheck  # tsc --noEmit
npm run format     # prettier + Tailwind class order
npm run build      # production build (also type-checks)
```

## Structure

```text
app/
├── layout.tsx           shell, fonts, theme scripts, metadata
├── page.tsx             Today: answer board, next days, day sheet
├── month/page.tsx       Month: grid, totals, day sheet
├── setup/page.tsx       first-run builder
├── settings/page.tsx    account, schedule summary, theme, reminders, feed link, delete
├── settings/schedule/page.tsx  loop editor
├── actions.ts           every mutation (server actions)
├── calendar.ics/route.ts
├── fonts.ts             local fonts from app/fonts
└── globals.css          Tailwind + editorial tokens + component layer
components/
├── ui/                  shadcn primitives (button, input, label, alert-dialog,
│                        select, toggle-group, popover, calendar) plus a local slot
└── *.tsx                app islands: AppShell, DaySheet, DaySheetQuery, MonthScreen,
                         MonthFromQuery, RotationForm, Theme, ThemeChoice, FeedCard,
                         Confirm, Countdown, QueryToasts, Toaster, QueryLink, Logo;
                         server: Calendar
lib/
├── schedule.ts          pure resolver, validation, presets, month grid and stats
├── dates.ts             day arithmetic and zone-aware instants
├── view.ts              page view models
├── data.ts              cached loadShifty() behind the `shifty` tag
├── types.ts             ShiftyData shared with client islands
├── store.ts             PocketBase repository
└── ics.ts               RFC 5545 feed builder
```

## Configuration

| Variable               | Purpose                                              |
| ---------------------- | ---------------------------------------------------- |
| `ENV`                  | Shown in the settings footer (`dev`, `production`)   |
| `APP_VERSION`          | Shown in the settings footer and the feed user agent |
| `POCKETBASE_URL`       | Base URL of the PocketBase instance                  |
| `POCKETBASE_IDENTITY`  | Superuser email                                      |
| `POCKETBASE_PASSWORD`  | Superuser password (never commit `.env`)             |
| `GOOGLE_CLIENT_ID`     | Google OAuth 2.0 Web client id                       |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 client secret                       |
| `AUTH_SECRET`          | Signs the session cookie; at least 32 characters     |
| `ALLOWED_EMAILS`       | Optional guest list; empty means open sign-up        |
| `APP_URL`              | Public origin, for the OAuth redirect and feed links |

## Components

The primitives are shadcn/ui on the Radix base, installed from the `radix-nova` preset
(`components.json`). They keep shadcn's structure, keyboard behaviour and ARIA wiring, but their
classes are replaced with the component layer in `app/globals.css`:

- `Button` covers primary, paper, quiet, danger and chip buttons, including `asChild` links.
- `Input`, `Label` and `Select` cover every control; dates and times stay native inputs.
- The day bottom sheet is a native `<dialog showModal>`; `AlertDialog` is the destructive confirm.
- `ToggleGroup` is the Light / Dark / System control; `Toaster` is a ~1 KB local queue behind
  `toast()`, so no toast library ships to Today or Month.

Semantic shadcn tokens (`--background`, `--primary`, `--border`, …) are mapped onto the
palette in the `@theme inline` block, so no component carries its own colour.

## Theme and type

The visual theme is **editorial analytics** after Seline: a warm-stone canvas (`#fafaf9`), flat
white cards with hairline rules, stone neutrals, and a single cyan accent (`#3ba6f1`) for the
primary action, the live shift and one sky-wash highlight per headline. One deep floating shadow
is reserved for a single element per page. Tokens live in `app/globals.css`; there are no `dark:`
variants and no `shadow-*` utilities in components.

`data-theme` on `<html>` is `light` or `dark`; the saved choice (`light`, `dark` or `system`) is in
`localStorage["shifty-theme"]`. A pre-paint script applies it, and a second small script handles the
header toggle and the Settings segmented control before React hydrates, so the theme works on the
first tap. `system` follows `prefers-color-scheme` live.

Fonts are served locally from `app/fonts` via `next/font/local`:

- **Inter Tight** — display and headings (weight 400, tight tracking)
- **Inter** — body, controls, times and figures

Both are free for commercial use (SIL Open Font License).

## History

v1 was a FastAPI + Jinja2 + HTMX + Alpine app, tagged `v1-fastapi`.
