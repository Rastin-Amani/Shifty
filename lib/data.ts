import { cacheLife, cacheTag } from 'next/cache';

import { addDays, todayIn } from './dates';
import { loadSchedule, loadScheduleByToken, overridesFor, type StoredSchedule } from './store';
import type { ShiftyData } from './types';

/** One cache entry per account: the arguments are part of the key. The shared
    tag means any save drops every account's entry, which is cheap at this
    size and keeps the invalidation rule simple. */
export async function loadScheduleCached(userId: string): Promise<StoredSchedule | null> {
    'use cache';
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    cacheTag('shifty');
    return loadSchedule(userId);
}

export async function loadScheduleByTokenCached(token: string): Promise<StoredSchedule | null> {
    'use cache';
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    cacheTag('shifty');
    return loadScheduleByToken(token);
}

/** A rotation plus its saved days, keyed per account and cached until a save. */
export async function loadShifty(userId: string): Promise<ShiftyData | null> {
    'use cache';
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    cacheTag('shifty');

    const stored = await loadScheduleCached(userId);
    if (!stored) return null;

    const now = Date.now();
    const today = todayIn(stored.rotation.timezone, now);
    const overrides = await overridesFor(userId, addDays(today, -1100), addDays(today, 1100));

    return { rotation: stored.rotation, overrides, now, today };
}
