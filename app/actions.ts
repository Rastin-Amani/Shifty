'use server';

/**
 * Every mutation goes through one of these. They validate at the trust
 * boundary, resolve the signed-in account, and answer with a message the UI
 * can show; invalid input never becomes a 500.
 */

import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/auth';
import { loadScheduleCached } from '@/lib/data';
import { parseIsoDate, todayIn } from '@/lib/dates';
import { normalizeNotifications } from '@/lib/notifications';
import { baseUrl, feedUrls } from '@/lib/origin';
import { ensureVapid, sendTest } from '@/lib/push';
import { PRESETS, ScheduleError, makeType, rotationFromInput, type Override } from '@/lib/schedule';
import {
    StoreError,
    clearOverride,
    deleteSchedule,
    loadSchedule,
    overrideRecord,
    rotateToken,
    saveNotifications,
    saveSchedule,
    setOverride,
} from '@/lib/store';

export type FormState = { error?: string };
export type OnboardingResult = FormState & { feedUrl?: string; webcalUrl?: string };

function messageOf(error: unknown): FormState {
    if (error instanceof ScheduleError || error instanceof StoreError) {
        return { error: error.message };
    }
    throw error;
}

function field(formData: FormData, name: string): string {
    const value = formData.get(name);
    return typeof value === 'string' ? value : '';
}

async function saveFromForm(userId: string, formData: FormData): Promise<FormState> {
    try {
        const rotation = rotationFromInput(
            field(formData, 'anchor'),
            field(formData, 'timezone'),
            field(formData, 'builder')
        );
        /* Both pages just loaded this record, so the cached copy saves a read
           before the write: a save is one PocketBase call, not two. */
        await saveSchedule(userId, rotation, await loadScheduleCached(userId));
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/', 'layout');
    return {};
}

export async function saveSetup(_previous: FormState, formData: FormData): Promise<FormState> {
    const user = await requireUser();
    const state = await saveFromForm(user.sub, formData);
    if (state.error) return state;
    redirect('/?welcome=1');
}

export async function saveSettings(_previous: FormState, formData: FormData): Promise<FormState> {
    const user = await requireUser();
    const state = await saveFromForm(user.sub, formData);
    if (state.error) return state;
    redirect('/settings/schedule?saved=1');
}

/* ── Onboarding ─────────────────────────────────────────────────────────── */

/**
 * The welcome wizard ends here: one preset rotation, one write, plus the
 * reminder choice it collected. The feed link comes back so the last screen
 * can show it without another round trip.
 */
export async function completeOnboarding(input: {
    preset: string;
    anchor: string;
    timezone: string;
    enabled: boolean;
    lead: number;
}): Promise<OnboardingResult> {
    const user = await requireUser();
    try {
        const preset = Object.hasOwn(PRESETS, input.preset) ? PRESETS[input.preset] : undefined;
        if (!preset) return { error: 'Pick a loop first.' };

        const rotation = rotationFromInput(
            input.anchor,
            input.timezone,
            JSON.stringify({ types: preset.types, cycle: preset.cycle })
        );
        const notifications = normalizeNotifications({
            enabled: input.enabled === true,
            lead: input.lead,
        });
        const stored = await saveSchedule(
            user.sub,
            rotation,
            await loadSchedule(user.sub),
            notifications
        );
        const urls = feedUrls(await baseUrl(), stored.token);
        updateTag('shifty');
        revalidatePath('/', 'layout');
        return urls;
    } catch (error) {
        return messageOf(error);
    }
}

/* ── Days ───────────────────────────────────────────────────────────────── */

export async function setDayOverride(day: string, value: string): Promise<FormState> {
    const user = await requireUser();
    try {
        const target = parseIsoDate(day);
        /* The row and the rotation are independent reads, so ask for both at
           once instead of waiting out two round trips in series. */
        const [stored, existing] = await Promise.all([
            loadSchedule(user.sub),
            overrideRecord(user.sub, target),
        ]);
        if (!stored) return { error: 'There is no rotation yet.' };
        const rotation = stored.rotation;
        const today = todayIn(rotation.timezone);
        if (Math.abs(Date.parse(target) - Date.parse(today)) / 86_400_000 > 3 * 365) {
            return { error: 'Days more than three years away cannot be changed here.' };
        }

        let override: Override;
        if (value === 'off') {
            override = { kind: 'off', label: '' };
        } else {
            const index = Number(value);
            const shift = Number.isInteger(index) ? rotation.types[index] : undefined;
            if (!shift) return { error: 'That shift does not exist any more.' };
            override = { kind: 'shift', label: shift.name, start: shift.start, end: shift.end };
        }
        await setOverride(user.sub, existing, target, override);
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/');
    return {};
}

/** A one-off day with its own name and times, saved on its actual date. */
export async function setCustomDay(
    day: string,
    label: string,
    start: string,
    end: string
): Promise<FormState> {
    const user = await requireUser();
    try {
        const target = parseIsoDate(day);
        const shift = makeType(label, start, end);
        const [stored, existing] = await Promise.all([
            loadSchedule(user.sub),
            overrideRecord(user.sub, target),
        ]);
        if (!stored) return { error: 'There is no rotation yet.' };
        const today = todayIn(stored.rotation.timezone);
        if (Math.abs(Date.parse(target) - Date.parse(today)) / 86_400_000 > 3 * 365) {
            return { error: 'Days more than three years away cannot be changed here.' };
        }
        await setOverride(user.sub, existing, target, {
            kind: 'shift',
            label: shift.name,
            start: shift.start,
            end: shift.end,
        });
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/');
    return {};
}

export async function clearDayOverride(day: string): Promise<FormState> {
    const user = await requireUser();
    try {
        const target = parseIsoDate(day);
        const [stored, existing] = await Promise.all([
            loadSchedule(user.sub),
            overrideRecord(user.sub, target),
        ]);
        if (!stored) return { error: 'There is no rotation yet.' };
        const today = todayIn(stored.rotation.timezone);
        if (Math.abs(Date.parse(target) - Date.parse(today)) / 86_400_000 <= 3 * 365) {
            await clearOverride(existing);
        }
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/');
    return {};
}

export async function rotateFeedToken(): Promise<void> {
    const user = await requireUser();
    await rotateToken(user.sub);
    updateTag('shifty');
    revalidatePath('/settings');
    redirect('/settings?rotated=1');
}

export async function deleteRotation(): Promise<void> {
    const user = await requireUser();
    await deleteSchedule(user.sub);
    updateTag('shifty');
    revalidatePath('/', 'layout');
    redirect('/setup?deleted=1');
}

/* ── Reminders ──────────────────────────────────────────────────────────── */

export async function saveReminders(enabled: boolean, lead: number): Promise<FormState> {
    const user = await requireUser();
    try {
        const stored = await loadSchedule(user.sub);
        if (!stored) return { error: 'There is no rotation yet.' };
        const notifications = normalizeNotifications({
            ...stored.notifications,
            enabled: enabled === true,
            lead,
        });
        await saveNotifications(stored.id, notifications);
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/settings');
    return {};
}

/** The public half of the VAPID pair, made on first use. */
export async function pushKey(): Promise<string | null> {
    const user = await requireUser();
    try {
        return (await ensureVapid(user.sub)).public;
    } catch {
        return null;
    }
}

/** Sends the same kind of push the scheduler sends, right now. */
export async function sendTestPush(): Promise<FormState> {
    const user = await requireUser();
    try {
        const sent = await sendTest(user.sub);
        if (sent === 0) return { error: 'No subscribed device yet. Turn reminders on first.' };
    } catch (error) {
        return messageOf(error);
    }
    return {};
}

export async function subscribePush(subscription: {
    endpoint: string;
    p256dh: string;
    auth: string;
}): Promise<FormState> {
    const user = await requireUser();
    try {
        const target = normalizeNotifications({
            subs: [subscription],
        }).subs[0];
        if (!target || target.endpoint.length > 2000) {
            return { error: 'The browser sent an unusable subscription.' };
        }
        const stored = await loadSchedule(user.sub);
        if (!stored) return { error: 'There is no rotation yet.' };
        const subs = stored.notifications.subs
            .filter((item) => item.endpoint !== target.endpoint)
            .concat(target);
        await saveNotifications(stored.id, { ...stored.notifications, subs });
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    return {};
}
