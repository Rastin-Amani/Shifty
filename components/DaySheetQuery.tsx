'use client';

import { useSearchParams } from 'next/navigation';

import { DaySheet } from './DaySheet';
import type { Override, Rotation } from '@/lib/schedule';
import { dayView } from '@/lib/view';

/** Opens the day sheet for `?date=…`; the page itself stays prerendered. */
export function DaySheetQuery({
    rotation,
    overrides,
    now,
    closeHref,
}: {
    rotation: Rotation;
    overrides: Record<string, Override>;
    now: number;
    closeHref: string;
}) {
    const params = useSearchParams();
    const date = params.get('date');
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

    return (
        <DaySheet
            view={dayView(date, rotation, overrides, now)}
            timezone={rotation.timezone}
            closeHref={closeHref}
        />
    );
}
