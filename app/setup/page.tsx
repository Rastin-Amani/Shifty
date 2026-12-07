import { io } from 'next/cache';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { saveSetup } from '@/app/actions';
import { Logo } from '@/components/Logo';
import { Outage } from '@/components/Outage';
import { RotationForm } from '@/components/RotationForm';
import { ToastOnMount } from '@/components/ToastOnMount';
import { requireUser } from '@/lib/auth';
import { PRESETS } from '@/lib/schedule';
import { loadScheduleCached } from '@/lib/data';
import { StoreError } from '@/lib/store';

export const metadata: Metadata = { title: 'Set up' };
export const instant = false;

export default async function SetupPage({
    searchParams,
}: {
    searchParams: Promise<{ deleted?: string }>;
}) {
    await io();
    const params = await searchParams;
    const user = await requireUser();

    try {
        if (await loadScheduleCached(user.sub)) redirect('/');
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }

    const preset = PRESETS['3on2off'];
    const today = new Date().toISOString().slice(0, 10);

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-10 pb-12">
            {params.deleted ? <ToastOnMount message="Rota deleted." /> : null}

            <Logo className="text-lg" />

            <p className="eyebrow mt-8">Set up</p>
            <h1 className="display mt-2 max-w-xl text-[clamp(2.5rem,8vw,3.25rem)] leading-[1.08]">
                What does your <span className="hl">loop</span> look like?
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                Pick the shifts you work, then the days of the loop. Shifty repeats it from day 1
                and answers every date after that.
            </p>

            <RotationForm
                action={saveSetup}
                submitLabel="Create the rota"
                initial={{
                    types: preset.types,
                    cycle: preset.cycle,
                    anchor: today,
                    timezone: '',
                }}
            />
        </div>
    );
}
