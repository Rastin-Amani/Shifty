# Data model

Shifty stores everything in two PocketBase collections. Both are ordinary base
collections, not auth collections, and both are locked to superusers (`listRule`,
`viewRule`, `createRule`, `updateRule`, `deleteRule` are all `null`).

The import-ready export is [`pocketbase/collections.json`](../pocketbase/collections.json).
It was generated from the production schema and can be loaded through the PocketBase
admin UI under **Settings → Import collections** on a fresh instance.

## `schedule` — one record per account

| Field           | Type          | Required | Limit | Notes                                               |
| --------------- | ------------- | -------- | ----- | --------------------------------------------------- |
| `id`            | text (system) | yes      | 15    | PocketBase id                                       |
| `user_id`       | text          | yes      | 64    | Google `sub`; **unique**                            |
| `anchor_date`   | text          | yes      | 10    | `YYYY-MM-DD`, Day 1 of the loop                     |
| `timezone`      | text          | yes      | 64    | IANA zone, e.g. `Europe/Berlin`                     |
| `types`         | json          | yes      | —     | Array of shift types                                |
| `cycle`         | json          | yes      | —     | One entry per loop day                              |
| `ics_token`     | text          | yes      | 128   | Feed token, 32 base64url characters                 |
| `updated_at`    | text          | yes      | 40    | ISO timestamp written by the app                    |
| `notifications` | json          | no       | —     | Reminder settings, VAPID pair, device subscriptions |

Index:

```sql
CREATE UNIQUE INDEX `idx_schedule_user` ON `schedule` (`user_id`)
```

### `types`

```json
[
    { "name": "Morning", "start": "08:00", "end": "16:00" },
    { "name": "Mid", "start": "16:00", "end": "00:00" },
    { "name": "Night", "start": "00:00", "end": "08:00", "nextDay": true }
]
```

- `name`: 1–24 characters, whitespace collapsed.
- `start`, `end`: `HH:MM`, 24-hour. `end <= start` means the shift crosses midnight.
- `nextDay`: optional `true`; the block starts on the day after its loop label.
- At most **6** types (the number of shift colours).

### `cycle`

```json
[0, 1, 2, null, null]
```

One entry per loop day, an index into `types` or `null` for a day off. Empty array
(`[]`) means dates-only mode. At most **60** entries.

### `notifications`

```json
{
    "enabled": true,
    "lead": 150,
    "subs": [
        {
            "endpoint": "https://fcm.googleapis.com/fcm/send/…",
            "p256dh": "…",
            "auth": "…"
        }
    ],
    "vapid": { "public": "…", "private": "…" }
}
```

| Key       | Meaning                                                         |
| --------- | --------------------------------------------------------------- |
| `enabled` | Master switch; default true                                     |
| `lead`    | Minutes before the shift; clamped to 5–720                      |
| `subs`    | One entry per subscribed browser/device                         |
| `vapid`   | Created on first use; kept so existing subscriptions stay valid |

Stored JSON is untrusted: `normalizeNotifications()` drops malformed device entries
and clamps the lead on every read.

## `day_override` — one record per account and date

| Field      | Type          | Required | Limit | Notes                                  |
| ---------- | ------------- | -------- | ----- | -------------------------------------- |
| `id`       | text (system) | yes      | 15    | PocketBase id                          |
| `user_id`  | text          | yes      | 64    | Same Google `sub` as the schedule      |
| `date`     | text          | yes      | 10    | `YYYY-MM-DD`                           |
| `kind`     | text          | yes      | 10    | `off` or `shift`                       |
| `label`    | text          | no       | 64    | Shift name snapshot                    |
| `start`    | text          | no       | 5     | `HH:MM`                                |
| `end_time` | text          | no       | 5     | `HH:MM` (the field is not named `end`) |

Index:

```sql
CREATE UNIQUE INDEX `idx_day_override_user_date` ON `day_override` (`user_id`, `date`)
```

There is no foreign key. A record is associated with a schedule by `user_id` alone,
which is why deleting a rota deletes both collections' rows explicitly.

### `kind = off`

```json
{
    "user_id": "1234567890",
    "date": "2026-12-12",
    "kind": "off",
    "label": "",
    "start": "",
    "end_time": ""
}
```

### `kind = shift`

```json
{
    "user_id": "1234567890",
    "date": "2026-12-12",
    "kind": "shift",
    "label": "Cover",
    "start": "14:00",
    "end_time": "22:00"
}
```

A saved day is a snapshot. Editing the type it came from does not rewrite it.
`lib/schedule.ts` only re-applies `nextDay` when the saved label and times still
match a type exactly.

## Relationships

```text
Google account (sub) ──1──> schedule.user_id
Google account (sub) ──0..n──> day_override.user_id + date
schedule.ics_token ──> /calendar.ics?token=…
```

There is no `users` collection for Shifty accounts. The `users` and `_superusers`
collections PocketBase ships with are not used for app accounts; the superuser is
only the server's service credential.

## Creating the collections

### Option A — import (recommended)

1. Open the PocketBase admin UI.
2. **Settings → Import collections**.
3. Load `pocketbase/collections.json` and import.

The file contains exactly the two collections above, including the unique indexes
and the closed rules.

### Option B — by hand

Create a base collection named `schedule` with the nine fields in the table, then a
base collection named `day_override` with the seven fields. Set every API rule to
empty (superuser only). Add the two unique indexes shown above.

Notes for manual creation:

- `types`, `cycle` and `notifications` are **JSON** fields. Do not make them text.
- `anchor_date`, `date`, `start` and `end_time` are **text**, not date fields. The
  resolver expects the `YYYY-MM-DD` / `HH:MM` strings and must not receive a
  PocketBase datetime such as `2026-12-09 00:00:00.000Z`.
- `end_time` is deliberately not called `end`; keep the name.
- A single-line text field has a maximum length; the limits above match the app's
  validation.

## Writes and deletes

| Action                   | Writes                                                      |
| ------------------------ | ----------------------------------------------------------- |
| First save / onboarding  | POST `schedule` (creates `ics_token`)                       |
| Save the loop            | PATCH `schedule` (same token)                               |
| Change reminders         | PATCH `schedule.notifications` only                         |
| Replace the feed link    | PATCH `schedule.ics_token`                                  |
| Change one day           | POST or PATCH one `day_override`                            |
| Return a day to the loop | DELETE one `day_override`                                   |
| Delete the rota          | DELETE every `schedule` and `day_override` row for the user |

`saveSchedule` accepts the cached record, so a settings save is one PATCH rather than
a read followed by a write.

## Retention and backups

Shifty keeps no history. The current rotation and saved days are the whole state;
deleting the rota deletes it permanently.

Back up PocketBase's data directory (or use PocketBase's backup feature) on a
schedule you are comfortable with. A backup contains the Google subject ids, names
are not stored in PocketBase — the cookie carries the display name — and the device
push subscriptions. Treat it as personal data. See [Self-hosting](self-hosting.md).

## Growth

- `schedule`: one row per account.
- `day_override`: one row per changed day; a heavy user who changes a day a week
  creates roughly 50 rows a year.
- Reads for the screens fetch overrides for ±1100 days around today, which is a few
  hundred rows at most.

The reminder timer reads all schedules every 60 seconds (`perPage=500` paging). At
thousands of accounts this becomes the first thing to optimise — for example by
storing `next_reminder_at` on the record instead of scanning every rotation.
