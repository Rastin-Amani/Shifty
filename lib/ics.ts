/** RFC 5545 feed built from the resolver on every request (nothing stored). */

import { addDays, isoDayIn } from './dates.ts';
import { events, type Override, type Rotation } from './schedule.ts';

export const PRODID = '-//Shifty//EN';
export const UID_DOMAIN = 'shifty';

function escape(value: string): string {
    let text = value.replace(/\r/g, ' ').replace(/\n/g, ' ').split(/\s+/).filter(Boolean).join(' ');
    for (const character of ['\\', ';', ',']) {
        text = text.split(character).join(`\\${character}`);
    }
    return text;
}

function stamp(utcMs: number): string {
    return new Date(utcMs)
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
}

/** Fold at 74 octets so the continuation space stays within 75. */
function fold(line: string): string {
    const encoder = new TextEncoder();
    if (encoder.encode(line).length <= 74) return line;
    const chunks: string[] = [];
    let current = '';
    let size = 0;
    for (const character of line) {
        const width = encoder.encode(character).length;
        if (size + width > 74) {
            chunks.push(current);
            current = '';
            size = 0;
        }
        current += character;
        size += width;
    }
    chunks.push(current);
    return chunks.join('\r\n ');
}

export function calendar(
    rotation: Rotation,
    overrides: Record<string, Override>,
    now: number,
    start?: string,
    end?: string
): string {
    const today = isoDayIn(now, rotation.timezone);
    const begins = start ?? addDays(today, -31);
    const ends = end ?? addDays(today, 365);
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        `PRODID:${PRODID}`,
        'CALSCALE:GREGORIAN',
        'X-WR-CALNAME:Shifty',
    ];
    for (const work of events(begins, ends, rotation, overrides)) {
        lines.push(
            'BEGIN:VEVENT',
            `UID:${isoDayIn(work.start, rotation.timezone).replace(/-/g, '')}@${UID_DOMAIN}`,
            `DTSTAMP:${stamp(now)}`,
            `DTSTART:${stamp(work.start)}`,
            `DTEND:${stamp(work.end)}`,
            `SUMMARY:${escape(work.label)} shift`,
            'STATUS:CONFIRMED',
            'TRANSP:OPAQUE',
            'END:VEVENT'
        );
    }
    lines.push('END:VCALENDAR');
    return lines.map((line) => `${fold(line)}\r\n`).join('');
}
