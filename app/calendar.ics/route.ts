import { timingSafeEqual } from 'node:crypto';

import { loadScheduleByTokenCached, loadShifty } from '@/lib/data';
import { calendar } from '@/lib/ics';
import { StoreError } from '@/lib/store';

function sameToken(expected: string, given: string): boolean {
    const a = Buffer.from(expected);
    const b = Buffer.from(given);
    return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
    const url = new URL(request.url);
    const token = url.searchParams.get('token') ?? '';

    try {
        const stored = await loadScheduleByTokenCached(token);
        if (!stored || !token || !sameToken(stored.token, token)) {
            return new Response('Not found', { status: 404 });
        }

        /* The screens already keep this account's rotation and overrides
           cached, so the feed reads the same copy instead of asking
           PocketBase again. */
        const data = await loadShifty(stored.userId);
        const rotation = stored.rotation;
        const now = Date.now();
        const body = calendar(rotation, data?.overrides ?? {}, now);

        const headers: Record<string, string> = {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Cache-Control': 'private, max-age=900',
        };
        if (url.searchParams.get('download')) {
            headers['Content-Disposition'] = 'attachment; filename="shifty.ics"';
        }
        return new Response(body, { headers });
    } catch (error) {
        if (error instanceof StoreError) {
            return new Response(error.message, {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            });
        }
        throw error;
    }
}
