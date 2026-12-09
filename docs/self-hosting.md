# Self-hosting

Shifty ships as a standalone Next.js image. It needs one PocketBase instance, one
running app process, and a TLS-terminating reverse proxy.

The reference deployment runs the app image and PocketBase as two Docker services
managed by Dokploy. Nothing in this guide depends on Dokploy; the same shape works
with Compose, Kubernetes, systemd or a plain VPS.

## What runs

| Service    | Image / build                                     | Port | State                                   |
| ---------- | ------------------------------------------------- | ---- | --------------------------------------- |
| Shifty     | this repository's `Dockerfile`                    | 3000 | none (revalidated pages are cache only) |
| PocketBase | `adrianmusante/pocketbase` or the official binary | 8090 | `pb_data` volume                        |

The app holds no database state. Everything persistent lives in PocketBase.

## 1. Build the image

```bash
git clone https://github.com/Rastin-Amani/Shifty.git
cd Shifty
docker build -t shifty:0.6.0 .
```

The image is multi-stage and uses `output: "standalone"`:

- `deps` installs with `npm ci`,
- `builder` runs `npm run build`,
- `runner` copies only `public`, `.next/standalone` and `.next/static`,
- it runs as uid 1001 (`nextjs`), listens on 3000, and has a `/health` healthcheck.

Optional build args: `POCKETBASE_URL`, `POCKETBASE_IDENTITY`,
`POCKETBASE_PASSWORD`, `APP_VERSION`, `ENV`. The build succeeds without them because
every page that touches the database is dynamic; supplying them only warms any
cached work. Runtime environment variables are what matter.

## 2. Run it

```bash
docker run -d --name shifty \
  -p 3000:3000 \
  --env-file .env \
  shifty:0.6.0
```

The `.env` file must contain at least the [required variables](configuration.md):

```ini
APP_URL=https://shifty.example.com
POCKETBASE_URL=http://pocketbase:8090
POCKETBASE_IDENTITY=admin@example.com
POCKETBASE_PASSWORD=…
AUTH_SECRET=…
GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…
ENV=production
APP_VERSION=0.6.0
```

Notes:

- `APP_URL` should be the public HTTPS origin, with no trailing slash. It drives the
  OAuth redirect, the feed links and the Web Push subject.
- Use the internal address for `POCKETBASE_URL` (`http://pocketbase:8090`) when both
  containers share a network. The browser never sees it.
- Do not set `ALLOWED_EMAILS` to an empty value expecting open sign-up; leave it
  unset. An empty value is treated as open, which is the same thing, but unset is
  clearer.
- Do not run two app containers against one PocketBase: each would start its own
  reminder timer.

## 3. Put TLS in front

Any reverse proxy works. It must:

- terminate HTTPS,
- forward to port 3000,
- forward `Host` and, if it can, `X-Forwarded-Host` / `X-Forwarded-Proto`,
- allow response streaming (the app streams HTML),
- not cache `/calendar.ics` at the edge beyond its own `Cache-Control`.

Example with Caddy:

```caddyfile
shifty.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Caddy handles certificates and sets the forwarded headers automatically.

Then update Google:

- Authorised redirect URI: `https://shifty.example.com/auth/google/callback`.
- JavaScript origins are not needed; the app uses the server-side code flow.

## 4. PocketBase

Run PocketBase on a persistent volume and create the two collections from
[Data model](data-model.md) — import
[`pocketbase/collections.json`](../pocketbase/collections.json) or build them by
hand.

- Keep the collections closed. The app uses a superuser account; no public rule is
  needed.
- The superuser credentials go in the app's environment, never in the browser.
- If PocketBase sits behind Cloudflare, leave the app's `User-Agent` header alone.
  Cloudflare's bot protection can answer the default runtime user agent with error
  1010; `Shifty/<version>` is sent for that reason.
- Generate a strong superuser password and store it outside the repository.

## 5. Verify the deployment

1. `curl -fsS https://shifty.example.com/health` → `{"status":"ok"}`.
   This route does not touch PocketBase, so it stays healthy during a database
   outage; use it for liveness, not for full readiness.
2. Open `/about` in a private window. It must load without signing in.
3. Sign in, complete the wizard, then open the Feed URL in a private window — it
   must return `text/calendar` without a session.
4. Turn reminders on and press **Send test notification**.
5. Check the Settings footer shows the expected `APP_VERSION` and `ENV`.

## 6. Backups

Back up the PocketBase data directory (or use PocketBase's built-in backup
feature). That is the whole application state: rotations, saved days, feed tokens,
reminder settings, VAPID keys and device subscriptions.

- Keep the backups private: they contain Google subject ids and push endpoints.
- Test a restore on a spare instance before you need it.
- The app container has nothing to back up. Revalidated pages are a cache.

## 7. Upgrades

```bash
git fetch --tags
git checkout v0.6.1
docker build -t shifty:0.6.1 .
docker rm -f shifty
docker run -d --name shifty --env-file .env -p 3000:3000 shifty:0.6.1
```

- There is no migration runner. If a release changes the schema, its notes say what
  to add in PocketBase; otherwise the existing collections keep working.
- Rotating `AUTH_SECRET` signs every account out. Do not rotate it casually.
- Restarting the app is safe. One reminder inside the five-minute window can repeat.

## 8. Operations checklist

- [ ] HTTPS only; HTTP redirects to HTTPS.
- [ ] `APP_URL` matches the public origin exactly.
- [ ] Google redirect URI matches `<APP_URL>/auth/google/callback`.
- [ ] `.env` is not in the image and not in git.
- [ ] PocketBase rules are superuser-only.
- [ ] PocketBase data is on a volume with backups.
- [ ] Exactly one app process per PocketBase instance.
- [ ] `/health` is monitored; PocketBase uptime is monitored separately.
- [ ] `ALLOWED_EMAILS` is set if the instance should be private.
- [ ] The feed token has been treated as a secret in screenshots and tickets.

## Scaling notes

This is a single-tenant-per-account app, not a clusterable service:

- The reminder timer is in-process. Horizontal scaling needs a leader election or an
  external scheduler first.
- The feed is cheap to serve and marked `private, max-age=900`. A shared cache must
  not store it; if it ever gets hot, scale the app and keep the token private.
- The per-account rotation cache is in the Next.js process. Multiple replicas would
  each hold their own copy; invalidation is per process (`updateTag`). That is fine
  for correctness only within the same replica; the database is still the source of
  truth, and entries expire after five minutes.
