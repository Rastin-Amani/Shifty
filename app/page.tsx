import { io } from 'next/cache';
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
import { requireUser } from '@/lib/auth';
import { addDays, dayLabel, hoursLabel, longDate, todayIn, timeRange } from '@/lib/dates';
import { SHIFT_COLORS } from '@/lib/schedule';
import { StoreError } from '@/lib/store';
import { cellFor, hero } from '@/lib/view';

// The root segment's title template does not reach its own page, so name it in full.
export const metadata: Metadata = { title: { absolute: 'Today | Shifty' } };
// The URL only opens a sheet or a month, both rendered in the browser.
export const instant = false;

function shiftVar(index: number): string {
    return `var(--shift-${(index % SHIFT_COLORS.length) + 1})`;
}

export default async function TodayPage() {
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

    const { rotation, overrides, now, today } = data;
    const board = hero(rotation, overrides, now);
    const nextDays = Array.from({ length: 6 }, (_, index) =>
        cellFor(addDays(today, index + 1), rotation, overrides, today)
    );
    const scale = 'display text-[clamp(2.5rem,8vw,3.25rem)] leading-[1.08]';

    return (
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 pb-10">
            <Suspense fallback={null}>
                <QueryToasts flags={{ welcome: { message: 'Rota saved. Today is ready.' } }} />
            </Suspense>

            <p className="eyebrow">{longDate(today)}</p>

            {board.kind === 'empty' ? (
                <>
                    <h1 className={`${scale} mt-3`}>
                        Nothing on the <span className="hl">rota</span> yet.
                    </h1>
                    <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                        Build a loop once, or add single days as you go. Shifty answers every date
                        after that.
                    </p>
                    <Button asChild className="mt-6">
                        <Link href="/settings">Set up the rota</Link>
                    </Button>
                </>
            ) : (
                <>
                    <h1 className={`${scale} mt-3`}>
                        {board.work ? (
                            <>
                                You&apos;re on <span className="hl">{board.work.label}</span>.
                            </>
                        ) : (
                            <>
                                You&apos;re <span className="hl">off</span> today.
                            </>
                        )}
                    </h1>
                    <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-ink">
                        {board.kind === 'on'
                            ? 'The shift is running now.'
                            : board.kind === 'later'
                              ? 'Today’s shift has not started yet.'
                              : 'No shift on today’s date.'}
                    </p>

                    <section className="sheet-float mt-6 p-5 sm:p-6" aria-labelledby="today-title">
                        <div className="flex items-center justify-between gap-3">
                            <p id="today-title" className="eyebrow">
                                {board.work ? 'Today’s shift' : 'Today'}
                            </p>
                            <QueryLink
                                href={`/?date=${today}`}
                                scroll={false}
                                className="-my-2 inline-block py-2 text-xs font-medium text-muted-ink underline decoration-1 underline-offset-4 hover:text-ink"
                            >
                                Edit day
                            </QueryLink>
                        </div>

                        {board.work ? (
                            <div className="mt-4">
                                <div className="flex items-stretch gap-3">
                                    <span
                                        className="w-1 shrink-0 rounded-full"
                                        style={{
                                            background: board.color ?? 'var(--shift-1)',
                                        }}
                                        aria-hidden="true"
                                    />
                                    <div className="min-w-0">
                                        <p className="figures text-[1.75rem] leading-none sm:text-[2rem]">
                                            {timeRange(
                                                board.work.start,
                                                board.work.end,
                                                rotation.timezone
                                            )}
                                        </p>
                                        <p className="mt-2 text-sm">
                                            {board.kind === 'on' ? (
                                                <Countdown
                                                    target={board.work.end}
                                                    prefix="Ends in"
                                                    now={now}
                                                />
                                            ) : (
                                                <Countdown
                                                    target={board.work.start}
                                                    prefix="Starts in"
                                                    now={now}
                                                />
                                            )}
                                        </p>
                                    </div>
                                </div>
                                <p className="mt-4 border-t border-rule-2 pt-3 text-xs text-muted-ink">
                                    {hoursLabel(board.hours)} on the clock
                                </p>
                            </div>
                        ) : (
                            <p className="mt-4 text-sm leading-relaxed">
                                {board.next ? (
                                    <>
                                        Back{' '}
                                        {dayLabel(todayIn(rotation.timezone, board.next.start))}:{' '}
                                        <span className="font-medium">{board.next.label}</span>{' '}
                                        <span className="figures text-muted-ink">
                                            {timeRange(
                                                board.next.start,
                                                board.next.end,
                                                rotation.timezone
                                            )}
                                        </span>
                                        .
                                    </>
                                ) : (
                                    <span className="text-muted-ink">Nothing scheduled ahead.</span>
                                )}
                            </p>
                        )}
                    </section>
                </>
            )}

            <section className="mt-10" aria-labelledby="next-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="next-title" className="display text-2xl">
                        Next up
                    </h2>
                    <Button asChild variant="ghost" size="sm" className="px-0">
                        <Link href="/month">Full month</Link>
                    </Button>
                </div>

                <ol className="sheet mt-3 px-4">
                    {nextDays.map((cell) => (
                        <li key={cell.day}>
                            <QueryLink
                                href={`/?date=${cell.day}`}
                                scroll={false}
                                className="flex items-center gap-3 border-b border-rule-2 py-3.5 last:border-b-0"
                            >
                                <span className="w-20 shrink-0 text-xs text-muted-ink">
                                    {dayLabel(cell.day)}
                                </span>
                                <span
                                    className="h-7 w-1 shrink-0 rounded-full"
                                    style={{
                                        background:
                                            cell.index !== null
                                                ? shiftVar(cell.index)
                                                : 'var(--rule)',
                                    }}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="display block truncate text-lg">
                                        {cell.work ? cell.work.label : 'Off'}
                                    </span>
                                    <span className="figures block text-xs text-muted-ink">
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
                                    className="size-4 shrink-0 text-ash"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.6"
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
