'use client';

import { useMemo } from 'react';

import { QueryLink } from './QueryLink';

import { MonthCalendar, MonthFooter } from './Calendar';
import { DaySheet } from './DaySheet';
import { Button } from '@/components/ui/button';
import { parseMonth } from '@/lib/schedule';
import { dayView, monthView } from '@/lib/view';
import type { ShiftyData } from '@/lib/types';

/** The month grid for `?m=…`, computed in the browser so the page can stay static. */
export function MonthScreen({
    data,
    m,
    date,
}: {
    data: ShiftyData;
    m: string | null;
    date: string | null;
}) {
    const { rotation, overrides, today, now } = data;
    let year = Number(today.slice(0, 4));
    let month = Number(today.slice(5, 7));
    if (m) {
        try {
            const parsed = parseMonth(m);
            year = parsed.year;
            month = parsed.month;
        } catch {
            /* fall back to this month */
        }
    }

    const selected = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
    /* Only a month change needs a new grid; opening or closing a day sheet
       leaves `view` as it was, so the memoised calendar skips a full repaint. */
    const view = useMemo(
        () => monthView(rotation, overrides, today, year, month),
        [rotation, overrides, today, year, month]
    );
    const sheet = selected ? dayView(selected, rotation, overrides, now) : null;
    const thisMonth = today.slice(0, 7);

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-4 pb-6">
            <MonthCalendar view={view} />

            {view.iso !== thisMonth ? (
                <div className="mt-3 text-center">
                    <Button asChild variant="chip">
                        <QueryLink href={`/month?m=${thisMonth}`}>Back to this month</QueryLink>
                    </Button>
                </div>
            ) : null}

            <MonthFooter view={view} types={rotation.types} />

            <p className="mt-6 text-[0.8125rem] leading-relaxed text-muted-ink">
                Tap a day to see it, or to change it. The loop repeats from day 1 and saved days
                always win.
            </p>

            {sheet && selected ? (
                <DaySheet
                    view={sheet}
                    timezone={rotation.timezone}
                    closeHref={`/month?m=${view.iso}`}
                />
            ) : null}
        </div>
    );
}
