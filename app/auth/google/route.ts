import { randomBytes } from 'node:crypto';

import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { googleConfigured, OAUTH_STATE_COOKIE } from '@/lib/auth';
import { baseUrl } from '@/lib/origin';

const SECURE = process.env.NODE_ENV === 'production';

export async function GET(): Promise<Response> {
    /* This reads the visitor's cookie jar and talks to Google, so it must
       run per request, never be captured into the build. */
    await io();

    if (!googleConfigured()) redirect('/login?error=config');

    const state = randomBytes(24).toString('base64url');
    (await cookies()).set(OAUTH_STATE_COOKIE, state, {
        httpOnly: true,
        sameSite: 'lax',
        secure: SECURE,
        path: '/',
        maxAge: 600,
    });

    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID ?? '');
    url.searchParams.set('redirect_uri', `${await baseUrl()}/auth/google/callback`);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('state', state);
    /* Skip straight past a remembered session: this is the sign-in button. */
    url.searchParams.set('prompt', 'select_account');
    redirect(url.toString());
}
