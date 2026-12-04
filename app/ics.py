"""RFC 5545 feed built from the resolver on every request (nothing stored)."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta

from app.schedule import Override, Rotation, events

PRODID = "-//Shifty//EN"
UID_DOMAIN = "shifty"


def _escape(value: str) -> str:
    text = " ".join(value.replace("\r", " ").replace("\n", " ").split())
    for character in ("\\", ";", ","):
        text = text.replace(character, "\\" + character)
    return text


def _stamp(moment: datetime) -> str:
    return moment.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")


def _fold(line: str) -> str:
    """Fold at 74 octets so the continuation space stays within 75."""
    encoded = line.encode("utf-8")
    if len(encoded) <= 74:
        return line
    chunks: list[bytes] = []
    current = b""
    for character in line:
        piece = character.encode("utf-8")
        if len(current) + len(piece) > 74:
            chunks.append(current)
            current = b""
        current += piece
    chunks.append(current)
    return "\r\n ".join(chunk.decode("utf-8") for chunk in chunks)


def calendar(
    rotation: Rotation,
    overrides: dict[date, Override],
    now: datetime,
    start: date | None = None,
    end: date | None = None,
) -> str:
    begins = start or now.date() - timedelta(days=31)
    ends = end or now.date() + timedelta(days=365)
    stamp = _stamp(now)
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        f"PRODID:{PRODID}",
        "CALSCALE:GREGORIAN",
        "X-WR-CALNAME:Shifty",
    ]
    for work in events(begins, ends, rotation, overrides):
        lines.extend(
            [
                "BEGIN:VEVENT",
                f"UID:{work.start:%Y%m%d}@{UID_DOMAIN}",
                f"DTSTAMP:{stamp}",
                f"DTSTART:{_stamp(work.start)}",
                f"DTEND:{_stamp(work.end)}",
                f"SUMMARY:{_escape(work.label)} shift",
                "STATUS:CONFIRMED",
                "TRANSP:OPAQUE",
                "END:VEVENT",
            ]
        )
    lines.append("END:VCALENDAR")
    return "".join(f"{_fold(line)}\r\n" for line in lines)
