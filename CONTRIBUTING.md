# Contributing

Thanks for looking. Shifty is a small, opinionated app; the best contributions are
bug fixes, accessibility fixes and small, well-argued improvements that keep it that
way.

## Before you start

- Read [Architecture](docs/architecture.md) and [Reference](docs/reference.md).
- For anything larger than a fix, open an issue first so the design can be agreed
  before code exists.
- Do not add a dependency for something the standard library or a native browser
  feature already does. The project deliberately has no date library, no toast
  library, no form library and no state library.

## Local setup

```bash
git clone https://github.com/Rastin-Amani/Shifty.git
cd Shifty
npm install
cp .env.example .env
```

You need Node 24+ and a PocketBase instance. Follow
[Getting started](docs/getting-started.md) — it covers the two collections, the
Google client and the development fallback (`ALLOW_DEV_LOGIN=1`).

```bash
npm run dev
```

## Checks before a pull request

```bash
npm run typecheck
npm test
npm run format
npm run build
```

- `npm test` uses Node's built-in test runner and type stripping. Tests must not
  touch the network.
- `npm run format` runs Prettier with the Tailwind class-order plugin. Run it; the
  repository is formatted with it.
- A production build must pass without PocketBase credentials. If your change makes
  a page read runtime data during prerender, mark it `instant = false` or move the
  read into a client island.

## What to keep true

These are invariants, not preferences:

1. **PocketBase collections stay superuser-only.** Never add a public rule to make a
   query work. All access goes through `lib/store.ts`.
2. **`lib/schedule.ts` stays pure.** No I/O, no framework imports. Today, Month, the
   stats and the feed all call it; a second implementation will drift.
3. **Dates go through `lib/dates.ts`.** UTC for day arithmetic, `Intl` for zone
   instants. Do not add `date-fns`, `dayjs`, `luxon` or `moment`.
4. **Mutations are server actions** that validate and return `{ error }`, not throw
   for bad input.
5. **`updateTag('shifty')` runs before `revalidatePath(...)`** in every action.
6. **No `Date.now()` during client render.** Pass the cached `now`, re-read the clock
   in an effect.
7. **Today and Month ship no UI libraries.** `cn` is a plain join, the sheet is a
   native `<dialog>`, toasts are local. Do not reinstall Sonner or Dialog.
8. **The theme lives in `app/globals.css`.** No `dark:` variants for shift colours
   and no `shadow-*` utilities in components.
9. **The feed stays read-only and token-only.** No session, no writes, no
   information beyond shift labels and times.
10. **One process per PocketBase instance.** Do not add clustering assumptions to
    the reminder timer without replacing the in-memory dedupe.

## Style

- TypeScript, strict, no `any` unless it is genuinely the boundary type.
- Server components by default; `"use client"` only for state, events or Radix.
- Server actions for mutations; `router.refresh()` when the page must show fresh
  data.
- Comments explain _why_, not _what_. The existing code is the reference.
- UI copy is plain English, en-GB, and says what happened and what to do next.
- Use the existing shadcn primitives in `components/ui`, restyled through the layer
  in `app/globals.css`. Do not add palette classes to a primitive.

## Tests

Add a test when you change behaviour in:

- the resolver (`lib/schedule.ts`) — prefers a case in `lib/schedule.test.ts`,
- the view models (`lib/view.ts`),
- the feed (`lib/ics.ts`),
- the reminder rule (`lib/notifications.ts`),
- the session seal (`lib/session.ts`).

A test is one `node:test` case with plain assertions; there are no fixtures or
mocks. If a change is UI-only, a manual check in light and dark on a narrow viewport
is the expected evidence.

## Docs

A behaviour change updates the relevant page in `docs/`. The documentation is
verified against the code, so an out-of-date page is a bug:

- routes, actions or types → `docs/reference.md`
- schema or storage → `docs/data-model.md`
- environment variables → `docs/configuration.md`
- install and deploy → `docs/getting-started.md`, `docs/self-hosting.md`
- screen changes → `docs/user-guide.md`
- feed or push behaviour → `docs/calendar-feed.md`, `docs/reminders.md`

## Brand assets

If you touch the logo or icons, change `brand/` first, then copy the three files in
`app/` and the PNGs in `public/icons/`. Keep the path in `components/Logo.tsx` in
step. See `brand/BRAND.md`.

## Commits and pull requests

Commit messages follow Conventional Commits, matching the history:

```text
feat(reminders): send a test notification from settings
fix(push): wait for an active worker before subscribing
docs: describe the schedule page and the test notification
chore(release): v0.6.0
```

A pull request should say:

- what changed and why,
- what you ran (`typecheck`, `test`, `build`, manual check),
- anything a reviewer should look at first,
- screenshots for a visible change, in light and dark.

Keep a pull request to one concern. A refactor plus a feature is two pull requests.

## Reporting bugs and security issues

- Bugs: open an issue with reproduction steps and the version from the Settings
  footer.
- Security: **do not open a public issue.** Follow [SECURITY.md](SECURITY.md).

## License

By contributing you agree that your contribution is licensed under the MIT license
in [LICENSE](LICENSE).
