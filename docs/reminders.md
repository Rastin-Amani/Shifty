# Reminders

Shifty can send a browser notification before each shift. It is **on by default, 2 h
30 m ahead**, and it is configured per device.

Reminders are Web Push: the same mechanism a chat app uses. There is no email, no
SMS and no third-party notification service to sign up for.

## Turning them on

1. Open **Settings → Notifications**.
2. Set **Shift reminders** to On.
3. Accept the browser's permission prompt.
4. Choose **Remind me** — anything from 30 minutes to 12 hours before.
5. Press **Send test notification** and confirm it arrives.

The switch reads **On for this device, 2 h 30 m before each shift.** only when all
three are true: the master setting is on, this browser has permission, and this
browser has a push subscription. Anything else is explained in the panel:

| Panel text                                   | Meaning                                                           |
| -------------------------------------------- | ----------------------------------------------------------------- |
| Off.                                         | The master switch is off                                          |
| On. Allow notifications once on this device. | Permission has not been granted here                              |
| Blocked by the browser.                      | Permission was denied; re-allow it in the browser's site settings |
| On for this device, …                        | Working                                                           |
| This browser cannot show reminders.          | No Service Worker, Push API or Notification API                   |

## Per-device reality

- A subscription belongs to the browser, not the account. A phone and a laptop each
  need their own **On** and their own permission.
- Turning the master switch off stops every device for that account.
- Clearing site data, reinstalling the browser or resetting the phone drops the
  subscription. Turn reminders on again on that device.
- Dead subscriptions are removed automatically when the push service reports them
  gone.

## iPhone and iPad

Safari delivers Web Push only to a **Home Screen web app**, not to a tab.

1. Open Shifty in Safari.
2. **Share → Add to Home Screen**.
3. Open Shifty from the Home Screen icon.
4. Settings → Notifications → On, then allow notifications.

On iOS 16.4 and newer this works. In a Safari tab, Shifty says that the browser
cannot show reminders — that is expected, not a bug.

Android (Chrome, Firefox, Samsung Internet) and desktop Chromium browsers work from
a normal tab. The app is installable as a PWA on both.

## What the notification says

```
Morning shift
Starts at 08:00, 2 h 30 m from now.
```

The title is `<shift name> shift`; the body uses the lead time you chose. Tapping it
opens (or focuses) the app.

A test notification is titled **Shifty** and says _"Test notification. Shift
reminders will arrive like this."_

## How it works

There is no cron and no key in `.env`.

1. On first use, the server generates a VAPID key pair and stores it in
   `schedule.notifications.vapid`, beside the subscriptions. The browser uses the
   public key to subscribe.
2. `instrumentation.ts` starts a timer when the server boots (not during a build).
3. Every 60 seconds the timer:
    - loads every rotation with reminders enabled and at least one subscription,
    - loads today's saved days for each,
    - asks `reminderDue()` whether a shift's reminder instant has just passed,
    - sends one Web Push message to each device.
4. `public/sw.js` — the only service worker — shows the notification and opens (or
   focuses) the app on click.

The due window is five minutes wide, wider than the one-minute tick, so a slow or
delayed tick still fires. The timer remembers what it sent in memory to avoid
repeating it.

## Rules and limits

- **One server process per PocketBase instance.** Two processes would each run a
  timer and could send a reminder twice. Do not scale the app horizontally.
- **A restart can repeat one reminder.** Dedupe is in memory; if the process
  restarts inside the five-minute window, the same reminder can be sent again.
- **The server must be running.** A stopped container sends nothing; reminders are
  not queued by an external service.
- **Reminders follow resolved days**, including saved days. An off day produces
  nothing; a custom shift produces a reminder with its own label and time.
- **A lead time under five minutes is never used.** The UI offers 30 minutes as the
  smallest option; the stored value is clamped to 5–720.
- **The notification is a hint, not an alarm.** Browser notifications are subject to
  the operating system's focus modes, do-not-disturb and battery rules.
- **No email or SMS.** If you need those, Shifty does not provide them.

If your browser sits behind a corporate proxy that blocks push endpoints, or the
device has no network at the reminder time, the push is dropped by the push service
after its one-hour TTL.

## Troubleshooting

| Symptom                                  | Check                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Switch says Blocked                      | Browser site settings → Notifications → Allow → reload                                             |
| Switch says On, nothing arrives          | Press **Send test notification**; if it fails, turn reminders Off and On again                     |
| iPhone, no notifications                 | App must be on the Home Screen and opened from the icon                                            |
| "No subscribed device yet"               | Turn reminders on for this device first                                                            |
| Reminders arrive twice                   | More than one server process is running against the same database                                  |
| Test arrives, real reminders do not      | The server was down at the reminder time, or the lead time is longer than the time until the shift |
| Reminders stopped after a browser update | Re-subscribe: Off, then On                                                                         |

For server-side causes, see [Troubleshooting](troubleshooting.md).
