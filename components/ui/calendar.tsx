'use client';

import * as React from 'react';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { DayPicker, getDefaultClassNames, type DayButton, type Locale } from 'react-day-picker';

import { cn } from '@/lib/utils';

/* The shadcn Calendar, dressed in the editorial control layer: one flat white
   sheet, stone hairlines, the cyan primary for the picked day. */
function Calendar({
    className,
    classNames,
    showOutsideDays = true,
    captionLayout = 'label',
    locale,
    formatters,
    components,
    ...props
}: React.ComponentProps<typeof DayPicker>) {
    const defaultClassNames = getDefaultClassNames();

    return (
        <DayPicker
            showOutsideDays={showOutsideDays}
            className={cn(
                'group/calendar w-fit p-2 [--cell-radius:var(--radius-sheet)] [--cell-size:2.5rem]',
                className
            )}
            captionLayout={captionLayout}
            locale={locale}
            formatters={{
                formatMonthDropdown: (date) =>
                    date.toLocaleString(locale?.code, { month: 'short' }),
                ...formatters,
            }}
            classNames={{
                root: cn('w-fit', defaultClassNames.root),
                months: cn('relative flex flex-col gap-4', defaultClassNames.months),
                month: cn('flex w-full flex-col gap-3', defaultClassNames.month),
                nav: cn(
                    'absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1',
                    defaultClassNames.nav
                ),
                button_previous: cn(
                    'calendar-nav',
                    'aria-disabled:opacity-50',
                    defaultClassNames.button_previous
                ),
                button_next: cn(
                    'calendar-nav',
                    'aria-disabled:opacity-50',
                    defaultClassNames.button_next
                ),
                month_caption: cn(
                    'flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)',
                    defaultClassNames.month_caption
                ),
                dropdowns: cn(
                    'flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-sm font-medium',
                    defaultClassNames.dropdowns
                ),
                dropdown_root: cn(
                    'relative rounded-(--cell-radius)',
                    defaultClassNames.dropdown_root
                ),
                dropdown: cn('absolute inset-0 bg-popover opacity-0', defaultClassNames.dropdown),
                caption_label: cn(
                    'font-medium select-none',
                    captionLayout === 'label'
                        ? 'text-sm'
                        : 'flex items-center gap-1 rounded-(--cell-radius) text-sm [&>svg]:size-3.5 [&>svg]:text-muted-foreground',
                    defaultClassNames.caption_label
                ),
                month_grid: cn('w-full border-collapse', defaultClassNames.month_grid),
                weekdays: cn('flex', defaultClassNames.weekdays),
                weekday: cn(
                    'flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-ink select-none',
                    defaultClassNames.weekday
                ),
                week: cn('mt-1 flex w-full', defaultClassNames.week),
                week_number_header: cn(
                    'w-(--cell-size) select-none',
                    defaultClassNames.week_number_header
                ),
                week_number: cn(
                    'text-[0.8rem] text-muted-ink select-none',
                    defaultClassNames.week_number
                ),
                day: cn(
                    'group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none',
                    defaultClassNames.day
                ),
                range_start: cn(
                    'relative isolate z-0 rounded-l-(--cell-radius) bg-muted',
                    defaultClassNames.range_start
                ),
                range_middle: cn('rounded-none', defaultClassNames.range_middle),
                range_end: cn(
                    'relative isolate z-0 rounded-r-(--cell-radius) bg-muted',
                    defaultClassNames.range_end
                ),
                today: cn('rounded-(--cell-radius) font-semibold', defaultClassNames.today),
                outside: cn(
                    'text-muted-ink opacity-40 aria-selected:text-muted-ink',
                    defaultClassNames.outside
                ),
                disabled: cn('text-muted-ink opacity-50', defaultClassNames.disabled),
                hidden: cn('invisible', defaultClassNames.hidden),
                ...classNames,
            }}
            components={{
                Root: ({ className, rootRef, ...props }) => (
                    <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />
                ),
                Chevron: ({ className, orientation, ...props }) => {
                    if (orientation === 'left') {
                        return <ChevronLeftIcon className={cn('size-4', className)} {...props} />;
                    }
                    if (orientation === 'right') {
                        return <ChevronRightIcon className={cn('size-4', className)} {...props} />;
                    }
                    return <ChevronDownIcon className={cn('size-4', className)} {...props} />;
                },
                DayButton: (props) => <CalendarDayButton locale={locale} {...props} />,
                WeekNumber: ({ children, ...props }) => (
                    <td {...props}>
                        <div className="flex size-(--cell-size) items-center justify-center text-center">
                            {children}
                        </div>
                    </td>
                ),
                ...components,
            }}
            {...props}
        />
    );
}

function CalendarDayButton({
    className,
    day,
    modifiers,
    locale,
    ...props
}: React.ComponentProps<typeof DayButton> & { locale?: Partial<Locale> }) {
    const defaultClassNames = getDefaultClassNames();

    const ref = React.useRef<HTMLButtonElement>(null);
    React.useEffect(() => {
        if (modifiers.focused) ref.current?.focus();
    }, [modifiers.focused]);

    return (
        <button
            ref={ref}
            type="button"
            data-day={day.date.toLocaleDateString(locale?.code)}
            data-selected-single={
                modifiers.selected &&
                !modifiers.range_start &&
                !modifiers.range_end &&
                !modifiers.range_middle
            }
            data-range-start={modifiers.range_start}
            data-range-end={modifiers.range_end}
            data-range-middle={modifiers.range_middle}
            className={cn(
                'relative isolate z-10 flex size-(--cell-size) min-h-0 items-center justify-center rounded-(--cell-radius) border-0 p-0 text-[0.9375rem] leading-none font-normal',
                'hover:bg-ink/10 data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground',
                modifiers.today &&
                    !modifiers.selected &&
                    'underline decoration-1 underline-offset-4',
                'data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground',
                'data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground',
                'data-[range-middle=true]:bg-muted data-[range-middle=true]:text-foreground',
                defaultClassNames.day,
                className
            )}
            {...props}
        />
    );
}

export { Calendar, CalendarDayButton };
