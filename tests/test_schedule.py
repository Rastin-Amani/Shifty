from datetime import UTC, date, datetime, time, timedelta

import pytest
from app.schedule import (
    Override,
    Rotation,
    ScheduleError,
    ShiftType,
    current,
    events,
    make_type,
    month_grid,
    month_stats,
    next_shift,
    work_for,
)

MORNING = ShiftType("Morning", time(6), time(14))
MID = ShiftType("Mid", time(14), time(22))
NIGHT = ShiftType("Night", time(22), time(6))
TYPES = (MORNING, MID, NIGHT)
CYCLE = (0, 1, 2, None, None)


def rotation(anchor: date = date(2026, 1, 1), cycle: tuple[int | None, ...] = CYCLE):
    return Rotation(types=TYPES, cycle=cycle, anchor=anchor, timezone="UTC")


def test_loop_sequence_including_negative_offsets():
    plan = rotation()
    anchor = plan.anchor
    for offset in range(-60, 61):
        day = anchor + timedelta(days=offset)
        expected = CYCLE[offset % len(CYCLE)]
        work = work_for(day, plan, {})
        if expected is None:
            assert work is None
        else:
            assert work is not None
            assert work.label == TYPES[expected].name


def test_overnight_shift_ends_next_day():
    plan = rotation(cycle=(2,))
    work = work_for(date(2026, 1, 12), plan, {})

    assert work is not None
    assert work.start == datetime(2026, 1, 12, 22, tzinfo=UTC)
    assert work.end == datetime(2026, 1, 13, 6, tzinfo=UTC)
    assert work.hours == 8


def test_current_finds_night_shift_after_midnight():
    plan = rotation(cycle=(2,))
    after = datetime(2026, 1, 13, 2, 0, tzinfo=UTC)

    work = current(after, plan, {})

    assert work is not None
    assert work.start.date() == date(2026, 1, 12)
    assert work.label == "Night"


def test_next_shift_skips_off_days_and_current_shift():
    plan = rotation()
    after = datetime(2026, 1, 4, 12, 0, tzinfo=UTC)

    work = next_shift(after, plan, {})

    assert work is not None
    assert work.start == datetime(2026, 1, 6, 6, 0, tzinfo=UTC)

    during = datetime(2026, 1, 2, 15, 0, tzinfo=UTC)
    following = next_shift(during, plan, {})
    assert following is not None
    assert following.start.date() == date(2026, 1, 3)


def test_overrides_win_over_the_loop_and_clear_restores_it():
    plan = rotation()
    day = date(2026, 1, 1)
    overrides = {
        day: Override(kind="shift", label="Cover", start=time(9), end=time(17)),
        date(2026, 1, 2): Override(kind="off"),
    }

    cover = work_for(day, plan, overrides)
    assert cover is not None
    assert (cover.label, cover.hours) == ("Cover", 8)

    assert work_for(date(2026, 1, 2), plan, overrides) is None

    overrides.clear()
    restored = work_for(day, plan, overrides)
    assert restored is not None
    assert restored.label == "Morning"


def test_empty_cycle_uses_overrides_only():
    plan = rotation(cycle=())
    day = date(2026, 1, 5)

    assert work_for(day, plan, {}) is None

    work = work_for(
        day, plan, {day: Override(kind="shift", label="One-off", start=time(7), end=time(15))}
    )
    assert work is not None
    assert work.label == "One-off"


def test_month_stats_counts_shifts_hours_and_days_off():
    plan = rotation(anchor=date(2026, 2, 1), cycle=(0, None))

    stats = month_stats(2026, 2, plan, {})

    assert stats.shifts == 14
    assert stats.hours == 112
    assert stats.days_off == 14


def test_month_grid_starts_on_monday_and_pads_neighbours():
    grid = month_grid(2026, 2)

    assert len(grid) == 5
    assert all(len(week) == 7 for week in grid)
    assert grid[0][0] == date(2026, 1, 26)
    assert grid[-1][-1] == date(2026, 3, 1)
    assert sum(1 for week in grid for day in week if day.month == 2) == 28


def test_overnight_work_crossing_month_boundary_counts_by_start_date():
    plan = rotation(cycle=(2,))

    january = events(date(2026, 1, 31), date(2026, 1, 31), plan, {})
    assert len(january) == 1
    assert january[0].end == datetime(2026, 2, 1, 6, 0, tzinfo=UTC)

    stats = month_stats(2026, 1, plan, {})
    assert stats.shifts == 31
    assert stats.hours == 248


def test_zone_conversion_keeps_wall_clock_in_the_schedule_zone():
    plan = Rotation(types=(MORNING,), cycle=(0,), anchor=date(2026, 1, 1), timezone="Asia/Yerevan")

    work = work_for(date(2026, 1, 1), plan, {})
    assert work is not None
    assert work.start.tzinfo is not None
    assert work.start.utcoffset() == timedelta(hours=4)


def test_validation_rejects_empty_long_and_zero_length_shifts():
    with pytest.raises(ScheduleError):
        make_type("  ", "06:00", "14:00")
    with pytest.raises(ScheduleError):
        make_type("x" * 25, "06:00", "14:00")
    with pytest.raises(ScheduleError):
        make_type("Day", "08:00", "08:00")
    with pytest.raises(ScheduleError):
        make_type("Day", "8am", "14:00")

    shift = make_type("Night", "22:00", "06:00")
    assert shift.overnight
