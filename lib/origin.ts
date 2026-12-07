/** The public address of this deployment, from `APP_URL` or the proxy. */

import { headers } from 'next/headers';

export async function baseUrl(): Promise<string> {
    const fixed = (process.env.APP_URL ?? '').replace(/\/+$/, '');
    if (fixed) return fixed;
    const incoming = await headers();
    const host = incoming.get('x-forwarded-host') ?? incoming.get('host') ?? 'localhost:3000';
    const proto =
        incoming.get('x-forwarded-proto') ??
        (process.env.NODE_ENV === 'production' ? 'https' : 'http');
    return `${proto}://${host}`;
}

export function feedUrls(origin: string, token: string): { feedUrl: string; webcalUrl: string } {
    const host = origin.replace(/^https?:\/\//, '');
    const path = `/calendar.ics?token=${token}`;
    return { feedUrl: `${origin}${path}`, webcalUrl: `webcal://${host}${path}` };
}
