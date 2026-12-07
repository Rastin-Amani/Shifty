import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import {
    invited,
    newSession,
    startSession,
    googleConfigured,
    OAUTH_STATE_COOKIE,
} from '@/lib/auth';
import { baseUrl } from '@/lib/origin';
import { isValidSub } from '@/lib/session';
import { adoptLocalUser } from '@/lib/store';

type Tokens = { access_token?: string };
type Profile = {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
};

async function postForm(url: string, body: URLSearchParams): Promise<Tokens | null> {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Accept: 'application/json',
            },
            body,
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return null;
        return (await response.json()) as Tokens;
    } catch {
        return null;
    }
}

async function getProfile(accessToken: string): Promise<Profile | null> {
    try {
        const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return null;
        return (await response.json()) as Profile;
    } catch {
        return null;
    }
}

export async function GET(request: Request): Promise<Response> {
    await io();

    if (!googleConfigured()) redirect('/login?error=config');

    const url = new URL(request.url);
    const code = url.searchParams.get('code') ?? '';
    const state = url.searchParams.get('state') ?? '';
    const jar = await cookies();
    const expected = jar.get(OAUTH_STATE_COOKIE)?.value ?? '';
    jar.delete(OAUTH_STATE_COOKIE);
    if (!code || !state || !expected || state !== expected) redirect('/login?error=state');

    const tokens = await postForm(
        'https://oauth2.googleapis.com/token',
        new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID ?? '',
            client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
            redirect_uri: `${await baseUrl()}/auth/google/callback`,
            grant_type: 'authorization_code',
        })
    );
    if (!tokens?.access_token) redirect('/login?error=google');

    const profile = await getProfile(tokens.access_token);
    const sub = profile?.sub ?? '';
    const email = profile?.email ?? '';
    if (!profile || !isValidSub(sub) || !email) redirect('/login?error=google');
    if (profile.email_verified === false) redirect('/login?error=unverified');
    if (!invited(email)) redirect('/login?error=invited');

    /* Keep the rota the single-user build wrote: the first account on a closed
       instance claims it. An open instance must never hand one person's rota
       to whoever signs in next, so adoption needs a guest list. */
    if ((process.env.ALLOWED_EMAILS ?? '').trim()) {
        try {
            await adoptLocalUser(sub);
        } catch {
            // A busy or missing database must not block the sign-in; the
            // screens surface it, and the next sign-in tries the claim again.
        }
    }

    await startSession(newSession({ sub, name: profile.name?.trim() || email, email }));
    redirect('/');
}
