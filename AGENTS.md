# Shifty: Agent Instructions

## Commands

```bash
npm install
npm run dev        # Next.js dev server (Turbopack) on http://localhost:3000
npm run build      # production build (Turbopack)
npm start          # serve the build
npm test           # node --test "lib/*.test.ts"
npm run typecheck  # tsc --noEmit
npm run format     # prettier, including Tailwind class order
```

## Stack

- **Framework**: Next.js 16 App Router, React 19, TypeScript, Turbopack for dev and build
- **UI**: shadcn/ui (Radix base, `radix-nova` preset) in `components/ui`, restyled through the
  editorial layer in `app/globals.css`; Tailwind CSS 4; local toast queue (Sonner was removed)
- **Data**: PocketBase, server-side only
- **Rendering**: Cache Components (`cacheComponents`) and Partial Prefetching
  (`partialPrefetching`) in `next.config.ts`
- **Tests**: `node:test` with Node's native TypeScript type stripping (no Jest, no Vitest)

## Architecture

- `docs/` holds the documentation set: user guide, getting started, configuration,
  architecture, reference, data model, calendar feed, reminders, self-hosting and
  troubleshooting; `README.md` is the front door. The docs are verified against the
  code, so a behaviour change updates the matching page.
- `app/` owns routing. Pages are server components; `app/layout.tsx` owns the shell.
- `app/actions.ts` owns every mutation as a server action. It validates at the trust boundary and
  returns `{ error }` instead of throwing on bad input.
- `app/calendar.ics/route.ts` serves the feed (Node runtime; it uses `node:crypto`). The token
  finds its owner's rotation, and calendar apps never need a session.
- `lib/schedule.ts` is the pure resolver: shift types, loop + anchor, overrides, month grid, stats,
  validation and presets. No I/O, no framework imports. A shift type's `nextDay` flag starts its
  block on the day after its loop label, so a 00:00 night listed on the 3rd runs on the 4th; a
  saved day that still matches its type keeps the flag. A day whose saved times differ from its
  type opens in the day sheet's custom editor instead of a type; that editor uses a native
  `<input type="time">` so Today still ships no Radix.
- `lib/dates.ts` is the calendar seam: all day arithmetic at UTC midnight, instants resolved with
  `Intl` and a two-pass zone offset. Do not introduce a date library for this.
- `lib/view.ts` turns a rotation into page data (hero, cells, day panel, month).
- `lib/store.ts` owns every PocketBase call. `lib/ics.ts` builds the feed from the resolver.
- Accounts: Google is the only sign-in, done in `app/auth/google` (code flow + userinfo; no
  PocketBase auth collection and no client SDK). `lib/session.ts` seals a 30-day `httpOnly`
  cookie with `AUTH_SECRET`; `lib/auth.ts` exposes `requireUser()` and the optional
  `ALLOWED_EMAILS` guest list. Google's stable `sub` is the `user_id` on every row, and the cookie
  is the only account record. `lib/store.ts` takes that id on every call; `'use cache'` keys on
  it, so entries are per account under the one `shifty` tag. No session → `/login`; a session with
  no rotation → `/start`, the first-run wizard. When `ALLOWED_EMAILS` is set, the first account
  also claims the v1 rows stored at `user_id='local'`.
- Reminders: `lib/notifications.ts` is the pure rule (defaults — on, 150 minutes — and when one is
  due); `lib/push.ts` owns VAPID + `web-push` and the one-minute timer that `instrumentation.ts`
  starts. The VAPID pair and the per-device subscriptions live in the `schedule.notifications` JSON
  field, so there is no push key in `.env` and no cron: one server process is the sender. The
  timer also runs under `next dev`; do not run dev and production against the same PocketBase, or
  a reminder can arrive twice. `public/sw.js` only shows the push and opens `/`. Permission is
  granted per device in Settings (`components/NotificationSettings.tsx`); the island subscribes on
  load when the browser already allows it.
- `lib/data.ts` is the one cached read: `loadScheduleCached(userId)` holds the rotation + feed
  token, and `loadShifty(userId)` builds on it for the rotation, overrides, `now` and `today`
  behind `'use cache'`, `cacheTag('shifty')` and
  `cacheLife({ stale: 30, revalidate: 30, expire: 300 })`. Settings, Setup, `/start` and the feed
  read the cached schedule too, so a warm visit calls PocketBase zero times. `lib/types.ts` holds
  `ShiftyData` so client islands can import the type without pulling the server module.
- `app/month/page.tsx` is its own screen; Today and Month open the shared `DaySheet` through
  `?date=YYYY-MM-DD`, so the open day is shareable and the back button closes it.
- `components/ui/` holds the shadcn primitives. `Button`, `Input`, `Label`,
  `AlertDialog`, `Select`, `ToggleGroup` and the date picker (`Popover` + `Calendar` on
  `react-day-picker`) are used; `Dialog` and `Sonner` were removed (the sheet is a native
  `<dialog>`, toasts are local), so do not reinstall them.
  Their default classes are replaced with the layer in `app/globals.css`, so the look lives in
  `app/globals.css`, not in the primitives.
- `components/` holds the app islands: `AppShell` (top bar, bottom nav), `DaySheet` (a dialog
  dressed as a drag-to-dismiss bottom sheet),
  `DaySheetQuery` (`?date` for Today), `MonthScreen` + `MonthFromQuery` (`?m`/`?date` for Month),
  `RotationForm` (Setup and `/settings/schedule`), `Onboarding` (`/start`), `DateField` (the shared shadcn date
  picker), `AccountCard`, `Theme`, `FeedCard`, `Confirm`, `Countdown`, `QueryToasts`,
  `Toaster` (a module queue behind `toast()`, ~1 KB, no toast library). `Calendar` renders the grid
  on the server. Everything else renders on the server.
- `lib/*.test.ts` covers the resolver, the feed and the session seal. Tests never touch the network.

## Rendering and caching

- Today (`/`) and Month (`/month`) render per account, so they read the session cookie and are
  dynamic. `loadShifty(userId)` still caches the rotation + overrides per account, and URL-only
  state (`?date`, `?m`, query-flag toasts) is read in client islands under `<Suspense>`. Those
  pages must not read `searchParams`.
- Settings, Setup, Login, `/start` and `/settings/schedule` stay dynamic: they read the session
  cookie; Settings and Setup also call `io()` and read `searchParams`. Today and Month call `io()`
  too now that they are per account, so no page prerenders against PocketBase.
- Routes that may read runtime data declare `export const instant = false`; that is Next's
  supported way to let them block instead of failing the instant-shell check. Keep it.
- `proxy.ts` redirects an anonymous visitor at `/` to `/about`. Google's OAuth review must be able
  to read what the app is without a login, and production turns a streamed `redirect()` into a
  200 shell with a client-side hop that a crawler never follows. A request with any
  `shifty_session` cookie passes through; the page itself rejects an invalid one.
- Every action calls `updateTag('shifty')` before `revalidatePath(...)`, so a save shows on the
  next read instead of waiting out `cacheLife`.
- Reads go through `loadScheduleCached()`: Settings, Setup, the feed and `loadShifty()` share one
  PocketBase read per window. A cold feed costs two calls; a warm one costs none.
- `setDayOverride` / `clearDayOverride` fetch the rotation and the existing override row in
  parallel and hand the row to `setOverride` / `clearOverride`, so a save is one write, not a
  read-then-write in series. `saveSchedule` takes the cached record, so a settings save is one
  PATCH.
- Never call `Date.now()` while rendering a client component; it breaks prerendering. Pass the
  cached `now` (as `Countdown` does) and re-read the clock in an effect.
- `?date` and `?m` change through `QueryLink` / `replaceQuery` (`components/QueryLink.tsx`), which
  use native history: the open page already holds the data, so the sheet or month swaps without a
  server round trip. Keep the real anchor and let modifier clicks through to the browser.
- Date math goes through the memoised `Intl.DateTimeFormat` instances in `lib/dates.ts`, never a
  fresh formatter inside a loop; one month grid asks date code ~150 times. `MonthScreen` memoises
  `monthView` and `MonthCalendar` is memoised, so opening a sheet does not repaint the grid.
- Keep Today and Month free of UI libraries: `cn` is a plain join (`lib/utils.ts`), `Button` uses
  the local `components/ui/slot.tsx`, the sheet is a native `<dialog>`, toasts are local. That
  keeps Radix, `tailwind-merge`, `class-variance-authority` and Sonner off those routes; they only
  ship to Settings with the date picker and selects.
- `allowedDevOrigins` lets a proxied or LAN dev origin load `/_next/*`; it only affects dev.

## Frontend contract

- Server components by default. Add `"use client"` only where state, an event handler, or a Radix
  primitive needs it.
- Mutations go through server actions; after one completes call `router.refresh()` when the page
  must show fresh server data.
- Feedback uses `toast(message, tone)` from `components/Toaster.tsx`. Settings and Setup fire
  `<ToastOnMount>` from server-read `searchParams`; Today is static, so `QueryToasts` reads
  `?welcome=1` in the browser.
- Use the shadcn components, not raw primitives: `Button`, `Input`, `Label`, `AlertDialog`,
  `Select`, `ToggleGroup`. The day sheet is a native `<dialog showModal>` (focus trap, Escape and
  the backdrop for free), so there is no `Dialog` primitive to add back; toasts go through
  `toast()` from `components/Toaster.tsx`.
- Dates use the shadcn Date Picker: `Popover` + `Calendar` (`react-day-picker`) in
  `components/ui`, with a plain `YYYY-MM-DD` string in state; convert through local parts, never
  `toISOString`, or the day slides across UTC. Times are two shadcn `Select`s (hour and minute),
  so the phone draws the same control as every other field. Month arrows use `.calendar-nav`, and
  the popover is capped to Radix's available height so a short phone scrolls the grid, not clips it.
- Mobile: form controls keep `min-width: 0` (their intrinsic width otherwise blows out a grid
  track) and go to 16px font below 600px, because iOS zooms the page under that. The paired
  Starts/Ends times stack below `sm`; side by side they read as one control. Grid and flex
  children that hold text or controls get `min-w-0`.
- The bottom nav is the only fixed layer; it is a floating pill bar, content gets `pb-28`, and
  the nav pads itself with `env(safe-area-inset-bottom)`. The Save button sits in the form flow,
  not in a sticky bar: a sticky bar covers the fields it scrolls over. `devIndicators` is off
  because the Next badge sat on top of the Today tab.
- Styling: Tailwind utilities plus the small component layer in `app/globals.css` (`.display`,
  `.figures`, `.eyebrow`, `.label`, `.hl`, `.wordmark`, `.btn`, `.btn-primary`, `.btn-quiet`,
  `.btn-danger`, `.btn-icon`, `.field`, `.field-sm`, `.chip`, `.sheet`, `.sheet-flat`,
  `.sheet-float`, `.sheet-pop`, `.nav-shell`, `.nav-bar`, `.nav-link`, `.sheet-panel`, `.scrim`).
  Map shadcn tokens onto the palette in the `@theme inline` block; never give a primitive its own
  colours in `className`.
- Elevation: no `shadow-*` utilities in components. `.sheet` gets a soft card shadow, `.sheet-pop`
  covers menus and dialogs, and `.sheet-float` is the one deep floating shadow per page (the Today
  hero, the day sheet).
- Themes `light` (warm stone) and `dark` (black wall) are CSS variables in `app/globals.css`,
  switched by `document.documentElement.dataset.theme`. Never use `dark:` variants for shift
  colours; they come from `SHIFT_COLORS` as an inline small bar.
- Fonts are local (`app/fonts`, `app/fonts.ts`): Inter Tight for `.display` (weight 400, tight
  negative tracking), Inter for body, controls and `.figures` (times, dates, totals). Keep the
  two-family limit.
- Theme clicks are handled by the tiny script in `app/layout.tsx` through `data-theme-set` and
  `data-theme-toggle`, before React hydrates; it syncs `aria-pressed`, `aria-checked` and
  `data-state`. Add those data attributes instead of an `onClick`;
  `localStorage["shifty-theme"]` holds `light`, `dark` or `system`; a one-time reset on first load
  drops the value the old build stored, so an existing device starts on system.
- `components.json` pins `style: radix-nova`, `baseColor: neutral` and the `@/components/ui`
  alias. Add primitives with `npx shadcn@latest add <name>`, then strip their palette classes in
  favour of the layer above.
- Every meaningful async interaction needs loading, error, and empty states.
- `DaySheet` follows the finger: a touch drag starts on its grab bar (elsewhere the sheet
  scrolls), a mouse can drag anywhere at scroll top, and a throw past 110px or 0.55px/ms closes it
  through `?date` → `closeHref`. Backdrop tap and Escape still close.

## Database

PocketBase, reached only through `lib/store.ts` with a cached superuser token (`POCKETBASE_URL`,
`POCKETBASE_IDENTITY`, `POCKETBASE_PASSWORD` in `.env`). Collections are locked to superusers, so
the public API returns 403; never loosen their rules to make a query work.

- `schedule`: one record per user — `user_id` (unique), `anchor_date`, `timezone`, `types` and
  `cycle` (JSON), `ics_token`, `notifications` (JSON: reminder flag + lead minutes, the VAPID pair
  and one entry per subscribed device), `updated_at`.
- `day_override`: one record per date — `user_id` + `date` (unique together), `kind`, `label`,
  `start`, `end_time`.

`user_id` is `"local"` in v1 but exists on every row so auth needs no schema change. Tests never
touch the network; `lib/store.ts` is the only module allowed to call PocketBase.

Cloudflare fronts the instance and blocks unknown bots (403, error 1010), so `lib/store.ts` sends
`User-Agent: Shifty/<version>`. Keep that header.

## Deployment

- Production runs on Dokploy at `dock.rastin.cloud`, project _Shifty_ → environment
  _production_: the _App_ service builds `Rastin-Amani/Shifty` branch `main` with the root
  `Dockerfile` (standalone image, port 3000, `/health` healthcheck), and the _Database_ compose
  runs PocketBase (`adrianmusante/pocketbase`, port 8090, `pocketbase-data` volume). The app is
  at `https://shifty.rastin.cloud`; PocketBase is at `https://dbshifty.rastin.cloud`.
- App env carries `POCKETBASE_URL`, `POCKETBASE_IDENTITY`, `POCKETBASE_PASSWORD`, `APP_VERSION`,
  `ENV=production`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET` and, when the
  instance is closed, `ALLOWED_EMAILS`. `APP_URL` should be `https://shifty.rastin.cloud` so the
  OAuth redirect and the feed links match it. The Google client is a Web application whose
  authorized redirect URI is `<APP_URL>/auth/google/callback` (plus the localhost one for dev).
  Nothing needs a build arg any more: every page that touches PocketBase is dynamic. The compose env holds
  `ADMIN_EMAIL`/`ADMIN_PASSWORD`. Change either in the Dokploy UI (environment + build time
  arguments) and redeploy; saved env only reaches a new container.
- The App deploys on **tag** (`v*`), so a shipped change needs a commit push and a tag; a manual
  deploy in Dokploy also works. The PocketBase compose has no git source and only changes on a
  manual compose deploy.

## Notes

- `devIndicators: false` hides the idle badge only: compile and runtime errors still open the
  Next.js dev overlay and pin an "N Issues" button over the bottom nav. The error it once counted
  came from a phone browser injecting `window.ethereum` at the start of the document, not from
  Shifty; a fresh production build has no overlay at all, so check that before chasing the code.
- The app is private, but three pages are public and indexable: `/about` (the marketing page),
  `/privacy` and `/terms`, listed in `app/sitemap.ts`. `app/robots.ts` allows those three and
  disallows the rest; `next.config.ts` puts `X-Robots-Tag: noindex` on `/`, `/month`, `/settings`,
  `/setup`, `/calendar.ics` and `/health` instead of on `/:path*`; the layout keeps
  `robots: noindex` as the default and each public page overrides it with `index: true`. Keep those
  four in step, and keep `/settings`, `/setup`, `/login` and the feed out of the sitemap: Settings
  prints the feed token into its HTML. `components/MarketingShell.tsx` is the chrome for the public
  pages (no bottom nav); `components/AppShell.tsx` steps aside for them.
- Brand assets live in `brand/` (`BRAND.md`): the mark, lockups, palette and icon set. The app
  copies are `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`, `app/manifest.ts` and
  `public/icons/`; the top bar and Setup lockup is `components/Logo.tsx` (the S path in
  `currentColor` plus `.wordmark`, sized in em). Change `brand/` first, then the copies.
- Chrome on Android stamps `__gcruniqueid` on every form control before React hydrates, which
  would report a hydration mismatch (and pin a dev-tools issue badge over the bottom nav). The
  small script in `app/layout.tsx` strips that attribute; keep it.
- `POCKETBASE_*` must never be prefixed with `NEXT_PUBLIC_`; they are server-only.
- The feed token is compared with `timingSafeEqual`, and a missing or wrong token is a 404.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
