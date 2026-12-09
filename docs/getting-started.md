# Getting started

This guide takes you from nothing to a working rota on `http://localhost:3000`.

**Estimated time:** 20–30 minutes, most of it in the Google Cloud console.

## What you need

- **Node.js 24 or newer** (`node --version`).
- **A PocketBase instance** — local or remote. Shifty has no database of its own.
- **A Google account** and the ability to create an OAuth client in Google Cloud.
- A terminal and a browser.

You do **not** need Docker for development, a domain, or a paid service.

## 1. Get the code

```bash
git clone https://github.com/Rastin-Amani/Shifty.git
cd Shifty
npm install
```

## 2. Create the PocketBase instance

Run PocketBase however you prefer — the official binary, a container, or an
existing instance. Shifty only needs its base URL. PocketBase serves its admin UI
at `/_/` by default.

Create a **superuser** (PocketBase asks for one on first launch). Shifty authenticates
as that superuser; ordinary PocketBase auth collections are not used.

### Create the two collections

Shifty stores a rotation in `schedule` and a saved day in `day_override`. Both are
locked to superusers, so the public PocketBase API returns 403.

The fastest path is the import file:

1. Open the PocketBase admin UI.
2. Go to **Settings → Import collections**.
3. Load [`pocketbase/collections.json`](../pocketbase/collections.json) from this
   repository.
4. Import, then confirm both collections and their unique indexes exist.

If you prefer to build them by hand, follow [Data model](data-model.md) — it lists
every field, type, limit and index.

> Do not loosen the collection rules to "make it work". The app never talks to
> PocketBase from the browser; it authenticates on the server. Public rules would
> expose every user's rota.

## 3. Configure the app

```bash
cp .env.example .env
```

Edit `.env`:

```ini
ENV=dev
APP_VERSION=0.6.0

POCKETBASE_URL=http://127.0.0.1:8090
POCKETBASE_IDENTITY=admin@example.com
POCKETBASE_PASSWORD=change-me

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
AUTH_SECRET=

APP_URL=http://localhost:3000
```

- `POCKETBASE_IDENTITY` / `POCKETBASE_PASSWORD` are the **superuser** credentials
  from step 2.
- Generate `AUTH_SECRET` with `openssl rand -base64 48`. It must be at least 32
  characters, or every session is treated as signed out.
- `POCKETBASE_*` must never be renamed with a `NEXT_PUBLIC_` prefix.

`APP_URL` is optional in development: without it the app derives the origin from
the request headers. Set it anyway when you test on a phone, or the feed links will
point at `localhost` and the phone will not reach them.

See [Configuration](configuration.md) for the full reference.

## 4. Create the Google OAuth client

1. In Google Cloud, configure the OAuth consent screen (External is fine for a
   private instance).
2. Create credentials → OAuth client ID → **Web application**.
3. Authorised redirect URI: `http://localhost:3000/auth/google/callback`.
   Add your production URI later — `<APP_URL>/auth/google/callback`.
4. Copy the client id and secret into `.env`.

Shifty requests only `openid email profile`. It does not ask for Gmail, Calendar,
Drive or any other Google API scope.

### No Google client yet?

For local development only, set:

```ini
ALLOW_DEV_LOGIN=1
```

Under `next dev`, `/login` then shows **Continue as local dev**, which signs in as
`dev-local`. A production build ignores this flag entirely.

## 5. Run it

```bash
npm run dev
```

Open `http://localhost:3000`.

- Without a session, `/` sends you to `/about` (the public page), not the login wall.
- **Sign in with Google** (or **Continue as local dev**) opens the app.
- A new account has no rotation, so `/start` opens the first-run wizard.

## 6. Build your first rota

The wizard asks four things:

1. **Pattern** — 3 on 2 off, 2 on 2 off, 4 on 4 off, 5 on 2 off, or a by-hand form.
2. **Day one** — the first day of the loop, and your timezone. Pick a day you know
   you worked the _first_ shift of the pattern.
3. **Reminders** — on by default, 2 h 30 m before, adjustable later.
4. **Ready** — the calendar link, a copy button and an **Add to calendar** link.

Finish with **Open Today**. Today now answers every date, and `/month` shows the
grid.

A worked example:

- Pattern: 3 on, 2 off.
- Day 1: a Monday you worked.
- Types: Morning 08:00–16:00, Mid 16:00–00:00, Night 00:00–08:00 (starts the next
  day).
- Result: Monday Morning, Tuesday Mid, Wednesday Night (which runs Thursday
  00:00–08:00), Thursday and Friday off, then the loop repeats on Saturday.

## 7. Check the calendar feed

In Settings, copy the **Feed URL** and open it in a private browser window. You
should get a `text/calendar` download or a wall of `BEGIN:VEVENT` lines — no
sign-in required. Add `&download=1` to get `shifty.ics` instead.

If the feed 404s, the token is wrong or was replaced. If it returns 503, PocketBase
is unreachable — see [Troubleshooting](troubleshooting.md).

## 8. Run the checks

```bash
npm test           # 36 tests, no network
npm run typecheck
npm run build      # production build
```

The build does not need PocketBase or Google credentials. Every page that reads
runtime data is dynamic; public pages are static.

## Next

- Use it day to day: [User guide](user-guide.md)
- Put it on a server: [Self-hosting](self-hosting.md)
- Tune the environment: [Configuration](configuration.md)
