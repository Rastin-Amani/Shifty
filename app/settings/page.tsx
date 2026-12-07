import { io } from 'next/cache';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountCard } from '@/components/AccountCard';
import { DeleteCard, FeedCard } from '@/components/FeedCard';
import { NotificationSettings } from '@/components/NotificationSettings';
import { Outage } from '@/components/Outage';
import { ThemeChoice } from '@/components/ThemeChoice';
import { ToastOnMount } from '@/components/ToastOnMount';
import { Button } from '@/components/ui/button';
import { requireUser } from '@/lib/auth';
import { loadScheduleCached } from '@/lib/data';
import { dayLabel } from '@/lib/dates';
import { baseUrl, feedUrls } from '@/lib/origin';
import { StoreError } from '@/lib/store';

export const metadata: Metadata = { title: 'Settings' };
export const instant = false;

const VERSION = process.env.APP_VERSION ?? '0.5.1';
const ENV = process.env.ENV ?? 'dev';

export default async function SettingsPage({
    searchParams,
}: {
    searchParams: Promise<{ rotated?: string }>;
}) {
    await io();
    const params = await searchParams;
    const user = await requireUser();

    let stored;
    try {
        stored = await loadScheduleCached(user.sub);
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }
    if (!stored) redirect('/start');

    const rotation = stored.rotation;
    const { feedUrl, webcalUrl } = feedUrls(await baseUrl(), stored.token);
    const host = feedUrl.replace(/^https?:\/\//, '').split('/')[0] ?? '';
    const local = /^(localhost|127\.0\.0\.1|\[::1\])/.test(host) || host.endsWith('.localhost');

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 pb-10">
            {params.rotated ? (
                <ToastOnMount message="New link made. The old one stopped working." />
            ) : null}

            <p className="eyebrow">Preferences</p>
            <h1 className="display mt-2 text-[clamp(2.5rem,8vw,3.25rem)] leading-[1.08]">
                Settings
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-ink">
                Everything that is not the shift loop: your account, appearance, reminders and the
                calendar link.
            </p>

            <AccountCard name={user.name} email={user.email} />

            <section className="mt-9" aria-labelledby="schedule-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="schedule-title" className="display text-2xl">
                        Schedule
                    </h2>
                    <Button asChild variant="ghost" size="sm" className="px-0">
                        <Link href="/settings/schedule">Edit schedule</Link>
                    </Button>
                </div>
                <div className="sheet mt-3 p-4">
                    <p className="text-sm font-medium">
                        {rotation.cycle.length}-day loop from{' '}
                        {dayLabel(rotation.anchor, rotation.timezone)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-ink">
                        {rotation.types.map((type) => type.name).join(' · ')} · {rotation.timezone}
                    </p>
                </div>
            </section>

            <section className="mt-9" aria-labelledby="appearance-title">
                <h2 id="appearance-title" className="display text-2xl">
                    Appearance
                </h2>
                <div className="mt-3 max-w-sm">
                    <ThemeChoice />
                </div>
            </section>

            <NotificationSettings
                enabled={stored.notifications.enabled}
                lead={stored.notifications.lead}
            />

            <FeedCard feedUrl={feedUrl} webcalUrl={webcalUrl} />

            {local ? (
                <p className="mt-4 border-l-2 border-ink bg-paper-2 px-3 py-2 text-xs leading-relaxed">
                    This link points at {host}, so a phone cannot reach it. Set APP_URL in .env to
                    the address your phone opens, then reload.
                </p>
            ) : null}

            <DeleteCard />

            <footer className="mt-12 border-t border-rule-2 pt-5 text-xs text-muted-ink">
                <p>Shifty {VERSION}</p>
                <p className="mt-0.5">{ENV}</p>
            </footer>
        </div>
    );
}
