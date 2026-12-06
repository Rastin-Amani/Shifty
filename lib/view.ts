/** View models: the one place a page turns a rotation into what it renders. */

import { addDays, monthLabel, pad, todayIn, zonedToUtc } from './dates.ts';
import {
    current,
    nextShift,
    shiftColor,
    shiftHours,
    shiftIndex,
    weeksOf,
    workFor,
    type MonthStats,
    type Override,
    type Rotation,
    type ShiftType,
    type Work,
} from './schedule.ts';

export type Cell = {
    day: string;
    work: Work | null;
    color: string | null;
    index: number | null;
    inMonth: boolean;
    isToday: boolean;
};

export function cellFor(
    day: string,
    rotation: Rotation,
    overrides: Record<string, Override>,
    today: string,
    year?: number,
    month?: number
): Cell {
    const work = workFor(day, rotation, overrides);
    const index = shiftIndex(day, rotation, overrides, work);
    const [cellYear, cellMonth] = day.split('-').map(Number);
    return {
        day,
        work,
        color: shiftColor(index),
        index,
        inMonth: year === undefined || (cellYear === year && cellMonth === month),
        isToday: day === today,
    };
}

export type MonthView = {
    year: number;
    month: number;
    title: string;
    iso: string;
    previousIso: string;
    nextIso: string;
    weeks: Cell[][];
    stats: MonthStats;
    firstDay: string;
    lastDay: string;
};

function monthIso(year: number, month: number): string {
    return `${year}-${pad(month)}`;
}

function monthShift(year: number, month: number, delta: number): [number, number] {
    const index = year * 12 + (month - 1) + delta;
    return [Math.floor(index / 12), (index % 12) + 1];
}

export function monthView(
    rotation: Rotation,
    overrides: Record<string, Override>,
    today: string,
    year: number,
    month: number
): MonthView {
    const grid = weeksOf(year, month);
    const weeks = grid.map((week) =>
        week.map((day) => cellFor(day, rotation, overrides, today, year, month))
    );
    /* The stats need the same resolved days the grid already has. Walk the
       cells instead of resolving every date a second time. */
    const stats: MonthStats = { shifts: 0, hours: 0, daysOff: 0 };
    for (const cell of weeks.flat()) {
        if (!cell.inMonth) continue;
        if (cell.work) {
            stats.shifts += 1;
            stats.hours += shiftHours(cell.work);
        } else {
            stats.daysOff += 1;
        }
    }
    stats.hours = Math.round(stats.hours * 100) / 100;
    const [previousYear, previousMonth] = monthShift(year, month, -1);
    const [nextYear, nextMonth] = monthShift(year, month, 1);
    return {
        year,
        month,
        title: monthLabel(year, month),
        iso: monthIso(year, month),
        previousIso: monthIso(previousYear, previousMonth),
        nextIso: monthIso(nextYear, nextMonth),
        weeks,
        stats,
        firstDay: grid[0][0],
        lastDay: grid[grid.length - 1][6],
    };
}

export type DayView = {
    day: string;
    work: Work | null;
    next: Work | null;
    hours: number;
    selected: string;
    types: ShiftType[];
    isOverridden: boolean;
    index: number | null;
    color: string | null;
    /** The saved day a type cannot describe, opened in the custom editor. */
    custom: { label: string; start: string; end: string } | null;
};

export function dayView(
    day: string,
    rotation: Rotation,
    overrides: Record<string, Override>,
    now: number
): DayView {
    const work = workFor(day, rotation, overrides);
    const following = work
        ? null
        : nextShift(zonedToUtc(addDays(day, 1), '00:00', rotation.timezone), rotation, overrides);
    const index = shiftIndex(day, rotation, overrides, work);
    const override = overrides[day];
    const type = index === null ? undefined : rotation.types[index];
    /* A saved day whose name or times no longer match the type (or that had
       custom times all along, like 14:00–22:00) reopens in the custom editor
       instead of showing a type it would overwrite on save. */
    const custom =
        override?.kind === 'shift' &&
        override.start &&
        override.end &&
        (!type || override.start !== type.start || override.end !== type.end)
            ? { label: override.label ?? '', start: override.start, end: override.end }
            : null;
    return {
        day,
        work,
        next: following,
        hours: work ? shiftHours(work) : 0,
        selected: work === null ? 'off' : custom ? 'custom' : index === null ? '' : String(index),
        types: rotation.types,
        isOverridden: day in overrides,
        index,
        color: shiftColor(index),
        custom,
    };
}

export type Hero = {
    kind: 'on' | 'later' | 'off' | 'empty';
    work: Work | null;
    next: Work | null;
    color: string | null;
    hours: number;
};

export function hero(rotation: Rotation, overrides: Record<string, Override>, now: number): Hero {
    const today = todayIn(rotation.timezone, now);
    const inProgress = current(now, rotation, overrides);
    const todayWork = workFor(today, rotation, overrides);
    /* Only a shift that has not begun yet can be "later". Once today's shift
       has ended the board is off, or it would promise a start that is already
       in the past and read "Starts in now" all evening. */
    const upcoming = todayWork && todayWork.start > now ? todayWork : null;
    const work = inProgress ?? upcoming;
    const kind = inProgress
        ? 'on'
        : upcoming
          ? 'later'
          : rotation.cycle.length === 0 && Object.keys(overrides).length === 0
            ? 'empty'
            : 'off';
    const index = work
        ? shiftIndex(todayIn(rotation.timezone, work.start), rotation, overrides, work)
        : null;
    return {
        kind,
        work,
        next: nextShift(now, rotation, overrides),
        color: shiftColor(index),
        hours: work ? shiftHours(work) : 0,
    };
}
