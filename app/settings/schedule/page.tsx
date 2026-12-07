import { io } from 'next/cache';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { saveSettings } from '@/app/actions';
import { Outage } from '@/components/Outage';
import { RotationForm } from '@/components/RotationForm';
import { ToastOnMount } from '@/components/ToastOnMount';
import { requireUser } from '@/lib/auth';
import { loadScheduleCached } from '@/lib/data';
import { StoreError } from '@/lib/store';

export const metadata: Metadata = { title: 'Schedule' };
export const instant = false;

export default async function ScheduleSettingsPage({
    searchParams,
}: {
    searchParams: Promise<{ saved?: string }>;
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

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 pb-10">
            {params.saved ? <ToastOnMount message="Schedule saved." /> : null}

            <Link href="/settings" className="eyebrow inline-flex hover:text-ink">
                <span aria-hidden="true">←&nbsp;</span>Back to settings
            </Link>
            <h1 className="display mt-3 text-[clamp(2.5rem,8vw,3.25rem)] leading-[1.08]">
                Schedule
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-ink">
                The loop, its shifts and the day it starts. Saved days keep their own times.
            </p>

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
        </div>
    );
}
