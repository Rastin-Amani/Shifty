# Troubleshooting

Each entry follows the same shape: the symptom you see, the likely cause, how to
verify it, the fix, and how to avoid it next time.

## The app

### Opening `/` sends me to `/about`

**Cause:** `proxy.ts` redirects a visitor with no `shifty_session` cookie to the
public page. This is expected for a signed-out visitor.

**Check:** open `/login` directly. If it shows a Google button, the app is fine.

**Fix:** sign in. If you just signed in and still bounce, the cookie is not being
stored — see the next entry.

**Prevent:** nothing; this is the intended behaviour.

### Sign-in succeeds, then I land back on `/login` or `/about`

**Cause:** the browser is not keeping the session cookie. Usually the site is served
over plain HTTP in production (the cookie is `Secure` when `NODE_ENV=production`), or
two different hostnames are involved (`example.com` vs `www.example.com`).

**Check:** in DevTools → Application → Cookies, look for `shifty_session` after the
callback. If it is absent, read the `Set-Cookie` response.

**Fix:** serve the app over HTTPS on one hostname, set `APP_URL` to that exact
origin, and update the Google redirect URI to match.

**Prevent:** one canonical origin, HTTPS, `APP_URL` set.

### "The sign-in link expired or came from another page."

**Cause:** the `state` cookie did not match — the sign-in flow took longer than 10
minutes, the tab was reused, cookies were blocked, or a load balancer sent the
callback to another instance.

**Check:** retry from `/login` in a fresh tab.

**Fix:** allow cookies for the site; if you run multiple app replicas, use sticky
sessions or one replica.

### "Google sign-in is not set up." on `/login`

**Cause:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` or a valid `AUTH_SECRET` (32+
characters) is missing.

**Check:** the server environment. The three are validated together by
`googleConfigured()`.

**Fix:** set them and restart the process.

### "This Google account is not on Shifty's guest list."

**Cause:** `ALLOWED_EMAILS` is set and the address is not in it. Matching is
case-insensitive and comma-separated.

**Fix:** add the address and restart, or unset `ALLOWED_EMAILS` to allow any
verified Google account.

### An outage card appears instead of Today

The card shows the error from the storage layer. Match it:

| Message                                                                            | Cause                                                 | Fix                                                                       |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------- |
| "The schedule database is not configured. Set POCKETBASE_URL in .env."             | `POCKETBASE_URL` empty                                | Set it; include `http://` or `https://`                                   |
| "The schedule database needs POCKETBASE_IDENTITY and POCKETBASE_PASSWORD in .env." | Missing superuser credentials                         | Set both                                                                  |
| "The schedule database is unreachable."                                            | DNS, network, container name, firewall, timeout       | `curl <POCKETBASE_URL>/api/health` from the app container                 |
| "…returned 401." / a 400 with a message                                            | Wrong superuser credentials                           | Re-check in the PocketBase admin                                          |
| "…returned 403."                                                                   | The collection rules or the superuser account changed | Confirm the account is a superuser and the collections are superuser-only |
| "POCKETBASE_URL must start with http:// or https://."                              | Wrong scheme                                          | Fix the URL                                                               |

**Prevent:** monitor PocketBase separately. `/health` deliberately does not check
it, so the app stays up (and can explain itself) during a database outage.

### The PocketBase request is blocked by Cloudflare (error 1010)

**Cause:** Cloudflare bot protection rejects the runtime's default user agent.

**Fix:** keep the app's `User-Agent: Shifty/<version>` header. It is sent by
`lib/store.ts` on purpose.

### PocketBase returns 403 to a browser

**Cause:** this is expected. The collections are superuser-only, and the browser is
not a superuser. Only the server talks to PocketBase.

**Fix:** do not loosen the rules. If a browser request is needed, it is a bug in the
app, not in the schema.

## Calendar feed

### The feed URL returns 404

**Cause:** the token is missing, mistyped, or was replaced.

**Check:** copy the Feed URL from Settings again. The token is 32 base64url
characters.

**Fix:** update the subscription with the current URL.

**Prevent:** do not rotate the token unless it leaked.

### The feed URL returns 503

**Cause:** PocketBase is unreachable from the app process, or the superuser is
misconfigured.

**Check:** `/health` returns 200 (it does not need the database), so use the app logs
or the outage message. Run `curl <POCKETBASE_URL>/api/health` from inside the app
container.

**Fix:** restore connectivity or credentials, then reload the feed.

### The calendar still shows old shifts

**Cause:** the calendar app has not refreshed. The server may serve a copy up to 15
minutes old, and clients refresh on their own schedule.

**Fix:** wait, or remove and re-add the subscription.

### Shift times are off by hours

**Cause:** the rotation's timezone is wrong, or the calendar is displaying in a
different zone than you expect.

**Check:** Settings → Edit schedule → timezone; compare with the Today screen.

**Fix:** correct the timezone. Note that the feed sends UTC instants; the calendar
client renders them in its own zone.

### A 00:00 night shift appears on the wrong day

**Cause:** the shift type is missing **Starts the next day**, or the rota lists the
night under the day it starts rather than the day before.

**Fix:** tick **Starts the next day** on the type. Saved days keep their own
snapshot; clear and re-save those days if they were created with the old setting.

## Reminders

### "This browser cannot show reminders."

**Cause:** the browser lacks Service Worker, Push API or Notification API, or you are
in a private window that blocks them.

**Fix:** use a current Chrome, Edge, Firefox or Safari, and on iPhone add Shifty to
the Home Screen.

### "Blocked by the browser."

**Cause:** notification permission was denied for the site.

**Fix:** browser site settings → Notifications → Allow, then reload and turn
reminders on again. Shifty cannot re-prompt after a denial.

### The test notification does not arrive

Check in this order:

1. The panel says **On for this device** (not "Allow notifications once").
2. The OS notification settings allow the browser.
3. Focus modes / do-not-disturb are off.
4. The browser is online and can reach its push service.
5. The server logs show no `Shifty reminder failed:` warning.

**Fix:** turn reminders Off and On again to refresh the subscription.

### A reminder arrives twice

**Cause:** two server processes are running against the same PocketBase instance, or
the process restarted inside the five-minute due window.

**Fix:** run exactly one app process. A restart-induced duplicate is expected and
harmless.

### Reminders never arrive but the test does

**Cause:** the shift is less than the lead time away (the reminder instant has
already passed), it is an off day, or the server was down at that moment.

**Check:** the shift in Today and the lead time in Settings.

## Development and build

### `npm run dev` fails on Node 22 or older

**Cause:** the project requires Node 24+ (`engines`). It uses Node's native
TypeScript type stripping for tests.

**Fix:** use Node 24.

### `npm test` cannot find `lib/*.test.ts`

**Cause:** the glob is quoted for `node --test`; run it through `npm test`, not by
hand from another directory.

### The build fails with a session or PocketBase error

**Cause:** a page started reading runtime state during prerender.

**Fix:** pages that may read runtime data must export `const instant = false`, and
URL-only state must stay in client islands. Public pages must not touch the session
or PocketBase.

### Docker healthcheck reports unhealthy

**Cause:** the server is not listening on `PORT` (default 3000) or `/health` is not
reachable from inside the container.

**Check:**

```bash
docker exec shifty node -e "fetch('http://127.0.0.1:3000/health').then(r=>console.log(r.status))"
```

**Fix:** make sure `PORT` is not overridden to something the healthcheck does not
use (the check reads `process.env.PORT`), and that the process is running as the
non-root user with a writable `.next/cache`.

### The Collections import fails

**Cause:** importing into an instance that already has a collection with the same id
or name.

**Fix:** import into a fresh instance, or create the two collections by hand from
[Data model](data-model.md). Do not partially import and then create the rest: the
unique indexes are part of the schema.

## Still stuck

For a bug in the software, open an issue with:

- the Shifty version (`APP_VERSION` in the Settings footer),
- whether it is Docker or `npm start`,
- the exact message on screen,
- the relevant server log lines, with tokens and emails removed.

Do not paste a calendar feed URL or a session cookie. For security issues, use
[SECURITY.md](../SECURITY.md) instead of a public issue.
