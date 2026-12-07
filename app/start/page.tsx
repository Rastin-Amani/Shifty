import { io } from 'next/cache';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { Onboarding } from '@/components/Onboarding';
import { Outage } from '@/components/Outage';
import { requireUser } from '@/lib/auth';
import { loadScheduleCached } from '@/lib/data';
import { StoreError } from '@/lib/store';

export const metadata: Metadata = { title: 'Get started' };
export const instant = false;

export default async function StartPage() {
    await io();
    const user = await requireUser();

    try {
        if (await loadScheduleCached(user.sub)) redirect('/');
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }

    const today = new Date().toISOString().slice(0, 10);
    const firstName = user.name.split(/\s+/)[0] || 'there';

    return <Onboarding today={today} name={firstName} />;
}
