/**
 * Pure shift-rotation model: one loop, one anchor, per-day overrides.
 *
 * No I/O and no framework imports, so every screen and the calendar feed
 * resolve days through the same functions.
 */

import {
    addDays,
    dayDiff,
    daysInMonth,
    isTimeZone,
    isoDayIn,
    monthGrid,
    pad,
    parseIsoDate,
    zonedToUtc,
} from './dates.ts';

export const MAX_TYPE_NAME = 24;
export const MAX_CYCLE = 60;
export const SCAN_DAYS = 400;

export const SHIFT_COLORS = [
    '#3ba6f1',
    '#1c1917',
    '#b08968',
    '#64748b',
    '#8a7f9e',
    '#a8a29e',
] as const;

/** A validation error safe to show to the user. */
export class ScheduleError extends Error {
    override name = 'ScheduleError';
}

/** "HH:MM", 24-hour. `nextDay` starts the block on the day after its label,
    for a 00:00 night shift the rota lists under the day before. */
export type ShiftType = { name: string; start: string; end: string; nextDay?: boolean };

export type Rotation = {
    types: ShiftType[];
    /** One entry per loop day: an index into `types`, or null for a day off. */
    cycle: (number | null)[];
    /** Day 1 of the loop, `YYYY-MM-DD`. */
    anchor: string;
    timezone: string;
};

export type Override = {
    kind: 'off' | 'shift';
    label?: string;
    start?: string;
    end?: string;
};

/** A resolved shift as an instant range. */
export type Work = { label: string; start: number; end: number };

export type MonthStats = { shifts: number; hours: number; daysOff: number };

export type Preset = { label: string; types: ShiftType[]; cycle: (number | null)[] };

export function shiftColor(index: number | null | undefined): string | null {
    if (index === null || index === undefined) return null;
    return SHIFT_COLORS[index % SHIFT_COLORS.length];
}

export function shiftHours(work: Work): number {
    return Math.round(((work.end - work.start) / 3_600_000) * 100) / 100;
}

export function isOvernight(type: ShiftType): boolean {
    return type.end <= type.start;
}

function build(
    label: string,
    day: string,
    start: string,
    end: string,
    timezone: string,
    nextDay = false
): Work {
    const base = nextDay ? addDays(day, 1) : day;
    const begins = zonedToUtc(base, start, timezone);
    let ends = zonedToUtc(base, end, timezone);
    if (ends <= begins) ends = zonedToUtc(addDays(base, 1), end, timezone);
    return { label, start: begins, end: ends };
}

function loopIndex(day: string, rotation: Rotation): number {
    const length = rotation.cycle.length;
    return ((dayDiff(rotation.anchor, day) % length) + length) % length;
}

export function workFor(
    day: string,
    rotation: Rotation,
    overrides: Record<string, Override> = {}
): Work | null {
    const override = overrides[day];
    if (override) {
        if (override.kind === 'off') return null;
        if (!override.start || !override.end) {
            throw new ScheduleError('A shift override needs a start and an end.');
        }
        /* A saved day is a snapshot, so a night that starts the next day
           keeps that offset when its label and times still match the type. */
        const source = rotation.types.find(
            (type) =>
                type.name === override.label &&
                type.start === override.start &&
                type.end === override.end
        );
        return build(
            override.label ?? '',
            day,
            override.start,
            override.end,
            rotation.timezone,
            source?.nextDay === true
        );
    }
    if (rotation.cycle.length === 0) return null;
    const typeIndex = rotation.cycle[loopIndex(day, rotation)];
    if (typeIndex === null || typeIndex === undefined) return null;
    const type = rotation.types[typeIndex];
    if (!type) return null;
    return build(type.name, day, type.start, type.end, rotation.timezone, type.nextDay === true);
}

export function nextShift(
    after: number,
    rotation: Rotation,
    overrides: Record<string, Override> = {}
): Work | null {
    const day = isoDayIn(after, rotation.timezone);
    for (let offset = 0; offset <= SCAN_DAYS; offset += 1) {
        const work = workFor(addDays(day, offset), rotation, overrides);
        if (work && work.start > after) return work;
    }
    return null;
}

export function current(
    at: number,
    rotation: Rotation,
    overrides: Record<string, Override> = {}
): Work | null {
    const day = isoDayIn(at, rotation.timezone);
    for (const offset of [-1, 0]) {
        const work = workFor(addDays(day, offset), rotation, overrides);
        if (work && work.start <= at && at < work.end) return work;
    }
    return null;
}

export function events(
    startDay: string,
    endDay: string,
    rotation: Rotation,
    overrides: Record<string, Override> = {}
): Work[] {
    const works: Work[] = [];
    for (let day = startDay; day <= endDay; day = addDays(day, 1)) {
        const work = workFor(day, rotation, overrides);
        if (work) works.push(work);
    }
    return works;
}

export function monthStats(
    year: number,
    month: number,
    rotation: Rotation,
    overrides: Record<string, Override> = {}
): MonthStats {
    let shifts = 0;
    let hours = 0;
    for (let day = 1; day <= daysInMonth(year, month); day += 1) {
        const work = workFor(`${year}-${pad(month)}-${pad(day)}`, rotation, overrides);
        if (work) {
            shifts += 1;
            hours += shiftHours(work);
        }
    }
    return {
        shifts,
        hours: Math.round(hours * 100) / 100,
        daysOff: daysInMonth(year, month) - shifts,
    };
}

export function weeksOf(year: number, month: number): string[][] {
    return monthGrid(year, month);
}

/** The shift a resolved day came from, for its colour. */
export function shiftIndex(
    day: string,
    rotation: Rotation,
    overrides: Record<string, Override>,
    work: Work | null
): number | null {
    if (!work) return null;
    /* An override, a dates-only rotation, or the morning after a next-day
       night has no type on this label day; fall back to the shift's name. */
    if (
        overrides[day] ||
        rotation.cycle.length === 0 ||
        rotation.cycle[loopIndex(day, rotation)] == null
    ) {
        const found = rotation.types.findIndex((type) => type.name === work.label);
        return found < 0 ? null : found;
    }
    return rotation.cycle[loopIndex(day, rotation)] ?? null;
}

// ── Presets (data, never a code branch) ────────────────────────────────────

export const PRESETS: Record<string, Preset> = {
    '3on2off': {
        label: '3 on, 2 off',
        types: [
            { name: 'Morning', start: '08:00', end: '16:00' },
            { name: 'Mid', start: '16:00', end: '00:00' },
            { name: 'Night', start: '00:00', end: '08:00', nextDay: true },
        ],
        cycle: [0, 1, 2, null, null],
    },
    '2on2off': {
        label: '2 on, 2 off',
        types: [{ name: 'Day', start: '07:00', end: '19:00' }],
        cycle: [0, 0, null, null],
    },
    '4on4off': {
        label: '4 on, 4 off',
        types: [
            { name: 'Day', start: '07:00', end: '19:00' },
            { name: 'Night', start: '19:00', end: '07:00' },
        ],
        cycle: [0, 0, 1, 1, null, null, null, null],
    },
    '5on2off': {
        label: '5 on, 2 off',
        types: [{ name: 'Day', start: '09:00', end: '17:00' }],
        cycle: [0, 0, 0, 0, 0, null, null],
    },
};

// ── Validation (trust boundary; messages are shown to the user) ─────────────

export function parseTime(value: string): string {
    const text = value.trim();
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(text)) {
        throw new ScheduleError('Times must look like 22:00.');
    }
    return text;
}

export function parseDate(value: string): string {
    try {
        return parseIsoDate(value.trim());
    } catch {
        throw new ScheduleError('Enter a valid date.');
    }
}

export function parseMonth(value: string): { year: number; month: number } {
    const match = /^(\d{4})-([01]\d)$/.exec(value.trim());
    const month = Number(match?.[2]);
    if (!match || month < 1 || month > 12) {
        throw new ScheduleError('Months must look like 2026-12.');
    }
    return { year: Number(match[1]), month };
}

export function makeType(name: string, start: string, end: string, nextDay = false): ShiftType {
    const label = name.split(/\s+/).filter(Boolean).join(' ');
    if (!label) throw new ScheduleError('Give every shift a name.');
    if (label.length > MAX_TYPE_NAME) {
        throw new ScheduleError(`Shift names are limited to ${MAX_TYPE_NAME} characters.`);
    }
    const begins = parseTime(start);
    const ends = parseTime(end);
    if (begins === ends) {
        throw new ScheduleError(
            "A shift's end must differ from its start. For an overnight shift, make the end earlier than the start."
        );
    }
    return { name: label, start: begins, end: ends, ...(nextDay ? { nextDay: true } : {}) };
}

function readBuilder(raw: string): { types: unknown[]; cycle: unknown[] } {
    let data: unknown;
    try {
        data = JSON.parse(raw || '{}');
    } catch {
        throw new ScheduleError('The loop could not be read. Please try again.');
    }
    if (typeof data !== 'object' || data === null) {
        throw new ScheduleError('The loop could not be read. Please try again.');
    }
    const record = data as Record<string, unknown>;
    const types = Array.isArray(record.types) ? record.types : [];
    const cycle = Array.isArray(record.cycle) ? record.cycle : [];
    return { types, cycle };
}

/** Turn the submitted form into a rotation, or throw a message the UI can show. */
export function rotationFromInput(anchor: string, timezone: string, builder: string): Rotation {
    const day = parseDate(anchor);
    const zone = timezone.trim();
    if (!isTimeZone(zone)) {
        throw new ScheduleError('Unknown timezone. Use a name like Europe/Berlin.');
    }
    const { types: rawTypes, cycle: rawCycle } = readBuilder(builder);
    if (rawTypes.length > SHIFT_COLORS.length) {
        throw new ScheduleError(`Use at most ${SHIFT_COLORS.length} shift types.`);
    }
    if (rawCycle.length > MAX_CYCLE) {
        throw new ScheduleError(`A loop can hold at most ${MAX_CYCLE} days.`);
    }

    const types = rawTypes.map((entry) => {
        if (typeof entry !== 'object' || entry === null) {
            throw new ScheduleError('A shift type is invalid.');
        }
        const shift = entry as Record<string, unknown>;
        return makeType(
            String(shift.name ?? ''),
            String(shift.start ?? ''),
            String(shift.end ?? ''),
            shift.nextDay === true
        );
    });

    if (types.length === 0 && rawCycle.length > 0) {
        throw new ScheduleError('Add at least one shift type before using a loop.');
    }

    const cycle = rawCycle.map((entry) => {
        if (entry === null || entry === '' || entry === 'off' || entry === undefined) return null;
        const index = Number(entry);
        if (!Number.isInteger(index)) throw new ScheduleError('A loop day is invalid.');
        if (index < 0 || index >= types.length) {
            throw new ScheduleError('A loop day points at a missing shift.');
        }
        return index;
    });

    return { types, cycle, anchor: day, timezone: zone };
}
