# Calendar feed

Shifty publishes one read-only `.ics` feed per account. It is the bridge between the
app and the calendar you already use: subscribe once, and every shift — including
saved days — appears without another export.

## The URL

```
https://your-instance/calendar.ics?token=<feed token>
```

You will find it in **Settings → Calendar link → Feed URL**, with a **Copy link**
button and a `webcal://` variant underneath.

- The token is 32 random base64url characters. It is the whole credential.
- Anyone with the URL can read your shift times. Treat it like a password; do not
  paste it into a public note.
- No Google sign-in is needed for calendar apps. The feed works while you are signed
  out and on any device.
- A missing, malformed or replaced token returns **404**. A PocketBase outage
  returns **503** with a plain-text reason.

## Subscribing

### Apple Calendar (iPhone, iPad, Mac)

1. In Settings, tap the `webcal://` link under the feed field — iOS offers to
   subscribe.
2. Or: Settings app → Calendar → Accounts → Add Account → Other → Add Subscribed
   Calendar → paste the Feed URL.

Apple shows a **Shifty** calendar. Event titles are `<shift name> shift`.

### Google Calendar

1. Open Google Calendar on the web.
2. **Other calendars → + → From URL**.
3. Paste the Feed URL and click **Add calendar**.

Google refreshes external calendars on its own schedule. A change made in Shifty can
take from minutes to several hours to appear there, depending on Google.

### Outlook

1. **Add calendar → Subscribe from web**.
2. Paste the Feed URL, name the calendar, save.

### Any other client

Any client that accepts a remote ICS URL or file works. The response is standard
`text/calendar; charset=utf-8`.

## What the feed contains

- Every shift in the window, one `VEVENT` each.
- Nothing for off days.
- `SUMMARY: <label> shift`, for example `Morning shift`.
- Real start and end instants in UTC, so the client shows them in the device's zone.
- A stable `UID` based on the shift's start date, so a refresh updates events
  instead of duplicating them.
- `STATUS:CONFIRMED` and `TRANSP:OPAQUE`.
- No alarms, no attendees, no `VTIMEZONE`, no write access.

### Window

The default window is **today − 31 days … today + 365 days**, calculated in the
rotation's timezone at request time. It slides forward as time passes, so a
subscriber always has the past month and the coming year.

### Freshness

- The feed is rebuilt from the resolver on every request; nothing is stored.
- The server sends `Cache-Control: private, max-age=900`, and the rotation itself is
  cached for up to 30 seconds. A refresh can therefore return a copy up to about 15
  minutes old.
- After that, how quickly a shift appears is up to the calendar app's refresh
  interval. If a change must show immediately, remove and re-add the subscription.

## Download instead of subscribe

Add `&download=1` to the Feed URL (or press **Download .ics** in Settings) to get
`shifty.ics` as a file. Importing the file copies the events once; it does not stay
up to date. Use it for a one-off print or import, not as your main setup.

## Replacing the link

**Settings → Calendar link → Replace the link** generates a new token immediately.

- Every existing subscription stops receiving updates and eventually shows stale
  events (or a fetch error).
- To keep a calendar working, remove the old subscription and add the new URL.
- Rotation cannot be undone. Use it when the link has leaked or been shared by
  mistake.

The confirmation dialog spells this out before the change.

## Privacy

The feed deliberately exposes no account information: no name, no email, no Google
id, only shift labels and times. The token row is the only link to the owner.

Because the token is a bearer credential, avoid:

- pasting it into public issue reports or screenshots,
- sharing the URL in a group chat you would not trust with your calendar,
- indexing it — the route is marked `X-Robots-Tag: noindex`.

If it leaks, replace it.

## Troubleshooting

| Symptom                          | Likely cause                                            | What to check                                                                         |
| -------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 404                              | Token missing, mistyped or replaced                     | Copy the Feed URL again from Settings                                                 |
| 503                              | PocketBase unreachable or misconfigured                 | The instance's logs; `/health` still returns 200 because it does not touch PocketBase |
| Calendar shows old events        | Client has not refreshed                                | Wait, or remove and re-add the subscription                                           |
| Events are duplicated            | The calendar was imported as a file and also subscribed | Delete one of the two calendars                                                       |
| Shift times are shifted by hours | The rotation timezone is wrong                          | Settings → Edit schedule → timezone                                                   |
| Night shift on the wrong date    | The type is missing **Starts the next day**             | Edit the type; saved days keep their own snapshot                                     |
| Link points at `localhost`       | `APP_URL` is unset behind a proxy                       | Set `APP_URL` to the public origin and reload                                         |

## Contract for implementers

```http
GET /calendar.ics?token=<32 base64url chars>[&download=1]
```

| Response | Body                                                              |
| -------- | ----------------------------------------------------------------- |
| 200      | `BEGIN:VCALENDAR … END:VCALENDAR`, `text/calendar; charset=utf-8` |
| 404      | `Not found`                                                       |
| 503      | The storage error message, `text/plain`                           |

Headers of interest: `Cache-Control: private, max-age=900`,
`Content-Disposition: attachment; filename="shifty.ics"` with `download=1`.

Token comparison is length-checked and constant-time (`timingSafeEqual`). The
builder is `lib/ics.ts`; its exact line format is documented in
[Reference](reference.md#feed-contract).
