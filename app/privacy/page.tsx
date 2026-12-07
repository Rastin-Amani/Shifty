import type { Metadata } from 'next';
import Link from 'next/link';

import { MarketingShell } from '@/components/MarketingShell';

export const metadata: Metadata = {
    title: 'Privacy',
    description: 'What Shifty stores, where it lives, and what it does not collect.',
    alternates: { canonical: '/privacy' },
    robots: { index: true, follow: true },
};

export default function PrivacyPage() {
    return (
        <MarketingShell>
            <article className="mx-auto max-w-xl px-4 pt-12 pb-16 sm:px-6 sm:pt-16">
                <p className="label">Privacy</p>
                <h1 className="display mt-3 text-[clamp(2.5rem,6vw,4rem)] leading-[1.02]">
                    Privacy, in plain English.
                </h1>
                <p className="mt-3 text-xs text-muted-ink">Last updated 7 December 2026</p>

                <div className="sheet-flat mt-8 p-5">
                    <p className="label">The short version</p>
                    <p className="mt-2 text-sm leading-relaxed">
                        Your rota lives on the server that runs this app. You sign in with Google;
                        Shifty keeps the account id Google gives it, your name and your email
                        address, and nothing else about you. There are no analytics scripts and no
                        advertising cookies. The calendar link is a secret: anyone who has it can
                        read your shift times.
                    </p>
                </div>

                <div className="mt-10 space-y-8">
                    <section>
                        <h2 className="display text-xl">Who runs this instance</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            This instance is operated by Rastin Amani, who can be reached at{' '}
                            <a className="link" href="mailto:rstin.am@gmail.com">
                                rstin.am@gmail.com
                            </a>{' '}
                            for any privacy question or request about your data. This page describes
                            this deployment, not every copy of the Shifty software. Access may be
                            limited to an invited list of Google accounts; if your address was
                            refused at sign-in, that list is why.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">What Shifty stores</h2>
                        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed marker:text-muted-ink">
                            <li>
                                <strong className="font-medium">Your account:</strong> Google’s
                                stable id for your account, plus the name and email address Google
                                shares when you sign in. Shifty never sees or stores your Google
                                password.
                            </li>
                            <li>
                                <strong className="font-medium">The rota:</strong> shift names,
                                start and end times, the order of the loop, the day the loop starts,
                                and the time zone.
                            </li>
                            <li>
                                <strong className="font-medium">Saved days:</strong> a date, whether
                                the day is off or a shift, and the label and times you saved for it.
                            </li>
                            <li>
                                <strong className="font-medium">The calendar token:</strong> a
                                random value used in your feed link.
                            </li>
                            <li>
                                <strong className="font-medium">
                                    Reminder settings, if you turn them on:
                                </strong>{' '}
                                the lead time and the push subscription your browser creates (an
                                endpoint URL and two encryption keys). Shifty uses these only to
                                send the reminders you asked for.
                            </li>
                            <li>
                                <strong className="font-medium">A last-updated timestamp</strong>{' '}
                                for the rotation record.
                            </li>
                        </ul>
                        <p className="mt-3 text-sm leading-relaxed">
                            It does not store your phone number, payment details or address. There
                            is no password to create: Google handles the sign-in, and Shifty
                            receives only the account id, name and email address.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Google sign-in and Google user data</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Shifty uses Google Sign-In only to identify your account. The sign-in
                            requests the <code>openid</code>, <code>email</code> and{' '}
                            <code>profile</code> scopes, which return Google’s account id, your name
                            and your email address. Shifty does not request or receive access to
                            Gmail, Google Calendar, Drive, Contacts, photos or any other Google
                            content.
                        </p>
                        <p className="mt-3 text-sm leading-relaxed">
                            That information is used only to create and open your rota, to show who
                            is signed in, and to keep each account’s schedule separate. Shifty’s use
                            of information received from Google APIs adheres to the{' '}
                            <a
                                className="link"
                                href="https://developers.google.com/terms/api-services-user-data-policy"
                                rel="noreferrer"
                            >
                                Google API Services User Data Policy
                            </a>
                            , including the Limited Use requirements: Google user data is not sold,
                            not used for advertising, not used to train or improve AI models, and
                            not shared with anyone except as needed to run the service on the
                            operator’s server. You can revoke Shifty’s access at any time from your
                            Google Account permissions page, and you can delete your rota and
                            account row in Settings.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Where it lives</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            The data is stored in a PocketBase database on the operator’s server.
                            The app reaches that database from the server; the database’s public API
                            is closed. Shift data is not kept in your browser.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">The calendar link</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            The calendar feed is protected by a long random token in its URL. Anyone
                            who has the full link can read the shifts it contains. Treat it like a
                            password. You can replace the token in Settings; every old subscriber
                            stops receiving updates.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Cookies and local storage</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Shifty sets two cookies of its own, both marked httpOnly so scripts on
                            the page cannot read them. <code>shifty_session</code> keeps you signed
                            in for up to 30 days; it holds your account id, name, email address and
                            an expiry, signed so it cannot be edited. <code>shifty_oauth</code>{' '}
                            lasts ten minutes and only proves that the Google sign-in started on
                            this site. Signing in also takes you through Google’s own pages, which
                            set Google’s cookies under Google’s policy.
                        </p>
                        <p className="mt-3 text-sm leading-relaxed">
                            Your theme choice (light, dark or system) is stored in your browser’s
                            local storage, on your device. It is not sent to the server. There are
                            no advertising or analytics cookies, and no third-party scripts.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Server logs</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            The hosting provider and the CDN in front of this instance may keep
                            standard request logs, such as IP address, browser user agent and
                            request time, for security and operations. Shifty itself does not build
                            a profile of visitors.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">What Shifty does not do</h2>
                        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed marker:text-muted-ink">
                            <li>No analytics or tracking scripts.</li>
                            <li>No advertising or selling of data.</li>
                            <li>No third-party marketing pixels.</li>
                            <li>No attempt to identify visitors.</li>
                            <li>No AI features, image generation or AI training on your data.</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="display text-xl">Keeping and deleting data</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            You can edit the rota, clear saved days, replace the calendar link or
                            delete everything in Settings. Deleting the rota removes the loop, every
                            saved day, the calendar token and the stored account row. Signing out
                            clears the session cookie on that device. If the operator keeps backups,
                            a deleted copy may remain in a backup until that backup expires.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Changes</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            If this policy changes, the date at the top of this page changes too.
                            The current version is the one that applies.
                        </p>
                    </section>

                    <section>
                        <h2 className="display text-xl">Contact</h2>
                        <p className="mt-2 text-sm leading-relaxed">
                            Privacy requests go to the operator of this instance. Use the contact
                            route you were given when you received this address.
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
