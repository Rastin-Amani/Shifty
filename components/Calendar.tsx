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
                <li key={shift.name} className="flex items-center gap-1.5 text-xs">
                    <span
                        className="size-2 rounded-full"
                        style={{ background: shiftVar(index) }}
                        aria-hidden="true"
                    />
                    {shift.name}
                </li>
            ))}
            <li className="flex items-center gap-1.5 text-xs text-muted-ink">
                <span className="size-2 rounded-full border border-rule" aria-hidden="true" />
                Off
            </li>
        </ul>
    );
}

export const MonthCalendar = memo(function MonthCalendar({ view }: { view: MonthView }) {
    return (
        <section aria-labelledby="month-title">
            <div className="mt-2 flex items-center justify-between gap-3">
                <Button asChild variant="outline" size="icon">
                    <QueryLink
                        href={`/month?m=${view.previousIso}`}
                        aria-label="Previous month"
                        scroll={false}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="size-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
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
                <div className="min-w-0 text-center">
                    <p className="eyebrow">Month</p>
                    <h1 id="month-title" className="display mt-1 truncate text-2xl sm:text-[2rem]">
                        {view.title}
                    </h1>
                </div>
                <Button asChild variant="outline" size="icon">
                    <QueryLink
                        href={`/month?m=${view.nextIso}`}
                        aria-label="Next month"
                        scroll={false}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            className="size-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            aria-hidden="true"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 6 6 6-6 6" />
                        </svg>
                    </QueryLink>
                </Button>
            </div>

            <div className="sheet mt-6 overflow-hidden">
                <div className="grid grid-cols-7 border-b border-rule-2 bg-paper-2 py-2 text-center text-[0.6875rem] font-medium tracking-[0.06em] text-muted-ink uppercase">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
                        <span key={label}>{label}</span>
                    ))}
                </div>

                <div className="grid grid-cols-7 gap-px bg-rule-2">
                    {view.weeks.map((week) =>
                        week.map((cell) => <DayCell key={cell.day} cell={cell} month={view.iso} />)
                    )}
                </div>
            </div>
        </section>
    );
});

function DayCell({ cell, month }: { cell: Cell; month: string }) {
    return (
        <QueryLink
            href={`/month?m=${month}&date=${cell.day}`}
            scroll={false}
            aria-label={`${dayLabel(cell.day)}, ${cell.work ? cell.work.label : 'off'}`}
            className={`relative flex min-h-[3.25rem] flex-col px-1.5 pt-1.5 pb-2 sm:min-h-[3.75rem] ${
                cell.isToday ? 'bg-wash' : 'bg-sheet'
            } ${cell.inMonth ? '' : 'opacity-40'}`}
        >
            <span
                className={`figures text-sm leading-none ${
                    cell.isToday ? 'font-semibold text-ink' : ''
                }`}
            >
                {Number(cell.day.slice(-2))}
            </span>
            {cell.work && cell.index !== null ? (
                <span
                    className="mt-auto h-1 w-5 rounded-full"
                    style={{ background: shiftVar(cell.index) }}
                    aria-hidden="true"
                />
            ) : null}
        </QueryLink>
    );
}

export function MonthFooter({ view, types }: { view: MonthView; types: ShiftType[] }) {
    return (
        <section className="mt-6" aria-label="Month totals">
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
        <div className="px-2 py-4 text-center">
            <p className="figures text-xl">{value}</p>
            <p className="mt-1 text-xs text-muted-ink">{label}</p>
        </div>
    );
}
