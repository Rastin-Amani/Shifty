'use client';

import { useEffect, useRef } from 'react';

import { toast, type Tone } from './Toaster';

/** Fires a toast once for a server-rendered flag such as `?welcome=1`. */
export function ToastOnMount({ message, tone = 'success' }: { message: string; tone?: Tone }) {
    const fired = useRef(false);

    useEffect(() => {
        if (fired.current) return;
        fired.current = true;
        toast(message, tone);
    }, [message, tone]);

    return null;
}
