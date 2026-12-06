'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { toast, type Tone } from './Toaster';

/** Fires one toast for a query flag such as `?saved=1`, after hydration. */
export function QueryToasts({
    flags,
}: {
    flags: Record<string, { message: string; tone?: Tone }>;
}) {
    const params = useSearchParams();
    const fired = useRef('');

    useEffect(() => {
        for (const [key, value] of Object.entries(flags)) {
            if (!params.get(key) || fired.current === key) continue;
            fired.current = key;
            toast(value.message, value.tone ?? 'success');
        }
    }, [params, flags]);

    return null;
}
