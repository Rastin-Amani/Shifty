import assert from 'node:assert/strict';
import test from 'node:test';

import { monthStats, type Override, type Rotation } from './schedule.ts';
import { monthView } from './view.ts';

const rotation: Rotation = {
    types: [{ name: 'Day', start: '07:00', end: '19:00' }],
    cycle: [0, 0, null, null],
    anchor: '2026-01-01',
    timezone: 'Asia/Yerevan',
};

/* The month grid derives its totals from the cells it already resolved, so the
   numbers must still match the independent monthStats pass. */
test('month view totals match the month stats', () => {
    const overrides: Record<string, Override> = {
        '2026-12-10': { kind: 'off' },
        '2026-12-20': { kind: 'shift', label: 'Extra', start: '09:00', end: '13:00' },
    };
    const view = monthView(rotation, overrides, '2026-12-05', 2026, 12);
    assert.deepEqual(view.stats, monthStats(2026, 12, rotation, overrides));

    const inMonth = view.weeks.flat().filter((cell) => cell.inMonth);
    assert.equal(inMonth.length, 31);
    assert.equal(view.stats.shifts + view.stats.daysOff, 31);
});
