import assert from 'node:assert/strict';
import test from 'node:test';

import { calendar } from './ics.ts';
import { PRESETS, type Override, type Rotation, type ShiftType } from './schedule.ts';

const NOW = Date.parse('2026-12-05T10:00:00Z');
const PRESET = PRESETS['3on2off'];

function rotation(types: ShiftType[] = PRESET.types, cycle = PRESET.cycle): Rotation {
    return { types, cycle, anchor: '2026-12-01', timezone: 'UTC' };
}

function feed(overrides: Record<string, Override> = {}): string {
    return calendar(rotation(), overrides, NOW, '2026-12-01', '2026-12-07');
}

function countEvents(text: string): number {
    return text.split('\r\n').filter((line) => line === 'BEGIN:VEVENT').length;
}

test('header and footer follow RFC 5545', () => {
    const text = feed();

    assert.ok(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
    assert.ok(text.includes('PRODID:-//Shifty//EN\r\n'));
    assert.ok(text.includes('CALSCALE:GREGORIAN\r\n'));
    assert.ok(text.includes('X-WR-CALNAME:Shifty\r\n'));
    assert.ok(text.endsWith('END:VCALENDAR\r\n'));
});

test('one event per work day, none on off days', () => {
    const text = feed();

    assert.equal(countEvents(text), 5);
    assert.ok(text.includes('UID:20261201@shifty'));
    assert.ok(!text.includes('UID:20261203@shifty'));
    // The 3rd's night starts after midnight, so its event is on the 4th.
    assert.ok(text.includes('UID:20261204@shifty'));
    assert.ok(text.includes('DTSTART:20261204T000000Z'));
    assert.ok(text.includes('DTEND:20261204T080000Z'));
    assert.ok(!text.includes('UID:20261205@shifty'));
    assert.ok(text.includes('UID:20261207@shifty'));
});

test('every line fits 75 octets and uses CRLF', () => {
    const text = feed();

    for (const line of text.split('\r\n')) {
        assert.ok(new TextEncoder().encode(line).length <= 75, line);
    }
    assert.equal((text.match(/\n/g) ?? []).length, (text.match(/\r\n/g) ?? []).length);
});

test('times are UTC', () => {
    const text = feed();

    assert.ok(text.includes('DTSTART:20261201T080000Z'));
    assert.ok(text.includes('DTEND:20261201T160000Z'));
    assert.ok(text.includes('DTSTAMP:20261205T100000Z'));
});

test('an off override removes the event', () => {
    const text = feed({ '2026-12-01': { kind: 'off' } });

    assert.ok(!text.includes('UID:20261201@shifty'));
    assert.equal(countEvents(text), 4);
});

test('a shift override replaces the loop', () => {
    const text = feed({
        '2026-12-01': { kind: 'shift', label: 'Cover', start: '09:00', end: '17:00' },
    });

    assert.ok(text.includes('SUMMARY:Cover shift'));
    assert.ok(text.includes('DTSTART:20261201T090000Z'));
});

test('labels cannot inject property lines', () => {
    const text = calendar(
        rotation([{ name: 'Night, late\nX-OWNER:me', start: '22:00', end: '06:00' }], [0]),
        {},
        NOW,
        '2026-12-01',
        '2026-12-01'
    );

    assert.ok(text.includes('SUMMARY:Night\\, late X-OWNER:me shift'));
    assert.ok(!text.includes('\nX-OWNER'));
    assert.ok(!text.includes('SUMMARY:Night,'));
});

test('long labels fold with a leading space', () => {
    const text = calendar(
        rotation(
            [{ name: `${'A'.repeat(40)} ${'B'.repeat(40)}`, start: '06:00', end: '14:00' }],
            [0]
        ),
        {},
        NOW,
        '2026-12-01',
        '2026-12-01'
    );
    const summary = text
        .split('\r\n')
        .filter((line) => line.startsWith('SUMMARY') || line.startsWith(' '));

    assert.equal(summary.length, 2);
    assert.ok(summary[1].startsWith(' '));
});
