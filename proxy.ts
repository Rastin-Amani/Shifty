import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/lib/session';

/**
 * A visitor without a session gets the public page instead of the login wall.
 * Google's OAuth review (and anyone following a link) must be able to read
 * what Shifty is without signing in; the rota itself still lives at `/` for
 * a signed-in account.
 */
export function proxy(request: NextRequest) {
    if (!request.cookies.has(SESSION_COOKIE)) {
        return NextResponse.redirect(new URL('/about', request.url));
    }
}

export const config = {
    matcher: '/',
};
