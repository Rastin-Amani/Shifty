# Changelog

Notable changes, grouped by release tag. Shifty is pre-1.0; small releases can
change behaviour.

## Unreleased

### Added

- A full documentation set in [`docs/`](docs/README.md): user guide, getting
  started, configuration, architecture, reference, data model, calendar feed,
  reminders, self-hosting and troubleshooting.
- [`pocketbase/collections.json`](pocketbase/collections.json), so a new instance
  imports both collections instead of rebuilding them by hand.
- CI on every push and pull request: typecheck, tests and a production build.
- `CONTRIBUTING.md`, `SECURITY.md` and the MIT license.

### Changed

- README rewritten around what the app does and how to run it.
- Package metadata points at the repository, homepage and issue tracker.

## 0.6.0 — 2026-12-07

### Added

- **Send test notification** in Settings, which subscribes the device first when
  needed and sends a real push.
- The loop editor gets its own page at `/settings/schedule`.

### Fixed

- Subscribing waits for an active service worker instead of throwing during the
  first registration.

## 0.5.1 — 2026-12-07

### Added

- A 120 px OAuth consent logo.

### Changed

- The privacy page discloses Google sign-in data use.

## 0.5.0 — 2026-12-07

### Added

- **Google sign-in.** OAuth code flow, a sealed 30-day session cookie, and one
  `user_id` namespace per account.
- The first-run wizard on `/start`: pattern, day one, timezone, reminders, feed.
- **Web Push reminders**, on by default 2 h 30 m ahead, sent by an in-process timer
  with per-device subscriptions and a VAPID pair stored beside the rotation.
- Public `/about`, `/privacy` and `/terms` pages. An anonymous visit to `/` is sent
  to `/about` so the app can be reviewed without a login.

### Changed

- Schedules, saved days and the per-account cache are scoped to the signed-in
  account.
- Server actions require a session.

## 0.4.0 — 2026-12-06

### Added

- A shift type can **start the next day**, for a 00:00 night listed under the day
  before.
- **Custom shift** in the day sheet: any name and times saved on one date.
- The editorial theme: warm-stone canvas, flat cards, one cyan accent, light and
  dark, local Inter / Inter Tight.
- A new brand mark and icon set.

### Changed

- Today leads with the answer and one floating shift card.
- Month puts the grid on a card and marks today with a wash.
- The bottom navigation is a floating pill bar.

## Earlier

- `v1-fastapi` — the first version, a FastAPI + Jinja2 + HTMX + Alpine app.
- `v0.3.0` — the first tagged Next.js release.
