import assert from 'node:assert/strict';
import test from 'node:test';

import { addDays, dayLabel, monthGrid, zonedToUtc } from './dates.ts';
import {
    PRESETS,
    ScheduleError,
    current,
    events,
    makeType,
    monthStats,
    nextShift,
    rotationFromInput,
    shiftColor,
    shiftHours,
    workFor,
    type Override,
    type Rotation,
} from './schedule.ts';

const PRESET = PRESETS['3on2off'];

function rotation(overrides: Partial<Rotation> = {}): Rotation {
    return {
        types: PRESET.types,
        cycle: PRESET.cycle,
        anchor: '2026-12-01',
        timezone: 'UTC',
        ...overrides,
    };
}

const builder = JSON.stringify({ types: PRESET.types, cycle: PRESET.cycle });

test('anchor day is day one of the loop', () => {
    const plan = rotation();

    assert.equal(workFor('2026-12-01', plan)?.label, 'Morning');
    assert.equal(workFor('2026-12-02', plan)?.label, 'Mid');
    assert.equal(workFor('2026-12-03', plan)?.label, 'Night');
    assert.equal(workFor('2026-12-04', plan), null);
    assert.equal(workFor('2026-12-05', plan), null);
    assert.equal(workFor('2026-12-06', plan)?.label, 'Morning');
});

test('the loop repeats for any length and any anchor', () => {
    const plan = rotation({ anchor: '2026-11-27' });

    // 27 Nov is day 1, so 30 Nov is day 4 (off) and 1 Dec is day 5 (off).
    assert.equal(workFor('2026-11-27', plan)?.label, 'Morning');
    assert.equal(workFor('2026-11-30', plan), null);
    assert.equal(workFor('2026-12-02', plan)?.label, 'Morning');
});

test('days before the anchor still resolve', () => {
    const plan = rotation();

    // 28 Nov is three days before the anchor, so it is loop day 3 (Night).
    assert.equal(workFor('2026-11-28', plan)?.label, 'Night');
    assert.equal(workFor('2026-11-26', plan)?.label, 'Morning');
    assert.equal(workFor('2026-11-30', plan), null);
});

test('a shift ending at midnight belongs to the day it starts', () => {
    const work = workFor('2026-12-02', rotation());

    assert.ok(work);
    assert.equal(shiftHours(work), 8);
    assert.equal(new Date(work.end).toISOString(), '2026-12-03T00:00:00.000Z');
});

test('hours are counted once on the start day', () => {
    const stats = monthStats(2026, 12, rotation());

    assert.deepEqual(stats, { shifts: 19, hours: 152, daysOff: 12 });
});

test('an override wins over the loop', () => {
    const overrides: Record<string, Override> = {
        '2026-12-01': { kind: 'off' },
        '2026-12-04': { kind: 'shift', label: 'Cover', start: '09:00', end: '17:00' },
    };

    assert.equal(workFor('2026-12-01', rotation(), overrides), null);
    const cover = workFor('2026-12-04', rotation(), overrides);
    assert.equal(cover?.label, 'Cover');
    assert.equal(shiftHours(cover), 8);
    assert.equal(monthStats(2026, 12, rotation(), overrides).shifts, 19);
});

test('a dates-only rotation (empty cycle) has no repeating days', () => {
    const plan = rotation({ cycle: [] });

    assert.equal(workFor('2026-12-01', plan), null);
    assert.equal(
        workFor('2026-12-01', plan, {
            '2026-12-01': { kind: 'shift', label: 'Day', start: '09:00', end: '17:00' },
        })?.label,
        'Day'
    );
});

test('current finds the shift in progress, including the night that started yesterday', () => {
    const plan = rotation();

    assert.equal(current(Date.parse('2026-12-01T10:00:00Z'), plan)?.label, 'Morning');
    assert.equal(current(Date.parse('2026-12-01T05:00:00Z'), plan), null);
    // 23:30 on the 2nd is the Mid shift that runs to midnight.
    assert.equal(current(Date.parse('2026-12-02T23:30:00Z'), plan)?.label, 'Mid');
    // The 3rd's Night starts after midnight, on the 4th.
    assert.equal(current(Date.parse('2026-12-03T00:30:00Z'), plan), null);
    assert.equal(current(Date.parse('2026-12-04T00:30:00Z'), plan)?.label, 'Night');
});

test('a next-day shift starts after its label day', () => {
    const work = workFor('2026-12-03', rotation());

    assert.ok(work);
    assert.equal(work.label, 'Night');
    assert.equal(new Date(work.start).toISOString(), '2026-12-04T00:00:00.000Z');
    assert.equal(new Date(work.end).toISOString(), '2026-12-04T08:00:00.000Z');
    assert.equal(shiftHours(work), 8);
});

test('next shift looks past off days and never returns the past', () => {
    const plan = rotation();

    assert.equal(nextShift(Date.parse('2026-12-01T10:00:00Z'), plan)?.label, 'Mid');
    assert.equal(nextShift(Date.parse('2026-12-04T12:00:00Z'), plan)?.label, 'Morning');
    assert.equal(
        nextShift(Date.parse('2026-12-04T12:00:00Z'), plan)?.start,
        Date.parse('2026-12-06T08:00:00Z')
    );
});

test("times resolve in the rotation's timezone", () => {
    const plan = rotation({ timezone: 'Asia/Yerevan' });
    const work = workFor('2026-12-01', plan);

    // Yerevan is UTC+4 all year, so 08:00 local is 04:00 UTC.
    assert.ok(work);
    assert.equal(new Date(work.start).toISOString(), '2026-12-01T04:00:00.000Z');
});

test('a zone with DST keeps wall-clock times', () => {
    // Berlin moves to summer time on 29 March 2026.
    assert.equal(
        zonedToUtc('2026-03-28', '06:00', 'Europe/Berlin'),
        Date.parse('2026-03-28T05:00:00Z')
    );
    assert.equal(
        zonedToUtc('2026-03-30', '06:00', 'Europe/Berlin'),
        Date.parse('2026-03-30T04:00:00Z')
    );
});

test('events lists one work block per shift in the range', () => {
    const works = events('2026-12-01', '2026-12-07', rotation());

    assert.equal(works.length, 5);
    assert.equal(works[0].label, 'Morning');
});

test('month grid starts on Monday and covers the whole month', () => {
    const weeks = monthGrid(2026, 12);

    assert.equal(weeks[0][0], '2026-11-30');
    assert.equal(weeks.at(-1)?.at(-1), '2027-01-03');
    assert.equal(weeks.length, 5);
});

test('labels are short and stable', () => {
    assert.equal(dayLabel('2026-12-12'), 'Sat 12 Dec');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('colours cycle through the palette and skip off days', () => {
    assert.equal(shiftColor(0), '#3ba6f1');
    assert.equal(shiftColor(6), '#3ba6f1');
    assert.equal(shiftColor(null), null);
});

test('validation rejects bad input with readable messages', () => {
    assert.throws(() => makeType('', '06:00', '14:00'), /name/);
    assert.throws(() => makeType('Late', '6:00', '14:00'), /22:00/);
    assert.throws(() => makeType('Same', '09:00', '09:00'), /end must differ/);
    assert.throws(
        () => rotationFromInput('2026-12-01', 'Mars/Olympus', builder),
        /Unknown timezone/
    );
    assert.throws(() => rotationFromInput('nope', 'UTC', builder), /valid date/);
    assert.throws(
        () => rotationFromInput('2026-12-01', 'UTC', JSON.stringify({ types: [], cycle: [0] })),
        /at least one shift/
    );
    assert.throws(
        () =>
            rotationFromInput(
                '2026-12-01',
                'UTC',
                JSON.stringify({ types: PRESET.types, cycle: [9] })
            ),
        /missing shift/
    );
    assert.equal(rotationFromInput('2026-12-01', 'UTC', builder).cycle.length, 5);
});

test('a rotation read from the form is what the resolver expects', () => {
    const plan = rotationFromInput('2026-12-01', 'UTC', builder);

    assert.equal(workFor('2026-12-02', plan)?.label, 'Mid');
    assert.throws(
        () =>
            workFor('2026-12-02', plan, {
                '2026-12-02': { kind: 'shift', label: 'Broken' },
            }),
        ScheduleError
    );
});
