# Shifty documentation

Shifty answers what shift you work on any date, from one repeating loop, and
publishes the same schedule as a single `.ics` feed.

This folder is the full documentation set. Start with the row that matches you.

| If you are…                      | Read                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| Trying Shifty for the first time | [User guide](user-guide.md)                                                                |
| Installing it on a server        | [Getting started](getting-started.md), then [Self-hosting](self-hosting.md)                |
| Configuring an instance          | [Configuration](configuration.md)                                                          |
| Understanding how it works       | [Architecture](architecture.md)                                                            |
| Changing the code                | [Reference](reference.md), [Data model](data-model.md), [Contributing](../CONTRIBUTING.md) |
| Subscribing a calendar           | [Calendar feed](calendar-feed.md)                                                          |
| Setting up notifications         | [Reminders](reminders.md)                                                                  |
| Fixing something                 | [Troubleshooting](troubleshooting.md)                                                      |
| Reviewing security               | [Security](../SECURITY.md)                                                                 |

## The documents

### For people who use Shifty

- **[User guide](user-guide.md)** — sign in, build a loop, read Today and Month,
  change a single day, subscribe a calendar, turn on reminders, delete everything.
  Written for someone who does not care how it is built.

### For people who install and run it

- **[Getting started](getting-started.md)** — prerequisites, PocketBase, the two
  collections, Google sign-in, and a first rota in about twenty minutes.
- **[Configuration](configuration.md)** — every environment variable, what reads it,
  and what happens when it is missing or wrong.
- **[Self-hosting](self-hosting.md)** — the Docker image, reverse proxy, TLS,
  backups, upgrades and the single-process rule.
- **[Troubleshooting](troubleshooting.md)** — symptom, cause, check, fix, prevention.

### For people who work on it

- **[Architecture](architecture.md)** — the system model: request flows, caching,
  auth, reminders, data, and the decisions behind them.
- **[Reference](reference.md)** — routes, server actions, library modules, types,
  error behaviour and the feed contract.
- **[Data model](data-model.md)** — both PocketBase collections, field by field,
  indexes and the import file in [`pocketbase/collections.json`](../pocketbase/collections.json).
- **[Calendar feed](calendar-feed.md)** — the `.ics` contract and client setup.
- **[Reminders](reminders.md)** — Web Push, VAPID storage, the timer, device rules.
- **[Contributing](../CONTRIBUTING.md)** — local setup, checks, style and PRs.
- **[Security](../SECURITY.md)** — auth model, secrets, token handling, limits and
  how to report a vulnerability.

## Status

Verified against the repository at **v0.6.0** on **9 December 2026**: source,
configuration, tests and the running PocketBase schema were inspected directly. Where
a statement depends on how _your_ instance is configured, it says so.

Known scope boundaries, stated once here and not repeated in every page:

- Shifty has no public HTTP API. Mutations are Next.js server actions, and the only
  unauthenticated data endpoint is `/calendar.ics`.
- There is no admin UI inside Shifty. PocketBase's own admin UI is the admin UI.
- There is no migration system. The collections are created by importing
  [`pocketbase/collections.json`](../pocketbase/collections.json) or by hand.
- Only Google sign-in is supported. There is no email/password account in Shifty.
