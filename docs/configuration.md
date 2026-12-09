# Configuration

Shifty is configured entirely through environment variables. There is no settings
file and no database row for deployment configuration.

For development, put them in `.env` at the repository root. Next.js loads `.env` in
every environment. In production, pass them as container or service environment
variables — see [Self-hosting](self-hosting.md).

## Reference

### Storage

| Variable              | Required | Default | Used by                              |
| --------------------- | -------- | ------- | ------------------------------------ |
| `POCKETBASE_URL`      | yes      | —       | `lib/store.ts`                       |
| `POCKETBASE_IDENTITY` | yes      | —       | `lib/store.ts` (superuser sign-in)   |
| `POCKETBASE_PASSWORD` | yes      | —       | `lib/store.ts` (superuser sign-in)   |
| `POCKETBASE_TIMEOUT`  | no       | `10`    | `lib/store.ts` (seconds per request) |

- `POCKETBASE_URL` must start with `http://` or `https://`; a trailing slash is
  removed. Put the instance's base URL, not a collection URL.
- `POCKETBASE_IDENTITY` and `POCKETBASE_PASSWORD` are a **superuser** account, not
  an app user. Shifty caches the token for 30 minutes and re-authenticates on a 401.
- The app sends `User-Agent: Shifty/<APP_VERSION>` on every PocketBase request.
  Keep it: a Cloudflare proxy in front of PocketBase blocks the default runtime
  user agent with error 1010.

Missing or wrong storage settings do not crash the process. Pages that need the
database render the outage card with the message from `StoreError`
("The schedule database is unreachable.", "…returned 401.", and so on).

### Accounts

| Variable               | Required           | Default | Used by                                     |
| ---------------------- | ------------------ | ------- | ------------------------------------------- |
| `GOOGLE_CLIENT_ID`     | for Google sign-in | —       | `lib/auth.ts`, `app/auth/google/*`          |
| `GOOGLE_CLIENT_SECRET` | for Google sign-in | —       | `app/auth/google/callback/route.ts`         |
| `AUTH_SECRET`          | for Google sign-in | —       | `lib/session.ts`                            |
| `ALLOWED_EMAILS`       | no                 | empty   | `lib/auth.ts`                               |
| `ALLOW_DEV_LOGIN`      | no                 | empty   | `app/login/page.tsx`, `app/auth-actions.ts` |

- The Google client is an OAuth 2.0 **Web application**. Its authorised redirect URI
  must be `<APP_URL>/auth/google/callback`.
- `AUTH_SECRET` signs the session cookie with HMAC-SHA256 and must be at least **32
  characters**. Shorter than that, every cookie is treated as invalid and the app
  behaves as if nobody is signed in. Generate it once with `openssl rand -base64 48`
  and keep it stable; changing it signs everyone out.
- `ALLOWED_EMAILS` is a comma-separated guest list. Empty means any Google account
  with a verified email may sign up. When it is set, the first account also claims
  the rows the single-user build wrote at `user_id='local'`; a second account never
  sees them.
- `ALLOW_DEV_LOGIN=1` adds **Continue as local dev** to `/login`, signing in as
  `dev-local`. It is honoured only when `NODE_ENV=development`; a production build
  ignores it.

`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and a valid `AUTH_SECRET` are checked
together. If any is missing, `/login` shows "Google sign-in is not set up." and a
request to `/auth/google` redirects back with `?error=config`.

### Addresses and identity

| Variable      | Required    | Default                                                                                                | Used by                                                       |
| ------------- | ----------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| `APP_URL`     | recommended | request headers (`localhost:3000` fallback); `https://shifty.rastin.cloud` for `SITE_URL` and Web Push | OAuth redirect, feed links, Web Push `subject`, `lib/site.ts` |
| `ENV`         | no          | `dev`                                                                                                  | Settings footer                                               |
| `APP_VERSION` | no          | `0.6.0`                                                                                                | Settings footer, PocketBase user agent, OAuth JSON-LD         |

- Set `APP_URL` to the public origin with no trailing slash, for example
  `https://shifty.example.com`. Without it, `baseUrl()` derives the origin from
  `x-forwarded-host`/`host` and `x-forwarded-proto`; behind a proxy that drops those
  headers you get `localhost`, which breaks the OAuth redirect and the feed link.
  `SITE_URL` (metadata, robots, sitemap) and the Web Push subject fall back to
  `https://shifty.rastin.cloud` when `APP_URL` is unset.
- `APP_URL` also becomes the VAPID `subject` for Web Push. Some push services reject
  a subject that is not a URL or `mailto:` address, which is another reason to set
  it in production.
- `ENV` and `APP_VERSION` are cosmetic. They appear in the Settings footer.

### Runtime and build

| Variable                     | Used by                | Notes                                          |
| ---------------------------- | ---------------------- | ---------------------------------------------- |
| `NODE_ENV`                   | Next.js, `lib/auth.ts` | `production` turns on the `Secure` cookie flag |
| `NEXT_TELEMETRY_DISABLED`    | Next.js                | Set to `1` in the Dockerfile                   |
| `PORT` / `HOSTNAME`          | `next start`, Docker   | `3000` / `0.0.0.0` in the image                |
| `NEXT_RUNTIME`, `NEXT_PHASE` | `instrumentation.ts`   | Internal guards; do not set by hand            |

## Required, recommended, optional

A minimal working development setup:

```ini
POCKETBASE_URL=http://127.0.0.1:8090
POCKETBASE_IDENTITY=admin@example.com
POCKETBASE_PASSWORD=change-me
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
AUTH_SECRET=<32+ random characters>
```

Add `APP_URL=http://localhost:3000` when you open the app from a phone on the same
network, or when a reverse proxy is in front.

## What happens when something is missing

| Missing or wrong                      | Symptom                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `POCKETBASE_URL`                      | Outage card: "The schedule database is not configured. Set POCKETBASE_URL in .env."             |
| Superuser credentials                 | Outage card: "The schedule database needs POCKETBASE_IDENTITY and POCKETBASE_PASSWORD in .env." |
| Wrong superuser password              | Outage card with PocketBase's 400 message                                                       |
| `AUTH_SECRET` under 32 characters     | Every request is signed out; `/login` may still show the Google button if the client is set     |
| `GOOGLE_CLIENT_ID`/`SECRET`           | `/login` shows "Google sign-in is not set up."                                                  |
| `APP_URL` missing behind a proxy      | Feed links and the OAuth redirect point at the wrong host                                       |
| `ALLOWED_EMAILS` without your address | "This Google account is not on Shifty's guest list."                                            |

## Secrets

- `.env` is git-ignored. Only `.env.example` is committed, with no real values.
- `POCKETBASE_*` and `AUTH_SECRET` are server-only. Never prefix them with
  `NEXT_PUBLIC_`; that would ship them to the browser.
- The session cookie is signed but **not encrypted**. It contains the account id,
  name, email and expiry in readable base64 — never put a secret in it.
- The calendar token is generated by the server and stored per rotation. Rotating it
  invalidates every existing subscription.
