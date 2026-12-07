/** Session plumbing for server components, actions and route handlers. */

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { SESSION_COOKIE, SESSION_MAX_AGE, seal, unseal, type Session } from './session';

const SECURE = process.env.NODE_ENV === 'production';

/** Where the OAuth callback checks the round trip. */
export const OAUTH_STATE_COOKIE = 'shifty_oauth';

export async function currentUser(): Promise<Session | null> {
    const raw = (await cookies()).get(SESSION_COOKIE)?.value;
    return raw ? unseal(raw) : null;
}

/** Every page and mutation that touches a rota starts here. */
export async function requireUser(): Promise<Session> {
    const user = await currentUser();
    if (!user) redirect('/login');
    return user;
}

export async function startSession(session: Session): Promise<void> {
    (await cookies()).set(SESSION_COOKIE, seal(session), {
        httpOnly: true,
        sameSite: 'lax',
        secure: SECURE,
        path: '/',
        maxAge: SESSION_MAX_AGE,
    });
}

export async function endSession(): Promise<void> {
    (await cookies()).delete(SESSION_COOKIE);
}

export function newSession(profile: { sub: string; name: string; email: string }): Session {
    return { ...profile, exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE };
}

export function googleConfigured(): boolean {
    return Boolean(
        process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        (process.env.AUTH_SECRET ?? '').length >= 32
    );
}

/** Optional guest list. Empty means any verified Google account. */
export function invited(email: string): boolean {
    const list = (process.env.ALLOWED_EMAILS ?? '')
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    return list.length === 0 || list.includes(email.trim().toLowerCase());
}
