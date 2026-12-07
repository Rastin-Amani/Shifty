'use client';

import { useState } from 'react';
import { CalendarIcon } from 'lucide-react';

import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { dayLabel, pad } from '@/lib/dates';

/* The shadcn Date Picker is Popover + Calendar. The caller keeps a plain
   `YYYY-MM-DD` string, so convert at the edges with local parts: a Date from
   `onSelect` is midnight local, and toISOString would shift the day west or
   east of UTC. */
function isoToDate(value: string): Date | undefined {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day);
}

export function dateToIso(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function DateField({
    id = 'anchor',
    value,
    onChange,
}: {
    id?: string;
    value: string;
    onChange: (value: string) => void;
}) {
    const selected = isoToDate(value);
    const [open, setOpen] = useState(false);
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    id={id}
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
