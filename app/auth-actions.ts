'use server';

import { redirect } from 'next/navigation';

import { endSession, newSession, startSession } from '@/lib/auth';

export async function signOut(): Promise<void> {
    await endSession();
    redirect('/login');
}

/** `next dev` only: try onboarding without a Google client. Never in a build. */
export async function devSignIn(): Promise<void> {
    if (process.env.NODE_ENV !== 'development' || process.env.ALLOW_DEV_LOGIN !== '1') {
        redirect('/login?error=config');
    }
    await startSession(newSession({ sub: 'dev-local', name: 'Dev', email: 'dev@localhost' }));
    redirect('/');
}
