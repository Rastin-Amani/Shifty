import assert from 'node:assert/strict';
import test from 'node:test';

import type { Rotation } from './schedule.ts';
import { hero } from './view.ts';

/* After today's shift has ended the board must not keep saying "Starts in
   now"; it goes off and points at the next shift instead. */
test('the board is off once today’s shift has ended', () => {
    const single: Rotation = {
        types: [{ name: 'Day', start: '07:00', end: '19:00' }],
        cycle: [0],
        anchor: '2026-12-05',
        timezone: 'Asia/Yerevan',
    };
    const at = (iso: string) => Date.parse(iso);

    const morning = hero(single, {}, at('2026-12-05T01:00:00Z'));
    assert.equal(morning.kind, 'later');
    assert.equal(morning.work?.start, at('2026-12-05T03:00:00Z'));

    const during = hero(single, {}, at('2026-12-05T06:00:00Z'));
    assert.equal(during.kind, 'on');

    const evening = hero(single, {}, at('2026-12-05T16:00:00Z'));
    assert.equal(evening.kind, 'off');
    assert.equal(evening.work, null);
    assert.equal(evening.next?.start, at('2026-12-06T03:00:00Z'));
});
