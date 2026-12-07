import assert from 'node:assert/strict';
import test from 'node:test';

import { zonedToUtc } from './dates.ts';
import {
    DEFAULT_LEAD,
    defaultNotifications,
    normalizeNotifications,
    reminderDue,
} from './notifications.ts';
import type { Rotation } from './schedule.ts';

const plan: Rotation = {
    types: [{ name: 'Day', start: '08:00', end: '16:00' }],
    cycle: [0],
    anchor: '2026-12-06',
    timezone: 'UTC',
};

test('reminders are on by default, 2 h 30 m ahead', () => {
    const settings = defaultNotifications();

    assert.equal(settings.enabled, true);
    assert.equal(settings.lead, DEFAULT_LEAD);
    assert.equal(settings.lead, 150);
    assert.deepEqual(settings.subs, []);
});

test('stored junk falls back to sane values', () => {
    const settings = normalizeNotifications({
        enabled: 'no',
        lead: 9999,
        subs: [{ endpoint: 'http://insecure.example', p256dh: 'a', auth: 'b' }],
    });

    assert.equal(settings.enabled, true);
    assert.equal(settings.lead, 720);
    assert.deepEqual(settings.subs, []);
});

test('a reminder comes due 2 h 30 m before the start', () => {
    const start = zonedToUtc('2026-12-06', '08:00', 'UTC');
    const due = start - DEFAULT_LEAD * 60_000;

    assert.equal(reminderDue(due - 60_000, plan), null);
    const reminder = reminderDue(due + 20_000, plan);
    assert.equal(reminder?.start, start);
    assert.match(reminder?.body ?? '', /Starts at 08:00/);
    assert.equal(reminderDue(due + 6 * 60_000, plan), null);
});

test('an off day has nothing to remind', () => {
    const off: Rotation = { ...plan, cycle: [null], anchor: '2026-12-06' };
    const start = zonedToUtc('2026-12-06', '08:00', 'UTC');

    assert.equal(reminderDue(start - DEFAULT_LEAD * 60_000, off), null);
});
