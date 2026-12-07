/**
 * Shift reminders: what the user chose, and the moment one is due.
 *
 * Pure, so the scheduler, the settings island and the tests share one rule.
 */

import { addDays, clockIn, isoDayIn, remainingLabel } from './dates.ts';
import { events, type Override, type Rotation } from './schedule.ts';

/** 2 h 30 m before the shift, until the user chooses otherwise. */
export const DEFAULT_LEAD = 150;
export const MIN_LEAD = 5;
export const MAX_LEAD = 720;
export const LEAD_OPTIONS = [30, 60, 90, 120, 150, 180, 240, 360, 720] as const;

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type VapidKeys = { public: string; private: string };

export type NotificationSettings = {
    /** On by default: the browser permission is the only separate switch. */
    enabled: boolean;
    /** Minutes before the shift starts. */
    lead: number;
    /** One entry per subscribed device. */
    subs: PushTarget[];
    /** Created on first use and kept with the rotation, so no env setup. */
    vapid?: VapidKeys;
};

export type Reminder = {
    key: string;
    at: number;
    start: number;
    title: string;
    body: string;
};

export function defaultNotifications(): NotificationSettings {
    return { enabled: true, lead: DEFAULT_LEAD, subs: [] };
}

export function leadLabel(minutes: number): string {
    return remainingLabel(minutes * 60_000, 0);
}

function target(value: unknown): PushTarget | null {
    if (!value || typeof value !== 'object') return null;
    const item = value as Record<string, unknown>;
    const endpoint = typeof item.endpoint === 'string' ? item.endpoint : '';
    const p256dh = typeof item.p256dh === 'string' ? item.p256dh : '';
    const auth = typeof item.auth === 'string' ? item.auth : '';
    if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) return null;
    return { endpoint, p256dh, auth };
}

/** Stored JSON is untrusted: an old shape, a hand edit, or nothing at all. */
export function normalizeNotifications(raw: unknown): NotificationSettings {
    const settings = defaultNotifications();
    if (!raw || typeof raw !== 'object') return settings;
    const source = raw as Record<string, unknown>;

    settings.enabled = source.enabled !== false;
    const lead = Number(source.lead);
    if (Number.isFinite(lead)) {
        settings.lead = Math.min(MAX_LEAD, Math.max(MIN_LEAD, Math.round(lead)));
    }
    if (Array.isArray(source.subs)) {
        settings.subs = source.subs.map(target).filter((item): item is PushTarget => !!item);
    }
    const vapid = source.vapid as Record<string, unknown> | undefined;
    if (typeof vapid?.public === 'string' && typeof vapid.private === 'string') {
        settings.vapid = { public: vapid.public, private: vapid.private };
    }
    return settings;
}

/**
 * The one reminder whose time has just come, if any.
 *
 * `windowMs` is wider than the scheduler tick so a slow or delayed tick still
 * fires; the caller remembers what it sent so a widened window never repeats.
 */
export function reminderDue(
    now: number,
    rotation: Rotation,
    overrides: Record<string, Override> = {},
    lead = DEFAULT_LEAD,
    windowMs = 5 * 60_000
): Reminder | null {
    if (lead < MIN_LEAD) return null;
    const today = isoDayIn(now, rotation.timezone);
    for (const work of events(today, addDays(today, 1), rotation, overrides)) {
        const at = work.start - lead * 60_000;
        if (now >= at && now < at + windowMs) {
            return {
                key: `shift-${work.start}`,
                at,
                start: work.start,
                title: `${work.label} shift`,
                body: `Starts at ${clockIn(work.start, rotation.timezone)}, ${leadLabel(lead)} from now.`,
            };
        }
    }
    return null;
}
