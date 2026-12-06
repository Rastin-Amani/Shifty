import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { MonthFromQuery } from '@/components/MonthFromQuery';
import { MonthScreen } from '@/components/MonthScreen';
import { Outage } from '@/components/Outage';
import { StoreError } from '@/lib/store';
import { loadShifty } from '@/lib/data';

export const metadata: Metadata = { title: 'Month' };
export const instant = false;

export default async function MonthPage() {
    let data;
    try {
        data = await loadShifty();
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }
    if (!data) redirect('/setup');

    return (
        <Suspense fallback={<MonthScreen data={data} m={null} date={null} />}>
            <MonthFromQuery data={data} />
        </Suspense>
    );
}
