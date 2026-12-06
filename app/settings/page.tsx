import { io } from 'next/cache';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { saveSettings } from '@/app/actions';
import { DeleteCard, FeedCard } from '@/components/FeedCard';
import { Outage } from '@/components/Outage';
import { RotationForm } from '@/components/RotationForm';
import { ThemeChoice } from '@/components/ThemeChoice';
import { ToastOnMount } from '@/components/ToastOnMount';
import { loadScheduleCached } from '@/lib/data';
import { StoreError } from '@/lib/store';

export const metadata: Metadata = { title: 'Settings' };
export const instant = false;

const VERSION = process.env.APP_VERSION ?? '0.3.0';
const ENV = process.env.ENV ?? 'dev';

async function baseUrl(): Promise<string> {
    const fixed = (process.env.APP_URL ?? '').replace(/\/+$/, '');
    if (fixed) return fixed;
    const incoming = await headers();
    const host = incoming.get('x-forwarded-host') ?? incoming.get('host') ?? 'localhost:3000';
    const proto =
        incoming.get('x-forwarded-proto') ??
        (process.env.NODE_ENV === 'production' ? 'https' : 'http');
    return `${proto}://${host}`;
}

export default async function SettingsPage({
    searchParams,
}: {
    searchParams: Promise<{ saved?: string; rotated?: string }>;
}) {
    await io();
    const params = await searchParams;

    let stored;
    try {
        stored = await loadScheduleCached();
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }
    if (!stored) redirect('/setup');

    const rotation = stored.rotation;
    const origin = await baseUrl();
    const host = origin.replace(/^https?:\/\//, '');
    const path = `/calendar.ics?token=${stored.token}`;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])/.test(host) || host.endsWith('.localhost');

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 pb-10">
            {params.saved ? (
                <ToastOnMount message="Saved. The calendar link is unchanged." />
            ) : null}
            {params.rotated ? (
                <ToastOnMount message="New link made. The old one stopped working." />
            ) : null}

            <p className="eyebrow">Preferences</p>
            <h1 className="display mt-2 text-[clamp(2.5rem,8vw,3.25rem)] leading-[1.08]">
                Settings
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-ink">
                Change the loop, the shifts or the day it starts. Saved days keep their own times.
            </p>

            <section className="mt-9" aria-labelledby="theme-title">
                <h2 id="theme-title" className="display text-2xl">
                    Theme
                </h2>
                <div className="mt-3 max-w-sm">
                    <ThemeChoice />
                </div>
            </section>

            <RotationForm
                action={saveSettings}
                submitLabel="Save changes"
                initial={{
                    types: rotation.types,
                    cycle: rotation.cycle,
                    anchor: rotation.anchor,
                    timezone: rotation.timezone,
                }}
            />

            <FeedCard feedUrl={`${origin}${path}`} webcalUrl={`webcal://${host}${path}`} />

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
