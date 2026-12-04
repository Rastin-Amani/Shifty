"""Pure shift-rotation model: one loop, one anchor, per-day overrides.

No I/O and no framework imports, so every screen and the calendar feed resolve
days through the same functions.
"""

from __future__ import annotations

import calendar
import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

MAX_TYPE_NAME = 24
MAX_CYCLE = 60
SCAN_DAYS = 400

_TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")
_MONTH_RE = re.compile(r"^(\d{4})-([01]\d)$")


class ScheduleError(ValueError):
    """A validation error safe to show to the user."""


@dataclass(frozen=True)
class ShiftType:
    name: str
    start: time
    end: time

    @property
    def overnight(self) -> bool:
        return self.end <= self.start


@dataclass(frozen=True)
class Rotation:
    types: tuple[ShiftType, ...]
    cycle: tuple[int | None, ...]
    anchor: date
    timezone: str

    @property
    def zone(self) -> ZoneInfo:
        return ZoneInfo(self.timezone)


@dataclass(frozen=True)
class Override:
    """A stored deviation: a day off, or a shift snapshot with fixed times."""

    kind: str  # "off" | "shift"
    label: str = ""
    start: time | None = None
    end: time | None = None


@dataclass(frozen=True)
class Work:
    label: str
    start: datetime
    end: datetime

    @property
    def hours(self) -> float:
        return round((self.end - self.start).total_seconds() / 3600, 2)

    @classmethod
    def _build(cls, label: str, day: date, start: time, end: time, zone: ZoneInfo) -> Work:
        begins = datetime.combine(day, start, tzinfo=zone)
        ends = datetime.combine(day, end, tzinfo=zone)
        if ends <= begins:
            ends = datetime.combine(day + timedelta(days=1), end, tzinfo=zone)
        return cls(label=label, start=begins, end=ends)

    @classmethod
    def from_type(cls, shift: ShiftType, day: date, zone: ZoneInfo) -> Work:
        return cls._build(shift.name, day, shift.start, shift.end, zone)

    @classmethod
    def from_snapshot(cls, override: Override, day: date, zone: ZoneInfo) -> Work:
        if override.start is None or override.end is None:
            raise ScheduleError("A shift override needs a start and an end.")
        return cls._build(override.label, day, override.start, override.end, zone)


@dataclass(frozen=True)
class MonthStats:
    shifts: int
    hours: float
    days_off: int


def _aware(moment: datetime, zone: ZoneInfo) -> datetime:
    if moment.tzinfo is None:
        return moment.replace(tzinfo=zone)
    return moment.astimezone(zone)


def work_for(day: date, rotation: Rotation, overrides: Mapping[date, Override]) -> Work | None:
    override = overrides.get(day)
    if override is not None:
        if override.kind == "off":
            return None
        return Work.from_snapshot(override, day, rotation.zone)
    if not rotation.cycle:
        return None
    index = (day - rotation.anchor).days % len(rotation.cycle)
    type_index = rotation.cycle[index]
    if type_index is None:
        return None
    return Work.from_type(rotation.types[type_index], day, rotation.zone)


def next_shift(
    after: datetime, rotation: Rotation, overrides: Mapping[date, Override]
) -> Work | None:
    moment = _aware(after, rotation.zone)
    day = moment.date()
    for offset in range(SCAN_DAYS + 1):
        work = work_for(day + timedelta(days=offset), rotation, overrides)
        if work is not None and work.start > moment:
            return work
    return None


def current(after: datetime, rotation: Rotation, overrides: Mapping[date, Override]) -> Work | None:
    moment = _aware(after, rotation.zone)
    for offset in (-1, 0):
        work = work_for(moment.date() + timedelta(days=offset), rotation, overrides)
        if work is not None and work.start <= moment < work.end:
            return work
    return None


def events(
    start_date: date,
    end_date: date,
    rotation: Rotation,
    overrides: Mapping[date, Override],
) -> list[Work]:
    works: list[Work] = []
    day = start_date
    while day <= end_date:
        work = work_for(day, rotation, overrides)
        if work is not None:
            works.append(work)
        day += timedelta(days=1)
    return works


def month_stats(
    year: int, month: int, rotation: Rotation, overrides: Mapping[date, Override]
) -> MonthStats:
    days = calendar.monthrange(year, month)[1]
    shifts = 0
    hours = 0.0
    for number in range(1, days + 1):
        work = work_for(date(year, month, number), rotation, overrides)
        if work is not None:
            shifts += 1
            hours += work.hours
    return MonthStats(shifts=shifts, hours=round(hours, 2), days_off=days - shifts)


def month_grid(year: int, month: int) -> list[list[date]]:
    """Weeks of the month, Monday first, padded with neighbouring days."""
    first = date(year, month, 1)
    last = date(year, month, calendar.monthrange(year, month)[1])
    start = first - timedelta(days=first.weekday())
    end = last + timedelta(days=6 - last.weekday())
    days = (end - start).days + 1
    return [
        [start + timedelta(days=offset) for offset in range(week, week + 7)]
        for week in range(0, days, 7)
    ]


@dataclass(frozen=True)
class Preset:
    label: str
    types: tuple[ShiftType, ...]
    cycle: tuple[int | None, ...]


# Presets are data: types plus an index cycle, never a code branch.
PRESETS: dict[str, Preset] = {
    "3on2off": Preset(
        "3 on · 2 off",
        (
            ShiftType("Morning", time(6), time(14)),
            ShiftType("Mid", time(14), time(22)),
            ShiftType("Night", time(22), time(6)),
        ),
        (0, 1, 2, None, None),
    ),
    "2on2off": Preset(
        "2 on · 2 off",
        (ShiftType("Day", time(7), time(19)),),
        (0, 0, None, None),
    ),
    "4on4off": Preset(
        "4 on · 4 off",
        (ShiftType("Day", time(7), time(19)), ShiftType("Night", time(19), time(7))),
        (0, 0, 1, 1, None, None, None, None),
    ),
    "5on2off": Preset(
        "5 on · 2 off",
        (ShiftType("Day", time(9), time(17)),),
        (0, 0, 0, 0, 0, None, None),
    ),
}


# ── Validation (trust boundary; messages are shown to the user) ─────────────


def parse_time(value: str) -> time:
    match = _TIME_RE.match(value.strip())
    if not match:
        raise ScheduleError("Times must look like 22:00.")
    return time(int(match[1]), int(match[2]))


def parse_date(value: str) -> date:
    try:
        return date.fromisoformat(value.strip())
    except ValueError as exc:
        raise ScheduleError("Enter a valid date.") from exc


def parse_month(value: str) -> tuple[int, int]:
    match = _MONTH_RE.match(value.strip())
    if not match or not 1 <= int(match[2]) <= 12:
        raise ScheduleError("Months must look like 2026-12.")
    return int(match[1]), int(match[2])


def make_type(name: str, start: str, end: str) -> ShiftType:
    label = " ".join(name.split())
    if not label:
        raise ScheduleError("Give every shift a name.")
    if len(label) > MAX_TYPE_NAME:
        raise ScheduleError(f"Shift names are limited to {MAX_TYPE_NAME} characters.")
    begins = parse_time(start)
    ends = parse_time(end)
    if begins == ends:
        raise ScheduleError(
            "A shift's end must differ from its start. For an overnight shift, "
            "make the end earlier than the start."
        )
    return ShiftType(label, begins, ends)
