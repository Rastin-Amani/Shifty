'use server';

/**
 * Every mutation goes through one of these. They validate at the trust
 * boundary and answer with a message the UI can show; invalid input never
 * becomes a 500.
 */

import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { parseIsoDate, todayIn } from '@/lib/dates';
import { ScheduleError, makeType, rotationFromInput, type Override } from '@/lib/schedule';
import {
    StoreError,
    clearOverride,
    deleteSchedule,
    loadSchedule,
    overrideRecord,
    rotateToken,
    saveSchedule,
    setOverride,
} from '@/lib/store';
import { loadScheduleCached } from '@/lib/data';

export type FormState = { error?: string };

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

async function saveFromForm(formData: FormData): Promise<FormState> {
    try {
        const rotation = rotationFromInput(
            field(formData, 'anchor'),
            field(formData, 'timezone'),
            field(formData, 'builder')
        );
        /* Both pages just loaded this record, so the cached copy saves a read
           before the write: a save is one PocketBase call, not two. */
        await saveSchedule(rotation, await loadScheduleCached());
    } catch (error) {
        return messageOf(error);
    }
    updateTag('shifty');
    revalidatePath('/', 'layout');
    return {};
}

export async function saveSetup(_previous: FormState, formData: FormData): Promise<FormState> {
    const state = await saveFromForm(formData);
    if (state.error) return state;
    redirect('/?welcome=1');
}

export async function saveSettings(_previous: FormState, formData: FormData): Promise<FormState> {
    const state = await saveFromForm(formData);
    if (state.error) return state;
    redirect('/settings?saved=1');
}

export async function setDayOverride(day: string, value: string): Promise<FormState> {
    try {
        const target = parseIsoDate(day);
        /* The row and the rotation are independent reads, so ask for both at
           once instead of waiting out two round trips in series. */
        const [stored, existing] = await Promise.all([loadSchedule(), overrideRecord(target)]);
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
        await setOverride(existing, target, override);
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
    try {
        const target = parseIsoDate(day);
        const shift = makeType(label, start, end);
        const [stored, existing] = await Promise.all([loadSchedule(), overrideRecord(target)]);
        if (!stored) return { error: 'There is no rotation yet.' };
        const today = todayIn(stored.rotation.timezone);
        if (Math.abs(Date.parse(target) - Date.parse(today)) / 86_400_000 > 3 * 365) {
            return { error: 'Days more than three years away cannot be changed here.' };
        }
        await setOverride(existing, target, {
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
    try {
        const target = parseIsoDate(day);
        const [stored, existing] = await Promise.all([loadSchedule(), overrideRecord(target)]);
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
    await rotateToken();
    updateTag('shifty');
    revalidatePath('/settings');
    redirect('/settings?rotated=1');
}

export async function deleteRotation(): Promise<void> {
    await deleteSchedule();
    updateTag('shifty');
    revalidatePath('/', 'layout');
    redirect('/setup?deleted=1');
}
