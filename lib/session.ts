/**
 * Who is signed in: one HMAC-signed cookie, no session table.
 *
 * Google's `sub` is stable for the life of the account, so it is the
 * `user_id` on every stored row and the only identity that matters. The
 * cookie carries the name and email for display; both are refreshed on the
 * next sign-in.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'shifty_session';
/** Seconds; also the cookie's lifetime. */
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

/** A Google subject id is numeric, but keep the shape tight enough to sit in
    a PocketBase filter without escaping. */
const SUB_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export type Session = {
    /** Google's stable account id, stored as `user_id` on every row. */
    sub: string;
    name: string;
    email: string;
    /** Unix seconds. */
    exp: number;
};

function mac(body: string): string {
    const secret = process.env.AUTH_SECRET ?? '';
    if (secret.length < 32) {
        throw new Error('AUTH_SECRET must be set to at least 32 characters.');
    }
    return createHmac('sha256', secret).update(body).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}

export function isValidSub(value: string): boolean {
    return SUB_PATTERN.test(value);
}

export function seal(session: Session): string {
    const body = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
    return `${body}.${mac(body)}`;
}

/** The cookie's session, or null when it is missing, tampered with, or old. */
export function unseal(value: string, now = Date.now()): Session | null {
    const dot = value.lastIndexOf('.');
    if (dot <= 0) return null;
    const body = value.slice(0, dot);
    const tag = value.slice(dot + 1);
    if (!body || !tag) return null;
    try {
        if (!safeEqual(mac(body), tag)) return null;
    } catch {
        /* A missing or short AUTH_SECRET is a configuration error, not a
           session: the caller treats it as signed out. */
        return null;
    }

    try {
        const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as unknown;
        if (!parsed || typeof parsed !== 'object') return null;
        const data = parsed as Record<string, unknown>;
        const sub = typeof data.sub === 'string' ? data.sub : '';
        const exp = Number(data.exp);
        if (!isValidSub(sub)) return null;
        if (!Number.isFinite(exp) || exp * 1000 <= now) return null;
        return {
            sub,
            name: typeof data.name === 'string' ? data.name : '',
            email: typeof data.email === 'string' ? data.email : '',
            exp,
        };
    } catch {
        return null;
    }
}
