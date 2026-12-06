'use client';

import { useEffect, useState } from 'react';

import { remainingLabel } from '@/lib/dates';

/** Live paper line: "Ends in 3 h 12 m". Re-renders every half minute. */
export function Countdown({
    target,
    prefix,
    now,
}: {
    target: number;
    prefix: string;
    /** The cached server time, so prerendering never reads the clock. */
    now: number;
}) {
    const [text, setText] = useState(() => remainingLabel(target, now));

    useEffect(() => {
        const tick = () => setText(remainingLabel(target, Date.now()));
        tick();
        const id = window.setInterval(tick, 30_000);
        return () => window.clearInterval(id);
    }, [target]);

    return (
        <span suppressHydrationWarning>
            {prefix} {text}
        </span>
    );
}
