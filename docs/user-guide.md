# User guide

This guide is for people who use Shifty. It explains every screen in the app and
what to expect after each action. You do not need to know how Shifty is built.

Shifty answers one question — **what shift do I work on this date?** — for a
repeating pattern, and keeps a calendar feed in step with it.

## Contents

- [Signing in](#signing-in)
- [Your first rota](#your-first-rota)
- [Today](#today)
- [Month](#month)
- [Changing a single day](#changing-a-single-day)
- [Editing the loop](#editing-the-loop)
- [Building a rota by hand](#building-a-rota-by-hand)
- [Appearance](#appearance)
- [Reminders](#reminders)
- [The calendar link](#the-calendar-link)
- [Account and sign out](#account-and-sign-out)
- [Deleting everything](#deleting-everything)
- [Common mistakes](#common-mistakes)
- [What Shifty does not do](#what-shifty-does-not-do)

## Signing in

Open the site and choose **Sign in with Google** (or **Continue with Google** on
the sign-in page).

- Shifty receives your Google account id, your name and your email address. It never
  sees your Google password and does not ask for Gmail, Calendar or Drive access.
- One Google account owns one rota. There is no password to invent.
- If the instance has a guest list, an address that is not on it is refused with
  _"This Google account is not on Shifty's guest list."_ Ask the person who runs
  the instance.
- Signing in again on another device opens the same rota; it does not create a
  second copy.

If sign-in fails, the page says why:

| Message                                              | Meaning                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------- |
| The sign-in link expired or came from another page.  | The round trip took too long or the tab was reused. Press the button again. |
| Google did not finish the sign-in.                   | Google returned no usable profile, or the OAuth client is misconfigured.    |
| That Google account has no verified email address.   | Verify the email on the Google account.                                     |
| This Google account is not on Shifty's guest list.   | The instance is invite-only.                                                |
| Google sign-in is not configured on this server yet. | The deployer has not set the Google credentials.                            |

A calendar app never signs in. It uses the feed link, which is a secret URL.

## Your first rota

A new account with no rotation lands on the first-run wizard.

### Step 1 — Pick a pattern

Choose the closest loop:

- **3 on, 2 off** — Morning 08:00–16:00, Mid 16:00–00:00, Night 00:00–08:00
  (starting the next day), then two days off.
- **2 on, 2 off** — Day 07:00–19:00, two on, two off.
- **4 on, 4 off** — two Day shifts, two Night shifts, four off.
- **5 on, 2 off** — Day 09:00–17:00, five on, two off.

Every shift can be renamed, retimed or split later. Pick the nearest pattern and
continue with **Next: day one**.

### Step 2 — Day one

**Day 1** is the first day of the loop, and every date after it follows from there.
Pick a day you know you worked the _first_ shift of the pattern. If you pick the
wrong day, every answer slides by one day — this is the single most common setup
mistake.

**Timezone** decides when a shift actually starts. Choose the zone you work in, not
the zone the server is in. The next-seven-days preview updates as you change it.

Continue with **Next: reminders**.

### Step 3 — Reminders

Reminders are **on** by default, **2 h 30 m** before a shift.

- The switch here only records the preference.
- The browser asks for notification permission on the next screen, once per device.
- Choose a lead time from 30 minutes to 12 hours.
- You can turn reminders off now and enable them later in Settings.

**Create my rota** saves the loop. You do not have to allow notifications to finish.

### Step 4 — Ready

The last screen shows:

- your loop and the day it starts,
- the **Feed URL**, with **Copy link** and **Add to calendar**,
- a reminder panel for this device.

Finish with **Open Today**. The rota is live from that moment.

## Today

Today is the home screen. It always answers _now_.

**The headline**

- _"You're on Morning."_ — that shift is running right now. The card underneath
  shows its time range, **Ends in …** and the hours on the clock.
- _"You're on Mid."_ with **Starts in …** — today's shift has not begun yet.
- _"You're off today."_ — no shift on today's date. The card points at the next
  shift: _"Back Wed 9 Dec: Morning 08:00–16:00."_
- _"Nothing on the rota yet."_ — no loop has been saved. The button leads to the
  setup form.

**Next up** lists the next six days with a colour bar, the shift name and its times.
Tap a row to open that day.

**Edit day** opens today's day sheet. **Full month** opens the month screen.

The countdown is live: it is recalculated from the stored time on every tick, not
frozen at page load.

## Month

Month shows one calendar month, Monday first.

- Each day carries a short colour bar when a shift is saved. Off days have none.
- The current day is highlighted.
- The bottom row counts **shifts**, **hours** and **days off** for that month.
- The arrows above the grid move one month back or forward.
- Tap any day to open the day sheet.

The totals come from the same resolver as the grid, so the number of shifts in the
grid and the number below it always match. A night shift that starts after midnight
counts on the day it is labelled.

## Changing a single day

Open the day sheet from Today (**Edit day**), from **Next up**, or from any day in
Month.

The top of the sheet shows what is saved for that day: the shift name, its time
range and the hours. If the day differs from the loop, a **Changed from the loop**
badge appears.

Under **Change this day**:

1. Choose one of your shift types, **Off**, or **Custom shift**.
2. **Custom shift** reveals **Name**, **Starts** and **Ends**. Use it for a cover
   shift, a training day, or any one-off that does not match your types.
3. Press **Save this day**.

What happens next:

- The saved day wins over the loop, on every screen including the calendar feed.
- The loop is not edited. Tomorrow is still whatever the loop says.
- A saved day keeps its own label and times even if you later rename or retime the
  type it came from. A saved day is a snapshot, not a link.
- **Go back to the loop** appears only when a day has been changed. It removes the
  exception and the loop answers again.
- **Cancel** closes the sheet without saving.

**Limits**

- A shift name is limited to 24 characters.
- The end time must differ from the start time. To enter a night shift, make the
  end earlier than the start (22:00–06:00), or tick **Starts the next day** while
  building the type.
- Days more than three years away from today cannot be changed from the sheet. The
  app answers that _"Days more than three years away cannot be changed here."_

## Editing the loop

Settings → **Edit schedule** opens the same builder used at setup, filled with the
current loop.

- **Start from a pattern** replaces the types and the loop with a preset. This is a
  big change: saved days stay, but every non-saved day follows the new pattern.
- **Day 1 begins** moves the anchor. Move it by a multiple of the loop length to
  keep the pattern on the same days.
- **Timezone** changes when shifts start.
- **Shifts** — add, rename, retime, remove. Each type has **Starts**, **Ends** and
  **Starts the next day**.
- **Loop** — add or remove days, and choose a shift or **Off** for each.
- **No repeating loop** turns the rotation into dates-only mode: nothing repeats and
  you add days from the day sheet.

Press **Save changes**. Saved days keep their own times. The month, Today and the
feed update on the next read; a calendar app refreshes a subscription on its own
schedule, so it may show the change later.

## Building a rota by hand

`/setup` is the by-hand form. It is normally only reachable before a loop exists;
after that, use **Edit schedule**.

- **Start from a pattern** seeds the form, or **Custom** starts with one shift.
- **Name**, **Starts**, **Ends**, **Starts the next day** define each type.
- Add at most **6** shift types and at most **60** loop days.
- An empty loop is allowed: the rota then works as a list of saved days.
- A loop day that points at a deleted shift is turned off automatically when you
  remove the type.
- **Create the rota** saves and opens Today.

## Appearance

Settings → **Appearance** offers **Light**, **Dark** and **System**.

- The choice is stored on the device, not on the account.
- **System** follows the operating system's light/dark setting and updates live.
- The theme is applied before the page paints, so the first screen does not flash
  white.
- The top-right sun/moon button toggles light and dark from any app screen.

## Reminders

Settings → **Notifications**.

- **Shift reminders** is the on/off switch. It reads **On for this device, 2 h 30 m
  before each shift.** only when this device has permission _and_ a subscription.
- **Remind me** chooses the lead time. Changing it saves immediately.
- **Send test notification** subscribes this device if needed and sends a real push.
  Use it to prove the phone, the service worker and the browser permission all work.

### Making reminders arrive

- **iPhone / iPad:** add Shifty to the Home Screen first (**Share → Add to Home
  Screen**) and open it from the icon. Push does not work in a Safari tab.
- **Android:** works in the browser tab and in the installed app.
- **Desktop:** works in Chrome, Edge and other Chromium browsers.
- Allow notifications when the browser asks. If you blocked them, the panel says
  **Blocked by the browser.** Re-allow notifications in the browser's site settings,
  then try again.
- If the browser cannot show notifications at all, the panel says so and the switch
  stays disabled.

Reminders are per device. Turning them on on a phone does not subscribe a laptop;
each device needs its own switch. Turning the master switch off stops every device
for that account.

## The calendar link

Settings → **Calendar link**.

The **Feed URL** is a secret URL for your rota. Anyone who has it can read your
shift times, so treat it like a password.

### Subscribe

- **iPhone / Apple Calendar** — tap the `webcal://` link under the feed field, or
  subscribe to the Feed URL manually.
- **Google Calendar** — Other calendars → **+** → **From URL** → paste the Feed URL.
- **Outlook** — Add calendar → **Subscribe from web** → paste the Feed URL.

The feed covers the last 31 days and the next 365 days, recalculated on every
request. Off days are omitted. The calendar name is **Shifty**.

### Download instead

**Download .ics** downloads the file once. This is useful for a one-off import, but
it does not stay updated — only a subscription does.

### Replace the link

**Replace the link** generates a new token immediately. Every calendar that already
uses the old link stops updating until it is given the new one. Confirm only when
you want that; it cannot be undone.

### If the link points at localhost

On a development instance the feed may point at `localhost`. A phone cannot reach
that address, and Settings says so. The deployer must set `APP_URL` to the address
the phone opens.

## Account and sign out

Settings → **Account** shows the signed-in name and email. **Sign out** clears the
session cookie on this browser and returns to the sign-in page.

Signing out does **not** delete the rota, the saved days or the calendar link. Sign
in again and everything is there. Calendar apps keep receiving updates after you
sign out, because the feed does not use the session.

## Deleting everything

Settings → **Delete the rota** → **Delete everything**.

The confirmation explains exactly what will go:

- the loop,
- every saved day,
- the calendar link.

After it is done you land on the setup form, and every calendar subscribed to the
old link stops updating. There is no undo. To keep using Shifty afterwards, build
a new rota.

## Common mistakes

| Symptom                                    | Likely cause                                                         | Fix                                                                               |
| ------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Every shift is one day off                 | Day 1 is the wrong date                                              | Settings → Edit schedule → move **Day 1 begins** by a multiple of the loop length |
| A night shift lands on the wrong day       | The rota lists it under the evening before                           | Tick **Starts the next day** on the type                                          |
| A shift is 0 minutes or will not save      | End equals start                                                     | Make the end earlier (overnight) or change one time                               |
| A calendar still shows old shifts          | The app updates the feed, the calendar refreshes on its own schedule | Wait for the calendar's refresh, or remove and re-add the subscription            |
| Reminders never arrive on iPhone           | Shifty is open in a Safari tab                                       | Add to Home Screen and open the icon                                              |
| The calendar link does not open on a phone | The feed says `localhost`                                            | Ask the deployer to set `APP_URL` to a reachable address                          |
| A day cannot be changed                    | It is more than three years away                                     | Choose a nearer date                                                              |
| A guest cannot sign in                     | The instance has a guest list                                        | Add their email to `ALLOWED_EMAILS` or ask the operator                           |

## What Shifty does not do

- It does not sync your calendar _back_. A shift moved in Google Calendar does not
  come back to Shifty.
- It does not handle time-off requests, payroll, swapping with colleagues, or team
  rotas. It answers one person's pattern.
- It does not send email or SMS. Reminders are Web Push in the browser.
- It has no public sharing. The feed link is the only share, and it is a secret.
- It does not know about daylight-saving transitions in the sense of "wall clock
  labels": shift times are wall-clock times in your chosen zone, so a 22:00 shift
  still starts at 22:00 on a DST change day, and the length in real hours can differ
  by one on that day.

## Getting help

1. Read [Troubleshooting](../docs/troubleshooting.md).
2. If you run your own instance, check its logs and the PocketBase admin UI.
3. Otherwise, contact the person who runs the instance — privacy contact details are
   on that instance's `/privacy` page.
