import type { Metadata } from 'next';
import Link from 'next/link';

import { MarketingShell } from '@/components/MarketingShell';

export const metadata: Metadata = {
    title: 'Terms',
    description: 'The terms for using Shifty, in plain English.',
    alternates: { canonical: '/terms' },
    robots: { index: true, follow: true },
};

export default function TermsPage() {
    return (
        <MarketingShell>
            <article className="mx-auto max-w-xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16">
                <p className="label">Terms</p>
                <h1 className="display mt-3 text-[clamp(2.5rem,6vw,4rem)] leading-[1.02]">
                    The deal, in plain English.
                </h1>
                <p className="mt-3 text-xs text-muted-ink">Last updated 6 December 2026</p>

                <div className="sheet-flat mt-8 p-5">
                    <p className="label">The short version</p>
                    <p className="mt-2 text-sm leading-relaxed">
                        Shifty answers what shift your rota says you work on a given date. It is not
                        your employer’s official rota. Check the official one before you rely on it.
                        Keep your calendar link private. The app is provided as is, with no
                        warranty.
                    </p>
                </div>

                <div className="mt-10 space-y-8">
                    <section>
                        <h2 className="display text-xl">What Shifty is</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Shifty repeats a shift loop from an anchor date, applies any saved day
                            changes, and publishes the result as a calendar feed. It is a
                            convenience, not a system of record. You sign in with a Google account,
                            and your rota is stored against it; there is nothing to pay and no
                            separate password to look after.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Your responsibilities</h2>
                        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed marker:text-muted-ink">
                            <li>
                                Keep the calendar link private. Anyone with it can read the shifts
                                in the feed.
                            </li>
                            <li>
                                Check your official rota, timesheet or employer system before making
                                decisions about work.
                            </li>
                            <li>Make sure the times and days you enter are right.</li>
                            <li>
                                Keep your Google account secure. Anyone who can sign in as you can
                                read and change your rota.
                            </li>
                            <li>
                                Do not use Shifty to break the law, interfere with the service, or
                                attempt to access data or systems you are not allowed to access.
                            </li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="display text-xl">No warranty</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Shifty is provided “as is” and “as available”, without warranties of any
                            kind, express or implied, including fitness for a particular purpose and
                            accuracy. The operator does not promise that the service will be
                            available, uninterrupted or error-free.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Limitation of liability</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            To the extent the law allows, the operator is not liable for indirect,
                            incidental, special or consequential losses, or for lost pay, missed
                            shifts, disciplinary action or other damages arising from use of or
                            reliance on Shifty. Shifty is provided free of charge; the operator’s
                            total liability is limited to the amount you paid to use it.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Availability and changes</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            The operator may change, suspend or stop this instance at any time.
                            Features and these terms may change. The date at the top of this page
                            shows the current version. Continued use after a change means you accept
                            the updated terms.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Your data</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            You are responsible for the rota you enter. See the{' '}
                            <Link className="link" href="/privacy">
                                Privacy page
                            </Link>{' '}
                            for what is stored and how to delete it. The calendar feed contains
                            shift labels and times; keep the link to yourself.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Governing law</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            These terms are governed by the laws that apply to the operator’s
                            establishment, without regard to conflict-of-law rules. Nothing in these
                            terms removes a right you have under mandatory consumer law.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Contact</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Questions about these terms go to the operator through the channel you
                            used to reach this instance.
                        </p>
                    </section>
                </div>

                <p className="mt-12 border-t border-rule-2 pt-5 text-sm">
                    <Link className="link" href="/about">
                        Back to Shifty
                    </Link>
                </p>
            </article>
        </MarketingShell>
    );
}
