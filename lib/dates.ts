/**
 * Calendar dates are plain `YYYY-MM-DD` strings. All arithmetic happens at UTC
 * midnight so a DST change can never shift a day; instants (epoch ms) are only
 * produced when a shift needs a real wall-clock time in the user's zone.
 */

const DAY_MS = 86_400_000;

export function parseIsoDate(value: string): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Bad date');
    const parsed = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed) || toIsoDate(parsed) !== value) throw new RangeError('Bad date');
    return value;
}

export function toIsoDate(utcMs: number): string {
    return new Date(utcMs).toISOString().slice(0, 10);
}

export function addDays(day: string, amount: number): string {
    return toIsoDate(Date.parse(`${day}T00:00:00Z`) + amount * DAY_MS);
}

export function dayDiff(from: string, to: string): number {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Monday = 0, Sunday = 6. */
export function weekdayIndex(day: string): number {
    return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function daysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthGrid(year: number, month: number): string[][] {
    const first = `${year}-${pad(month)}-01`;
    const last = `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`;
    const start = addDays(first, -weekdayIndex(first));
    const end = addDays(last, 6 - weekdayIndex(last));
    const weeks: string[][] = [];
    for (let week = start; week <= end; week = addDays(week, 7)) {
        weeks.push(Array.from({ length: 7 }, (_, offset) => addDays(week, offset)));
    }
    return weeks;
}

export function pad(value: number): string {
    return String(value).padStart(2, '0');
}

/* ── Instants in a zone ─────────────────────────────────────────────────── */

/* Constructing an Intl.DateTimeFormat costs far more than using one, and a
   month grid asks for ~150 of them. Keyed by zone (and by options for labels)
   so every call reuses the same formatter. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(
    locale: string,
    timeZone: string,
    options: Intl.DateTimeFormatOptions
): Intl.DateTimeFormat {
    const key = `${locale}|${timeZone}|${JSON.stringify(options)}`;
    let found = formatters.get(key);
    if (!found) {
        found = new Intl.DateTimeFormat(locale, { ...options, timeZone });
        formatters.set(key, found);
    }
    return found;
}

const zoneOptions: Intl.DateTimeFormatOptions = {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
};

function zoneOffset(utcMs: number, timeZone: string): number {
    const parts = formatter('en-US', timeZone, zoneOptions).formatToParts(new Date(utcMs));
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const wall = Date.UTC(
        get('year'),
        get('month') - 1,
        get('day'),
        get('hour'),
        get('minute'),
        get('second')
    );
    return wall - utcMs;
}

/** The instant at which `time` (`HH:MM`) is on the clock on `day` in `timeZone`. */
export function zonedToUtc(day: string, time: string, timeZone: string): number {
    const [year, month, date] = day.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const guess = Date.UTC(year, month - 1, date, hour, minute);
    let utcMs = guess - zoneOffset(guess, timeZone);
    const offset = zoneOffset(utcMs, timeZone);
    utcMs = guess - offset;
    return utcMs;
}

export function todayIn(timeZone: string, now = Date.now()): string {
    return isoDayIn(now, timeZone);
}

const dayOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
};

export function isoDayIn(utcMs: number, timeZone: string): string {
    return formatter('en-CA', timeZone, dayOptions).format(new Date(utcMs));
}

export function isTimeZone(value: string): boolean {
    try {
        formatter('en-GB', value, {});
        return true;
    } catch {
        return false;
    }
}

/* ── Labels ─────────────────────────────────────────────────────────────── */

function format(utcMs: number, timeZone: string, options: Intl.DateTimeFormatOptions): string {
    return formatter('en-GB', timeZone, options).format(new Date(utcMs));
}

export function clockIn(utcMs: number, timeZone: string): string {
    return format(utcMs, timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** "Sat 12 Dec" */
export function dayLabel(day: string, timeZone = 'UTC'): string {
    return format(Date.parse(`${day}T00:00:00Z`), timeZone, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    });
}

/** "Saturday 5 December" */
export function longDate(day: string): string {
    return format(Date.parse(`${day}T00:00:00Z`), 'UTC', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });
}

/** "Saturday" */
export function weekdayName(day: string): string {
    return format(Date.parse(`${day}T00:00:00Z`), 'UTC', { weekday: 'long' });
}

/** "SATURDAY" */
export function weekdayLabel(day: string): string {
    return format(Date.parse(`${day}T00:00:00Z`), 'UTC', { weekday: 'long' }).toUpperCase();
}

/** "December" */
export function monthName(day: string): string {
    return format(Date.parse(`${day}T00:00:00Z`), 'UTC', { month: 'long' });
}

/** "December 2026" */
export function monthLabel(year: number, month: number): string {
    return format(Date.UTC(year, month - 1, 1), 'UTC', { month: 'long', year: 'numeric' });
}

/** "06:00–14:00" */
export function timeRange(start: number, end: number, timeZone: string): string {
    return `${clockIn(start, timeZone)}–${clockIn(end, timeZone)}`;
}

export function hoursLabel(hours: number): string {
    return `${Number(hours.toFixed(2))} h`;
}

/** "3 h 12 m" left until `at`, for the live board line. */
export function remainingLabel(at: number, now: number): string {
    const seconds = Math.round((at - now) / 1000);
    if (seconds <= 0) return 'now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${Math.max(1, minutes)} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) {
        const rest = minutes % 60;
        return rest ? `${hours} h ${rest} m` : `${hours} h`;
    }
    const days = Math.floor(hours / 24);
    return `${days} d ${hours % 24} h`;
}

/** "in 1 d 4 h" — coarse on purpose, it is a hint, not a countdown. */
export function untilLabel(at: number, now: number): string {
    const seconds = (at - now) / 1000;
    if (seconds <= 0) return 'now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `in ${minutes} m`;
    const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
    if (hours < 24) return `in ${hours} h${rest && hours < 4 ? ` ${rest} m` : ''}`;
    const [days, spare] = [Math.floor(hours / 24), hours % 24];
    return `in ${days} d${spare ? ` ${spare} h` : ''}`;
}
