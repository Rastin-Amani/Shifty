'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { CalendarIcon } from 'lucide-react';

import type { FormState } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { dayLabel, pad } from '@/lib/dates';
import { PRESETS, type ShiftType } from '@/lib/schedule';

import { toast } from './Toaster';

const HOURS = Array.from({ length: 24 }, (_, hour) => pad(hour));
const MINUTES = Array.from({ length: 60 }, (_, minute) => pad(minute));

const TIMEZONES = [
    'Asia/Yerevan',
    'Asia/Dubai',
    'Asia/Kolkata',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Europe/London',
    'Europe/Lisbon',
    'Europe/Berlin',
    'Europe/Paris',
    'Europe/Istanbul',
    'Europe/Moscow',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Sao_Paulo',
    'Australia/Sydney',
    'Pacific/Auckland',
    'UTC',
];

type TypeRow = ShiftType & { key: number };
type DayRow = { key: number; type: string };

export type RotationInput = {
    types: ShiftType[];
    cycle: (number | null)[];
    anchor: string;
    timezone: string;
};

function dayAt(anchor: string, offset: number): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) return null;
    const date = new Date(`${anchor}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}

/* The shadcn Date Picker is Popover + Calendar. The form keeps a plain
   `YYYY-MM-DD` string, so convert at the edges with local parts: a Date from
   `onSelect` is midnight local, and toISOString would shift the day west or
   east of UTC. */
function isoToDate(value: string): Date | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
}

function dateToIso(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function DateField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const selected = isoToDate(value);
    const [open, setOpen] = useState(false);
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    id="anchor"
                    type="button"
                    className="field mt-1 flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                >
                    <span className="truncate">
                        {selected ? `${dayLabel(value)} ${value.slice(0, 4)}` : 'Pick a date'}
                    </span>
                    <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
                </button>
            </PopoverTrigger>
            <PopoverContent>
                <Calendar
                    mode="single"
                    weekStartsOn={1}
                    selected={selected}
                    defaultMonth={selected}
                    onSelect={(date) => {
                        if (!date) return;
                        onChange(dateToIso(date));
                        setOpen(false);
                    }}
                />
            </PopoverContent>
        </Popover>
    );
}

/* 24 hours and 60 minutes in two Selects: the exact value stays reachable,
   and the phone draws the same field as every other control. */
function TimeField({
    id,
    label,
    value,
    onChange,
}: {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const [hour, minute] = value.split(':');
    return (
        <div className="min-w-0">
            <Label htmlFor={`${id}-hour`}>{label}</Label>
            <div className="mt-1 flex items-center gap-2">
                <Select value={hour} onValueChange={(next) => onChange(`${next}:${minute}`)}>
                    <SelectTrigger
                        id={`${id}-hour`}
                        size="sm"
                        className="flex-1"
                        aria-label={`${label} hour`}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {HOURS.map((item) => (
                            <SelectItem key={item} value={item}>
                                {item}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <span aria-hidden="true" className="figures">
                    :
                </span>
                <Select value={minute} onValueChange={(next) => onChange(`${hour}:${next}`)}>
                    <SelectTrigger
                        id={`${id}-minute`}
                        size="sm"
                        className="flex-1"
                        aria-label={`${label} minute`}
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {MINUTES.map((item) => (
                            <SelectItem key={item} value={item}>
                                {item}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
    );
}

export function RotationForm({
    action,
    initial,
    submitLabel,
}: {
    action: (state: FormState, payload: FormData) => Promise<FormState>;
    initial: RotationInput;
    submitLabel: string;
}) {
    const [state, formAction, pending] = useActionState(action, {});
    const [anchor, setAnchor] = useState(initial.anchor);
    const [timezone, setTimezone] = useState(initial.timezone);
    // Keys are seeded from the array position, so ids match between the server and the browser.
    const [types, setTypes] = useState<TypeRow[]>(() =>
        initial.types.map((type, index) => ({ ...type, key: index + 1 }))
    );
    const [days, setDays] = useState<DayRow[]>(() =>
        initial.cycle.map((value, index) => ({
            key: initial.types.length + index + 1,
            type: value === null ? 'off' : String(value),
        }))
    );
    const nextKey = useRef(initial.types.length + initial.cycle.length + 1);
    const key = () => nextKey.current++;

    useEffect(() => {
        if (state.error) toast(state.error, 'error');
    }, [state]);

    useEffect(() => {
        if (timezone) return;
        try {
            setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Europe/Berlin');
        } catch {
            setTimezone('Europe/Berlin');
        }
    }, [timezone]);

    const payload = JSON.stringify({
        types: types.map(({ name, start, end }) => ({ name, start, end })),
        cycle: days.map((day) => (day.type === 'off' ? null : Number(day.type))),
    });

    function usePreset(id: string) {
        const preset = PRESETS[id];
        setTypes(preset.types.map((type) => ({ ...type, key: key() })));
        setDays(
            preset.cycle.map((value) => ({
                key: key(),
                type: value === null ? 'off' : String(value),
            }))
        );
    }

    function addType() {
        setTypes([...types, { key: key(), name: 'Shift', start: '09:00', end: '17:00' }]);
    }

    function changeType(index: number, patch: Partial<ShiftType>) {
        setTypes(types.map((type, at) => (at === index ? { ...type, ...patch } : type)));
    }

    function removeType(index: number) {
        setTypes(types.filter((_, at) => at !== index));
        setDays(
            days.map((day) => {
                if (day.type === 'off') return day;
                const value = Number(day.type);
                if (value === index) return { ...day, type: 'off' };
                return value > index ? { ...day, type: String(value - 1) } : day;
            })
        );
    }

    const zones = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

    return (
        <form action={formAction} className="mt-6">
            <input type="hidden" name="builder" value={payload} />
            <input type="hidden" name="timezone" value={timezone} />

            <section aria-labelledby="pattern-title">
                <h2 id="pattern-title" className="display text-[1.5rem]">
                    Start from a pattern
                </h2>
                <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(PRESETS).map(([id, preset]) => (
                        <Button key={id} type="button" variant="chip" onClick={() => usePreset(id)}>
                            {preset.label}
                        </Button>
                    ))}
                    <Button
                        type="button"
                        variant="chip"
                        onClick={() => {
                            if (types.length === 0) addType();
                            if (days.length === 0) {
                                setDays([{ key: key(), type: '0' }]);
                            }
                        }}
                    >
                        Custom
                    </Button>
                </div>
            </section>

            <section className="mt-7 grid gap-4 sm:grid-cols-2" aria-label="Dates">
                <div className="min-w-0">
                    <Label htmlFor="anchor">Day 1 begins</Label>
                    <DateField value={anchor} onChange={setAnchor} />
                    <input type="hidden" name="anchor" value={anchor} />
                </div>
                <div className="min-w-0">
                    <Label htmlFor="timezone">Timezone</Label>
                    <Select value={timezone} onValueChange={setTimezone}>
                        <SelectTrigger id="timezone" className="mt-1">
                            <SelectValue placeholder="Pick a timezone" />
                        </SelectTrigger>
                        <SelectContent>
                            {zones.map((zone) => (
                                <SelectItem key={zone} value={zone}>
                                    {zone.replaceAll('_', ' ')}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </section>

            <section className="mt-8" aria-labelledby="shifts-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="shifts-title" className="display text-[1.5rem]">
                        Shifts
                    </h2>
                    <Button type="button" variant="ghost" size="sm" onClick={addType}>
                        Add shift
                    </Button>
                </div>

                <div className="mt-2 space-y-2">
                    {types.map((shift, index) => (
                        <div
                            key={shift.key}
                            className="sheet-flat grid grid-cols-[minmax(0,1fr)_44px] items-end gap-2 p-3"
                        >
                            <div className="min-w-0">
                                <Label htmlFor={`shift-name-${shift.key}`}>Name</Label>
                                <Input
                                    id={`shift-name-${shift.key}`}
                                    className="field-sm mt-1"
                                    maxLength={24}
                                    required
                                    value={shift.name}
                                    onChange={(event) =>
                                        changeType(index, { name: event.target.value })
                                    }
                                />
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="border border-ink/40"
                                aria-label={`Remove ${shift.name || 'shift'}`}
                                onClick={() => removeType(index)}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    className="size-4"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    aria-hidden="true"
                                >
                                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                                </svg>
                            </Button>
                            <div className="col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <TimeField
                                    id={`shift-start-${shift.key}`}
                                    label="Starts"
                                    value={shift.start}
                                    onChange={(value) => changeType(index, { start: value })}
                                />
                                <TimeField
                                    id={`shift-end-${shift.key}`}
                                    label="Ends"
                                    value={shift.end}
                                    onChange={(value) => changeType(index, { end: value })}
                                />
                            </div>
                        </div>
                    ))}
                    {types.length === 0 ? (
                        <p className="text-[0.9375rem] text-muted-ink">
                            No shift types yet. Add one above.
                        </p>
                    ) : null}
                </div>
                <p className="mt-2 text-[0.8125rem] text-muted-ink">
                    An end earlier than the start runs overnight.
                </p>
            </section>

            <section className="mt-8" aria-labelledby="loop-title">
                <div className="flex items-baseline justify-between gap-3">
                    <h2 id="loop-title" className="display text-[1.5rem]">
                        Loop
                    </h2>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                            setDays([...days, { key: key(), type: types.length ? '0' : 'off' }])
                        }
                    >
                        Add day
                    </Button>
                </div>

                <div className="mt-2 border-t border-ink/25">
                    {days.map((slot, index) => {
                        const day = dayAt(anchor, index);
                        return (
                            <div
                                key={slot.key}
                                className="flex items-center gap-2 border-b border-ink/25 py-2"
                            >
                                <div className="w-20 shrink-0">
                                    <p className="text-[0.9375rem] leading-tight">
                                        Day {index + 1}
                                    </p>
                                    <p className="figures text-[0.75rem] leading-tight text-muted-ink">
                                        {day ? dayLabel(day) : '—'}
                                    </p>
                                </div>
                                <Select
                                    value={slot.type}
                                    onValueChange={(value) =>
                                        setDays(
                                            days.map((row, at) =>
                                                at === index ? { ...row, type: value } : row
                                            )
                                        )
                                    }
                                >
                                    <SelectTrigger
                                        className="field-sm flex-1"
                                        aria-label={`Shift on loop day ${index + 1}`}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {types.map((type, typeIndex) => (
                                            <SelectItem key={type.key} value={String(typeIndex)}>
                                                {type.name}
                                            </SelectItem>
                                        ))}
                                        <SelectItem value="off">Off</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Remove loop day ${index + 1}`}
                                    onClick={() => setDays(days.filter((_, at) => at !== index))}
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        className="size-4"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.8"
                                        aria-hidden="true"
                                    >
                                        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                                    </svg>
                                </Button>
                            </div>
                        );
                    })}
                </div>

                {days.length === 0 ? (
                    <p className="text-[0.9375rem] text-muted-ink">
                        Dates only. Nothing repeats, and you add days one at a time.
                    </p>
                ) : (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2 px-0"
                        onClick={() => setDays([])}
                    >
                        No repeating loop
                    </Button>
                )}
            </section>

            {state.error ? (
                <p
                    className="mt-5 border border-ink px-3 py-2 text-[0.9375rem]"
                    style={{
                        background: 'color-mix(in oklab, var(--shift-4) 16%, var(--paper-3))',
                    }}
                    role="alert"
                >
                    {state.error}
                </p>
            ) : null}

            <div className="mt-8 border-t border-ink/40 pt-4">
                <Button type="submit" className="btn-block" disabled={pending}>
                    {pending ? 'Saving…' : submitLabel}
                </Button>
            </div>
        </form>
    );
}
