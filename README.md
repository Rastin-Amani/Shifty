<p align="center">
  <img src="brand/shifty-app-icon.svg" width="84" height="84" alt="Shifty app icon">
</p>

<h1 align="center">Shifty</h1>

<p align="center">
  <strong>Your shift rota, answered. One loop, every date, one calendar</strong><br>
  Set the pattern you work — three on two off, days, nights, or a mix — and Shifty
  answers what you work on any date and publishes it as a single `.ics` feed for
  iPhone, Google Calendar and Outlook.
</p>

<p align="center">
  <a href="https://github.com/Rastin-Amani/Shifty/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Rastin-Amani/Shifty/ci.yml?branch=main&label=CI&logo=github&style=flat-square" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Rastin-Amani/Shifty?style=flat-square&color=blue" alt="License: MIT"></a>
  <a href="https://github.com/Rastin-Amani/Shifty/releases"><img src="https://img.shields.io/github/v/release/Rastin-Amani/Shifty?style=flat-square&color=0000ff" alt="Release"></a>
  <a href="https://github.com/Rastin-Amani/Shifty/stargazers"><img src="https://img.shields.io/github/stars/Rastin-Amani/Shifty?style=flat-square&logo=github&logoColor=black" alt="Stars"></a>
  <a href="https://github.com/Rastin-Amani/Shifty/commits/main"><img src="https://img.shields.io/github/last-commit/Rastin-Amani/Shifty?style=flat-square" alt="Last commit"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square&logo=git&logoColor=white" alt="PRs welcome"></a>
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16"></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4"></a>
  <a href="https://pocketbase.io/"><img src="https://img.shields.io/badge/PocketBase-b8dbe4?style=flat-square&logo=pocketbase&logoColor=black" alt="PocketBase"></a>
  <a href="docs/self-hosting.md"><img src="https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker"></a>
  <a href="docs/reminders.md"><img src="https://img.shields.io/badge/Web_Push-no_cron-4285F4?style=flat-square" alt="Web Push without cron"></a>
</p>

<p align="center">
  <a href="https://shifty.rastin.cloud">Website</a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="docs/user-guide.md">User guide</a> ·
  <a href="docs/self-hosting.md">Self-hosting</a> ·
  <a href="https://shifty.rastin.cloud/privacy">Privacy</a>
</p>

<p align="center">
  <sub>v0.6.0 · pre-1.0 · MIT · 36 tests · CI runs typecheck, tests and a production build</sub>
</p>

<p align="center">
  <img src="docs/assets/today-light.jpg" width="250" alt="Today: off today, with the next shift and the next six days">
  <img src="docs/assets/month.jpg" width="250" alt="Month grid tinted by shift, with shifts, hours and days off">
  <img src="docs/assets/day-sheet.jpg" width="250" alt="Day sheet: change one day, save a custom shift">
</p>

Most shift calendars are the same chore every month: look at the paper rota, copy
the pattern into a calendar, fix the nights, forget a swap. Shifty stores the
pattern once — a loop of shift types and the day it starts — and computes every
date from it.

It is one centred mobile-first app. Today answers the current shift with a live
countdown; Month shows the grid tinted by shift with totals; Settings holds
reminders and the calendar link. No account list, no public shifts, no analytics.

## Why another roster app

- **One loop, not 365 entries.** Resolution is a modulo: a 2-day or a 60-day loop
  both work, and nothing is materialised.
- **Nights are first class.** A shift whose end is earlier than its start runs
  overnight. A flag starts a 00:00 night on the day after its label, matching how
  rotas are actually printed.
- **Exceptions stay exceptions.** A swap or a one-off is a saved day with its own
  label and times. The loop is untouched, and saved days never move when the
  types are edited.
- **Your calendar follows the app.** The feed is rebuilt from the resolver on every
  request, so a change is visible to every subscriber without exporting anything.
- **It is boring on purpose.** One Next.js process, one PocketBase instance, two
  collections. No Redis, no queue, no cron; reminders are a timer inside the server.
- **Yours to run.** MIT, Docker, no external services beyond Google sign-in and
  your own PocketBase.

## What it does

|                   |                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Today**         | The shift you are on, the time range, hours on the clock and a live countdown. Off days point at the next shift. The next six days sit underneath.          |
| **Month**         | A Monday-first grid tinted by shift, with shifts, hours and days off counted for the month. Any day opens the day sheet.                                    |
| **Day sheet**     | Pick another shift type, mark the day off, or save a **Custom shift** with any name and times. **Go back to the loop** removes the exception.               |
| **Setup**         | Presets (3 on 2 off, 2 on 2 off, 4 on 4 off, 5 on 2 off), a custom builder, your timezone, any loop up to 60 days.                                          |
| **Calendar feed** | A token-only `.ics` URL covering the last 31 and the next 365 days. Works in Apple Calendar, Google Calendar and Outlook; `?download=1` downloads the file. |
| **Reminders**     | Web Push before each shift, on by default 2 h 30 m ahead, per device. A test notification proves the device end to end.                                     |
| **Themes**        | Warm stone light and black dark, both driven by CSS variables; system, light or dark, applied before first paint.                                           |
| **PWA**           | Installable on a phone; the service worker only shows a push and opens the app.                                                                             |

## How the schedule works

A **shift type** is a named start/end pair. An end at or before the start means the
shift crosses midnight and belongs to the day it starts.

A **rotation** is three things:

1. `types` — up to six named shifts, each `{ name, start, end, nextDay? }`.
2. `cycle` — one entry per loop day: an index into `types`, or `null` for a day off.
3. `anchor` — Day 1 of the loop, plus the timezone to resolve times in.

Day resolution is one line:

```ts
index = ((dayDiff(anchor, day) % cycle.length) + cycle.length) % cycle.length;
```

An **override** is a row for one date: `off`, or a shift snapshot with its own
label and times. Overrides win over the loop. An empty cycle means _dates-only
mode_: nothing repeats and days are added one by one.

All of this lives in [`lib/schedule.ts`](lib/schedule.ts) — pure functions, no I/O,
no framework imports. Today, Month, the stats line and the feed all call it, so they
cannot disagree.

## Quick start

Requires **Node.js 24+** and a **PocketBase** instance (local or remote).

```bash
git clone https://github.com/Rastin-Amani/Shifty.git
cd Shifty
npm install
cp .env.example .env
```

Fill in `.env`:

```ini
POCKETBASE_URL=http://127.0.0.1:8090
POCKETBASE_IDENTITY=admin@example.com
POCKETBASE_PASSWORD=change-me
AUTH_SECRET=<openssl rand -base64 48>
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
APP_URL=http://localhost:3000
```

Then create the two collections — in the PocketBase admin, **Settings → Import
collections**, load [`pocketbase/collections.json`](pocketbase/collections.json), or
follow [the data model](docs/data-model.md) to make them by hand. They stay locked
to superusers; the app talks to them with the superuser identity above.

Create a Google OAuth 2.0 **Web application** client and add the redirect URI
`http://localhost:3000/auth/google/callback` (plus your production one). No Google
Calendar API is requested — sign-in uses `openid email profile` only.

```bash
npm run dev     # http://localhost:3000
```

For a local instance with no Google client, set `ALLOW_DEV_LOGIN=1` and use
**Continue as local dev** on `/login` under `next dev`.

Production:

```bash
npm run build
npm start
```

Or build the standalone image described in [self-hosting](docs/self-hosting.md):

```bash
docker build -t shifty .
docker run --env-file .env -p 3000:3000 shifty
```

## Configuration

Every variable, its default and its failure mode is in
[configuration](docs/configuration.md). The short list:

| Variable                                      | Purpose                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| `POCKETBASE_URL`                              | Base URL of the PocketBase instance                                          |
| `POCKETBASE_IDENTITY` / `POCKETBASE_PASSWORD` | The superuser the server authenticates as                                    |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`   | Google OAuth 2.0 Web client                                                  |
| `AUTH_SECRET`                                 | Signs the 30-day session cookie; 32+ characters                              |
| `APP_URL`                                     | Public origin for OAuth redirects and feed links                             |
| `ALLOWED_EMAILS`                              | Optional comma-separated guest list; empty means any verified Google account |
| `ENV` / `APP_VERSION`                         | Shown in the Settings footer and the PocketBase user agent                   |

`POCKETBASE_*` must never be prefixed with `NEXT_PUBLIC_`; they are server-only.

## Calendar feed

```
https://your-instance/calendar.ics?token=<feed token>
```

- **Apple Calendar** — open the `webcal://` link from Settings, or subscribe to the
  feed URL.
- **Google Calendar** — Other calendars → **+** → **From URL** → paste.
- **Outlook** — Add calendar → **Subscribe from web** → paste.
- **Replace the link** in Settings invalidates the old URL; every old subscriber
  goes quiet until it is given the new one.

The token is the key: no session is needed, and a missing or wrong token is a 404.
The feed carries `SUMMARY: <shift name> shift`, real UTC start/end instants, and
omits off days. `?download=1` sends it as `shifty.ics`. Details in
[calendar feed](docs/calendar-feed.md).

## Reminders

Reminders are on by default, 2 h 30 m before the shift, and set per device. The
browser asks once; nothing is sent until permission is granted. iOS needs Shifty
added to the Home Screen first — Safari tabs cannot receive Web Push.

There is no VAPID key in `.env` and no cron: the server makes a key pair on first
use, keeps it beside the device subscriptions in `schedule.notifications`, and a
one-minute timer started by `instrumentation.ts` sends what is due. Run only one
process per PocketBase instance, or a reminder can arrive twice. See
[reminders](docs/reminders.md).

## Project structure

```text
app/
├── page.tsx                  Today: hero, countdown, next six days, day sheet
├── month/page.tsx            Month grid and totals
├── setup/page.tsx            By-hand rotation builder
├── start/page.tsx            First-run wizard
├── settings/                 Account, theme, reminders, feed, delete, loop editor
├── login/ · auth/google/     Google OAuth code flow
├── about/ · privacy/ · terms/  Public pages (the only indexable ones)
├── actions.ts                Every mutation, as server actions
├── auth-actions.ts           Sign in (dev only) and sign out
├── calendar.ics/route.ts     The feed
└── health/route.ts           {"status":"ok"} for uptime checks
components/                   App islands + shadcn/ui primitives
lib/
├── schedule.ts               Resolver, validation, presets, month grid, stats
├── dates.ts                  UTC day arithmetic and zone-aware instants
├── view.ts                   Page view models
├── store.ts                  The only PocketBase client
├── ics.ts                    RFC 5545 builder
├── notifications.ts          Reminder rule
├── push.ts                   VAPID, Web Push, the timer
└── session.ts · auth.ts      Signed cookie and the signed-in user
pocketbase/collections.json   The two collections, ready to import
```

## Checks

```bash
npm test           # node --test "lib/*.test.ts" — 36 tests, no network
npm run typecheck  # tsc --noEmit
npm run format     # prettier, including Tailwind class order
npm run build      # production build
```

Tests cover the resolver, view models, the feed, the reminder rule and the session
seal. Nothing in the test suite touches PocketBase or Google.

## Docs

- [Documentation index](docs/README.md) — who each document is for
- [Getting started](docs/getting-started.md) — from clone to a working rota
- [User guide](docs/user-guide.md) — every screen and journey, in plain language
- [Architecture](docs/architecture.md) — components, request flows, caching, decisions
- [Reference](docs/reference.md) — routes, actions, modules, data shapes
- [Data model](docs/data-model.md) — collections, fields, indexes
- [Self-hosting](docs/self-hosting.md) — Docker, reverse proxy, backups, upgrades
- [Configuration](docs/configuration.md) · [Troubleshooting](docs/troubleshooting.md)
- [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## History

v1 was a FastAPI + Jinja2 + HTMX + Alpine app, tagged
[`v1-fastapi`](https://github.com/Rastin-Amani/Shifty/tree/v1-fastapi). The rewrite
kept the resolver's rules and moved the app to Next.js App Router, with per-account
rows and Web Push reminders.

## Who builds this

[Rastin Amani](https://github.com/Rastin-Amani) builds and maintains Shifty. It grew
out of needing one honest answer to "what am I working on?" without maintaining a
calendar by hand. The live instance is
[shifty.rastin.cloud](https://shifty.rastin.cloud).

## License

MIT — see [LICENSE](LICENSE). The fonts (Inter, Inter Tight) are SIL Open Font
License and are served locally from `app/fonts`.
