'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import { clearDayOverride, setCustomDay, setDayOverride } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { hoursLabel, isoDayIn, longDate, timeRange } from '@/lib/dates';
import { SHIFT_COLORS } from '@/lib/schedule';
import type { DayView } from '@/lib/view';

import { replaceQuery } from './QueryLink';
import { toast } from './Toaster';

function shiftVar(index: number): string {
    return `var(--shift-${(index % SHIFT_COLORS.length) + 1})`;
}

function Timing({ view, timezone }: { view: DayView; timezone: string }) {
    if (!view.work) return null;
    const starts = isoDayIn(view.work.start, timezone) !== view.day;
    const ends = isoDayIn(view.work.end, timezone) !== view.day;
    const note = starts ? 'starts the next day' : ends ? 'ends the next morning' : null;
    return note ? <span className="text-muted-ink"> ({note})</span> : null;
}

export function DaySheet({
    view,
    timezone,
    closeHref,
}: {
    view: DayView;
    timezone: string;
    closeHref: string;
}) {
    const router = useRouter();
    const [selected, setSelected] = useState(view.selected);
    const [custom, setCustom] = useState(
        view.custom ?? { label: '', start: '09:00', end: '17:00' }
    );
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const panelRef = useRef<HTMLDialogElement | null>(null);
    const drag = useRef({ y: 0, at: 0, active: false, moved: false, dy: 0 });
    const swallowClick = useRef(false);
    const [dragging, setDragging] = useState(false);

    /* `showModal` gives the focus trap, Escape key, inert page and ::backdrop
       for free: no dialog library ships on this route. */
    useEffect(() => {
        const panel = panelRef.current;
        if (panel && !panel.open) panel.showModal();
    }, []);

    useEffect(() => {
        setSelected(view.selected);
        setCustom(view.custom ?? { label: '', start: '09:00', end: '17:00' });
        setError(null);
    }, [view.selected, view.day, view.custom]);

    /* The sheet slides with the finger and closes past a third of a short
       throw, matching the platform sheets. Touch starts on the grab bar only,
       so the content still scrolls; a mouse can drag from anywhere. */
    function resetSheet(panel: HTMLDialogElement, transition = '') {
        panel.style.transition = transition;
        panel.style.transform = '';
        panel.style.willChange = '';
        panel.style.userSelect = '';
        panel.style.removeProperty('--scrim-opacity');
    }

    function startDrag(event: React.PointerEvent<HTMLDialogElement>) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const panel = panelRef.current;
        if (!panel) return;
        const target = event.target as HTMLElement;
        if (!target.closest('[data-sheet-handle]')) {
            if (event.pointerType !== 'mouse') return;
            if (panel.scrollTop > 0) return;
            if (target.closest('button, a, input, select, textarea, label')) return;
        }
        drag.current = {
            y: event.clientY,
            at: event.timeStamp,
            active: true,
            moved: false,
            dy: 0,
        };
        panel.setPointerCapture(event.pointerId);
    }

    function moveDrag(event: React.PointerEvent<HTMLDialogElement>) {
        const state = drag.current;
        const panel = panelRef.current;
        if (!state.active || !panel) return;
        const dy = event.clientY - state.y;
        if (dy <= 0) {
            if (state.moved) {
                panel.style.transform = '';
                panel.style.removeProperty('--scrim-opacity');
            }
            state.dy = 0;
            return;
        }
        if (!state.moved) {
            if (dy < 6) return;
            state.moved = true;
            setDragging(true);
            panel.style.transition = 'none';
            panel.style.willChange = 'transform';
            panel.style.userSelect = 'none';
        }
        state.dy = dy;
        const eased = dy < 64 ? dy : 64 + (dy - 64) * 0.55;
        panel.style.transform = `translateY(${eased}px)`;
        panel.style.setProperty('--scrim-opacity', String(Math.max(0.25, 1 - eased / 500)));
    }

    function endDrag(event: React.PointerEvent<HTMLDialogElement>) {
        const state = drag.current;
        state.active = false;
        const panel = panelRef.current;
        if (!panel || !state.moved) return;
        state.moved = false;
        setDragging(false);
        panel.style.willChange = '';
        panel.style.userSelect = '';
        swallowClick.current = true;
        window.setTimeout(() => {
            swallowClick.current = false;
        }, 200);
        const velocity = state.dy / Math.max(1, event.timeStamp - state.at);
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (state.dy > 110 || velocity > 0.55) {
            if (reduced) {
                close();
                return;
            }
            panel.style.transition = 'transform 180ms var(--ease-out)';
            panel.style.transform = 'translateY(100%)';
            window.setTimeout(close, 190);
            return;
        }
        resetSheet(panel, 'transform 200ms var(--ease-out)');
        window.setTimeout(() => {
            panel.style.transition = '';
        }, 220);
    }

    function cancelDrag() {
        const state = drag.current;
        state.active = false;
        state.moved = false;
        setDragging(false);
        const panel = panelRef.current;
        if (panel) resetSheet(panel);
    }

    useEffect(() => {
        const panel = panelRef.current;
        if (panel) resetSheet(panel);
    }, [view.day]);

    function close() {
        replaceQuery(closeHref);
    }

    function save() {
        setError(null);
        startTransition(async () => {
            const result =
                selected === 'custom'
                    ? await setCustomDay(view.day, custom.label, custom.start, custom.end)
                    : await setDayOverride(view.day, selected);
            if (result.error) {
                setError(result.error);
                toast(result.error, 'error');
                return;
            }
            toast(
                selected === 'off'
                    ? 'Marked as off.'
                    : selected === 'custom'
                      ? 'Custom shift saved.'
                      : 'Shift updated.',
                'success'
            );
            close();
            router.refresh();
        });
    }

    function clear() {
        setError(null);
        startTransition(async () => {
            const result = await clearDayOverride(view.day);
            if (result.error) {
                setError(result.error);
                toast(result.error, 'error');
                return;
            }
            toast('Back on the loop.', 'success');
            close();
            router.refresh();
        });
    }

    return (
        <dialog
            ref={panelRef}
            className="sheet-panel"
            aria-labelledby="sheet-title"
            aria-describedby="sheet-description"
            data-dragging={dragging ? 'true' : undefined}
            onClose={close}
            onClick={(event) => {
                /* The backdrop is not a node: an outside tap targets the
                   dialog itself, and so does a tap on its own padding. Only
                   the part above the panel is a backdrop. */
                if (event.target !== event.currentTarget) return;
                if (event.clientY < event.currentTarget.getBoundingClientRect().top) close();
            }}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onClickCapture={(event) => {
                if (!swallowClick.current) return;
                event.preventDefault();
                event.stopPropagation();
            }}
        >
            <div
                data-sheet-handle
                className="-mx-4 -mt-3 mb-2 flex cursor-grab touch-none justify-center py-3 active:cursor-grabbing min-[40rem]:hidden"
                aria-hidden="true"
            >
                <div className="h-1 w-9 rounded-full bg-rule" />
            </div>

            <p className="eyebrow">Day</p>
            <h2 id="sheet-title" className="display mt-1 text-2xl">
                {longDate(view.day)}
            </h2>
            <p id="sheet-description" className="sr-only">
                The shift on this day and the controls to change it.
            </p>

            <div className="mt-5 border-t border-rule-2 pt-5">
                {view.work ? (
                    <>
                        <div className="flex items-stretch gap-3">
                            <span
                                className="w-1 shrink-0 rounded-full"
                                style={{
                                    background:
                                        view.index === null ? 'var(--rule)' : shiftVar(view.index),
                                }}
                                aria-hidden="true"
                            />
                            <div className="min-w-0">
                                <p className="display text-2xl">{view.work.label}</p>
                                <p className="figures mt-1 text-xl text-muted-ink">
                                    {timeRange(view.work.start, view.work.end, timezone)}
                                </p>
                            </div>
                        </div>
                        <p className="mt-3 text-sm text-muted-ink">
                            {hoursLabel(view.hours)}
                            <Timing view={view} timezone={timezone} />
                        </p>
                    </>
                ) : (
                    <>
                        <p className="display text-2xl">Off</p>
                        {view.next ? (
                            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                                Next up: {view.next.label}{' '}
                                <span className="figures">
                                    {timeRange(view.next.start, view.next.end, timezone)}
                                </span>
                            </p>
                        ) : (
                            <p className="mt-2 text-sm text-muted-ink">Nothing scheduled ahead.</p>
                        )}
                    </>
                )}
            </div>

            {view.isOverridden ? (
                <p className="mt-4 inline-flex rounded-full bg-wash px-2.5 py-1 text-xs font-medium text-signal-deep">
                    Changed from the loop
                </p>
            ) : null}

            <fieldset className="mt-6">
                <legend className="eyebrow">Change this day</legend>
                <div className="mt-3 space-y-2">
                    {view.types.map((type, index) => {
                        const active = selected === String(index);
                        return (
                            <label
                                key={`${type.name}-${index}`}
                                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                                    active
                                        ? 'border-ink-2 bg-ink-2 text-sheet'
                                        : 'border-rule-2 bg-sheet hover:bg-paper-2'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="day-shift"
                                    value={String(index)}
                                    checked={active}
                                    onChange={() => setSelected(String(index))}
                                    className="sr-only"
                                />
                                <span
                                    className="h-6 w-1 shrink-0 rounded-full ring-1 ring-current/20"
                                    style={{ background: shiftVar(index) }}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="display block text-lg">{type.name}</span>
                                    <span
                                        className={`figures block text-xs ${
                                            active ? 'text-sheet/70' : 'text-muted-ink'
                                        }`}
                                    >
                                        {type.start} to {type.end}
                                        {type.nextDay ? ' (next day)' : ''}
                                    </span>
                                </span>
                                {active ? (
                                    <svg
                                        viewBox="0 0 24 24"
                                        className="size-4 shrink-0"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        aria-hidden="true"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="m5 12.5 4.5 4.5L19 7"
                                        />
                                    </svg>
                                ) : null}
                            </label>
                        );
                    })}
                    <label
                        className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                            selected === 'off'
                                ? 'border-ink-2 bg-ink-2 text-sheet'
                                : 'border-rule-2 bg-sheet hover:bg-paper-2'
                        }`}
                    >
                        <input
                            type="radio"
                            name="day-shift"
                            value="off"
                            checked={selected === 'off'}
                            onChange={() => setSelected('off')}
                            className="sr-only"
                        />
                        <span
                            className="h-6 w-1 shrink-0 rounded-full bg-rule ring-1 ring-current/20"
                            aria-hidden="true"
                        />
                        <span className="display flex-1 text-lg">Off</span>
                        {selected === 'off' ? (
                            <svg
                                viewBox="0 0 24 24"
                                className="size-4 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m5 12.5 4.5 4.5L19 7"
                                />
                            </svg>
                        ) : null}
                    </label>
                    <label
                        className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                            selected === 'custom'
                                ? 'border-ink-2 bg-ink-2 text-sheet'
                                : 'border-rule-2 bg-sheet hover:bg-paper-2'
                        }`}
                    >
                        <input
                            type="radio"
                            name="day-shift"
                            value="custom"
                            checked={selected === 'custom'}
                            onChange={() => setSelected('custom')}
                            className="sr-only"
                        />
                        <span
                            className="h-6 w-1 shrink-0 rounded-full bg-rule ring-1 ring-current/20"
                            aria-hidden="true"
                        />
                        <span className="display flex-1 text-lg">Custom shift</span>
                        {selected === 'custom' ? (
                            <svg
                                viewBox="0 0 24 24"
                                className="size-4 shrink-0"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m5 12.5 4.5 4.5L19 7"
                                />
                            </svg>
                        ) : null}
                    </label>

                    {selected === 'custom' ? (
                        <div className="sheet-flat space-y-3 p-3">
                            <div className="min-w-0">
                                <label htmlFor="custom-name" className="label">
                                    Name
                                </label>
                                <Input
                                    id="custom-name"
                                    className="field-sm mt-1"
                                    maxLength={24}
                                    placeholder="Cover"
                                    value={custom.label}
                                    onChange={(event) =>
                                        setCustom((row) => ({ ...row, label: event.target.value }))
                                    }
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="min-w-0">
                                    <label htmlFor="custom-start" className="label">
                                        Starts
                                    </label>
                                    <Input
                                        id="custom-start"
                                        type="time"
                                        className="field-sm mt-1"
                                        value={custom.start}
                                        onChange={(event) =>
                                            setCustom((row) => ({
                                                ...row,
                                                start: event.target.value,
                                            }))
                                        }
                                    />
                                </div>
                                <div className="min-w-0">
                                    <label htmlFor="custom-end" className="label">
                                        Ends
                                    </label>
                                    <Input
                                        id="custom-end"
                                        type="time"
                                        className="field-sm mt-1"
                                        value={custom.end}
                                        onChange={(event) =>
                                            setCustom((row) => ({
                                                ...row,
                                                end: event.target.value,
                                            }))
                                        }
                                    />
                                </div>
                            </div>
                        </div>
                    ) : null}
                </div>
            </fieldset>

            {error ? (
                <p className="mt-4 border-l-2 border-ink pl-3 text-sm" role="alert">
                    {error}
                </p>
            ) : null}

            <div className="mt-6 space-y-2">
                <Button
                    type="button"
                    className="btn-block"
                    onClick={save}
                    disabled={pending}
                    aria-busy={pending}
                >
                    {pending ? 'Saving…' : 'Save this day'}
                </Button>
                {view.isOverridden ? (
                    <Button
                        type="button"
                        variant="ghost"
                        className="btn-block"
                        onClick={clear}
                        disabled={pending}
                    >
                        Go back to the loop
                    </Button>
                ) : null}
                <Button type="button" variant="ghost" className="btn-block" onClick={close}>
                    Cancel
                </Button>
            </div>
        </dialog>
    );
}
