import { memo } from 'react';

import { QueryLink } from '@/components/QueryLink';

import { Button } from '@/components/ui/button';
import { dayLabel } from '@/lib/dates';
import { SHIFT_COLORS, type ShiftType } from '@/lib/schedule';
import type { Cell, MonthView } from '@/lib/view';

function shiftVar(index: number): string {
    return `var(--shift-${(index % SHIFT_COLORS.length) + 1})`;
}

export function Legend({ types }: { types: ShiftType[] }) {
    return (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {types.map((shift, index) => (
                <li key={shift.name} className="flex items-center gap-1.5 text-[0.8125rem]">
                    <span
                        className="h-2.5 w-2.5 border border-ink/40"
                        style={{ background: shiftVar(index) }}
                        aria-hidden="true"
                    />
                    {shift.name}
                </li>
            ))}
            <li className="flex items-center gap-1.5 text-[0.8125rem] text-muted-ink">
                <span className="h-2.5 w-2.5 border border-ink/40 bg-sheet" aria-hidden="true" />
                Off
            </li>
        </ul>
    );
}

export const MonthCalendar = memo(function MonthCalendar({ view }: { view: MonthView }) {
    return (
        <section aria-labelledby="month-title">
            <div className="mt-4 flex items-center justify-between gap-3">
                <Button asChild variant="outline" size="icon" className="border border-ink">
                    <QueryLink
                        href={`/month?m=${view.previousIso}`}
                        aria-label="Previous month"
                        scroll={false}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="size-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m14.5 6-6 6 6 6"
                            />
                        </svg>
                    </QueryLink>
                </Button>
                <h1 id="month-title" className="display min-w-0 text-center text-[2rem]">
                    {view.title}
                </h1>
                <Button asChild variant="outline" size="icon" className="border border-ink">
                    <QueryLink
                        href={`/month?m=${view.nextIso}`}
                        aria-label="Next month"
                        scroll={false}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="size-5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            aria-hidden="true"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 6 6 6-6 6" />
                        </svg>
                    </QueryLink>
                </Button>
            </div>

            <div
                className="mt-4 grid grid-cols-7 gap-1 text-center text-[0.75rem] text-muted-ink"
                aria-hidden="true"
            >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
                    <span key={label}>{label}</span>
                ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1">
                {view.weeks.map((week) =>
                    week.map((cell) => <DayCell key={cell.day} cell={cell} month={view.iso} />)
                )}
            </div>
        </section>
    );
});

function DayCell({ cell, month }: { cell: Cell; month: string }) {
    const tint =
        cell.work && cell.index !== null
            ? `color-mix(in oklab, ${shiftVar(cell.index)} 20%, var(--paper-3))`
            : undefined;
    return (
        <QueryLink
            href={`/month?m=${month}&date=${cell.day}`}
            scroll={false}
            aria-label={`${dayLabel(cell.day)}, ${cell.work ? cell.work.label : 'off'}`}
            className={`relative flex h-12 flex-col border border-ink/25 px-1.5 pt-1 sm:h-14 ${
                cell.isToday ? 'border-ink bg-fluoro text-fluoro-ink' : 'bg-sheet text-ink'
            } ${cell.inMonth ? '' : 'opacity-35'}`}
            style={cell.isToday ? undefined : { background: tint }}
        >
            <span className="figures text-[0.9375rem] leading-none">
                {Number(cell.day.slice(-2))}
            </span>
            {cell.work && cell.index !== null ? (
                <span
                    className="absolute inset-x-1.5 bottom-1.5 h-1.5"
                    style={{ background: shiftVar(cell.index) }}
                    aria-hidden="true"
                />
            ) : null}
        </QueryLink>
    );
}

export function MonthFooter({ view, types }: { view: MonthView; types: ShiftType[] }) {
    return (
        <section className="mt-5" aria-label="Month totals">
            <div className="sheet-flat grid grid-cols-3 divide-x divide-rule-2">
                <Stat value={String(view.stats.shifts)} label="shifts" />
                <Stat value={String(Math.round(view.stats.hours))} label="hours" />
                <Stat value={String(view.stats.daysOff)} label="days off" />
            </div>
            <div className="mt-5">
                <Legend types={types} />
            </div>
        </section>
    );
}

function Stat({ value, label }: { value: string; label: string }) {
    return (
        <div className="px-2 py-3 text-center">
            <p className="figures text-[1.375rem]">{value}</p>
            <p className="mt-1 text-[0.8125rem] text-muted-ink">{label}</p>
        </div>
    );
}
