from datetime import UTC, date, datetime, time

from app.ics import calendar
from app.schedule import PRESETS, Override, Rotation, ShiftType

NOW = datetime(2026, 12, 5, 10, 0, tzinfo=UTC)


def rotation() -> Rotation:
    preset = PRESETS["3on2off"]
    return Rotation(
        types=preset.types,
        cycle=preset.cycle,
        anchor=date(2026, 12, 1),
        timezone="UTC",
    )


def feed(overrides=None, start=date(2026, 12, 1), end=date(2026, 12, 7)) -> str:
    return calendar(rotation(), overrides or {}, NOW, start, end)


def events_of(text: str) -> list[str]:
    return [line for line in text.split("\r\n") if line.startswith("BEGIN:VEVENT")]


def test_header_and_footer():
    text = feed()

    assert text.startswith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")
    assert "PRODID:-//Shifty//EN\r\n" in text
    assert "CALSCALE:GREGORIAN\r\n" in text
    assert "X-WR-CALNAME:Shifty\r\n" in text
    assert text.endswith("END:VCALENDAR\r\n")


def test_one_event_per_work_day_and_none_on_off_days():
    text = feed()

    # 3 on, 2 off, then 2 on inside 1-7 December.
    assert len(events_of(text)) == 5
    assert "UID:20261201@shifty" in text
    assert "UID:20261204@shifty" not in text
    assert "UID:20261205@shifty" not in text
    assert "UID:20261207@shifty" in text


def test_every_line_fits_and_uses_crlf():
    text = feed()

    lines = text.split("\r\n")
    assert lines[-1] == ""
    for line in lines:
        assert len(line.encode("utf-8")) <= 75
    assert text.count("\n") == text.count("\r\n")


def test_times_are_utc():
    text = feed()

    assert "DTSTART:20261201T060000Z" in text
    assert "DTEND:20261201T140000Z" in text
    assert "DTSTAMP:20261205T100000Z" in text


def test_override_off_removes_the_event():
    text = feed({date(2026, 12, 1): Override(kind="off")})

    assert "UID:20261201@shifty" not in text
    assert len(events_of(text)) == 4


def test_override_shift_replaces_the_loop():
    text = feed(
        {date(2026, 12, 1): Override(kind="shift", label="Cover", start=time(9), end=time(17))}
    )

    assert "SUMMARY:Cover shift" in text
    assert "DTSTART:20261201T090000Z" in text


def test_labels_never_inject_property_lines():
    shift = ShiftType("Night, late\nX-OWNER:me", time(22), time(6))
    plan = Rotation(types=(shift,), cycle=(0,), anchor=date(2026, 12, 1), timezone="UTC")

    text = calendar(plan, {}, NOW, date(2026, 12, 1), date(2026, 12, 1))

    assert "SUMMARY:Night\\, late X-OWNER:me shift" in text
    assert "\nX-OWNER" not in text
    assert "SUMMARY:Night," not in text


def test_long_labels_fold_with_a_leading_space():
    shift = ShiftType("A" * 40 + " " + "B" * 40, time(6), time(14))
    plan = Rotation(types=(shift,), cycle=(0,), anchor=date(2026, 12, 1), timezone="UTC")

    text = calendar(plan, {}, NOW, date(2026, 12, 1), date(2026, 12, 1))
    summary_lines = [line for line in text.split("\r\n") if line.startswith(("SUMMARY", " "))]

    assert len(summary_lines) == 2
    assert summary_lines[1].startswith(" ")
    assert all(len(line.encode("utf-8")) <= 75 for line in summary_lines)
