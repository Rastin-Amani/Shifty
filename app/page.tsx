import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { DaySheetQuery } from '@/components/DaySheetQuery';
import { Outage } from '@/components/Outage';
import { QueryLink } from '@/components/QueryLink';
import { QueryToasts } from '@/components/QueryToasts';
import { Button } from '@/components/ui/button';
import { Countdown } from '@/components/Countdown';
import { loadShifty } from '@/lib/data';
import { addDays, dayLabel, longDate, todayIn, timeRange } from '@/lib/dates';
import { SHIFT_COLORS } from '@/lib/schedule';
import { StoreError } from '@/lib/store';
import { cellFor, hero } from '@/lib/view';

// The root segment's title template does not reach its own page, so name it in full.
export const metadata: Metadata = { title: { absolute: 'Today | Shifty' } };
// The URL only opens a sheet or a month, both rendered in the browser.
export const instant = false;

export default async function TodayPage() {
    let data;
    try {
        data = await loadShifty();
    } catch (error) {
        if (error instanceof StoreError) return <Outage message={error.message} />;
        throw error;
    }
    if (!data) redirect('/setup');

    const { rotation, overrides, now, today } = data;
    const board = hero(rotation, overrides, now);
    const working = board.kind === 'on' || board.kind === 'later';
    const nextDays = Array.from({ length: 6 }, (_, index) =>
        cellFor(addDays(today, index + 1), rotation, overrides, today)
    );

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-5 pb-6">
            <Suspense fallback={null}>
                <QueryToasts flags={{ welcome: { message: 'Rota saved. Today is ready.' } }} />
            </Suspense>

            <p className="text-[0.9375rem] text-muted-ink">{longDate(today)}</p>

            {board.kind === 'empty' ? (
                <>
                    <h1 className="display mt-2 text-[3.5rem]">No shifts yet</h1>
                    <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-ink">
                        Build a loop once, or add single days as you go.
                    </p>
                    <Button asChild className="mt-4">
                        <Link href="/settings">Set up the rota</Link>
                    </Button>
                </>
            ) : (
                <section
                    className={`${working ? 'sheet-fluoro' : 'sheet'} mt-3 p-4`}
                    aria-labelledby="today-title"
                >
                    <div className="flex items-start justify-between gap-3">
                        <p className="text-[0.8125rem]">Today</p>
                        <QueryLink
                            href={`/?date=${today}`}
                            className="-my-3 inline-block py-3 text-[0.8125rem] underline underline-offset-4"
                            scroll={false}
                        >
                            Edit day
                        </QueryLink>
                    </div>

                    <h1 id="today-title" className="display mt-1 text-[3.5rem] sm:text-[4.5rem]">
                        {board.work ? board.work.label : 'Off'}
                    </h1>

                    {board.work ? (
                        <>
                            <p className="figures mt-2 text-[1.75rem]">
                                {timeRange(board.work.start, board.work.end, rotation.timezone)}
                            </p>
                            <p className="mt-2 text-[0.9375rem]">
                                {board.kind === 'on' ? (
                                    <Countdown target={board.work.end} prefix="Ends in" now={now} />
                                ) : (
                                    <Countdown
                                        target={board.work.start}
                                        prefix="Starts in"
                                        now={now}
                                    />
                                )}
                            </p>
                        </>
                    ) : (
                        <p className="mt-2 text-[0.9375rem] leading-relaxed">
                            {board.next ? (
                                <>
                                    Back {dayLabel(todayIn(rotation.timezone, board.next.start))}:{' '}
                                    {board.next.label}{' '}
                                    <span className="figures">
                                        {timeRange(
                                            board.next.start,
                                            board.next.end,
                                            rotation.timezone
                                        )}
                                    </span>
                                    .
                                </>
                            ) : (
                                'Nothing scheduled ahead.'
                            )}
                        </p>
                    )}
                </section>
            )}

            <section className="mt-8" aria-labelledby="next-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="next-title" className="display text-[1.75rem]">
                        Next up
                    </h2>
                    <Button asChild variant="ghost" size="sm" className="px-0">
                        <Link href="/month">Full month</Link>
                    </Button>
                </div>

                <ol className="mt-2 border-t border-ink/30">
                    {nextDays.map((cell) => (
                        <li key={cell.day}>
                            <QueryLink
                                href={`/?date=${cell.day}`}
                                scroll={false}
                                className="flex items-center gap-3 border-b border-ink/30 py-3"
                            >
                                <span className="w-20 shrink-0 text-[0.8125rem] text-muted-ink">
                                    {dayLabel(cell.day)}
                                </span>
                                <span
                                    className="h-8 w-1.5 shrink-0 border border-ink/30"
                                    style={
                                        cell.index !== null
                                            ? {
                                                  background: `var(--shift-${(cell.index % SHIFT_COLORS.length) + 1})`,
                                              }
                                            : undefined
                                    }
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="display block truncate text-[1.375rem]">
                                        {cell.work ? cell.work.label : 'Off'}
                                    </span>
                                    <span className="figures block text-[0.875rem] text-muted-ink">
                                        {cell.work
                                            ? timeRange(
                                                  cell.work.start,
                                                  cell.work.end,
                                                  rotation.timezone
                                              )
                                            : 'Nothing on'}
                                    </span>
                                </span>
                                <svg
                                    viewBox="0 0 24 24"
                                    className="size-4 shrink-0 text-muted-ink"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="m9.5 6 6 6-6 6"
                                    />
                                </svg>
                            </QueryLink>
                        </li>
                    ))}
                </ol>
            </section>

            <Suspense fallback={null}>
                <DaySheetQuery rotation={rotation} overrides={overrides} now={now} closeHref="/" />
            </Suspense>
        </div>
    );
}
