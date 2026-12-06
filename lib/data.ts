import { cacheLife, cacheTag } from 'next/cache';

import { addDays, todayIn } from './dates';
import { loadSchedule, overridesFor, type StoredSchedule } from './store';
import type { ShiftyData } from './types';

/**
 * The stored rotation plus its feed token. Cached on its own so Settings and
 * the feed reuse the same read the screens already pay for: one PocketBase
 * call per window, not one per route.
 */
export async function loadScheduleCached(): Promise<StoredSchedule | null> {
    'use cache';
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    cacheTag('shifty');
    return loadSchedule();
}

/**
 * One user, one rotation: cache the whole picture so the screens can be
 * prerendered and still open before a blink. Actions call `updateTag`.
 */
export async function loadShifty(): Promise<ShiftyData | null> {
    'use cache';
    cacheLife({ stale: 30, revalidate: 30, expire: 300 });
    cacheTag('shifty');

    const stored = await loadScheduleCached();
    if (!stored) return null;

    const now = Date.now();
    const today = todayIn(stored.rotation.timezone, now);
    const overrides = await overridesFor(addDays(today, -1100), addDays(today, 1100));

    return { rotation: stored.rotation, overrides, now, today };
}
