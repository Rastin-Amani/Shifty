import type { Metadata } from 'next';
import Link from 'next/link';

import { MarketingShell } from '@/components/MarketingShell';
import { Button } from '@/components/ui/button';
import { PRESETS, SHIFT_COLORS, type Rotation } from '@/lib/schedule';
import { SITE_URL } from '@/lib/site';
import { monthView } from '@/lib/view';

const TITLE = 'Shifty — count your shift rota once';
const DESCRIPTION =
    'Set the loop you work. Shifty answers what shift you work on any date and publishes it as one calendar feed for iPhone, Google Calendar and Outlook.';

export const metadata: Metadata = {
    title: { absolute: TITLE },
    description: DESCRIPTION,
    alternates: { canonical: '/about' },
    robots: { index: true, follow: true },
    openGraph: {
        type: 'website',
        url: '/about',
        siteName: 'Shifty',
        title: TITLE,
        description: DESCRIPTION,
    },
    twitter: {
        card: 'summary',
        title: TITLE,
        description: DESCRIPTION,
    },
};

const STEPS = [
    {
        title: 'Set the loop.',
        body: 'Name your shifts and their hours. Lay them out in any order: three on, two off, or a pattern only your team understands. Pick the day it starts and the time zone you work in.',
    },
    {
        title: 'Every date is answered.',
        body: 'Today, next month, next year. The answer comes from one loop, not a calendar you keep by hand.',
    },
    {
        title: 'Subscribe once.',
        body: 'Add the calendar link to iPhone, Google Calendar or Outlook. It follows every change, and every day you save.',
    },
];

const DETAILS = [
    {
        title: 'Nights, handled.',
        body: 'A 00:00 start can be listed on the day before and still land on the right date.',
    },
    {
        title: 'Swaps and one-offs.',
        body: 'Change a single day’s hours or mark it off. The loop stays intact.',
    },
    {
        title: 'A nudge before the shift.',
        body: 'Turn on browser reminders and choose how long before the shift you want to hear about it.',
    },
    {
        title: 'Month totals.',
        body: 'Shifts, hours and days off, counted for the month.',
    },
];

const FEED_STEPS = [
    ['iPhone', 'Tap the webcal link.'],
    ['Google Calendar', 'Other calendars, +, From URL, then paste the feed.'],
    ['Outlook', 'Add calendar, Subscribe from web, then paste the feed.'],
];

const JSON_LD = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Shifty',
    url: `${SITE_URL}/about`,
    description: DESCRIPTION,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Any',
    softwareVersion: process.env.APP_VERSION ?? '0.6.0',
    featureList: [
        'Repeating shift rotations',
        'Overnight shifts',
        'Per-day overrides',
        'Shift reminders',
        'Month totals',
        'Calendar feed',
    ],
};

export default function AboutPage() {
    return (
        <MarketingShell>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
            />

            <section className="border-b border-rule-2">
                <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pt-24 lg:pb-24">
                    <div className="min-w-0">
                        <h1 className="display text-[clamp(2.75rem,7vw,5.25rem)] leading-[0.98] tracking-[-0.03em]">
                            Count your shift rota <span className="hl">once</span>.
                        </h1>
                        <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-ink sm:text-lg">
                            Set the loop you work — three on, two off, days, nights, or a mix.
                            Shifty answers every date after that and keeps your calendar in step.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <Button asChild>
                                <Link href="/login">Sign in with Google</Link>
                            </Button>
                            <Button asChild variant="ghost">
                                <Link href="#how">See how it works</Link>
                            </Button>
                        </div>
                        <p className="mt-6 text-xs text-muted-ink">
                            One rota per Google account. No password to invent or remember.
                        </p>
                    </div>

                    <SampleMonth />
                </div>
            </section>

            <section id="how" className="border-b border-rule-2">
                <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                    <div className="max-w-2xl">
                        <p className="label">How it works</p>
                        <h2 className="display mt-3 text-[clamp(2rem,4vw,3.25rem)] leading-[1.05]">
                            Three steps. Then it’s done.
                        </h2>
                    </div>
                    <ol className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
                        {STEPS.map((step, index) => (
                            <li key={step.title} className="border-t border-rule-2 pt-5">
                                <span className="figures text-sm text-muted-ink">0{index + 1}</span>
                                <h3 className="display mt-3 text-xl">{step.title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                                    {step.body}
                                </p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="border-b border-rule-2">
                <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
                    <div>
                        <p className="label">The details</p>
                        <h2 className="display mt-3 text-[clamp(2rem,4vw,3.25rem)] leading-[1.05]">
                            It knows the awkward shifts.
                        </h2>
                        <p className="mt-4 max-w-md text-base leading-relaxed text-muted-ink">
                            Nights that cross midnight. A swap at short notice. A day off that isn’t
                            in the loop. Shifty holds the exceptions without breaking the pattern.
                        </p>
                    </div>
                    <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-rule-2 bg-rule-2 sm:grid-cols-2">
                        {DETAILS.map((detail) => (
                            <div key={detail.title} className="bg-sheet p-5 sm:p-6">
                                <h3 className="display text-lg">{detail.title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-muted-ink">
                                    {detail.body}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-b border-rule-2">
                <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
                    <div>
                        <p className="label">Calendar</p>
                        <h2 className="display mt-3 text-[clamp(2rem,4vw,3.25rem)] leading-[1.05]">
                            One link. Every calendar.
                        </h2>
                        <p className="mt-4 max-w-md text-base leading-relaxed text-muted-ink">
                            Shifty publishes a standard .ics feed. Subscribe once and every shift
                            appears in the calendar you already use — and stays current when the
                            rota changes.
                        </p>
                    </div>

                    <div className="sheet p-5 sm:p-6">
                        <p className="label">Your feed</p>
                        <p className="mt-2 rounded-[var(--radius-input)] border border-rule-2 bg-paper-2 px-3 py-2.5 font-mono text-xs break-all text-muted-ink">
                            webcal://…/calendar.ics?token=…
                        </p>
                        <p className="mt-4 text-xs leading-relaxed text-muted-ink">
                            The link is the key. Keep it to yourself. Replace it any time and every
                            old subscriber goes quiet. Your calendar app does not need to sign in.
                        </p>
                        <dl className="mt-5 grid gap-3 border-t border-rule-2 pt-4 text-sm">
                            {FEED_STEPS.map(([name, instruction]) => (
                                <div key={name} className="grid grid-cols-[7rem_1fr] gap-3">
                                    <dt className="text-muted-ink">{name}</dt>
                                    <dd>{instruction}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>
            </section>

            <section>
                <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
                    <div className="max-w-3xl">
                        <p className="label">Ready when you are</p>
                        <h2 className="display mt-3 text-[clamp(2.25rem,5vw,4rem)] leading-[1.02]">
                            Your next shift, answered.
                        </h2>
                        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-ink">
                            Set the loop once. Let the calendar do the counting.
                        </p>
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <Button asChild>
                                <Link href="/login">Sign in with Google</Link>
                            </Button>
                            <Button asChild variant="outline">
                                <Link href="#how">How it works</Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </section>
        </MarketingShell>
    );
}

function SampleMonth() {
    const preset = PRESETS['3on2off'];
    const rotation: Rotation = {
        types: preset.types,
        cycle: preset.cycle,
        anchor: '2026-12-01',
        timezone: 'Europe/London',
    };
    const view = monthView(rotation, {}, '', 2026, 12);

    return (
        <figure
            className="sheet-float mx-auto w-full max-w-md p-4 sm:p-5"
            aria-label="A sample Shifty month"
        >
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs text-muted-ink">A sample month</p>
                    <p className="display mt-1 text-2xl leading-none">December 2026</p>
                </div>
                <span className="rounded-full border border-rule-2 px-2.5 py-1 text-[0.7rem] text-muted-ink">
                    3 on, 2 off
                </span>
            </div>

            <div
                className="mt-5 grid grid-cols-7 border-y border-rule-2 bg-paper-2 py-2 text-center text-[0.6875rem] font-medium tracking-[0.06em] text-muted-ink uppercase"
                aria-hidden="true"
            >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
                    <span key={label}>{label}</span>
                ))}
            </div>
            <div
                className="grid grid-cols-7 gap-px border-x border-b border-rule-2 bg-rule-2"
                aria-hidden="true"
            >
                {view.weeks.flat().map((cell) => (
                    <div
                        key={cell.day}
                        className={`flex min-h-[3.25rem] flex-col bg-sheet px-1.5 pt-1.5 pb-2 sm:min-h-[3.75rem] ${
                            cell.inMonth ? '' : 'opacity-30'
                        }`}
                    >
                        <span className="figures text-sm leading-none">
                            {Number(cell.day.slice(-2))}
                        </span>
                        {cell.work && cell.color ? (
                            <span
                                className="mt-auto h-1 w-5 rounded-full"
                                style={{ background: cell.color }}
                                aria-hidden="true"
                            />
                        ) : null}
                    </div>
                ))}
            </div>

            <div className="mt-4 grid grid-cols-3 divide-x divide-rule-2 border-t border-rule-2 pt-3 text-center">
                <Stat value={String(view.stats.shifts)} label="shifts" />
                <Stat value={String(Math.round(view.stats.hours))} label="hours" />
                <Stat value={String(view.stats.daysOff)} label="days off" />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[0.7rem] text-muted-ink">
                {preset.types.map((type, index) => (
                    <span key={type.name} className="inline-flex items-center gap-1.5">
                        <span
                            className="size-1.5 rounded-full"
                            style={{ background: SHIFT_COLORS[index] }}
                            aria-hidden="true"
                        />
                        {type.name}
                    </span>
                ))}
                <span className="inline-flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full border border-rule" aria-hidden="true" />
                    Off
                </span>
            </div>

            <figcaption className="mt-3 border-t border-rule-2 pt-3 text-[0.7rem] leading-relaxed text-muted-ink">
                A real 3-on, 2-off loop, starting 1 December 2026. Your rota will differ.
            </figcaption>
        </figure>
    );
}

function Stat({ value, label }: { value: string; label: string }) {
    return (
        <div>
            <p className="figures text-lg">{value}</p>
            <p className="text-[0.7rem] text-muted-ink">{label}</p>
        </div>
    );
}
