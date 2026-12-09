# Security

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Email **rstin.am@gmail.com** with:

- the affected version (`APP_VERSION` in the Settings footer, or the git tag),
- whether the instance is Docker or `npm start`,
- what you can do that you should not be able to do,
- reproduction steps and, if useful, a redacted request,
- whether the issue is in the repository or in a deployment you found it on.

You will get an acknowledgement and a discussion of severity and fix in good faith.
There is no bug bounty and no formal SLA.

Please do not:

- access other people's rotas, tokens or accounts,
- run destructive tests against a live instance,
- paste a real feed token, session cookie or personal data into a report.

## Supported versions

| Version           | Supported |
| ----------------- | --------- |
| `0.6.x` (current) | yes       |
| older             | no        |

This is pre-1.0 software. Fixes ship on `main` and in a tagged release.

## What Shifty is responsible for

This repository and the reference deployment. If someone else runs a copy, they are
the operator of that copy: its `APP_URL`, its PocketBase, its backups and its
`ALLOWED_EMAILS` are theirs. Report issues in the software here; report abuse of a
particular instance to that instance's operator (the contact is on its `/privacy`
page).

## Security model

### Authentication

- Google OAuth 2.0 authorisation code flow, implemented server-side in
  `app/auth/google`. Scopes: `openid email profile` only.
- A random `state` is stored in an `httpOnly` cookie for 10 minutes and compared on
  the callback.
- The profile comes from `openidconnect.googleapis.com/v1/userinfo`; an account with
  `email_verified === false` is refused.
- Google's stable `sub` is the account id. There is no password, no Shifty user
  table and no email delivery.
- `ALLOWED_EMAILS`, when set, is an allow-list checked after Google returns the
  profile.

### Session

- One cookie, `shifty_session`, containing base64url JSON (sub, name, email, expiry)
  and an HMAC-SHA256 tag with `AUTH_SECRET`.
- `httpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`, 30-day lifetime.
- Verification is constant-time (`timingSafeEqual`) after a length check.
- The cookie is **signed, not encrypted**. Anyone who can read it can read the name
  and email; do not put anything secret in it.
- There is no server-side session store, so signing out deletes the cookie but cannot
  revoke a copied cookie. Rotating `AUTH_SECRET` invalidates every session.

### Authorisation

- Every page and action that touches a rota starts with `requireUser()`.
- `lib/store.ts` is the only module that talks to PocketBase, always with a superuser
  token, always server-side.
- Both collections have all API rules set to `null` (superuser only). The public
  PocketBase API returns 403.
- The feed is authorised by its token and returns only shift labels and times.

### Data isolation

- Every row carries `user_id` (Google `sub`).
- Every PocketBase filter is built from a validated id
  (`/^[A-Za-z0-9_-]{1,64}$/`) and the day is a parsed ISO date, so a value cannot
  break out of the filter.
- `'use cache'` keys include the user id, so one account cannot read another's
  cached rotation.

### Tokens and secrets

- `POCKETBASE_*` and `AUTH_SECRET` are server-only and must never be
  `NEXT_PUBLIC_*`.
- The calendar token is 24 random bytes (32 base64url characters), stored in
  `schedule.ics_token`, compared with `timingSafeEqual`.
- A wrong or missing feed token returns 404, not 403, so the route does not confirm
  whether a token exists.
- The VAPID private key lives in `schedule.notifications.vapid` in PocketBase. It is
  generated on first use; there is no rotation UI. Replacing it invalidates every
  existing push subscription for that account.
- `.env` is git-ignored; only `.env.example` is committed, with placeholders.

### Input and output

- Server actions validate at the trust boundary and return `{ error }` instead of
  throwing. Examples: time format, end ≠ start, name length, type count, loop length,
  valid timezone, date within ±3 years.
- Stored JSON is treated as untrusted on read (`normalizeNotifications`).
- The ICS builder escapes `\`, `;` and `,` and folds long lines.
- Shift names are rendered as text by React; no HTML is injected. The only
  `dangerouslySetInnerHTML` uses are the trusted, static theme scripts in
  `app/layout.tsx` and the JSON-LD document on `/about`.

### Transport and headers

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `X-Robots-Tag: noindex, nofollow` on the app routes, the feed and `/health`
- TLS is expected to terminate at the reverse proxy. The repository does not include
  a TLS terminator.

## Known limitations

These are deliberate for the current scope; report them if they become a problem in
your deployment.

- **No Content-Security-Policy.** The app renders inline theme scripts before paint.
- **No rate limiting.** Sign-in, actions and the feed rely on the OAuth provider, the
  session and the token. A public deployment that attracts brute force needs a proxy
  rule.
- **No app-level CSRF token on server actions.** Next.js handles the server-action
  request itself, and the session cookie is `SameSite=Lax`; Shifty adds no separate
  token on top of that.
- **The feed token is a bearer secret.** Anyone with the URL can read the shifts.
  There is no per-subscriber token, no expiry, and no audit log.
- **No server-side session revocation.** Rotate `AUTH_SECRET` for a global logout.
- **One superuser credential for all accounts.** A compromise of the PocketBase
  superuser exposes every rota. Protect the PocketBase admin and its network.
- **Reminder delivery is best effort.** In-memory dedupe, no delivery log, and one
  process only.
- **No encryption at rest inside Shifty.** PocketBase data protection is the
  operator's storage concern.
- **No security headers on PocketBase itself.** It is a separate service; put it
  behind its own proxy and admin access control.

## Operator checklist

- [ ] HTTPS everywhere; the session cookie is `Secure` in production.
- [ ] `AUTH_SECRET` is 32+ random characters, stored as a secret, and stable.
- [ ] PocketBase is not publicly writable and its admin is protected.
- [ ] `ALLOWED_EMAILS` is set if the instance is not meant to be open.
- [ ] Backups are private and encrypted where possible.
- [ ] Feed URLs are treated like passwords in tickets, screenshots and logs.
- [ ] Logs do not contain session cookies or feed tokens.
- [ ] Exactly one app process runs per PocketBase instance.
- [ ] Dependencies are updated; `npm audit` is reviewed on upgrade.

## Dependencies

Runtime dependencies are intentionally few: Next.js, React, Radix, `web-push`,
`react-day-picker`, `lucide-react`, `class-variance-authority`. Dependabot or a
manual `npm audit` is the supported way to watch them; the CI runs typecheck, tests
and a production build on every push and pull request.
