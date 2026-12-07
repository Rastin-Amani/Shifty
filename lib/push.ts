/**
 * Web Push: the one piece that reaches a phone with the app closed.
 *
 * VAPID keys are made on first use and kept in the schedule's JSON, so there
 * is no key to put in `.env`. The sender is an in-process timer, not a cron:
 * this image runs one server process, so one sender is enough. It loops over
 * every account that has a subscribed device.
 */

import { generateVAPIDKeys, sendNotification } from 'web-push';

import { addDays, isoDayIn } from './dates.ts';
import {
    reminderDue,
    type NotificationSettings,
    type PushTarget,
    type VapidKeys,
} from './notifications.ts';
import {
    loadSchedule,
    overridesFor,
    saveNotifications,
    schedulesWithReminders,
    StoreError,
} from './store.ts';

const TICK_MS = 60_000;
const SUBJECT = (process.env.APP_URL ?? 'https://shifty.rastin.cloud').replace(/\/+$/, '');

/** Read, or make once and store, the key pair the browser subscribes with. */
export async function ensureVapid(userId: string): Promise<VapidKeys> {
    const stored = await loadSchedule(userId);
    if (!stored) throw new StoreError('There is no rotation yet.');
    if (stored.notifications.vapid) return stored.notifications.vapid;
    const keys = generateVAPIDKeys();
    const vapid = { public: keys.publicKey, private: keys.privateKey };
    await saveNotifications(stored.id, { ...stored.notifications, vapid });
    return vapid;
}

function subscription(target: PushTarget) {
    return { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } };
}

/** Gone (404/410), or stamped with an old VAPID pair (401/403): unusable. */
function dead(error: unknown): boolean {
    const status = (error as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 || status === 401 || status === 403;
}

async function deliver(
    userId: string,
    settings: NotificationSettings,
    reminder: { title: string; body: string; key: string }
): Promise<number> {
    const vapid = settings.vapid;
    if (!vapid) return 0;
    const payload = JSON.stringify({
        title: reminder.title,
        body: reminder.body,
        tag: reminder.key,
    });
    const gone: string[] = [];
    let sent = 0;
    await Promise.all(
        settings.subs.map(async (target) => {
            try {
                await sendNotification(subscription(target), payload, {
                    vapidDetails: {
                        subject: SUBJECT,
                        publicKey: vapid.public,
                        privateKey: vapid.private,
                    },
                    TTL: 3600,
                });
                sent += 1;
            } catch (error) {
                if (dead(error)) gone.push(target.endpoint);
                else console.warn('Shifty reminder failed:', (error as Error).message);
            }
        })
    );
    if (gone.length === 0) return sent;
    /* Re-read first: the user may have subscribed another phone meanwhile. */
    const fresh = await loadSchedule(userId);
    if (!fresh) return sent;
    await saveNotifications(fresh.id, {
        ...fresh.notifications,
        subs: fresh.notifications.subs.filter((target) => !gone.includes(target.endpoint)),
    });
    return sent;
}

/** One notification to every device this account has subscribed. */
export async function sendTest(userId: string): Promise<number> {
    const stored = await loadSchedule(userId);
    if (!stored) throw new StoreError('There is no rotation yet.');
    const vapid = await ensureVapid(userId);
    return deliver(
        userId,
        { ...stored.notifications, vapid },
        {
            title: 'Shifty',
            body: 'Test notification. Shift reminders will arrive like this.',
            key: 'shifty-test',
        }
    );
}

async function tick(sent: Set<string>): Promise<void> {
    const schedules = await schedulesWithReminders();
    if (schedules.length === 0) return;

    const now = Date.now();
    for (const stored of schedules) {
        const settings = stored.notifications;
        const today = isoDayIn(now, stored.rotation.timezone);
        const overrides = await overridesFor(stored.userId, today, addDays(today, 1));
        const reminder = reminderDue(now, stored.rotation, overrides, settings.lead);
        if (!reminder) continue;

        const key = `${stored.userId}:${reminder.key}`;
        if (sent.has(key)) continue;
        sent.add(key);
        if (sent.size > 200) sent.clear();
        await deliver(stored.userId, settings, reminder);
    }
}

/**
 * One timer for the server's lifetime. Dedupe is in memory: a restart inside
 * the five-minute window can repeat one reminder, and nothing else.
 * ponytail: single process; move the sent set into PocketBase if that changes.
 */
export function startReminders(): void {
    const sent = new Set<string>();
    const run = () => {
        tick(sent).catch((error) => {
            // PocketBase down or slow: the next minute tries again.
            console.warn('Shifty reminder check skipped:', (error as Error).message);
        });
    };
    setInterval(run, TICK_MS).unref();
    setTimeout(run, 10_000).unref();
}
