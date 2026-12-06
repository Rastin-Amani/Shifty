'use client';

import { useSearchParams } from 'next/navigation';

import { MonthScreen } from './MonthScreen';
import type { ShiftyData } from '@/lib/types';

/** Reads `?m` and `?date` without making the month page request-time. */
export function MonthFromQuery({ data }: { data: ShiftyData }) {
    const params = useSearchParams();
    return <MonthScreen data={data} m={params.get('m')} date={params.get('date')} />;
}
