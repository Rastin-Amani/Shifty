import { io } from 'next/cache';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { devSignIn } from '@/app/auth-actions';
import { currentUser, googleConfigured } from '@/lib/auth';

export const metadata: Metadata = { title: 'Sign in' };
export const instant = false;

const ERRORS: Record<string, string> = {
    state: 'The sign-in link expired or came from another page. Try again.',
    google: 'Google did not finish the sign-in. Try again.',
    unverified: 'That Google account has no verified email address.',
    invited: 'This Google account is not on Shifty’s guest list.',
    config: 'Google sign-in is not configured on this server yet.',
};

const FACTS = [
    ['01', 'Today', 'The shift you are on, in one line.'],
    ['02', 'Month', 'Every day of the loop, coloured and tappable.'],
    ['03', 'Calendar', 'Subscribe once. It keeps itself right.'],
] as const;

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ error?: string }>;
}) {
    await io();
    if (await currentUser()) redirect('/');
    const params = await searchParams;
    const message = params.error ? (ERRORS[params.error] ?? ERRORS.google) : '';
    const google = googleConfigured();
    const dev = process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_LOGIN === '1';

    return (
        <div className="mx-auto w-full max-w-md px-4 pt-12 pb-16">
            <p className="eyebrow">Private rota</p>
            <h1 className="display mt-3 text-[clamp(2.75rem,10vw,3.75rem)] leading-[1.03]">
                Your rota, <span className="hl">answered</span>.
            </h1>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-ink">
                Sign in with Google to open your own rota. Shifty takes your name and email, and
                nothing else.
            </p>

            <div className="sheet mt-8 p-5">
                {google ? (
                    <a href="/auth/google" className="btn btn-primary btn-block btn-lg">
                        <svg
                            viewBox="0 0 24 24"
                            className="size-4 shrink-0"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path d="M21.35 11.1H12v3.2h5.35c-.5 2.4-2.5 3.7-5.35 3.7a6 6 0 0 1 0-12c1.53 0 2.92.56 4 1.47l2.4-2.4A9.5 9.5 0 1 0 12 21.5c5.5 0 9.35-3.86 9.35-9.3 0-.37-.03-.73-.1-1.1Z" />
                        </svg>
                        Continue with Google
                    </a>
                ) : (
                    <div>
                        <p className="text-sm font-medium">Google sign-in is not set up.</p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-ink">
                            Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and AUTH_SECRET in the
                            environment, then restart. The Google client needs the redirect URI{' '}
                            <span className="figures">/auth/google/callback</span>.
                        </p>
                    </div>
                )}

                {dev ? (
                    <form action={devSignIn} className="mt-3">
                        <button type="submit" className="btn btn-quiet btn-block">
                            Continue as local dev
                        </button>
                    </form>
                ) : null}

                {message ? (
                    <p
                        role="alert"
                        className="mt-4 border-l-2 border-ink bg-paper-2 px-3 py-2 text-xs leading-relaxed"
                    >
                        {message}
                    </p>
                ) : null}

                <p className="mt-4 border-t border-rule-2 pt-3 text-xs leading-relaxed text-muted-ink">
                    Signed in already? The same button brings your rota back. Calendar apps keep
                    using the feed link, which does not need a sign-in.
                </p>
            </div>

            <ul className="mt-10 border-t border-rule-2">
                {FACTS.map(([number, title, body]) => (
                    <li
                        key={number}
                        className="flex items-baseline gap-4 border-b border-rule-2 py-3.5"
                    >
                        <span className="figures w-6 shrink-0 text-xs text-ash">{number}</span>
                        <span className="min-w-0">
                            <span className="display block text-lg">{title}</span>
                            <span className="mt-0.5 block text-xs text-muted-ink">{body}</span>
                        </span>
                    </li>
                ))}
            </ul>

            <p className="mt-8 text-xs leading-relaxed text-muted-ink">
                The app keeps nothing public: one rota per Google account, reminders on the devices
                you allow, and no public page that shows your shifts.
            </p>
            <p className="mt-2 text-xs text-muted-ink">
                <Link className="link" href="/about">
                    What Shifty does
                </Link>{' '}
                ·{' '}
                <Link className="link" href="/privacy">
                    Privacy
                </Link>
            </p>
        </div>
    );
}
