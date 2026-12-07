'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Bell, CalendarDays, Check, Copy, Sun } from 'lucide-react';

import { completeOnboarding } from '@/app/actions';
import { DateField, dateToIso } from '@/components/DateField';
import { NotificationSettings } from '@/components/NotificationSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { copyText } from '@/lib/clipboard';
import { addDays, dayLabel, longDate } from '@/lib/dates';
import { LEAD_OPTIONS, leadLabel } from '@/lib/notifications';
import { PRESETS, SHIFT_COLORS } from '@/lib/schedule';
import { TIMEZONES } from '@/lib/zones';

import { toast } from './Toaster';

type Feed = { feedUrl: string; webcalUrl: string };

const PRESET_IDS = Object.keys(PRESETS);
const LAST = 4;

function shiftVar(index: number | null): string {
    if (index === null) return 'var(--rule)';
    return `var(--shift-${(index % SHIFT_COLORS.length) + 1})`;
}

/** The loop day for an offset from day 1, and the shift it points at. */
function dayOf(presetId: string, anchor: string, offset: number) {
    const preset = PRESETS[presetId] ?? PRESETS['3on2off'];
    const index =
        preset.cycle[((offset % preset.cycle.length) + preset.cycle.length) % preset.cycle.length];
    const type = index === null ? null : preset.types[index];
    return { day: addDays(anchor, offset), index, type };
}

function Ribbon({ presetId, count = 28 }: { presetId: string; count?: number }) {
    const preset = PRESETS[presetId] ?? PRESETS['3on2off'];
    return (
        <div className="ribbon flex h-10 items-end gap-1" aria-hidden="true">
            {Array.from({ length: count }, (_, offset) => {
                const index = preset.cycle[offset % preset.cycle.length];
                return (
                    <span
                        key={offset}
                        className="min-w-0 flex-1 rounded-sm"
                        style={{
                            height: `${index === null ? 30 : 100}%`,
                            background: shiftVar(index),
                            animationDelay: `${offset * 12}ms`,
                        }}
                    />
                );
            })}
        </div>
    );
}

function feature(icon: ReactNode, title: string, body: string) {
    return { icon, title, body };
}

export function Onboarding({ today, name }: { today: string; name: string }) {
    const [step, setStep] = useState(0);
    const [preset, setPreset] = useState(PRESET_IDS[0] ?? '3on2off');
    const [anchor, setAnchor] = useState(today);
    const [zone, setZone] = useState('');
    const [enabled, setEnabled] = useState(true);
    const [lead, setLead] = useState(150);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [feed, setFeed] = useState<Feed | null>(null);
    const heading = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        try {
            setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin');
        } catch {
            setZone('Europe/Berlin');
        }
        /* The server's date is UTC; switch to this device's day unless the
           page was already given a different one. */
        const local = dateToIso(new Date());
        setAnchor((value) => (value === today ? local : value));
    }, [today]);

    useEffect(() => {
        heading.current?.focus();
    }, [step]);

    const presetInfo = PRESETS[preset] ?? PRESETS['3on2off'];
    const zones = zone && !TIMEZONES.includes(zone) ? [zone, ...TIMEZONES] : TIMEZONES;
    const todayShift = dayOf(preset, anchor, 0);
    const week = Array.from({ length: 7 }, (_, offset) => dayOf(preset, anchor, offset));
    const scale = 'display text-[clamp(2.35rem,8.5vw,3.25rem)] leading-[1.05]';

    async function copyLink(value: string): Promise<void> {
        if (await copyText(value)) toast('Calendar link copied.', 'success');
        else toast('Copy failed. Press and hold the link to copy it.', 'error');
    }

    async function finish(): Promise<void> {
        if (!zone) {
            setError('Pick a timezone first.');
            return;
        }
        setBusy(true);
        setError('');
        const result = await completeOnboarding({
            preset,
            anchor,
            timezone: zone,
            enabled,
            lead,
        });
        setBusy(false);
        if (result.error) {
            setError(result.error);
            return;
        }
        setFeed({ feedUrl: result.feedUrl ?? '', webcalUrl: result.webcalUrl ?? '' });
        setStep(LAST);
    }

    const back = (label: string) => (
        <Button
            type="button"
            variant="ghost"
            onClick={() => {
                setError('');
                setStep((value) => Math.max(0, value - 1));
            }}
            className="-ml-2"
        >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {label}
        </Button>
    );

    return (
        <div className="mx-auto w-full max-w-xl px-4 pt-6 pb-14">
            <div className="flex items-center gap-3">
                <div className="flex min-w-0 flex-1 gap-1" aria-hidden="true">
                    {Array.from({ length: LAST }, (_, index) => (
                        <span
                            key={index}
                            className="h-1 flex-1 rounded-full transition-colors duration-300"
                            style={{
                                background: index <= step ? 'var(--ink-2)' : 'var(--rule-2)',
                            }}
                        />
                    ))}
                </div>
                <p className="shrink-0 text-xs text-muted-ink" aria-live="polite">
                    {step >= LAST ? 'Done' : `Step ${step + 1} of ${LAST}`}
                </p>
            </div>

            <div key={step} className="step-in mt-8">
                {step === 0 ? (
                    <section>
                        <p className="eyebrow">Welcome, {name}</p>
                        <h1 ref={heading} tabIndex={-1} className={`${scale} mt-3 outline-none`}>
                            One question, <span className="hl">answered</span>.
                        </h1>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                            Shifty knows what shift you work on any date, and keeps a calendar in
                            step with it. Two minutes and your rota is live.
                        </p>

                        <div className="sheet-float mt-7 p-5">
                            <div className="flex items-center justify-between gap-3">
                                <p className="eyebrow">{longDate(today)}</p>
                                <span className="rounded-full border border-rule-2 px-2 py-0.5 text-[0.7rem] text-muted-ink">
                                    Preview
                                </span>
                            </div>
                            <p className={`${scale} mt-4`}>
                                {todayShift.type ? (
                                    <>
                                        You&apos;re on{' '}
                                        <span className="hl">{todayShift.type.name}</span>.
                                    </>
                                ) : (
                                    <>
                                        You&apos;re <span className="hl">off</span>.
                                    </>
                                )}
                            </p>
                            {todayShift.type ? (
                                <div className="mt-4 flex items-stretch gap-3">
                                    <span
                                        className="w-1 shrink-0 rounded-full"
                                        style={{ background: shiftVar(todayShift.index) }}
                                        aria-hidden="true"
                                    />
                                    <p className="figures text-xl">
                                        {todayShift.type.start}–{todayShift.type.end}
                                        {todayShift.type.nextDay ? ' · next day' : ''}
                                    </p>
                                </div>
                            ) : null}
                            <div className="mt-5">
                                <Ribbon presetId={preset} />
                            </div>
                        </div>

                        <ul className="mt-8 border-t border-rule-2">
                            {[
                                feature(
                                    <Sun className="size-4" />,
                                    'Today',
                                    'The shift you are on, in one line, with a countdown.'
                                ),
                                feature(
                                    <CalendarDays className="size-4" />,
                                    'Month',
                                    'Every day of the loop, coloured. Tap a day to change it.'
                                ),
                                feature(
                                    <Bell className="size-4" />,
                                    'Reminders',
                                    'A nudge before work, on your own devices.'
                                ),
                                feature(
                                    <CalendarDays className="size-4" />,
                                    'One feed',
                                    'Subscribe once in your calendar app; it keeps itself right.'
                                ),
                            ].map((item) => (
                                <li
                                    key={item.title}
                                    className="flex items-start gap-3 border-b border-rule-2 py-3.5"
                                >
                                    <span className="mt-0.5 text-signal-deep" aria-hidden="true">
                                        {item.icon}
                                    </span>
                                    <span className="min-w-0">
                                        <span className="display block text-lg">{item.title}</span>
                                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-ink">
                                            {item.body}
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ul>

                        <div className="mt-7 flex flex-wrap items-center gap-3">
                            <Button type="button" onClick={() => setStep(1)} className="btn-lg">
                                Show me my loop
                            </Button>
                            <Link href="/setup" className="text-xs text-muted-ink underline">
                                I&apos;ll set it up by hand
                            </Link>
                        </div>
                    </section>
                ) : null}

                {step === 1 ? (
                    <section>
                        <p className="eyebrow">The loop</p>
                        <h1 ref={heading} tabIndex={-1} className={`${scale} mt-3 outline-none`}>
                            Pick your <span className="hl">pattern</span>.
                        </h1>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                            A loop repeats day after day. Choose the closest one — every shift can
                            be renamed, retimed, or split later in Settings.
                        </p>

                        <div className="mt-6 grid gap-2 sm:grid-cols-2">
                            {PRESET_IDS.map((id) => {
                                const info = PRESETS[id];
                                const on = id === preset;
                                return (
                                    <button
                                        key={id}
                                        type="button"
                                        className="choice"
                                        aria-pressed={on}
                                        onClick={() => setPreset(id)}
                                    >
                                        <span
                                            className="flex h-8 items-end gap-1"
                                            aria-hidden="true"
                                        >
                                            {info.cycle.map((index, at) => (
                                                <span
                                                    key={at}
                                                    className="min-w-0 flex-1 rounded-sm"
                                                    style={{
                                                        height: index === null ? '30%' : '100%',
                                                        background: shiftVar(index),
                                                    }}
                                                />
                                            ))}
                                        </span>
                                        <span className="mt-3 flex items-center justify-between gap-2">
                                            <span className="display text-lg">{info.label}</span>
                                            {on ? (
                                                <Check
                                                    className="size-4 shrink-0 text-signal-deep"
                                                    aria-hidden="true"
                                                />
                                            ) : null}
                                        </span>
                                        <span className="mt-0.5 block text-xs text-muted-ink">
                                            {info.types.map((type) => type.name).join(' · ') ||
                                                'Off'}{' '}
                                            · {info.cycle.length}-day loop
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-7 flex items-center gap-2">
                            {back('Back')}
                            <Button
                                type="button"
                                onClick={() => setStep(2)}
                                className="btn-lg flex-1 sm:flex-none"
                            >
                                Next: day one
                            </Button>
                        </div>
                    </section>
                ) : null}

                {step === 2 ? (
                    <section>
                        <p className="eyebrow">Day one</p>
                        <h1 ref={heading} tabIndex={-1} className={`${scale} mt-3 outline-none`}>
                            When does day 1 start?
                        </h1>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                            Day 1 is the first day of the pattern. Every date after it follows from
                            here, so pick a day you know you worked the first shift.
                        </p>

                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            <div className="min-w-0">
                                <Label htmlFor="anchor">Day 1</Label>
                                <DateField value={anchor} onChange={setAnchor} />
                            </div>
                            <div className="min-w-0">
                                <Label htmlFor="timezone">Timezone</Label>
                                <Select value={zone} onValueChange={setZone}>
                                    <SelectTrigger id="timezone" className="mt-1">
                                        <SelectValue placeholder="Pick a timezone" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {zones.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="sheet mt-6 p-4">
                            <p className="eyebrow">The next seven days</p>
                            <div className="mt-3 grid grid-cols-7 gap-1.5">
                                {week.map((item) => (
                                    <div key={item.day} className="min-w-0 text-center">
                                        <p className="text-[0.7rem] text-muted-ink">
                                            {dayLabel(item.day).split(' ')[0]}
                                        </p>
                                        <div className="mt-1 flex h-16 items-end">
                                            <span
                                                className="w-full rounded-sm"
                                                style={{
                                                    height: item.type ? '100%' : '22%',
                                                    background: shiftVar(item.index),
                                                }}
                                                aria-hidden="true"
                                            />
                                        </div>
                                        <p className="mt-1.5 truncate text-[0.7rem] leading-tight">
                                            {item.type ? item.type.name : 'Off'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-7 flex items-center gap-2">
                            {back('Back')}
                            <Button
                                type="button"
                                onClick={() => setStep(3)}
                                className="btn-lg flex-1 sm:flex-none"
                            >
                                Next: reminders
                            </Button>
                        </div>
                    </section>
                ) : null}

                {step === 3 ? (
                    <section>
                        <p className="eyebrow">Reminders</p>
                        <h1 ref={heading} tabIndex={-1} className={`${scale} mt-3 outline-none`}>
                            A <span className="hl">nudge</span> before work.
                        </h1>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                            Shifty can send one reminder before each shift. You allow notifications
                            once on this device, on the next screen.
                        </p>

                        <div className="sheet mt-6 p-4">
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium">Shift reminders</p>
                                    <p className="mt-0.5 text-xs text-muted-ink">
                                        {enabled
                                            ? `${leadLabel(lead)} before each shift.`
                                            : 'Off for now — you can turn them on in Settings.'}
                                    </p>
                                </div>
                                <ToggleGroup
                                    type="single"
                                    value={enabled ? 'on' : 'off'}
                                    onValueChange={(value) => {
                                        if (value) setEnabled(value === 'on');
                                    }}
                                    aria-label="Shift reminders"
                                    className="shrink-0"
                                >
                                    <ToggleGroupItem value="off" className="min-w-12">
                                        Off
                                    </ToggleGroupItem>
                                    <ToggleGroupItem value="on" className="min-w-12">
                                        On
                                    </ToggleGroupItem>
                                </ToggleGroup>
                            </div>

                            <div className="mt-4 max-w-xs">
                                <Label htmlFor="lead">Remind me</Label>
                                <Select
                                    value={String(lead)}
                                    onValueChange={(value) => setLead(Number(value))}
                                >
                                    <SelectTrigger id="lead" size="sm" className="mt-1">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {LEAD_OPTIONS.map((minutes) => (
                                            <SelectItem key={minutes} value={String(minutes)}>
                                                {leadLabel(minutes)} before
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {error ? (
                            <p
                                role="alert"
                                className="mt-4 border-l-2 border-ink bg-paper-2 px-3 py-2 text-xs leading-relaxed"
                            >
                                {error}
                            </p>
                        ) : null}

                        <div className="mt-7 flex items-center gap-2">
                            {back('Back')}
                            <Button
                                type="button"
                                onClick={() => void finish()}
                                disabled={busy}
                                className="btn-lg flex-1 sm:flex-none"
                            >
                                {busy ? 'Building your rota…' : 'Create my rota'}
                            </Button>
                        </div>
                    </section>
                ) : null}

                {step === LAST && feed ? (
                    <section>
                        <p className="eyebrow">Ready</p>
                        <h1 ref={heading} tabIndex={-1} className={`${scale} mt-3 outline-none`}>
                            Your rota is <span className="hl">live</span>.
                        </h1>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-ink">
                            It starts {longDate(anchor)} and repeats from there. Today already has
                            an answer.
                        </p>

                        <div className="sheet-float mt-6 p-5">
                            <p className="eyebrow">Your loop</p>
                            <div className="mt-3">
                                <Ribbon presetId={preset} count={21} />
                            </div>
                            <p className="mt-3 text-xs leading-relaxed text-muted-ink">
                                {presetInfo.label} · {presetInfo.types.length} shift
                                {presetInfo.types.length === 1 ? '' : 's'} · starts{' '}
                                {longDate(anchor)}
                            </p>
                        </div>

                        <div className="mt-8">
                            <h2 className="display text-2xl">
                                Calendar <span className="hl">link</span>
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                                Subscribe once. The feed follows every change and every saved day.
                            </p>
                            <div className="sheet mt-4 p-4">
                                <Label htmlFor="feed-url">Feed URL</Label>
                                <Input
                                    id="feed-url"
                                    className="field-sm mt-1 font-mono text-xs"
                                    value={feed.feedUrl}
                                    readOnly
                                    onFocus={(event) => event.currentTarget.select()}
                                />
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => void copyLink(feed.feedUrl)}
                                    >
                                        <Copy className="size-4" aria-hidden="true" />
                                        Copy link
                                    </Button>
                                    <Button asChild size="sm" variant="ghost">
                                        <a href={feed.webcalUrl}>Add to calendar</a>
                                    </Button>
                                </div>
                                <p className="mt-4 text-xs leading-relaxed text-muted-ink">
                                    iPhone: tap Add to calendar. Google Calendar: Other calendars,
                                    +, From URL. You will find this link again in Settings.
                                </p>
                            </div>
                        </div>

                        <div className="mt-8">
                            <NotificationSettings bare enabled={enabled} lead={lead} />
                        </div>

                        <div className="mt-8">
                            <Button asChild className="btn-block btn-lg">
                                <Link href="/">Open Today</Link>
                            </Button>
                            <p className="mt-3 text-center text-xs text-muted-ink">
                                Shifts, theme and the calendar link live in Settings.
                            </p>
                        </div>
                    </section>
                ) : null}
            </div>
        </div>
    );
}
