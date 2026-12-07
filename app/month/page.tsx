import { io } from 'next/cache';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { MonthFromQuery } from '@/components/MonthFromQuery';
import { MonthScreen } from '@/components/MonthScreen';
import { Outage } from '@/components/Outage';
import { requireUser } from '@/lib/auth';
import { StoreError } from '@/lib/store';
import { loadShifty } from '@/lib/data';

export const metadata: Metadata = { title: 'Month' };
export const instant = false;

export default async function MonthPage() {
    await io();
    const user = await requireUser();
    let data;
    try {
        data = await loadShifty(user.sub);
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }
    if (!data) redirect('/start');

    return (
        <Suspense fallback={<MonthScreen data={data} m={null} date={null} />}>
            <MonthFromQuery data={data} />
        </Suspense>
    );
}
