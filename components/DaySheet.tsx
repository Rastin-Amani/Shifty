'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';

import { clearDayOverride, setDayOverride } from '@/app/actions';
import { Button } from '@/components/ui/button';
import { hoursLabel, isoDayIn, longDate, timeRange } from '@/lib/dates';
import { SHIFT_COLORS } from '@/lib/schedule';
import type { DayView } from '@/lib/view';

import { replaceQuery } from './QueryLink';
import { toast } from './Toaster';

function shiftVar(index: number): string {
    return `var(--shift-${(index % SHIFT_COLORS.length) + 1})`;
}

function Overnight({ view, timezone }: { view: DayView; timezone: string }) {
    if (!view.work) return null;
    if (isoDayIn(view.work.end, timezone) === view.day) return null;
    return <span className="text-muted-ink"> (ends the next morning)</span>;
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
        setError(null);
    }, [view.selected, view.day]);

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
            const result = await setDayOverride(view.day, selected);
            if (result.error) {
                setError(result.error);
                toast(result.error, 'error');
                return;
            }
            toast(selected === 'off' ? 'Marked as off.' : 'Shift updated.', 'success');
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
                <div className="h-1 w-10 bg-ink/30" />
            </div>
            <h2 id="sheet-title" className="display text-[2.25rem]">
                {longDate(view.day)}
            </h2>
            <p id="sheet-description" className="sr-only">
                The shift on this day and the controls to change it.
            </p>

            <div className="mt-4 border-t border-ink/30 pt-4">
                {view.work ? (
                    <>
                        <p className="display flex items-center gap-3 text-[2.5rem]">
                            <span
                                className="h-7 w-2.5 shrink-0 border border-ink/40"
                                style={{
                                    background:
                                        view.index === null
                                            ? 'var(--paper-2)'
                                            : shiftVar(view.index),
                                }}
                                aria-hidden="true"
                            />
                            {view.work.label}
                        </p>
                        <p className="figures mt-2 text-[1.625rem]">
                            {timeRange(view.work.start, view.work.end, timezone)}
                        </p>
                        <p className="mt-1 text-[0.9375rem] text-muted-ink">
                            {hoursLabel(view.hours)}
                            <Overnight view={view} timezone={timezone} />
                        </p>
                    </>
                ) : (
                    <>
                        <p className="display text-[2.5rem]">Off</p>
                        {view.next ? (
                            <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-ink">
                                Next up: {view.next.label}{' '}
                                <span className="figures">
                                    {timeRange(view.next.start, view.next.end, timezone)}
                                </span>
                            </p>
                        ) : (
                            <p className="mt-2 text-[0.9375rem] text-muted-ink">
                                Nothing scheduled ahead.
                            </p>
                        )}
                    </>
                )}
            </div>

            {view.isOverridden ? (
                <p className="mt-3 inline-block border border-ink/40 px-2 py-1 text-[0.8125rem]">
                    Changed from the loop
                </p>
            ) : null}

            <fieldset className="mt-5">
                <legend className="label">Change this day</legend>
                <div className="mt-2 space-y-2">
                    {view.types.map((type, index) => {
                        const active = selected === String(index);
                        return (
                            <label
                                key={`${type.name}-${index}`}
                                className={`flex min-h-14 cursor-pointer items-center gap-3 border px-3 py-2 ${
                                    active
                                        ? 'border-ink bg-fluoro text-fluoro-ink'
                                        : 'bg-paper-3 border-ink/30'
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
                                    className="h-7 w-2 shrink-0 border border-ink/40"
                                    style={{ background: shiftVar(index) }}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="display block text-[1.375rem]">
                                        {type.name}
                                    </span>
                                    <span className="figures block text-[0.8125rem]">
                                        {type.start} to {type.end}
                                    </span>
                                </span>
                            </label>
                        );
                    })}
                    <label
                        className={`flex min-h-14 cursor-pointer items-center gap-3 border px-3 py-2 ${
                            selected === 'off'
                                ? 'border-ink bg-fluoro text-fluoro-ink'
                                : 'bg-paper-3 border-ink/30'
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
                            className="h-7 w-2 shrink-0 border border-ink/40 bg-paper-2"
                            aria-hidden="true"
                        />
                        <span className="display text-[1.375rem]">Off</span>
                    </label>
                </div>
            </fieldset>

            {error ? (
                <p className="mt-3 text-[0.9375rem]" role="alert">
                    {error}
                </p>
            ) : null}

            <div className="mt-5 space-y-1">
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
